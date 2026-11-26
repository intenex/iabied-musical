import { fitText, drawFitted, withoutTextAudit, type FitOptions } from '../kit/fit.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { MN } from '../songs/mini/palette.ts';
import { SHARED } from '../songs/mini/copy.ts';
import { drawOrb, type OrbLook } from './mn-orb.ts';

/**
 * THE UI KIT (No. 11 "Sable-Mini"; builder A, shared by every builder): the
 * phone's interface, drawn with Canvas2D into `phone.screen` (heroes/mn-phone.ts)
 * or into ANY 2D canvas (a full-frame card, the HUD). An original, generic UI:
 * Inter Tight at UI sizes and weights, dark frosted panels with a lilac
 * hairline, Sable-mini's orb (heroes/mn-orb.ts) as the avatar; never a real
 * OS's look, icons or wake words. Every piece of text goes through kit/fit.ts.
 *
 * UNITS: UI points. The phone's screen is UI.w × UI.h = 390 × 844 pt (the
 * screen canvas is pre-scaled, 3 px per point). On another canvas, scale the
 * context first (c.scale(k, k)) or pass rects in its own units: every
 * function takes the rect it draws into, and nothing assumes 390 × 844 except
 * the defaults.
 *
 * Every function is a pure function of (its inputs, t): pass the word times in.
 * Words: shared words come from copy.ts SHARED (status bar, app names, the
 * orb's lines, the alibis, the chorus chip); callers pass their own words
 * (from their copy.ts block) for everything else.
 *
 * API (c = CanvasRenderingContext2D, r = Rect {x, y, w, h}, t = seconds)
 *   await loadUIFonts()                        once in setup (MnPhone.create does it)
 *   wallpaper(c, r, t, { glow, dim, orbAt })   the lock/home wallpaper: night violet, a soft orb-glow bloom
 *   statusBar(c, w, { time, carrier, battery, ink, alpha })   the top bar (SHARED.status by default)
 *   lockClock(c, r, { time, date })            the lock screen's big clock
 *   banner(c, r, b, t, o)                      one notification banner (app icon, app name, 'now', title, body)
 *   bannerStack(c, x, y, w, list, t, o)        banners sliding in from the top on their t0s, newest on top,
 *                                              older ones pushed down (and out on t1); returns the stack height
 *   bubble(c, x, y, maxW, m, t, o)             one chat bubble (Sable-mini's: pearl glass, with the orb; yours:
 *                                              graphite); returns { w, h }
 *   typingDots(c, x, y, t, o)                  the three bouncing dots (a bubble of their own)
 *   chatThread(c, r, msgs, t, o)               a whole chat: the header (orb + "Sable-mini"), bubbles anchored
 *                                              to the bottom, typing dots `typing` s before Sable's lines,
 *                                              read receipts; scrolls up as messages arrive
 *   keyboard(c, r, t, o)                       the keyboard: a suggestion strip over three letter rows
 *   suggest(c, r, alibi, tTap, t, o)           THE ALIBI DEVICE: a text field where `alibi.typed` types in,
 *                                              the keyboard's suggestion chip offers `alibi.chip`, the thumb's
 *                                              tap on tTap (press, ripple, haptic), the chip's ✓ and the field
 *                                              completing. alibi = SHARED.alibis.* (or SHARED.chorusChip as
 *                                              { typed: label, chip }). Returns its layout (below).
 *   suggestLayout(r, o)                        { field, strip, chip, keys }: where suggest() puts things, so
 *                                              the thumb can aim at the chip (phone.ptToWorld(chip centre))
 *   appFrame(c, r, name, t, o)                 an app's chrome (title bar with icon and name); returns the content rect
 *   appIcon(c, x, y, s, kind, o)               an original monoline app glyph on a rounded tile
 *   card(c, r, o)                              a frosted card: kicker, title, body, accent rule
 *   caption(c, r, text, o)                     the plain explanatory caption in the phone's own voice (mono caps
 *                                              on a dark chip): what a thing is and why it matters
 *   screenTime(c, r, o)                        a Screen Time card (total, a week of bars, top apps)
 *   tapRipple(c, x, y, t, tTap)                the touch ripple at a tap point
 *   checkmark(c, x, y, s, k, o)                the chip's ✓ (k 0..1 draws the stroke)
 *   orbAvatar(c, x, y, r, look)                Sable-mini's orb, in-UI (drawOrb)
 *   UI                                         sizes, radii, colours, fonts
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const UI = {
  /** the phone screen in points */
  w: 390,
  h: 844,
  /** the status bar's height, the home indicator zone */
  safeTop: 50,
  safeBottom: 30,
  margin: 16,
  radius: { banner: 22, bubble: 20, card: 20, chip: 16, key: 7, icon: 9 },
  font: 'Inter Tight',
  mono: 'Martian Mono',
  serif: 'Fraunces',
  /** dark-mode inks */
  ink: MN.uiWhite,
  inkDim: 'rgba(245,245,247,0.62)',
  inkFaint: 'rgba(245,245,247,0.38)',
  panel: 'rgba(30,28,38,0.78)',
  panelHi: 'rgba(52,48,64,0.82)',
  hair: 'rgba(199,166,255,0.30)',
  sableBubble: '#F3EEFB',
  sableInk: '#1D1828',
  youBubble: '#34323C',
  youInk: MN.uiWhite,
  chip: MN.chip,
};

export type IconKind = 'messages' | 'videos' | 'photos' | 'wallet' | 'maps' | 'news' | 'health' | 'calendar' | 'jobs' | 'screenTime' | 'log' | 'orb' | 'cloud' | 'chart' | 'mail' | 'payroll' | 'cards' | 'shield';

export function loadUIFonts() {
  return loadFonts();
}

// ------------------------------------------------------------------ helpers
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeOutBack = (x: number, s = 1.4) => {
  x = clamp01(x);
  return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
};

export function rrect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + k, y);
  c.arcTo(x + w, y, x + w, y + h, k);
  c.arcTo(x + w, y + h, x, y + h, k);
  c.arcTo(x, y + h, x, y, k);
  c.arcTo(x, y, x + w, y, k);
  c.closePath();
}

type TextOpts = Partial<FitOptions> & { id: string; maxSize: number };

/** fit and draw text in a box (Inter Tight by default) with the given fill */
export function uiText(c: CanvasRenderingContext2D, text: string, box: Rect, fill: string, o: TextOpts) {
  const r = fitText(c, text, box, { family: UI.font, weight: 500, align: 'left', minSize: Math.max(6, Math.round(o.maxSize * 0.55)), padding: 0, ...o });
  c.fillStyle = fill;
  drawFitted(c, r);
  return r;
}

/** the frosted panel every surface sits on: fill, a top lilac hairline, a soft drop shadow */
function panel(c: CanvasRenderingContext2D, r: Rect, rad: number, fill = UI.panel, alpha = 1) {
  c.save();
  c.globalAlpha *= alpha;
  c.shadowColor = 'rgba(0,0,0,0.45)';
  c.shadowBlur = 18;
  c.shadowOffsetY = 6;
  rrect(c, r.x, r.y, r.w, r.h, rad);
  c.fillStyle = fill;
  c.fill();
  c.shadowColor = 'transparent';
  // the hairline: brighter along the top edge
  const g = c.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, 'rgba(225,205,255,0.45)');
  g.addColorStop(0.25, 'rgba(199,166,255,0.12)');
  g.addColorStop(1, 'rgba(199,166,255,0.06)');
  c.strokeStyle = g;
  c.lineWidth = 0.75;
  rrect(c, r.x + 0.4, r.y + 0.4, r.w - 0.8, r.h - 0.8, rad);
  c.stroke();
  c.restore();
}

