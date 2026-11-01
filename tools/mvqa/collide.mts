// COLLISION PROBE for a Cinema film: finds things passing through things (heads through pages, hands through cards,
// props sunk in tables, the camera through scenery) by posing every frame WITHOUT rendering and intersecting the
// actual triangles. Built for sweep 7 (docs/progress/mv/sweep7/probe.md, which has the triage notes and RESUME HERE).
//
//   npx tsx tools/mvqa/collide.mts --video gold-3d --base http://127.0.0.1:<port> [--from 38 --to 43] [--fps 15]
//        [--w 1920 --h 1080 | --w 1080 --h 1920]  [--json out.json] [--png <dir> [--pngmax 12]]
//        [--minpx 2] [--minrel 0.01] [--static] [--all] [--self] [--maxinst 600] [--strict-shaders] [--no-text] [--rig-self]
//        [--ignore 'regex,regex']                            (also tools/mvqa/collide-ignore.json, per video)
//
// Needs a DEV server (vite; tools/dev/filmtree.sh starts one) and three-mesh-bvh in an isolated prefix (never the
// checkout's node_modules, which renders share):
//   npm install --prefix ~/code/iabied-musical/out/cache/collide-deps three-mesh-bvh@0.9.17 --legacy-peer-deps
// (this script finds it next to the main checkout; COLLIDE_DEPS=<dir>/node_modules overrides).
//
// How. Like campath.mts it patches Cinema.prototype.frame through /src/cinema/cinema.ts, so each frame runs only the
// section's update() once, at the frame's time. Then (tools/mvqa/collide-page.ts, in the page) it gathers the visible
// solids, pairs them by world box, and tests their triangles exactly (BVH vs BVH). --w/--h pick the aspect (9:16
// framings and layouts differ); the size doesn't matter (the page runs small), px numbers are at release size.
//
// What a reported interval says (one per object pair, merged over frames; gaps of one frame are bridged):
//   t0–t1    first and last frame the two cross
//   depth    how far one goes through the other at the worst frame, in release px at the contact (and world units):
//            the furthest vertex on the SHALLOWER side of the crossing, so it's a lower bound (a head pushed most of
//            the way through a page reads as the part still on the near side)
//   cut      the size of the crossing curve on screen (px): a big cut with a small depth is a graze over a wide area
//   vis      share of the crossing's on-screen points not hidden behind something else (0 = inside or behind things)
//   moving   the pair's relative pose changes within the interval (or a side deforms: bones, morphs, CPU edits)
// Kept out of the main list (counted; --all lists them): grazes (depth < --minpx px or < --minrel of the smaller
// object's size: resting contact, coplanar paper), STATIC pairs (the same relative pose and shapes for the whole
// interval: parts modelled into each other, rigidly parented; --static lists them), off-screen and fully hidden
// crossings, and anything matched by the ignore list. The camera is a pseudo-object: "(camera) near plane cuts"
// (a surface closer than the near plane) and "(camera) passes through" (a surface between two frames' positions).
//
// What it CAN'T see (printed at the end as "unseen", per object, so you check those by eye): shader-posed vertices
// (custom vertex shaders, onBeforeCompile vertex edits, fat lines), raymarched/SDF quads and anything drawn in a
// fragment shader, points/particles, sprites and lines, transparent effects that don't write depth (glows, haze,
// shafts), things drawn on top (depthTest off), the HUD/glow canvases (2D overlays, lyrics), BatchedMesh, and
// instances past --maxinst per InstancedMesh (sampled evenly). Floating (a gap where things should touch) isn't a
// crossing, so it isn't found. Troika text counts as one flat quad per glyph (the glyph box, shrunk to its ink).
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const R = fileURLToPath(new URL('../..', import.meta.url));
const { launch, openRenderPage, grab } = await import(R + 'render/browser.ts');

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) {
    const next = process.argv[i + 1];
    if (!next || next.startsWith('--')) args.set(a.slice(2), 'true');
    else {
      args.set(a.slice(2), next);
      i++;
    }
  }
}
const video = args.get('video');
const base = args.get('base') ?? 'http://127.0.0.1:5178';
if (!video) {
  console.error('usage: npx tsx tools/mvqa/collide.mts --video <id> --base <dev server> [--from s --to s] [--fps 15] [--w 1920 --h 1080] [--json f] [--png dir]');
  process.exit(2);
}
const fps = Number(args.get('fps') ?? 15);
const W = Number(args.get('w') ?? 1920);
const H = Number(args.get('h') ?? 1080);
const portrait = H > W;
/** the page runs small (only the aspect matters); px numbers are at release size */
const pw = portrait ? 216 : 384;
const ph = portrait ? 384 : 216;
const outH = portrait ? 1920 : 1080;
const minPx = Number(args.get('minpx') ?? 2);
const minRel = Number(args.get('minrel') ?? 0.01);
const BATCH = Number(args.get('batch') ?? 8);
const opts = { self: args.has('self'), maxInst: Number(args.get('maxinst') ?? 600), outH, strictShaders: args.has('strict-shaders'), noText: args.has('no-text'), rigSelf: args.has('rig-self') };

