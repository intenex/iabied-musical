import * as THREE from 'three';

/**
 * CLEAR LINE hands: a baked palm and tapered finger segments, posed by joint
 * curls (a closed set of shapes you blend). Simple, readable shapes: four
 * fingers and a thumb, outlined like everything else.
 *
 * Hand frame: origin at the wrist, +X along the fingers, +Y the back of the
 * hand, +Z = X × Y. The geometry is a LEFT hand (thumb toward +Z); the right
 * hand mirrors it (scale z = −1), so the right thumb sits toward −Z.
 *
 *   const h = new Hand(skinMat, palmGeo, 'R', 1);
 *   h.shape(blendHand(HAND.rest, HAND.hold, k));
 *   h.place(wristWorld, fingersDirWorld, backOfHandDirWorld);
 *   h.grip(local)  // a world frame for a held object (between thumb and index)
 */

export interface HandShape {
  /** [index, middle, ring, pinky] × three joint curls (radians, toward the palm) */
  fingers: [number, number, number][];
  /** fingers fan apart (radians) */
  spread: number;
  /** thumb: base swing toward the palm (yaw), down (pitch), twist (roll), then two curls */
  thumb: { yaw: number; pitch: number; roll: number; c2: number; c3: number };
}

const F = (a: number, b: number, c: number): [number, number, number] => [a, b, c];

export const HAND: Record<'rest' | 'flat' | 'hold' | 'point' | 'open' | 'mug' | 'type', HandShape> = {
  rest: { fingers: [F(0.3, 0.4, 0.25), F(0.36, 0.45, 0.3), F(0.42, 0.5, 0.32), F(0.48, 0.55, 0.36)], spread: 0.06, thumb: { yaw: 0.55, pitch: 0.3, roll: 0.55, c2: 0.2, c3: 0.25 } },
  flat: { fingers: [F(0.08, 0.12, 0.06), F(0.1, 0.12, 0.06), F(0.12, 0.14, 0.08), F(0.16, 0.16, 0.1)], spread: 0.08, thumb: { yaw: 0.4, pitch: 0.2, roll: 0.4, c2: 0.1, c3: 0.1 } },
  hold: { fingers: [F(0.5, 0.55, 0.3), F(0.72, 0.8, 0.45), F(0.95, 1.0, 0.6), F(1.05, 1.0, 0.6)], spread: 0.0, thumb: { yaw: 0.8, pitch: 0.48, roll: 0.95, c2: 0.3, c3: 0.15 } },
  point: { fingers: [F(0.05, 0.05, 0.0), F(1.35, 1.45, 0.9), F(1.45, 1.45, 0.9), F(1.5, 1.4, 0.9)], spread: 0.02, thumb: { yaw: 0.95, pitch: 0.85, roll: 1.2, c2: 0.5, c3: 0.35 } },
  open: { fingers: [F(0.06, 0.1, 0.05), F(0.05, 0.08, 0.05), F(0.1, 0.1, 0.06), F(0.15, 0.12, 0.08)], spread: 0.2, thumb: { yaw: 0.35, pitch: 0.15, roll: 0.25, c2: 0.05, c3: 0.1 } },
  mug: { fingers: [F(0.85, 0.95, 0.55), F(0.95, 1.0, 0.6), F(1.05, 1.0, 0.6), F(1.1, 1.0, 0.6)], spread: 0.0, thumb: { yaw: 0.95, pitch: 0.4, roll: 1.0, c2: 0.25, c3: 0.3 } },
  type: { fingers: [F(0.35, 0.5, 0.3), F(0.4, 0.55, 0.32), F(0.45, 0.55, 0.32), F(0.5, 0.55, 0.35)], spread: 0.08, thumb: { yaw: 0.55, pitch: 0.35, roll: 0.6, c2: 0.15, c3: 0.15 } },
};

export function blendHand(a: HandShape, b: HandShape, k: number): HandShape {
  const l = (x: number, y: number) => x + (y - x) * k;
  return {
    fingers: a.fingers.map((f, i) => F(l(f[0], b.fingers[i][0]), l(f[1], b.fingers[i][1]), l(f[2], b.fingers[i][2]))),
    spread: l(a.spread, b.spread),
    thumb: { yaw: l(a.thumb.yaw, b.thumb.yaw), pitch: l(a.thumb.pitch, b.thumb.pitch), roll: l(a.thumb.roll, b.thumb.roll), c2: l(a.thumb.c2, b.thumb.c2), c3: l(a.thumb.c3, b.thumb.c3) },
  };
}

/** a tapered capsule along +X from 0 to L */
export function segGeo(L: number, r0: number, r1: number, radial = 14): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const n = 5;
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.cos(a) * r0 + 1e-5, Math.sin(a) * r0));
  }
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.cos(a) * r1 + 1e-5, L + Math.sin(a) * r1));
  }
  const g = new THREE.LatheGeometry(pts, radial);
  g.rotateZ(-Math.PI / 2);
  return g;
}

