import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { clamp01, smooth, easeOutBack, hash, noise1 } from '../../../kit/anim.ts';
import { QZ } from '../palette.ts';
import { physMat } from './bonus-kit.ts';

/**
 * THE PROTEIN (builder D; br1 and br2). One small protein, 84 building blocks
 * long, shown two ways:
 *   - br1 (2008): a 1960s science-show model, a long string of lacquered
 *     beads (a few colours: different building blocks) on a brass wire,
 *     hanging from a fly line into the spotlight and writhing. On "folds?" it
 *     curls up, trying shapes, and relaxes again.
 *   - br2 ("AlphaFold!"): the string snaps into its one true folded shape,
 *     the cartoon every biochemist knows: Cherenkov-blue ribbons, spiral
 *     helices and flat arrow sheets. Blue = intelligence (palette.ts).
 *
 * The fold is designed, not random: three helices and a three-stranded sheet
 * (a ferredoxin-like layout), built from real geometry (helix 1.5 Å rise and
 * 100° per residue, radius 2.3 Å; strands 3.3 Å per residue, 4.8 Å apart,
 * pleated and twisted), scaled to a museum model about a metre across.
 *
 * API
 *   const p = new Protein(cin)
 *   p.group                                 add to the scene
 *   p.update({ t, hook, centre, fold, foldT0, spin, curl, glow, key, keyCol, beads, wire })
 *     hook     world point the bead string hangs from (top)
 *     centre   world point the folded shape sits on (its centroid)
 *     foldT0   time the snap starts (the "AlphaFold!" word); residues snap one after another
 *              over FOLD.wave s, each in FOLD.snap s (easeOutBack). Before it: the string.
 *     spin     yaw of the folded shape (rad)
 *     curl     0..1 the string curls up (br1 "folds?")
 *     glow     0..1 the ribbon's light
 *     key      world position of the key light (the spot), keyCol its colour × intensity
 *   p.foldedBox                             the folded shape's half extents (world)
 *   p.residueWorld(i)                       where residue i is this sub-frame
 */

export const PROTEIN = {
  /** world metres per ångström (the folded model ~0.9 m across) */
  scale: 0.026,
  /** the string: centre-to-centre spacing of the beads (m) and their radius */
  spacing: 0.06,
  beadR: 0.024,
  /** the brass wire's radius (m) */
  wireR: 0.004,
};
/** br1's newspaper photo, "folds?": the string's foot winds into a coil (`coil` in ProteinParams). The press camera
 *  (br1-paper.ts C.chain) sees only the foot of the 5 m string (y 1.29-2.61 m); the old `curl` wound the lower 65 % of
 *  it, lifting the free end ~1 m and swinging it sideways, so the whole string left the photo on the very word (sweep 7:
 *  0 beads in frame 129.4-130.0). Now the last `beads` wind into a hanging helix (radius `r`, `pitch` m a turn, turning
 *  `spin` rad/s: "trying shapes") and the string pays down its fly line so the coil hangs `lift` m above where the foot
 *  hung: the column above stays straight and in frame. */
export const COIL = { beads: 30, r: 0.15, pitch: 0.1, spin: 0.7, lift: 0.4 };
export const FOLD = {
  /** the snap travels from the free end to the hook over this long (s) */
  wave: 0.42,
  /** each residue's own flight (s) */
  snap: 0.38,
};

type SS = 'H' | 'E' | 'C';

interface Fold {
  pos: THREE.Vector3[];
  ss: SS[];
  /** per residue: the ribbon's face normal (H: out from the helix axis; E: the sheet normal) */
  nrm: THREE.Vector3[];
  /** per residue: last residue of a strand (arrowhead) */
  arrow: boolean[];
}

