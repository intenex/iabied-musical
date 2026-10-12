// blocking state over time: npx tsx blk.mts 14 JUNE t0 t1 dt
const { loadScene } = await import('./scene.mts');
const [id, who, a, b, st] = process.argv.slice(2);
const scene = loadScene(id) as any;
for (let t = Number(a); t <= Number(b) + 1e-9; t += Number(st)) {
  const s = scene.blocking.at(t).actors[who];
  console.log(t.toFixed(4), JSON.stringify({ from: s.from, to: s.to, u: +s.u.toFixed(4), walkT: +(s.walkT ?? 0).toFixed(4), posture: s.posture, pU: +(s.postureU ?? 0).toFixed(4), hold: s.hold, present: s.present }));
}
