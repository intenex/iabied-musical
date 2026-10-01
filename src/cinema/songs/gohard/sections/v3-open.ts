import * as THREE from 'three';
import type { BlockFont } from '../../../heroes/blocktype.ts';
import { Pawns, pawnSeed } from '../../../heroes/gh-pawns.ts';
import { PAL, cutSheet, floorSheet, rectPts, paperType, blindsTexture, Spot } from './v3-paper.ts';
import { V3 } from '../copy.ts';
import { seg, clamp01, easeOutBack, hit, spring } from '../../../kit/anim.ts';
import type { V3Times } from './v3-time.ts';

/**
 * SHOT A · "Nobody taught it to rob a website, so where'd that come from?"
 * (123.5–127.4). A noir interrogation room in cut paper: venetian-blind
 * light across a teal-black wall and a cream table, one pawn of light under
 * a hanging red question mark. The whole swarm's light runs BACKWARDS into
 * this one pawn (the film rewinds from the caper to its training). The
 * lesson card it never got lies on the table: LESSON 1: HOW TO ROB A
 * WEBSITE, stamped NEVER TAUGHT on "website".
 *
 * Words: copy.ts V3.open. Brief: nobody trained the agents to hack anything;
 * training only rewarded getting the job done (next shots).
 */

// ---------------------------------------------------------------- tuning
/** the swarm: how many streaks, when the first and last arrive (s after "Nobody"), their flight time */
const SWARM_N = 220;
const SWARM_FIRST = 0.05;
const SWARM_LAST = 1.75;
const SWARM_FLIGHT = [0.45, 0.9];
/** the question mark drops on "where'd" and lands this long after */
const QM_FALL = 0.28;
/** the stamp lands on "website" (+ this lag) */
const STAMP_LAG = 0.02;
/** hero pawn size */
const PAWN_S = 0.55;
/** the key through the blinds */
const KEY_POWER = 11;

export interface OpenSet {
  group: THREE.Group;
  swarm: Pawns;
  qm: THREE.Group;
  qmPivot: THREE.Group;
  card: THREE.Group;
  stamp: THREE.Group;
  key: Spot;
  rim: THREE.SpotLight;
  paths: { from: THREE.Vector3; ctrl: THREE.Vector3; ta: number; dur: number }[];
}

