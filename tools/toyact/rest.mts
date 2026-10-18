const R = process.cwd();
const { loadScene } = await import(R + '/tools/toycast/scene.mts');
const { restScheduleOf } = await import(R + '/src/cinema/look/toy/perform.ts');
const sc = loadScene(process.argv[2]);
for (const id of sc.cast) {
  const s = restScheduleOf(sc as any, id);
  console.log(id, s.ts.map((t: number, i: number) => `${t.toFixed(1)}:${s.v[i]}`).filter((_: string, i: number) => s.ts[i] < sc.timing.duration).join(' '));
}
