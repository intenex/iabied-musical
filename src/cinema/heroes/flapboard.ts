import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { FLAP_BOARDS, registerAtlas } from '../kit/tileqa.ts';
import { filmChars } from '../kit/i18n.ts';

/**
 * THE BOARD: a monumental split-flap departures board (No. 01 "Easy Call").
 *
 * Every cell is a real split-flap module, instanced: a black lacquered bezel
 * with a back plate (through the hairline split a Cherenkov light leaks), a
 * static top card (the upper half of the NEXT character), a static bottom
 * card (the lower half of the CURRENT one) and the falling leaf (front: the
 * current character's top, back: the next one's bottom), rotated about its
 * hinge in the vertex shader. Characters come from a signed-distance glyph
 * atlas (Big Shoulders), so macros stay crisp. Flaps carry colour like a real
 * drum: NIGHT (bone on black lacquer), EASY (black on bone, the verdict chip),
 * HARD (grey on slate, fogged), RED, BLUE, DIM.
 *
 * What a cell shows is a pure function of time: each cell has a program of
 * trains (set / land / open riffle), compiled once. `land` riffles and slams
 * onto its target exactly at T (the leaf hits at T, then a bounce, a click-
 * flash out of the split and a small jolt of the module); `riffle` never
 * lands. The last few flips before a landing count up the drum in order
 * (… C, D, E), like the mechanism; the rest are random so any window works.
 *
 * Also here: the hall the board hangs in (polished black floor with a true
 * mirror of everything above it, an engraved stone wall, fluted columns
 * receding into fog, pendant lamps with analytic volumetric beams). All
 * materials read one shared light rig (HALL), posed once per sub-frame.
 */

// ---------------------------------------------------------------- drum + codes
const LATIN_DRUM = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:-·?!/'&+%()#";
/**
 * The film in a language with its own characters (?lang=, kit/i18n.ts): they follow the Latin drum in the atlas. A code
 * is slot % 64 + 64 * style + 512 * page (slot >> 6), and slot % 64 is never 0 for them, so `code % 64 === 0` still means
 * a blank flap. In English there are no pages and the codes are what they always were.
 */
const EXTRA = filmChars();
export const DRUM = EXTRA.length
  ? (() => {
      let d = LATIN_DRUM;
      for (const ch of EXTRA) {
        while (d.length % 64 === 0) d += ' ';
        d += ch;
      }
      return d;
    })()
  : LATIN_DRUM;
/** the riffle's order before a landing stays the Latin drum's */
export const ND = LATIN_DRUM.length;
const PAGE = 512;
export const Style = { Night: 0, Easy: 1, Hard: 2, Red: 3, Blue: 4, Dim: 5, Soft: 6 } as const;
export const di = (ch: string) => {
  // (a field laid out for English can ask past the end of a shorter translation: a blank flap)
  const i = ch ? DRUM.indexOf(ch.toUpperCase()) : 0;
  return i < 0 ? 0 : i;
};
/** a flap: glyph slot + 64 * style */
export const fc = (ch: string, style = 0) => {
  const i = di(ch);
  return (i < 64 ? i : (i % 64) + PAGE * (i >> 6)) + 64 * style;
};
export const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(di);
export const ALNUM = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].map(di);
export const DIGITS = [...'0123456789'].map(di);
export const TIMES = [...'0123456789:YRSMINH?'].map(di);

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------------------------------------------------------------- atlas
const SLOT = 192;
/** 8 x 8 slots hold the Latin drum (a film in another language grows the atlas) */
const ACOLS = Math.max(8, Math.ceil(Math.sqrt(DRUM.length)));
const AROWS = ACOLS;
const CAP_PX = 112;
const RADIUS = 22;
/** cap height of a glyph as a fraction of the cell height */
export const CAP_CELL = 0.66;
/** atlas slot units per cell unit */
const KS = CAP_PX / SLOT / CAP_CELL;

export interface FlapAtlas {
  tex: THREE.DataTexture;
}

function edt1d(grid: Float64Array, offset: number, stride: number, n: number, f: Float64Array, v: Uint16Array, z: Float64Array) {
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  f[0] = grid[offset];
  for (let q = 1, k = 0, s = 0; q < n; q++) {
    f[q] = grid[offset + q * stride];
    const q2 = q * q;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    const qr = q - r;
    grid[offset + q * stride] = f[r] + qr * qr;
  }
}

let atlasP: Promise<FlapAtlas> | null = null;
export function flapAtlas(): Promise<FlapAtlas> {
  if (atlasP) return atlasP;
  atlasP = (async () => {
    const fam = '"Big Shoulders Display"';
    const wt = 800;
    try {
      await document.fonts.load(`${wt} 120px ${fam}`);
    } catch {
      /* fall back */
    }
    const cv = document.createElement('canvas');
    cv.width = SLOT;
    cv.height = SLOT;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    c.font = `${wt} 200px ${fam}`;
    const capR = c.measureText('H').actualBoundingBoxAscent / 200 || 0.72;
    const F = CAP_PX / capR;
    const W = ACOLS * SLOT;
    const H = AROWS * SLOT;
    const out = new Uint8Array(W * H);
    const n = SLOT * SLOT;
    const outer = new Float64Array(n);
    const inner = new Float64Array(n);
    const f = new Float64Array(SLOT);
    const z = new Float64Array(SLOT + 1);
    const v = new Uint16Array(SLOT);
    const base = SLOT / 2 + CAP_PX / 2;
    [...DRUM].forEach((ch, i) => {
      c.clearRect(0, 0, SLOT, SLOT);
      if (ch === ' ') return;
      c.fillStyle = '#fff';
      c.textBaseline = 'alphabetic';
      c.font = `${wt} ${F}px ${fam}`;
      const w = c.measureText(ch).width;
      if (i >= 64) {
        // a full-width character: fit the cell's width (Big Shoulders' caps are about half as wide), centred on the split
        const px = Math.min(F, (0.6 * CAP_PX) / CAP_CELL);
        c.font = `${wt} ${px}px ${fam}`;
        c.fillText(ch, SLOT / 2 - c.measureText(ch).width / 2, SLOT / 2 + 0.36 * px);
      } else if (ch === '·') {
        c.beginPath();
        c.arc(SLOT / 2, SLOT / 2, CAP_PX * 0.085, 0, Math.PI * 2);
        c.fill();
      } else c.fillText(ch, SLOT / 2 - w / 2, base);
      const img = c.getImageData(0, 0, SLOT, SLOT).data;
      for (let k = 0; k < n; k++) {
        const a = img[k * 4 + 3] / 255;
        if (a >= 1) {
          outer[k] = 0;
          inner[k] = 1e20;
        } else if (a <= 0) {
          outer[k] = 1e20;
          inner[k] = 0;
        } else {
          const d = 0.5 - a;
          outer[k] = d > 0 ? d * d : 0;
          inner[k] = d < 0 ? d * d : 0;
        }
      }
      for (let x = 0; x < SLOT; x++) edt1d(outer, x, SLOT, SLOT, f, v, z);
      for (let y = 0; y < SLOT; y++) edt1d(outer, y * SLOT, 1, SLOT, f, v, z);
      for (let x = 0; x < SLOT; x++) edt1d(inner, x, SLOT, SLOT, f, v, z);
      for (let y = 0; y < SLOT; y++) edt1d(inner, y * SLOT, 1, SLOT, f, v, z);
      const cx = (i % ACOLS) * SLOT;
      const cy = Math.floor(i / ACOLS) * SLOT;
      for (let y = 0; y < SLOT; y++)
        for (let x = 0; x < SLOT; x++) {
          const k = y * SLOT + x;
          const d = Math.sqrt(outer[k]) - Math.sqrt(inner[k]);
          const val = Math.round(255 - 255 * (d / RADIUS / 2 + 0.5));
          out[(cy + y) * W + cx + x] = Math.max(0, Math.min(255, val));
        }
    });
    // QA (kit/tileqa.ts): each glyph's cap band centred on its slot (the cell's split) and clear of its edges
    registerAtlas({ id: 'heroes/flapboard.ts flapAtlas (SDF)', read: () => ({ data: out, width: W, height: H, channels: 1 }), slotW: SLOT, slotH: SLOT, cols: ACOLS, glyphs: [...DRUM], channel: 0, level: 127, light: true });
    const tex = new THREE.DataTexture(out, W, H, THREE.RedFormat, THREE.UnsignedByteType);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return { tex };
  })();
  return atlasP;
}

