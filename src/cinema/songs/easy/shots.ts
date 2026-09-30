import type * as THREE from 'three';
import type { SectionCtx } from '../../song.ts';
import type { SubFrame } from '../../cinema.ts';
import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The contract between the chorus module (sections/chorus.ts, which owns the
 * timeline of every chorus) and shots built in other files by other builders
 * (sections/ch-fall.ts, sections/ch-planet.ts). The chorus decides WHEN a
 * shot plays (a span keyed to aligned word times) and delegates the frame to
 * it: while a span is active the shot poses its own objects, the camera and
 * the grade, draws its HUD and styles the lyrics.
 */
export interface ShotSpan {
  /** which chorus: ch1, ch2 or ch3 */
  id: 'ch1' | 'ch2' | 'ch3';
  /** span on screen [t0, t1) in seconds (cuts lead the voice by up to 80 ms) */
  t0: number;
  t1: number;
  /** what the shot should show, e.g. 'fall', 'builders', 'lightsOut', 'notYet', 'collapse' */
  mode: string;
  /** the sung words this span covers (aligned; hit on these) */
  words: { text: string; t0: number; t1: number }[];
}

export interface ChorusShot {
  /** everything the shot draws; the chorus adds it under ctx.group and toggles .visible */
  group: THREE.Group;
  /** once per output frame while active (setText etc.) */
  prepare?(ctx: SectionCtx, t: number, s: ShotSpan): void | Promise<void>;
  /** per sub-frame while active: pose objects, camera (ctx.cin.shot) and grade */
  update(ctx: SectionCtx, sub: SubFrame, s: ShotSpan): void;
  hud?(ctx: SectionCtx, t: number, s: ShotSpan): void;
  lyrics?(ctx: SectionCtx, t: number, s: ShotSpan): LyricLook | null;
}
