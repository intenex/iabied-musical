import { GdBook, INKC, type GdPage } from '../../../heroes/gd-book.ts';
import { burin, hatch, outline, pathCm, ellipsePts, rectPts, setType, bboxOf, washPath, type P } from '../../../heroes/gd-print.ts';
import { SHARED, E_TRIALS } from '../copy.ts';
import { GD } from '../palette.ts';
import { furniture, printedDial, toneRect } from './e-art.ts';

/**
 * THE RIFFLE (builder E; "You didn't fail from one mistake"). The treatise's leaves turn by fast, trial after trial: a
 * flip-book. Each spread is one trial: the left page its recipe, the right page its result: the dial printed at the
 * reading it reached (creeping toward SO CLOSE page by page), IT LOOKS …, the PROTONS box (82 on every page: it never
 * moves), and NOT GOLD stamped in red. Spreads 'e-r1'…'e-r5' (low resolution: they are seen in motion).
 *
 *   const rf = buildRiffle(book)   (setup)   rf.names → the spreads in order (the book schedules the turns)
 * Words: copy.ts › E_TRIALS, SHARED.dial.stops, SHARED.protons.
 */

// ---------------------------------------------------------------- tweakables (s)
/** the riffle starts this long before "didn't"; one leaf every `step` s, each turning in `dur` s; `leaves` turns in all
 *  (the trials, then the leaf onto the dials spread). mv-flash (photosensitivity): was a leaf every 0.42 s, each
 *  flicking dark across the lit spread, 3.5 flashes a second; now 0.55 s, each leaf landing as the next lifts (dur =
 *  step: no leaf snaps down early), with the paper lit through (e-book.ts RIFFLE_THIN); the dials leaf lands by 210.0,
 *  before "You were never close" */
export const RIFFLE = { lead: -0.05, step: 0.55, dur: 0.55, leaves: 6 };
/** the riffle pages' canvas resolution (px per cm): low, they are only seen turning */
const PX = 54;

export interface Riffle {
  names: string[];
}

function drawRecipe(page: GdPage, k: number) {
  const tr = E_TRIALS.trials[k];
  furniture(page, 'OF THE TRIALS', String(150 + k * 2), `gold/riffle/L${k}`);
  page.text(`${E_TRIALS.head} ${tr.n}`, { x: -8.5, y: 12.6, w: 17, h: 2.0 }, { caps: true, size: 1.05, weight: 680, tracking: 0.16, lines: 1, id: `gold/riffle/head${k}` });
  page.text(tr.recipe, { x: -8.5, y: 9.6, w: 17, h: 2.6 }, { italic: true, size: 0.72, lines: 2, id: `gold/riffle/recipe${k}` });
  // a small engraving: the crucible on its fire, a little different each trial
  page.draw((c, S) => {
    const cx = 0, cy = -2.0;
    const cup: P[] = [[cx - 2.4, cy + 2.6], [cx + 2.4, cy + 2.6], [cx + 1.5, cy - 1.2], [cx - 1.5, cy - 1.2]];
    hatch(c, S, pathCm(S, cup), { box: bboxOf(cup), gap: 0.09, angle: Math.PI / 2, tone: (x) => 0.2 + 0.55 * Math.max(0, x / 2.4 + 0.3), cross: 0.6 });
    outline(c, S, cup, 0.07);
    outline(c, S, ellipsePts(cx, cy + 2.6, 2.4, 0.5, 30), 0.06);
    for (let i = -3; i <= 3; i++) {
      const fx = cx + i * 0.55;
      const fl: P[] = [];
      for (let j = 0; j <= 10; j++) fl.push([fx + 0.2 * Math.sin(j * 0.9 + i + k), cy - 1.5 - j * (0.22 + 0.04 * ((i + k) % 3))]);
      burin(c, S, fl.reverse(), 0.12, { taper: 0.5 });
    }
    // fumes
    for (let i = 0; i < 3; i++) burin(c, S, Array.from({ length: 12 }, (_, j) => [cx - 1 + i + 0.4 * Math.sin(j * 0.8 + i + k), cy + 3.0 + j * 0.3] as P), 0.05, { taper: 0.5 });
  });
  page.paint((c, S) => washPath(c, S, [[-2.4, 0.6], [2.4, 0.6], [1.5, -3.2], [-1.5, -3.2]], k < 2 ? '#8d8c86' : GD.ochre, { alpha: 0.35 + 0.08 * k }));
}

function drawResult(page: GdPage, k: number) {
  const tr = E_TRIALS.trials[k];
  const stops = SHARED.dial.stops;
  furniture(page, 'OF THE TRIALS', String(151 + k * 2), `gold/riffle/R${k}`);
  page.draw((c, S) => {
    printedDial(c, S, 0, 5.4, 6.6, tr.looks, stops, { id: `gold/riffle/dial${k}` });
    const look = stops[Math.min(stops.length - 1, Math.round(tr.looks))];
    setType(c, S, `${E_TRIALS.looks}: ${look}`, { x: -8.5, y: 3.3, w: 17, h: 1.4 }, { id: `gold/riffle/looks${k}`, caps: true, size: 0.7, weight: 640, tracking: 0.12, lines: 1 });
    // the PROTONS box: the same on every page
    const bx = rectPts(-4.2, -5.6, 4.2, -1.6);
    outline(c, S, bx, 0.07, { closed: true });
    outline(c, S, rectPts(-4.0, -5.4, 4.0, -1.8), 0.025, { closed: true });
    setType(c, S, SHARED.protons.label, { x: -3.8, y: -1.9, w: 7.6, h: 1.0 }, { id: `gold/riffle/pl${k}`, caps: true, size: 0.5, weight: 700, tracking: 0.24, lines: 1 });
    setType(c, S, String(SHARED.protons.lead), { x: -3.8, y: -2.9, w: 7.6, h: 2.4 }, { id: `gold/riffle/p82${k}`, size: 1.9, weight: 760, lines: 1 });
    toneRect(c, S, -4.2, -6.0, 4.2, -5.6, 0.6);
  });
  // NOT GOLD, stamped in red ink, askew
  page.draw((c, S) => {
    c.save();
    c.translate(S.x(1.2), S.y(-9.6));
    c.rotate(-0.12 + 0.05 * (k % 3));
    const T = { ...S, x: (x: number) => S.s(x), y: (y: number) => -S.s(y) };
    const box = rectPts(-4.6, -1.15, 4.6, 1.15);
    outline(c, T, box, 0.12, { closed: true, ink: INKC.red });
    setType(c, T, E_TRIALS.verdict, { x: -4.3, y: 0.95, w: 8.6, h: 1.9 }, { id: `gold/riffle/not${k}`, caps: true, size: 1.25, weight: 800, tracking: 0.14, lines: 1, ink: INKC.red });
    c.restore();
  });
}

export function buildRiffle(book: GdBook): Riffle {
  const names: string[] = [];
  E_TRIALS.trials.forEach((_, k) => {
    const name = `e-r${k + 1}`;
    const sp = book.spread(name, { px: PX });
    drawRecipe(sp.left, k);
    drawResult(sp.right, k);
    names.push(name);
  });
  return { names };
}
