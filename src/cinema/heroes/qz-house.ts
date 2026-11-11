import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { RIG, RIG_GLSL, qzChrome, qzLacquer, qzSatin, lin } from './qz-rig.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { CF } from './ic-studio.ts';
import { QZ } from '../songs/quiz/palette.ts';

/**
 * STUDIO NINE's house (internal to heroes/qz-studio.ts; builder A):
 *   Audience   rows of a 1960s studio audience seen from behind: velvet seat backs, shoulders and heads
 *              (bouffants, beehives, short back-and-sides, a few hats), dark against the stage and rimmed
 *              by its light; they lean in (OOOH!), throw their hands up (YES!) and clap
 *   TvCam      a giant boxy 1960s studio TV camera on a pedestal (generic, no brand): two-tone body, a lens
 *              turret with four lenses that racks round, a hooded viewfinder, pan bars, a red tally light
 */

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------------------------------------------------------------- audience
const PEOPLE_VERT = /* glsl */ `
  varying vec3 vW; varying vec3 vN; varying vec3 vC;
  void main(){
    mat4 M = modelMatrix * instanceMatrix;
    vec4 w = M * vec4(position, 1.0);
    vW = w.xyz; vN = normalize(mat3(M) * normal);
    #ifdef USE_INSTANCING_COLOR
    vC = instanceColor;
    #else
    vC = vec3(1.0);
    #endif
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const PEOPLE_FRAG = /* glsl */ `
  uniform vec3 uStage, uStageCol, uAlb; uniform float uHouse, uRim;
  varying vec3 vW; varying vec3 vN; varying vec3 vC;
  ${NOISE}
  ${RIG_GLSL}
  void main(){
    vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vW);
    vec3 toS = normalize(uStage - vW);
    float facing = clamp((dot(N, toS) + 0.45) / 1.45, 0.0, 1.0);
    float rim = pow(max(1.0 - abs(dot(N, V)), 0.0), 2.2);
    vec3 alb = uAlb * vC;
    vec3 dif, spec; qShade(vW, N, V, 30.0, dif, spec);
    vec3 col = alb * (dif * 0.3 + uHouse * 0.05 * (0.5 + 0.5 * N.y));
    // the stage's light wraps round their edges (backlit silhouettes)
    col += uStageCol * facing * (0.002 + rim * rim * 0.35) * uRim * (0.6 + 0.4 * vC.r);
    col = qFog(col, vW);
    gl_FragColor = vec4(col, 1.0);
  }`;

export interface AudienceOpts {
  rows: { z: number; y: number }[];
  xs: number[];
  env: THREE.Texture;
}

interface Person {
  x: number;
  y: number;
  z: number;
  hair: number;
  s: number;
  seed: number;
  hands: number;
}

export class Audience {
  readonly group = new THREE.Group();
  private people: Person[] = [];
  private body: THREE.InstancedMesh;
  private head: THREE.InstancedMesh;
  private hair: THREE.InstancedMesh[] = [];
  private arms: THREE.InstancedMesh;
  private hairIdx: number[][] = [[], [], [], []];
  readonly mat: THREE.ShaderMaterial;
  private m4 = new THREE.Matrix4();
  constructor(o: AudienceOpts) {
    o.rows.forEach((r, ri) =>
      o.xs.forEach((x, si) => {
        const seed = ri * 31.7 + si * 3.13;
        // a few empty seats toward the ends of the back rows
        if (Math.abs(x) > 5.8 && h1(seed + 9) < 0.35) return;
        this.people.push({ x: x + (h1(seed) - 0.5) * 0.12, y: r.y, z: r.z + (h1(seed + 1) - 0.5) * 0.06, hair: Math.floor(h1(seed + 2) * 4), s: 0.94 + h1(seed + 3) * 0.12, seed, hands: h1(seed + 4) });
      }),
    );
    const n = this.people.length;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...RIG, uStage: { value: new THREE.Vector3(0, 2, -2) }, uStageCol: { value: new THREE.Color(1, 0.8, 0.55) }, uAlb: { value: new THREE.Color(0.05, 0.045, 0.04) }, uHouse: { value: 0 }, uRim: { value: 1 } },
      vertexShader: PEOPLE_VERT,
      fragmentShader: PEOPLE_FRAG,
    });
    const shoulders = new THREE.CapsuleGeometry(0.17, 0.26, 6, 12);
    shoulders.rotateZ(Math.PI / 2);
    shoulders.scale(1, 1, 0.55);
    shoulders.translate(0, 0.62, 0);
    const torso = new THREE.CylinderGeometry(0.2, 0.22, 0.6, 14);
    torso.scale(1, 1, 0.6);
    torso.translate(0, 0.32, 0);
    const neck = new THREE.CylinderGeometry(0.05, 0.06, 0.14, 10);
    neck.translate(0, 0.76, 0);
    this.body = new THREE.InstancedMesh(mergeAll([shoulders, torso, neck]), this.mat, n);
    const headG = new THREE.SphereGeometry(0.1, 16, 12);
    headG.scale(0.92, 1.12, 1.0);
    headG.translate(0, 0.9, 0);
    this.head = new THREE.InstancedMesh(headG, this.mat, n);
    // hair: 0 short back-and-sides, 1 bouffant, 2 beehive, 3 hat (trilby)
    const short = new THREE.SphereGeometry(0.106, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    short.scale(0.95, 1.05, 1.03);
    short.translate(0, 0.915, 0);
    const bouff = new THREE.SphereGeometry(0.15, 16, 12);
    bouff.scale(1.05, 0.95, 1.0);
    bouff.translate(0, 0.96, -0.01);
    const hive = new THREE.SphereGeometry(0.12, 16, 14);
    hive.scale(1.0, 1.75, 1.0);
    hive.translate(0, 1.03, -0.01);
    const brim = new THREE.CylinderGeometry(0.17, 0.17, 0.012, 20);
    brim.translate(0, 0.975, 0);
    const crown = new THREE.CylinderGeometry(0.095, 0.11, 0.12, 16);
    crown.translate(0, 1.04, 0);
    const hat = mergeAll([brim, crown]);
    const counts = [0, 0, 0, 0];
    this.people.forEach((p, i) => {
      counts[p.hair]++;
      this.hairIdx[p.hair].push(i);
    });
    [short, bouff, hive, hat].forEach((g, k) => {
      const m = new THREE.InstancedMesh(g, this.mat, Math.max(1, counts[k]));
      this.hair.push(m);
    });
    // arms: one capsule from the shoulder to the fist (pivot at the shoulder), hidden below the seat when down
    const armG0 = new THREE.CapsuleGeometry(0.038, 0.5, 4, 8);
    armG0.translate(0, 0.29, 0);
    const handG = new THREE.SphereGeometry(0.055, 10, 8);
    handG.scale(0.85, 1.25, 0.6);
    handG.translate(0, 0.6, 0);
    const armG = mergeAll([armG0, handG]);
    this.arms = new THREE.InstancedMesh(armG, this.mat, n * 2);
    for (const m of [this.body, this.head, ...this.hair, this.arms]) {
      m.frustumCulled = false;
      this.group.add(m);
    }
    // colour variation (skin/cloth tone multiplier: keeps the silhouettes from reading as clones)
    const col = new THREE.Color();
    this.people.forEach((p, i) => {
      col.setScalar(0.7 + h1(p.seed + 5) * 0.6);
      this.body.setColorAt(i, col);
      this.head.setColorAt(i, col);
    });
    this.hairIdx.forEach((ids, k) => ids.forEach((pi, j) => this.hair[k].setColorAt(j, col.setScalar(0.5 + h1(this.people[pi].seed + 6) * 0.8))));
    for (let i = 0; i < n * 2; i++) this.arms.setColorAt(i, col.setScalar(0.9));
    // velvet seat backs in front of every seat (so shoulders sink behind them)
    const seatG = new RoundedBoxGeometry(0.56, 0.72, 0.1, 3, 0.04);
    seatG.translate(0, 0.36 + 0.22, 0);
    const seatM = qzSatin('#2E0A0E', o.env, { roughness: 0.92, env: 0.02 });
    const seats = new THREE.InstancedMesh(seatG, seatM, o.rows.length * o.xs.length);
    let k = 0;
    o.rows.forEach((r) => o.xs.forEach((x) => seats.setMatrixAt(k++, this.m4.makeTranslation(x, r.y, r.z + 0.26))));
    seats.frustumCulled = false;
    this.group.add(seats);
    // the bleacher risers (dark carpeted steps)
    const stepM = qzSatin('#0E0D0F', o.env, { roughness: 0.95, env: 0.05 });
    o.rows.forEach((r) => {
      const st = new THREE.Mesh(new THREE.BoxGeometry(16, 0.06, 1.0), stepM);
      st.position.set(0, r.y - 0.03, r.z + 0.15);
      this.group.add(st);
      const face = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 0.04), stepM);
      face.position.set(0, r.y - 0.25, r.z - 0.35);
      this.group.add(face);
    });
  }

  /** show or hide the people (the seats and risers stay): outro E1 seats heroes/qz-crowd.ts's face-on puppets in their place */
  showPeople(on: boolean) {
    for (const m of [this.body, this.head, ...this.hair, this.arms]) m.visible = on;
  }

  /** lean 0..1 (OOOH!: everyone leans toward the stage), hands 0..1 (YES!: arms up), clap 0..1 */
  update(t: number, s: { lean?: number; hands?: number; clap?: number; house?: number; rim?: number; stage?: THREE.Vector3; stageCol?: THREE.Color } = {}) {
    const u = this.mat.uniforms;
    u.uHouse.value = s.house ?? 0;
    u.uRim.value = s.rim ?? 1;
    if (s.stage) u.uStage.value.copy(s.stage);
    if (s.stageCol) u.uStageCol.value.copy(s.stageCol);
    const lean = s.lean ?? 0;
    const hands = s.hands ?? 0;
    const clap = s.clap ?? 0;
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const hairJ = [0, 0, 0, 0];
    this.people.forEach((p, i) => {
      // each person's own timing: a lean that arrives with a slight lag, a small fidget
      const lag = h1(p.seed + 7) * 0.35;
      const myLean = Math.max(0, lean * (1 - lag) + Math.sin(t * 0.7 + p.seed) * 0.02);
      const fid = Math.sin(t * (0.5 + h1(p.seed) * 0.6) + p.seed * 3) * 0.04;
      e.set(-0.35 * myLean, fid, Math.sin(t * 0.4 + p.seed) * 0.03);
      q.setFromEuler(e);
      const pos = new THREE.Vector3(p.x, p.y, p.z);
      const S = new THREE.Vector3(p.s, p.s, p.s);
      this.m4.compose(pos, q, S);
      this.body.setMatrixAt(i, this.m4);
      // the head nods with the lean, and bobs a little on the clap
      const hq = q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15 * myLean + clap * 0.04 * Math.sin(t * 14 + p.seed), fid * 1.5, 0)));
      const hm = new THREE.Matrix4().compose(pos, hq, S);
      this.head.setMatrixAt(i, hm);
      this.hair[p.hair].setMatrixAt(hairJ[p.hair]++, hm);
      // arms: up for YES (about two in three people, at their own speed); a clap brings the hands together in front
      const joins = p.hands < 0.7 ? 1 : 0.25;
      const up = Math.max(0, Math.min(1, hands * joins * (1.25 - lag)));
      for (const side of [-1, 1]) {
        const raise = up * (side === 1 || p.hands < 0.45 ? 1 : 0.86);
        const shoulder = new THREE.Vector3(side * 0.17 * p.s, 0.66 * p.s, 0).applyQuaternion(q).add(pos);
        // down: hanging (hidden by the seat); up: overhead, splayed in a V (the capsule points along +y from the shoulder)
        const swing = Math.PI * (1 - raise * 0.88) - side * 0.0;
        const splay = (0.06 + 0.16 * raise + 0.12 * h1(p.seed + side)) + Math.sin(t * 6 + p.seed + side) * 0.07 * raise;
        const aq = q.clone()
          .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -side * (swing + splay * raise)))
          .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.25 * raise + clap * 0.5));
        const visible = raise > 0.02 || clap > 0.02;
        this.arms.setMatrixAt(i * 2 + (side + 1) / 2, this.m4.compose(shoulder, visible ? aq : q, visible ? S : new THREE.Vector3(0, 0, 0)));
      }
    });
    for (const m of [this.body, this.head, ...this.hair, this.arms]) m.instanceMatrix.needsUpdate = true;
  }
}

function mergeAll(gs: THREE.BufferGeometry[]) {
  const ni = gs.map((g) => {
    const x = g.index ? g.toNonIndexed() : g;
    x.deleteAttribute('uv');
    return x;
  });
  let count = 0;
  for (const g of ni) count += g.getAttribute('position').count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  let o = 0;
  for (const g of ni) {
    pos.set(g.getAttribute('position').array as Float32Array, o * 3);
    nor.set(g.getAttribute('normal').array as Float32Array, o * 3);
    o += g.getAttribute('position').count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

// ---------------------------------------------------------------- the TV cameras
export interface TvCamPose {
  /** world-ish position of the pedestal foot (house coordinates) */
  pos?: THREE.Vector3;
  /** pedestal heading (radians about +y; 0 = lens toward −z, the stage) */
  yaw?: number;
  pan?: number;
  tilt?: number;
  /** 0..1 the red tally light (ON AIR) */
  tally?: number;
  /** turret angle (radians; quarter turns swap lenses) */
  turret?: number;
  /** 0..1 the viewfinder's phosphor glow */
  screen?: number;
}

let camGeo: Record<string, THREE.BufferGeometry> | null = null;
function camGeometry() {
  if (camGeo) return camGeo;
  const g: Record<string, THREE.BufferGeometry> = {};
  // pedestal: three-legged base with casters, the column, the steering ring
  const legs: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const leg = new RoundedBoxGeometry(0.5, 0.08, 0.1, 2, 0.02);
    leg.translate(0.25, 0.14, 0);
    leg.rotateY(a);
    legs.push(leg);
    const cast = new THREE.CylinderGeometry(0.06, 0.06, 0.05, 14);
    cast.rotateX(Math.PI / 2);
    cast.translate(0.47, 0.06, 0);
    cast.rotateY(a);
    legs.push(cast);
  }
  legs.push(new THREE.CylinderGeometry(0.16, 0.2, 0.16, 20).translate(0, 0.16, 0));
  g.base = mergeAll(legs);
  g.column = new THREE.CylinderGeometry(0.085, 0.1, 0.86, 18).translate(0, 0.66, 0);
  g.inner = new THREE.CylinderGeometry(0.06, 0.06, 0.25, 14).translate(0, 1.18, 0);
  g.ring = new THREE.TorusGeometry(0.36, 0.022, 10, 40).rotateX(Math.PI / 2).translate(0, 0.98, 0);
  const spokes: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) spokes.push(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6).rotateZ(Math.PI / 2).translate(0.18, 0.98, 0).rotateY((k / 3) * Math.PI * 2 + 0.5));
  g.spokes = mergeAll(spokes);
  g.head = new RoundedBoxGeometry(0.3, 0.1, 0.3, 2, 0.03).translate(0, 1.33, 0);
  // the camera body (local: lens toward +z, pivot at the pan head)
  g.body = new RoundedBoxGeometry(0.52, 0.42, 0.8, 4, 0.06).translate(0, 0.23, 0);
  g.cap = new RoundedBoxGeometry(0.5, 0.09, 0.66, 3, 0.035).translate(0, 0.46, -0.02);
  g.vents = mergeAll(Array.from({ length: 6 }, (_, k) => new THREE.BoxGeometry(0.008, 0.2, 0.025).translate(0.264, 0.22, -0.25 + k * 0.05)));
  g.vf = new RoundedBoxGeometry(0.36, 0.25, 0.36, 3, 0.03).translate(0, 0.62, -0.18);
  g.hood = new RoundedBoxGeometry(0.4, 0.29, 0.16, 2, 0.02).translate(0, 0.63, -0.42);
  g.screen = new THREE.PlaneGeometry(0.26, 0.18).rotateY(Math.PI).translate(0, 0.62, -0.362);
  g.turret = new THREE.CylinderGeometry(0.21, 0.21, 0.06, 32).rotateX(Math.PI / 2);
  g.lensBarrel = new THREE.CylinderGeometry(1, 1, 1, 24).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  g.lensGlass = new THREE.CircleGeometry(1, 24);
  g.bar = new THREE.CylinderGeometry(0.016, 0.016, 0.6, 8).rotateX(Math.PI / 2).translate(0, 0, -0.3);
  g.grip = new THREE.CylinderGeometry(0.024, 0.024, 0.14, 10).rotateX(Math.PI / 2).translate(0, 0, -0.62);
  g.tally = new THREE.SphereGeometry(0.035, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.5, 0.3);
  g.plate = new THREE.PlaneGeometry(0.16, 0.16).rotateY(Math.PI / 2).translate(0.262, 0.24, 0.16);
  camGeo = g;
  return g;
}

const numTex = new Map<string, THREE.Texture>();
function numberTexture(s: string) {
  let t = numTex.get(s);
  if (t) return t;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  c.fillStyle = QZ.cream;
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = '#111';
  drawFitted(c, fitText(c, s, { x: 8, y: 8, w: 112, h: 112 }, { id: 'quiz/studio/cam-number', family: CF.display, weight: 900, maxSize: 110, minSize: 30, align: 'center', valign: 'middle', maxLines: 1 }));
  t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  numTex.set(s, t);
  return t;
}

/** lens lengths and radii on the four-lens turret (one per quarter turn; lens 0 is on the optical axis at turret 0) */
const LENSES = [
  { L: 0.26, r: 0.055 },
  { L: 0.12, r: 0.06 },
  { L: 0.36, r: 0.05 },
  { L: 0.18, r: 0.045 },
];

export class TvCam {
  readonly root = new THREE.Group();
  /** the pan/tilt head (the camera body turns with it) */
  readonly headPivot = new THREE.Group();
  readonly tiltPivot = new THREE.Group();
  readonly turret = new THREE.Group();
  /** the viewfinder screen (set its material's map/emissiveMap for a live inset) */
  readonly viewfinder: THREE.Mesh;
  private tallyM: THREE.MeshStandardMaterial;
  private screenM: THREE.MeshStandardMaterial;
  constructor(env: THREE.Texture, num: string) {
    const g = camGeometry();
    const grey = qzLacquer('#5E6A66', env, { roughness: 0.45, env: 0.6, clearcoat: 0.4 });
    const cream = qzLacquer(QZ.cream, env, { roughness: 0.4, env: 0.6, clearcoat: 0.5 });
    const black = qzSatin('#121214', env, { roughness: 0.55, env: 0.4 });
    const chrome = qzChrome(env, { roughness: 0.12 });
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material) => {
      const mesh = new THREE.Mesh(geo, m);
      parent.add(mesh);
      return mesh;
    };
    add(this.root, g.base, black);
    add(this.root, g.column, grey);
    add(this.root, g.inner, chrome);
    add(this.root, g.ring, chrome);
    add(this.root, g.spokes, chrome);
    add(this.root, g.head, black);
    this.headPivot.position.set(0, 1.38, 0);
    this.root.add(this.headPivot);
    this.headPivot.add(this.tiltPivot);
    add(this.tiltPivot, g.body, grey);
    add(this.tiltPivot, g.cap, cream);
    add(this.tiltPivot, g.vents, chrome);
    const v2 = g.vents.clone().scale(-1, 1, 1);
    add(this.tiltPivot, v2, chrome);
    add(this.tiltPivot, g.vf, grey);
    add(this.tiltPivot, g.hood, black);
    this.screenM = new THREE.MeshStandardMaterial({ color: 0x050805, emissive: lin(QZ.phosphor), emissiveIntensity: 0, roughness: 0.2, envMap: env, envMapIntensity: 0.5 });
    this.viewfinder = add(this.tiltPivot, g.screen, this.screenM);
    // the turret on the front, its four lenses
    this.turret.position.set(0, 0.22, 0.43);
    this.tiltPivot.add(this.turret);
    add(this.turret, g.turret, black);
    const glass = new THREE.MeshStandardMaterial({ color: lin('#0A1420'), metalness: 0.3, roughness: 0.05, envMap: env, envMapIntensity: 2.2 });
    LENSES.forEach((l, k) => {
      const a = (k / 4) * Math.PI * 2;
      const grp = new THREE.Group();
      grp.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.03);
      const barrel = new THREE.Mesh(g.lensBarrel, black);
      barrel.scale.set(l.r, l.r, l.L);
      grp.add(barrel);
      const ring = new THREE.Mesh(g.lensBarrel, chrome);
      ring.scale.set(l.r * 1.08, l.r * 1.08, 0.02);
      ring.position.z = l.L - 0.02;
      grp.add(ring);
      const gl = new THREE.Mesh(g.lensGlass, glass);
      gl.scale.setScalar(l.r * 0.85);
      gl.position.z = l.L + 0.001;
      grp.add(gl);
      this.turret.add(grp);
    });
    // pan bars and grips out the back
    for (const sx of [-1, 1]) {
      const b = add(this.tiltPivot, g.bar, chrome);
      b.position.set(sx * 0.2, 0.08, -0.38);
      b.rotation.set(0.45, sx * 0.25, 0);
      const gr = add(this.tiltPivot, g.grip, black);
      gr.position.copy(b.position);
      gr.rotation.copy(b.rotation);
    }
    this.tallyM = new THREE.MeshStandardMaterial({ color: lin('#300606'), emissive: lin('#FF2418'), emissiveIntensity: 0, roughness: 0.2, envMap: env, envMapIntensity: 0.7 });
    add(this.tiltPivot, g.tally, this.tallyM);
    // the operator's tally: a red lamp over the viewfinder hood, facing back
    const rear = add(this.tiltPivot, new THREE.SphereGeometry(0.03, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.tallyM);
    rear.position.set(0.14, 0.775, -0.42);
    const tm = qzSatin('#ffffff', env, { roughness: 0.6 });
    tm.map = numberTexture(num);
    add(this.tiltPivot, g.plate, tm);
    const p2 = add(this.tiltPivot, g.plate.clone().scale(-1, 1, 1), tm);
    p2.rotation.y = 0;
  }
  pose(p: TvCamPose) {
    if (p.pos) this.root.position.copy(p.pos);
    this.root.rotation.y = Math.PI + (p.yaw ?? 0);
    this.headPivot.rotation.y = p.pan ?? 0;
    this.tiltPivot.rotation.x = -(p.tilt ?? 0);
    this.turret.rotation.z = p.turret ?? 0;
    this.tallyM.emissiveIntensity = 5 * (p.tally ?? 0);
    this.screenM.emissiveIntensity = 1.6 * (p.screen ?? 0);
  }
  /** the taking lens's front glass (world) */
  lensWorld(out = new THREE.Vector3()) {
    return this.turret.localToWorld(out.set(0.12, 0, 0.03 + LENSES[0].L));
  }
  tallyWorld(out = new THREE.Vector3()) {
    return this.tiltPivot.localToWorld(out.set(0, 0.53, 0.3));
  }
}
