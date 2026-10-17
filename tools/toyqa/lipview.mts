// LIP VIEW: what the lip-cross check sees (qa.ts FACE_QA.lip*, __toyQA.lipView), beside a close-up of the same mouth.
//   npx tsx tools/toyqa/lipview.mts <video> <t,t,...> <out> [--base http://127.0.0.1:5178] [--actor JUNE] [--q '&toysamples=4']
//     [--faceqa lipW:384,lipH:256,lipDepth:0.002] (FACE_QA overrides for the view) [--tick 2] (mm)
// At each time and for each figure with the split face: <out>/<video>_<t>_<ACTOR>_view.png (the frontal ID view, --scale 3x: red the
// upper lip, blue the lower, grey the rest of the face, black a back face; a yellow tick under each column the check counts
// as crossed), <out>/<video>_<t>_<ACTOR>_close.png (a camera straight in front of the mouth, as it renders) and lipview.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('../..', import.meta.url));
const { launch, openRenderPage, grab } = await import(join(R, 'render/browser.ts'));
const argv = process.argv.slice(2);
const [video, tsArg, out] = argv;
const opt = (k: string, d: string) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const base = opt('base', 'http://127.0.0.1:5178');
const only = opt('actor', '');
const q = opt('q', '&toysamples=4');
/** the frontal view's scale in the PNG */
const SCALE = Number(opt('scale', '3'));
/** the threshold the check uses (FACE_QA.lipDepth, mm), for the ticks */
const TICK_MM = Number(opt('tick', '1.5'));
mkdirSync(out, { recursive: true });
const browser = await launch();
const faceqa = opt('faceqa', '');
const { page } = await openRenderPage(browser, base, video, 640, 360, `&toyqa=1${faceqa ? `&faceqa=${faceqa}` : ''}`);
type V = { actor: string; rows: string[]; pxM: number; cols: number[]; both: number; crossed: number; worst: number; cam: number[] };
const all: { t: number; views: V[] }[] = [];
for (const t of tsArg.split(',').map(Number)) {
  const views: V[] = (await page.evaluate((t: number) => (window as any).__toyQA.lipView(t), t)).filter((v: V) => !only || v.actor === only);
  all.push({ t, views });
  for (const v of views) {
    const h = v.rows.length, w = v.rows[0].length, H = h + 3;
    const px = Buffer.alloc(w * SCALE * H * SCALE * 3);
    const col: Record<string, number[]> = { U: [220, 60, 60], L: [60, 110, 230], '.': [150, 150, 150], b: [20, 20, 20], ' ': [255, 255, 255] };
    for (let y = 0; y < H; y++)
      for (let x = 0; x < w; x++) {
        const c = y < h ? col[v.rows[y][x]] : y === h + 1 && v.cols[x] >= TICK_MM ? [240, 200, 0] : [255, 255, 255];
        for (let a = 0; a < SCALE; a++)
          for (let b = 0; b < SCALE; b++) {
            const i = ((y * SCALE + a) * w * SCALE + x * SCALE + b) * 3;
            px[i] = c[0];
            px[i + 1] = c[1];
            px[i + 2] = c[2];
          }
      }
    const stem = join(out, `${video}_${t.toFixed(2)}_${v.actor}`);
    writeFileSync(`${stem}_view.ppm`, Buffer.concat([Buffer.from(`P6 ${w * SCALE} ${H * SCALE} 255\n`), px]));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${stem}_view.ppm`, `${stem}_view.png`]);
    console.log(`${t.toFixed(2)} ${v.actor}: crossed ${v.crossed}/${v.both} columns, worst ${(v.worst * 1000).toFixed(1)} mm (1 px = ${(v.pxM * 1000).toFixed(2)} mm)`);
  }
}
await page.close();
for (const { t, views } of all)
  for (const v of views) {
    const { page: p } = await openRenderPage(browser, base, video, 1080, 1080, `${q}&toycam=${v.cam.join(',')}`);
    writeFileSync(join(out, `${video}_${t.toFixed(2)}_${v.actor}_close.png`), await grab(p, t, 'image/png'));
    await p.close();
  }
writeFileSync(join(out, 'lipview.json'), JSON.stringify(all, null, 1));
await browser.close();
process.exit(0);