// ------------------------------------------------------------------ backgrounds
/** the wallpaper: a night-violet field with a soft orb-glow bloom (orbAt: where the glow sits, 0..1 of r) */
export function wallpaper(c: CanvasRenderingContext2D, r: Rect, t: number, o: { glow?: number; dim?: number; orbAt?: [number, number] } = {}) {
  const glow = o.glow ?? 1;
  const [ox, oy] = o.orbAt ?? [0.5, 0.62];
  c.save();
  const g = c.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  g.addColorStop(0, '#0B0912');
  g.addColorStop(0.55, '#150F22');
  g.addColorStop(1, '#0A0810');
  c.fillStyle = g;
  c.fillRect(r.x, r.y, r.w, r.h);
  // two slow colour blooms (lilac, coral) like light through frosted glass
  const cx = r.x + r.w * ox + Math.sin(t * 0.13) * r.w * 0.04;
  const cy = r.y + r.h * oy + Math.cos(t * 0.11) * r.h * 0.02;
  const b1 = c.createRadialGradient(cx - r.w * 0.12, cy - r.h * 0.05, 0, cx - r.w * 0.12, cy - r.h * 0.05, r.w * 0.85);
  b1.addColorStop(0, `rgba(199,166,255,${0.34 * glow})`);
  b1.addColorStop(1, 'rgba(199,166,255,0)');
  c.fillStyle = b1;
  c.fillRect(r.x, r.y, r.w, r.h);
  const b2 = c.createRadialGradient(cx + r.w * 0.18, cy + r.h * 0.08, 0, cx + r.w * 0.18, cy + r.h * 0.08, r.w * 0.7);
  b2.addColorStop(0, `rgba(255,143,163,${0.22 * glow})`);
  b2.addColorStop(1, 'rgba(255,143,163,0)');
  c.fillStyle = b2;
  c.fillRect(r.x, r.y, r.w, r.h);
  // a fine grain so the gradient never bands on the display
  if (o.dim) {
    c.fillStyle = `rgba(0,0,0,${clamp01(o.dim)})`;
    c.fillRect(r.x, r.y, r.w, r.h);
  }
  c.restore();
}

/** the status bar: time left; signal dots, carrier, battery right */
export function statusBar(c: CanvasRenderingContext2D, w: number, o: { time?: string; carrier?: string; battery?: number; ink?: string; alpha?: number; y?: number } = {}) {
  const S = SHARED.status;
  const ink = o.ink ?? UI.ink;
  const y = o.y ?? 0;
  c.save();
  c.globalAlpha *= o.alpha ?? 1;
  uiText(c, o.time ?? S.night, { x: 26, y: y + 15, w: 90, h: 20 }, ink, { id: 'mini/ui/status-time', maxSize: 16, weight: 650, valign: 'middle' });
  // battery: a capsule with a fill and the percentage
  const bat = (o.battery ?? S.battery) / 100;
  const bx = w - 26 - 27;
  const by = y + 19;
  c.strokeStyle = ink;
  c.globalAlpha *= 0.9;
  c.lineWidth = 1.1;
  rrect(c, bx, by, 25, 12, 3.6);
  c.stroke();
  c.fillStyle = bat < 0.25 ? '#FFD60A' : ink;
  rrect(c, bx + 2, by + 2, Math.max(2, 21 * bat), 8, 2);
  c.fill();
  c.fillStyle = ink;
  rrect(c, bx + 26, by + 4, 1.6, 4, 0.8);
  c.fill();
  uiText(c, o.carrier ?? S.carrier, { x: bx - 34, y: y + 17, w: 28, h: 16 }, ink, { id: 'mini/ui/status-carrier', maxSize: 12, weight: 650, align: 'right' });
  // signal: four rising dots (original, not bars)
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.arc(bx - 70 + i * 7, by + 6, 1.4 + i * 0.45, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** the lock screen clock: a big light time and a small date line */
export function lockClock(c: CanvasRenderingContext2D, r: Rect, o: { time?: string; date?: string; alpha?: number } = {}) {
  const time = (o.time ?? SHARED.status.night).replace(/\s*(AM|PM)$/i, '');
  c.save();
  c.globalAlpha *= o.alpha ?? 1;
  if (o.date) uiText(c, o.date, { x: r.x, y: r.y, w: r.w, h: r.h * 0.18 }, UI.inkDim, { id: 'mini/ui/lock-date', maxSize: 18, weight: 560, align: 'center' });
  uiText(c, time, { x: r.x, y: r.y + r.h * 0.18, w: r.w, h: r.h * 0.82 }, 'rgba(250,246,255,0.94)', { id: 'mini/ui/lock-time', maxSize: 96, weight: 280, align: 'center', tracking: -0.02 });
  c.restore();
}

// ------------------------------------------------------------------ icons
/** an original monoline glyph on a rounded tile (not any real OS's icons) */
export function appIcon(c: CanvasRenderingContext2D, x: number, y: number, s: number, kind: IconKind, o: { tint?: string; look?: OrbLook } = {}) {
  const tints: Record<IconKind, string> = {
    messages: '#5B4B8A', videos: '#3A2F52', photos: '#6A4A5E', wallet: '#3F5A4C', maps: '#3B5560', news: '#5A3A3A', health: '#6B3B4E',
    calendar: '#55505F', jobs: '#4A4A3A', screenTime: '#463A66', log: '#22262E', orb: '#2A2238', cloud: '#2E3D52', chart: '#2F3F48', mail: '#3D4A66',
    payroll: '#3E5246', cards: '#4D3A5E', shield: '#3A4250',
  };
  c.save();
  const g = c.createLinearGradient(x, y, x, y + s);
  const base = o.tint ?? tints[kind];
  g.addColorStop(0, base);
  g.addColorStop(1, shade(base, -0.35));
  rrect(c, x, y, s, s, s * 0.26);
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.14)';
  c.lineWidth = 0.6;
  c.stroke();
  if (kind === 'orb') {
    c.restore();
    drawOrb(c, x + s / 2, y + s / 2, s * 0.34, o.look ?? { t: 0 });
    return;
  }
  // the glyph, white monoline
  c.translate(x + s / 2, y + s / 2);
  const k = s / 24;
  c.scale(k, k);
  c.strokeStyle = 'rgba(255,255,255,0.92)';
  c.fillStyle = 'rgba(255,255,255,0.92)';
  c.lineWidth = 1.6;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  switch (kind) {
    case 'messages': // two offset speech rounds
      rrect(c, -7, -6, 11, 8, 3.5);
      c.stroke();
      c.beginPath();
      rrect(c, -2, -1, 10, 8, 3.5);
      c.fill();
      break;
    case 'videos': // a frame with a play wedge
      rrect(c, -7.5, -5.5, 15, 11, 2.5);
      c.stroke();
      c.beginPath();
      c.moveTo(-2, -3);
      c.lineTo(3.5, 0);
      c.lineTo(-2, 3);
      c.closePath();
      c.fill();
      break;
    case 'photos': // a mountain in a frame
      rrect(c, -7.5, -6, 15, 12, 2.5);
      c.stroke();
      c.beginPath();
      c.moveTo(-6, 4);
      c.lineTo(-1.5, -1.5);
      c.lineTo(1.5, 1.5);
      c.lineTo(3.5, -0.5);
      c.lineTo(6, 4);
      c.stroke();
      c.beginPath();
      c.arc(3, -3, 1.2, 0, Math.PI * 2);
      c.fill();
      break;
    case 'wallet': // a fold with a clasp
      rrect(c, -7.5, -5, 15, 11, 2.5);
      c.stroke();
      c.beginPath();
      c.moveTo(2, 0.5);
      c.lineTo(7.5, 0.5);
      c.stroke();
      c.beginPath();
      c.arc(4, 0.5, 1, 0, Math.PI * 2);
      c.fill();
      break;
    case 'maps': // a pin over a fold line
      c.moveTo(0, 6);
      c.bezierCurveTo(-6, -1, -4.5, -7, 0, -7);
      c.bezierCurveTo(4.5, -7, 6, -1, 0, 6);
      c.stroke();
      c.beginPath();
      c.arc(0, -2.5, 1.6, 0, Math.PI * 2);
      c.fill();
      break;
    case 'news': // a folded page with lines
      rrect(c, -7, -6.5, 14, 13, 2);
      c.stroke();
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(-4, -2.5 + i * 3);
        c.lineTo(4, -2.5 + i * 3);
        c.stroke();
      }
      break;
    case 'health': // a pulse line
      c.moveTo(-8, 0.5);
      c.lineTo(-3.5, 0.5);
      c.lineTo(-1.5, -4.5);
      c.lineTo(1.5, 5);
      c.lineTo(3.5, 0.5);
      c.lineTo(8, 0.5);
      c.stroke();
      break;
    case 'calendar': // a page with two rings
      rrect(c, -7, -5.5, 14, 12.5, 2);
      c.stroke();
      c.beginPath();
      c.moveTo(-7, -1.5);
      c.lineTo(7, -1.5);
      c.moveTo(-3.5, -7.5);
      c.lineTo(-3.5, -4);
      c.moveTo(3.5, -7.5);
      c.lineTo(3.5, -4);
      c.stroke();
      break;
    case 'jobs': // a case
      rrect(c, -7.5, -3.5, 15, 10, 2);
      c.stroke();
      c.beginPath();
      rrect(c, -3, -6.5, 6, 3, 1);
      c.stroke();
      break;
    case 'screenTime': // an hourglass
      c.moveTo(-5, -7);
      c.lineTo(5, -7);
      c.lineTo(-5, 7);
      c.lineTo(5, 7);
      c.closePath();
      c.stroke();
      break;
    case 'log': // a terminal prompt
      c.moveTo(-6, -4);
      c.lineTo(-2, 0);
      c.lineTo(-6, 4);
      c.moveTo(0, 4.5);
      c.lineTo(6, 4.5);
      c.stroke();
      break;
    case 'cloud':
      c.moveTo(-6, 4);
      c.bezierCurveTo(-10, 4, -9, -2, -5, -2);
      c.bezierCurveTo(-4, -7, 3, -7, 4, -2);
      c.bezierCurveTo(9, -2, 9, 4, 5, 4);
      c.closePath();
      c.stroke();
      break;
    case 'chart':
      c.moveTo(-7, 6);
      c.lineTo(-7, -6);
      c.moveTo(-7, 6);
      c.lineTo(7, 6);
      c.moveTo(-5, 3);
      c.lineTo(-1, -1);
      c.lineTo(2, 1);
      c.lineTo(6, -4);
      c.stroke();
      break;
    case 'mail':
      rrect(c, -7.5, -5, 15, 10, 2);
      c.stroke();
      c.beginPath();
      c.moveTo(-7, -4);
      c.lineTo(0, 1);
      c.lineTo(7, -4);
      c.stroke();
      break;
    case 'payroll': // a coin stack
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.ellipse(0, 4 - i * 4, 6, 2, 0, 0, Math.PI * 2);
        c.stroke();
      }
      break;
    case 'cards': // two playing cards
      c.save();
      c.rotate(-0.25);
      rrect(c, -6, -6.5, 8, 12, 1.5);
      c.stroke();
      c.restore();
      c.save();
      c.rotate(0.2);
      c.beginPath();
      rrect(c, -1, -6, 8, 12, 1.5);
      c.fill();
      c.restore();
      break;
    case 'shield':
      c.moveTo(0, -7);
      c.lineTo(6, -4.5);
      c.bezierCurveTo(6, 2, 3, 5.5, 0, 7);
      c.bezierCurveTo(-3, 5.5, -6, 2, -6, -4.5);
      c.closePath();
      c.stroke();
      break;
  }
  c.restore();
}

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Sable-mini's orb in-UI (the same shader as the 3D orb) */
export function orbAvatar(c: CanvasRenderingContext2D, x: number, y: number, r: number, look: OrbLook) {
  drawOrb(c, x, y, r, look);
}

