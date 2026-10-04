import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { seg, clamp01, shake, hash, noise1 } from '../../../kit/anim.ts';
import { minJerk, springStep, springKick, easeIO } from '../../../kit/motion.ts';
import { ROOM as ROOM_LOOK, MANUAL } from '../look.ts';
import { SHARED, BUILD } from '../copy.ts';
import { PC } from '../palette.ts';
import { PcRoom, ROOM, type RoomState } from '../../../heroes/pc-room.ts';
import { PcCore, CORE, type CoreState } from '../../../heroes/pc-core.ts';
import { buildTimes, type BuildTimes } from './build-time.ts';
import { buildFonts, SheetArt, SHEET, PlateArt, PLATE, chartDraw, placard, mkCanvas, canvasTex } from './build-art.ts';
import { SplitTimer } from './build-timer.ts';

/**
 * BUILD + THE DROP · 146.2–191.2 · THAT NIGHT (builder D).
 * Storyboard: docs/storyboard-14.md › BUILD. Brief: docs/book/14-prompt-critical.md. Book: Ch. 10, NUCLEAR
 * REACTORS (the night: a safety test, xenon at the TOP stalling it, three aborted tests, all but eight rods
 * raised against a minimum of fifteen, the power climbing, SCRAM, rods taking about eighteen seconds, the
 * graphite going in first at the hot bottom, the water boiling, the cycle running until it left its margin;
 * endnotes 10 and 12). The whole section is told with what's in builder A's control room (heroes/pc-room.ts)
 * and builder C's core cutaway (heroes/pc-core.ts), plus three things of D's own: the shift's test sheet,
 * the split timer and a plate from the operating manual.
 *
 * Shots (chosen by the FRAME's time; each keyed to its line's first word, build-time.ts):
 *   S1  CLIPBOARD  start → "The reactor's"   the test sheet on the desk: SAFETY TEST, the date, what it checks;
 *                                            a slow push from the desk onto the title
 *   S2  STALL      → "The test has"         the core: the grey xenon blanket across the TOP, the glow pooled at the
 *                                            bottom, the sparks sparse; placards; STALLING
 *   S3  ATTEMPTS   → "So"                   the sheet's attempts table: struck through on "failed", "three", "times";
 *                                            the red ATTEMPT 4 stamp on "fourth" (a camera kick)
 *   S4a RODS       → "The rules"            the rod board: the dials flick from IN to OUT one by one
 *   S4b COUNTER    → "The power's"          the RODS IN counter rolling down beside the rule plate (KEEP AT LEAST
 *                                            15 IN): past 15 on "fifteen" (the plate lights red), 8 on "eight"
 *   S5  CHART      → "Climbing" (2)         the strip-chart: the pen leaves the flat line and climbs; alarms start
 *   S6  LAMPS      → "Climbing" (3)         the four curse lamps burn together, overdriven (ALL FOUR CURSES AT ONCE)
 *   S7  HALL       → "Press"                down the hall at speed: red beacons, every needle pegged
 *   S8  STOP       → "The brake rods"       the guarded EMERGENCY STOP: guard up on "Press", pushed on "stop!";
 *                                            the gauge's "Stop!" lights it (a flash)
 *   S9  RACE       → "And"                  the split timer: the rod clock creeping (one turn = 18 s) beside the
 *                                            millisecond counter spinning to a blur
 *   S10 TIPS       → "A brake"              the core: the rods coming down, their red speed-up tips into the hot
 *                                            bottom first ("first"); the bottom flares on "hottest"
 *   S11 PLATE      → the drop               the manual's plate: press the BRAKE pedal ("brake"), the GAS needle
 *                                            swings into the red ("gas")
 *   D1  WHITE      drop → downbeat 1        the core goes white-hot from the bottom up (the band slams in)
 *   D2  STEAM      → downbeat 2             the water flashes to steam, the channels flood
 *   D3  LIFT       → downbeat 3             the upper plate lifts, the guide tubes jump loose
 *   D4  OVER       → downbeat 4             the plate turns over (slow motion), the camera pulls back to the case
 *   D5  DARK       → downbeat 6             the hall: the tubes fail one by one, the needles drop, lamps die
 *   D6  BLACK      → end                    black
 * Words: copy.ts › BUILD (+ SHARED.night, SHARED.room, SHARED.curses). Word times: build-time.ts. Art:
 * build-art.ts. Split timer: build-timer.ts. Edit map: ../EDIT.md (D · BUILD + DROP).
 */

// ---------------------------------------------------------------- tweakables (metres, seconds; room = world)
/** where the core model stands in the hall (builder C's CORE_AT; the cut face toward +z) */
const CORE_AT = { x: 4.4, y: 0, z: 1.8, scale: 0.01 };
/** the manual open on the desk for S11 (x along the board, s down the desk 0..1) */
const PLATE_ON_DESK = { x: 0.68, s: 0.52, rot: 0.06 };
/** RODS IN: where the counter starts rolling (never read: it's spinning) and the rods' removal shape */
const RODS_FROM = 23;
/** the strip-chart paper feed (m/s) and the second pen's idle reading */
const CHART_FEED = 0.045;
const PEN2 = 0.18;
/** the scram: rods start down on "stop!" and take this long all the way (s; the book: about eighteen seconds) */
const ROD_TRAVEL = 18;
/** the face rods' insertion before they pull them (S2: the stalling core) and after (8 left in: the face rods out) */
const RODS_BEFORE = [0.55, 0.42, 0.6, 0.45, 0.52];
const RODS_AFTER = 0.02;
/** the ATTEMPT 4 stamp: camera kick (m) */
const STAMP_KICK = 0.006;
/** shutter for the whips (S6, S7) and the drop */
const SHUTTER_FAST = 0.3;
/** grade: the night (cool), the alarm red wash */
const NIGHT_GAIN: [number, number, number] = [0.96, 1.0, 1.05];

