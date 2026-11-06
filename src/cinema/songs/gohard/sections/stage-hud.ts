import type { Cinema } from '../../../cinema.ts';
import { HUD_TYPE, hudWrap, wrapHud, hudBacking } from './hud-type.ts';

/**
 * HUD for the lecture stage (intro, break, outro; builder A): 1960s caper
 * title-card chips. A cut-paper label (cream card, black Big Shoulders caps,
 * an italic Fraunces note under it) on a thin leader to a point in the scene.
 * Red for threats. Every word comes from copy.ts.
 */

export type TagTone = 'cream' | 'red' | 'blue';
const TONE: Record<TagTone, { card: string; ink: string; line: string; sub: string; glow: string }> = {
  cream: { card: '#EFE4C8', ink: '#111012', line: 'rgba(239,228,200,0.9)', sub: 'rgba(239,228,200,0.92)', glow: '#FFE7B0' },
  red: { card: '#C8231B', ink: '#FFF4E4', line: 'rgba(255,80,64,0.95)', sub: 'rgba(255,214,200,0.95)', glow: '#FF3B2F' },
  blue: { card: '#3D7BFF', ink: '#05070B', line: 'rgba(120,170,255,0.95)', sub: 'rgba(200,220,255,0.95)', glow: '#3D7BFF' },
};

/** a tag's card stays at least this far from the frame's edges (design px; the house rule is 64) */
const TAG_SAFE = 64;
/** a tag's italic note is never set below this (design px; it was 22 x k, ~7 px x-height at 720p): "out of its sealed
 *  test", "hacked", "70,000+ messages" read on a phone (hud-type.ts sets the HUD's other sizes) */
const TAG_SUB_MIN = 30;

