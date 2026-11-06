// No. 11: the exact time ranges in which the hand is on screen's scene graph (it draws), stepping the film: what a change to the hand re-renders.
//   npx tsx tools/handqa/handshots-11.mts --base http://127.0.0.1:5431 [--from 0 --to 212 --fps 10] [--w 480 --h 270]
import { launch, openRenderPage, grab } from '../../render/browser.ts';
const A = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) A.set(process.argv[i].slice(2), process.argv[i + 1]);
const from = Number(A.get('from') ?? 0), to = Number(A.get('to') ?? 212), fps = Number(A.get('fps') ?? 10);
const b = await launch();
const { page } = await openRenderPage(b, A.get('base') ?? 'http://127.0.0.1:5431', 'mini-3d', Number(A.get('w') ?? 480), Number(A.get('h') ?? 270), '&thumblog=1&spp=1');
const ranges: [number, number][] = [];
let on = false, start = 0, last = 0;
for (let i = Math.round(from * fps); i <= Math.round(to * fps); i++) {
  const t = i / fps;
  await page.evaluate(() => ((window as any).__thumbLog = []));
  await grab(page, t, 'image/jpeg', 0.2);
  const n: number = await page.evaluate(() => (window as any).__thumbLog?.length ?? 0);
  if (n && !on) { on = true; start = t; }
  if (!n && on) { on = false; ranges.push([start, last]); }
  last = t;
}
if (on) ranges.push([start, last]);
await b.close();
console.log(ranges.map(([a, z]) => `${a.toFixed(1)}-${z.toFixed(1)}`).join(', '));