interface St {
  T: BuildTimes;
  room: PcRoom;
  core: PcCore;
  timer: SplitTimer;
  sheet: SheetArt;
  plate: PlateArt;
  plateCv: HTMLCanvasElement;
  plateTex: THREE.CanvasTexture;
  page: THREE.Mesh;
  coreLight: THREE.PointLight;
  plates: Record<string, HTMLCanvasElement>;
  rodIn: number[];
  rodOrder: number[];
  rodN: number;
  lastSheet: string;
}
const ST = new WeakMap<SectionCtx, St>();

type ShotId = 'S1' | 'S2' | 'S3' | 'S4a' | 'S4b' | 'S5' | 'S6' | 'S7' | 'S8' | 'S9' | 'S10' | 'S11' | 'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6';
function shotAt(T: BuildTimes, ft: number): { s: ShotId; a: number; b: number } {
  const d = T.downs;
  const cuts: [ShotId, number][] = [
    ['S1', -1e9],
    ['S2', T.stalling0 - 0.12],
    ['S3', T.failed0 - 0.12],
    ['S4a', T.so - 0.12],
    ['S4b', T.rules0 - 0.1],
    ['S5', T.power0 - 0.12],
    ['S6', T.climbing2 - 0.06],
    ['S7', T.climbing3 - 0.06],
    ['S8', T.press - 0.12],
    ['S9', T.rods0 - 0.12],
    ['S10', T.and - 0.12],
    ['S11', T.a - 0.12],
    ['D1', T.drop],
    ['D2', d[0] ?? T.drop + 1.16],
    ['D3', d[1] ?? T.drop + 3.44],
    ['D4', d[2] ?? T.drop + 5.72],
    ['D5', d[3] ?? T.drop + 8.0],
    ['D6', d[5] ?? T.drop + 12.57],
  ];
  let i = 0;
  while (i + 1 < cuts.length && ft >= cuts[i + 1][1]) i++;
  return { s: cuts[i][0], a: i === 0 ? T.start : cuts[i][1], b: cuts[i + 1]?.[1] ?? T.end };
}

// ---------------------------------------------------------------- the night's state (pure functions of t)
/** the reaction's strength (pc-core `power`): stalling, nudged up by the pulled rods, then the climb and the runaway */
function powerAt(T: BuildTimes, t: number) {
  let p = 0.32;
  p += 0.28 * minJerk(seg(t, T.pull, T.eight));
  // the climb: exponential from "power's" to the last "climbing"
  const c = seg(t, T.power0, T.climbing3End);
  p *= Math.pow(8, c * c * (3 - 2 * c) * 0.6 + c * 0.4);
  p += 0.6 * seg(t, T.climbing3End, T.and);
  p += 2.2 * easeIO(seg(t, T.first - 0.6, T.hottestEnd), 2, 2);
  p += 1.2 * seg(t, T.hottestEnd, T.drop);
  p += 6 * seg(t, T.drop, T.drop + 3);
  return p;
}
/** the strip-chart pen 0..1 across the paper (LOW → HIGH), a log scale of power with a pen's tremble */
function chartAt(T: BuildTimes, t: number) {
  const p = powerAt(T, t);
  const v = 0.12 + 0.82 * Math.log(p / 0.32) / Math.log(2.6 / 0.32);
  return Math.min(0.97, Math.max(0.04, v + noise1(t * 7, 3) * 0.006 + noise1(t * 23, 5) * 0.003));
}
/** face-rod insertion (pc-core `rods`): pulled out across "So they pull out brake rods…", then the scram */
function rodsAt(T: BuildTimes, t: number, i: number) {
  const pullT0 = T.pull + i * 0.5;
  const out = minJerk(seg(t, pullT0, pullT0 + 1.4));
  const before = RODS_BEFORE[i] ?? 0.5;
  let u = before + (RODS_AFTER - before) * out;
  if (t > T.stop) u = Math.min(1, RODS_AFTER + (1 - RODS_AFTER) * ((Math.min(t, T.drop + 1.2) - T.stop) / ROD_TRAVEL));
  return u;
}
/** RODS IN on the rod board's counter: rolls down through 15 on "fifteen" and stops at 8 on "eight" */
function countAt(T: BuildTimes, t: number) {
  if (t < T.pull) return RODS_FROM;
  if (t < T.fifteen) return RODS_FROM + (15 - RODS_FROM) * easeIO(seg(t, T.pull, T.fifteen), 1.6, 1.2);
  return 15 - 7 * easeIO(seg(t, T.fifteen, T.eight), 1.2, 2.2);
}

// ---------------------------------------------------------------- camera helpers
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** a camera position fitting a w × h subject at `target` from direction `dir` (both aspects), and the target
 *  nudged down by `low` of the frame height so the subject sits above the lyric band */
