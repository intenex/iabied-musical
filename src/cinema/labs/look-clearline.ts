import type { Lab } from './index.ts';

/**
 * LOOK-DEV for the show's book scenes (docs/16-the-show.md › Look-dev): the "clearline" direction.
 * Placeholder until its look-dev builder fills it in.
 *   npx tsx render/frames.ts --lab look-clearline --video easy-3d --at 0,1,2,3 --out <dir>
 */
const lab: Lab = {
  duration: 8,
  setup() {},
  frame(cin, t) {
    cin.begin();
    cin.frame(t, () => {});
  },
};
export default lab;
