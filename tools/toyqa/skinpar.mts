// SKIN PARITY: the family's lit cheeks (June, Felix and Ada read the same warm brown in any light, lit cheeks within 10%).
//   npx tsx tools/toyqa/skinpar.mts <video> <t,t,...> <out> [--base http://127.0.0.1:5178] [--w 1280 --h 720] [--q '&toysamples=4']
// At each time: the shot as it renders (PNG) and every actor's cheeks, nose and face height on the frame (window.__toyQA.cheeks,
// &toyqa=1), into <out>/cheeks.json; then python3.11 -I tools/toyqa/skinpar.py <out> samples each lit cheek and tables them.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('../..', import.meta.url));
const { launch, openRenderPage, grab } = await import(join(R, 'render/browser.ts'));
const argv = process.argv.slice(2);
const [video, tsArg, out] = argv;
const opt = (k: string, d: string) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const base = opt('base', 'http://127.0.0.1:5178');
const w = Number(opt('w', '1280')), h = Number(opt('h', '720'));
const q = opt('q', '&toysamples=4');
mkdirSync(out, { recursive: true });
const browser = await launch();
const { page } = await openRenderPage(browser, base, video, w, h, `&toyqa=1${q}`);
const rows: unknown[] = [];
for (const t of tsArg.split(',').map(Number)) {
  const c = await page.evaluate((t: number) => (window as any).__toyQA.cheeks(t), t);
  await page.evaluate(() => ((window as any).__toyQA.fast = false));
  const png = await grab(page, t, 'image/png');
  const f = `${video}_${t.toFixed(3)}_${w}x${h}.png`;
  writeFileSync(join(out, f), png);
  rows.push({ video, t, file: f, w, h, ...c });
  process.stdout.write(`  ${t}\r`);
}
writeFileSync(join(out, `cheeks-${video}-${w}x${h}.json`), JSON.stringify(rows, null, 1));
await browser.close();
console.log(`\n${rows.length} frames -> ${out}`);
process.exit(0);
