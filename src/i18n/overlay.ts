/**
 * LIVE READ-ALONG LYRICS over a film's clean cut (rendered with ?lyrics=0), in any language.
 *
 * Draws with the films' own lyric layer (drawLyrics, src/cinema/kit/lyrics.ts) on 2D canvases laid exactly over
 * the video, with the look each shot gave its lines (public/lyrics/looks/<song>.json, exported per frame by
 * tools/i18n/looks.ts) and the lines of the chosen language (public/lyrics/<lang>/<song>.json, timed by
 * src/i18n/timing.ts). English through this path matches the burned-in lyrics (the parity check).
 *
 * The Cinema's emissive overlay (cin.glow, added to the HDR image before bloom) is emulated by the glow canvas
 * blended additively, plus a blurred copy of it for the bloom (GLOW_* below).
 *
 * All of this sits over a playing film, so it must stay cheap on any screen: the canvases stop at MAX_SHORT pixels on
 * their short side however large the display (a 4K TV would otherwise composite three 4K canvases, one with a large
 * blur, on every frame), the bloom is drawn small and blurred in its own canvas (BLOOM_SHORT), everything leaves the
 * page while no line is on screen, and on a device that's dropping frames (stream.ts `playbackLoad`) the bloom goes
 * first, then the additive blend and the resolution.
 */
import { drawLyrics, LYRIC_SCRIPT, type LyricLook } from '../cinema/kit/lyrics.ts';
import type { Cinema } from '../cinema/cinema.ts';
import type { Clock } from '../motion/video.ts';
import type { TimedLine } from '../score/timemap.ts';
import { onPlaybackLoad, playbackLoad } from '../site/stream.ts';
import { langById, loadLangFonts } from './langs.ts';
import { translateLines, type LangFile } from './timing.ts';

/** the glow layer's own strength (the Cinema adds it at HDR gain 2.5 before the tone curve) */
const GLOW_CRISP = 0.85;
/** the bloom: a blurred copy of the glow, its radius as a fraction of the frame's short side, and its strength */
const GLOW_BLOOM_R = 0.012;
const GLOW_BLOOM = 0.9;
/** the most device pixels per CSS pixel the lyric canvases use */
const MAX_DPR = 2;
/** the lyric canvases' short side at most (px): the films are 1080p, so this is already sharper than burned-in lyrics */
const MAX_SHORT = 1440;
/** the same, on a device still dropping frames with the bloom off */
const LEAN_SHORT = 720;
/** the bloom canvas's short side (px): all blur, so it needs almost no resolution */
const BLOOM_SHORT = 270;
/** how long around a line's own times something of it can still be on screen (s; kit/lyrics.ts windowOf), and after the last */
const LINE_MARGIN_S = 3;
const LAST_LINE_MARGIN_S = 15;

type Run = [frame: number, value: number];
interface Track {
  frames: number;
  onScreen: [number, string][];
  looks: LyricLook[];
  runs: Record<string, Run[]>;
  pulse: Record<string, Run[]>;
}
export interface LooksFile {
  song: string;
  video: string;
  fps: number;
  duration: number;
  sections: { id: string; kind: string }[];
  mods: string[];
  lines: TimedLine[];
  landscape?: Track;
  portrait?: Track;
}

