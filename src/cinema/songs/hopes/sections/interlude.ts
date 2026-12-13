import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, clamp01, hash, hit } from '../../../kit/anim.ts';
import { HcOffice, gradeOffice, drawSlate } from '../../../heroes/hc-office.ts';
import { OFFICE } from '../../../heroes/hc-office.ts';
import { PaperPerson, type PersonSample } from './interlude-person.ts';
import { VOICES } from '../look.ts';
import { INTERLUDE, PATTER, HC_WORDS } from '../copy.ts';
import { HC } from '../palette.ts';
import { HeatGlobe } from './interlude-globe.ts';
import { DeskThermometer } from './interlude-thermo.ts';
import { AtomDrift, type AtomPose } from './interlude-atoms.ts';
import { HotSheets } from './interlude-paper.ts';
import { HeatHaze } from './interlude-haze.ts';
import { paperTag, counter, captionSlip, EDGE } from './patter-hud.ts';
import { interludeTimes, type InterludeTimes } from './interlude-time.ts';

/**
 * INTERLUDE · 116.75–136.84 · "It needn't hate you" (builder D). Slow, grand,
 * dark and sober: no villain, no gore; the planet is the victim in the frame.
 * Storyboard: docs/storyboard-07.md (INTERLUDE). Book: Ch. 5, "through its
 * eyes": factories double until the limit, which isn't fuel but the heat Earth
 * can radiate; "a few hundred degrees … Hot enough to boil the oceans"; "You
 * wouldn't need to hate humanity to use their atoms for something else."
 *
 * Shots (chosen by frame time; each cuts just before its word):
 *   K   t0 → "It"           lights-out: the beat after the patter's NO, the office dark but for the door's blue
 *                            glass and the lamp's dying filament (LIGHTS_OUT); the room comes back up into A
 *   A   → "You're"          the lamp dims; the antique globe turns slowly in its last warm light;
 *                            the MACHINE door behind it glows steady and calm (no breathing, no face)
 *                                                       "It needn't hate you, needn't scorn you, needn't wish you ill"
 *   B   → "And"             a paper person (builder B's standee) comes apart, gently, into engraved
 *                            atoms (H, O, C, N) that drift off the desk and under the door into its
 *                            blue light; focus pulls from her to the door
 *                                                       "You're just made of atoms it could use for something else. It will."
 *   C   → "till"            close on the globe: one brick chimney sprouts on "factories", then they
 *                            DOUBLE (1, 2, 4 … 512, the count beside it); the light starts to warm
 *                                                       "And the factories run hotter"
 *   D   → "Not"             the desk set's thermometer, the steaming globe behind it: the column
 *                            climbs past WATER BOILS · 100 °C on "boil", on toward FACTORIES · a few
 *                            hundred °C                 "till the oceans start to boil"
 *   E   → t1                the slow pull-back: a smoking, steaming globe on a heat-orange desk, the
 *                            letters browning and curling, the blue door beyond; the one caption
 *                            NOT MALICE · JUST HEAT    "Not from malice, not from cruelty, just the heat, and just the toil."
 * Words: copy.ts INTERLUDE. Word times: interlude-time.ts. Heroes: interlude-globe.ts (chimneys,
 * smoke, steam), interlude-thermo.ts, interlude-atoms.ts, interlude-paper.ts; the office
 * (hc-office.ts, builder A), the paper person (hc-silhouette.ts, builder B). Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tweakables
/** cuts land this long before their word */
const CUT_LEAD = 0.1;
/** K → A: the beat after the NO is lights-out in the office, not black (sweep 7, critic-i #6: a second of pure black
 *  read like a dropped stream): the lamp's filament dies to an ember (`lamp`, warmed through), the room's bounce
 *  falls (`fill`), the door's blue glass glows on as in the intro's first shot; the grade at `exposure` */
const LIGHTS_OUT = { lamp: 0.22, fill: 0, exposure: 0.4 };
/** K → A: the room's light comes back up from LIGHTS_OUT from (T.it + FADE_IN[0]) over FADE_IN[1] s */
const FADE_IN: [number, number] = [-0.12, 1.1];
/**
 * the set (desk top, metres), placed relative to builder A's door so it follows the office layout:
 * the globe stands in front of the MACHINE door, the desk set to its right, the paper person to its left
 */
