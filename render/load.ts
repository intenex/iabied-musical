// THE LOAD GATE: one machine-wide budget for everything that opens a render page (renders, QA scripts, agents' probes),
// in every checkout and worktree, so the Mac stays usable while work runs in the background.
//
// The user's standing rule (2026-12-12): keep a margin of usability, take lower priority whenever other heavy work is
// running, and never load the machine to the point WindowServer stops answering (it did, and the Mac restarted, with
// 12 full-size render pages plus test browsers leaked by dead scripts).
//
// What it does (wired into render/browser.ts launch(), so nothing has to opt in):
//   - a cap on live test browsers, machine-wide: `away` when nobody is at the keyboard, `present` while the user is,
//     `busy` while other work loads the machine, 0 (`hold`) when the machine is saturated or runs on its battery (an
//     hour of rendering empties it; everything carries on when the charger is back);
//   - when the cap drops, the browsers over it pause between frames (the newest first) and carry on when it rises;
//   - the process that launches a browser, its browser and its encoders run at low CPU priority (nice 10);
//   - test browsers whose owner process died are killed (they used to pile up and hold GPU memory for days).
//
//   npx tsx render/load.ts              the state now
//   npx tsx render/load.ts --watch      the state every 5 s
// Tune live, no restart: /tmp/iabied-load/config.json, e.g. {"away":6,"present":3,"busy":2}. LOAD_GATE=off turns the
// waiting off (never for unattended work). A waiting probe is the gate working: don't work around it.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';

export const LOAD_DIR = process.env.IABIED_LOAD_DIR ?? '/tmp/iabied-load';
const SLOTS = join(LOAD_DIR, 'slots');
const STATE = join(LOAD_DIR, 'state.json');
const CONFIG = join(LOAD_DIR, 'config.json');
const LOCK = join(LOAD_DIR, 'lock');
const TURN = join(LOAD_DIR, 'turn');
const QUEUE = join(LOAD_DIR, 'queue');
const OFF = process.env.LOAD_GATE === 'off';
const NCPU = os.cpus().length;
/** the switch every gated browser carries: its owner's pid (how the reaper tells an orphan from a live one) */
export const OWNER_ARG = '--iabied-owner';

const DEFAULTS = {
  /** live test browsers when nobody is at the keyboard and nothing else loads the machine */
  away: 6,
  /** while the user is at the keyboard (an input within presentSec) */
  present: 3,
  /** while other work loads the machine */
  busy: 2,
  /** while other apps hold most of the GPU: one browser, at low priority (each frame waits yieldDelayMs first) */
  yield: 1,
  yieldDelayMs: 750,
  /**
   * a short check goes ahead of a long job (a whole-film render or sheet pass, LOAD_CLASS=bulk or bulk()): it may
   * start while long jobs fill the cap, up to this many browsers over it, and the long jobs pause between frames
   * until it has finished. Only the count of browsers that are rendering is held to the cap.
   */
  preempt: 2,
  /**
   * turns: a long job that has stood paused behind short checks for turnAfterS gets turnS of its own, during which it
   * goes first and the short checks wait between their frames. So a queue of short checks slows a long job (to about
   * turnS in every turnAfterS + turnS) but never stops it. The count of browsers rendering at once is unchanged.
   */
  turnAfterS: 180,
  turnS: 75,
  presentSec: 300,
  /** other processes' CPU (percent of one core, smoothed): above busyCpu the machine is busy, above holdCpu we hold */
  busyCpu: 450,
  holdCpu: 1300,
  /** the 1-minute load average per core (ours included) */
  busyLoad: 1.6,
  holdLoad: 2.5,
  /** WindowServer's CPU (percent of one core, smoothed): it climbs when the display server struggles */
  busyWs: 55,
  holdWs: 110,
  /** GPU memory in use, GB (about 10 at rest, 26 with 12 render pages) */
  holdGpuGb: 40,
  /**
   * the GPU's margin: above gpuSoft % busy (smoothed, everyone's work together) every gated browser waits before each
   * frame, gpuDelayMs per point over it, at most gpuMaxDelayMs, so the display server and the user's apps keep a share
   */
  gpuSoft: 75,
  gpuDelayMs: 40,
  gpuMaxDelayMs: 1000,
  /**
   * other apps' share of the GPU (percent, smoothed, from each process's GPU time; WindowServer's drawing of the
   * desktop counts): above busyGpu the user's apps need it; above yieldGpu they hold most of it, so we yield: one
   * browser, a wait before each frame. (It is not a reason to stop: ordinary desktop use passes 80% for minutes, and
   * one slow page cannot hurt the machine. A frame the GPU drops then is caught by the evaluate time limit.)
   */
  busyGpu: 45,
  yieldGpu: 80,
  /** a page that doesn't answer an evaluate in this long has lost a frame on a busy GPU: its browser is killed */
  evalTimeoutS: 240,
  sampleMs: 4000,
};
type Config = typeof DEFAULTS;

