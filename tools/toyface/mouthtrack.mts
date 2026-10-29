// npx tsx tools/toyface/mouthtrack.mts --video book-19 --from 50.2 --to 58.3 --out <track.json> [--aspect land|port]
//        [--fps 30] [--base http://127.0.0.1:5281] [--q '&toyoff=...']   (pixar-lips, 2026-10-29)
// Where each character's mouth is on screen, frame by frame, for tools/toyface/lipsclip.py's mouth crops: the page's QA
// (?toyqa=1, qa.ts cheeks()) projects the face's points through the shot's camera. Writes
//   { video, aspect, fps, frames: [{ t, shot, actors: { <actor>: { u, v, faceH, facing } } }] }
// u, v: the mouth's place in the frame (0..1 from the top left); faceH: the face's height (crown to chin) in frame heights.
// Renders at a small size (the shots are the same at any size of one aspect). Chrome for Testing (render/browser.ts).
import { writeFileSync } from 'node:fs';
import { launch, openRenderPage } from '../../render/browser.ts';

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) {
    const n = process.argv[i + 1];
    if (!n || n.startsWith('--')) args.set(a.slice(2), 'true');
    else (args.set(a.slice(2), n), i++);
  }
}
const video = args.get('video')!;
const from = Number(args.get('from') ?? 0), to = Number(args.get('to') ?? from + 4);
const fps = Number(args.get('fps') ?? 30);
const aspect = args.get('aspect') ?? 'land';
const [w, h] = aspect === 'port' ? [180, 320] : [320, 180];
const base = args.get('base') ?? 'http://127.0.0.1:5281';
const out = args.get('out')!;
const browser = await launch();
try {
  const { page } = await openRenderPage(browser, base, video, w, h, `&toyqa=1${args.get('q') ?? ''}`, true);
  const frames: unknown[] = [];
  for (let f = Math.round(from * fps); f <= Math.round(to * fps); f++) {
    const t = f / fps;
    const r = (await page.evaluate((tt) => window.__toyQA!.cheeks(tt), t)) as { shot: string; actors: { actor: string; faceH: number; pts: Record<string, { u: number; v: number; facing: number }> }[] };
    const actors: Record<string, { u: number; v: number; faceH: number; facing: number }> = {};
    for (const a of r.actors) {
      const m = a.pts.mouth;
      if (m && Number.isFinite(m.u)) actors[a.actor] = { u: +m.u.toFixed(4), v: +m.v.toFixed(4), faceH: +a.faceH.toFixed(4), facing: m.facing };
    }
    frames.push({ t: +t.toFixed(4), shot: r.shot, actors });
    if (f % 30 === 0) process.stdout.write(`  ${t.toFixed(1)} s\r`);
  }
  writeFileSync(out, JSON.stringify({ video, aspect, fps, frames }));
  console.log(`\nwrote ${out} (${frames.length} frames)`);
} finally {
  await browser.close();
}
