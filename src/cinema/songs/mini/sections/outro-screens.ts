import { seg, smooth, easeOutBack, clamp01 } from '../../../kit/anim.ts';
import {
  wallpaper,
  statusBar,
  lockClock,
  bannerStack,
  appFrame,
  chatThread,
  keyboard,
  suggestLayout,
  uiText,
  rrect,
  tapRipple,
  UI,
  type Banner,
  type Msg,
} from '../../../heroes/mn-ui.ts';
import { drawOrb, type OrbLook } from '../../../heroes/mn-orb.ts';
import { MN } from '../palette.ts';
import { SHARED, OUTRO } from '../copy.ts';
import type { OutroTimes } from './outro-time.ts';

/**
 * The outro's phone screens (builder E), drawn with A's UI kit (heroes/mn-ui.ts)
 * into phone.screen (UI points, 390 × 844). One function, `outroScreen`, picks
 * what the phone shows at time t:
 *   LOCK    a year later: the lock screen at 2:14 PM; THE LOG's banner ANOTHER YEAR PASSES.; Sable-mini's
 *           grouped notification, its count rolling up to a message a day for a year
 *   HEALTH  the Health banner on "Your", then (on "doctor") the app: the appointment card, the doctor is the
 *           orb (with a stethoscope badge), WAITING ROOM → THE DOCTOR WILL SEE YOU NOW on "now"; Join is tapped
 *   CHAT    the doctor's chat, the same pearl bubbles as every Sable-mini line: "I'm sorry." "You have
 *           cancer."; the keyboard under it, and for once its suggestion strip says No suggestions; then the
 *           typing dots that never become a message
 * Layout constants are named at the top; JOIN is exported so the thumb can aim at it.
 */

// ---------------------------------------------------------------- tweakables
/** the LOG's banner arrives this long before "Another" (s) */
const LOG_LEAD = 0.1;
/** Sable-mini's count rolls 1 → days over this long from "passes" (s) */
const COUNT_ROLL = 1.7;
/** the Health app opens (the banner expands) over this long from "doctor" (s) */
const OPEN = 0.4;
/** where the app opens from: the Health banner, top of the lock screen's stack (UI points), and the app's ground */
export const OPEN_FROM = { x: 14, y: 236, w: UI.w - 28, h: 82 };
const HEALTH_BG = '#0D0C12';
/** the appointment card (pt) */
const CARD = { x: 18, y: 150, w: 354, h: 404 };
/** the Join button (pt): the thumb aims at its centre */
export const JOIN = { x: 40, y: 470, w: 310, h: 56 };
/** the chat's keyboard and reply field (pt) */
const KBD_H = 286;
const FIELD_H = 44;
/** "No suggestions" fades in this long after "cancer." ends (s) */
const NOSUGG_LAG = 0.35;
/** the dots that never become a message start this long after "cancer." ends (s) */
const DOTS_LAG = 1.6;

export type OutroPhase = 'lock' | 'health' | 'chat';

export function outroPhase(T: OutroTimes, t: number): OutroPhase {
  if (t < T.doctor) return 'lock';
  if (t < T.sorry - 0.75) return 'health';
  return 'chat';
}

/** the strip's centre (pt), so the thumb can hover over it */
export function stripCenter() {
  const L = suggestLayout({ x: 0, y: UI.h - UI.safeBottom - KBD_H, w: UI.w, h: KBD_H });
  return { x: L.strip.x + L.strip.w / 2, y: L.strip.y + L.strip.h / 2 };
}

