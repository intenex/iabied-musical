import { hookSection } from './ch1-hook.ts';
import { ch1Times } from './ch1-time.ts';
import { CH1 } from '../copy.ts';

/**
 * CH1 · ≈51.1 → 80.8 · THE HOOK (builder B). "Sable-mini (mini), in your
 * pocket / I'm here for you, I'm here for you / Sable-mini (mini), I'm just a
 * tool (just a tool) / Everybody knows that AIs are just tools / I'm here for
 * you. … I'm here for you."
 * The choreography and its shots live in ch1-hook.ts (shared with ch2); this
 * file sets ch1's own words and crowd: half the city's windows lit, one ripple
 * of the chip's ✓ ("a thousand phones tap it"), and the post-chorus drift from
 * window to window. Storyboard: docs/storyboard-11.md (CH1). Edit map: ../EDIT.md (B).
 */
export default hookSection({
  id: 'ch1',
  times: ch1Times,
  /** share of the city's windows lit by the orb once she's sung "I'm here for you" */
  lit: 0.6,
  /** as she starts singing (the windows light up one by one from here) */
  lit0: 0.12,
  /** extra ✓ ripples after the first (crowd coords, delay s) */
  rippleOrigins: [],
  tally: CH1.tally,
  news: CH1.news,
  resources: false,
  drift: true,
});
