import * as THREE from 'three';
import { fillFitted } from '../kit/fit.ts';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Scoop, Cone, scoopReady } from './ic-scoop.ts';
import { IC } from '../songs/icecream/palette.ts';

/**
 * THE MUSIC BOX (No. 05 "Ice Cream"; builder B). It bookends the film: the
 * intro winds it with a brass key engraved TRAIN, you expect a ballerina, and
 * up pops an ice-cream cone; the outro winds it down and shuts it. Builder E
 * may cameo it detuned in the bridge.
 *
 * A candy-chrome product: pink lacquer (clearcoat) on brass bun feet, a lid
 * hinged at the back with an oval MIRROR inside (a real Reflector: it shows
 * the figurine) framed by quilted mint satin, a glass case over a real
 * movement (open, framed by a brass rail: a pinned brass cylinder turning past a steel comb whose teeth
 * pluck on the song's own jingle notes, a spring barrel, a spinning
 * governor fan), the spindle stage with an iris trapdoor, and the brass
 * wind-up key on the right side (+x) engraved TRAIN.
 *
 * ---------------------------------------------------------------- API
 *   const box = new MusicBox(renderer?, { keyWord, plateText, env })  // renderer: for the live
 *                                            //   mirror (omit = none); keyWord: the key's engraving;
 *                                            //   plateText: the maker's plate on the comb (copy.ts);
 *                                            //   env: the reflection map (also setEnv)
 *   await box.ready                          // sculpts and textures are built
 *   group.add(box.group)                     // origin: centre of the footprint on the
 *                                            //   table (y = 0); +y up, front faces +z, key on +x
 *   box.setEnv(icStudio(renderer), 1)        // reflections (always assign: the r186 env gotcha)
 *   box.setTune(notes, angleAt)              // pins on the cylinder so each note's pin reaches
 *                                            //   the comb exactly at note.t, given the cylinder
 *                                            //   angle function angleAt(t) (turns)
 *   box.update(t, pose)                      // pure function of (t, pose); call per sub-frame
 *   box.anchor(name, out?)                   // world-space point: 'key' | 'keyFace' | 'lid' |
 *                                            //   'mirror' | 'spindle' | 'cone' | 'scoopTop' |
 *                                            //   'comb' | 'front' | 'top'
 *   box.D                                    // dimensions (world units; the box is 2.0 wide)
 *   box.figurine                             // the ConeFigurine riding the spindle
 *
 *   MusicBoxPose (all optional; defaults = closed, still):
 *     key       key rotation in turns (any real; 1 = a full turn)
 *     lid       0 closed .. 1 open (105°); values past 1 overshoot
 *     cylinder  cylinder angle in turns (pass the same angleAt(t) given to setTune)
 *     cone      0 hidden in the box .. 1 standing on the spindle (overshoot allowed)
 *     spin      figurine spin in turns
 *     iris      0 shut .. 1 open (the trapdoor round the spindle; default follows cone)
 *     coneGlow  0..1 the top scoop glows Cherenkov blue (the AI's ice cream, outro)
 *     detune    0..1 the bridge cameo: the comb wobbles off its notes, the cylinder stutters
 *     stars     0..1 the mirror shows stars (the intro's push through the mirror into space)
 *     glint     0..1 extra sparkle on the brass (a click)
 *     governor  governor fan speed (turns/s; default follows the cylinder)
 *
 * Helpers:
 *   icStudio(renderer, look)   'candy' (softboxes for lacquer, chrome, scoops) | 'space'
 *                              (a sun, the Earth's glow, black): a PMREM env map, cached
 *   jingleNotes(clock, t0, t1) the music-box notes in a window, found from the take's
 *                              high-band onsets (timing.json env), each assigned a tooth
 *   ConeFigurine               the spinning ice-cream-cone figurine (also usable alone,
 *                              e.g. on a shelf): builder A's waffle cone, strawberry and
 *                              mint scoops (ic-scoop), the mint turning into the AI's scoop
 */

// ================================================================ studio env
const envCache = new WeakMap<THREE.WebGLRenderer, Map<string, THREE.Texture>>();
export type StudioLook = 'candy' | 'space' | 'canopy';

/** a PMREM environment for the film's materials: big soft light boxes (candy) or a sun and the Earth (space) */
export function icStudio(renderer: THREE.WebGLRenderer, look: StudioLook = 'candy'): THREE.Texture {
  let m = envCache.get(renderer);
  if (!m) envCache.set(renderer, (m = new Map()));
  const hit = m.get(look);
  if (hit) return hit;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const card = (w: number, h: number, pos: [number, number, number], col: THREE.ColorRepresentation, k: number, round = false) => {
    const g = round ? new THREE.CircleGeometry(w / 2, 48) : new THREE.PlaneGeometry(w, h);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    mesh.position.set(...pos);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
    return mesh;
  };
  if (look === 'candy') {
    // overhead softbox, a key box front-left, two strip lights behind (pink, mint), a faint warm floor bounce
    card(5, 3.2, [0, 6, 0.5], 0xfff6ee, 1.6);
    card(2.6, 3.4, [-4.2, 2.6, 3.4], 0xfff1e6, 2.4);
    card(0.7, 5, [4.4, 1.6, -2.6], 0xffb8d8, 1.8);
    card(0.7, 5, [-4.6, 1.2, -3.2], 0xb4ffe4, 1.3);
    card(1.8, 1.8, [3.6, 3.2, 3.6], 0xffffff, 1.1, true);
    // a top-back strip: horizontal metal (the comb's teeth, brass trims) glints when seen from the front
    card(6, 2.2, [0, 4.2, -5], 0xfff4ee, 1.9);
    const floor = card(14, 14, [0, -4, 0], 0x7fdcbc, 0.02);
    floor.lookAt(0, 0, 0);
  } else if (look === 'canopy') {
    // for clear glass: 'space' without the sun and the overhead softbox. Glass over the characters shows their reflections as
    // veils (the sun lay on the little alien's body as a white smear); the bright horizon still draws the rim
    const earth = card(30, 30, [0, -7, 0], 0x4f86d8, 0.55, true);
    earth.lookAt(0, 0, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const band = card(4.2, 0.9, [Math.cos(a) * 7, -0.9, Math.sin(a) * 7], 0xdfeeff, 1.6);
      band.lookAt(0, -0.9, 0);
    }
    card(1.2, 4, [-4.5, 3, -3.5], 0xff9cc8, 0.8);
  } else {
    // space: a hard sun, the Earth's blue-white glow filling the lower hemisphere, a bright horizon
    // band all round (the limb: chrome reads as a line of light across its curve), black above
    card(1.6, 1.6, [-6, 3, 4], 0xfff4e4, 40, true);
    card(3, 3, [-6.5, 2.2, 3.6], 0xffeedd, 1.0, true);
    const earth = card(30, 30, [0, -7, 0], 0x4f86d8, 0.55, true);
    earth.lookAt(0, 0, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const band = card(4.2, 0.9, [Math.cos(a) * 7, -0.9, Math.sin(a) * 7], 0xdfeeff, 1.6);
      band.lookAt(0, -0.9, 0);
    }
    card(2.4, 1.2, [5, 1.5, -4], 0xffc6e2, 0.9);
    // an ad's overhead softbox (chrome tops need something to mirror) and a pink kicker
    card(6, 3, [0.5, 7, 1], 0xfff3ea, 0.9);
    card(1.2, 4, [-4.5, 3, -3.5], 0xff9cc8, 0.8);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(scene, 0.035).texture;
  pm.dispose();
  scene.traverse((o) => {
    const mm = o as THREE.Mesh;
    if (mm.isMesh) {
      mm.geometry.dispose();
      (mm.material as THREE.Material).dispose();
    }
  });
  m.set(look, tex);
  return tex;
}

/** set envMap + intensity on every standard/physical material under `root` */
export function applyIcEnv(root: THREE.Object3D, env: THREE.Texture, k = 1) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const s = mat as THREE.MeshStandardMaterial;
      if (s && (s.isMeshStandardMaterial || (s as unknown as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial)) {
        s.envMap = env;
        if (s.userData.envK === undefined) s.userData.envK = s.envMapIntensity;
        s.envMapIntensity = s.userData.envK * k;
        s.needsUpdate = true;
      }
    }
  });
}

