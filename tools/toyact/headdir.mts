// headdir.mts <video> <who> <t0> <t1> <step> [port]: the posed head's facing (yaw from +z about up, pitch + down, deg), its
// angle to the look point, and the FacePose head additions (yaw/pitch/roll rad)
const R = process.cwd();
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const [video, who, a, b, stepS, port] = process.argv.slice(2);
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
    if (last) o.push({ t, hf: last.hf, fh: last.fh, look: last.look, hw: last.hw, lean: last.lean });
  }
  return o;
}, [ts, who]);
await browser.close();
const d = (x: number) => (x * 180 / Math.PI).toFixed(1).padStart(6);
for (const r of rows) {
  const [x, y, z] = r.hf;
  const yaw = Math.atan2(x, z), pitch = -Math.asin(y);
  let lk = '';
  if (r.look) { const v = [r.look[0] - r.hw[0], r.look[1] - r.hw[1], r.look[2] - r.hw[2]]; lk = ` look yaw ${d(Math.atan2(v[0], v[2]))} pitch ${d(-Math.atan2(v[1], Math.hypot(v[0], v[2])))}`; }
  const fh = r.fh ?? {};
  console.log(r.t.toFixed(3), 'lean', r.lean.toFixed(3), 'head yaw', d(yaw), 'pitch', d(pitch), lk, ' add', ['yaw', 'pitch', 'roll'].map((k) => (fh[k] ?? 0).toFixed(3)).join(' '));
}
