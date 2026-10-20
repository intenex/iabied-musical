// Each eye's ask and turn as played in a scene (the browser; face.ts `&toyfacelog`), per frame: the look target in head
// space (x to the character's left, z forward, m), the eyes' own offset (FacePose.eyes.x), and per eye (L, R) the yaw
// asked, the lens's angle from the socket's axis, the side limit's weight and max, and the yaw turned (rad, in the eye's
// own frame: + toward its outer corner... see face.ts aimEyes). A walleye or a cross shows as the two turns disagreeing.
//   npx tsx tools/toyface/eyelog.mts --base http://127.0.0.1:5195 --video book-11 --who felix --from 35.4 --to 35.8 [--step 0.1] [--q '&toyeyeaim=0,1']
// pixar-face, run 5.
import { launch, openRenderPage } from '../../render/browser.ts';

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i].replace(/^--/, ''), process.argv[i + 1]);
const base = args.get('base') ?? 'http://127.0.0.1:5191';
const video = args.get('video') ?? 'book-11';
const who = args.get('who') ?? 'felix';
const a = Number(args.get('from') ?? 0), b = Number(args.get('to') ?? a + 1), st = Number(args.get('step') ?? 0.1);
const W = Number(args.get('w') ?? 640), H = Number(args.get('h') ?? 360);
const browser = await launch();
const { page } = await openRenderPage(browser, base, video, W, H, '&toyfacelog' + (args.get('q') ?? ''));
for (let t = a; t <= b + 1e-9; t += st) {
  const r = (await page.evaluate(async (tt) => {
    await window.__render(tt);
    return (globalThis as unknown as { __toyFaceLog?: Record<string, unknown> }).__toyFaceLog ?? {};
  }, t)) as Record<string, { tgt: number[] | null; eyesX: number; eyes?: { want: number; mx: number; kSide: number; yaw: number; pitch: number; lensYaw: number; toLens: number; toTgt: number; side: number }[] }>;
  const f = r[who];
  if (!f) { console.log(t.toFixed(2), '(not posed)'); continue; }
  const e = (f.eyes ?? []).map((x, i) => `${i ? 'R' : 'L'} want ${x.want.toFixed(2)} lens ${x.lensYaw.toFixed(2)} k ${x.kSide.toFixed(2)} max ${x.mx.toFixed(2)} -> ${x.yaw.toFixed(2)} (to lens ${x.toLens.toFixed(0)} deg, to target ${x.toTgt.toFixed(0)} deg, sideways ${x.side.toFixed(1)})`).join(' | ');
  console.log(t.toFixed(2), 'tgt', f.tgt ? f.tgt.map((v) => v.toFixed(2)).join(',') : '-', 'eyes.x', f.eyesX.toFixed(2), '|', e);
}
await browser.close();