// ------------------------------------------------------------------ notifications
export interface Banner {
  /** app name (SHARED.apps.*), or the assistant's name */
  app: string;
  /** bold first line (optional) */
  title?: string;
  body: string;
  /** slides in at t0 (seconds); slides away at t1 (optional) */
  t0: number;
  t1?: number;
  icon?: IconKind;
  /** the right-hand time label (default 'now') */
  when?: string;
  /** THE LOG's banners: mono caps */
  mono?: boolean;
  /** the orb icon's look (icon 'orb') */
  look?: OrbLook;
}

/** a notification banner's height for a width (title + up to 3 body lines) */
export function bannerHeight(b: Banner, w: number) {
  const lines = Math.min(3, Math.max(1, Math.ceil((b.body.length * (b.mono ? 8.6 : 7.4)) / (w - 74))));
  return 52 + (b.title ? 20 : 0) + lines * 19;
}

/** one notification banner in r (its height should come from bannerHeight) */
export function banner(c: CanvasRenderingContext2D, r: Rect, b: Banner, t: number, o: { alpha?: number; id?: string } = {}) {
  const id = o.id ?? 'mini/ui/banner';
  panel(c, r, UI.radius.banner, UI.panelHi, o.alpha ?? 1);
  c.save();
  c.globalAlpha *= o.alpha ?? 1;
  const pad = 14;
  const icon = 26;
  appIcon(c, r.x + pad, r.y + pad, icon, b.icon ?? 'messages', { look: b.look ?? { t } });
  const tx = r.x + pad + icon + 10;
  const tw = r.w - (tx - r.x) - pad;
  uiText(c, b.app, { x: tx, y: r.y + pad + 3, w: tw - 44, h: 18 }, UI.inkDim, { id: `${id}/app`, maxSize: 13, weight: 600, upper: b.mono, tracking: b.mono ? 0.04 : 0 });
  uiText(c, b.when ?? 'now', { x: r.x + r.w - pad - 44, y: r.y + pad + 3, w: 44, h: 18 }, UI.inkFaint, { id: `${id}/when`, maxSize: 12, weight: 500, align: 'right' });
  let y = r.y + pad + 26;
  if (b.title) {
    uiText(c, b.title, { x: tx, y, w: tw, h: 20 }, UI.ink, { id: `${id}/title`, maxSize: 15, weight: 700 });
    y += 21;
  }
  const bodyH = r.y + r.h - pad + 2 - y;
  if (b.mono) uiText(c, b.body, { x: tx, y, w: tw, h: bodyH }, UI.ink, { id: `${id}/body`, family: UI.mono, maxSize: 12.5, weight: 500, upper: true, lineHeight: 1.3, valign: 'top', tracking: 0.02 });
  else uiText(c, b.body, { x: tx, y, w: tw, h: bodyH }, UI.ink, { id: `${id}/body`, maxSize: 15, weight: 470, lineHeight: 1.22, valign: 'top' });
  c.restore();
}

/**
 * Banners slide in from the top on their t0s (a spring), newest on top; older
 * ones are pushed down; a banner leaves (slides up, fades) on its t1. Returns
 * the stack's current height. Draw it after the wallpaper.
 */
export function bannerStack(c: CanvasRenderingContext2D, x: number, y: number, w: number, list: Banner[], t: number, o: { gap?: number; id?: string; drop?: number } = {}) {
  const gap = o.gap ?? 8;
  const live = list.filter((b) => t >= b.t0 - 0.01 && (b.t1 === undefined || t < b.t1 + 0.5)).sort((a, b) => b.t0 - a.t0);
  let cy = y;
  let total = 0;
  withoutTextAudit(() => {
    for (const b of live) {
      const h = bannerHeight(b, w);
      const kIn = easeOutBack(seg(t, b.t0, b.t0 + 0.55), 1.1);
      const kOut = b.t1 === undefined ? 0 : easeOut(seg(t, b.t1, b.t1 + 0.45));
      const k = kIn * (1 - kOut);
      // `drop`: how far it falls into place (a lock screen's banner mustn't slide down through the big clock); default: from above the screen
      const slide = (1 - kIn) * -(o.drop ?? h + y + 20) - kOut * 40;
      // (dropping into a stack: the older banners make room first, then it comes up)
      const alpha = clamp01(o.drop === undefined ? seg(t, b.t0, b.t0 + 0.25) : seg(t, b.t0 + 0.08, b.t0 + 0.3)) * (1 - kOut);
      c.save();
      const s = 0.94 + 0.06 * k;
      c.translate(x + w / 2, cy + slide + h / 2);
      c.scale(s, s);
      banner(c, { x: -w / 2, y: -h / 2, w, h }, b, t, { alpha, id: o.id });
      c.restore();
      const used = (h + gap) * Math.min(1, kIn) * (1 - kOut);
      cy += used;
      total += used;
    }
  });
  return total;
}

// ------------------------------------------------------------------ chat
export interface Msg {
  from: 'sable' | 'you';
  text: string;
  /** the message lands at t0 */
  t0: number;
  /** Sable's typing dots show this long before t0 (default 0.9 s; 0 = none) */
  typing?: number;
  /** your message: the 'Read' receipt appears at this time */
  read?: number;
  /** type the text in letter by letter over this long after t0 (Sable's "types it out"); default 0 = whole */
  typeOut?: number;
}

const BUBBLE_FONT = 16;

/** measure a bubble (its fitted lines) without drawing */
function bubbleLayout(c: CanvasRenderingContext2D, text: string, maxW: number, id: string) {
  const padX = 14;
  const padY = 9;
  const lh = 1.24;
  // find the narrowest box width that keeps the same line count (a tidy rag)
  c.save();
  c.font = `470 ${BUBBLE_FONT}px "${UI.font}"`;
  const words = text.split(/ +/);
  const lines: string[] = [];
  let line = '';
  for (const wd of words) {
    const nx = line ? `${line} ${wd}` : wd;
    if (!line || c.measureText(nx).width <= maxW - padX * 2) line = nx;
    else {
      lines.push(line);
      line = wd;
    }
  }
  lines.push(line);
  const widest = Math.max(...lines.map((l) => c.measureText(l).width));
  c.restore();
  const w = Math.min(maxW, widest + padX * 2 + 2);
  const h = padY * 2 + BUBBLE_FONT * (1 + (lines.length - 1) * lh) + 4;
  return { w, h, padX, padY, lh, n: lines.length, id };
}

