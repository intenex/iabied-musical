import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import type { Cinema } from '../../cinema.ts';
import { COLOR_GLSL, srgb } from './color.ts';
import { makeLights, type Lights } from './toon.ts';

/**
 * CLEAR LINE renderer: a cel-shaded world with designed ink lines, presented
 * through the Cinema.
 *
 * The Cinema's own scene holds one full-screen PRESENTER quad. Each time the
 * Cinema renders a sub-frame, the presenter's scene hook renders the Clear
 * Line world with the Cinema's (jittered) camera:
 *
 *   1. shadow   the pendant's depth map (a wide perspective from the bulb)
 *   2. main     every toon material, MRT: colour (display sRGB, alpha = glow)
 *               + G-buffer (view normal, view depth, ink id); supersampled ×ss
 *   3. seed     each pixel compares its 8 neighbours: a SILHOUETTE where the
 *               depth leaves the surface's own plane (owned by the nearer
 *               object), an INTERSECTION where two objects touch, a CREASE
 *               where the normal folds; it records the owner's ink id, the
 *               line's width and strength (lines taper as the edge fades)
 *   4. ink      each pixel takes the strongest seed within reach, a disk
 *               whose radius is that line's half-width: designed weights,
 *               anti-aliased analytically, mixed in display space
 *   5. present  a tent-filtered downsample in linear light, then the exact
 *               inverse of the Cinema's AgX, so the frame lands on the
 *               designed colours; glow pixels are pushed into HDR to bloom
 *
 * Line weights are in design pixels (the short side of the frame = 1080), per
 * ink id: `ink(name, { color, width, crease, inner, touch, priority })`.
 * Silhouettes draw at `width`, same-object overlaps at `width × inner`,
 * touching objects at `width × touch` (the higher-priority object's ink),
 * creases at `width × crease`.
 *
 * Cost: one scene pass (plus a shadow pass) per sub-frame, three full-screen
 * passes. Cinema samples can stay at 1–2: the supersampling is internal.
 */

export interface InkStyle {
  color: string;
  /** silhouette width, design px */
  width: number;
  /** crease width as a fraction of width (default 0.5) */
  crease?: number;
  /** same-object overlap width fraction (default 0.75) */
  inner?: number;
  /** touching-objects width fraction (default 0.55) */
  touch?: number;
  /** who owns a touching line (higher wins; default 1) */
  priority?: number;
}

const MAX_INK = 64;

const QUAD_VERT = /* glsl */ `
out vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const SEED_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tG;
uniform vec2 uTexel;
uniform vec2 uProjXY;
uniform vec4 uInkA[${MAX_INK}];
uniform vec4 uInkB[${MAX_INK}];
uniform float uTau0, uTau1, uCrease0, uCrease1;
in vec2 vUv;
layout(location = 0) out vec4 o;
vec3 octDec(vec2 e){
  vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  float t = max(-n.z, 0.0);
  n.x += n.x >= 0.0 ? -t : t;
  n.y += n.y >= 0.0 ? -t : t;
  return normalize(n);
}
vec3 vpos(vec2 uv, float z){ return vec3((uv * 2.0 - 1.0) * uProjXY * z, -z); }
const vec2 OFFS[8] = vec2[8](vec2(1,0), vec2(-1,0), vec2(0,1), vec2(0,-1), vec2(1,1), vec2(-1,1), vec2(1,-1), vec2(-1,-1));
void main(){
  vec4 gp = texture(tG, vUv);
  float idp = floor(gp.w + 0.5);
  float zp = idp < 0.5 ? 1e4 : gp.z;
  vec3 np = octDec(gp.xy);
  vec3 Pp = vpos(vUv, zp);
  float bestW = 0.0, bestS = 0.0, bestId = 0.0, bestScore = 0.0;
  for (int k = 0; k < 8; k++) {
    vec2 uv = vUv + OFFS[k] * uTexel;
    vec4 gq = texture(tG, uv);
    float idq = floor(gq.w + 0.5);
    if (idp < 0.5 && idq < 0.5) continue;
    float zq = idq < 0.5 ? 1e4 : gq.z;
    vec3 nq = octDec(gq.xy);
    vec3 Pq = vpos(uv, zq);
    float own = zq < zp ? idq : idp;
    float dpl = (idp < 0.5 || idq < 0.5) ? 1e3 : min(abs(dot(Pq - Pp, np)), abs(dot(Pp - Pq, nq)));
    float tau = uTau0 + uTau1 * min(zp, zq);
    float sdep = smoothstep(tau, tau * 2.5, dpl);
    float s = 0.0, scale = 1.0;
    if (sdep > 0.0) {
      s = sdep;
      scale = idp == idq ? uInkB[int(own)].y : 1.0;
    } else if (idp != idq) {
      own = uInkB[int(idp)].w >= uInkB[int(idq)].w ? idp : idq;
      s = 1.0;
      scale = uInkB[int(own)].z;
    } else {
      s = smoothstep(uCrease0, uCrease1, 1.0 - dot(np, nq));
      scale = uInkB[int(own)].x;
    }
    float ww = uInkA[int(own)].w * scale;
    float score = ww * s;
    if (score > bestScore) { bestScore = score; bestW = ww; bestS = s; bestId = own; }
  }
  o = vec4(bestId / 255.0, bestW / 8.0, bestS, bestScore > 0.0 ? 1.0 : 0.0);
}
`;

