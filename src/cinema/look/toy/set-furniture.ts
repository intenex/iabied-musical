import * as THREE from 'three';
import { CHAIR, SEATS, SEAT_Y, TABLE } from './set-layout.ts';
import type { SetKit } from './set-kit.ts';
import { oak } from './set-tex.ts';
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

export function buildFurniture(kit: SetKit): FurnitureParts {
  const root = new THREE.Group();
  root.name = 'furniture';
  const V = kit.V.bind(kit);
  const T = TABLE;

  // ---------------------------------------------------------------- the table
  const oakTex = oak(19, '#c9a27a', '#7a5434', 5, 1024, 512);
  oakTex.wrapS = oakTex.wrapT = THREE.RepeatWrapping;
  // ExtrudeGeometry caps use the shape's coordinates (metres) as UVs: map 1.2 m × 0.6 m per tile
  oakTex.repeat.set(1 / 1.2, 1 / 0.6);
  oakTex.offset.set(0.5, 0.5);
  const oakM = V({ color: 0xffffff, map: oakTex, rough: 0.48, sheen: 0.1, coat: 0.4, coatRough: 0.26, wrap: 0.15, speckle: 0.01, envI: 0.35 });
  const legM = V({ color: 0xb98d63, rough: 0.5, sheen: 0.1, coat: 0.35, coatRough: 0.3, wrap: 0.15 });
  const bev = 0.009;
  const topG = new THREE.ExtrudeGeometry(roundedRect(T.w - bev * 2, T.d - bev * 2, T.radius), { depth: T.thick - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 4, curveSegments: 10 });
  topG.rotateX(-Math.PI / 2);
  topG.translate(T.cx, T.top - T.thick + bev, T.cz);
  kit.add(topG, oakM, root);
  // apron
  const ap = 0.07;
  const ai = 0.06;
  kit.span(legM, root, T.rect[0] + ai, T.rect[2] - ai, T.top - T.thick - ap, T.top - T.thick, T.rect[1] + ai, T.rect[1] + ai + 0.022, 0.006);
  kit.span(legM, root, T.rect[0] + ai, T.rect[2] - ai, T.top - T.thick - ap, T.top - T.thick, T.rect[3] - ai - 0.022, T.rect[3] - ai, 0.006);
  kit.span(legM, root, T.rect[0] + ai, T.rect[0] + ai + 0.022, T.top - T.thick - ap, T.top - T.thick, T.rect[1] + ai, T.rect[3] - ai, 0.006);
  kit.span(legM, root, T.rect[2] - ai - 0.022, T.rect[2] - ai, T.top - T.thick - ap, T.top - T.thick, T.rect[1] + ai, T.rect[3] - ai, 0.006);
  // tapered, slightly splayed legs
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const topP = new THREE.Vector3(sx * (T.w / 2 - T.legInset), T.top - T.thick, sz * (T.d / 2 - T.legInset));
      const foot = topP.clone().add(new THREE.Vector3(sx * 0.03, 0, sz * 0.025));
      foot.y = 0;
      kit.rod(legM, root, foot, topP, 0.017, 0.026, 20);
      // a felt foot
      kit.add(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 16), V({ color: 0x3a3430, rough: 0.9 }), root, [foot.x, 0.003, foot.z]);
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