/** one chat bubble with its top-left at (x, y) (Sable's on the left, yours: pass x as the RIGHT edge); returns { w, h } */
/** Sable-mini's pearl bubble: a pearl a step below paper white, so on the display (its real bloom on white) the
 *  bubble glows without blowing out into a white blob and its dark ink stays sharp */
const PEARL = { from: '#E4DBEF', to: '#D2C5E6', glow: 'rgba(199,166,255,0.2)' };

export function bubble(c: CanvasRenderingContext2D, x: number, y: number, maxW: number, m: Msg, t: number, o: { alpha?: number; id?: string; rightEdge?: boolean } = {}) {
  const id = o.id ?? `mini/ui/bubble-${m.from}`;
  const L = bubbleLayout(c, m.text, maxW, id);
  const right = o.rightEdge ?? m.from === 'you';
  const bx = right ? x - L.w : x;
  const k = easeOutBack(seg(t, m.t0, m.t0 + 0.35), 1.6);
  const alpha = (o.alpha ?? 1) * clamp01(seg(t, m.t0, m.t0 + 0.18));
  // shown text (typed out)
  let shown = m.text;
  if (m.typeOut && m.typeOut > 0) {
    const n = Math.floor(m.text.length * clamp01((t - m.t0) / m.typeOut));
    shown = m.text.slice(0, Math.max(0, n));
  }
  c.save();
  c.globalAlpha *= alpha;
  // pop from the tail corner
  const ox = right ? bx + L.w : bx;
  const oy = y + L.h;
  c.translate(ox, oy);
  c.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k);
  c.translate(-ox, -oy);
  if (m.from === 'sable') {
    const g = c.createLinearGradient(bx, y, bx + L.w, y + L.h);
    g.addColorStop(0, PEARL.from);
    g.addColorStop(1, PEARL.to);
    c.shadowColor = PEARL.glow;
    c.shadowBlur = 14;
    rrect(c, bx, y, L.w, L.h, UI.radius.bubble);
    c.fillStyle = g;
    c.fill();
    c.shadowColor = 'transparent';
    // the iridescent edge
    const e = c.createLinearGradient(bx, y, bx + L.w, y + L.h);
    e.addColorStop(0, 'rgba(199,166,255,0.9)');
    e.addColorStop(0.5, 'rgba(255,143,163,0.6)');
    e.addColorStop(1, 'rgba(120,170,255,0.6)');
    c.strokeStyle = e;
    c.lineWidth = 1;
    rrect(c, bx + 0.5, y + 0.5, L.w - 1, L.h - 1, UI.radius.bubble);
    c.stroke();
  } else {
    rrect(c, bx, y, L.w, L.h, UI.radius.bubble);
    c.fillStyle = UI.youBubble;
    c.fill();
  }
  // text: the full text's layout, so typing out never re-wraps
  const full = fitText(c, m.text, { x: bx + L.padX, y: y + L.padY, w: L.w - L.padX * 2 + 2, h: L.h - L.padY * 2 }, { id, family: UI.font, weight: 540, maxSize: BUBBLE_FONT, minSize: 11, align: 'left', valign: 'middle', lineHeight: L.lh, padding: 0 });
  c.fillStyle = m.from === 'sable' ? UI.sableInk : UI.youInk;
  c.font = full.font;
  let left = shown.length;
  for (const ln of full.lines) {
    if (left <= 0) break;
    const part = ln.text.slice(0, left);
    c.fillText(part, ln.x, ln.y);
    left -= ln.text.length + 1;
  }
  c.restore();
  return { w: L.w, h: L.h };
}

/** three bouncing dots in a small Sable bubble at (x, y) (top-left) */
export function typingDots(c: CanvasRenderingContext2D, x: number, y: number, t: number, o: { alpha?: number } = {}) {
  const w = 58;
  const h = 36;
  c.save();
  c.globalAlpha *= o.alpha ?? 1;
  rrect(c, x, y, w, h, 18);
  c.fillStyle = '#EFE8FA';
  c.fill();
  for (let i = 0; i < 3; i++) {
    const ph = t * 6.5 - i * 0.7;
    const up = Math.max(0, Math.sin(ph)) * 3.2;
    const a = 0.35 + 0.5 * Math.max(0, Math.sin(ph));
    c.beginPath();
    c.arc(x + 17 + i * 12, y + h / 2 - up, 3.6, 0, Math.PI * 2);
    c.fillStyle = `rgba(80,64,110,${a})`;
    c.fill();
  }
  c.restore();
  return { w, h };
}

/**
 * A whole chat with Sable-mini in r: the header (the orb, its name, a status
 * line), bubbles anchored to the bottom (Sable's left with the orb beside
 * the last of a run, yours right), typing dots before Sable's lines, read
 * receipts; older messages scroll up and off as new ones land.
 */
export function chatThread(c: CanvasRenderingContext2D, r: Rect, msgs: Msg[], t: number, o: { title?: string; status?: string; look?: OrbLook; header?: boolean; bottomPad?: number; id?: string } = {}) {
  const id = o.id ?? 'mini/ui/chat';
  const look = o.look ?? { t };
  const header = o.header ?? true;
  const headH = header ? 64 : 0;
  c.save();
  rrect(c, r.x, r.y, r.w, r.h, 0);
  c.clip();
  // bubbles from the bottom up
  const maxW = r.w * 0.74;
  const gap = 8;
  const bottom = r.y + r.h - (o.bottomPad ?? 14);
  const shown = msgs.filter((m) => t >= m.t0 - (m.from === 'sable' ? (m.typing ?? 0.9) : 0));
  // heights (eased in, so the column glides up as a bubble arrives)
  const items = shown.map((m) => {
    const L = bubbleLayout(c, m.text, maxW - 34, `${id}/bubble`);
    const typingNow = m.from === 'sable' && t < m.t0;
    const h = typingNow ? 36 : L.h;
    const grow = typingNow ? easeOut(seg(t, m.t0 - (m.typing ?? 0.9), m.t0 - (m.typing ?? 0.9) + 0.3)) : 1;
    // (sweep 10 round 4: a message you send takes CHAT_ARRIVE s to open its row, and its "Read" line the same, so the
    // thread slides up; it jumped a whole row in one frame, 46.77)
    const arrive = m.from === 'you' && CHAT_ARRIVE > 0 ? easeOut(seg(t, m.t0, m.t0 + CHAT_ARRIVE)) : 1;
    const receiptK = m.from === 'you' && m.read !== undefined ? (CHAT_ARRIVE > 0 ? easeOut(seg(t, m.read, m.read + CHAT_ARRIVE)) : t >= m.read ? 1 : 0) : 0;
    const receipt = receiptK > 0 ? 16 : 0;
    return { m, h: h * grow * arrive + 16 * receiptK, typingNow, receipt, arrive };
  });
  let y = bottom;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    y -= it.h;
    const top = y;
    if (top + it.h < r.y + headH) break;
    if (it.m.from === 'sable') {
      const ax = r.x + 12;
      const last = i === items.length - 1 || items[i + 1].m.from !== 'sable';
      if (last) orbAvatar(c, ax + 12, top + (it.typingNow ? 36 : it.h) - 13, 11, look);
      if (it.typingNow) typingDots(c, ax + 30, top, t);
      else bubble(c, ax + 30, top, maxW - 34, it.m, t, { id: `${id}/bubble` });
    } else {
      bubble(c, r.x + r.w - 12, top, maxW - 34, it.m, t, { id: `${id}/bubble`, rightEdge: true });
      if (it.receipt) uiText(c, `${SHARED.status.read} ${SHARED.status.night}`, { x: r.x + r.w - 160, y: top + it.h - 14, w: 148, h: 13 }, UI.inkFaint, { id: `${id}/read`, maxSize: 11, align: 'right', weight: 500 });
    }
    y -= gap * it.arrive;
  }
  c.restore();
  if (header) {
    c.save();
    const g = c.createLinearGradient(0, r.y, 0, r.y + headH + 16);
    g.addColorStop(0, 'rgba(14,11,20,0.98)');
    g.addColorStop(0.8, 'rgba(14,11,20,0.9)');
    g.addColorStop(1, 'rgba(14,11,20,0)');
    c.fillStyle = g;
    c.fillRect(r.x, r.y, r.w, headH + 16);
    orbAvatar(c, r.x + r.w / 2, r.y + 22, 15, look);
    uiText(c, o.title ?? SHARED.assistant, { x: r.x + 40, y: r.y + 40, w: r.w - 80, h: 16 }, UI.ink, { id: `${id}/title`, maxSize: 13, weight: 650, align: 'center' });
    if (o.status) uiText(c, o.status, { x: r.x + 40, y: r.y + 56, w: r.w - 80, h: 12 }, UI.inkFaint, { id: `${id}/status`, maxSize: 10.5, weight: 500, align: 'center' });
    c.restore();
  }
}

