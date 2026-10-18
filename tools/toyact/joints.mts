// joints.mts <video> <who> <t0> <t1> <step> [port] [bones,comma]: an actor's posed joints (world) per time, plus lean and the head
const R = process.cwd();
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const [video, who, a, b, stepS, port, bonesS] = process.argv.slice(2);
const bones = (bonesS ?? 'hips,head,handL,handR').split(',');
const ts: number[] = [];
for (let t = Number(a); t <= Number(b) + 1e-9; t += Number(stepS)) ts.push(+t.toFixed(5));
const browser = await launch();
const { page } = await openRenderPage(browser, `http://127.0.0.1:${port ?? 5178}`, video, 960, 540, '&toyqa=1&toyposelog');
await page.evaluate(() => (window.__toyQA!.fast = true));
const rows = await page.evaluate(async ([ts, who]: any) => {
  const o: any[] = [];
  for (const t of ts as number[]) {
    (globalThis as any).__toyPoseLog = [];
    await window.__render(t);
    let last: any = null;
    for (const r of (globalThis as any).__toyPoseLog) if (Math.abs(r.t - t) < 1e-6 && r.id === who) last = r;
    if (last) o.push({ t, j: last.j, lean: last.lean, hw: last.hw, fw: last.fw, look: last.look });
  }
  return o;
}, [ts, who]);
await browser.close();
const f = (v: number[]) => v.map((x) => x.toFixed(3).padStart(7)).join('');
console.log('t       lean  ' + bones.map((b) => b.padEnd(21)).join(' '));
for (const r of rows) console.log(r.t.toFixed(3), r.lean.toFixed(3).padStart(6), bones.map((b) => f(r.j[b])).join(' |'), " look", r.look ? f(r.look) : "-", " hw", f(r.hw), " fw", f(r.fw));