const GLYPH_GLSL = /* glsl */ `
  uniform sampler2D uAtlas;
  // SDF sample (0.5 = edge, >0.5 ink) of glyph slot at cell coords g (cell height = 1, centre = 0)
  float glyphS(float slot, vec2 g){
    vec2 p = vec2(0.5 + g.x * ${KS.toFixed(5)}, 0.5 - g.y * ${KS.toFixed(5)});
    if(p.x < 0.004 || p.x > 0.996 || p.y < 0.004 || p.y > 0.996) return 0.0;
    vec2 cell = vec2(mod(slot, ${ACOLS.toFixed(1)}), floor(slot / ${ACOLS.toFixed(1)}));
    vec2 uv = (cell + p) / vec2(${ACOLS.toFixed(1)}, ${AROWS.toFixed(1)});
    return texture2D(uAtlas, uv).r;
  }
`;

// ---------------------------------------------------------------- programs
export interface Train {
  /** 0 set, 1 land, 2 open riffle */
  kind: 0 | 1 | 2;
  tFirst: number;
  rate: number;
  d: number;
  m: number;
  target: number;
  tLand: number;
  styleR: number;
  charset: number[];
  seed: number;
  soft: boolean;
  /** flash strength of the landing (1 normal) */
  punch: number;
  start: number;
}

export interface LandOpts {
  /** when the riffle toward the target starts (default T - 0.5) */
  from?: number;
  /** flips per second (default 18) */
  rate?: number;
  charset?: number[];
  /** style of the intermediate flaps (default Night) */
  styleR?: number;
  /** no click-flash, no jolt */
  soft?: boolean;
  punch?: number;
}

export interface RiffleOpts {
  rate?: number;
  charset?: number[];
  styleR?: number;
}

export interface CellState {
  cur: number;
  next: number;
  angle: number;
  flash: number;
  jolt: number;
  /** 0..1 the cell is riffling (background motion, not a landing) */
  rif?: number;
}

const FALL = (u: number) => Math.PI * Math.min(1, u * u * (0.35 + 0.65 * u));

interface Cmd {
  kind: 0 | 1 | 2;
  t: number;
  T: number;
  code: number;
  o: LandOpts & RiffleOpts;
}

export class CellProg {
  trains: Train[] = [];
  private cmds: Cmd[] = [];
  constructor(public init = 0, public seed = 0) {}
  set(t: number, code: number) {
    this.cmds.push({ kind: 0, t, T: t, code, o: {} });
    return this;
  }
  land(T: number, code: number, o: LandOpts = {}) {
    this.cmds.push({ kind: 1, t: o.from ?? T - 0.5, T, code, o });
    return this;
  }
  riffle(t0: number, o: RiffleOpts = {}) {
    this.cmds.push({ kind: 2, t: t0, T: t0, code: 0, o });
    return this;
  }
  compile() {
    const cmds = [...this.cmds].sort((a, b) => a.t - b.t);
    this.trains = [];
    let prev: Train | null = null;
    let salt = 0;
    for (const c of cmds) {
      const rate = c.o.rate ?? 18;
      const d = Math.min(0.08, 0.9 / rate);
      const tr: Train = {
        kind: c.kind,
        tFirst: c.t,
        rate,
        d,
        m: Infinity,
        target: c.code,
        tLand: c.T,
        styleR: c.o.styleR ?? 0,
        charset: c.o.charset ?? ALNUM,
        seed: this.seed * 13.17 + ++salt * 3.71,
        soft: !!c.o.soft,
        punch: c.o.punch ?? 1,
        start: this.init,
      };
      if (c.kind === 1) {
        const m = Math.max(1, Math.floor((c.T - d - c.t) * rate) + 1);
        tr.m = m;
        tr.tFirst = c.T - d - (m - 1) / rate;
      }
      if (prev) {
        const s = { cur: 0, next: 0, angle: 0, flash: 0, jolt: 0 };
        evalTrain(prev, tr.tFirst, s);
        tr.start = s.next;
      }
      this.trains.push(tr);
      prev = tr;
    }
    return this;
  }
}

function charAfter(tr: Train, k: number) {
  if (tr.kind === 1) {
    const j = tr.m - 1 - k;
    if (j <= 0) return tr.target;
    if (j <= 3 && tr.target % 64 !== 0) {
      const g = tr.target % 64;
      return ((g - j + ND * 4) % ND) + 64 * tr.styleR;
    }
  }
  const cs = tr.charset;
  return cs[Math.floor(h1(tr.seed + k * 7.31) * cs.length) % cs.length] + 64 * tr.styleR;
}

function evalTrain(tr: Train, t: number, s: CellState) {
  s.flash = 0;
  s.jolt = 0;
  s.angle = 0;
  s.rif = tr.kind === 2 ? (t >= tr.tFirst ? 1 : 0) : tr.kind === 1 && t >= tr.tFirst ? Math.min(1, Math.max(0, (tr.tLand - t - 0.12) / 0.3)) : 0;
  if (tr.kind === 0 || t < tr.tFirst) {
    const c = tr.kind === 0 && t >= tr.tFirst ? tr.target : tr.start;
    s.cur = s.next = c;
    return;
  }
  const r = tr.rate;
  let k = Math.floor((t - tr.tFirst) * r);
  const last = tr.kind === 1 ? tr.m - 1 : Infinity;
  if (k > last) k = last;
  const tk = tr.tFirst + k / r;
  const before = k === 0 ? tr.start : charAfter(tr, k - 1);
  const after = charAfter(tr, k);
  const u = (t - tk) / tr.d;
  if (u < 1) {
    s.cur = before;
    s.next = after;
    s.angle = FALL(u);
    return;
  }
  if (k === last) {
    const tau = t - (tk + tr.d);
    if (!tr.soft) {
      s.flash = Math.exp(-tau / 0.075) * tr.punch;
      s.jolt = -0.018 * Math.exp(-tau / 0.05) * Math.cos(tau * 90) * tr.punch;
    } else s.flash = 0.25 * Math.exp(-tau / 0.2);
    if (tau < 0.16) {
      // the heavy flap rebounds off the stop once and settles
      s.cur = before;
      s.next = after;
      s.angle = Math.PI - 0.32 * Math.exp(-tau / 0.035) * Math.abs(Math.sin(tau * 42)) * (tr.soft ? 0.4 : 1);
      return;
    }
  }
  s.cur = s.next = after;
}

/** state of a compiled program at t */
export function cellAt(p: CellProg, t: number, s: CellState) {
  const T = p.trains;
  let i = -1;
  for (let k = 0; k < T.length; k++) {
    if (T[k].tFirst <= t) i = k;
    else break;
  }
  if (i < 0) {
    s.cur = s.next = p.init;
    s.angle = s.flash = s.jolt = s.rif = 0;
    return s;
  }
  evalTrain(T[i], t, s);
  return s;
}

// ---------------------------------------------------------------- light rig
export const NL = 8;
const v3s = (n: number) => Array.from({ length: n }, () => new THREE.Vector3());
/** the shared light rig: every hall/board material reads these same uniform objects */
export const HALL = {
  uLP: { value: v3s(NL) },
  uLD: { value: v3s(NL).map((v) => v.set(0, -1, 0)) },
  uLC: { value: v3s(NL) },
  /** x cos outer, y cos inner, z range (half falloff) */
  uLK: { value: v3s(NL).map((v) => v.set(Math.cos(0.5), Math.cos(0.3), 14)) },
  uKeyDir: { value: new THREE.Vector3(-0.5, 0.7, 0.5).normalize() },
  uKeyCol: { value: new THREE.Vector3(0.02, 0.019, 0.017) },
  uRimDir: { value: new THREE.Vector3(0.3, 0.3, -1).normalize() },
  uRimCol: { value: new THREE.Vector3(0.24, 0.48, 1.0).multiplyScalar(0.12) },
  uAmb: { value: new THREE.Vector3(0.004, 0.0045, 0.006) },
  uFogCol: { value: new THREE.Vector3(0.0028, 0.0034, 0.005) },
  uFogD: { value: 0.012 },
  uTime: { value: 0 },
  /** the board's row hoods (a light strip over each row), HDR colour */
  uHood: { value: new THREE.Vector3(0.22, 0.2, 0.17) },
  /** split-line leak colour (Cherenkov) and global gain */
  uCher: { value: new THREE.Vector3(0.24, 0.48, 1.0) },
  uSplit: { value: 1 },
  /** printed ink luminance (a lit board stays legible off the lamp pools) */
  uInkLum: { value: 0.06 },
  /** click-flash colour */
  uFlashCol: { value: new THREE.Vector3(0.6, 0.8, 1.4) },
  /** uplights washing the columns from their bases, and a low wash on the walls */
  uUp: { value: 1 },
  uWash: { value: 1 },
  /** riffling cells recede (0 = full contrast, ~0.6 = background) */
  uRifDim: { value: 0 },
  /** sand silting up the lower modules (0..1) */
  uSilt: { value: 0 },
  /** wall washers from above (scallops), a halo behind the boards, stone tone */
  uWallWash: { value: new THREE.Vector3(1, 1, 1) },
};
export type HallRig = typeof HALL;

