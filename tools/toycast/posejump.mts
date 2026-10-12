// pose continuity probe: npx tsx posejump.mts book-13 1.8 3.4 [--step 0.002 | --sub] [--port] [--lim 2.5] [--who JUNE] [--dump]
// poses the scene (no rendering) at a fine time grid, or at the renderer's own sub-frame times (--sub: 4 per frame,
// 180° shutter at 30 fps), and prints every joint whose speed between neighbouring samples passes --lim m/s
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const a = process.argv.slice(2);
const video = a[0], from = Number(a[1]), to = Number(a[2]);
const opt = (k: string, d?: string) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const has = (k: string) => a.includes('--' + k);
const step = Number(opt('step', '0.002'));
const lim = Number(opt('lim', '2.5'));
const who = opt('who');
const P = has('port');
const ts: number[] = [];
if (has('sub')) {
  for (let f = Math.ceil(from * 30); f / 30 <= to + 1e-9; f++) for (let k = 0; k < 4; k++) ts.push(f / 30 + ((k + 0.5) / 4 - 0.5) * (0.5 / 30));
} else for (let t = from; t <= to + 1e-9; t += step) ts.push(+t.toFixed(5));
const browser = await launch();
const { page } = await openRenderPage(browser, opt('base', 'http://127.0.0.1:5178')!, video, P ? 540 : 960, P ? 960 : 540, '&toyqa=1&toyposelog' + (opt('q', '') ?? ''));
await page.evaluate(() => (window.__toyQA!.fast = true));
const rows: { t: number; id: string; j: Record<string, number[]>; stages: [string, number[], number[], number[]][] }[] = await page.evaluate(async (ts: any) => {
  const out: any[] = [];
  for (const t of ts) {
    (globalThis as any).__toyPoseLog = [];
    await window.__render(t);
    const log = (globalThis as any).__toyPoseLog as any[];
    const last = new Map<string, any>();
    for (const r of log) if (Math.abs(r.t - t) < 1e-6) last.set(r.id, r);
    for (const r of last.values()) out.push(r);
  }
  return out;
}, ts);
await browser.close();
const by = new Map<string, typeof rows>();
for (const r of rows) { if (who && r.id !== who) continue; (by.get(r.id) ?? by.set(r.id, []).get(r.id)!).push(r); }
const J = ['head', 'hips', 'chest', 'handL', 'handR', 'footL', 'footR', 'foreL', 'foreR', 'shinL', 'shinR'];
let n = 0;
for (const [id, list] of by) {
  for (let i = 1; i < list.length; i++) {
    const p = list[i - 1], q = list[i];
    const dt = q.t - p.t;
    if (dt <= 0) continue;
    const bad: string[] = [];
    for (const k of J) {
      const d = Math.hypot(q.j[k][0] - p.j[k][0], q.j[k][1] - p.j[k][1], q.j[k][2] - p.j[k][2]);
      const v = d / dt;
      if (v > lim) bad.push(`${k} ${(d * 100).toFixed(1)}cm ${v.toFixed(1)}m/s`);
    }
    if (bad.length) {
      n++;
      console.log(`${id} ${p.t.toFixed(4)}→${q.t.toFixed(4)}: ${bad.join(', ')}`);
      if (has('stages') && p.stages?.length === q.stages?.length) {
        const d3 = (x: number[], y: number[]) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
        console.log('   ' + q.stages.map((st, i) => `${st[0]} L${(d3(st[1], p.stages[i][1]) * 100).toFixed(1)} R${(d3(st[2], p.stages[i][2]) * 100).toFixed(1)} P${(d3(st[3], p.stages[i][3]) * 100).toFixed(1)}`).join(' | '));
      }
    }
  }
  if (has('rel')) {
    // a step its neighbours don't carry: over 0.8 cm and over 2.5x the larger neighbouring step
    const D = (p: any, q: any, k: string) => Math.hypot(q.j[k][0] - p.j[k][0], q.j[k][1] - p.j[k][1], q.j[k][2] - p.j[k][2]);
    for (let i = 2; i < list.length - 1; i++) {
      const bad: string[] = [];
      for (const k of J) {
        const d = D(list[i - 1], list[i], k), a = D(list[i - 2], list[i - 1], k), b = D(list[i], list[i + 1], k);
        if (d > 0.008 && d > 2.5 * Math.max(a, b)) bad.push(`${k} ${(d * 100).toFixed(1)}cm (nb ${(a * 100).toFixed(1)}/${(b * 100).toFixed(1)})`);
      }
      if (bad.length) {
        console.log('REL', id, list[i - 1].t.toFixed(4), '->', list[i].t.toFixed(4), bad.join(', '));
        const p = list[i - 1] as any, q = list[i] as any;
        if (has('stages') && p.stages?.length === q.stages?.length) {
          const d3 = (x: number[], y: number[]) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
          console.log('   ' + q.stages.map((st: any, k: number) => `${st[0]} L${(d3(st[1], p.stages[k][1]) * 100).toFixed(1)} R${(d3(st[2], p.stages[k][2]) * 100).toFixed(1)}`).join(' | '));
        }
      }
    }
  }
  if (has('legs')) for (const r of list) {
    const d = (a: string, b: string) => Math.hypot(r.j[a][0] - r.j[b][0], r.j[a][1] - r.j[b][1], r.j[a][2] - r.j[b][2]);
    console.log(id, r.t.toFixed(4), 'L', d('thighL', 'shinL').toFixed(4), d('shinL', 'footL').toFixed(4), d('thighL', 'footL').toFixed(4), 'R', d('thighR', 'shinR').toFixed(4), d('shinR', 'footR').toFixed(4), d('thighR', 'footR').toFixed(4), 'kneeL', r.j.shinL.join(','), 'ankL', r.j.footL.join(','));
  }
  if (has('arms')) for (const r of list) {
    const d = (a: string, b: string) => Math.hypot(r.j[a][0] - r.j[b][0], r.j[a][1] - r.j[b][1], r.j[a][2] - r.j[b][2]);
    console.log(id, r.t.toFixed(4), 'L ext', (d('upperL', 'handL') / (d('upperL', 'foreL') + d('foreL', 'handL'))).toFixed(4), 'elbow', r.j.foreL.join(','), 'R ext', (d('upperR', 'handR') / (d('upperR', 'foreR') + d('foreR', 'handR'))).toFixed(4), 'elbow', r.j.foreR.join(','));
  }
  if (has('face')) for (let i = 1; i < list.length; i++) {
    const p = list[i - 1] as any, q = list[i] as any;
    const v = Math.hypot(q.fw[0] - p.fw[0], q.fw[1] - p.fw[1], q.fw[2] - p.fw[2]) / (q.t - p.t), vh = Math.hypot(q.hw[0] - p.hw[0], q.hw[1] - p.hw[1], q.hw[2] - p.hw[2]) / (q.t - p.t);
    const yawOf = (r: any) => Math.atan2(-(r.j.thighL[2] - r.j.thighR[2]), r.j.thighL[0] - r.j.thighR[0]);
    const hy = (r: any) => Math.atan2(r.fw[0] - r.hw[0], r.fw[2] - r.hw[2]);
    let dy = yawOf(q) - yawOf(p); dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    let dh = hy(q) - hy(p); dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    console.log(id, q.t.toFixed(4), 'face m/s', v.toFixed(2), 'head m/s', vh.toFixed(2), 'hips yaw/s', (dy / (q.t - p.t)).toFixed(2), 'face yaw/s', (dh / (q.t - p.t)).toFixed(2), 'look', q.look?.join(','));
  }
  if (has('dump')) for (const r of list) console.log(id, r.t.toFixed(4), 'head', r.j.head.join(','), 'hips', r.j.hips.join(','), 'footL', r.j.footL.join(','), 'footR', r.j.footR.join(','));
}
console.log(`${n} jumps over ${lim} m/s in ${ts.length} samples`);
