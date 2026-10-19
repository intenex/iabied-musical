// print the acting schedule of a scene: npx tsx sched.mts 01
const R = process.cwd();
const { loadScene } = await import(R + '/tools/toycast/scene.mts');
const { actingOf } = await import(R + '/src/cinema/look/toy/acting.ts');
const sc = loadScene(process.argv[2]);
const a = actingOf(sc as any);
for (const id of sc.cast) {
  const ph = a.phrases(id);
  console.log(`== ${id}: ${ph.length} phrases, ${ph.reduce((n: number, p: any) => n + p.strokes.length, 0)} strokes, blinks ${a.blinkTimes(id).length}`);
  for (const p of ph) console.log(`  ${p.hand} ${p.t0.toFixed(2)}-${p.t1.toFixed(2)}: ` + p.strokes.map((s: any) => `${s.big ? 'BIG:' : ''}${s.kind}${s.n ? s.n : ''}@${s.tS.toFixed(2)}"${s.word}"`).join(' '));
}
