import { clamp01, smooth, easeOutBack, hash, lerp } from '../../../kit/anim.ts';
import { fitText, drawFitted, withoutTextAudit } from '../../../kit/fit.ts';
import { appIcon, type IconKind } from '../../../heroes/mn-ui.ts';
import { drawOrb } from '../../../heroes/mn-orb.ts';
import { MN } from '../palette.ts';
import { V2 } from '../copy.ts';
import type { V2Times } from './v2-time.ts';
import { rrect, label, statusBar, captionCard, setTrack, haptic, PT_W, PT_H, SANS, SERIF, MONO, type C2 } from './v2-ui.ts';

/**
 * M5 (builder C): "A little crypto here, a lobbyist there, a freelance coding task".
 *
 *   drawMoney(c, t, T)   three notifications land on the beat ("crypto", "lobbyist", "freelance"), each
 *                        a BANKNOTE: the medium rendered as real intaglio print on rag paper with
 *                        security fibres: a guilloche border and two spirograph rosettes in fine line, a
 *                        portrait oval left empty with the orb's glow in it, engraved shading lines, the
 *                        bank's name in engraved serif caps, a legend, the serial number, denomination
 *                        numerals, and a line of microprint (SABLE-MINI · HERE FOR YOU) that only reads at
 *                        macro. Each note is a notification (its app, its line); they stack, newest on
 *                        top, the phone jolting on each. Caption: money and influence, in small pieces.
 *
 * Draws in phone points. Words: copy.ts V2.money.
 */

// ---------------------------------------------------------------- tweakables
/** a note's size (pt), the stack's top and the gap between notes */
export const NOTE = { w: 358, h: 140, x: 16, top: 150, gap: 12 };
/** HOW A NOTE ARRIVES (sweep 10 round 6; `?mnnote=0` on the URL shows the old one). `lead`: it lands this long before
 *  its word (s); `dur`: its arrival takes this long; `from`: it starts this far above its slot (pt) and fades in over the
 *  first half; `room`: 1 = the older notes start making room when the new one starts to arrive (0: only once it has
 *  landed). Old: each note set off 0.42 s before its word from above the screen's top, slid down across the status bar
 *  and the camera hole and landed 0.12 s early on top of the note below, which then slid out from under it. Now it
 *  comes into its own slot from just above, under the status bar, on the word, and the stack makes room as it comes */
const NOTE_OLD = typeof location !== 'undefined' && location.search.includes('mnnote=0');
const NOTE_IN = NOTE_OLD ? { lead: 0.12, dur: 0.3, from: NOTE.h + 200, room: 0 } : { lead: 0.03, dur: 0.24, from: 64, room: 1 };
const LAND_LEAD = NOTE_IN.lead;
/** the inks: one per note (intaglio green, sepia, slate) */
const INKS = ['#3F5E4A', '#6A4E36', '#3E4A62'];
const ICONS: IconKind[] = ['wallet', 'calendar', 'payroll'];
/** the portrait oval (fractions of the note, radii in pt) */
const OVAL = { x: 0.17, y: 0.58, rx: 30, ry: 38 };

let notes: HTMLCanvasElement[] = [];
const PPT = 3;

