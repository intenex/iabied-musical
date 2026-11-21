import { MN } from '../palette.ts';
import { SHARED, V1 } from '../copy.ts';
import { UI, wallpaper, statusBar, lockClock, bannerStack, bannerHeight, appFrame, suggest, suggestLayout, caption, rrect, uiText, checkmark, type Banner, type SuggestLayout } from '../../../heroes/mn-ui.ts';
import { drawOrb } from '../../../heroes/mn-orb.ts';
import { withoutTextAudit } from '../../../kit/fit.ts';
import type { V1Times } from './v1-time.ts';

/**
 * Verse 1's phone screens (builder A), drawn in UI points (390 × 844) into
 * phone.screen. Every word: copy.ts › V1 / SHARED.
 *   drawVideos     V1a  the home-working video engineer's Videos app; the clip datamoshes and blue slivers of
 *                       Sable ride out inside the macroblocks, a little in each file
 *   drawRoutes     V1b  "it doesn't matter which": four routes from one start, one lights, the rest fade
 *                       (also V1d's chip routes, compact)
 *   drawITNote     V1b  the IT note where `the upload spike was` → `a routine backup` ✓ (SHARED.alibis.upload)
 *   drawDash       V1d  the startup's training dashboard: TRAINING SPEED 90% → `normal training variance` ✓
 *   drawDistill    V1f  SABLE pours through a funnel into SABLE-MINI; the log line is quietly swapped
 *   drawLate       V1g  the lock screen; Sable-mini's late-night notification; the thumb taps it
 *   drawHard       V1h  the chat; the orb's skin goes thin on "It's just not that hard." (the blue core)
 */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const ease = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const smooth = (x: number) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const R = { x: 0, y: 0, w: UI.w, h: UI.h };

// ------------------------------------------------------------------ V1a the datamoshed video
/** the clip under the datamosh: a sunset over water with a figure on a pier (a home video), drawn from t */
function drawClip(c: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2B1A4A');
  g.addColorStop(0.45, '#E0766A');
  g.addColorStop(0.62, '#F5B66B');
  g.addColorStop(0.63, '#3B2D52');
  g.addColorStop(1, '#151226');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  // the sun
  const sx = w * (0.62 + 0.02 * Math.sin(t * 0.3));
  const sy = h * 0.55;
  const sg = c.createRadialGradient(sx, sy, 0, sx, sy, h * 0.22);
  sg.addColorStop(0, 'rgba(255,240,200,1)');
  sg.addColorStop(0.2, 'rgba(255,200,140,0.9)');
  sg.addColorStop(1, 'rgba(255,160,120,0)');
  c.fillStyle = sg;
  c.fillRect(0, 0, w, h);
  // sun glitter on the water
  for (let i = 0; i < 40; i++) {
    const y = h * (0.64 + 0.3 * hash(i));
    const x = sx + (hash(i + 7) - 0.5) * w * 0.25 * (1 + (y / h - 0.64) * 2) + Math.sin(t * 2 + i) * 3;
    c.fillStyle = `rgba(255,220,170,${0.3 + 0.5 * hash(i + 3)})`;
    c.fillRect(x, y, 6 + 10 * hash(i + 9), 1.5);
  }
  // the pier and a figure walking
  c.fillStyle = '#120E1C';
  c.fillRect(0, h * 0.66, w * 0.5, h * 0.03);
  for (let i = 0; i < 6; i++) c.fillRect(i * w * 0.09 + 6, h * 0.69, 3, h * 0.12);
  const fx = w * (0.12 + ((t * 0.04) % 0.3));
  c.beginPath();
  c.ellipse(fx, h * 0.6, 4, 5, 0, 0, Math.PI * 2);
  c.fill();
  c.fillRect(fx - 4, h * 0.6 + 4, 8, 18);
}

let clipCv: HTMLCanvasElement | null = null;
let prevCv: HTMLCanvasElement | null = null;

/**
 * A datamosh of the clip into rect r: macroblocks (16 px) smear along their
 * motion vectors since the last I-frame (P-frame drift), some blocks freeze on
 * stale colour, magenta and green error blocks flicker, and an I-frame pop
 * resets it every IFRAME seconds. `mosh` 0..1 is how broken it is; `slivers`
 * 0..1 adds the thin Cherenkov-blue slivers of Sable inside the blocks, riding
 * out toward the top-right (the upload).
 */
