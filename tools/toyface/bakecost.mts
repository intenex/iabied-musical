// What the face's pieces cost to bake (ms, vertices, triangles), per character: the page-load cost of the head's mesh density.
//   npx tsx tools/toyface/bakecost.mts [june felix ...]      (run from the repo root, or a worktree's)
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const S = await import(R + '/src/cinema/look/toy/sculpt.ts');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['june', 'felix'];
for (const id of ids) {
  let total = 0;
  for (const piece of ['head', 'face', 'neck', 'lidU', 'lidD', 'lash', 'browL', 'teethU', 'tongue']) {
    const t0 = performance.now();
    const g = S.buildPiece(id, piece);
    const ms = performance.now() - t0;
    total += ms;
    console.log(`${id.padEnd(7)} ${piece.padEnd(7)} ${ms.toFixed(0).padStart(6)} ms  ${String(g.attrs.position.array.length / 3).padStart(7)} verts  ${String(g.index.length / 3).padStart(7)} tris`);
  }
  console.log(`${id.padEnd(7)} total   ${total.toFixed(0).padStart(6)} ms`);
}
