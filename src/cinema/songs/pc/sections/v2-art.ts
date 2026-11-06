import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { PC } from '../palette.ts';

/**
 * V2's HUD tags (builder C): museum-style engraved label plates that point at a part of the core cutaway with a
 * thin wire and a brass pin, the way a cutaway model in a museum is labelled. Words come from copy.ts (V2).
 *
 *   drawTag(cin, { title, sub?, kind? }, pin, plate, a)
 *     pin    the point the wire touches (HUD design px, from cin.project) or null (no wire)
 *     plate  the plate's centre (HUD px; kept inside the 64 px safe margin)
 *     a      0..1 reveal (the plate drops in, then the wire draws to the pin)
 *   kind: 'black' (Bakelite, white engraved), 'red' (warning: red enamel, white), 'brass' (brass, dark engraved)
 */

export interface TagSpec {
  title: string;
  sub?: string;
  kind?: 'black' | 'red' | 'brass';
}

/** the safe margin to the frame edge (docs/08-quality-bar.md: ≥ 64 px) */
const SAFE = 72;
/** the lyric band (v2's lyrics sit low): a plate never comes below this fraction of the frame's height */
const LYRIC_TOP = { landscape: 0.76, portrait: 0.77 };

export function tagSize(cin: Cinema, spec: TagSpec) {
  const w = cin.portrait ? Math.min(cin.W - 2 * SAFE, 640) : Math.min(cin.W * 0.32, 600);
  const h = spec.sub ? (cin.portrait ? 176 : 158) : cin.portrait ? 96 : 80;
  return { w, h };
}

export function drawTag(cin: Cinema, spec: TagSpec, pin: { x: number; y: number } | null, plate: { x: number; y: number }, a: number) {
  if (a <= 0.001) return;
  const c = cin.hud;
  const { w, h } = tagSize(cin, spec);
  const cx = Math.max(SAFE + w / 2, Math.min(cin.W - SAFE - w / 2, plate.x));
  const floor = cin.H * (cin.portrait ? LYRIC_TOP.portrait : LYRIC_TOP.landscape) - h / 2 - 12;
  const cy = Math.max(SAFE + h / 2, Math.min(floor, plate.y));
  const drop = Math.min(1, a * 2.2);
  const wire = Math.max(0, Math.min(1, (a - 0.35) / 0.5));
  const kind = spec.kind ?? 'black';
  c.save();
  // the wire: from the plate's nearest edge to the pin, with a brass pin head
  if (pin && wire > 0) {
    const ex = Math.max(cx - w / 2, Math.min(cx + w / 2, pin.x));
    const ey = pin.y < cy - h / 2 ? cy - h / 2 : pin.y > cy + h / 2 ? cy + h / 2 : cy;
    const px = ex + (pin.x - ex) * wire, py = ey + (pin.y - ey) * wire;
    c.globalAlpha = drop;
    c.strokeStyle = 'rgba(10,10,10,0.55)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(ex, ey);
    c.lineTo(px, py);
    c.stroke();
    c.strokeStyle = kind === 'red' ? '#F2D6C8' : '#E9E2CC';
    c.lineWidth = 1.8;
    c.stroke();
    if (wire >= 1) {
      const g = c.createRadialGradient(pin.x - 2, pin.y - 2, 1, pin.x, pin.y, 9);
      g.addColorStop(0, '#FFF1C8');
      g.addColorStop(0.45, PC.brass);
      g.addColorStop(1, '#5a4120');
      c.fillStyle = g;
      c.beginPath();
      c.arc(pin.x, pin.y, 8, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.6)';
      c.lineWidth = 1.5;
      c.stroke();
    }
  }
  // the plate
  const s = 1 + 0.08 * (1 - drop);
  c.globalAlpha = drop;
  c.translate(cx, cy);
  c.scale(s, s);
  const x0 = -w / 2, y0 = -h / 2, r = 7;
  const fill = kind === 'red' ? PC.red : kind === 'brass' ? PC.brass : '#141210';
  // drop shadow
  c.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(c, x0 + 4, y0 + 6, w, h, r);
  c.fill();
  // body with a faint vertical sheen
  const gb = c.createLinearGradient(0, y0, 0, y0 + h);
  gb.addColorStop(0, shade(fill, 1.25));
  gb.addColorStop(0.5, fill);
  gb.addColorStop(1, shade(fill, 0.78));
  c.fillStyle = gb;
  roundRect(c, x0, y0, w, h, r);
  c.fill();
  // bevel
  c.strokeStyle = 'rgba(255,255,255,0.22)';
  c.lineWidth = 2;
  roundRect(c, x0 + 1.5, y0 + 1.5, w - 3, h - 3, r - 1);
  c.stroke();
  c.strokeStyle = 'rgba(0,0,0,0.5)';
  c.lineWidth = 1.5;
  roundRect(c, x0 + 5, y0 + 5, w - 10, h - 10, r - 3);
  c.stroke();
  // screws
  for (const sx of [x0 + 18, x0 + w - 18]) {
    c.fillStyle = kind === 'brass' ? '#6b5028' : '#8f9397';
    c.beginPath();
    c.arc(sx, 0, 5.5, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.7)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(sx - 4, -1.5);
    c.lineTo(sx + 4, 1.5);
    c.stroke();
  }
  // engraved words: a dark cut with a light lower lip (or white core on black/red)
  const ink = kind === 'brass' ? '#2a1d0c' : '#F1ECDF';
  const pad = 40;
  const tb = spec.sub ? { x: x0 + pad, y: y0 + 8, w: w - 2 * pad, h: h * 0.46 } : { x: x0 + pad, y: y0 + 8, w: w - 2 * pad, h: h - 16 };
  const tr = fitText(c, spec.title, tb, {
    id: `pc/v2/tag/${spec.title}`, family: 'Big Shoulders Display', weight: 800, maxSize: cin.portrait ? 64 : 54, minSize: 22, upper: true, align: 'center', maxLines: 1, tracking: 0.04,
  });
  const lip = kind === 'brass' ? 'rgba(255,236,190,0.55)' : 'rgba(0,0,0,0.55)';
  c.save();
  c.translate(0, kind === 'brass' ? 1.5 : 2);
  c.fillStyle = lip;
  drawFitted(c, tr);
  c.restore();
  c.fillStyle = ink;
  drawFitted(c, tr);
  if (spec.sub) {
    // (sweep 8: one row at up to 25 px shrank COOLING WATER's long line to about 15 px: two rows, big enough for a phone)
    const sb = { x: x0 + pad, y: y0 + h * 0.5, w: w - 2 * pad, h: h * 0.42 };
    const sr = fitText(c, balanceRows(spec.sub), sb, {
      id: `pc/v2/tag/${spec.title}/sub`, family: 'Inter Tight', weight: 650, maxSize: cin.portrait ? 34 : 29, minSize: 13, upper: true, align: 'center', maxLines: 2, tracking: 0.06,
    });
    c.fillStyle = kind === 'brass' ? 'rgba(42,29,12,0.85)' : kind === 'red' ? 'rgba(255,240,232,0.92)' : 'rgba(236,232,220,0.8)';
    drawFitted(c, sr);
  }
  c.restore();
}

/** two even rows (no lone last word): the break nearest the middle, by letter count */
function balanceRows(text: string) {
  const w = text.split(' ');
  let best = text, worst = Infinity;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(' '), b = w.slice(i).join(' ');
    const m = Math.max(a.length, b.length);
    if (m < worst) {
      worst = m;
      best = `${a}\n${b}`;
    }
  }
  return best;
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
