// The face's channels as played in a scene (the browser; face.ts `&toyfacelog`), per frame over a span:
//   npx tsx tools/toyface/chlog.mts --base http://127.0.0.1:5191 --video book-19 --who june --from 50.2 --to 51.4 [--step 0.0417] [--only jawOpen,cheekRaiseL,...]
// Prints each frame's channels over 0.02 (clamped, as the face plays them), the blink, lids and squint inputs.
// pixar-face, run 5.
import { launch, openRenderPage } from '../../render/browser.ts';

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i].replace(/^--/, ''), process.argv[i + 1]);
const base = args.get('base') ?? 'http://127.0.0.1:5191';
const video = args.get('video') ?? 'book-19';
const who = args.get('who') ?? 'june';
const a = Number(args.get('from') ?? 0), b = Number(args.get('to') ?? a + 1), st = Number(args.get('step') ?? 1 / 24);
const only = args.get('only')?.split(',');
const browser = await launch();
const { page } = await openRenderPage(browser, base, video, 320, 180, '&toyfacelog');
for (let t = a; t <= b + 1e-9; t += st) {
  const r = (await page.evaluate(async (tt) => {
    await window.__render(tt);
    return (globalThis as unknown as { __toyFaceLog?: Record<string, unknown> }).__toyFaceLog ?? {};
  }, t)) as Record<string, { ch: Record<string, number>; blink: number; lids: number; squint: number }>;
  const f = r[who];
  if (!f) {
    console.log(t.toFixed(3), '(not posed)');
    continue;
  }
  const ch = Object.entries(f.ch).filter(([k, v]) => (only ? only.includes(k) : Math.abs(v) > 0.02)).map(([k, v]) => `${k}:${v.toFixed(2)}`).join(' ');
  console.log(t.toFixed(3), `blink:${f.blink.toFixed(2)} lids:${f.lids.toFixed(2)} squint:${f.squint.toFixed(2)} |`, ch);
}
await browser.close();
