import * as THREE from 'three';
import { Piece, RW_TRUNK, RW_CROWN, type PieceKind, type PieceParams } from '../../../heroes/pieces.ts';
import { GT, TRACK, homePos, squarePos, SEAT_ANGLE, type GodId } from '../../../heroes/godtable.ts';

/**
 * THE STAGE of verse 1 and the pre-chorus: where every god's piece stands on
 * the gods' table, how big, and which way it faces. It continues the intro
 * (builder A): each god's piece stands at homePos(id), on the wood ring in
 * front of its seat; the ape piece stands on track square 1 (the intro set it
 * on the rim square and slid it one square on "moves").
 * Used by v1.ts and pre.ts (each builds its own Piece objects).
 */

export const GODS6: GodId[] = ['tiger', 'redwood', 'scorpion', 'whale', 'bacteria', 'smallpox'];
/** world scale of the gods' pieces and of the (tiny) ape piece */
export const GOD_SCALE = 0.5;
export const APE_SCALE = 0.38;
/** the ape piece's square at the start of verse 1 (the intro ends it here) */
export const APE_SQUARE = 1;

export interface Spot {
  pos: THREE.Vector3;
  /** group.rotation.y: the piece's show side (+Z) faces the table centre */
  yaw: number;
  scale: number;
}

export function spotOf(kind: GodId | 'ape'): Spot {
  if (kind === 'ape') {
    const s = TRACK[APE_SQUARE];
    return { pos: squarePos(APE_SQUARE).setY(GT.tileY), yaw: s.th + Math.PI, scale: APE_SCALE };
  }
  const h = homePos(kind);
  return { pos: h.pos.clone(), yaw: h.yaw, scale: GOD_SCALE };
}

export interface Cast {
  pieces: Record<GodId | 'ape', Piece>;
  key: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
}

/** the seven pieces on their squares, plus a soft key and rim of our own (the table's candles do the rest) */
export function buildCast(group: THREE.Group): Cast {
  const pieces = {} as Record<GodId | 'ape', Piece>;
  for (const k of [...GODS6, 'ape'] as (GodId | 'ape')[]) {
    const p = new Piece(k as PieceKind);
    const s = spotOf(k);
    p.group.position.copy(s.pos);
    p.group.rotation.y = s.yaw;
    p.group.scale.setScalar(s.scale);
    group.add(p.group);
    pieces[k] = p;
  }
  const key = new THREE.DirectionalLight(0xffd9a8, 1.6);
  key.position.set(-3, 6, 4);
  const rim = new THREE.DirectionalLight(0x6f9dff, 1.2);
  rim.position.set(3, 3, -5);
  group.add(key, rim, key.target, rim.target);
  return { pieces, key, rim };
}

/**
 * the redwood's own light (sweep 7): in its shots the cast's warm key swings round to rake across the bark from the
 * camera's left (a little in front, from above: `key` = toward the light as camera-right, camera-forward, up), so the
 * fluted bole and the crown's whorls read in relief; the cold rim swings behind the tree on the other side (`rim`).
 * `keyI`/`rimI` = their intensities there. k = 0 is the cast's default key and rim (every other shot).
 */
export const TREE_LIGHT = { key: [-0.9, -0.35, 0.5] as const, rim: [0.7, 0.85, 0.35] as const, keyI: 2.8, rimI: 2.2 };
const KEY0 = { pos: new THREE.Vector3(-3, 6, 4), i: 1.6 };
const RIM0 = { pos: new THREE.Vector3(3, 3, -5), i: 1.2 };
export function treeLight(c: Cast, camPos: THREE.Vector3, k: number) {
  const s = spotOf('redwood').pos;
  const fwd = s.clone().sub(camPos).setY(0).normalize();
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const dir = (d: readonly [number, number, number]) =>
    right.clone().multiplyScalar(d[0]).addScaledVector(fwd, d[1]).add(new THREE.Vector3(0, d[2], 0)).normalize();
  const put = (L: THREE.DirectionalLight, d0: { pos: THREE.Vector3; i: number }, d: readonly [number, number, number], i: number) => {
    const tgt = new THREE.Vector3().lerp(s, k);
    L.target.position.copy(tgt);
    L.position.copy(d0.pos).lerp(s.clone().addScaledVector(dir(d), d0.pos.length()), k);
    L.intensity = d0.i + (i - d0.i) * k;
  };
  put(c.key, KEY0, TREE_LIGHT.key, TREE_LIGHT.keyI);
  put(c.rim, RIM0, TREE_LIGHT.rim, TREE_LIGHT.rimI);
}

