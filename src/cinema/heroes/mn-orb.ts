import * as THREE from 'three';
import type { Clock } from '../../motion/video.ts';
import type { Cinema } from '../cinema.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { MN } from '../songs/mini/palette.ts';

/**
 * THE ORB (No. 11 "Sable-Mini"; builder A, shared by every builder):
 * Sable-mini's face. A soft liquid-glass sphere, raymarched: a milky pastel
 * liquid swirling inside a thin iridescent glass skin (lilac to coral to
 * pearl, MN.lilac / MN.coral / MN.pearl), a softbox reflection and a small
 * sharp eye-glint, breathing with the 808s. Under the pastel liquid sits
 * Sable's Cherenkov-blue core (MN.cherenkov): `core` 0..1 thins the skin and
 * the milk until the blue shows ("the product is a skin over Sable").
 *
 * The SAME shader draws it in 3D (huge, filling the frame: B's chorus) and in
 * 2D (small, in the phone's UI: a bubble avatar, a corner badge, the lock
 * screen), so the two always read as one object.
 *
 * API
 *   const orb = new MnOrb();                   a 3D orb; add orb.mesh to your group
 *   orb.update({ center, radius, t, breath, core, glint, glow, spin, opacity })
 *                                              per sub-frame (pure function of the params)
 *   orbBreath(clock, t)                        0..1, the orb's breathing on the 808s (the bass envelope
 *                                              plus a slow swell on each kick); pass it as `breath`
 *   initOrb(cin)                               once in setup (MnPhone.create calls it): enables drawOrb's GPU path
 *   drawOrb(c2d, x, y, r, look)                draws the orb into ANY 2D canvas (phone.screen, the HUD, a card)
 *                                              at centre (x, y), radius r in that canvas's current units;
 *                                              `look` = { t, breath, core, glint, glow, spin, halo }.
 *                                              Call it from prepare()/hud(), never per sub-frame.
 *   ORB_GLSL                                   the shading chunk (vec4 orbShade(ro, rd, …)), for custom shaders
 *
 * Look parameters (all optional; defaults in DEFAULT_LOOK):
 *   t       seconds (the liquid's flow)
 *   breath  0..1 (radius +4%, the milk brightens; use orbBreath)
 *   core    0..1 (0 = the friendly pastel orb; 1 = skin gone thin, the blue core blazing through)
 *   glint   0..1 the eye-glint highlight (default 1)
 *   glow    overall brightness multiplier (default 1)
 *   spin    radians, turns the liquid's pattern (e.g. t * 0.2)
 *   halo    0..1 the soft outer glow (default 1; 2D only, the 3D one comes from bloom + this)
 *
 * Units: the orb is a unit sphere scaled by `radius` (world units) at `center`.
 * The 3D proxy is a back-faced sphere of 1.4 × radius, so the camera may come
 * very close (even graze the skin) and it still renders.
 */

export interface OrbLook {
  t: number;
  breath?: number;
  core?: number;
  glint?: number;
  glow?: number;
  spin?: number;
  halo?: number;
}

export const DEFAULT_LOOK: Required<OrbLook> = { t: 0, breath: 0, core: 0, glint: 1, glow: 1, spin: 0, halo: 1 };

const lin = (hex: string) => new THREE.Color(hex);

/** the orb's breathing on the 808s: 0..1 (bass envelope + a slow kick swell), pure in t */
export function orbBreath(clock: Clock, t: number) {
  const a = clock.audio;
  let low = 0;
  // a short look-back average: a soft attack, no sub-frame flicker
  for (let i = 0; i < 6; i++) low += a.low(t - i * 0.03);
  low /= 6;
  const kick = a.kickP(t, 0.42);
  const idle = 0.5 + 0.5 * Math.sin(t * 1.3);
  const v = Math.max(Math.min(1, low * 1.6) * 0.7, kick * 0.85) + idle * 0.12;
  return Math.max(0, Math.min(1, v));
}

/**
 * The shading chunk. orbShade(ro, rd, …) takes a ray in ORB space (the orb is
 * the unit sphere at the origin) and returns premultiplied colour (rgb, linear
 * HDR) and coverage (a); tHit is the ray distance to the skin (-1 on a miss).
 */
