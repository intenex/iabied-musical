import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { ROOM as ROOM_LOOK, layFilmLook, sceneBg, SCENE_BG } from '../look.ts';
import { buildSet, type PcSet } from './hook-set.ts';
import { gaugeShots, gaugeHud, gaugeLook, type ShotKit } from './hook-shots.ts';

/**
 * FINAL · ≈235.6–261.7 (builder B; docs/storyboard-14.md › FINAL). The hook
 * again, in the room v3 leaves behind: dark after the drop, amber emergency
 * lamps, the OFF switch thrown. THE GAUGE strikes again (its dial lit from
 * within) and replays the hook a little faster from new angles; on "But
 * nobody knows the line for an AI mind" the camera pulls back and across to
 * the AI MIND gauge beside it: the same digits creeping, and no red line
 * anywhere on its dial. Held to the end of the section.
 *
 *   F-OPEN   (section start → "make")                 the gauge strikes in the dark, from along the board
 *   F-NIXIES "…make ten thousand and six."             the tubes from the other side: 10,000 → 10,006
 *   F-SAFE   "Safe."                                   the SAFE lamp burning green on its plate
 *   F-RUN    "Ten thousand sparks make ten thousand sixty-five."  up the tubes to 10,065
 *   GONE     "Gone."                                   two frames of white; GONE red, the needle kicked
 *   HAIR     "Prompt critical…" / "A hair between…"   the two flags a hair apart, 59 IN 10,000
 *   F-LINE   "For a reactor, the math tells you where that line is."  along the painted red line, back to the dial
 *   F-PULL   "But nobody knows the line for an AI mind."  back and across: both gauges, then the AI MIND twin,
 *                                                       creeping, no line: NO RED LINE
 *
 * Shots, camera and HUD: hook-shots.ts (shared with the hook). Set and the gauges' timeline: hook-set.ts.
 * Words: copy.ts › FINAL, HOOK, PC_GAUGE. Edit map: EDIT.md › B.
 */

let set: PcSet;
let kit: ShotKit;

const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin);
    set = await buildSet(ctx);
    kit = gaugeShots(ctx, set, 'final');
  },
  prepare(ctx, t) {
    kit.prepare(ctx, t);
    set.manual.prepare(t);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    sceneBg(ctx.cin, SCENE_BG.final);
    kit.update(ctx, sub);
  },
  hud(ctx, t) {
    gaugeHud(ctx, kit, t);
  },
  lyrics: (ctx, t) => ({ ...ROOM_LOOK, ...gaugeLook(ctx, kit, t) }),
  shutter: (ctx, t) => kit.shutter(t),
};
export default section;
