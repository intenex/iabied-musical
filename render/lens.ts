// Write down a shot's camera, frame by frame, so its people can be filmed from the same spot (docs/numbers.md, "Cutouts").
//   npx tsx render/lens.ts --video sixteen-3d --name sixteen-results --from 229 --to 233.2 [--looks wide,tall]
//   show/numbers/lenses/<name>-<look>.txt   one line a frame at 30 fps: frame, position (m), quaternion, fov, focus (m), aperture (m)
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openRenderPage } from './browser.ts';

const arg = (k: string, d?: string) => {
  const i = process.argv.indexOf(`--${k}`);
  const v = i > 0 ? process.argv[i + 1] : d;
  if (v === undefined) throw new Error(`--${k} is missing`);
  return v;
};
const [video, name, from, to] = [arg('video'), arg('name'), Number(arg('from')), Number(arg('to'))];
const base = arg('base', 'http://127.0.0.1:5178');
mkdirSync('show/numbers/lenses', { recursive: true });
/** a page or a browser sometimes never says it has closed: ten seconds, then on (leaving takes the browser along) */
const shut = (closing: Promise<void>) => Promise.race([closing.catch(() => {}), new Promise<void>((r) => setTimeout(r, 10_000))]);
const browser = await launch();
for (const look of arg('looks', 'wide,tall').split(',')) {
  const [w, h] = look === 'tall' ? [180, 320] : [320, 180];
  const { page } = await openRenderPage(browser, base, video, w, h, ['', 'cutouts=0', ...(arg('q', '') ? [arg('q', '')] : [])].join('&'));
  const lines: string[] = [];
  for (let f = Math.round(from * 30); f <= Math.round(to * 30); f++) {
    const [lens, err] = await page.evaluate(async (t) => {
      await window.__render(t);
      return [window.__lens!(), window.__frameError?.() ?? null] as const;
    }, f / 30);
    if (err) throw new Error(err);
    const q = Math.hypot(lens[3], lens[4], lens[5], lens[6]);
    lines.push([f, ...lens.map((v, i) => Number((i > 2 && i < 7 ? v / q : v).toFixed(6)))].join(' '));
  }
  const file = `show/numbers/lenses/${name}-${look}.txt`;
  writeFileSync(file, lines.join('\n') + '\n');
  console.log(file, lines.length, 'frames');
  await shut(page.close());
}
await shut(browser.close());
process.exit(0);