const D0 = OFFICE.door.x;
const GLOBE_AT = new THREE.Vector3(D0, 0, -0.02);
const GLOBE_H = 0.42;
const THERMO_AT = new THREE.Vector3(D0 + 0.27, 0, 0.13);
const THERMO_YAW = 0.45;
const THERMO_H = 0.25;
const SIL_AT = new THREE.Vector3(D0 - 0.23, 0, 0.19);
const SIL_H = 0.15;
const SIL_YAW = 0.15;
/** the first factory stands on the globe's top, toward the camera (world direction from its centre) */
const SEED_DIR = new THREE.Vector3(0, 1, 0.14);
/** the letters lying about (pos x, z, yaw) */
/** the letters lying about (x offset from the globe, z, yaw) */
const SHEETS: [number, number, number][] = [
  /* (sweep 8: the first three lay over each other at one height; now clear of each other) */
  // (sweep 8: further back, so none lies under the read-along low in the frame in any shot)
  [-0.34, 0.1, 0.35],
  [0.24, 0.11, -0.25],
  [-0.14, 0.12, 0.12],
  [-0.46, -0.04, -0.5],
  [-0.28, -0.16, 0.6],
  [0.36, -0.1, 0.2],
];
/** the globe's turn (rad/s), and where it starts (rad; keeps the maker's cartouche turned away in the close-ups) */
const SPIN_RATE = 0.22;
const SPIN_PHASE = Math.PI;
/** the turn slows to a stop over SPIN_STOP s, still from "factories" on, standing where it used to stand on "factories"
 *  (C's close-up unchanged): the factories stand still under the brass meridian that hugs the ball (sweep 7: turning,
 *  the 15 mm chimneys went through the ring, E 126.9-136.8; interlude-globe.ts UNDER_RING keeps them out from under it) */
const SPIN_STOP = 1.6;
/** the light: lamp level and warmth across A (it dims), and the heat across C–E */
const LAMP_A: [number, number] = [1.0, 0.55];
const LAMP_END = 0.5;
/** C: chimney generations: generation g (2^g chimneys) sprouts at "factories" + g × GEN_DT */
const GEN_DT = 0.19;
const GENS = 9;
/** C: the camera's view of the globe (offset from its centre) */
const C_CAM = { l: new THREE.Vector3(-0.06, 0.2, 0.36), p: new THREE.Vector3(-0.05, 0.22, 0.5) };
const C_PUSH = 0.86;
/** C: where it looks (offset from the globe's centre, in globe radii): the crown, the door's glass behind it */
const C_AIM = new THREE.Vector3(0, 0.82, 0.1);
/** D: the thermometer: temperature at the cut, at "boil" (it passes 100 here), and at the end of E (°C) */
const TEMP_START = 30;
const TEMP_BOIL = 104;
const TEMP_END = 330;
/** D: the camera's view of the thermometer (offset from its scale, in its local frame) */
const D_CAM = { l: new THREE.Vector3(0.16, 0.03, 0.3), p: new THREE.Vector3(0.12, 0.03, 0.4) };
/** D: the camera aims this far left of the scale (m, along the desk set's face) so the globe shares the frame */
const D_SHIFT = { l: -0.045, p: -0.01 };
/** D: the scale's two tags, offset from their marks (px: x, y), right of the scale in both aspects (sweep 7: 9:16's
 *  sat centred on the scale, over the column) */
const THERMO_TAGS = { l: { boils: [300, 80], factories: [320, -60] }, p: { boils: [250, 70], factories: [250, -50] } };
/** D: FACTORIES · a few hundred °C comes up on "oceans" (+ [0], over [1] s), so the factories' band is named before
 *  the column passes WATER BOILS on "boil" (sweep 7: it came up after "boil" and was half-faded at the cut, 128.2) */