/** the designed fold, in ångströms, centred on its centroid */
function buildFold(): Fold {
  const pos: THREE.Vector3[] = [];
  const ss: SS[] = [];
  const nrm: THREE.Vector3[] = [];
  const arrow: boolean[] = [];
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const helix = (start: THREE.Vector3, dir: THREE.Vector3, n: number, phase = 0) => {
    const d = dir.clone().normalize();
    const u = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(d).normalize() : new THREE.Vector3(1, 0, 0).cross(d).normalize();
    const v = d.clone().cross(u);
    const out: THREE.Vector3[] = [];
    for (let k = 0; k < n; k++) {
      const th = phase + (k * 100 * Math.PI) / 180;
      const rad = u.clone().multiplyScalar(Math.cos(th)).addScaledVector(v, Math.sin(th));
      const p = start.clone().addScaledVector(d, 1.5 * k).addScaledVector(rad, 2.3);
      pos.push(p);
      ss.push('H');
      nrm.push(rad.clone());
      arrow.push(false);
      out.push(p);
    }
    return out;
  };
  const strand = (start: THREE.Vector3, dir: THREE.Vector3, n: number, sheetN: THREE.Vector3) => {
    const d = dir.clone().normalize();
    for (let k = 0; k < n; k++) {
      const y = k * 3.3;
      const p = start.clone().addScaledVector(d, y).addScaledVector(sheetN, (k % 2 ? 1 : -1) * 0.9);
      // a gentle left-handed twist of the sheet about the vertical
      const a = (p.y * 0.022);
      const x = p.x * Math.cos(a) - p.z * Math.sin(a);
      const z = p.x * Math.sin(a) + p.z * Math.cos(a);
      p.set(x, p.y, z);
      pos.push(p);
      ss.push('E');
      const nn = sheetN.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -a);
      nrm.push(nn);
      arrow.push(k === n - 1);
    }
  };
  const loop = (n: number, bulge: THREE.Vector3) => {
    // n residues between the last placed residue and the next element's first (placed after)
    const a = pos[pos.length - 1].clone();
    return (b: THREE.Vector3) => {
      const mid = a.clone().add(b).multiplyScalar(0.5).add(bulge);
      const curve = new THREE.CatmullRomCurve3([a, mid, b], false, 'centripetal');
      const pts: THREE.Vector3[] = [];
      for (let k = 1; k <= n; k++) pts.push(curve.getPoint(k / (n + 1)));
      return pts;
    };
  };
  const pushLoop = (pts: THREE.Vector3[]) => {
    for (const p of pts) {
      pos.push(p);
      ss.push('C');
      nrm.push(new THREE.Vector3(0, 0, 1));
      arrow.push(false);
    }
  };
  const sheetN = V(0, 0, 1);
  // H1 behind the sheet, running down
  helix(V(-2.5, 12, -10), V(0.1, -1, 0.05), 16);
  // loop to strand 1
  const l1 = loop(4, V(-5, -3, 4));
  const e1s = V(-4.8, -9.9, 0);
  pushLoop(l1(e1s));
  strand(e1s, V(0, 1, 0), 7, sheetN);
  const l2 = loop(3, V(0, 3.5, 2));
  const e2s = V(0, 9.9, 0);
  pushLoop(l2(e2s));
  strand(e2s, V(0, -1, 0), 7, sheetN);
  const l3 = loop(3, V(0, -3.5, 2));
  const e3s = V(4.8, -9.9, 0);
  pushLoop(l3(e3s));
  strand(e3s, V(0, 1, 0), 7, sheetN);
  // H2 in front of the sheet, running down
  const l4 = loop(5, V(4, 4, 6));
  const h2s = V(2.5, 12.5, 10.5);
  pushLoop(l4(h2s));
  helix(h2s, V(-0.08, -1, 0.04), 16, 1.2);
  // H3 on the right flank, rising on a slant
  const l5 = loop(4, V(6, -4, 2));
  const h3s = V(12.5, -9, 3);
  pushLoop(l5(h3s));
  helix(h3s, V(0.15, 1, -0.35), 12, 2.4);
  // centre on the centroid
  const c = new THREE.Vector3();
  for (const p of pos) c.add(p);
  c.multiplyScalar(1 / pos.length);
  for (const p of pos) p.sub(c);
  return { pos, ss, nrm, arrow };
}

/** per-residue bead colours (lacquered 1960s model beads): a few building-block colours */
const BEAD_COLS = ['#E9DFC6', QZ.tangerine, QZ.turquoise, '#B98A3A', '#8E2A25', '#E9DFC6'];

