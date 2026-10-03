import { chorusSection } from './ch1-shots.ts';
import { CH1 } from '../copy.ts';

/**
 * CH1 · 35.7–56.6 · THE COPIER, THE HOOK, NO REWIND, THE COPIES, NOBODY (builder B).
 * "It's gotta work on the first try! (First try!) / No second shot, no
 * do-overs, no rewind! / You can test it all you want, it only counts on the
 * other side / First try! (First try!) / Nobody gets a second try! ×3"
 * Storyboard: docs/storyboard-13.md (CH1). Book: Ch. 10, the opening (before
 * and after; "on the first try"; one shot at the clever scheme for two shots).
 * Kit: heroes/ft-chorus.ts (E reuses it in the final). Set: ch1-set.ts.
 *
 * Shots (chosen by frame time):
 *   S1 SCAN   start → "first"          under the left copier's glass: the notebook page face down, the light bar
 *                                      sweeping under it, green and white
 *   S2 HOOK   "first" → "No"           the copy, now a zine page right of the line: FIRST on "first", TRY! on
 *                                      "try!", letters cut from different faces; on "(First try!)" a copy of the
 *                                      copy slides in
 *   S3 TAPE   "No" → "You"             the cassette deck: the SECOND-CHANCE PLAN sticker slaps on on "second"
 *                                      (its own TRY 1 OF 1); push into the REW key under its gaffer tape, NO REWIND;
 *                                      it strains on "rewind!"; the book's joke as a typed caption
 *   S4 PILE   "You" → "First"          truck along the desk: the left copier spits copies onto the pile
 *                                      (COPIES: ∞), the camera crosses the red line on "counts on the other
 *                                      side" to the right copier with its single sheet (COPIES: 1)
 *   S5 GANG   "First" → end            the zine page again: FIRST TRY! slams a second time, then three NOBODY
 *                                      stamps, each bigger, the camera pulling back each time to show both
 *                                      counters (TRIES ticking, TRY 1 OF 1 still); the caption once
 * Words: copy.ts CH1 and CHORUS_KIT (+ SHARED.copier, SHARED.tries). Edit map: ../EDIT.md (B · CH1 + CH2).
 */

// ---------------------------------------------------------------- tweakables (ch1)
/** the left TRIES counter at ch1's downbeat (v1 spun it to 4,000) */
export const CH1_LEFT_BASE = 4012;
/** copies already on the pile when ch1 starts, and how fast the copier spits (sheets per beat) */
const PILE_BASE = 30;
const COPIES_PER_BEAT = 8;
/** NOBODY stamp widths (m) on the zine page, one per tag: each bigger */
const STAMPS = [0.1, 0.13, 0.18];
// shared camera constants and lyric places: ch1-shots.ts

export default chorusSection({
  id: 'ch1',
  seed: 1,
  leftBase: CH1_LEFT_BASE,
  pileBase: PILE_BASE,
  copiesPerBeat: COPIES_PER_BEAT,
  stamps: STAMPS,
  caps: { tape: CH1.tapeCap, pile: CH1.pileCap, nobody: CH1.nobodyCap },
});
