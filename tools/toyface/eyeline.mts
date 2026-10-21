// The eye-line as RENDERED: per time, each character's eyes as the shot's lens draws them (face.ts eyesFor, `&toyfacelog`'s
// `drawn`: each ball's centre, its gaze, its socket's axis, the lens and the look target, all in the world after the eyes
// were turned for that lens), on the shot's frame. For each eye, on screen, in units of the ball's projected radius from
// the ball's centre (+ = screen-right):
//   iris   where the iris's middle is drawn (0: the eye looks into the lens)
//   tgt    where it would be looking straight at the look target
//   open   the opening's middle (the socket's axis): the iris read against the lids is iris - open
// and the angles (deg) from the gaze to the lens and to the target. A pair whose iris is on the other side of the lens from
// the target ("WRONG": |tgt| > --min and iris the other sign, |iris| > --eps) looks away from the person it looks at.
//   npx tsx tools/toyface/eyeline.mts --base http://127.0.0.1:5192 --video book-01 --at 52,53 [--from A --to B --step 0.5]
//     [--w 1280 --h 720] [--who felix] [--q '&toyeyeaim=0,0'] [--min 0.12] [--eps 0.08] [--json out.json] [--quiet] [--px]
//     [--shot dir: the frames too; with --q '&toyeyeid' tools/toyface/eyeread.py reads each iris in its opening on them]
// pixar-face, run 7.
import { launch, openRenderPage } from '../../render/browser.ts';
import * as THREE from 'three';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i++) {
  const k = process.argv[i];
  if (!k.startsWith('--')) continue;
  const v = process.argv[i + 1];
  if (v === undefined || v.startsWith('--')) args.set(k.slice(2), '1');
  else (args.set(k.slice(2), v), i++);
}
const base = args.get('base') ?? 'http://127.0.0.1:5192';
const video = args.get('video') ?? 'book-01';
const W = Number(args.get('w') ?? 1280), H = Number(args.get('h') ?? 720);
const who = args.get('who');
const MIN = Number(args.get('min') ?? 0.12), EPS = Number(args.get('eps') ?? 0.08);
let ts: number[] = [];
if (args.get('at')) ts = args.get('at')!.split(',').map(Number);
else {
  const a = Number(args.get('from') ?? 0), b = Number(args.get('to') ?? a + 1), st = Number(args.get('step') ?? 0.5);
  for (let t = a; t <= b + 1e-9; t += st) ts.push(+t.toFixed(4));
}
const browser = await launch();
const { page, duration } = await openRenderPage(browser, base, video, W, H, '&toyqa=1&toyfacelog' + (args.get('q') ?? ''));
ts = ts.filter((t) => t >= 0 && t < duration - 0.02);
type Eye = { c: number[]; g: number[]; sock: number[]; out: number[]; up: number[]; r: number; yaw: number; pitch: number };
type Drawn = { lens: number[]; tgt: number[] | null; eyes: Eye[] };
// (--orbit who:dist:yaw,yaw,...[:pitch[:fov]]: at each time, a free camera (the QA's debug camera) round that face, `dist` m
// from between its eyes, `yaw` deg round from its face's front (+ toward its left) and `pitch` deg up: every view of the
// eyes at one pose)
const ob = args.get('orbit')?.split(':');
const orbit = ob ? { who: ob[0], dist: Number(ob[1]), yaws: ob[2].split(',').map(Number), pitch: Number(ob[3] ?? 0), fov: Number(ob[4] ?? 30) } : null;
type Row = { t: number; ov: number | null; cam: { pos: number[]; quat: number[]; fov: number; aspect: number; shot: string }; drawn: Record<string, Drawn>; png: string };
const rows = (await page.evaluate(async ([ts, shot, orbit]) => {
  // (no named function values in here: the bundler wraps them in a helper the page lacks)
  const out: Row[] = [];
  const api = (window as unknown as { __toyQA: { cam: { pos: number[]; target: number[]; fov: number } | null; camAt(ts: number[]): Promise<Row['cam'][]> } }).__toyQA;
  const g = globalThis as unknown as { __toyFaceLog?: Record<string, { drawn?: Drawn }> };
  const win = window as unknown as { __render(t: number): Promise<void>; __grab(ty: string, q: number): Promise<string> };
  for (const t of ts) {
    const views: { ov: number | null; cam: { pos: number[]; target: number[]; fov: number } | null }[] = [];
    if (!orbit) views.push({ ov: null, cam: null });
    else {
      api.cam = null;
      g.__toyFaceLog = {};
      await win.__render(t);
      const d = g.__toyFaceLog?.[orbit.who]?.drawn;
      if (!d) continue;
      const [a, b] = d.eyes;
      const c = a.c.map((x, i) => (x + b.c[i]) / 2);
      const f0 = a.sock.map((x, i) => x + b.sock[i]);
      const n = Math.hypot(f0[0], f0[2]);
      const f = [f0[0] / n, 0, f0[2] / n];
      for (const yd of orbit.yaws) {
        const y = (yd * Math.PI) / 180, p = (orbit.pitch * Math.PI) / 180;
        const dx = f[0] * Math.cos(y) + f[2] * Math.sin(y), dz = -f[0] * Math.sin(y) + f[2] * Math.cos(y);
        views.push({ ov: yd, cam: { pos: [c[0] + dx * Math.cos(p) * orbit.dist, c[1] + Math.sin(p) * orbit.dist, c[2] + dz * Math.cos(p) * orbit.dist], target: c, fov: orbit.fov } });
      }
    }
    for (const v of views) {
      api.cam = v.cam;
      const cam = (await api.camAt([t]))[0];
      g.__toyFaceLog = {};
      await win.__render(t);
      const drawn: Record<string, Drawn> = {};
      for (const [id, x] of Object.entries(g.__toyFaceLog ?? {})) if (x.drawn) drawn[id] = x.drawn;
      const png = shot ? await win.__grab('image/png', 1) : '';
      out.push({ t, ov: v.ov, cam, drawn, png });
    }
    api.cam = null;
  }
  return out;
}, [ts, !!args.get('shot'), orbit] as const)) as Row[];
const fileOf = (r: Row) => `${video}_${r.t.toFixed(3).padStart(8, '0')}${r.ov === null ? '' : `_o${r.ov}`}.png`;
if (args.get('shot')) {
  mkdirSync(args.get('shot')!, { recursive: true });
  for (const r of rows) writeFileSync(`${args.get('shot')}/${fileOf(r)}`, Buffer.from(r.png, 'base64'));
}
await browser.close();

