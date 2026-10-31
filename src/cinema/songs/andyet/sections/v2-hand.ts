import * as THREE from 'three';
import { buildWheel, WHEEL, wheelSDF, lathe } from '../../../heroes/ay-wheel.ts';
import { NBONES, boneFrames, boneOf, clonePose, restPose, handField, solveGrip, buildHandGeometry, skinMaterial, ANATOMY, type V3 } from '../../../heroes/ay-hand.ts';
import { KEY_DIR } from './v2-world.ts';
import { move, follow, springKick, minJerk, clamp01, CLOSE_ORDER } from '../../../kit/motion.ts';

/**
 * Shot 8 of verse 2: THE NERVE FAN ("find the nerve for your hand / Zillion
 * wrong twitches, you pick the right one. Understand?"). Book, Ch. 1: "The
 * vast majority of possible nerve-firing patterns would result in wild
 * twitches and jerks—it would look like you were having a seizure… your
 * brain… [is] selecting one-in-a-zillion patterns of nerve impulses that
 * contract your muscles in the right way to turn the steering wheel."
 *
 * The driver's right hand (heroes/ay-hand.ts: an anatomical SDF hand, meshed
 * once in a grip solved against the real rim, so the fingers wrap it with no
 * interpenetration; skinned to 17 bones; real skin) holds a leather-and-brass
 * steering wheel (heroes/ay-wheel.ts) in a pale oxford shirt cuff. Its nerves
 * light from the forearm to the fingertips. Then sixteen ghost copies of it,
 * red-ink sketches, twitch wildly (each joint on its own noise) all round the
 * rim; on "right" they slide round and collapse onto the one hand, which
 * squeezes and turns the wheel: a small wind-up, the turn, an overshoot and a
 * settle, the forearm following on a spring. Everything is a pure function of
 * time (kit/motion.ts).
 *
 * v2.ts owns the shot's timing, camera, HUD and lyrics (poseHand, handState,
 * hudDraw); this file owns the hand, the wheel and their motion. The edit map
 * is ../EDIT.md (Verse 2, shot 8).
 */

// ---------------------------------------------------------------- tuning: the grip
/**
 * The grip (look-dev: `?v2grip=theta,roll,oblique,elbowX,elbowY,elbowZ` overrides these for a test render).
 *   theta    where the hand grips the rim (rad from 3 o'clock, counter-clockwise): just above the right spoke (0.377)
 *   roll     the back of the hand turns toward the driver by this much (rad; 0 = it faces straight out from the wheel)
 *   oblique  the rim crosses the palm diagonally (rad): from the index knuckle to the heel of the hand
 *   elbow    where the forearm goes (m from the wheel centre, the table's axes: x right, y up, z toward the driver).
 *            Low and out to the right, so the sleeve leaves the frame bottom right; with roll and oblique it sets
 *            the wrist's bend (now about 11° back and 20° toward the little finger, a relaxed power grip)
 */
const GRIP_TUNE = { theta: 0.6, roll: 0.3, oblique: 0.68, elbow: new THREE.Vector3(0.45, -0.12, 0.42) };
/** the hand's size (1 = a man's hand, 19 cm wrist crease to fingertip) */
const HAND_SCALE = 1.04;
/** the palm presses into the leather (m) */
const PALM_PRESS = 0.0015;
/** the palm-surface point (hand frame, m) that sits on the rim */
const PALM_POINT: V3 = [0.062, -0.0165, 0.004];
/** how far the curling pads press into the rim when the grip is solved (m): the flesh flattens by this much */
const GRIP_PRESS = 0.0012;
/** the thumb before it closes on the rim's front face: metacarpal flex, swing, roll */
const THUMB_OPEN = { flex0: -0.2, swing: 0, roll: -0.8 };
/** the hand's mesh cell (m): smaller is finer, slower setup */
const HAND_CELL = 0.0008;
/** skin colour (sRGB) and the environment's share of its light */
const SKIN = 0xd4a38c;
const SKIN_ENV = 0.35;
/** the hand's shape refinements (heroes/ay-hand.ts `shape`): knuckle domes in the fist, a flatter thumb */
const HAND_SHAPE = { knuckles: 1, thumb: 1, wrist: 1 };
/** the veins on the back of the hand: at rest, and how much more they stand when the hand squeezes */
const VEINS = 0.75;
const VEINS_SQUEEZE = 0.35;

// ---------------------------------------------------------------- tuning: the motion (keyed to v2.ts's word times)
/** the wheel's turn (rad, negative = clockwise to the driver) */
const TURN = -0.55;
/** the turn runs from "right" + TURN_FROM to "understand" + TURN_TO (s) */
const TURN_FROM = 0.02;
const TURN_TO = 0.1;
/** the wind-up before the turn (fraction of the turn, and its length in s) */
const TURN_ANTIC = 0.1;
const TURN_ANTIC_DUR = 0.24;
/** the overshoot past the end (fraction of the turn) and the settle back (s) */
const TURN_OVER = 0.09;
const TURN_SETTLE = 0.42;
/** the driver's small corrections before the turn (rad) */
const IDLE_TURN = 0.006;
/** the fingers' breathing on the rim (rad, opening only: never into the leather) */
const IDLE_FLEX = 0.02;
/** on "hand" the nerve reaches the fingers and each lifts a little, then re-grips, index first (rad, s apart) */
const NERVE_LIFT = 0.07;
const NERVE_STEP = 0.05;
/** while the wrong patterns twitch, the real fingers loosen this much (rad) … */
const LOOSEN = 0.08;
/** … and close again, one after another, ending this long before "right" (s), over SQUEEZE_DUR */
const SQUEEZE_LEAD = 0.06;
const SQUEEZE_DUR = 0.3;
/**
 * the nerve light under the skin: it holds at NERVE_HOLD once lit, dims by NERVE_DIM while the wrong patterns
 * twitch, flares by NERVE_FLARE as the right one fires (on "right"), then fades to NERVE_REST by "Understand?"
 */
