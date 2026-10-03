import { hookSection } from './ch1-hook.ts';
import { ch2Times } from './ch2-time.ts';
import { CH2 } from '../copy.ts';

/**
 * CH2 · ≈110.7 → 127.6 · THE HOOK AGAIN, MORE PHONES (builder B). The same
 * lines as ch1, then one "I'm here for you." and the beat cuts out.
 * Choreography and shots: ch1-hook.ts (shared with ch1). ch2's own: more
 * windows lit, three ripples of the chip's ✓ from three corners of the city,
 * C's RESOURCES widget long in the screen's corner (v2 has filled it), and the
 * ending: one phone, the bubble, then the screen dims and the room goes dark.
 * Storyboard: docs/storyboard-11.md (CH2). Edit map: ../EDIT.md (B).
 */
export default hookSection({
  id: 'ch2',
  times: ch2Times,
  lit: 0.78,
  /** as she starts singing (the windows light up one by one from here) */
  lit0: 0.45,
  rippleOrigins: [
    { x: 120, z: -110, delay: 0.18 },
    { x: -130, z: -120, delay: 0.32 },
  ],
  tally: CH2.tally,
  news: CH2.news,
  resources: true,
  drift: false,
});
