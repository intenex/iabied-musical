import * as THREE from 'three';
import { hash } from '../kit/anim.ts';

/**
 * THE SIGN SHOP's tube layer (internal to heroes/ld-signs.ts; builder D).
 *
 * Every neon tube the sign shop bends (company names, flags, the `$` register
 * sign) goes through `bendTube()` here, so the whole shop switches to builder
 * A's neon kit (heroes/ld-neon.ts) in one place when it lands. Until then this
 * is a LOCAL STAND-IN with the same material signature: a glass tube with a
 * near-white core and a saturated edge (HDR, so the bloom gives the halo), a
 * soft additive halo sleeve for the haze, unlit tubes as dark glass with a
 * fresnel rim (clear) or milky phosphor (gold/white), and the hardware at every
 * tube end: the back-bend into a black electrode boot on the backer.
 *
 * Behaviours (pure functions of time; key them on sub.frameT so a stutter
 * never averages into a dim blur across a frame's sub-frames):
 *   strike(t, t0, seed, dur?)   0 before t0; two or three stutters over `dur` s; then 1
 *   flicker(t, seed, badness)   a failing tube: 1 with dropouts (badness 0..1; 1 = mostly dead, sputtering)
 *   chase(t, i, n, rate, duty)  a chaser: element i of n lit when the wave passes (no in-betweens)
 */

export interface TubeLook {
  /** the halo colour (saturated) */
  color: string;
  /** the near-white core */
  core: string;
  /** phosphor-coated glass (gold, white): milky when unlit; else clear glass */
  phosphor?: boolean;
  /** HDR gain of the lit tube (default 6) */
  intensity?: number;
  /** strength of the additive halo sleeve (default 1; 0 = none) */
  halo?: number;
}

export interface BentTube {
  /** add this to your group (the glass + the halo sleeve + electrode boots) */
  group: THREE.Group;
  /** 0..1 how lit (strike × flicker × blackout); updates the material */
  setLevel(l: number): void;
  /** the material uniforms (uLevel, uIntensity, uColor, uCore) */
  mat: THREE.ShaderMaterial;
}

const TUBE_VERT = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vec4 mv = viewMatrix * w;
  vV = -mv.xyz;
  vN = normalize(mat3(viewMatrix) * mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * mv;
}`;

const TUBE_FRAG = /* glsl */ `
uniform vec3 uColor; uniform vec3 uCore; uniform vec3 uGlass;
uniform float uLevel; uniform float uIntensity; uniform float uPhos;
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  vec3 n = normalize(vN); vec3 v = normalize(vV);
  float f = clamp(abs(dot(n, v)), 0.0, 1.0);
  // lit: gas glows through the whole bore; the path through the middle is longest (a hot core),
  // the edges are thin and carry the saturated colour
  float core = smoothstep(0.55, 0.99, f);
  vec3 lit = mix(uColor, uCore, core * 0.45) * uIntensity * (0.30 + 0.70 * f);
  // unlit: clear glass is a dark line with a bright fresnel rim; phosphor glass is milky
  float fres = pow(max(1.0 - f, 0.0), 3.0);
  vec3 glass = mix(uGlass * (0.010 + 0.16 * fres) + vec3(0.02) * pow(f, 40.0),
                   uGlass * (0.020 + 0.05 * f + 0.08 * fres), uPhos);
  float l = clamp(uLevel, 0.0, 1.0);
  gl_FragColor = vec4(glass * (1.0 - l) + lit * l, 1.0);
}`;

const HALO_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uLevel; uniform float uHalo;
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  vec3 n = normalize(vN); vec3 v = normalize(vV);
  float f = clamp(abs(dot(n, v)), 0.0, 1.0);
  // a soft sleeve of light in the haze around the tube: brightest on the tube's axis line
  float a = pow(f, 3.0) * uHalo * clamp(uLevel, 0.0, 1.0);
  gl_FragColor = vec4(uColor * a, 1.0);
}`;

const col = (s: string) => new THREE.Color(s);

export function tubeMaterial(look: TubeLook) {
  return new THREE.ShaderMaterial({
    vertexShader: TUBE_VERT,
    fragmentShader: TUBE_FRAG,
    uniforms: {
      uColor: { value: col(look.color) },
      uCore: { value: col(look.core) },
      uGlass: { value: look.phosphor ? col('#DCDAD4') : col('#8E97A6') },
      uLevel: { value: 0 },
      uIntensity: { value: look.intensity ?? 4 },
      uPhos: { value: look.phosphor ? 1 : 0 },
    },
  });
}

