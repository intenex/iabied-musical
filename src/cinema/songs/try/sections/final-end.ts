import type { FtPage } from '../../../heroes/ft-page.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { FT } from '../palette.ts';
import { SHARED } from '../copy.ts';

/**
 * THE END CARD (builder E; ≈172.8–180): two typed slips taped onto the pad, across THE GAP, under the two
 * counters and the last NOBODY: the film's verdict (SHARED.endCard.line1 / line2), then what comes next and the
 * title (SHARED.endCard.next / title / sub). They land on the pad as paper (A's page.paper: they drop, settle,
 * and the tape slaps on), so they sit in the lamp's light with the rest of the page. Held to the last frame.
 *
 *   endSlips(page, t, tNext?)   declare both slips on A's page (page cm): the verdict lands at t, the next/title slip
 *                               at tNext (final.ts waits until the last sung line has left the screen)
 */

/** where the slips sit (page cm: x right, y up the page; THE GAP is x = 0) and when the second follows */
export const END = {
  // (the verdict's tape stays under the last stamp's foot, at y 3.5: it lay over its box)
  verdict: { x: 0, y: -2.0, w: 26, h: 8.6, rot: -0.006 },
  next: { x: 0, y: -11.6, w: 21, h: 6.4, rot: 0.008 },
  /** the second slip lands this long after the first */
  gap: 0.55,
};

const PAPER = '#F4F2EC';
const INK = '#141416';

/** `tNext`: when the second slip lands (default t + END.gap) */
export function endSlips(page: FtPage, t: number, tNext = t + END.gap) {
  page.paper(
    (c, w, h) => {
      c.fillStyle = PAPER;
      c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(20,20,22,0.8)';
      c.lineWidth = Math.max(2, w * 0.002);
      c.strokeRect(w * 0.015, h * 0.04, w * 0.97, h * 0.92);
      c.fillStyle = INK;
      drawFitted(c, fitText(c, SHARED.endCard.line1, { x: w * 0.05, y: h * 0.1, w: w * 0.9, h: h * 0.38 }, { id: 'try/final/end-1', family: 'Martian Mono', weight: 800, maxSize: h * 0.3, minSize: 10, upper: true, align: 'center', valign: 'middle', maxLines: 1, padding: 2 }));
      c.fillStyle = FT.gapDeep;
      drawFitted(c, fitText(c, SHARED.endCard.line2, { x: w * 0.05, y: h * 0.52, w: w * 0.9, h: h * 0.38 }, { id: 'try/final/end-2', family: 'Martian Mono', weight: 800, maxSize: h * 0.3, minSize: 10, upper: true, align: 'center', valign: 'middle', maxLines: 1, padding: 2 }));
    },
    { ...END.verdict, t, tape: 'top', stock: 'none', px: 60 },
  );
  page.paper(
    (c, w, h) => {
      c.fillStyle = PAPER;
      c.fillRect(0, 0, w, h);
      c.fillStyle = INK;
      drawFitted(c, fitText(c, SHARED.endCard.next, { x: w * 0.05, y: h * 0.08, w: w * 0.9, h: h * 0.36 }, { id: 'try/final/end-next', family: 'Fraunces', weight: 600, italic: true, maxSize: h * 0.28, minSize: 10, align: 'center', valign: 'middle', maxLines: 1, padding: 2 }));
      c.fillRect(w * 0.3, h * 0.5, w * 0.4, Math.max(2, h * 0.012));
      drawFitted(c, fitText(c, SHARED.endCard.title, { x: w * 0.05, y: h * 0.55, w: w * 0.9, h: h * 0.2 }, { id: 'try/final/end-title', family: 'Big Shoulders Display', weight: 900, maxSize: h * 0.2, minSize: 10, upper: true, tracking: 0.06, align: 'center', valign: 'middle', maxLines: 1, padding: 1 }));
      drawFitted(c, fitText(c, SHARED.endCard.sub, { x: w * 0.05, y: h * 0.77, w: w * 0.9, h: h * 0.15 }, { id: 'try/final/end-sub', family: 'Martian Mono', weight: 500, maxSize: h * 0.1, minSize: 8, upper: true, tracking: 0.1, align: 'center', valign: 'middle', maxLines: 1, padding: 1 }));
    },
    { ...END.next, t: tNext, tape: 'corners', stock: 'none', px: 60 },
  );
}