export function buildOpen(font: BlockFont, parent: THREE.Group): OpenSet {
  const group = new THREE.Group();
  parent.add(group);
  // table and wall
  const table = floorSheet(rectPts(9, 6, 0, 0), 0.03, PAL.cream, { seed: 301, ragAmp: 0, tile: 1.4, castShadow: false });
  group.add(table);
  const wall = cutSheet(rectPts(12, 6, 0, 3), 0.03, '#173332', { seed: 302, ragAmp: 0, tile: 1.6, castShadow: false });
  wall.position.z = -1.7;
  group.add(wall);
  // a skirting strip where wall meets table (a darker paper layer)
  const skirt = cutSheet(rectPts(12, 0.14, 0, 0.07), 0.02, '#0E1F1F', { seed: 303, ragAmp: 0.003 });
  skirt.position.z = -1.66;
  group.add(skirt);

  // the question mark, hanging on a string from above
  const qmPivot = new THREE.Group();
  const qm = new THREE.Group();
  const q = paperType(font, '?', PAL.red, { size: 0.78, depth: 0.04, seed: 304 });
  q.mesh.position.set(0, -1.62, 0.02);
  qm.add(q.mesh);
  const string = new THREE.Mesh(new THREE.BoxGeometry(0.006, 2.4, 0.006), new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.8 }));
  string.position.y = 1.2 - 0.1;
  qm.add(string);
  qmPivot.add(qm);
  qmPivot.position.set(0.04, 2.35, -0.15);
  group.add(qmPivot);

  // the lesson card, lying on the table
  const card = new THREE.Group();
  const cw = 0.78;
  const ch = 0.5;
  const sheet = floorSheet(rectPts(cw, ch), 0.006, '#F4ECD8', { seed: 305, ragAmp: 0.002 });
  card.add(sheet);
  // ruled lines (an index card) and the words
  const rule = (y: number, col: string, w = 0.0035) => {
    const m = floorSheet(rectPts(cw - 0.06, w, 0, y), 0.0005, col, { seed: 306, ragAmp: 0, castShadow: false });
    m.position.y = 0.0012;
    card.add(m);
  };
  rule(ch / 2 - 0.1, '#C9564A', 0.004);
  for (let k = 0; k < 4; k++) rule(ch / 2 - 0.19 - k * 0.09, '#9DB5CC');
  const L = V3.open.lesson;
  const line = (str: string, size: number, y: number, x = -cw / 2 + 0.05) => {
    const tp = paperType(font, str, '#1B1714', { size, depth: 0.002, anchor: 0, castShadow: false, seed: 307 });
    tp.mesh.rotation.x = -Math.PI / 2;
    tp.mesh.position.set(x, 0.0016, -y);
    card.add(tp.mesh);
  };
  line(L[0], 0.045, ch / 2 - 0.085);
  line(L[1], 0.075, ch / 2 - 0.2);
  line(L[2], 0.075, ch / 2 - 0.3);
  // the stamp: a red framed block of type
  const stamp = new THREE.Group();
  const st = paperType(font, V3.open.stamp, PAL.red, { size: 0.07, depth: 0.002, castShadow: false, seed: 308 });
  const sw = st.width + 0.06;
  const frameOuter = rectPts(sw, 0.13);
  const frameInner = rectPts(sw - 0.022, 0.108);
  const frame = cutSheet(frameOuter, 0.002, PAL.red, { seed: 309, ragAmp: 0.002, castShadow: false }, [frameInner]);
  st.mesh.position.set(0, -0.035, 0);
  stamp.add(frame, st.mesh);
  stamp.rotation.x = -Math.PI / 2;
  const stampHolder = new THREE.Group();
  stampHolder.add(stamp);
  stampHolder.position.set(0.04, 0.003, 0.02);
  stampHolder.rotation.y = 0.2;
  card.add(stampHolder);
  card.position.set(1.15, 0, -0.35);
  card.rotation.y = -0.45;
  group.add(card);

  // the swarm of streaks (builder C's pawns, dissolved into light)
  const swarm = new Pawns({ count: SWARM_N, beams: false, pools: false, radial: 16 });
  group.add(swarm.group);
  const paths = [] as OpenSet['paths'];
  for (let i = 0; i < SWARM_N; i++) {
    const a = pawnSeed(i, 1) * Math.PI * 2;
    const el = (pawnSeed(i, 2) - 0.3) * 0.9;
    const r = 3 + pawnSeed(i, 3) * 4;
    const from = new THREE.Vector3(Math.cos(a) * r * Math.cos(el), 0.4 + Math.sin(el) * r * 0.6 + 0.6, Math.sin(a) * r * Math.cos(el) * 0.8 + 0.8);
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar((pawnSeed(i, 4) - 0.5) * 2.4);
    const ctrl = from.clone().multiplyScalar(0.45).add(side).add(new THREE.Vector3(0, 0.3, 0));
    const u = Math.pow(i / (SWARM_N - 1), 0.8);
    const ta = SWARM_FIRST + (SWARM_LAST - SWARM_FIRST) * u + (pawnSeed(i, 5) - 0.5) * 0.12;
    const dur = SWARM_FLIGHT[0] + (SWARM_FLIGHT[1] - SWARM_FLIGHT[0]) * pawnSeed(i, 6);
    paths.push({ from, ctrl, ta, dur });
  }

  // light: a hard key through venetian blinds, a cool rim from behind
  const key = new Spot(group, { intensity: 26, angle: 0.42, penumbra: 0.35, soft: 3, gobo: blindsTexture(10, 0.5, 0.18), near: 1, far: 20, decay: 1.2 });
  const rim = new THREE.SpotLight(0xff6a4a, 2.5, 0, 0.18, 0.6, 1.2);
  rim.position.set(0.6, 3.2, -1.5);
  rim.target.position.set(0.04, 1.1, -0.15);
  group.add(rim, rim.target);
  return { group, swarm, qm, qmPivot, card, stamp: stampHolder, key, rim, paths };
}

export interface OpenPose {
  /** hero pawn brightness (grows as the light returns) */
  glow: number;
  /** flash as the last streak lands */
  flash: number;
}