const FACT_TAG: [number, number] = [0, 0.35];
/** E: the pull-back (offsets from the globe's centre): from → to */
const E_FROM = { l: new THREE.Vector3(-0.1, 0.02, 0.55), p: new THREE.Vector3(-0.08, 0.04, 0.8) };
const E_TO = { l: new THREE.Vector3(-0.38, 0.34, 1.55), p: new THREE.Vector3(-0.3, 0.42, 2.1) };
/** B: the atoms: how many; she comes apart from the edges in from "atoms" + B_START over B_RELEASE s
 *  (each atom lifts off where the front reaches it); how long each drifts */
const N_ATOMS = 22;
const B_START = 0.05;
const B_RELEASE = 1.9;
const B_DRIFT: [number, number] = [2.6, 3.4];
/** B: the atoms fade once they're this far along their path (they've receded into the door's light) */
const B_FADE = [0.62, 0.86] as [number, number];
/** B: an atom that lets go low on her starts at least this high over her foot's base (m), so it never grows up through
 *  the sheet she stands on (sweep 7: the first H rose through the paper at her foot, 123.4-123.6) */
const ATOM_CLEAR = 0.012;
/** B: the camera (pos, aim) at the start and end of the shot; focus pulls from her to the door */
/** B: the camera at desk level, so she stands black against the door's blue glass (offsets from her feet) */
const B_CAM = {
  l: { from: new THREE.Vector3(-0.1, 0.03, 0.43), to: new THREE.Vector3(-0.08, 0.05, 0.35), aimFrom: new THREE.Vector3(0.1, 0.07, -0.69), aimTo: new THREE.Vector3(0.13, 0.14, -1.39) },
  p: { from: new THREE.Vector3(-0.06, 0.035, 0.59), to: new THREE.Vector3(-0.05, 0.06, 0.51), aimFrom: new THREE.Vector3(0.05, 0.12, -0.69), aimTo: new THREE.Vector3(0.09, 0.2, -1.39) },
};
/** B: where the atoms go: into the lower glass of the door (x range about the door's centre, y range), fading out by FADE_Z */
/** B: a small aperture so the atoms stay crisp as they drift */
const B_APERTURE = 0.0018;
const B_GOAL = { x: [-0.26, 0.02] as [number, number], y: [0.26, 0.55] as [number, number], fadeZ: -1.55 };
/** E: how far the letters brown (0..1, 1 = scorched through) and curl at the end */
const SHEET_BROWN = 0.62;
const SHEET_CURL = 0.55;
/** E: the sheets finish curling half a second after "toil."'s sung syllable, this long after the word STARTS (s). Not
 *  keyed to the word's end: round 9's timing fix (4948c2ced) held "toil." to 138.24 over the swell, which slowed the curl;
 *  0.63 keeps r17's (curled by 135.71) */
const TOIL_SUNG = 0.63;
/** E: the caption's centre (fractions of the frame: x, y) in 16:9 and 9:16, on the dark wall clear of the door */
const CAPTION_AT = { l: [0.77, 0.18], p: [0.5, 0.155] };
/** E: the heat haze over the globe: strength across the shot, sheet size (m) */
const HAZE = { amount: 1.0, w: 0.55, h: 0.6 };
/** the hot globe's own light on the desk round it (candela at full heat) */
const HEAT_LIGHT = 0.45;
/** grade: the warm room cooling to heat-orange */
const GRADE_A = { bloom: 0.34, vignette: 0.5, saturation: 0.96, contrast: 1.08 };
const GRADE_HOT = { bloom: 0.42, halation: 0.42, vignette: 0.55, saturation: 1.08, contrast: 1.1 };