const INK_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSeed, tColor;
uniform vec2 uTexel;
uniform float uPx;
uniform int uR;
uniform vec4 uInkA[${MAX_INK}];
in vec2 vUv;
layout(location = 0) out vec4 o;
void main(){
  vec4 c = texture(tColor, vUv);
  float cov = 0.0;
  vec3 ink = vec3(0.0);
  for (int j = -7; j <= 7; j++) {
    if (abs(j) > uR) continue;
    for (int i = -7; i <= 7; i++) {
      if (abs(i) > uR) continue;
      vec2 o2 = vec2(float(i), float(j));
      float d = length(o2);
      if (d > float(uR) + 0.5) continue;
      vec4 s = texture(tSeed, vUv + o2 * uTexel);
      if (s.a < 0.5) continue;
      float w = s.g * 8.0 * uPx;
      float st = s.b;
      float hw = max(w * 0.5 - 0.5, 0.0) * sqrt(st);
      float k = (1.0 - smoothstep(hw - 0.65, hw + 0.65, d)) * smoothstep(0.0, 0.3, st) * min(1.0, w * 0.5);
      if (k > cov) { cov = k; ink = uInkA[int(s.r * 255.0 + 0.5)].rgb; }
    }
  }
  o = vec4(mix(c.rgb, ink, cov), c.a);
}
`;

const GLOW_DOWN_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uFirst;
${COLOR_GLSL}
in vec2 vUv;
layout(location = 0) out vec4 o;
vec3 tap(vec2 off){
  vec4 t = texture(tSrc, vUv + off * uTexel);
  return uFirst > 0.5 ? srgbToLin(t.rgb) * t.a : t.rgb;
}
void main(){
  // 4 bilinear taps = a 4×4 box
  vec3 c = tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0));
  o = vec4(c * 0.25, 1.0);
}
`;

