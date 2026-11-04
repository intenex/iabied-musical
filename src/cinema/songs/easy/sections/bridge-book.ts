import * as THREE from 'three';
import { BOOK, Leaf, POPUP_GLSL, SHADOW_OUT, type PopupU } from '../../../heroes/popup.ts';
import { clamp01, easeInOutCubic, seg } from '../../../kit/anim.ts';
import { TURNS, type BT } from './bridge-time.ts';

/**
 * The book itself: front cover (cloth, embossed), four leaves, back cover,
 * lying on a dark desk with its far half on a stand. pose(t) turns every
 * leaf on its cue and returns how open each spread is (its pop-up's power).
 *
 * Leaves: 0 = front cover (outside cloth, inside = sky of page 1),
 *         1..3 = leaves (front = ground of page k, back = sky of page k+1),
 *         4 = last leaf (front = the blank page NOW), 5 = back cover.
 */

const B = BOOK.BETA;
/** stack offsets (along the leaf normal) lying on the near side, and resting on the far side */
const NEAR_OFF = [-0.002, -0.028, -0.044, -0.06, -0.076, -0.102];
const FAR_OFF = [0.018, -0.008, -0.024, -0.04, -0.056, -0.072];

/** a page turn: lift, swing, land with a small bounce. returns angle 0..BETA and bend */
export function turn(t: number, t0: number, t1: number, stiff = 1) {
  const u = seg(t, t0, t1);
  // gravity: the page is lifted (ease in), passes the top, falls (ease out), bounces on the stack
  // a gentle ease (peak speed 1.5x the mean, not 3x): one page sweeping steadily over, not a whip
  let a = u * u * (3 - 2 * u);
  const land = t - t1;
  if (land > 0) a = 1 - 0.035 * Math.exp(-land / 0.12) * Math.abs(Math.sin(land * 22));
  const k0 = (0.16 / stiff) * Math.sin(Math.PI * 2 * u) * (u > 0 && u < 1 ? 1 : 0);
  return { a: a * B, k0, k1: k0 * 0.7, u };
}

