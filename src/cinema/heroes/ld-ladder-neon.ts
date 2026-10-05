import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { hash, noise1 } from '../kit/anim.ts';
import { STROKE_FONT } from './sh-trails.ts';
import { LD } from '../songs/ladder/palette.ts';

/**
 * STAND-IN NEON for ld-ladder (builder B) until A's neon kit (`heroes/ld-neon.ts`) lands. It mirrors the
 * API A announced (NeonSign: tube / text / build / set / update / light, and the pure functions strike,
 * flicker, chase, steps, warm), so switching is an import change in ld-ladder.ts. DELETE THIS FILE once
 * ld-ladder imports ld-neon.
 *
 * One NeonSign = one merged draw for all its tubes (a core pass and a halo pass). Each tube has a level
 * (0..1) set per sub-frame; the core is near-white at the tube's centre and its gas colour at the edges, the
 * halo a soft additive shell (the haze); an unlit tube is glass catching a little light; argon blue (`rung`)
 * warms up after it strikes. Tubes never get thinner than ~1.6 px on screen (they widen and dim).
 */

export type Gas = 'rung' | 'gold' | 'danger' | 'white' | 'climber' | 'nixie' | 'violet' | 'green';
const GAS: Record<Gas, { halo: string; core: string; phosphor: boolean; argon?: boolean; gain: number }> = {
  rung: { halo: LD.rung, core: LD.rungCore, phosphor: false, argon: true, gain: 1.0 },
  gold: { halo: LD.gold, core: LD.goldCore, phosphor: true, gain: 1.0 },
  danger: { halo: LD.danger, core: LD.dangerCore, phosphor: false, gain: 1.0 },
  white: { halo: '#C9D6FF', core: '#FFFFFF', phosphor: true, gain: 0.9 },
  climber: { halo: '#D9D0FF', core: LD.climberCore, phosphor: true, gain: 0.9 },
  nixie: { halo: LD.nixie, core: LD.nixieCore, phosphor: false, gain: 1.0 },
  violet: { halo: LD.flagViolet, core: '#F3E9FF', phosphor: true, gain: 1.0 },
  green: { halo: LD.flagGreen, core: '#E8FFF1', phosphor: true, gain: 1.0 },
};

// ---------------------------------------------------------------- pure functions of time (key on sub.frameT)
const FR = 1 / 30;
const STUTTERS = [
  [1, 0, 0.7, 0, 1],
  [0.8, 0, 0, 1, 0.3, 1],
  [1, 0.2, 1, 0, 0.6, 1],
  [0.6, 0, 1],
  [1, 0, 0, 0.5, 0, 1],
];
/** a tube's level for a strike at t0: a stutter of a few frames, then steady (0 before t0) */
export function strike(t: number, t0: number, seed = 0): number {
  if (!(t >= t0 - 1e-6)) return 0;
  const n = Math.floor((t - t0) / FR + 1e-4);
  const pat = STUTTERS[Math.floor(hash(seed * 13.17 + 3.1) * STUTTERS.length) % STUTTERS.length];
  return n < pat.length ? pat[n] : 1;
}
/** a failing tube: steady at 1 with dropouts; badness 0 (fine) .. 1 (barely lit) */
export function flicker(t: number, seed = 0, badness = 0.3): number {
  const f = Math.floor(t / FR);
  const cell = Math.floor(t * 2.3 + hash(seed) * 7);
  const bad = hash(cell * 1.7 + seed * 31.1) < badness;
  if (!bad) return 1;
  const h = hash(f * 0.913 + seed * 7.7);
  return h < 0.45 ? 0 : h < 0.7 ? 0.35 : 1;
}
/**
 * the `??` that never fully lights: glows a dull pink, dies, tries again (a burst of flashes), forever.
 * Returns 0..0.6 (never 1). Each seed sputters on its own rhythm.
 */
