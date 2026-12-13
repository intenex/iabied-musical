import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { ROOM as ROOM_LOOK, layFilmLook, sceneBg, SCENE_BG } from '../look.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import { minJerk, easeIO } from '../../../kit/motion.ts';
import { buildSet, type PcSet } from './hook-set.ts';
import { gaugeShots, gaugeHud, gaugeLook, type ShotKit } from './hook-shots.ts';

/**
 * HOOK · ≈92.8–117.0 (builder B; docs/storyboard-14.md › HOOK). THE GAUGE sings.
 * The whole section is THE GAUGE in A's control room (sections/hook-set.ts):
 *
 *   NIXIES  "Ten thousand sparks make ten thousand and six."  macro along the tubes: 10,000 ticks to 10,006
 *   SAFE    "Safe."                                           the whole gauge: SAFE lights green under 10,006
 *   RUN     "Ten thousand sparks make ten thousand sixty-five." push in on the tubes running up to 10,065
 *   GONE    "Gone."                                           two frames of white; GONE burns red, the needle
 *                                                              kicks off the scale and rings back
 *   HAIR    "Prompt critical, prompt critical." /
 *           "A hair between safe and gone."                   the dial in macro: the SAFE flag at 10,006, the
 *                                                              GONE flag at 10,065, `59 IN 10,000` between them
 *   MATH    "For a reactor, the math tells you where that line is."  the manual's arithmetic and the slide rule
 *                                                              on the desk, crane up: the red line brushed on at
 *                                                              10,065, `CALCULATED IN ADVANCE`
 *   AI-MIND "But nobody knows the line for an AI mind."       a matched CUT on "But" to the same framing on the
 *                                                              AI MIND twin (the same dial, no red line); its tubes
 *                                                              strike on "knows"; one slow pull back to its plate
 *                                                              by "AI" (the two-gauge payoff waits for the final)
 *
 * Shots, camera and HUD are shared with the final (sections/hook-shots.ts). Words: copy.ts › HOOK and
 * PC_GAUGE. Times: hook-time.ts. Edit map: EDIT.md › B.
 */

let set: PcSet;
let kit: ShotKit;

const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin);
    set = await buildSet(ctx);
    kit = gaugeShots(ctx, set, 'hook');
  },
  prepare(ctx, t) {
    kit.prepare(ctx, t);
    set.manual.prepare(t);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    sceneBg(ctx.cin, SCENE_BG.early);
    kit.update(ctx, sub);
  },
  hud(ctx, t) {
    gaugeHud(ctx, kit, t);
  },
  lyrics: (ctx, t) => ({ ...ROOM_LOOK, ...gaugeLook(ctx, kit, t) }),
  shutter: (ctx, t) => kit.shutter(t),
};
export default section;

