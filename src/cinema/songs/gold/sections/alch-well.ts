import * as THREE from 'three';
import type { GdBook, GdPage } from '../../../heroes/gd-book.ts';
import { contactShadow } from '../../../heroes/gd-book.ts';
import * as G from '../../../heroes/gd-print.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { h1 } from './d-art.ts';

/**
 * THE WISHING WELL's stone curb (sweep 7 pass 10, lens B; built by alch-wishes.ts › buildWishes). Before, the well was
 * two flat cards (a brick front and the posts behind) with the shaft printed between them: from W1's high wide
 * (144.5-146.3) it read as two loose cards, not a well. Now the curb is a round wall of dressed stone, engraved like the
 * film's other 3D parts (the chest, the balance): CURB.courses courses of CURB.blocks blocks each, staggered, with
 * mortar gaps, a coping ring on top and a pasted plaque on its face. It stands up as a pop-up box does, a parallelogram
 * fold: lying flat its top slides toward the reader (away from the posts' fold behind it, so the two never cross), and
 * it rises with the page. The slips drop inside its ring (CURB.rIn clears their widest settle by ~0.4 cm).
 */
export const CURB = {
  /** inner radius, wall thickness (cm) */
  rIn: 4.45,
  wall: 0.72,
  /** the courses: how many, each one's height, blocks round each course, the mortar gap (cm) */
  courses: 4,
  courseH: 0.74,
  blocks: 15,
  gap: 0.05,
  /** the coping ring on top: its height and how far it overhangs the wall each side (cm); its stones */
  coping: { h: 0.34, over: 0.14, stones: 11 },
  /** the colourist's stone wash */
  wash: '#9C8E74',
  washK: 0.6,
  /** the pasted plaque on the curb's face (cm: width, height, its centre's height) */
  plaque: { w: 3.1, h: 0.9, y: 1.5 },
};
export const CURB_OUT = CURB.rIn + CURB.wall;
export const CURB_H = CURB.courses * CURB.courseH + CURB.coping.h;

/** one dressed stone: an annular sector (radii r0..r1, angles a0..a1, standing-frame angle: x = r cos a, z = -r sin a)
 *  from y0 to y0 + h, its edges chamfered by b */
function stone(r0: number, r1: number, a0: number, a1: number, y0: number, h: number, b: number) {
  const n = Math.max(3, Math.ceil(((a1 - a0) * r1) / 0.25));
  const s = new THREE.Shape();
  const ri = r0 + b, ro = r1 - b;
  const ai0 = a0 + b / ri, ai1 = a1 - b / ri, ao0 = a0 + b / ro, ao1 = a1 - b / ro;
  for (let i = 0; i <= n; i++) {
    const a = ao0 + ((ao1 - ao0) * i) / n;
    if (i === 0) s.moveTo(ro * Math.cos(a), ro * Math.sin(a));
    else s.lineTo(ro * Math.cos(a), ro * Math.sin(a));
  }
  for (let i = n; i >= 0; i--) {
    const a = ai0 + ((ai1 - ai0) * i) / n;
    s.lineTo(ri * Math.cos(a), ri * Math.sin(a));
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 1 });
  geo.translate(0, 0, b);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y0, 0);
  return geo;
}