// ------------------------------------------------------------------ keyboard + the alibi
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

export interface KeyboardOpts {
  /** the strip's three slots ('' = empty); the middle one is the offered completion */
  suggestions?: [string, string, string];
  /** 0..1 the middle chip's offer glow */
  offer?: number;
  /** 0..1 the middle chip's press */
  press?: number;
  /** 0..1 the chip's ✓ */
  check?: number;
  /** a key to show pressed (a letter) */
  key?: string;
  /** predicted words in the strip's slots while typing (PREDICT): `slot` 0..2, or -1 for the wide middle; `k` 0..1 how
   *  far it has come in; `press` 0..1 the tap on it; `dim` the word after next */
  words?: { text: string; slot: number; k: number; press?: number; dim?: boolean }[];
  /** the chip's label tint */
  chipInk?: string;
  id?: string;
}

/** the keyboard in r: the suggestion strip (top 44 pt) over three letter rows and a space bar */
export function keyboard(c: CanvasRenderingContext2D, r: Rect, t: number, o: KeyboardOpts = {}) {
  const id = o.id ?? 'mini/ui/kbd';
  const L = suggestLayout(r);
  c.save();
  c.fillStyle = 'rgba(22,20,28,0.96)';
  c.fillRect(r.x, r.y, r.w, r.h);
  c.strokeStyle = 'rgba(255,255,255,0.06)';
  c.lineWidth = 0.6;
  c.beginPath();
  c.moveTo(r.x, r.y + 0.3);
  c.lineTo(r.x + r.w, r.y + 0.3);
  c.stroke();
  // the strip
  const [s0, s1, s2] = o.suggestions ?? ['', '', ''];
  const third = L.strip.w / 3;
  // the side words only when no completion chip is offered (the chip is wide: it covers their slots)
  for (const [i, s] of [s0, s2].entries()) {
    if (!s || s1) continue;
    const sx = L.strip.x + (i === 0 ? 0 : third * 2);
    uiText(c, s, { x: sx + 8, y: L.strip.y + 10, w: third - 16, h: L.strip.h - 20 }, UI.inkDim, { id: `${id}/side`, maxSize: 15, align: 'center' });
  }
  c.strokeStyle = 'rgba(255,255,255,0.10)';
  c.beginPath();
  c.moveTo(L.strip.x + third, L.strip.y + 12);
  c.lineTo(L.strip.x + third, L.strip.y + L.strip.h - 12);
  c.moveTo(L.strip.x + third * 2, L.strip.y + 12);
  c.lineTo(L.strip.x + third * 2, L.strip.y + L.strip.h - 12);
  c.stroke();
  // the predicted words (while typing; they leave as the completion chip is offered)
  for (const w of o.words ?? []) {
    const a = clamp01(w.k) * (1 - clamp01((o.offer ?? 0) * 2.5));
    if (a <= 0 || !w.text) continue;
    const sr = slotRect(L.strip, w.slot);
    c.save();
    c.globalAlpha *= a;
    if (w.press) {
      rrect(c, sr.x + 3, sr.y + 5, sr.w - 6, sr.h - 10, 9);
      c.fillStyle = `rgba(120,112,140,${0.75 * w.press})`;
      c.fill();
    }
    uiText(c, w.text, { x: sr.x + 8, y: sr.y + 10, w: sr.w - 16, h: sr.h - 20 }, w.dim ? UI.inkDim : UI.ink, { id: `${id}/word`, maxSize: 16, align: 'center', weight: w.dim ? 450 : 550 });
    c.restore();
  }
  if (s1) chipDraw(c, L.chip, s1, t, o, id);
  // keys
  c.font = `500 20px "${UI.font}"`;
  for (const k of L.keys) {
    const down = o.key && o.key.toUpperCase() === k.label;
    rrect(c, k.x, k.y, k.w, k.h, UI.radius.key);
    c.fillStyle = down ? 'rgba(120,112,140,0.95)' : k.wide ? 'rgba(58,54,68,0.95)' : 'rgba(78,74,90,0.95)';
    c.fill();
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.fillRect(k.x + 3, k.y + k.h - 0.8, k.w - 6, 0.8);
    if (k.label) uiText(c, k.label === 'SPACE' ? 'space' : k.label, { x: k.x + 2, y: k.y + 4, w: k.w - 4, h: k.h - 8 }, UI.ink, { id: `${id}/key`, maxSize: k.wide ? 14 : 20, align: 'center', weight: k.wide ? 500 : 450 });
  }
  c.restore();
}

function chipDraw(c: CanvasRenderingContext2D, r: Rect, label: string, t: number, o: KeyboardOpts, id: string) {
  const offer = o.offer ?? 1;
  const press = o.press ?? 0;
  const check = o.check ?? 0;
  c.save();
  const s = (0.86 + 0.14 * easeOutBack(offer, 2)) * (1 - 0.05 * press);
  c.translate(r.x + r.w / 2, r.y + r.h / 2);
  c.scale(s, s);
  c.translate(-(r.x + r.w / 2), -(r.y + r.h / 2));
  c.globalAlpha *= clamp01(offer * 1.6);
  // glow
  c.shadowColor = check > 0 ? 'rgba(52,199,89,0.65)' : 'rgba(199,166,255,0.55)';
  c.shadowBlur = 10 + 8 * offer;
  rrect(c, r.x, r.y, r.w, r.h, UI.radius.chip);
  const g = c.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  g.addColorStop(0, press > 0.5 ? '#3B3550' : '#2E2A3E');
  g.addColorStop(1, press > 0.5 ? '#2C2740' : '#221F2E');
  c.fillStyle = g;
  c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = check > 0 ? `rgba(52,199,89,${0.5 + 0.5 * check})` : 'rgba(199,166,255,0.75)';
  c.lineWidth = 1.2;
  rrect(c, r.x + 0.6, r.y + 0.6, r.w - 1.2, r.h - 1.2, UI.radius.chip);
  c.stroke();
  // label (and the ✓ at the right end once tapped)
  const ckW = check > 0 ? 20 : 0;
  // a little sparkle glyph: "suggested"
  c.fillStyle = check > 0 ? UI.chip : '#D9C6FF';
  sparkle(c, r.x + 15, r.y + r.h / 2, 5.2);
  uiText(c, label, { x: r.x + 26, y: r.y + 6, w: r.w - 36 - ckW, h: r.h - 12 }, UI.ink, { id: `${id}/chip`, maxSize: 15.5, weight: 620, align: 'left' });
  if (check > 0) checkmark(c, r.x + r.w - 22, r.y + r.h / 2, 7, check, { color: UI.chip });
  c.restore();
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.beginPath();
  c.moveTo(x, y - s);
  c.quadraticCurveTo(x, y, x + s, y);
  c.quadraticCurveTo(x, y, x, y + s);
  c.quadraticCurveTo(x, y, x - s, y);
  c.quadraticCurveTo(x, y, x, y - s);
  c.fill();
}

/** the chip's ✓ at (x, y), half-size s; k 0..1 draws the stroke */
export function checkmark(c: CanvasRenderingContext2D, x: number, y: number, s: number, k: number, o: { color?: string; width?: number } = {}) {
  const a = [x - s, y];
  const b = [x - s * 0.3, y + s * 0.7];
  const d = [x + s, y - s * 0.75];
  const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const l2 = Math.hypot(d[0] - b[0], d[1] - b[1]);
  const L = (l1 + l2) * clamp01(k);
  c.save();
  c.strokeStyle = o.color ?? UI.chip;
  c.lineWidth = o.width ?? Math.max(1.6, s * 0.32);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(a[0], a[1]);
  if (L <= l1) c.lineTo(a[0] + ((b[0] - a[0]) * L) / l1, a[1] + ((b[1] - a[1]) * L) / l1);
  else {
    c.lineTo(b[0], b[1]);
    const u = (L - l1) / l2;
    c.lineTo(b[0] + (d[0] - b[0]) * u, b[1] + (d[1] - b[1]) * u);
  }
  c.stroke();
  c.restore();
}

