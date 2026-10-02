// TEXT-FIT QA: step through a film and list every piece of text that overflows its
// card, plate or canvas (src/cinema/kit/fit.ts). Exits 1 if any overflow is found.
//   npx tsx render/qa-fit.ts --video andyet-3d [--step 1] [--from 0 --to 210] [--w 1920 --h 1080]
// Run it in both aspects before a film is signed off (docs/08-quality-bar.md checklist).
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
const w = Number(args.get('w') ?? 1920);
const h = Number(args.get('h') ?? 1080);
const base = args.get('base') ?? 'http://127.0.0.1:5178';
const step = Number(args.get('step') ?? 1);

type Overflow = { id: string; text: string; need: string };
const browser = await launch();
const { page, duration } = await openRenderPage(browser, base, video, w, h, '&qafit=1');
const from = Number(args.get('from') ?? 0);
const to = Number(args.get('to') ?? duration);
const seen = new Map<string, { o: Overflow; t: number }>();
const collect = async (t: number) => {
  const list = (await page.evaluate(() => window.__fitOverflows ?? [])) as Overflow[];
  for (const o of list) {
    const k = `${o.id}|${o.text}`;
    if (!seen.has(k)) seen.set(k, { o, t });
  }
};
await collect(-1); // text drawn at setup
for (let t = from; t <= to; t += step) {
  await grab(page, t, 'image/jpeg', 0.3);
  await collect(t);
  process.stdout.write(`\r${t.toFixed(1)} / ${to.toFixed(1)}  overflows: ${seen.size}   `);
}
await browser.close();
console.log('\n');
if (!seen.size) {
  console.log(`OK: no text overflow in ${video} (${w}x${h})`);
  process.exit(0);
}
console.log(`${seen.size} OVERFLOW(S) in ${video} (${w}x${h}):`);
for (const { o, t } of [...seen.values()].sort((a, b) => a.t - b.t)) {
  console.log(`  ${t < 0 ? 'setup' : `${t.toFixed(1)}s`.padStart(6)}  ${o.id}  "${o.text}"  — ${o.need}`);
}
process.exit(1);
