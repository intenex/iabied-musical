import type { Cinema } from '../../../cinema.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { drawCaption, drawTag } from '../../../heroes/sh-caption.ts';

/**
 * HUD for builder B's sections (v1, pre1), in the house look:
 *   - caption(): the house caption (heroes/sh-caption.ts, builder D): THE EXPOSURE explaining itself on
 *     its own margin, a strip of developed film base with sprocket holes and edge print.
 *   - tag(): the house edge-print tag with a leader and a ring on a 3D point.
 * Both keep the house safe margin from every frame edge, in both aspects, and stay out of the lyric band.
 */

export interface CaptionO {
  id: string;
  /** strip centre, 0..1 of the frame height */
  y: number;
  x?: number;
  /** fraction of the frame width */
  w?: number;
  a: number;
  frame?: number;
  size?: number;
  lines?: number;
}

/** the house film-edge caption strip (heroes/sh-caption.ts) */
export function caption(cin: Cinema, text: string, o: CaptionO) {
  if (o.a <= 0.01) return;
  drawCaption(cin, text, { id: o.id, y: o.y, x: o.x, w: o.w, a: o.a, frame: o.frame, size: o.size, lines: o.lines });
}

export interface TagO {
  id: string;
  a: number;
  tx?: number;
  ty?: number;
  size?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
}

/** the house edge-print tag (heroes/sh-caption.ts) at a screen point, optional leader to a target */
export function tag(cin: Cinema, text: string, x: number, y: number, o: TagO) {
  if (o.a <= 0.01) return;
  drawTag(cin, text, x, y, { id: o.id, a: o.a, tx: o.tx, ty: o.ty, size: o.size, color: o.color, align: o.align });
}

/** fade a HUD element in over `fi` s from a, out over `fo` s to b */
export function env(t: number, a: number, b: number, fi = 0.25, fo = 0.25) {
  return clamp01((t - a) / fi) * clamp01((b - t) / fo);
}
