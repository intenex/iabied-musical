import { CALLOUT_SAFE, HUD, callout, mono } from '../../../hud.ts';

/**
 * The film's explanatory tags (the creature's GOAL: ???, the masks' "a role, not a self", NOT IN RECIPE, the chat note):
 * one place for their size, so they stay the same size as each other. Sweep 10 round 4: they were about 12 px tall at
 * 1080p, the smallest type on screen, and they carry the film's jokes and its plainest explanations.
 *
 * `?tags=0` on the studio URL (or `--q '&tags=0'` on a render) shows every tag at its old size.
 */
export const TAGS_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('tags') !== '0';

/**
 * The callout kit's label scale (1 = a 13 px label with an 11 px second line), 16:9 and 9:16. The 9:16 frame is seen on a
 * phone at about a third of its pixels, so its tags are set larger.
 */
export const TAG_SCALE = { wide: 1.4, portrait: 1.75 };

/** the scale for this frame's aspect (1 with `?tags=0`) */
export const tagK = (portrait: boolean) => (TAGS_ON ? (portrait ? TAG_SCALE.portrait : TAG_SCALE.wide) : 1);

/** how far a tag set over its ring stands off the ring (px); it keeps the kit's frame margin (CALLOUT_SAFE) */
const OVER = { gap: 12 };

/**
 * One of the creature's eye tags. It is the kit's side callout (ring, leader, chip beside the eye) whenever the chip fits
 * on the side its leader points to. At the film's tag size a long tag by an eye near the frame's edge no longer fits there,
 * and the kit would flip it to the other side, across the creature's face. Then the chip is set over the ring instead:
 * above it, or below it when above would reach the read-along's zone (`minY`, px), kept inside the frame.
 */
export function eyeTag(
  c: CanvasRenderingContext2D,
  W: number,
  H: number,
  x: number,
  y: number,
  r: number,
  lx: number,
  ly: number,
  label: string,
  a: number,
  color: string = HUD.blue,
  k = 1,
  minY = 0,
) {
  if (a <= 0.01) return;
  mono(c, Math.round(13 * k), 500);
  const tw = c.measureText(label).width;
  const pd = 8 * k;
  const boxW = tw + pd * 2;
  const boxH = 19 * k;
  const m = Math.round(Math.min(W, H) * CALLOUT_SAFE);
  const right = lx > x;
  const fits = right ? lx + 28 + boxW <= W - m : lx - 28 - boxW >= m;
  if (k <= 1 || fits) return callout(c, x, y, r, lx, ly, label, '', a, color, k);
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = color;
  c.lineWidth = 1.2 * Math.max(1, k * 0.8);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  for (let q = 0; q < 4; q++) {
    const th = (q * Math.PI) / 2 + Math.PI / 4;
    c.beginPath();
    c.moveTo(x + Math.cos(th) * r, y + Math.sin(th) * r);
    c.lineTo(x + Math.cos(th) * (r + 7), y + Math.sin(th) * (r + 7));
    c.stroke();
  }
  const bx = Math.min(Math.max(x - boxW / 2, m), W - m - boxW);
  let by = Math.min(ly - 11 * k, y - r - OVER.gap - boxH);
  const below = by < minY;
  if (below) by = y + r + OVER.gap;
  const ex = Math.min(Math.max(x, bx + 6), bx + boxW - 6);
  c.beginPath();
  c.moveTo(x, below ? y + r : y - r);
  c.lineTo(ex, below ? by : by + boxH);
  c.stroke();
  c.fillStyle = color;
  c.fillRect(bx, by, boxW, boxH);
  c.fillStyle = '#05070b';
  c.textAlign = 'left';
  c.fillText(label, bx + pd, by + 14.5 * k);
  c.restore();
}