const ls = (c: CanvasRenderingContext2D, px: number) => ((c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`);

/**
 * A tag: a dot on the target (x, y), a leader to (lx, ly), the card beside it.
 * a = 0..1 (the card slides and the leader draws as it rises), k = size.
 */
export function tag(cin: Cinema, x: number, y: number, lx: number, ly: number, label: string, sub: string, a: number, tone: TagTone = 'cream', k = 1) {
  if (a <= 0.01) return;
  const c = cin.hud;
  const g = cin.glow;
  const T = TONE[tone];
  const right = lx >= x;
  // keep the card (and its note) at least TAG_SAFE from the frame's edges: slide the leader's end so the card fits
  {
    const fs0 = 30 * k;
    c.save();
    c.font = `800 ${fs0}px "Big Shoulders Display"`;
    ls(c, fs0 * 0.06);
    let w = c.measureText(label).width + 24 * k;
    if (sub) {
      c.font = `italic 460 ${Math.max(22 * k, TAG_SUB_MIN)}px "Fraunces"`;
      ls(c, 0);
      w = Math.max(w, c.measureText(sub).width + 2 * k);
    }
    c.restore();
    const lo = right ? TAG_SAFE : TAG_SAFE + w;
    const hi = right ? cin.W - TAG_SAFE - w : cin.W - TAG_SAFE;
    if (hi > lo) lx = Math.min(hi, Math.max(lo, lx));
  }
  const draw = Math.min(1, a * 1.6);
  const ex = x + (lx - x) * draw;
  const ey = y + (ly - y) * draw;
  c.save();
  c.globalAlpha = Math.min(1, a * 2);
  c.strokeStyle = T.line;
  c.lineWidth = 1.6 * k;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(ex, ey);
  c.stroke();
  c.fillStyle = T.line;
  c.beginPath();
  c.arc(x, y, 4.2 * k, 0, Math.PI * 2);
  c.fill();
  c.restore();
  const ca = Math.max(0, (a - 0.35) / 0.65);
  if (ca <= 0) return;
  const fs = 30 * k;
  c.save();
  c.font = `800 ${fs}px "Big Shoulders Display"`;
  ls(c, fs * 0.06);
  const tw = c.measureText(label).width;
  const pad = 12 * k;
  const bw = tw + pad * 2;
  const bh = fs * 1.18;
  const bx = right ? lx : lx - bw;
  const by = ly - bh / 2 + (1 - ca) * 10 * k;
  c.globalAlpha = ca;
  // the card, a hair crooked (cut by hand)
  c.translate(bx + bw / 2, by + bh / 2);
  c.rotate((right ? -1 : 1) * 0.012);
  c.fillStyle = 'rgba(0,0,0,0.45)';
  c.fillRect(-bw / 2 + 4 * k, -bh / 2 + 5 * k, bw, bh);
  c.fillStyle = T.card;
  c.fillRect(-bw / 2, -bh / 2, bw, bh);
  c.fillStyle = T.ink;
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.fillText(label, 0, fs * 0.04);
  c.restore();
  // a soft bloom on the card's arrival
  g.save();
  g.globalAlpha = ca * (1 - ca) * 0.8;
  g.fillStyle = T.glow;
  g.fillRect(bx, by, bw, bh);
  g.restore();
  if (sub) {
    c.save();
    c.globalAlpha = ca;
    const subPx = Math.max(22 * k, TAG_SUB_MIN);
    c.font = `italic 460 ${subPx}px "Fraunces"`;
    // a soft card, so the note reads over the hot glass (sweep 8: "70,000+ messages", 1.2:1 on the lit bubbles in 9:16)
    const subW = c.measureText(sub).width;
    const subX = right ? bx + 2 * k : bx + bw - 2 * k;
    hudBacking(c, right ? subX : subX - subW, by + bh + 8 * k, right ? subX + subW : subX, by + bh + 8 * k + subPx * 1.05, ca);
    c.fillStyle = T.sub;
    c.textAlign = right ? 'left' : 'right';
    c.textBaseline = 'top';
    c.shadowColor = 'rgba(0,0,0,0.8)';
    c.shadowBlur = 8 * k;
    c.fillText(sub, right ? bx + 2 * k : bx + bw - 2 * k, by + bh + 8 * k);
    c.restore();
  }
}

/**
 * A mono receipt (sources, conditions) with a dark backing so it reads on any set, at HUD_TYPE.body (× k), each line
 * wrapped to the frame's HUD width (hud-type.ts). Returns the y just under its last row, so a second receipt can stack.
 */
export function receipt(cin: Cinema, x: number, y: number, lines: string[], a: number, align: 'left' | 'right' | 'center' = 'left', k = 1) {
  const size = Math.round(HUD_TYPE.body * k);
  const pitch = size * HUD_TYPE.lead;
  const c = cin.hud;
  c.save();
  c.font = `500 ${size}px "Martian Mono"`;
  ls(c, 0.5);
  // each source line wraps on its own; its continuation rows keep its colour
  const rows: { text: string; first: boolean }[] = [];
  lines.forEach((ln, i) => wrapHud(c, [ln], hudWrap(cin.W, cin.portrait)).forEach((r) => rows.push({ text: r, first: i === 0 })));
  if (a > 0.01) {
    // a soft dark card behind the block, so it reads over the typewriter's lit paper and the bright stage
    const w = Math.max(...rows.map((r) => c.measureText(r.text).width));
    const x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    hudBacking(c, x0, y, x0 + w, y + rows.length * pitch - (pitch - size), a);
    c.globalAlpha = a;
    c.textAlign = align;
    c.textBaseline = 'top';
    rows.forEach((r, i) => {
      c.shadowColor = 'rgba(0,0,0,0.9)';
      c.shadowBlur = 10;
      c.fillStyle = r.first ? 'rgba(239,228,200,0.92)' : 'rgba(239,228,200,0.66)';
      c.fillText(r.text, x, y + i * pitch);
    });
  }
  ls(c, 0);
  c.restore();
  return y + rows.length * pitch;
}

/** the film slate, top left (HUD_TYPE.fine) */
export function slate(cin: Cinema, text: string, a: number) {
  if (a <= 0.01) return;
  const c = cin.hud;
  c.save();
  c.globalAlpha = a;
  c.font = `500 ${HUD_TYPE.fine}px "Martian Mono"`;
  ls(c, 1.5);
  c.fillStyle = 'rgba(239,228,200,0.6)';
  c.textBaseline = 'top';
  c.fillText(text, 64, 56);
  ls(c, 0);
  c.restore();
}

/**
 * A soft dark band behind the read-along (a gradient up from the bottom of the frame) so the dim, not-yet-sung
 * words stay readable over a bright set. `top` is the band's top as a fraction of the frame height; a = 0..1.
 */
export function lyricBand(cin: Cinema, top: number, a: number) {
  if (a <= 0.01) return;
  const c = cin.hud;
  const y0 = cin.H * top;
  const g = c.createLinearGradient(0, y0, 0, cin.H);
  g.addColorStop(0, 'rgba(3,2,2,0)');
  g.addColorStop(0.32, `rgba(3,2,2,${(0.74 * a).toFixed(3)})`);
  g.addColorStop(1, `rgba(3,2,2,${(0.88 * a).toFixed(3)})`);
  c.save();
  c.fillStyle = g;
  c.fillRect(0, y0, cin.W, cin.H - y0);
  c.restore();
}