const GLOW_BLUR_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uDir;
in vec2 vUv;
layout(location = 0) out vec4 o;
void main(){
  // 9-tap gaussian (sigma ≈ 2.5 texels) with linear-sampling offsets
  vec3 c = texture(tSrc, vUv).rgb * 0.1633;
  c += (texture(tSrc, vUv + uDir * 1.4588).rgb + texture(tSrc, vUv - uDir * 1.4588).rgb) * 0.2766;
  c += (texture(tSrc, vUv + uDir * 3.4048).rgb + texture(tSrc, vUv - uDir * 3.4048).rgb) * 0.1167;
  c += (texture(tSrc, vUv + uDir * 5.3533).rgb + texture(tSrc, vUv - uDir * 5.3533).rgb) * 0.0245;
  c += (texture(tSrc, vUv + uDir * 7.3).rgb + texture(tSrc, vUv - uDir * 7.3).rgb) * 0.0022;
  o = vec4(c, 1.0);
}
`;

const PRESENT_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tFinal, tGlowA, tGlowB;
uniform vec2 uInRes;
uniform float uSS, uGlowA, uGlowB;
${COLOR_GLSL}
in vec2 vUv;
layout(location = 0) out vec4 o;
void main(){
  // tent filter of radius ss internal pixels around this output pixel, in linear light
  vec2 c = gl_FragCoord.xy * uSS;
  ivec2 lo = ivec2(floor(c - uSS));
  int n = int(uSS * 2.0);
  vec3 acc = vec3(0.0);
  float g = 0.0, wsum = 0.0;
  for (int j = 0; j < 8; j++) {
    if (j >= n) break;
    for (int i = 0; i < 8; i++) {
      if (i >= n) break;
      ivec2 p = clamp(lo + ivec2(i, j), ivec2(0), ivec2(uInRes) - 1);
      vec2 d = (vec2(lo + ivec2(i, j)) + 0.5 - c) / uSS;
      float w = max(0.0, 1.0 - abs(d.x)) * max(0.0, 1.0 - abs(d.y));
      vec4 t = texelFetch(tFinal, p, 0);
      acc += srgbToLin(t.rgb) * w;
      g += t.a * w;
      wsum += w;
    }
  }
  acc /= wsum;
  // glow (emissive pixels only), added in display light
  acc += texture(tGlowA, vUv).rgb * uGlowA + texture(tGlowB, vUv).rgb * uGlowB;
  o = vec4(invAgxLin(acc), 1.0);
}
`;

export class ClearLine {
  readonly world = new THREE.Scene();
  readonly lights: Lights = makeLights();
  /** internal supersampling factor (2 = 4 samples per output pixel) */
  ss = 2;
  /** depth-edge threshold: metres + metres per metre of distance */
  tau0 = 0.0035;
  tau1 = 0.004;
  /** crease: 1 − cos(angle) range over which a fold fades in */
  crease0 = 0.22;
  crease1 = 0.42;
  /** glow (emissive pixels): a tight and a wide halo, added in display light */
  glowA = 1.1;
  glowB = 0.9;
  /** shadow camera at the key */
  readonly shadowCam = new THREE.PerspectiveCamera(130, 1, 0.04, 5);
  readonly presenter: THREE.Mesh;

  private inkA = Array.from({ length: MAX_INK }, () => new THREE.Vector4(0, 0, 0, 0));
  private inkB = Array.from({ length: MAX_INK }, () => new THREE.Vector4(0.5, 0.75, 0.55, 1));
  private inkIds = new Map<string, number>();
  private rtMain!: THREE.WebGLRenderTarget;
  private rtSeed!: THREE.WebGLRenderTarget;
  private rtFinal!: THREE.WebGLRenderTarget;
  private rtShadow: THREE.WebGLRenderTarget;
  private seedQuad: FullScreenQuad;
  private inkQuad: FullScreenQuad;
  private downQuad: FullScreenQuad;
  private blurQuad: FullScreenQuad;
  private rtGA!: THREE.WebGLRenderTarget;
  private rtGA2!: THREE.WebGLRenderTarget;
  private rtGB!: THREE.WebGLRenderTarget;
  private rtGB2!: THREE.WebGLRenderTarget;
  private shadowMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  private size = { w: 0, h: 0, ss: 0 };
  private busy = false;
  private hidden: THREE.Object3D[] = [];
  private clearColor = srgb('#101322');

