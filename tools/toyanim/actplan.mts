// The acting's whole plan per cast member (acting.ts actorPlanOf), from a vite dev server (the page imports the modules by
// path), for comparing what a switch changes (anim-r1, 2026-10-30; tools/toyanim/actdiff.py):
//   npx tsx tools/toyanim/actplan.mts <base> <out.json> [--q '&toyoff=x'] <film> [<film>...]
import { writeFileSync } from 'node:fs';
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const a = process.argv.slice(2);
const qi = a.indexOf('--q');
const q = qi < 0 ? '' : a[qi + 1];
const rest = a.filter((_, i) => qi < 0 || (i !== qi && i !== qi + 1));
const [base, out, ...films] = rest;
const browser = await launch();
const res: Record<string, unknown> = {};
for (const film of films) {
  const { page } = await openRenderPage(browser, base, film, 320, 180, '&toyqa=1' + q);
  res[film] = await page.evaluate(async (film: string) => {
    // (the page's own modules, by their paths on the dev server; not literals, so tsc leaves them alone)
    const P = ['/src/show/stage/scene-video.ts', '/src/cinema/look/toy/acting.ts'];
    const sv = await import(P[0]);
    const ac = await import(P[1]);
    const sc = await sv.loadScene(film);
    const o: Record<string, unknown> = {};
    for (const id of sc.cast) o[id] = ac.actorPlanOf(sc, id);
    return JSON.parse(JSON.stringify(o));
  }, film);
  await page.close();
  console.log(film, 'ok');
}
await browser.close();
writeFileSync(out, JSON.stringify({ q, plans: res }));