const V = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
const deg = (r: number) => (r * 180) / Math.PI;
const res: unknown[] = [];
let wrong = 0, judged = 0;
for (const r of rows) {
  const C = V(r.cam.pos);
  const qi = new THREE.Quaternion(...(r.cam.quat as [number, number, number, number])).invert();
  const tanV = Math.tan((r.cam.fov * Math.PI) / 360), tanH = tanV * r.cam.aspect;
  // (screen x in half-widths, + right; y in half-heights, + up)
  const scr = (p: THREE.Vector3) => {
    const v = p.clone().sub(C).applyQuaternion(qi);
    return { x: v.x / -v.z / tanH, y: v.y / -v.z / tanV, z: -v.z };
  };
  const parts: string[] = [];
  for (const [id, d] of Object.entries(r.drawn)) {
    if (who && id !== who) continue;
    // (the head's front: the two sockets' axes averaged, their splay cancelled)
    const hf = d.eyes.reduce((v, e) => v.add(V(e.sock).normalize()), new THREE.Vector3()).normalize();
    const per = d.eyes.map((e) => {
      const c = V(e.c), g = V(e.g).normalize(), so = V(e.sock).normalize();
      const sc = scr(c);
      // (the ball's projected radius in screen-x units)
      const rs = e.r / sc.z / tanH;
      const at = (dir: THREE.Vector3) => (scr(c.clone().addScaledVector(dir, e.r)).x - sc.x) / rs;
      const toL = C.clone().sub(c).normalize();
      const toT = d.tgt ? V(d.tgt).sub(c).normalize() : null;
      // (facing: the opening toward the lens, cos)
      // (the socket's frame: the lens's yaw in it, + toward the eye's outer corner; and where on screen the ball's surface
      // lies at each socket yaw (deg, -60..60 by 5, pitch 0), to read a seen offset back as a turn: eyeread.py)
      const ox = V(e.out).normalize(), sy = (v: THREE.Vector3) => deg(Math.atan2(v.dot(ox), v.dot(so)));
      const ring = Array.from({ length: 25 }, (_, k) => { const a = ((k * 5 - 60) * Math.PI) / 180; return +at(so.clone().multiplyScalar(Math.cos(a)).addScaledVector(ox, Math.sin(a))).toFixed(4); });
      const pxy = (p: THREE.Vector3) => { const q = scr(p); return [+(((q.x + 1) / 2) * W).toFixed(1), +(((1 - q.y) / 2) * H).toFixed(1)]; };
      return { head: at(hf), lensYaw: sy(toL), irisYaw: sy(g), tgtYaw: toT ? sy(toT) : NaN, ring, iris: at(g), tgt: toT ? at(toT) : NaN, open: at(so), pc: pxy(c), pi: pxy(c.clone().addScaledVector(g, e.r)), po: pxy(c.clone().addScaledVector(so, e.r)), toLens: deg(g.angleTo(toL)), toTgt: toT ? deg(g.angleTo(toT)) : NaN, tgtLens: toT ? deg(toT.angleTo(toL)) : NaN, facing: so.dot(toL), onScreen: Math.abs(sc.x) < 1 && Math.abs(sc.y) < 1 && sc.z > 0, px: rs * (W / 2) };
    });
    const m = (k: 'iris' | 'tgt' | 'open' | 'toLens' | 'toTgt' | 'tgtLens' | 'facing' | 'px') => per.reduce((s, x) => s + x[k], 0) / per.length;
    const iris = m('iris'), tgt = m('tgt'), open = m('open');
    const seen = per.some((x) => x.onScreen) && m('facing') > 0.2 && m('px') > 3;
    let flag = '';
    if (seen && d.tgt && Math.abs(tgt) > MIN) {
      judged++;
      if (Math.sign(iris) !== Math.sign(tgt) && Math.abs(iris) > EPS) (flag = 'WRONG', wrong++);
    }
    res.push({ t: r.t, ov: r.ov, file: fileOf(r), w: W, h: H, shot: r.ov === null ? r.cam.shot : `orbit ${r.ov}`, id, seen, iris, tgt, open, toLens: m('toLens'), toTgt: m('toTgt'), tgtLens: m('tgtLens'), facing: m('facing'), px: m('px'), eyes: per, flag });
    if (!args.has('quiet') || flag) parts.push(`${id.slice(0, 2)}${seen ? '' : '(unseen)'} iris ${iris.toFixed(2)} tgt ${d.tgt ? tgt.toFixed(2) : '-'} open ${open.toFixed(2)} [L ${per[0]?.iris.toFixed(2)}/${per[0]?.open.toFixed(2)} R ${per[1]?.iris.toFixed(2)}/${per[1]?.open.toFixed(2)}]${args.has('px') ? ' ' + JSON.stringify(per.map((x) => [x.pc, x.pi, x.po])) : ''} toLens ${m('toLens').toFixed(0)} toTgt ${m('toTgt').toFixed(0)} tgt-lens ${m('tgtLens').toFixed(0)} px ${m('px').toFixed(0)} ${flag}`);
  }
  if (parts.length) console.log(`${r.t.toFixed(2)} ${(r.ov === null ? r.cam.shot : `orbit ${r.ov}`).padEnd(22)} | ${parts.join(' | ')}`);
}
console.log(`judged ${judged}, wrong side of the lens ${wrong}`);
if (args.get('json')) writeFileSync(args.get('json')!, JSON.stringify(res));
