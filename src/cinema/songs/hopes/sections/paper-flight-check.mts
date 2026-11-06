// Do any two letters of a stream cross, in the air or on the pile, at any 240th of a second (a frame's motion blur samples it)?
//   npx tsx src/cinema/songs/hopes/sections/paper-flight-check.mts
// Boxes as thin as the paper (separating axes, poseBox). Reports per stream: frames, the most in the air, how many pairs
// crossed in the air, against the pile, and on the pile at rest.
import { flightPose, letterBox, boxDepth, type LetterBox, type Landing, type Mouth } from './paper-flight.ts';
import { avalanchePlan, AVALANCHE_FB } from './chorus-pile.ts';
import { floodPlan, FLOOD_FB } from './patter-pile.ts';

const box = letterBox;
const depth = boxDepth;
type Box = LetterBox;
function check(name: string, plan: Landing[], mouth: Mouth, len: number, w: number, h: number, t0: number, t1: number) {
  const gapHist = new Map<number, number>();
  let nearMouth = 0;
  let air = 0, airPile = 0, rest = 0, peak = 0, worstAir = 0, worstPile = 0, worstRest = 0, frames = 0, atAir = '', atPile = '';
  const restB = plan.map((l) => box({ ...l.rest }, w, h));
  for (let i = 0; i < restB.length; i++) for (let j = i + 1; j < restB.length; j++) {
    const d = depth(restB[i], restB[j]);
    if (d > 2e-4) { rest++; worstRest = Math.max(worstRest, d); }
  }
  for (let t = t0; t < t1; t += 1 / 240) {
    frames++;
    const fly: { b: Box; i: number }[] = [];
    for (const l of plan) {
      if (t < l.ts - l.slide || t >= l.ts + l.dur) continue;
      fly.push({ b: box(flightPose(t, l, mouth, len), w, h), i: l.i });
    }
    peak = Math.max(peak, fly.length);
    for (let a = 0; a < fly.length; a++) {
      for (let b = a + 1; b < fly.length; b++) {
        const d = depth(fly[a].b, fly[b].b);
        if (d > 2e-4) {
          air++;
          const g = Math.min(12, Math.abs(fly[a].i - fly[b].i));
          gapHist.set(g, (gapHist.get(g) ?? 0) + 1);
          if (Math.min(fly[a].b.c.distanceTo(mouth.pos), fly[b].b.c.distanceTo(mouth.pos)) < 0.4) nearMouth++;
          if (d > worstAir) { worstAir = d; atAir = `${t.toFixed(2)} #${fly[a].i} #${fly[b].i}`; }
        }
      }
      for (const l of plan) {
        if (t < l.ts + l.dur) continue;
        const d = depth(fly[a].b, restB[l.i]);
        if (d > 2e-4) { airPile++; if (d > worstPile) { worstPile = d; atPile = `${t.toFixed(2)} #${fly[a].i} on #${l.i}`; } }
      }
    }
  }
  console.log(`${name}: ${plan.length} letters, ${frames} frames, up to ${peak} in the air; crossing in the air ${air} (worst ${(worstAir * 1000).toFixed(1)} mm ${atAir}); into the pile ${airPile} (worst ${(worstPile * 1000).toFixed(1)} mm ${atPile}); at rest ${rest} (worst ${(worstRest * 1000).toFixed(2)} mm); in the air by index gap ${[...gapHist.entries()].sort((x, y) => x[0] - y[0]).map(([k, v]) => `${k}:${v}`).join(' ')}; within 0.4 m of the mouth ${nearMouth}`);
}
console.time('plan avalanche');
const a = avalanchePlan(AVALANCHE_FB.mouth, AVALANCHE_FB.t0);
console.timeEnd('plan avalanche');
console.log('avalanche top', Math.max(...a.plan.map((l) => l.rest.pos.y)).toFixed(4));
check('avalanche', a.plan, AVALANCHE_FB.mouth, a.w, a.w, a.h, AVALANCHE_FB.t0 - 0.1, AVALANCHE_FB.t0 + 3.9);
console.time('plan flood');
const f = floodPlan(FLOOD_FB.mouth, FLOOD_FB.shot);
console.timeEnd('plan flood');
console.log('flood top', Math.max(...f.plan.map((l) => l.rest.pos.y)).toFixed(4));
check('flood', f.plan, FLOOD_FB.mouth, f.w, f.w, f.h, FLOOD_FB.t0 - 0.1, FLOOD_FB.t1 + 0.6);
