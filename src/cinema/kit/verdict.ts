import type { Cinema } from '../cinema.ts';

/**
 * THE CALL: the recurring verdict chip of No. 01 "Easy Call" (and any song
 * that sorts claims). A row of split-flap cells in the HUD that riffles and
 * lands on HARD CALL or EASY CALL, with a one-line reason under it.
 *
 *   EASY: bone cells, black type, a Cherenkov tick, lands with a click-flash
 *         (drawn into cin.glow, so it blooms) and stays put. Certain.
 *   HARD: fog cells with a dashed frame; it lands, but a cell or two keeps
 *         re-flipping, because the answer won't hold still. Unknowable.
 *   NO:   signal-red strike (for METAPHOR / SCARE style rejections).
 *
 * Pure function of time. Draw it from a section's hud(ctx, t).
 */

export type CallKind = 'hard' | 'easy' | 'no';

export interface CallOpts {
  /** the reason line under the chip, e.g. "PATH: UNKNOWABLE" */
  sub?: string;
  /** chip text (default by kind: HARD CALL / EASY CALL / NO) */
  label?: string;
  align?: 'left' | 'center' | 'right';
  /** size multiplier (1 = 26 px cells in design units) */
  scale?: number;
  /** when it riffles away (seconds); omit to stay */
  out?: number;
  seed?: number;
  /** 0..1 overall opacity */
  alpha?: number;
  /** the reason line's colour (default: the kind's light ink, for dark sets; pass dark ink on paper) */
  subInk?: string;
}

const FLAP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789?#%/';
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

const STYLE: Record<CallKind, { cell: string; cellHi: string; ink: string; frame: string; tick: string; subInk: string; glow: string }> = {
  easy: { cell: '#E9E3D5', cellHi: '#F7F2E6', ink: '#07090D', frame: 'rgba(236,230,216,0.9)', tick: '#5B8FFF', subInk: 'rgba(236,230,216,0.82)', glow: '#9FC0FF' },
  hard: { cell: 'rgba(40,48,62,0.92)', cellHi: 'rgba(70,82,102,0.95)', ink: '#AEB9CB', frame: 'rgba(160,176,200,0.55)', tick: '#8A96A8', subInk: 'rgba(174,185,203,0.7)', glow: '#6F7F99' },
  no: { cell: 'rgba(26,6,6,0.94)', cellHi: 'rgba(60,10,10,0.95)', ink: '#FF3B2F', frame: 'rgba(255,59,47,0.8)', tick: '#FF3B2F', subInk: 'rgba(255,160,150,0.8)', glow: '#FF3B2F' },
};