export interface Lamp {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  color: THREE.Color;
  /** HDR intensity */
  power: number;
  /** cone half angles (outer, inner) in radians */
  outer: number;
  inner: number;
  range: number;
}

/** pose the rig's lamps (call once per sub-frame) */
export function setLamps(lamps: Lamp[]) {
  for (let i = 0; i < NL; i++) {
    const L = lamps[i];
    if (!L || L.power <= 0) {
      HALL.uLC.value[i].set(0, 0, 0);
      continue;
    }
    HALL.uLP.value[i].copy(L.pos);
    HALL.uLD.value[i].copy(L.target).sub(L.pos).normalize();
    HALL.uLC.value[i].set(L.color.r, L.color.g, L.color.b).multiplyScalar(L.power);
    HALL.uLK.value[i].set(Math.cos(L.outer), Math.cos(L.inner), L.range);
  }
}

const HALL_GLSL = /* glsl */ `
  #define NL ${NL}
  uniform vec3 uLP[NL]; uniform vec3 uLD[NL]; uniform vec3 uLC[NL]; uniform vec3 uLK[NL];
  uniform vec3 uKeyDir, uKeyCol, uRimDir, uRimCol, uAmb, uFogCol, uHood, uCher, uFlashCol;
  uniform float uFogD, uTime, uSplit, uInkLum, uMirror, uUp, uWash, uRifDim, uSilt;
  uniform vec3 uWallWash;
  vec3 lampI(int i, vec3 p, out vec3 L){
    vec3 d = uLP[i] - p; float r = length(d); L = d / max(r, 1e-4);
    float c = dot(-L, uLD[i]);
    float cone = smoothstep(uLK[i].x, uLK[i].y, c);
    float att = 1.0 / (1.0 + (r*r) / (uLK[i].z*uLK[i].z));
    return uLC[i] * cone * att;
  }
  // diffuse irradiance and a two-lobe specular (a sharp bulb glint + a broad sheen)
  void shade(vec3 p, vec3 n, vec3 v, float shin, out vec3 dif, out vec3 spec, out vec3 sheen){
    dif = uAmb + uKeyCol * max(dot(n, uKeyDir), 0.0);
    spec = vec3(0.0); sheen = vec3(0.0);
    for(int i = 0; i < NL; i++){
      if(uLC[i].x + uLC[i].y + uLC[i].z <= 0.0) continue;
      vec3 L; vec3 E = lampI(i, p, L);
      float nl = max(dot(n, L), 0.0);
      dif += E * nl;
      vec3 h = normalize(L + v);
      float nh = max(dot(n, h), 0.0);
      spec += E * pow(nh, shin) * (shin + 8.0) * 0.004 * step(0.0, dot(n, L));
      sheen += E * pow(nh, 24.0) * 0.008 * nl;
    }
  }
  vec3 fogMix(vec3 col, vec3 w){
    float d = length(cameraPosition - w);
    return mix(col, uFogCol, 1.0 - exp(-d * uFogD));
  }
  float lines(float f, float lit, float lo, float hi){
    float w = mix(lo, hi, lit);
    float x = abs(fract(f) - 0.5);
    float aa = fwidth(f) * 1.2;
    return 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
  }
`;

/** mirror helper: every material reconstructs the unmirrored point/normal and the mirrored eye */
const MIRROR_GLSL = /* glsl */ `
  vec3 P = vW; vec3 C = cameraPosition;
  if(uMirror > 0.5){ P.y = -P.y; C.y = -C.y; N.y = -N.y; }
  vec3 V = normalize(C - P);
`;

// ---------------------------------------------------------------- cell geometry
export interface CellSpec {
  /** centre (board-local) */
  x: number;
  y: number;
  z?: number;
  /** cell height (world units) */
  s: number;
  seed?: number;
}

const GAP = 0.009;
const ZC = -0.05;
const TH = 0.012;
const HZ = ZC + TH * 0.5 + 0.004;

function roundRect(w: number, h: number, r: number, x0 = -w / 2, y0 = -h / 2, rTop = r, rBot = r) {
  const s = new THREE.Shape();
  s.moveTo(x0 + rBot, y0);
  s.lineTo(x0 + w - rBot, y0);
  s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + rBot);
  s.lineTo(x0 + w, y0 + h - rTop);
  s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - rTop, y0 + h);
  s.lineTo(x0 + rTop, y0 + h);
  s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - rTop);
  s.lineTo(x0, y0 + rBot);
  s.quadraticCurveTo(x0, y0, x0 + rBot, y0);
  return s;
}

function tag(g: THREE.BufferGeometry, name: string, v: number) {
  const n = g.getAttribute('position').count;
  g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n).fill(v), 1));
  return g;
}

function housingGeometry(A: number) {
  const bz = 0.045;
  const outer = roundRect(A + 2 * bz, 1 + 2 * bz, 0.05);
  outer.holes.push(roundRect(A + 0.004, 1.004, 0.03) as unknown as THREE.Path);
  const depth = 0.09;
  const bez = new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 3, curveSegments: 6 });
  bez.translate(0, 0, -depth - 0.014);
  bez.deleteAttribute('uv');
  tag(bez, 'aPart', 0);
  // back plate behind the flaps (the split light leaks from here)
  const plate = new THREE.PlaneGeometry(A + 0.02, 1.02, 1, 16);
  plate.translate(0, 0, -0.085);
  plate.deleteAttribute('uv');
  tag(plate, 'aPart', 1);
  // hinge pins either side of the split
  const pins: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.CylinderGeometry(0.018, 0.018, 0.03, 12);
    p.rotateZ(Math.PI / 2);
    p.translate(sx * (A / 2 - 0.004), 0, HZ);
    p.deleteAttribute('uv');
    tag(p, 'aPart', 2);
    pins.push(p);
  }
  const ni = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
  return mergeGeometries([bez, plate, ...pins].map(ni), false)!;
}

function cardsGeometry(A: number) {
  const w = A - 0.018;
  const hh = 0.5 - GAP / 2 - 0.006;
  const top = new THREE.ShapeGeometry(roundRect(w, hh, 0.035, -w / 2, GAP / 2, 0.035, 0.004), 4);
  top.translate(0, 0, ZC);
  tag(top, 'aHalf', 1);
  const bot = new THREE.ShapeGeometry(roundRect(w, hh, 0.035, -w / 2, -0.5 + 0.006, 0.004, 0.035), 4);
  bot.translate(0, 0, ZC);
  tag(bot, 'aHalf', -1);
  for (const g of [top, bot]) {
    g.deleteAttribute('uv');
    const n = g.getAttribute('position').count;
    const nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) nor[i * 3 + 2] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  }
  return mergeGeometries([top.toNonIndexed(), bot.toNonIndexed()], false)!;
}

