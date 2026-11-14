import * as THREE from 'three';
import { CHAIR, SEATS, SEAT_Y, TABLE } from './set-layout.ts';
import type { SetKit } from './set-kit.ts';
import { woodBoards } from './set-tex.ts';
import { PAL } from './set-room.ts';

/**
 * THE TABLE AND THE TWO CHAIRS. The oak table: a rounded-rectangle top with a
 * soft bevel on an apron and four tapered legs. The chairs: moulded mustard
 * shells (a seat and a curved backrest) on black steel legs with a footrest
 * rung, placed and turned by SEATS; each is a group the set slides back along
 * its facing when someone stands up (chairSlide).
 */

export interface FurnitureParts {
  root: THREE.Group;
  chairs: Record<'chair-june' | 'chair-felix', THREE.Group>;
}

function roundedRect(w: number, d: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r);
  s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d);
  s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * the table top's wood (r3:set): one tile of boards (m: along the grain, across), the wood's colour (sRGB), the rings'
 * darkness, the satin finish (roughness, clear coat) and the grain's relief (bump; 0 turns it off)
 */
export const TABLE_WOOD = { tile: [1.2, 0.84] as [number, number], base: [190, 142, 96] as [number, number, number], figure: 0.2, rough: 0.52, coat: 0.38, bump: 0.6 };

const TABLE_FLAT = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toytable') : null;
/** the table's under-structure (shared with the interaction QA, qa.ts): apron height, inset from the edge, thickness */
export const APRON = { h: 0.045, inset: 0.035, thick: 0.022 };
/** the legs: inset of their tops from the corners, splay at the foot, radii */
export const LEGS = { inset: TABLE.legInset, splay: 0.018, rFoot: 0.017, rTop: 0.026 };

/** the two aprons, as boxes [x0..x1, y0..y1, z0..z1] */
export function tableAprons() {
  const T = TABLE;
  const y1 = T.top - T.thick, y0 = y1 - APRON.h, i = APRON.inset;
  return [-1, 1].map((sz) => {
    const zEdge = sz < 0 ? T.rect[1] + i : T.rect[3] - i;
    return { x0: T.rect[0] + LEGS.inset, x1: T.rect[2] - LEGS.inset, y0, y1, z0: sz < 0 ? zEdge : zEdge - APRON.thick, z1: sz < 0 ? zEdge + APRON.thick : zEdge };
  });
}
/** the four legs: foot (on the floor) and top (under the top), with their radii */
export function tableLegs() {
  const T = TABLE;
  const out: { foot: THREE.Vector3; top: THREE.Vector3; rFoot: number; rTop: number }[] = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const top = new THREE.Vector3(sx * (T.w / 2 - LEGS.inset), T.top - T.thick, sz * (T.d / 2 - LEGS.inset));
      const foot = new THREE.Vector3(top.x + sx * LEGS.splay, 0, top.z + sz * LEGS.splay * 0.8);
      out.push({ foot, top, rFoot: LEGS.rFoot, rTop: LEGS.rTop });
    }
  return out;
}