export class WellCurb {
  /** the standing frame (x right, y up, z toward the reader, cm) */
  readonly group = new THREE.Group();
  private collapse = new THREE.Group();
  private shadow: THREE.Mesh;
  constructor(book: GdBook, page: GdPage, x: number, y: number, plaqueText: string) {
    const mount = page.mount(x, y, 0);
    this.shadow = contactShadow(2 * CURB_OUT + 1.2, 2 * CURB_OUT + 1.2, true, 0.45);
    mount.add(this.shadow);
    this.collapse.matrixAutoUpdate = false;
    this.collapse.add(this.group);
    const stand = new THREE.Group();
    stand.rotation.x = Math.PI / 2;
    stand.add(this.collapse);
    mount.add(stand);
    const { rIn, wall, courses, courseH, blocks, gap, coping } = CURB;
    const stones = new THREE.Group();
    this.group.add(stones);
    const step = (Math.PI * 2) / blocks;
    for (let k = 0; k < courses; k++) {
      const off = (k % 2 ? 0.5 : 0) * step + 0.13;
      for (let j = 0; j < blocks; j++) {
        // each block a hair proud or shy of the course and a little long or short (laid by hand)
        const jr = (h1(k * 31 + j * 7.3) - 0.5) * 0.05;
        const jl = (h1(k * 17 + j * 3.1 + 5) - 0.5) * 0.18;
        const a0 = off + j * step + gap / (2 * rIn) + (j ? jl * step * 0.5 : 0);
        const a1 = off + (j + 1) * step - gap / (2 * rIn) + (j < blocks - 1 ? (h1(k * 17 + (j + 1) * 3.1 + 5) - 0.5) * 0.18 * step * 0.5 : 0);
        const hh = courseH - gap + (h1(k * 5.7 + j * 1.9) - 0.5) * 0.04;
        stones.add(new THREE.Mesh(stone(rIn + jr, rIn + wall + jr, a0, a1, k * courseH + gap / 2, hh, 0.035)));
      }
    }
    const cs = (Math.PI * 2) / coping.stones;
    for (let j = 0; j < coping.stones; j++) {
      const a0 = j * cs + 0.4 + gap / (2 * rIn), a1 = (j + 1) * cs + 0.4 - gap / (2 * rIn);
      stones.add(new THREE.Mesh(stone(rIn - coping.over, rIn + wall + coping.over, a0, a1, courses * courseH + 0.01, coping.h, 0.05)));
    }
    book.engrave(stones, { lines: 'axis', axis: new THREE.Vector3(0, 1, 0), freq: [10, 34], wash: CURB.wash, washK: CURB.washK, keyline: 0.022 });
    // the pasted plaque: a strip of the book's paper bent round the curb's face
    const P = CURB.plaque, R = CURB_OUT + 0.025;
    const pc = book.piece(P.w, P.h, {
      px: 160,
      draw: (c, S) => {
        c.lineWidth = S.s(0.03);
        c.strokeRect(S.x(-P.w / 2 + 0.07), S.y(P.h / 2 - 0.07), S.s(P.w - 0.14), S.s(P.h - 0.14));
        c.lineWidth = S.s(0.012);
        c.strokeRect(S.x(-P.w / 2 + 0.13), S.y(P.h / 2 - 0.13), S.s(P.w - 0.26), S.s(P.h - 0.26));
        G.setType(c, S, plaqueText, { x: -P.w / 2 + 0.25, y: P.h / 2 - 0.16, w: P.w - 0.5, h: P.h - 0.32 }, { caps: true, size: 0.5, weight: 720, lines: 1, id: 'gold/alch/well-plaque' });
      },
      paint: (c, S) => G.washPath(c, S, G.rectPts(-P.w / 2, -P.h / 2, P.w / 2, P.h / 2), '#C9B48A', { alpha: 0.5, stray: 0.06, seed: 101 }),
    });
    const L = P.w / R;
    const pg = new THREE.CylinderGeometry(R, R, P.h, 24, 1, true, -L / 2, L);
    const plaque = new THREE.Mesh(pg, pc.front);
    plaque.position.y = P.y;
    plaque.castShadow = plaque.receiveShadow = true;
    this.group.add(plaque);
    book.adopt(plaque);
    this.set(0);
  }
  /** 0 = lying flat (its top slid toward the reader), 1 = standing */
  set(up: number) {
    const u = clamp01(up);
    const psi = (Math.PI / 2) * (1 - u);
    // the parallelogram fold: height y -> y cos(psi), slid toward the reader by y sin(psi)
    this.collapse.matrix.set(1, 0, 0, 0, 0, Math.max(0.004, Math.cos(psi)), 0, 0, 0, Math.sin(psi), 1, 0, 0, 0, 0, 1);
    this.collapse.matrixWorldNeedsUpdate = true;
    this.collapse.visible = u > 0.02;
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.45 * u;
    this.shadow.visible = u > 0.02;
  }
}
