import * as THREE from 'three';
import { PREVIEW_MARKS } from '../../../show/stage/preview-look.ts';
import * as TL from '../toy/set-layout.ts';

/**
 * LUMEN ROOM LAYOUT: the kitchen the book scenes play in, as numbers. It must
 * be the SAME room as the Designer Toy kitchen (the lamp goes out and Lumen
 * takes over: same walls, same window, same table, only the light changed).
 * src/cinema/look/toy/set-layout.ts is the source of truth once it exists;
 * toyLayout() adapts it here. Until then FALLBACK follows the reference marks
 * every look shares (src/show/stage/preview-look.ts PREVIEW_MARKS).
 *
 * World: metres, life size, floor y = 0, the table near the origin, the
 * window wall at -Z, the camera side +Z, June's chair at -X, Felix's at +X.
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface CamPose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  focus: number;
}

export interface Box2 {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface RoomLayout {
  /** floor positions of the blocking marks (y = 0) */
  marks: Record<string, THREE.Vector3>;
  /** where each character sits: the chair's floor point under the pelvis and the body's heading */
  seats: Record<string, { pos: THREE.Vector3; yaw: number; mark: string }>;
  seatY: number;
  table: { cx: number; cz: number; hx: number; hz: number; r: number; y: number; thick: number };
  /** walls: back wall plane z, side walls x, ceiling y */
  wallZ: number;
  sideL: number;
  sideR: number;
  ceiling: number;
  window: { x0: number; x1: number; y0: number; y1: number; mullions: number[]; transom?: number };
  /** the front door, in the right wall (x = sideR): z centre, width, height */
  door: { z: number; w: number; h: number };
  /** the doorway to the hall, in the left wall (x = sideL) */
  doorway: { z: number; w: number; h: number };
  /** the kitchen run along the back wall: counter footprint, the stove's centre x, the fridge footprint */
  counter: Box2 & { y: number };
  stoveX: number;
  fridge: Box2 & { h: number };
  /** the pendant: the bottom of the shade, its radius and height */
  lamp: { pos: THREE.Vector3; r: number; h: number };
  /** wall clock (on the back wall unless given): centre and radius */
  clock: { pos: THREE.Vector3; r: number; normal: THREE.Vector3 };
  props: {
    laptop: { pos: THREE.Vector3; yaw: number };
    phone: { pos: THREE.Vector3; yaw: number };
    mugJune: THREE.Vector3;
    mugFelix: THREE.Vector3;
    glass: THREE.Vector3;
    letter: { pos: THREE.Vector3; yaw: number };
    box: { pos: THREE.Vector3; yaw: number };
    /** from 12:37 / 12:58 on: the sandwich on its plate, the ice-cream carton and its spoon (absent in FALLBACK) */
    plate?: { pos: THREE.Vector3; yaw: number };
    carton?: { pos: THREE.Vector3; yaw: number };
    spoon?: { pos: THREE.Vector3; yaw: number };
  };
  /** the master wides (the 180° side of the coverage) */
  wide: { landscape: CamPose; portrait: CamPose };
}

const mk = (name: string) => {
  const p = PREVIEW_MARKS[name];
  return V(p[0], 0, p[1]);
};

/** how far the chairs are turned from facing each other toward the camera (rad) */
const CHEAT = 0.32;

export const FALLBACK: RoomLayout = (() => {
  const marks: Record<string, THREE.Vector3> = {};
  for (const k of Object.keys(PREVIEW_MARKS)) marks[k] = mk(k);
  const tableY = 0.75;
  return {
    marks,
    seats: {
      JUNE: { pos: V(-0.74, 0, 0.05), yaw: Math.PI / 2 - CHEAT, mark: 'chair-june' },
      FELIX: { pos: V(0.74, 0, 0.05), yaw: -Math.PI / 2 + CHEAT, mark: 'chair-felix' },
    },
    seatY: 0.47,
    table: { cx: 0, cz: 0.05, hx: 0.5, hz: 0.4, r: 0.06, y: tableY, thick: 0.034 },
    wallZ: -2.0,
    sideL: -2.6,
    sideR: 2.6,
    ceiling: 2.65,
    window: { x0: -0.6, x1: 1.4, y0: 0.9, y1: 2.15, mullions: [0.4], transom: 1.85 },
    door: { z: 0.9, w: 0.9, h: 2.05 },
    doorway: { z: -0.4, w: 0.85, h: 2.05 },
    counter: { x0: -2.0, x1: -0.7, z0: -2.0, z1: -1.4, y: 0.92 },
    stoveX: -1.0,
    fridge: { x0: -2.6, x1: -2.0, z0: -2.0, z1: -1.32, h: 1.85 },
    lamp: { pos: V(0, 1.68, 0.05), r: 0.16, h: 0.15 },
    clock: { pos: V(1.95, 2.05, -1.99), r: 0.14, normal: V(0, 0, 1) },
    props: {
      laptop: { pos: V(-0.24, tableY, 0.02), yaw: -Math.PI / 2 + 0.1 },
      phone: { pos: V(0.3, tableY, 0.2), yaw: 0.3 },
      mugJune: V(-0.32, tableY, 0.3),
      mugFelix: V(0.34, tableY, 0.28),
      glass: V(0.18, tableY, 0.14),
      letter: { pos: V(0.22, tableY, -0.12), yaw: 0.25 },
      box: { pos: V(-0.06, tableY, -0.22), yaw: 0.08 },
    },
    wide: {
      landscape: { pos: V(0.15, 1.55, 3.6), target: V(0.0, 1.02, -0.2), fov: 40, focus: 3.7 },
      portrait: { pos: V(0.6, 1.75, 4.4), target: V(0.0, 1.05, -0.2), fov: 58, focus: 4.4 },
    },
  };
})();