// ---------- the in-page module: collide-page.ts + three-mesh-bvh, 'three' left for the page's own copy ----------
function depsDir(): string {
  if (process.env.COLLIDE_DEPS) return process.env.COLLIDE_DEPS;
  let main = R;
  try {
    main = dirname(execFileSync('git', ['-C', R, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim());
  } catch {}
  return join(main, 'out/cache/collide-deps/node_modules');
}
const DEPS = depsDir();
if (!existsSync(join(DEPS, 'three-mesh-bvh'))) {
  console.error(`three-mesh-bvh not found in ${DEPS}. Install it in its own prefix (never the checkout's node_modules):\n  npm install --prefix ${resolve(DEPS, '..')} three-mesh-bvh@0.9.17 --legacy-peer-deps`);
  process.exit(2);
}
const esbuild = await import('esbuild');
const built = await esbuild.build({
  entryPoints: [join(R, 'tools/mvqa/collide-page.ts')],
  bundle: true,
  format: 'esm',
  write: false,
  external: ['three'],
  nodePaths: [DEPS],
  target: 'es2022',
  logLevel: 'error',
});
const CODE = built.outputFiles[0].text;

// ---------- ignore list ----------
const ignores: RegExp[] = [];
const ignFile = join(R, 'tools/mvqa/collide-ignore.json');
if (existsSync(ignFile)) {
  const j = JSON.parse(readFileSync(ignFile, 'utf8')) as Record<string, string[]>;
  for (const k of ['*', video]) for (const s of j[k] ?? []) ignores.push(new RegExp(s));
}
for (const s of (args.get('ignore') ?? '').split(',').filter(Boolean)) ignores.push(new RegExp(s));

// ---------- the page ----------
type Hit = {
  a: string; b: string; la: string; lb: string; ia: number; ib: number; n: number; depth: number; px: number; rel: number; cutPx: number;
  pose: string; deform: boolean; on: number; vis: number; box: [number, number, number, number] | null; cam?: boolean; approx?: boolean;
};
type Row = { t: number; sec: string; solids: number; pairs: number; hits: Hit[]; ms: number };

/**
 * Tags every object with the stack of the Object3D.add that placed it (so a report can say which code made it): the
 * page's song.ts is served with a patch of Object3D.prototype.add after its three import, before any section's setup.
 */
const ADD_PATCH = `;(()=>{const P=THREE.Object3D.prototype;if(P.__collideAdd)return;const add=P.add;P.__collideAdd=add;P.add=function(...os){const L=Error.stackTraceLimit;Error.stackTraceLimit=40;const s=new Error().stack||'';Error.stackTraceLimit=L;for(const o of os)if(o&&o.userData&&o.userData.__at===undefined)Object.defineProperty(o.userData,'__at',{value:s,enumerable:false,writable:true,configurable:true});return add.apply(this,os)}})();`;
async function openTagged(): Promise<{ page: import('playwright-core').Page; duration: number }> {
  const page = await browser.newPage({ viewport: { width: Math.ceil(pw / 2), height: Math.ceil(ph / 2) }, deviceScaleFactor: 2 });
  page.on('pageerror', (e: Error) => console.error('[pageerror]', e.message));
  await page.route(/\/src\/cinema\/song\.ts(\?|$)/, async (route: import('playwright-core').Route) => {
    const resp = await route.fetch();
    const body = (await resp.text()).replace(/(import \* as THREE from "[^"]+";)/, `$1\n${ADD_PATCH}`);
    await route.fulfill({ response: resp, body });
  });
  await page.goto(`${base}/studio/?mode=render&video=${video}&w=${pw}&h=${ph}&samples=1`);
  const { duration, errors } = await page.evaluate(() => (window as any).__ready);
  if (errors?.length) console.error('[sections failed]', errors.join(' | '));
  return { page, duration };
}
const browser = await launch();
let duration = 0;
async function open() {
  const r = await openTagged();
  duration = r.duration;
  const ok = await r.page.evaluate(
    async ({ code, opts }) => {
      const res = performance.getEntriesByType('resource').map((e) => e.name);
      const threeUrl = res.find((n) => /\/\.vite\/deps\/three\.js(\?|$)/.test(n)) ?? res.find((n) => /\/three\/build\/three\.module\.js/.test(n));
      if (!threeUrl) return 'no three module URL among the page resources';
      const src = code.replace(/from\s*["']three["']/g, `from ${JSON.stringify(threeUrl)}`);
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      const mod: any = await import(url);
      const spec = '/src/cinema/cinema.ts';
      const m: any = await import(spec);
      const P = m.Cinema.prototype;
      const g = globalThis as any;
      g.__collideRows = [];
      g.__collideMod = mod;
      g.__collideErr = '';
      P.frame = function (t: number, update: any) {
        update({ t, frameT: t, k: 0, n: 1 });
        try {
          g.__collideRows.push(mod.analyze(this, t, opts));
        } catch (e) {
          g.__collideErr = String((e as Error)?.stack ?? e).slice(0, 800);
          g.__collideRows.push({ t, sec: '?', solids: 0, pairs: 0, hits: [], ms: 0, err: g.__collideErr });
        }
      };
      return 'ok';
    },
    { code: CODE, opts },
  );
  if (ok !== 'ok') throw new Error(ok);
  return r.page;
}
let page = await open();
const from = Number(args.get('from') ?? 0);
const to = Math.min(Number(args.get('to') ?? duration), duration);
const aspect = `${W}x${H}`;

// ---------- intervals ----------
type Iv = {
  a: string; b: string; la: string; lb: string; sec: string; t0: number; t1: number; frames: number;
  depth: number; px: number; rel: number; cutPx: number; on: number; vis: number; bestT: number; bestScore: number; box: [number, number, number, number] | null;
  pose0: string; moved: boolean; deform: boolean; ia: Set<number>; ib: Set<number>; cam: boolean; tris: number; approx: boolean;
};
const open_ = new Map<string, Iv>();
const done: Iv[] = [];
const unseen = new Map<string, string>();
const gap = 2.5 / fps;
let frames = 0, msSum = 0, solidsMax = 0, errs = 0;
const secSpan = new Map<string, [number, number]>();
function take(r: Row & { err?: string }) {
  frames++;
  const sp = secSpan.get(r.sec);
  if (!sp) secSpan.set(r.sec, [r.t, r.t]);
  else sp[1] = r.t;
  msSum += r.ms;
  solidsMax = Math.max(solidsMax, r.solids);
  if (r.err) {
    errs++;
    if (errs <= 3) console.error(`  analysis error at ${r.t.toFixed(2)}s: ${r.err}`);
  }
  for (const h of r.hits) {
    const key = `${h.a}|${h.b}`;
    let iv = open_.get(key);
    if (iv && r.t - iv.t1 > gap) {
      done.push(iv);
      open_.delete(key);
      iv = undefined;
    }
    if (!iv) {
      iv = { a: h.a, b: h.b, la: h.la, lb: h.lb, sec: r.sec, t0: r.t, t1: r.t, frames: 0, depth: 0, px: 0, rel: 0, cutPx: 0, on: 0, vis: 0, bestT: r.t, bestScore: -1, box: null, pose0: h.pose, moved: false, deform: false, ia: new Set(), ib: new Set(), cam: !!h.cam, tris: 0, approx: false };
      open_.set(key, iv);
    }
    if (iv.t1 !== r.t) iv.frames++;
    iv.t1 = r.t;
    if (h.pose !== iv.pose0) iv.moved = true;
    iv.deform ||= h.deform;
    iv.approx ||= !!h.approx;
    iv.depth = Math.max(iv.depth, h.depth);
    iv.px = Math.max(iv.px, h.px);
    iv.rel = Math.max(iv.rel, h.rel);
    iv.cutPx = Math.max(iv.cutPx, h.cutPx);
    iv.on = Math.max(iv.on, h.on);
    iv.vis = Math.max(iv.vis, h.vis);
    iv.tris = Math.max(iv.tris, h.n);
    if (h.ia >= 0) iv.ia.add(h.ia);
    if (h.ib >= 0) iv.ib.add(h.ib);
    const score = h.px * (h.vis > 0 ? 1 + h.vis : 0.01);
    if (score > iv.bestScore) {
      iv.bestScore = score;
      iv.bestT = r.t;
      iv.box = h.box;
    }
  }
  // close intervals that didn't continue
  for (const [k, iv] of open_) if (r.t - iv.t1 > gap) {
    done.push(iv);
    open_.delete(k);
  }
}

const N = Math.round((to - from) * fps);
const tStart = Date.now();
console.error(`collide ${video} ${aspect}: ${from}–${to.toFixed(2)} s at ${fps} fps (${N + 1} frames)`);
for (let i0 = 0; i0 <= N; i0 += BATCH) {
  const ts: number[] = [];
  for (let i = i0; i < Math.min(N + 1, i0 + BATCH); i++) ts.push(+(from + i / fps).toFixed(4));
  let rows: Row[] = [];
  let uns: [string, string][] = [];
  for (let attempt = 0; ; attempt++) {
    try {
      [rows, uns] = await page.evaluate(async (ts: number[]) => {
        const g = globalThis as any;
        g.__collideRows = [];
        for (const t of ts) await (window as any).__render(t);
        return [g.__collideRows, g.__collideMod.takeUnseen()];
      }, ts);
      break;
    } catch (e) {
      if (attempt > 4) throw e;
      console.error('page reloaded: reopening after', String(e).split('\n')[0]);
      await page.close().catch(() => {});
      await new Promise((r) => setTimeout(r, 3000));
      page = await open();
    }
  }
  for (const r of rows) take(r);
  for (const [p, why] of uns) unseen.set(p, why);
  if ((i0 / BATCH) % 10 === 0) {
    const el = (Date.now() - tStart) / 1000;
    console.error(`  ${ts[ts.length - 1].toFixed(2)} s  (${frames} frames, ${(msSum / Math.max(1, frames)).toFixed(0)} ms/frame in analysis, ${el.toFixed(0)} s elapsed, ${open_.size + done.length} pairs so far)`);
  }
}
for (const iv of open_.values()) done.push(iv);

// ---------- classify ----------
type Cls = 'report' | 'persistent' | 'static' | 'graze' | 'offscreen' | 'hidden' | 'ignored';
/** the crossing lasts the whole time its section is on screen (an assembly, a joint, a long contact): listed apart */
const wholeSection = (iv: Iv) => {
  const sp = secSpan.get(iv.sec);
  return !!sp && iv.t0 <= sp[0] + 1.5 / fps && iv.t1 >= sp[1] - 1.5 / fps && sp[1] - sp[0] > 1;
};
const cls = (iv: Iv): Cls => {
  if (ignores.some((re) => re.test(`${iv.a} | ${iv.b}`) || re.test(`${iv.la} | ${iv.lb}`))) return 'ignored';
  if (iv.cam) return iv.on > 0 ? 'report' : 'offscreen';
  if (!iv.moved && !iv.deform) return 'static';
  if (iv.px < minPx || iv.rel < minRel) return 'graze';
  if (iv.on === 0) return 'offscreen';
  if (iv.vis === 0) return 'hidden';
  return wholeSection(iv) ? 'persistent' : 'report';
};
const byCls = new Map<Cls, Iv[]>();
for (const iv of done) {
  const c = cls(iv);
  byCls.set(c, [...(byCls.get(c) ?? []), iv]);
}
const rank = (a: Iv, b: Iv) => b.px * (0.2 + b.vis) - a.px * (0.2 + a.vis);
/**
 * Twins: the same two things crossing at the same time through sibling meshes with the same label (a page's front
 * and back faces, a figure's two sides) print once, "×n".
 */
function merge(list: Iv[]): (Iv & { twins: number })[] {
  const out: (Iv & { twins: number })[] = [];
  const strip = (p: string) => p.replace(/\d+$/, '');
  for (const iv of list.sort((a, b) => a.t0 - b.t0)) {
    const k = `${iv.la}|${iv.lb}|${strip(iv.a)}|${strip(iv.b)}`;
    const m = out.find((o) => (o as any).k === k && iv.t0 <= o.t1 + gap && iv.t1 >= o.t0 - gap);
    if (!m) {
      out.push(Object.assign({ ...iv, twins: 1 }, { k }));
      continue;
    }
    m.twins++;
    m.t0 = Math.min(m.t0, iv.t0);
    m.t1 = Math.max(m.t1, iv.t1);
    if (iv.bestScore > m.bestScore) Object.assign(m, { bestScore: iv.bestScore, bestT: iv.bestT, box: iv.box });
    for (const f of ['depth', 'px', 'rel', 'cutPx', 'on', 'vis'] as const) m[f] = Math.max(m[f], iv[f]);
    m.moved ||= iv.moved;
    m.deform ||= iv.deform;
  }
  return out;
}
const report = merge(byCls.get('report') ?? []).sort(rank);
const fmt = (iv: Iv & { twins?: number }) => {
  const at = iv.box ? `at (${Math.round(((iv.box[0] + iv.box[2]) / 2) * 100)}%, ${Math.round(((iv.box[1] + iv.box[3]) / 2) * 100)}%) of the frame` : 'not visible';
  const inst = (s: Set<number>) => (s.size ? `[${s.size > 3 ? s.size + ' instances' : [...s].join(',')}]` : '');
  const dur = iv.t1 - iv.t0;
  return `  ${iv.t0.toFixed(2).padStart(7)}–${iv.t1.toFixed(2).padEnd(7)} ${dur < 0.01 ? '(1 frame)' : `(${dur.toFixed(2)}s)`.padEnd(9)} depth ${iv.px.toFixed(0).padStart(4)} px (${iv.depth.toPrecision(2)} u, ${(iv.rel * 100).toFixed(0)}%)  cut ${iv.cutPx.toFixed(0).padStart(4)} px  vis ${iv.vis.toFixed(1)}  worst ${iv.bestT.toFixed(2)} ${at}${iv.twins && iv.twins > 1 ? `  ×${iv.twins}` : ''}${iv.moved || iv.deform ? '' : '  STATIC'}${iv.approx ? '  ≈ (GPU-posed: approximate)' : ''}\n      ${iv.la}${inst(iv.ia)}\n    ⟂ ${iv.lb}${inst(iv.ib)}\n      [${iv.sec}] ${iv.a}  ⟂  ${iv.b}`;
};
const el = ((Date.now() - tStart) / 1000).toFixed(0);
const counts = (['persistent', 'static', 'graze', 'offscreen', 'hidden', 'ignored'] as Cls[]).map((c) => `${(byCls.get(c) ?? []).length} ${c}`).join(', ');
console.log(`\nCOLLISIONS ${video} ${aspect} ${from}–${to.toFixed(2)} s at ${fps} fps: ${report.length} reported (${counts}); ${frames} frames in ${el} s, up to ${solidsMax} solids a frame${errs ? `, ${errs} frames FAILED analysis` : ''}`);
for (const iv of report) console.log(fmt(iv));
for (const c of ['persistent', 'static', 'graze', 'offscreen', 'hidden', 'ignored'] as Cls[]) {
  const list = merge(byCls.get(c) ?? []).sort(rank);
  if (!list.length) continue;
  if (c === 'persistent' || args.has('all') || (c === 'static' && args.has('static'))) {
    if (c === 'persistent') console.log(`\nPERSISTENT: crossing for the whole time their section is on screen (an assembly, a joint or a long contact: check once) (${list.length}):`);
    else
    console.log(`\n${c.toUpperCase()} (${list.length}):`);
    for (const iv of list) console.log(fmt(iv));
  }
}
if (unseen.size) {
  const by = new Map<string, string[]>();
  for (const [p, why] of unseen) by.set(why, [...(by.get(why) ?? []), p]);
  console.log(`\nUNSEEN (the probe can't check these: look by eye where they come near something):`);
  for (const [why, ps] of by) {
    const shown = ps.slice(0, 8).join('  ·  ');
    console.log(`  ${why}: ${ps.length}\n      ${shown}${ps.length > 8 ? `  · … +${ps.length - 8}` : ''}`);
  }
}
const js = (iv: Iv) => ({ film: video, aspect, cls: cls(iv), t0: iv.t0, t1: iv.t1, worst: iv.bestT, a: iv.la, b: iv.lb, pathA: iv.a, pathB: iv.b, sec: iv.sec, maxDepth: +iv.depth.toPrecision(3), depthPx: +iv.px.toFixed(1), rel: +iv.rel.toFixed(3), cutPx: +iv.cutPx.toFixed(1), onScreen: iv.on > 0, on: +iv.on.toFixed(2), vis: +iv.vis.toFixed(2), moving: iv.moved || iv.deform, approx: iv.approx, box: iv.box, instancesA: iv.ia.size, instancesB: iv.ib.size, tris: iv.tris });
if (args.get('json')) {
  writeFileSync(args.get('json')!, JSON.stringify({ meta: { video, aspect, from, to, fps, minPx, minRel, frames, seconds: +el }, intervals: done.map(js).sort((a, b) => a.t0 - b.t0), unseen: Object.fromEntries(unseen) }, null, 1));
  console.error(`wrote ${args.get('json')}`);
}

// ---------- marked frames ----------
if (args.get('png') && report.length) {
  const dir = args.get('png')!;
  mkdirSync(dir, { recursive: true });
  const max = Number(args.get('pngmax') ?? 12);
  await page.close().catch(() => {});
  const fw = portrait ? 540 : 960, fh = portrait ? 960 : 540;
  const { page: rp } = await openRenderPage(browser, base, video, fw, fh, '&samples=4');
  for (const [i, iv] of report.slice(0, max).entries()) {
    const raw = join(dir, `.raw-${i}.png`);
    writeFileSync(raw, await grab(rp, iv.bestT));
    const f = join(dir, `${video}-${aspect}-${String(i + 1).padStart(2, '0')}-${iv.bestT.toFixed(2)}.png`);
    const b = iv.box ?? [0.45, 0.45, 0.55, 0.55];
    const pad = 0.02;
    const x = Math.max(0, Math.floor((b[0] - pad) * fw)), y = Math.max(0, Math.floor((b[1] - pad) * fh));
    const w = Math.min(fw - x, Math.ceil((b[2] - b[0] + 2 * pad) * fw)), h = Math.min(fh - y, Math.ceil((b[3] - b[1] + 2 * pad) * fh));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-vf', `drawbox=x=${x}:y=${y}:w=${Math.max(4, w)}:h=${Math.max(4, h)}:color=0xff2a6d@0.95:t=3`, f]);
    execFileSync('rm', ['-f', raw]);
    console.error(`  #${i + 1} ${iv.bestT.toFixed(2)}s -> ${f}`);
  }
}
await browser.close();
