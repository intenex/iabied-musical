import type { Cinema } from '../../../cinema.ts';
import { verdict } from '../../../kit/verdict.ts';
import { BRIDGE } from '../copy.ts';

/**
 * BRIDGE S10 (builder E) · No. 01's call chips, reused once: "It won't be long"
 * is the lyric's attitude; the book's own framing (Ch. 1: "Pathways are
 * harder to predict than endpoints") rides under it:
 *
 *   HOW SOON        [HARD CALL]   nobody knows the path
 *   WHERE IT ENDS   [EASY CALL]   machines hold the advantages
 *
 * Exported so the final chorus (builder C) can keep them on screen past the
 * hand-over at 154.04: call drawCalls(cin, t, tSoon, tEnd, { out }) with the
 * same two land times (bridge: "ever" and "be." in "That's as dumb as it's
 * ever gonna be") and they continue seamlessly. Pure function of time.
 */

/** where the chips sit (design units): top centre, clear of the low lyric */
export function callsLayout(cin: Cinema) {
  const P = cin.portrait;
  return { x: P ? cin.W * 0.5 : cin.W * 0.71, y1: P ? 250 : 170, y2: P ? 380 : 282, scale: P ? 1.25 : 1.15 };
}

export function drawCalls(cin: Cinema, t: number, tSoon: number, tEnd: number, o: { out?: number; alpha?: number } = {}) {
  const C = BRIDGE.calls;
  const L = callsLayout(cin);
  const c = cin.hud;
  const lab = (txt: string, y: number, t0: number) => {
    const a = Math.min(1, Math.max(0, (t - t0 + 0.1) / 0.15)) * (o.out !== undefined ? 1 - Math.min(1, Math.max(0, (t - o.out) / 0.2)) : 1) * (o.alpha ?? 1);
    if (a <= 0) return;
    c.save();
    c.globalAlpha = a;
    c.font = `500 ${Math.round(15 * L.scale)}px "Martian Mono"`;
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.fillStyle = 'rgba(236,230,216,0.86)';
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${2 * L.scale}px`;
    c.fillText(txt, L.x - 128 * L.scale, y);
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    c.restore();
  };
  lab(C.soon, L.y1, tSoon);
  verdict(cin, L.x - 112 * L.scale, L.y1, 'hard', t, tSoon, { align: 'left', scale: L.scale, label: C.hard, sub: C.soonSub, out: o.out, alpha: o.alpha, seed: 3 });
  lab(C.end, L.y2, tEnd);
  verdict(cin, L.x - 112 * L.scale, L.y2, 'easy', t, tEnd, { align: 'left', scale: L.scale, label: C.easy, sub: C.endSub, out: o.out, alpha: o.alpha, seed: 7 });
}
