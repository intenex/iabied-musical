/**
 * No. 01's falling glass, checked as physics (src/cinema/songs/easy/sections/ch-fall-physics.ts): per chorus, the
 * film frame by frame from "Don't" to the landing (ch3) or to the stop on "fall" (ch1/ch2), on the shot's own clock.
 *
 *   npx tsx tools/dev/easy-fall-check.ts            # prints a table every 0.2 s and checks; exits 1 on a failure
 *
 * Checks: the height readout (the lowest point above the floor) drops by more every frame, all the way down (a
 * falling object never slows before it lands; the slow motion is constant until the deliberate stop or break); the
 * spin per frame is constant in flight; ch3 lands on "fall" (+ IMPACT_AFTER_FALL); ch1/ch2 are an inch up on "fall".
 * The word times are the aligned ones (public/timing/easy-call.json), as the film reads them.
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { FallMotion, HOLD_HEIGHT, HOLD_LEAD, SIGMA_FREE, lowestPoint } from '../../src/cinema/songs/easy/sections/ch-fall-physics.ts';

const IMPACT_AFTER_FALL = 0.03; // ch-fall.ts
const FPS = 30;
const timing = JSON.parse(readFileSync('public/timing/easy-call.json', 'utf8'));
const lines = (timing.lines ?? []) as { section: string; text: string; words: { text: string; t0: number }[] }[];
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
let failed = false;
const fail = (m: string) => {
  failed = true;
  console.log('  FAIL', m);
};
for (const [id, v] of [
  ['ch1', 0],
  ['ch2', 1],
  ['ch3', 2],
] as const) {
  const line = lines.find((l) => l.section === id && norm(l.text).startsWith('donthavetosee'));
  if (!line) {
    fail(`${id}: no "Don't have to see…" line in the timing`);
    continue;
  }
  const tTip = line.words.find((w) => norm(w.text) === 'dont')!.t0;
  const tFall = line.words.find((w) => norm(w.text) === 'fall')!.t0;
  const breaks = v === 2;
  const M = new FallMotion(tTip, tFall, v, breaks, IMPACT_AFTER_FALL);
  const end = breaks ? M.tLand : tFall - HOLD_LEAD;
  const deg = (r: number) => (r * 180) / Math.PI;
  const axis = (t: number) => new THREE.Vector3(0, 1, 0).applyQuaternion(M.pose(t).q);
  console.log(`\n== ${id}: "Don't" ${tTip.toFixed(2)} (leaning ${deg(M.pose(tTip).tilt).toFixed(1)}°), "fall" ${tFall.toFixed(2)}, ${breaks ? `lands ${M.tLand.toFixed(3)}` : `stops ${(lowestPoint(M.pose(tFall)).y * 10).toFixed(1)} cm up`}`);
  // frame by frame
  let prevH = lowestPoint(M.pose(tTip)).y;
  let prevDrop = -Infinity;
  const spins: number[] = [];
  const f0 = Math.ceil(tTip * FPS);
  const f1 = Math.floor(end * FPS);
  for (let f = f0; f <= f1; f++) {
    const t = f / FPS;
    const h = lowestPoint(M.pose(t)).y;
    const drop = prevH - h;
    // (on the table the lowest point can rise a hair as it pivots; the check starts once it is moving down)
    if (drop > 0.0005 && drop < prevDrop - 1e-4) fail(`${id} ${t.toFixed(3)}: drop ${(drop * 100).toFixed(2)} mm/frame after ${(prevDrop * 100).toFixed(2)}`);
    if (drop > 0.0005) prevDrop = Math.max(prevDrop, drop);
    prevH = h;
    if (M.sigma(t) > SIGMA_FREE + 0.002 && t + 1 / FPS <= end) spins.push(deg(Math.acos(Math.min(1, axis(t).dot(axis(t + 1 / FPS))))));
  }
  const sp = spins.length ? [Math.min(...spins), Math.max(...spins)] : [0, 0];
  if (sp[1] - sp[0] > 0.02) fail(`${id}: spin in flight varies ${sp[0].toFixed(3)}..${sp[1].toFixed(3)} °/frame`);
  console.log(`  spin in flight ${sp[0].toFixed(3)}..${sp[1].toFixed(3)} °/frame`);
  // every 0.2 s: height, drop, tilt and its rate
  let ph = NaN;
  for (let t = tTip; t <= Math.max(end, tFall) + 0.21; t += 0.2) {
    const P = M.pose(t);
    const h = lowestPoint(P).y * 10;
    const a1 = axis(t);
    const a2 = axis(t + 1 / FPS);
    console.log(`  t ${t.toFixed(2)}  σ ${M.sigma(t).toFixed(3)}  height ${h.toFixed(1)} cm  drop/0.2 s ${Number.isNaN(ph) ? '  -' : (ph - h).toFixed(1)}  tilt ${deg(P.tilt).toFixed(1)}°  spin ${deg(Math.acos(Math.min(1, a1.dot(a2)))).toFixed(2)}°/frame${P.onTable ? '  (on the table)' : ''}`);
    ph = h;
  }
  if (breaks && Math.abs(M.sigma(tFall + IMPACT_AFTER_FALL)) > 1e-6) fail(`${id}: does not land on "fall"`);
  if (!breaks && Math.abs(lowestPoint(M.pose(tFall)).y - HOLD_HEIGHT) > 0.003) fail(`${id}: not an inch up on "fall"`);
}
console.log(failed ? '\nFAILED' : '\nok');
process.exit(failed ? 1 : 0);
