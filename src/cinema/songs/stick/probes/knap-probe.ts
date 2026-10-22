// The outro's knapping, checked without a browser: the hammerstone (and the fist) never pass through the obsidian core.
//   npx tsx src/cinema/songs/stick/probes/knap-probe.ts [--hits 230.26,232.92,...] [--from 229.3 --to 242]
// Steps every 1/240 s and prints the smallest paper-edge gap per phase; exits 1 if the stone or the fist overlaps the
// core by more than ALLOW cm at any moment other than the contact itself (a strike's contact is gap ~0).
import { knapClearance, knapAt } from '../../../heroes/ps-knap.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const hits = arg('hits', '230.26,232.92,235.58,238.25,240.91').split(',').map(Number);
const from = Number(arg('from', '229.3'));
const to = Number(arg('to', '242'));
const ALLOW = 0.15;
const GROUND = 44;
const worst: Record<string, { gap: number; t: number; where: string }> = {};
let bad = 0;
for (let t = from; t <= to; t += 1 / 240) {
  const c = knapClearance(t, hits, GROUND);
  const w = worst[c.phase];
  if (!w || c.gap < w.gap) worst[c.phase] = { gap: c.gap, t, where: c.where };
  const atContact = hits.some((h) => Math.abs(t - h) < 1 / 240 + 1e-6);
  if (c.gap < -ALLOW && !atContact) {
    if (bad < 12) console.log(`OVERLAP t=${t.toFixed(4)} ${c.phase} gap ${c.gap.toFixed(2)} cm at ${c.where}`);
    bad++;
  }
}
for (const [ph, w] of Object.entries(worst)) console.log(`${ph.padEnd(8)} min gap ${w.gap.toFixed(2)} cm at t=${w.t.toFixed(3)} (${w.where})`);
// the flakes land on the sand and stay
const end = knapAt(to, hits, GROUND);
console.log('flakes at the end:', end.flakes.filter((f) => f.show).map((f) => `(${f.x.toFixed(0)},${f.y.toFixed(1)} lie ${f.lie.toFixed(2)})`).join(' '));
console.log(bad ? `FAIL: ${bad} overlapping steps` : 'OK: neither the stone nor the fist passes through the core');
process.exit(bad ? 1 : 0);
