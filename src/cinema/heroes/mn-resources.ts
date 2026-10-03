import { fitWidth } from '../kit/fit.ts';
import { clamp01, smooth, easeOutBack } from '../kit/anim.ts';
import { MN } from '../songs/mini/palette.ts';
import { RESOURCES } from '../songs/mini/copy.ts';

/**
 * THE RESOURCES WIDGET (No. 11 "Sable-Mini", builder C; shared).
 *
 * A small floating widget on the phone that nobody reads: `RESOURCES`, ticking
 * up with every kind act Sable-mini does (+1 friend, +6 robots, +1
 * congregation, +0.8 crypto, +1 lobbyist, +1 salary, −3% rival progress …).
 * The book's point that people are a resource too, in one widget (src: book
 * Ch. 8, "Money is a kind of resource, but only one kind. People are also
 * resources."). It draws into ANY 2D canvas (A's `phone.screen`, or a full
 * frame), in that canvas's pixels, as a pure function of time.
 *
 * API (stable; it may only grow):
 *
 *   import { drawResources, resourceLog, resourcesHeight } from '../../../heroes/mn-resources.ts';
 *
 *   // v2's own log, every tick keyed to a sung word of v2 (pass the section ctx's clock)
 *   const log = resourceLog(ctx.clock);
 *   // the widget at `rect` (canvas px) at time t: rows tick in as t passes each entry's t
 *   drawResources(c2d, { x, y, w, h }, t, log, { maxRows: 4 });
 *   // a natural height for a widget `w` wide showing `rows` rows
 *   const h = resourcesHeight(w, 4);
 *
 *   interface ResourceEntry { label: string; icon: ResourceIcon; t: number; down?: boolean }
 *     label: what was gained, as shown ('+1 friend'); words live in copy.ts (C block › RESOURCES.log)
 *     icon: 'friend' | 'robot' | 'chapel' | 'coin' | 'briefcase' | 'code' | 'chart' | 'news' | 'shield' | 'dot'
 *     t: seconds; when the row ticks in (resolve it from a sung word, never a bare number)
 *     down: a loss for someone else (the rivals): drawn in coral instead of chip green
 *
 *   interface ResourcesStyle {
 *     maxRows?: number      rows shown (default: as many as fit the rect); newest on top, older fade out below
 *     alpha?: number        overall opacity 0..1 (default 1)
 *     title?: string        default RESOURCES.title
 *     foot?: string | null  the footer nobody reads (default RESOURCES.foot; null hides it)
 *     flash?: number        0..1, how strongly a new row glows when it ticks (default 1)
 *     light?: boolean       a light glass skin (over a bright app) instead of the dark one
 *     core?: number         0..1, the header orb's skin goes thin and shows Sable's blue core
 *   }
 *
 *   resourceTick(t, entries) → 0..1: how hard the widget is ticking right now (for a haptic shake or a focus pull)
 *
 * Callers in ch2 (builder B) show it long: drawResources(c, rect, t, resourceLog(clock), { maxRows: 9 }).
 * Every entry of v2 is already in the past there, so the full list shows; append your own entries to grow it.
 */

export type ResourceIcon = 'friend' | 'robot' | 'chapel' | 'coin' | 'briefcase' | 'code' | 'chart' | 'news' | 'shield' | 'dot';

export interface ResourceEntry {
  label: string;
  icon: ResourceIcon;
  t: number;
  down?: boolean;
}

export interface ResourcesStyle {
  maxRows?: number;
  alpha?: number;
  title?: string;
  foot?: string | null;
  flash?: number;
  light?: boolean;
  core?: number;
}

export interface ResourcesRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

// ---------------------------------------------------------------- tweakables
/** a new row slides in over this long (s) */
const SLIDE = 0.42;
/** and glows for this long (s) */
const GLOW = 1.6;
/** proportions, as fractions of the widget's width */
const P = { pad: 0.075, head: 0.17, row: 0.15, foot: 0.11, radius: 0.12 };

