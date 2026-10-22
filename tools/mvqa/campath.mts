// CAMERA PATH PROBE for a Cinema film: poses every frame WITHOUT rendering (no GL) and logs the camera, one JSON
// line per frame, so tools/mvqa/camana.py can measure how the camera moves (screen px per frame, kinks, pops, whips).
//   npx tsx tools/mvqa/campath.mts --video ladder-3d --base http://127.0.0.1:5248 [--from 0 --to <end>] [--fps 30]
//                                  [--w 384 --h 216] > cam.jsonl          (--w 216 --h 384 for the 9:16 framing)
//   python3 tools/mvqa/camana.py cam.jsonl                                  (per-shot report; see its header)
// Needs a DEV server (vite): it patches the page's Cinema.prototype.frame through /src/cinema/cinema.ts, so each
// frame runs only the section's update() for one sub-frame at the frame's time and records the camera's base pose
// (position, view and up vectors, fov, focus, aperture). The whole 3.5 min film takes a few minutes after the page
// loads. The w/h only pick the aspect (portrait framings); the size doesn't matter. If the dev server reloads the
// page mid-run (an edit), it reopens and carries on. Built for No. 17's polish pass (docs/progress/mv/17.md).
import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('../..', import.meta.url));
const { launch, openRenderPage } = await import(R + 'render/browser.ts');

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
  console.error('usage: npx tsx tools/mvqa/campath.mts --video <id> --base <dev server> [--from s --to s] [--fps 30] [--w 384 --h 216]');
  process.exit(2);
}
const fps = Number(args.get('fps') ?? 30);
const w = Number(args.get('w') ?? 384);
const h = Number(args.get('h') ?? 216);
/** frames per page.evaluate round trip */
const BATCH = 60;

const browser = await launch();
let duration = 0;
async function open() {
  const r = await openRenderPage(browser, base, video!, w, h, '&samples=1');
  duration = r.duration;
  await r.page.evaluate(async () => {
    // Resolve this dev-server URL inside the browser, not against the host filesystem.
    const cinemaModuleUrl: string = '/src/cinema/cinema.ts';
    const m: any = await import(cinemaModuleUrl);
    const P = m.Cinema.prototype;
    (globalThis as any).__camRows = [];
    P.frame = function (t: number, update: any) {
      update({ t, frameT: t, k: 0, n: 1 });
      const c = this.camera;
      const V = c.position.constructor;
      const d = new V(0, 0, -1).applyQuaternion(c.quaternion);
      const u = new V(0, 1, 0).applyQuaternion(c.quaternion);
      (globalThis as any).__camRows.push({ t, p: [c.position.x, c.position.y, c.position.z], d: [d.x, d.y, d.z], u: [u.x, u.y, u.z], fov: this.lens.fov, focus: this.lens.focus, ap: this.lens.aperture });
    };
  });
  return r.page;
}
let page = await open();
const from = Number(args.get('from') ?? 0);
const to = Number(args.get('to') ?? duration);
console.log(JSON.stringify({ meta: { video, w, h, fps, from, to } }));
const N = Math.round((to - from) * fps);
for (let i0 = 0; i0 <= N; i0 += BATCH) {
  const ts: number[] = [];
  for (let i = i0; i < Math.min(N + 1, i0 + BATCH); i++) ts.push(from + i / fps);
  let rows: unknown[] = [];
  for (let attempt = 0; ; attempt++) {
    try {
      rows = await page.evaluate(async (ts: number[]) => {
        (globalThis as any).__camRows = [];
        for (const t of ts) await (window as any).__render(t);
        return (globalThis as any).__camRows;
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
  for (const r of rows) console.log(JSON.stringify(r));
}
await browser.close();
