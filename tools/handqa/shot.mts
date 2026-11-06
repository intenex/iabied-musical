// Screenshot the hand lab: npx tsx tools/handqa/shot.mts --out <file.png> [--q 'kind=real&view=back&pose=rest'] [--base http://127.0.0.1:5420] [--w 960 --h 540]
import { writeFileSync } from 'node:fs';
import { launch } from '../../render/browser.ts';
const A = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) A.set(process.argv[i].slice(2), process.argv[i + 1]);
const base = A.get('base') ?? 'http://127.0.0.1:5420';
const w = Number(A.get('w') ?? 960), h = Number(A.get('h') ?? 540);
const shots = (A.get('q') ?? 'kind=real').split(',');
const out = A.get('out') ?? 'lab';
const b = await launch();
const page = await b.newPage({ viewport: { width: w, height: h } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text().slice(0, 600)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
let i = 0;
for (const s of shots) {
  await page.goto(`${base}/tools/handqa/lab.html?w=${w}&h=${h}&${s}`);
  await page.waitForFunction(() => (window as any).__ready, null, { timeout: 90000 });
  console.log(s, await page.evaluate(() => (window as any).__ready));
  const f = shots.length > 1 ? `${out}-${i}.png` : `${out}.png`;
  const data = await page.evaluate(() => (document.querySelector('canvas') as HTMLCanvasElement).toDataURL('image/png'));
  writeFileSync(f, Buffer.from(data.split(',')[1], 'base64'));
  i++;
}
await b.close();