function fit(target: THREE.Vector3, dir: THREE.Vector3, w: number, h: number, fov: number, aspect: number, low = 0) {
  const tv = Math.tan((fov * Math.PI) / 360);
  const d = Math.max(h / 2 / tv, w / 2 / (tv * aspect));
  const D = dir.clone().normalize();
  const pos = target.clone().addScaledVector(D, d);
  const right = new THREE.Vector3().crossVectors(D.clone().negate(), V(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, D.clone().negate()).normalize();
  const shift = up.multiplyScalar(-low * d * tv);
  return { pos: pos.add(shift), target: target.clone().add(shift), d };
}
const lerpV = (a: THREE.Vector3, b: THREE.Vector3, u: number) => a.clone().lerp(b, u);

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  async setup(ctx) {
    await buildFonts();
    const T = buildTimes(ctx);
    const cin = ctx.cin;
    const room = await PcRoom.create(cin);
    ctx.group.add(room.group);
    const core = await PcCore.create(cin);
    core.group.position.set(CORE_AT.x, CORE_AT.y, CORE_AT.z);
    core.group.scale.setScalar(CORE_AT.scale);
    ctx.group.add(core.group);
    // the core's own light on the room (its heat; white-hot in the drop)
    const coreLight = new THREE.PointLight(PC.heat, 0, 7, 1.6);
    ctx.group.add(coreLight);
    // the split timer in its slot
    const timer = new SplitTimer(cin.envMap);
    room.slots.timer.add(timer.group);
    // the test sheet and the manual plate
    const sheet = new SheetArt();
    const plate = new PlateArt();
    const [plateCv] = mkCanvas(PLATE.W, PLATE.H);
    const plateTex = canvasTex(plateCv);
    const pw = 0.24, ph = (pw * PLATE.H) / PLATE.W;
    const pageGeo = new THREE.PlaneGeometry(pw, ph, 24, 32);
    // the page's gentle curl: the bound edge (left) lies flat, the free edge lifts a little
    const pa = pageGeo.attributes.position;
    for (let k = 0; k < pa.count; k++) {
      const x = pa.getX(k) / pw + 0.5;
      pa.setZ(k, 0.006 * Math.pow(x, 2.2) + 0.002 * Math.sin(x * Math.PI));
    }
    pageGeo.computeVertexNormals();
    const page = new THREE.Mesh(pageGeo, new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.92, envMap: cin.envMap, envMapIntensity: 0.06 }));
    const deskN = room.deskNormal();
    page.position.copy(room.deskPoint(PLATE_ON_DESK.x, PLATE_ON_DESK.s, 0.004));
    // lie flat on the desk: +z of the plane along the desk normal, its top toward the board
    const upSlope = V(0, ROOM.board.faceY0 - ROOM.board.deskFrontY, -ROOM.board.deskFrontZ).normalize();
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(upSlope, deskN).normalize(), upSlope, deskN);
    page.quaternion.setFromRotationMatrix(m);
    page.rotateZ(PLATE_ON_DESK.rot);
    ctx.group.add(page);
    // museum placards for the core
    const plates: Record<string, HTMLCanvasElement> = {
      xenon: placard(BUILD.stall.xenon, { id: 'pc/build/pl-xenon', num: '1', w: 1100, h: 150 }),
      bottom: placard(BUILD.stall.bottom, { id: 'pc/build/pl-bottom', num: '2', w: 900, h: 150 }),
      stalling: placard(SHARED.night.stalling, { id: 'pc/build/pl-stalling', w: 560, h: 170, ink: PC.manualRed }),
      tip: placard(BUILD.tips.tip, { id: 'pc/build/pl-tip', w: 900, h: 150, ink: PC.manualRed }),
      hot: placard(BUILD.tips.hot, { id: 'pc/build/pl-hot', w: 640, h: 150 }),
      allFour: placard(BUILD.chart.allFour, { id: 'pc/build/pl-allfour', w: 1100, h: 160, ink: PC.manualRed }),
    };
    // the rod board: which rods are in when the night starts, and the order they're pulled (deterministic)
    const R = ROOM.rodBoard;
    const step = (R.r * 2) / (R.rings * 2 + 1.2);
    let rodN = 0;
    for (let iy = -R.rings; iy <= R.rings; iy++) for (let ix = -R.rings; ix <= R.rings; ix++) if (Math.hypot(ix * step, iy * step) <= R.r - step * 0.45) rodN++;
    const idx = Array.from({ length: rodN }, (_, i) => i).sort((a, b) => hash(a * 7.13 + 1) - hash(b * 7.13 + 1));
    const rodIn = idx.slice(0, RODS_FROM);
    // pulled in a scattered order; the last 8 stay
    const rodOrder = rodIn.slice().sort((a, b) => hash(a * 3.7 + 9) - hash(b * 3.7 + 9));
    ST.set(ctx, { T, room, core, timer, sheet, plate, plateCv, plateTex, page, coreLight, plates, rodIn, rodOrder, rodN, lastSheet: '' });
  },

  prepare(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T } = st;
    const shot = shotAt(T, t).s;
    if (shot === 'S1' || shot === 'S3') {
      const strikes = clamp01((t - T.failed) / 0.24) + clamp01((t - T.three) / 0.24) + clamp01((t - T.times) / 0.26);
      const stamp = clamp01((t - (T.fourth - 0.08)) / 0.08);
      const key = `${strikes.toFixed(3)}:${stamp.toFixed(3)}`;
      if (key !== st.lastSheet) {
        st.lastSheet = key;
        st.room.clipboard.draw((c, w, h) => {
          c.scale(w / SHEET.W, h / SHEET.H);
          st.sheet.draw(c, { strikes, stamp });
        });
      }
    }
    if (shot === 'S5' || shot === 'S7' || shot === 'S4b') {
      const pen = ROOM.chart.penRow;
      st.room.chart.draw((c, w, h) => {
        chartDraw(c, w, h, { now: t, value: (tt) => chartAt(T, tt), feed: CHART_FEED, penRow: pen, chartH: ROOM.chart.h, pen2: PEN2 });
      });
    }
    if (shot === 'S11') {
      const pedal = easeIO(seg(t, T.brake - 0.05, T.hits), 1.5, 2.5);
      const needle = 0.12 + 0.3 * pedal + 0.66 * springStep(t, T.gas - 0.04, 2.6, 0.32);
      const c = st.plateCv.getContext('2d')!;
      st.plate.draw(c, { pedal, needle });
      st.plateTex.needsUpdate = true;
    }
  },

  update(ctx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { T, room, core, timer } = st;
    const cin = ctx.cin;
    const t = sub.t;
    const sh = shotAt(T, sub.frameT);
    const d = T.downs;
    const D0 = d[0] ?? T.drop + 1.16, D1 = d[1] ?? T.drop + 3.44, D2 = d[2] ?? T.drop + 5.72, D3 = d[3] ?? T.drop + 8.0, D5 = d[5] ?? T.drop + 12.57;

    // ---- the room
    const alarmOn = seg(t, T.power0 + 0.2, T.climbing2);
    const beacon = Math.pow(Math.max(0, Math.cos(t * Math.PI * 2 * 1.1)), 3);
    const tubeFail = (i: number) => {
      // D5: the tubes go out down the hall, nearest the core first (it took the power with it)
      const tb = ROOM.tubes[i];
      const order = (ROOM.tubes.length ? Math.abs(tb.x - CORE_AT.x) / 14 : 0) + hash(i * 1.7) * 0.08;
      const tf = D3 + 0.25 + order * (D5 - D3 - 0.8);
      if (t < tf - 0.35) return 1;
      if (t > tf) return 0;
      return hash(Math.floor(t * 24) + i * 13) > 0.45 ? 0.9 : 0.05;
    };
    const lightsMaster = t >= D5 ? 0 : 1 - 0.25 * hash(Math.floor(t * 18)) * seg(t, T.drop, T.drop + 0.4) * (t < D3 ? 1 : 0);
    const needleAll = (i: number) => {
      const idle = 0.3 + 0.25 * hash(i * 3.1);
      let v = idle + (0.98 - idle) * minJerk(seg(t, T.power0 + hash(i) * 1.2, T.climbing3End + hash(i + 4) * 0.4));
      v += 0.015 * noise1(t * 9 + i, i);
      if (t > D3) v *= tubeFail(i % ROOM.tubes.length) > 0.5 ? 1 : 0.0;
      return t >= D5 ? 0 : Math.min(1.02, v);
    };
    const lampsAll = (i: number) => {
      if (t >= D5) return 0;
      if (t < T.power0) return hash(i * 5.3) > 0.7 ? 1 : 0;
      const blink = hash(Math.floor(t * (5 + (i % 3))) * 1.3 + i * 7.1) > 0.4 ? 1.4 : 0.15;
      const v = alarmOn * blink + (1 - alarmOn) * (hash(i * 5.3) > 0.7 ? 1 : 0);
      return t > D3 ? v * (tubeFail(i % ROOM.tubes.length) > 0.5 ? 1 : 0) : v;
    };
    const lampStag = (k: number) => springKick(t, T.climbing2 + k * 0.07, 5, 0.4);
    const curse = (k: number) => {
      if (t >= D5 - 0.2) return 0;
      const base = 1 + 0.25 * alarmOn * beacon;
      const over = t > T.climbing2 + k * 0.07 ? 1.2 + 0.6 * lampStag(k) : 0;
      return base + over * (t < D3 + 1 ? 1 : 0.5);
    };
    const count = countAt(T, t);
    const rodOut = (i: number) => {
      const k = st.rodOrder.indexOf(i);
      if (st.rodIn.indexOf(i) < 0) return t > T.stop ? 1 - clamp01((t - T.stop) / ROD_TRAVEL) : 1; // already out; back in on the scram
      if (k < 0 || k >= RODS_FROM - 8) return 0; // the 8 that stay
      // rod k goes out when the counter passes it (with a needle overshoot)
      const tk = (() => {
        // invert countAt: find when the count drops below RODS_FROM - k - 0.5
        let lo = T.pull, hi = T.eight;
        const target = RODS_FROM - k - 0.5;
        for (let it = 0; it < 18; it++) {
          const mid = (lo + hi) / 2;
          if (countAt(T, mid) > target) lo = mid;
          else hi = mid;
        }
        return lo;
      })();
      const out = springStep(t, tk, 4, 0.45);
      return t > T.stop ? out * (1 - clamp01((t - T.stop) / ROD_TRAVEL)) : out;
    };
    const press = t < T.stop - 0.06 ? 0 : t < T.stop ? (t - (T.stop - 0.06)) / 0.06 : 1;
    const rs: RoomState = {
      lights: lightsMaster,
      tubes: t > D3 ? (i) => tubeFail(i) : undefined,
      alarm: t >= D5 ? 0 : (alarmOn * (0.35 + 0.9 * beacon)) * (t > T.drop ? 1.3 : 1),
      needles: t > T.power0 - 0.1 ? needleAll : undefined,
      lamps: t > T.power0 - 0.1 ? lampsAll : undefined,
      reactor: { lamps: curse, power: t >= D5 ? 0 : 1 },
      ai: { slide: 1 },
      rods: { out: rodOut, counter: count, rule: seg(t, T.rules0 - 0.6, T.rules0 + 0.2), ruleGlow: t > T.fifteenEnd ? 0.7 + 0.3 * Math.sin(t * 12) : 0 },
      estop: { guard: springStep(t, T.press, 2.4, 0.55), press, lit: t > T.stop ? (t >= D5 ? 0 : 1) : 0 },
      chart: { pens: [chartAt(T, t), PEN2], scroll: t * CHART_FEED },
      gaugeLight: t >= D5 ? 0 : 1,
      crt: { power: t >= D5 ? 0 : 1 },
    };
    room.update(t, rs);

    // ---- the core
    const power = powerAt(T, t);
    const rods = [0, 1, 2, 3, 4].map((i) => rodsAt(T, t, i));
    const xenon = 1 - 0.82 * minJerk(seg(t, T.power0, T.climbing3End + 0.5));
    const boilT = (k: number) => D0 - 0.9 + k * 0.16;
    const nf = CORE.fuel.length;
    const kickP = ctx.clock.audio.pulse(ctx.clock.audio.kick, t, 0.09);
    const cs: Partial<CoreState> = {
      power,
      bias: t < T.drop ? -1 + 0.3 * seg(t, T.power0, T.climbing3End) : -0.7 * (1 - seg(t, T.drop, D0)),
      glow: t < T.drop ? 0.8 + 0.5 * seg(t, T.power0, T.hottestEnd) : 1.6,
      whiteHot: easeIO(seg(t, T.drop - 0.05, T.drop + 3.4), 1.4, 2),
      water: Array.from({ length: nf }, (_, k) => 1 - easeIO(seg(t, boilT(k), boilT(k) + 1.8), 2, 1.5)),
      boil: Math.max(0.15 * seg(t, T.power0, T.climbing3End), 0.6 * seg(t, T.first, T.hottestEnd), seg(t, T.drop, T.drop + 0.6)),
      rods,
      rodsBack: rods.reduce((a, b) => a + b, 0) / rods.length,
      flare: 1 + 1.5 * seg(t, T.first - 0.3, T.hottestEnd),
      xenon,
      plate: {
        lift: 22 * easeIO(seg(t, D1 - 0.1, D2), 1.6, 1.4) + 55 * easeIO(seg(t, D2, D3 + 0.9), 1.2, 2),
        tilt: Math.PI * 1.02 * easeIO(seg(t, D2 - 0.25, D3 + 1.0), 2, 2.4),
        roll: 0.22 * easeIO(seg(t, D2, D3 + 1), 2, 2),
      },
      pop: easeIO(seg(t, D1 - 0.15, D1 + 1.4), 1.2, 2),
      steam: Math.max(0.25 * seg(t, T.first, T.hottestEnd), easeIO(seg(t, D0 - 0.3, D0 + 1.4), 1.4, 1.4)),
      shake: t < T.drop ? 0.08 * seg(t, T.hottest, T.drop) : (0.25 + 0.9 * kickP) * (1 - 0.5 * seg(t, D3, D5)),
      sparks: t < T.drop ? 0.7 + 0.6 * seg(t, T.power0, T.hottestEnd) : 2,
      glass: 1,
      lit: t >= D3 ? 1 - seg(t, D3, D3 + 1.5) : 1,
    };
    core.pose(t, cs);
    // the core's heat on the room
    const hot = cs.whiteHot ?? 0;
    const cl = st.coreLight;
    cl.position.copy(core.group.localToWorld(core.anchor('bottom').clone())).add(V(0, 0.15, 0.5));
    cl.color.set(PC.heat).lerp(new THREE.Color(PC.heatWhite), hot);
    cl.intensity = (t >= D5 ? 0 : 1) * (0.4 * Math.min(4, power) + 30 * hot) * (1 + 0.4 * kickP * hot);

    // ---- the timer and the page
    timer.pose(t - T.stop);
    timer.setEnv(lightsMaster * (t > D3 ? 0.4 : 1));

    // ---- camera
    const A = cin.aspect;
    const P = cin.portrait;
    const u = clamp01((sub.t - sh.a) / Math.max(0.01, sh.b - sh.a));
    let pos = V(0, 1.7, 3), tgt = V(0, 1.6, 0), fov = 32, aperture = 0.004, roll = 0;
    let jolt = 0;
    const deskN = room.deskNormal();
    const coreW = (p: THREE.Vector3) => core.group.localToWorld(p.clone());
    const coreView = (name: Parameters<PcCore['view']>[0], i?: number) => {
      const v = core.view(name, A, i);
      return { pos: coreW(v.pos), target: coreW(v.target), fov: v.fov };
    };
    switch (sh.s) {
      case 'S1': {
        // from the desk onto the sheet's title
        const C = room.anchor('clipboard');
        const up = V(0, ROOM.board.faceY0 - ROOM.board.deskFrontY, -ROOM.board.deskFrontZ).normalize();
        const title = C.clone().addScaledVector(up, 0.297 * (0.5 - 0.2));
        const dir = deskN.clone().add(V(0.18, 0, 0.42));
        const a = fit(lerpV(C, title, 0.35), dir, P ? 0.3 : 0.5, P ? 0.5 : 0.34, 30, A, 0.12);
        const b = fit(title.clone().addScaledVector(up, -0.02), dir.clone().add(V(-0.08, 0, 0)), P ? 0.24 : 0.36, P ? 0.36 : 0.22, 30, A, 0.14);
        const k = easeIO(u, 1.4, 2);
        pos = lerpV(a.pos, b.pos, k);
        tgt = lerpV(a.target, b.target, k);
        fov = 30;
        aperture = 0.0025;
        break;
      }
      case 'S2': {
        // the core, the xenon on top, the glow at the bottom: a slow crane down the face
        const a = coreView('face');
        const k = easeIO(u, 1.5, 2);
        pos = lerpV(a.pos.clone().add(V(0.05, 0.08, 0.15)), a.pos.clone().add(V(-0.03, -0.02, -0.05)), k);
        tgt = lerpV(a.target.clone().add(V(0, 0.03, 0)), a.target.clone().add(V(0, -0.02, 0)), k);
        fov = a.fov * (P ? 1.0 : 1.04);
        aperture = 0.004;
        break;
      }
      case 'S3': {
        // the attempts table; the stamp lands with a kick
        const C = room.anchor('clipboard');
        const up = V(0, ROOM.board.faceY0 - ROOM.board.deskFrontY, -ROOM.board.deskFrontZ).normalize();
        const tab = C.clone().addScaledVector(up, 0.297 * (0.5 - (SHEET.rowY[0] + SHEET.rowH * 2.1) / SHEET.H)).add(V(0.01, 0, 0));
        const dir = deskN.clone().add(V(-0.16, 0, 0.36));
        const a = fit(tab, dir, P ? 0.22 : 0.3, P ? 0.36 : 0.19, 30, A, 0.1);
        const k = easeIO(u, 1.2, 2);
        pos = a.pos.clone().addScaledVector(dir.clone().normalize(), 0.06 * (1 - k));
        tgt = a.target;
        fov = 30;
        aperture = 0.003;
        jolt = STAMP_KICK * springKick(t, T.fourth, 7, 0.3);
        break;
      }
      case 'S4a': {
        const f = room.framing('rods', A);
        const k = easeIO(u, 1.4, 2);
        const dir = f.pos.clone().sub(f.target);
        pos = f.target.clone().addScaledVector(dir, 1.12 - 0.16 * k).add(V(-0.12 + 0.1 * k, 0.02, 0));
        tgt = f.target.clone().add(V(-0.04 + 0.04 * k, 0, 0));
        fov = f.fov;
        aperture = 0.006;
        break;
      }
      case 'S4b': {
        // the counter and the rule plate; push in for "eight"
        const cnt = room.anchor('rodsCounter');
        const rule = room.anchor('rodsRule');
        const mid = lerpV(cnt, rule, 0.5);
        const a = fit(mid, V(0.12, 0.06, 1), P ? 0.42 : 0.62, P ? 0.6 : 0.36, 30, A, 0.14);
        const b = fit(lerpV(mid, cnt, 0.4), V(0.06, 0.05, 1), P ? 0.32 : 0.44, P ? 0.46 : 0.26, 30, A, 0.14);
        const k = easeIO(seg(t, T.they - 0.2, T.eightEnd + 0.2), 1.5, 2.5) * 0.85 + 0.15 * u;
        pos = lerpV(a.pos, b.pos, k);
        tgt = lerpV(a.target, b.target, k);
        fov = 30;
        aperture = 0.004;
        jolt = 0.002 * springKick(t, T.eight, 8, 0.35);
        break;
      }
      case 'S5': {
        const f = room.framing('chart', A);
        const pen = room.anchor('chartPen0');
        const k = easeIO(u, 1.2, 1.8);
        const dir = f.pos.clone().sub(f.target);
        pos = f.target.clone().addScaledVector(dir, 0.92 - 0.2 * k).add(V(0.05, -0.03, 0));
        tgt = lerpV(f.target, pen, 0.25 + 0.2 * k);
        fov = f.fov;
        aperture = 0.005;
        jolt = 0.0015 * seg(t, T.climbing1, T.climbing2);
        break;
      }
      case 'S6': {
        // the four curse lamps burn together: a fast push in
        const f = room.framing('curses', A);
        const k = easeIO(u, 1.1, 1.6);
        const dir = f.pos.clone().sub(f.target);
        pos = f.target.clone().addScaledVector(dir, 1.18 - 0.3 * k).add(V(-0.18 + 0.14 * k, 0.03, 0));
        tgt = f.target.clone();
        fov = f.fov;
        aperture = 0.006;
        roll = 0.03 * (1 - k);
        jolt = 0.004;
        break;
      }
      case 'S7': {
        // down the hall at speed, red beacons, every needle pegged
        const f = room.framing('hall', A);
        const k = easeIO(u, 1.3, 1.3);
        pos = f.pos.clone().add(V(-1.6 * k, -0.1, -0.6 * k));
        tgt = f.target.clone().add(V(-0.4 * k, 0, 0));
        fov = f.fov;
        aperture = 0.008;
        roll = -0.02 + 0.03 * k;
        jolt = 0.012;
        break;
      }
      case 'S8': {
        const f = room.framing('estop', A);
        const cap = room.anchor('estopCap');
        const k = easeIO(u, 1.4, 2);
        const dir = f.pos.clone().sub(f.target);
        pos = f.target.clone().addScaledVector(dir, 1.25 - 0.3 * k).add(V(0.06, 0.02, 0));
        tgt = lerpV(f.target, cap, 0.4);
        fov = f.fov;
        aperture = 0.004;
        jolt = 0.003 * springKick(t, T.stop, 7, 0.3) + 0.006 * springKick(t, T.gaugeStop, 6, 0.3);
        break;
      }
      case 'S9': {
        const f = room.framing('timer', A);
        const clockP = room.slots.timer.localToWorld(timer.anchor('clock'));
        const k = easeIO(u, 1.3, 2);
        const dir = f.pos.clone().sub(f.target);
        pos = f.target.clone().addScaledVector(dir, 1.08 - 0.14 * k).add(V(-0.06 + 0.04 * k, 0.0, 0));
        tgt = lerpV(f.target, clockP, 0.12 * k);
        fov = f.fov;
        aperture = 0.004;
        break;
      }
      case 'S10': {
        // the rods coming down; tilt to the hot bottom as the tips arrive; push in on "hottest"
        const a = coreView('face');
        const b = coreView('bottom');
        const k = easeIO(seg(t, T.goDown - 0.3, T.hottest + 0.1), 1.6, 2);
        pos = lerpV(a.pos, b.pos, k * 0.85);
        tgt = lerpV(a.target, b.target, k);
        fov = a.fov + (b.fov - a.fov) * k * 0.85;
        aperture = 0.004;
        jolt = 0.002 * springKick(t, T.hottest, 6, 0.35);
        break;
      }
      case 'S11': {
        // the manual's plate on the desk, from above
        const c = st.page.position.clone();
        const pageUp = V(0, 1, 0).applyQuaternion(st.page.quaternion);
        const n = V(0, 0, 1).applyQuaternion(st.page.quaternion);
        const a = fit(c.clone().addScaledVector(pageUp, 0.01), n.clone().add(V(0.05, 0, 0.18)), P ? 0.25 : 0.42, P ? 0.4 : 0.26, 30, A, 0.12);
        const k = easeIO(u, 1.2, 1.6);
        pos = a.pos.clone().addScaledVector(n, -0.04 * k);
        tgt = a.target;
        fov = 30;
        aperture = 0.0025;
        jolt = 0.002 * springKick(t, T.gas, 7, 0.3);
        break;
      }
      case 'D1':
      case 'D2': {
        // white-hot from the bottom up; then the steam: a slow pull back with the shake
        const a = coreView('face');
        const kk = sh.s === 'D1' ? 0.15 * u : 0.15 + 0.35 * u;
        pos = a.pos.clone().add(V(0, 0.02, 0.25 * kk));
        tgt = a.target.clone();
        fov = a.fov * (1 + 0.15 * kk);
        aperture = 0.003;
        jolt = 0.006 + 0.01 * kickP;
        break;
      }
      case 'D3': {
        const a = coreView('face');
        const b = coreView('plate');
        const k = easeIO(u, 1.4, 1.8);
        pos = lerpV(a.pos.clone().add(V(0, 0.02, 0.15)), b.pos.clone().add(V(0, -0.05, 0.2)), k);
        tgt = lerpV(a.target, b.target.clone().add(V(0, 0.12, 0)), k);
        fov = b.fov * 1.1;
        aperture = 0.003;
        jolt = 0.006 + 0.012 * kickP;
        break;
      }
      case 'D4': {
        const b = coreView('plate');
        const c = coreView('case');
        const k = easeIO(u, 1.3, 2);
        pos = lerpV(b.pos.clone().add(V(0, -0.05, 0.2)), c.pos.clone().add(V(0.4, 0.2, 0.6)), k);
        tgt = lerpV(b.target.clone().add(V(0, 0.2, 0)), c.target.clone().add(V(0, 0.35, 0)), k);
        fov = c.fov * 1.05;
        aperture = 0.004;
        jolt = 0.004 + 0.01 * kickP;
        break;
      }
      case 'D5':
      case 'D6': {
        // down the hall as the lights die; the core's glow fading at the right
        const f = room.framing('hall', A);
        const k = easeIO(clamp01((t - D3) / (D5 - D3 + 0.6)), 1.2, 1.8);
        pos = f.pos.clone().add(V(0.3 - 0.5 * k, 0.05, 0.4 - 0.4 * k));
        tgt = f.target.clone();
        fov = f.fov;
        aperture = 0.006;
        jolt = 0.003 + 0.006 * kickP * (1 - k);
        break;
      }
    }
    if (jolt > 0) {
      const s = shake(t * 3, jolt, 11);
      pos.add(s);
      tgt.add(s.multiplyScalar(0.5));
    }
    cin.shot(pos, tgt, { fov, aperture, roll });
    cin.scene.background = new THREE.Color(PC.night);

    // ---- grade
    const g = cin.grade;
    g.gain = [...NIGHT_GAIN];
    g.vignette = 0.42;
    g.grain = 0.07;
    g.bloom = 0.4;
    g.halation = 0.3;
    if (t > T.power0) {
      const red = alarmOn * beacon * 0.08;
      g.gain = [NIGHT_GAIN[0] + red, NIGHT_GAIN[1] - red * 0.5, NIGHT_GAIN[2] - red * 0.6];
    }
    if (sh.s === 'S3') g.flash = 0.12 * Math.exp(-Math.max(0, t - T.fourth) / 0.06) * (t > T.fourth ? 1 : 0);
    if (sh.s === 'S8') g.flash = 0.35 * Math.exp(-Math.max(0, t - T.gaugeStop) / 0.1) * (t > T.gaugeStop ? 1 : 0);
    if (sh.s === 'D1') {
      g.flash = 0.9 * Math.exp(-Math.max(0, t - T.drop) / 0.12);
      g.flashColor = [1, 0.96, 0.88];
      g.bloom = 0.7;
      g.exposure = 1 + 0.3 * kickP;
    }
    if (sh.s === 'D2' || sh.s === 'D3' || sh.s === 'D4') {
      g.bloom = 0.65;
      g.exposure = 1 + 0.2 * kickP;
      g.aberration = 0.9;
    }
    if (sh.s === 'D6') g.fade = 1;
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T, core } = st;
    const sh = shotAt(T, t).s;
    const c = ctx.cin.hud;
    const P = ctx.cin.portrait;
    const coreW = (p: THREE.Vector3) => core.group.localToWorld(p.clone());
    /** a placard on a leader line to a 3D point (fades in from t0) */
    const tag = (cv: HTMLCanvasElement, at: THREE.Vector3, dx: number, dy: number, w: number, t0: number) => {
      const k = clamp01((t - t0) / 0.25);
      if (k <= 0) return;
      const p = ctx.cin.project(at);
      if (!p.visible) return;
      const h = (w * cv.height) / cv.width;
      const x = Math.max(64, Math.min(ctx.cin.W - 64 - w, p.x + dx));
      const y = Math.max(64, Math.min(ctx.cin.H - 64 - h, p.y + dy));
      c.save();
      c.globalAlpha = k;
      c.strokeStyle = 'rgba(236,232,220,0.85)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(p.x, p.y);
      const ex = x + (dx < 0 ? w : 0), ey = y + h / 2;
      c.lineTo(ex, ey);
      c.stroke();
      c.fillStyle = 'rgba(236,232,220,0.95)';
      c.beginPath();
      c.arc(p.x, p.y, 5, 0, Math.PI * 2);
      c.fill();
      c.shadowColor = 'rgba(0,0,0,0.5)';
      c.shadowBlur = 12;
      c.shadowOffsetY = 4;
      c.drawImage(cv, x, y + (1 - k) * 8, w, h);
      c.restore();
    };
    const W = P ? 520 : 470;
    if (sh === 'S2') {
      tag(st.plates.xenon, coreW(core.anchor('top')), P ? -W * 0.5 : 110, P ? -190 : -150, W * 1.1, T.stalling0 + 0.05);
      tag(st.plates.bottom, coreW(core.anchor('bottom')), P ? -W * 0.4 : 120, P ? 120 : 60, W * 0.9, T.stalling - 0.25);
      tag(st.plates.stalling, coreW(core.anchor('center')), P ? -W * 0.3 : -W * 0.95, P ? -40 : -40, W * 0.55, T.stalling);
    }
    if (sh === 'S10') {
      const u = rodsAt(T, t, 2);
      tag(st.plates.tip, coreW(core.tip(2, u)), P ? -W * 0.45 : 140, P ? -170 : -110, W * 0.95, T.speedUp);
      tag(st.plates.hot, coreW(core.anchor('bottom')), P ? -W * 0.3 : -W * 0.85, P ? 150 : 70, W * 0.65, T.right);
    }
    if (sh === 'S6') {
      const k = clamp01((t - T.climbing2 - 0.1) / 0.2);
      if (k > 0) {
        const w = P ? 760 : 680;
        const h = (w * st.plates.allFour.height) / st.plates.allFour.width;
        c.save();
        c.globalAlpha = k;
        c.drawImage(st.plates.allFour, ctx.cin.W / 2 - w / 2, P ? ctx.cin.H * 0.2 : 96, w, h);
        c.restore();
      }
    }
  },

  lyrics(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return { ...ROOM_LOOK };
    const sh = shotAt(st.T, t).s;
    if (sh === 'S11') return { ...MANUAL, place: 'low' };
    if (sh === 'D1' || sh === 'D2' || sh === 'D3' || sh === 'D4' || sh === 'D5' || sh === 'D6') return { ...ROOM_LOOK, place: 'low' };
    return { ...ROOM_LOOK, place: 'low' };
  },

  shutter(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return 0.5;
    const sh = shotAt(st.T, t).s;
    return sh === 'S6' || sh === 'S7' || sh === 'D1' ? SHUTTER_FAST : 0.5;
  },
};
export default section;
