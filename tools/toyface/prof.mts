// The head's and the neck's outer profile in a y-z section at x = X (head space, mm), from a centre behind the chin:
// "NECK OUT" where the neck piece lies outside the head (the throat seen). pixar-face, 2026-10-18.
//   X=0 npx tsx tools/toyface/prof.mts felix        (run from the repo root, or a worktree's)
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const SF = await import(R + '/src/cinema/look/toy/sculpt-face.ts');
const RIG = await import(R + '/src/cinema/look/toy/rig.ts');
const id = (process.argv[2] ?? 'felix') as 'felix';
const X = Number(process.env.X ?? 0);
const head = SF.headSculpt(id).eval;
const J = RIG.bindJoints(id), hs = RIG.DIMS[id].headScale;
const neckF = SF.neckField(id).eval;
const neck = (x: number, y: number, z: number) => neckF(x * hs + J.head[0], y * hs + J.head[1], z * hs + J.head[2]) / hs;
const c = [0.04, -0.005];
const out = (f: (x: number, y: number, z: number) => number, a: number) => {
  const dy = -Math.cos(a), dz = Math.sin(a);
  for (let r = 0.25; r > 0; r -= 0.0005) if (f(X, c[0] + dy * r, c[1] + dz * r) < 0) return [c[0] + dy * r, c[1] + dz * r];
  return null;
};
const f = (p: number[] | null) => (p ? `(${(p[0] * 1000).toFixed(0).padStart(4)}, ${(p[1] * 1000).toFixed(0).padStart(4)})` : '      -     ');
for (let deg = 90; deg >= -100; deg -= 5) {
  const a = (deg * Math.PI) / 180; // 90 forward, 0 straight down, -90 back
  const h = out(head, a), n = out(neck, a);
  const rh = h ? Math.hypot(h[0] - c[0], h[1] - c[1]) : 0, rn = n ? Math.hypot(n[0] - c[0], n[1] - c[1]) : 0;
  console.log(`${String(deg).padStart(4)}°  head (y, z) ${f(h)}  neck ${f(n)}  ${rn > rh + 0.001 ? 'NECK OUT' : ''}`);
}
console.log('jawCut', JSON.stringify(SF.APPEAL[id].jawCut), 'neckR', RIG.DIMS[id].neckR);