/** pose every piece (defaults: idle), with per-piece overrides */
export function poseCast(c: Cast, t: number, over: Partial<Record<GodId | 'ape', PieceParams>> = {}) {
  for (const k of Object.keys(c.pieces) as (GodId | 'ape')[]) c.pieces[k].update({ time: t, ...(over[k] ?? {}) });
}

/** a table candle covering more than this fraction of the frame height is hidden */
export const CANDLE_MAX = 0.1;

/**
 * Table candles that would fill more than CANDLE_MAX of the frame height (the big
 * out-of-focus wax columns in close-ups) are hidden for that frame: pass the result as
 * gt.update({ candleVisible }) after the camera is posed.
 */
export function candleClear(cin: { project: (p: THREE.Vector3Like) => { x: number; y: number; z: number }; camera: THREE.PerspectiveCamera; lens: { fov: number }; W: number }) {
  const cam = cin.camera.position.clone();
  const vfov = THREE.MathUtils.degToRad(cin.lens.fov);
  return (c: { pos: THREE.Vector3; kind: string; h: number }) => {
    if (c.kind !== 'table' && c.kind !== 'ape') return true;
    const d = c.pos.distanceTo(cam);
    if ((c.h + 0.06) / d < CANDLE_MAX * vfov) return true;
    const p = cin.project(c.pos.clone().add(new THREE.Vector3(0, -c.h * 0.5, 0)));
    const inView = p.z < 1 && p.x > -0.25 * cin.W && p.x < 1.25 * cin.W;
    return !inView;
  };
}

/** a camera pose: position, target, vertical field of view, aperture, focus distance */
export interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
}

/**
 * Aim a camera at `pos` so that `bottom` lands at screen height yb and `top` at yt
 * (0 = top of frame, 1 = bottom), solving pitch and vertical field of view.
 */
export function frameSpan(pos: THREE.Vector3, bottom: THREE.Vector3, top: THREE.Vector3, yb: number, yt: number, aperture: number, focusAt: THREE.Vector3): Cam {
  const flat = (p: THREE.Vector3) => Math.hypot(p.x - pos.x, p.z - pos.z);
  const aB = Math.atan2(bottom.y - pos.y, flat(bottom));
  const aM = Math.atan2(top.y - pos.y, flat(top));
  // (neither point may sit exactly on the centre line: the solve divides by its offset)
  const nb = 1 - 2 * yb;
  const nm0 = 1 - 2 * yt;
  const nm = Math.abs(nm0) < 0.04 ? 0.04 : nm0;
  // tan(a - pitch) = k * n for both points (solved by bisection on the pitch)
  let lo = aB;
  let hi = aM;
  for (let i = 0; i < 40; i++) {
    const p = (lo + hi) / 2;
    const kB = Math.tan(aB - p) / nb;
    const kM = Math.tan(aM - p) / nm;
    if (kM > kB) lo = p;
    else hi = p;
  }
  const pitch = (lo + hi) / 2;
  const k = Math.tan(aM - pitch) / nm;
  const fov = THREE.MathUtils.radToDeg(2 * Math.atan(k));
  // aim between the two points in plan, at the solved pitch
  const az = new THREE.Vector3(top.x - pos.x, 0, top.z - pos.z).normalize().lerp(new THREE.Vector3(bottom.x - pos.x, 0, bottom.z - pos.z).normalize(), 0.5).normalize();
  const tgt = pos.clone().add(az.multiplyScalar(Math.cos(pitch) * 3).setY(Math.sin(pitch) * 3));
  return { pos, tgt, fov, ap: aperture, focus: pos.distanceTo(focusAt) };
}
/** the redwood piece's top (world) for a growth amount (the tree's own grow mapping, pieces.ts) */
export function redwoodTop(g: number) {
  const s = spotOf('redwood');
  const sy = 1 + RW_TRUNK * g;
  const cy = 1 + RW_CROWN * g;
  const crownY = 0.5 * sy - 0.5 * cy;
  return s.pos.clone().setY(s.pos.y + (0.12 + crownY + 1.14 * cy) * s.scale);
}
/** the whole redwood in frame from the table's centre side: d metres away, its foot at yb, its top at yt */
export function treeFrame(g: number, d: number, h: number, swing: number, yb: number, yt: number): Cam {
  const sp = spotOf('redwood');
  const s = sp.pos;
  const o = new THREE.Vector3(Math.sin(SEAT_ANGLE.redwood), 0, Math.cos(SEAT_ANGLE.redwood));
  const sd = new THREE.Vector3(o.z, 0, -o.x);
  const pos = s.clone().addScaledVector(o, -d).addScaledVector(sd, -d * swing).setY(h);
  return frameSpan(pos, s.clone().setY(0.0), redwoodTop(g), yb, yt, 0.004, s.clone().setY(0.3));
}
