// follow.mts <video> <base> <t0> <t1> <out.json> [fps] [q]: the follow-through bones' turns (deg) per frame (posed only),
// from character.ts &toyfollowlog; plus each actor's head position (toyposelog) for the driver's motion
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const [video, base, a, b, out, fpsS, q] = process.argv.slice(2);
const fps = Number(fpsS ?? '30');
const ts: number[] = [];
for (let f = Math.ceil(Number(a) * fps); f / fps <= Number(b) + 1e-9; f++) ts.push(+(f / fps).toFixed(5));
const browser = await launch();
const { page } = await openRenderPage(browser, base, video, 960, 540, '&toyqa=1&toyfollowlog&toyposelog' + (q ?? ''));
await page.evaluate(() => ((window as any).__toyQA.fast = true));
const rows = await page.evaluate(async (ts: number[]) => {
  const o: any[] = [];
  for (const t of ts) {
    (globalThis as any).__toyFollowLog = [];
    (globalThis as any).__toyPoseLog = [];
    (globalThis as any).__toyFollowDbg = [];
    await (window as any).__render(t);
    const r: any = { t };
    for (const x of (globalThis as any).__toyFollowLog) if (Math.abs(x.t - t) < 1e-6) r[x.id + ':' + x.name] = { deg: +x.deg.toFixed(2), ax: x.ax.map((v: number) => +v.toFixed(2)) };
    for (const x of (globalThis as any).__toyPoseLog) if (Math.abs(x.t - t) < 1e-6) r[x.id + ':head'] = x.j?.head ?? null;
    for (const x of (globalThis as any).__toyFollowDbg ?? []) if (Math.abs(x.t - t) < 1e-6) r['dbg:' + x.id + ':' + x.name] = x;
    o.push(r);
  }
  return o;
}, ts);
await browser.close();
const fs = await import('node:fs');
fs.writeFileSync(out, JSON.stringify(rows));
console.log(rows.length, 'frames', Object.keys(rows[Math.floor(rows.length / 2)] ?? {}).join(' '));
