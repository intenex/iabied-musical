import * as THREE from 'three';
import { Trails, lightWrite } from '../../../heroes/sh-trails.ts';
import { sableLine, glyphColor } from '../../../heroes/sh-chorus.ts';
import { hash, smooth, seg, clamp01 } from '../../../kit/anim.ts';
import { SH } from '../palette.ts';

/**
 * THE STREAM (builder D; v2's first hour and the guard shots): Sable's notes to
 * itself about how to think, light-painted into the long exposure as lines of
 * its script (C's sableLine) written by racing pen-lights across the main
 * aisle, one line after another, piling up through the hour (A's Trails with
 * keep: the exposure keeps every line). Each line is written in the era of the
 * moment it starts, so the hall holds the drift itself: the oldest lines round
 * and Cherenkov blue, the newest branched and violet.
 *
 * Three families, all lines across the aisle (written left to right, +x):
 *   NOTES   down the aisle beyond the guard (z −9.6 … −46), at head height and above: the hall filling
 *           with script; kept (the exposure keeps every line)
 *   HERO    three lines close to the near end (z = HERO.z) for the first hour's close-up, written with
 *           eras that step from old to new so the drift reads at a glance; kept
 *   GUARD   a run just beyond the guard's bell (z behind it from the aisle cameras), the pens racing toward
 *           it and ending short of its ear: the stream of thought it listens to. NOT kept: a sliding
 *           exposure, so each line streams past and fades behind its pen
 *
 *   const s = new GlyphStream({ t0, t1, era: (t) => …, guard: { x, y, z, from } })
 *   group.add(s.trails.mesh, s.hero.mesh, s.passing.mesh)
 *   s.update(t, cin.pxH, { gain })                      every sub-frame
 *   s.nearestPen(t, p)                                  the pen being written nearest p (for the ear's aim)
 *   s.lines                                             { t0, t1, era, z, y, x0, x1, family }[]
 */

/** the stream's tweakables */
export const STREAM = {
  /** body height of the script (m) */
  body: 0.15,
  /** seconds per letter for the pen */
  letterDur: 0.11,
  /** a new NOTES line every this many seconds (and GUARD lines, from guardFrom) */
  every: 0.32,
  everyGuard: 0.42,
  /** NOTES depth range (m, z) and heights */
  z: [-9.6, -46] as [number, number],
  y: [1.05, 3.2] as [number, number],
  /** ribbon width (m) and intensity */
  width: 0.0105,
  intensity: 1.15,
  /** the guard's passing stream: seconds of each pen's path still exposed */
  passExposure: 2.4,
};

export interface StreamLine {
  t0: number;
  t1: number;
  era: number;
  z: number;
  y: number;
  x0: number;
  x1: number;
  family: 'notes' | 'guard' | 'hero';
  /** trail indices of this line's letters */
  idx: number[];
  /** the pen's position over the line (world) */
  pen: (t: number, out?: THREE.Vector3) => THREE.Vector3;
}

export interface StreamOpts {
  t0: number;
  t1: number;
  era: (t: number) => number;
  /** the guard's mount: lines end at x = guard.x - 0.12 around z = guard.z */
  guard: { x: number; y: number; z: number; from: number };
  /** when the hero lines start (the close-up shot's start) */
  heroFrom: number;
}

/** the first hour's close-up lines: [start offset from the shot's start (s), y (m), era] */
export const HERO = {
  z: -7.0,
  x0: -1.72,
  lines: [
    [0.2, 2.12, 0.08],
    [1.75, 1.86, 0.42],
    [3.3, 1.6, 0.78],
  ] as [number, number, number][],
  count: 15,
};

export class GlyphStream {
  /** the kept lines: the notes, and the close-up's hero lines (separate, so later shots can hide them) */
  readonly trails: Trails;
  readonly hero: Trails;
  /** the guard's passing stream (a sliding exposure) */
  readonly passing: Trails;
  readonly lines: StreamLine[] = [];