export function sputter(t: number, seed = 0): number {
  const f = Math.floor(t / FR);
  const cellLen = 0.55 + 0.5 * hash(seed * 3.3);
  const c = Math.floor((t + hash(seed) * 3) / cellLen);
  const kind = hash(c * 2.71 + seed * 17.3);
  const h = hash(f * 0.37 + seed * 5.1);
  if (kind < 0.42) return 0.12 + 0.05 * h; // dull pink glow, cold electrodes
  if (kind < 0.62) return h < 0.85 ? 0 : 0.06; // dead
  // trying again: frame-to-frame flashes
  return h < 0.3 ? 0.55 : h < 0.55 ? 0 : h < 0.8 ? 0.3 : 0.1;
}
/** a chasing border: bulb i of n is on when the chase passes it (period = bulbs in a repeat, on = lit share) */
export function chase(t: number, i: number, o: { rate?: number; period?: number; on?: number } = {}): number {
  const period = o.period ?? 3;
  const ph = (i - Math.floor(t * (o.rate ?? 8))) % period;
  return (ph + period) % period < Math.max(1, Math.round((o.on ?? 0.34) * period)) ? 1 : 0;
}
/** how many of `times` have passed at t */
export function steps(t: number, times: number[]): number {
  let n = 0;
  for (const x of times) if (t >= x) n++;
  return n;
}
/** argon warm-up after a strike at t0: 0 (cold: dim lavender) .. 1 (full blue) over ~1.4 s */
export function warm(t: number, t0: number): number {
  if (!(t >= t0)) return 0;
  const x = Math.min(1, (t - t0) / 1.4);
  return 1 - (1 - x) * (1 - x);
}
/** a dead letter: true for about `share` of seeds */
export function dead(seed: number, share = 0.08): boolean {
  return hash(seed * 9.31 + 0.7) < share;
}
export { noise1 };