function haloMaterial(look: TubeLook) {
  return new THREE.ShaderMaterial({
    vertexShader: TUBE_VERT,
    fragmentShader: HALO_FRAG,
    uniforms: { uColor: { value: col(look.color) }, uLevel: { value: 0 }, uHalo: { value: 0.22 * (look.halo ?? 1) } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

let BOOT_MAT: THREE.MeshStandardMaterial | null = null;
let STANDOFF_MAT: THREE.MeshPhysicalMaterial | null = null;
export function hardwareMats(env?: THREE.Texture) {
  if (!BOOT_MAT) {
    BOOT_MAT = new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.55, metalness: 0 });
    STANDOFF_MAT = new THREE.MeshPhysicalMaterial({ color: '#b9c4cc', roughness: 0.15, metalness: 0, transparent: true, opacity: 0.35 });
  }
  if (env) {
    BOOT_MAT.envMap = env;
    BOOT_MAT.envMapIntensity = 0.05;
    STANDOFF_MAT!.envMap = env;
    STANDOFF_MAT!.envMapIntensity = 0.15;
  }
  return { boot: BOOT_MAT, standoff: STANDOFF_MAT! };
}

/** a polyline with every corner rounded to radius r (a glass bender's bend) */
export function filletPolyline(pts: THREE.Vector3[], r: number, steps = 5): THREE.Vector3[] {
  if (pts.length < 3 || r <= 0) return pts.map((p) => p.clone());
  const out: THREE.Vector3[] = [pts[0].clone()];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const da = a.clone().sub(b), dc = c.clone().sub(b);
    const la = da.length(), lc = dc.length();
    if (la < 1e-6 || lc < 1e-6) continue;
    da.divideScalar(la);
    dc.divideScalar(lc);
    const ang = Math.acos(THREE.MathUtils.clamp(da.dot(dc), -1, 1));
    if (ang > Math.PI - 0.05) {
      out.push(b.clone());
      continue;
    }
    const cut = Math.min(r / Math.tan(ang / 2), la * 0.45, lc * 0.45);
    const p0 = b.clone().addScaledVector(da, cut);
    const p1 = b.clone().addScaledVector(dc, cut);
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      // quadratic Bezier p0 → b → p1 (close to a circular bend at these sizes)
      const q = p0.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(p1, u * u);
      out.push(q);
    }
  }
  out.push(pts[pts.length - 1].clone());
  // drop duplicates
  return out.filter((p, i) => i === 0 || p.distanceTo(out[i - 1]) > 1e-5);
}

class PolyCurve extends THREE.Curve<THREE.Vector3> {
  private cum: number[] = [0];
  constructor(private pts: THREE.Vector3[]) {
    super();
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  }
  get length() {
    return this.cum[this.cum.length - 1];
  }
  getPoint(u: number, target = new THREE.Vector3()) {
    const L = this.length * THREE.MathUtils.clamp(u, 0, 1);
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < L) i++;
    const a = this.cum[i - 1], b = this.cum[i];
    const k = b > a ? (L - a) / (b - a) : 0;
    return target.copy(this.pts[i - 1]).lerp(this.pts[i], k);
  }
}

export interface BendOpts {
  /** tube radius (m); a 12 mm tube is 0.006 */
  radius: number;
  /** bend radius at corners (default 2.5 × the tube's diameter) */
  bend?: number;
  /** how far the tube's ends bend back into the backer (m; 0 = no back-bends or boots) */
  backBend?: number;
  /** standoff spacing along the tube (m; 0 = none) */
  standoffs?: number;
  /** environment for the hardware */
  env?: THREE.Texture;
  /** radial segments (default 10) */
  radial?: number;
}

/**
 * Bend one tube along a polyline in its group's local space (the backer is the
 * plane z = 0 behind it; give points at z = the tube's standoff height). Its
 * ends bend back to the backer into black electrode boots, and clear standoffs
 * hold it off the backer.
 */
