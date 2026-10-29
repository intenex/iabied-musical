// The body's motion as played, per frame (posed fast, no render), for the animation pass (anim-r1, 2026-10-30):
//   npx tsx tools/toyanim/animprobe.mts <video> <base> <t0> <t1> <out.json> [--fps 30] [--q '&toyoff=x'] [--port] [--face]
// Each frame: the shot's camera (position, quaternion, fov, aspect, kind|subject); per actor every joint (world, m), the head's
// world point and facing, the face point, the spine's lean/sway/twist, the pelvis and yaw; the follow-through bones' turns
// (deg, character.ts &toyfollowlog) and with --face each face's channels (face.ts &toyfacelog). <t1> may be 'end'.
// The flesh's raw lag (character.ts fleshLag, mm, head space y; face.ts FLESH_LAG's input) is in fol as <id>:fleshLagY.
// Read by tools/toyanim/*.py (holds, walk, sit, follow).
import { writeFileSync } from 'node:fs';
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const a = process.argv.slice(2);
const [video, base, t0s, t1s, out] = a;
const opt = (k: string, d?: string) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const has = (k: string) => a.includes('--' + k);
const fps = Number(opt('fps', '30'));
const P = has('port');
const browser = await launch();
const extra = '&toyqa=1&toyposelog&toyfollowlog' + (has('face') ? '&toyfacelog' : '') + (opt('q', '') ?? '');
const { page, duration } = await openRenderPage(browser, base, video, P ? 540 : 960, P ? 960 : 540, extra);
await page.evaluate(() => (window.__toyQA!.fast = true));
const t1 = t1s === 'end' ? duration - 0.04 : Number(t1s);
const ts: number[] = [];
for (let f = Math.ceil(Number(t0s) * fps - 1e-6); f / fps <= t1 + 1e-9; f++) ts.push(+(f / fps).toFixed(5));
const rows: unknown[] = [];
const CH = 120;
for (let i = 0; i < ts.length; i += CH) {
  const part = await page.evaluate(async (tt: number[]) => {
    const g = globalThis as any;
    const o: any[] = [];
    for (const t of tt) {
      g.__toyPoseLog = [];
      g.__toyFollowLog = [];
      g.__toyFollowDbg = [];
      g.__toyFaceLog = {};
      const [cam] = await window.__toyQA!.camAt([t]);
      const act: Record<string, any> = {};
      for (const r of g.__toyPoseLog) if (Math.abs(r.t - t) < 1e-6) act[r.id] = { j: r.j, hw: r.hw, fw: r.fw, hf: r.hf, fh: r.fh, lean: r.lean, sway: r.sway, twist: r.twist, pelvis: r.pelvis, yaw: r.yaw };
      const fol: Record<string, number> = {};
      // (the flesh's lag, mm in head space: character.ts fleshLag's log, the raw input of face.ts FLESH_LAG)
      for (const x of g.__toyFollowDbg ?? []) if (x.name === 'flesh' && Math.abs(x.t - t) < 1e-6) fol[x.id + ':fleshLagY'] = x.lag[1];
      for (const x of g.__toyFollowLog) if (Math.abs(x.t - t) < 1e-6) fol[x.id + ':' + x.name] = +x.deg.toFixed(2);
      const face: Record<string, any> = {};
      for (const [id, f] of Object.entries(g.__toyFaceLog ?? {}) as [string, any][]) {
        const ch: Record<string, number> = {};
        for (const [k, v] of Object.entries(f.ch as Record<string, number>)) if (Math.abs(v) > 0.004) ch[k] = +v.toFixed(3);
        face[id] = { ch, blink: +f.blink.toFixed(3), eyesX: +(f.eyesX ?? 0).toFixed(3) };
      }
      o.push({ t, cam: { pos: cam.pos.map((v: number) => +v.toFixed(4)), quat: cam.quat.map((v: number) => +v.toFixed(5)), fov: cam.fov, aspect: cam.aspect, shot: cam.shot }, act, fol, face });
    }
    return o;
  }, ts.slice(i, i + CH));
  rows.push(...part);
}
await browser.close();
writeFileSync(out, JSON.stringify({ video, port: P, fps, q: opt('q', ''), rows }));
console.log(video, P ? 'port' : 'land', rows.length, 'frames ->', out);
