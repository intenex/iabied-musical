import { seg, smooth, easeOutBack, clamp01 } from '../../../kit/anim.ts';
import { wallpaper, statusBar, uiText, suggest, rrect, UI, type SuggestLayout } from '../../../heroes/mn-ui.ts';
import { drawOrb, type OrbLook } from '../../../heroes/mn-orb.ts';
import { SHARED, FINAL } from '../copy.ts';
import type { FinalTimes } from './final-time.ts';

/**
 * The final chorus's phone screens (builder E), drawn with A's UI kit
 * (heroes/mn-ui.ts) into phone.screen (UI points, 390 × 844):
 *   idleScreen   F1: Sable-mini's home at 2 AM, the orb small in the middle, its idle line under it
 *   toolScreen   F3: the orb bigger; on "tool" a little wrench badge snaps onto it ("I'm just a tool")
 *   chipScreen   F4: the chorus chip (SHARED.chorusChip) offered over the keyboard: "AI involvement:
 *                none" types in, the chip glows; the thumb comes to it (the tap itself is on "tools", in F5)
 */

// ---------------------------------------------------------------- tweakables
/** F1: the orb's radius and centre (pt), how dim the wallpaper is */
const IDLE = { r: 30, x: 195, y: 400, dim: 0.35 };
/** F3: the orb's radius and centre (pt); the badge's offset from the orb's centre (fraction of r) and radius */
const TOOL = { r: 74, x: 195, y: 360, badge: { dx: 0.72, dy: 0.66, r: 22 } };
/** F4: typing speed of "AI involvement: none" (chars/s) */
const CHIP_CPS = 22;

export function idleScreen(c: CanvasRenderingContext2D, t: number, look: OrbLook) {
  const r = { x: 0, y: 0, w: UI.w, h: UI.h };
  wallpaper(c, r, t, { glow: 0.55, dim: IDLE.dim, orbAt: [0.5, IDLE.y / UI.h] });
  statusBar(c, UI.w, { time: SHARED.status.night, alpha: 0.8 });
  drawOrb(c, IDLE.x, IDLE.y, IDLE.r, look);
  uiText(c, FINAL.idle, { x: 40, y: IDLE.y + IDLE.r + 26, w: UI.w - 80, h: 24 }, UI.inkDim, { id: 'mini/final/idle', maxSize: 15, weight: 520, align: 'center' });
}

export function toolScreen(c: CanvasRenderingContext2D, t: number, T: FinalTimes, look: OrbLook) {
  const r = { x: 0, y: 0, w: UI.w, h: UI.h };
  wallpaper(c, r, t, { glow: 0.85, orbAt: [0.5, TOOL.y / UI.h] });
  statusBar(c, UI.w, { time: SHARED.status.night });
  drawOrb(c, TOOL.x, TOOL.y, TOOL.r, look);
  const k = easeOutBack(seg(t, T.toolWord - 0.06, T.toolWord + 0.3), 2.2);
  if (k > 0) toolBadge(c, TOOL.x + TOOL.r * TOOL.badge.dx, TOOL.y + TOOL.r * TOOL.badge.dy, TOOL.badge.r * k, clamp01(k));
  uiText(c, SHARED.assistant, { x: 60, y: TOOL.y + TOOL.r + 34, w: UI.w - 120, h: 26 }, UI.ink, { id: 'mini/final/tool-name', maxSize: 20, weight: 650, align: 'center' });
}

/** a small graphite coin with a lilac hairline and a monoline wrench (original glyph) */
export function toolBadge(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
  if (r <= 0.5) return;
  c.save();
  c.globalAlpha *= a;
  c.shadowColor = 'rgba(0,0,0,0.5)';
  c.shadowBlur = r * 0.5;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  const g = c.createLinearGradient(x, y - r, x, y + r);
  g.addColorStop(0, '#3A3548');
  g.addColorStop(1, '#221F2C');
  c.fillStyle = g;
  c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = 'rgba(214,190,255,0.85)';
  c.lineWidth = Math.max(0.8, r * 0.07);
  c.stroke();
  // the wrench: a handle at 45° with an open jaw at the top right
  c.translate(x, y);
  c.rotate(-Math.PI / 4);
  c.strokeStyle = '#F3EEFB';
  c.lineCap = 'round';
  c.lineWidth = r * 0.2;
  c.beginPath();
  c.moveTo(0, r * 0.55);
  c.lineTo(0, -r * 0.12);
  c.stroke();
  c.lineWidth = r * 0.16;
  c.beginPath();
  c.arc(0, -r * 0.3, r * 0.26, Math.PI * 0.72, Math.PI * 2.28);
  c.stroke();
  c.restore();
}

/** F4: the chorus chip offered over the keyboard; returns the layout (aim the thumb at layout.chip) */
export function chipScreen(c: CanvasRenderingContext2D, t: number, T: FinalTimes, look: OrbLook): SuggestLayout {
  const r = { x: 0, y: 0, w: UI.w, h: UI.h };
  wallpaper(c, r, t, { glow: 0.7, orbAt: [0.5, 0.25] });
  statusBar(c, UI.w, { time: SHARED.status.night });
  drawOrb(c, 195, 190, 46, look);
  toolBadge(c, 195 + 46 * 0.72, 190 + 46 * 0.66, 15, 1);
  const alibi = { typed: SHARED.chorusChip.label, chip: SHARED.chorusChip.chip };
  return suggest(c, { x: 0, y: UI.safeTop + 230, w: UI.w, h: UI.h - UI.safeTop - 230 - UI.safeBottom }, alibi, T.tools, t, {
    tType: T.every - 0.1,
    cps: CHIP_CPS,
    id: 'mini/final/chip',
  });
}

/** the toast every phone shows after the tap (drawn on the HUD in F5, in the UI kit's voice); k 0..1 */
export function togetherToast(c: CanvasRenderingContext2D, cx: number, cy: number, scale: number, text: string, k: number) {
  if (k <= 0) return;
  const w = 330;
  const h = 46;
  c.save();
  c.translate(cx, cy);
  c.scale(scale * (0.92 + 0.08 * smooth(k)), scale * (0.92 + 0.08 * smooth(k)));
  c.globalAlpha *= smooth(k);
  c.shadowColor = 'rgba(52,199,89,0.45)';
  c.shadowBlur = 16;
  rrect(c, -w / 2, -h / 2, w, h, h / 2);
  c.fillStyle = 'rgba(30,28,38,0.86)';
  c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = 'rgba(52,199,89,0.8)';
  c.lineWidth = 1.2;
  rrect(c, -w / 2 + 0.6, -h / 2 + 0.6, w - 1.2, h - 1.2, h / 2 - 0.6);
  c.stroke();
  // the ✓ in a green dot
  c.fillStyle = UI.chip;
  c.beginPath();
  c.arc(-w / 2 + 24, 0, 11, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#0E1A10';
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-w / 2 + 18.5, 0.5);
  c.lineTo(-w / 2 + 22.5, 4.5);
  c.lineTo(-w / 2 + 30, -4.5);
  c.stroke();
  uiText(c, text, { x: -w / 2 + 44, y: -h / 2 + 9, w: w - 58, h: h - 18 }, UI.ink, { id: 'mini/final/toast', maxSize: 15.5, weight: 620, align: 'left', valign: 'middle' });
  c.restore();
}