// ---------------------------------------------------------------- glyphs (block caps; the script is A's)
type Strokes = [number, number][][];
const DOLLAR: Strokes = [
  [[4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3], [3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]],
  [[2, 6], [2, 7]],
  [[2, -1], [2, 0]],
];
const NARROW: Record<string, number> = { ',': 2.6, '.': 2.6, ' ': 3.4, ':': 2.6, '1': 4.6, '!': 3.0 };
function chaikin(p: [number, number][], n = 2): [number, number][] {
  let q = p;
  for (let k = 0; k < n; k++) {
    if (q.length < 3) return q;
    const r: [number, number][] = [q[0]];
    for (let i = 0; i < q.length - 1; i++) {
      const [ax, ay] = q[i];
      const [bx, by] = q[i + 1];
      r.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    r.push(q[q.length - 1]);
    q = r;
  }
  return q;
}
/** lay a string out in the single-stroke caps (cap height 6, advance 5.2; commas narrow) */
export function glyphLayout(str: string) {
  const glyphs: { ch: string; strokes: Strokes; x0: number; x1: number }[] = [];
  let x = 0;
  for (const ch of str.toUpperCase()) {
    const adv = NARROW[ch] ?? 5.2;
    if (ch !== ' ') {
      const g = ch === '$' ? DOLLAR : STROKE_FONT[ch];
      if (g) {
        const dx = ch === ',' || ch === '.' ? -1.1 : ch === '1' ? -0.3 : 0;
        glyphs.push({ ch, strokes: g.map((s) => chaikin(s).map(([a, b]) => [a + x + dx, b] as [number, number])), x0: x, x1: x + 4 });
      }
    }
    x += adv;
  }
  return { glyphs, width: Math.max(0, x - (NARROW[str[str.length - 1]] ?? 5.2) + 4) };
}

// ---------------------------------------------------------------- NeonSign
export interface Frame2 {
  origin: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
}
export interface TubeOpts {
  gas: Gas;
  /** glass radius (m), default 0.0075 */
  radius?: number;
  closed?: boolean;
  /** 2D points are mapped through this frame (x along right, y along up) */
  frame?: Frame2;
  /** the ends dive back into the backer by this much (m) along −(right×up), painted out (blockout); default 0 */
  dive?: number;
}
export interface TextOpts {
  style?: 'block' | 'script';
  frame: Frame2;
  box: { w: number; h: number };
  align?: 'left' | 'center' | 'right';
  gas: Gas;
  id: string;
  radius?: number;
  dive?: number;
  /** largest cap height (m) */
  maxCap?: number;
}

const tmpV = new THREE.Vector3();
interface Pending {
  pts: THREE.Vector3[];
  r: number;
  gas: Gas;
  closed: boolean;
  dive: number;
  back: THREE.Vector3;
}

export class NeonSign {
  readonly group = new THREE.Group();
  private pending: Pending[] = [];
  private levels!: Float32Array;
  private tex!: THREE.DataTexture;
  private gasOf: Gas[] = [];
  private warmOf: number[] = [];
  core!: THREE.Mesh;
  halo!: THREE.Mesh;
  private lights: { ids: number[]; light: THREE.PointLight; power: number }[] = [];
  /** per-sign tuning */
  haloRadius = 0.07;
  constructor(readonly o: { radial?: number; haloRadius?: number; env?: THREE.Texture } = {}) {
    if (o.haloRadius) this.haloRadius = o.haloRadius;
  }
  get count() {
    return this.pending.length;
  }
  tube(points: (THREE.Vector3 | [number, number])[] | THREE.Curve<THREE.Vector3>, o: TubeOpts): number {
    let pts: THREE.Vector3[];
    if (points instanceof THREE.Curve) pts = points.getPoints(48);
    else
      pts = points.map((p) =>
        p instanceof THREE.Vector3
          ? p.clone()
          : o.frame
            ? o.frame.origin.clone().addScaledVector(o.frame.right, p[0]).addScaledVector(o.frame.up, p[1])
            : new THREE.Vector3(p[0], p[1], 0),
      );
    const back = o.frame ? new THREE.Vector3().crossVectors(o.frame.right, o.frame.up).normalize().negate() : new THREE.Vector3(0, 0, -1);
    this.pending.push({ pts, r: o.radius ?? 0.0075, gas: o.gas, closed: !!o.closed, dive: o.dive ?? 0, back });
    this.gasOf.push(o.gas);
    this.warmOf.push(1);
    return this.pending.length - 1;
  }
  /** single-stroke block caps fitted into box (w × h, centred on frame.origin); script falls back to caps here */
  text(str: string, o: TextOpts) {
    const L = glyphLayout(str);
    const capByH = o.box.h / 7.2;
    const capByW = o.box.w / Math.max(1e-6, L.width);
    const unit = Math.min(capByH, capByW, (o.maxCap ?? 1e9) / 6);
    const overflow = unit < Math.min(capByH, (o.maxCap ?? 1e9) / 6) * 0.25;
    const w = L.width * unit;
    const x0 = o.align === 'left' ? -o.box.w / 2 : o.align === 'right' ? o.box.w / 2 - w : -w / 2;
    const y0 = -3 * unit;
    const tubes: number[] = [];
    const glyphs: number[][] = [];
    for (const g of L.glyphs) {
      const ids: number[] = [];
      for (const s of g.strokes)
        ids.push(
          this.tube(
            s.map(([a, b]) => [x0 + a * unit, y0 + b * unit] as [number, number]),
            { gas: o.gas, frame: o.frame, radius: o.radius, dive: o.dive ?? 0.05 },
          ),
        );
      tubes.push(...ids);
      glyphs.push(ids);
    }
    if (overflow) console.warn(`[fit] OVERFLOW ${o.id}: "${str}"`);
    return { tubes, glyphs, cap: unit * 6, width: w, overflow };
  }
  /** a light thrown by a group of tubes (point light at the middle of p0..p1) */
  light(ids: number[], o: { p0: THREE.Vector3; p1?: THREE.Vector3; color?: THREE.ColorRepresentation; power?: number; distance?: number }) {
    const l = new THREE.PointLight(o.color ?? GAS[this.gasOf[ids[0]] ?? 'white'].halo, 0, o.distance ?? 0, 2);
    l.position.copy(o.p1 ? o.p0.clone().add(o.p1).multiplyScalar(0.5) : o.p0);
    this.group.add(l);
    this.lights.push({ ids, light: l, power: o.power ?? 6 });
    return l;
  }
  set(id: number | number[], level: number, warmth = 1) {
    if (Array.isArray(id)) for (const i of id) this.set(i, level, warmth);
    else if (id >= 0 && id < this.gasOf.length) {
      this.levels[id * 4] = level;
      this.levels[id * 4 + 1] = warmth;
    }
  }
  level(id: number) {
    return this.levels[id * 4];
  }
  build() {
    const n = this.pending.length;
    const radial = this.o.radial ?? 7;
    let verts = 0;
    let idx = 0;
    const paths = this.pending.map((p) => {
      const pts = p.pts.slice();
      // ends dive back into the backer (blockout-painted)
      const block: number[] = pts.map(() => 0);
      if (p.dive > 0 && !p.closed && pts.length >= 2) {
        const a = pts[0].clone();
        const b = pts[pts.length - 1].clone();
        // [deep, mid, a, ..., b, mid, deep]: a short 90° bend back through the backer, painted out
        pts.unshift(a.clone().addScaledVector(p.back, p.dive), a.clone().addScaledVector(p.back, p.dive * 0.4));
        pts.push(b.clone().addScaledVector(p.back, p.dive * 0.4), b.clone().addScaledVector(p.back, p.dive));
        block.unshift(1, 1);
        block.push(1, 1);
      }
      if (p.closed) {
        pts.push(pts[0].clone());
        block.push(0);
      }
      verts += pts.length * radial;
      idx += (pts.length - 1) * radial * 6;
      return { p, pts, block };
    });
    const pos = new Float32Array(verts * 3);
    const nor = new Float32Array(verts * 3);
    const cen = new Float32Array(verts * 3);
    const rad = new Float32Array(verts * 2); // radius, blockout
    const unit = new Float32Array(verts);
    const halo = new Float32Array(verts * 3);
    const core = new Float32Array(verts * 4);
    const index = new Uint32Array(idx);
    let v = 0;
    let ii = 0;
    const c = new THREE.Color();
    const T = new THREE.Vector3();
    const N = new THREE.Vector3();
    const B = new THREE.Vector3();
    const prevT = new THREE.Vector3();
    paths.forEach(({ p, pts, block }, ti) => {
      const g = GAS[p.gas];
      c.set(g.halo);
      const hr = c.r, hg = c.g, hb = c.b;
      c.set(g.core);
      const v0 = v;
      for (let k = 0; k < pts.length; k++) {
        const a = pts[Math.max(0, k - 1)];
        const b = pts[Math.min(pts.length - 1, k + 1)];
        T.subVectors(b, a).normalize();
        if (k === 0) {
          // initial normal: any perpendicular
          N.set(0, 0, 1);
          if (Math.abs(T.dot(N)) > 0.9) N.set(0, 1, 0);
          N.sub(tmpV.copy(T).multiplyScalar(N.dot(T))).normalize();
        } else {
          // parallel transport
          const ax = new THREE.Vector3().crossVectors(prevT, T);
          const s = ax.length();
          if (s > 1e-6) N.applyAxisAngle(ax.normalize(), Math.asin(Math.min(1, s)) * (prevT.dot(T) < 0 ? -1 : 1));
          N.sub(tmpV.copy(T).multiplyScalar(N.dot(T))).normalize();
        }
        prevT.copy(T);
        B.crossVectors(T, N).normalize();
        for (let j = 0; j < radial; j++) {
          const ang = (j / radial) * Math.PI * 2;
          const nx = N.x * Math.cos(ang) + B.x * Math.sin(ang);
          const ny = N.y * Math.cos(ang) + B.y * Math.sin(ang);
          const nz = N.z * Math.cos(ang) + B.z * Math.sin(ang);
          const P = pts[k];
          pos.set([P.x + nx * p.r, P.y + ny * p.r, P.z + nz * p.r], v * 3);
          nor.set([nx, ny, nz], v * 3);
          cen.set([P.x, P.y, P.z], v * 3);
          rad.set([p.r, block[k] ?? 0], v * 2);
          unit[v] = ti;
          halo.set([hr, hg, hb], v * 3);
          core.set([c.r, c.g, c.b, g.phosphor ? 1 : 0], v * 4);
          v++;
        }
      }
      for (let k = 0; k < pts.length - 1; k++)
        for (let j = 0; j < radial; j++) {
          const a = v0 + k * radial + j;
          const b = v0 + k * radial + ((j + 1) % radial);
          const a2 = a + radial;
          const b2 = b + radial;
          index.set([a, a2, b, b, a2, b2], ii);
          ii += 6;
        }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('aCenter', new THREE.BufferAttribute(cen, 3));
    geo.setAttribute('aRad', new THREE.BufferAttribute(rad, 2));
    geo.setAttribute('aUnit', new THREE.BufferAttribute(unit, 1));
    geo.setAttribute('aHalo', new THREE.BufferAttribute(halo, 3));
    geo.setAttribute('aCore', new THREE.BufferAttribute(core, 4));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.computeBoundingSphere();
    if (geo.boundingSphere) geo.boundingSphere.radius += 0.3;
    this.levels = new Float32Array(Math.max(1, n) * 4);
    for (let i = 0; i < n; i++) this.levels[i * 4 + 1] = 1;
    this.tex = new THREE.DataTexture(this.levels, Math.max(1, n), 1, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter;
    this.tex.needsUpdate = true;
    const uniforms = {
      uLevels: { value: this.tex },
      uN: { value: Math.max(1, n) },
      uPxH: { value: 1080 },
      uMinPx: { value: 1.6 },
      uGain: { value: 1 },
      uGlass: { value: 1 },
      uHaloR: { value: this.haloRadius },
      uHaloGain: { value: 0.9 },
      uSpill: { value: new THREE.Color(0.02, 0.025, 0.04) },
      fogColor: { value: new THREE.Color() },
      fogDensity: { value: 0 },
      fogNear: { value: 1 },
      fogFar: { value: 1000 },
    };
    const vert = (haloPass: boolean) => /* glsl */ `
      attribute vec3 aCenter; attribute vec2 aRad; attribute float aUnit; attribute vec3 aHalo; attribute vec4 aCore;
      uniform sampler2D uLevels; uniform float uN, uPxH, uMinPx, uHaloR;
      varying vec3 vN; varying vec3 vV; varying float vLevel; varying float vWarm; varying float vDim; varying float vBlock;
      varying vec3 vHalo; varying vec4 vCore; varying float vFogDepth;
      void main(){
        vec4 L = texture2D(uLevels, vec2((aUnit + 0.5) / uN, 0.5));
        vLevel = L.x; vWarm = L.y;
        vec4 cv = modelViewMatrix * vec4(aCenter, 1.0);
        float depth = max(0.01, -cv.z);
        float pxWorld = depth * 2.0 / (projectionMatrix[1][1] * uPxH);
        float r = aRad.x;
        float rEff = max(r, uMinPx * 0.5 * pxWorld);
        vDim = r / rEff;
        ${haloPass ? 'rEff = rEff + uHaloR + 2.5 * pxWorld;' : ''}
        vec3 p = aCenter + normal * rEff;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = -mv.xyz;
        vBlock = aRad.y; vHalo = aHalo; vCore = aCore;
        vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`;
    const fragHead = /* glsl */ `
      uniform float uGain, uGlass, uHaloGain; uniform vec3 uSpill;
      uniform vec3 fogColor; uniform float fogDensity;
      varying vec3 vN; varying vec3 vV; varying float vLevel; varying float vWarm; varying float vDim; varying float vBlock;
      varying vec3 vHalo; varying vec4 vCore; varying float vFogDepth;
      vec3 gasColor(){
        // argon (blue, not phosphor): cold it's a dim lavender, it warms to full blue
        vec3 cold = vec3(0.42, 0.30, 0.95);
        return vCore.w < 0.5 && vHalo.b > vHalo.r * 1.6 ? mix(cold, vHalo, vWarm) : vHalo;
      }
      float fogK(){
        #ifdef USE_FOG
          return exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        #else
          return 1.0;
        #endif
      }`;
    const coreMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: vert(false),
      fragmentShader: /* glsl */ `${fragHead}
        void main(){
          vec3 n = normalize(vN); vec3 v = normalize(vV);
          float ndv = abs(dot(n, v));
          float lv = vLevel * (1.0 - vBlock);
          float warmGain = vCore.w < 0.5 && vHalo.b > vHalo.r * 1.6 ? mix(0.45, 1.0, vWarm) : 1.0;
          vec3 gc = gasColor();
          // the glowing gas column: saturated gas colour with a paler, hotter centre line
          float centre = pow(ndv, 5.0);
          vec3 hot = mix(gc, vCore.rgb, 0.5);
          vec3 emit = mix(gc * 0.9, hot * 1.5, centre) * 2.4 * lv * warmGain * uGain * vDim;
          // a low level reads as a dull glow of the gas colour (pinkish for neon red)
          emit = mix(gc * 0.8 * lv * 2.0 * vDim, emit, smoothstep(0.08, 0.5, lv));
          // unlit glass: a rim catching spill, a specular streak; phosphor glass is milky
          float rim = pow(1.0 - ndv, 2.0);
          vec3 glass = (vCore.w > 0.5 ? vec3(0.86, 0.85, 0.83) * (0.004 + 0.012 * rim) : vec3(0.55, 0.59, 0.65) * (0.002 + 0.02 * rim))
                       + uSpill * rim * 0.7 + vec3(0.02) * pow(max(0.0, 1.0 - abs(dot(n, normalize(vec3(0.3, 0.8, 0.5))) - 0.95) * 18.0), 3.0);
          glass *= uGlass * (1.0 - vBlock * 0.8);
          if (vBlock > 0.5) glass = vec3(0.006);
          vec3 col = glass * (1.0 - clamp(lv, 0.0, 1.0)) + emit;
          float fk = fogK();
          col = mix(fogColor * 0.0, col, fk);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    coreMat.fog = true;
    const haloMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: vert(true),
      fragmentShader: /* glsl */ `${fragHead}
        void main(){
          vec3 n = normalize(vN); vec3 v = normalize(vV);
          float ndv = abs(dot(n, v));
          float lv = vLevel * (1.0 - vBlock);
          float warmGain = vCore.w < 0.5 && vHalo.b > vHalo.r * 1.6 ? mix(0.4, 1.0, vWarm) : 1.0;
          float a = pow(ndv, 5.0);
          vec3 col = gasColor() * a * lv * uHaloGain * warmGain * 0.42;
          gl_FragColor = vec4(col * fogK(), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    haloMat.fog = true;
    this.core = new THREE.Mesh(geo, coreMat);
    this.halo = new THREE.Mesh(geo, haloMat);
    this.halo.renderOrder = 5;
    this.core.frustumCulled = this.halo.frustumCulled = false;
    this.group.add(this.core, this.halo);
    this.pending = [];
  }
  /** once per sub-frame after set(): uploads levels; master multiplies every level (the blackout) */
  update(cin: Cinema, _frameT: number, o: { master?: number; gain?: number; glass?: number } = {}) {
    const m = o.master ?? 1;
    if (m !== 1) for (let i = 0; i < this.gasOf.length; i++) this.levels[i * 4] *= m;
    this.tex.needsUpdate = true;
    const u = (this.core.material as THREE.ShaderMaterial).uniforms;
    u.uPxH.value = cin.lensUniforms.uPxH.value;
    u.uGain.value = o.gain ?? 1;
    u.uGlass.value = o.glass ?? 1;
    for (const L of this.lights) {
      let s = 0;
      for (const id of L.ids) s = Math.max(s, this.levels[id * 4]);
      L.light.intensity = L.power * s;
      L.light.visible = s > 0.002;
    }
  }
}
