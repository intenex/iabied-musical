// camcmp.mts <video> <baseA> <baseB> [step]: camera poses (both aspects) and posed joints, A against B, over the film
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const [video, A, B, stepS] = process.argv.slice(2);
const step = Number(stepS ?? '0.25');
const browser = await launch();
const grab = async (base: string, w: number, h: number) => {
  const { page } = await openRenderPage(browser, base, video, w, h, '&toyqa=1&toyposelog');
  const dur: number = await page.evaluate(() => (window as any).__toyQA.info && (window as any).__duration ? (window as any).__duration : 0);
  const out: any = await page.evaluate(async (step: any) => {
    const api = (window as any).__toyQA;
    const D = (window as any).__videoDuration ?? 0;
    const ts: number[] = [];
    const end = D || 70;
    for (let t = 0; t < end; t += step) ts.push(+t.toFixed(3));
    const cams = await api.camAt(ts);
    // joints at a few times
    const joints: any[] = [];
    for (const t of ts.filter((_, i) => i % 8 === 0)) {
      (globalThis as any).__toyPoseLog = [];
      await (window as any).__render(t);
      const L = (globalThis as any).__toyPoseLog.filter((r: any) => Math.abs(r.t - t) < 1e-6);
      joints.push({ t, j: L.map((r: any) => [r.id, r.j]) });
    }
    return { cams, joints };
  }, step);
  await page.close();
  void dur;
  return out;
};
const res: any = {};
for (const [tag, w, h] of [['land', 960, 540], ['port', 540, 960]] as const) {
  const a = await grab(A, w, h), b = await grab(B, w, h);
  let dp = 0, dq = 0, df = 0, at = -1, shots = 0;
  for (let i = 0; i < Math.min(a.cams.length, b.cams.length); i++) {
    const x = a.cams[i], y = b.cams[i];
    const p = Math.hypot(x.pos[0] - y.pos[0], x.pos[1] - y.pos[1], x.pos[2] - y.pos[2]);
    const q = Math.abs(x.quat[0] * y.quat[0] + x.quat[1] * y.quat[1] + x.quat[2] * y.quat[2] + x.quat[3] * y.quat[3]);
    const ang = 2 * Math.acos(Math.min(1, q));
    if (x.shot !== y.shot) shots++;
    if (process.env.VERB && (p > 0.01 || 2 * Math.acos(Math.min(1, q)) > 0.005)) console.error(tag, x.t, x.shot, y.shot, p.toFixed(3), (2 * Math.acos(Math.min(1, q))).toFixed(4), (x.fov - y.fov).toFixed(3));
    if (p > dp) { dp = p; at = x.t; }
    dq = Math.max(dq, ang); df = Math.max(df, Math.abs(x.fov - y.fov));
  }
  let dj = 0;
  for (let i = 0; i < Math.min(a.joints.length, b.joints.length); i++) {
    const ja = a.joints[i].j, jb = b.joints[i].j;
    for (let k = 0; k < Math.min(ja.length, jb.length); k++) for (const n of Object.keys(ja[k][1])) {
      const u = ja[k][1][n], v = jb[k][1][n];
      dj = Math.max(dj, Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]));
    }
  }
  res[tag] = { n: a.cams.length, camPos: +dp.toFixed(5), at, camAng: +dq.toFixed(5), fov: +df.toFixed(4), shotDiffs: shots, joints: +dj.toFixed(5) };
}
await browser.close();
console.log(video, JSON.stringify(res));
