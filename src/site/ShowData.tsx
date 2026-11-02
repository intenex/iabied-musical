import { useEffect, useState } from 'react';
import { ACTS, songById, type Act } from '../content/catalog.ts';
import type { SubFile } from '../i18n/subs.ts';
import { RUNNING_ORDER } from '../show/running-order.ts';
import { idFromFile, parseScript } from '../show/script.ts';
import type { SceneScript, SceneTiming, ShowItem, TimedDialogue, TimedEvent } from '../show/types.ts';
import cast from '../../show/cast.json';
import { PLAYER, SCENE_WORDS } from './copy/show.ts';
import { songSeconds } from './home/programme.ts';
import { SCENES } from './kit/night.ts';
import { useLang } from './LangSwitch.tsx';

/**
 * Data for the whole-show player (/show): the running order, the scene
 * scripts (show/book/*.md), the voiced timing (public/show/timing/<id>.json)
 * and the labels the player, the chapters drawer and the cards share.
 */

export const ORDER: ShowItem[] = RUNNING_ORDER;

// ---- tweakables (seconds)
/** start loading the next item this long before the current one ends (its first ~20 s buffer hidden, so the
 * hand-off is a straight cut; the current item has buffered to its end by then) */
export const PRELOAD_S = 20;
/** an unvoiced scene's title card stays up this long */
export const CARD_S = 4;
/** the intermission card in Watch mode */
export const INTERMISSION_S = 8;
/** play-along: side-question chips appear this long before a scene ends */
export const SIDES_LEAD_S = 10;
/** play-along: the card after a scene moves on by itself after this long */
export const AFTER_CARD_S = 15;
/** the dip to black (ms, out + in): only for a jump (chapters, previous/next) or a next item that isn't ready */
export const DIP_MS = 400;

export type Cursor = { idx: number; side?: string };
export const cursorKey = (c: Cursor) => `${c.idx}:${ORDER[c.idx]?.id ?? '?'}${c.side ? `~${c.side}` : ''}`;
export const clipId = (sceneId: string, side?: string) => (side ? `${sceneId}~${side}` : sceneId);
export const indexOfItem = (id: string) => ORDER.findIndex((it) => it.id === id);

