import { chorusSection } from './ch1-shots.ts';
import { CH1 } from '../copy.ts';
import { aPageArt } from './a-pages.ts';
import type { ZineMarks } from '../../../heroes/ft-chorus.ts';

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
const PILE_BASE = 110;
const COPIES_PER_BEAT = 1;
/** the towers of earlier copies round the pile (desk x, z, turn, sheets): all the tests you want, on the BEFORE side */
export const TOWERS_CH1 = [
  { x: -1.08, z: 0.31, rot: 1.75, n: 240 },
  { x: -1.42, z: 0.36, rot: 1.4, n: 150 },
  { x: -0.84, z: 0.57, rot: 1.62, n: 90 },
];
/** NOBODY stamp widths (m) on the zine page, one per tag: each bigger */
const STAMPS = [0.072, 0.082, 0.105];
/** where each lands on the sheet [x, z, turn] (m from its centre; the band below the page, LAYOUT.bottom down to the sheet's
 *  foot): two side by side, the third, biggest, under them. Sweep 8 (the user: "a lot of the wording overlaps itself with
 *  later stamps"): they lay across each other, ONE SHOT. NO REDOS. and the page */
const SLOTS: [number, number, number][] = [[-0.047, 0.0675, -0.05], [0.047, 0.0675, 0.04], [0, 0.1015, -0.025]];
/** the page's place on the sheet: the hook's band above it, the stamps' below (ft-chorus.ts ZineLayout; `crop`: the page's blank foot goes) */
const LAYOUT = { top: 0.185, bottom: 0.69, crop: 0.84 };
/** the page under the glass, scanned at this many px per page cm (sharper type survives the toner) */
export const PAGE_PX = 56;
/** the zine's red marker on the PRE page (page fractions): a ring round the whole slip (it cut through the slip's words) (TESTS CAN'T SETTLE…; the hook
 *  covers the counters), AFTER underlined, the scrawl in the blank below the arrow (the first NOBODY lands below it) */
const MARKS = { ring: [0.74, 0.386, 0.25, 0.062], under: [0.525, 0.625, 0.185], scrawl: [0.76, 0.6] } as ZineMarks;
// shared camera constants and lyric places: ch1-shots.ts

export default chorusSection({
  id: 'ch1',
  seed: 1,
  // the page under the glass: A's PRE page as the pre-chorus left it
  page: (ctx) => aPageArt(ctx, 'pre', { px: PAGE_PX }),
  marks: MARKS,
  leftBase: CH1_LEFT_BASE,
  pileBase: PILE_BASE,
  copiesPerBeat: COPIES_PER_BEAT,
  stamps: STAMPS,
  slots: SLOTS,
  layout: LAYOUT,
  towers: TOWERS_CH1,
  caps: { tape: CH1.tapeCap, pile: CH1.pileCap, nobody: CH1.nobodyCap },
  // the cut into space: the last tag finishes in light type over the stars
  next: 'v2',
});
