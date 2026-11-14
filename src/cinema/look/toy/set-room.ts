import * as THREE from 'three';
import { DOOR, DOORWAY, DRESSING, HALL, PORCH, ROOM, WINDOW, PENDANT, LAMP_SWITCH } from './set-layout.ts';
import { OPENINGS, DOOR_CLOSER } from './set-openings.ts';

/** the entry's ceiling light (world: x, the light's height just under the ceiling, z): the cast's warm entry key comes from here */
export const ENTRY_LIGHT: [number, number, number] = [1.45, 2.5, -0.6];
import { glowMat, glowPool, type SetKit } from './set-kit.ts';
import { herringbone, HERRING_TILE, rug, plate, doormat, print, crayon, clockFace, spines, rng, COPY } from './set-tex.ts';

/**
 * THE ROOM: floor, walls with their openings, the window (its casement opens
 * outward), the front door (hinged on its back edge) and the landing beyond it,
 * the hall doorway and the hall to Ada's door, the ceiling with the pendant,
 * and the dressing: radiator, corner plant, rug, wall clock (live hands),
 * coat hooks and shoe bench, sideboard, bookcase, art. Built once; set.ts
 * animates the moving parts through the handles this returns.
 */

export const PAL = {
  wall: 0x5f7689,
  wallDark: 0x4d6273,
  trim: 0xe7e0d4,
  ceiling: 0x9aa4ad,
  steel: 0x1b1d22,
  door: 0xb46a4c,
  brass: 0xc89b4a,
  landingWall: 0xb9b0a3,
  landingDado: 0x7f8c86,
  hallDoor: 0xe9e2d6,
  terra: 0xc8664a,
  leaf: 0x3f7a4a,
  ink: 0x22262e,
};

export interface RoomParts {
  root: THREE.Group;
  /** the camera-side wall and its dressing: hidden when the camera stands behind it */
  frontWall: THREE.Group;
  /** pivot of the front door leaf (rotation.y = -angle opens it into the room) */
  doorPivot: THREE.Group;
  /** pivot of the window's casement (rotation.y = +angle opens it outward) */
  sashPivot: THREE.Group;
  glass: THREE.Mesh[];
  /** the landing's ceiling light (emitter) and the light leaking under the closed door */
  landingLamp: THREE.MeshBasicMaterial;
  doorLeak: THREE.Mesh;
  /** the door closer's two links (set.ts places them from the door's angle) */
  closerArm: { l1: THREE.Group; l2: THREE.Group };
  /** Ada's nightlight glow behind her ajar door */
  nightGlow: THREE.MeshBasicMaterial;
  /** the shade's inner glow and the bulb (emitters dimmed with the lamp) */
  shadeIn: THREE.MeshBasicMaterial;
  bulb: THREE.MeshBasicMaterial;
  bulbPos: THREE.Vector3;
  /** the sideboard lamp's shade glow (a practical on the camera-side wall) */
  sideLamp: THREE.MeshBasicMaterial;
  sideLampPos: THREE.Vector3;
  /** the wall sconce by the front door (emitter) and the painted pools of lamp light on the walls */
  sconce: THREE.MeshBasicMaterial;
  /** the entry's flush ceiling light just inside the front door (ENTRY_LIGHT) */
  entryGlow: THREE.MeshBasicMaterial;
  pools: THREE.MeshBasicMaterial[];
  /** Ada's nightlights in the hall (on all night, off at dawn) */
  hallPools: THREE.MeshBasicMaterial[];
  clock: { hour: THREE.Object3D; minute: THREE.Object3D };
  /** coats that come and go with the night: June's (after she arrives), Ada's backpack (until she takes it) */
  juneCoat: THREE.Object3D;
  backpack: THREE.Object3D;
  /** the lamp's pull cord and bead (the bead at LAMP_SWITCH at rest): position.y goes negative while a hand pulls it */
  pull: THREE.Group;
  /** the rocker of the lamp's wall switch by the hall doorway: rotation.z tips it (set.ts follows the lamp) */
  lampRocker: THREE.Group;
}

/** r3:set2: the sill's two extra pots: the rosette's distance in from the window's right edge, the blades' in from its left (m) */
export const SILL_PLANTS = { rosette: 0.42, blades: 0.42 };
/** a soft hanging coat: a rounded slab, narrow and rounded at the shoulders, flared at the hem */
function coatGeometry(kit: SetKit, w: number, h: number, d: number, hood = false) {
  const g = kit.RB(w, h, d, Math.min(d * 0.45, 0.05), 4).clone();
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const v = Math.min(1, Math.max(0, (y + h / 2) / h)); // 0 hem .. 1 shoulders
    const k = 0.55 + 0.45 * (1 - Math.pow(v, 2.2)) + 0.08 * (1 - v);
    // shoulders slope down from the hook
    const sl = Math.max(0, v - 0.82) / 0.18;
    p.setX(i, x * k * (1 - 0.35 * sl * sl));
    p.setY(i, y - Math.abs(x) * 0.35 * sl);
    p.setZ(i, z * (0.8 + 0.4 * Math.sin(v * Math.PI)) + (hood && v > 0.85 ? -0.02 : 0));
  }
  g.computeVertexNormals();
  return g;
}

/** the coats' cloth (COAT): soft vertical folds growing toward the hem (n of them round the coat, `fold` of the radius at
 *  the hem), a hem turned up with thickness (`rim`, m) over a recess `well` (m) up inside, darker (`inside`) */
const COAT = { folds: 5, fold: 0.09, rim: 0.014, well: 0.012, inside: 0.42, hemD: 0.04, shoulderD: 0.022 };
/** a coat's half-depth out from the wall at a height y (0 at the hook, -len at the hem): hung flat against the wall, about
 *  9 cm deep at the hem (COAT.hemD each side of its middle) and thinner at the shoulders (a round coat's hem read from
 *  below as an ellipse, a lampshade: the director) */
const coatHalfD = (y: number, len: number) => {
  const v = Math.min(1, Math.max(0, -y / len));
  return COAT.shoulderD + (COAT.hemD - COAT.shoulderD) * Math.pow(v, 0.8);
};
/**
 * a coat on a peg (local: +y up from the hook, +x along the wall, +z out of the wall): a soft bell of
 * vinyl, slumped from the hook at the collar and flaring to the hem, flattened against the wall, with a
 * front placket, buttons and a pocket flap; or, for Ada's raincoat, a hood. Its hem is turned up with thickness and closed
 * by a dark recess inside (seen from a seated camera under the hooks the old flat hem read as an open shell: the director,
 * Felix's closes against the door, 17 at 34.25 s, 14 at 35.6 s); the footprint is as before (SOLIDS.coats)
 */
