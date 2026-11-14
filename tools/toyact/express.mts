// print the attitude track of a scene (express.ts): npx tsx tools/toyact/express.mts 01 [t ...]
// with times: the pose at each (the attitude, its weight, the brow channels, the head and the body)
const R = process.cwd();
const { loadScene } = await import(R + '/tools/toycast/scene.mts');
const { expressKeys, expressAt } = await import(R + '/src/cinema/look/toy/express.ts');
const sc = loadScene(process.argv[2]);
const ts = process.argv.slice(3).map(Number);
for (const id of sc.cast) {
  const ks = expressKeys(sc as any, id);
  console.log(`== ${id}: ${ks.length} keys`);
  if (!ts.length) for (const k of ks) console.log(`  ${k.t.toFixed(2).padStart(7)}  on ${k.on.toFixed(2)}  ${k.name} x${k.k}`);
  for (const t of ts) {
    const p = expressAt(sc as any, id, t);
    const ch = Object.entries(p.ch).filter(([, v]) => Math.abs(v as number) > 0.02).map(([k, v]) => `${k} ${(v as number).toFixed(2)}`).join(', ');
    console.log(`  t ${t}: ${p.name} k ${p.k.toFixed(2)} neg ${p.neg.toFixed(2)} | head p ${p.head.pitch.toFixed(3)} r ${p.head.roll.toFixed(3)} | lean ${p.body.lean.toFixed(3)} shrug ${p.body.shrug.toFixed(2)} | ${ch}`);
  }
}
