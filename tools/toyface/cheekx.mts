// A face morph's displacement along a row across the left cheek, on the skin (head space, mm), and its slope: where a
// shape's edge creases the skin. pixar-face, 2026-10-18.
//   npx tsx tools/toyface/cheekx.mts june cheekRaiseL,lipCornerPullL [dy off the cheek's centre, m]
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const SF = await import(R + '/src/cinema/look/toy/sculpt-face.ts');
const RIG = await import(R + '/src/cinema/look/toy/rig.ts');
const id = (process.argv[2] ?? 'june') as 'june';
const morphs = (process.argv[3] ?? 'cheekRaiseL').split(',');
const F = RIG.FACE[id];
const fields = SF.faceFields(id) as Record<string, (x: number, y: number, z: number, s: number) => number[]>;
const head = SF.headSculpt(id).eval;
const y = F.cheek.c[1] + Number(process.argv[4] ?? 0);
console.log(id, 'cheek c', F.cheek.c, 'r', F.cheek.r, 'row y', y.toFixed(3));
let prev = 0;
for (let x = 0.0; x <= 0.12; x += 0.004) {
  const z = SF.frontZ(head, x, y);
  if (z <= -0.29) break;
  const d = [0, 0, 0];
  for (const m of morphs) { const v = fields[m](x, y, z, 1); for (let i = 0; i < 3; i++) d[i] += v[i]; }
  const mag = Math.hypot(d[0], d[1], d[2]);
  console.log(`x ${(x * 1000).toFixed(0).padStart(4)} z ${(z * 1000).toFixed(0).padStart(4)}  d ${d.map((v) => (v * 1000).toFixed(2).padStart(6)).join(' ')}  |d| ${(mag * 1000).toFixed(2).padStart(5)}  slope ${((mag - prev) / 0.004).toFixed(3)}`);
  prev = mag;
}
