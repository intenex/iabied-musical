import type { Lab } from './index.ts';
import { Moment } from '../look/lumen/moment.ts';

/**
 * LOOK-DEV for the show's book scenes (docs/16-the-show.md › Look-dev): "LUMEN",
 * people drawn in continuous lines of light. System: src/cinema/look/lumen/.
 *   npx tsx render/frames.ts --lab look-lumen --video easy-3d --at 0,1,2 --out <dir>
 *   npx tsx render/frames.ts --lab look-lumen --video easy-3d --w 1080 --h 1920 --at 3 --out <dir>
 *   motion: --at 4,4.0833,…,6 --sheet
 * t: 0 wide · 1 June close-up · 2 Felix close-up · 3 portrait two-shot · 4–6 motion test.
 */
let m: Moment;
const lab: Lab = {
  duration: 8,
  setup(cin) {
    cin.samples = 3;
    m = new Moment(cin);
  },
  frame(cin, t) {
    cin.begin();
    cin.frame(t, (sub) => m.update(sub));
  },
};
export default lab;