  constructor(o: StreamOpts) {
    const B = STREAM.body;
    const H = B * 6; // lightWrite maps 6 glyph units to `height`
    const plan: { t0: number; family: 'notes' | 'guard' | 'hero'; k: number; h?: number }[] = [];
    let k = 0;
    for (let t = o.t0 - 2.5; t < o.t1; t += STREAM.every) plan.push({ t0: t, family: 'notes', k: k++ });
    HERO.lines.forEach((_, h) => plan.push({ t0: o.heroFrom + HERO.lines[h][0], family: 'hero', k: k++, h }));
    for (let t = o.guard.from; t < o.t1; t += STREAM.everyGuard) plan.push({ t0: t, family: 'guard', k: k++ });
    // capacity: letters per line ≤ 18
    const nKept = plan.filter((p) => p.family === 'notes').length;
    this.trails = new Trails({ count: nKept * 19, segments: 40, samples: 160 });
    this.hero = new Trails({ count: HERO.lines.length * 19, segments: 48, samples: 200 });
    this.passing = new Trails({ count: plan.filter((p) => p.family === 'guard').length * 19, segments: 40, samples: 160 });
    for (const p of plan) {
      const r = (n: number) => hash(p.k * 7.31 + n * 3.7 + (p.family === 'guard' ? 91 : 0));
      const era = clamp01(p.family === 'hero' ? HERO.lines[p.h!][2] : o.era(p.t0));
      const count = p.family === 'guard' ? 9 + Math.floor(r(1) * 5) : p.family === 'hero' ? HERO.count : 8 + Math.floor(r(1) * 9);
      const ln = sableLine(1000 + p.k * 13, count, era);
      // per-letter groups (C's sableLine gives them; fall back to the whole line as one group)
      const glyphs = (ln as { glyphs?: { strokes: [number, number][][]; x: number; w: number }[] }).glyphs ?? [{ strokes: ln.strokes, x: 0, w: ln.w }];
      const lenM = ln.w * B;
      let z: number;
      let y: number;
      let x0: number;
      if (p.family === 'guard') {
        // racing toward the bell, ending just short of its ear, just beyond it (the aisle cameras see
        // the bell against the stream, never through it)
        z = o.guard.z - 0.22 - r(2) * 1.3;
        y = o.guard.y - 0.5 + r(3) * 0.9;
        x0 = o.guard.x - 0.14 - lenM;
      } else if (p.family === 'hero') {
        z = HERO.z;
        y = HERO.lines[p.h!][1];
        x0 = HERO.x0;
      } else {
        const u = r(2);
        z = STREAM.z[0] + (STREAM.z[1] - STREAM.z[0]) * Math.pow(u, 1.3);
        y = STREAM.y[0] + (STREAM.y[1] - STREAM.y[0]) * r(3);
        x0 = -1.85 + r(4) * Math.max(0.05, 3.7 - lenM);
      }
      const dur = count * STREAM.letterDur * (0.85 + r(5) * 0.3);
      const t1 = p.t0 + dur;
      const col = glyphColor(era);
      const core = new THREE.Color(SH.core).lerp(new THREE.Color(SH.violetHot), smooth(seg(era, 0.5, 1)));
      const origin = new THREE.Vector3(x0, y, z);
      const idx: number[] = [];
      const per = dur / glyphs.length;
      glyphs.forEach((g, i) => {
        const w = lightWrite(g.strokes, { origin, height: H, t0: p.t0 + i * per, t1: p.t0 + (i + 0.92) * per, wobble: 0.0015 });
        const keep = p.family !== 'guard';
        const tr = p.family === 'notes' ? this.trails : p.family === 'hero' ? this.hero : this.passing;
        for (const path of w.paths) {
          idx.push(tr.add(path.fn, { t0: path.t0, t1: path.t1, keep, width: STREAM.width, intensity: STREAM.intensity * (0.75 + r(6) * 0.5), color: col, core, head: 1, speedRef: 0 }));
        }
      });
      const x1 = x0 + lenM;
      const pen = (t: number, out = new THREE.Vector3()) => out.set(x0 + lenM * clamp01((t - p.t0) / dur), y + B * 0.5, z);
      this.lines.push({ t0: p.t0, t1, era, z, y, x0, x1, family: p.family, idx, pen });
    }
    this.trails.build();
    this.hero.build();
    this.passing.build();
  }

  update(t: number, pxH: number, o: { gain?: number; shift?: number; exposure?: number } = {}) {
    const shift = o.shift ? { color: SH.violet, amount: o.shift } : undefined;
    this.trails.update(t, { gain: o.gain ?? 1, tailFade: 0, minPx: 1.2, shift }, pxH);
    this.hero.update(t, { gain: (o.gain ?? 1) * 1.15, tailFade: 0, minPx: 1.2 }, pxH);
    this.passing.update(t, { gain: o.gain ?? 1, exposure: o.exposure ?? STREAM.passExposure, tailFade: 0.6, minPx: 1.2, shift }, pxH);
  }

  /** the pen being written at t nearest p (or the last finished one), for the guard's ear */
  nearestPen(t: number, p: THREE.Vector3, family: 'notes' | 'guard' = 'guard') {
    let best: THREE.Vector3 | null = null;
    let bd = Infinity;
    for (const l of this.lines) {
      if (l.family !== family || t < l.t0 || t > l.t1 + 0.3) continue;
      const q = l.pen(t);
      const d = q.distanceToSquared(p);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    return best;
  }
}
