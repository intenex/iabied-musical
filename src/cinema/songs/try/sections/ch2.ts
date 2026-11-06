import type { SectionCtx } from '../../../song.ts';
import { chorusSection } from './ch1-shots.ts';
import { CH1_LEFT_BASE, PAGE_PX, TOWERS_CH1 } from './ch1.ts';
import type { ZineMarks } from '../../../heroes/ft-chorus.ts';
import { CH2 } from '../copy.ts';
import { v2PageArt } from './v2-pages.ts';

/**
 * CH2 · 82.2–96.9 · THE SAME CHOREOGRAPHY, HIGHER STAKES (builder B).
 * "It's gotta work on the first try! (First try!) / No second shot, no
 * do-overs, no rewind! / You can test it all you want, it only counts on the
 * other side / First try! (First try!) / Nobody gets a second try!"
 * Storyboard: docs/storyboard-13.md (CH2: the ch1 choreography, more copies,
 * the left counter higher, the zine pages now carrying the probe cards; one
 * stamp). Book: Ch. 10, the opening and SPACE PROBES (Viking's antenna was the
 * clever scheme for a second shot, and it got one shot).
 * Shots: the same five as ch1 (ch1-shots.ts): S1 SCAN (the page under the glass now carries v2's four failure
 * cards), S2 HOOK, S3 TAPE (the caption ties the joke to Viking), S4 PILE (a bigger pile, faster), S5 GANG (one
 * NOBODY, the biggest).
 * Words: copy.ts CH2 and CHORUS_KIT (+ SHARED.copier, SHARED.probes). Edit map: ../EDIT.md (B · CH1 + CH2).
 */

// ---------------------------------------------------------------- tweakables (ch2)
/** copies on the pile when ch2 starts (ch1 left ~110), and the copier's speed (sheets per beat) */
const PILE_BASE = 190;
const COPIES_PER_BEAT = 1;
/** the one NOBODY stamp's width (m), and its place on the sheet [x, z, turn]: the band below the page */
const STAMPS = [0.13];
const SLOTS: [number, number, number][] = [[0, 0.0925, -0.025]];
/** the page's place on the sheet: the hook's band above it, the stamp's below (ft-chorus.ts ZineLayout) */
const LAYOUT = { top: 0.185, bottom: 0.75, crop: 0.975 };
/** the zine's red marker on v2's page (page fractions): a ring round the whole of UNDERSTOOD: 0.000%, AFTER underlined,
 *  the scrawl on the BEFORE side between the counters and the meter; no arrow (it ran over the cards' words: they fill AFTER) */
const MARKS = { ring: [0.267, 0.708, 0.2, 0.05], under: [0.525, 0.625, 0.185], scrawl: [0.25, 0.3], arrow: false } as ZineMarks;
/** the left counter keeps ticking every beat from ch1's downbeat (so it is higher here) */
const leftBase = (ctx: SectionCtx) => {
  const m = ctx.clock.map;
  return CH1_LEFT_BASE + Math.floor(m.timeToBeat(ctx.clock.range('ch2')[0]) - m.timeToBeat(ctx.clock.range('ch1')[0]));
};

export default chorusSection({
  id: 'ch2',
  seed: 2,
  cards: true,
  // the page under the glass: v2's page as the verse left it (the four failure cards face down on the right)
  page: (ctx) => v2PageArt(ctx, { px: PAGE_PX }),
  marks: MARKS,
  leftBase,
  pileBase: PILE_BASE,
  copiesPerBeat: COPIES_PER_BEAT,
  stamps: STAMPS,
  slots: SLOTS,
  layout: LAYOUT,
  // the towers have grown since ch1
  towers: TOWERS_CH1.map((T) => ({ ...T, n: Math.round(T.n * 1.5) })),
  caps: { tape: CH2.tapeCap, pile: CH2.pileCap },
});
