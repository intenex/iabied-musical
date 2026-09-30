import { clamp, ease, seg } from '../math.ts';
import type { Stage } from '../stage.ts';
import { drawRun, setFont } from '../type.ts';
import type { Theme } from './theme.ts';

/**
 * The specimen-plate frame shared by every video: hairline border,
 * registration marks, plate number, running captions. It's the show's
 * signature, so every song reads as a numbered plate in one field guide.
 */
export interface PlateOpts {
  number: string; // e.g. "III"
  title: string;
  /** 0..1 draw-on progress */
  reveal: number;
  /** 0..1 overall opacity */
  alpha?: number;
  caption?: string;
  captionRight?: string;
  inset?: number;
}

export function plate(s: Stage, th: Theme, o: PlateOpts) {
  const c = s.hud.ctx;
  const a = (o.alpha ?? 1) * clamp(o.reveal * 1.5);
  if (a <= 0.001) return;
  const m = o.inset ?? Math.round(s.u * 3.2);
  const W = s.W;
  const H = s.H;
  c.save();
  c.globalAlpha = a * 0.9;
  c.strokeStyle = th.hair;
  c.lineWidth = 1;
  // border drawn on progressively (perimeter trace)
  const p = ease.inOutCubic(clamp(o.reveal));
  const per = 2 * (W - 2 * m) + 2 * (H - 2 * m);
  let rem = per * p;
  const pts: [number, number][] = [
    [m, m],
    [W - m, m],
    [W - m, H - m],
    [m, H - m],
    [m, m],
  ];
  c.beginPath();
  c.moveTo(m, m);
  for (let i = 1; i < pts.length && rem > 0; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const L = Math.hypot(x1 - x0, y1 - y0);
    const f = Math.min(1, rem / L);
    c.lineTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f);
    rem -= L;
  }
  c.stroke();
  // registration marks
  const r = s.u * 1.1;
  const reg = (x: number, y: number) => {
    c.beginPath();
    c.arc(x, y, r * 0.55, 0, Math.PI * 2);
    c.moveTo(x - r, y);
    c.lineTo(x + r, y);
    c.moveTo(x, y - r);
    c.lineTo(x, y + r);
    c.stroke();
  };
  c.globalAlpha = a * 0.7 * seg(o.reveal, 0.3, 0.8);
  reg(m / 2, m / 2);
  reg(W - m / 2, m / 2);
  reg(m / 2, H - m / 2);
  reg(W - m / 2, H - m / 2);
  // labels
  const fs = Math.max(11, s.u * 1.05);
  const lab = { family: 'Martian Mono' as const, size: fs, weight: 400, tracking: 0.08 };
  c.fillStyle = th.dim;
  c.globalAlpha = a * seg(o.reveal, 0.4, 1);
  const ly = m - fs * 0.7;
  const typed = (txt: string, pr: number) => txt.slice(0, Math.round(txt.length * clamp(pr)));
  drawRun(c, lab, typed(`PLATE ${o.number} · ${o.title.toUpperCase()}`, seg(o.reveal, 0.4, 1)), m, ly);
  drawRun(c, lab, typed('IF ANYONE BUILDS IT · THE MUSICAL', seg(o.reveal, 0.5, 1)), W - m, ly, { align: 'right' });
  if (o.caption) drawRun(c, lab, o.caption, m, H - m + fs * 1.55);
  if (o.captionRight) drawRun(c, lab, o.captionRight, W - m, H - m + fs * 1.55, { align: 'right' });
  c.restore();
}

/** a hairline annotation with a leader line and small mono label */
export function annotate(
  c: CanvasRenderingContext2D,
  th: Theme,
  x: number,
  y: number,
  lx: number,
  ly: number,
  label: string,
  p: number,
  opts: { size?: number; color?: string; align?: 'left' | 'right' } = {},
) {
  if (p <= 0) return;
  const pp = ease.outCubic(clamp(p));
  c.save();
  c.strokeStyle = opts.color ?? th.dim;
  c.fillStyle = opts.color ?? th.dim;
  c.lineWidth = 1;
  // dot
  c.beginPath();
  c.arc(x, y, 2.2, 0, Math.PI * 2);
  c.fill();
  // elbow leader
  const ex = x + (lx - x) * pp;
  const ey = y + (ly - y) * Math.min(1, pp * 1.4);
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + (lx - x) * Math.min(1, pp * 1.4) * 0.35, ey);
  c.lineTo(ex, ey);
  c.stroke();
  const size = opts.size ?? 14;
  setFont(c, { family: 'Martian Mono', size, weight: 400, tracking: 0.04 });
  c.globalAlpha *= seg(p, 0.5, 1);
  const txt = label.slice(0, Math.ceil(label.length * seg(p, 0.45, 1)));
  c.textAlign = opts.align ?? (lx >= x ? 'left' : 'right');
  c.fillText(txt, ex + (c.textAlign === 'left' ? 6 : -6), ey + size * 0.35);
  c.restore();
}

/** rubber stamp: slams in with overshoot, slightly rotated, inky */
export function stamp(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  p: number,
  opts: { size?: number; color?: string; rot?: number; seed?: number } = {},
) {
  if (p <= 0) return;
  const size = opts.size ?? 64;
  const sc = p < 0.25 ? 1.8 - ease.outCubic(p / 0.25) * 0.8 : 1 + Math.sin((p - 0.25) * 30) * 0.02 * (1 - p);
  const alpha = clamp(p * 6) * 0.92;
  c.save();
  c.translate(x, y);
  c.rotate(opts.rot ?? -0.08);
  c.scale(sc, sc);
  c.globalAlpha = alpha;
  const f = { family: 'Big Shoulders Display' as const, size, weight: 800, tracking: 0.06 };
  setFont(c, f);
  const w = c.measureText(text).width;
  c.strokeStyle = opts.color ?? '#FF3B2F';
  c.fillStyle = opts.color ?? '#FF3B2F';
  c.lineWidth = size * 0.07;
  const pad = size * 0.28;
  c.strokeRect(-w / 2 - pad, -size * 0.62 - pad * 0.6, w + pad * 2, size * 1.1 + pad * 1.2);
  c.lineWidth = size * 0.025;
  c.strokeRect(-w / 2 - pad * 0.65, -size * 0.62 - pad * 0.3, w + pad * 1.3, size * 1.1 + pad * 0.6);
  c.textAlign = 'center';
  c.fillText(text, 0, size * 0.32);
  c.restore();
}

/**
 * Knock light out of a region (feathered ellipse) on the glow layer so type
 * placed over bright growth stays legible. Call after drawing the light.
 */
export function knockout(glow: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, strength = 0.85) {
  if (strength <= 0) return;
  glow.save();
  glow.globalCompositeOperation = 'destination-out';
  glow.translate(x, y);
  glow.scale(1, ry / rx);
  const g = glow.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
  g.addColorStop(0, `rgba(0,0,0,${strength})`);
  g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.8})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  glow.fillStyle = g;
  glow.beginPath();
  glow.arc(0, 0, rx, 0, Math.PI * 2);
  glow.fill();
  glow.restore();
}
