// TOY INTERACTION QA: audit a toy book scene's whole timeline for the cast and the set disagreeing:
// bodies through the table, chairs, counters, walls, doors and props; crossed arms through each other;
// held props floating off the hand or inside a body; glasses and mugs not upright; doors, the window and
// the freezer moving with no hand on the handle, swinging through someone, or walked through while shut;
// feet sliding, floating or sinking. Writes a report (markdown + JSON) and close-up crops of the worst
// moments (the audience's frame beside a debug close-up with a marker on the spot).
//
//   npx tsx render/toy-qa.ts --video book-01 --out <dir>                 the whole scene at 8 fps, 12 crops
//   npx tsx render/toy-qa.ts --video book-20 --from 0 --to 12 --fps 12 --crops 6 --out <dir>
//   options: --fps N (8)  --from/--to s  --crops N (12; 0 = report only)  --issues 3,22 (crop those instead)  --w/--h of the crops (1280x720)
//            --portrait (crops at 9:16)  --base http://127.0.0.1:5178  --kinds penetration,self,…  (filter)
//            --q '&param=…' (raw query params for every page: look-dev A/B switches)
//            --scanport   the 8 fps scan on a 9:16 page (the shot-on-screen kinds then judge the portrait cut)
//            --jump both|land|port|0   the continuity pass (jump, overspeed, cut-jump, cam-jump, cam-overspeed): every
//            output frame at the renderer's sub-frames, in each aspect (default both; 0 skips it). It runs whenever --kinds
//            is left out or names one of its kinds, e.g. --kinds jump,cam-jump --crops 0 (~10 s per aspect for a 70 s scene);
//            strobe (a step over 3 px between neighbouring sub-frames at the output resolution) comes from the same pass
//            --skin both|land|port|0   skin-through (a figure's skin seen through a crack in its clothes) and cloth-through
//            (its undershirt through its overshirt, cardigan or robe): an ID pass of the
//            shot every 1/skinfps s (--skinfps, 10), in each aspect; it runs whenever --kinds is left out or names skin-through.
//            iris-hidden (an eye in view with its white but under 15% of a face-on iris disc of its iris, the lids and the head taken out of it)
//            comes from the same pass: --kinds iris-hidden runs the eye pass alone
//            The report counts each actor's frames by view (back, three-quarters behind, side, front)
//            The skin pass also runs the face pass (faces 8% of the frame high or more): teeth-through (the teeth or the tongue
//            poking through the lips, the chin or a cheek), lid-through (an eyeball through its lid), lip-cross (the lower lip above the upper, from in front)
//            The 8 fps scan also reports (the Pixar pass): finger-through (two digits of one hand through each other), framing
//            (a face cut by the frame's edge; the subject's eye-line out of its band; a single's crown cut), and for the acting
//            twin-hands / twin-pose (an actor's hands mirroring each other, two actors in the same or mirrored pose, held
//            --twinmin s or longer, default 1)
//
// The audit lives in the page (src/cinema/look/toy/qa.ts, attached by the set with ?toyqa=1); it reads only
// the scene engine and the posed scene graph. Each issue in the report carries a frames.ts command that
// reproduces its close-up: frames.ts --video … --q '&toyqa=1&qacam=px,py,pz,tx,ty,tz,fov&qamark=x,y,z'.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch, openRenderPage, grab } from './browser.ts';
import type { QARecord } from '../src/cinema/look/toy/qa.ts';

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
const video = args.get('video') ?? 'book-01';
const base = args.get('base') ?? 'http://127.0.0.1:5178';
const fps = Number(args.get('fps') ?? 8);
const nCrops = Number(args.get('crops') ?? 12);
const portrait = args.has('portrait');
const cw = Number(args.get('w') ?? (portrait ? 720 : 1280));
const ch = Number(args.get('h') ?? (portrait ? 1280 : 720));
const out = args.get('out') ?? `./out/qa/${video}`;
/** the film ends at the scene's timing duration (the page runs on past it): nothing after it is scanned */
const timingFile = `public/show/timing/${video}.json`;
const filmEnd = existsSync(timingFile) ? Number(JSON.parse(readFileSync(timingFile, 'utf8')).duration) || Infinity : Infinity;
const kinds = args.get('kinds')?.split(',');
/** raw query params for every page (look-dev A/B switches, e.g. --q '&toylight=entry:0') */
const extraQ = args.get('q') ?? '';
mkdirSync(join(out, 'crops'), { recursive: true });