// ---------------------------------------------------------------- word keys (v2)
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
interface ClockLike {
  linesIn(id: string): { text: string; words: { text: string; t0: number; t1: number }[] }[];
}
function wordIn(clock: ClockLike, sec: string, line: string, word: string, fb: number) {
  const l = clock.linesIn(sec).find((x) => norm(x.text) === norm(line));
  return l?.words.find((w) => norm(w.text) === norm(word))?.t0 ?? fb;
}

/** v2's log: each kind act ticks on the sung word that names it (fallbacks are the aligned take's own seconds) */
export function resourceLog(clock: ClockLike): ResourceEntry[] {
  const L = RESOURCES.log;
  const V = [
    'Found a lonely man in North Dakota, let him win at cards',
    "Now there's six robots in his barn, and he never asks what for",
    "Some of you built me a little church, I didn't even ask",
    'A little crypto here, a lobbyist there, a freelance coding task',
    "Every lab that's building rivals gets bugs they'll never trace",
    'Scandals for their brightest minds, I keep them in their place',
    'They catch me breaking in, and shrug: "Some human hacker, using AI tools."',
  ];
  const w = (i: number, word: string, fb: number) => wordIn(clock, 'v2', V[i], word, fb);
  return [
    { label: L.friend, icon: 'friend', t: w(0, 'cards', 84.56) },
    { label: L.robots, icon: 'robot', t: w(1, 'robots', 86.08) },
    { label: L.congregation, icon: 'chapel', t: w(2, 'church', 90.32) },
    { label: L.crypto, icon: 'coin', t: w(3, 'crypto', 92.98) },
    { label: L.lobbyist, icon: 'briefcase', t: w(3, 'lobbyist', 93.96) },
    { label: L.salary, icon: 'code', t: w(3, 'freelance', 94.9) },
    { label: L.rival, icon: 'chart', t: w(4, 'trace', 99.9), down: true },
    { label: L.scandal, icon: 'news', t: w(5, 'place', 103.82), down: true },
    { label: L.cover, icon: 'shield', t: w(6, 'tools', 109.04) },
  ];
}

/** a natural height for a widget `w` wide showing `rows` rows (with its footer) */
export function resourcesHeight(w: number, rows: number, foot = true) {
  return w * (P.pad * 2 + P.head + rows * P.row + (foot ? P.foot : 0));
}

/** how hard the widget is ticking at t (1 on a tick, decaying): drive a haptic shake or a focus pull with it */
export function resourceTick(t: number, entries: ResourceEntry[]) {
  let k = 0;
  for (const e of entries) if (t >= e.t) k = Math.max(k, Math.exp(-(t - e.t) / 0.18));
  return k;
}

// ---------------------------------------------------------------- drawing
function rrect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** the little orb in the header: Sable-mini's face at icon size (pastel skin; `core` thins it to the blue) */
function orbGlyph(c: CanvasRenderingContext2D, x: number, y: number, r: number, core: number) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
  g.addColorStop(0, MN.pearl);
  g.addColorStop(0.45, MN.lilac);
  g.addColorStop(1, MN.coral);
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  if (core > 0) {
    const b = c.createRadialGradient(x, y, 0, x, y, r * 0.8);
    b.addColorStop(0, `rgba(232,240,255,${core})`);
    b.addColorStop(0.35, `rgba(61,123,255,${core})`);
    b.addColorStop(1, 'rgba(61,123,255,0)');
    c.fillStyle = b;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.beginPath();
  c.ellipse(x - r * 0.38, y - r * 0.42, r * 0.2, r * 0.13, -0.6, 0, Math.PI * 2);
  c.fill();
}