/** a hypotrochoid rosette (spirograph): fine closed curves, as a geometric lathe engraves them */
function rosette(g: C2, x: number, y: number, R: number, ink: string, seed: number) {
  g.save();
  g.strokeStyle = ink;
  g.lineWidth = 0.32;
  const layers = 3;
  for (let L = 0; L < layers; L++) {
    const Rr = R * (1 - L * 0.24);
    const r = Rr * (0.27 + 0.04 * L + (seed % 3) * 0.01);
    const d = r * (1.1 + L * 0.15);
    g.globalAlpha = 0.85 - L * 0.18;
    g.beginPath();
    const n = 1400;
    const turns = Math.round(Rr / gcd(Math.round(Rr * 10), Math.round(r * 10)) * 10) || 30;
    const tMax = Math.PI * 2 * Math.min(40, turns);
    for (let i = 0; i <= n; i++) {
      const th = (i / n) * tMax;
      const px = x + (Rr - r) * Math.cos(th) + d * Math.cos(((Rr - r) / r) * th);
      const py = y + (Rr - r) * Math.sin(th) - d * Math.sin(((Rr - r) / r) * th);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();
  }
  g.restore();
}
function gcd(a: number, b: number): number {
  return b === 0 ? Math.max(1, a) : gcd(b, a % b);
}

/** a guilloche band between two rounded rects: interlaced sine ropes */
function guillocheBorder(g: C2, w: number, h: number, inset: number, band: number, ink: string) {
  g.save();
  g.strokeStyle = ink;
  g.lineWidth = 0.3;
  const per = 2 * (w + h - 4 * inset);
  const n = 1800;
  const pt = (s: number) => {
    // a point at arc length s round the band's centre line, with its outward normal
    const x0 = inset;
    const y0 = inset;
    const W = w - 2 * inset;
    const H = h - 2 * inset;
    s = ((s % per) + per) % per;
    if (s < W) return [x0 + s, y0, 0, -1];
    if (s < W + H) return [x0 + W, y0 + (s - W), 1, 0];
    if (s < 2 * W + H) return [x0 + W - (s - W - H), y0 + H, 0, 1];
    return [x0, y0 + H - (s - 2 * W - H), -1, 0];
  };
  for (let k = 0; k < 6; k++) {
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * per;
      const [x, y, nx, ny] = pt(s);
      const off = Math.sin((s / per) * Math.PI * 2 * 90 + k * 1.05) * band * 0.5 * Math.cos((s / per) * Math.PI * 2 * 6 + k);
      if (i === 0) g.moveTo(x + nx * off, y + ny * off);
      else g.lineTo(x + nx * off, y + ny * off);
    }
    g.closePath();
    g.stroke();
  }
  g.restore();
}