/** draw a verdict chip at (x, y) (design units, y = chip centre) that starts landing at t0 */
export function verdict(cin: Cinema, x: number, y: number, kind: CallKind, t: number, t0: number, o: CallOpts = {}) {
  if (t < t0 - 0.05) return;
  const c = cin.hud;
  const g = cin.glow;
  const st = STYLE[kind];
  const label = (o.label ?? (kind === 'easy' ? 'EASY CALL' : kind === 'hard' ? 'HARD CALL' : 'NO')).toUpperCase();
  const k = o.scale ?? 1;
  const cw = 24 * k;
  const ch = 34 * k;
  const gap = 3 * k;
  const n = label.length;
  const W = n * cw + (n - 1) * gap;
  const x0 = o.align === 'left' ? x : o.align === 'right' ? x - W : x - W / 2;
  const seed = o.seed ?? 0;
  const alpha = o.alpha ?? 1;
  const outT = o.out ?? Infinity;
  // chip frame (appears first)
  const fIn = clamp01((t - t0) / 0.14) * (1 - clamp01((t - outT - n * 0.03) / 0.15));
  if (fIn <= 0) return;
  c.save();
  c.globalAlpha = alpha * fIn;
  c.strokeStyle = st.frame;
  c.lineWidth = 1.2 * k;
  if (kind === 'hard') c.setLineDash([5 * k, 4 * k]);
  const pad = 7 * k;
  c.strokeRect(x0 - pad, y - ch / 2 - pad, W + pad * 2, ch + pad * 2);
  c.setLineDash([]);
  // corner ticks
  c.fillStyle = st.tick;
  c.fillRect(x0 - pad - 2 * k, y - ch / 2 - pad - 2 * k, 6 * k, 2 * k);
  c.fillRect(x0 - pad - 2 * k, y - ch / 2 - pad - 2 * k, 2 * k, 6 * k);
  c.restore();
  for (let i = 0; i < n; i++) {
    const target = label[i];
    // a quick cascade: the whole label is down within ~0.25 s of the word
    const land = t0 + 0.06 + i * 0.018 + hash(i * 7.3 + seed) * 0.03;
    const leave = outT + (n - 1 - i) * 0.03;
    let shown = target;
    let flipping = false;
    let phase = 0;
    if (t < land) {
      const rate = 26;
      const f = Math.floor((t - t0) * rate + i * 3 + seed * 11);
      shown = FLAP[Math.floor(hash(f * 1.7 + i) * FLAP.length)];
      flipping = true;
      phase = ((t - t0) * rate) % 1;
    } else if (kind === 'hard') {
      // the answer won't hold still: now and then ONE cell re-flips in a short
      // burst (never two at once, so HARD CALL stays readable in any still)
      // (letters only, and the landed label holds for a beat first)
      const u = t * 2.4 + seed;
      const slot = Math.floor(u);
      const pick = Math.floor(hash(slot * 5.1 + seed) * n);
      if (t > land + 0.6 && u - slot < 0.3 && i === pick && target !== ' ' && hash(slot * 9.7 + seed) > 0.45) {
        const f = Math.floor(t * 24 + i);
        shown = FLAP[Math.floor(hash(f * 3.1 + i) * 26)];
        flipping = true;
        phase = (t * 24) % 1;
      }
    }
    if (t > leave) {
      if (t > leave + 0.12) continue;
      flipping = true;
      phase = ((t - leave) / 0.12) % 1;
      shown = ' ';
    }
    if (target === ' ' && !flipping) continue;
    const cx = x0 + i * (cw + gap);
    const top = y - ch / 2;
    c.save();
    c.globalAlpha = alpha * fIn;
    // cell
    c.fillStyle = st.cell;
    c.fillRect(cx, top, cw, ch);
    // the falling top half while flipping
    if (flipping) {
      const sq = Math.abs(Math.cos(phase * Math.PI));
      c.fillStyle = st.cellHi;
      c.fillRect(cx, top + (ch / 2) * (1 - sq), cw, (ch / 2) * sq);
    }
    c.font = `700 ${Math.round(ch * 0.62)}px "Martian Mono"`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = st.ink;
    c.fillText(shown, cx + cw / 2, y + ch * 0.03);
    // the split line
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fillRect(cx, y - 0.6 * k, cw, 1.2 * k);
    c.restore();
    // landing click-flash (blooms)
    const flash = t >= land ? Math.exp(-(t - land) / 0.09) : 0;
    if (flash > 0.02 && kind !== 'hard') {
      g.save();
      g.globalAlpha = alpha * flash * 0.9;
      g.fillStyle = st.glow;
      g.fillRect(cx - 2 * k, top - 2 * k, cw + 4 * k, ch + 4 * k);
      g.restore();
    }
  }
  // the reason line types on after the chip lands
  if (o.sub) {
    const land = t0 + 0.06 + n * 0.018 + 0.08;
    const typed = Math.floor(clamp01((t - land) / Math.max(0.2, o.sub.length * 0.018)) * o.sub.length);
    const subOut = 1 - clamp01((t - outT) / 0.15);
    if (typed > 0 && subOut > 0) {
      c.save();
      c.globalAlpha = alpha * subOut;
      c.font = `500 ${Math.round(12.5 * k)}px "Martian Mono"`;
      c.textBaseline = 'top';
      c.textAlign = o.align === 'right' ? 'right' : o.align === 'center' ? 'center' : 'left';
      c.fillStyle = o.subInk ?? st.subInk;
      const sx = o.align === 'right' ? x0 + W + pad : o.align === 'center' ? x0 + W / 2 : x0 - pad;
      c.fillText(o.sub.slice(0, typed) + (typed < o.sub.length && Math.floor(t * 12) % 2 ? '▌' : ''), sx, y + ch / 2 + pad + 8 * k);
      c.restore();
    }
  }
}