// ---------------------------------------------------------------- state
type Shot = 'K' | 'A' | 'B' | 'C' | 'D' | 'E';
const ORDER: Shot[] = ['K', 'A', 'B', 'C', 'D', 'E'];
interface World {
  office: HcOffice;
  globe: HeatGlobe;
  thermo: DeskThermometer;
  person: PaperPerson;
  atoms: AtomDrift;
  sheets: HotSheets;
  haze: HeatHaze;
}
let W: World;
let T: InterludeTimes;
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function starts(): Record<Shot, number> {
  return { K: T.t0, A: T.it - 0.12, B: T.youre - CUT_LEAD, C: T.and - CUT_LEAD, D: T.till - CUT_LEAD, E: T.not1 - CUT_LEAD };
}
function shotAt(t: number): Shot {
  const s = starts();
  let r: Shot = 'K';
  for (const k of ORDER) if (t >= s[k]) r = k;
  return r;
}
const shotStart = (s: Shot) => starts()[s];
const shotEnd = (s: Shot) => {
  const i = ORDER.indexOf(s);
  return i < ORDER.length - 1 ? starts()[ORDER[i + 1]] : T.t1;
};

/** the globe's turn at time t */
function spinAt(t: number) {
  const t1 = T.factories;
  const t0 = t1 - SPIN_STOP;
  const still = SPIN_PHASE + SPIN_RATE * (t1 - T.t0);
  if (t >= t1) return still;
  if (t >= t0) return still - (SPIN_RATE * (t1 - t) ** 2) / (2 * SPIN_STOP);
  return still - (SPIN_RATE * SPIN_STOP) / 2 - SPIN_RATE * (t0 - t);
}
/** generation g's sprouting time */
const genT = (g: number) => T.factories + g * GEN_DT;
/** chimney i's generation (0 → 1 chimney, 1 → 2, 2 → 4 …) */
const genOf = (i: number) => (i === 0 ? 0 : Math.floor(Math.log2(i)) + 1);
const bornAt = (i: number) => (genOf(i) > GENS ? Infinity : genT(genOf(i)) + hash(i * 3.1) * 0.06);
/** how many chimneys stand at t */
function chimneysAt(t: number) {
  let n = 0;
  for (let g = 0; g <= GENS; g++) if (t >= genT(g)) n = 2 ** g;
  return n;
}
/** the heat (0..1): it begins with the factories and is full by the end */
const heatAt = (t: number) => 0.55 * smooth(seg(t, T.hotter - 0.4, T.boil)) + 0.45 * smooth(seg(t, T.boil, T.heat + 1.0));
/** the thermometer's reading (°C) */
function tempAt(t: number) {
  if (t < T.boil) return lerp(TEMP_START, TEMP_BOIL, smooth(seg(t, T.till - 0.1, T.boil)) ** 1.15);
  return lerp(TEMP_BOIL, TEMP_END, smooth(seg(t, T.boil, T.toil)));
}
/** the lamp: dims through A; warmth follows the heat */
function lampAt(t: number) {
  const a = lerp(LAMP_A[0], LAMP_A[1], smooth(seg(t, T.it, T.ill + 0.4)));
  return lerp(a, LAMP_END, smooth(seg(t, T.hotter, T.heat)));
}

