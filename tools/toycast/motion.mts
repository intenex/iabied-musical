// motion.mts <video> <who> <base> <t0> <t1> <out.json> [fps]: an actor's joints per frame (posed, no render)
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const [video, who, base, a, b, out, fpsS] = process.argv.slice(2);
const fps = Number(fpsS ?? '30');
const ts: number[] = [];
for (let f = Math.ceil(Number(a) * fps); f / fps <= Number(b) + 1e-9; f++) ts.push(+(f / fps).toFixed(5));
const browser = await launch();
const { page } = await openRenderPage(browser, base, video, 960, 540, '&toyqa=1&toyposelog');
await page.evaluate(() => (window.__toyQA!.fast = true));
const rows = await page.evaluate(async ([ts, who]: any) => {
  const o: any[] = [];
  for (const t of ts as number[]) {
    (globalThis as any).__toyPoseLog = [];
    await window.__render(t);
    let last: any = null;
    for (const r of (globalThis as any).__toyPoseLog) if (Math.abs(r.t - t) < 1e-6 && r.id === who) last = r;
    if (last) o.push({ t, j: last.j, fw: last.fw, hw: last.hw, look: last.look, lean: last.lean });
  }
  return o;
}, [ts, who] as const);
await browser.close();
const fs = await import('node:fs');
fs.writeFileSync(out, JSON.stringify(rows));
console.log(rows.length, 'frames');