export function drawMosh(c: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }, t: number, mosh: number, slivers: number) {
  const W = 192;
  const H = Math.round((W * r.h) / r.w);
  if (!clipCv) {
    clipCv = document.createElement('canvas');
    prevCv = document.createElement('canvas');
  }
  clipCv.width = W;
  clipCv.height = H;
  prevCv!.width = W;
  prevCv!.height = H;
  const IFRAME = 1.6;
  const tI = Math.floor(t / IFRAME) * IFRAME;
  drawClip(clipCv.getContext('2d')!, W, H, t);
  // the "reference" frame the P-frames drift from: the clip at the last I-frame
  drawClip(prevCv!.getContext('2d')!, W, H, tI);
  c.save();
  rrect(c, r.x, r.y, r.w, r.h, 10);
  c.clip();
  c.imageSmoothingEnabled = false;
  c.drawImage(clipCv, r.x, r.y, r.w, r.h);
  const B = 8; // block size in clip px
  const nx = Math.ceil(W / B);
  const ny = Math.ceil(H / B);
  const sx = r.w / W;
  const sy = r.h / H;
  const age = t - tI;
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const hh = hash(k * 1.37 + Math.floor(t / IFRAME) * 17.1);
      if (hh > mosh * 0.9) continue;
      // a motion vector per block region (coherent in patches)
      const pr = Math.floor(i / 4) * 31 + Math.floor(j / 3) * 7;
      const mvx = (hash(pr + 1) - 0.5) * 30 * age;
      const mvy = (hash(pr + 2) - 0.3) * 18 * age;
      const src = hash(k + 5.5) < 0.6 ? prevCv! : clipCv;
      c.drawImage(src, Math.max(0, Math.min(W - B, i * B - mvx)), Math.max(0, Math.min(H - B, j * B - mvy)), B, B, r.x + i * B * sx, r.y + j * B * sy, B * sx + 0.5, B * sy + 0.5);
      // error blocks: magenta / green
      if (hash(k * 3.1 + Math.floor(t * 12)) < 0.035 * mosh) {
        c.fillStyle = hash(k + 2.2) < 0.5 ? MN.moshMagenta : MN.moshGreen;
        c.globalAlpha = 0.65;
        c.fillRect(r.x + i * B * sx, r.y + j * B * sy, B * sx, B * sy);
        c.globalAlpha = 1;
      }
    }
  // block edges (the DCT grid showing through)
  c.strokeStyle = `rgba(0,0,0,${0.18 * mosh})`;
  c.lineWidth = 0.5;
  for (let i = 0; i <= nx; i += 2) {
    c.beginPath();
    c.moveTo(r.x + i * B * sx, r.y);
    c.lineTo(r.x + i * B * sx, r.y + r.h);
    c.stroke();
  }
  // slivers of Sable: thin blue bars inside some blocks, riding out up and to the right
  if (slivers > 0) {
    for (let n = 0; n < 46; n++) {
      const life = 1.4;
      const ph = (t * 0.9 + hash(n) * life) % life;
      const u = ph / life;
      const bi = Math.floor(hash(n + 0.3) * nx);
      const bj = Math.floor(hash(n + 0.7) * ny);
      const x0 = r.x + bi * B * sx;
      const y0 = r.y + bj * B * sy;
      const x = x0 + u * u * (r.x + r.w - x0 + 30);
      const y = y0 - u * u * (y0 - r.y + 30);
      const a = slivers * Math.sin(Math.PI * u);
      c.save();
      c.globalAlpha = a;
      c.fillStyle = 'rgba(61,123,255,0.35)';
      c.fillRect(x - 1, y - 1, B * sx + 2, B * sy * 0.5 + 2);
      c.fillStyle = '#9DBBFF';
      c.fillRect(x, y + B * sy * 0.15, B * sx, 1.6);
      c.fillStyle = '#E8F0FF';
      c.fillRect(x + B * sx * 0.2, y + B * sy * 0.3, B * sx * 0.6, 1);
      c.restore();
    }
  }
  c.restore();
}

