// lsched.mts <NN> <WHO> <t0> <t1>: LISTEN's beats in a window, then the upper face per 1/12 s (node only)
const R = process.cwd();
const { loadScene } = await import(R + '/tools/toycast/scene.mts');
const { actingOf } = await import(R + '/src/cinema/look/toy/acting.ts');
const [nn, who, a0, b0] = process.argv.slice(2);
const sc = loadScene(nn);
const A = actingOf(sc as any);
const t0 = Number(a0), t1 = Number(b0);
const L = A.listenTrack(who);
const inW = (a: number, b: number) => b >= t0 && a <= t1;
console.log('listens', L.listens.filter((x: any) => inW(x.t0, x.t1)).map((x: any) => `${x.t0.toFixed(2)}-${x.t1.toFixed(2)}`).join(' '));
console.log('aways  ', L.aways.filter((x: any) => inW(x.t0, x.t1)).map((x: any) => `${x.t0.toFixed(2)}-${x.t1.toFixed(2)}(${x.x.toFixed(2)},${x.y.toFixed(2)})`).join(' '));
console.log('reacts ', L.reacts.filter((x: any) => inW(x.t, x.t)).map((x: any) => `${x.t.toFixed(2)} ${x.mouth}/${x.head}`).join(' '));
console.log('curls  ', L.curls.filter((x: any) => inW(x.t0, x.t1)).map((x: any) => `${x.t0.toFixed(2)}-${x.t1.toFixed(2)}`).join(' '));
console.log('moves  ', L.moves.filter((x: any) => inW(x.t0, x.t1)).map((x: any) => `${x.t0.toFixed(2)}-${x.t1.toFixed(2)} ${x.kind} ${x.amp.toFixed(2)}`).join(' '));
console.log('blinks ', L.blinks.filter((x: number) => x >= t0 && x <= t1).map((x: number) => x.toFixed(2)).join(' '));
const f = (x: number) => x.toFixed(2).padStart(6);
for (let t = t0; t <= t1 + 1e-9; t += 1 / 12) {
  const u = A.upper(who, t), h = A.head(who, t), fa = A.face(who, t);
  console.log(t.toFixed(2), 'eye', f(u.eye.x), f(u.eye.y), ' head', f(u.head.yaw + h.yaw), f(u.head.pitch + h.pitch), f(u.head.roll + h.roll), ' acc', f(u.acc ?? 0), ' brow L', f(u.L.raise), f(u.L.worry), ' R', f(u.R.raise), f(u.R.worry), ' lids', f(u.lids), ' press', f(u.press), ' mL/mR', f(u.mouth.mL), f(u.mouth.mR), ' blink', f(A.blink(who, t)), ' curl', f(A.listenCurl(who, t)));
}