export interface LoadState {
  t: number;
  mode: 'away' | 'present' | 'busy' | 'yield' | 'hold';
  cap: number;
  why: string;
  /** GPU utilisation %, smoothed; GPU memory in use, GB */
  gpu: number;
  gpuGb: number;
  /** the GPU's time by whose work it was, percent of the wall clock, smoothed: other apps (WindowServer included), ours */
  gpuOther: number;
  gpuOurs: number;
  /** each process's GPU time so far, ns (the next reading's baseline) */
  gpuAcc?: Record<string, number>;
  /** the other apps using the GPU most at this reading, for the status line */
  gpuTop?: string;
  /** CPU of processes that aren't ours, and of WindowServer (percent of one core, smoothed); ours for information */
  other: number;
  ws: number;
  ours: number;
  load1: number;
  /** seconds since the user's last input */
  idle: number;
  /** live test browsers started by code from before the gate (they count against the cap) */
  untagged: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const r1 = (x: number) => Math.round(x * 10) / 10;

function config(): Config {
  try {
    return { ...DEFAULTS, ...(JSON.parse(readFileSync(CONFIG, 'utf8')) as Partial<Config>) };
  } catch {
    return DEFAULTS;
  }
}

function sh(cmd: string, args: string[]): string {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', timeout: 8000, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 32 << 20 });
  } catch {
    return '';
  }
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
}

const OURS = /ms-playwright|Chrome for Testing|\/code\/iabied-musical\/|--iabied-owner=/;
const NATIVE = /^\S*out\/(numbers\/stage|june-felix\/stage)\S* /;
const BROWSER_MAIN = /Chrome for Testing\.app\/Contents\/MacOS\/Google Chrome for Testing/;