const NERVE_HOLD = 0.6;
const NERVE_DIM = 0.3;
const NERVE_FLARE = 0.9;
const NERVE_REST = 0.06;
/** its colour (linear): a deep blue under the skin (brighter reads as white scratches) */
const NERVE_RGB = new THREE.Color(0.1, 0.28, 0.85);
/** the elbow follows this fraction of the wheel's turn, lagging on a spring (the forearm's follow-through) */
const ELBOW_FOLLOW = 0.6;
const ARM_SPRING = { freq: 2.0, zeta: 0.55 };

// ---------------------------------------------------------------- tuning: the shirt cuff and sleeve (light: the lyric ink passes over it)
const SHIRT_SRGB = 0xe4ebf2;
/** the cuff along the forearm (m from the wrist joint), its half-size (dorsal, lateral) and cloth thickness */
const CUFF_X0 = 0.052;
const CUFF_X1 = 0.112;
const CUFF_R: [number, number] = [0.0315, 0.0405];
const CUFF_W = 0.003;
/** the sleeve runs from the cuff this far toward the elbow (off frame), flaring to SLEEVE_R */
const SLEEVE_LEN = 0.34;
const SLEEVE_R: [number, number] = [0.046, 0.054];
/** the cloth hangs this far below the arm where it is loose (m) */
const SLEEVE_SAG = 0.012;
/** soft folds bunched behind the cuff: how many round the arm, how deep (share of the radius), how far along (m) */
const GATHER_N = 7;
const GATHER = 0.22;
const GATHER_LEN = 0.05;
/** compression folds down the forearm: spacing (m) and depth (share of the radius), deepest on the underside */
const FOLD_PITCH = 0.048;
const FOLD = 0.17;
/** the shadow side of the cloth (underneath, and in the folds' valleys) is this much darker */
const CLOTH_SHADE = 0.34;
/** the cuff's topstitching: rows (m from the wrist edge), stitch pitch and length (m), thread colour */
const STITCH_ROWS = [0.0045, CUFF_X1 - CUFF_X0 - 0.0045];
const STITCH_PITCH = 0.0031;
const STITCH_LEN = 0.0022;
const STITCH_SRGB = 0xaeb9c9;

// ---------------------------------------------------------------- tuning: the hand's own light (only lit while this shot is on)
/**
 * A warm kicker from behind the wheel, above and right (root-local m), aimed at the knuckles: it rims the
 * back of the hand and the knuckle row, glows red through the finger edges (the skin's back-light term) and
 * lifts the hand off the pale map
 */
const KICK_AT = new THREE.Vector3(0.55, 0.95, -0.3);
const KICK_SRGB = 0xffdcc0;
const KICK_CD = 1.6;
const KICK_ANGLE = 0.24;

// ---------------------------------------------------------------- tuning: the camera (v2.ts poseHand asks `camera()` for it)
/**
 * Three beats keyed on the words:
 *   A  the cut → "zillion": close on the hand from outside right (the back of the hand, the knuckles, the cuff),
 *      the nerves lighting under the skin
 *   B  "zillion" → "right": wider, over the wheel, the wrong hands fanned all round the rim
 *   C  "right" → the cut: in on the one hand as it squeezes and turns the wheel
 * Each beat: the camera's offset from the wheel centre (m; the table's axes: x right, y up, z toward the
 * driver), how far its aim goes from the wheel centre toward the knuckles (0..1; the knuckles before the turn,
 * and in C halfway along the turn, so the camera holds still and the hand travels through the frame), a lift
 * of the aim (m, up; negative raises the subject in frame), the lens (vertical fov, deg).
 */
const CAM: Record<'A' | 'B' | 'C', { p: V3; aim: number; lift: number; fov: number }> = {
  A: { p: [0.34, 0.34, 0.47], aim: 0.8, lift: 0, fov: 34 },
  // B's lens is wider and aims higher than A's and C's so the ghost hands reaching up over the far rim stay in the
  // frame (at fov 34, lift 0 their tops ran off the frame's top as a red striped smear, 108.2-109.5; sweep 2026-10-31);
  // its place is as before, so the moves in and out of it don't travel further
  B: { p: [0.2, 0.32, 0.8], aim: 0.5, lift: 0.07, fov: 41 },
  C: { p: [0.3, 0.3, 0.58], aim: 0.8, lift: -0.06, fov: 34 },
};
/** the same for 9:16: the hub, most of the rim and the hand together (the wheel centre, the hand right, the plate above) */
const CAM_P: typeof CAM = {
  A: { p: [0.1, 0.55, 0.68], aim: 0.42, lift: -0.06, fov: 46 },
  B: { p: [0.08, 0.62, 0.8], aim: 0.3, lift: -0.05, fov: 48 },
  C: { p: [0.1, 0.55, 0.7], aim: 0.4, lift: -0.06, fov: 46 },
};
/** the moves between beats (s from the word: start, end); C lands as the turn starts, so the camera holds while the wheel turns */
const CAM_AB: [number, number] = [-0.2, 0.5];
const CAM_BC: [number, number] = [-0.5, -0.12];
/** within a beat the camera creeps toward the hand by this share of its distance */
const CAM_CREEP = 0.07;

