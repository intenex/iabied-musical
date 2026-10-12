// head/face/look per time: npx tsx face.mts book-13 FELIX 61.30 61.37 0.004 [base]
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const [video, who, a, b, st, base] = process.argv.slice(2);
const ts: number[] = [];
for (let t = Number(a); t <= Number(b) + 1e-9; t += Number(st)) ts.push(+t.toFixed(5));
const browser = await launch();
const { page } = await openRenderPage(browser, base ?? 'http://127.0.0.1:5178', video, process.env.P ? 540 : 960, process.env.P ? 960 : 540, '&toyqa=1&toyposelog');
await page.evaluate(() => (window.__toyQA!.fast = true));
const rows: any[] = await page.evaluate(async ([ts, who]: any) => {
  const out: any[] = [];
  for (const t of ts as number[]) {
    (globalThis as any).__toyPoseLog = [];
    await window.__render(t);
    let last: any = null;
    for (const r of (globalThis as any).__toyPoseLog) if (Math.abs(r.t - t) < 1e-6 && r.id === who) last = r;
    if (last) out.push({ t, hw: last.hw, fw: last.fw, look: last.look, head: last.j.head, neck: last.j.neck, chest: last.j.chest, lean: last.lean, hR: last.j.handR, hL: last.j.handL });
  }
  return out;
}, [ts, who] as const);
await browser.close();
let prev: any = null;
const f3 = (v: number[]) => v.map((x) => x.toFixed(3)).join(',');
for (const r of rows) {
  const d = prev ? Math.hypot(r.fw[0] - prev.fw[0], r.fw[1] - prev.fw[1], r.fw[2] - prev.fw[2]) * 100 : 0;
  const dh = prev ? Math.hypot(r.head[0] - prev.head[0], r.head[1] - prev.head[1], r.head[2] - prev.head[2]) * 100 : 0;
  console.log(r.t.toFixed(4), 'face', f3(r.fw), 'dFace', d.toFixed(2), 'dHead', dh.toFixed(2), 'hR', f3(r.hR), 'hL', f3(r.hL), 'lean', r.lean, 'look', r.look ? r.look.join(',') : '-');
  prev = r;
}