/** one reading of the machine (about 80 ms), smoothed against the last one; also reaps orphaned test browsers */
function measure(prev: LoadState | null): LoadState {
  const cfg = config();
  const io = sh('/usr/sbin/ioreg', ['-r', '-d', '1', '-w', '0', '-c', 'IOAccelerator']);
  const num = (k: string) => Number(new RegExp(`"${k}"=(\\d+)`).exec(io)?.[1] ?? 0);
  const gpuNow = num('Device Utilization %');
  const gpuGb = num('In use system memory') / 2 ** 30;
  const hid = /"HIDIdleTime" = (\d+)/.exec(sh('/usr/sbin/ioreg', ['-c', 'IOHIDSystem', '-d', '4']));
  // (no reading = assume the user is there)
  const idle = hid ? Number(hid[1]) / 1e9 : 0;

  type P = { pid: number; ppid: number; cpu: number; cmd: string };
  let paused = false; // a native render of ours, stopped mid-frame by tools/dev/give-way.sh or go-first.sh
  const procs: P[] = [];
  for (const line of sh('/bin/ps', ['-axo', 'pid=,ppid=,pcpu=,stat=,command=']).split('\n')) {
    const m = /^\s*(\d+)\s+(\d+)\s+([\d.]+)\s+(\S+)\s+(.*)$/.exec(line);
    if (!m) continue;
    procs.push({ pid: Number(m[1]), ppid: Number(m[2]), cpu: Number(m[3]), cmd: m[5] });
    if (m[4].startsWith('T') && NATIVE.test(m[5])) paused = true;
  }
  // ours: the test browsers, anything run from this repo, and everything they started
  const ours = new Set<number>(procs.filter((p) => OURS.test(p.cmd)).map((p) => p.pid));
  for (let grew = true; grew; ) {
    grew = false;
    for (const p of procs) if (!ours.has(p.pid) && ours.has(p.ppid)) (ours.add(p.pid), (grew = true));
  }
  let otherNow = 0;
  let oursNow = 0;
  let wsNow = 0;
  let untagged = 0;
  for (const p of procs) {
    if (p.pid === 0 || /^\/?kernel_task/.test(p.cmd)) continue;
    if (/\/WindowServer( |$)/.test(p.cmd)) wsNow += p.cpu;
    else if (ours.has(p.pid)) oursNow += p.cpu;
    else otherNow += p.cpu;
    if (BROWSER_MAIN.test(p.cmd) && !/--type=/.test(p.cmd)) {
      const owner = new RegExp(`${OWNER_ARG}=(\\d+)`).exec(p.cmd);
      if (!owner) untagged++;
      else if (!alive(Number(owner[1]))) {
        // its owner died without closing it: nothing can drive it any more, and it holds GPU memory
        try {
          process.kill(p.pid, 'SIGKILL');
        } catch {
          /* already gone */
        }
      }
    }
  }
  // the GPU's time per process (each Metal client's running total), as shares of the wall clock since the last reading
  const gpuAcc: Record<string, number> = {};
  const gpuName: Record<string, string> = {};
  for (const block of sh('/usr/sbin/ioreg', ['-r', '-c', 'AGXDeviceUserClient', '-l', '-w', '0']).split('+-o ')) {
    const who = /"IOUserClientCreator" = "pid (\d+), ([^"]*)"/.exec(block);
    const pid = who?.[1];
    if (!pid) continue;
    gpuName[pid] = who![2];
    for (const m of block.matchAll(/"accumulatedGPUTime"=(\d+)/g)) gpuAcc[pid] = (gpuAcc[pid] ?? 0) + Number(m[1]);
  }
  let gpuOtherNow = 0;
  let gpuOursNow = 0;
  const byApp = new Map<string, number>();
  const wall = prev ? Date.now() - prev.t : 0;
  let counted = false;
  if (prev?.gpuAcc && wall > 500 && wall < 120_000) {
    counted = true;
    for (const [pid, ns] of Object.entries(gpuAcc)) {
      const d = Math.max(0, ns - (prev.gpuAcc[pid] ?? ns)) / 1e6 / wall * 100;
      if (ours.has(Number(pid))) gpuOursNow += d;
      else {
        gpuOtherNow += d;
        byApp.set(gpuName[pid], (byApp.get(gpuName[pid]) ?? 0) + d);
      }
    }
  }
  const gpuTop = [...byApp].filter(([, d]) => d >= 3).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, d]) => `${n} ${Math.round(d)}%`).join(', ');
  const dt = prev ? Math.min(60, Math.max(0, (Date.now() - prev.t) / 1000)) : 60;
  const mix = (was: number | undefined, now: number, tau: number) => (was === undefined ? now : was + (now - was) * (1 - Math.exp(-dt / tau)));
  // While a native render is stopped mid-frame the driver's counter stays at 100 % with nothing running (measured
  // 2026-12-22: counter 100, every app together 2 %; with the render at work 100 and 70-98 %). Then, and only then, go by
  // the apps' own GPU time, with a margin.
  const gpuTrue = paused && counted ? Math.min(gpuNow, (gpuOursNow + gpuOtherNow) * 1.3 + 5) : gpuNow;
  const gpu = mix(prev?.gpu, gpuTrue, 12);
  const gpuOther = mix(prev?.gpuOther, gpuOtherNow, 10);
  const gpuOurs = mix(prev?.gpuOurs, gpuOursNow, 10);
  const other = mix(prev?.other, otherNow, 12);
  const ws = mix(prev?.ws, wsNow, 12);
  const load1 = os.loadavg()[0];
  // (leaving a mode takes a clear margin, so the cap doesn't flap)
  const k = (m: LoadState['mode']) => (prev?.mode === m ? 0.8 : 1);
  const battery = /'Battery Power'/.test(sh('/usr/bin/pmset', ['-g', 'batt']));
  const hold =
    battery ? 'the Mac is running on its battery'
    : load1 > cfg.holdLoad * NCPU * k('hold') ? `the load average is ${r1(load1)} on ${NCPU} cores`
    : other > cfg.holdCpu * k('hold') ? `other work is using ${r1(other / 100)} cores`
    : ws > cfg.holdWs * k('hold') ? `WindowServer is at ${Math.round(ws)}% CPU`
    : gpuGb > cfg.holdGpuGb * k('hold') ? `${r1(gpuGb)} GB of GPU memory is in use`
    : '';
  const yields = gpuOther > cfg.yieldGpu * k('yield') ? `other apps are using ${Math.round(gpuOther)}% of the GPU` : '';
  const kb = prev?.mode === 'busy' || prev?.mode === 'yield' || prev?.mode === 'hold' ? 0.8 : 1;
  const busy =
    other > cfg.busyCpu * kb ? `other work is using ${r1(other / 100)} cores`
    : load1 > cfg.busyLoad * NCPU * kb ? `the load average is ${r1(load1)} on ${NCPU} cores`
    : ws > cfg.busyWs * kb ? `WindowServer is at ${Math.round(ws)}% CPU`
    : gpuOther > cfg.busyGpu * kb ? `other apps are using ${Math.round(gpuOther)}% of the GPU`
    : '';
  const mode: LoadState['mode'] = hold ? 'hold' : yields ? 'yield' : busy ? 'busy' : idle < cfg.presentSec ? 'present' : 'away';
  const cap = mode === 'hold' ? 0 : Math.max(1, Math.round(cfg[mode]));
  const why = hold || yields || busy || (mode === 'present' ? 'the user is at the keyboard' : 'nobody at the keyboard, the machine is quiet');
  return { t: Date.now(), mode, cap, why, gpu: r1(gpu), gpuGb: r1(gpuGb), gpuOther: r1(gpuOther), gpuOurs: r1(gpuOurs), gpuAcc, gpuTop, other: Math.round(other), ws: Math.round(ws), ours: Math.round(oursNow), load1: r1(load1), idle: Math.round(idle), untagged };
}

