// CONTACT QA: step through the moments where hands touch cards, pieces and the table, and
// report any interpenetration (src/cinema/kit/contact.ts). Exits 1 if anything passes through.
//   npx tsx render/qa-contact.ts --video andyet-3d                 (the film's contact windows, 12 fps)
//   npx tsx render/qa-contact.ts --video andyet-3d --from 156.5 --to 163 [--fps 24] [--w 1080 --h 1920]
// Sections call contactCheck(label, t, hand.spheres(), boxes, { allow }) right after posing a hand;
// with ?qacontact=1 every call is logged in window.__contactLog, which this script reads.
// Run it before sign-off whenever a hand touches anything (docs/08-quality-bar.md checklist).
import { launch, openRenderPage, grab } from './browser.ts';

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) {
    const next = process.argv[i + 1];
    if (!next || next.startsWith('--')) args.set(a.slice(2), 'true');
    else {
      args.set(a.slice(2), next);
      i++;
    }
  }
}
const video = args.get('video') ?? 'andyet-3d';
const w = Number(args.get('w') ?? 960);
const h = Number(args.get('h') ?? 540);
const base = args.get('base') ?? 'http://127.0.0.1:5178';
const fps = Number(args.get('fps') ?? 12);

/** each film's contact windows [from, to, what] (seconds); --from/--to override */
const WINDOWS: Record<string, [number, number, string][]> = {
  'andyet-3d': [
    [13.0, 23.2, 'intro: the ape-god places, slides and knocks'],
    [53.9, 55.4, 'v1: the ape-god taps his piece on "now"'],
    [56.4, 68.2, 'pre: four gods deal their cards'],
    [68.8, 83.0, 'ch1: the stamp hand over the pile (three slams and the echoes)'],
    [112.2, 124.0, 'ch2: the stamp hand over the cards'],
    [156.4, 163.4, 'ch3: the humans deal and tap'],
  ],
};

type Hit = { part: string; box: string; depth: number };
type Rec = { label: string; t: number; clearance: number; hits: Hit[] };

const browser = await launch();
let { page, duration } = await openRenderPage(browser, base, video, w, h, '&qacontact=1');
/** render t and return its contact log; the dev server's hot reloads can kill the page mid-run, so reopen and retry */
async function checkAt(t: number): Promise<Rec[]> {
  for (let attempt = 0; ; attempt++) {
    try {
      await page.evaluate(() => (window.__contactLog = []));
      await grab(page, t, 'image/jpeg', 0.2);
      return (await page.evaluate(() => window.__contactLog ?? [])) as Rec[];
    } catch (e) {
      if (attempt >= 5) throw e;
      console.log(`\n  (page reloaded at ${t.toFixed(2)}s: reopening)`);
      await page.close().catch(() => {});
      await new Promise((r) => setTimeout(r, 2000));
      ({ page, duration } = await openRenderPage(browser, base, video, w, h, '&qacontact=1'));
    }
  }
}
const windows: [number, number, string][] = args.has('from') ? [[Number(args.get('from')), Number(args.get('to') ?? duration), 'range']] : WINDOWS[video] ?? [[0, duration, 'whole film']];
const perLabel = new Map<string, { n: number; minClear: number; at: number }>();
const bad: Rec[] = [];
let frames = 0;
for (const [a, b, what] of windows) {
  console.log(`\n${what} (${a}–${b}s)`);
  for (let t = a; t <= b + 1e-9; t += 1 / fps) {
    const log = await checkAt(t);
    frames++;
    for (const r of log) {
      const s = perLabel.get(r.label) ?? { n: 0, minClear: Infinity, at: 0 };
      s.n++;
      if (r.clearance < s.minClear) {
        s.minClear = r.clearance;
        s.at = r.t;
      }
      perLabel.set(r.label, s);
      if (r.hits.length) bad.push(r);
    }
    process.stdout.write(`\r  ${t.toFixed(2)}s  checks ${log.length}  interpenetrations so far ${bad.length}   `);
  }
}
await browser.close();
console.log('\n\nper contact (closest approach of any part that must not touch; mm at world scale = metres × 1000):');
for (const [label, s] of [...perLabel.entries()].sort()) console.log(`  ${label.padEnd(26)} ${String(s.n).padStart(5)} checks   min clearance ${(s.minClear * 1000).toFixed(1).padStart(6)} mm at ${s.at.toFixed(3)}s`);
if (!perLabel.size) console.log('  (no contact checks ran: is the dev server up, and do the sections call contactCheck?)');
if (!bad.length) {
  console.log(`\nOK: no interpenetration in ${video} (${frames} frames at ${fps} fps)`);
  process.exit(0);
}
// group runs of the same label + part + box
const runs = new Map<string, { t0: number; t1: number; depth: number }>();
for (const r of bad)
  for (const x of r.hits) {
    const k = `${r.label} · ${x.part} in ${x.box}`;
    const run = runs.get(k);
    if (!run) runs.set(k, { t0: r.t, t1: r.t, depth: x.depth });
    else {
      run.t0 = Math.min(run.t0, r.t);
      run.t1 = Math.max(run.t1, r.t);
      run.depth = Math.max(run.depth, x.depth);
    }
  }
console.log(`\n${runs.size} INTERPENETRATION(S) in ${video}:`);
for (const [k, r] of [...runs.entries()].sort((a, b) => a[1].t0 - b[1].t0)) console.log(`  ${r.t0.toFixed(3)}–${r.t1.toFixed(3)}s  ${k}  (up to ${(r.depth * 1000).toFixed(1)} mm deep)`);
process.exit(1);
