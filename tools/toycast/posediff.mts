// posediff.mts <video> <baseA> <baseB> [step]: every actor's posed joints (no render: fast mode) A against B over the film;
// prints the largest joint difference and the stretches over 5 mm
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const [video, A, B, stepS] = process.argv.slice(2);
const step = Number(stepS ?? '0.1');
const browser = await launch();
const grab = async (base: string) => {
  const { page, duration } = await openRenderPage(browser, base, video, 540, 960, '&toyqa=1&toyposelog');
  await page.evaluate(() => (window.__toyQA!.fast = true));
  const ts: number[] = [];
  for (let t = 0; t < duration - 0.02; t += step) ts.push(+t.toFixed(3));
  const out = await page.evaluate(async (ts: any) => {
    const o: any[] = [];
    for (const t of ts) {
      (globalThis as any).__toyPoseLog = [];
      await window.__render(t);
      const m = new Map<string, any>();
      for (const r of (globalThis as any).__toyPoseLog) if (Math.abs(r.t - t) < 1e-6) m.set(r.id, r.j);
      o.push({ t, j: [...m] });
    }
    return o;
  }, ts);
  await page.close();
  return out;
};
const a = await grab(A), b = await grab(B);
let worst = 0, at = -1, who = '';
const runs: string[] = [];
let run: { t0: number; t1: number; d: number; id: string } | null = null;
for (let i = 0; i < Math.min(a.length, b.length); i++) {
  let d = 0, id = '';
  const mb = new Map(b[i].j as [string, any][]);
  for (const [k, ja] of a[i].j as [string, any][]) {
    const jb = mb.get(k);
    if (!jb) continue;
    for (const n of Object.keys(ja)) {
      const u = ja[n], v = jb[n];
      const e = Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]);
      if (e > d) { d = e; id = k + '.' + n; }
    }
  }
  if (d > worst) { worst = d; at = a[i].t; who = id; }
  if (d > 0.005) { if (run && a[i].t - run.t1 < step * 1.5) { run.t1 = a[i].t; if (d > run.d) { run.d = d; run.id = id; } } else { if (run) runs.push(`${run.t0}-${run.t1} ${(run.d * 100).toFixed(1)}cm ${run.id}`); run = { t0: a[i].t, t1: a[i].t, d, id }; } }
}
if (run) runs.push(`${run.t0}-${run.t1} ${(run.d * 100).toFixed(1)}cm ${run.id}`);
await browser.close();
console.log(video, 'max', (worst * 100).toFixed(2), 'cm at', at, who, '|', runs.join('; ') || 'none over 5 mm');