let cached: LoadState | null = null;
/** the machine's state: the shared reading if it is fresh, else a new one (whoever finds it stale takes it) */
export function state(): LoadState {
  const cfg = config();
  if (cached && Date.now() - cached.t < Math.min(1500, cfg.sampleMs)) return cached;
  let prev: LoadState | null = null;
  try {
    prev = JSON.parse(readFileSync(STATE, 'utf8')) as LoadState;
  } catch {
    /* none yet */
  }
  if (prev && Date.now() - prev.t < cfg.sampleMs) return (cached = prev);
  const st = measure(prev);
  try {
    mkdirSync(LOAD_DIR, { recursive: true });
    const tmp = `${STATE}.${process.pid}`;
    writeFileSync(tmp, JSON.stringify(st));
    renameSync(tmp, STATE);
  } catch {
    /* another process's reading will do */
  }
  return (cached = st);
}

interface Slot {
  file: string;
  pid: number;
  what: string;
  /** a long job's browser: it gives way to short checks */
  bulk: boolean;
  /** its process knows about turns (a tree on older code does not, and would not wait one out) */
  turns: boolean;
}
let isBulk = process.env.LOAD_CLASS === 'bulk';
/** call once in a long job (a whole-film render): its browsers give way to short checks */
export function bulk() {
  isBulk = true;
}
/** the slot of the long job whose turn it is (see turnAfterS), or '' */
function turn(): string {
  try {
    const t = JSON.parse(readFileSync(TURN, 'utf8')) as { slot?: string; until?: number };
    return t.slot && (t.until ?? 0) > Date.now() ? t.slot : '';
  } catch {
    return '';
  }
}
/**
 * the live browsers' slots in running order: the long job whose turn it is, then short checks, then long jobs, oldest
 * first; a dead owner's slot is removed
 */