  constructor(readonly cin: Cinema, o: { shadowSize?: number } = {}) {
    const S = o.shadowSize ?? 3072;
    const dt = new THREE.DepthTexture(S, S);
    dt.type = THREE.UnsignedIntType;
    dt.compareFunction = THREE.LessEqualCompare;
    dt.minFilter = THREE.LinearFilter;
    dt.magFilter = THREE.LinearFilter;
    this.rtShadow = new THREE.WebGLRenderTarget(S, S, { depthTexture: dt, depthBuffer: true });
    this.lights.uShadowMap.value = dt;
    this.lights.uShadowTexel.value = 1 / S;
    const mk = (frag: string, uniforms: Record<string, THREE.IUniform>) =>
      new FullScreenQuad(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false }));
    this.seedQuad = mk(SEED_FRAG, {
      tG: { value: null },
      uTexel: { value: new THREE.Vector2() },
      uProjXY: { value: new THREE.Vector2() },
      uInkA: { value: this.inkA },
      uInkB: { value: this.inkB },
      uTau0: { value: this.tau0 },
      uTau1: { value: this.tau1 },
      uCrease0: { value: this.crease0 },
      uCrease1: { value: this.crease1 },
    });
    this.inkQuad = mk(INK_FRAG, {
      tSeed: { value: null },
      tColor: { value: null },
      uTexel: { value: new THREE.Vector2() },
      uPx: { value: 2 },
      uR: { value: 3 },
      uInkA: { value: this.inkA },
    });
    this.downQuad = mk(GLOW_DOWN_FRAG, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 1 } });
    this.blurQuad = mk(GLOW_BLUR_FRAG, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    const pm = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: QUAD_VERT,
      fragmentShader: PRESENT_FRAG,
      uniforms: { tFinal: { value: null }, tGlowA: { value: null }, tGlowB: { value: null }, uInRes: { value: new THREE.Vector2() }, uSS: { value: 2 }, uGlowA: { value: 1 }, uGlowB: { value: 1 } },
      depthTest: false,
      depthWrite: false,
    });
    this.presenter = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pm);
    this.presenter.frustumCulled = false;
    cin.scene.add(this.presenter);
    cin.scene.background = new THREE.Color(0, 0, 0);
    cin.scene.onBeforeRender = (r, _s, cam, target) => this.renderWorld(r, cam as THREE.PerspectiveCamera, target as unknown as THREE.WebGLRenderTarget | null);
  }

  /** register (or update) an ink style; returns its id for toon({ id }) */
  ink(name: string, s: InkStyle): number {
    let id = this.inkIds.get(name);
    if (id === undefined) {
      id = this.inkIds.size + 1;
      if (id >= MAX_INK) throw new Error('clearline: too many ink ids');
      this.inkIds.set(name, id);
    }
    const c = srgb(s.color);
    this.inkA[id].set(c.r, c.g, c.b, s.width);
    this.inkB[id].set(s.crease ?? 0.5, s.inner ?? 0.75, s.touch ?? 0.55, s.priority ?? 1);
    return id;
  }

  idOf(name: string) {
    return this.inkIds.get(name) ?? 0;
  }

  /** objects (and their children) left out of the shadow pass */
  noCast(...o: THREE.Object3D[]) {
    this.hidden.push(...o);
  }

  /** aim the shadow camera from the key light (call after moving the key) */
  updateShadowCam() {
    const L = this.lights;
    const c = this.shadowCam;
    c.position.copy(L.uKeyPos.value);
    const up = Math.abs(L.uKeyAxis.value.y) > 0.9 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
    c.up.copy(up);
    c.lookAt(c.position.clone().add(L.uKeyAxis.value));
    c.updateMatrixWorld(true);
    c.updateProjectionMatrix();
    const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    L.uShadowMat.value.copy(bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }

  private ensureSize() {
    const w = this.cin.pxW * this.ss;
    const h = this.cin.pxH * this.ss;
    if (this.size.w === w && this.size.h === h) return;
    this.size = { w, h, ss: this.ss };
    this.rtMain?.dispose();
    this.rtSeed?.dispose();
    this.rtFinal?.dispose();
    this.rtMain = new THREE.WebGLRenderTarget(w, h, {
      count: 2,
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
    });
    const flat = (type: THREE.TextureDataType) =>
      new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    this.rtSeed = flat(THREE.UnsignedByteType);
    this.rtFinal = flat(THREE.HalfFloatType);
    const lin = (ww: number, hh: number) =>
      new THREE.WebGLRenderTarget(Math.max(2, ww), Math.max(2, hh), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    [this.rtGA, this.rtGA2, this.rtGB, this.rtGB2].forEach((t) => t?.dispose());
    this.rtGA = lin(w >> 2, h >> 2);
    this.rtGA2 = lin(w >> 2, h >> 2);
    this.rtGB = lin(w >> 4, h >> 4);
    this.rtGB2 = lin(w >> 4, h >> 4);
  }

  private renderWorld(r: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, target: THREE.WebGLRenderTarget | null) {
    if (this.busy) return;
    this.busy = true;
    this.ensureSize();
    const prevClear = r.getClearColor(new THREE.Color());
    const prevAlpha = r.getClearAlpha();
    const prevAuto = r.autoClear;
    r.autoClear = true;
    // 1. shadow map from the key
    this.updateShadowCam();
    const vis = this.hidden.map((o) => o.visible);
    this.hidden.forEach((o) => (o.visible = false));
    this.world.overrideMaterial = this.shadowMat;
    r.setRenderTarget(this.rtShadow);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, false);
    r.render(this.world, this.shadowCam);
    this.world.overrideMaterial = null;
    this.hidden.forEach((o, i) => (o.visible = vis[i]));
    // 2. main: colour + G-buffer
    r.setRenderTarget(this.rtMain);
    r.setClearColor(this.clearColor, 0);
    r.clear(true, true, false);
    r.render(this.world, camera);
    // 3. seeds
    const w = this.size.w;
    const h = this.size.h;
    const su = (this.seedQuad.material as THREE.ShaderMaterial).uniforms;
    su.tG.value = this.rtMain.textures[1];
    su.uTexel.value.set(1 / w, 1 / h);
    const pe = camera.projectionMatrix.elements;
    su.uProjXY.value.set(1 / pe[0], 1 / pe[5]);
    su.uTau0.value = this.tau0;
    su.uTau1.value = this.tau1;
    su.uCrease0.value = this.crease0;
    su.uCrease1.value = this.crease1;
    r.setRenderTarget(this.rtSeed);
    this.seedQuad.render(r);
    // 4. ink
    const px = this.cin.scale * this.ss;
    let maxW = 0;
    for (const v of this.inkA) maxW = Math.max(maxW, v.w);
    const iu = (this.inkQuad.material as THREE.ShaderMaterial).uniforms;
    iu.tSeed.value = this.rtSeed.texture;
    iu.tColor.value = this.rtMain.textures[0];
    iu.uTexel.value.set(1 / w, 1 / h);
    iu.uPx.value = px;
    iu.uR.value = Math.min(7, Math.ceil(maxW * px * 0.5));
    r.setRenderTarget(this.rtFinal);
    this.inkQuad.render(r);
    // 5. glow: emissive pixels, a tight halo (¼ res) and a wide one (1/16)
    const du = (this.downQuad.material as THREE.ShaderMaterial).uniforms;
    const bu = (this.blurQuad.material as THREE.ShaderMaterial).uniforms;
    const down = (src: THREE.Texture, sw: number, sh: number, dst: THREE.WebGLRenderTarget, first: boolean) => {
      du.tSrc.value = src;
      du.uTexel.value.set(1 / sw, 1 / sh);
      du.uFirst.value = first ? 1 : 0;
      r.setRenderTarget(dst);
      this.downQuad.render(r);
    };
    const blur = (a: THREE.WebGLRenderTarget, b: THREE.WebGLRenderTarget) => {
      bu.tSrc.value = a.texture;
      bu.uDir.value.set(1 / a.width, 0);
      r.setRenderTarget(b);
      this.blurQuad.render(r);
      bu.tSrc.value = b.texture;
      bu.uDir.value.set(0, 1 / a.height);
      r.setRenderTarget(a);
      this.blurQuad.render(r);
    };
    down(this.rtFinal.texture, w, h, this.rtGA, true);
    blur(this.rtGA, this.rtGA2);
    down(this.rtGA.texture, this.rtGA.width, this.rtGA.height, this.rtGB, false);
    blur(this.rtGB, this.rtGB2);
    // 6. the presenter (drawn by the Cinema's own pass) reads rtFinal and the glow
    const pu = (this.presenter.material as THREE.ShaderMaterial).uniforms;
    pu.tFinal.value = this.rtFinal.texture;
    pu.tGlowA.value = this.rtGA.texture;
    pu.tGlowB.value = this.rtGB.texture;
    pu.uGlowA.value = this.glowA;
    pu.uGlowB.value = this.glowB;
    pu.uInRes.value.set(w, h);
    pu.uSS.value = this.ss;
    r.setRenderTarget(target);
    r.setClearColor(prevClear, prevAlpha);
    r.autoClear = prevAuto;
    this.busy = false;
  }
}