const browser = await launch();

/** run fn on a fresh page, reopening if the dev server's hot reload kills it */
async function withPage<T>(w: number, h: number, extra: string, fn: (page: import('playwright-core').Page, duration: number) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    let page: import('playwright-core').Page | undefined;
    try {
      const r = await openRenderPage(browser, base, video, w, h, `&toyqa=1${extraQ}${extra}`);
      page = r.page;
      const ok = await page.evaluate(() => !!window.__toyQA);
      if (!ok) throw new Error(`${video}: the QA didn't attach (is it a toy scene?)`);
      const v = await fn(page, r.duration);
      await page.close();
      return v;
    } catch (e) {
      await page?.close().catch(() => {});
      if (attempt >= 4 || String(e).includes("didn't attach")) throw e;
      console.log('  retrying after:', String(e).split('\n')[0]);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

// ---------------------------------------------------------------- 1. the scan (pose only, every sample in order)
/** the continuity pass's kinds (1b); asked for alone, the 8 fps scan is skipped */
const JUMP_KINDS = ['jump', 'cam-jump', 'cut-jump', 'overspeed', 'cam-overspeed', 'face-away', 'strobe', 'snap', 'head-whip'];
/** the passes with a page of their own per aspect (1b, 1c); asked for alone, the 8 fps scan is skipped */
const ASPECT_KINDS = [...JUMP_KINDS, 'skin-through', 'cloth-through', 'iris-hidden', 'teeth-through', 'lid-through', 'lip-cross'];
const jumpOnly = !!kinds && kinds.every((k) => ASPECT_KINDS.includes(k));
const t0 = performance.now();
// --scanport: the scan on a 9:16 page (the shot-on-screen kinds see the portrait cut's camera; the contacts are the same)
const scanPort = args.has('scanport');
const { recs, duration } = await withPage(scanPort ? 360 : 640, scanPort ? 640 : 360, '', async (page, duration) => {
  const from = Number(args.get('from') ?? 0);
  const to = Math.min(duration - 1 / 30, filmEnd, Number(args.get('to') ?? duration));
  const info = await page.evaluate(() => window.__toyQA!.info());
  console.log(`${video}: ${duration.toFixed(1)} s, cast ${info.cast.join(' ')}; ${jumpOnly ? 'continuity only' : `scanning ${from}–${to.toFixed(1)} s at ${fps} fps`}`);
  if (jumpOnly) return { recs: [] as QARecord[], duration };
  await page.evaluate(() => (window.__toyQA!.fast = true));
  const all: QARecord[] = [];
  // in chunks, so progress shows; the probe keeps its previous sample across chunks within one scan only,
  // so chunks overlap by one sample (its records are dropped) to keep foot and door continuity
  const CH = 10;
  /** a 10 s chunk normally scans in 1-2 s; past this the page is stuck (ms) */
  const CHUNK_TIMEOUT = 90_000;
  for (let a = from; a < to; a += CH) {
    const b = Math.min(to, a + CH);
    const s0 = Math.max(from, a - 1 / fps);
    // a chunk ends just before the next one's first sample (the last chunk includes its end)
    const end = b < to ? b - 0.5 / fps : b;
    // a dev-server reload can leave the page hung mid-scan: give each chunk a deadline, then reopen and retry
    const r = (await Promise.race([
      page.evaluate(([x, y, f]) => window.__toyQA!.scan(x, y, f), [s0, end, fps] as const),
      new Promise((_, rej) => setTimeout(() => rej(new Error(`chunk ${a.toFixed(1)} s timed out`)), CHUNK_TIMEOUT)),
    ])) as QARecord[];
    all.push(...r.filter((x) => x.t >= a - 1e-6 || a === from));
    process.stdout.write(`  ${b.toFixed(1)} s: ${all.length} records\r`);
  }
  process.stdout.write('\n');
  return { recs: all, duration };
});
console.log(`scan ${((performance.now() - t0) / 1000).toFixed(1)} s`);

// ---------------------------------------------------------------- 1b. continuity (jump, cam-jump): every output frame
// posed at the renderer's own sub-frames, in order, in each aspect (the camera, and the faces cheated to it, differ by aspect)
//   --jump land|port|both (default both) | 0 (skip)
const jumpAs = args.get('jump') ?? 'both';
const jumpOn = jumpAs !== '0' && (!kinds || kinds.some((k) => JUMP_KINDS.includes(k)));
const jumpAspects = jumpOn ? (jumpAs === 'both' ? ['land', 'port'] : [jumpAs]) : [];
for (const asp of jumpAspects) {
  const tj = performance.now();
  const [w, h] = asp === 'port' ? [360, 640] : [640, 360];
  const jr = await withPage(w, h, '', async (page, dur) => {
    const from = Number(args.get('from') ?? 0);
    const to = Math.min(dur - 1 / 30, filmEnd, Number(args.get('to') ?? dur));
    const all: QARecord[] = [];
    // in chunks that overlap by two frames (a step's neighbours), each keeping the records that end inside it
    const CH = 5;
    const CHUNK_TIMEOUT = 180_000;
    for (let a = from; a < to - 1e-6; a += CH) {
      const b = Math.min(to, a + CH);
      const s0 = Math.max(from, a - 2 / 30);
      const r = (await Promise.race([
        page.evaluate(([x, y, tg]) => window.__toyQA!.jumps(x, y, tg), [s0, b, asp] as const),
        new Promise((_, rej) => setTimeout(() => rej(new Error(`jump chunk ${a.toFixed(1)} s timed out`)), CHUNK_TIMEOUT)),
      ])) as QARecord[];
      all.push(...r.filter((x) => (x.t >= a - 1e-6 || a === from) && (x.t < b - 1e-6 || b >= to - 1e-6)));
      process.stdout.write(`  jumps (${asp}) ${b.toFixed(1)} s: ${all.length} records\r`);
    }
    process.stdout.write('\n');
    return all;
  });
  recs.push(...jr);
  console.log(`jumps (${asp}) ${((performance.now() - tj) / 1000).toFixed(1)} s`);
}

// ---------------------------------------------------------------- 1c. skin-through: an ID pass of the shot, in each aspect
//   --skin land|port|both (default both) | 0 (skip); --skinfps N (10)
const skinAs = args.get('skin') ?? 'both';
const skinWhat = { skin: !kinds || kinds.includes('skin-through') || kinds.includes('cloth-through'), eyes: !kinds || kinds.includes('iris-hidden'), face: !kinds || kinds.includes('teeth-through') || kinds.includes('lid-through') || kinds.includes('lip-cross') };
const skinOn = skinAs !== '0' && (skinWhat.skin || skinWhat.eyes || skinWhat.face);
const skinAspects = skinOn ? (skinAs === 'both' ? ['land', 'port'] : [skinAs]) : [];
const skinFps = Number(args.get('skinfps') ?? 10);
/** each actor's frames on screen by view, per aspect */
const skinSeen: Record<string, Record<string, Record<string, number>>> = {};
for (const asp of skinAspects) {
  const ts = performance.now();
  const [w, h] = asp === 'port' ? [360, 640] : [640, 360];
  const sr = await withPage(w, h, '', async (page, dur) => {
    const from = Number(args.get('from') ?? 0);
    const to = Math.min(dur - 1 / 30, filmEnd, Number(args.get('to') ?? dur));
    const all: QARecord[] = [];
    const seen: Record<string, Record<string, number>> = {};
    const CH = 10;
    const CHUNK_TIMEOUT = 180_000;
    for (let a = from; a < to - 1e-6; a += CH) {
      const b = Math.min(to, a + CH);
      // (a chunk ends just before the next one's first sample; the last includes its end)
      const end = b < to - 1e-6 ? b - 0.5 / skinFps : b;
      const r = (await Promise.race([
        page.evaluate(([x, y, f, tg, sk, ey, fc]) => window.__toyQA!.skin(x, y, f, tg, { skin: sk, eyes: ey, face: fc }), [a, end, skinFps, asp, skinWhat.skin, skinWhat.eyes, skinWhat.face] as const),
        new Promise((_, rej) => setTimeout(() => rej(new Error(`skin chunk ${a.toFixed(1)} s timed out`)), CHUNK_TIMEOUT)),
      ])) as { recs: QARecord[]; seen: Record<string, Record<string, number>> };
      all.push(...r.recs);
      for (const [who, v] of Object.entries(r.seen)) for (const [k, n] of Object.entries(v)) (seen[who] ??= {})[k] = (seen[who][k] ?? 0) + n;
      process.stdout.write(`  skin (${asp}) ${b.toFixed(1)} s: ${all.length} records\r`);
    }
    process.stdout.write('\n');
    return { all, seen };
  });
  recs.push(...sr.all);
  skinSeen[asp] = sr.seen;
  const views = Object.entries(sr.seen).map(([who, v]) => `${who} ${['back', 'three-quarters behind', 'side', 'front'].map((k) => `${v[k] ?? 0}`).join('/')}`).join(', ');
  console.log(`skin (${asp}) ${((performance.now() - ts) / 1000).toFixed(1)} s; frames back/behind/side/front: ${views}`);
}

// ---------------------------------------------------------------- 2. group into issues
interface Issue {
  kind: string;
  a: string;
  b: string;
  t0: number;
  t1: number;
  n: number;
  worst: QARecord;
  note?: string;
}
const dt = 1 / fps;
const issues: Issue[] = [];
const open = new Map<string, Issue>();
for (const r of [...recs].sort((x, y) => x.t - y.t)) {
  if (kinds && !kinds.includes(r.kind)) continue;
  // one issue per kind and pair; a part's sub-solids (finger rods) share the part's name
  const key = `${r.kind}|${r.a}|${r.b}`;
  const cur = open.get(key);
  if (cur && r.t - cur.t1 <= dt * 2.5) {
    if (r.t > cur.t1) cur.n++;
    cur.t1 = Math.max(cur.t1, r.t);
    if (r.depth > cur.worst.depth) cur.worst = r;
  } else {
    const iss: Issue = { kind: r.kind, a: r.a, b: r.b, t0: r.t, t1: r.t, n: 1, worst: r, note: r.note };
    issues.push(iss);
    open.set(key, iss);
  }
}
// the twin kinds are a report for the acting: only runs held TWIN.minDur (1 s) or longer count
const TWIN_KINDS = ['twin-hands', 'twin-pose'];
const TWIN_MIN = Number(args.get('twinmin') ?? 1.0);
for (let i = issues.length - 1; i >= 0; i--) if (TWIN_KINDS.includes(issues[i].kind) && issues[i].t1 - issues[i].t0 < TWIN_MIN - dt / 2) issues.splice(i, 1);
const UNIT: Record<string, string> = { tilt: 'rad', unoperated: 'm', 'doorway-closed': 'open short', 'foot-slide': 'm/s', 'cam-jump': 'rad', 'cam-overspeed': 'rad' };
const sev = (i: Issue) => {
  const w = TWIN_KINDS.includes(i.kind) ? 0.001 * (i.t1 - i.t0) : i.kind === 'framing' ? i.worst.depth * 0.1 : i.kind === 'tilt' ? i.worst.depth * 0.05 : i.kind === 'foot-slide' ? i.worst.depth * 0.05 : i.kind === 'doorway-closed' ? i.worst.depth * 0.1 : i.worst.depth;
  return w * Math.sqrt(i.n);
};
issues.sort((a, b) => sev(b) - sev(a));

// ---------------------------------------------------------------- 3. close-ups of the worst
type Cam = { pos: [number, number, number]; target: [number, number, number]; fov: number };
/** a debug camera on the spot: from the view hint (the person's front) turned toward the room's open side */
function closeCam(r: QARecord): Cam {
  const p = r.p;
  const hint = r.view ?? [0, 0, 1];
  const cands: [number, number, number][] = [];
  const base = Math.atan2(hint[0], hint[2]);
  // against a flat surface (a table or counter top, the floor), look along it to show how deep it sinks
  const flat = /table top|counter|floor|sill/.test(r.b) ? 0.06 : 0.45;
  for (const da of [0.6, -0.6, 0, 1.2, -1.2, Math.PI]) cands.push([Math.sin(base + da), flat, Math.cos(base + da)]);
  const room = { x0: -2.0, x1: 2.2, z0: -2.2, z1: 2.9 };
  const dist = 0.75;
  for (const d of cands) {
    const L = Math.hypot(...d);
    const pos: [number, number, number] = [p[0] + (d[0] / L) * dist, p[1] + (d[1] / L) * dist, p[2] + (d[2] / L) * dist];
    // stay inside the room (the camera-side wall hides itself), unless the spot is outside it
    const inside = p[0] > room.x0 && p[0] < room.x1 && p[2] > room.z0 && p[2] < room.z1;
    if (!inside || (pos[0] > room.x0 && pos[0] < room.x1 && pos[2] > room.z0 && pos[2] < room.z1 && pos[1] < 2.4)) return { pos, target: p, fov: 32 };
  }
  return { pos: [p[0], p[1] + 0.4, p[2] + 0.6], target: p, fov: 34 };
}
const fmt = (v: number[]) => v.map((x) => x.toFixed(3)).join(',');
// --issues 3,22,40 crops those (1-based, in the report's order) instead of the worst N
const pick = args.get('issues')?.split(',').map(Number);
const shown = pick ? pick.map((k) => issues[k - 1]).filter(Boolean) : issues.slice(0, nCrops);
// (a continuity record is cropped in its own aspect: the camera, and the faces cheated to it, differ by aspect)
const cropPortrait = (iss: Issue) => (ASPECT_KINDS.includes(iss.kind) ? /\bport\b/.test(iss.b) : portrait);
for (const P of [false, true]) {
  const group = shown.filter((iss) => cropPortrait(iss) === P);
  if (!group.length) continue;
  const [gw, gh] = P === portrait ? [cw, ch] : P ? [720, 1280] : [1280, 720];
  const crops: string[] = [];
  console.log(`rendering ${group.length} close-ups (${gw}x${gh})`);
  await withPage(gw, gh, '', async (page) => {
    await page.evaluate(() => (window.__toyQA!.fast = false));
    for (let i = 0; i < group.length; i++) {
      const iss = group[i];
      const r = iss.worst;
      const cam = closeCam(r);
      const num = issues.indexOf(iss) + 1;
      const tag = `${String(num).padStart(2, '0')}_${iss.kind}_${r.t.toFixed(2)}`;
      const label = `#${num} ${iss.kind}  ${r.a} × ${r.b}\n${r.t.toFixed(2)} s  ${TWIN_KINDS.includes(iss.kind) ? `${(iss.t1 - iss.t0).toFixed(1)} s held` : iss.kind === 'tilt' ? r.depth.toFixed(2) + ' rad' : iss.kind === 'cam-jump' || iss.kind === 'cam-overspeed' ? ((r.depth * 180) / Math.PI).toFixed(2) + '°' : iss.kind === 'strobe' || iss.kind === 'snap' ? r.depth.toFixed(1) + ' px' : (r.depth * 100).toFixed(1) + (UNIT[iss.kind] === 'm/s' ? ' cm/s' : UNIT[iss.kind] === 'open short' ? '% short of open' : ' cm')}`;
      const files: string[] = [];
      for (const which of ['shot', 'close'] as const) {
        await page.evaluate(
          ([c, m, l]) => {
            const q = window.__toyQA!;
            q.cam = c as Cam | null;
            q.mark = m as [number, number, number] | null;
            q.label = l as string;
          },
          [which === 'close' ? cam : null, which === 'close' ? r.p : null, which === 'close' ? label : `the shot at ${r.t.toFixed(2)} s`] as const,
        );
        const png = await grab(page, r.t, 'image/jpeg', 0.9);
        const f = join(out, 'crops', `${tag}_${which}.jpg`);
        writeFileSync(f, png);
        files.push(f);
      }
      const pair = join(out, 'crops', `${tag}.jpg`);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', files[0], '-i', files[1], '-filter_complex', P ? '[0:v][1:v]hstack=2' : '[0:v][1:v]vstack=2', '-q:v', '3', pair]);
      crops.push(pair);
      (iss as Issue & { crop?: string; cam?: Cam }).crop = pair;
      (iss as Issue & { crop?: string; cam?: Cam }).cam = cam;
      process.stdout.write(`  ${i + 1}/${group.length}\r`);
    }
    await page.evaluate(() => {
      const q = window.__toyQA!;
      q.cam = null;
      q.mark = null;
      q.label = '';
    });
  });
  process.stdout.write('\n');
  // one sheet of the close-ups (per aspect)
  if (crops.length > 1) {
    const cols = P ? Math.min(6, crops.length) : Math.min(4, crops.length);
    const sheet = join(out, `${video}-qa-sheet${P !== portrait ? (P ? '-port' : '-land') : ''}.jpg`);
    const inputs = crops.flatMap((f) => ['-i', f]);
    const n = crops.length;
    const scaled = crops.map((_, i) => `[${i}:v]scale=${P ? 480 : 640}:-1[v${i}]`).join(';');
    const layout = crops.map((_, i) => `${i % cols === 0 ? '0' : Array.from({ length: i % cols }, (_, k) => `w${k}`).join('+')}_${Math.floor(i / cols) === 0 ? '0' : Array.from({ length: Math.floor(i / cols) }, (_, k) => `h${k * cols}`).join('+')}`).join('|');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${scaled};${crops.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${n}:layout=${layout}:fill=black`, '-q:v', '3', sheet]);
    console.log('sheet', sheet);
  }
}
await browser.close();

// ---------------------------------------------------------------- 4. the report
const byKind = new Map<string, Issue[]>();
for (const i of issues) byKind.set(i.kind, [...(byKind.get(i.kind) ?? []), i]);
const amount = (i: Issue) => {
  const d = i.worst.depth;
  if (i.kind === 'tilt') return `${((d * 180) / Math.PI).toFixed(0)}°`;
  if (i.kind === 'cam-jump') return `${((d * 180) / Math.PI).toFixed(2)}° unexplained`;
  if (i.kind === 'cam-overspeed') return `${((d * 180) / Math.PI).toFixed(2)}° past the limit`;
  if (i.kind === 'overspeed') return `${(d * 100).toFixed(1)} cm past the limit`;
  if (i.kind === 'jump') return `${(d * 100).toFixed(1)} cm unexplained`;
  if (i.kind === 'head-whip') return `${d.toFixed(1)} rad/s`;
  if (i.kind === 'foot-slide') return `${(d * 100).toFixed(0)} cm/s`;
  if (i.kind === 'doorway-closed') return `${(d * 100).toFixed(0)}% short of open`;
  if (i.kind === 'lens-near' || i.kind === 'foreground' || i.kind === 'occluder' || i.kind === 'other-in-single') return `${(d * 100).toFixed(0)}% of the frame`;
  if (i.kind === 'face-hidden') return `${(d * 100).toFixed(0)}% of the face`;
  if (i.kind === 'face-away') return `${((d * 180) / Math.PI + 90).toFixed(0)}° from the lens`;
  if (i.kind === 'edge-prop') return `${(d * 100).toFixed(0)}% in frame`;
  if (i.kind === 'skin-through' || i.kind === 'cloth-through') return `${(d * 100).toFixed(1)} cm patch`;
  if (i.kind === 'iris-hidden') return `${(d * 100).toFixed(0)}% of the iris hidden`;
  if (i.kind === 'strobe' || i.kind === 'snap') return `${d.toFixed(1)} px between sub-frames`;
  if (TWIN_KINDS.includes(i.kind)) return `${(i.t1 - i.t0).toFixed(1)} s, ${(d * 100).toFixed(0)}% alike`;
  if (i.kind === 'lip-cross') return `${(d * 100).toFixed(0)}% of the mouth's columns`;
  if (i.kind === 'teeth-through' || i.kind === 'lid-through') return `${(d * 100).toFixed(2)}% of the face, ${i.worst.note?.match(/up to ([\d.]+ mm)/)?.[1] ?? ''}`;
  if (i.kind === 'framing') return /^face cut/.test(i.b) ? `${(d * 100).toFixed(0)}% of the face out` : `${(d * 100).toFixed(0)}% of the frame out of band`;
  if (i.kind === 'finger-through') return `${(d * 1000).toFixed(0)} mm`;
  return `${(d * 100).toFixed(1)} cm`;
};
const lines: string[] = [];
lines.push(`# Interaction QA: ${video}`, '');
lines.push(`Scanned ${duration.toFixed(1)} s at ${fps} fps${jumpAspects.length ? ` (and every frame at the renderer's sub-frames for jumps: ${jumpAspects.join(', ')})` : ''} on ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC. ${recs.length} suspect samples in ${issues.length} issues.`, '');
lines.push('| kind | issues | worst |', '|---|---|---|');
for (const [k, list] of byKind) lines.push(`| ${k} | ${list.length} | ${amount(list.reduce((a, b) => (b.worst.depth > a.worst.depth ? b : a)))} |`);
if (skinAspects.length) {
  lines.push('', `Skin-through scanned at ${skinFps} fps; each actor's frames on screen by view (back / three-quarters behind / side / front):`, '');
  for (const [asp, seen] of Object.entries(skinSeen)) lines.push(`- ${asp}: ${Object.entries(seen).map(([who, v]) => `${who} ${['back', 'three-quarters behind', 'side', 'front'].map((k) => v[k] ?? 0).join(' / ')}`).join('; ') || 'nobody'}`);
}
lines.push('', '## Issues, worst first', '', '| # | time (s) | kind | what | against | worst | at (s) | crop |', '|---|---|---|---|---|---|---|---|');
issues.forEach((i, k) => {
  const c = (i as Issue & { crop?: string }).crop;
  lines.push(`| ${k + 1} | ${i.t0.toFixed(2)}–${i.t1.toFixed(2)} | ${i.kind} | ${i.a} | ${i.b} | ${amount(i)} | ${i.worst.t.toFixed(2)} | ${c ? c.split('/').pop() : ''} |`);
});
lines.push('', '## Reproduce a close-up', '');
for (const [k, i] of issues.slice(0, nCrops).entries()) {
  const cam = (i as Issue & { cam?: Cam }).cam;
  if (!cam) continue;
  lines.push(`${k + 1}. ${i.kind} ${i.a} × ${i.b} at ${i.worst.t.toFixed(2)} s${i.worst.note ? ` (${i.worst.note})` : ''}:`, '   ```', `   npx tsx render/frames.ts --video ${video} --at ${i.worst.t.toFixed(2)} --q '&toyqa=1&qacam=${fmt([...cam.pos, ...cam.target, cam.fov])}&qamark=${fmt(i.worst.p)}' --out <dir>`, '   ```');
}
writeFileSync(join(out, `${video}-qa.md`), lines.join('\n') + '\n');
writeFileSync(join(out, `${video}-qa.json`), JSON.stringify({ video, fps, duration, issues, records: recs, skinSeen }, null, 1));
console.log(`report ${join(out, `${video}-qa.md`)}`);
for (const [k, list] of byKind) console.log(`  ${k.padEnd(15)} ${String(list.length).padStart(4)} issues, worst ${amount(list.reduce((a, b) => (b.worst.depth > a.worst.depth ? b : a)))}`);
// (the chunk deadlines' timers would hold the process open for minutes after the report)
process.exit(0);
