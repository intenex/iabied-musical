import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { RALLY } from '../look.ts';
import { SHARED } from '../copy.ts';
import { CardSection, INK, DOWN, cardsEye, type Region, type Picture } from '../../../heroes/sd-cards.ts';
import { Stadium, SEATS, VIEWS } from '../../../heroes/sd-stadium.ts';

/** WORK IN PROGRESS (builder B): first light on the card section in A's stadium. */

let cards: CardSection;
let st: Stadium;
let FAR: Region;
let chant: Picture;

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    st = await Stadium.get(ctx.cin);
    cards = new CardSection(SEATS, { env: ctx.cin.envMap });
    ctx.group.add(cards.group);
    FAR = { u0: 0.16, u1: 0.34, from: cardsEye(0.25), name: 'c1-far-east' };
    chant = cards.picture(FAR, (p) => p.fill(INK.red).text(SHARED.chant, { x: 2, y: 1, w: p.w - 4, h: p.h - 2 }, INK.white, { id: 'chorus1/chant' }));
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    st.attach(ctx.group);
    const v = VIEWS.opposite({ u: 0.25, portrait: cin.portrait });
    cin.shot(v.pos, v.target, { fov: v.fov, aperture: 0 });
    st.pose(cin, sub.t, {});
    cards.update(cin, sub, {
      base: DOWN,
      layers: [{ t0: 52.18, region: FAR, picture: chant, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.6 } }],
    });
  },
  lyrics: () => ({ ...RALLY, place: 'high' }),
};
export default section;
