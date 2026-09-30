import type { TimedLine } from '../../../score/timemap.ts';
import { C, rgbf } from '../../../motion/palette.ts';
import { clamp, decay, ease, seg } from '../../../motion/math.ts';
import { theme, type Theme } from '../../../motion/kit/theme.ts';
import { Organism } from '../../../motion/fx/sdf.ts';
import type { F } from '../shared.ts';

// Shared helpers for the v2 cut: stock switching, lyric lookup, the camera's
// musical motion, and the organism instance.

export type Stock = 'paper' | 'night';

/** set the sheet: bone paper (cyanotype light) or night stock (emitted light) */
export function stock(F: F, which: Stock): Theme {
  const th = theme(which === 'night' ? 1 : 0);
  F.th = th;
  const s = F.s;
  s.P.paper = rgbf(th.paper);
  s.P.night = th.night;
  s.P.paperTex = which === 'night' ? 0.45 : 1;
  s.P.grain = which === 'night' ? 0.085 : 0.05;
  s.P.inkGrit = which === 'night' ? 0.25 : 0.55;
  s.P.vignette = which === 'night' ? 0.32 : 0.18;
  return th;
}

export function L(F: F, section: string, i: number): TimedLine {
  return F.c.linesIn(section)[i];
}

/** lines of a section excluding backing vocals */
export function leads(F: F, section: string) {
  return F.c.linesIn(section).filter((l) => l.voice !== 'backing');
}

/** time of word i of a line (clamped) */
export function wt(line: TimedLine | undefined, i: number): number {
  if (!line) return 1e9;
  const w = line.words[Math.min(i, line.words.length - 1)];
  return w ? w.t0 : line.t0;
}

/** kick-driven zoom punch + beat-locked micro drift */
export function beatCam(F: F, amt = 1) {
  const a = F.c.audio;
  const t = F.c.t;
  const k = a.kickP(t, 0.09);
  const sn = a.snareP(t, 0.12);
  return { zoom: 1 + 0.018 * k * amt, shake: (1.5 + 5 * sn) * amt };
}

/** impact envelope for a moment t0 */
export function hit(F: F, t0: number, tau = 0.12) {
  const d = F.c.t - t0;
  return d < 0 ? 0 : decay(d, tau);
}

let org: Organism | null = null;
export function organism() {
  org ??= new Organism();
  return org;
}

export function flashOn(F: F, t0: number, amt = 0.5, tau = 0.08) {
  F.s.P.flash = Math.max(F.s.P.flash, hit(F, t0, tau) * amt);
}

export { C, clamp, ease, seg };

import type { FlyOpts } from '../../../motion/fx/kinetic.ts';
import { flyText } from '../../../motion/fx/kinetic.ts';
import { measure, type FontSpec } from '../../../motion/type.ts';
import { clean } from '../../../motion/kit/lyrics.ts';

/**
 * Lay a timed line out as wrapped words and fly each word in on its own sung
 * time. Returns the layout so callers can decorate words.
 */
export function wordsFly(
  F: F,
  c: CanvasRenderingContext2D,
  line: TimedLine,
  f: FontSpec,
  cx: number,
  cy: number,
  maxW: number,
  o: FlyOpts & { lineHeight?: number; transform?: (w: string) => string; styleFor?: (w: string, i: number) => Partial<FlyOpts> & { font?: Partial<FontSpec> } } = {},
) {
  const words = line.words.map((w, i) => ({ text: (o.transform ?? ((x: string) => x))(clean(w.text)), t0: w.t0, i }));
  const space = measure(c, f, ' ');
  const rows: { items: typeof words; w: number }[] = [{ items: [], w: 0 }];
  for (const w of words) {
    const ff = { ...f, ...(o.styleFor?.(w.text, w.i)?.font ?? {}) };
    const ww = measure(c, ff, w.text);
    const row = rows[rows.length - 1];
    if (row.items.length && row.w + space + ww > maxW) rows.push({ items: [w], w: ww });
    else {
      row.w += (row.items.length ? space : 0) + ww;
      row.items.push(w);
    }
  }
  const lh = f.size * (o.lineHeight ?? 1.0);
  const y0 = cy - ((rows.length - 1) * lh) / 2 + f.size * 0.34;
  const placed: { text: string; x: number; y: number; w: number; t0: number; i: number }[] = [];
  rows.forEach((row, ri) => {
    let x = cx - row.w / 2;
    for (const w of row.items) {
      const st = o.styleFor?.(w.text, w.i) ?? {};
      const ff = { ...f, ...(st.font ?? {}) };
      const ww = measure(c, ff, w.text);
      flyText(c, ff, w.text, x, y0 + ri * lh, F.c.t, w.t0 - 0.04, { ...o, ...st, align: 'left' });
      placed.push({ text: w.text, x, y: y0 + ri * lh, w: ww, t0: w.t0, i: w.i });
      x += ww + space;
    }
  });
  return placed;
}

/**
 * One shot per lead line of a section: shot i runs from just ahead of line i
 * to just ahead of line i+1 (the first from the section start, the last to
 * its end). p is 0..1 through the shot; `cut` is when it began.
 */
export function lineShots(F: F, id: string, n: number, lead = 0.08) {
  const { c } = F;
  const [s0, s1] = c.range(id);
  const ls = c.linesIn(id).filter((l) => l.voice === 'lead').slice(0, n);
  const starts = ls.map((l, i) => (i === 0 ? s0 : l.t0 - lead));
  starts.push(s1);
  let shot = 0;
  while (shot < ls.length - 1 && c.t >= starts[shot + 1]) shot++;
  const p = Math.max(0, Math.min(1, (c.t - starts[shot]) / (starts[shot + 1] - starts[shot])));
  return { shot, p, cut: starts[shot] };
}
