// Steps in the head's field: the front surface z(x) at a few heights, where it jumps between neighbouring x (a culling step in
// the sculpt reads as a crack down the face under a side light). Prints each jump over TOL (m).
//   npx tsx tools/toyface/seams.mts june        (run from the repo root, or a worktree's)
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const SF = await import(R + '/src/cinema/look/toy/sculpt-face.ts');
const id = (process.argv[2] ?? 'june') as 'june';
const f = SF.headSculpt(id).eval;
const TOL = Number(process.env.TOL ?? 0.00003), dx = 0.00025;
let n = 0;
for (let y = 0.03; y <= 0.26; y += 0.01) {
  let prev = NaN, prevSlope = NaN;
  for (let x = -0.1; x <= 0.1; x += dx) {
    const z = SF.frontZ(f, x, y, 0.2, -0.1);
    const slope = z - prev;
    if (Number.isFinite(prevSlope) && Math.abs(slope - prevSlope) > TOL && Math.abs(slope) < 0.002) {
      console.log(`y ${y.toFixed(2)}  x ${x.toFixed(4)}  z ${z.toFixed(5)}  kink ${((slope - prevSlope) * 1e6).toFixed(0)} um`);
      n++;
    }
    prevSlope = slope;
    prev = z;
  }
}
console.log(n, 'kinks');