export class Book {
  readonly leaves: Leaf[] = [];
  readonly group = new THREE.Group();
  readonly table: THREE.Mesh;
  readonly stand: THREE.Mesh;
  /** spread open fractions 1..4 (index 0 unused) */
  readonly open = [0, 0, 0, 0, 0];
  /** the final close: 0 open .. 1 shut */
  closing = 0;
  constructor(readonly U: PopupU, readonly T: BT) {
    for (let i = 0; i < 6; i++) {
      const cover = i === 0 || i === 5;
      const leaf = new Leaf(U, cover ? { w: BOOK.CW, d: BOOK.CD, thick: BOOK.CTH, frontCloth: i === 0 } : { thick: BOOK.TH });
      leaf.mesh.renderOrder = 0;
      this.leaves.push(leaf);
      this.group.add(leaf.mesh);
    }
    // the desk: dark oiled walnut in the lamp pool
    const tm = new THREE.ShaderMaterial({
      uniforms: { ...U },
      vertexShader: /* glsl */ `varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vW; varying vec3 vN;
        ${POPUP_GLSL}
        void main(){
          ${SHADOW_OUT}
          vec2 p = vW.xz;
          float grain = fbm3(vec3(p.x * 0.6, p.y * 9.0, 1.0)) * 0.7 + 0.3 * vnoise(vec3(p.x * 3.0, p.y * 40.0, 2.0));
          vec3 alb = vec3(0.045, 0.03, 0.022) * (0.7 + 0.6 * grain);
          vec3 V = normalize(cameraPosition - vW);
          vec3 n = normalize(vN + vec3(0.0, 0.0, (grain - 0.5) * 0.02));
          vec3 L; vec3 E = lampAt(vW, L);
          float sh = shadowAt(vW, n, L);
          vec3 col = alb * E * max(dot(n, L), 0.0) * sh;
          vec3 H = normalize(L + V);
          col += E * sh * (pow(max(dot(n, H), 0.0), 40.0) * 0.06 + pow(max(dot(n, H), 0.0), 6.0) * 0.008);
          col += alb * uAmb * 2.0;
          col += uGlowCol * 0.02 * alb * 10.0 / (1.0 + dot(vW - uGlowPos, vW - uGlowPos) / (uGlowRange * uGlowRange));
          gl_FragColor = vec4(fogMix(col, vW), 1.0);
        }`,
    });
    this.table = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), tm);
    this.table.position.y = -0.001;
    this.group.add(this.table);
    // the stand under the far half: a black wedge matching the far cover's resting plane
    const Tv = new THREE.Vector3(0, Math.sin(B), Math.cos(B));
    const Nv = new THREE.Vector3(0, Math.cos(B), -Math.sin(B));
    const top0 = new THREE.Vector3(0, BOOK.HY, 0).addScaledVector(Nv, FAR_OFF[0] + BOOK.CTH / 2 + 0.002);
    const top1 = top0.clone().addScaledVector(Tv, BOOK.CD * 0.96);
    const sh = new THREE.Shape();
    sh.moveTo(top0.z, top0.y);
    sh.lineTo(top1.z, top1.y);
    sh.lineTo(top1.z - 0.05, 0);
    sh.lineTo(top0.z, 0);
    sh.closePath();
    const sg = new THREE.ExtrudeGeometry(sh, { depth: BOOK.CW * 0.9, bevelEnabled: false });
    // shape x is world z: rotate so the extrusion runs along world x
    sg.rotateY(-Math.PI / 2);
    sg.translate(BOOK.CW * 0.45, 0, 0);
    const sm = new THREE.ShaderMaterial({
      uniforms: { ...U },
      vertexShader: /* glsl */ `varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vW; varying vec3 vN;
        ${POPUP_GLSL}
        void main(){
          ${SHADOW_OUT}
          vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW);
          vec3 L; vec3 E = lampAt(vW, L);
          vec3 col = vec3(0.01) * E * max(dot(n, L), 0.0) + uRimCol * pow(max(1.0 - abs(dot(n, V)), 0.0), 4.0) * 0.2;
          gl_FragColor = vec4(fogMix(col, vW), 1.0);
        }`,
    });
    this.stand = new THREE.Mesh(sg, sm);
    this.group.add(this.stand);
  }

  /** pose every leaf for time t */
  pose(t: number) {
    const T = this.T;
    const L = this.leaves;
    // the cover is read first ("Once upon a..." is its title); it flies open on "time" and settles on the stand
    const cov = turn(t, T.time1 - 0.12, T.time1 + 0.92, 3.5);
    const t1 = turn(t, TURNS[0][0], TURNS[0][1]);
    const t2 = turn(t, TURNS[1][0], TURNS[1][1]);
    const t3 = turn(t, TURNS[2][0], TURNS[2][1]);
    const ang = [cov.a, t1.a, t2.a, t3.a, 0, 0];
    const bend: [number, number][] = [
      [cov.k0, cov.k1],
      [t1.k0, t1.k1],
      [t2.k0, t2.k1],
      [t3.k0, t3.k1],
      [0, 0],
      [0, 0],
    ];
    // the end: the far half swings back down and the book closes
    // the end: the book begins to close on page 4 (the far half swings down to ~62 deg), then dark
    const c0 = T.itself + 0.55;
    const cu = seg(t, c0, c0 + 2.6);
    this.closing = cu;
    const close = easeInOutCubic(cu);
    const aEnd = THREE.MathUtils.degToRad(62);
    for (let i = 0; i < 4; i++) ang[i] = Math.min(ang[i], B - (B - aEnd) * close);
    for (let i = 0; i < 6; i++) {
      const p = L[i].pose;
      const f = clamp01(ang[i] / B);
      p.a0 = ang[i];
      p.k0 = bend[i][0];
      p.k1 = bend[i][1];
      // pages near the spine sag into the gutter a touch when lying on the near side
      p.off = NEAR_OFF[i] + (FAR_OFF[i] - NEAR_OFF[i]) * f;
      L[i].sync();
    }
    this.open[1] = clamp01((ang[0] - ang[1]) / B);
    this.open[2] = clamp01((ang[1] - ang[2]) / B);
    this.open[3] = clamp01((ang[2] - ang[3]) / B);
    this.open[4] = clamp01((ang[3] - ang[4]) / B);
    return { cov, t1, t2, t3 };
  }
}