function slots(): Slot[] {
  let names: string[] = [];
  try {
    names = readdirSync(SLOTS).sort();
  } catch {
    return [];
  }
  const out: Slot[] = [];
  for (const n of names) {
    const pid = Number(n.split('-')[1]);
    const file = join(SLOTS, n);
    if (!alive(pid)) {
      rmSync(file, { force: true });
      continue;
    }
    let what = '';
    let turns = false;
    try {
      const j = JSON.parse(readFileSync(file, 'utf8')) as { what?: string; v?: number };
      what = j.what ?? '';
      turns = (j.v ?? 1) >= 2;
    } catch {
      /* being written */
    }
    out.push({ file, pid, what, bulk: n.endsWith('-b'), turns });
  }
  const first = turn();
  return [...out.filter((s) => s.file === first), ...out.filter((s) => !s.bulk && s.file !== first), ...out.filter((s) => s.bulk && s.file !== first)];
}

function lock(): boolean {
  try {
    mkdirSync(LOCK);
    return true;
  } catch {
    try {
      if (Date.now() - statSync(LOCK).mtimeMs > 10_000) rmdirSync(LOCK);
    } catch {
      /* gone already */
    }
    return false;
  }
}
const unlock = () => {
  try {
    rmdirSync(LOCK);
  } catch {
    /* gone already */
  }
};

const mine = new Set<string>();
let seq = 0;
let hooked = false;
const what = () => process.argv.slice(1).join(' ').replace(/\S*\/(?=[^/\s]+)/g, '').slice(0, 120);
const say = (st: LoadState, used: number) => `${used} of ${st.cap} test browsers in use, mode ${st.mode} (${st.why})`;

/** Take a browser's slot, waiting as long as it takes. Returns the slot (its file) for pace() and release(). */
type Ticket = { file: string; pid: number; bulk: boolean; since: number };
/**
 * The waiting line: one ticket per waiting acquire(), oldest first (a ticket whose process has gone is removed).
 * Without it every waiter looked at random moments and whoever looked first after a slot came free took it: a
 * builder's two-second clip once waited an hour and a half while younger checks went by.
 */
function waiting(): Ticket[] {
  let names: string[] = [];
  try {
    names = readdirSync(QUEUE).sort();
  } catch {
    return [];
  }
  const out: Ticket[] = [];
  for (const n of names) {
    const [ms, pid] = n.split('-');
    const file = join(QUEUE, n);
    // gone, or alive and no longer looking (a waiter rewrites its ticket every few seconds): out of the line, so a
    // frozen process at the head never keeps the others out
    let seen = 0;
    try {
      seen = statSync(file).mtimeMs;
    } catch {
      continue;
    }
    if (!alive(Number(pid)) || Date.now() - seen > 45_000) {
      rmSync(file, { force: true });
      continue;
    }
    out.push({ file, pid: Number(pid), bulk: n.endsWith('-b'), since: Number(ms) });
  }
  return out;
}
/**
 * Who goes next. For a free slot: long jobs that have waited turnAfterS, oldest first, then short checks, oldest
 * first, then the other long jobs. For a short check starting beside long jobs: the oldest short check.
 * (A process on an older copy of this file holds no ticket and still takes its chance; nothing here raises the cap.)
 */
function next(line: Ticket[], shortOnly: boolean): string {
  const shorts = line.filter((w) => !w.bulk);
  if (shortOnly) return shorts[0]?.file ?? '';
  const patient = line.filter((w) => w.bulk && Date.now() - w.since > config().turnAfterS * 1000);
  return (patient[0] ?? shorts[0] ?? line[0])?.file ?? '';
}
const tickets = new Set<string>();

