import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { RALLY } from '../look.ts';
import { SHARED } from '../copy.ts';
import { CardSection, INK, DOWN, cardsEye, type Region, type Picture } from '../../../heroes/sd-cards.ts';
import { Stadium, SEATS, VIEWS } from '../../../heroes/sd-stadium.ts';
import { countTimes, mapLayer, type CountTimes } from '../../../heroes/sd-map.ts';
import { CARD_GRADE } from '../../../heroes/sd-cards.ts';

/** WORK IN PROGRESS (builder B): first light on the card section in A's stadium. */

let cards: CardSection;
let st: Stadium;
let FAR: Region;
let chant: Picture;
let MAP: Region;
let map: (t: number) => Picture;
let T: CountTimes;

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    st = await Stadium.get(ctx.cin);
    cards = new CardSection(SEATS, { env: ctx.cin.envMap });
    ctx.group.add(cards.group);
    FAR = { u0: 0.16, u1: 0.34, from: cardsEye(0.25), name: 'c1-far-east' };
    MAP = { u0: 0.16, u1: 0.34, from: cardsEye(0.25), gaps: false, name: 'c1-map' };
    T = countTimes(ctx.clock);
    map = mapLayer(cards.picture(MAP), T);
    chant = cards.picture(FAR, (p) => p.fill(INK.red).text(SHARED.chant, { x: 2, y: 1, w: p.w - 4, h: p.h - 2 }, INK.white, { id: 'chorus1/chant' }));
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    st.attach(ctx.group);
    const v = VIEWS.opposite({ u: 0.25, portrait: cin.portrait, fov: sub.frameT > 57.5 && sub.frameT < 58 ? 34 : undefined });
    const zoom = sub.frameT > 53.9 && sub.frameT < 54.3 ? 3 : sub.frameT >= 54.3 && sub.frameT < 54.6 ? 0.9 : 0;
    const wide = sub.frameT > 57.5 && sub.frameT < 58;
    if (sub.frameT >= 54.6 && sub.frameT < 55) {
      // test: inside the stand, behind a row (near LOD)
      const rv = VIEWS.rowLevel(37, 14, { portrait: cin.portrait });
      cin.shot(rv.pos, rv.target, { fov: rv.fov, aperture: 0.004 });
    } else cin.shot(v.pos, v.target, { fov: zoom || v.fov, aperture: 0 });
    st.pose(cin, sub.t, { near: sub.frameT >= 54.6 && sub.frameT < 55 ? 0.03 : 0.2 });
    Object.assign(cin.grade, CARD_GRADE);
    cards.update(cin, sub, {
      base: DOWN,
      layers: [
        { t0: 52.18, region: FAR, picture: chant, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.6 } },
        { t0: 54.64, region: MAP, picture: map, flip: { kind: 'wipe', dir: 'right', dur: 0.5 } },
      ],
    });
  },
  lyrics: () => ({ ...RALLY, place: 'high' }),
};
export default section;