// ---------------------------------------------------------------- tuning: the ghosts
const NG = 16;

// ---------------------------------------------------------------- API (v2.ts)
export interface HandSet {
  root: THREE.Group;
  /** pose the wheel, the hand and the ghosts for time t */
  pose(p: HandSetPose): void;
  /** the shot's camera after pose() (root-local): position, aim and vertical fov (deg) */
  camera(p: HandSetPose, portrait: boolean): { pos: THREE.Vector3; aim: THREE.Vector3; fov: number };
  /** points for the camera and the HUD (root-local) */
  at: { wrist: THREE.Vector3; knuckles: THREE.Vector3; wheel: THREE.Vector3 };
}
/** the shot's word times (s), from v2.ts handState */
export interface HandKeys {
  nerve: number;
  hand: number;
  zillion: number;
  right: number;
  one: number;
  understand: number;
  /** the cut to the next shot */
  cut: number;
}
export interface HandSetPose {
  t: number;
  /** the wheel's turn (rad); used only when `keys` is missing (this file keys its own turn on the words) */
  turn: number;
  /** nerves: light travels from the wrist to the fingertips 0..1, overall glow 0..1 */
  nerveFront: number;
  nerve: number;
  /** ghosts: how many are out (0..1), how wild (0..1), how collapsed onto the hand (0 wild … 1 merged) */
  ghosts: number;
  wild: number;
  merge: number;
  keys?: HandKeys;
}

// ---------------------------------------------------------------- the grip frame
/**
 * The hand frame (heroes/ay-hand.ts: wrist at the origin, fingers +X, back of
 * the hand +Y, thumb -Z) in the wheel's spin frame for a grip at rim angle
 * theta, scaled by HAND_SCALE. The back of the hand faces out from the wheel,
 * turned `roll` toward the driver; the rim runs across the palm (pinky
 * clockwise), `oblique` off square; PALM_POINT rests on the leather.
 */
function rootFor(theta: number, out = new THREE.Matrix4()) {
  const W = WHEEL;
  const r = new THREE.Vector3(Math.cos(theta), Math.sin(theta), 0);
  const u = new THREE.Vector3(Math.sin(theta), -Math.cos(theta), 0);
  const { roll, oblique } = GRIP_TUNE;
  const y = r.clone().multiplyScalar(Math.cos(roll)).add(new THREE.Vector3(0, 0, Math.sin(roll)));
  const x0 = new THREE.Vector3().crossVectors(y, u);
  const cb = Math.cos(oblique), sb = Math.sin(oblique);
  const x = x0.clone().multiplyScalar(cb).addScaledVector(u, -sb);
  const z = x0.clone().multiplyScalar(sb).addScaledVector(u, cb);
  const sr = 1 / Math.hypot(Math.cos(roll) / W.A, Math.sin(roll) / W.B);
  const S = HAND_SCALE;
  const [px, py, pz] = PALM_POINT;
  const o = r.clone().multiplyScalar(W.R).addScaledVector(y, sr - PALM_PRESS).addScaledVector(x, -px * S).addScaledVector(y, -py * S).addScaledVector(z, -pz * S);
  return out.makeBasis(x.multiplyScalar(S), y.multiplyScalar(S), z.multiplyScalar(S)).setPosition(o);
}

/** the wheel (rim, spokes, hub) as an SDF in the hand's frame, for a grip matrix M (hand → spin) */
function wheelInHand(M: THREE.Matrix4) {
  const e = M.elements;
  const S = HAND_SCALE;
  return (x: number, y: number, z: number) => wheelSDF(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]) / S;
}

/** the elbow in the wheel's tilted (non-spinning) frame */
function elbowInWheel() {
  return GRIP_TUNE.elbow.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), WHEEL.TILT);
}

/** the grip: the hand opens, then each finger (and the thumb) curls until it meets the wheel */
export function solveWheelGrip() {
  const M = rootFor(GRIP_TUNE.theta);
  const obstacle = wheelInHand(M);
  const P0 = restPose();
  P0.fingers.forEach((f) => (f.flex = [0.1, 0.1, 0.05]));
  P0.thumb = { ...THUMB_OPEN, flex: [0, 0] };
  const ad = elbowInWheel().applyMatrix4(M.clone().invert()).normalize();
  P0.armDir = [ad.x, ad.y, ad.z];
  const pose = solveGrip(P0, obstacle, { press: GRIP_PRESS, shape: HAND_SHAPE });
  return { M, obstacle, pose };
}