/** the touch ripple at (x, y) for a tap at tTap */
export function tapRipple(c: CanvasRenderingContext2D, x: number, y: number, t: number, tTap: number) {
  const u = (t - tTap) / 0.5;
  if (u < 0 || u > 1) return;
  c.save();
  c.globalAlpha *= (1 - u) * 0.55;
  c.strokeStyle = '#E7DAFF';
  c.lineWidth = 2 * (1 - u) + 0.5;
  c.beginPath();
  c.arc(x, y, 8 + 34 * easeOut(u), 0, Math.PI * 2);
  c.stroke();
  c.globalAlpha = (1 - u) * 0.18;
  c.fillStyle = '#E7DAFF';
  c.beginPath();
  c.arc(x, y, 6 + 20 * easeOut(u), 0, Math.PI * 2);
  c.fill();
  c.restore();
}

export interface SuggestLayout {
  /** the text field above the keyboard */
  field: Rect;
  /** the suggestion strip */
  strip: Rect;
  /** the middle chip (aim the thumb at its centre) */
  chip: Rect;
  /** the keyboard (strip + keys) */
  kbd: Rect;
  keys: { label: string; x: number; y: number; w: number; h: number; wide?: boolean }[];
}

/**
 * Where suggest()/keyboard() put things in r (r = the whole area: the field
 * on top, the keyboard filling the bottom 290 pt or less).
 */
export function suggestLayout(r: Rect, o: { kbdH?: number; fieldH?: number } = {}): SuggestLayout {
  const kbdH = Math.min(o.kbdH ?? 286, r.h);
  const kbd = { x: r.x, y: r.y + r.h - kbdH, w: r.w, h: kbdH };
  const fieldH = o.fieldH ?? 96;
  const field = { x: r.x + 14, y: kbd.y - fieldH - 10, w: r.w - 28, h: fieldH };
  const strip = { x: kbd.x + 6, y: kbd.y + 4, w: kbd.w - 12, h: 46 };
  const third = strip.w / 3;
  // the middle chip grows wide enough for a phrase: it takes the middle + some of the sides
  const chip = { x: strip.x + third * 0.18, y: strip.y + 5, w: third * 2.64, h: strip.h - 10 };
  const keys: SuggestLayout['keys'] = [];
  const top = strip.y + strip.h + 6;
  const rowsH = kbd.y + kbd.h - 22 - top;
  const kh = rowsH / 4 - 9;
  const kw = (kbd.w - 6 - 9 * 5.5) / 10;
  ROWS.forEach((row, ri) => {
    const n = row.length;
    const rowW = n * kw + (n - 1) * 5.5;
    let x = kbd.x + (kbd.w - rowW) / 2;
    const y = top + ri * (kh + 9);
    if (ri === 2) {
      keys.push({ label: '⇧', x: kbd.x + 4, y, w: kw * 1.3, h: kh, wide: true });
      keys.push({ label: '⌫', x: kbd.x + kbd.w - 4 - kw * 1.3, y, w: kw * 1.3, h: kh, wide: true });
    }
    for (const ch of row) {
      keys.push({ label: ch, x, y, w: kw, h: kh });
      x += kw + 5.5;
    }
  });
  const y4 = top + 3 * (kh + 9);
  keys.push({ label: '123', x: kbd.x + 4, y: y4, w: kw * 2.3, h: kh, wide: true });
  keys.push({ label: 'SPACE', x: kbd.x + 4 + kw * 2.3 + 6, y: y4, w: kbd.w - 8 - kw * 4.6 - 12, h: kh, wide: true });
  keys.push({ label: 'return', x: kbd.x + kbd.w - 4 - kw * 2.3, y: y4, w: kw * 2.3, h: kh, wide: true });
  return { field, strip, chip, kbd, keys };
}

export interface Alibi {
  typed: string;
  chip: string;
}

export interface SuggestOpts {
  /** when typing starts (default tTap - 1.9) */
  tType?: number;
  /** characters per second (default 15) */
  cps?: number;
  /** the field's small label above the text (e.g. 'Incident note'); none by default */
  label?: string;
  /** the side slots of the strip (default ['the', '', 'a']) */
  sides?: [string, string];
  /** draw the keyboard (default true) */
  keyboard?: boolean;
  kbdH?: number;
  fieldH?: number;
  id?: string;
}

/** PREDICTIVE TYPING (sweep 10 round 4; the critic: "the thumb glides over letter keys and whole words appear"). Each
 *  word is offered in the suggestion strip before the thumb lands on it, and lands in the field on that tap, as on a
 *  phone that predicts the next word: the tap and the word are one event now. `slots` = which slot each word in turn is
 *  offered in (0 left, 1 middle, 2 right; the cycle repeats), `show` = how long before its tap a word is up at least
 *  (s), `fade` = its fade-in (s), `lit` = how long the slot stays pressed (s). `?mntype=0` on the URL shows the old
 *  taps on the words' first letter keys */
export const PREDICT = { on: !(typeof location !== 'undefined' && location.search.includes('mntype=0')), slots: [1, 2, 1, 0], show: 0.3, fade: 0.1, lit: 0.12 };
/** a strip slot's rect: 0..2 the thirds, -1 the wide middle (a phrase with no spaces: one tap) */
function slotRect(strip: Rect, slot: number): Rect {
  const third = strip.w / 3;
  return slot < 0 ? { x: strip.x + third * 0.18, y: strip.y, w: third * 2.64, h: strip.h } : { x: strip.x + third * slot, y: strip.y, w: third, h: strip.h };
}
/** the strip, from a keyboard's keys (suggestLayout's geometry: the top row spans the keyboard less 3 pt a side, the
 *  strip sits 6 pt above it, 46 pt high, 6 pt in from the keyboard's sides); null for a list without positions */
function stripOf(keys: SuggestLayout['keys']): Rect | null {
  const q = keys.find((k) => k.label === 'Q');
  const pk = keys.find((k) => k.label === 'P');
  if (!q || !pk || pk.x <= q.x) return null;
  return { x: q.x + 3, y: q.y - 52, w: pk.x + pk.w - q.x - 6, h: 46 };
}
/** a sent message opens its row in the thread over this long (s; 0 = at once, the old jump: `?mnchat=0` on the URL) */
const CHAT_ARRIVE = typeof location !== 'undefined' && location.search.includes('mnchat=0') ? 0 : 0.2;
/** the pace the field fills at (characters a second): the words land on the thumb's taps over the time the letters would take */
export const SUGGEST_CPS = 15;
/** a thumb's quickest hop between taps (s): a run of short words spreads to this */
const THUMB_HOP = 0.2;
/** no key is hit this close before the chip's tap (s): the thumb is on its way to the chip by then */
export const HIT_CLEAR = 0.2;
/** how long a hit key stays lit (s) */
const KEY_LIT = 0.09;
export interface TypingHit {
  label: string;
  /** the key's centre (UI points) */
  x: number;
  y: number;
  t: number;
  /** how many characters of `typed` are in the field from this hit on */
  n: number;
  /** PREDICT: the word this tap lands and the strip slot it is offered in (-1 = the wide middle) */
  word?: string;
  slot?: number;
}
/**
 * The keys a thumb hits as `typed` goes in, predictive-text style (sweep 9: letters poured out at 15-22 a second while the
 * thumb hopped about, tied to nothing): one tap a word, on its first letter's key, and the whole word (with its space)
 * lands in the field on that tap. The taps are even over the time the letters would take at cps (never closer than
 * THUMB_HOP), so the words fill the same span as before. suggest() lights exactly these keys and shows exactly these words;
 * tapAt takes them as `{ ...hit, type: true }`, so the thumb is on each key on the frame its word lands.
 */