const cache = new Map<string, Promise<unknown>>();
function getJson<T>(url: string): Promise<T> {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url}: ${r.status}`);
      return r.json();
    });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p as Promise<T>;
}

/** the last run at or before frame f (binary search) */
function runAt(runs: Run[] | undefined, f: number): number | undefined {
  if (!runs?.length) return undefined;
  let lo = 0;
  let hi = runs.length - 1;
  if (f < runs[0][0]) return undefined;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (runs[mid][0] <= f) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** the translated lines: the English lines' timing, each line's words replaced by the language's timed units */
export function linesFor(looks: LooksFile, lang: LangFile | null): TimedLine[] {
  return translateLines(looks.lines as never, lang) as unknown as TimedLine[];
}

export class LiveLyrics {
  readonly el: HTMLDivElement;
  private hudCanvas = document.createElement('canvas');
  private glowCanvas = document.createElement('canvas');
  private bloomCanvas = document.createElement('canvas');
  private hud = this.hudCanvas.getContext('2d')!;
  private glow = this.glowCanvas.getContext('2d')!;
  private bloom = this.bloomCanvas.getContext('2d')!;
  private cin = { W: 1920, H: 1080, portrait: false, scale: 1, pxW: 1920, pxH: 1080 } as { W: number; H: number; portrait: boolean; scale: number; pxW: number; pxH: number };
  private looks: LooksFile | null = null;
  private track: Track | null = null;
  private clock: Clock | null = null;
  private mods = new Set<string>();
  private aspect = 16 / 9;
  private lastT = 0;
  /** the canvases are out of the page (no line on screen) */
  private idle = false;
  private bloomW = 2;
  private bloomH = 2;
  private unload: () => void;

  constructor(host: HTMLElement) {
    this.el = document.createElement('div');
    this.el.style.cssText = 'position:absolute;pointer-events:none;overflow:hidden';
    for (const [cv, css] of [
      [this.glowCanvas, `mix-blend-mode:plus-lighter;opacity:${GLOW_CRISP}`],
      [this.bloomCanvas, `mix-blend-mode:plus-lighter;opacity:${GLOW_BLOOM}`],
      [this.hudCanvas, ''],
    ] as const) {
      cv.style.cssText = `position:absolute;inset:0;width:100%;height:100%;${css}`;
      this.el.appendChild(cv);
    }
    host.appendChild(this.el);
    this.lean();
    this.unload = onPlaybackLoad(() => {
      this.lean();
      const r = this.el.parentElement?.getBoundingClientRect();
      if (r) this.fit(r.width, r.height);
    });
  }

  /** what this device's load allows: the bloom off, then the plain glow */
  private lean() {
    const n = playbackLoad();
    this.bloomCanvas.style.display = n >= 1 ? 'none' : '';
    this.glowCanvas.style.mixBlendMode = n >= 2 ? 'normal' : 'plus-lighter';
  }

  /** load a song's looks (for one aspect) and a language's lines; resolves once its faces are ready */
  async load(song: string, langId: string, aspect: 'landscape' | 'portrait') {
    const lang = langById(langId);
    const [looks, file] = await Promise.all([
      getJson<LooksFile>(`/lyrics/looks/${song}.json`),
      lang.id === 'en' ? Promise.resolve(null) : getJson<LangFile>(`/lyrics/${lang.id}/${song}.json`),
    ]);
    const track = looks[aspect] ?? looks.landscape ?? looks.portrait;
    if (!track) throw new Error(`no looks for ${song}`);
    LYRIC_SCRIPT.families = lang.families ?? {};
    LYRIC_SCRIPT.upright = !!lang.upright;
    if (file) await loadLangFonts(lang, file.lines.map((l) => l.text).join(''));
    const lines = linesFor(looks, file);
    this.looks = looks;
    this.track = track;
    this.mods = new Set(looks.mods);
    this.aspect = aspect === 'portrait' ? 9 / 16 : 16 / 9;
    this.clock = { lines, score: { sections: looks.sections } } as unknown as Clock;
  }

  /** lay the canvases over the picture of an object-fit: contain video filling the host */
  fit(hostW: number, hostH: number) {
    let w = hostW;
    let h = hostW / this.aspect;
    if (h > hostH) {
      h = hostH;
      w = hostH * this.aspect;
    }
    Object.assign(this.el.style, { left: `${(hostW - w) / 2}px`, top: `${(hostH - h) / 2}px`, width: `${w}px`, height: `${h}px` });
    const short = Math.max(1, Math.min(w, h));
    const dpr = Math.min(MAX_DPR, devicePixelRatio || 1, (playbackLoad() >= 2 ? LEAN_SHORT : MAX_SHORT) / short);
    const pxW = Math.max(2, Math.round(w * dpr));
    const pxH = Math.max(2, Math.round(h * dpr));
    for (const cv of [this.hudCanvas, this.glowCanvas]) {
      if (cv.width !== pxW) cv.width = pxW;
      if (cv.height !== pxH) cv.height = pxH;
    }
    // the Cinema's design units: the short side is 1080 (kit/lyrics.ts lays out in these)
    const scale = Math.min(pxW, pxH) / 1080;
    Object.assign(this.cin, { pxW, pxH, scale, W: pxW / scale, H: pxH / scale, portrait: pxH > pxW });
    const k = Math.min(1, BLOOM_SHORT / Math.min(pxW, pxH));
    this.bloomW = Math.max(2, Math.round(pxW * k));
    this.bloomH = Math.max(2, Math.round(pxH * k));
    if (this.bloomCanvas.width !== this.bloomW) this.bloomCanvas.width = this.bloomW;
    if (this.bloomCanvas.height !== this.bloomH) this.bloomCanvas.height = this.bloomH;
    // the blur goes in the canvas where the browser can (Safari can't): the same radius as a share of the frame
    this.bloomCanvas.style.filter = 'filter' in this.bloom ? 'none' : `blur(${(GLOW_BLOOM_R * short).toFixed(1)}px)`;
    this.draw(this.lastT);
  }

  private lookAt(sid: string, f: number): LyricLook {
    const tr = this.track!;
    const runs = tr.runs[sid];
    let k = runAt(runs, f);
    // between samples (a line's very edge): the nearest sampled look of that section
    while (k !== undefined && k >= 0 && runs[k][1] < 0) k--;
    if ((k === undefined || k < 0) && runs) k = runs.findIndex((r) => r[1] >= 0);
    const look = k !== undefined && k >= 0 && runs ? { ...tr.looks[runs[k][1]] } : {};
    const p = runAt(tr.pulse[sid], f);
    if (p !== undefined && tr.pulse[sid][p][1]) look.pulse = tr.pulse[sid][p][1] / 100;
    return look;
  }

  /** draw the lyrics at film time t */
  draw(t: number) {
    this.lastT = t;
    // no line anywhere near: nothing to draw, and nothing composited over the film
    const lines = this.clock?.lines;
    const near = !lines || lines.some((l, i) => t > l.t0 - LINE_MARGIN_S && t < l.t1 + (i === lines.length - 1 ? LAST_LINE_MARGIN_S : LINE_MARGIN_S));
    if (!near) {
      if (!this.idle) {
        this.idle = true;
        this.el.style.display = 'none';
      }
      return;
    }
    if (this.idle) {
      this.idle = false;
      this.el.style.display = '';
    }
    const c = this.cin;
    for (const g of [this.hud, this.glow]) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.filter = 'none';
      g.clearRect(0, 0, c.pxW, c.pxH);
      g.setTransform(c.scale, 0, 0, c.scale, 0, 0);
      g.textBaseline = 'alphabetic';
      (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    }
    const b = this.bloom;
    const glowing = playbackLoad() < 1;
    if (glowing) b.clearRect(0, 0, this.bloomW, this.bloomH);
    const looks = this.looks;
    const tr = this.track;
    const clock = this.clock;
    if (!looks || !tr || !clock) return;
    const f = Math.max(0, Math.floor(t * looks.fps + 1e-4));
    const k = runAt(tr.onScreen as unknown as Run[], f);
    const id = k !== undefined ? tr.onScreen[k][1] : (clock.lines[0]?.section ?? '');
    const sections = new Set(clock.lines.filter((l) => t > l.t0 - 1.5 && t < l.t1 + 1.5).map((l) => l.section));
    sections.add(id);
    const cin = { ...c, hud: this.hud, glow: this.glow, hudCanvas: this.hudCanvas, glowCanvas: this.glowCanvas } as unknown as Cinema;
    for (const sid of sections) {
      const owned = sid === id ? (l: TimedLine) => l.section === id || !this.mods.has(l.section) : (l: TimedLine) => l.section === sid;
      try {
        // (`at`: the section's look at another time, from the same table, as the films draw: kit/lyrics.ts PLACE_HOLD)
        // (`of`: the look a line of that section wears then, as song.ts has it)
        const at = (tt: number, of?: string): LyricLook => {
          const ff = Math.max(0, Math.floor(tt * looks.fps + 1e-4));
          const kk = runAt(tr.onScreen as unknown as Run[], ff);
          const on = kk !== undefined ? tr.onScreen[kk][1] : id;
          const s = of === undefined ? sid : this.mods.has(of) ? of : on;
          return { ...this.lookAt(s, ff), offScreen: on !== s };
        };
        drawLyrics(cin, clock, t, { ...this.lookAt(sid, f), at }, owned);
      } catch (e) {
        console.warn('lyrics', e);
      }
    }
    if (glowing) {
      if ('filter' in b) b.filter = `blur(${(GLOW_BLOOM_R * Math.min(this.bloomW, this.bloomH)).toFixed(2)}px)`;
      b.drawImage(this.glowCanvas, 0, 0, this.bloomW, this.bloomH);
    }
  }

  /**
   * follow a video: draw on every frame it presents (requestVideoFrameCallback, else every animation frame),
   * after seeks, and when the host resizes. Returns the detach function.
   */
  attach(video: HTMLVideoElement, host: HTMLElement) {
    let alive = true;
    const v = video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, m: { mediaTime: number }) => void) => number; cancelVideoFrameCallback?: (h: number) => void };
    let handle = 0;
    let raf = 0;
    if (v.requestVideoFrameCallback) {
      const onFrame = (_now: number, m: { mediaTime: number }) => {
        if (!alive) return;
        this.draw(m.mediaTime);
        handle = v.requestVideoFrameCallback!(onFrame);
      };
      handle = v.requestVideoFrameCallback(onFrame);
    } else {
      const loop = () => {
        if (!alive) return;
        if (!v.paused) this.draw(v.currentTime);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }
    const still = () => this.draw(v.currentTime);
    v.addEventListener('seeked', still);
    v.addEventListener('loadeddata', still);
    const ro = new ResizeObserver(() => {
      const r = host.getBoundingClientRect();
      this.fit(r.width, r.height);
    });
    ro.observe(host);
    const r = host.getBoundingClientRect();
    this.fit(r.width, r.height);
    still();
    return () => {
      alive = false;
      ro.disconnect();
      v.removeEventListener('seeked', still);
      v.removeEventListener('loadeddata', still);
      if (handle) v.cancelVideoFrameCallback?.(handle);
      cancelAnimationFrame(raf);
    };
  }

  dispose() {
    this.unload();
    this.el.remove();
    LYRIC_SCRIPT.families = {};
    LYRIC_SCRIPT.upright = false;
  }
}