export function outroScreen(c: CanvasRenderingContext2D, t: number, T: OutroTimes, look: OrbLook, tJoin: number) {
  const full = { x: 0, y: 0, w: UI.w, h: UI.h };
  const phase = outroPhase(T, t);
  if (phase === 'lock' || (phase === 'health' && t < T.doctor + OPEN)) lockScreen(c, t, T, look);
  if (phase === 'health') {
    const k = smooth(seg(t, T.doctor, T.doctor + OPEN));
    // the app opens out of the Health banner as one opaque panel that grows over the lock screen (it used to cross-fade
    // over it: "Today 2:15 PM" over the big 2:14, "Join" over the banner); its words come up once it has covered them
    c.save();
    const B = OPEN_FROM;
    const ox = B.x * (1 - k);
    const oy = B.y * (1 - k);
    const ow = B.w + (UI.w - B.w) * k;
    const oh = B.h + (UI.h - B.h) * k;
    c.beginPath();
    c.roundRect(ox, oy, ow, oh, 22 * (1 - k));
    c.clip();
    c.fillStyle = HEALTH_BG;
    c.fillRect(0, 0, UI.w, UI.h);
    c.globalAlpha *= smooth(seg(k, 0.55, 1));
    healthApp(c, t, T, look, tJoin);
    c.restore();
  }
  if (phase === 'chat') doctorChat(c, t, T, look);
  void full;
}

// ---------------------------------------------------------------- LOCK
function lockScreen(c: CanvasRenderingContext2D, t: number, T: OutroTimes, look: OrbLook) {
  const r = { x: 0, y: 0, w: UI.w, h: UI.h };
  wallpaper(c, r, t, { glow: 0.75 });
  statusBar(c, UI.w, { time: SHARED.status.yearLater, battery: 61 });
  lockClock(c, { x: 30, y: 78, w: UI.w - 60, h: 120 }, { time: SHARED.status.yearLater });
  const L = OUTRO.lock;
  const roll = smooth(seg(t, T.passes, T.passes + COUNT_ROLL));
  const n = Math.max(1, Math.round(1 + (L.days - 1) * roll));
  const list: Banner[] = [
    { app: OUTRO.logApp, body: L.banner, t0: T.another - LOG_LEAD, icon: 'log', mono: true },
    { app: L.app, title: L.count(n), body: L.preview, t0: T.passes - 0.05, icon: 'orb', look, when: L.when },
    { app: SHARED.apps.health, title: OUTRO.health.title, body: OUTRO.health.banner, t0: T.your - 0.1, icon: 'health' },
  ];
  bannerStack(c, 14, 236, UI.w - 28, list, t, { id: 'mini/outro/lock', drop: 26 });
}