// ================================================================ jingle notes
export interface Note {
  t: number;
  /** comb tooth 0 (bass, left) .. N_TEETH-1 (treble, right) */
  tooth: number;
}
export const N_TEETH = 18;
interface ClockLike {
  audio: { env?: { fps: number; high: number[]; mid: number[] } };
}
/**
 * The music box's notes in [t0, t1]: peaks of the high band's rise (the box's
 * plucks are bright and percussive), min gap 0.1 s. Each gets a tooth from
 * how bright the note is against the mid band (a rough melodic contour), so
 * neighbouring notes pluck neighbouring-ish teeth the way a tune would.
 */
export function jingleNotes(clock: ClockLike, t0: number, t1: number, thresh = 0.06): Note[] {
  const env = clock.audio.env;
  if (!env) {
    // fallback: steady eighth notes at 128 BPM
    const out: Note[] = [];
    for (let t = t0; t < t1; t += 60 / 128 / 2) out.push({ t, tooth: 4 + Math.floor(hashN(t * 7.1) * 10) });
    return out;
  }
  const { fps, high, mid } = env;
  const out: Note[] = [];
  const a = Math.max(2, Math.floor(t0 * fps));
  const b = Math.min(high.length - 1, Math.ceil(t1 * fps));
  let last = -1;
  for (let i = a; i < b; i++) {
    const f0 = high[i - 1] - high[i - 2];
    const f1 = high[i] - high[i - 1];
    const f2 = high[i + 1] - high[i];
    if (f1 > thresh && f1 >= f0 && f1 >= f2) {
      const t = (i - 0.5) / fps;
      if (last >= 0 && t - last < 0.1) continue;
      last = t;
      const pk = Math.max(high[i], high[i + 1] ?? 0);
      const md = Math.max(mid[i], mid[i + 1] ?? 0) + 1e-3;
      const bright = Math.min(1, Math.max(0, (pk / (pk + md) - 0.35) / 0.4));
      const tooth = Math.round(2 + bright * (N_TEETH - 5) + (hashN(i * 0.37) - 0.5) * 2);
      out.push({ t, tooth: Math.max(0, Math.min(N_TEETH - 1, tooth)) });
    }
  }
  return out;
}
const hashN = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ================================================================ small builders
function rrDraw(path: THREE.Path, w: number, h: number, r: number) {
  const x = -w / 2;
  const y = -h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x + w, y + h - r);
  path.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  path.lineTo(x + r, y + h);
  path.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x, y + r);
  path.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}
/** a rounded rectangle shape centred on the origin */
export const rrShape = (w: number, h: number, r: number) => rrDraw(new THREE.Shape(), w, h, r) as THREE.Shape;
/** the same as a hole path */
export const rrPath = (w: number, h: number, r: number) => rrDraw(new THREE.Path(), w, h, r);

/** a tileable normal map from a height function h(u, v) in 0..1 */
export function normalMapFrom(w: number, h: number, fn: (u: number, v: number) => number, strength = 2): THREE.DataTexture {
  const H = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) H[i + j * w] = fn(i / w, j / h);
  const d = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const l = H[((i - 1 + w) % w) + j * w];
      const r = H[((i + 1) % w) + j * w];
      const dn = H[i + ((j - 1 + h) % h) * w];
      const up = H[i + ((j + 1) % h) * w];
      const nx = (l - r) * strength;
      const ny = (dn - up) * strength;
      const nl = Math.hypot(nx, ny, 1);
      const k = (i + j * w) * 4;
      d[k] = Math.round(((nx / nl) * 0.5 + 0.5) * 255);
      d[k + 1] = Math.round(((ny / nl) * 0.5 + 0.5) * 255);
      d[k + 2] = Math.round(((1 / nl) * 0.5 + 0.5) * 255);
      d[k + 3] = 255;
    }
  const tex = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const phys = (o: THREE.MeshPhysicalMaterialParameters & { envK?: number }) => {
  const { envK, ...rest } = o;
  const m = new THREE.MeshPhysicalMaterial(rest);
  m.userData.envK = envK ?? 1;
  return m;
};

// ================================================================ the figurine
/** cone figurine dimensions (world units at scale 1) */
export const FIG = {
  /** cone height (its tip sits on the base disc) */
  coneH: 0.36,
  /** strawberry scoop radius (builder A's Scoop is radius 1: this is its scale) */
  pinkR: 0.13,
  mintR: 0.112,
  /** the base disc under the tip (the ballerina's peg) */
  baseH: 0.03,
  /** the top of the top scoop above the figurine's origin (filled in by the constructor) */
  topY: 0.7,
};

/**
 * THE CONE FIGURINE: the film's own ice cream (builder A's ic-scoop: a waffle
 * cone with real relief, a strawberry scoop, a mint-chip scoop on top, drips),
 * standing on a little brass base disc like a music-box ballerina. For the
 * outro the top scoop becomes the AI's scoop (Cherenkov, glowing): `glow` > 0
 * swaps the mint scoop for builder A's 'ai' scoop. Origin at the bottom of the
 * base disc; +y up.
 */