const KNUCKLES: [number, number, number][] = [
  [0.083, 0.003, 0.0245],
  [0.087, 0.004, 0.0082],
  [0.084, 0.003, -0.0082],
  [0.077, 0.0, -0.0235],
];
const LENS: [number, number, number][] = [
  [0.039, 0.024, 0.02],
  [0.043, 0.027, 0.021],
  [0.04, 0.025, 0.02],
  [0.031, 0.019, 0.017],
];
const RADII = [0.0086, 0.0089, 0.0083, 0.0074];

export class Hand {
  readonly group = new THREE.Group();
  readonly palm: THREE.Mesh;
  private fingers: THREE.Group[][] = [];
  private thumb: THREE.Group[] = [];
  private basis = new THREE.Matrix4();
  constructor(mat: THREE.Material, palmGeo: THREE.BufferGeometry, readonly side: 'L' | 'R', readonly size = 1) {
    this.palm = new THREE.Mesh(palmGeo, mat);
    this.group.add(this.palm);
    KNUCKLES.forEach((k, i) => {
      const chain: THREE.Group[] = [];
      let parent: THREE.Object3D = this.group;
      LENS[i].forEach((L, j) => {
        const g = new THREE.Group();
        if (j === 0) g.position.set(k[0], k[1], k[2]);
        else g.position.set(LENS[i][j - 1], 0, 0);
        const r0 = RADII[i] * (1 - j * 0.06);
        const m = new THREE.Mesh(segGeo(L, r0, r0 * 0.93), mat);
        g.add(m);
        parent.add(g);
        chain.push(g);
        parent = g;
      });
      this.fingers.push(chain);
    });
    // thumb: three segments from the base of the palm
    const tl = [0.032, 0.027, 0.023];
    let parent: THREE.Object3D = this.group;
    tl.forEach((L, j) => {
      const g = new THREE.Group();
      if (j === 0) g.position.set(0.02, -0.006, 0.028);
      else g.position.set(tl[j - 1], 0, 0);
      const r0 = [0.0125, 0.0105, 0.0094][j];
      g.add(new THREE.Mesh(segGeo(L, r0, r0 * 0.92), mat));
      parent.add(g);
      this.thumb.push(g);
      parent = g;
    });
    this.shape(HAND.rest);
  }

  shape(s: HandShape) {
    s.fingers.forEach((c, i) => {
      const ch = this.fingers[i];
      const fan = (i - 1.5) * -s.spread * 0.6;
      ch[0].rotation.set(0, fan, -c[0], 'YZX');
      ch[1].rotation.set(0, 0, -c[1]);
      ch[2].rotation.set(0, 0, -c[2]);
    });
    const t = s.thumb;
    // the thumb leaves the palm pointing forward-out, then swings in toward the fingers
    this.thumb[0].rotation.set(t.roll, -0.75 + t.yaw * 0.8, -t.pitch, 'YZX');
    this.thumb[1].rotation.set(0, 0, -t.c2);
    this.thumb[2].rotation.set(0, 0, -t.c3);
  }

  /** place the wrist at `wrist` with the fingers along `fwd` and the back of the hand toward `back` (world) */
  place(wrist: THREE.Vector3, fwd: THREE.Vector3, back: THREE.Vector3) {
    const X = fwd.clone().normalize();
    const Y = back.clone().addScaledVector(X, -back.dot(X)).normalize();
    const Z = new THREE.Vector3().crossVectors(X, Y);
    this.basis.makeBasis(X, Y, Z).setPosition(wrist);
    this.group.position.copy(wrist);
    this.group.quaternion.setFromRotationMatrix(this.basis);
    const s = this.size;
    this.group.scale.set(s, s, this.side === 'R' ? -s : s);
    this.group.updateMatrixWorld(true);
  }

  /** a world matrix for a held object: `local` offsets it in the (unmirrored) hand frame (+Z toward the thumb on both hands) */
  grip(local: THREE.Matrix4 = new THREE.Matrix4()): THREE.Matrix4 {
    // world = basis · mirror · size · local · mirror: the offset lives in the hand's geometry
    // frame (same numbers for both hands), the held object itself stays unmirrored
    const Mz = new THREE.Matrix4().makeScale(1, 1, -1);
    const m = this.basis.clone();
    if (this.side === 'R') m.multiply(Mz);
    m.multiply(new THREE.Matrix4().makeScale(this.size, this.size, this.size));
    m.multiply(local);
    if (this.side === 'R') m.multiply(Mz);
    return m;
  }

  /** world position of a point given in the hand's own (mirrored) frame */
  point(x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.group.matrixWorld);
  }
}