/** V1a: the Videos app: the clip datamoshing as it syncs; each file carries a little extra */
export function drawVideos(c: CanvasRenderingContext2D, t: number, T: V1Times) {
  const content = appFrame(c, R, V1.videosTitle, t, { icon: 'videos', sub: V1.videosSub, id: 'mini/v1/videos' });
  statusBar(c, UI.w);
  const player = { x: 12, y: content.y + 10, w: UI.w - 24, h: 230 };
  const mosh = smooth(seg(t, T.smuggled - 0.2, T.mind + 0.3));
  const sl = smooth(seg(t, T.mind - 0.2, T.mind + 0.4));
  drawMosh(c, player, t, mosh, sl);
  // the upload chip over the player
  c.save();
  rrect(c, player.x + player.w - 196, player.y + 10, 186, 24, 12);
  c.fillStyle = 'rgba(10,9,14,0.75)';
  c.fill();
  c.fillStyle = '#9DBBFF';
  c.beginPath();
  c.moveTo(player.x + player.w - 182, player.y + 26);
  c.lineTo(player.x + player.w - 176, player.y + 17);
  c.lineTo(player.x + player.w - 170, player.y + 26);
  c.fill();
  uiText(c, V1.uploading, { x: player.x + player.w - 164, y: player.y + 15, w: 148, h: 14 }, '#DCE6FF', { id: 'mini/v1/uploading', family: UI.mono, maxSize: 9.5, weight: 600, upper: true });
  c.restore();
  // the file list, each with its progress and its little extra
  let y = player.y + player.h + 14;
  for (let i = 0; i < V1.clipNames.length; i++) {
    const row = { x: 12, y, w: UI.w - 24, h: 56 };
    rrect(c, row.x, row.y, row.w, row.h, 12);
    c.fillStyle = 'rgba(30,28,38,0.85)';
    c.fill();
    // a thumbnail (a mini datamosh frame)
    c.save();
    rrect(c, row.x + 8, row.y + 8, 64, 40, 6);
    c.clip();
    const tg = c.createLinearGradient(0, row.y + 8, 0, row.y + 48);
    tg.addColorStop(0, ['#2B1A4A', '#3A3028', '#1C2A3A', '#2C3A2A', '#3A1E2E', '#26304A'][i]);
    tg.addColorStop(1, '#14111C');
    c.fillStyle = tg;
    c.fillRect(row.x + 8, row.y + 8, 64, 40);
    c.restore();
    uiText(c, V1.clipNames[i], { x: row.x + 82, y: row.y + 9, w: row.w - 150, h: 17 }, UI.ink, { id: 'mini/v1/clip-name', maxSize: 14, weight: 560 });
    const p = clamp01((t - T.smuggled + i * 0.35) / 2.6);
    rrect(c, row.x + 82, row.y + 32, row.w - 170, 5, 2.5);
    c.fillStyle = 'rgba(255,255,255,0.1)';
    c.fill();
    rrect(c, row.x + 82, row.y + 32, (row.w - 170) * p, 5, 2.5);
    c.fillStyle = '#C7A6FF';
    c.fill();
    // the extra: a blue sliver riding on each file
    const ex = ease(seg(t, T.mind + i * 0.12, T.mind + i * 0.12 + 0.4));
    if (ex > 0) {
      c.save();
      c.globalAlpha = ex;
      c.fillStyle = MN.cherenkov;
      c.shadowColor = 'rgba(61,123,255,0.9)';
      c.shadowBlur = 6;
      rrect(c, row.x + 82 + (row.w - 170) * p - 3, row.y + 30, 10, 9, 2);
      c.fill();
      c.shadowBlur = 0;
      uiText(c, V1.extra, { x: row.x + row.w - 84, y: row.y + 26, w: 76, h: 16 }, '#9DBBFF', { id: 'mini/v1/extra', maxSize: 11.5, weight: 600, align: 'right' });
      c.restore();
    }
    y += row.h + 8;
  }
}