export function bendTube(points: THREE.Vector3[], look: TubeLook, o: BendOpts, mat?: THREE.ShaderMaterial): BentTube {
  const g = new THREE.Group();
  const r = o.radius;
  let pts = points.map((p) => p.clone());
  const back = o.backBend ?? 0;
  if (back > 0 && pts.length >= 2) {
    const z0 = pts[0].z;
    const first = pts[0].clone(); first.z = z0 - back;
    const last = pts[pts.length - 1].clone(); last.z = pts[pts.length - 1].z - back;
    pts = [first, ...pts, last];
  }
  const path = filletPolyline(pts, o.bend ?? r * 5);
  const curve = new PolyCurve(path);
  const segs = Math.max(8, Math.min(600, Math.round(curve.length / (r * 1.6))));
  const geo = new THREE.TubeGeometry(curve, segs, r, o.radial ?? 10, false);
  const m = mat ?? tubeMaterial(look);
  g.add(new THREE.Mesh(geo, m));
  const halo = haloMaterial(look);
  if ((look.halo ?? 1) > 0) {
    const hg = new THREE.TubeGeometry(curve, Math.max(8, Math.round(segs / 2)), r * 4.5, 8, false);
    const hm = new THREE.Mesh(hg, halo);
    hm.renderOrder = 5;
    g.add(hm);
  }
  const hw = hardwareMats(o.env);
  if (back > 0) {
    const bootGeo = new THREE.CylinderGeometry(r * 2.2, r * 2.4, back * 0.75, 12);
    bootGeo.rotateX(Math.PI / 2);
    for (const e of [pts[0], pts[pts.length - 1]]) {
      const b = new THREE.Mesh(bootGeo, hw.boot);
      b.position.set(e.x, e.y, e.z + back * 0.375);
      g.add(b);
    }
  }
  if ((o.standoffs ?? 0) > 0 && curve.length > (o.standoffs ?? 0) * 1.2) {
    const n = Math.floor(curve.length / o.standoffs!);
    const sg = new THREE.CylinderGeometry(r * 0.7, r * 0.9, 1, 8);
    sg.rotateX(Math.PI / 2);
    for (let k = 1; k <= n; k++) {
      const p = curve.getPoint(k / (n + 1));
      const h = Math.max(0.002, p.z);
      const s = new THREE.Mesh(sg, hw.standoff);
      s.scale.set(1, 1, h);
      s.position.set(p.x, p.y, p.z - h / 2);
      g.add(s);
    }
  }
  return {
    group: g,
    mat: m,
    setLevel(l: number) {
      m.uniforms.uLevel.value = l;
      halo.uniforms.uLevel.value = l;
    },
  };
}

// ---------------------------------------------------------------- behaviours (pure functions of time)

/** a tube striking at t0: two or three stutters over `dur` seconds, then steady (seeded per tube) */
export function strike(t: number, t0: number, seed = 0, dur = 0.24): number {
  if (t < t0) return 0;
  const x = t - t0;
  if (x >= dur) return 1;
  const n = 5 + Math.floor(hash(seed * 7.7 + 1.3) * 3); // slices: on/off alternating
  const k = Math.floor((x / dur) * n);
  const h = hash(seed * 13.1 + k * 3.7);
  return k % 2 === 0 ? 0.55 + 0.45 * h : 0.06 * h;
}

/** a failing tube: 1 with dropouts; badness 0..1 (1 = mostly dead, sputtering a dull glow) */
export function flicker(t: number, seed = 0, badness = 0.3): number {
  const slot = Math.floor(t * 18);
  const h = hash(slot * 1.37 + seed * 91.3);
  const burst = hash(Math.floor(t * 2.3) * 7.1 + seed * 3.3); // bad spells come and go
  const p = badness * (0.35 + 0.65 * burst);
  if (h < p) return 0.04 + 0.2 * hash(slot + seed);
  return badness > 0.75 ? 0.35 + 0.4 * hash(slot * 0.7 + seed) : 1;
}

/** a chaser: element i of n is lit while the wave passes it (rate in elements per second; duty = lit share) */
export function chase(t: number, i: number, n: number, rate = 8, duty = 0.34, period = 3): number {
  const pos = Math.floor(t * rate);
  return ((pos - i) % period + period) % period < Math.max(1, Math.round(period * duty)) ? 1 : 0;
}
