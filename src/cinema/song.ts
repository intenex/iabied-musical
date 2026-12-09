import * as THREE from 'three';
import type { Score } from '../score/types.ts';
import type { Clock, VideoDef } from '../motion/video.ts';
import { loadClock } from '../motion/video.ts';
import type { Cinema, SubFrame } from './cinema.ts';
import { flushText } from './kit/text3d.ts';
import { drawLyrics, LYRIC_SCRIPT, type LyricLook } from './kit/lyrics.ts';
import { filmLyricFile, filmLyricScript, i18nAt, setFilmLines, withoutI18n } from './kit/i18n.ts';
import { translateLines, type LangFile } from '../i18n/timing.ts';

/** `?lyrics=0` on the studio page renders a clean plate with no read-along lyrics (trailer, hero loops,
 * and the base for lyrics drawn live in another language). */
const LYRICS_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lyrics') === '0';
/** `?hud=0` also leaves out each section's HUD (captions, labels, frames, on-screen copy): a picture-only plate
 * for backgrounds like the homepage's hero loop. Release renders never pass it. */
const HUD_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('hud') === '0';
import type { TimedLine } from '../score/timemap.ts';
/**
 * Test-only (render/render.ts RENDER_FAKE_SECTION_ERROR, docs/13-handoff.md): `?testfail=<t>` throws in the on-screen
 * section's update at frame time t (within half a frame at 30 fps), as an allocation failure under memory pressure did in
 * No. 17's verse 1; `?testfail=patch` logs a missing material patch at load. Release renders never pass it.
 */
const TEST_FAIL = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('testfail') : null;

/**
 * A music video on the Cinema renderer: a score, its audio, and one module
 * per section. Sections load independently (a broken section only blanks its
 * own time range), own a THREE.Group that is visible only while they play,
 * and are pure functions of time.
 */


/** how long one section's setup may take before it renders as an error card (ms) */
const SETUP_TIMEOUT = 90_000;
/**
 * Render-time sub-frame multiplier: `?spp=2` doubles every section's samples (capped at 64).
 * Release renders of films with deep defocus or fast moves use it, so 8–12 lens and shutter samples
 * never show as separate stepped copies; previews stay at the sections' own counts.
 */
const SPP_SCALE = typeof location !== 'undefined' ? Math.max(1, Number(new URLSearchParams(location.search).get('spp')) || 1) : 1;
export interface SectionCtx {
  cin: Cinema;
  clock: Clock;
  /** this section's root: add everything here */
  group: THREE.Group;
  /** assets shared across sections (built once) */
  shared: Record<string, any>;
  /** this section's score entry */
  id: string;
}

export interface CinemaSection {
  /** build meshes/materials once (may be async) */
  setup(ctx: SectionCtx): void | Promise<void>;
  /** once per output frame before rendering (clock at t): change text content here, may be async */
  prepare?(ctx: SectionCtx, t: number): void | Promise<void>;
  /** pose the scene and camera for sub-frame time sub.t (clock is already at sub.t) */
  update(ctx: SectionCtx, sub: SubFrame): void;
  /** draw the HUD overlay for frame time t (clock is at t) */
  hud?(ctx: SectionCtx, t: number): void;
  /**
   * How the read-along lyrics sit in this shot at time t (placement, theme,
   * font, size, 'quiet' when hero type already shows the words). The lyrics
   * are always drawn; this only styles them. See kit/lyrics.ts.
   */
  lyrics?(ctx: SectionCtx, t: number): LyricLook | null | undefined;
  /** sub-frames per frame for this section (default: the song's); a function can vary it per shot */
  samples?: number | ((ctx: SectionCtx, t: number) => number);
  /** shutter as a fraction of the frame (default 0.5 = 180°); short for high-speed-photo shots */
  shutter?: number | ((ctx: SectionCtx, t: number) => number);
}

export interface CinemaVideoDef {
  kind: 'cinema';
  id: string;
  title: string;
  score: Score;
  audio: VideoDef['audio'];
  /** section id -> module (several ids may share one module) */
  sections: Record<string, () => Promise<{ default: CinemaSection }>>;
  /** shared assets for all sections */
  shared?(cin: Cinema, shared: Record<string, any>): void | Promise<void>;
  samples?: number;
  /** which section is on screen at t (defaults to the clock's; override for pickups) */
  sectionAt?(clock: Clock, t: number): string;
  /** read-along lyrics (default true) */
  lyrics?: boolean;
}

