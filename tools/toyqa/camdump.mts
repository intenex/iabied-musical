// camdump.mts <base> <out.json> <films…>: each film's camera every 0.25 s in both aspects (__toyQA.camAt), one page at a time
import { writeFileSync } from 'node:fs';
const { launch, openRenderPage } = await import((process.env.WT ?? new URL('../../out/wt-props', import.meta.url).pathname) + '/render/browser.ts');
const [base, out, ...films] = process.argv.slice(2);
const browser = await launch();
const res: Record<string, unknown> = {};
for (const v of films) {
  for (const [asp, w, h] of [['land', 640, 360], ['port', 360, 640]] as const) {
    const { page, duration } = await openRenderPage(browser, base, v, w, h, '&toyqa=1');
    const ts: number[] = [];
    for (let t = 0; t < duration - 0.05; t += 0.25) ts.push(+t.toFixed(3));
    const cams = await page.evaluate((x: number[]) => window.__toyQA!.camAt(x), ts);
    res[`${v}|${asp}`] = cams;
    await page.close();
    console.log(v, asp, cams.length);
  }
}
writeFileSync(out, JSON.stringify(res));
await browser.close();
process.exit(0);
