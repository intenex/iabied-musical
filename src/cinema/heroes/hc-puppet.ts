import * as THREE from 'three';
import { HC } from '../songs/hopes/palette.ts';
import { SIL_OUTLINES, silSplinePath, silExtent, type SilPoint, type Sitter } from './hc-silhouette.ts';

/**
 * THE JOINTED PAPER PUPPET (No. 07 "Hopes and Copes", the polish pass mv-07).
 * The paper people of hc-silhouette.ts, cut apart at the joints the way a
 * Victorian toy-theatre maker would: the head on a brass fastener at the neck,
 * a hinged jaw (worked by a thread), the arm at the shoulder and the elbow.
 * Every part is the same black card (one outline set, so whole it looks
 * exactly like the one-piece silhouette); the overlaps at the joints hide the
 * cuts. It stands on the standee's wooden foot block, and the card can rock in
 * its slot (a figure pushed along its slide leans and settles).
 *
 * Units: metres; the figure faces +x on its root, card in the x/y plane facing +z.
 *
 *   const p = new PaperPuppet({ kind: 'youth', height: 0.2, env: cin.envMap, legs: 'stout' });
 *   group.add(p.root);                  // feet on its origin (on the foot block)
 *   p.set({                             // every sub-frame (radians; all optional, 0 = the rest pose)
 *     lean,                             //   the card in its slot: + = the top back (toward -x)
 *     head,                             //   at the neck: + = chin up
 *     jaw,                              //   0 shut .. 1 open (JAW_MAX)
 *     shoulder, elbow,                  //   + = swing forward/up (rest: REST_ARM)
 *   });
 *   p.headWorld(out?)                   // world point at the eye
 *   p.size                              // { w, h } of the black shape (m)
 *
 * The talking itself (jaw, nods, a question's lift) comes from songs/hopes/sections/speech.ts.
 */

/** the jaw's widest opening (rad) */
export const JAW_MAX = 0.16;
/** the arm's rest (rad at the shoulder, at the elbow): a little forward, as the old standee was cut */
export const REST_ARM = { shoulder: 0.44, elbow: 0.12 };

type P = SilPoint;
type Pt = [number, number];
const { HEADS, NECKWEAR, HATS, FULL, EYE } = SIL_OUTLINES;

/** the joints (head units: chin 0, crown 1, +x the face's side) */
const JOINT = {
  /** the neck brad: the head turns about it; head and body overlap in a band around it */
  neck: [-0.27, -0.22] as Pt,
  neckBand: [-0.32, -0.1] as Pt,
  /** the jaw's hinge under the ear, the mouth line and the slot it opens from */
  hinge: [-0.32, 0.36] as Pt,
  mouthY: 0.212,
  mouthX: -0.03,
  chinBottom: -0.05,
};

/** stouter trousers than the one-piece cut (its 0.26-unit legs read as sticks at desk scale) */
const STOUT_LEGS: Partial<Record<Sitter, P[][]>> = {
  youth: [
    [
      [0.24, -2.45],
      [0.38, -4.25],
      [0.46, -6.14],
      [0.18, -6.15],
      [0.06, -4.25],
      [-0.2, -2.45],
    ],
    [
      [0.02, -2.45],
      [-0.16, -4.25],
      [-0.3, -6.14],
      [-0.58, -6.15],
      [-0.5, -4.25],
      [-0.5, -2.45],
    ],
  ],
};

export interface PuppetOpts {
  kind: Sitter;
  height?: number;
  hat?: boolean;
  legs?: 'stout' | 'cut';
  env?: THREE.Texture;
  seed?: number;
  shadows?: boolean;
  /** the wooden foot block (default true) */
  standee?: boolean;
}
export interface PuppetPose {
  lean?: number;
  head?: number;
  jaw?: number;
  shoulder?: number;
  elbow?: number;
}

const TEX_H = 2048;

export class PaperPuppet {
  readonly root = new THREE.Group();
  /** the card in its slot (rocks about the foot) */
  readonly paper = new THREE.Group();
  readonly size: { w: number; h: number };
  private headG = new THREE.Group();
  private jawG = new THREE.Group();
  private shoulderG = new THREE.Group();
  private elbowG = new THREE.Group();
  private mats: THREE.Material[] = [];
  private eye = new THREE.Vector3();

