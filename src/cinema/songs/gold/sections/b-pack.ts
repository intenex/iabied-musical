import type { GdBook, GdPage } from '../../../heroes/gd-book.ts';
import { burin, ruleOrn } from '../../../heroes/gd-print.ts';
import { GdCrucible } from '../../../heroes/gd-crucible.ts';
import { GdFigure } from '../../../heroes/gd-figures.ts';
import { drawTownView } from './a-town.ts';
import { CH1 } from '../copy.ts';
import type { ChorusTimes } from './b-time.ts';

/**
 * THE PACK spread (builder B; ch1's last line, and the first frames of death1 as its leaf turns). The left page:
 * the chapter head HOW HE MADE READY and a small engraved view of the town he is leaving, its road running out.
 * The right page: his furnace and its two readouts (gd-crucible) under a plate mark, the HOW GOLD IT LOOKS dial
 * creeping on past CLOSE! while PROTONS stays at 82, and the brother himself (gd-c's figure, satchel on: variant 1)
 * standing up off the page beside it, fist raised on "first", pointing on "still".
 *
 *   const p = await buildPack(book, 'pack')        p.rig, p.brother, p.left, p.right
 *   schedulePack(p, T)                             his poses and the dial's creep on the chorus's own words
 *   PACK (page cm): the brother's feet, the rig's centre
 */

export const PACK = {
  /** the brother stands on the right page beside his dial, facing it (turned a little toward the candle) */
  brother: [7.7, 0.4] as [number, number],
  brotherH: 5.8,
  brotherTurn: -0.45,
  rig: [-0.8, -0.6] as [number, number],
  /** where the dial stands as the chorus begins (v1 left it at CLOSE!), and how far it creeps */
  dialFrom: 3,
  dialFirst: 3.35,
  dialStill: 3.7,
};

/** the curl of the pack's leaf as it turns to Death's woodcut (58.5): it carries the standing crucible and dial, so it
 * turns as stiff card (0); with the book's usual curl (1) the leaf bent through the dial's page and the notebook flap */
export const PACK_LEAF_CURL = 0;

export interface Pack {
  left: GdPage;
  right: GdPage;
  rig: GdCrucible;
  brother: GdFigure;
}

export async function buildPack(book: GdBook, name = 'pack'): Promise<Pack> {
  const s = book.spread(name);
  // ---- the right page: the furnace plate
  const R = { x0: -9.6, y0: -13.4, x1: 9.6, y1: 12.4 };
  s.right.plate(R);
  s.right.text(CH1.packPlate, { x: -9, y: 14.3, w: 18, h: 0.9 }, { caps: true, size: 0.42, weight: 600, id: 'gold/pack/plate' });
  const rig = await GdCrucible.create({ book, page: s.right, x: PACK.rig[0], y: PACK.rig[1] });
  rig.dial.set(-1e9, PACK.dialFrom);
  // ---- the left page: the chapter's head, the town behind him, the brother
  s.left.text(CH1.packChapter, { x: -8.4, y: 14.2, w: 16.8, h: 1.0 }, { caps: true, size: 0.5, weight: 640, id: 'gold/pack/chapter' });
  s.left.draw((c, S) => {
    ruleOrn(c, S, -6, 6, 12.6, 0.03);
    // a little engraved view of the town at the head of the page, the road running out of it toward the reader
    drawTownView(c, S, { x0: -8.6, y0: 2.0, x1: 8.6, y1: 11.4 });
    const road = (dx: number) => {
      const pts: [number, number][] = [];
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        pts.push([dx * (0.4 + 2.4 * u * u) + 1.5 * Math.sin(u * 2.2), 2.4 - u * 11.2]);
      }
      return pts;
    };
    burin(c, S, road(-1), 0.04, { taper: 0.2 });
    burin(c, S, road(1), 0.04, { taper: 0.2 });
    for (let k = 0; k < 14; k++) {
      const y = 1.6 - k * 0.78, hw = 0.6 + 0.22 * k;
      burin(c, S, [[-hw * 0.9 + 1.5 * Math.sin(((2.4 - y) / 11.2) * 2.2), y], [hw * 0.9 + 1.5 * Math.sin(((2.4 - y) / 11.2) * 2.2), y - 0.05]], 0.012 + 0.002 * k, { taper: 0.4 });
    }
  });
  const brother = new GdFigure({ role: 'brother', variant: 1, facing: -1, height: PACK.brotherH });
  brother.group.rotation.z = PACK.brotherTurn;
  s.right.mount(PACK.brother[0], PACK.brother[1], 0).add(brother.group);
  book.adopt(brother.group);
  return { left: s.left, right: s.right, rig, brother };
}

/** the brother's poses and the dial's creep on the chorus's words (the same in ch1 and in death1's opening turn) */
export function schedulePack(p: Pack, T: ChorusTimes) {
  p.brother.setRaised(0);
  p.brother.raise(T.illEnd - 0.1, 0.7);
  p.brother.pose(T.i - 0.15, 'boast', 0.4, 'spring');
  p.brother.pose(T.i2 - 0.2, 'point', 0.45, 'spring');
  p.brother.sing(T.i, T.stillEnd);
  // the dial creeps on past CLOSE! as he talks himself into going
  p.rig.dial.creep(T.first - 0.3, T.first + 0.9, PACK.dialFirst);
  p.rig.dial.creep(T.still - 0.2, T.stillEnd + 0.5, PACK.dialStill);
  p.rig.furnace.fire(T.i - 0.5, 0.9, 1.0);
}
