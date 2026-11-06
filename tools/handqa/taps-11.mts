// No. 11: every thumb contact in a window, projected: how far the tapping point and the thumb's end land from the target, per contact.
//   npx tsx tools/handqa/taps-11.mts --from 23.1 --to 24.6 --only v1 [--w 1920 --h 1080] [--base http://127.0.0.1:5420]
import { launch, openRenderPage, grab } from '../../render/browser.ts';
const A = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) A.set(process.argv[i].slice(2), process.argv[i + 1]);
const w = Number(A.get('w') ?? 1920), h = Number(A.get('h') ?? 1080);
const base = A.get('base') ?? 'http://127.0.0.1:5420';
const from = Number(A.get('from') ?? 23.1), to = Number(A.get('to') ?? 24.6);
const only = A.get('only');
const b = await launch();
const { page } = await openRenderPage(b, base, A.get('video') ?? 'mini-3d', w, h, `&thumblog=1&spp=1${only ? `&only=${only}` : ''}`);
type L = { x: number; y: number; lift: number; err: number; face: number; contact: number[]; tip: number[]; target: number[]; pxPerPt: number };
const rows: (L & { t: number })[] = [];
for (let i = Math.round(from * 30); i <= Math.round(to * 30); i++) {
  const t = i / 30;
  await page.evaluate(() => ((window as any).__thumbLog = []));
  await grab(page, t, 'image/jpeg', 0.2);
  const log: L[] = await page.evaluate(() => (window as any).__thumbLog ?? []);
  if (!log.length) continue;
  const m = log[Math.floor(log.length / 2)];
  rows.push({ ...m, t });
}
await b.close();
const d = (a: number[], c: number[]) => Math.hypot(a[0] - c[0], a[1] - c[1]);
console.log('t      ui(x,y)      lift  contact-target px (pt)   tip-target px (pt)  ik mm  facing');
for (const r of rows) {
  if (r.lift > 0.6) continue;
  const c = d(r.contact, r.target), e = d(r.tip, r.target);
  console.log(r.t.toFixed(3), `${r.x.toFixed(0)},${r.y.toFixed(0)}`.padEnd(10), r.lift.toFixed(2).padStart(5), `${c.toFixed(1)} (${(c / r.pxPerPt).toFixed(1)})`.padStart(16), `${e.toFixed(1)} (${(e / r.pxPerPt).toFixed(1)})`.padStart(20), (r.err * 1000).toFixed(1).padStart(6), r.face.toFixed(2).padStart(6));
}