export class ConeFigurine {
  readonly group = new THREE.Group();
  readonly spinner = new THREE.Group();
  readonly ready: Promise<void>;
  private pink: Scoop | null = null;
  private mint: Scoop | null = null;
  private ai: Scoop | null = null;
  private topSeat = 0;
  private rimDir = new THREE.Vector3(0.6, 0.45, -0.6).normalize();
  constructor(opts: { env?: THREE.Texture } = {}) {
    this.group.add(this.spinner);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.062, FIG.baseH, 40), phys({ color: 0xe0ad58, metalness: 1, roughness: 0.25 }));
    base.position.y = FIG.baseH / 2;
    base.castShadow = true;
    this.spinner.add(base);
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.03, 16), phys({ color: 0xe0ad58, metalness: 1, roughness: 0.25 }));
    peg.position.y = FIG.baseH + 0.012;
    this.spinner.add(peg);
    this.ready = (async () => {
      await scoopReady();
      const env = opts.env;
      const s = FIG.coneH / 2.6;
      const cone = new Cone({ env, height: 2.6, rim: 0.86 });
      cone.group.scale.setScalar(s);
      const rimY = FIG.baseH + FIG.coneH;
      cone.group.position.y = rimY;
      this.spinner.add(cone.group);
      this.pink = new Scoop({ flavour: 'strawberry', seed: 3, drips: 3, env });
      this.mint = new Scoop({ flavour: 'mint', seed: 6, drips: 0, env });
      this.ai = new Scoop({ flavour: 'ai', seed: 6, drips: 0, env });
      const pinkSeat = rimY - 0.012;
      this.topSeat = pinkSeat + this.pink.height * FIG.pinkR * 0.84;
      FIG.topY = this.topSeat + this.mint.height * FIG.mintR;
      this.spinner.add(this.pink.group, this.mint.group, this.ai.group);
      this.pink.set({ pos: { x: 0, y: pinkSeat, z: 0 }, scale: FIG.pinkR, rotY: 0.4, drip: 0.7, rimDir: this.rimDir });
      this.mint.set({ pos: { x: 0, y: this.topSeat, z: 0 }, scale: FIG.mintR, rotY: 2.1, drip: 0.5, rimDir: this.rimDir });
      this.ai.set({ pos: { x: 0, y: this.topSeat, z: 0 }, scale: FIG.mintR, rotY: 2.1, drip: 0.5, glow: 1, rimDir: this.rimDir, visible: false });
      this.spinner.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = true;
          m.receiveShadow = true;
        }
      });
    })();
  }
  /** spin in turns; glow 0..1 (the top scoop is the AI's, glowing); wobble 0..1 (a spring sway after the pop); rimDir: the back light (world) */
  update(o: { spin?: number; glow?: number; wobble?: number; t?: number; rimDir?: THREE.Vector3Like } = {}) {
    this.spinner.rotation.y = (o.spin ?? 0) * Math.PI * 2;
    const w = o.wobble ?? 0;
    const tt = o.t ?? 0;
    this.spinner.rotation.x = w * 0.12 * Math.sin(tt * 19);
    this.spinner.rotation.z = w * 0.12 * Math.cos(tt * 17);
    if (o.rimDir) this.rimDir.set(o.rimDir.x, o.rimDir.y, o.rimDir.z).normalize();
    const g = o.glow ?? 0;
    if (this.mint && this.ai && this.pink) {
      const blue = g > 0.001;
      this.mint.set({ pos: { x: 0, y: this.topSeat, z: 0 }, scale: FIG.mintR, rotY: 2.1, drip: 0.5, rimDir: this.rimDir, time: tt, visible: !blue });
      this.ai.set({ pos: { x: 0, y: this.topSeat, z: 0 }, scale: FIG.mintR, rotY: 2.1, drip: 0.5, glow: g, rimDir: this.rimDir, time: tt, visible: blue });
      this.pink.set({ pos: { x: 0, y: this.topSeat - this.pink.height * FIG.pinkR * 0.84, z: 0 }, scale: FIG.pinkR, rotY: 0.4, drip: 0.7, rimDir: this.rimDir, time: tt });
    }
  }
  /** world position of the top of the top scoop */
  topPoint(out = new THREE.Vector3()) {
    return this.spinner.localToWorld(out.set(0, FIG.topY, 0));
  }
}

// ================================================================ the box
export interface MusicBoxPose {
  key: number;
  lid: number;
  cylinder: number;
  cone: number;
  spin: number;
  iris: number;
  coneGlow: number;
  detune: number;
  stars: number;
  glint: number;
  governor: number;
}

/** dimensions (world units: the box is 2.0 wide, about 20 cm) */
const D = {
  w: 2.0,
  d: 1.36,
  /** top of the body (the interior floor) */
  top: 0.98,
  bodyY0: 0.2,
  lidH: 0.28,
  lidT: 0.06,
  wall: 0.075,
  hingeZ: -0.68,
  /** the stage (spindle) centre */
  stageZ: -0.16,
  stageR: 0.3,
  holeR: 0.1,
  /** the key's shaft centre on the right side */
  keyY: 0.6,
  keyZ: 0.04,
  /** the movement under glass */
  caseZ0: 0.2,
  caseZ1: 0.58,
  caseH: 0.17,
  cylX0: -0.5,
  cylX1: 0.42,
  cylR: 0.066,
  cylY: 0.098,
  cylZ: 0.33,
  lidOpen: (105 * Math.PI) / 180,
};

export class MusicBox {
  readonly group = new THREE.Group();
  readonly D = D;
  readonly ready: Promise<void>;
  readonly figurine: ConeFigurine;
  readonly lidPivot = new THREE.Group();
  readonly keyPivot = new THREE.Group();
  readonly cylinder = new THREE.Group();
  readonly mirror: THREE.Mesh;
  private teeth: THREE.InstancedMesh;
  private pins: THREE.InstancedMesh | null = null;
  private toothX: number[] = [];
  private toothLen: number[] = [];
  private notesByTooth: number[][] = [];
  private irisL = new THREE.Group();
  private irisR = new THREE.Group();
  private coneRise = new THREE.Group();
  private spindleCap: THREE.Mesh;
  private governor = new THREE.Group();
  private barrel: THREE.Mesh;
  private lacquer: THREE.MeshPhysicalMaterial;
  private pinMat = phys({ color: 0xf2f4f8, metalness: 1, roughness: 0.12, envK: 1.4 });
  private brass: THREE.MeshPhysicalMaterial;
  private keyMat: THREE.MeshPhysicalMaterial;
  private plateMat: THREE.MeshPhysicalMaterial;
  private mirrorU: Record<string, THREE.IUniform>;
  private combY = 0;
  private combZ = 0;
  private combAngle = 0;
  private _m = new THREE.Matrix4();
  private _q = new THREE.Quaternion();
  private _v = new THREE.Vector3();
  private _s = new THREE.Vector3();