function leafGeometry(A: number) {
  const w = A - 0.018;
  const hh = 0.5 - GAP / 2 - 0.006;
  const sh = roundRect(w, hh, 0.035, -w / 2, GAP / 2, 0.035, 0.004);
  const g = new THREE.ExtrudeGeometry(sh, { depth: TH, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, HZ - TH / 2);
  g.deleteAttribute('uv');
  return g;
}

// ---------------------------------------------------------------- cell materials
const CELL_VERT = /* glsl */ `
  attribute vec2 aCode; attribute vec4 aAnim; attribute vec4 aCell;
  #ifdef CARDS
  attribute float aHalf; varying float vHalf;
  #endif
  #ifdef HOUSING
  attribute float aPart; varying float vPart;
  #endif
  varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vNL;
  varying vec2 vCode; varying vec4 vAnim; varying vec4 vCellD;
  void main(){
    vec3 p = position; vec3 n = normal;
    #ifdef LEAF
    float a = aAnim.x;
    float ca = cos(a), sa = sin(a);
    vec3 q = p - vec3(0.0, 0.0, ${HZ.toFixed(5)});
    q = vec3(q.x, q.y*ca - q.z*sa, q.y*sa + q.z*ca);
    p = q + vec3(0.0, 0.0, ${HZ.toFixed(5)});
    n = vec3(n.x, n.y*ca - n.z*sa, n.y*sa + n.z*ca);
    #endif
    #ifdef CARDS
    vHalf = aHalf;
    #endif
    #ifdef HOUSING
    vPart = aPart;
    #endif
    p.y += aAnim.z;
    vL = position; vNL = normal;
    vCode = aCode; vAnim = aAnim; vCellD = aCell;
    mat4 M = modelMatrix * instanceMatrix;
    vec4 w = M * vec4(p, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(M) * n);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const STYLE_GLSL = /* glsl */ `
  // style -> flap albedo, ink albedo, ink emission, flap gloss
  void styleOf(float st, out vec3 flap, out vec3 ink, out vec3 emit, out float gloss){
    flap = vec3(0.0032, 0.0035, 0.0042); ink = vec3(0.86, 0.82, 0.74); emit = vec3(0.0); gloss = 1.0;
    if(st > 0.5 && st < 1.5){ flap = vec3(0.64, 0.61, 0.55); ink = vec3(0.012, 0.013, 0.016); gloss = 0.45; emit = vec3(0.0); }
    else if(st > 1.5 && st < 2.5){ flap = vec3(0.075, 0.085, 0.105); ink = vec3(0.42, 0.47, 0.56); gloss = 0.5; }
    else if(st > 2.5 && st < 3.5){ flap = vec3(0.006, 0.002, 0.002); ink = vec3(1.0, 0.2, 0.15); emit = vec3(1.0, 0.16, 0.1) * 0.9; }
    else if(st > 3.5 && st < 4.5){ ink = vec3(0.3, 0.55, 1.0); emit = vec3(0.24, 0.48, 1.0) * 1.1; }
    else if(st > 4.5 && st < 5.5){ ink = vec3(0.86, 0.82, 0.74) * 0.42; }
    else if(st > 5.5){ ink = vec3(0.86, 0.82, 0.74) * 0.75; emit = vec3(0.24, 0.48, 1.0) * 0.05; }
  }
`;

const CELL_FRAG = /* glsl */ `
  varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vNL;
  varying vec2 vCode; varying vec4 vAnim; varying vec4 vCellD;
  #ifdef CARDS
  varying float vHalf;
  #endif
  #ifdef HOUSING
  varying float vPart;
  #endif
  uniform float uDim, uHalfW;
  ${NOISE}
  ${HALL_GLSL}
  ${GLYPH_GLSL}
  ${STYLE_GLSL}
  void main(){
    vec3 N = normalize(vN);
    if(!gl_FrontFacing) N = -N;
    ${MIRROR_GLSL}
    float flash = vAnim.y;
    float seed = vCellD.x;
    vec3 col;
    #ifdef HOUSING
    // black lacquer bezel: bevels catch the lamps, a bone pinstripe inlay around the window
    vec3 dif, spec, sheen;
    shade(P, N, V, 260.0, dif, spec, sheen);
    float F = 0.04 + 0.96 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
    vec3 lac = vec3(0.0028, 0.003, 0.0036);
    col = lac * dif + (spec * 1.2 + sheen) * (0.3 + 0.7 * F) + uRimCol * pow(1.0 - max(dot(N, V), 0.0), 4.0) * 0.35 * (1.0 - smoothstep(0.9, 0.99, vNL.z));
    if(vPart < 0.5){
      float front = smoothstep(0.9, 0.99, vNL.z);
      vec2 q = abs(vL.xy);
      float ring = max(q.x - (uHalfW + 0.03), q.y - 0.53);
      float stripe = (1.0 - smoothstep(0.0025, 0.0055, abs(ring))) * front;
      col += vec3(0.86, 0.82, 0.74) * stripe * (0.012 + dif * 0.5 + uHood * 0.25);
      // hood light grazing the top of the bezel
      col += vec3(0.86, 0.82, 0.74) * uHood * 0.08 * smoothstep(0.3, 0.55, vL.y) * front;
    } else if(vPart < 1.5){
      // back plate: dark, with the light leaking through the hairline split
      col = vec3(0.002);
      float line = exp(-pow(vL.y / 0.0032, 2.0));
      float glow = (vAnim.w + flash * 3.0) * uSplit;
      col += uCher * line * glow * 5.0 + uCher * exp(-abs(vL.y) / 0.025) * glow * 0.12;
      // a hot core where the leak is strongest (the opening point of the film)
      float hot = smoothstep(0.45, 1.2, vAnim.w);
      col += mix(uCher, vec3(1.0), 0.6) * hot * exp(-pow(vL.x / 0.035, 2.0)) * exp(-pow(vL.y / 0.0045, 2.0)) * 40.0;
    } else {
      col = vec3(0.03) * dif + spec * 0.8 + vec3(0.86, 0.82, 0.74) * uHood * 0.05;
    }
    #else
    // ---- the flaps
    float code; vec2 g; float edge = 0.0;
    #ifdef CARDS
    bool top = vHalf > 0.0;
    code = top ? vCode.y : vCode.x;
    g = vL.xy;
    #endif
    #ifdef LEAF
    float fz = vNL.z;
    if(fz > 0.5){ code = vCode.x; g = vL.xy; }
    else if(fz < -0.5){ code = vCode.y; g = vec2(vL.x, -vL.y); }
    else { code = vCode.x; g = vL.xy; edge = 1.0; }
    #endif
    ${EXTRA.length ? `float pg = floor(code / ${PAGE}.0 + 0.001); code -= pg * ${PAGE}.0;` : ''}
    float st = floor(code / 64.0 + 0.001);
    float slot = code - st * 64.0${EXTRA.length ? ' + pg * 64.0' : ''};
    vec3 flapA, inkA, emit; float gloss;
    styleOf(st, flapA, inkA, emit, gloss);
    float s = glyphS(slot, g);
    float aa = fwidth(s) * 0.8 + 0.003;
    float ink = smoothstep(0.5 - aa, 0.5 + aa, s) * (1.0 - edge);
    // printed ink sits a hair proud: its rim catches light
    float rim = (1.0 - smoothstep(0.0, 0.08, abs(s - 0.52))) * ink;
    // per-module wear and a faint brushed grain
    float grain = vnoise(vec3(g.x * 3.0 + seed * 17.0, g.y * 260.0, seed)) - 0.5;
    // riffling cells are background: their ink recedes toward the flap
    float rk = 1.0 - uRifDim * vCellD.y;
    inkA = mix(flapA * 1.6 + 0.02, inkA, rk);
    emit *= rk;
    vec3 alb = mix(flapA * (0.94 + 0.12 * h11(seed) + 0.05 * grain), inkA, ink);
    float gl = mix(gloss, 0.12, ink);
    vec3 dif, spec, sheen;
    shade(P, N, V, mix(40.0, 420.0, gl), dif, spec, sheen);
    // the row hood: a light strip above the row, falling off down the flap
    float gy = clamp(g.y + 0.5, 0.0, 1.0);
    vec3 hood = uHood * (0.25 + 0.75 * gy * gy) * max(0.0, 0.35 + 0.65 * dot(N, normalize(vec3(0.0, 0.55, 0.8))));
    dif += hood;
    float F = 0.04 + 0.96 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
    col = alb * dif;
    col += (spec * 1.3 + sheen * 0.8) * gl * (0.25 + 0.75 * F);
    col += vec3(0.86, 0.82, 0.74) * rim * 0.12 * (dif.r + hood.r);
    col += emit * ink + inkA * ink * uInkLum;
    // HARD flaps are fogged: contrast swims under a drifting haze
    if(st > 1.5 && st < 2.5){
      float fog = vnoise(vec3(g * vec2(3.0, 6.0) + vec2(seed * 9.0, uTime * 0.6), uTime * 0.3));
      col = mix(col, vec3(0.05, 0.058, 0.07) * (0.6 + dif * 0.6), 0.35 + 0.4 * fog);
    }
    // a slight cup: the enamel darkens toward the module's walls
    float cup = smoothstep(0.24, 0.36, abs(g.x)) * 0.35 + smoothstep(0.42, 0.5, abs(g.y)) * 0.25;
    col *= 1.0 - cup * (1.0 - edge);
    // the split: a hairline shadow at both inner edges
    float split = 1.0 - smoothstep(0.0, 0.03, abs(g.y) - ${(GAP / 2).toFixed(4)});
    col *= 1.0 - 0.55 * split * (1.0 - edge);
    // click-flash: light bursts out of the split and washes the flap
    col += uFlashCol * flash * (exp(-abs(g.y) / 0.03) * 0.8 + 0.004) * (1.0 - edge * 0.5);
    col += uCher * vAnim.w * uSplit * exp(-(abs(g.y) - ${(GAP / 2).toFixed(4)}) / 0.007) * 0.18;
    if(edge > 0.5){
      // the flap's edge: a lighter core, it catches the light as it falls
      col = vec3(0.3, 0.29, 0.27) * dif * 0.6 + spec * 0.4 + uFlashCol * flash * 0.4;
    }
    col += uRimCol * pow(1.0 - max(dot(N, V), 0.0), 4.0) * 0.12;
    #ifdef CARDS
    // sand silting the window: a drift banked at the bottom of each low module, lit by whatever rakes it
    if(uSilt > 0.0 && vHalf < 0.0){
      float lowness = clamp((5.4 - vW.y) * 0.22, 0.0, 1.0);
      float hS = uSilt * lowness * (0.16 + 0.22 * vnoise(vec3(vW.x * 3.1, vW.y * 2.0, 3.0)));
      float slope = (g.x + 0.5) * 0.06 * (h11(seed + 3.1) - 0.5);
      float sand = 1.0 - smoothstep(-0.006, 0.006, g.y + 0.5 - hS - slope);
      if(sand > 0.0){
        float gr = vnoise(vec3(g * vec2(90.0, 120.0), seed));
        vec3 sAlb = vec3(0.62, 0.47, 0.3) * (0.85 + 0.3 * gr);
        vec3 sc = sAlb * (dif * 1.1 + 0.004) + vec3(1.0, 0.75, 0.45) * pow(gr, 6.0) * dot(dif, vec3(0.33)) * 0.8;
        float crest = exp(-pow((g.y + 0.5 - hS - slope) / 0.01, 2.0));
        sc += sAlb * crest * dot(dif, vec3(0.5)) * 0.8;
        col = mix(col, sc, sand);
      }
    }
    #endif
    #endif
    col *= uDim;
    col = fogMix(col, vW);
    if(uMirror > 0.5) col *= 0.9;
    gl_FragColor = vec4(col, 1.0);
  }`;

function cellMaterial(part: 'HOUSING' | 'CARDS' | 'LEAF', atlas: FlapAtlas, A: number, mirror: boolean) {
  const frag = CELL_FRAG;
  return new THREE.ShaderMaterial({
    defines: { [part]: 1 },
    uniforms: { ...HALL, uAtlas: { value: atlas.tex }, uMirror: { value: mirror ? 1 : 0 }, uDim: { value: 1 }, uHalfW: { value: 0.5 * A } },
    vertexShader: CELL_VERT,
    fragmentShader: `float h11(float n){ return fract(sin(n*127.1 + 311.7)*43758.5453); }\n` + frag,
    side: THREE.FrontSide,
  });
}

// ---------------------------------------------------------------- the board
export interface BoardOpts {
  /** flap window width / height */
  aspect?: number;
}

export class FlapBoard {
  readonly group = new THREE.Group();
  readonly cells: CellSpec[];
  readonly aspect: number;
  readonly aCode: THREE.InstancedBufferAttribute;
  readonly aAnim: THREE.InstancedBufferAttribute;
  readonly aCell: THREE.InstancedBufferAttribute;
  readonly meshes: THREE.InstancedMesh[] = [];
  readonly mats: THREE.ShaderMaterial[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private st: CellState = { cur: 0, next: 0, angle: 0, flash: 0, jolt: 0, rif: 0 };

  constructor(cells: CellSpec[], readonly atlas: FlapAtlas, o: BoardOpts = {}) {
    this.cells = cells;
    const A = (this.aspect = o.aspect ?? 0.64);
    const n = cells.length;
    this.aCode = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    this.aAnim = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.aCell = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.aCode.setUsage(THREE.DynamicDrawUsage);
    this.aAnim.setUsage(THREE.DynamicDrawUsage);
    this.aCell.setUsage(THREE.DynamicDrawUsage);
    cells.forEach((c, i) => this.aCell.setXYZW(i, c.seed ?? h1(i * 3.17 + 0.5), 0, 0, 0));
    this.geos = [housingGeometry(A), cardsGeometry(A), leafGeometry(A)];
    const parts = ['HOUSING', 'CARDS', 'LEAF'] as const;
    const m4 = new THREE.Matrix4();
    parts.forEach((part, k) => {
      const geo = this.geos[k];
      geo.setAttribute('aCode', this.aCode);
      geo.setAttribute('aAnim', this.aAnim);
      geo.setAttribute('aCell', this.aCell);
      const mat = cellMaterial(part, atlas, A, false);
      const mesh = new THREE.InstancedMesh(geo, mat, n);
      mesh.frustumCulled = false;
      cells.forEach((c, i) => {
        m4.makeScale(c.s, c.s, c.s).setPosition(c.x, c.y, c.z ?? 0);
        mesh.setMatrixAt(i, m4);
      });
      mesh.instanceMatrix.needsUpdate = true;
      this.meshes.push(mesh);
      this.mats.push(mat);
      this.group.add(mesh);
    });
    // QA (kit/tileqa.ts): nothing may sit in front of a cell's letters (the cap band, with the overshoot of round letters)
    const codes = this.aCode.array as Float32Array;
    FLAP_BOARDS.push({ cells, group: this.group, aspect: A, capHalf: CAP_CELL / 2 + 0.01, cardZ: ZC, own: [this.group], lit: (i) => codes[i * 2] % 64 !== 0 || codes[i * 2 + 1] % 64 !== 0 });
  }

  /** a mirrored twin (for the floor reflection): shares geometry, instances and animation */
  mirror(): THREE.Group {
    const g = new THREE.Group();
    const parts = ['HOUSING', 'CARDS', 'LEAF'] as const;
    parts.forEach((part, k) => {
      const mat = cellMaterial(part, this.atlas, this.aspect, true);
      const mesh = new THREE.InstancedMesh(this.geos[k], mat, this.cells.length);
      mesh.instanceMatrix = this.meshes[k].instanceMatrix;
      mesh.frustumCulled = false;
      mesh.renderOrder = -5;
      this.mats.push(mat);
      g.add(mesh);
    });
    g.position.copy(this.group.position);
    g.quaternion.copy(this.group.quaternion);
    g.scale.copy(this.group.scale);
    return g;
  }

  set dim(v: number) {
    for (const m of this.mats) m.uniforms.uDim.value = v;
  }

  /**
   * pose every cell at time t from its program; glow(i) is the split-line
   * leak for cell i (0 = dark). Programs may be null (cell blank).
   */
  update(t: number, progs: (CellProg | null)[], glow?: (i: number, s: CellState) => number) {
    const s = this.st;
    const C = this.aCode.array as Float32Array;
    const A = this.aAnim.array as Float32Array;
    const Ce = this.aCell.array as Float32Array;
    for (let i = 0; i < this.cells.length; i++) {
      const p = progs[i];
      if (p) cellAt(p, t, s);
      else {
        s.cur = s.next = 0;
        s.angle = s.flash = s.jolt = s.rif = 0;
      }
      C[i * 2] = s.cur;
      C[i * 2 + 1] = s.next;
      A[i * 4] = s.angle;
      A[i * 4 + 1] = s.flash;
      A[i * 4 + 2] = s.jolt;
      A[i * 4 + 3] = glow ? glow(i, s) : 0;
      // (the glow callback may also adjust s.rif, e.g. to keep a hero row's riffle at full contrast)
      Ce[i * 4 + 1] = s.rif ?? 0;
    }
    this.aCode.needsUpdate = true;
    this.aAnim.needsUpdate = true;
    this.aCell.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- lacquer / stone materials for static parts
const STATIC_VERT = /* glsl */ `
  varying vec3 vW; varying vec3 vN; varying vec3 vO;
  void main(){
    mat4 M = modelMatrix;
    #ifdef USE_INSTANCING
    M = M * instanceMatrix;
    #endif
    vec4 w = M * vec4(position, 1.0);
    vW = w.xyz; vO = position; vN = normalize(mat3(M) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

/** black lacquer for the board body, rails and frame; optional emissive underside strip (hoods) */
export function lacquerMaterial(o: { mirror?: boolean; strip?: number; pin?: number } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...HALL, uMirror: { value: o.mirror ? 1 : 0 }, uStrip: { value: o.strip ?? 0 }, uPin: { value: o.pin ?? 0 }, uDim: { value: 1 } },
    vertexShader: STATIC_VERT,
    fragmentShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      uniform float uStrip, uPin, uDim;
      ${NOISE}
      ${HALL_GLSL}
      void main(){
        vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N;
        ${MIRROR_GLSL}
        vec3 dif, spec, sheen;
        shade(P, N, V, 200.0, dif, spec, sheen);
        float F = 0.04 + 0.96 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
        vec3 col = vec3(0.0024, 0.0026, 0.003) * dif + (spec + sheen) * (0.25 + 0.75 * F);
        col += uRimCol * pow(1.0 - max(dot(N, V), 0.0), 4.0) * 0.3;
        // hood strips: the underside of a rail glows (the row light)
        if(uStrip > 0.0){
          float under = smoothstep(0.6, 0.95, -N.y);
          col += uHood * under * uStrip * 0.6;
        }
        // a bone pinline along the front edge of rails and frame
        if(uPin > 0.0){
          float front = smoothstep(0.85, 0.98, N.z);
          col += vec3(0.86, 0.82, 0.74) * front * uPin * (0.02 + dif * 0.35);
        }
        col *= uDim;
        col = fogMix(col, vW);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/** engraved dark stone (walls, the columns): bone lines that thicken in the light */
export function stoneMaterial(o: { mirror?: boolean; mode?: 'wall' | 'column'; instanced?: boolean } = {}) {
  const mode = o.mode ?? 'wall';
  return new THREE.ShaderMaterial({
    uniforms: { ...HALL, uMirror: { value: o.mirror ? 1 : 0 }, uDim: { value: 1 } },
    vertexShader: STATIC_VERT,
    fragmentShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      uniform float uDim;
      ${NOISE}
      ${HALL_GLSL}
      void main(){
        vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N;
        ${MIRROR_GLSL}
        vec3 dif, spec, sheen;
        shade(P, N, V, 30.0, dif, spec, sheen);
        vec3 warmL = vec3(1.0, 0.84, 0.64);
        ${
          mode === 'wall'
            ? `{
                 float hc = abs(N.x) > 0.5 ? P.z : P.x;
                 // grazing uplight along the base, and wall-washers at the cornice throwing scallops down the stone
                 dif += warmL * uWash * 0.22 * exp(-P.y / 4.5) * exp(-abs(P.x) / 22.0);
                 float fx = hc - (floor(hc / 6.0) * 6.0 + 3.0);
                 float dy = max(0.0, 27.0 - P.y);
                 float sc = exp(-pow(fx / (0.55 + 0.11 * dy), 2.0)) * smoothstep(0.0, 2.5, dy) * exp(-dy / 13.0);
                 dif += warmL * uWallWash.x * 0.085 * sc;
                 // a soft halo of light on the wall behind the boards (separates them from the stone)
                 dif += warmL * uWallWash.y * 0.035 * exp(-pow(P.x / 15.0, 2.0) - pow((P.y - 12.0) / 10.0, 2.0)) * step(0.5, N.z);
               }`
            : `{ float side = clamp(dot(N, normalize(vec3(-sign(P.x), 0.15, 0.25))), 0.0, 1.0);
                 dif += warmL * uUp * (0.9 * exp(-vO.y / 5.5) + 0.12) * (0.15 + 0.85 * side * side); }`
        }
        float lit = clamp(dot(dif, vec3(0.33)) * 2.2, 0.0, 1.0);
        vec3 bone = vec3(0.86, 0.82, 0.74);
        float L;
        ${
          mode === 'wall'
            ? `
        // coursed ashlar: horizontal beds every 1.1 m, staggered joints, faint vertical tooling
        float hcl = abs(N.x) > 0.5 ? P.z : P.x;
        float bed = lines(P.y / 1.6, lit, 0.008, 0.035);
        float row = floor(P.y / 1.6);
        float joint = lines(hcl / 4.8 + 0.5 * mod(row, 2.0), lit, 0.003, 0.014);
        float tool = lines(P.y * 9.0 + 0.8 * fbm3(P * 0.6), lit, 0.02, 0.22) * 0.18;
        L = max(max(bed, joint) * 0.4, tool * 0.7);`
            : `
        // fluted column: vertical flutes around the shaft, rings at base and capital
        float ang = atan(vO.x, vO.z);
        float flute = lines(ang * 24.0 / 6.2832, lit, 0.05, 0.55);
        float ring = lines(vO.y * 1.6, lit, 0.04, 0.4) * (1.0 - smoothstep(0.8, 1.6, vO.y)) + lines(vO.y * 1.6, lit, 0.04, 0.4) * smoothstep(19.0, 19.6, vO.y);
        L = max(flute, ring);`
        }
        ${
          mode === 'wall'
            ? `// per-block tone: honed limestone gone dark with age, each block a touch different
        vec2 blk = vec2(floor((abs(N.x) > 0.5 ? P.z : P.x) / 4.8 + 0.5 * mod(floor(P.y / 1.6), 2.0)), floor(P.y / 1.6));
        float bt = fract(sin(dot(blk, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 base = vec3(0.024, 0.022, 0.019) * uWallWash.z * (0.75 + 0.5 * bt) * (0.85 + 0.3 * fbm3(P * 0.9));`
            : `vec3 base = vec3(0.006, 0.0065, 0.008) * 8.0;`
        }
        vec3 col = mix(base * (0.06 + dif * 4.5), bone * (0.02 + dif * 0.9), L * 0.85);
        col += sheen * 0.3;
        col += uRimCol * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.5 * (0.3 + 0.7 * L);
        col *= uDim;
        col = fogMix(col, vW);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/** the polished floor: stone tiles, marble veins, and a glaze that lets the mirrored world show through */
export const NPOOL = 16;
/** decorative light pools on the floor (x, z, radius, intensity) + colour, set by the hall each frame */
export const POOLS = {
  uPool: { value: Array.from({ length: NPOOL }, () => new THREE.Vector4(0, 0, 1, 0)) },
  uPoolCol: { value: Array.from({ length: NPOOL }, () => new THREE.Vector3(1, 0.86, 0.68)) },
};
export function floorMaterial() {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...HALL, ...POOLS, uMirror: { value: 0 }, uReflect: { value: 0.75 }, uDim: { value: 1 } },
    vertexShader: STATIC_VERT,
    fragmentShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      uniform float uReflect, uDim;
      uniform vec4 uPool[${NPOOL}]; uniform vec3 uPoolCol[${NPOOL}];
      ${NOISE}
      ${HALL_GLSL}
      void main(){
        vec3 N = vec3(0.0, 1.0, 0.0);
        ${MIRROR_GLSL}
        vec2 q = P.xz;
        float vein = fbm3(vec3(q * 0.18 + 0.6 * fbm3(vec3(q * 0.35, 1.0)), 2.0));
        float veinL = 1.0 - smoothstep(0.0, 0.035, abs(vein - 0.5));
        vec3 dif, spec, sheen;
        shade(P, N, V, 90.0, dif, spec, sheen);
        for(int i = 0; i < ${NPOOL}; i++){
          vec4 pl = uPool[i];
          if(pl.w <= 0.0) continue;
          vec2 dd = (P.xz - pl.xy) / pl.z;
          dif += uPoolCol[i] * pl.w * exp(-dot(dd, dd) * 2.2);
        }
        float lit = clamp(dot(dif, vec3(0.33)) * 2.0, 0.0, 1.0);
        float seam = max(lines(q.x / 2.4, lit, 0.008, 0.016), lines(q.y / 2.4, lit, 0.008, 0.016));
        vec3 bone = vec3(0.86, 0.82, 0.74);
        vec3 col = vec3(0.004, 0.0042, 0.005) * (0.6 + dif * 3.0) + bone * veinL * 0.05 * dif + bone * seam * (0.004 + 0.07 * dif.r);
        col += sheen * 0.5;
        float F = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        // polish varies tile by tile and with the veins; seams are matte
        float tileR = 0.8 + 0.2 * fract(sin(dot(floor(q / 2.4), vec2(12.9898, 78.233))) * 43758.5453);
        float R = uReflect * mix(0.35, 1.0, F) * tileR * (1.0 - 0.4 * veinL) * (1.0 - seam);
        col *= uDim;
        col = fogMix(col, vW);
        gl_FragColor = vec4(col, R);
      }`,
    depthWrite: true,
  });
  // result = floor + mirrored world * R
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.SrcAlphaFactor;
  m.blendEquation = THREE.AddEquation;
  return m;
}

// ---------------------------------------------------------------- volumetric beams
const BEAM_FRAG = /* glsl */ `
  uniform vec3 uApex, uDir, uCol; uniform float uCos, uLen, uDens, uTime, uMirror, uWallZ;
  varying vec3 vW;
  ${NOISE}
  void main(){
    vec3 C = cameraPosition; vec3 P = vW;
    if(uMirror > 0.5){ C.y = -C.y; P.y = -P.y; }
    vec3 rd = normalize(P - C); vec3 ro = C;
    vec3 co = ro - uApex; float cc = uCos*uCos;
    float dv = dot(rd, uDir), cv = dot(co, uDir);
    float A = dv*dv - cc, B = 2.0*(dv*cv - dot(rd, co)*cc), Cq = cv*cv - dot(co, co)*cc;
    float disc = B*B - 4.0*A*Cq;
    if(disc <= 0.0) discard;
    float sq = sqrt(disc);
    float ta = (-B - sq)/(2.0*A), tb = (-B + sq)/(2.0*A);
    if(ta > tb){ float tt = ta; ta = tb; tb = tt; }
    bool inA = dot(co + rd*ta, uDir) > 0.0, inB = dot(co + rd*tb, uDir) > 0.0;
    bool inside0 = cv > 0.0 && cv*cv > dot(co, co)*cc;
    float t0 = 0.0, t1 = -1.0;
    if(inside0){ t0 = 0.0; t1 = (inA && ta > 0.0) ? ta : ((inB && tb > 0.0) ? tb : 200.0); }
    else if(inA && inB){ t0 = ta; t1 = tb; }
    else if(inA){ t0 = ta; t1 = 200.0; }
    else if(inB){ t0 = tb; t1 = 200.0; }
    t0 = max(t0, 0.0);
    // clip to the cap (length), the floor and the wall
    float tcap = (dv != 0.0) ? (uLen - cv) / dv : 1e4;
    if(dv > 0.0) t1 = min(t1, tcap); else t0 = max(t0, tcap);
    if(rd.y < 0.0) t1 = min(t1, -ro.y / rd.y);
    if(rd.z < 0.0) t1 = min(t1, (uWallZ - ro.z) / rd.z);
    if(t1 <= t0) discard;
    const int NS = 10;
    float dt = (t1 - t0) / float(NS);
    float jit = hash13(vec3(gl_FragCoord.xy, uTime * 61.0));
    float acc = 0.0;
    float tanA = sqrt(1.0 - cc) / uCos;
    for(int i = 0; i < NS; i++){
      float s = t0 + (float(i) + jit) * dt;
      vec3 q = ro + rd*s;
      vec3 rel = q - uApex;
      float h = dot(rel, uDir);
      if(h <= 0.0) continue;
      float r = length(rel - uDir*h) / (h * tanA);
      float fall = (1.0 - smoothstep(0.78, 1.0, r)) * (0.75 + 0.25 * (1.0 - r * r));
      float att = 1.0 / (1.0 + h*h*0.03);
      float n = fbm3(q * vec3(0.28, 0.16, 0.28) + vec3(0.0, -uTime*0.05, uTime*0.03));
      float dens = 0.25 + 1.1 * smoothstep(0.32, 0.82, n);
      acc += fall * att * dens * dt;
    }
    // Henyey-Greenstein (g = 0.55): shafts blaze when you look toward the lamp, thin out across them
    float cth = dot(-rd, uDir);
    float g = 0.35;
    float hg = (1.0 - g*g) / pow(1.0 + g*g - 2.0*g*cth, 1.5) * 0.35;
    vec3 col = uCol * acc * uDens * hg * (uMirror > 0.5 ? 0.55 : 1.0);
    gl_FragColor = vec4(col, 1.0);
  }`;

export class Beam {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(readonly len = 26, readonly angle = 0.4, mirror = false) {
    const r = Math.tan(angle) * len * 1.04;
    const g = new THREE.ConeGeometry(r, len, 48, 1, true);
    g.translate(0, -len / 2, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uApex: { value: new THREE.Vector3() },
        uDir: { value: new THREE.Vector3(0, -1, 0) },
        uCol: { value: new THREE.Vector3() },
        uCos: { value: Math.cos(angle) },
        uLen: { value: len },
        uDens: { value: 0.012 },
        uTime: HALL.uTime,
        uMirror: { value: mirror ? 1 : 0 },
        uWallZ: { value: -0.4 },
      },
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: BEAM_FRAG,
      transparent: !mirror,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    if (mirror) this.mesh.renderOrder = -5;
  }
  /** point the cone from apex along the lamp direction */
  pose(L: Lamp, dens: number) {
    const u = this.mat.uniforms;
    const d = L.target.clone().sub(L.pos).normalize();
    u.uApex.value.copy(L.pos);
    u.uDir.value.copy(d);
    u.uCol.value.set(L.color.r, L.color.g, L.color.b).multiplyScalar(L.power);
    u.uDens.value = dens;
    this.mesh.position.copy(L.pos);
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
    this.mesh.visible = L.power * dens > 1e-5;
  }
}

// ---------------------------------------------------------------- pendant lamp fixtures
export class Pendants {
  readonly group = new THREE.Group();
  private shades: THREE.InstancedMesh;
  private bulbs: THREE.InstancedMesh;
  private rods: THREE.InstancedMesh;
  private bulbMat: THREE.ShaderMaterial;
  private aPow: THREE.InstancedBufferAttribute;
  /**
   * Station pendants: a deep enamel bell (black-green outside with a bone pinline, bone inside glowing from the
   * bulb), a gallery ring at the lip, a bright bulb, and a cord up into the dark. `scale` = world size multiplier.
   */
  constructor(readonly n: number, mirror = false, readonly scale = 1.9) {
    const pts: THREE.Vector2[] = [];
    // bell profile (radius, height): canopy neck, shoulder, flaring lip
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const r = 0.1 + 0.08 * Math.min(1, u * 6) + 0.55 * Math.pow(u, 1.6) + 0.06 * Math.pow(u, 8);
      pts.push(new THREE.Vector2(r, 0.18 - u * 0.78));
    }
    const shadeG = new THREE.LatheGeometry(pts, 64);
    const capG = new THREE.CylinderGeometry(0.07, 0.11, 0.2, 24);
    capG.translate(0, 0.28, 0);
    const lipG = new THREE.TorusGeometry(0.8, 0.018, 8, 64);
    lipG.rotateX(Math.PI / 2);
    lipG.translate(0, -0.6, 0);
    const shadeGeo = mergeGeometries([shadeG.toNonIndexed(), capG.toNonIndexed(), lipG.toNonIndexed()].map((g) => {
      g.deleteAttribute('uv');
      return g;
    }), false)!;
    const lac = new THREE.ShaderMaterial({
      uniforms: { ...HALL, uMirror: { value: mirror ? 1 : 0 } },
      vertexShader: STATIC_VERT.replace('varying vec3 vO;', 'varying vec3 vO; attribute float aPow; varying float vPow;').replace('vO = position;', 'vO = position; vPow = aPow;'),
      fragmentShader: /* glsl */ `
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vPow;
        ${NOISE}
        ${HALL_GLSL}
        void main(){
          vec3 N = normalize(vN);
          bool inside = !gl_FrontFacing;
          if(inside) N = -N;
          ${MIRROR_GLSL}
          vec3 dif, spec, sheen;
          shade(P, N, V, 220.0, dif, spec, sheen);
          float F = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
          vec3 enamel = vec3(0.006, 0.012, 0.01);
          vec3 col = enamel * (dif + 0.02) + (spec * 1.4 + sheen) * (0.3 + 0.7 * F);
          // fake environment: the hall's warm glow in the enamel's curve, a bone pinline
          col += vec3(1.0, 0.82, 0.6) * 0.03 * pow(max(0.0, -N.y * 0.5 + 0.5), 3.0) * F;
          col += vec3(0.86, 0.82, 0.74) * (1.0 - smoothstep(0.004, 0.01, abs(vO.y + 0.2))) * (0.03 + dif.r * 0.6);
          col += uRimCol * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.5;
          // the lip ring catches the bulb
          float lip = smoothstep(0.75, 0.79, length(vO.xz)) * smoothstep(-0.55, -0.6, vO.y);
          col += vec3(1.0, 0.86, 0.66) * vPow * lip * 0.35;
          // inside: bone enamel lit by the bulb, hottest near it
          if(inside) col = vec3(0.92, 0.86, 0.74) * vPow * (0.55 + 2.4 * pow(smoothstep(-0.62, 0.15, vO.y), 1.4));
          col = fogMix(col, vW);
          gl_FragColor = vec4(col, 1.0);
        }`,
      side: THREE.DoubleSide,
    });
    this.aPow = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    shadeGeo.setAttribute('aPow', this.aPow);
    this.shades = new THREE.InstancedMesh(shadeGeo, lac, n);
    const bulbGeo = new THREE.SphereGeometry(0.15, 24, 16);
    bulbGeo.setAttribute('aPow', this.aPow);
    this.bulbMat = new THREE.ShaderMaterial({
      uniforms: { uMirror: { value: mirror ? 1 : 0 } },
      vertexShader: /* glsl */ `attribute float aPow; varying float vPow; varying vec3 vN; varying vec3 vW;
        void main(){ vPow = aPow; mat4 M = modelMatrix * instanceMatrix; vec4 w = M * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(M) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `varying float vPow; varying vec3 vN; varying vec3 vW; uniform float uMirror;
        void main(){ float f = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0);
          gl_FragColor = vec4(vec3(1.0, 0.88, 0.7) * vPow * (14.0 + 50.0 * f * f) * (uMirror > 0.5 ? 0.5 : 1.0), 1.0); }`,
    });
    this.bulbs = new THREE.InstancedMesh(bulbGeo, this.bulbMat, n);
    const rodGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 6);
    rodGeo.translate(0, 0.5, 0);
    rodGeo.setAttribute('aPow', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
    this.rods = new THREE.InstancedMesh(rodGeo, lac, n);
    for (const m of [this.shades, this.bulbs, this.rods]) {
      m.frustumCulled = false;
      if (mirror) m.renderOrder = -5;
      this.group.add(m);
    }
  }
  /** place fixture i at the lamp (shade opening along its direction), with light power (for the glow) */
  pose(i: number, L: Lamp, glow: number) {
    const k = this.scale;
    const d = L.target.clone().sub(L.pos).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
    const S = new THREE.Vector3(k, k, k);
    this.shades.setMatrixAt(i, new THREE.Matrix4().compose(L.pos.clone().addScaledVector(d, -0.32 * k), q, S));
    this.bulbs.setMatrixAt(i, new THREE.Matrix4().compose(L.pos.clone().addScaledVector(d, -0.24 * k), q, S));
    const top = L.pos.clone().addScaledVector(d, -0.62 * k);
    this.rods.setMatrixAt(i, new THREE.Matrix4().compose(top, new THREE.Quaternion(), new THREE.Vector3(k, 60, k)));
    this.aPow.setX(i, glow);
    this.shades.instanceMatrix.needsUpdate = true;
    this.bulbs.instanceMatrix.needsUpdate = true;
    this.rods.instanceMatrix.needsUpdate = true;
    this.aPow.needsUpdate = true;
  }
}


// ---------------------------------------------------------------- clerestory windows (moonlight)
/** a tall arched window in a side wall: glowing cool panes behind a mullion grid; local plane x (along wall) / y */
export function windowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uAmt: { value: 1 }, uCol: { value: new THREE.Vector3(0.55, 0.68, 1.0) } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uAmt; uniform vec3 uCol; varying vec2 vUv;
      void main(){
        // arched top: a semicircle over the upper part of the quad
        vec2 q = vec2(vUv.x - 0.5, vUv.y);
        float arch = vUv.y < 0.78 ? 1.0 : step(length(vec2(q.x, (vUv.y - 0.78) * 1.9)), 0.5);
        if(arch < 0.5) discard;
        float mx = abs(fract(vUv.x * 4.0) - 0.5);
        float my = abs(fract(vUv.y * 9.0) - 0.5);
        float mull = step(0.44, max(mx, my));
        float frame = step(0.47, abs(vUv.x - 0.5)) + step(vUv.y, 0.02);
        float glow = (0.65 + 0.35 * vUv.y) * (0.85 + 0.15 * sin(vUv.x * 40.0 + vUv.y * 13.0));
        vec3 col = uCol * glow * uAmt * (1.0 - clamp(mull + frame, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.DoubleSide,
  });
}

// ---------------------------------------------------------------- sand on the floor (ch1's tag)
/**
 * Wind-laid sand creeping across the marble: ripples (crests across the wind) shaded by the rig, so a low
 * raking sun makes each crest catch light and each lee fall dark. Coverage advances from +x over uAdvance and
 * banks up against the plinth. Alpha-blended over the floor (hides the reflection where it lies).
 */
export function sandFloorMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...HALL, uMirror: { value: 0 }, uAdvance: { value: 0 }, uPlinthZ: { value: 0.5 } },
    vertexShader: STATIC_VERT,
    fragmentShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      uniform float uAdvance, uPlinthZ;
      ${NOISE}
      ${HALL_GLSL}
      float ripple(vec2 q){
        float w = q.x * 24.0 + 5.0 * fbm3(vec3(q * 0.5, 4.0)) + 1.4 * sin(q.y * 2.3 + 2.0 * fbm3(vec3(q * 0.2, 7.0)));
        // asymmetric ripple: long stoss slope, short steep lee
        float f = fract(w / 6.2832);
        return (f < 0.78 ? f / 0.78 : (1.0 - f) / 0.22) * 0.5;
      }
      void main(){
        vec2 q = vW.xz;
        float front = 34.0 - uAdvance * 44.0;
        float cov = smoothstep(front - 3.0, front + 2.0, q.x + 4.0 * (fbm3(vec3(q * 0.15, 1.0)) - 0.5) * 2.0);
        cov = max(cov, uAdvance * 1.2 * exp(-max(0.0, q.y - uPlinthZ) / 1.6) * smoothstep(0.0, 0.4, uAdvance));
        cov *= smoothstep(0.0, 0.25, uAdvance);
        float patchy = smoothstep(0.25, 0.6, fbm3(vec3(q * 0.6, 2.0)) + cov * 0.5);
        float a = clamp(cov * patchy, 0.0, 1.0);
        if(a < 0.003) discard;
        float e = 0.004;
        float h = ripple(q), hx = ripple(q + vec2(e, 0.0)), hz = ripple(q + vec2(0.0, e));
        // ripples fade to an even sand tone where they'd alias (far away / grazing)
        float fw = fwidth(q.x * 24.0);
        float amp = 0.006 * (1.0 - smoothstep(0.6, 2.2, fw));
        vec3 N = normalize(vec3(-(hx - h) / e * amp, 1.0, -(hz - h) / e * amp));
        ${MIRROR_GLSL}
        vec3 dif, spec, sheen;
        shade(P, N, V, 12.0, dif, spec, sheen);
        float gr = vnoise(vec3(q * 140.0, 1.0));
        vec3 alb = vec3(0.6, 0.45, 0.29) * (0.85 + 0.25 * gr);
        vec3 col = alb * (dif * 1.1 + vec3(0.012, 0.009, 0.006)) + sheen * 0.15;
        // glints: quartz grains sparkling where the sun rakes
        col += vec3(1.0, 0.8, 0.55) * step(0.985, hash13(vec3(floor(q * 260.0), 3.0))) * dot(dif, vec3(0.33)) * 3.0;
        col = fogMix(col, vW);
        gl_FragColor = vec4(col * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}
