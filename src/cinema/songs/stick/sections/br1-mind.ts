import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { SegBuilder, LatticeLines, dimensionLine } from '../../../heroes/ps-lattice.ts';
import { MIND } from './final-mind.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { PS } from '../palette.ts';

/**
 * BRIDGE 1's lattice pieces (builder E): where the new ship sails and the mind
 * hangs, the COMPUTER cube that rules itself round the mind ("It's trapped
 * inside a box!"), and ruled lattice labels (type in the lattice's own cold
 * light, with a measured underline). Everything in the lattice is ruled
 * (builder B's ps-lattice.ts line primitive).
 */

/**
 * Where the mind hangs: builder D's final-mind.ts MIND (the same place in the
 * final and the outro: far out over the sea where the intro's ship first
 * appeared), so the mind born here is the one on the horizon at the end of the
 * song. Edit it there, never here.
 */
export const MIND_AT = {
  get centre() {
    return MIND.centre;
  },
  get half() {
    return MIND.half;
  },
  get heading() {
    return MIND.heading;
  },
  get scale() {
    return MIND.scale;
  },
  /** the ship's waterline position that puts the brain's centre at MIND.centre (toMind = 1) */
  shipPos(toMind = 1) {
    const p = MIND.shipPos();
    // as a ship it sails on the water; it rises as it folds into the mind
    p.y *= toMind;
    return p;
  },
};

/** the COMPUTER cube round the mind (× the mind's half-length) and its label's size (m): br1 rules it, br2 keeps it */
export const BOX_PAD = new THREE.Vector3(1.25, 0.78, 1.25);
export const BOX_LABEL = { size: 6.4 };

/** the cube round the mind: 12 ruled edges, corner ticks, and a construction diagonal */
export class MindBox {
  readonly lines: LatticeLines;
  readonly group = new THREE.Group();
  constructor(cin: Cinema, centre: THREE.Vector3, half: THREE.Vector3) {
    const b = new SegBuilder();
    const c = (sx: number, sy: number, sz: number) => new THREE.Vector3(centre.x + sx * half.x, centre.y + sy * half.y, centre.z + sz * half.z);
    // the bottom square, the four uprights, the top square: drawn like a draughtsman would
    const bottom = [c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1)];
    const top = [c(-1, 1, -1), c(1, 1, -1), c(1, 1, 1), c(-1, 1, 1)];
    b.poly(bottom, { kind: 1, closed: true, key: 0 });
    for (let i = 0; i < 4; i++) b.line(bottom[i], top[i], { kind: 2, key: i });
    b.poly(top, { kind: 3, closed: true, key: 0 });
    // construction: extension ticks past each corner, and one measured edge
    for (const p of [...bottom, ...top]) {
      const d = p.clone().sub(centre).normalize().multiplyScalar(half.y * 0.12);
      b.line(p, p.clone().add(d), { kind: 0, bright: 0.5 });
    }
    dimensionLine(b, c(-1, -1.18, 1), c(1, -1.18, 1), new THREE.Vector3(0, 1, 0), { kind: 0, step: (half.x * 2) / 10, tick: half.y * 0.05, major: 5, bright: 0.6 });
    b.window(0, 0, 0.35).window(1, 0.1, 0.45).window(2, 0.4, 0.7).window(3, 0.65, 1);
    this.lines = new LatticeLines(cin, b, { width: 2.0, intensity: 2.6 });
    this.group.add(this.lines.mesh);
  }
}

/** lattice type with a measured underline (an in-space label in the lattice's light) */
export class LatticeLabel {
  readonly group = new THREE.Group();
  readonly text: Text3D;
  readonly line: LatticeLines;
  constructor(cin: Cinema, str: string, size: number, o: { width?: number } = {}) {
    this.text = text3d(str, { font: 'monoMed', size, color: PS.lattice, intensity: 2.2, anchorX: 'center', anchorY: 'bottom', letterSpacing: 0.08 });
    this.group.add(this.text);
    const w = o.width ?? str.length * size * 0.72;
    const b = new SegBuilder();
    const y = -size * 0.35;
    dimensionLine(b, new THREE.Vector3(-w / 2, y, 0), new THREE.Vector3(w / 2, y, 0), new THREE.Vector3(0, 1, 0), { kind: 1, step: w / 16, tick: size * 0.18, major: 4 });
    b.window(1, 0, 1);
    this.line = new LatticeLines(cin, b, { width: 1.6, intensity: 2.2 });
    this.group.add(this.line.mesh);
  }
  set(o: { pos: THREE.Vector3; show: number; face?: THREE.Vector3 }) {
    this.group.position.copy(o.pos);
    if (o.face) this.group.lookAt(o.face);
    this.group.visible = o.show > 0.003;
    this.text.fillOpacity = o.show;
    this.line.set({ draw: o.show, glow: o.show });
  }
}