export async function acquire(): Promise<string> {
  if (OFF) return '';
  mkdirSync(SLOTS, { recursive: true });
  if (!hooked) {
    hooked = true;
    process.on('exit', () => {
      for (const f of mine) rmSync(f, { force: true });
      for (const f of tickets) rmSync(f, { force: true });
    });
  }
  const t0 = Date.now();
  let told = 0;
  // a place in the waiting line, held until the slot is taken
  mkdirSync(QUEUE, { recursive: true });
  const ticket = join(QUEUE, `${t0}-${process.pid}-${seq++}${isBulk ? '-b' : ''}`);
  writeFileSync(ticket, what());
  tickets.add(ticket);
  for (;;) {
    const st = state();
    let used = -1;
    if (lock()) {
      try {
        const live = slots();
        used = live.length + st.untagged;
        writeFileSync(ticket, what()); // still here (and back in its old place if it was taken for gone)
        const line = waiting();
        // (a ticket that has gone missing must not keep its owner out for ever)
        const here = line.some((w) => w.file === ticket);
        const free = used < st.cap && (!here || next(line, false) === ticket);
        // a short check also starts when only long jobs stand in its way (they pause at their next frame)
        // (not during a long job's turn: it counts as a short check until its turn is over)
        const first = turn();
        const ahead = live.filter((s) => !s.bulk || s.file === first).length + st.untagged;
        const beside = !isBulk && st.cap > 0 && ahead < st.cap && used < st.cap + config().preempt && (!here || next(line, true) === ticket);
        if (free || beside) {
          const file = join(SLOTS, `${Date.now()}-${process.pid}-${seq++}${isBulk ? '-b' : ''}`);
          writeFileSync(file, JSON.stringify({ pid: process.pid, what: what(), v: 2 }));
          mine.add(file);
          tickets.delete(ticket);
          rmSync(ticket, { force: true });
          return file;
        }
      } finally {
        unlock();
      }
    }
    if (used >= 0 && Date.now() - t0 > 20_000 && Date.now() - told > 120_000) {
      told = Date.now();
      console.error(`[load] waiting for a render slot: ${say(st, used)}. This is the load gate working; it will start on its own.`);
    }
    await sleep(1500 + Math.random() * 2000);
  }
}

export function release(slot: string) {
  if (!slot) return;
  mine.delete(slot);
  rmSync(slot, { force: true });
}

const reserved: string[] = [];
/**
 * For a caller that puts a time limit round launch() (render/render.ts): take the slot first, with no limit, and the
 * next launch() in this process uses it.
 */
export async function reserve(): Promise<void> {
  if (!OFF) reserved.push(await acquire());
}
export const takeReserved = (): string | undefined => reserved.shift();

let explicit = false;
/**
 * A caller that times each frame (render/render.ts) calls this once and then `await pace(slot)` itself, outside its
 * time limit; otherwise every page.evaluate of a gated browser paces itself.
 */
export function explicitPacing() {
  explicit = true;
}
export const pacesItself = () => !explicit;

/** how long a browser is held before it gives the GPU lane back: longer than a page takes to put its pictures on the GPU */
const partAfterMs = () => Number(process.env.LOAD_PART_S ?? 20) * 1000;
let part: (slot: string) => void = () => {};
let rejoin: (slot: string) => Promise<void> = async () => {};
/** what a browser does when it has been held for a while, and before it carries on (browser.ts: the native renders' lane) */
export function whileHeld(leave: (slot: string) => void, back: (slot: string) => Promise<void>) {
  part = leave;
  rejoin = back;
}

const paced = new Map<string, number>();
/**
 * Between frames: carry on if this browser is within the cap, wait while it is over it (the cap dropped because the
 * user came back, other work started or the machine is saturated). The oldest browsers keep running.
 */