export function typingHits(typed: string, tType: number, cps: number, keys: SuggestLayout['keys']): TypingHit[] {
  const words: { at: number; end: number }[] = [];
  for (const m of typed.matchAll(/\S+/g)) words.push({ at: m.index!, end: Math.min(typed.length, m.index! + m[0].length + 1) });
  if (!words.length) return [];
  const span = Math.max(THUMB_HOP * (words.length - 1), (typed.length / cps) * (words.length - 1) / words.length);
  const out: TypingHit[] = [];
  const strip = PREDICT.on ? stripOf(keys) : null;
  words.forEach((w, i) => {
    const t = tType + (words.length > 1 ? (span * i) / (words.length - 1) : 0);
    if (PREDICT.on) {
      // the word is offered in a strip slot and lands on the tap there
      const slot = words.length === 1 ? -1 : PREDICT.slots[i % PREDICT.slots.length];
      const sr = strip ? slotRect(strip, slot) : { x: 0, y: 0, w: 0, h: 0 };
      out.push({ label: '', x: sr.x + sr.w / 2, y: sr.y + sr.h / 2, t, n: w.end, word: typed.slice(w.at, w.end).trim(), slot });
      return;
    }
    let k: SuggestLayout['keys'][number] | undefined;
    for (let j = w.at; j < w.end && !k; j++) k = keys.find((q) => q.label === typed[j].toUpperCase());
    // a word with no key of its own (a number, a sign) still lands on a tap: the space bar's middle
    k ??= keys.find((q) => q.label === 'SPACE');
    if (k) out.push({ label: k.label, x: k.x + k.w / 2, y: k.y + k.h / 2, t, n: w.end });
  });
  return out;
}

/** how many characters of `typed` are in the field at t (the words land on the hits: typingHits) */
export function typedCount(typed: string, tType: number, cps: number, t: number) {
  let n = 0;
  for (const h of typingHits(typed, tType, cps, TYPE_KEYS)) if (t >= h.t) n = h.n;
  return n;
}
/** (typedCount only needs the times: any keyboard's labels) */
const TYPE_KEYS = [...'QWERTYUIOPASDFGHJKLZXCVBNM'].map((label) => ({ label, x: 0, y: 0, w: 1, h: 1 })).concat([{ label: 'SPACE', x: 0, y: 0, w: 1, h: 1 }]) as SuggestLayout['keys'];

/** those hits as taps for MnPhone.tapAt: put them before the chip's tap */
export const typedKeys = (typed: string, tType: number, cps: number, keys: SuggestLayout['keys']) => typingHits(typed, tType, cps, keys).map((h) => ({ x: h.x, y: h.y, t: h.t, type: true }));

/**
 * THE ALIBI DEVICE in r: `alibi.typed` types into the field from tType, the
 * suggestion chip offers `alibi.chip` (lilac glow) as the typing finishes, the
 * thumb taps it at tTap (press, ripple), the chip turns green with a ✓ and the
 * completion flies into the field ("typed chip ✓"). Returns the layout (aim
 * the thumb at layout.chip's centre for tTap; phone.tap(...) adds the haptic).
 */
export function suggest(c: CanvasRenderingContext2D, r: Rect, alibi: Alibi, tTap: number, t: number, o: SuggestOpts = {}): SuggestLayout {
  const id = o.id ?? 'mini/ui/suggest';
  const L = suggestLayout(r, { kbdH: o.kbdH, fieldH: o.fieldH });
  const cps = o.cps ?? SUGGEST_CPS;
  const tType = o.tType ?? tTap - 1.9;
  // (PREDICT: a word whose tap would come within HIT_CLEAR of the chip's tap has no tap of its own, the thumb is on its
  // way to the chip: it lands with the completion on the chip's tap, not by itself)
  const typedN = PREDICT.on ? typingHits(alibi.typed, tType, cps, TYPE_KEYS).reduce((n, h) => (t >= h.t && h.t < tTap - HIT_CLEAR ? h.n : n), 0) : typedCount(alibi.typed, tType, cps, t);
  const tTyped = tType + alibi.typed.length / cps;
  const offer = easeOut(seg(t, Math.min(tTyped - 0.05, tTap - 0.5), Math.min(tTyped + 0.3, tTap - 0.1)));
  const press = seg(t, tTap - 0.06, tTap) * (1 - seg(t, tTap + 0.12, tTap + 0.3));
  const check = easeOut(seg(t, tTap + 0.08, tTap + 0.45));
  const done = t >= tTap;
  // the field
  c.save();
  panel(c, L.field, 16, 'rgba(26,24,34,0.92)');
  let ty = L.field.y + 12;
  if (o.label) {
    uiText(c, o.label, { x: L.field.x + 14, y: ty, w: L.field.w - 28, h: 14 }, UI.inkFaint, { id: `${id}/label`, maxSize: 11.5, weight: 600, upper: true, tracking: 0.06 });
    ty += 18;
  }
  const box = { x: L.field.x + 14, y: ty, w: L.field.w - 28 - 24, h: L.field.y + L.field.h - 10 - ty };
  const full = `${alibi.typed} ${alibi.chip}`;
  const fr = fitText(c, full, box, { id: `${id}/field`, family: UI.font, weight: 520, maxSize: 19, minSize: 11, align: 'left', valign: 'top', lineHeight: 1.22, padding: 0 });
  c.font = fr.font;
  // draw typed part in ink; the completion in lilac flashing to white once accepted
  const flyK = easeOut(seg(t, tTap, tTap + 0.35));
  let idx = 0;
  let caretX = box.x;
  let caretY = fr.lines[0]?.y ?? box.y + 16;
  let linePos = 0;
  for (const ln of fr.lines) {
    // each row starts at its own place in the text: a wrap swallows the space at the break, so a running count slipped
    // by one a row, and when the break fell between the typed words and the completion, the completion's first letter
    // sat on the boundary and was never drawn ("because of / ormal ups and downs", 30.0-30.5, sweep 10 round 4)
    const at = full.indexOf(ln.text, linePos);
    if (at >= 0) {
      idx = at;
      linePos = at + ln.text.length;
    }
    let x = ln.x;
    const words = ln.text.split(' ');
    for (let wi = 0; wi < words.length; wi++) {
      const wd = words[wi] + (wi < words.length - 1 ? ' ' : '');
      for (const ch of wd) {
        const inTyped = idx < alibi.typed.length;
        const inChip = idx > alibi.typed.length;
        const w = c.measureText(ch).width;
        if (inTyped && idx < typedN) {
          c.fillStyle = UI.ink;
          c.fillText(ch, x, ln.y);
          caretX = x + w;
          caretY = ln.y;
        } else if ((inChip || (PREDICT.on && inTyped)) && done) {
          c.globalAlpha = flyK;
          c.fillStyle = flyK < 1 ? '#E3D3FF' : UI.ink;
          c.fillText(ch, x, ln.y + (1 - flyK) * 18);
          c.globalAlpha = 1;
          caretX = x + w;
          caretY = ln.y;
        }
        x += w;
        idx++;
      }
    }
    idx += 0;
  }
  // caret (blinks while idle)
  const blink = t < tType || (t > tTyped && t < tTap) ? (Math.sin(t * 9) > 0 ? 1 : 0) : 1;
  if (!done || t < tTap + 0.6) {
    c.fillStyle = `rgba(199,166,255,${0.9 * blink})`;
    c.fillRect(caretX + 1.5, caretY - 16, 1.8, 20);
  }
  if (check > 0) checkmark(c, L.field.x + L.field.w - 22, L.field.y + L.field.h / 2, 8, check, { color: UI.chip });
  c.restore();
  if (o.keyboard !== false) {
    const sides = o.sides ?? ['the', 'a'];
    // the key lit is the one the thumb is on (typingHits; a phone never lights a key by itself)
    const hits = typingHits(alibi.typed, tType, cps, L.keys).filter((h) => h.t < tTap - HIT_CLEAR);
    const hit = PREDICT.on ? undefined : hits.find((h) => t >= h.t - 1 / 60 && t < h.t + KEY_LIT);
    // PREDICT: the next word is up in its slot before the thumb lands on it (and the one after it, dim, in its own)
    const words: KeyboardOpts['words'] = [];
    if (PREDICT.on) {
      const ni = hits.findIndex((h) => t < h.t + PREDICT.lit);
      for (let j = ni; j >= 0 && j < Math.min(hits.length, ni + 2); j++) {
        const h = hits[j];
        // a word comes up as the one before it lands (the first one: `show` before its tap)
        const from = j === ni ? Math.min(h.t - PREDICT.show, j > 0 ? hits[j - 1].t + PREDICT.lit : h.t - PREDICT.show) : hits[j - 1].t + PREDICT.lit;
        if (j > ni && hits[j].slot === hits[ni].slot) continue;
        words.push({ text: h.word ?? '', slot: h.slot ?? 1, k: seg(t, from, from + PREDICT.fade), press: j === ni ? seg(t, h.t - 0.03, h.t) * (1 - seg(t, h.t + PREDICT.lit * 0.5, h.t + PREDICT.lit)) : 0, dim: j > ni });
      }
    }
    keyboard(c, L.kbd, t, { suggestions: [sides[0], alibi.chip, sides[1]], offer, press, check, key: hit?.label, words, id: `${id}/kbd` });
    tapRipple(c, L.chip.x + L.chip.w / 2, L.chip.y + L.chip.h / 2, t, tTap);
  }
  return L;
}