export const ORB_GLSL = /* glsl */ `
${NOISE}
uniform vec3 uLilac, uCoral, uPearl, uCher, uCoreCol;

vec3 orbPal(float x){
  // a loop: lilac -> coral -> pearl -> lilac
  x = fract(x);
  vec3 a = uLilac, b = uCoral, c = uPearl;
  if(x < 0.3333) return mix(a, b, smoothstep(0.0, 1.0, x*3.0));
  if(x < 0.6667) return mix(b, c, smoothstep(0.0, 1.0, x*3.0 - 1.0));
  return mix(c, a, smoothstep(0.0, 1.0, x*3.0 - 2.0));
}

mat2 orbRot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// the liquid: a slow domain-warped flow, 0..1
float orbFlow(vec3 p, float t){
  vec3 q = p*1.35;
  vec3 w = vec3(vnoise(q*1.2 + vec3(0.0, 0.0, t*0.21)), vnoise(q*1.2 + vec3(5.2, 1.3, -t*0.17)), vnoise(q*1.2 + vec3(2.1, 7.7, t*0.13)));
  q += (w - 0.5)*1.1;
  return fbm3(q + vec3(0.0, -t*0.09, t*0.05));
}

vec4 orbShade(vec3 ro, vec3 rd, float t, float breath, float core, float glint, float glow, float spin, float pix, out float tHit){
  tHit = -1.0;
  float b = dot(ro, rd);
  float c = dot(ro, ro) - 1.0;
  float h = b*b - c;
  // the soft outer glow (additive: alpha 0), from the ray's closest approach
  float closest = sqrt(max(dot(ro, ro) - b*b, 0.0));
  float haloK = exp(-max(closest - 1.0, 0.0)*5.5) * step(0.0, -b + 0.0001);
  vec3 halo = mix(uLilac, uCoral, 0.35) * haloK * 0.10 * (0.7 + 0.6*breath) * glow
            + uCher * haloK * 0.22 * core * glow;
  if(h < 0.0) return vec4(halo, 0.0);
  float sh = sqrt(h);
  float t0 = -b - sh, t1 = -b + sh;
  if(t1 < 0.0) return vec4(halo, 0.0);
  float tin = max(t0, 0.0);
  tHit = tin;
  vec3 P = ro + rd*tin;
  vec3 N = normalize(P);
  float ndv = clamp(dot(N, -rd), 0.0, 1.0);
  // edge coverage (analytic AA across the silhouette): distance from the limb in pixels
  float edge = clamp((1.0 - closest) / max(pix, 1e-5), 0.0, 1.0);

  // ---- the interior: the milky pastel liquid over the blue core
  vec3 acc = vec3(0.0);
  float T = 1.0;
  const int STEPS = 30;
  float dt = (t1 - tin) / float(STEPS);
  float milk = mix(1.0, 0.10, core);                // the pastel thins as the core shows
  float coreR = 0.30 + 0.04*breath + 0.10*core;
  for(int i = 0; i < STEPS; i++){
    vec3 x = P + rd*(dt*(float(i) + 0.5));
    float r = length(x);
    vec3 xs = x; xs.xz = orbRot(spin)*xs.xz;
    float f = orbFlow(xs, t);
    // milk: densest in a shell under the skin, swirled by the flow
    float shell = smoothstep(0.15, 0.95, r);
    float dens = milk * (0.55 + 1.4*f*f) * (0.35 + 0.9*shell) * 2.2;
    float hue = f*0.95 + x.y*0.22 + atan(xs.z, xs.x)*0.08 + 0.12;
    vec3 col = orbPal(hue) * (0.55 + 0.75*f) * (0.85 + 0.5*breath);
    // the core: a dense Cherenkov glow with flickering filaments
    float fil = vnoise(xs*7.0 + vec3(0.0, t*0.9, 0.0));
    float cd = exp(-pow(r / coreR, 2.0) * 2.2) * (0.75 + 0.5*fil);
    vec3 coreE = mix(uCher, uCoreCol, smoothstep(0.55, 1.0, cd)) * cd * (0.25 + 5.5*core);
    acc += T * (col*dens*0.55 + coreE) * dt;
    T *= exp(-(dens*1.15 + cd*0.6)*dt);
  }
  // the light behind the milk: a pearly back-glow
  acc += T * uPearl * 0.12 * milk;

  // ---- the skin: thin-film iridescence, a softbox, the eye-glint
  vec3 R = reflect(rd, N);
  float F = 0.04 + 0.96*pow(1.0 - ndv, 5.0);
  float film = (1.0 - ndv)*2.2 + N.y*0.35 + t*0.03;
  vec3 irid = 0.5 + 0.5*cos(6.28318*(vec3(0.0, 0.33, 0.67) + film));
  irid = mix(irid, orbPal(film*0.5), 0.55);
  // a big soft key reflection (a softbox up-left), and a cool fill from below-right
  vec3 L1 = normalize(vec3(-0.55, 0.62, 0.56));
  float sb = smoothstep(0.82, 0.97, dot(R, L1));
  vec3 L2 = normalize(vec3(0.6, -0.55, 0.58));
  float fill = smoothstep(0.88, 0.99, dot(R, L2));
  // the eye-glint: a small crisp highlight, a hair off-centre
  vec3 Lg = normalize(vec3(-0.30, 0.40, 0.87));
  float g = pow(max(dot(R, Lg), 0.0), 900.0) * 3.5 + pow(max(dot(R, Lg), 0.0), 120.0)*0.25;
  vec3 skin = irid * F * (0.55 + 0.6*milk) + uPearl*sb*0.42 + mix(uCoral, uCher, core)*fill*0.20 + vec3(1.0, 0.97, 0.99)*g*glint;
  // a coral rim where the room's warm light wraps the lower edge, lilac up top
  float rim = pow(1.0 - ndv, 2.5);
  skin += mix(uCoral, uLilac, smoothstep(-0.6, 0.6, N.y)) * rim * 0.35 * milk;
  skin += uCher * rim * 0.9 * core;

  vec3 col = acc*(1.0 - F*0.6) + skin;
  col *= glow;
  float a = edge;
  return vec4(col*a + halo*(1.0 - a), a);
}
`;

