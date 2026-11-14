// roomsweep.mts <base> <out.json> [extra query] [film…]: every film's shots at their start, middle and end, in 16:9 and
// 9:16: the played camera (look.ts window.__toyPlayed) against the room's walls, its solids and the line to the subject's
// head, and the subject's head against the frame. Prints each violation and the counts; the raw samples go to <out.json>.
// REUSE=<a.json,b.json>: the tests again on samples already taken. WT=<tree> (default: this one). JOBS=<pages at once> (default 5). ASP=land|port: one aspect only. `'&toyr3safe=0'` as the extra query: the before.
import { writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const WT = process.env.WT ?? fileURLToPath(new URL('../..', import.meta.url));
const { launch, openRenderPage } = await import(WT + '/render/browser.ts');
const { ROOM, PORCH, HALL, DOOR, DOORWAY, insideSolid } = await import(WT + '/src/cinema/look/toy/set-layout.ts');
const [base, out, extra = '', ...only] = process.argv.slice(2);
const films = only.length ? only : readdirSync(WT + '/public/show/audio').filter((f) => f.endsWith('.m4a')).map((f) => f.replace(/\.m4a$/, '')).sort();
type V3 = [number, number, number];
interface Rec { film: string; asp: string; t: number; t0: number; t1: number; kind: string; subject?: string; other?: string; pos: V3; target: V3; fov: number; pull?: number; rise?: number; swing?: number; wide?: number; heads: Record<string, { head: V3; eye: V3; crown: V3 }> }
const recs: Rec[] = [];
const jobs: [string, string, number, number][] = [];
for (const v of films) for (const [asp, w, h] of [['land', 480, 270], ['port', 270, 480]] as const) if (!process.env.ASP || process.env.ASP === asp) jobs.push([v, asp, w, h]);
// (REUSE=<a.json,b.json>: no sweep, the tests again on samples already taken)
const reuse = process.env.REUSE?.split(',');
if (reuse) for (const f of reuse) recs.push(...(JSON.parse(readFileSync(f, 'utf8')) as Rec[]));
const browser = reuse ? null : await launch();
async function run() {
  if (!browser) return;
  for (;;) {
    const j = jobs.shift();
    if (!j) return;
    const [v, asp, w, h] = j;
    try {
      const { page, duration } = await openRenderPage(browser, base, v, w, h, '&toysamples=1' + extra);
      const at = async (t: number) => {
        await page.evaluate((x: number) => (window as any).__render(x), t);
        return (await page.evaluate(() => (window as any).__toyPlayed)) as Omit<Rec, 'film' | 'asp' | 't'> | undefined;
      };
      let t = 0.02, n = 0;
      while (t < duration - 0.05) {
        const p = await at(t);
        if (!p || p.pos === undefined) { t += 0.5; continue; }
        const a = Math.max(p.t0 + 0.04, 0.02), b = Math.min(p.t1, duration) - 0.06;
        for (const ts of [a, (a + b) / 2, b]) {
          if (ts < 0 || ts > duration) continue;
          const q = await at(ts);
          if (q && q.pos && Math.abs(q.t0 - p.t0) < 0.01) recs.push({ film: v, asp, t: +ts.toFixed(2), ...q });
        }
        n++;
        t = Math.max(t + 0.25, p.t1 + 0.03);
      }
      await page.close();
      console.error(`swept ${v} ${asp}: ${n} shots`);
    } catch (e) {
      console.log(`FAILED ${v} ${asp}: ${(e as Error).message.split('\n')[0]}`);
    }
  }
}
await Promise.all(Array.from({ length: +(process.env.JOBS ?? 5) }, run));
await browser?.close();
// (one of each sample: a shot whose end the page reports short is met again)
{
  const seen = new Set<string>();
  const uniq = recs.filter((r) => { const k = `${r.film}|${r.asp}|${r.t0}|${r.t}`; if (seen.has(k)) return false; seen.add(k); return true; });
  recs.length = 0;
  recs.push(...uniq);
}
if (!reuse) writeFileSync(out, JSON.stringify(recs));

// ---- the tests
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** a point in the frame: x, y in -1..1 (y up), z its depth (m) */
function project(r: Rec, q: V3, aspect: number) {
  const f = norm(sub(r.target, r.pos)), rt = norm(cross(f, [0, 1, 0])), up = cross(rt, f);
  const d = sub(q, r.pos), z = dot(d, f), tv = Math.tan((r.fov * Math.PI) / 360);
  return { x: dot(d, rt) / (z * tv * aspect), y: dot(d, up) / (z * tv), z };
}
const inBox = (p: V3, b: { x0: number; x1: number; z0: number; z1: number }) => p[0] > b.x0 - 0.15 && p[0] < b.x1 + 0.15 && p[2] > b.z0 && p[2] < b.z1;
const viol: Record<string, string[]> = { wall: [], solid: [], sight: [], crown: [], edge: [], cover: [] };
for (const r of recs) {
  const aspect = r.asp === 'land' ? 16 / 9 : 9 / 16;
  const id = `${r.film} ${r.asp} shot ${r.t0.toFixed(2)} ${r.kind} ${r.subject ?? ''} at ${r.t}`;
  const moved = `pull ${(r.pull ?? 1).toFixed(2)} swing ${(r.swing ?? 0).toFixed(2)} rise ${(r.rise ?? 0).toFixed(2)}`;
  const p = r.pos;
  // (a camera out on the landing or in the hall, looking in through a door, is a plan's own)
  const outdoors = inBox(p, PORCH) || inBox(p, HALL);
  if (!outdoors && (p[0] < ROOM.left + 0.02 || p[0] > ROOM.right - 0.02 || p[2] < ROOM.back + 0.02 || p[1] > ROOM.ceiling - 0.02 || p[1] < 0.05)) viol.wall.push(`${id}: lens ${p.map((x) => x.toFixed(2))} outside the room (${moved})`);
  const so = insideSolid(p[0], p[1], p[2], 0);
  if (so) viol.solid.push(`${id}: lens ${p.map((x) => x.toFixed(2))} inside ${so} (${moved})`);
  const face = r.kind === 'close' || r.kind === 'single' || r.kind === 'ots';
  const s = r.subject ? r.heads[r.subject] : undefined;
  if (!face || !s) continue;
  // the line to the head: no wall or solid on it (to 0.3 m short of the head)
  const d = sub(s.head, p), L = Math.hypot(...d);
  let hit = '';
  // (a line that leaves through the open front door or the hall's doorway, to someone out there, crosses no wall)
  const through = (wallX: number, o: { z0: number; z1: number; height: number }) => {
    if ((p[0] - wallX) * (s.head[0] - wallX) >= 0) return false;
    const k = (wallX - p[0]) / d[0], z = p[2] + d[2] * k, y = p[1] + d[1] * k;
    return z > o.z0 && z < o.z1 && y < o.height;
  };
  const byDoor = through(ROOM.right, DOOR) || through(ROOM.left, DOORWAY);
  for (let t = 0; t < L - 0.3 && !hit; t += 0.03) {
    const q: V3 = [p[0] + (d[0] * t) / L, p[1] + (d[1] * t) / L, p[2] + (d[2] * t) / L];
    if (!outdoors && !byDoor && (q[0] < ROOM.left || q[0] > ROOM.right || q[2] < ROOM.back)) hit = 'a wall';
    else if (q[0] > ROOM.left && q[0] < ROOM.right) hit = insideSolid(q[0], q[1], q[2], 0) ?? '';
  }
  if (hit) viol.sight.push(`${id}: ${hit} between the lens ${p.map((x) => x.toFixed(2))} and the head (${moved})`);
  // the head in the frame: the crown under the top, the head's sides inside the edges (ots: the subject only)
  const c = project(r, s.crown, aspect), e = project(r, s.eye, aspect), h = project(r, s.head, aspect);
  const rad = 0.11 / (h.z * Math.tan((r.fov * Math.PI) / 360));
  if (c.y > 1.0) viol.crown.push(`${id}: the crown is ${(((c.y - 1) / 2) * 100).toFixed(0)}% of the frame over its top (eyes at ${(((1 - e.y) / 2) * 100).toFixed(0)}%)`);
  if (Math.abs(h.x) + rad / aspect > 1.0 || e.y < -1 || e.y > 1) viol.edge.push(`${id}: the head is cut by the frame's side (centre at x ${h.x.toFixed(2)})`);
  // another head in front of the subject's (not an OTS's foreground shoulder: its own head)
  for (const [oid, o] of Object.entries(r.heads)) {
    if (oid === r.subject) continue;
    const oh = project(r, o.head, aspect);
    if (oh.z < 0.05 || oh.z > h.z) continue;
    const orad = 0.11 / (oh.z * Math.tan((r.fov * Math.PI) / 360));
    const dist = Math.hypot((oh.x - h.x) * aspect, oh.y - h.y);
    if (dist < rad + orad * 0.6) viol.cover.push(`${id}: ${oid}'s head covers the subject's (${dist.toFixed(2)} apart, radii ${rad.toFixed(2)} ${orad.toFixed(2)})`);
    else if (r.kind !== 'ots' && Math.abs(oh.x) < 1 + orad / aspect && Math.abs(oh.y) < 1 + orad && Math.abs(oh.x) > 1 - orad / aspect) viol.cover.push(`${id}: ${oid}'s head pokes in at the frame's side (x ${oh.x.toFixed(2)})`);
  }
}
for (const [k, v] of Object.entries(viol)) {
  console.log(`== ${k}: ${v.length} samples, ${new Set(v.map((x) => x.split(' at ')[0])).size} shots`);
  for (const x of v) console.log('  ' + x);
}
console.log(`SAMPLES ${recs.length} FILMS ${films.length}`);
process.exit(0);