/** the show's kitchen from the Designer Toy set's layout (the source of truth) */
export function toyLayout(): RoomLayout {
  const T = TL.TABLE;
  const marks: Record<string, THREE.Vector3> = {};
  for (const [k, m] of Object.entries(TL.MARK_POS)) marks[k] = V(m.x, 0, m.z);
  const sj = TL.SEATS['chair-june'], sf = TL.SEATS['chair-felix'];
  const pr = (n: keyof typeof TL.PROP_REST) => ({ pos: V(...TL.PROP_REST[n].pos), yaw: TL.PROP_REST[n].yaw });
  const camOf = (c: TL.CamSpec): CamPose => ({ pos: V(...c.pos), target: V(...c.target), fov: c.fov, focus: c.focus });
  const K = TL.KITCHEN;
  return {
    marks,
    seats: {
      JUNE: { pos: V(sj.hip[0], 0, sj.hip[2]), yaw: sj.yaw, mark: 'chair-june' },
      FELIX: { pos: V(sf.hip[0], 0, sf.hip[2]), yaw: sf.yaw, mark: 'chair-felix' },
    },
    seatY: TL.SEAT_Y,
    table: { cx: T.cx, cz: T.cz, hx: T.w / 2, hz: T.d / 2, r: T.radius, y: T.top, thick: T.thick },
    wallZ: TL.ROOM.back,
    sideL: TL.ROOM.left,
    sideR: TL.ROOM.right,
    ceiling: TL.ROOM.ceiling,
    window: { x0: TL.WINDOW.x0, x1: TL.WINDOW.x1, y0: TL.WINDOW.y0, y1: TL.WINDOW.y1, mullions: [...TL.WINDOW.mullions], transom: TL.WINDOW.transom },
    door: { z: (TL.DOOR.z0 + TL.DOOR.z1) / 2, w: TL.DOOR.z1 - TL.DOOR.z0, h: TL.DOOR.height },
    doorway: { z: (TL.DOORWAY.z0 + TL.DOORWAY.z1) / 2, w: TL.DOORWAY.z1 - TL.DOORWAY.z0, h: TL.DOORWAY.height },
    counter: { x0: K.counter.x0, x1: K.stove.x1, z0: TL.ROOM.back, z1: K.zFront, y: K.counterTop },
    stoveX: K.stove.burner[0],
    fridge: { x0: K.fridge.x0, x1: K.fridge.x1, z0: K.fridge.z0, z1: K.fridge.z1, h: K.fridge.h },
    lamp: { pos: V(TL.PENDANT.x, TL.PENDANT.rimY, TL.PENDANT.z), r: TL.PENDANT.shadeR, h: TL.PENDANT.shadeH },
    clock: { pos: V(...TL.DRESSING.clock.pos), r: TL.DRESSING.clock.r, normal: V(Math.sin(TL.DRESSING.clock.facing), 0, Math.cos(TL.DRESSING.clock.facing)) },
    props: {
      laptop: pr('laptop'),
      phone: pr('phone'),
      mugJune: V(...TL.PROP_REST.mug2.pos),
      mugFelix: V(...TL.PROP_REST.mug.pos),
      glass: V(...TL.PROP_REST.glass.pos),
      letter: pr('letter'),
      box: pr('box'),
      plate: pr('plate'),
      carton: pr('carton'),
      spoon: pr('spoon'),
    },
    wide: { landscape: camOf(TL.CAMERAS.wide.land), portrait: camOf(TL.CAMERAS.wide.port) },
  };
}

/** the layout in use: the toy set's (FALLBACK remains for reference) */
export const ROOM: RoomLayout = toyLayout();

/** a mark's floor position, or a seat's when the mark is a chair */
export function markPos(name: string | undefined): THREE.Vector3 {
  if (!name) return ROOM.marks.table.clone();
  for (const s of Object.values(ROOM.seats)) if (s.mark === name) return s.pos.clone();
  return (ROOM.marks[name] ?? ROOM.marks.table).clone();
}

/** which seat a chair mark is (for its heading) */
export function seatOf(mark: string | undefined) {
  for (const s of Object.values(ROOM.seats)) if (s.mark === mark) return s;
  return null;
}

/** a walk between marks around the furniture (the toy set's path finder), u = 0..1 → floor point + heading */
export function walkAt(from: string, to: string, u: number) {
  const path = TL.walkPath(from, to);
  // seats resolve to their stand point: start/end on the hip point itself
  const pts: TL.XZ[] = [...path];
  const sf = seatOf(from), st = seatOf(to);
  if (sf) pts[0] = [sf.pos.x, sf.pos.z];
  if (st) pts[pts.length - 1] = [st.pos.x, st.pos.z];
  const p = TL.pathAt(pts, u);
  return { pos: V(p.x, 0, p.z), yaw: p.yaw, length: TL.pathLength(pts) };
}

/** a fixed thing's look-at point (marks and furniture) */
export function lookAtPoint(name: string): THREE.Vector3 | null {
  const p = TL.LOOK_AT[name];
  return p ? V(...p) : null;
}

/** extra architecture the set draws (deep window reveal, the casement, the hall, the landing, the kitchen details) */
export const ARCH = {
  front: TL.ROOM.front,
  backThick: TL.ROOM.backThick,
  window: TL.WINDOW,
  door: TL.DOOR,
  porch: TL.PORCH,
  doorway: TL.DOORWAY,
  hall: TL.HALL,
  kitchen: TL.KITCHEN,
  obstacles: TL.OBSTACLES,
  pendant: TL.PENDANT,
  chair: TL.CHAIR,
  dressing: TL.DRESSING,
  lampSwitch: TL.LAMP_SWITCH,
};