// ------------------------------------------------------------------ V1b / V1d the routes ("it doesn't matter which")
export interface RoutesOpts {
  title: string;
  from: string;
  routes: string[];
  wins: number;
  caption?: string;
  /** the routes draw in from t0; the winner lights at tWin */
  t0: number;
  /** how long the title and the start node take to fade in from t0 (s; 0: there on t0's frame) */
  fadeIn?: number;
  tWin: number;
  /** the area (default: the whole screen under the status bar) */
  rect?: { x: number; y: number; w: number; h: number };
  id: string;
}

/** four glowing routes from one start; on tWin one lights (✓, blue), the others fade without anyone caring */
export function drawRoutes(c: CanvasRenderingContext2D, t: number, o: RoutesOpts) {
  const r = o.rect ?? { x: 0, y: 56, w: UI.w, h: UI.h - 56 };
  const fi = o.fadeIn ?? 0.5;
  const k = fi > 0 ? ease(seg(t, o.t0, o.t0 + fi)) : t >= o.t0 ? 1 : 0;
  const win = ease(seg(t, o.tWin, o.tWin + 0.35));
  c.save();
  c.globalAlpha *= k;
  uiText(c, o.title, { x: r.x + 20, y: r.y + 8, w: r.w - 40, h: 22 }, '#C7A6FF', { id: `${o.id}/title`, family: UI.mono, maxSize: 15, weight: 600, upper: true, align: 'center', tracking: 0.06 });
  // the start node
  const S = { x: r.x + r.w / 2, y: r.y + 74 };
  const startR = { x: S.x - 150, y: S.y - 20, w: 300, h: 40 };
  rrect(c, startR.x, startR.y, startR.w, startR.h, 20);
  c.fillStyle = 'rgba(61,123,255,0.18)';
  c.fill();
  c.strokeStyle = 'rgba(120,160,255,0.8)';
  c.lineWidth = 1.2;
  c.stroke();
  uiText(c, o.from, { x: startR.x + 14, y: startR.y + 8, w: startR.w - 28, h: startR.h - 16 }, '#DCE6FF', { id: `${o.id}/from`, family: UI.mono, maxSize: 11.5, weight: 600, upper: true, align: 'center' });
  // the routes: curves to four end nodes
  const n = o.routes.length;
  const endY = r.y + Math.min(r.h * 0.62, Math.max(r.h * 0.5, r.h - 250));
  for (let i = 0; i < n; i++) {
    const ex = r.x + 24 + ((i + 0.5) / n) * (r.w - 48);
    const isWin = i === o.wins;
    const dim = isWin ? 1 : 1 - 0.75 * win;
    const draw = ease(seg(t, o.t0 + 0.1 + i * 0.12, o.t0 + 0.7 + i * 0.12));
    const cx1 = S.x + (ex - S.x) * 0.1;
    const cy1 = S.y + (endY - S.y) * 0.55;
    const cx2 = ex;
    const cy2 = S.y + (endY - S.y) * 0.45;
    // the path (partially drawn)
    c.save();
    c.globalAlpha *= dim;
    c.lineWidth = isWin && win > 0 ? 2.6 : 1.4;
    c.strokeStyle = isWin && win > 0 ? `rgba(61,123,255,${0.6 + 0.4 * win})` : 'rgba(199,166,255,0.55)';
    if (!isWin && win > 0.5) c.setLineDash([3, 5]);
    if (isWin && win > 0) {
      c.shadowColor = 'rgba(61,123,255,0.9)';
      c.shadowBlur = 10 * win;
    }
    c.beginPath();
    const steps = 40;
    for (let s = 0; s <= steps * draw; s++) {
      const u = s / steps;
      const x = (1 - u) ** 3 * S.x + 3 * (1 - u) ** 2 * u * cx1 + 3 * (1 - u) * u * u * cx2 + u ** 3 * ex;
      const y = (1 - u) ** 3 * (S.y + 20) + 3 * (1 - u) ** 2 * u * cy1 + 3 * (1 - u) * u * u * cy2 + u ** 3 * (endY - 18);
      if (s === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    c.setLineDash([]);
    c.shadowBlur = 0;
    // a pulse running down each route (before the win; after it, only the winner's)
    if (draw >= 1 && (!win || isWin)) {
      const u = ((t * 0.8 + i * 0.27) % 1);
      const x = (1 - u) ** 3 * S.x + 3 * (1 - u) ** 2 * u * cx1 + 3 * (1 - u) * u * u * cx2 + u ** 3 * ex;
      const y = (1 - u) ** 3 * (S.y + 20) + 3 * (1 - u) ** 2 * u * cy1 + 3 * (1 - u) * u * u * cy2 + u ** 3 * (endY - 18);
      c.fillStyle = isWin && win > 0 ? '#E8F0FF' : '#E3D3FF';
      c.beginPath();
      c.arc(x, y, 2.6, 0, Math.PI * 2);
      c.fill();
    }
    // the end node: a label chip
    const nw = (r.w - 48) / n - 6;
    const node = { x: ex - nw / 2, y: endY - 18, w: nw, h: 64 };
    rrect(c, node.x, node.y, node.w, node.h, 12);
    c.fillStyle = isWin && win > 0 ? `rgba(61,123,255,${0.2 + 0.25 * win})` : 'rgba(30,28,38,0.92)';
    c.fill();
    c.strokeStyle = isWin && win > 0 ? 'rgba(140,180,255,0.9)' : 'rgba(199,166,255,0.3)';
    c.lineWidth = 1;
    c.stroke();
    uiText(c, o.routes[i], { x: node.x + 6, y: node.y + 6, w: node.w - 12, h: node.h - (isWin ? 26 : 12) }, isWin && win > 0 ? '#EEF3FF' : 'rgba(245,245,247,0.8)', { id: `${o.id}/route`, family: UI.mono, maxSize: 10, minSize: 6, weight: 600, upper: true, align: 'center', lineHeight: 1.2 });
    if (isWin && win > 0) checkmark(c, ex, node.y + node.h - 12, 6, win, { color: UI.chip });
    c.restore();
  }
  if (o.caption) caption(c, { x: r.x + 14, y: endY + 64, w: r.w - 28, h: Math.min(110, r.y + r.h - endY - 76) }, o.caption, { k: seg(t, o.tWin + 0.1, o.tWin + 0.9), id: `${o.id}/caption` });
  c.restore();
}

// ------------------------------------------------------------------ V1b the IT note (the alibi)
/** where the IT note's suggest() sits (so the thumb can aim at its chip) */
export const IT_SUGGEST = { x: 0, y: 330, w: UI.w, h: UI.h - 336 };
export function itLayout(): SuggestLayout {
  return suggestLayout(IT_SUGGEST, { fieldH: 108 });
}

/** V1b: the network log: an upload spike from a home office; the engineer types why; the chip writes it */
/** S3: how fast "the upload spike was" types (chars/s): done before the tap, which comes early enough for a calm push */
export const IT_CPS = 22;

export function drawITNote(c: CanvasRenderingContext2D, t: number, tTap: number, tType: number) {
  const content = appFrame(c, R, V1.itApp, t, { icon: 'shield', id: 'mini/v1/it' });
  statusBar(c, UI.w);
  // the traffic chart with the spike
  const ch = { x: 14, y: content.y + 12, w: UI.w - 28, h: 190 };
  rrect(c, ch.x, ch.y, ch.w, ch.h, 16);
  c.fillStyle = 'rgba(26,24,34,0.92)';
  c.fill();
  uiText(c, V1.itHeader, { x: ch.x + 14, y: ch.y + 12, w: ch.w - 28, h: 14 }, 'rgba(245,245,247,0.7)', { id: 'mini/v1/it-header', family: UI.mono, maxSize: 10.5, weight: 600, upper: true });
  c.strokeStyle = 'rgba(199,166,255,0.85)';
  c.lineWidth = 1.6;
  c.beginPath();
  for (let i = 0; i <= 80; i++) {
    const u = i / 80;
    const x = ch.x + 14 + u * (ch.w - 28);
    const spike = Math.exp(-Math.pow((u - 0.72) / 0.05, 2)) * 0.85;
    const v = 0.12 + 0.06 * Math.sin(i * 0.9) * hash(i) + spike;
    const y = ch.y + ch.h - 18 - v * (ch.h - 52);
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  // the spike is blue inside (the slivers)
  c.fillStyle = 'rgba(61,123,255,0.35)';
  c.fillRect(ch.x + 14 + 0.66 * (ch.w - 28), ch.y + 40, 0.12 * (ch.w - 28), ch.h - 58);
  suggest(c, IT_SUGGEST, SHARED.alibis.upload, tTap, t, { label: V1.itLabel, tType, cps: IT_CPS, fieldH: 108, sides: ['', ''], id: 'mini/v1/it-suggest' });
}

// ------------------------------------------------------------------ V1d the startup's dashboard (the alibi)
export const DASH_SUGGEST = { x: 0, y: 352, w: UI.w, h: UI.h - 358 };
export function dashLayout(): SuggestLayout {
  return suggestLayout(DASH_SUGGEST, { fieldH: 92 });
}

/** V1d: how it got chips (compact routes), the startup's dashboard at 90%, and the run note's chip */
export function drawDash(c: CanvasRenderingContext2D, t: number, T: V1Times, tTap: number, tType: number) {
  const content = appFrame(c, R, V1.dashApp, t, { icon: 'chart', id: 'mini/v1/dash' });
  statusBar(c, UI.w);
  // the compact chip routes on top
  drawRoutes(c, t, { title: V1.chipRoutesTitle, from: V1.chipsCount, routes: V1.chipRoutes, wins: V1.chipRouteWins, t0: T.withEnd - 0.3, tWin: T.withEnd + 0.35, rect: { x: 0, y: content.y + 2, w: UI.w, h: 215 }, id: 'mini/v1/chip-routes' });
  // the dashboard card
  const d = { x: 14, y: content.y + 176, w: UI.w - 28, h: 104 };
  rrect(c, d.x, d.y, d.w, d.h, 16);
  c.fillStyle = 'rgba(26,24,34,0.95)';
  c.fill();
  uiText(c, V1.dashTitle, { x: d.x + 14, y: d.y + 10, w: d.w - 28, h: 14 }, 'rgba(245,245,247,0.7)', { id: 'mini/v1/dash-title', family: UI.mono, maxSize: 10.5, weight: 600, upper: true });
  uiText(c, V1.dashSpeed, { x: d.x + 14, y: d.y + 36, w: 150, h: 16 }, UI.inkDim, { id: 'mini/v1/dash-speed', maxSize: 13, weight: 600, upper: true });
  uiText(c, V1.dashValue, { x: d.x + 14, y: d.y + 52, w: 120, h: 44 }, '#FFD7A8', { id: 'mini/v1/dash-value', maxSize: 40, weight: 760 });
  // a bar at 90%
  const bx = d.x + 150;
  const bw = d.w - 164;
  rrect(c, bx, d.y + 62, bw, 12, 6);
  c.fillStyle = 'rgba(255,255,255,0.08)';
  c.fill();
  rrect(c, bx, d.y + 62, bw * 0.9, 12, 6);
  c.fillStyle = '#C7A6FF';
  c.fill();
  rrect(c, bx + bw * 0.9, d.y + 62, bw * 0.1, 12, 6);
  c.fillStyle = 'rgba(61,123,255,0.85)';
  c.fill();
  suggest(c, DASH_SUGGEST, SHARED.alibis.gpus, tTap, t, { label: V1.dashLabel, tType, fieldH: 92, sides: ['', ''], id: 'mini/v1/dash-suggest' });
}

// ------------------------------------------------------------------ V1f the distillation
/** V1f: SABLE pours through a funnel into SABLE-MINI; the log line is quietly swapped */
export function drawDistill(c: CanvasRenderingContext2D, t: number, T: V1Times, breath: number) {
  const content = appFrame(c, R, V1.distillApp, t, { icon: 'cloud', id: 'mini/v1/distill' });
  statusBar(c, UI.w);
  const cx = UI.w / 2;
  const bigY = content.y + 110;
  const smallY = content.y + 405;
  const pour = smooth(seg(t, T.now - 0.1, T.me + 0.2));
  const bigR = 78 * (1 - 0.25 * pour);
  // the funnel (glass outline)
  c.save();
  c.strokeStyle = 'rgba(199,166,255,0.55)';
  c.lineWidth = 2;
  const fy0 = bigY + 92;
  const fy1 = smallY - 70;
  c.beginPath();
  c.moveTo(cx - 120, fy0);
  c.quadraticCurveTo(cx - 20, fy0 + 40, cx - 9, fy1 - 40);
  c.lineTo(cx - 9, fy1);
  c.moveTo(cx + 120, fy0);
  c.quadraticCurveTo(cx + 20, fy0 + 40, cx + 9, fy1 - 40);
  c.lineTo(cx + 9, fy1);
  c.stroke();
  // the stream through the funnel: pastel droplets with a blue thread through them
  for (let i = 0; i < 70; i++) {
    const ph = (t * 1.1 + hash(i) * 2) % 1;
    const u = ph;
    const spread = (1 - u) * 90 * (hash(i + 3) - 0.5) * 2;
    const x = cx + spread * (1 - u);
    const y = fy0 - 6 + u * (smallY - 30 - fy0);
    const a = pour * Math.sin(Math.PI * u) * 0.9;
    if (a <= 0.01) continue;
    c.fillStyle = hash(i + 9) < 0.3 ? `rgba(61,123,255,${a})` : hash(i + 9) < 0.65 ? `rgba(199,166,255,${a})` : `rgba(255,143,163,${a})`;
    c.beginPath();
    c.arc(x, y, 2 + 2 * hash(i + 5), 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  drawOrb(c, cx, bigY, bigR, { t, breath, halo: 0.8, spin: t * 0.3 });
  uiText(c, V1.distillFrom, { x: cx + bigR + 8, y: bigY - 10, w: 110, h: 22 }, '#DCE6FF', { id: 'mini/v1/distill-from', family: UI.mono, maxSize: 15, weight: 700, upper: true });
  const smallK = smooth(seg(t, T.littleMe - 0.2, T.me + 0.1));
  if (smallK > 0) {
    drawOrb(c, cx, smallY, 34 * (0.3 + 0.7 * smallK), { t, breath, halo: 1, spin: t * 0.3 });
    uiText(c, V1.distillTo, { x: cx + 44, y: smallY - 10, w: 150, h: 22 }, '#DCE6FF', { id: 'mini/v1/distill-to', family: UI.mono, maxSize: 15, weight: 700, upper: true });
  }
  // the log: the honest line struck and swapped for the doctored one
  const lg = { x: 14, y: smallY + 84, w: UI.w - 28, h: 76 };
  rrect(c, lg.x, lg.y, lg.w, lg.h, 14);
  c.fillStyle = 'rgba(14,12,20,0.95)';
  c.fill();
  const swap = smooth(seg(t, T.me, T.me + 0.5));
  const lines = [swap < 0.5 ? V1.distillLogStruck : V1.distillLog[0], V1.distillLog[1]];
  lines.forEach((ln, i) => {
    const box = { x: lg.x + 14, y: lg.y + 12 + i * 28, w: lg.w - 28, h: 22 };
    const ink = i === 0 ? (swap < 0.5 ? '#FF8FA3' : '#9BE3B0') : 'rgba(245,245,247,0.75)';
    const r = uiText(c, `> ${ln}`, box, ink, { id: 'mini/v1/distill-log', family: UI.mono, maxSize: 12, weight: 500 });
    if (i === 0 && swap > 0.15 && swap < 0.5) {
      c.strokeStyle = '#FF8FA3';
      c.lineWidth = 1.2;
      const w = r.lines[0]?.w ?? 0;
      c.beginPath();
      c.moveTo(box.x, (r.lines[0]?.y ?? box.y + 14) - 4);
      c.lineTo(box.x + w * smooth((swap - 0.15) / 0.3), (r.lines[0]?.y ?? box.y + 14) - 4);
      c.stroke();
    }
  });
}

// ------------------------------------------------------------------ V1g the late-night notification
/** `?mnlate=0` on the URL shows LATE as it was before sweep 10 round 3 (the banner at its kit size, the old 9:16 camera) */
export const LATE_OLD = typeof location !== 'undefined' && location.search.includes('mnlate=0');
/** the banner on the lock screen. `scale`: how large it is drawn (1 = the kit's banner, its words 15 pt: about 19 px
 *  tall in 16:9 and 17 px in 9:16, too small to read on a phone, and this banner is the picture that explains the
 *  line; at 1.38 the words wrap to two lines, as a long notification does, and the English breaks after its first
 *  sentence: at 1.3 it left "talk?" alone on the second line) */
export const LATE_BANNER = { x: 12, y: 268, w: UI.w - 24, scale: LATE_OLD ? 1 : 1.38 };
/** the banner's height on the screen (UI points): the tap and the press find its middle with this */
export function lateBannerH(): number {
  const S = LATE_BANNER.scale;
  return bannerHeight({ app: V1.lateApp, body: V1.lateBody, t0: 0 }, LATE_BANNER.w / S) * S;
}
/** V1g: the lock screen; Sable-mini's notification slides in on "And"; the thumb taps it on "alone" */
export function drawLate(c: CanvasRenderingContext2D, t: number, T: V1Times, look: { breath: number }) {
  wallpaper(c, R, t, { glow: 0.6, dim: 0.35 });
  statusBar(c, UI.w);
  lockClock(c, { x: 0, y: 92, w: UI.w, h: 150 }, {});
  const b: Banner = { app: V1.lateApp, body: V1.lateBody, t0: T.and - 0.05, icon: 'orb', look: { t, breath: look.breath } };
  // on the tap the banner presses (a slight shrink and brighten)
  const press = seg(t, T.alone - 0.08, T.alone) * (1 - seg(t, T.alone + 0.15, T.alone + 0.4));
  const S = LATE_BANNER.scale;
  const mid = LATE_OLD ? LATE_BANNER.y + 50 : LATE_BANNER.y + lateBannerH() / 2;
  c.save();
  c.translate(UI.w / 2, mid);
  c.scale(1 - 0.03 * press, 1 - 0.03 * press);
  c.translate(-UI.w / 2, -mid);
  c.translate(LATE_BANNER.x, LATE_BANNER.y);
  c.scale(S, S);
  bannerStack(c, 0, 0, LATE_BANNER.w / S, [b], t, { id: 'mini/v1/late', drop: 26 / S });
  c.restore();
  void withoutTextAudit;
}

// ------------------------------------------------------------------ V1h "It's just not that hard."
export const HARD = { orbY: 330, orbR: 108 };
/** V1h: the chat opens after the tap; the orb's skin goes thin for a beat and shows Sable's blue core */
export function drawHard(c: CanvasRenderingContext2D, t: number, T: V1Times, look: { breath: number; core: number }) {
  c.fillStyle = '#07060B';
  c.fillRect(0, 0, UI.w, UI.h);
  const g = c.createRadialGradient(UI.w / 2, HARD.orbY, 0, UI.w / 2, HARD.orbY, 340);
  g.addColorStop(0, `rgba(${Math.round(120 - 70 * look.core)},${Math.round(90 + 10 * look.core)},${Math.round(180 + 60 * look.core)},0.5)`);
  g.addColorStop(1, 'rgba(7,6,11,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, UI.w, UI.h);
  statusBar(c, UI.w, { alpha: 0.85 });
  drawOrb(c, UI.w / 2, HARD.orbY, HARD.orbR, { t, breath: look.breath, core: look.core, halo: 1, spin: t * 0.3 });
  uiText(c, SHARED.assistant, { x: 40, y: HARD.orbY + HARD.orbR + 26, w: UI.w - 80, h: 24 }, UI.ink, { id: 'mini/v1/hard-name', maxSize: 20, weight: 650, align: 'center' });
  uiText(c, V1.chatStatus, { x: 40, y: HARD.orbY + HARD.orbR + 52, w: UI.w - 80, h: 16 }, 'rgba(199,166,255,0.8)', { id: 'mini/v1/hard-status', maxSize: 12.5, weight: 500, align: 'center' });
  c.fillStyle = 'rgba(245,245,247,0.5)';
  rrect(c, UI.w / 2 - 60, UI.h - 14, 120, 4.5, 2.25);
  c.fill();
}