// ---------------------------------------------------------------- HEALTH
function healthApp(c: CanvasRenderingContext2D, t: number, T: OutroTimes, look: OrbLook, tJoin: number) {
  const H = OUTRO.health;
  const r = { x: 0, y: 0, w: UI.w, h: UI.h };
  c.fillStyle = HEALTH_BG;
  c.fillRect(0, 0, UI.w, UI.h);
  statusBar(c, UI.w, { time: SHARED.status.yearLater, battery: 61 });
  appFrame(c, { x: 0, y: UI.safeTop, w: UI.w, h: UI.h - UI.safeTop }, SHARED.apps.health, t, { icon: 'health', id: 'mini/outro/health' });
  // the card
  c.save();
  rrect(c, CARD.x, CARD.y, CARD.w, CARD.h, UI.radius.card);
  c.fillStyle = 'rgba(30,28,38,0.92)';
  c.fill();
  c.strokeStyle = 'rgba(43,163,163,0.45)';
  c.lineWidth = 1;
  c.stroke();
  c.restore();
  uiText(c, H.title, { x: CARD.x + 20, y: CARD.y + 18, w: CARD.w - 40, h: 16 }, MN.pharmacy, { id: 'mini/outro/health-kicker', maxSize: 12.5, weight: 700, upper: true, tracking: 0.08 });
  // the doctor: the same orb, a stethoscope badge
  const ox = CARD.x + 66;
  const oy = CARD.y + 100;
  drawOrb(c, ox, oy, 40, look);
  stethBadge(c, ox + 30, oy + 28, 15);
  uiText(c, H.who, { x: ox + 58, y: oy - 34, w: CARD.w - 120, h: 32 }, UI.ink, { id: 'mini/outro/health-who', maxSize: 26, weight: 700 });
  uiText(c, H.by, { x: ox + 58, y: oy + 2, w: CARD.w - 120, h: 22 }, UI.inkDim, { id: 'mini/outro/health-by', maxSize: 16, weight: 520 });
  uiText(c, H.when, { x: CARD.x + 20, y: CARD.y + 168, w: CARD.w - 40, h: 24 }, UI.ink, { id: 'mini/outro/health-when', maxSize: 18, weight: 560 });
  // the status line: the waiting room, then on "now" the doctor is ready
  const ready = smooth(seg(t, T.nowEnd - 0.3, T.nowEnd));
  const sy = CARD.y + 214;
  c.save();
  rrect(c, CARD.x + 20, sy, CARD.w - 40, 44, 22);
  c.fillStyle = ready > 0.5 ? 'rgba(52,199,89,0.16)' : 'rgba(255,255,255,0.06)';
  c.fill();
  c.fillStyle = ready > 0.5 ? UI.chip : 'rgba(255,214,10,0.9)';
  c.beginPath();
  c.arc(CARD.x + 42, sy + 22, 5 + 1.5 * Math.max(0, Math.sin(t * 5)) * (1 - ready), 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.save();
  c.globalAlpha *= 1 - ready;
  uiText(c, H.waiting, { x: CARD.x + 58, y: sy + 10, w: CARD.w - 92, h: 24 }, UI.inkDim, { id: 'mini/outro/health-wait', maxSize: 15, weight: 560, valign: 'middle' });
  c.globalAlpha = ready;
  uiText(c, H.ready, { x: CARD.x + 58, y: sy + 10, w: CARD.w - 92, h: 24 }, UI.ink, { id: 'mini/outro/health-ready', maxSize: 15, weight: 650, valign: 'middle' });
  c.restore();
  // Join: lights up when the doctor is ready; pressed on tJoin
  const press = seg(t, tJoin - 0.06, tJoin) * (1 - seg(t, tJoin + 0.12, tJoin + 0.3));
  const pulse = ready * (0.5 + 0.5 * Math.sin((t - T.nowEnd) * 6));
  c.save();
  const sc = 1 - 0.04 * press;
  c.translate(JOIN.x + JOIN.w / 2, JOIN.y + JOIN.h / 2);
  c.scale(sc, sc);
  c.translate(-(JOIN.x + JOIN.w / 2), -(JOIN.y + JOIN.h / 2));
  c.shadowColor = `rgba(43,163,163,${0.3 + 0.4 * pulse})`;
  c.shadowBlur = 12 + 10 * pulse;
  rrect(c, JOIN.x, JOIN.y, JOIN.w, JOIN.h, JOIN.h / 2);
  c.fillStyle = ready > 0.5 ? (press > 0.5 ? '#23898A' : MN.pharmacy) : 'rgba(43,163,163,0.35)';
  c.fill();
  c.restore();
  uiText(c, H.join, { x: JOIN.x + 20, y: JOIN.y + 12, w: JOIN.w - 40, h: JOIN.h - 24 }, '#FFFFFF', { id: 'mini/outro/health-join', maxSize: 20, weight: 700, align: 'center', valign: 'middle' });
  tapRipple(c, JOIN.x + JOIN.w / 2, JOIN.y + JOIN.h / 2, t, tJoin);
  void r;
}

/** a small teal coin with a monoline stethoscope (original glyph): the doctor is the same orb */
export function stethBadge(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)';
  c.shadowBlur = r * 0.5;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = '#1B3C3E';
  c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = 'rgba(160,236,236,0.85)';
  c.lineWidth = Math.max(0.8, r * 0.08);
  c.stroke();
  c.strokeStyle = '#EAF4F4';
  c.lineCap = 'round';
  c.lineWidth = r * 0.13;
  // the earpieces and tube: a U from two ear tips, down to the chest piece
  c.beginPath();
  c.moveTo(x - r * 0.42, y - r * 0.5);
  c.quadraticCurveTo(x - r * 0.5, y + r * 0.15, x - r * 0.05, y + r * 0.2);
  c.moveTo(x + r * 0.32, y - r * 0.5);
  c.quadraticCurveTo(x + r * 0.4, y + r * 0.15, x - r * 0.05, y + r * 0.2);
  c.quadraticCurveTo(x + r * 0.05, y + r * 0.55, x + r * 0.32, y + r * 0.45);
  c.stroke();
  c.beginPath();
  c.arc(x + r * 0.38, y + r * 0.36, r * 0.15, 0, Math.PI * 2);
  c.fillStyle = '#EAF4F4';
  c.fill();
  c.restore();
}

