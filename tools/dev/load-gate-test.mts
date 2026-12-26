// The load gate's own test (render/load.ts), with real test browsers on blank pages (no GPU work). It uses its own state
// folder, so it never touches the machine's real gate:
//   IABIED_LOAD_DIR=/tmp/iabied-load-test npx tsx tools/dev/load-gate-test.mts
// Checks: the cap makes a launch wait; a browser over a lowered cap pauses between evaluates and carries on; a page that
// never answers fails its evaluate and loses its browser; a browser whose owner was killed goes; slots are released.
// Waiters take a free slot in the order they came.
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { launch } from '../../render/browser.ts';
import { LOAD_DIR, state, acquire, release } from '../../render/load.ts';
const cfg = (cap: number, more: object = {}) => writeFileSync(`${LOAD_DIR}/config.json`, JSON.stringify({ ...more, away: cap, present: cap, busy: cap, yield: cap, yieldDelayMs: 0, busyGpu: 1e6, yieldGpu: 1e6, busyCpu: 1e6, holdCpu: 1e6, busyWs: 1e6, holdWs: 1e6, busyLoad: 1e6, holdLoad: cap ? 1e6 : 0, sampleMs: 500, gpuSoft: 1000 })); // (cap 0: hold)
const T0 = Date.now(); const s = () => ((Date.now() - T0) / 1000).toFixed(1);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ok = (name: string, pass: boolean, extra = '') => console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${extra}`);
if (LOAD_DIR === '/tmp/iabied-load') { console.error('set IABIED_LOAD_DIR to a test folder first'); process.exit(2); }
mkdirSync(LOAD_DIR, { recursive: true });
if (process.argv[2] === 'child') {
  const br = await launch();
  console.log('child up');
  // (a long job's child: it reports every evaluate, so the parent sees it pause and carry on)
  if (process.argv[3] === 'tick') { const pg = await br.newPage(); for (;;) { await pg.evaluate(() => 1); console.log('tick'); await sleep(250); } }
  await sleep(600_000);
}
cfg(2);
// 1. the cap: the third launch waits until one closes
const a = await launch(); const b = await launch();
let cUp = 0; const cP = launch().then((x) => { cUp = Date.now(); return x; });
await sleep(6000);
ok('third launch waits at cap 2', cUp === 0, `slots ${readdirSync(`${LOAD_DIR}/slots`).length}, state cap ${state().cap}`);
const tClose = Date.now(); await a.close();
const c = await cP;
ok('third launch starts after a close', cUp >= tClose, `${((cUp - tClose) / 1000).toFixed(1)} s after`);
const ps = execFileSync('ps', ['-axo', 'command=']).toString();
ok('browsers carry the owner and slot tags', ps.includes(`--iabied-owner=${process.pid}`) && ps.includes('--iabied-slot='));
ok('process is niced', (await import('node:os')).default.getPriority() >= 10);
// 2. pacing: with the cap at 1, the newer browser's page waits, the older one's runs
const pb = await b.newPage(); const pc = await c.newPage();
cfg(1); await sleep(1200);
let cDone = 0; const t1 = Date.now();
const ev = pc.evaluate(() => 1 + 1).then((v) => { cDone = Date.now(); return v; });
ok('older browser still evaluates at cap 1', (await pb.evaluate(() => 40 + 2)) === 42);
await sleep(5000);
ok('newer browser pauses at cap 1', cDone === 0);
cfg(2);
ok('newer browser carries on when the cap rises', (await ev) === 2, `${((cDone - t1) / 1000).toFixed(1)} s`);
// 2b. the GPU lane (render/browser.ts): held while a browser may draw, given back when all of them have been held a while,
// taken again before the first one draws
const laneDir = `${execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir']).toString().trim().replace(/\/\.git$/, '')}/out/.gpu-lane`;
const inLane = () => readdirSync(laneDir).includes(`quick-${process.pid}`);
process.env.LOAD_PART_S = '4';
ok('the lane is held while pages may draw', inLane());
cfg(1); await sleep(1200);
const e1 = pc.evaluate(() => 2 + 2); await sleep(9000);
ok('still held when only one of two is held', inLane());
cfg(0); await sleep(1200);
let bDone = 0; const e2 = pb.evaluate(() => 3 + 3).then((v) => { bDone = Date.now(); return v; }); await sleep(10_000);
ok('given back when both are held', !inLane() && bDone === 0);
cfg(1);
ok('taken again before the first one draws', (await e2) === 6 && inLane());
cfg(2);
ok('and the second joins it', (await e1) === 4 && inLane());
delete process.env.LOAD_PART_S;
// 3. a page that never answers: the evaluate fails and its browser is killed
process.env.LOAD_EVAL_TIMEOUT_S = '3';
let err = '';
await pc.evaluate(() => new Promise(() => {})).catch((e) => { err = String(e).slice(0, 80); });
await sleep(1500);
ok('a silent page fails its evaluate', err.includes('did not answer'), err);
ok('its browser is gone', !c.isConnected());
delete process.env.LOAD_EVAL_TIMEOUT_S;
// 4. the reaper: a browser whose owner was killed is killed at the next reading
const child = spawn(process.execPath, [...process.execArgv, process.argv[1], 'child'], { stdio: ['ignore', 'pipe', 'inherit'], env: process.env });
await new Promise<void>((r) => child.stdout.on('data', (d) => String(d).includes('child up') && r()));
const count = () => execFileSync('ps', ['-axo', 'command=']).toString().split('\n').filter((l) => l.includes(`--iabied-owner=${child.pid}`) && !l.includes('--type=')).length;
const before = count(); child.kill('SIGKILL'); await sleep(1500);
const orphaned = count();
for (let i = 0; i < 8 && count() > 0; i++) { await sleep(1000); state(); }
ok('an orphaned browser is reaped', before === 1 && count() === 0, `before ${before}, after the kill ${orphaned}, after a reading ${count()}`);
await b.close();
await sleep(500);
// 5. a short check goes ahead of a long job: at cap 1 it starts beside the long job's browser, which pauses until it is done
cfg(1); await sleep(1200);
const long = spawn(process.execPath, [...process.execArgv, process.argv[1], 'child', 'tick'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, LOAD_CLASS: 'bulk' } });
let ticks = 0; long.stdout.on('data', (d) => { ticks += String(d).split('tick').length - 1; });
for (let i = 0; i < 40 && ticks < 3; i++) await sleep(500);
const tQ = Date.now(); const q = await launch(); const tIn = Date.now() - tQ;
const pq = await q.newPage();
ok('a short check starts beside a long job at cap 1', ticks >= 3 && tIn < 8000 && (await pq.evaluate(() => 6 * 7)) === 42, `${(tIn / 1000).toFixed(1)} s, long job at ${ticks} frames`);
await sleep(2500); const t1b = ticks; await sleep(4000);
ok('the long job pauses meanwhile', ticks - t1b <= 1, `${ticks - t1b} frames in 4 s`);
await q.close(); const t2b = ticks; await sleep(7000);
ok('the long job carries on after it', ticks - t2b >= 3, `${ticks - t2b} frames in 7 s`);
// 6. turns: a long job that has waited turnAfterS behind a short check gets turnS of its own; the short check waits it out
cfg(1, { turnAfterS: 3, turnS: 7 }); await sleep(1200);
const q2 = await launch(); const pq2 = await q2.newPage(); await pq2.evaluate(() => 1);
await sleep(1500); const t3 = ticks; let half = 0;
while (ticks - t3 < 2 && half < 40) { await sleep(500); half++; }
ok('a long job that has waited gets a turn', ticks - t3 >= 2, `after ${(1.5 + half / 2).toFixed(1)} s`);
const tE = Date.now(); const v2 = await pq2.evaluate(() => 2); const heldMs = Date.now() - tE;
ok('a short check waits out the turn, then carries on', v2 === 2 && heldMs > 1500 && heldMs < 20_000, `${(heldMs / 1000).toFixed(1)} s`);
await q2.close();
long.kill('SIGKILL'); await sleep(1500); state(); await sleep(1500); state();
// 7. the waiting line: at cap 1, three waiters get the slot in the order they came
cfg(1); await sleep(1200);
const s0 = await acquire(); const order: number[] = []; const got: string[] = [];
const w = [1, 2, 3].map(async (n) => { await sleep(n * 40); const f = await acquire(); order.push(n); got.push(f); await sleep(700); release(f); });
await sleep(4500); const early = order.length; release(s0); await Promise.all(w);
ok('waiters take the slot in the order they came', early === 0 && order.join('') === '123', `order ${order.join('')}, ${early} before the slot was free`);
const tk = readdirSync(`${LOAD_DIR}/queue`).filter((n) => Number(n.split('-')[1]) === process.pid).length;
ok('no ticket is left in the line', tk === 0, `${tk} left`);
const left = readdirSync(`${LOAD_DIR}/slots`).filter((n) => Number(n.split('-')[1]) === process.pid).length;
ok('slots are released', left === 0, `${left} left`);
console.log(`done in ${s()} s`); process.exit(0);
