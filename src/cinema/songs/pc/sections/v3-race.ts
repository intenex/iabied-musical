import { drawChain, CRT_INK } from '../../../heroes/pc-sparks.ts';
import { fitText, drawFitted, type FitOptions } from '../../../kit/fit.ts';
import { seg, clamp01, hash } from '../../../kit/anim.ts';
import { V3 } from '../copy.ts';
import type { V3Times } from './v3-time.ts';

/**
 * THE RACE (builder E, v3 S3 SPEED: "It runs on chips even faster than a chain reaction."), drawn on A's CRT
 * (room.crt: 1024 × 768, colour on black; the screen adds the phosphor, scanlines and glass).
 *
 *   top lane     SPARKS: v1's chain (pc-sparks drawChain), one split per step, a STEPS counter
 *                (ONE STEP: A MILLIONTH OF A SECOND)
 *   bottom lane  AI CHIP: a chip pictogram and its clock trace, switching so fast the trace is a solid band,
 *                a SWITCHES counter that runs 1,000 for every spark step (ONE SWITCH: A BILLIONTH OF A SECOND)
 *   footer       SHOWN ABOUT A MILLION TIMES SLOWER, then the verdict 1,000 SWITCHES FOR EVERY SPARK STEP on
 *                "reaction"
 *
 *   drawRace(c, w, h, t, T)
 */

/** tweakables: seconds of screen time per spark step (≈ a millionth of a second shown a million times slower) */
export const RACE = {
  step: 0.82,
  /** the race starts this long after "It runs…" (the line's first word) */
  lead: 0.1,
  /** chip switches per spark step (a billionth vs a millionth of a second) */
  ratio: 1000,
  /** colours: sparks in phosphor green (the CRT's own), the chip in AI blue (light, for the phosphor) */
  chip: '#7FA8FF',
};

const mono = (id: string, maxSize: number, o: Partial<FitOptions> = {}): FitOptions => ({ id, family: 'Martian Mono', weight: 500, maxSize, minSize: 10, upper: true, tracking: 0.04, maxLines: 1, padding: 2, ...o });

export function raceGen(t: number, T: V3Times) {
  return Math.max(0, (t - (T.l6 + RACE.lead)) / RACE.step);
}