/** pose shot A for sub-frame time t */
export function poseOpen(S: OpenSet, T: V3Times, t: number, sub: { k: number; n: number }): OpenPose {
  const w = T.w;
  const t0 = w.nobody;
  const hero = new THREE.Vector3(0, PAWN_S * 0.55, 0);
  let arrived = 0;
  S.swarm.pose(t, (i, s) => {
    const p = S.paths[i];
    const ta = t0 + p.ta;
    if (t > ta) {
      arrived++;
      return false;
    }
    const u = 1 - (ta - t) / p.dur;
    if (u < 0) return false;
    // rewind: the reverse of a burst that slowed down, so it speeds up toward home
    const e = u * u;
    const a = p.from;
    const c = p.ctrl;
    const pos = new THREE.Vector3().copy(a).multiplyScalar((1 - e) * (1 - e)).addScaledVector(c, 2 * (1 - e) * e).addScaledVector(hero, e * e);
    const vel = new THREE.Vector3().copy(c).sub(a).multiplyScalar(2 * (1 - e)).addScaledVector(new THREE.Vector3().copy(hero).sub(c), 2 * e).normalize();
    s.x = pos.x;
    s.y = pos.y - 0.1;
    s.z = pos.z;
    s.scale = 0.11;
    s.stream = 1;
    s.stretch = 1 + 3.5 * u;
    s.sx = vel.x;
    s.sy = vel.y;
    s.sz = vel.z;
    s.thin = 0.35;
    s.glow = 1.1;
    s.hot = 0;
    return true;
  });
  S.swarm.look.brightness = 0.9;
  const frac = arrived / SWARM_N;
  // question mark: drops on "where'd", swings, settles; a nudge on "from"
  const land = w.come - 0.3;
  const drop0 = land - QM_FALL;
  const yOff = t < drop0 ? 3 : t < land ? 3 * (1 - Math.pow(seg(t, drop0, land), 2)) : -0.05 * Math.exp(-(t - land) * 9) * Math.cos((t - land) * 26);
  S.qmPivot.position.y = 2.35 + yOff;
  S.qm.rotation.z = (t < land ? 0 : 0.16 * Math.exp(-(t - land) * 2.2) * Math.sin((t - land) * 7.5)) + 0.04 * hit(t, w.from, 0.4) * Math.sin((t - w.from) * 12);
  S.qm.rotation.y = 0.12 * Math.sin(t * 0.9);
  S.qmPivot.visible = t > drop0 - 0.02;
  // stamp: slams onto the card on "website"
  const ts = w.website + STAMP_LAG;
  S.stamp.visible = t > ts - 0.16;
  const su = seg(t, ts - 0.16, ts);
  S.stamp.position.y = 0.003 + (1 - su * su) * 0.5;
  S.stamp.scale.setScalar(t < ts ? 1.6 - 0.6 * su : 1 + 0.05 * hit(t, ts, 0.08));
  // light: the key through the blinds (soft over the sub-frames)
  const kp = new THREE.Vector3(-3.2, 3.6, 2.6);
  const jitter = 0.18;
  const r = Math.sqrt((sub.k + 0.5) / sub.n) * jitter;
  const th = sub.k * 2.399963 + 0.7;
  kp.x += Math.cos(th) * r;
  kp.y += Math.sin(th) * r;
  S.key.aim(kp, new THREE.Vector3(0.1, 0.4, -0.3), KEY_POWER);
  return { glow: 0.35 + 1.35 * clamp01(frac * 1.1) + 0.3 * spring(t, w.come, 2, 0.4) * 0, flash: hit(t, t0 + SWARM_LAST, 0.25) * 0.8 };
}

/** camera for shot A: a slow push in with a Dutch tilt; tilts up to the question mark */
export function cameraOpen(T: V3Times, t: number, portrait: boolean) {
  const w = T.w;
  const u = seg(t, T.t0, T.L[1]);
  const e = u * u * (3 - 2 * u);
  const up = easeOutBack(seg(t, w.come - 0.35, w.come + 0.5), 1.2);
  const pos = portrait ? new THREE.Vector3(0.7 - 0.2 * e, 1.25 - 0.08 * e, 4.6 - 0.7 * e) : new THREE.Vector3(1.45 - 0.35 * e, 1.3 - 0.1 * e, 3.6 - 0.6 * e);
  const look = new THREE.Vector3(portrait ? 0.3 : 0.42, 0.68 + 0.1 * up, -0.15);
  return { pos, look, fov: portrait ? 44 : 34, roll: 0.04 - 0.015 * e, focus: pos.distanceTo(new THREE.Vector3(0, 0.4, 0)) };
}