export function buildFurniture(kit: SetKit): FurnitureParts {
  const root = new THREE.Group();
  root.name = 'furniture';
  const V = kit.V.bind(kit);
  const T = TABLE;

  // ---------------------------------------------------------------- the table
  // (r3:set) the top: seven ash-oak boards with their own tones and growth rings, per pixel (set-tex woodBoards). One tile
  // is larger than the top (1.2 m x 0.84 m), so no board repeats; its data map dips the latewood and the joints a hair
  // and roughens them, so the lamp's pool breaks along the grain instead of lying on a flat card
  const wood = woodBoards({ seed: 19, lengthM: TABLE_WOOD.tile[0], widthM: TABLE_WOOD.tile[1], boards: 7, base: TABLE_WOOD.base, figure: TABLE_WOOD.figure, tone: 0.075 });
  for (const t of [wood.map, wood.data]) {
    // ExtrudeGeometry caps use the shape's coordinates (metres) as UVs
    t.repeat.set(1 / TABLE_WOOD.tile[0], 1 / TABLE_WOOD.tile[1]);
    t.offset.set(0.5, 0.5);
    t.anisotropy = 16;
  }
  const oakM = V({ color: 0xffffff, map: wood.map, rough: TABLE_WOOD.rough, sheen: 0.1, coat: TABLE_WOOD.coat, coatRough: 0.3, wrap: 0.15, speckle: 0.01, envI: 0.4 });
  // (&toytable=flat: the colour map only, no relief or roughness map: look-dev, and the cost A/B)
  if (TABLE_FLAT !== 'flat') {
    oakM.roughnessMap = wood.data;
    if (TABLE_FLAT !== 'nobump') {
      oakM.bumpMap = wood.data;
      oakM.bumpScale = TABLE_WOOD.bump;
    }
  }
  const legM = V({ color: 0xb08256, rough: 0.5, sheen: 0.1, coat: 0.35, coatRough: 0.3, wrap: 0.15 });
  const bev = 0.009;
  const topG = new THREE.ExtrudeGeometry(roundedRect(T.w - bev * 2, T.d - bev * 2, T.radius), { depth: T.thick - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 6, curveSegments: 12 });
  topG.rotateX(-Math.PI / 2);
  topG.translate(T.cx, T.top - T.thick + bev, T.cz);
  kit.add(topG, oakM, root);
  // the aprons: along the long sides only, shallow and near the edge, so seated knees pass under the ends
  for (const a of tableAprons()) kit.span(legM, root, a.x0, a.x1, a.y0, a.y1, a.z0, a.z1, 0.006);
  // tapered, slightly splayed legs, out in the corners (clear of the sitters' thighs)
  for (const l of tableLegs()) {
    kit.rod(legM, root, l.foot, l.top, l.rFoot, l.rTop, 20);
    // a felt foot
    kit.add(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 16), V({ color: 0x3a3430, rough: 0.9 }), root, [l.foot.x, 0.003, l.foot.z]);
  }

  // ---------------------------------------------------------------- the chairs
  const shellM = V({ color: 0xd3a24a, rough: 0.55, sheen: 0.25, coat: 0.3, coatRough: 0.32, wrap: 0.2, envI: 0.3 });
  const legBlack = V({ color: PAL.steel, rough: 0.42, coat: 0.4, coatRough: 0.25 });
  const C = CHAIR;
  const chairs = {} as Record<'chair-june' | 'chair-felix', THREE.Group>;
  for (const id of ['chair-june', 'chair-felix'] as const) {
    const s = SEATS[id];
    const g = new THREE.Group();
    g.name = id;
    g.position.set(s.chair.x, 0, s.chair.z);
    g.rotation.y = s.chair.yaw;
    root.add(g);
    chairs[id] = g;
    // in chair space: +z = the sitter's facing, the seat centred on the origin
    const sy = SEAT_Y;
    // the moulded seat: a soft cushion-edged slab with a gentle dish
    const seatG = kit.RB(C.seatW, C.seatThick, C.seatD, 0.016, 4).clone();
    const sp = seatG.getAttribute('position');
    for (let i = 0; i < sp.count; i++) {
      const x = sp.getX(i), z = sp.getZ(i), y = sp.getY(i);
      // the front edge rolls down (waterfall), the middle dishes a touch
      const front = Math.max(0, z / (C.seatD / 2) - 0.7) / 0.3;
      const dish = (1 - (x / (C.seatW / 2)) ** 2) * (1 - (z / (C.seatD / 2)) ** 2);
      sp.setY(i, y - front * front * 0.014 - (y > 0 ? dish * 0.008 : 0));
    }
    seatG.computeVertexNormals();
    kit.add(seatG, shellM, g, [0, sy - C.seatThick / 2, 0]);
    // the curved backrest: a moulded band (an extruded arc with soft bevels) behind the seat
    {
      const R = 0.36;
      const arc = 1.2;
      const bandH = 0.16;
      const th = 0.014;
      const zc = R - C.seatD / 2 + 0.02;
      const sh = new THREE.Shape();
      const N = 24;
      for (let i = 0; i <= N; i++) {
        const a = Math.PI - arc / 2 + (arc * i) / N;
        const x = R * Math.sin(a), z = zc + R * Math.cos(a);
        if (i === 0) sh.moveTo(x, -z);
        else sh.lineTo(x, -z);
      }
      for (let i = N; i >= 0; i--) {
        const a = Math.PI - arc / 2 + (arc * i) / N;
        const x = (R + th) * Math.sin(a), z = zc + (R + th) * Math.cos(a);
        sh.lineTo(x, -z);
      }
      sh.closePath();
      const bv = 0.005;
      const bg = new THREE.ExtrudeGeometry(sh, { depth: bandH - bv * 2, bevelEnabled: true, bevelSize: bv * 0.9, bevelThickness: bv, bevelSegments: 3, curveSegments: 4 });
      bg.rotateX(-Math.PI / 2);
      const bm = kit.add(bg, shellM, g, [0, C.backTop - bandH + bv, 0]);
      bm.rotation.x = 0.0;
    }
    // legs: the back pair rise to carry the backrest, the front pair straight down; a footrest rung
    for (const sx of [-1, 1]) {
      const fb = new THREE.Vector3(sx * (C.seatW / 2 - 0.035), 0, -C.seatD / 2 + 0.04);
      const fbTop = new THREE.Vector3(sx * (C.seatW / 2 - 0.03), C.backTop - 0.04, -C.seatD / 2 - 0.0);
      kit.rod(legBlack, g, fb, fbTop, 0.0105, 0.0095, 14);
      const ff = new THREE.Vector3(sx * (C.seatW / 2 - 0.035), 0, C.seatD / 2 - 0.045);
      kit.rod(legBlack, g, ff, new THREE.Vector3(ff.x * 0.98, sy - C.seatThick, ff.z - 0.01), 0.0105, 0.0095, 14);
      // side stretcher
      kit.rod(legBlack, g, new THREE.Vector3(sx * (C.seatW / 2 - 0.035), C.rung + 0.04, -C.seatD / 2 + 0.045), new THREE.Vector3(sx * (C.seatW / 2 - 0.035), C.rung + 0.04, C.seatD / 2 - 0.05), 0.007, 0.007, 10);
      // feet caps
      kit.add(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 12), V({ color: 0x3a3430, rough: 0.9 }), g, [fb.x, 0.004, fb.z]);
      kit.add(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 12), V({ color: 0x3a3430, rough: 0.9 }), g, [ff.x, 0.004, ff.z]);
    }
    // the footrest rung between the front legs (a brass touch where feet rest)
    kit.rod(V({ color: PAL.brass, rough: 0.3, metal: 0.85, coat: 0.3, envI: 0.6 }), g, new THREE.Vector3(-(C.seatW / 2 - 0.035), C.rung, C.seatD / 2 - 0.05), new THREE.Vector3(C.seatW / 2 - 0.035, C.rung, C.seatD / 2 - 0.05), 0.008, 0.008, 12);
    // the frame under the seat
    kit.span(legBlack, g, -C.seatW / 2 + 0.03, C.seatW / 2 - 0.03, sy - C.seatThick - 0.02, sy - C.seatThick, -C.seatD / 2 + 0.03, C.seatD / 2 - 0.035, 0.006);
  }
  return { root, chairs };
}