const RIB_VERT = /* glsl */ `
  attribute float aS; attribute float aBlue;
  varying vec3 vW; varying vec3 vN; varying float vS; varying float vBlue;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vS = aS; vBlue = aBlue;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const RIB_FRAG = /* glsl */ `
  uniform vec3 uKeyPos, uKeyCol, uCher, uHot, uWire, uDeep;
  uniform float uGlow, uTime, uFill;
  varying vec3 vW; varying vec3 vN; varying float vS; varying float vBlue;
  void main(){
    vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vW);
    vec3 l = normalize(uKeyPos - vW);
    float dif = max(dot(n, l), 0.0);
    vec3 h = normalize(l + v);
    float spec = pow(max(dot(n, h), 0.0), 60.0);
    float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
    // the brass wire (the string's thread in 2008)
    vec3 wire = uWire * (0.06 + dif * 0.9) * uKeyCol + uKeyCol * spec * 1.2 + uWire * uFill;
    // the AlphaFold ribbon: deep blue glass lit from within, engraved bands across it,
    // a hot rim, the key's sheen on the flat faces
    float band = smoothstep(0.42, 0.5, abs(fract(vS * 2.0) - 0.5));
    vec3 body = uDeep * (0.25 + 0.75 * dif) * uKeyCol * 0.6;
    vec3 emit = uCher * uGlow * (0.55 + 0.45 * band) * (0.65 + 0.6 * fres);
    float pulse = 0.5 + 0.5 * sin(vS * 0.9 - uTime * 3.0);
    emit += uHot * uGlow * fres * fres * (0.6 + 0.6 * pulse);
    vec3 rib = body + emit + uKeyCol * spec * 0.6;
    gl_FragColor = vec4(mix(wire, rib, vBlue), 1.0);
  }`;

/** cross-section ring size */
const K = 10;
/** spline samples per residue */
const SUB = 5;

export interface ProteinParams {
  t: number;
  hook: THREE.Vector3;
  centre: THREE.Vector3;
  foldT0: number;
  spin?: number;
  tilt?: number;
  curl?: number;
  glow?: number;
  key: THREE.Vector3;
  keyCol?: THREE.Color;
  /** the folded model's scale multiplier */
  scale?: number;
  /** extra swing of the hanging string (0..1) */
  swing?: number;
  /** fill on the wire and beads (dark sets) */
  fill?: number;
  /** bead size multiplier (the newspaper photo wants them chunkier) */
  beadScale?: number;
  /** start positions per residue instead of the hanging string (br2: the chain printed on the page) */
  from?: THREE.Vector3[];
  /** the brass wire's radius multiplier (0 hides the string until the snap) */
  wire?: number;
  /** 0..1 the string's foot winds into a coil, the coil hanging where the foot hung (br1's photo, "folds?": COIL) */
  coil?: number;
}

export class Protein {
  readonly group = new THREE.Group();
  readonly fold: Fold;
  readonly N: number;
  readonly foldedBox = new THREE.Vector3();
  private beads: THREE.InstancedMesh;
  private rib: THREE.Mesh;
  private ribMat: THREE.ShaderMaterial;
  private P: THREE.Vector3[];
  private geo: THREE.BufferGeometry;
  private pos: Float32Array;
  private aBlue: Float32Array;
  private blueK: number[];
  private wireK = 1;
  constructor(cin: Cinema) {
    this.fold = buildFold();
    this.N = this.fold.pos.length;
    const box = new THREE.Box3().setFromPoints(this.fold.pos);
    box.getSize(this.foldedBox).multiplyScalar(0.5 * PROTEIN.scale);
    this.P = this.fold.pos.map(() => new THREE.Vector3());
    this.blueK = this.fold.pos.map(() => 0);
    // beads: lacquered wood, one instance per residue
    const bg = new THREE.SphereGeometry(1, 20, 14);
    const bm = physMat(cin, { roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.15, env: 0.35 });
    this.beads = new THREE.InstancedMesh(bg, bm, this.N);
    this.beads.frustumCulled = false;
    for (let i = 0; i < this.N; i++) {
      const pick = Math.floor(hash(i * 3.7 + 1.3) * BEAD_COLS.length);
      this.beads.setColorAt(i, new THREE.Color(BEAD_COLS[pick]));
    }
    this.group.add(this.beads);
    // the ribbon / wire tube: rebuilt on the CPU every sub-frame
    const M = (this.N - 1) * SUB + 1;
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(M * K * 3);
    this.aBlue = new Float32Array(M * K);
    const aS = new Float32Array(M * K);
    for (let m = 0; m < M; m++) for (let k = 0; k < K; k++) aS[m * K + k] = m / SUB;
    const idx: number[] = [];
    for (let m = 0; m < M - 1; m++)
      for (let k = 0; k < K; k++) {
        const a = m * K + k;
        const b = m * K + ((k + 1) % K);
        const c = (m + 1) * K + k;
        const d = (m + 1) * K + ((k + 1) % K);
        idx.push(a, c, b, b, c, d);
      }
    this.geo.setIndex(idx);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(M * K * 3), 3));
    this.geo.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
    this.geo.setAttribute('aBlue', new THREE.BufferAttribute(this.aBlue, 1));
    this.ribMat = new THREE.ShaderMaterial({
      vertexShader: RIB_VERT,
      fragmentShader: RIB_FRAG,
      uniforms: {
        uKeyPos: { value: new THREE.Vector3() },
        uKeyCol: { value: new THREE.Color(1, 1, 1) },
        uCher: { value: new THREE.Color(QZ.cherenkov).multiplyScalar(2.2) },
        uHot: { value: new THREE.Color(QZ.cherenkovHot).multiplyScalar(1.6) },
        uWire: { value: new THREE.Color('#C9A15A') },
        uDeep: { value: new THREE.Color('#2A4FA8') },
        uGlow: { value: 1 },
        uTime: { value: 0 },
        uFill: { value: 0.02 },
      },
      side: THREE.DoubleSide,
    });
    this.rib = new THREE.Mesh(this.geo, this.ribMat);
    this.rib.frustumCulled = false;
    this.group.add(this.rib);
  }

  /** residue i's fold progress at time t (0 string … 1 folded; overshoots a little) */
  foldK(i: number, t: number, t0: number) {
    // the snap starts at the free (bottom) end and runs up the string to the hook
    const ti = t0 + ((this.N - 1 - i) / (this.N - 1)) * FOLD.wave;
    const u = clamp01((t - ti) / FOLD.snap);
    return u <= 0 ? 0 : u >= 1 ? 1 : easeOutBack(u, 1.4);
  }

  /** the hanging string, residue i (0 = hook end … N-1 = free end), integrated as a writhing chain */
  private stringPoints(p: ProteinParams, out: THREE.Vector3[]) {
    const t = p.t;
    const curl = p.curl ?? 0;
    const swing = 1 + (p.swing ?? 0);
    let dir = new THREE.Vector3(
      0.06 * swing * Math.sin(t * 0.7) + 0.03 * Math.sin(t * 1.9 + 1),
      -1,
      0.05 * swing * Math.sin(t * 0.53 + 2) + 0.02 * Math.sin(t * 1.7),
    ).normalize();
    let bin = new THREE.Vector3(1, 0, 0);
    const cur = p.hook.clone();
    const ds = PROTEIN.spacing;
    for (let i = 0; i < this.N; i++) {
      out[i].copy(cur);
      const s = i / (this.N - 1);
      // a lazy writhe along the string, stronger toward the free end
      const kw = (0.05 + 0.25 * s) * (noise1(i * 0.21 + t * 0.55, 3) * 0.8 + 0.4 * Math.sin(t * 1.3 + i * 0.35));
      // the curl ("trying shapes"): the lower half winds itself up into loops
      const kc = curl * smooth((s - 0.35) / 0.5) * (1.6 + 0.5 * Math.sin(i * 0.5 + t * 2.0));
      const kappa = (kw + kc) * ds * 6;
      const tau = (0.6 * noise1(i * 0.17 - t * 0.4, 7) + curl * 1.2) * ds * 6;
      bin.applyAxisAngle(dir, tau).normalize();
      dir.applyAxisAngle(bin, kappa).normalize();
      // gravity: the string straightens back toward hanging
      dir.lerp(new THREE.Vector3(0, -1, 0), 0.04 * (1 - curl * 0.85)).normalize();
      bin = bin.sub(dir.clone().multiplyScalar(bin.dot(dir))).normalize();
      cur.addScaledVector(dir, ds);
    }
  }

  /** the foot winds into a hanging helix and the whole string pays down so the coil hangs where the foot hung (COIL) */
  private coilUp(str: THREE.Vector3[], c: number, t: number) {
    const N = this.N;
    const k = COIL.beads;
    const i0 = N - 1 - k;
    const J = str[i0].clone();
    // per bead: the angle round the axis (the chord ~ the bead spacing) and the drop
    const dA = 2 * Math.asin(Math.min(1, PROTEIN.spacing / (2 * COIL.r)));
    const dY = (COIL.pitch * dA) / (Math.PI * 2);
    const ph = COIL.spin * t;
    const A = J.clone().sub(new THREE.Vector3(Math.cos(ph), 0, Math.sin(ph)).multiplyScalar(COIL.r));
    // the whole string moves so the coil's axis hangs over the foot's spot, its bottom `lift` above it (the string isn't
    // plumb: a shift down alone brought a higher stretch of it, further across, into the photo)
    const foot = str[N - 1];
    const d = new THREE.Vector3(foot.x - A.x, foot.y + COIL.lift - (J.y - k * dY), foot.z - A.z);
    for (let i = 0; i < N; i++) {
      const j = i - i0;
      const tgt = j <= 0 ? str[i].clone() : A.clone().add(new THREE.Vector3(Math.cos(ph + j * dA) * COIL.r, -j * dY, Math.sin(ph + j * dA) * COIL.r));
      str[i].lerp(tgt.add(d), c);
    }
  }

  update(p: ProteinParams) {
    const N = this.N;
    const F = this.fold;
    const S = PROTEIN.scale * (p.scale ?? 1);
    const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.tilt ?? 0, p.spin ?? 0, 0, 'YXZ'));
    const str = this.P.map(() => new THREE.Vector3());
    if (p.from) for (let i = 0; i < N; i++) str[i].copy(p.from[i]);
    else this.stringPoints(p, str);
    if (p.coil) this.coilUp(str, p.coil, p.t);
    this.wireK = p.wire ?? 1;
    let anyFold = 0;
    let allFold = 1;
    for (let i = 0; i < N; i++) {
      const k = this.foldK(i, p.t, p.foldT0);
      const f = F.pos[i].clone().multiplyScalar(S).applyQuaternion(rot).add(p.centre);
      // a little arc on the way in (they fly, not slide)
      const lift = Math.sin(Math.PI * clamp01(k)) * 0.12;
      this.P[i].copy(str[i]).lerp(f, k);
      this.P[i].y += lift * (1 - k);
      this.blueK[i] = clamp01(k);
      anyFold = Math.max(anyFold, clamp01(k));
      allFold = Math.min(allFold, clamp01(k));
    }
    // beads: full on the string, gone into the ribbon once folded (each shrinks with its own snap)
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < N; i++) {
      const r = PROTEIN.beadR * (p.beadScale ?? 1) * (1 - smooth(this.blueK[i] * 1.6));
      m4.compose(this.P[i], q, new THREE.Vector3(r, r, r));
      this.beads.setMatrixAt(i, m4);
    }
    this.beads.instanceMatrix.needsUpdate = true;
    this.beads.visible = allFold < 0.999;
    this.buildTube(rot, S);
    const u = this.ribMat.uniforms;
    u.uKeyPos.value.copy(p.key);
    u.uKeyCol.value.copy(p.keyCol ?? new THREE.Color(1, 1, 1));
    u.uGlow.value = p.glow ?? 1;
    u.uTime.value = p.t;
    u.uFill.value = p.fill ?? 0.02;
    void anyFold;
  }

  residueWorld(i: number) {
    return this.P[Math.max(0, Math.min(this.N - 1, i))].clone();
  }

  /** the tube through P: brass wire where a residue is still on the string, the cartoon ribbon where it has folded */
  private buildTube(rot: THREE.Quaternion, S: number) {
    const N = this.N;
    const F = this.fold;
    // guide points: strands are smoothed (no zigzag), helices follow the CA spiral
    const G: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) {
      if (F.ss[i] === 'E' && i > 0 && i < N - 1 && this.blueK[i] > 0) {
        const sm = this.P[i - 1].clone().add(this.P[i].clone().multiplyScalar(2)).add(this.P[i + 1]).multiplyScalar(0.25);
        G.push(this.P[i].clone().lerp(sm, this.blueK[i]));
      } else G.push(this.P[i].clone());
    }
    const curve = new THREE.CatmullRomCurve3(G, false, 'centripetal');
    const M = (N - 1) * SUB + 1;
    const pos = this.pos;
    const blue = this.aBlue;
    let prevN = new THREE.Vector3(0, 0, 1);
    const tmp = new THREE.Vector3();
    for (let m = 0; m < M; m++) {
      const u = m / (M - 1);
      const c = curve.getPoint(u);
      const T = curve.getTangent(u).normalize();
      const fi = Math.min(N - 1, m / SUB);
      const i0 = Math.floor(fi);
      const i1 = Math.min(N - 1, i0 + 1);
      const fr = fi - i0;
      const bk = this.blueK[i0] * (1 - fr) + this.blueK[i1] * fr;
      // the face normal: per residue (H radial, E sheet), rotated with the model, blended along the span
      const n0 = F.nrm[i0].clone().applyQuaternion(rot);
      const n1 = F.nrm[i1].clone().applyQuaternion(rot);
      if (n1.dot(n0) < 0) n1.negate();
      let nf = n0.lerp(n1, fr);
      const ssA = F.ss[i0];
      const ssB = F.ss[i1];
      const coil = (ssA === 'C' ? 1 - fr : 0) + (ssB === 'C' ? fr : 0);
      // coils (and the whole string) use a transported frame
      tmp.copy(prevN).sub(T.clone().multiplyScalar(prevN.dot(T)));
      if (tmp.lengthSq() < 1e-6) tmp.set(1, 0, 0).sub(T.clone().multiplyScalar(T.x));
      tmp.normalize();
      if (nf.dot(tmp) < 0) nf.negate();
      nf = tmp.clone().lerp(nf.sub(T.clone().multiplyScalar(nf.dot(T))).normalize(), bk * (1 - coil)).normalize();
      prevN.copy(nf);
      const wd = T.clone().cross(nf).normalize();
      // widths (ångström → world) of the folded cartoon
      let w = 0.35;
      let h = 0.35;
      const isH = (ssA === 'H' ? 1 - fr : 0) + (ssB === 'H' ? fr : 0);
      const isE = (ssA === 'E' ? 1 - fr : 0) + (ssB === 'E' ? fr : 0);
      w = 0.35 * coil + 1.25 * isH + 1.35 * isE;
      h = 0.35 * coil + 0.22 * isH + 0.26 * isE;
      if (ssA === 'E' && F.arrow[i0]) {
        // the arrowhead: wide at the base, tapering to the tip
        w = 2.3 * (1 - fr) + 0.35 * fr;
        h = 0.26 * (1 - fr) + 0.35 * fr;
      }
      const wf = w * S;
      const hf = h * S;
      const wire = PROTEIN.wireR * this.wireK;
      const ww = wire + (wf - wire) * bk;
      const hh = wire + (hf - wire) * bk;
      const flat = bk * (1 - coil);
      const ex = 1 - 0.75 * flat;
      for (let k = 0; k < K; k++) {
        const a = (k / K) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const x = Math.sign(ca) * Math.pow(Math.abs(ca), ex) * ww;
        const y = Math.sign(sa) * Math.pow(Math.abs(sa), ex) * hh;
        const o = (m * K + k) * 3;
        pos[o] = c.x + wd.x * x + nf.x * y;
        pos[o + 1] = c.y + wd.y * x + nf.y * y;
        pos[o + 2] = c.z + wd.z * x + nf.z * y;
        blue[m * K + k] = smooth(bk);
      }
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aBlue as THREE.BufferAttribute).needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}