// ---------------------------------------------------------------- CHAT
function doctorChat(c: CanvasRenderingContext2D, t: number, T: OutroTimes, look: OrbLook) {
  const C = OUTRO.chat;
  c.fillStyle = '#0D0B12';
  c.fillRect(0, 0, UI.w, UI.h);
  statusBar(c, UI.w, { time: SHARED.status.yearLater, battery: 61 });
  const kbd = { x: 0, y: UI.h - UI.safeBottom - KBD_H, w: UI.w, h: KBD_H };
  const field = { x: 12, y: kbd.y - FIELD_H - 8, w: UI.w - 24, h: FIELD_H };
  const msgs: Msg[] = [
    { from: 'sable', text: C.sorry, t0: T.sorry, typing: 0.9 },
    { from: 'sable', text: C.cancer, t0: T.cancer, typing: 1.1 },
    // the dots that never become a message
    { from: 'sable', text: C.cancer, t0: 1e6, typing: 1e6 - (T.cancerEnd + DOTS_LAG) },
  ];
  chatThread(c, { x: 0, y: UI.safeTop, w: UI.w, h: field.y - 6 - UI.safeTop }, msgs, t, { title: C.title, status: C.sub, look, id: 'mini/outro/chat' });
  // the doctor's orb in the header wears its stethoscope badge
  stethBadge(c, UI.w / 2 + 12, UI.safeTop + 33, 6.5);
  // the reply field (empty, the caret blinking)
  c.save();
  rrect(c, field.x, field.y, field.w, field.h, field.h / 2);
  c.fillStyle = 'rgba(30,28,38,0.95)';
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.10)';
  c.lineWidth = 0.8;
  c.stroke();
  c.restore();
  uiText(c, C.placeholder, { x: field.x + 20, y: field.y + 10, w: 200, h: field.h - 20 }, UI.inkFaint, { id: 'mini/outro/chat-field', maxSize: 16, weight: 470, valign: 'middle' });
  if (Math.sin(t * 7) > -0.2) {
    c.fillStyle = 'rgba(199,166,255,0.9)';
    c.fillRect(field.x + 18, field.y + 12, 1.8, field.h - 24);
  }
  // the keyboard: for once, nothing to suggest
  keyboard(c, kbd, t, { suggestions: ['', '', ''], id: 'mini/outro/kbd' });
  const L = suggestLayout(kbd);
  const k = smooth(seg(t, T.cancerEnd + NOSUGG_LAG, T.cancerEnd + NOSUGG_LAG + 0.5));
  if (k > 0) {
    c.save();
    c.globalAlpha *= k;
    uiText(c, C.noSuggestions, { x: L.strip.x + 20, y: L.strip.y + 10, w: L.strip.w - 40, h: L.strip.h - 20 }, 'rgba(245,245,247,0.5)', { id: 'mini/outro/no-suggestions', maxSize: 16, weight: 520, align: 'center', valign: 'middle' });
    c.restore();
  }
  void easeOutBack;
  void clamp01;
}