function coat(kit: SetKit, m: THREE.Material, len: number, w: number, o: { hood?: boolean; trim?: THREE.Material; buttons?: THREE.Material } = {}) {
  const g = new THREE.Group();
  const hw = w / 2;
  const curve = new THREE.SplineCurve([
    new THREE.Vector2(0.012, 0.0),
    new THREE.Vector2(0.05, -0.035),
    new THREE.Vector2(hw * 0.82, -0.1),
    new THREE.Vector2(hw * 0.96, -0.2),
    new THREE.Vector2(hw * 0.98, -len * 0.55),
    new THREE.Vector2(hw * 1.08, -len + 0.03),
  ]);
  // the hem: the cloth runs on down round a rolled edge `rim` thick and turns up inside it
  const r = COAT.rim;
  const hem = [
    new THREE.Vector2(hw * 1.07, -len + r * 0.4),
    new THREE.Vector2(hw * 1.06, -len - r * 0.3),
    new THREE.Vector2(hw * 1.06 - r * 0.6, -len - r * 0.55),
    new THREE.Vector2(hw * 1.06 - r * 1.2, -len - r * 0.2),
    new THREE.Vector2(hw * 1.06 - r * 1.35, -len + r * 0.5),
  ];
  const pts = [...curve.getPoints(40), ...hem];
  /** a lathe of the profile with the folds pressed into it (none at the shoulders, `fold` of the radius at the hem) */
  const folded = (profile: THREE.Vector2[], k: number) => {
    const geo = new THREE.LatheGeometry(profile, 56);
    const pa = geo.getAttribute('position');
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      const v = Math.min(1, Math.max(0, -y / len));
      const amp = k * COAT.fold * Math.pow(Math.max(0, (v - 0.15) / 0.85), 1.4);
      const th = Math.atan2(x, z);
      const f = 1 + amp * (Math.sin(COAT.folds * th + 1.3 * v) + 0.35 * Math.sin(2 * COAT.folds * th + 0.7));
      pa.setX(i, x * f);
      pa.setZ(i, z * f);
    }
    geo.computeVertexNormals();
    return geo;
  };
  /** flattened against the wall: each height's depth pressed to coatHalfD (out of its round radius there), its back on the
   *  wall (z 0) */
  const radius = (y: number) => {
    let best = pts[0];
    for (const q of pts) if (Math.abs(q.y - y) < Math.abs(best.y - y)) best = q;
    return Math.max(0.01, best.x);
  };
  const press = (geo: THREE.BufferGeometry) => {
    const pa = geo.getAttribute('position');
    for (let i = 0; i < pa.count; i++) {
      const y = pa.getY(i);
      const d = coatHalfD(y, len);
      pa.setZ(i, (pa.getZ(i) * d) / (radius(y) * 1.1) + d);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const lathe = press(folded(pts, 1));
  kit.add(lathe, m, g, [0, 0, 0.005]);
  // the recess up inside the hem, closed and in shadow: from under the hooks the eye meets cloth, never the wall through it
  const mc = (m as THREE.MeshPhysicalMaterial).color;
  const inM = kit.V({ color: mc ? mc.clone().multiplyScalar(COAT.inside).getHex() : 0x302820, rough: 0.92, sheen: 0.2, coat: 0, wrap: 0.3 });
  const well = [
    new THREE.Vector2(hw * 1.06 - r * 1.35, -len + r * 0.5),
    new THREE.Vector2(hw * 0.78, -len + COAT.well * 0.55),
    new THREE.Vector2(hw * 0.4, -len + COAT.well * 0.9),
    new THREE.Vector2(0, -len + COAT.well),
  ];
  const inner = press(folded(well, 0.6));
  kit.add(inner, inM, g, [0, 0, 0.005], [0, 0, 0], { cast: false });
  /** the front face at a height */
  const front = (y: number) => 2 * coatHalfD(y, len) + 0.005;
  // the placket down the front, buttons, a pocket flap (a patch of the coat's own cloth, its flap in the trim: a dark
  // patch in the trim read as a hole cut in the coat)
  const ink = o.trim ?? m;
  // (the placket in pieces down the front, each on the face at its height)
  for (let k = 0; k < 6; k++) {
    const y0 = -0.09 - ((len - 0.14) * k) / 6, y1 = -0.09 - ((len - 0.14) * (k + 1)) / 6;
    kit.add(kit.RB(0.012, y0 - y1 + 0.002, 0.004, 0.002), ink, g, [0.01, (y0 + y1) / 2, front((y0 + y1) / 2) - 0.004], [0, 0, 0], { cast: false });
  }
  const bm = o.buttons ?? ink;
  for (let i = 0; i < 3; i++) {
    const y = -0.18 - i * (len * 0.2);
    kit.add(new THREE.SphereGeometry(0.011, 12, 8), bm, g, [0.03, y, front(y) - 0.002], [0, 0, 0], { cast: false });
  }
  const py = -len * 0.62;
  kit.add(kit.RB(0.1, 0.08, 0.008, 0.012), m, g, [-hw * 0.48, py, front(py) - 0.006], [0, 0, 0.04], { cast: false });
  kit.add(kit.RB(0.104, 0.022, 0.01, 0.006), ink, g, [-hw * 0.48 - 0.0015, py + 0.036, front(py) - 0.002], [0, 0, 0.04], { cast: false });
  if (o.hood) {
    // the hood hangs down the back from the hook: a soft cowl peeking over the shoulders
    const h = kit.add(new THREE.SphereGeometry(0.1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.6), m, g, [0, -0.1, coatHalfD(-0.1, len) + 0.005], [0, 0, 0]);
    h.scale.set(1.15, 0.8, 0.3);
  } else {
    // a turned-down collar hung from the hook: a soft roll round the neck, its points falling onto the chest
    // (the roll as deep as the coat at the shoulders, round its middle)
    const dc = coatHalfD(-0.07, len);
    const col = kit.add(new THREE.TorusGeometry(0.075, 0.022, 12, 32, Math.PI * 1.15), ink, g, [0, -0.07, dc + 0.005], [Math.PI / 2 + 0.25, 0, Math.PI + 0.12]);
    col.scale.set(1, (dc + 0.012) / 0.075, 0.7);
    // (its points narrow and flat on the chest)
    for (const sgn of [-1, 1]) {
      const y = -0.12;
      const pt = kit.add(new THREE.SphereGeometry(1, 16, 10), ink, g, [sgn * 0.036, y, front(y) - 0.002], [0, 0, sgn * 0.35], { cast: false });
      pt.scale.set(0.012, 0.04, 0.004);
    }
  }
  return g;
}

export function buildRoom(kit: SetKit): RoomParts {
  const hallPools: THREE.MeshBasicMaterial[] = [];
  const root = new THREE.Group();
  root.name = 'room';
  const V = kit.V.bind(kit);
  const R = ROOM;
  const wallM = V({ color: PAL.wall, rough: 0.92, sheen: 0.08, coat: 0, wrap: 0.25, speckle: 0.025, envI: 0.18 });
  const trimM = V({ color: PAL.trim, rough: 0.55, sheen: 0.1, coat: 0.2, coatRough: 0.35, wrap: 0.2, envI: 0.25 });
  const ceilM = V({ color: PAL.ceiling, rough: 0.95, sheen: 0, coat: 0, wrap: 0.2, envI: 0.12 });
  const steel = V({ color: PAL.steel, rough: 0.42, sheen: 0.1, coat: 0.45, coatRough: 0.25, wrap: 0.1, speckle: 0.01 });
  const brass = V({ color: PAL.brass, rough: 0.3, metal: 0.85, sheen: 0, coat: 0.3, envI: 0.6 });

  // ---------------------------------------------------------------- floors
  const floorTex = herringbone();
  const floorM = V({ color: 0xffffff, map: floorTex, rough: 0.55, sheen: 0, coat: 0.3, coatRough: 0.32, wrap: 0.1, speckle: 0.0, envI: 0.25 });
  const floorPlane = (x0: number, x1: number, z0: number, z1: number, m: THREE.Material, tile = HERRING_TILE) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + uv.getX(i) * (x1 - x0)) / tile, (z0 + (1 - uv.getY(i)) * (z1 - z0)) / tile);
    const mesh = kit.add(g, m, root, [(x0 + x1) / 2, 0, (z0 + z1) / 2], [-Math.PI / 2, 0, 0], { cast: false });
    return mesh;
  };
  floorPlane(R.left - R.wallThick, R.right + R.wallThick, R.back, R.front, floorM);
  floorPlane(HALL.x0, HALL.x1 + 0.01, HALL.z0, HALL.z1, floorM);
  const landingFloorM = V({ color: 0x8e8a84, rough: 0.6, sheen: 0, coat: 0.25, coatRough: 0.3, speckle: 0.25, envI: 0.2 });
  floorPlane(PORCH.x0 - 0.01, PORCH.x1, PORCH.z0, PORCH.z1, landingFloorM);

  // ---------------------------------------------------------------- walls
  const box = (m: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, parent: THREE.Object3D = root, cast = true) =>
    kit.span(m, parent, x0, x1, y0, y1, z0, z1, 0.004, { cast });
  const wl = R.left - R.wallThick, wr = R.right + R.wallThick;
  // back (outside) wall with the window opening
  const bz0 = R.back - R.backThick, bz1 = R.back;
  box(wallM, wl, WINDOW.x0, 0, R.ceiling, bz0, bz1);
  box(wallM, WINDOW.x1, wr, 0, R.ceiling, bz0, bz1);
  box(wallM, WINDOW.x0, WINDOW.x1, 0, WINDOW.y0, bz0, bz1);
  box(wallM, WINDOW.x0, WINDOW.x1, WINDOW.y1, R.ceiling, bz0, bz1);
  // right wall with the front door
  box(wallM, R.right, wr, 0, R.ceiling, bz0, DOOR.z0);
  box(wallM, R.right, wr, 0, R.ceiling, DOOR.z1, R.front + R.wallThick);
  box(wallM, R.right, wr, DOOR.height, R.ceiling, DOOR.z0, DOOR.z1);
  // left wall with the hall doorway
  box(wallM, wl, R.left, 0, R.ceiling, bz0, DOORWAY.z0);
  box(wallM, wl, R.left, 0, R.ceiling, DOORWAY.z1, R.front + R.wallThick);
  box(wallM, wl, R.left, DOORWAY.height, R.ceiling, DOORWAY.z0, DOORWAY.z1);
  // the camera-side wall (its own group: hidden when the camera is behind it)
  const frontWall = new THREE.Group();
  frontWall.name = 'front-wall';
  root.add(frontWall);
  box(wallM, wl, wr, 0, R.ceiling, R.front, R.front + R.wallThick, frontWall);
  // ceiling
  kit.add(new THREE.PlaneGeometry(wr - wl, R.front - bz0), ceilM, root, [(wl + wr) / 2, R.ceiling, (R.front + bz0) / 2], [Math.PI / 2, 0, 0], { cast: false });
  // skirting
  const sk = R.skirting, st = 0.018;
  box(trimM, R.left, WINDOW.x0 - 0.0, 0, sk, R.back, R.back + st);
  box(trimM, WINDOW.x1, R.right, 0, sk, R.back, R.back + st);
  box(trimM, WINDOW.x0, WINDOW.x1, 0, sk, R.back, R.back + st);
  box(trimM, R.right - st, R.right, 0, sk, R.back, DOOR.z0 - 0.07);
  box(trimM, R.right - st, R.right, 0, sk, DOOR.z1 + 0.07, R.front);
  box(trimM, R.left, R.left + st, 0, sk, R.back, DOORWAY.z0 - 0.07);
  box(trimM, R.left, R.left + st, 0, sk, DOORWAY.z1 + 0.07, R.front);
  box(trimM, R.left, R.right, 0, sk, R.front - st, R.front, frontWall);

  // ---------------------------------------------------------------- the window
  const W = WINDOW;
  const gz = W.glassZ;
  const fw = W.frame;
  const fd = 0.06;
  // the outer frame and the fixed bars
  box(steel, W.x0, W.x1, W.y0, W.y0 + fw, gz - fd / 2, gz + fd / 2);
  box(steel, W.x0, W.x1, W.y1 - fw, W.y1, gz - fd / 2, gz + fd / 2);
  box(steel, W.x0, W.x0 + fw, W.y0, W.y1, gz - fd / 2, gz + fd / 2);
  box(steel, W.x1 - fw, W.x1, W.y0, W.y1, gz - fd / 2, gz + fd / 2);
  for (const mx of W.mullions) box(steel, mx - 0.018, mx + 0.018, W.y0, W.y1, gz - fd / 2 + 0.005, gz + fd / 2 - 0.005);
  box(steel, W.x0, W.x1, W.transom - 0.016, W.transom + 0.016, gz - fd / 2 + 0.005, gz + fd / 2 - 0.005);
  // glass: faint reflections only (the city must read through it)
  // the panes: a faint reflection, kept low so faces behind the glass stay clear from outside in daylight (the bows)
  const glassM = V({ color: 0xcfe0ee, rough: 0.06, sheen: 0, coat: 1, coatRough: 0.04, wrap: 0, speckle: 0, transparent: true, opacity: 0.05, envI: 0.45 });
  glassM.depthWrite = false;
  const glass: THREE.Mesh[] = [];
  const pane = (x0: number, x1: number, y0: number, y1: number, parent: THREE.Object3D, z: number) => {
    const m = kit.add(new THREE.PlaneGeometry(x1 - x0, y1 - y0), glassM, parent, [(x0 + x1) / 2, (y0 + y1) / 2, z], [0, 0, 0], { cast: false, receive: false });
    m.renderOrder = 5;
    glass.push(m);
  };
  const cols = [W.x0 + fw, ...W.mullions, W.x1 - fw];
  for (let i = 0; i < cols.length - 1; i++) {
    pane(cols[i], cols[i + 1], W.transom, W.y1 - fw, root, gz - 0.005);
    if (i !== 1) pane(cols[i], cols[i + 1], W.y0 + fw, W.transom, root, gz - 0.005);
  }
  // the casement (lower middle): its own frame and glass, hinged on its left edge
  const S = W.sash;
  const sashPivot = new THREE.Group();
  sashPivot.position.set(...OPENINGS.window.pivot);
  root.add(sashPivot);
  {
    const sw = S.x1 - S.x0 - 0.036;
    const sf = 0.032;
    const y0 = S.y0 + fw, y1 = S.y1 - 0.016;
    const b = (x0: number, x1: number, a: number, c: number) => kit.span(steel, sashPivot, x0, x1, a, c, -0.022, 0.022, 0.004);
    b(0, sw, y0, y0 + sf);
    b(0, sw, y1 - sf, y1);
    b(0, sf, y0, y1);
    b(sw - sf, sw, y0, y1);
    pane(sf, sw - sf, y0 + sf, y1 - sf, sashPivot, 0);
    // a small handle on the inside
    kit.span(steel, sashPivot, sw - sf - 0.012, sw - sf + 0.004, (y0 + y1) / 2 - 0.06, (y0 + y1) / 2 + 0.06, 0.02, 0.045, 0.006);
  }
  // the inner sill (warm stone) and the reveal's sill
  box(trimM, W.x0 - 0.06, W.x1 + 0.06, W.y0 - 0.03, W.y0, gz + fd / 2, R.back + 0.06);
  // the radiator below the window: white columns
  {
    const Dr = DRESSING.radiator;
    const radM = V({ color: 0xf1ede6, rough: 0.4, sheen: 0, coat: 0.5, coatRough: 0.2, envI: 0.35 });
    const n = Math.round((Dr.x1 - Dr.x0) / 0.06);
    const colW = (Dr.x1 - Dr.x0) / n;
    for (let i = 0; i < n; i++) {
      const x = Dr.x0 + (i + 0.5) * colW;
      kit.add(kit.RB(colW * 0.72, Dr.y1 - Dr.y0, 0.07, 0.016), radM, root, [x, (Dr.y0 + Dr.y1) / 2, Dr.z]);
    }
    kit.span(radM, root, Dr.x0, Dr.x1, Dr.y1 - 0.05, Dr.y1 - 0.02, Dr.z - 0.03, Dr.z + 0.03, 0.012);
    kit.span(radM, root, Dr.x0, Dr.x1, Dr.y0 + 0.02, Dr.y0 + 0.05, Dr.z - 0.03, Dr.z + 0.03, 0.012);
    // the valve
    kit.add(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 20), steel, root, [Dr.x1 + 0.05, Dr.y0 + 0.04, Dr.z], [0, 0, 0]);
  }
  // sill things: a little cactus, a jar of pencils, a tiny star-shaped succulent
  const terra = V({ color: PAL.terra, rough: 0.75, sheen: 0.1, coat: 0.05 });
  const leafM = V({ color: 0x4f8a4c, rough: 0.55, sheen: 0.3, coat: 0.15, wrap: 0.35, sss: [0.5, 0.85, 0.35] });
  {
    const sy = W.y0;
    const sz = R.back - 0.05;
    kit.add(new THREE.CylinderGeometry(0.06, 0.046, 0.1, 32), terra, root, [W.x1 - 0.18, sy + 0.05, sz]);
    const cs = kit.add(new THREE.SphereGeometry(0.055, 32, 24), V({ color: 0x5f8f5a, rough: 0.6, sheen: 0.3, coat: 0.1, wrap: 0.3, sss: [0.5, 0.8, 0.4] }), root, [W.x1 - 0.18, sy + 0.15, sz]);
    cs.scale.set(1, 1.3, 1);
    // its flower
    kit.add(new THREE.SphereGeometry(0.018, 16, 12), V({ color: 0xf08a9a, rough: 0.5, sheen: 0.3 }), root, [W.x1 - 0.17, sy + 0.225, sz + 0.01]);
    kit.add(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 28), V({ color: 0x9fc0c8, rough: 0.25, coat: 0.7, transparent: true, opacity: 0.6 }), root, [W.x0 + 0.22, sy + 0.06, sz]);
    for (let i = 0; i < 4; i++) {
      const pen = kit.add(new THREE.CylinderGeometry(0.004, 0.004, 0.17, 8), V({ color: [0xe0563a, 0x2f5bd8, 0xf2c230, 0x3a8f5a][i], rough: 0.4, coat: 0.4 }), root, [W.x0 + 0.22 + (i - 1.5) * 0.012, sy + 0.12, sz + (i % 2) * 0.01]);
      pen.rotation.set((i - 1.5) * 0.08, 0, (i - 1.5) * 0.1);
    }
    // (r3:set2, SILL_PLANTS: two more terracotta pots, clear of the casement's swing: a rosette of thick leaves by the
    // cactus, a few upright blades by the pencils)
    {
      const px = W.x1 - SILL_PLANTS.rosette;
      kit.add(new THREE.CylinderGeometry(0.05, 0.038, 0.08, 28), terra, root, [px, sy + 0.04, sz]);
      kit.add(new THREE.CylinderGeometry(0.046, 0.046, 0.004, 24), V({ color: 0x3a2c22, rough: 0.9 }), root, [px, sy + 0.079, sz], [0, 0, 0], { cast: false });
      const succM = V({ color: 0x7fae8a, rough: 0.5, sheen: 0.3, coat: 0.2, wrap: 0.35, sss: [0.5, 0.85, 0.55] });
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4, ring = i < 5 ? 0 : 1;
        const rad = 0.014 + ring * 0.022, up = ring ? 0.45 : 1.0;
        const l = kit.add(new THREE.SphereGeometry(0.026, 14, 10), succM, root, [px + Math.cos(a) * rad, sy + 0.1 - ring * 0.008, sz - Math.sin(a) * rad], [0, a, up]);
        l.scale.set(1, 0.38, 0.55);
      }
      const bx = W.x0 + SILL_PLANTS.blades;
      kit.add(new THREE.CylinderGeometry(0.046, 0.036, 0.085, 28), terra, root, [bx, sy + 0.0425, sz]);
      const bladeM = V({ color: 0x3f7a4a, rough: 0.5, sheen: 0.3, coat: 0.2, wrap: 0.35, sss: [0.45, 0.8, 0.35] });
      for (let i = 0; i < 6; i++) {
        const h = 0.15 + ((i * 37) % 11) * 0.011, a = i * 1.9;
        const b = kit.add(new THREE.CylinderGeometry(0.003, 0.015, h, 10), bladeM, root, [bx + Math.cos(a) * 0.014, sy + 0.08 + h / 2, sz + Math.sin(a) * 0.012], [Math.sin(a) * 0.12, a, Math.cos(a) * 0.12]);
        b.scale.set(1, 1, 0.32);
      }
    }
  }

  // ---------------------------------------------------------------- the front door
  const D = DOOR;
  // casing on the room side
  const cw = 0.07, cd = 0.022;
  box(trimM, R.right - cd, R.right, 0, D.height + cw, D.z0 - cw, D.z0);
  box(trimM, R.right - cd, R.right, 0, D.height + cw, D.z1, D.z1 + cw);
  box(trimM, R.right - cd, R.right, D.height, D.height + cw, D.z0 - cw, D.z1 + cw);
  // casing on the landing side
  box(trimM, wr, wr + cd, 0, D.height + cw, D.z0 - cw, D.z0);
  box(trimM, wr, wr + cd, 0, D.height + cw, D.z1, D.z1 + cw);
  box(trimM, wr, wr + cd, D.height, D.height + cw, D.z0 - cw, D.z1 + cw);
  const doorPivot = new THREE.Group();
  doorPivot.position.set(...OPENINGS.door.pivot);
  root.add(doorPivot);
  {
    const doorM = V({ color: PAL.door, rough: 0.5, sheen: 0.2, coat: 0.35, coatRough: 0.3, wrap: 0.2, envI: 0.3 });
    const grooveM = V({ color: 0x7e4630, rough: 0.6, coat: 0.2 });
    const t = D.leafThick, w = D.leafW, h = D.height - 0.012;
    kit.add(kit.RB(t, h, w, 0.01), doorM, doorPivot, [t / 2, h / 2 + 0.006, w / 2]);
    // two inset panels (grooves) on each face
    for (const side of [-1, 1]) {
      const x = side < 0 ? -0.002 : t + 0.002;
      for (const [y0, y1] of [
        [0.18, 1.0],
        [1.12, 1.88],
      ]) {
        const z0 = 0.12, z1 = w - 0.12;
        const gx = (a: number, b: number, c: number, d: number) => kit.span(grooveM, doorPivot, x - 0.002, x + 0.002, a, b, c, d, 0.001, { cast: false });
        gx(y0, y0 + 0.012, z0, z1);
        gx(y1 - 0.012, y1, z0, z1);
        gx(y0, y1, z0, z0 + 0.012);
        gx(y0, y1, z1 - 0.012, z1);
      }
    }
    // the lever handles, the thumb-turn and the peephole
    const handle = (side: number) => {
      const x = side < 0 ? -0.03 : t + 0.03;
      kit.add(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 24), steel, doorPivot, [side < 0 ? -0.006 : t + 0.006, 1.0, w - 0.075], [0, 0, Math.PI / 2]);
      kit.add(kit.RB(0.022, 0.022, 0.13, 0.009), steel, doorPivot, [x, 1.0, w - 0.115]);
      kit.add(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 24), steel, doorPivot, [side < 0 ? -0.006 : t + 0.006, 1.22, w - 0.075], [0, 0, Math.PI / 2]);
      kit.add(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 16), brass, doorPivot, [side < 0 ? -0.006 : t + 0.006, 1.5, w / 2], [0, 0, Math.PI / 2]);
    };
    handle(-1);
    handle(1);
    // the number on the landing side
    const num = kit.add(new THREE.PlaneGeometry(0.14, 0.09), V({ color: 0xffffff, map: plate(COPY.door, { w: 256, h: 160, bg: '#c89b4a', fg: '#2a2420', size: 110, radius: 30 }), rough: 0.35, metal: 0.4, coat: 0.5 }), doorPivot, [t + 0.004, 1.65, w / 2], [0, Math.PI / 2, 0], { cast: false });
    void num;
  }
  // the overhead door closer: its body on the leaf's room side by the hinge, a two-link arm to a shoe on the head
  // casing (set.ts folds the arm as the door swings: doorCloser)
  const closerArm = { l1: new THREE.Group(), l2: new THREE.Group() };
  {
    const cm = V({ color: 0x8c8f94, rough: 0.35, metal: 0.5, coat: 0.4, coatRough: 0.2, envI: 0.5 });
    const C = DOOR_CLOSER;
    kit.add(kit.RB(0.045, 0.058, 0.26, 0.012), cm, doorPivot, [C.spindle[0] + 0.022, C.spindle[1], C.spindle[2] + 0.08], [0, 0, 0], { cast: true });
    kit.add(new THREE.CylinderGeometry(0.009, 0.009, 0.02, 16), cm, doorPivot, [C.spindle[0], C.spindle[1] + 0.034, C.spindle[2]], [0, 0, 0], { cast: false });
    kit.add(kit.RB(0.022, 0.03, 0.06, 0.006), cm, root, [C.shoe[0], C.shoe[1], C.shoe[2]], [0, 0, 0], { cast: false });
    for (const [g, len] of [[closerArm.l1, C.l1], [closerArm.l2, C.l2]] as const) {
      // each link runs along its group's +z from the origin
      kit.add(kit.RB(0.016, 0.01, len, 0.004), cm, g, [0, 0, len / 2], [0, 0, 0], { cast: true });
      root.add(g);
    }
  }
  // the security chain (on the frame, hanging)
  for (let i = 0; i < 7; i++) {
    const l = kit.add(new THREE.TorusGeometry(0.008, 0.0022, 6, 12), brass, root, [R.right - 0.01, 1.42 - i * 0.017, D.z1 + 0.035], [0, i % 2 ? Math.PI / 2 : 0, 0], { cast: false });
    void l;
  }
  // light leaking under the closed door (from the landing)
  // the plane's u runs from the door into the room (x), v along the door (z)
  const leakG = new THREE.PlaneGeometry(0.34, D.z1 - D.z0 - 0.04);
  leakG.rotateX(-Math.PI / 2);
  const leakUV = leakG.getAttribute('uv');
  for (let i = 0; i < leakUV.count; i++) leakUV.setXY(i, 1 - leakUV.getX(i), leakUV.getY(i));
  const doorLeak = kit.add(leakG, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.3, 1.5), transparent: true, opacity: 0.35, depthWrite: false, alphaMap: leakAlpha(), blending: THREE.AdditiveBlending }), root, [R.right - 0.17, 0.003, (D.z0 + D.z1) / 2], [0, 0, 0], { cast: false, receive: false });
  doorLeak.renderOrder = 2;

  // ---------------------------------------------------------------- the landing (porch)
  const P = PORCH;
  const lwM = V({ color: PAL.landingWall, rough: 0.9, coat: 0, wrap: 0.2, envI: 0.15 });
  const ldM = V({ color: PAL.landingDado, rough: 0.7, coat: 0.15, wrap: 0.2, envI: 0.2 });
  box(lwM, P.x1, P.x1 + 0.12, 1.0, P.ceiling, P.z0, P.z1);
  box(ldM, P.x1, P.x1 + 0.12, 0, 1.0, P.z0, P.z1);
  box(lwM, P.x0, P.x1, 0, P.ceiling, P.z0 - 0.12, P.z0);
  box(lwM, wr, P.x1, P.ceiling, P.ceiling + 0.05, P.z0, P.z1);
  box(ldM, wr + cd, wr + cd + 0.01, 0, 1.0, P.z0, D.z0 - cw);
  box(ldM, wr + cd, wr + cd + 0.01, 0, 1.0, D.z1 + cw, P.z1);
  // the neighbour's door across the landing, with its number
  {
    const nd = V({ color: 0x6a4a3a, rough: 0.55, coat: 0.3, envI: 0.25 });
    const zc = -0.7;
    box(trimM, P.x1 - 0.02, P.x1, 0, 2.12, zc - 0.52, zc + 0.52);
    box(nd, P.x1 - 0.045, P.x1 - 0.02, 0, 2.05, zc - 0.45, zc + 0.45);
    kit.add(new THREE.PlaneGeometry(0.14, 0.09), V({ color: 0xffffff, map: plate(COPY.neighbour, { w: 256, h: 160, bg: '#c89b4a', fg: '#2a2420', size: 110, radius: 30 }), rough: 0.35, metal: 0.4, coat: 0.5 }), root, [P.x1 - 0.05, 1.65, zc], [0, -Math.PI / 2, 0], { cast: false });
    kit.add(kit.RB(0.03, 0.025, 0.13, 0.01), steel, root, [P.x1 - 0.07, 1.0, zc + 0.33]);
    // their doormat
    kit.add(kit.RB(0.4, 0.012, 0.7, 0.006), V({ color: 0x4a5a5a, rough: 0.95, speckle: 0.3 }), root, [P.x1 - 0.32, 0.006, zc]);
  }
  // Felix's doormat (HELLO), outside his door
  kit.add(kit.RB(0.45, 0.014, 0.75, 0.006), V({ color: 0xffffff, map: doormat(), rough: 0.95, sheen: 0.2, coat: 0, speckle: 0.1 }), root, [wr + 0.3, 0.007, (D.z0 + D.z1) / 2], [0, -Math.PI / 2, 0], { cast: false });
  // the stair rail where the landing turns down (Okafor exits this way)
  {
    const railZ = 0.62;
    const wood = V({ color: 0x9a6a44, rough: 0.45, coat: 0.4, envI: 0.3 });
    kit.span(wood, root, P.x0 + 0.25, P.x1 - 0.15, 0.95, 0.99, railZ - 0.03, railZ + 0.03, 0.015);
    for (let x = P.x0 + 0.3; x < P.x1 - 0.15; x += 0.13) kit.add(new THREE.CylinderGeometry(0.009, 0.009, 0.95, 10), steel, root, [x, 0.475, railZ]);
    // the stairwell: steps going down beyond the rail
    const stepM = V({ color: 0x7a766f, rough: 0.7, coat: 0.15, speckle: 0.2 });
    for (let i = 0; i < 6; i++) kit.span(stepM, root, P.x0 + 0.2, P.x1 - 0.1, -0.18 * (i + 1) - 0.02, -0.18 * i, railZ + 0.08 + i * 0.27, railZ + 0.08 + (i + 1) * 0.27, 0.01, { cast: false });
  }
  // the landing's ceiling light
  const landingLamp = glowMat(0xeaf0ff, 4.5);
  kit.add(new THREE.CylinderGeometry(0.17, 0.19, 0.05, 40), landingLamp, root, [2.95, P.ceiling - 0.025, -0.7], [0, 0, 0], { cast: false, receive: false });
  // an EXIT sign above the stairs
  kit.add(new THREE.PlaneGeometry(0.3, 0.12), new THREE.MeshBasicMaterial({ map: plate(COPY.exit, { w: 300, h: 120, bg: '#1f9d55', fg: '#ffffff', size: 70, radius: 10 }), color: new THREE.Color(1.6, 1.6, 1.6), toneMapped: true }), root, [P.x1 - 0.005, 2.25, 1.2], [0, -Math.PI / 2, 0], { cast: false, receive: false });

  // ---------------------------------------------------------------- the hall doorway and the hall
  const Dw = DOORWAY;
  box(trimM, R.left, R.left + cd, 0, Dw.height + cw, Dw.z0 - cw, Dw.z0);
  box(trimM, R.left, R.left + cd, 0, Dw.height + cw, Dw.z1, Dw.z1 + cw);
  box(trimM, R.left, R.left + cd, Dw.height, Dw.height + cw, Dw.z0 - cw, Dw.z1 + cw);
  {
    // Ada's height marks on the doorway's casing: pencil ticks with ages
    const marks = kit.add(new THREE.PlaneGeometry(0.06, 1.3), new THREE.MeshBasicMaterial({ map: heightChart(), transparent: true, depthWrite: false }), root, [R.left + cd + 0.001, 0.75, Dw.z1 + cw / 2], [0, Math.PI / 2, 0], { cast: false, receive: false });
    void marks;
  }
  const H = HALL;
  const hz0 = H.z0, hz1 = H.z1;
  box(wallM, H.x0, wl, 0, R.ceiling, hz0 - R.wallThick, hz0);
  box(wallM, H.x0, wl, 0, R.ceiling, hz1, hz1 + R.wallThick);
  box(ceilM, H.x0, wl, R.ceiling, R.ceiling + 0.02, hz0, hz1);
  box(trimM, H.x0, wl, 0, sk, hz0, hz0 + st);
  box(trimM, H.x0, wl, 0, sk, hz1 - st, hz1);
  // a runner rug down the hall
  kit.add(kit.RB(H.x1 - H.x0 - 0.5, 0.008, 0.55, 0.004), V({ color: 0x2f5a6e, rough: 0.95, sheen: 0.3, speckle: 0.15 }), root, [(H.x0 + H.x1) / 2 + 0.1, 0.004, (hz0 + hz1) / 2], [0, 0, 0], { cast: false });
  // a framed photo in the hall
  kit.add(kit.RB(0.32, 0.24, 0.02, 0.005), V({ color: PAL.ink, rough: 0.4, coat: 0.3 }), root, [-3.4, 1.55, hz0 + 0.012]);
  kit.add(new THREE.PlaneGeometry(0.28, 0.2), V({ color: 0xffffff, map: print(12, ['#e8c48a', '#2f5a6e', '#d0674c', '#f4efe6']), rough: 0.8, coat: 0 }), root, [-3.4, 1.55, hz0 + 0.023], [0, 0, 0], { cast: false });
  // Ada's door at the end, ajar, a nightlight behind it
  const nightGlow = glowMat(0xffc27a, 1.4);
  {
    const ad = H.adaDoor;
    const endM = wallM;
    // end wall with her doorway
    box(endM, ad.x - 0.12, ad.x, 0, R.ceiling, hz0, ad.zc - ad.w / 2);
    box(endM, ad.x - 0.12, ad.x, 0, R.ceiling, ad.zc + ad.w / 2, hz1);
    box(endM, ad.x - 0.12, ad.x, ad.h, R.ceiling, ad.zc - ad.w / 2, ad.zc + ad.w / 2);
    box(trimM, ad.x, ad.x + 0.02, 0, ad.h + 0.06, ad.zc - ad.w / 2 - 0.06, ad.zc - ad.w / 2);
    box(trimM, ad.x, ad.x + 0.02, 0, ad.h + 0.06, ad.zc + ad.w / 2, ad.zc + ad.w / 2 + 0.06);
    box(trimM, ad.x, ad.x + 0.02, ad.h, ad.h + 0.06, ad.zc - ad.w / 2 - 0.06, ad.zc + ad.w / 2 + 0.06);
    // her room beyond: a warm glow and the silhouette of a shelf
    kit.add(new THREE.PlaneGeometry(ad.w + 0.4, ad.h), nightGlow, root, [ad.x - 0.9, ad.h / 2, ad.zc], [0, Math.PI / 2, 0], { cast: false, receive: false });
    const leafPivot = new THREE.Group();
    leafPivot.position.set(ad.x - 0.03, 0, ad.zc + ad.w / 2 - 0.01);
    leafPivot.rotation.y = -0.38; // ajar, swung into her room
    root.add(leafPivot);
    const adaM = V({ color: PAL.hallDoor, rough: 0.5, coat: 0.3, envI: 0.25 });
    kit.add(kit.RB(0.04, ad.h - 0.01, ad.w - 0.02, 0.008), adaM, leafPivot, [0, (ad.h - 0.01) / 2, -(ad.w - 0.02) / 2]);
    // her name in wooden letters and a star
    const nameCols = ['#e8792f', '#3a8f5a', '#2f6fd8'];
    COPY.adaDoor.split('').forEach((ch, i) => {
      const lm = V({ color: 0xffffff, map: plate(ch, { w: 128, h: 150, bg: 'rgba(0,0,0,0)', fg: nameCols[i % 3], size: 140 }), rough: 0.6, transparent: true });
      lm.alphaTest = 0.5;
      kit.add(new THREE.PlaneGeometry(0.11, 0.13), lm, leafPivot, [0.022, 1.45, -0.2 - i * 0.12], [0, Math.PI / 2, 0], { cast: false });
    });
    kit.add(new THREE.CircleGeometry(0.05, 5), V({ color: 0xf2c230, rough: 0.4, coat: 0.4 }), leafPivot, [0.022, 1.25, -0.32], [0, Math.PI / 2, 0], { cast: false });
  }

  // a crescent-moon nightlight plugged into the hall wall, and the glow from Ada's door gap on the floor
  {
    const nl = glowMat(0xffd28a, 2.2);
    const ny = 0.32, nz = HALL.z0 + 0.012, nx = -3.9;
    kit.add(kit.RB(0.07, 0.1, 0.02, 0.008), V({ color: 0xf1ede6, rough: 0.4, coat: 0.4 }), root, [nx, ny, HALL.z0 + 0.01]);
    const moonShape = new THREE.Shape();
    moonShape.absarc(0, 0, 0.03, 0.6, Math.PI * 2 - 0.6, false);
    moonShape.absarc(0.016, 0, 0.024, Math.PI * 2 - 1.0, 1.0, true);
    const mg = new THREE.ExtrudeGeometry(moonShape, { depth: 0.01, bevelEnabled: false });
    kit.add(mg, nl, root, [nx, ny + 0.005, nz + 0.012], [0, 0, Math.PI / 2], { cast: false, receive: false });
    const p1 = glowPool(0xffb870, 0.9, 0.9);
    p1.position.set(nx, ny, HALL.z0 + 0.004);
    root.add(p1);
    const p2 = glowPool(0xffb870, 1.0, 0.7);
    p2.rotation.x = -Math.PI / 2;
    p2.position.set(nx, 0.004, HALL.z0 + 0.3);
    root.add(p2);
    // Ada's door gap: a warm wedge on the hall floor
    const p3 = glowPool(0xffb060, 1.4, 0.6);
    p3.rotation.x = -Math.PI / 2;
    p3.position.set(HALL.x0 + 0.55, 0.005, HALL.adaDoor.zc + 0.2);
    root.add(p3);
    hallPools.push(nl, p1.material as THREE.MeshBasicMaterial, p2.material as THREE.MeshBasicMaterial, p3.material as THREE.MeshBasicMaterial);
  }

  // ---------------------------------------------------------------- the pendant
  const Pd = PENDANT;
  const shadeOut = V({ color: 0xe0a43a, rough: 0.45, sheen: 0.2, coat: 0.45, coatRough: 0.25, wrap: 0.15, envI: 0.35 });
  const shadeIn = glowMat(0xffe2b8, 1.05, { side: THREE.BackSide });
  // the pull cord and its bead: their own group, which the set draws down a few cm while a hand pulls it (set.ts CORD)
  const pull = new THREE.Group();
  pull.name = 'lamp-pull';
  root.add(pull);
  {
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      const a = u * Math.PI * 0.5;
      prof.push(new THREE.Vector2(0.018 + Math.sin(a) * (Pd.shadeR - 0.015), Math.cos(a) * Pd.shadeH));
    }
    prof.push(new THREE.Vector2(Pd.shadeR, 0.0));
    prof.reverse();
    const dome = new THREE.LatheGeometry(prof, 72);
    kit.add(dome, shadeOut, root, [Pd.x, Pd.rimY, Pd.z], [0, 0, 0], { cast: false, receive: false });
    const inner = kit.add(dome, shadeIn, root, [Pd.x, Pd.rimY - 0.002, Pd.z], [0, 0, 0], { cast: false, receive: false });
    inner.scale.set(0.985, 0.985, 0.985);
    // a rolled rim
    kit.add(new THREE.TorusGeometry(Pd.shadeR, 0.006, 10, 72), shadeOut, root, [Pd.x, Pd.rimY, Pd.z], [Math.PI / 2, 0, 0], { cast: false });
    // the cord and the canopy
    kit.add(new THREE.CylinderGeometry(0.004, 0.004, Pd.cordTop - Pd.rimY - Pd.shadeH, 8), steel, root, [Pd.x, (Pd.cordTop + Pd.rimY + Pd.shadeH) / 2, Pd.z], [0, 0, 0], { cast: false });
    kit.add(new THREE.CylinderGeometry(0.06, 0.06, 0.025, 32), shadeOut, root, [Pd.x, Pd.cordTop - 0.0125, Pd.z], [0, 0, 0], { cast: false });
    // the pull cord and its wooden bead (in `pull`): it hangs from the rim's lip and runs up inside the shade to an end
    // 2 cm in from the rim and 4.5 cm up (the dome's wall is 8 cm above the rim there), so no end shows when the cord
    // is drawn down 4 cm
    const sw = new THREE.Vector3(...LAMP_SWITCH);
    const inward = new THREE.Vector3(Pd.x - sw.x, 0, Pd.z - sw.z).normalize();
    const lip = new THREE.Vector3(sw.x, Pd.rimY - 0.004, sw.z);
    const top = lip.clone().addScaledVector(inward, 0.02).add(new THREE.Vector3(0, 0.049, 0));
    const cordM = V({ color: 0xece6dc, rough: 0.8 });
    kit.rod(cordM, pull, top, lip, 0.0016, 0.0016, 6);
    kit.rod(cordM, pull, lip, sw.clone().add(new THREE.Vector3(0, 0.02, 0)), 0.0016, 0.0016, 6);
    kit.add(new THREE.SphereGeometry(0.016, 20, 14), V({ color: 0xb98d63, rough: 0.5, coat: 0.3 }), pull, [sw.x, sw.y, sw.z], [0, 0, 0], { cast: false });
  }
  const bulb = glowMat(0xfff0d6, 14);
  const bulbPos = new THREE.Vector3(Pd.x, Pd.bulbY, Pd.z);
  kit.add(new THREE.SphereGeometry(0.05, 32, 24), bulb, root, [bulbPos.x, bulbPos.y, bulbPos.z], [0, 0, 0], { cast: false, receive: false });
  // a smoke detector (the ceiling isn't empty)
  kit.add(new THREE.CylinderGeometry(0.06, 0.065, 0.03, 32), V({ color: 0xf1ede6, rough: 0.5, coat: 0.3 }), root, [1.1, R.ceiling - 0.015, 1.2], [0, 0, 0], { cast: false });

  // ---------------------------------------------------------------- the rug under the table
  {
    const Ru = DRESSING.rug;
    const g = new THREE.CircleGeometry(1, 96);
    const rm = kit.add(g, V({ color: 0xffffff, map: rug(), rough: 0.95, sheen: 0.5, sheenRough: 0.7, coat: 0, wrap: 0.3, speckle: 0.05, envI: 0.12 }), root, [Ru.cx, 0.006, Ru.cz], [-Math.PI / 2, 0, 0], { cast: false });
    rm.scale.set(Ru.rx, Ru.rz, 1);
    const rim = kit.add(new THREE.TorusGeometry(1, 0.008, 8, 128), V({ color: 0x8a4a32, rough: 0.9, sheen: 0.4 }), root, [Ru.cx, 0.006, Ru.cz], [Math.PI / 2, 0, 0], { cast: false });
    rim.scale.set(Ru.rx, Ru.rz, 0.7);
  }

  // ---------------------------------------------------------------- the corner plant (left of the window)
  {
    const Pl = DRESSING.plant;
    const potM = V({ color: 0xece6dc, rough: 0.55, coat: 0.2 });
    kit.add(new THREE.CylinderGeometry(0.2, 0.16, 0.42, 48), potM, root, [Pl.x, 0.21, Pl.z]);
    // the soil's top 6 mm over the pot's lid: level with it (both at 0.42), the two fought for every pixel, and the fight
    // drew wedges that turned with the camera, a fan spinning in the pot (the user, 19 at 50-57 s)
    kit.add(new THREE.CylinderGeometry(0.185, 0.185, 0.02, 40), V({ color: 0x3a2a1e, rough: 0.95 }), root, [Pl.x, 0.416, Pl.z], [0, 0, 0], { cast: false });
    const bigLeaf = V({ color: PAL.leaf, rough: 0.5, sheen: 0.35, coat: 0.2, wrap: 0.35, sss: [0.45, 0.8, 0.35] });
    const stemM = V({ color: 0x5a7a40, rough: 0.6 });
    const pr = rng(5);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4 + 0.3;
      const hgt = 0.6 + pr() * (Pl.h - 0.85);
      const lean = 0.18 + pr() * 0.3;
      const base = new THREE.Vector3(Pl.x, 0.42, Pl.z);
      const tip = new THREE.Vector3(Pl.x + Math.cos(a) * lean, 0.42 + hgt, Pl.z + Math.abs(Math.sin(a)) * lean * 0.9);
      kit.rod(stemM, root, base, tip, 0.008, 0.006, 8);
      const leaf = kit.add(new THREE.SphereGeometry(0.15, 32, 20), bigLeaf, root, [tip.x, tip.y, tip.z]);
      leaf.scale.set(1, 0.1, 0.66);
      leaf.rotation.set(0.5 * Math.sin(a), -a, 0.6 * Math.cos(a), 'YXZ');
    }
  }

  // ---------------------------------------------------------------- the wall clock (live hands)
  const clock = (() => {
    const C = DRESSING.clock;
    const g = new THREE.Group();
    g.position.set(...C.pos);
    g.rotation.y = C.facing;
    root.add(g);
    kit.add(new THREE.CylinderGeometry(C.r, C.r, 0.035, 64), V({ color: PAL.ink, rough: 0.4, coat: 0.4 }), g, [0, 0, 0.0175], [Math.PI / 2, 0, 0]);
    kit.add(new THREE.CircleGeometry(C.r * 0.9, 64), V({ color: 0xffffff, map: clockFace(), rough: 0.5, coat: 0.4, speckle: 0 }), g, [0, 0, 0.036], [0, 0, 0], { cast: false });
    const handM = V({ color: PAL.ink, rough: 0.4, coat: 0.3 });
    const hour = new THREE.Group();
    const minute = new THREE.Group();
    hour.position.z = 0.04;
    minute.position.z = 0.044;
    g.add(hour, minute);
    kit.add(kit.RB(0.014, C.r * 0.55, 0.004, 0.003), handM, hour, [0, C.r * 0.22, 0], [0, 0, 0], { cast: false });
    kit.add(kit.RB(0.009, C.r * 0.8, 0.004, 0.002), handM, minute, [0, C.r * 0.34, 0], [0, 0, 0], { cast: false });
    kit.add(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 20), V({ color: 0xe0563a, rough: 0.4 }), g, [0, 0, 0.048], [Math.PI / 2, 0, 0], { cast: false });
    return { hour, minute };
  })();

  // ---------------------------------------------------------------- the left wall: open shelves, and the light switches
  let lampRocker = new THREE.Group();
  {
    const Ls = DRESSING.leftShelf;
    const oakS = V({ color: 0xb98d63, rough: 0.5, coat: 0.3, envI: 0.3 });
    const x0 = Ls.x, x1 = Ls.x + Ls.depth;
    const r = rng(29);
    for (const [k, y] of Ls.ys.entries()) {
      kit.span(oakS, root, x0, x1, y - 0.03, y, Ls.z0, Ls.z1, 0.008);
      for (const z of [Ls.z0 + 0.1, Ls.z1 - 0.1]) kit.span(steel, root, x0, x0 + 0.16, y - 0.07, y - 0.03, z - 0.008, z + 0.008, 0.003);
      // a run of books, leaning ones, a plant, an object
      const run = 0.3 + r() * 0.2;
      const z0 = k ? Ls.z0 + 0.05 : Ls.z1 - 0.05 - run;
      kit.span(V({ color: 0xffffff, map: spines(60 + k), rough: 0.7, coat: 0.1 }), root, x0 + 0.02, x1 - 0.03, y, y + 0.2 + r() * 0.04, z0, z0 + run, 0.003);
      const lean = kit.add(kit.RB(0.16, 0.22, 0.03, 0.004), V({ color: k ? 0xe0a43a : 0x2f5a6e, rough: 0.6 }), root, [x0 + 0.1, y + 0.105, k ? z0 + run + 0.04 : z0 - 0.04], [0, 0, 0]);
      lean.rotation.x = k ? -0.25 : 0.25;
      const pz = k ? Ls.z1 - 0.2 : Ls.z0 + 0.18;
      kit.add(new THREE.CylinderGeometry(0.055, 0.045, 0.1, 24), terra, root, [x0 + 0.11, y + 0.05, pz]);
      for (let i = 0; i < 7; i++) {
        const l = kit.add(new THREE.SphereGeometry(0.03, 16, 12), leafM, root, [x0 + 0.11 + Math.sin(i * 1.9) * 0.03, y + 0.1 - (k ? i * 0.04 : -i * 0.012), pz + Math.cos(i * 2.3) * 0.04]);
        l.scale.set(1, 0.4, 0.7);
        l.rotation.set(i, i * 0.7, 0);
      }
    }
    // a little radio on the lower shelf, a framed photo on the upper
    const y0 = Ls.ys[0];
    kit.add(kit.RB(0.12, 0.13, 0.22, 0.03), V({ color: 0xe8d8c0, rough: 0.5, coat: 0.3 }), root, [x0 + 0.08, y0 + 0.065, (Ls.z0 + Ls.z1) / 2]);
    kit.add(new THREE.CircleGeometry(0.035, 24), V({ color: 0x8a6a4a, rough: 0.8 }), root, [x0 + 0.141, y0 + 0.065, (Ls.z0 + Ls.z1) / 2 - 0.05], [0, Math.PI / 2, 0], { cast: false });
    const y1 = Ls.ys[1];
    kit.add(kit.RB(0.02, 0.17, 0.13, 0.004), V({ color: PAL.ink, rough: 0.4, coat: 0.3 }), root, [x0 + 0.06, y1 + 0.085, (Ls.z0 + Ls.z1) / 2 + 0.05], [0, 0, -0.12]);
    kit.add(new THREE.PlaneGeometry(0.11, 0.15), V({ color: 0xffffff, map: print(44, ['#8fc3e8', '#e8d4a8', '#3f8fb8', '#5a3a2a']), rough: 0.4, coat: 0.5 }), root, [x0 + 0.072, y1 + 0.085, (Ls.z0 + Ls.z1) / 2 + 0.05], [0, Math.PI / 2, -0.12], { cast: false });
    // a big framed print above the shelves
    kit.add(kit.RB(0.025, 0.62, 0.86, 0.006), V({ color: 0xb98d63, rough: 0.45, coat: 0.3 }), root, [R.left + 0.0125, 2.12, (Ls.z0 + Ls.z1) / 2]);
    kit.add(new THREE.PlaneGeometry(0.8, 0.56), V({ color: 0xffffff, map: print(71, ['#efe6d6', '#2f5a6e', '#e0a43a', '#d0674c', '#3a8f5a']), rough: 0.85, coat: 0 }), root, [R.left + 0.026, 2.12, (Ls.z0 + Ls.z1) / 2], [0, Math.PI / 2, 0], { cast: false });
    // light switches: a plate with a rocker (the hall one's rocker tips with the lamp: set.ts LAMP_ROCKER)
    for (const [i, p] of DRESSING.switches.entries()) {
      const out = i ? -1 : 1;
      kit.add(kit.RB(0.012, 0.086, 0.086, 0.01), V({ color: 0xf1ede6, rough: 0.4, coat: 0.4 }), root, p);
      // the rocker's recess, then the rocker on its own pivot
      kit.add(kit.RB(0.004, 0.056, 0.032, 0.004), V({ color: 0xcfc8bd, rough: 0.5 }), root, [p[0] + out * 0.0055, p[1], p[2]], [0, 0, 0], { cast: false });
      const rk = new THREE.Group();
      rk.position.set(p[0] + out * 0.008, p[1], p[2]);
      root.add(rk);
      kit.add(kit.RB(0.008, 0.05, 0.026, 0.004), V({ color: 0xfaf7f2, rough: 0.35, coat: 0.5 }), rk, [out * 0.002, 0, 0]);
      if (i === 0) lampRocker = rk;
    }
  }

  // ---------------------------------------------------------------- the wall sconce by the front door (warms Felix's background)
  // the entry light: a flush ceiling fixture just inside the front door (a brass rim, a frosted dome), warm with the lamp
  const entryGlow = glowMat(0xffd9a8, 1.6);
  {
    const brassE = V({ color: 0xc89b4a, rough: 0.3, metal: 0.7, coat: 0.5, envI: 0.6 });
    const [ex, ey, ez] = ENTRY_LIGHT;
    kit.add(new THREE.CylinderGeometry(0.14, 0.15, 0.025, 40), brassE, root, [ex, R.ceiling - 0.0125, ez], [0, 0, 0], { cast: false });
    kit.add(new THREE.SphereGeometry(0.12, 40, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), entryGlow, root, [ex, R.ceiling - 0.024, ez], [0, 0, 0], { cast: false, receive: false });
    void ey;
  }
  const sconce = glowMat(0xffd9a8, 2.4);
  const pools: THREE.MeshBasicMaterial[] = [];
  {
    const Sc = DRESSING.sconce;
    const sx = R.right, sy = Sc.y, sz = Sc.z;
    kit.add(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 28), brass, root, [sx - 0.006, sy, sz], [0, 0, Math.PI / 2]);
    kit.rod(brass, root, new THREE.Vector3(sx - 0.01, sy, sz), new THREE.Vector3(sx - 0.13, sy + 0.04, sz), 0.006, 0.006, 10);
    // an opal glass globe
    kit.add(new THREE.SphereGeometry(0.065, 32, 24), sconce, root, [sx - 0.15, sy + 0.02, sz], [0, 0, 0], { cast: false, receive: false });
    const pool = glowPool(0xffb070, 2.2, 2.0);
    pool.position.set(sx - 0.004, sy - 0.15, sz - 0.15);
    pool.rotation.y = -Math.PI / 2;
    root.add(pool);
    pools.push(pool.material as THREE.MeshBasicMaterial);
  }

  // ---------------------------------------------------------------- coat hooks and the shoe bench (by the front door)
  let juneCoat: THREE.Object3D = new THREE.Group();
  let backpack: THREE.Object3D = new THREE.Group();
  {
    const Hk = DRESSING.hooks;
    const oakM = V({ color: 0xb98d63, rough: 0.5, coat: 0.3 });
    kit.span(oakM, root, Hk.x - 0.03, Hk.x, Hk.y - 0.05, Hk.y + 0.05, Hk.z0, Hk.z1, 0.01);
    const n = 5;
    const pegZ = (i: number) => Hk.z0 + 0.08 + (i * (Hk.z1 - Hk.z0 - 0.16)) / (n - 1);
    for (let i = 0; i < n; i++) kit.add(new THREE.CylinderGeometry(0.014, 0.012, 0.07, 16), oakM, root, [Hk.x - 0.06, Hk.y, pegZ(i)], [0, 0, Math.PI / 2 - 0.25]);
    const hang = (i: number, o: THREE.Object3D) => {
      o.position.set(Hk.x - 0.075, Hk.y, pegZ(i));
      o.rotation.set(0, -Math.PI / 2, 0.03);
      root.add(o);
      return o;
    };
    const btn = V({ color: 0x3a2a1e, rough: 0.4, coat: 0.5 });
    hang(0, coat(kit, V({ color: 0x5a6a3e, rough: 0.8, sheen: 0.4, coat: 0, wrap: 0.3, medium: 'twill' }), 0.88, 0.42, { trim: V({ color: 0x45532f, rough: 0.8, sheen: 0.3 }), buttons: btn }));
    juneCoat = hang(1, coat(kit, V({ color: 0xc49a6c, rough: 0.85, sheen: 0.5, coat: 0, wrap: 0.3, medium: 'twill' }), 0.96, 0.4, { trim: V({ color: 0x9a7048, rough: 0.8, sheen: 0.4 }), buttons: btn }));
    hang(2, coat(kit, V({ color: 0xf2c230, rough: 0.35, sheen: 0.1, coat: 0.6, coatRough: 0.2, wrap: 0.2 }), 0.58, 0.32, { hood: true, trim: V({ color: 0xd9a820, rough: 0.4, coat: 0.5 }), buttons: V({ color: 0x2f6fd8, rough: 0.4, coat: 0.5 }) }));
    // Ada's backpack (teal, with a star keyring)
    const bp = new THREE.Group();
    bp.position.set(Hk.x - 0.12, Hk.y - 0.22, pegZ(3));
    root.add(bp);
    const bpM = V({ color: 0x3a8f9a, rough: 0.6, sheen: 0.3, coat: 0.2 });
    kit.add(kit.RB(0.14, 0.32, 0.27, 0.06, 4), bpM, bp, [0, 0, 0]);
    kit.add(kit.RB(0.05, 0.13, 0.22, 0.03, 3), V({ color: 0xe8792f, rough: 0.6, sheen: 0.3 }), bp, [-0.08, -0.06, 0]);
    kit.add(new THREE.TorusGeometry(0.06, 0.012, 8, 20, Math.PI), bpM, bp, [0.03, 0.17, 0], [0, Math.PI / 2, 0]);
    backpack = bp;
    // a striped scarf on the last peg
    {
      const sc = new THREE.Group();
      const scM = V({ color: 0xd0674c, rough: 0.9, sheen: 0.5, medium: 'knit' });
      for (const s of [-1, 1]) kit.add(kit.RB(0.13, 0.62, 0.035, 0.016), scM, sc, [s * 0.035, -0.33, 0.04 + s * 0.012], [0, 0, s * 0.05]);
      kit.add(new THREE.TorusGeometry(0.04, 0.02, 8, 16, Math.PI), scM, sc, [0, -0.02, 0.04], [0, 0, Math.PI]);
      hang(4, sc);
    }
    // the bench
    const B = DRESSING.bench;
    kit.span(oakM, root, B.x0, B.x1 - 0.01, B.h - 0.04, B.h, B.z0, B.z1, 0.012);
    for (const z of [B.z0 + 0.04, B.z1 - 0.04]) kit.span(steel, root, B.x0 + 0.03, B.x1 - 0.04, 0, B.h - 0.04, z - 0.012, z + 0.012, 0.006);
    kit.span(oakM, root, B.x0 + 0.02, B.x1 - 0.03, 0.14, 0.16, B.z0 + 0.03, B.z1 - 0.03, 0.006);
    // shoes: Felix's trainers, Ada's yellow wellies, June's boots
    const shoe = (x: number, z: number, len: number, h: number, col: number, yaw: number) => {
      const s = kit.add(kit.RB(len, h, len * 0.4, Math.min(h, len * 0.2) * 0.45, 3), V({ color: col, rough: 0.6, sheen: 0.2, coat: 0.2 }), root, [x, h / 2, z], [0, yaw, 0]);
      return s;
    };
    shoe(B.x0 + 0.17, B.z0 + 0.2, 0.28, 0.1, 0xece6dc, Math.PI / 2 + 0.1);
    shoe(B.x0 + 0.17, B.z0 + 0.32, 0.28, 0.1, 0xece6dc, Math.PI / 2 - 0.05);
    shoe(B.x0 + 0.2, B.z0 + 0.55, 0.2, 0.2, 0xf2c230, Math.PI / 2);
    shoe(B.x0 + 0.2, B.z0 + 0.64, 0.2, 0.2, 0xf2c230, Math.PI / 2 + 0.15);
    shoe(B.x0 + 0.17, B.z1 - 0.12, 0.26, 0.24, 0x5a3a2a, Math.PI / 2);
  }

  // ---------------------------------------------------------------- the camera-side wall: sideboard, lamp, art, bookcase
  const sideLamp = glowMat(0xffd9a8, 2.2, { side: THREE.BackSide });
  const sideLampPos = new THREE.Vector3();
  {
    const Sb = DRESSING.sideboard;
    const oakM = V({ color: 0xb98d63, rough: 0.5, coat: 0.3, envI: 0.3 });
    const inkM = V({ color: 0x2f4f5a, rough: 0.55, coat: 0.3, sheen: 0.2 });
    kit.span(oakM, frontWall, Sb.x0, Sb.x1, Sb.h - 0.03, Sb.h, Sb.z0, Sb.z1, 0.012);
    kit.span(inkM, frontWall, Sb.x0 + 0.02, Sb.x1 - 0.02, 0.16, Sb.h - 0.03, Sb.z0 + 0.02, Sb.z1 - 0.01, 0.008);
    const nDoors = 3;
    const dw = (Sb.x1 - Sb.x0 - 0.04) / nDoors;
    for (let i = 0; i < nDoors; i++) {
      const x0 = Sb.x0 + 0.02 + i * dw;
      kit.span(inkM, frontWall, x0 + 0.006, x0 + dw - 0.006, 0.17, Sb.h - 0.04, Sb.z0 + 0.008, Sb.z0 + 0.025, 0.006);
      kit.add(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 16), brass, frontWall, [x0 + dw / 2, Sb.h - 0.12, Sb.z0 + 0.0], [Math.PI / 2, 0, 0]);
    }
    for (const x of [Sb.x0 + 0.06, Sb.x1 - 0.06]) for (const z of [Sb.z0 + 0.06, Sb.z1 - 0.06]) kit.add(new THREE.CylinderGeometry(0.014, 0.01, 0.16, 12), oakM, frontWall, [x, 0.08, z]);
    // the lamp on it: a ceramic base and a linen drum shade (a practical: on with the room lights)
    const lx = Sb.x0 + 0.3, lz = (Sb.z0 + Sb.z1) / 2;
    kit.add(new THREE.SphereGeometry(0.1, 32, 24), V({ color: 0xd0674c, rough: 0.35, coat: 0.6 }), frontWall, [lx, Sb.h + 0.1, lz]);
    kit.add(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 8), brass, frontWall, [lx, Sb.h + 0.25, lz]);
    const shade = new THREE.CylinderGeometry(0.13, 0.17, 0.2, 48, 1, true);
    kit.add(shade, V({ color: 0xf1e6d0, rough: 0.9, sheen: 0.3, coat: 0, wrap: 0.6, sss: [1, 0.85, 0.6], side: THREE.DoubleSide }), frontWall, [lx, Sb.h + 0.38, lz], [0, 0, 0], { cast: false });
    kit.add(new THREE.CylinderGeometry(0.128, 0.168, 0.196, 48, 1, true), sideLamp, frontWall, [lx, Sb.h + 0.38, lz], [0, 0, 0], { cast: false, receive: false });
    sideLampPos.set(lx, Sb.h + 0.36, lz);
    const sp = glowPool(0xffb070, 1.5, 1.2);
    sp.position.set(lx, Sb.h + 0.42, R.front - 0.004);
    sp.rotation.y = Math.PI;
    frontWall.add(sp);
    pools.push(sp.material as THREE.MeshBasicMaterial);
    const sp2 = glowPool(0xffb070, 0.9, 0.5);
    sp2.position.set(lx, Sb.h + 0.004, lz);
    sp2.rotation.x = -Math.PI / 2;
    frontWall.add(sp2);
    pools.push(sp2.material as THREE.MeshBasicMaterial);
    // books lying and standing, a speaker, a bowl
    const bookM = V({ color: 0xffffff, map: spines(9), rough: 0.7, coat: 0.1 });
    kit.span(bookM, frontWall, Sb.x0 + 0.62, Sb.x0 + 0.98, Sb.h, Sb.h + 0.2, Sb.z0 + 0.08, Sb.z1 - 0.08, 0.004);
    kit.span(V({ color: 0x2f5a6e, rough: 0.6 }), frontWall, Sb.x0 + 1.15, Sb.x0 + 1.45, Sb.h, Sb.h + 0.04, Sb.z0 + 0.1, Sb.z1 - 0.12, 0.006);
    kit.span(V({ color: 0xe0a43a, rough: 0.6 }), frontWall, Sb.x0 + 1.17, Sb.x0 + 1.42, Sb.h + 0.04, Sb.h + 0.075, Sb.z0 + 0.12, Sb.z1 - 0.13, 0.006);
    kit.add(kit.RB(0.16, 0.24, 0.14, 0.03), V({ color: 0x2a2d33, rough: 0.7, sheen: 0.3 }), frontWall, [Sb.x1 - 0.25, Sb.h + 0.12, lz]);
    kit.add(new THREE.SphereGeometry(0.11, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), V({ color: 0xece6dc, rough: 0.4, coat: 0.5, side: THREE.DoubleSide }), frontWall, [Sb.x0 + 1.75, Sb.h + 0.11, lz]);
    // the art above it
    for (const [i, a] of DRESSING.art.entries()) {
      kit.add(kit.RB(a.w, a.h, 0.025, 0.006), V({ color: i ? 0xb98d63 : PAL.ink, rough: 0.4, coat: 0.3 }), frontWall, [a.x, a.y, a.z - 0.012]);
      kit.add(new THREE.PlaneGeometry(a.w - 0.06, a.h - 0.06), V({ color: 0xffffff, map: print(20 + i * 7, i ? ['#efe6d6', '#e0a43a', '#2f5a6e', '#d0674c'] : ['#2f5a6e', '#e8c48a', '#d0674c', '#f4efe6', '#3a8f5a']), rough: 0.85, coat: 0 }), frontWall, [a.x, a.y, a.z - 0.026], [0, Math.PI, 0], { cast: false });
    }
    // Ada's crayon drawing, taped up
    kit.add(new THREE.PlaneGeometry(0.4, 0.3), V({ color: 0xffffff, map: crayon(), rough: 0.9, coat: 0 }), frontWall, [0.62, 1.32, R.front - 0.004], [0, Math.PI, 0.05], { cast: false });
    // the bookcase
    const Bc = DRESSING.bookcase;
    const bcM = V({ color: 0xece6dc, rough: 0.55, coat: 0.25 });
    kit.span(bcM, frontWall, Bc.x0, Bc.x0 + 0.03, 0, Bc.h, Bc.z0, Bc.z1, 0.006);
    kit.span(bcM, frontWall, Bc.x1 - 0.03, Bc.x1, 0, Bc.h, Bc.z0, Bc.z1, 0.006);
    kit.span(bcM, frontWall, Bc.x0, Bc.x1, Bc.h - 0.03, Bc.h, Bc.z0, Bc.z1, 0.006);
    kit.span(bcM, frontWall, Bc.x0 + 0.03, Bc.x1 - 0.03, 0.02, 0.06, Bc.z0, Bc.z1, 0.004);
    const r = rng(17);
    for (let s = 0; s < 4; s++) {
      const y = 0.06 + s * 0.47;
      kit.span(bcM, frontWall, Bc.x0 + 0.03, Bc.x1 - 0.03, y, y + 0.025, Bc.z0, Bc.z1, 0.004);
      // books: a run of spines, a gap, an object
      const run = 0.4 + r() * 0.35;
      const bh = 0.24 + r() * 0.06;
      const bk = kit.span(V({ color: 0xffffff, map: spines(30 + s), rough: 0.7, coat: 0.1 }), frontWall, Bc.x0 + 0.04, Bc.x0 + 0.04 + run, y + 0.025, y + 0.025 + bh, Bc.z0 + 0.03, Bc.z1 - 0.02, 0.003);
      void bk;
      const ox = Bc.x0 + 0.1 + run + r() * 0.15;
      if (s % 2) kit.add(new THREE.CylinderGeometry(0.05, 0.04, 0.14, 24), V({ color: [0xd0674c, 0x2f5a6e][s % 2], rough: 0.4, coat: 0.5 }), frontWall, [Math.min(ox, Bc.x1 - 0.1), y + 0.095, (Bc.z0 + Bc.z1) / 2]);
      else kit.add(new THREE.SphereGeometry(0.06, 24, 16), V({ color: 0xe0a43a, rough: 0.5, coat: 0.3 }), frontWall, [Math.min(ox, Bc.x1 - 0.1), y + 0.085, (Bc.z0 + Bc.z1) / 2]);
    }
  }

  return { root, frontWall, doorPivot, sashPivot, closerArm, glass, landingLamp, doorLeak, nightGlow, shadeIn, bulb, bulbPos, sideLamp, sideLampPos, sconce, entryGlow, pools, hallPools, clock, juneCoat, backpack, pull, lampRocker };
}