// ---------------------------------------------------------------- the shirt cuff and sleeve (forearm bone frame: X to the elbow, Y the back of the arm)
function oxfordTextures() {
  // an oxford weave: pale blue warp, white weft, two warps over one weft (basket); 16 × 16 threads a tile
  const N = 128, T = 16, P = N / T;
  const col = new Uint8Array(N * N * 4), bump = new Uint8Array(N * N * 4);
  const h = (a: number, b: number) => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const ti = Math.floor(i / P), tj = Math.floor(j / P);
      const fi = (i % P) / P, fj = (j % P) / P;
      const warpUp = (Math.floor(ti / 2) + tj) % 2 === 0;
      const warpH = Math.sin(Math.PI * fi), weftH = Math.sin(Math.PI * fj);
      const slub = 0.94 + 0.06 * h(ti, 3) * h(tj, 7);
      const c = warpUp ? [0.86, 0.9, 0.97] : [0.99, 0.99, 0.98];
      const shade = (0.82 + 0.18 * (warpUp ? warpH : weftH)) * slub;
      const o = (j * N + i) * 4;
      col[o] = 255 * c[0] * shade;
      col[o + 1] = 255 * c[1] * shade;
      col[o + 2] = 255 * c[2] * shade;
      col[o + 3] = 255;
      const b = 0.5 + 0.45 * (warpUp ? warpH : weftH);
      bump[o] = bump[o + 1] = bump[o + 2] = 255 * b;
      bump[o + 3] = 255;
    }
  const mk = (d: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: mk(col, true), bump: mk(bump, false) };
}

/** the cloth: weave tiles every 6 mm */
const WEAVE_M = 0.006;

function buildSleeve() {
  const g = new THREE.Group();
  g.name = 'v2-sleeve';
  const tex = oxfordTextures();
  const cloth = new THREE.MeshPhysicalMaterial({
    color: SHIRT_SRGB,
    map: tex.map,
    bumpMap: tex.bump,
    bumpScale: 0.35,
    roughness: 0.82,
    metalness: 0,
    sheen: 0.55,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0.9, 0.93, 1.0),
    envMapIntensity: 0.28,
    side: THREE.DoubleSide,
  });
  // the cuff: a stiff band, a rolled lip at the wrist, topstitched (a lathe about the arm, then made oval)
  const lipZ = 0.0013;
  const w = CUFF_W / CUFF_R[1];
  const prof: [number, number][] = [];
  prof.push([1, CUFF_X1]);
  prof.push([1, CUFF_X0 + 0.004]);
  for (let i = 0; i <= 10; i++) {
    const a = (-i / 10) * Math.PI;
    prof.push([1 - w / 2 + (w / 2) * Math.cos(a), CUFF_X0 + lipZ * Math.sin(a)]);
  }
  prof.push([1 - w, CUFF_X0 + 0.004]);
  prof.push([1 - w, CUFF_X1]);
  const cuffGeo = lathe(prof, 96, 30);
  const toArm = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, CUFF_R[0], 0), new THREE.Vector3(0, 0, CUFF_R[1]), new THREE.Vector3(1, 0, 0));
  cuffGeo.applyMatrix4(toArm);
  // weave uv in metres
  {
    const uv = cuffGeo.getAttribute('uv') as THREE.BufferAttribute;
    const per = (Math.PI * (CUFF_R[0] + CUFF_R[1])) / WEAVE_M;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * per, uv.getY(i) / WEAVE_M);
  }
  const cuff = new THREE.Mesh(cuffGeo, cloth);
  cuff.castShadow = cuff.receiveShadow = true;
  g.add(cuff);
  // the sleeve: cotton from inside the cuff, bunched into soft folds behind it, sagging below the arm, with
  // compression folds down the forearm; darker underneath and in the valleys (vertex colour), so it has form
  const NA = 144, NL = 150;
  const pos: number[] = [], uvs: number[] = [], cols: number[] = [], idx: number[] = [];
  // cloth folds: broad soft crests, sharp creased valleys (at whole numbers of x)
  const crest = (x: number) => Math.pow(Math.abs(Math.sin(x * Math.PI)), 0.55);
  for (let j = 0; j <= NL; j++) {
    const s = j / NL;
    const L = s * SLEEVE_LEN;
    const x = CUFF_X1 - 0.008 + L;
    const flare = minJerk(clamp01(s / 0.35));
    const ry = CUFF_R[0] * 0.97 + (SLEEVE_R[0] - CUFF_R[0] * 0.97) * flare;
    const rz = CUFF_R[1] * 0.97 + (SLEEVE_R[1] - CUFF_R[1] * 0.97) * flare;
    const sag = SLEEVE_SAG * flare;
    for (let i = 0; i <= NA; i++) {
      const a = (i / NA) * Math.PI * 2;
      const under = 0.5 - 0.5 * Math.cos(a);
      // bunching behind the cuff: soft vertical folds, uneven round the arm
      const gEnv = Math.exp(-L / GATHER_LEN) * clamp01(L / 0.01) * (0.7 + 0.3 * Math.sin(a * 2.3 + 0.7));
      const cg = crest((a * GATHER_N) / (Math.PI * 2) + 0.15 * Math.sin(3 * a + 1.1) - 0.6 * L / GATHER_LEN);
      const gather = GATHER * gEnv * (cg - 0.5);
      // compression folds: crests round the arm, skewed into diagonals, deepest underneath
      const ph = L / FOLD_PITCH + 0.3 * Math.sin(a + 1.3) + 0.12 * Math.sin(2 * a + 0.5);
      const fEnv = clamp01((L - 0.035) / 0.05) * (0.35 + 0.65 * under);
      const cf = crest(ph);
      const fold = FOLD * fEnv * (cf - 0.6);
      const k = 1 + gather + fold;
      pos.push(x, ry * k * Math.cos(a) - sag * under, rz * k * Math.sin(a));
      uvs.push((i / NA) * ((Math.PI * (ry + rz)) / WEAVE_M), L / WEAVE_M);
      const valley = Math.min(1, fEnv * (1 - cf) * 0.9 + gEnv * (1 - cg) * 0.8);
      const shade = 1 - CLOTH_SHADE * Math.min(1, 0.5 * under + 0.75 * valley * valley);
      cols.push(shade, shade, shade);
    }
  }
  for (let j = 0; j < NL; j++)
    for (let i = 0; i < NA; i++) {
      const a = j * (NA + 1) + i, b = a + NA + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  sg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  sg.setIndex(idx);
  sg.computeVertexNormals();
  const sleeveCloth = cloth.clone();
  sleeveCloth.vertexColors = true;
  const sleeve = new THREE.Mesh(sg, sleeveCloth);
  sleeve.castShadow = sleeve.receiveShadow = true;
  g.add(sleeve);
  // the cuff's topstitching: two rows of short stitches round its outside
  {
    const per = Math.PI * (3 * (CUFF_R[0] + CUFF_R[1]) - Math.sqrt((3 * CUFF_R[0] + CUFF_R[1]) * (CUFF_R[0] + 3 * CUFF_R[1])));
    const n = Math.round(per / STITCH_PITCH);
    const stitch = new THREE.CapsuleGeometry(0.00024, STITCH_LEN, 2, 6);
    stitch.rotateZ(Math.PI / 2);
    const sm = new THREE.InstancedMesh(stitch, new THREE.MeshStandardMaterial({ color: STITCH_SRGB, roughness: 0.75, envMapIntensity: 0.3 }), n * STITCH_ROWS.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3(), tg = new THREE.Vector3(), nr = new THREE.Vector3();
    let c = 0;
    for (const row of STITCH_ROWS)
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * Math.PI * 2;
        const y = CUFF_R[0] * Math.cos(a), z = CUFF_R[1] * Math.sin(a);
        nr.set(0, Math.cos(a) / CUFF_R[0], Math.sin(a) / CUFF_R[1]).normalize();
        tg.set(0, -CUFF_R[0] * Math.sin(a), CUFF_R[1] * Math.cos(a)).normalize();
        e.set(CUFF_X0 + row, y, z).addScaledVector(nr, 0.00012);
        // the capsule's long axis (X after the rotation) along the cuff's circumference
        q.setFromRotationMatrix(m.makeBasis(tg, nr, new THREE.Vector3().crossVectors(tg, nr)));
        sm.setMatrixAt(c++, m.compose(e, q, new THREE.Vector3(1, 1, 1)));
      }
    sm.castShadow = false;
    g.add(sm);
  }
  // the cufflink: a domed brass oval on the cuff's thumb side
  const link = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshPhysicalMaterial({ color: 0xcfa562, metalness: 1, roughness: 0.22, envMapIntensity: 0.9 }));
  link.scale.set(0.0052, 0.0038, 0.0016);
  link.position.set(CUFF_X0 + 0.014, -0.004, CUFF_R[1] + 0.0012);
  link.castShadow = true;
  g.add(link);
  return g;
}

