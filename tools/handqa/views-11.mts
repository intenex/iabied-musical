// No. 11: look-dev of the hand on one open page: many views and thumb targets without recompiling.
//   npx tsx tools/handqa/views-11.mts --out <dir> --base http://127.0.0.1:5431 [--w 960 --h 540] [--lit 0] --v 'tip:200,687,0 keys:310,739,0 ...'
//   Views: ?mnshot=hand-<front|keys|tip|side|back|left|close|thumb|low> in sections/intro.ts; the thumb: ?mnthumbat=x,y,lift in heroes/mn-hand.ts.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openRenderPage, grab } from '../../render/browser.ts';
const A = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) A.set(process.argv[i].slice(2), process.argv[i + 1]);
const out = A.get('out') ?? 'out/handviews';
mkdirSync(out, { recursive: true });
const w = Number(A.get('w') ?? 960), h = Number(A.get('h') ?? 540);
const lit = A.get('lit') !== '0';
const b = await launch();
const { page } = await openRenderPage(b, A.get('base') ?? 'http://127.0.0.1:5431', 'mini-3d', w, h, `${lit ? '&mnhandlit=1' : ''}&mnshot=hand-front&mnthumbat=200,687,0`);
const list = (A.get('v') ?? '').split(/\s+/).filter(Boolean);
let i = 0;
for (const a of list) {
  const [v, th] = a.split(':');
  await page.evaluate(([v, th]) => {
    const q = new URLSearchParams(location.search);
    q.set('mnshot', `hand-${v}`);
    q.set('mnthumbat', th);
    history.replaceState(null, '', `${location.pathname}?${q}`);
  }, [v, th]);
  // the render cache keys on time: a hair different each view
  const png = await grab(page, 3 + i * 0.0001);
  writeFileSync(`${out}/${String(i).padStart(2, '0')}-${v}-${th.replace(/,/g, '_')}.png`, png);
  i++;
}
await b.close();
