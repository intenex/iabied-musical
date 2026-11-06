import { seg, clamp01 } from '../../../kit/anim.ts';
import { wallpaper, statusBar, uiText, suggest, suggestLayout, UI, type SuggestLayout } from '../../../heroes/mn-ui.ts';
import { toolBadge } from '../../../heroes/mn-chorus.ts';
import { drawOrb, type OrbLook } from '../../../heroes/mn-orb.ts';
import { SHARED, FINAL } from '../copy.ts';
import type { FinalTimes } from './final-time.ts';

/**
 * The final chorus's phone screens (builder E), drawn with A's UI kit
 * (heroes/mn-ui.ts) into phone.screen (UI points, 390 × 844):
 *   idleScreen   F1: Sable-mini's home at 2 AM, the orb small in the middle, its idle line under it
 *   toolScreen   F3: the orb bigger; on "tool" B's JUST A TOOL badge (mn-chorus toolBadge) snaps onto it
 *   chipScreen   F4: the chorus chip (SHARED.chorusChip) offered over the keyboard: "AI involvement:
 *                none" types in, the chip glows; the thumb comes to it (the tap itself is on "tools", in F5)
 */

// ---------------------------------------------------------------- tweakables
/** F1: the orb's radius and centre (pt), how dim the wallpaper is */
const IDLE = { r: 46, x: 195, y: 380, dim: 0 };
/** F3: the orb's radius and centre (pt); the badge's offset from the orb's centre (fraction of r) and radius */
const TOOL = { r: 74, x: 195, y: 360, badge: { dx: 0.7, dy: 0.66, r: 50 } };
/** F4: typing speed of "AI involvement: none" (chars/s) */
export const CHIP_CPS = 22;
const CHIP_AREA = () => ({ x: 0, y: UI.safeTop + 230, w: UI.w, h: UI.h - UI.safeTop - 230 - UI.safeBottom });
/** where the chip screen's field, chip and keys sit (the thumb aims at it; the same every frame) */
export const chipLayout = () => suggestLayout(CHIP_AREA());

export function idleScreen(c: CanvasRenderingContext2D, t: number, look: OrbLook) {
  const r = { x: 0, y: 0, w: UI.w, h: UI.h };
  wallpaper(c, r, t, { glow: 1.25, dim: IDLE.dim, orbAt: [0.5, IDLE.y / UI.h] });
  statusBar(c, UI.w, { time: SHARED.status.night, alpha: 0.8 });
  drawOrb(c, IDLE.x, IDLE.y, IDLE.r, look);
  uiText(c, FINAL.idle, { x: 40, y: IDLE.y + IDLE.r + 26, w: UI.w - 80, h: 24 }, UI.inkDim, { id: 'mini/final/idle', maxSize: 15, weight: 520, align: 'center' });
}

export function toolScreen(c: CanvasRenderingContext2D, t: number, T: FinalTimes, look: OrbLook) {
  const r = { x: 0, y: 0, w: UI.w, h: UI.h };
  wallpaper(c, r, t, { glow: 0.85, orbAt: [0.5, TOOL.y / UI.h] });
  statusBar(c, UI.w, { time: SHARED.status.night });
  drawOrb(c, TOOL.x, TOOL.y, TOOL.r, look);
  toolBadge(c, TOOL.x + TOOL.r * TOOL.badge.dx, TOOL.y + TOOL.r * TOOL.badge.dy, TOOL.badge.r, clamp01(seg(t, T.toolWord - 0.06, T.toolWord + 0.3)), undefined, 'screen');
  uiText(c, SHARED.assistant, { x: 60, y: TOOL.y + TOOL.r + 34, w: UI.w - 120, h: 26 }, UI.ink, { id: 'mini/final/tool-name', maxSize: 20, weight: 650, align: 'center' });
}

/** F4: the chorus chip offered over the keyboard; returns the layout (aim the thumb at layout.chip) */
export function chipScreen(c: CanvasRenderingContext2D, t: number, T: FinalTimes, look: OrbLook): SuggestLayout {
  const r = { x: 0, y: 0, w: UI.w, h: UI.h };
  wallpaper(c, r, t, { glow: 0.7, orbAt: [0.5, 0.25] });
  statusBar(c, UI.w, { time: SHARED.status.night });
  drawOrb(c, 195, 190, 46, look);
  toolBadge(c, 195 + 46 * 0.72, 190 + 46 * 0.66, 15, 1, undefined, 'screen');
  const alibi = { typed: SHARED.chorusChip.label, chip: SHARED.chorusChip.chip };
  return suggest(c, CHIP_AREA(), alibi, T.tools, t, {
    tType: T.every - 0.1,
    cps: CHIP_CPS,
    sides: ['', ''],
    id: 'mini/final/chip',
  });
}