// ---------------------------------------------------------------- the atoms' journey
let SAMPLES: PersonSample[] = [];
/** her erosion (0 whole .. 1 gone) at t */
const erodeAt = (t: number) => seg(t, T.atoms + B_START, T.atoms + B_START + B_RELEASE);
/** where atom i is at time t (null = still paper) */
function atomPose(t: number, i: number, person: PaperPerson): AtomPose | null {
  const smp = SAMPLES[i];
  if (!smp) return null;
  // it lets go when the eroding front reaches its spot on her
  const birth = T.atoms + B_START + person.erodeOf(smp.f) * B_RELEASE;
  if (t < birth) return null;
  const dur = lerp(B_DRIFT[0], B_DRIFT[1], hash(i * 2.9));
  const u = clamp01((t - birth) / dur);
  const e = easeInOutCubic(u) * 0.55 + u * 0.45;
  const start = person.world(smp.local);
  const ground = person.world(V3(0, 0, 0)).y;
  if (start.y < ground + ATOM_CLEAR) start.y = ground + ATOM_CLEAR;
  const sx = hash(i * 5.3);
  const sy = hash(i * 8.1);
  const side = start.x < SIL_AT.x ? -1 : 1;
  // a gentle lift off the paper, then an arc up and away into the door's glass
  const goal = V3(D0 + lerp(B_GOAL.x[0], B_GOAL.x[1], sx), lerp(B_GOAL.y[0], B_GOAL.y[1], sy), OFFICE.wallZ + 0.05);
  const p1 = start.clone().add(V3(0.03 * side + 0.02 * (sx - 0.5), 0.035 + 0.025 * sy, 0.01));
  const p2 = start.clone().add(V3(0.07 * side + 0.06 * (sx - 0.5), 0.1 + 0.08 * sy, -0.08));
  const p3 = start.clone().lerp(goal, 0.38).add(V3(0.05 * side, 0.08 * sy, 0));
  const p4 = start.clone().lerp(goal, 0.75);
  const pos = bez4(start, p1, p2, p3, p4, e);
  const show = smooth(seg(t, birth, birth + 0.3)) * (1 - smooth(seg(u, B_FADE[0], B_FADE[1])));
  const blue = smooth(seg(u, 0.2, 0.7));
  return { pos, show, blue, spin: (t - birth) * (0.4 + 0.5 * hash(i * 4.4)) * (hash(i) > 0.5 ? 1 : -1) };
}
/** the middle of the atoms in the air at t (a sample of them), or null before they leave */
function swarmCentre(t: number) {
  const c = new THREE.Vector3();
  let n = 0;
  for (let i = 0; i < N_ATOMS; i += 2) {
    const p = atomPose(t, i, W.person);
    if (!p || p.show < 0.5) continue;
    c.add(p.pos);
    n++;
  }
  return n ? c.divideScalar(n) : null;
}
function bez4(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, e: THREE.Vector3, u: number) {
  // a smooth Catmull-Rom through five points
  const pts = [a, b, c, d, e];
  const seg4 = Math.min(3, Math.floor(u * 4));
  const f = u * 4 - seg4;
  const p0 = pts[Math.max(0, seg4 - 1)];
  const p1 = pts[seg4];
  const p2 = pts[seg4 + 1];
  const p3 = pts[Math.min(4, seg4 + 2)];
  const f2 = f * f;
  const f3 = f2 * f;
  return new THREE.Vector3(
    0.5 * (2 * p1.x + (-p0.x + p2.x) * f + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * f2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * f3),
    0.5 * (2 * p1.y + (-p0.y + p2.y) * f + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * f2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * f3),
    0.5 * (2 * p1.z + (-p0.z + p2.z) * f + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * f2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * f3),
  );
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus?: number;
  ap: number;
}
function camFor(ctx: SectionCtx, s: Shot, t: number): Cam {
  const P = ctx.cin.portrait;
  const u = seg(t, shotStart(s), shotEnd(s));
  const gc = W.globe.centre();
  switch (s) {
    case 'K':
    case 'A': {
      // a slow low arc round the turning globe, the door's glow beyond it
      const k = easeInOutCubic(seg(t, shotStart('A') - 0.6, shotEnd('A')));
      const az = lerp(-0.6, -0.4, k);
      const r = P ? lerp(1.3, 1.18, k) : lerp(0.98, 0.86, k);
      const pos = gc.clone().add(V3(Math.sin(az) * r, lerp(-0.1, -0.05, k), Math.cos(az) * r));
      const tgt = gc.clone().add(V3(0.0, P ? -0.02 : -0.05, 0));
      return { pos, tgt, fov: P ? 44 : 30, focus: pos.distanceTo(gc) - W.globe.radius * 0.6, ap: 0.006 };
    }
    case 'B': {
      const C = P ? B_CAM.p : B_CAM.l;
      const k = easeInOutCubic(seg(t, T.atoms - 0.2, T.will + 0.2));
      const pos = C.from.clone().lerp(C.to, k).add(SIL_AT);
      const tgt = C.aimFrom.clone().lerp(C.aimTo, smooth(k)).add(SIL_AT);
      // focus follows the drift: on her, then on the middle of the swarm of atoms as it travels to the door
      const fNear = pos.distanceTo(SIL_AT.clone().add(V3(0, SIL_H * 0.6, 0)));
      const swarm = swarmCentre(t);
      const fSwarm = swarm ? pos.distanceTo(swarm) : fNear;
      const fk = smooth(seg(t, T.atoms, T.atoms + 0.6));
      return { pos, tgt, fov: P ? 44 : 30, focus: lerp(fNear, fSwarm, fk), ap: B_APERTURE };
    }
    case 'C': {
      // close on the globe's face where the first factory stands; a slow push
      const k = easeInOutCubic(u);
      const off = (P ? C_CAM.p : C_CAM.l).clone().multiplyScalar(lerp(1, C_PUSH, k));
      const pos = gc.clone().add(off);
      const tgt = gc.clone().addScaledVector(C_AIM, W.globe.radius);
      return { pos, tgt, fov: P ? 40 : 28, focus: pos.distanceTo(tgt), ap: 0.003 };
    }
    case 'D': {
      // the thermometer in macro, the steaming globe soft behind it; a slow tilt up with the column
      const k = easeInOutCubic(u);
      const m100 = W.thermo.markWorld(100);
      const m0 = W.thermo.markWorld(30);
      const yaw = THERMO_YAW;
      const off = (P ? D_CAM.p : D_CAM.l).clone().applyAxisAngle(V3(0, 1, 0), yaw);
      const aim = m0.clone().lerp(m100, lerp(0.35, 0.85, k)).add(V3(P ? D_SHIFT.p : D_SHIFT.l, 0, 0).applyAxisAngle(V3(0, 1, 0), yaw));
      const pos = aim.clone().add(off).add(V3(0, lerp(-0.012, 0.012, k), 0));
      return { pos, tgt: aim, fov: P ? 40 : 26, focus: pos.distanceTo(m100), ap: 0.003 };
    }
    default: {
      // E: the slow pull-back
      const k = easeInOutCubic(seg(t, shotStart('E'), T.t1));
      const from = (P ? E_FROM.p : E_FROM.l).clone();
      const to = (P ? E_TO.p : E_TO.l).clone();
      const pos = gc.clone().add(from.lerp(to, k));
      const tgt = gc.clone().add(V3(lerp(0.0, 0.05, k), lerp(0.02, P ? 0.12 : 0.08, k), lerp(0, -0.25, k)));
      return { pos, tgt, fov: P ? lerp(42, 46, k) : lerp(30, 34, k), focus: pos.distanceTo(gc), ap: lerp(0.005, 0.009, k) };
    }
  }
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    T = interludeTimes(ctx);
    const cin = ctx.cin;
    const office = await HcOffice.create(cin);
    ctx.group.add(office.group);
    const globe = await HeatGlobe.create(cin, { height: GLOBE_H });
    globe.group.position.copy(GLOBE_AT);
    ctx.group.add(globe.group);
    // the first factory stands where the close-up looks (the globe's face toward camera C at "factories")
    globe.update(T.factories, { spin: spinAt(T.factories) });
    globe.plantFacing(SEED_DIR);
    const thermo = await DeskThermometer.create(cin, { height: THERMO_H });
    thermo.group.position.copy(THERMO_AT);
    thermo.group.rotation.y = THERMO_YAW;
    ctx.group.add(thermo.group);
    // the glass's lines: the lamp behind it (warm), the room's bounce in front, the door's blue glass
    ctx.group.updateMatrixWorld(true);
    thermo.setLights({ key: office.lampPos(), fill: office.lights.bounce.getWorldPosition(V3(0, 0, 0)), rim: office.doorCentre() });
    // a paper woman (builder B's profile) in a little wooden foot; she comes apart from the edges in
    const person = new PaperPerson(cin, { kind: 'woman', height: SIL_H });
    person.group.position.copy(SIL_AT);
    person.group.rotation.y = SIL_YAW;
    ctx.group.add(person.group);
    SAMPLES = person.pick(N_ATOMS);
    const atoms = new AtomDrift(cin, N_ATOMS);
    ctx.group.add(atoms.mesh);
    const hopes = PATTER.flood.slice(0, SHEETS.length);
    const sheets = new HotSheets(cin, hopes, (i) => HC_WORDS.kicker(PATTER.tally.from + 4 + i * 9));
    SHEETS.forEach(([x, z, yaw], i) => sheets.place(i, { pos: V3(GLOBE_AT.x + x, 0.0045, z), yaw }));
    ctx.group.add(sheets.group);
    const haze = new HeatHaze(2);
    ctx.group.add(haze.group);
    W = { office, globe, thermo, person, atoms, sheets, haze };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color(0x000000);
    const heat = heatAt(t);
    // the office: out of the dark (K, LIGHTS_OUT) the lamp comes back up, then dims and warms; the door glows steady and calm
    const up = s === 'K' ? 0 : smooth(seg(t, T.it + FADE_IN[0], T.it + FADE_IN[0] + FADE_IN[1]));
    const warmTo = lerp(0.15, 1, smooth(seg(t, T.it, T.heat)));
    const lamp = lerp(LIGHTS_OUT.lamp, lampAt(t), up);
    W.office.set({ t, lamp, lampWarm: lerp(1, warmTo, up), fill: lerp(LIGHTS_OUT.fill, 1, up), heat, door: 1.0, doorBreath: 0, show: { tray: false } }, sub);
    // the globe turns; chimneys double from "factories"; smoke follows them; the oceans steam from "oceans"
    W.globe.update(t, {
      spin: spinAt(t),
      born: bornAt,
      heat,
      smoke: smooth(seg(t, T.factories + 0.3, T.hotter + 0.4)),
      steam: smooth(seg(t, T.oceans - 0.2, T.boil + 0.3)),
      column: smooth(seg(t, T.hotter, T.not1 + 0.5)),
      heatLight: HEAT_LIGHT,
    });
    W.thermo.update({ temp: tempAt(t), light: lamp });
    // heat haze rising off the globe (C on: the air starts to shimmer as the factories run hotter)
    const gtop = W.globe.centre().add(V3(0, W.globe.radius * 0.6, 0));
    W.haze.update(t, cin.camera, { at: gtop, amount: (s === 'C' || s === 'D' || s === 'E' ? 1 : 0) * HAZE.amount * smooth(seg(heat, 0.15, 0.7)), width: HAZE.w, height: HAZE.h });
    // the paper person: whole until "atoms", then she comes apart from the edges in (the foot stays)
    W.person.update({ erode: erodeAt(t) });
    W.person.group.visible = s === 'A' || s === 'B' || s === 'K';
    W.atoms.mesh.visible = s === 'B';
    if (s === 'B') W.atoms.update(t, cin.camera, (i) => atomPose(t, i, W.person));
    // the letters brown and curl in the heat
    W.sheets.update(t, { brown: SHEET_BROWN * smooth(seg(t, T.boil - 0.5, T.toil)), curl: SHEET_CURL * smooth(seg(t, T.malice, T.toil + TOIL_SUNG + 0.5)) });
    // ---- camera
    const cam = camFor(ctx, s, t);
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('dcam') : null;
    if (dbg) {
      const v = dbg.split(',').map(Number);
      cin.shot(V3(v[0], v[1], v[2]), V3(v[3], v[4], v[5]), { fov: v[6] ?? 30, aperture: v[7] ?? 0 });
    } else cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus ?? cam.pos.distanceTo(cam.tgt), aperture: cam.ap });
    // ---- grade: the warm room cooling into heat
    gradeOffice(cin, GRADE_A);
    const G = cin.grade;
    G.bloom = lerp(GRADE_A.bloom, GRADE_HOT.bloom, heat);
    G.halation = lerp(0.3, GRADE_HOT.halation, heat);
    G.vignette = lerp(GRADE_A.vignette, GRADE_HOT.vignette, heat);
    G.saturation = lerp(GRADE_A.saturation, GRADE_HOT.saturation, heat);
    G.contrast = lerp(GRADE_A.contrast, GRADE_HOT.contrast, heat);
    G.gain = [lerp(1, 1.1, heat), lerp(1, 0.94, heat), lerp(1, 0.8, heat)];
    const fadeIn = s === 'K' ? 0 : smooth(seg(t, T.it + FADE_IN[0], T.it + FADE_IN[0] + FADE_IN[1]));
    G.exposure = lerp(LIGHTS_OUT.exposure, 1.0, fadeIn);
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    if (s === 'K') return;
    drawSlate(cin, smooth(seg(t, T.it + 0.5, T.it + 1.5)));
    const k = P ? 1.3 : 1.05;
    if (s === 'B') {
      // the note on the drift: what you're made of
      const a = smooth(seg(t, T.atoms + 0.3, T.atoms + 0.45)) * (1 - smooth(seg(t, T.will - 0.15, T.will)));
      const at = cin.project(W.person.chest());
      paperTag(c, P ? cin.W * 0.5 : cin.W * 0.2, P ? 300 : cin.H * 0.32, INTERLUDE.atomsNote.label, INTERLUDE.atomsNote.value, { a, k, W: cin.W, H: cin.H, anchor: { x: at.x, y: at.y } });
    }
    if (s === 'C' || s === 'D') {
      // the doubling count
      const n = chimneysAt(t);
      if (n > 0) {
        const last = genT(Math.round(Math.log2(n)));
        const pop = hit(t, last, 0.12);
        const a = smooth(seg(t, T.factories - 0.05, T.factories + 0.2)) * (1 - smooth(seg(t, genT(GENS) + 0.7, genT(GENS) + 1.1)));
        const x = P ? EDGE + 20 : EDGE + 40;
        // (9:16, sweep 8: under THE MACHINE on the door's glass: at 230 it printed across it)
        const y = P ? 330 : 190;
        counter(c, x, y, INTERLUDE.factories.label, INTERLUDE.factories.count(n), INTERLUDE.factories.sub, { a, k: P ? 1.15 : 1, pop });
      }
    }
    if (s === 'D' || s === 'E') {
      // the thermometer's two marks
      const m100 = cin.project(W.thermo.markWorld(100));
      const m300 = cin.project(W.thermo.markWorld(300));
      const ab = smooth(seg(t, T.start - 0.1, T.boil));
      const af = smooth(seg(t, T.oceans + FACT_TAG[0], T.oceans + FACT_TAG[0] + FACT_TAG[1]));
      if (s === 'D') {
        const o = P ? THERMO_TAGS.p : THERMO_TAGS.l;
        paperTag(c, m100.x + o.boils[0], m100.y + o.boils[1], INTERLUDE.thermo.boils, INTERLUDE.thermo.boilsAt, { a: ab, k, W: cin.W, H: cin.H, anchor: { x: m100.x, y: m100.y } });
        paperTag(c, m300.x + o.factories[0], m300.y + o.factories[1], INTERLUDE.thermo.factories, INTERLUDE.thermo.factoriesAt, { a: af, k, W: cin.W, H: cin.H, anchor: { x: m300.x, y: m300.y }, ink: HC.stampDeep });
      }
    }
    if (s === 'E') {
      // the one caption
      const a1 = smooth(seg(t, T.malice, T.malice + 0.4));
      const a2 = smooth(seg(t, T.heat, T.heat + 0.4));
      captionSlip(c, P ? cin.W / 2 : cin.W * CAPTION_AT.l[0], P ? cin.H * CAPTION_AT.p[1] : cin.H * CAPTION_AT.l[1], INTERLUDE.caption, [a1, a2], { k: P ? 1.05 : 0.95, W: cin.W });
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = shotAt(t);
    if (s === 'D') return { ...VOICES, place: P ? 0.86 : 'low', x: P ? 0.5 : 0.36, width: P ? 0.88 : 0.6 };
    // (round 10: "toil." is held to 138.24, past the final chorus's bar (136.84), where the stage shot takes the screen; the
    // line keeps this place across that cut and fades from its last word's end (kit: EXIT_MIN after a section's cut), so
    // its last 0.1 s lies over the first frames of the arch (cut on "We", 138.26). `goneBy` can't shorten it: the kit's
    // cross-section hand-off holds a line to its end + 0.25 s)
    return { ...VOICES, place: P ? 0.84 : 'low' };
  },
};
export default section;
