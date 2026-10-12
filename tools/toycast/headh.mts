// headh.mts <video> <who> <base> t...: the posed head joint (y) at given times (fast, no render)
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const [video, who, base, ...ts] = process.argv.slice(2);
const browser = await launch();
const { page } = await openRenderPage(browser, base, video, 960, 540, '&toyqa=1&toyposelog');
await page.evaluate(() => (window.__toyQA!.fast = true));
const out = await page.evaluate(async ([ts, who]: any) => {
  const o: string[] = [];
  for (const t of (ts as string[]).map(Number)) {
    (globalThis as any).__toyPoseLog = [];
    await window.__render(t);
    const r = (globalThis as any).__toyPoseLog.filter((x: any) => x.id === who && Math.abs(x.t - t) < 1e-6).pop();
    o.push(r ? `${t} head ${r.j.head.map((v: number) => v.toFixed(3))} hips ${r.j.hips.map((v: number) => v.toFixed(3))}` : `${t} -`);
  }
  return o;
}, [ts, who] as const);
await browser.close();
console.log(out.join('\n'));