const VERT = /* glsl */ `
varying vec3 vWorld;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCenter; uniform float uRadius;
uniform float uTime, uBreath, uCore, uGlint, uGlow, uSpin, uOpacity, uPix;
uniform mat4 uPV;
varying vec3 vWorld;
${ORB_GLSL}
void main(){
  vec3 rdW = normalize(vWorld - cameraPosition);
  float R = uRadius * (1.0 + 0.04*uBreath);
  vec3 ro = (cameraPosition - uCenter) / R;
  float tHit;
  float dist = length(cameraPosition - uCenter);
  float pix = uPix * dist / R;
  vec4 o = orbShade(ro, rdW, uTime, uBreath, uCore, uGlint, uGlow, uSpin, pix, tHit);
  if(tHit >= 0.0){
    vec3 Pw = cameraPosition + rdW*(tHit*R);
    vec4 clip = uPV * vec4(Pw, 1.0);
    gl_FragDepth = clamp((clip.z/clip.w)*0.5 + 0.5, 0.0, 0.99999);
  } else {
    vec4 clip = uPV * vec4(uCenter, 1.0);
    gl_FragDepth = clamp((clip.z/clip.w)*0.5 + 0.5, 0.0, 0.99999);
  }
  gl_FragColor = o * uOpacity;
}
`;

function orbUniforms() {
  return {
    uLilac: { value: lin(MN.lilac) },
    uCoral: { value: lin(MN.coral) },
    uPearl: { value: lin(MN.pearl) },
    uCher: { value: lin(MN.cherenkov).multiplyScalar(1.6) },
    uCoreCol: { value: lin(MN.core).multiplyScalar(2.2) },
    uCenter: { value: new THREE.Vector3() },
    uRadius: { value: 1 },
    uTime: { value: 0 },
    uBreath: { value: 0 },
    uCore: { value: 0 },
    uGlint: { value: 1 },
    uGlow: { value: 1 },
    uSpin: { value: 0 },
    uOpacity: { value: 1 },
    uPix: { value: 0.001 },
    uPV: { value: new THREE.Matrix4() },
  };
}

