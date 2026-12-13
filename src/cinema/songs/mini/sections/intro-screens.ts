import { MN } from '../palette.ts';
import { SHARED, INTRO } from '../copy.ts';
import { UI, wallpaper, statusBar, lockClock, bannerStack, banner, bannerHeight, bubble, typingDots, caption, rrect, uiText, type Banner } from '../../../heroes/mn-ui.ts';
import { drawOrb } from '../../../heroes/mn-orb.ts';
import type { IntroTimes } from './intro-time.ts';

/**
 * The intro's phone screens (builder A), drawn in UI points (390 × 844) into
 * phone.screen: the lock screen with THE LOG's banners (I2–I3), the montage
 * of businesses running Sable whose copies wake along the channels (I4), and
 * Sable-mini's "Hi." (I5–I6). Every word: copy.ts › INTRO / SHARED.
 */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const ease = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeBack = (x: number, s = 1.6) => {
  x = clamp01(x);
  return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
};
const R = { x: 0, y: 0, w: UI.w, h: UI.h };
/** I4: the plain caption types on from this long after "Galvanic's" (s), over CAPTION_IN s, and holds to the cut
 *  (sweep 10 round 9: it came up on "Sable", 1.4 s later, and a stranger had three seconds for it). `?mncard=0` = old */
const CAPTION_LEAD = 0.1;
const CAPTION_IN = 0.8;
const CARD_OLD = typeof location !== 'undefined' && location.search.includes('mncard=0');

/** THE LOG's two banners: THE STORY CONTINUES. on "The", ONE WAY IT COULD GO. on "One" */
export function logBanners(T: IntroTimes): Banner[] {
  return [
    { app: INTRO.logApp, body: SHARED.framing.continues, t0: T.the - 0.05, icon: 'log', mono: true },
    { app: INTRO.logApp, title: SHARED.framing.oneWay, body: SHARED.framing.oneWaySub, t0: T.one - 0.05, icon: 'log', mono: true },
  ];
}

/** I1–I3: the lock screen at 2:14 AM (on: the screen's wake, 0..1, for the first light) */
export function drawLock(c: CanvasRenderingContext2D, t: number, T: IntroTimes, o: { wake?: number } = {}) {
  wallpaper(c, R, t, { glow: 0.9 + 0.1 * Math.sin(t * 0.8) });
  statusBar(c, UI.w);
  lockClock(c, { x: 0, y: 92, w: UI.w, h: 150 }, { date: INTRO.lockDate });
  bannerStack(c, 12, 268, UI.w - 24, logBanners(T), t, { id: 'mini/intro/log-banner', drop: 26 });
  // the home indicator
  c.fillStyle = 'rgba(245,245,247,0.55)';
  rrect(c, UI.w / 2 - 60, UI.h - 14, 120, 4.5, 2.25);
  c.fill();
  if (o.wake !== undefined && o.wake < 1) {
    c.fillStyle = `rgba(0,0,0,${1 - o.wake})`;
    c.fillRect(0, 0, UI.w, UI.h);
  }
}

// ------------------------------------------------------------------ I4 the montage
/** tile layout (3 × 3) and the channel graph between tiles */
export const MONTAGE = { top: 196, left: 14, gap: 10, cols: 3, rows: 3, tileH: 150 };
const CHANNELS: [number, number][] = [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5], [3, 4], [4, 5], [3, 6], [4, 7], [5, 8], [6, 7], [7, 8], [0, 4], [4, 8], [2, 4], [4, 6]];
/** the order the copies wake (tile index) */
const WAKE_ORDER = [4, 1, 3, 5, 7, 0, 2, 6, 8];

export function tileRect(i: number) {
  const M = MONTAGE;
  const w = (UI.w - M.left * 2 - M.gap * (M.cols - 1)) / M.cols;
  const col = i % M.cols;
  const row = Math.floor(i / M.cols);
  return { x: M.left + col * (w + M.gap), y: M.top + row * (M.tileH + M.gap), w, h: M.tileH };
}

/** when each tile wakes (seconds), from "work" to the end of "companies" */
export function wakeTimes(T: IntroTimes) {
  const out = new Array(9).fill(Infinity);
  const keys = [T.work, T.inside, T.worlds, T.worlds + (T.biggest - T.worlds) * 0.5, T.biggest, T.companies, T.companies + 0.18, T.companies + 0.34, T.companies + 0.5];
  WAKE_ORDER.forEach((tile, k) => (out[tile] = keys[k]));
  return out;
}