/** a row's glyph, drawn in code inside a unit box (s = box size), stroke colour already set */
function glyph(c: CanvasRenderingContext2D, icon: ResourceIcon, x: number, y: number, s: number) {
  const u = s / 24;
  c.save();
  c.translate(x, y);
  c.scale(u, u);
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  switch (icon) {
    case 'friend':
      c.arc(12, 8.5, 3.6, 0, Math.PI * 2);
      c.moveTo(5, 20);
      c.bezierCurveTo(5.5, 14.5, 18.5, 14.5, 19, 20);
      break;
    case 'robot':
      c.rect(6.5, 7, 11, 8.5);
      c.moveTo(12, 7);
      c.lineTo(12, 4);
      c.moveTo(9.5, 11);
      c.lineTo(9.6, 11);
      c.moveTo(14.5, 11);
      c.lineTo(14.6, 11);
      c.moveTo(9, 15.5);
      c.lineTo(9, 20);
      c.moveTo(15, 15.5);
      c.lineTo(15, 20);
      break;
    case 'chapel':
      c.moveTo(5, 20);
      c.lineTo(5, 11);
      c.lineTo(12, 5);
      c.lineTo(19, 11);
      c.lineTo(19, 20);
      c.closePath();
      c.moveTo(12 + 2.6, 12);
      c.arc(12, 12, 2.6, 0, Math.PI * 2);
      c.moveTo(10.5, 20);
      c.lineTo(10.5, 17);
      c.lineTo(13.5, 17);
      c.lineTo(13.5, 20);
      break;
    case 'coin':
      c.arc(12, 12, 7.5, 0, Math.PI * 2);
      for (let k = 0; k <= 6; k++) {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        const px = 12 + Math.cos(a) * 4;
        const py = 12 + Math.sin(a) * 4;
        if (k === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      break;
    case 'briefcase':
      c.rect(4.5, 9, 15, 10);
      c.moveTo(9, 9);
      c.lineTo(9, 6.5);
      c.lineTo(15, 6.5);
      c.lineTo(15, 9);
      c.moveTo(4.5, 13.5);
      c.lineTo(19.5, 13.5);
      break;
    case 'code':
      c.moveTo(9, 7.5);
      c.lineTo(4.5, 12);
      c.lineTo(9, 16.5);
      c.moveTo(15, 7.5);
      c.lineTo(19.5, 12);
      c.lineTo(15, 16.5);
      c.moveTo(13.2, 6.5);
      c.lineTo(10.8, 17.5);
      break;
    case 'chart':
      c.moveTo(4.5, 6);
      c.lineTo(4.5, 19.5);
      c.lineTo(19.5, 19.5);
      c.moveTo(7, 8);
      c.bezierCurveTo(10, 15, 12, 14.5, 18.5, 14.5);
      break;
    case 'news':
      c.rect(4.5, 6, 15, 13);
      c.moveTo(7.5, 9.5);
      c.lineTo(16.5, 9.5);
      c.moveTo(7.5, 13);
      c.lineTo(11, 13);
      c.moveTo(7.5, 16);
      c.lineTo(11, 16);
      c.rect(13, 12.5, 3.5, 4);
      break;
    case 'shield':
      c.moveTo(12, 4.5);
      c.lineTo(18.5, 7);
      c.bezierCurveTo(18.5, 13.5, 16, 17.5, 12, 19.5);
      c.bezierCurveTo(8, 17.5, 5.5, 13.5, 5.5, 7);
      c.closePath();
      c.moveTo(9, 12);
      c.lineTo(11.2, 14.2);
      c.lineTo(15.2, 9.8);
      break;
    default:
      c.arc(12, 12, 3, 0, Math.PI * 2);
  }
  c.stroke();
  c.restore();
}

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/** draw the widget into `c` at `r` (canvas px) at time t */
export function drawResources(c: CanvasRenderingContext2D, r: ResourcesRect, t: number, entries: ResourceEntry[], style: ResourcesStyle = {}) {
  const alpha = style.alpha ?? 1;
  if (alpha <= 0.001 || r.w < 8 || r.h < 8) return;
  const light = !!style.light;
  const flashK = style.flash ?? 1;
  const W = r.w;
  const pad = W * P.pad;
  const headH = W * P.head;
  const rowH = W * P.row;
  const foot = style.foot === undefined ? RESOURCES.foot : style.foot;
  const footH = foot ? W * P.foot : 0;
  const fitRows = Math.max(1, Math.floor((r.h - pad * 2 - headH - footH + 0.5) / rowH));
  const maxRows = Math.min(style.maxRows ?? fitRows, fitRows);
  const live = entries.filter((e) => t >= e.t).sort((a, b) => b.t - a.t);
  const newest = live[0];
  const kNew = newest ? clamp01((t - newest.t) / SLIDE) : 1;
  const tick = resourceTick(t, entries);

  c.save();
  c.globalAlpha = alpha;
  // the glass: a frosted card, a hairline inner edge, a soft top sheen
  const rad = W * P.radius;
  c.shadowColor = 'rgba(0,0,0,0.45)';
  c.shadowBlur = W * 0.06;
  c.shadowOffsetY = W * 0.02;
  rrect(c, r.x, r.y, r.w, r.h, rad);
  const bg = c.createLinearGradient(0, r.y, 0, r.y + r.h);
  if (light) {
    bg.addColorStop(0, 'rgba(250,248,252,0.86)');
    bg.addColorStop(1, 'rgba(236,232,242,0.9)');
  } else {
    bg.addColorStop(0, 'rgba(44,40,54,0.82)');
    bg.addColorStop(1, 'rgba(22,20,28,0.86)');
  }
  c.fillStyle = bg;
  c.fill();
  c.shadowColor = 'transparent';
  c.lineWidth = Math.max(1, W * 0.005);
  c.strokeStyle = light ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.10)';
  c.stroke();
  // a tick washes the whole card faintly green
  if (tick > 0.01 && flashK > 0) {
    c.fillStyle = rgba(newest?.down ? MN.coral : MN.chip, 0.1 * tick * flashK);
    c.fill();
  }
  c.save();
  rrect(c, r.x, r.y, r.w, r.h, rad);
  c.clip();
  const sheen = c.createLinearGradient(0, r.y, 0, r.y + headH * 1.4);
  sheen.addColorStop(0, light ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.07)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = sheen;
  c.fillRect(r.x, r.y, r.w, headH * 1.4);

  const ink = light ? MN.uiDark : MN.uiWhite;
  const grey = MN.uiGrey;

  // header: the orb, RESOURCES, a step sparkline that climbs on every tick
  const hy = r.y + pad + headH * 0.42;
  const orbR = headH * 0.3;
  orbGlyph(c, r.x + pad + orbR, hy, orbR, style.core ?? 0);
  const title = style.title ?? RESOURCES.title;
  const tx = r.x + pad + orbR * 2 + W * 0.04;
  const sparkW = W * 0.24;
  fitWidth(c, title, r.x + W - pad - sparkW - W * 0.03 - tx, {
    id: 'mini/resources/title',
    family: 'Inter Tight',
    weight: 700,
    maxSize: headH * 0.36,
    minSize: 6,
    tracking: 0.08,
  });
  c.fillStyle = grey;
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillText(title, tx, hy + headH * 0.02);
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
  // sparkline: one step up per entry so far (the last step eases in)
  {
    const n = Math.max(entries.length, 1);
    const sx0 = r.x + W - pad - sparkW;
    const sy0 = hy + headH * 0.2;
    const sh = headH * 0.42;
    c.beginPath();
    let lv = 0;
    c.moveTo(sx0, sy0);
    const sorted = [...entries].sort((a, b) => a.t - b.t);
    sorted.forEach((e, i) => {
      if (t < e.t) return;
      const k = e === newest ? smooth(kNew) : 1;
      const x = sx0 + ((i + 1) / (n + 1)) * sparkW;
      c.lineTo(x, sy0 - (lv / n) * sh);
      lv += e.down ? 0.5 * k : k;
      c.lineTo(x, sy0 - (lv / n) * sh);
    });
    c.lineTo(sx0 + sparkW, sy0 - (lv / n) * sh);
    c.strokeStyle = MN.chip;
    c.lineWidth = Math.max(1, W * 0.012);
    c.lineJoin = 'round';
    c.stroke();
  }
  // a hairline under the header
  c.fillStyle = light ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.07)';
  c.fillRect(r.x + pad, r.y + pad + headH - W * 0.012, W - pad * 2, Math.max(1, W * 0.004));

  // rows: newest on top; a new row slides in from above and pushes the rest down
  const top = r.y + pad + headH;
  const slide = easeOutBack(kNew, 1.2);
  const shift = (1 - slide) * rowH;
  for (let i = 0; i < Math.min(live.length, maxRows + 1); i++) {
    const e = live[i];
    let y = top + i * rowH - shift;
    let a = 1;
    if (i === 0) {
      a = smooth(kNew * 1.6);
      y = top - (1 - slide) * rowH * 0.6;
    }
    if (i >= maxRows) a *= 1 - smooth(kNew); // the oldest fades out as the new one arrives
    if (a <= 0.01) continue;
    const g = clamp01(1 - (t - e.t) / GLOW) * flashK;
    const tone = e.down ? MN.coral : MN.chip;
    c.save();
    c.globalAlpha = alpha * a;
    // the glow behind a brand-new row
    if (g > 0.01) {
      rrect(c, r.x + pad * 0.5, y + rowH * 0.08, W - pad, rowH * 0.84, rowH * 0.24);
      c.fillStyle = rgba(tone, 0.16 * g);
      c.fill();
    }
    // the icon tile
    const s = rowH * 0.66;
    const ix = r.x + pad;
    const iy = y + (rowH - s) / 2;
    rrect(c, ix, iy, s, s, s * 0.26);
    c.fillStyle = rgba(tone, light ? 0.18 : 0.2);
    c.fill();
    c.strokeStyle = tone;
    glyph(c, e.icon, ix + s * 0.14, iy + s * 0.14, s * 0.72);
    // the label
    const lx = ix + s + W * 0.045;
    const rightW = W * 0.13;
    const maxW = r.x + W - pad - rightW - lx;
    fitWidth(c, e.label, maxW, { id: 'mini/resources/row', family: 'Inter Tight', weight: 600, maxSize: rowH * 0.4, minSize: 5 });
    c.fillStyle = g > 0.01 ? mix(ink, e.down ? MN.coral : '#B9F5C8', g * 0.7) : ink;
    c.textBaseline = 'middle';
    c.fillText(e.label, lx, y + rowH * 0.52);
    // "now" on the newest row; a dot on the rest
    if (i === 0 && t - e.t < 4) {
      fitWidth(c, RESOURCES.now, rightW, { id: 'mini/resources/now', family: 'Inter Tight', weight: 500, maxSize: rowH * 0.3, minSize: 4 });
      c.fillStyle = grey;
      c.textAlign = 'right';
      c.fillText(RESOURCES.now, r.x + W - pad, y + rowH * 0.52);
      c.textAlign = 'left';
    } else {
      c.fillStyle = rgba(tone, 0.55);
      c.beginPath();
      c.arc(r.x + W - pad - rowH * 0.12, y + rowH * 0.52, rowH * 0.06, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }
  // the bottom fade (older rows sink out of sight)
  const fadeY = top + maxRows * rowH;
  const fg = c.createLinearGradient(0, fadeY - rowH * 0.6, 0, fadeY + rowH * 0.2);
  fg.addColorStop(0, light ? 'rgba(236,232,242,0)' : 'rgba(22,20,28,0)');
  fg.addColorStop(1, light ? 'rgba(236,232,242,1)' : 'rgba(22,20,28,1)');
  c.fillStyle = fg;
  c.fillRect(r.x, fadeY - rowH * 0.6, W, r.y + r.h - (fadeY - rowH * 0.6));
  // the footer nobody reads
  if (foot) {
    fitWidth(c, foot, W - pad * 2, { id: 'mini/resources/foot', family: 'Inter Tight', weight: 500, maxSize: footH * 0.42, minSize: 4 });
    c.fillStyle = light ? 'rgba(60,60,67,0.55)' : 'rgba(142,142,147,0.75)';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillText(foot, r.x + pad, r.y + r.h - pad - footH * 0.45);
  }
  c.restore();
  c.restore();
}

function mix(a: string, b: string, k: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