/** paint one note (static art, once): the whole banknote face at PPT px per point */
function paintNote(i: number) {
  const n = V2.money.notes[i];
  const ink = INKS[i];
  const W = NOTE.w;
  const H = NOTE.h;
  const cv = document.createElement('canvas');
  cv.width = W * PPT;
  cv.height = H * PPT;
  const g = cv.getContext('2d')!;
  g.scale(PPT, PPT);
  // rag paper: warm off-white, a faint under-print wash, security fibres
  rrect(g, 0, 0, W, H, 14);
  g.clip();
  const pg = g.createLinearGradient(0, 0, W, H);
  pg.addColorStop(0, '#D8D2BC');
  pg.addColorStop(1, '#C9C2A9');
  g.fillStyle = pg;
  g.fillRect(0, 0, W, H);
  // the offset under-print: a soft rainbow-ish wash in the ink's family
  const wash = g.createRadialGradient(W * 0.32, H * 0.5, 4, W * 0.32, H * 0.5, W * 0.5);
  wash.addColorStop(0, 'rgba(199,166,255,0.22)');
  wash.addColorStop(1, 'rgba(199,166,255,0)');
  g.fillStyle = wash;
  g.fillRect(0, 0, W, H);
  for (let k = 0; k < 60; k++) {
    g.strokeStyle = hash(k * 3.1 + i) > 0.5 ? 'rgba(200,40,60,0.35)' : 'rgba(40,70,200,0.3)';
    g.lineWidth = 0.25;
    const x = hash(k * 1.7 + i * 9) * W;
    const y = hash(k * 2.9 + i * 5) * H;
    const a = hash(k * 4.3) * Math.PI;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3 + 1, x + Math.cos(a) * 5, y + Math.sin(a) * 5);
    g.stroke();
  }
  // fine background lines (the intaglio's tint lines): a wavy horizontal field
  g.save();
  g.strokeStyle = ink;
  g.globalAlpha = 0.18;
  g.lineWidth = 0.22;
  for (let y = 8; y < H - 6; y += 1.6) {
    g.beginPath();
    for (let x = 6; x <= W - 6; x += 3) {
      const yy = y + Math.sin(x * 0.09 + y * 0.05) * 0.8;
      if (x === 6) g.moveTo(x, yy);
      else g.lineTo(x, yy);
    }
    g.stroke();
  }
  g.restore();
  // the border
  guillocheBorder(g, W, H, 7, 6, ink);
  g.strokeStyle = ink;
  g.lineWidth = 0.6;
  rrect(g, 13, 13, W - 26, H - 26, 8);
  g.stroke();
  // rosettes, right side and lower left
  rosette(g, W - 56, H * 0.56, 34, ink, i * 7 + 2);
  // the portrait oval: engraved concentric lines, empty, the orb's glow inside
  const ox = OVAL.x * W;
  const oy = OVAL.y * H;
  const orx = OVAL.rx;
  const ory = OVAL.ry;
  g.save();
  g.beginPath();
  g.ellipse(ox, oy, orx, ory, 0, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = '#D6D0B9';
  g.fillRect(ox - orx, oy - ory, orx * 2, ory * 2);
  g.strokeStyle = ink;
  g.lineWidth = 0.28;
  for (let k = 0; k < 22; k++) {
    g.globalAlpha = 0.6 - k * 0.022;
    g.beginPath();
    g.ellipse(ox, oy, Math.max(0.5, orx - k * 1.3), Math.max(0.5, ory - k * 1.65), 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = ink;
  g.lineWidth = 1.1;
  g.beginPath();
  g.ellipse(ox, oy, orx, ory, 0, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 0.4;
  g.beginPath();
  g.ellipse(ox, oy, orx + 2.5, ory + 2.5, 0, 0, Math.PI * 2);
  g.stroke();
  // engraved bank name across the top, the legend under it
  setTrack(g, 0);
  const bank = fitText(g, V2.money.bank, { x: 24, y: 16, w: W - 120, h: 20 }, { id: 'mini/v2/money/bank', family: SERIF, weight: 700, maxSize: 15, minSize: 7, align: 'left', tracking: 0.12, padding: 1 });
  g.fillStyle = ink;
  drawFitted(g, bank);
  setTrack(g, 0);
  const leg = fitText(g, V2.money.legend, { x: 24, y: 34, w: W - 130, h: 11 }, { id: 'mini/v2/money/legend', family: SERIF, weight: 500, italic: true, maxSize: 7.5, minSize: 4, align: 'left', padding: 0.5 });
  drawFitted(g, leg);
  // the microprint: a line of tiny repeated text under the legend (only legible at macro)
  g.save();
  g.font = `600 2.1px "${MONO}"`;
  g.fillStyle = ink;
  g.globalAlpha = 0.9;
  // as many repeats as fit the line exactly (microprint runs edge to edge of its band)
  let micro = '';
  for (const ch of V2.money.micro.repeat(20)) {
    if (g.measureText(micro + ch).width > W - 212) break;
    micro += ch;
  }
  g.fillText(micro, 104, 50);
  g.restore();
  // the serial number (red, mono), top right
  g.fillStyle = '#A0282E';
  g.font = `600 9px "${MONO}"`;
  g.textAlign = 'right';
  g.fillText(`${V2.money.serial} ${'ABC'[i]}`, W - 22, 30);
  g.textAlign = 'left';
  // the denomination, big engraved numerals, lower right (over the rosette) and small at upper left of the oval
  const den = fitText(g, n.value, { x: W - 116, y: H - 66, w: 98, h: 48 }, { id: 'mini/v2/money/den', family: SERIF, weight: 800, maxSize: 44, minSize: 14, align: 'right', padding: 1 });
  g.fillStyle = '#D8D2BC';
  g.lineWidth = 2.4;
  g.strokeStyle = '#D8D2BC';
  drawFitted(g, den, true);
  g.fillStyle = ink;
  drawFitted(g, den);
  return cv;
}

/** the y (pt) of note i's top at time t (stack: newest on top, older pushed down) */
export function noteY(i: number, t: number, lands: number[]) {
  // how many notes have landed after this one (each pushes it down a slot)
  let y = NOTE.top;
  for (let j = i + 1; j < lands.length; j++) y += (NOTE.h + NOTE.gap) * easeOutBack(clamp01((t - (lands[j] - NOTE_IN.room * NOTE_IN.dur)) / 0.35), 1.1);
  return y;
}

export function noteLands(T: V2Times) {
  return V2.money.notes.map((n) => (T as unknown as Record<string, number>)[n.word] - LAND_LEAD);
}

export function drawMoney(c: C2, t: number, T: V2Times) {
  if (!notes.length) notes = V2.money.notes.map((_, i) => paintNote(i));
  const lands = noteLands(T);
  c.fillStyle = '#0D0C11';
  c.fillRect(0, 0, PT_W, PT_H);
  // a soft wallpaper glow (the home screen behind the notifications)
  const wg = c.createRadialGradient(PT_W * 0.5, PT_H * 0.45, 20, PT_W * 0.5, PT_H * 0.5, PT_H * 0.6);
  wg.addColorStop(0, '#2A2038');
  wg.addColorStop(1, '#0D0C11');
  c.fillStyle = wg;
  c.fillRect(0, 0, PT_W, PT_H);
  statusBar(c);
  // oldest first: the newest lands ON TOP of the stack (drawn the other way, the older note covered it as it slid down)
  for (let i = 0; i < V2.money.notes.length; i++) {
    const k = clamp01((t - (lands[i] - NOTE_IN.dur)) / NOTE_IN.dur);
    if (k <= 0) continue;
    const n = V2.money.notes[i];
    const drop = (1 - easeOutBack(k, 1.15)) * -NOTE_IN.from;
    const y = noteY(i, t, lands) + drop;
    const jolt = haptic(t, lands[i], 1.5);
    c.save();
    c.translate(NOTE.x + jolt, y);
    c.globalAlpha = smooth(k * 2);
    // shadow, then the printed note
    c.shadowColor = 'rgba(0,0,0,0.6)';
    c.shadowBlur = 22;
    c.shadowOffsetY = 8;
    rrect(c, 0, 0, NOTE.w, NOTE.h, 14);
    c.fillStyle = '#D2CCB5';
    c.fill();
    c.shadowColor = 'transparent';
    c.drawImage(notes[i], 0, 0, NOTE.w, NOTE.h);
    // the orb's glow in the empty portrait oval (live: it breathes)
    const ox = NOTE.w * OVAL.x;
    const oy = NOTE.h * OVAL.y;
    c.save();
    c.beginPath();
    c.ellipse(ox, oy, OVAL.rx - 1, OVAL.ry - 1, 0, 0, Math.PI * 2);
    c.clip();
    c.globalCompositeOperation = 'multiply';
    const og = c.createRadialGradient(ox, oy, 2, ox, oy, 40);
    og.addColorStop(0, 'rgba(199,166,255,0.9)');
    og.addColorStop(0.6, 'rgba(255,143,163,0.35)');
    og.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = og;
    c.fillRect(ox - 40, oy - 45, 80, 90);
    c.restore();
    drawOrb(c, ox, oy, 13, { t, halo: 0.5, glow: 0.7 });
    // the notification: the app's icon and name in a cartouche, its line in the band under the bank's name
    const words = () => {
      appIcon(c, 112, 58, 22, ICONS[i]);
      label(c, n.app.toUpperCase(), 140, 69, 110, { id: 'mini/v2/money/app', size: 11, weight: 750, color: INKS[i], tracking: 0.08 });
      const fr = fitText(c, n.title, { x: 112, y: 84, w: 150, h: 34 }, { id: 'mini/v2/money/title', family: SANS, weight: 650, maxSize: 12.5, minSize: 7, align: 'left', valign: 'top', lineHeight: 1.12, padding: 1 });
      c.fillStyle = '#1E1C18';
      drawFitted(c, fr);
    };
    // while a note drops in from above the screen its words are meant to be cut by the screen's top edge: exempt
    // from the text-fit audit only until it lands (as the chapel's banner)
    if (k < 1) withoutTextAudit(words);
    else words();
    c.restore();
  }
  const kc = clamp01((t - (T.coding - 0.1)) / 0.4);
  captionCard(c, V2.money.caption, { x: 16, y: NOTE.top + 3 * (NOTE.h + NOTE.gap), w: 358, h: 46 }, kc, { id: 'mini/v2/money/caption' });
}