// ---------------------------------------------------------------- scene scripts
const scriptFiles = import.meta.glob('/show/book/*.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;
const scriptCache = new Map<string, Promise<SceneScript | null>>();

export function loadScript(id: string): Promise<SceneScript | null> {
  let p = scriptCache.get(id);
  if (!p) {
    const key = Object.keys(scriptFiles).find((k) => idFromFile(k) === id);
    p = key
      ? scriptFiles[key]()
          .then((src) => parseScript(src, key))
          .catch((e) => {
            console.warn(`[show] ${key}: ${(e as Error).message}`);
            return null;
          })
      : Promise.resolve(null);
    scriptCache.set(id, p);
  }
  return p;
}

/** every scene script that exists, keyed by scene id (loads once) */
export function useScripts(): Map<string, SceneScript> {
  const [m, setM] = useState<Map<string, SceneScript>>(() => new Map());
  useEffect(() => {
    let alive = true;
    const ids = Object.keys(scriptFiles).map((k) => idFromFile(k));
    Promise.all(ids.map((id) => loadScript(id))).then((all) => {
      if (!alive) return;
      const next = new Map<string, SceneScript>();
      all.forEach((s) => s && next.set(s.meta.id, s));
      setM(next);
    });
    return () => {
      alive = false;
    };
  }, []);
  return m;
}

// ---------------------------------------------------------------- voiced timing
const timingCache = new Map<string, { at: number; p: Promise<SceneTiming | null> }>();

/**
 * public/show/timing/<clip>.json, or null when the scene isn't voiced yet.
 * Misses are re-checked after 20 s so a scene voiced while the page is open shows up.
 */
export function loadTiming(clip: string): Promise<SceneTiming | null> {
  const hit = timingCache.get(clip);
  if (hit && (hit.at === 0 || performance.now() - hit.at < 20000)) return hit.p;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  const p = fetch(`/show/timing/${encodeURIComponent(clip)}.json`, { headers: { Accept: 'application/json' }, signal: ctl.signal })
    .then(async (r) => {
      if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null;
      const j = (await r.json()) as SceneTiming;
      if (!j || !Array.isArray(j.lines)) return null;
      j.lines = [...j.lines].sort((a, b) => a.t0 - b.t0);
      j.events = Array.isArray(j.events) ? [...j.events].sort((a, b) => a.t - b.t) : [];
      return j;
    })
    .catch(() => null)
    .finally(() => clearTimeout(timer));
  const entry = { at: performance.now(), p };
  timingCache.set(clip, entry);
  // keep hits forever; misses expire
  p.then((j) => {
    if (!j) return;
    entry.at = 0;
    if (!clip.includes('~')) voicedDurations.set(clip, j.duration);
  });
  return p;
}
/** scenes whose timing has loaded this session → their running time (no fetching: unvoiced probes 404) */
export const voicedDurations = new Map<string, number>();

/** undefined while loading, null when not voiced */
export function useTiming(clip: string | null): SceneTiming | null | undefined {
  const [t, setT] = useState<SceneTiming | null | undefined>(undefined);
  useEffect(() => {
    if (!clip) return setT(null);
    let alive = true;
    setT(undefined);
    loadTiming(clip).then((j) => alive && setT(j));
    return () => {
      alive = false;
    };
  }, [clip]);
  return t;
}

export const audioFor = (timing: SceneTiming, clip: string) => (typeof timing.audio === 'string' && timing.audio ? timing.audio : `/show/audio/${clip}.m4a`);

// ---------------------------------------------------------------- subtitles in other languages
/** a clip's id from its timing (book-01, or book-01~why-quit for a side question) */
export const clipOf = (t: SceneTiming) => clipId(t.id, t.side);
const subsCache = new Map<string, Promise<SubFile | null>>();
/** public/show/subtitles/<lang>/<clip>.json (format: its README.md), or null (English, or not translated yet) */
export function loadSubs(lang: string, clip: string): Promise<SubFile | null> {
  if (lang === 'en') return Promise.resolve(null);
  const key = `${lang}/${clip}`;
  let p = subsCache.get(key);
  if (!p) {
    p = fetch(`/show/subtitles/${encodeURIComponent(lang)}/${encodeURIComponent(clip)}.json`, { headers: { Accept: 'application/json' } })
      .then(async (r) => {
        if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null;
        const j = (await r.json()) as SubFile;
        return j && Array.isArray(j.lines) ? j : null;
      })
      .catch(() => null);
    subsCache.set(key, p);
  }
  return p;
}
/** the subtitles for a voiced clip in the site's language: undefined while loading, null for English or none */
export function useSubs(timing: SceneTiming | null | undefined): SubFile | null | undefined {
  const lang = useLang();
  // music-only clips (the overture, the knock, the curtain call) have no lines to translate
  const clip = timing?.lines.length ? clipOf(timing) : null;
  const [f, setF] = useState<{ key: string; file: SubFile | null } | null>(null);
  const key = `${lang}/${clip}`;
  useEffect(() => {
    if (!clip || lang === 'en') return;
    let alive = true;
    loadSubs(lang, clip).then((file) => alive && setF({ key, file }));
    return () => {
      alive = false;
    };
  }, [key]);
  if (!clip || lang === 'en') return null;
  return f?.key === key ? f.file : undefined;
}

// ---------------------------------------------------------------- subtitles: which line is up at time t
/** a line arrives this long before its first word */
const LEAD = 0.35;
/** a finished line holds this long when the next one is far off */
const HOLD = 2.4;
/** a stage direction stays up this long */
const DIR_S = 6;

export interface Cue {
  cur?: TimedDialogue;
  prev?: TimedDialogue;
  dir?: TimedEvent;
}

/** when a line's subtitle comes up: its first spoken word, not a line start that the timing put earlier (15's first
 * line starts 1.8 s before "Safe"); a line without word times keeps its own start */
const spoken = (l: TimedDialogue) => (l.words?.length ? Math.max(l.t0, l.words[0].t0) : l.t0);

export function cueAt(timing: SceneTiming, t: number): Cue {
  const L = timing.lines;
  let i = -1;
  for (let k = 0; k < L.length; k++) if (spoken(L[k]) - LEAD <= t) i = k;
  const out: Cue = {};
  if (i >= 0) {
    const cur = L[i];
    const next = L[i + 1];
    const end = next && spoken(next) - cur.t1 < 4 ? spoken(next) - LEAD : cur.t1 + HOLD;
    if (t < end) {
      out.cur = cur;
      const prev = L[i - 1];
      if (prev && cur.t0 - prev.t1 < 6) out.prev = prev;
    }
  }
  const dirs = timing.events.filter((e) => e.kind === 'direction' && e.t <= t + 0.1 && t < e.t + DIR_S);
  out.dir = dirs[dirs.length - 1];
  return out;
}

export type WordState = 'ahead' | 'now' | 'done';
/** the words of a line with their state at t (falls back to the plain text, evenly spread) */
export function wordsAt(line: TimedDialogue, t: number): { text: string; state: WordState; p: number; em: boolean }[] {
  const emph = new Set(line.emph.flatMap((e) => e.toLowerCase().split(/\s+/)).map(bare));
  let words = line.words?.length ? line.words : spread(line);
  const out = words.map((w) => {
    const state: WordState = t < w.t0 ? 'ahead' : t >= w.t1 ? 'done' : 'now';
    const p = state === 'now' ? Math.min(1, Math.max(0, (t - w.t0) / Math.max(0.05, w.t1 - w.t0))) : state === 'done' ? 1 : 0;
    return { text: w.text, state, p, em: emph.has(bare(w.text)) };
  });
  // a cut-off line ends on a dash
  if (/—$/.test(line.text) && out.length && !/[—-]$/.test(out[out.length - 1].text)) out[out.length - 1].text += '—';
  return out;
}
const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
function spread(line: TimedDialogue) {
  const parts = line.text.split(/\s+/).filter(Boolean);
  const d = (line.t1 - line.t0) / Math.max(1, parts.length);
  return parts.map((text, k) => ({ text, t0: line.t0 + k * d, t1: line.t0 + (k + 1) * d }));
}

// ---------------------------------------------------------------- labels
type Cast = { characters: Record<string, { name: string }> };
const CAST = (cast as unknown as Cast).characters;
export const speakerName = (id: string) => SCENE_WORDS.speakers[id] ?? CAST[id]?.name ?? id.charAt(0) + id.slice(1).toLowerCase();
/** a scene's title in the site's language (the script's, else the night clock's, else the running order's) */
export const sceneTitle = (id: string, fallback?: string) => SCENE_WORDS.titles[id] ?? SCENES[id]?.title ?? fallback ?? id;
/** a side question's chip in the site's language */
export const sideLabel = (scene: string, side: { id: string; label: string }) => SCENE_WORDS.sides[clipId(scene, side.id)] ?? side.label;
/** each voice gets a quiet accent; the machine speaks in the instrument face */
export const SPEAKER_TONE: Record<string, string> = { JUNE: '#8fb4ff', FELIX: '#ffb35c', ADA: '#f3e3a1', SABLE: '#ff6a5f' };
export const isMachine = (id: string) => id === 'SABLE';

/** a scene's number (book-07 → 7; the overture 0, the curtain call 20), or null for the knock that ends Act I
 * between scenes 9 and 10 (book-09b), which has no number of its own */
export const sceneNumber = (id: string): number | null => {
  const m = /^book-(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
};
export const pad2 = (n: number) => String(n).padStart(2, '0');

export type Group = Act | 'intermission';
/** an act's name in the programme (read at render time, so it follows the site's language) */
export const groupLabel = (g: Group) => (g === 'intermission' ? PLAYER.intermission : ACTS[g]);
export const groupOf = (it: ShowItem): Group => (it.kind === 'scene' ? it.act : it.kind === 'song' ? (songById(it.id)?.act ?? 'act1') : 'intermission');
const actShort = (g: Group) => PLAYER.actShort[g] ?? g;

export interface ItemInfo {
  /** small mono line: 'Scene 1 · Act I', 'No. 03' */
  kicker: string;
  title: string;
  /** the scene's kitchen clock, if the script has one */
  clock?: string;
  set?: string;
}

export function itemInfo(it: ShowItem | undefined, scripts: Map<string, SceneScript>, side?: string): ItemInfo {
  if (!it) return { kicker: '', title: '' };
  if (it.kind === 'song') {
    const s = songById(it.id);
    return { kicker: PLAYER.songKicker(pad2(s?.n ?? 0), actShort(groupOf(it))), title: s?.title ?? it.id };
  }
  if (it.kind === 'break') return { kicker: PLAYER.breakKicker, title: PLAYER.intermission };
  const sc = scripts.get(it.id);
  const n = sceneNumber(it.id);
  const title = SCENE_WORDS.titles[it.id] ?? (sc?.meta.title || it.title);
  if (side) {
    const s = sc?.sides.find((x) => x.id === side);
    return { kicker: PLAYER.sideKicker(title), title: s ? sideLabel(it.id, s) : side, clock: sc?.meta.clock, set: sc?.meta.set };
  }
  // the knock (book-09b) has no number: its act alone (it used to read as the overture's "The Interactive Musical")
  const kicker = n === 0 ? PLAYER.overtureKicker : n === 20 ? PLAYER.finaleKicker : n == null ? actShort(groupOf(it)) : PLAYER.sceneKicker(n, actShort(groupOf(it)));
  return { kicker, title, clock: sc?.meta.clock, set: sc?.meta.set };
}

/** rough running time, for the show strip (songs from the catalog, scenes from their timing when known) */
export function estSeconds(it: ShowItem, durations: Record<string, number>): number {
  if (it.kind === 'song') return songSeconds(it.id) || (songById(it.id)?.minutes ?? 3.5) * 60;
  if (it.kind === 'break') return 30;
  return durations[it.id] ?? 60;
}

export function fmt(t: number) {
  if (!Number.isFinite(t) || t < 0) t = 0;
  const m = Math.floor(t / 60);
  return `${m}:${String(Math.floor(t - m * 60)).padStart(2, '0')}`;
}

/** '11:52 PM' + seconds → minutes since midnight (fractional), or null */
export function clockMinutes(clock: string | undefined): number | null {
  const m = clock && /^(\d{1,2}):(\d{2})\s*([ap])\.?\s*m?\.?$/i.exec(clock.trim());
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toLowerCase() === 'p') h += 12;
  return h * 60 + Number(m[2]);
}
export function clockLabel(min: number) {
  const tot = ((Math.floor(min) % 1440) + 1440) % 1440;
  const h24 = Math.floor(tot / 60);
  const h = h24 % 12 || 12;
  return `${h}:${String(tot % 60).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}

// ---------------------------------------------------------------- resume
const POS_KEY = 'iabied.show.pos.v1';
export interface SavedPos {
  id: string;
  t: number;
  at: number;
}
export function readPos(): SavedPos | null {
  try {
    const j = JSON.parse(localStorage.getItem(POS_KEY) ?? 'null') as SavedPos | null;
    if (!j || typeof j.id !== 'string' || indexOfItem(j.id) < 0) return null;
    if (Date.now() - j.at > 1000 * 60 * 60 * 24 * 90) return null;
    return j;
  } catch {
    return null;
  }
}
export function writePos(p: SavedPos | null) {
  try {
    if (p) localStorage.setItem(POS_KEY, JSON.stringify(p));
    else localStorage.removeItem(POS_KEY);
  } catch {
    /* private mode */
  }
}