export async function loadCinemaVideo(def: CinemaVideoDef, cin: Cinema) {
  const { clock, duration } = await loadClock(def.score, def.audio);
  // ?lang=<id>: the lyric layer draws that language's lines on the English lines' timing. The clock the sections read
  // stays English, so every hit keyed to a sung word still lands on it. In English lyricClock is the clock itself.
  const script = filmLyricScript();
  const lyricFile = await filmLyricFile<LangFile>();
  if (script) Object.assign(LYRIC_SCRIPT, script);
  const lyricClock: Clock = lyricFile
    ? ({ lines: translateLines(clock.lines as never, lyricFile), score: { sections: def.score.sections } } as unknown as Clock)
    : clock;
  if (lyricFile) setFilmLines(lyricClock.lines);
  const shared: Record<string, any> = {};
  await def.shared?.(cin, shared);
  if (TEST_FAIL === 'patch') console.error('testfail: patch test-hook not found');
  const mods = new Map<string, { sec: CinemaSection; ctx: SectionCtx; error?: string }>();
  /**
   * Every section error raised while frames render (after setup), with its frame time: a section that throws in prepare or
   * update draws the red error card and freezes until the page reloads. A strict render (render/browser.ts grab) reads
   * `frameError()` after every frame and refuses the frame; stills and dev pages keep the card and the console warning.
   */
  const sectionErrors: { t: number; id: string; phase: string; message: string }[] = [];
  let lastFrameError: string | null = null;
  const raise = (id: string, phase: string, t: number, e: unknown) => {
    const message = String((e as Error)?.message ?? e);
    if (sectionErrors.length < 200) sectionErrors.push({ t, id, phase, message });
    return message;
  };
  const byLoader = new Map<() => Promise<{ default: CinemaSection }>, CinemaSection | string>();
  // load every section's code at once, then run setups one at a time: setups
  // that run together starve each other (and share the timeout's wall clock)
  const loaded = await Promise.all(
    Object.entries(def.sections).map(async ([id, load]) => {
      let sec = byLoader.get(load);
      if (sec === undefined) {
        try {
          sec = (await load()).default;
        } catch (e) {
          sec = String((e as Error)?.message ?? e);
          console.error(`section ${id} failed to load:`, e);
        }
        byLoader.set(load, sec);
      }
      return [id, sec] as const;
    }),
  );
  for (const [id, sec] of loaded) {
    const group = new THREE.Group();
    group.visible = false;
    group.name = id;
    cin.scene.add(group);
    const ctx: SectionCtx = { cin, clock, group, shared, id };
    i18nAt(id, -1);
    if (typeof sec === 'string') {
      mods.set(id, { sec: { setup() {}, update() {} }, ctx, error: sec });
      continue;
    }
    try {
      // one section must never block the whole video: each setup gets SETUP_TIMEOUT of its own
      // (90 s: a stadium of 100,000 cards on a loaded machine needs more than the old 30 s)
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        Promise.resolve(sec.setup(ctx)),
        new Promise((_, rej) => (timer = setTimeout(() => rej(new Error(`setup timed out (${SETUP_TIMEOUT / 1000} s)`)), SETUP_TIMEOUT))),
      ]).finally(() => clearTimeout(timer));
      mods.set(id, { sec, ctx });
    } catch (e) {
      console.error(`section ${id} setup failed:`, e);
      mods.set(id, { sec: { setup() {}, update() {} }, ctx, error: String((e as Error)?.message ?? e) });
    }
  }

  // each line wears the look of the section that owns it, so a pickup
  // pre-rolling under the previous shot is already styled for its own
  type Mod = { sec: CinemaSection; ctx: SectionCtx; error?: string };
  const lyricLooks = (t: number, id: string, m: Mod | undefined): [string, LyricLook][] => {
    const lookOf = (sid: string, tt = t): LyricLook => {
      const o = sid === id ? m : mods.get(sid);
      try {
        return (o && !o.error ? o.sec.lyrics?.(o.ctx, tt) : undefined) ?? {};
      } catch {
        return {};
      }
    };
    const near = new Set(clock.lines.filter((l) => t > l.t0 - 1.5 && t < l.t1 + 1.5).map((l) => l.section));
    near.add(id);
    // (`at`: the same section's look at another time, and whether that section is the one on screen then, so a line is
    // drawn only where it's sung: kit/lyrics.ts PLACE_HOLD. The clock moves to that time and back: sectionAt and the
    // hooks read it)
    // (`of`: the look a line of that section wears then: its own section's, or the one on screen's when it has no module)
    const at = (sid: string) => (tt: number, of?: string): LyricLook => {
      try {
        clock.at(tt);
        const on = def.sectionAt ? def.sectionAt(clock, tt) : clock.section.id;
        const s = of === undefined ? sid : mods.has(of) ? of : on;
        return { ...lookOf(s, tt), offScreen: on !== s };
      } finally {
        clock.at(t);
      }
    };
    return [...near].map((sid) => [sid, { ...lookOf(sid), at: at(sid) }]);
  };
  /** the lines a section's look styles: its own, and (for the section on screen) lines of sections with no module */
  const ownedBy = (sid: string, id: string) =>
    sid === id ? (l: TimedLine) => l.section === id || !mods.has(l.section) : (l: TimedLine) => l.section === sid;

  const frame = async (t: number) => {
    clock.at(t);
    const id = def.sectionAt ? def.sectionAt(clock, t) : clock.section.id;
    const m = mods.get(id);
    i18nAt(id, t);
    for (const [k, v] of mods) v.ctx.group.visible = k === id;
    if (m && !m.error && m.sec.prepare) {
      try {
        await m.sec.prepare(m.ctx, t);
      } catch (e) {
        m.error = raise(id, 'prepare', t, e);
        console.error(`section ${id} prepare failed:`, e);
      }
    }
    await flushText();
    clock.at(t);
    cin.begin();
    const spp = m?.sec.samples;
    cin.samples = Math.min(64, Math.round(((typeof spp === 'function' ? spp(m!.ctx, t) : spp) ?? def.samples ?? 8) * SPP_SCALE));
    const sh = m?.sec.shutter;
    cin.shutter = (typeof sh === 'function' ? sh(m!.ctx, t) : sh) ?? 0.5;
    cin.frame(
      t,
      (sub) => {
        clock.at(sub.t);
        if (m && !m.error) {
          try {
            if (TEST_FAIL && TEST_FAIL !== 'patch' && Math.abs(sub.frameT - Number(TEST_FAIL)) < 0.5 / 30) throw new RangeError('Array buffer allocation failed (testfail)');
            m.sec.update(m.ctx, sub);
          } catch (e) {
            m.error = raise(id, 'update', t, e);
            console.error(`section ${id} update failed:`, e);
          }
        }
      },
      () => {
        clock.at(t);
        if (m && !m.error && m.sec.hud && !HUD_OFF) m.sec.hud(m.ctx, t);
        if (def.lyrics !== false && !LYRICS_OFF) withoutI18n(() => { for (const [sid, look] of lyricLooks(t, id, m)) drawLyrics(cin, lyricClock, t, look, ownedBy(sid, id)); });
        if (m?.error || !m) {
          const c = cin.hud;
          c.fillStyle = '#FF3B2F';
          c.font = '500 22px "Martian Mono"';
          c.fillText(`section ${id}: ${m?.error ?? 'missing'}`.slice(0, 120), 60, 80);
        }
      },
    );
    lastFrameError = m?.error ? `section ${id}: ${m.error}` : m ? null : `section ${id}: missing (no module)`;
  };
  /**
   * The read-along's styling at t without rendering, for lyrics drawn live over a clean film (tools/i18n/looks.ts,
   * public/lyrics/README.md): the section on screen and the look each nearby section gives its lines, exactly as
   * frame(t) draws them. The on-screen section is prepared and posed for t first (a look may read state update sets).
   */
  const looks = async (t: number) => {
    clock.at(t);
    const id = def.sectionAt ? def.sectionAt(clock, t) : clock.section.id;
    const m = mods.get(id);
    if (m && !m.error) {
      try {
        await m.sec.prepare?.(m.ctx, t);
        clock.at(t);
        m.sec.update(m.ctx, { t, frameT: t, k: 0, n: 1 });
      } catch {
        /* the look still comes from the hook */
      }
    }
    clock.at(t);
    // (the looks as data: the live lyrics give `at` from their own table, src/i18n/overlay.ts)
    return { id, looks: lyricLooks(t, id, m).map(([sid, { at: _at, ...look }]) => [sid, look] as [string, LyricLook]) };
  };
  /** the error card the last frame drew (null: none) */
  const frameError = () => lastFrameError;
  return { clock, duration, frame, mods, looks, sectionErrors, frameError };
}