  constructor(o: PuppetOpts) {
    const kind = o.kind;
    const hat = !!o.hat;
    const shadows = o.shadows ?? true;
    const ex = silExtent(kind, 'full', hat);
    const uw = ex.x1 - ex.x0, uh = ex.y1 - ex.y0;
    const pad = 0.03 * uh;
    const H = TEX_H;
    const kpx = H / (uh + pad * 2);
    const W = Math.ceil((uw + pad * 2) * kpx);
    const shapeH = o.height ?? 0.2;
    const k = shapeH / uh; // metres per head unit
    this.size = { w: uw * k, h: shapeH };
    // canvas px of a head-unit point, and metres (paper-local, feet at y = 0)
    const X = (x: number, y: number): [number, number] => [(x - ex.x0 + pad) * kpx, H - (y - ex.y0 + pad) * kpx];
    const M = (p: Pt) => new THREE.Vector2(p[0] * k, (p[1] - ex.y0) * k);
    const quadW = W / kpx * k, quadH = H / kpx * k;
    const quadCx = (ex.x0 - pad) * k + quadW / 2, quadCy = -pad * k + quadH / 2;

    const env = o.env ?? null;
    const part = (draw: (c: CanvasRenderingContext2D) => void, parent: THREE.Object3D, pivot: Pt | null, z: number) => {
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = H;
      const c = cv.getContext('2d', { willReadFrequently: true })!;
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff';
      c.strokeStyle = '#fff';
      draw(c);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.NoColorSpace;
      tex.anisotropy = 8;
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#030303'), roughness: 0.95, metalness: 0, side: THREE.DoubleSide, alphaMap: tex, alphaTest: 0.5, envMap: env, envMapIntensity: 0.01 });
      this.mats.push(mat);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(quadW, quadH), mat);
      const pv = pivot ? M(pivot) : new THREE.Vector2(0, 0);
      mesh.position.set(quadCx - pv.x, quadCy - pv.y, z);
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: tex, alphaTest: 0.5 });
      mesh.customDistanceMaterial = new THREE.MeshDistanceMaterial({ alphaMap: tex, alphaTest: 0.5 });
      mesh.frustumCulled = false;
      parent.add(mesh);
      return mesh;
    };
    const fill = (c: CanvasRenderingContext2D, pts: P[]) => c.fill(silSplinePath(pts, X));
    const rect = (c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) => {
      const [ax, ay] = X(x0, y1);
      const [bx, by] = X(x1, y0);
      c.rect(ax, ay, bx - ax, by - ay);
    };
    const polyPath = (pts: Pt[]) => {
      const p = new Path2D();
      pts.forEach(([x, y], i) => {
        const [px, py] = X(x, y);
        if (i === 0) p.moveTo(px, py);
        else p.lineTo(px, py);
      });
      p.closePath();
      return p;
    };
    const d = FULL[kind];
    const sole = 1 - d.heads;
    const legs = o.legs === 'cut' ? d.legs : (STOUT_LEGS[kind] ?? d.legs);
    const A = d.arm;
    const elbowPt: Pt = [A.e[0], A.e[1]];
    const handPt: Pt = [A.h[0], A.h[1]];
    const mid = (A.w0 + A.w1) / 2;
    const limb = (a: Pt, b: Pt, w0: number, w1: number): P[] => {
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L;
      return [
        [a[0] + (nx * w0) / 2, a[1] + (ny * w0) / 2],
        [b[0] + (nx * w1) / 2, b[1] + (ny * w1) / 2],
        [b[0] - (nx * w1) / 2, b[1] - (ny * w1) / 2],
        [a[0] - (nx * w0) / 2, a[1] - (ny * w0) / 2],
      ];
    };
    const disc = (c: CanvasRenderingContext2D, p: Pt, r: number, ry = r) => {
      const [px, py] = X(p[0], p[1]);
      c.beginPath();
      c.ellipse(px, py, r * kpx, ry * kpx, 0, 0, Math.PI * 2);
      c.fill();
    };

    // ---- the hierarchy: root → paper (slot) → body; body → head (neck) → jaw; body → shoulder → elbow
    this.root.add(this.paper);
    const blockH = o.standee === false ? 0 : shapeH * 0.057;
    this.paper.position.y = blockH;
    const body = new THREE.Group();
    this.paper.add(body);
    // the body: trousers, shoes, coat, the lower neck and the neckerchief
    part(
      (c) => {
        for (const L of legs) fill(c, L);
        for (const [hx, tx] of d.shoes) {
          const sh = 0.2;
          fill(c, [
            [hx, sole + 0.01, 1],
            [hx - 0.02, sole + sh * 0.9],
            [hx + (tx - hx) * 0.45, sole + sh * 1.05],
            [tx - 0.06, sole + sh * 0.55],
            [tx, sole + sh * 0.2],
            [tx - 0.03, sole + 0.005, 1],
          ]);
        }
        fill(c, d.body);
        c.save();
        c.beginPath();
        rect(c, -2, -3, 2, JOINT.neckBand[1]);
        c.clip();
        fill(c, HEADS[kind]);
        c.restore();
        for (const nw of NECKWEAR[kind] ?? []) fill(c, nw);
      },
      body,
      null,
      0,
    );
    // the head on its neck brad (the jaw's slot cut out of it)
    const nk = M(JOINT.neck);
    this.headG.position.set(nk.x, nk.y, 0.0003);
    body.add(this.headG);
    const jawSlot = polyPath([
      [JOINT.mouthX, JOINT.mouthY],
      [0.6, JOINT.mouthY],
      [0.6, JOINT.chinBottom + 0.02],
      [JOINT.mouthX, JOINT.chinBottom + 0.02],
    ]);
    part(
      (c) => {
        c.save();
        c.beginPath();
        rect(c, -2, JOINT.neckBand[0], 2, 3);
        c.clip();
        fill(c, HEADS[kind]);
        if (hat) for (const hp of HATS[kind] ?? []) fill(c, hp);
        c.restore();
        // the jaw's slot: the lower lip and chin are the jaw's
        c.save();
        c.globalCompositeOperation = 'destination-out';
        c.fill(jawSlot);
        c.restore();
      },
      this.headG,
      JOINT.neck,
      0,
    );
    // the jaw, hinged under the ear (its back runs under the cheek, hidden)
    const hg = M(JOINT.hinge);
    this.jawG.position.set(hg.x - nk.x, hg.y - nk.y, -0.0002);
    this.headG.add(this.jawG);
    const jawClip = polyPath([
      [JOINT.mouthX, JOINT.mouthY],
      [0.6, JOINT.mouthY],
      [0.6, JOINT.chinBottom],
      [-0.4, JOINT.chinBottom],
      [-0.4, JOINT.hinge[1] - 0.02],
      [JOINT.hinge[0] + 0.06, JOINT.hinge[1] + 0.02],
    ]);
    part(
      (c) => {
        c.save();
        c.clip(jawClip);
        fill(c, HEADS[kind]);
        c.restore();
      },
      this.jawG,
      JOINT.hinge,
      0,
    );
    // the arm: shoulder → elbow (a rounded cap at each brad), elbow → hand
    const sh = M(A.s);
    this.shoulderG.position.set(sh.x, sh.y, 0.0006);
    body.add(this.shoulderG);
    part(
      (c) => {
        fill(c, limb(A.s, elbowPt, A.w0, mid));
        disc(c, A.s, A.w0 * 0.5);
        disc(c, elbowPt, mid * 0.5);
      },
      this.shoulderG,
      A.s,
      0,
    );
    const el = M(elbowPt);
    this.elbowG.position.set(el.x - sh.x, el.y - sh.y, 0.0002);
    this.shoulderG.add(this.elbowG);
    part(
      (c) => {
        fill(c, limb(elbowPt, handPt, mid, A.w1));
        disc(c, elbowPt, mid * 0.5);
        disc(c, [handPt[0] + 0.03, handPt[1] - 0.1], A.w1 * 0.5, A.w1 * 0.62);
      },
      this.elbowG,
      elbowPt,
      0,
    );
    const [eyx, eyy] = EYE[kind];
    const eyeM = M([eyx, eyy]);
    this.eye.set(eyeM.x - nk.x, eyeM.y - nk.y, 0);

    // ---- the standee's foot block
    if (o.standee !== false) {
      const w = Math.max(this.size.w * 0.9, shapeH * 0.22);
      const wood = new THREE.MeshStandardMaterial({ color: new THREE.Color('#5a3420'), roughness: 0.55, envMap: env, envMapIntensity: 0.12 });
      const block = new THREE.Mesh(new THREE.BoxGeometry(w, shapeH * 0.045, shapeH * 0.12), wood);
      block.position.set(0, shapeH * 0.0225, 0);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, shapeH * 0.012, shapeH * 0.1), wood);
      lip.position.set(0, shapeH * 0.051, 0);
      for (const b of [block, lip]) {
        b.castShadow = b.receiveShadow = shadows;
        this.root.add(b);
      }
    }
    this.set({});
  }

  set(p: PuppetPose) {
    this.paper.rotation.z = p.lean ?? 0;
    this.headG.rotation.z = p.head ?? 0;
    this.jawG.rotation.z = -JAW_MAX * Math.max(0, Math.min(1, p.jaw ?? 0));
    this.shoulderG.rotation.z = p.shoulder ?? REST_ARM.shoulder;
    this.elbowG.rotation.z = p.elbow ?? REST_ARM.elbow;
  }

  /** world point at the eye */
  headWorld(out = new THREE.Vector3()) {
    this.headG.updateWorldMatrix(true, false);
    return out.copy(this.eye).applyMatrix4(this.headG.matrixWorld);
  }

  /** tint every part (default ink) */
  tint(c: THREE.ColorRepresentation = HC.ink) {
    for (const m of this.mats) (m as THREE.MeshStandardMaterial).color.set(c);
  }
}