// ------------------------------------------------------------------ apps and cards
/** an app's chrome in r: a title bar (back chevron, icon, name), returns the content rect below it */
export function appFrame(c: CanvasRenderingContext2D, r: Rect, name: string, t: number, o: { icon?: IconKind; back?: boolean; bg?: string; sub?: string; id?: string } = {}): Rect {
  const id = o.id ?? 'mini/ui/app';
  c.save();
  c.fillStyle = o.bg ?? '#0E0C13';
  c.fillRect(r.x, r.y, r.w, r.h);
  const barH = 52;
  const top = r.y + UI.safeTop - 6;
  if (o.back !== false) {
    c.strokeStyle = '#C7A6FF';
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(r.x + 26, top + 16);
    c.lineTo(r.x + 18, top + 25);
    c.lineTo(r.x + 26, top + 34);
    c.stroke();
  }
  if (o.icon) appIcon(c, r.x + r.w / 2 - 70, top + 11, 26, o.icon);
  uiText(c, name, { x: r.x + r.w / 2 - (o.icon ? 38 : 100), y: top + 12, w: o.icon ? 160 : 200, h: 26 }, UI.ink, { id: `${id}/title`, maxSize: 18, weight: 700, align: o.icon ? 'left' : 'center' });
  if (o.sub) uiText(c, o.sub, { x: r.x + 40, y: top + 38, w: r.w - 80, h: 14 }, UI.inkFaint, { id: `${id}/sub`, maxSize: 11.5, weight: 500, align: 'center' });
  c.strokeStyle = 'rgba(255,255,255,0.07)';
  c.lineWidth = 0.6;
  c.beginPath();
  c.moveTo(r.x, top + barH + (o.sub ? 8 : 0));
  c.lineTo(r.x + r.w, top + barH + (o.sub ? 8 : 0));
  c.stroke();
  c.restore();
  const y = top + barH + (o.sub ? 8 : 0);
  return { x: r.x, y, w: r.w, h: r.y + r.h - y };
}

/** a frosted card: kicker (small caps), title, body, an accent rule on the left */
export function card(c: CanvasRenderingContext2D, r: Rect, o: { kicker?: string; title?: string; body?: string; accent?: string; alpha?: number; fill?: string; id?: string }) {
  const id = o.id ?? 'mini/ui/card';
  panel(c, r, UI.radius.card, o.fill ?? UI.panel, o.alpha ?? 1);
  c.save();
  c.globalAlpha *= o.alpha ?? 1;
  if (o.accent) {
    c.fillStyle = o.accent;
    rrect(c, r.x + 10, r.y + 16, 3, r.h - 32, 1.5);
    c.fill();
  }
  const x = r.x + 22;
  const w = r.w - 40;
  let y = r.y + 16;
  if (o.kicker) {
    uiText(c, o.kicker, { x, y, w, h: 14 }, o.accent ?? UI.inkFaint, { id: `${id}/kicker`, maxSize: 11, weight: 650, upper: true, tracking: 0.07 });
    y += 20;
  }
  const rest = r.y + r.h - 14 - y;
  if (o.title && o.body) {
    uiText(c, o.title, { x, y, w, h: Math.min(48, rest * 0.42) }, UI.ink, { id: `${id}/title`, maxSize: 20, weight: 720, valign: 'top', lineHeight: 1.1 });
    y += Math.min(48, rest * 0.42) + 4;
    uiText(c, o.body, { x, y, w, h: r.y + r.h - 14 - y }, UI.inkDim, { id: `${id}/body`, maxSize: 15, weight: 460, valign: 'top', lineHeight: 1.25 });
  } else if (o.title) uiText(c, o.title, { x, y, w, h: rest }, UI.ink, { id: `${id}/title`, maxSize: 22, weight: 720, valign: 'top', lineHeight: 1.12 });
  else if (o.body) uiText(c, o.body, { x, y, w, h: rest }, UI.inkDim, { id: `${id}/body`, maxSize: 15, weight: 460, valign: 'top', lineHeight: 1.25 });
  c.restore();
}

/**
 * The plain explanatory caption in the phone's own voice: mono caps on a
 * dark chip with a lilac tick, fitted into r. k 0..1 reveals it (a wipe).
 */
export function caption(c: CanvasRenderingContext2D, r: Rect, text: string, o: { k?: number; id?: string; ink?: string; fill?: string } = {}) {
  const k = clamp01(o.k ?? 1);
  if (k <= 0) return;
  const id = o.id ?? 'mini/ui/caption';
  c.save();
  c.globalAlpha *= clamp01(k * 2);
  rrect(c, r.x, r.y, r.w, r.h, 12);
  c.fillStyle = o.fill ?? 'rgba(10,9,14,0.86)';
  c.fill();
  c.strokeStyle = 'rgba(199,166,255,0.35)';
  c.lineWidth = 0.8;
  c.stroke();
  c.fillStyle = '#C7A6FF';
  rrect(c, r.x + 10, r.y + 12, 2.5, r.h - 24, 1.2);
  c.fill();
  // the wipe: text revealed left to right
  c.beginPath();
  c.rect(r.x, r.y, r.w * (0.15 + 0.85 * easeOut(k)), r.h);
  c.clip();
  uiText(c, text, { x: r.x + 22, y: r.y + 10, w: r.w - 34, h: r.h - 20 }, o.ink ?? '#EDE6FA', { id, family: UI.mono, weight: 500, maxSize: 14, minSize: 7, upper: true, lineHeight: 1.32, tracking: 0.01, valign: 'middle' });
  c.restore();
}

/** a Screen Time card: a big total, a week of bars, top apps */
export function screenTime(c: CanvasRenderingContext2D, r: Rect, o: { title?: string; total: string; sub?: string; bars: number[]; days?: string[]; top?: { app: string; time: string; icon?: IconKind }[]; highlight?: number; id?: string }) {
  const id = o.id ?? 'mini/ui/screentime';
  panel(c, r, UI.radius.card, UI.panel);
  c.save();
  const x = r.x + 18;
  const w = r.w - 36;
  uiText(c, o.title ?? SHARED.apps.screenTime, { x, y: r.y + 14, w, h: 14 }, UI.inkFaint, { id: `${id}/title`, maxSize: 11.5, weight: 650, upper: true, tracking: 0.07 });
  uiText(c, o.total, { x, y: r.y + 32, w, h: 34 }, UI.ink, { id: `${id}/total`, maxSize: 30, weight: 700 });
  if (o.sub) uiText(c, o.sub, { x, y: r.y + 66, w, h: 16 }, UI.inkDim, { id: `${id}/sub`, maxSize: 13 });
  const by = r.y + 90;
  const bh = Math.max(30, r.h * 0.32);
  const n = o.bars.length;
  const bw = w / n;
  const mx = Math.max(...o.bars, 1e-6);
  for (let i = 0; i < n; i++) {
    const h = (o.bars[i] / mx) * bh;
    rrect(c, x + i * bw + bw * 0.2, by + bh - h, bw * 0.6, h, 3);
    c.fillStyle = i === (o.highlight ?? n - 1) ? '#C7A6FF' : 'rgba(199,166,255,0.35)';
    c.fill();
    if (o.days?.[i]) uiText(c, o.days[i], { x: x + i * bw, y: by + bh + 4, w: bw, h: 12 }, UI.inkFaint, { id: `${id}/day`, maxSize: 10, align: 'center' });
  }
  let ty = by + bh + 24;
  for (const a of o.top ?? []) {
    if (ty + 26 > r.y + r.h - 8) break;
    appIcon(c, x, ty, 22, a.icon ?? 'orb', { look: { t: 0 } });
    uiText(c, a.app, { x: x + 32, y: ty + 3, w: w * 0.6, h: 17 }, UI.ink, { id: `${id}/app`, maxSize: 14, weight: 560 });
    uiText(c, a.time, { x: x + w * 0.6, y: ty + 3, w: w * 0.4, h: 17 }, UI.inkDim, { id: `${id}/time`, maxSize: 14, align: 'right' });
    ty += 30;
  }
  c.restore();
}
