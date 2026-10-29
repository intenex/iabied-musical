// npx tsx tools/toyface/talksmile.mts <tree> <film> <SPEAKER> <t0> <t1> [smile] [fps]   (pixar-lips, 2026-10-29; no browser)
// L8 (face.ts TALK_SMILE) offline: the speech's channels (lipsyncAt) over a resting smile `smile` (FacePose.mouth.smile, as
// perform.ts's base smile and affect give it; default 0.4), through face.ts roundOver as the face plays it, frame by frame:
// the corners' pull L/R, the rounding (rnd) and mouthSide; then each rounded sound's dip in the pull (its least against the
// most in the 0.25 s either side). TOY_OFF=talksmile for the before. (The real face adds UPPER's mouth, the affect's frown and
// the laugh: `&toyfacelog` + tools/toyface/chlog.mts in a page has them all.)
import { readFileSync } from 'node:fs';
const [R0, film, id, a, b, smS, fpsS] = process.argv.slice(2);
const R = R0.replace(/\/$/, '');
const { lipsyncAt } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const { roundOver, ROUND_OVER } = await import(R + '/src/cinema/look/toy/face.ts');
const { zeroCh, addCh, mouthToCh } = await import(R + '/src/cinema/look/toy/face-rig.ts');
const { MOUTH_REST } = await import(R + '/src/cinema/look/toy/materials.ts');
const timing = JSON.parse(readFileSync(`${R}/public/show/timing/${film}.json`, 'utf8'));
const scene = { timing } as any;
const smile = Number(smS ?? 0.4), fps = Number(fpsS ?? 30);
const words = (timing.lines as any[]).filter((l) => l.speaker === id).flatMap((l) => l.words);
const rows: { t: number; L: number; R: number; rnd: number; side: number; w: string; keep: number; eKeep: number }[] = [];
for (let f = Math.round(Number(a) * fps); f <= Math.round(Number(b) * fps); f++) {
  const t = f / fps;
  const r = lipsyncAt(scene, id, t) as any;
  const c = zeroCh();
  mouthToCh({ ...MOUTH_REST, smile }, c);
  addCh(c, r.ch);
  const rnd = Math.min(1, c.lipPucker + ROUND_OVER.funnel * c.lipFunnel);
  const p0 = (c.lipCornerPullL + c.lipCornerPullR) / 2;
  // (the expression's own: the same face with the speech shapes' pull taken out, through the same roundOver)
  const e = { ...c, lipCornerPullL: Math.max(0, c.lipCornerPullL - r.pull[0]), lipCornerPullR: Math.max(0, c.lipCornerPullR - r.pull[1]) };
  const e0 = (e.lipCornerPullL + e.lipCornerPullR) / 2;
  roundOver(e, [0, 0]);
  const eKeep = e0 > 1e-4 ? (e.lipCornerPullL + e.lipCornerPullR) / 2 / e0 : 1;
  roundOver(c, r.pull);
  // (`keep`: the share of the pull the rounding leaves at this frame, roundOver's own cut alone)
  rows.push({ t, L: c.lipCornerPullL, R: c.lipCornerPullR, rnd, side: c.mouthSide, w: words.find((x: any) => t >= x.t0 - 0.05 && t <= x.t1 + 0.02)?.text ?? '', keep: p0 > 1e-4 ? (c.lipCornerPullL + c.lipCornerPullR) / 2 / p0 : 1, eKeep });
}
console.log(`TOY_OFF=${process.env.TOY_OFF ?? ''} smile ${smile}`);
if (process.env.V) for (const x of rows) console.log(x.t.toFixed(3), 'pullL', x.L.toFixed(3), 'pullR', x.R.toFixed(3), 'rnd', x.rnd.toFixed(2), 'side', x.side.toFixed(3), x.w);
// each rounded sound (a run of frames with rnd over 0.5): the pull's least in it (the mean of L and R) against the most within 0.25 s
const pull = (x: (typeof rows)[number]) => (x.L + x.R) / 2;
const dips: number[] = [], cuts: number[] = [], eCuts: number[] = [];
for (let i = 0; i < rows.length; i++) {
  if (rows[i].rnd <= 0.5 || (i > 0 && rows[i - 1].rnd > 0.5)) continue;
  let j = i;
  while (j + 1 < rows.length && rows[j + 1].rnd > 0.5) j++;
  const lo = Math.min(...rows.slice(i, j + 1).map(pull));
  const cut = 1 - Math.min(...rows.slice(i, j + 1).map((x) => x.keep));
  const eCut = 1 - Math.min(...rows.slice(i, j + 1).map((x) => x.eKeep));
  cuts.push(cut);
  eCuts.push(eCut);
  const near = rows.filter((x) => (x.t >= rows[i].t - 0.25 && x.t < rows[i].t) || (x.t > rows[j].t && x.t <= rows[j].t + 0.25)).map(pull);
  const hi = Math.max(0, ...near);
  if (hi > 0.05) {
    dips.push(1 - lo / hi);
    console.log(`  ${rows[i].t.toFixed(2)}-${rows[j].t.toFixed(2)} "${rows[i].w}" pull ${hi.toFixed(2)} -> ${lo.toFixed(2)}: dip ${(100 * (1 - lo / hi)).toFixed(0)}% (the rounding's own cut ${(100 * cut).toFixed(0)}%, the expression's ${(100 * eCut).toFixed(0)}%)`);
  }
}
const s = [...dips].sort((x, y) => x - y);
const cs = [...cuts].sort((x, y) => x - y), es = [...eCuts].sort((x, y) => x - y);
if (s.length) console.log(`rounded sounds ${s.length}: dip median ${(100 * s[Math.floor(s.length / 2)]).toFixed(0)}%, max ${(100 * s[s.length - 1]).toFixed(0)}%; the rounding's own cut median ${(100 * cs[Math.floor(cs.length / 2)]).toFixed(0)}%, max ${(100 * cs[cs.length - 1]).toFixed(0)}%; the expression's own cut median ${(100 * es[Math.floor(es.length / 2)]).toFixed(0)}%, max ${(100 * es[es.length - 1]).toFixed(0)}%; mouthSide max ${Math.max(...rows.map((x) => Math.abs(x.side))).toFixed(3)}`);
