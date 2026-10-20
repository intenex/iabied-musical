// esrc.mts <eyes.json> [who]: each gaze shift eyes.mts found, put down to its source in acting.ts's eye schedule (a dart,
// a thought cut or pause, a listener's away, a think, a drop) or, if none is near, the eye-line itself (perform.ts: a
// look change, a glance before a move, a held prop); then a count per source (node only; run from the tree that made the json)
import { readFileSync } from 'node:fs';
const R = process.cwd();
const { loadScene } = await import(R + '/tools/toycast/scene.mts');
const { actingOf } = await import(R + '/src/cinema/look/toy/acting.ts');
const [jp, whoArg] = process.argv.slice(2);
const rep = JSON.parse(readFileSync(jp, 'utf8'));
const sc = loadScene(String(rep.video).replace('book-', ''));
const A = actingOf(sc as any);
const NEAR = 0.07;
for (const [id, a] of Object.entries<any>(rep.actors)) {
  if (whoArg && whoArg !== id) continue;
  const E = A.eyeTrack(id);
  const count: Record<string, number> = {};
  const rows: string[] = [];
  for (const s of a.shifts) {
    const t = s.t0;
    const src: string[] = [];
    for (const d of E.darts) if (Math.abs(d.t - t) < NEAR) src.push(d.y < 0 ? 'dart-mouth' : 'dart');
    for (const c of E.cuts) {
      const k = c.slow ? 'pause' : Math.abs(c.t1 - c.t0 - 0.32) < 0.01 ? 'life-look' : 'cut';
      if (Math.abs(c.t0 - t) < NEAR) src.push(k + '-out');
      if (Math.abs(c.t1 - t) < NEAR + 0.05) src.push(k + '-back');
    }
    for (const w of E.aways) {
      if (Math.abs(w.t0 - t) < NEAR) src.push('away-out');
      if (Math.abs(w.t1 - t) < NEAR + 0.05) src.push('away-back');
    }
    for (const k of E.thinks) if (Math.abs(k.t0 - t) < 0.2 || Math.abs(k.t1 - t) < 0.2) src.push('think');
    for (const d of E.drops) if (Math.abs(d.t0 - t) < 0.15 || Math.abs(d.t1 - t) < 0.3) src.push('drop');
    const key = src.length ? [...new Set(src)].join('+') : 'eye-line';
    count[key] = (count[key] ?? 0) + 1;
    rows.push(`${t.toFixed(2)} ${String(s.amp).padStart(6)} ${key}`);
  }
  console.log(`${rep.video} ${id} ${rep.a}-${rep.b}: ${a.shifts.length} shifts; ` + Object.entries(count).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', '));
  for (const r of rows) console.log('   ' + r);
}