export async function pace(slot: string): Promise<void> {
  if (OFF || !slot) return;
  // the GPU's margin: the busier it is, the longer each frame waits its turn
  const cfg = config();
  const now = state();
  const over = now.gpu - cfg.gpuSoft;
  const wait = Math.max(over > 0 ? Math.min(cfg.gpuMaxDelayMs, over * cfg.gpuDelayMs) : 0, now.mode === 'yield' ? cfg.yieldDelayMs : 0);
  if (wait > 0) await sleep(wait);
  // (the cap's decision holds for a second: a render asks before every frame)
  if (Date.now() - (paced.get(slot) ?? 0) < 1000) return;
  let told = 0;
  let parted = false;
  const t0 = Date.now();
  for (;;) {
    const st = state();
    const live = slots();
    const rank = live.findIndex((s) => s.file === slot);
    // (a slot that vanished, e.g. /tmp was cleaned: don't stall the work over bookkeeping)
    if (rank < 0 || rank + st.untagged < st.cap) {
      paced.set(slot, Date.now());
      if (parted) await rejoin(slot);
      if (told) console.error(`[load] carrying on after ${Math.round((Date.now() - t0) / 1000)} s`);
      return;
    }
    // a long job that has waited its time behind short checks takes a turn (one long job at a time)
    // (only when every other browser's process knows to wait a turn out: never two rendering where the cap says one)
    if (live[rank].bulk && st.cap > 0 && Date.now() - t0 > cfg.turnAfterS * 1000 && live.every((s) => s.file === slot || s.turns) && !turn() && lock()) {
      try {
        if (!turn()) writeFileSync(TURN, JSON.stringify({ slot, until: Date.now() + cfg.turnS * 1000 }));
      } finally {
        unlock();
      }
      continue;
    }
    if (Date.now() - told > 300_000) {
      told = Date.now();
      console.error(`[load] paused between frames: ${say(st, live.length + st.untagged)}. It carries on by itself.`);
    }
    if (!parted && Date.now() - t0 > partAfterMs()) {
      parted = true;
      part(slot);
    }
    await sleep(2500 + Math.random() * 1500);
  }
}

/** the switch that names a gated browser's slot, so a browser that stops answering can be killed by it */
export const SLOT_ARG = '--iabied-slot';
export const slotTag = (slot: string) => slot.split('/').pop() ?? '';
export const evalTimeoutMs = () => (OFF ? 0 : Number(process.env.LOAD_EVAL_TIMEOUT_S ?? config().evalTimeoutS) * 1000);
/** kill the browser that holds this slot (its page stopped answering: a frame lost on a busy GPU blocks it for good) */
export function killBrowser(slot: string) {
  const tag = slotTag(slot);
  if (!tag) return;
  for (const line of sh('/bin/ps', ['-axo', 'pid=,command=']).split('\n')) {
    if (!line.includes(`${SLOT_ARG}=${tag}`) || / --type=/.test(line)) continue;
    try {
      process.kill(Number(line.trim().split(/\s+/)[0]), 'SIGKILL');
    } catch {
      /* already gone */
    }
  }
  release(slot);
}

/** run this process, and what it starts from now on (the browser, encoders), at low CPU priority */
export function polite() {
  if (process.env.LOAD_NICE === '0') return;
  try {
    if (os.getPriority() < 10) os.setPriority(10);
  } catch {
    /* not allowed: carry on */
  }
}

export function describe(): string {
  const st = state();
  const live = slots();
  const line = waiting();
  const read = (f: string) => {
    try {
      return readFileSync(f, 'utf8');
    } catch {
      return '';
    }
  };
  const lines = [
    `mode ${st.mode}: at most ${st.cap} test browsers (${st.why})`,
    `in use: ${live.length}${st.untagged ? ` + ${st.untagged} from before the gate` : ''}`,
    ...live.map((s, i) => `  ${i + 1 > st.cap - st.untagged ? 'paused ' : 'running'} pid ${s.pid}${s.bulk ? (s.file === turn() ? ' (long job, its turn)' : ' (long job)') : ''}  ${s.what}`),
    ...(line.length ? [`waiting: ${line.length}`, ...line.map((w) => `  ${Math.round((Date.now() - w.since) / 60000)} min  pid ${w.pid}${w.bulk ? ' (long job)' : ''}  ${read(w.file)}`)] : []),
    `GPU ${st.gpu}% busy (other apps ${st.gpuOther}%${st.gpuTop ? `: ${st.gpuTop}` : ''}; ours ${st.gpuOurs}%), ${st.gpuGb} GB in use; other work ${r1(st.other / 100)} cores, ours ${r1(st.ours / 100)} cores, WindowServer ${st.ws}%; load ${st.load1} on ${NCPU} cores; last input ${st.idle} s ago`,
  ];
  return lines.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--watch')) {
    for (;;) {
      cached = null;
      console.log(`${new Date().toISOString().slice(11, 19)} ${describe().split('\n').join(' | ')}`);
      await sleep(5000);
    }
  }
  console.log(describe());
}