/** a 3D orb: add `mesh` to your group and call update() every sub-frame */
export class MnOrb {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly center = new THREE.Vector3();
  radius = 1;

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: orbUniforms(),
      transparent: true,
      depthWrite: true,
      depthTest: true,
      side: THREE.BackSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendEquation: THREE.AddEquation,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1.4, 48, 32), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    const pv = new THREE.Matrix4();
    this.mesh.onBeforeRender = (r, _s, camera) => {
      const u = this.mat.uniforms;
      camera.updateMatrixWorld();
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      u.uPV.value.copy(pv);
      const cam = camera as THREE.PerspectiveCamera;
      const size = r.getDrawingBufferSize(new THREE.Vector2());
      u.uPix.value = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / Math.max(1, size.y);
    };
  }

  update(p: Partial<OrbLook> & { center?: THREE.Vector3Like; radius?: number; opacity?: number }) {
    if (p.center) this.center.set(p.center.x, p.center.y, p.center.z);
    if (p.radius !== undefined) this.radius = p.radius;
    const u = this.mat.uniforms;
    const L = { ...DEFAULT_LOOK, ...p };
    u.uCenter.value.copy(this.center);
    u.uRadius.value = this.radius;
    u.uTime.value = L.t;
    u.uBreath.value = L.breath;
    u.uCore.value = L.core;
    u.uGlint.value = L.glint;
    u.uGlow.value = L.glow;
    u.uSpin.value = L.spin;
    u.uOpacity.value = p.opacity ?? 1;
    this.mesh.position.copy(this.center);
    this.mesh.scale.setScalar(this.radius * (1 + 0.04 * L.breath));
    this.mesh.visible = (p.opacity ?? 1) > 0.001;
  }
}

// ------------------------------------------------------------------ 2D sprites
const SPRITE_FRAG = /* glsl */ `
precision highp float;
uniform float uTime, uBreath, uCore, uGlint, uGlow, uSpin, uHalo, uPix, uExtent;
varying vec2 vUv;
${ORB_GLSL}
void main(){
  // an orthographic view of the unit orb from +z
  vec2 p = (vUv*2.0 - 1.0) * uExtent;
  vec3 ro = vec3(p, 4.0);
  vec3 rd = vec3(0.0, 0.0, -1.0);
  float tHit;
  vec4 o = orbShade(ro, rd, uTime, uBreath, uCore, uGlint, uGlow, uSpin, uPix, tHit);
  // o is premultiplied, with the halo added outside the skin: scale that part by uHalo
  vec3 c = o.rgb * mix(uHalo, 1.0, o.a);
  // a display-referred encode: soft shoulder, then sRGB
  c = c / (1.0 + 0.55*c);
  c = pow(max(c, 0.0), vec3(1.0/2.2));
  // un-premultiply for the canvas; the glow outside the skin becomes a translucent colour
  float glowA = clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0) * (1.0 - o.a);
  float A = clamp(o.a + glowA, 0.0, 1.0);
  vec3 straight = A > 0.0 ? c / max(A, 1e-4) : vec3(0.0);
  gl_FragColor = vec4(clamp(straight, 0.0, 1.0), A);
}
`;

let spriteR: THREE.WebGLRenderer | null = null;
let spriteScene: THREE.Scene | null = null;
let spriteCam: THREE.OrthographicCamera | null = null;
let spriteMat: THREE.ShaderMaterial | null = null;
const spriteRT = new Map<number, THREE.WebGLRenderTarget>();
const spriteBuf = new Map<number, { px: Uint8Array; img: ImageData; cv: HTMLCanvasElement }>();
const EXTENT = 1.5;

/** enable drawOrb's GPU path (the same shader as the 3D orb); call once in setup */
export function initOrb(cin: Cinema) {
  if (spriteR === cin.renderer) return;
  spriteR = cin.renderer;
  spriteScene = new THREE.Scene();
  spriteCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const u = orbUniforms();
  spriteMat = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: SPRITE_FRAG,
    uniforms: { ...u, uHalo: { value: 1 }, uExtent: { value: EXTENT } },
    depthTest: false,
    depthWrite: false,
  });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), spriteMat);
  q.frustumCulled = false;
  spriteScene.add(q);
}