// ---------------------------------------------------------------- the ghosts' skinning (a bone texture, one row per ghost)
const GHOST_VERT = /* glsl */ `
  uniform highp sampler2D uBones;
  attribute vec4 skinIndex; attribute vec4 skinWeight; attribute vec2 aNerve; attribute float aInst;
  varying vec3 vN; varying vec3 vW; varying float vSeed; varying float vArc;
  mat4 boneM(float b, int row){
    int i = int(b + 0.5) * 4;
    return mat4(texelFetch(uBones, ivec2(i, row), 0), texelFetch(uBones, ivec2(i + 1, row), 0), texelFetch(uBones, ivec2(i + 2, row), 0), texelFetch(uBones, ivec2(i + 3, row), 0));
  }
  void main(){
    int row = int(aInst + 0.5);
    mat4 S = skinWeight.x * boneM(skinIndex.x, row) + skinWeight.y * boneM(skinIndex.y, row) + skinWeight.z * boneM(skinIndex.z, row) + skinWeight.w * boneM(skinIndex.w, row);
    vec4 sp = S * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * (mat3(S) * normal));
    vSeed = fract(aInst * 0.6180339);
    vArc = aNerve.x;
    vec4 w = modelMatrix * sp; vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
// each wrong pattern is the same hand engraved in red ink on pale paper: fine cross-contours round the fingers that
// thicken into the shadow side (as an engraver's lines do), a firm outline
const GHOST_FRAG = /* glsl */ `
  uniform float uA; uniform vec3 uKey;
  varying vec3 vN; varying vec3 vW; varying float vSeed; varying float vArc;
  void main(){
    vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; vec3 v = normalize(cameraPosition - vW);
    float dif = clamp(dot(n, uKey), 0.0, 1.0);
    float f = vArc * 58.0;
    float w = mix(0.52, 0.1, dif);
    float L = 1.0 - smoothstep(w * 0.5 - fwidth(f), w * 0.5 + fwidth(f), abs(fract(f) - 0.5));
    float e = smoothstep(0.7, 0.97, 1.0 - abs(dot(n, v)));
    vec3 paper = vec3(0.95, 0.86, 0.82) * (0.75 + 0.25 * dif);
    vec3 ink = mix(vec3(0.62, 0.09, 0.06), vec3(0.4, 0.05, 0.04), vSeed);
    vec3 col = mix(paper, ink, max(L * 0.85, e));
    // the forearm fades out behind the wrist
    float arm = smoothstep(-0.35, -0.05, vArc);
    gl_FragColor = vec4(pow(col, vec3(2.2)), uA * arm * (0.45 + 0.5 * max(L, e)));
  }`;

// ---------------------------------------------------------------- motion helpers
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const hashN = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** the wheel's turn at time t: idle corrections, a wind-up, the turn on "right", an overshoot and a settle */
function turnAt(t: number, K: HandKeys) {
  const u = move(t, K.right + TURN_FROM, K.understand + TURN_TO, { antic: TURN_ANTIC, anticDur: TURN_ANTIC_DUR, over: TURN_OVER, settle: TURN_SETTLE, pIn: 2, pOut: 2.6 });
  const idle = IDLE_TURN * (0.6 * Math.sin(t * 1.9 + 0.4) + 0.4 * Math.sin(t * 3.3 + 1.1)) * (1 - clamp01(Math.abs(u)));
  return TURN * u + idle;
}

/** how far each finger (index … pinky, thumb) is open from the solved grip at time t (rad, >= 0: never into the rim) */
function openAt(t: number, K: HandKeys, out: number[]) {
  const close0 = K.right - SQUEEZE_LEAD - SQUEEZE_DUR;
  for (let f = 0; f < 5; f++) {
    const breathe = IDLE_FLEX * (0.5 + 0.5 * Math.sin(t * 2.4 + f * 0.9)) * (1 - seg(t, close0, K.right));
    const lift = NERVE_LIFT * Math.max(0, springKick(t, K.hand - 0.08 + CLOSE_ORDER[f] * NERVE_STEP + (f === 4 ? 0.1 : 0), 4.5, 0.55)) * (f === 4 ? 0.5 : 1);
    const c0 = close0 + CLOSE_ORDER[f] * 0.045;
    const loosen = LOOSEN * minJerk(seg(t, K.zillion - 0.1, K.zillion + 0.35)) * (1 - minJerk(seg(t, c0, c0 + SQUEEZE_DUR - 0.12)));
    out[f] = breathe + lift + loosen;
  }
  return out;
}

// ---------------------------------------------------------------- the set
export function buildHand(): HandSet {
  const root = new THREE.Group();
  root.name = 'v2-hand';
  const t0 = performance.now();
  const dev = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('v2grip') : null;
  if (dev) {
    const v = dev.split(',').map(Number);
    if (Number.isFinite(v[0])) GRIP_TUNE.theta = v[0];
    if (Number.isFinite(v[1])) GRIP_TUNE.roll = v[1];
    if (Number.isFinite(v[2])) GRIP_TUNE.oblique = v[2];
    if (v.length >= 6 && v.slice(3, 6).every(Number.isFinite)) GRIP_TUNE.elbow.set(v[3], v[4], v[5]);
  }

  // the steering wheel (heroes/ay-wheel.ts): leather rim, brass spokes and hub, a column on a brass post
  const wheel = buildWheel();
  root.add(wheel.root);
  const spin = wheel.spin;
  const WHEEL_AT = new THREE.Vector3(0, WHEEL.HEIGHT, 0);

  // the grip, solved against the real wheel, then meshed in that pose (the pads carved flat where they press)
  const { M: GRIP_M, obstacle, pose: GRIP } = solveWheelGrip();
  const field = handField(GRIP, { obstacle, carveK: 0.0012, shape: HAND_SHAPE });
  const geo = buildHandGeometry(GRIP, field, { cell: HAND_CELL, occluder: obstacle });
  const bind = boneFrames(GRIP);
  const bindInv = bind.map((m) => m.clone().invert());

  // the real hand: a skinned mesh whose bones live under handRoot (the hand frame in root-local space)
  const handRoot = new THREE.Group();
  handRoot.matrixAutoUpdate = false;
  root.add(handRoot);
  root.updateMatrixWorld(true);
  handRoot.matrix.copy(spin.matrixWorld).premultiply(new THREE.Matrix4().copy(root.matrixWorld).invert()).multiply(GRIP_M);
  handRoot.updateMatrixWorld(true);
  const skin = skinMaterial({ color: SKIN, detail: true, nerveColor: NERVE_RGB });
  skin.envMapIntensity = SKIN_ENV;
  // the web of the thumb (warmer: thin flesh), from the thumb's MCP joint to the index knuckle, in the bind pose
  skin.userData.uniforms.uWeb0.value.setFromMatrixPosition(bind[boneOf(4, 1)]);
  skin.userData.uniforms.uWeb1.value.set(...(ANATOMY.digits[0].base as V3)).multiplyScalar(0.94);
  const bones = Array.from({ length: NBONES }, (_, i) => {
    const b = new THREE.Bone();
    b.matrixAutoUpdate = false;
    b.matrix.copy(bind[i]);
    handRoot.add(b);
    return b;
  });
  const hand = new THREE.SkinnedMesh(geo, skin);
  hand.frustumCulled = false;
  hand.castShadow = hand.receiveShadow = true;
  handRoot.add(hand);
  handRoot.updateMatrixWorld(true);
  hand.bind(new THREE.Skeleton(bones), hand.matrixWorld);
  // the shirt cuff and sleeve ride the forearm bone
  bones[0].add(buildSleeve());

  // ghosts: red-ink sketches of the same hand, skinned on the GPU from a bone texture (row g = ghost g)
  const ghostData = new Float32Array(NG * NBONES * 16);
  const ghostTex = new THREE.DataTexture(ghostData, NBONES * 4, NG, THREE.RGBAFormat, THREE.FloatType);
  ghostTex.minFilter = ghostTex.magFilter = THREE.NearestFilter;
  ghostTex.needsUpdate = true;
  const ghostMat = new THREE.ShaderMaterial({
    uniforms: { uBones: { value: ghostTex }, uA: { value: 0 }, uKey: { value: KEY_DIR.clone() } },
    vertexShader: GHOST_VERT,
    fragmentShader: GHOST_FRAG,
    transparent: true,
    depthWrite: false,
  });
  const gg = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'skinIndex', 'skinWeight', 'aNerve']) gg.setAttribute(name, geo.getAttribute(name));
  gg.setIndex(geo.getIndex());
  gg.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(NG).map((_, i) => i), 1));
  const ghosts = new THREE.InstancedMesh(gg, ghostMat, NG);
  ghosts.frustumCulled = false;
  for (let i = 0; i < NG; i++) ghosts.setMatrixAt(i, new THREE.Matrix4());
  ghosts.renderOrder = 4;
  root.add(ghosts);

  // the kicker (a spot in this set's group: it only lights while the shot is on screen)
  const kick = new THREE.SpotLight(KICK_SRGB, KICK_CD, 0, KICK_ANGLE, 0.85, 2);
  kick.position.copy(KICK_AT);
  root.add(kick, kick.target);

  // the elbow at rest, in the wheel's (non-spinning) frame
  const ELBOW = elbowInWheel();
  console.warn(`[v2-hand] grip + mesh ${(performance.now() - t0).toFixed(0)} ms, ${geo.getAttribute('position').count} verts`);

  const invRoot = new THREE.Matrix4();
  const handW = new THREE.Matrix4();
  const handWInv = new THREE.Matrix4();
  const gM = new THREE.Matrix4();
  const tmpM = new THREE.Matrix4();
  const elbowW = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const open = [0, 0, 0, 0, 0];
  const at = { wrist: new THREE.Vector3(), knuckles: new THREE.Vector3(), wheel: WHEEL_AT.clone() };
  const knuckle = new THREE.Vector3(...(ANATOMY.digits[1].base as V3)).add(new THREE.Vector3(0, 0.008, 0));
  // the knuckles before the wheel turns, and halfway through the turn: the camera aims by them (not the moving
  // hand), so it holds still while the hand turns the wheel
  const knRest = knuckle.clone().applyMatrix4(handRoot.matrix);
  const knMid = (() => {
    spin.rotation.z = TURN * 0.5;
    root.updateMatrixWorld(true);
    const m = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(spin.matrixWorld).multiply(GRIP_M);
    spin.rotation.z = 0;
    root.updateMatrixWorld(true);
    return knuckle.clone().applyMatrix4(m);
  })();
  const uni = skin.userData.uniforms;

  const pose = (p: HandSetPose) => {
    const t = p.t;
    const K = p.keys;
    const turn = K ? turnAt(t, K) : p.turn;
    spin.rotation.z = turn;
    root.updateMatrixWorld(true);
    invRoot.copy(root.matrixWorld).invert();
    // the hand rides the rim
    handW.copy(spin.matrixWorld).multiply(GRIP_M);
    handRoot.matrix.copy(invRoot).multiply(handW);
    handWInv.copy(handW).invert();
    const P = clonePose(GRIP);
    if (K) openAt(t, K, open);
    else open.fill(0);
    for (let f = 0; f < 4; f++) {
      const fl = P.fingers[f].flex;
      fl[0] -= open[f] * 0.45;
      fl[1] -= open[f] * 0.8;
      fl[2] -= open[f] * 0.6;
    }
    P.thumb.flex[0] -= open[4] * 0.6;
    P.thumb.flex[1] -= open[4] * 0.6;
    // the forearm reaches back to the elbow, which follows the turn on a spring (the wrist bends as the wheel turns)
    const ea = K ? follow(t, (s) => ELBOW_FOLLOW * turnAt(s, K), ARM_SPRING) : ELBOW_FOLLOW * turn;
    elbowW.copy(ELBOW).applyAxisAngle(zAxis, ea).applyMatrix4(wheel.frame.matrixWorld).applyMatrix4(handWInv).normalize();
    P.armDir = [elbowW.x, elbowW.y, elbowW.z];
    const F = boneFrames(P);
    for (let i = 0; i < NBONES; i++) bones[i].matrix.copy(F[i]);
    handRoot.matrixWorldNeedsUpdate = true;
    handRoot.updateMatrixWorld(true);
    // the skin: nerves (the light starts up the forearm, under the cuff), a squeeze on "right"
    uni.uNerveFront.value = -0.4 + 1.45 * p.nerveFront;
    uni.uNerve.value = K
      ? p.nerve * (NERVE_HOLD - NERVE_DIM * p.wild * (1 - p.merge) + NERVE_FLARE * Math.exp(-(((t - K.right - 0.08) / 0.2) ** 2))) * (1 - (1 - NERVE_REST / NERVE_HOLD) * minJerk(seg(t, K.right + 0.25, K.understand + 0.3)))
      : p.nerve;
    uni.uTime.value = t;
    uni.uSqueeze.value = K ? minJerk(seg(t, K.right - 0.14, K.right + 0.16)) * (1 - 0.5 * minJerk(seg(t, K.understand + 0.2, K.understand + 0.5))) : 0;
    uni.uVeins.value = VEINS + VEINS_SQUEEZE * uni.uSqueeze.value;

    // ghosts: the same grip with every joint thrown by its own fast noise, each round the rim somewhere else;
    // on "right" they slide round to the one grip and their joints settle onto it
    const amp = (1 - p.merge) * p.wild;
    const nOut = Math.round(NG * p.ghosts);
    for (let g = 0; g < NG; g++) {
      const base = g * NBONES * 16;
      if (g >= nOut) {
        for (let b = 0; b < NBONES; b++) ghostData.set(tmpM.copy(invRoot).multiply(handW).multiply(F[b]).multiply(bindInv[b]).elements, base + b * 16);
        continue;
      }
      const s = g * 1.731 + 0.5;
      const rate = 6 + (g % 5) * 1.3;
      // a twitch: hold a random wrong pose, then snap to the next (seizure-like jerks, crisp poses)
      const tw = (k: number) => {
        const x = t * rate + hashN(s + k * 3.7) * 7;
        const i = Math.floor(x), f = x - i;
        const e = f < 0.7 ? 0 : (f - 0.7) / 0.3;
        const ee = e * e * (3 - 2 * e);
        return (hashN(i * 1.37 + s + k * 11.1) * (1 - ee) + hashN((i + 1) * 1.37 + s + k * 11.1) * ee) * 2 - 1;
      };
      const G = clonePose(GRIP);
      for (let f = 0; f < 4; f++) {
        for (let k = 0; k < 3; k++) G.fingers[f].flex[k] += amp * 1.3 * tw(f * 3 + k) - amp * 0.4;
        G.fingers[f].yaw += amp * 0.35 * tw(20 + f);
      }
      G.thumb.flex0 += amp * 0.5 * tw(12);
      G.thumb.swing += amp * 0.6 * tw(13);
      G.thumb.flex[0] += amp * 0.9 * tw(14) - amp * 0.3;
      G.thumb.flex[1] += amp * 0.9 * tw(15) - amp * 0.3;
      const FG = boneFrames(G);
      // the whole hand jerks too: a rotation and a shove off the rim (hand frame)
      const rq = new THREE.Quaternion().setFromEuler(new THREE.Euler(amp * 0.55 * tw(30), amp * 0.7 * tw(31), amp * 0.5 * tw(32)));
      const shove = new THREE.Vector3(tw(33), tw(34), tw(35)).multiplyScalar(amp * 0.02);
      const jerk = new THREE.Matrix4().compose(shove, rq, new THREE.Vector3(1, 1, 1));
      const off = -0.3 + ((g + 0.5) / NG - 0.5) * 3.6 + (hashN(s + 77) - 0.5) * 0.08;
      gM.copy(invRoot).multiply(spin.matrixWorld).multiply(rootFor(GRIP_TUNE.theta + off * (1 - p.merge))).multiply(jerk);
      for (let b = 0; b < NBONES; b++) {
        // the forearm stays in line with the hand (it fades out anyway)
        const Fb = b === 0 ? bind[0] : FG[b];
        ghostData.set(tmpM.copy(gM).multiply(Fb).multiply(bindInv[b]).elements, base + b * 16);
      }
    }
    ghostTex.needsUpdate = true;
    ghostMat.uniforms.uA.value = p.ghosts > 0 ? 0.7 * (1 - p.merge * 0.7) : 0;
    ghosts.visible = p.ghosts > 0.001 && p.merge < 0.999;

    // anchors (root-local)
    at.wrist.setFromMatrixPosition(handRoot.matrix);
    at.knuckles.copy(knuckle).applyMatrix4(F[1]).applyMatrix4(handRoot.matrix);
    kick.target.position.copy(at.knuckles);
    kick.target.updateMatrixWorld();
  };
  const camPos = new THREE.Vector3();
  const camAim = new THREE.Vector3();
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const camera: HandSet['camera'] = (p, portrait) => {
    const C = portrait ? CAM_P : CAM;
    const K = p.keys;
    const t = p.t;
    const u1 = K ? minJerk(seg(t, K.zillion + CAM_AB[0], K.zillion + CAM_AB[1])) : 1;
    const u2 = K ? minJerk(seg(t, K.right + CAM_BC[0], K.right + CAM_BC[1])) : 0;
    const creep = K ? CAM_CREEP * (seg(t, K.nerve - 0.1, K.zillion) * (1 - u1) + seg(t, K.zillion, K.right) * u1 * (1 - u2) + seg(t, K.right, K.cut) * u2) : 0;
    const beat = (b: { p: V3 }, out: THREE.Vector3) => out.set(...b.p);
    beat(C.A, camPos).lerp(beat(C.B, tmpA), u1).lerp(beat(C.C, tmpB), u2).add(at.wheel);
    const aim = C.A.aim + (C.B.aim - C.A.aim) * u1;
    const lift = C.A.lift + (C.B.lift - C.A.lift) * u1;
    tmpA.copy(at.wheel).lerp(knRest, aim);
    tmpB.copy(at.wheel).lerp(knMid, C.C.aim);
    camAim.copy(tmpA).lerp(tmpB, u2);
    camAim.y += lift + (C.C.lift - lift) * u2;
    camPos.lerp(camAim, creep);
    const fov0 = C.A.fov + (C.B.fov - C.A.fov) * u1;
    return { pos: camPos, aim: camAim, fov: fov0 + (C.C.fov - fov0) * u2 };
  };
  return { root, pose, at, camera };
}