export function drawRace(c: CanvasRenderingContext2D, w: number, h: number, t: number, T: V3Times) {
  const R = V3.race;
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  const g = raceGen(t, T);
  const on = seg(t, T.l6 - 0.1, T.l6 + 0.15);
  // everything sits inside the tube's bright middle (A's CRT darkens toward its curved corners)
  const X0 = w * 0.13, X1 = w * 0.87;
  const top = h * 0.12, laneH = h * 0.33, gap = h * 0.08;
  const bot = top + laneH + gap;
  const ink = CRT_INK.fast;
  c.globalAlpha = on;

  // ---- top lane: SPARKS (v1's chain on the left, the STEPS count on the right)
  c.fillStyle = ink;
  drawFitted(c, fitText(c, `${R.sparks} · ${R.sparkStep}`, { x: X0, y: top - 6, w: X1 - X0, h: 40 }, mono('pc/v3/race-spark-title', 30, { align: 'center' })));
  drawChain(c, { x: w * 0.33, y: top + laneH * 0.6, r: laneH * 0.44, gen: g, maxGen: 6, branch: 2, seed: 14, persist: 5, alpha: on, dot: 7 });
  const steps = Math.floor(g);
  drawFitted(c, fitText(c, R.steps, { x: w * 0.56, y: top + 44, w: w * 0.28, h: 30 }, mono('pc/v3/race-steps', 28, { align: 'right' })));
  drawFitted(c, fitText(c, String(steps), { x: w * 0.52, y: top + 72, w: w * 0.32, h: laneH * 0.68 }, mono('pc/v3/race-steps-n', laneH * 0.66, { weight: 700, align: 'right' })));

  // the divider: SHOWN ABOUT A MILLION TIMES SLOWER, then the verdict on "reaction"
  const v = seg(t, T.reaction - 0.1, T.reaction + 0.2);
  const dy = top + laneH + gap * 0.08;
  c.globalAlpha = on * 0.35;
  c.fillRect(X0, dy + gap * 0.42, X1 - X0, 2);
  c.globalAlpha = on * (1 - v);
  c.fillStyle = '#000';
  c.fillRect(w * 0.2, dy, w * 0.6, gap * 0.84);
  c.fillStyle = ink;
  c.globalAlpha = on * (1 - v);
  drawFitted(c, fitText(c, R.slowed, { x: w * 0.2, y: dy, w: w * 0.6, h: gap * 0.84 }, mono('pc/v3/race-slowed', 26, { align: 'center' })));
  c.globalAlpha = on * v;
  c.fillStyle = '#000';
  c.fillRect(w * 0.14, dy - 4, w * 0.72, gap * 0.92);
  c.fillStyle = '#E8FFEC';
  drawFitted(c, fitText(c, R.verdict, { x: w * 0.14, y: dy - 4, w: w * 0.72, h: gap * 0.92 }, mono('pc/v3/race-verdict', 34, { weight: 700, align: 'center' })));
  c.globalAlpha = on;

  // ---- bottom lane: AI CHIP (the chip and its clock band on the left, the SWITCHES count on the right)
  c.fillStyle = RACE.chip;
  c.strokeStyle = RACE.chip;
  const cx = w * 0.2, cy = bot + laneH * 0.45, cs = laneH * 0.17;
  c.lineWidth = 3;
  c.strokeRect(cx - cs, cy - cs, cs * 2, cs * 2);
  c.globalAlpha = on * 0.5;
  c.fillRect(cx - cs * 0.5, cy - cs * 0.5, cs, cs);
  c.globalAlpha = on;
  for (let k = 0; k < 5; k++) {
    const o = -cs + (cs * 2 * (k + 0.5)) / 5;
    c.beginPath();
    c.moveTo(cx - cs, cy + o);
    c.lineTo(cx - cs - 12, cy + o);
    c.moveTo(cx + cs, cy + o);
    c.lineTo(cx + cs + 12, cy + o);
    c.moveTo(cx + o, cy - cs);
    c.lineTo(cx + o, cy - cs - 12);
    c.moveTo(cx + o, cy + cs);
    c.lineTo(cx + o, cy + cs + 12);
    c.stroke();
  }
  // the clock trace: a square wave far too fast to follow (a band that shimmers)
  // (the count's left edge bounds it: from four digits on, its digits ran over the band's end)
  const sw = Math.floor(g * RACE.ratio);
  const swText = sw.toLocaleString('en-US');
  const swFit = fitText(c, swText, { x: w * 0.5, y: bot + 36, w: w * 0.34, h: laneH * 0.72 }, mono('pc/v3/race-switches-n', laneH * 0.66, { weight: 700, align: 'right' }));
  const x0 = cx + cs + 30, x1 = Math.min(w * 0.52, swFit.lines[0].x - 28);
  const yH = cy - laneH * 0.15, yL = cy + laneH * 0.15;
  const run = clamp01(g * 4);
  c.lineWidth = 2;
  c.beginPath();
  const period = 7;
  const phase = (t * 977) % period;
  for (let x = x0; x < x0 + (x1 - x0) * run; x += period / 2) {
    const k = Math.floor((x - x0 + phase) / (period / 2));
    const y = k % 2 ? yH : yL;
    c.lineTo(x, y);
    c.lineTo(x + period / 2, y);
  }
  c.globalAlpha = on * 0.85;
  c.stroke();
  for (let i = 0; i < 18; i++) {
    const x = x0 + (x1 - x0) * run * hash(i * 13.1 + Math.floor(t * 30) * 7.7);
    c.globalAlpha = on * 0.6;
    c.fillRect(x, yH - 2, 2, yL - yH + 4);
  }
  c.globalAlpha = on;
  drawFitted(c, fitText(c, R.switches, { x: w * 0.56, y: bot + 8, w: w * 0.28, h: 34 }, mono('pc/v3/race-switches', 28, { align: 'right' })));
  drawFitted(c, swFit);
  drawFitted(c, fitText(c, `${R.chip} · ${R.chipStep}`, { x: X0, y: bot + laneH - 30, w: X1 - X0, h: 40 }, mono('pc/v3/race-chip-title', 30, { align: 'center' })));
  c.globalAlpha = 1;
}