function spriteSize(px: number) {
  // power-of-two-ish buckets so render targets are reused
  const s = [64, 96, 128, 192, 256, 384, 512, 768];
  for (const v of s) if (px <= v) return v;
  return 768;
}

/** render the orb into a canvas of side n (GPU), or null if initOrb wasn't called */
function renderSprite(n: number, L: Required<OrbLook>): HTMLCanvasElement | null {
  if (!spriteR || !spriteScene || !spriteCam || !spriteMat) return null;
  let rt = spriteRT.get(n);
  if (!rt) {
    rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false });
    spriteRT.set(n, rt);
  }
  let buf = spriteBuf.get(n);
  if (!buf) {
    const cv = document.createElement('canvas');
    cv.width = n;
    cv.height = n;
    buf = { px: new Uint8Array(n * n * 4), img: new ImageData(n, n), cv };
    spriteBuf.set(n, buf);
  }
  const u = spriteMat.uniforms;
  u.uTime.value = L.t;
  u.uBreath.value = L.breath;
  u.uCore.value = L.core;
  u.uGlint.value = L.glint;
  u.uGlow.value = L.glow;
  u.uSpin.value = L.spin;
  u.uHalo.value = L.halo;
  u.uPix.value = (2 * EXTENT) / n;
  const r = spriteR;
  const prevRT = r.getRenderTarget();
  const prevClear = r.getClearColor(new THREE.Color());
  const prevA = r.getClearAlpha();
  r.setRenderTarget(rt);
  r.setClearColor(0x000000, 0);
  r.clear(true, false, false);
  r.render(spriteScene, spriteCam);
  r.readRenderTargetPixels(rt, 0, 0, n, n, buf.px);
  r.setRenderTarget(prevRT);
  r.setClearColor(prevClear, prevA);
  // flip rows (GL is bottom-up)
  const d = buf.img.data;
  const row = n * 4;
  for (let y = 0; y < n; y++) d.set(buf.px.subarray((n - 1 - y) * row, (n - y) * row), y * row);
  buf.cv.getContext('2d')!.putImageData(buf.img, 0, 0);
  return buf.cv;
}

/** a Canvas2D stand-in (only if initOrb was never called): radial pastel gradient */
function drawOrbFallback(c: CanvasRenderingContext2D, x: number, y: number, r: number, L: Required<OrbLook>) {
  c.save();
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r);
  g.addColorStop(0, MN.pearl);
  g.addColorStop(0.45, MN.lilac);
  g.addColorStop(0.85, MN.coral);
  g.addColorStop(1, 'rgba(255,143,163,0.6)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r * (1 + 0.04 * L.breath), 0, Math.PI * 2);
  c.fill();
  if (L.core > 0) {
    const k = c.createRadialGradient(x, y, 0, x, y, r * 0.6);
    k.addColorStop(0, `rgba(232,240,255,${L.core})`);
    k.addColorStop(0.5, `rgba(61,123,255,${L.core * 0.8})`);
    k.addColorStop(1, 'rgba(61,123,255,0)');
    c.fillStyle = k;
    c.fill();
  }
  c.restore();
}

/**
 * Draw the orb into a 2D canvas at (x, y) with radius r (the canvas's current
 * units; the current transform is honoured, so pass UI points on phone.screen).
 * Same shader as the 3D orb. Call from prepare()/hud() (it renders on the GPU).
 */
export function drawOrb(c: CanvasRenderingContext2D, x: number, y: number, r: number, look: OrbLook) {
  const L = { ...DEFAULT_LOOK, ...look };
  const m = c.getTransform();
  const sc = Math.hypot(m.a, m.b);
  const ext = EXTENT * (1 + 0.04 * L.breath);
  const n = spriteSize(2 * r * EXTENT * sc);
  const cv = renderSprite(n, L);
  if (!cv) return drawOrbFallback(c, x, y, r, L);
  const half = r * ext;
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(cv, x - half, y - half, half * 2, half * 2);
  c.restore();
}
