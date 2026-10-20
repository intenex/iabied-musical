// eyes.mts <video> <t0> <t1> <port> <out.json> [who,...]: per output frame (30 fps), each actor's gaze in the world (the
// face's look point from the eye) and the eye's turn in the head (vs the head's forward), from ?toyposelog; prints, per
// actor, the gaze shifts (runs of frames turning past SHIFT deg/frame), shifts per second, the shifts per shot, and the
// jitter: the frames between shifts whose gaze or eye-in-head angle reverses direction by more than TWITCH deg
// (a frame-to-frame wobble), and the RMS of the second difference there (deg)
// Run from a worktree: npx tsx tools/toyact/eyes.mts book-16 28 35 5211 out.json
import { writeFileSync } from 'node:fs';
const R = process.cwd();
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const { loadScene } = await import(R + '/tools/toycast/scene.mts');
const [video, a, b, port, outp, whoArg] = process.argv.slice(2);
const FPS = 30, SHIFT = 1.0, TWITCH = 0.12;
const ts: number[] = [];
for (let f = Math.round(Number(a) * FPS); f <= Math.round(Number(b) * FPS); f++) ts.push(+(f / FPS).toFixed(5));
const scene = loadScene(video.replace('book-', '')) as any;
const browser = await launch();
const { page } = await openRenderPage(browser, `http://127.0.0.1:${port}`, video, 640, 360, '&toyqa=1&toyposelog');
await page.evaluate(() => ((window as any).__toyQA.fast = true));
const rows: any[] = await page.evaluate(async (ts: number[]) => {
  const o: any[] = [];
  for (const t of ts) {
    (globalThis as any).__toyPoseLog = [];
    await (window as any).__render(t);
    const by: Record<string, any> = {};
    for (const r of (globalThis as any).__toyPoseLog) if (Math.abs(r.t - t) < 1e-6) by[r.id] = { look: r.look, fw: r.fw, hw: r.hw, hf: r.hf };
    o.push({ t, by });
  }
  return o;
}, ts);
await browser.close();
const norm = (v: number[]) => { const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };
const sub = (p: number[], q: number[]) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const cross = (p: number[], q: number[]) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const deg = (r: number) => (r * 180) / Math.PI;
const ids = new Set<string>();
for (const r of rows) for (const k of Object.keys(r.by)) ids.add(k);
const want = whoArg ? new Set(whoArg.split(',')) : null;
const report: any = { video, a: Number(a), b: Number(b), port, actors: {} };
for (const id of ids) {
  if (want && !want.has(id)) continue;
  const S: { t: number; gy: number; gp: number; ey: number; ep: number; shot: string }[] = [];
  for (const r of rows) {
    const x = r.by[id];
    if (!x || !x.look) continue;
    const g = norm(sub(x.look, x.fw));
    const hf = norm(x.hf);
    const left = norm(cross([0, 1, 0], hf));
    const up = cross(hf, left);
    const sh = scene.director.shot(r.t);
    S.push({ t: r.t, gy: deg(Math.atan2(g[0], g[2])), gp: deg(Math.asin(Math.max(-1, Math.min(1, g[1])))), ey: deg(Math.asin(Math.max(-1, Math.min(1, dot(g, left))))), ep: deg(Math.asin(Math.max(-1, Math.min(1, dot(g, up))))), shot: `${sh.kind}:${sh.subject ?? ''}@${sh.t0.toFixed(2)}` });
  }
  if (S.length < 3) continue;
  const wrap = (d: number) => ((d + 540) % 360) - 180;
  const w: number[] = [0];
  for (let i = 1; i < S.length; i++) w.push(Math.hypot(wrap(S[i].gy - S[i - 1].gy) * Math.cos((S[i].gp * Math.PI) / 180), S[i].gp - S[i - 1].gp));
  // shifts: runs of frames over SHIFT deg/frame
  const shifts: { t0: number; t1: number; amp: number; peak: number; shot: string }[] = [];
  const inShift = new Array(S.length).fill(false);
  for (let i = 1; i < S.length; i++) {
    if (w[i] <= SHIFT) continue;
    let j = i;
    while (j + 1 < S.length && w[j + 1] > SHIFT) j++;
    const amp = Math.hypot(wrap(S[j].gy - S[i - 1].gy), S[j].gp - S[i - 1].gp);
    let peak = 0;
    for (let k = i; k <= j; k++) { peak = Math.max(peak, w[k]); inShift[k] = true; }
    inShift[i - 1] = true;
    if (j + 1 < S.length) inShift[j + 1] = true;
    shifts.push({ t0: S[i - 1].t, t1: S[j].t, amp: +amp.toFixed(2), peak: +peak.toFixed(2), shot: S[i].shot });
    i = j;
  }
  // jitter between shifts: direction reversals of the gaze and of the eye in the head, frame to frame
  const twitch = (key: 'gy' | 'gp' | 'ey' | 'ep') => {
    let rev = 0, n = 0, ss = 0;
    for (let i = 2; i < S.length; i++) {
      if (inShift[i] || inShift[i - 1] || inShift[i - 2]) continue;
      const d1 = key === 'gy' ? wrap(S[i - 1][key] - S[i - 2][key]) : S[i - 1][key] - S[i - 2][key];
      const d2 = key === 'gy' ? wrap(S[i][key] - S[i - 1][key]) : S[i][key] - S[i - 1][key];
      n++;
      ss += (d2 - d1) ** 2;
      if (Math.sign(d1) !== Math.sign(d2) && Math.min(Math.abs(d1), Math.abs(d2)) > TWITCH) rev++;
    }
    return { rev, n, rms2: +Math.sqrt(ss / Math.max(1, n)).toFixed(3) };
  };
  const dur = S[S.length - 1].t - S[0].t;
  const perShot: Record<string, number> = {};
  for (const s of shifts) perShot[s.shot] = (perShot[s.shot] ?? 0) + 1;
  const big = shifts.filter((s) => s.amp >= 4).length;
  const small = shifts.length - big;
  const J = { gy: twitch('gy'), gp: twitch('gp'), ey: twitch('ey'), ep: twitch('ep') };
  report.actors[id] = { dur, shifts, perShot, J, frames: S };
  console.log(`${video} ${id} ${a}-${b}: shifts ${shifts.length} (${(shifts.length / dur).toFixed(2)}/s; small<4deg ${small}, big ${big}), mean amp ${(shifts.reduce((s, x) => s + x.amp, 0) / Math.max(1, shifts.length)).toFixed(1)} deg; twitch frames gaze ${J.gy.rev + J.gp.rev}, eye-in-head ${J.ey.rev + J.ep.rev} of ${J.gy.n}; rms d2 gaze ${J.gy.rms2}/${J.gp.rms2} eye ${J.ey.rms2}/${J.ep.rms2} deg`);
  console.log('   per shot: ' + Object.entries(perShot).map(([k, v]) => `${k} ${v}`).join(', '));
  console.log('   shifts: ' + shifts.map((s) => `${s.t0.toFixed(2)}(${s.amp})`).join(' '));
}
writeFileSync(outp, JSON.stringify(report));