  constructor(renderer?: THREE.WebGLRenderer, opts: { keyWord?: string; plateText?: string; env?: THREE.Texture } = {}) {
    const g = this.group;
    this.lacquer = phys({ color: new THREE.Color(IC.pink).lerp(new THREE.Color(IC.pinkDeep), 0.62).multiplyScalar(0.88), roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.025, envK: 1.5 });
    const lacquerDeep = phys({ color: new THREE.Color(IC.pinkDeep).multiplyScalar(0.62), roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.03, envK: 1.5 });
    this.brass = phys({ color: 0xe4b25e, metalness: 1, roughness: 0.2, envK: 1.1 });
    const darkBrass = phys({ color: 0xa9783a, metalness: 1, roughness: 0.32 });
    const steel = phys({ color: 0xeef2f6, metalness: 1, roughness: 0.16, envK: 1.6 });
    const satinN = normalMapFrom(256, 256, (u, v) => {
      // quilted diamonds: buttons at the diamond corners, soft pillows between
      const a = u + v;
      const b = u - v;
      const fa = Math.abs(((a * 4) % 1 + 1) % 1 - 0.5);
      const fb = Math.abs(((b * 4) % 1 + 1) % 1 - 0.5);
      return Math.pow(Math.min(fa, fb) * 2, 0.6);
    }, 6);
    const satin = phys({ color: new THREE.Color(IC.mint).lerp(new THREE.Color('#FFFFFF'), 0.18), roughness: 0.42, sheen: 1, sheenColor: new THREE.Color('#F2FFF9'), sheenRoughness: 0.28, normalMap: satinN, normalScale: new THREE.Vector2(0.9, 0.9), envK: 0.6 });
    satinN.repeat.set(3, 2);
    const satinFlat = phys({ color: new THREE.Color(IC.mint).lerp(new THREE.Color('#FFFFFF'), 0.12), roughness: 0.45, sheen: 1, sheenColor: new THREE.Color('#F2FFF9'), sheenRoughness: 0.3, envK: 0.5 });

    // ---- feet, plinth, body
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 20), this.brass);
      f.scale.set(1, 0.75, 1);
      f.position.set(sx * (D.w / 2 - 0.1), 0.056, sz * (D.d / 2 - 0.1));
      g.add(f);
    }
    const plinth = new THREE.Mesh(new RoundedBoxGeometry(D.w + 0.1, 0.11, D.d + 0.1, 5, 0.045), lacquerDeep);
    plinth.position.y = 0.11 + 0.055 - 0.01;
    g.add(plinth);
    const bodyH = D.top - D.bodyY0;
    const body = new THREE.Mesh(new RoundedBoxGeometry(D.w, bodyH, D.d, 6, 0.06), this.lacquer);
    body.position.y = D.bodyY0 + bodyH / 2;
    g.add(body);
    // brass beading at the foot of the body and the lid seam
    const bead = (y: number, s = 1) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(D.w + 0.018 * s, 0.022, D.d + 0.018 * s, 4, 0.011), this.brass);
      m.position.y = y;
      g.add(m);
    };
    bead(D.bodyY0 + 0.03);
    bead(D.top - 0.016);
    // gold pinstripe panel on the front and sides (a thin raised brass ring)
    const stripe = (w: number, h: number, pos: THREE.Vector3, rotY: number) => {
      const s = rrShape(w, h, 0.05);
      s.holes.push(rrPath(w - 0.016, h - 0.016, 0.045));
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false, curveSegments: 10 }), this.brass);
      m.position.copy(pos);
      m.rotation.y = rotY;
      g.add(m);
    };
    stripe(D.w - 0.3, bodyH - 0.26, new THREE.Vector3(0, D.bodyY0 + bodyH / 2 + 0.01, D.d / 2 + 0.001), 0);
    stripe(D.d - 0.3, bodyH - 0.26, new THREE.Vector3(-D.w / 2 - 0.001, D.bodyY0 + bodyH / 2 + 0.01, 0), -Math.PI / 2);
    // the front clasp and keyhole
    const clasp = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.12, 0.03, 3, 0.012), this.brass);
    clasp.position.set(0, D.top - 0.07, D.d / 2 + 0.012);
    g.add(clasp);
    const kh = new THREE.Mesh(new THREE.CircleGeometry(0.014, 20), new THREE.MeshBasicMaterial({ color: 0x0a0604 }));
    kh.position.set(0, D.top - 0.075, D.d / 2 + 0.028);
    g.add(kh);

    // ---- interior: satin floor, the stage, the iris trapdoor
    const floor = new THREE.Mesh(new THREE.ShapeGeometry(rrShape(D.w - 2 * D.wall, D.d - 2 * D.wall, 0.03), 8), satin);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = D.top + 0.002;
    // UVs of the floor for the quilt
    {
      const uv = floor.geometry.getAttribute('uv') as THREE.BufferAttribute;
      const p = floor.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 0.9, p.getY(i) / 0.9);
    }
    floor.receiveShadow = true;
    g.add(floor);
    // inner walls of the rim (above the floor, under the lid) in brass-trimmed satin
    const rimS = rrShape(D.w, D.d, 0.06);
    rimS.holes.push(rrPath(D.w - 2 * D.wall, D.d - 2 * D.wall, 0.03));
    const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(rimS, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10 }), this.lacquer);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = D.top - 0.004;
    g.add(rim);
    // the stage: a brass ring, a pink lacquer disc, the hole
    const stage = new THREE.Group();
    stage.position.set(0, D.top, D.stageZ);
    g.add(stage);
    const ringS = new THREE.Shape();
    ringS.absarc(0, 0, D.stageR, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, D.holeR + 0.012, 0, Math.PI * 2, true);
    ringS.holes.push(hole);
    const disc = new THREE.Mesh(new THREE.ExtrudeGeometry(ringS, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 3, curveSegments: 48 }), this.lacquer);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.004;
    stage.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(D.stageR + 0.004, 0.012, 12, 96), this.brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.012;
    stage.add(ring);
    const holeRing = new THREE.Mesh(new THREE.TorusGeometry(D.holeR + 0.012, 0.008, 10, 64), this.brass);
    holeRing.rotation.x = Math.PI / 2;
    holeRing.position.y = 0.018;
    stage.add(holeRing);
    const pit = new THREE.Mesh(new THREE.CircleGeometry(D.holeR + 0.013, 48), new THREE.MeshBasicMaterial({ color: 0x050304 }));
    pit.rotation.x = -Math.PI / 2;
    pit.position.y = 0.006;
    stage.add(pit);
    // iris: two half discs hinged at the hole's edge, opening down into the pit
    const half = new THREE.Shape();
    half.absarc(0, 0, D.holeR + 0.008, -Math.PI / 2, Math.PI / 2, false);
    half.lineTo(0, -D.holeR - 0.008);
    const halfG = new THREE.ExtrudeGeometry(half, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.003, bevelSegments: 2, curveSegments: 24 });
    halfG.rotateX(-Math.PI / 2);
    for (const [grp, side] of [
      [this.irisL, -1],
      [this.irisR, 1],
    ] as const) {
      const leaf = new THREE.Mesh(halfG, lacquerDeep);
      // leaf's straight edge on the hole's centre line; hinge at the outer rim
      leaf.position.x = side < 0 ? D.holeR + 0.008 : -(D.holeR + 0.008);
      if (side < 0) leaf.rotation.y = Math.PI;
      const hinge = new THREE.Group();
      hinge.position.set(side * (D.holeR + 0.008), 0.01, 0);
      hinge.add(leaf);
      grp.add(hinge);
      stage.add(grp);
    }
    // the spindle cap (where a ballerina's peg would go) and the rising figurine
    this.spindleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.03, 32), this.brass);
    this.spindleCap.position.y = 0.0;
    stage.add(this.coneRise);
    this.figurine = new ConeFigurine({ env: opts.env });
    this.coneRise.add(this.figurine.group);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.2, 12), darkBrass);
    post.position.y = -0.6;
    this.coneRise.add(post);
    stage.add(this.spindleCap);

    // ---- the movement under glass
    const mv = new THREE.Group();
    mv.position.set(0, D.top, 0);
    g.add(mv);
    // the bedplate: black lacquer, so the bright steel teeth read against it
    const bed = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.022, D.caseZ1 - D.caseZ0 - 0.04, 3, 0.008), phys({ color: 0x0c0a0d, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, envK: 1 }));
    bed.position.set(-0.02, 0.013, (D.caseZ0 + D.caseZ1) / 2);
    mv.add(bed);
    // cylinder: brass drum on an x axle, with end bearings
    this.cylinder.position.set((D.cylX0 + D.cylX1) / 2, D.cylY, D.cylZ);
    mv.add(this.cylinder);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(D.cylR, D.cylR, D.cylX1 - D.cylX0, 64, 1), phys({ color: 0xe8bd6a, metalness: 1, roughness: 0.16 }));
    drum.rotation.z = Math.PI / 2;
    this.cylinder.add(drum);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, D.cylX1 - D.cylX0 + 0.16, 12), steel);
    axle.rotation.z = Math.PI / 2;
    this.cylinder.add(axle);
    for (const x of [D.cylX0 - 0.05, D.cylX1 + 0.05]) {
      const brk = new THREE.Mesh(new RoundedBoxGeometry(0.03, D.cylY + 0.03, 0.08, 2, 0.008), this.brass);
      brk.position.set(x, D.cylY / 2 + 0.01, D.cylZ);
      mv.add(brk);
    }
    // comb: a steel block with N teeth reaching back to the drum (bass left = long)
    this.combAngle = Math.PI * 0.5 + 0.32; // where the tips touch the drum (angle about +x, from +y toward +z)
    const tipY = D.cylY + Math.cos(this.combAngle) * (D.cylR + 0.004);
    const tipZ = D.cylZ + Math.sin(this.combAngle) * (D.cylR + 0.004);
    this.combY = tipY;
    this.combZ = tipZ;
    const combZ0 = D.caseZ1 - 0.07;
    const block = new THREE.Mesh(new RoundedBoxGeometry(D.cylX1 - D.cylX0 + 0.06, 0.05, 0.08, 3, 0.01), steel);
    block.position.set((D.cylX0 + D.cylX1) / 2, tipY + 0.012, combZ0 + 0.03);
    mv.add(block);
    const screwG = new THREE.CylinderGeometry(0.011, 0.011, 0.008, 16);
    for (const x of [D.cylX0 + 0.03, D.cylX0 + 0.11, D.cylX1 - 0.11, D.cylX1 - 0.03]) {
      const s = new THREE.Mesh(screwG, darkBrass);
      s.position.set(x, tipY + 0.04, combZ0 + 0.03);
      mv.add(s);
    }
    // the maker's plate on the comb's base (engraved; its text arrives with the fonts, see `ready`)
    this.plateMat = phys({ color: 0xe4b25e, metalness: 1, roughness: 0.22, envK: 1.2 });
    const plate = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.004, 0.052, 2, 0.0018), this.brass);
    plate.position.set((D.cylX0 + D.cylX1) / 2, tipY + 0.0385, combZ0 + 0.03);
    mv.add(plate);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.585, 0.0514), this.plateMat);
    face.rotation.x = -Math.PI / 2;
    face.position.set(plate.position.x, plate.position.y + 0.00205, plate.position.z);
    mv.add(face);
    const pitch = (D.cylX1 - D.cylX0 - 0.03) / N_TEETH;
    const toothG = new THREE.BoxGeometry(pitch * 0.56, 0.009, 1);
    toothG.translate(0, 0, -0.5);
    this.teeth = new THREE.InstancedMesh(toothG, steel, N_TEETH);
    this.teeth.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N_TEETH * 3).fill(1), 3);
    for (let i = 0; i < N_TEETH; i++) {
      this.toothX.push(D.cylX0 + 0.015 + pitch * (i + 0.5));
      this.toothLen.push(combZ0 - tipZ);
      this.notesByTooth.push([]);
    }
    mv.add(this.teeth);
    // spring barrel (right, under the key) and the governor fan (left)
    this.barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.11, 48), darkBrass);
    this.barrel.rotation.z = Math.PI / 2;
    this.barrel.position.set(0.6, 0.09, 0.34);
    mv.add(this.barrel);
    const barrelTeeth = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.006, 6, 64), this.brass);
    barrelTeeth.rotation.y = Math.PI / 2;
    barrelTeeth.position.set(0.545, 0.09, 0.34);
    mv.add(barrelTeeth);
    this.governor.position.set(-0.66, 0.1, 0.36);
    mv.add(this.governor);
    const fanG = new THREE.BoxGeometry(0.004, 0.07, 0.03);
    for (let k = 0; k < 2; k++) {
      const blade = new THREE.Mesh(fanG, steel);
      blade.position.y = k ? 0.035 : -0.035;
      this.governor.add(blade);
    }
    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.05, 12), this.brass);
    fanHub.rotation.z = Math.PI / 2;
    this.governor.add(fanHub);
    // the movement's brass rail
    const cw = 1.64;
    const bar = (len: number, axis: 'x' | 'y' | 'z', pos: [number, number, number]) => {
      const sz: [number, number, number] = axis === 'x' ? [len, 0.016, 0.016] : axis === 'y' ? [0.016, len, 0.016] : [0.016, 0.016, len];
      const m = new THREE.Mesh(new RoundedBoxGeometry(...sz, 2, 0.006), this.brass);
      m.position.set(...pos);
      mv.add(m);
    };
    // an open movement: a low brass rail round it (no glass, so macro shots look straight in)
    for (const z of [D.caseZ0 + 0.008, D.caseZ1 - 0.008]) bar(cw, 'x', [-0.02, 0.008, z]);
    for (const x of [-0.02 - cw / 2, -0.02 + cw / 2]) bar(0.05, 'y', [x, 0.025, D.caseZ1 - 0.008]);

    // ---- the lid: hollow, hinged at the back, mirror inside
    this.lidPivot.position.set(0, D.top, D.hingeZ);
    g.add(this.lidPivot);
    const lid = new THREE.Group();
    lid.position.z = -D.hingeZ;
    this.lidPivot.add(lid);
    const wallS = rrShape(D.w, D.d, 0.06);
    wallS.holes.push(rrPath(D.w - 2 * D.wall, D.d - 2 * D.wall, 0.03));
    const walls = new THREE.Mesh(new THREE.ExtrudeGeometry(wallS, { depth: D.lidH - D.lidT, bevelEnabled: false, curveSegments: 10 }), this.lacquer);
    walls.rotation.x = -Math.PI / 2;
    lid.add(walls);
    const lidTop = new THREE.Mesh(new RoundedBoxGeometry(D.w + 0.03, D.lidT, D.d + 0.03, 6, 0.028), this.lacquer);
    lidTop.position.y = D.lidH - D.lidT / 2;
    lid.add(lidTop);
    // the brass bead round the lid's lower edge (a ring, so the open lid shows its lining)
    const beadS = rrShape(D.w + 0.016, D.d + 0.016, 0.066);
    beadS.holes.push(rrPath(D.w - 0.02, D.d - 0.02, 0.05));
    const lidBead = new THREE.Mesh(new THREE.ExtrudeGeometry(beadS, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 10 }), this.brass);
    lidBead.rotation.x = -Math.PI / 2;
    lidBead.position.y = 0.003;
    lid.add(lidBead);
    // pinstripe and a medallion on the lid top
    const lidStripe = rrShape(D.w - 0.24, D.d - 0.24, 0.12);
    lidStripe.holes.push(rrPath(D.w - 0.26, D.d - 0.26, 0.11));
    const ls = new THREE.Mesh(new THREE.ExtrudeGeometry(lidStripe, { depth: 0.003, bevelEnabled: false, curveSegments: 12 }), this.brass);
    ls.rotation.x = -Math.PI / 2;
    ls.position.y = D.lidH + 0.001;
    lid.add(ls);
    // inside of the lid: quilted satin, a brass-framed oval mirror
    const lining = new THREE.Mesh(new THREE.PlaneGeometry(D.w - 2 * D.wall, D.d - 2 * D.wall), satin);
    lining.rotation.x = Math.PI / 2;
    lining.position.y = D.lidH - D.lidT - 0.001;
    {
      const uv = lining.geometry.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 1.4);
    }
    lid.add(lining);
    const mW = 1.12;
    const mH = 0.86;
    const frameS = new THREE.Shape();
    frameS.absellipse(0, 0, mW / 2 + 0.04, mH / 2 + 0.04, 0, Math.PI * 2, false, 0);
    const frameH = new THREE.Path();
    frameH.absellipse(0, 0, mW / 2, mH / 2, 0, Math.PI * 2, true, 0);
    frameS.holes.push(frameH);
    const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(frameS, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 3, curveSegments: 64 }), this.brass);
    frame.rotation.x = Math.PI / 2;
    frame.position.set(0, D.lidH - D.lidT - 0.004, 0.0);
    lid.add(frame);
    // the mirror: a live Reflector when we have a renderer, else chrome
    const mirrorShader = {
      name: 'IcMirror',
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        uStars: { value: 0 },
        uLive: { value: renderer ? 1 : 0 },
        uAspect: { value: mW / mH },
      },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix; varying vec4 vUvP; varying vec2 vUv;
        void main(){ vUv = uv; vUvP = textureMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 color; uniform sampler2D tDiffuse; uniform float uStars; uniform float uLive; uniform float uAspect;
        varying vec4 vUvP; varying vec2 vUv;
        float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
        vec3 stars(vec2 uv){
          vec3 c = vec3(0.004, 0.006, 0.016);
          for(int L=0; L<3; L++){
            float S = L==0 ? 34.0 : (L==1 ? 80.0 : 170.0);
            vec2 q = uv * vec2(uAspect, 1.0) * S;
            vec2 id = floor(q); vec2 f = fract(q) - 0.5;
            float h = h21(id + float(L)*7.0);
            vec2 o = vec2(h21(id+1.3), h21(id+2.9)) - 0.5;
            float d = length(f - o*0.6);
            float s = step(0.86, h) * smoothstep(0.12, 0.0, d) * (0.5 + 3.0*pow(fract(h*37.0), 4.0));
            c += mix(vec3(0.7,0.8,1.0), vec3(1.0,0.86,0.9), fract(h*13.0)) * s * (L==0 ? 1.4 : 0.7);
          }
          return c;
        }
        void main(){
          vec2 e = (vUv - 0.5) * 2.0;
          float r = length(e);
          if (r > 1.0) discard;
          vec3 refl = uLive > 0.5 ? texture2DProj(tDiffuse, vUvP).rgb : vec3(0.05);
          // silvered glass: a faint warm tint, darker toward the bevel
          refl *= color * (0.92 - 0.2*smoothstep(0.82, 1.0, r));
          vec3 col = mix(refl, stars(vUv), uStars);
          gl_FragColor = vec4(col, 1.0);
        }`,
    };
    const mirrorGeo = new THREE.PlaneGeometry(mW, mH);
    // stretch the plane's UVs so the oval maps to a unit circle (the plane is mW x mH)
    if (renderer) {
      const refl = new Reflector(mirrorGeo, { clipBias: 0.003, textureWidth: 1024, textureHeight: 1024, color: 0xf4ecea, shader: mirrorShader as never, multisample: 4 });
      this.mirror = refl;
      this.mirrorU = (refl.material as THREE.ShaderMaterial).uniforms;
    } else {
      const mat = new THREE.ShaderMaterial({ ...mirrorShader, uniforms: THREE.UniformsUtils.clone(mirrorShader.uniforms) });
      mat.uniforms.color.value = new THREE.Color(0xf4ecea);
      this.mirror = new THREE.Mesh(mirrorGeo, mat);
      this.mirrorU = mat.uniforms;
    }
    this.mirror.rotation.x = Math.PI / 2;
    this.mirror.position.set(0, D.lidH - D.lidT - 0.006, 0);
    lid.add(this.mirror);

    // ---- the key: shaft, collar, a butterfly bow engraved TRAIN
    this.keyPivot.position.set(D.w / 2, D.keyY, D.keyZ);
    g.add(this.keyPivot);
    const esc = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.012, 40), this.brass);
    esc.rotation.z = Math.PI / 2;
    esc.position.set(D.w / 2 + 0.006, D.keyY, D.keyZ);
    g.add(esc);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 20), this.brass);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = 0.08;
    this.keyPivot.add(shaft);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 12, 32), this.brass);
    collar.rotation.y = Math.PI / 2;
    collar.position.x = 0.11;
    this.keyPivot.add(collar);
    this.keyMat = phys({ color: 0xe4b25e, metalness: 1, roughness: 0.2, envK: 1.15 });
    const bowS = new THREE.Shape();
    // two lobes joined by a waist, wider than tall (a classic butterfly key)
    const lobe = 0.15;
    bowS.moveTo(0, -0.06);
    bowS.bezierCurveTo(0.12, -0.06, 0.12, -lobe, 0.25, -lobe);
    bowS.bezierCurveTo(0.36, -lobe, 0.36, lobe, 0.25, lobe);
    bowS.bezierCurveTo(0.12, lobe, 0.12, 0.06, 0, 0.06);
    bowS.bezierCurveTo(-0.12, 0.06, -0.12, lobe, -0.25, lobe);
    bowS.bezierCurveTo(-0.36, lobe, -0.36, -lobe, -0.25, -lobe);
    bowS.bezierCurveTo(-0.12, -lobe, -0.12, -0.06, 0, -0.06);
    const bowHole = new THREE.Path();
    bowHole.absellipse(0.25, 0, 0.045, 0.06, 0, Math.PI * 2, true, 0);
    const bowHole2 = new THREE.Path();
    bowHole2.absellipse(-0.25, 0, 0.045, 0.06, 0, Math.PI * 2, true, 0);
    bowS.holes.push(bowHole, bowHole2);
    const bowG = new THREE.ExtrudeGeometry(bowS, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 4, curveSegments: 24 });
    {
      const p = bowG.getAttribute('position') as THREE.BufferAttribute;
      const uv = bowG.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 0.36) / 0.72, (p.getY(i) + 0.18) / 0.36);
    }
    const bow = new THREE.Mesh(bowG, this.keyMat);
    // bow face toward +x: shape x -> world -z (screen right for a camera on the +x side), shape y -> world y
    bow.rotation.y = Math.PI / 2;
    bow.position.x = 0.15;
    bow.castShadow = true;
    this.keyPivot.add(bow);

    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m !== this.mirror) {
        m.castShadow = m.castShadow || true;
        m.receiveShadow = true;
      }
    });
    pit.castShadow = false;
    // the engraving waits for the display font (canvas text drawn before the font loads falls back)
    const word = opts.keyWord ?? 'TRAIN';
    const plateWord = opts.plateText ?? '';
    const plateMat = this.plateMat;
    const keyMat = this.keyMat;
    const fig = this.figurine;
    this.ready = (async () => {
      try {
        await document.fonts?.load('900 150px "Big Shoulders Display"');
      } catch {
        /* draw with the fallback */
      }
      const engr = engravingTexture(word);
      keyMat.color.set(0xffffff);
      keyMat.map = engr.color;
      keyMat.bumpMap = engr.bump;
      keyMat.bumpScale = 1.6;
      keyMat.roughnessMap = engr.rough;
      keyMat.roughness = 1;
      keyMat.needsUpdate = true;
      if (plateWord) {
        try {
          await document.fonts?.load('600 80px "Martian Mono"');
        } catch {
          /* fallback font */
        }
        const pt = plateTexture(plateWord);
        plateMat.color.set(0xffffff);
        plateMat.map = pt.color;
        plateMat.bumpMap = pt.bump;
        plateMat.bumpScale = 1.2;
        plateMat.roughnessMap = pt.rough;
        plateMat.roughness = 1;
        plateMat.needsUpdate = true;
      }
      await fig.ready;
    })();
  }

  setEnv(env: THREE.Texture, k = 1) {
    applyIcEnv(this.group, env, k);
  }

  /** place pins so every note's pin reaches the comb at note.t (angleAt: the cylinder angle in turns) */
  setTune(notes: Note[], angleAt: (t: number) => number) {
    if (this.pins) {
      this.cylinder.remove(this.pins);
      this.pins.geometry.dispose();
    }
    const pinG = new THREE.CylinderGeometry(0.0042, 0.0042, 0.014, 8);
    const n = Math.max(1, notes.length);
    this.pins = new THREE.InstancedMesh(pinG, this.pinMat, n);
    const R = D.cylR + 0.004;
    const cx = (D.cylX0 + D.cylX1) / 2;
    for (let i = 0; i < N_TEETH; i++) this.notesByTooth[i] = [];
    notes.forEach((nt, i) => {
      // world angle of a pin = local + rotation; it meets the comb when local + rot(t) = combAngle
      const local = this.combAngle - angleAt(nt.t) * Math.PI * 2;
      this._q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), local);
      this._v.set(this.toothX[nt.tooth] - cx, Math.cos(local) * R, Math.sin(local) * R);
      this._m.compose(this._v, this._q, this._s.set(1, 1, 1));
      this.pins!.setMatrixAt(i, this._m);
      this.notesByTooth[nt.tooth].push(nt.t);
    });
    for (const l of this.notesByTooth) l.sort((a, b) => a - b);
    this.pins.instanceMatrix.needsUpdate = true;
    this.pins.castShadow = true;
    this.cylinder.add(this.pins);
  }

  update(t: number, pose: Partial<MusicBoxPose>) {
    const p = pose;
    const lid = p.lid ?? 0;
    this.lidPivot.rotation.x = -lid * D.lidOpen;
    this.keyPivot.rotation.x = (p.key ?? 0) * Math.PI * 2;
    const det = p.detune ?? 0;
    const cyl = (p.cylinder ?? 0) + det * 0.004 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
    this.cylinder.rotation.x = cyl * Math.PI * 2;
    this.barrel.rotation.x = cyl * Math.PI * 2 * 0.11;
    this.governor.rotation.x = (p.governor ?? cyl * 24) * Math.PI * 2;
    // comb: lift before each pin, ring after it (pure function of t and the notes)
    for (let i = 0; i < N_TEETH; i++) {
      const L = this.notesByTooth[i];
      let bend = 0;
      let glow = 0;
      // last note at or before t + lead
      let k = -1;
      for (let j = L.length - 1; j >= 0; j--)
        if (L[j] <= t + 0.06) {
          k = j;
          break;
        }
      if (k >= 0) {
        const dt = t - L[k];
        if (dt < 0) bend = -0.05 * (1 - -dt / 0.06);
        else {
          const ring = Math.exp(-dt / 0.42);
          bend = 0.045 * ring * Math.cos(dt * 2 * Math.PI * (9 + i * 0.6));
          glow = Math.exp(-dt / 0.14);
        }
      }
      bend += det * 0.03 * Math.sin(t * (5 + i * 1.7) + i);
      this._q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), bend);
      this._v.set(this.toothX[i], this.combY, this.combZ + this.toothLen[i]);
      this._m.compose(this._v, this._q, this._s.set(1, 1, this.toothLen[i]));
      this.teeth.setMatrixAt(i, this._m);
      const gl = 1 + glow * 4;
      this.teeth.setColorAt(i, new THREE.Color(gl, gl, gl));
    }
    this.teeth.instanceMatrix.needsUpdate = true;
    if (this.teeth.instanceColor) this.teeth.instanceColor.needsUpdate = true;
    // figurine
    const cone = p.cone ?? 0;
    const iris = p.iris ?? Math.min(1, Math.max(0, cone / 0.12));
    this.irisL.children[0].rotation.z = -iris * 1.75;
    this.irisR.children[0].rotation.z = iris * 1.75;
    const hiddenY = -(FIG.topY + 0.06);
    this.coneRise.position.y = hiddenY + (0.004 - hiddenY) * cone;
    this.coneRise.visible = cone > 0.001;
    this.figurine.update({ spin: p.spin ?? 0, glow: p.coneGlow ?? 0, t, wobble: Math.max(0, Math.min(1, (cone - 1) * 4)) });
    this.spindleCap.rotation.y = (p.spin ?? 0) * Math.PI * 2;
    this.spindleCap.visible = cone < 0.05;
    this.mirrorU.uStars.value = p.stars ?? 0;
    const gl = p.glint ?? 0;
    this.keyMat.emissive.setRGB(gl * 0.5, gl * 0.36, gl * 0.16);
  }

  /** a world-space anchor */
  anchor(name: 'key' | 'keyFace' | 'lid' | 'mirror' | 'spindle' | 'cone' | 'scoopTop' | 'comb' | 'front' | 'top', out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    switch (name) {
      case 'key':
        return this.group.localToWorld(out.set(D.w / 2 + 0.16, D.keyY, D.keyZ));
      case 'keyFace':
        return this.group.localToWorld(out.set(D.w / 2 + 0.19, D.keyY, D.keyZ));
      case 'lid':
        return this.lidPivot.localToWorld(out.set(0, D.lidH, -D.hingeZ));
      case 'mirror':
        return this.mirror.localToWorld(out.set(0, 0, 0));
      case 'spindle':
        return this.group.localToWorld(out.set(0, D.top + 0.02, D.stageZ));
      case 'cone':
        return this.figurine.group.localToWorld(out.set(0, FIG.baseH + FIG.coneH * 0.8, 0));
      case 'scoopTop':
        return this.figurine.topPoint(out);
      case 'comb':
        return this.group.localToWorld(out.set(0, D.top + this.combY, this.combZ + 0.05));
      case 'front':
        return this.group.localToWorld(out.set(0, D.top * 0.6, D.d / 2));
      case 'top':
        return this.group.localToWorld(out.set(0, D.top + D.lidH, 0));
    }
  }
}

/** engraved lettering for the key's bow: colour (aged brass, dark grooves), bump (letters cut in), roughness */
function engravingTexture(word: string) {
  const W = 1024;
  const H = 512;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c;
  };
  const bumpC = mk();
  const b = bumpC.getContext('2d')!;
  b.fillStyle = '#fff';
  b.fillRect(0, 0, W, H);
  // a bevelled border line following the bow's waist, and the word
  const drawWord = (ctx: CanvasRenderingContext2D, style: string, blur: number) => {
    ctx.save();
    ctx.fillStyle = style;
    ctx.filter = blur ? `blur(${blur}px)` : 'none';
    ctx.font = '900 150px "Big Shoulders Display", "Fraunces", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '18px';
    ctx.fillText(word, W / 2 + 9, H / 2 + 6);
    ctx.restore();
  };
  drawWord(b, '#000', 2);
  // fine guilloche hatch across the lobes (engraver's texture)
  b.strokeStyle = 'rgba(0,0,0,0.25)';
  b.lineWidth = 2;
  for (let k = -40; k < 80; k++) {
    b.beginPath();
    b.moveTo(k * 18, 0);
    b.lineTo(k * 18 - H * 0.5, H);
    b.stroke();
  }
  b.fillStyle = '#fff';
  b.fillRect(W * 0.3, H * 0.28, W * 0.4, H * 0.44);
  drawWord(b, '#000', 2);
  const colC = mk();
  const c = colC.getContext('2d')!;
  c.fillStyle = '#E8B862';
  c.fillRect(0, 0, W, H);
  c.globalAlpha = 0.5;
  c.drawImage(bumpC, 0, 0);
  c.globalCompositeOperation = 'multiply';
  c.globalAlpha = 1;
  c.fillStyle = '#E8B862';
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
  drawWord(c, '#5A3A12', 0);
  const roughC = mk();
  const r = roughC.getContext('2d')!;
  r.fillStyle = '#3a3a3a';
  r.fillRect(0, 0, W, H);
  drawWord(r, '#bbbbbb', 1);
  const tex = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  return { color: tex(colC, true), bump: tex(bumpC, false), rough: tex(roughC, false) };
}

/** the maker's plate: engraved mono caps on brushed brass (colour, bump, roughness); the plate's top face maps u 0..1 across, v 0..1 front to back */
function plateTexture(text: string) {
  const W = 2048;
  const H = 180;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c;
  };
  const draw = (ctx: CanvasRenderingContext2D, style: string) => {
    ctx.save();
    ctx.fillStyle = style;
    // one line, inside the border line with room to spare (kit/fit.ts)
    fillFitted(ctx, text, { x: 34, y: 30, w: W - 68, h: H - 60 }, { id: 'icecream/musicbox/plate', family: 'Martian Mono', weight: 600, maxSize: 92, tracking: 0.15, align: 'center', valign: 'middle', noWrap: true, padding: 0 });
    ctx.restore();
    // a fine border line
    ctx.strokeStyle = style;
    ctx.lineWidth = 5;
    ctx.strokeRect(18, 18, W - 36, H - 36);
  };
  const bumpC = mk();
  const b = bumpC.getContext('2d')!;
  b.fillStyle = '#fff';
  b.fillRect(0, 0, W, H);
  draw(b, '#000');
  const colC = mk();
  const c = colC.getContext('2d')!;
  c.fillStyle = '#E3B463';
  c.fillRect(0, 0, W, H);
  // brushed grain along the plate
  for (let i = 0; i < 900; i++) {
    const y = (i * 7.31) % H;
    c.fillStyle = i % 2 ? 'rgba(255,240,200,0.06)' : 'rgba(90,60,20,0.05)';
    c.fillRect(0, y, W, 1);
  }
  draw(c, '#3A2408');
  const roughC = mk();
  const r = roughC.getContext('2d')!;
  r.fillStyle = '#3c3c3c';
  r.fillRect(0, 0, W, H);
  draw(r, '#c8c8c8');
  const tex = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return { color: tex(colC, true), bump: tex(bumpC, false), rough: tex(roughC, false) };
}