/** a soft fan of light for the floor under the door (grayscale: alphaMap reads the green channel) */
function leakAlpha() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 128, 256);
  for (let x = 0; x < 128; x++) {
    const fall = Math.pow(1 - x / 128, 2.4);
    const gr = g.createLinearGradient(0, 0, 0, 256);
    const k = Math.round(255 * fall);
    gr.addColorStop(0, 'rgb(0,0,0)');
    gr.addColorStop(0.12, `rgb(${k},${k},${k})`);
    gr.addColorStop(0.88, `rgb(${k},${k},${k})`);
    gr.addColorStop(1, 'rgb(0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x, 0, 1, 256);
  }
  return new THREE.CanvasTexture(c);
}

/** Ada's height marks: pencil ticks with ages, on a transparent strip (0.06 × 1.3 m, bottom at 0.1 m) */
function heightChart() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 1386;
  const g = c.getContext('2d')!;
  g.strokeStyle = 'rgba(40,40,50,0.8)';
  g.fillStyle = 'rgba(40,40,50,0.85)';
  g.lineWidth = 3;
  g.font = '600 14px "Inter Tight", Arial, sans-serif';
  // heights (m) at ages 4..9
  const marks: [number, string][] = [
    [1.02, '4'],
    [1.09, '5'],
    [1.16, '6'],
    [1.22, '7'],
    [1.28, '8'],
    [1.34, '9'],
  ];
  for (const [h, age] of marks) {
    // the strip spans y 0.1..1.4 → canvas 1386 px = 1.3 m
    const y = 1386 - ((h - 0.1) / 1.3) * 1386;
    g.beginPath();
    g.moveTo(4, y);
    g.lineTo(38, y);
    g.stroke();
    g.fillText(age, 42, y + 5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