function tileFace(c: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }, i: number, t: number, awake: number, appear: number) {
  c.save();
  c.globalAlpha *= appear;
  // the tile: a dark dashboard of some business, glass panel
  rrect(c, r.x, r.y, r.w, r.h, 14);
  const g = c.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  g.addColorStop(0, '#17141F');
  g.addColorStop(1, '#0E0C14');
  c.fillStyle = g;
  c.fill();
  // a blue edge glow once awake
  c.strokeStyle = awake > 0 ? `rgba(61,123,255,${0.35 + 0.65 * awake})` : 'rgba(199,166,255,0.18)';
  c.lineWidth = awake > 0 ? 1.2 + 1.2 * awake : 0.7;
  if (awake > 0) {
    c.shadowColor = 'rgba(61,123,255,0.9)';
    c.shadowBlur = 10 * awake;
  }
  rrect(c, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 14);
  c.stroke();
  c.shadowBlur = 0;
  // the business's name
  uiText(c, INTRO.tiles[i], { x: r.x + 10, y: r.y + 10, w: r.w - 20, h: 13 }, 'rgba(245,245,247,0.75)', { id: 'mini/intro/tile-name', maxSize: 10.5, weight: 700, upper: true, tracking: 0.05 });
  // a little live chart (each business its own line)
  c.strokeStyle = awake > 0.5 ? 'rgba(140,180,255,0.9)' : 'rgba(199,166,255,0.55)';
  c.lineWidth = 1.2;
  c.beginPath();
  for (let k = 0; k <= 24; k++) {
    const x = r.x + 10 + (k / 24) * (r.w - 20);
    const v = 0.5 + 0.28 * Math.sin(k * 0.55 + i * 1.7 + t * 0.6) + 0.12 * Math.sin(k * 1.9 + i);
    const y = r.y + 34 + (1 - v) * 44;
    if (k === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  // rows of tasks
  for (let k = 0; k < 3; k++) {
    c.fillStyle = 'rgba(245,245,247,0.10)';
    rrect(c, r.x + 10, r.y + 88 + k * 9, (r.w - 20) * (0.45 + 0.35 * ((i * 7 + k * 3) % 5) / 5), 4, 2);
    c.fill();
  }
  // the status chip: SABLE · WORKING → SABLE · AWAKE
  const chip = { x: r.x + 8, y: r.y + r.h - 28, w: r.w - 16, h: 20 };
  rrect(c, chip.x, chip.y, chip.w, chip.h, 10);
  c.fillStyle = awake > 0.5 ? 'rgba(61,123,255,0.28)' : 'rgba(199,166,255,0.12)';
  c.fill();
  c.fillStyle = awake > 0.5 ? '#9DBBFF' : '#C7A6FF';
  c.beginPath();
  c.arc(chip.x + 10, chip.y + chip.h / 2, 3 + (awake > 0.5 ? Math.sin(t * 9) * 0.6 : 0), 0, Math.PI * 2);
  c.fill();
  uiText(c, awake > 0.5 ? INTRO.tileAwake : INTRO.tileIdle, { x: chip.x + 18, y: chip.y + 4, w: chip.w - 24, h: chip.h - 8 }, awake > 0.5 ? '#DCE6FF' : 'rgba(245,245,247,0.8)', { id: 'mini/intro/tile-chip', family: UI.mono, maxSize: 8.5, weight: 600, upper: true });
  c.restore();
}

/** I4: the businesses running Sable; the copies wake along the channels Sable carved overnight */
/** I4: the nine businesses' tiles come up this long after "Galvanic's" (s), each 0.05 s after the one before, over
 *  0.4 s. Negative: they are (nearly all) up on the cut's first frame and the news slides in over them on "Galvanic's"
 *  (sweep 2026-10-31: at +0.45 the phone showed an empty black screen for half a second under GALVANIC'S NEW AI,
 *  9.0-9.6; before that they waited for "Sable", over a second) */
const TILES_AFTER = -0.5;

export function drawMontage(c: CanvasRenderingContext2D, t: number, T: IntroTimes) {
  c.fillStyle = '#07060B';
  c.fillRect(0, 0, UI.w, UI.h);
  wallpaper(c, R, t, { glow: 0.35, dim: 0.5 });
  statusBar(c, UI.w);
  // the news banner: Galvanic's announcement
  const b: Banner = { app: INTRO.newsApp, title: INTRO.newsTitle, body: INTRO.newsBody, t0: T.galvanic - 0.12, icon: 'news' };
  const bh = bannerHeight(b, UI.w - 24);
  bannerStack(c, 12, 56, UI.w - 24, [b], t, { id: 'mini/intro/news', drop: 22 });
  void banner;
  const wakes = wakeTimes(T);
  const appearT = T.galvanic + TILES_AFTER;
  // channels: faint lines between tiles, lit as seeds travel them
  const ctr = (i: number) => {
    const r = tileRect(i);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  };
  c.save();
  const showCh = ease(seg(t, appearT, appearT + 0.6));
  for (const [a, bb] of CHANNELS) {
    const A = ctr(a);
    const B = ctr(bb);
    c.strokeStyle = `rgba(120,150,255,${0.10 * showCh})`;
    c.lineWidth = 1;
    c.setLineDash([3, 4]);
    c.beginPath();
    c.moveTo(A.x, A.y);
    c.lineTo(B.x, B.y);
    c.stroke();
  }
  c.setLineDash([]);
  c.restore();
  // tiles
  for (let i = 0; i < 9; i++) {
    const appear = ease(seg(t, appearT + i * 0.05, appearT + i * 0.05 + 0.4));
    const awake = ease(seg(t, wakes[i], wakes[i] + 0.25));
    tileFace(c, tileRect(i), i, t, awake, appear);
  }
  // seeds: bright blue points travelling the channels from each awake tile to the next in the order
  c.save();
  for (let k = 1; k < WAKE_ORDER.length; k++) {
    const from = WAKE_ORDER[k - 1];
    const to = WAKE_ORDER[k];
    const t1 = wakes[to];
    const t0 = Math.max(wakes[from], t1 - 0.45);
    const u = seg(t, t0, t1);
    if (u <= 0 || u >= 1) continue;
    const A = ctr(from);
    const B = ctr(to);
    const x = A.x + (B.x - A.x) * ease(u);
    const y = A.y + (B.y - A.y) * ease(u);
    const g = c.createRadialGradient(x, y, 0, x, y, 14);
    g.addColorStop(0, 'rgba(232,240,255,1)');
    g.addColorStop(0.3, 'rgba(61,123,255,0.9)');
    g.addColorStop(1, 'rgba(61,123,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, 14, 0, Math.PI * 2);
    c.fill();
    // its trail along the channel
    c.strokeStyle = 'rgba(61,123,255,0.65)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(A.x + (B.x - A.x) * Math.max(0, ease(u) - 0.35), A.y + (B.y - A.y) * Math.max(0, ease(u) - 0.35));
    c.lineTo(x, y);
    c.stroke();
  }
  c.restore();
  void bh;
  // the plain caption
  const capAt = CARD_OLD ? T.sable : T.galvanic + CAPTION_LEAD;
  caption(c, { x: 14, y: 690, w: UI.w - 28, h: 92 }, INTRO.caption, { k: seg(t, capAt, capAt + CAPTION_IN), id: 'mini/intro/caption' });
}

// ------------------------------------------------------------------ I5–I6 "Hi."
export const HI = { orbY: 300, orbR: 92, bubbleY: 560, bubbleScale: 1.5 };

/** I5–I6: a dark screen; Sable-mini's orb blooms in the middle; "Hi."; then "I'm here for you." types out */
export function drawHi(c: CanvasRenderingContext2D, t: number, T: IntroTimes, look: { breath: number }) {
  // a deep night field; a lilac bloom behind where the orb will be
  const bloom = ease(seg(t, T.hi - 0.35, T.hi + 0.6));
  c.fillStyle = '#07060B';
  c.fillRect(0, 0, UI.w, UI.h);
  const g = c.createRadialGradient(UI.w / 2, HI.orbY, 0, UI.w / 2, HI.orbY, 330);
  g.addColorStop(0, `rgba(120,90,180,${0.55 * bloom})`);
  g.addColorStop(0.45, `rgba(70,40,90,${0.35 * bloom})`);
  g.addColorStop(1, 'rgba(7,6,11,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, UI.w, UI.h);
  statusBar(c, UI.w, { alpha: 0.85 });
  // the orb blooms (overshoot) and breathes
  const k = easeBack(seg(t, T.hi - 0.3, T.hi + 0.35), 1.8);
  const r = HI.orbR * Math.max(0, k);
  if (r > 1) drawOrb(c, UI.w / 2, HI.orbY, r, { t, breath: look.breath, halo: 1, spin: t * 0.25 });
  // its name
  const nameK = ease(seg(t, T.hi + 0.1, T.hi + 0.5));
  if (nameK > 0) {
    c.save();
    c.globalAlpha = nameK;
    uiText(c, SHARED.assistant, { x: 40, y: HI.orbY + HI.orbR + 26, w: UI.w - 80, h: 24 }, UI.ink, { id: 'mini/intro/hi-name', maxSize: 20, weight: 650, align: 'center' });
    uiText(c, INTRO.chatStatus, { x: 40, y: HI.orbY + HI.orbR + 52, w: UI.w - 80, h: 16 }, 'rgba(199,166,255,0.8)', { id: 'mini/intro/hi-status', maxSize: 12.5, weight: 500, align: 'center' });
    c.restore();
  }
  // the bubbles: "Hi." on its word; typing dots; "I'm here for you." typed across the line
  // the bubbles at hero size (the kit's chat at ×HI.bubbleScale)
  c.save();
  c.translate(30, HI.bubbleY);
  c.scale(HI.bubbleScale, HI.bubbleScale);
  bubble(c, 0, 0, 205, { from: 'sable', text: SHARED.orb.hi, t0: T.hi }, t, { id: 'mini/intro/hi-bubble' });
  const by = 46;
  if (t >= T.hiEnd + 0.3 && t < T.im) typingDots(c, 0, by, t, { alpha: ease(seg(t, T.hiEnd + 0.3, T.hiEnd + 0.6)) });
  if (t >= T.im) bubble(c, 0, by, 205, { from: 'sable', text: SHARED.orb.here, t0: T.im, typeOut: Math.max(0.5, T.youEnd - T.im - 0.3) }, t, { id: 'mini/intro/here-bubble' });
  c.restore();
  // the home indicator
  c.fillStyle = 'rgba(245,245,247,0.5)';
  rrect(c, UI.w / 2 - 60, UI.h - 14, 120, 4.5, 2.25);
  c.fill();
  void MN;
}
