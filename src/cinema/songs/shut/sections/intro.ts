import type { CinemaSection } from '../../../song.ts';
import { RALLY } from '../look.ts';
import { Stadium, VIEWS, bankOn } from '../../../heroes/sd-stadium.ts';

/** INTRO (builder A): a first blocking of the stadium while the section is built (docs/storyboard-18.md › INTRO). */
let stadium: Stadium | undefined;
const section: CinemaSection = {
  async setup(ctx) {
    stadium = await Stadium.get(ctx.cin);
  },
  update(ctx, sub) {
    const st = stadium!;
    st.attach(ctx.group);
    const t = sub.frameT;
    const portrait = ctx.cin.portrait;
    const v = t < 6 ? VIEWS.opposite({ portrait }) : t < 10 ? VIEWS.aerial({ portrait }) : t < 14 ? VIEWS.pylon(0, { portrait }) : t < 17 ? VIEWS.pitchside(0.25, { portrait }) : VIEWS.board({ portrait });
    ctx.cin.shot(v.pos, v.target, { fov: v.fov, focus: v.focus, aperture: 0 });
    st.pose(ctx.cin, sub.t, { banks: (p, b) => bankOn(sub.t, 1 + p * 0.5 + b * 0.12), near: v.near });
    ctx.cin.grade.exposure = 1.2;
  },
  lyrics: () => ({ ...RALLY }),
};
export default section;
