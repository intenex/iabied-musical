import type { SectionCtx } from '../../../song.ts';
import { FtPage, type PageArtOpts } from '../../../heroes/ft-page.ts';
import { FtGap } from '../../../heroes/ft-gap.ts';
import { introTimes, v1Times, preTimes } from './a-time.ts';
import { aTries } from './a-tries.ts';
import { v1Page } from './v1.ts';
import { prePage } from './pre.ts';

/**
 * THE REAL PAGE AS AN IMAGE (builder A), for the photocopier (B's chorus scan, E's final zine): rebuilds the
 * page as V1 or PRE left it (the same calls the sections make, keyed to the same sung words) and returns
 * page.art(t): a flat canvas of the sheet with its print, ink, stamps, clippings, slips, tape, the books, the
 * resting pen, and both TRIES counters' faces at their reading at t.
 *
 *   import { aPageArt } from './a-pages.ts';
 *   const art = await aPageArt(ctx, 'v1');                 // in setup(): the V1 page as the verse ends
 *   const art = await aPageArt(ctx, 'pre', { px: 48 });    // the PRE page (checklists left, the slip right)
 *
 * which: 'v1' (the bridge clipping, the glider, BREAK → FIX → TRY round LESSONS; right: BREAK, the pen, the
 *        blank book, WITH THIS ONE, "NO ONE LEFT" MEANS EVERYONE) or 'pre' (the rack, BEFORE's stamp, the
 *        four ticked checklists and PASSED on the left; the slip on the right).
 * o: page.art's options (px, holes, skip: ['counters'] to leave the counters out) and t (song time; default
 *    the end of that section, so everything is on the page).
 * The canvas is the page's own shape, 30 × 38 (w × h), header at the top, THE GAP down the centre column.
 */
export async function aPageArt(ctx: SectionCtx, which: 'v1' | 'pre' = 'pre', o: PageArtOpts & { t?: number } = {}) {
  const I = introTimes(ctx);
  const V = v1Times(ctx);
  const P = preTimes(ctx);
  const page = await FtPage.create(ctx.cin, { lampBody: false, props: false });
  const gap = await FtGap.create(ctx.cin);
  gap.placeOn(page);
  aTries(gap, I, V);
  if (which === 'v1') v1Page(page, V);
  else prePage(page, P);
  const t = o.t ?? (which === 'v1' ? V.l4End + 0.3 : P.p4End + 0.3);
  return page.art(t, o);
}
