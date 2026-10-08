import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import type { Cinema } from '../../cinema.ts';
import { SDF2, VEC_FRAG_HEAD, VEC_FRAG_LIGHT, VEC_FRAG_MAIN, VEC_VERT } from './glsl.ts';

/**
 * KINETIC VECTOR STAGE: a 2.5D compositor for flat vector parts in real 3D.
 *
 * Why its own little pipeline instead of the Cinema's HDR one: a vector look
 * lives or dies on exact palette colours and clean edges. The Cinema tone-maps
 * through AgX (it desaturates saturated colours like the Cherenkov blue, and
 * averaging sub-frames in HDR fattens bright edges). So the stage renders its
 * parts in display-linear light, averages its own sub-frames there (true
 * motion blur, correct edge blending), encodes to sRGB with a dither, and
 * hands the finished picture to the Cinema through the HUD layer, which the
 * Cinema composites after its tone curve: the palette reaches the screen
 * exactly, and the Cinema still adds its film grain on top. (Set
 * cin.samples = 1 and leave cin.scene empty: the Cinema pass costs nothing.)
 *
 * Live in a browser at 60 fps: the same stage renders straight to a canvas
 * (render(t, pose, 1)); one sample of ~60 SDF quads is a couple of ms of GPU.
 *
 *   const stage = new VecStage(cin);
 *   stage.add(part) …
 *   cin.frame(t, () => {}, () => stage.render(t, (ts) => pose(ts), 4));
 */

export interface StageLight {
  pos: THREE.Vector3;
  /** linear colour with intensity folded in */
  color: THREE.Color;
  /** falloff radius (m): intensity halves at this distance */
  radius: number;
  /** spot axis (unit) and cone cosine; cone -1 = omni */
  dir: THREE.Vector3;
  cone: number;
  /** 0..1: how much the light's colour overrides the surface colour (a gel on a pale surface) */
  tint: number;
}

export interface PartOpts {
  /** quad bounds in part units [x0, y0, x1, y1] (the local origin is the pivot) */
  bounds: [number, number, number, number];
  /** GLSL that defines `void paint(vec2 p, inout Paint P)` and, when lit, `float sil(vec2 p)` */
  glsl: string;
  uniforms?: Record<string, THREE.IUniform>;
  /** painter's order (higher draws later) */
  order: number;
  lit?: boolean;
  /** [crescent offset m, crescent depth 0..1, rim width m, rim strength] */
  shade?: [number, number, number, number];
  /** grain in the light pools (0..0.4) */
  grain?: number;
  defines?: Record<string, string | number>;
  name?: string;
}

export class Part extends THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  readonly u: Record<string, THREE.IUniform>;
  constructor(stage: VecStage, o: PartOpts) {
    const [x0, y0, x1, y1] = o.bounds;
    const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
    geo.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
    const u: Record<string, THREE.IUniform> = {
      ...stage.shared,
      uOpacity: { value: 1 },
      uBlurPx: { value: 0 },
      uBR: { value: new THREE.Vector3(1, 0, 0) },
      uBU: { value: new THREE.Vector3(0, 1, 0) },
      uBO: { value: new THREE.Vector3(0, 0, 1) },
      uShade: { value: new THREE.Vector4(...(o.shade ?? [0.012, 0.45, 0.006, 0.6])) },
      uGrain: { value: o.grain ?? 0.06 },
      uLGain: { value: new THREE.Vector2(1, 1) },
      uDrop: { value: new THREE.Vector4(0, 0, 0, 0) },
      uTerm: { value: 0.02 },
      ...(o.uniforms ?? {}),
    };
    const lit = o.lit ?? true;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VEC_VERT,
      fragmentShader: [SDF2, VEC_FRAG_HEAD, o.glsl, lit ? VEC_FRAG_LIGHT : '', VEC_FRAG_MAIN].join('\n'),
      uniforms: u,
      defines: { ...(lit ? { LIT: 1 } : {}), ...(o.defines ?? {}) },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    super(geo, mat);
    this.u = u;
    this.renderOrder = o.order;
    this.frustumCulled = false;
    this.name = o.name ?? '';
  }
  /** copy the part's world basis into its uniforms (after matrixWorld is current) */
  syncBasis() {
    const e = this.matrixWorld.elements;
    (this.u.uBR.value as THREE.Vector3).set(e[0], e[1], e[2]).normalize();
    (this.u.uBU.value as THREE.Vector3).set(e[4], e[5], e[6]).normalize();
    (this.u.uBO.value as THREE.Vector3).set(e[8], e[9], e[10]).normalize();
  }
  set opacity(v: number) {
    this.u.uOpacity.value = v;
    this.visible = v > 0.001;
  }
}

const PRESENT_FRAG = /* glsl */ `
uniform sampler2D tAcc; uniform vec2 uRes; uniform float uVig, uSeed;
float h(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){
  vec3 c = texelFetch(tAcc, ivec2(gl_FragCoord.xy), 0).rgb;
  vec2 d = gl_FragCoord.xy / uRes - 0.5; d.x *= uRes.x / uRes.y;
  c *= mix(1.0, smoothstep(1.15, 0.15, length(d)), uVig);
  c = clamp(c, 0.0, 1.0);
  vec3 s = mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  s += (h(gl_FragCoord.xy + uSeed) + h(gl_FragCoord.xy * 1.37 + uSeed + 7.0) - 1.0) / 255.0;
  gl_FragColor = vec4(s, 1.0);
}`;
const QUAD_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const ACC_FRAG = /* glsl */ `uniform sampler2D tSrc; uniform float uW; void main(){ gl_FragColor = vec4(texelFetch(tSrc, ivec2(gl_FragCoord.xy), 0).rgb * uW, uW); }`;

export class VecStage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.05, 300);
  /** focus distance (m) and aperture radius (m) for per-layer defocus */
  focus = 4;
  aperture = 0;
  /** vignette strength, applied in linear light */
  vignette = 0.3;
  background = new THREE.Color(0x05060c);
  readonly lights: StageLight[];
  readonly shared: Record<string, THREE.IUniform>;
  readonly parts: Part[] = [];
  private rtSub!: THREE.WebGLRenderTarget;
  private rtAcc!: THREE.WebGLRenderTarget;
  private acc: FullScreenQuad;
  private present: FullScreenQuad;
  private w = 0;
  private h = 0;

  constructor(readonly cin: Cinema) {
    const L = (): StageLight => ({ pos: new THREE.Vector3(), color: new THREE.Color(0, 0, 0), radius: 1, dir: new THREE.Vector3(0, -1, 0), cone: -1, tint: 0.2 });
    this.lights = [L(), L()];
    this.shared = {
      uFocus: { value: 4 },
      uCoC: { value: 0 },
      uSeed: { value: 0 },
      uAmb: { value: new THREE.Color(0.1, 0.11, 0.2) },
      uLPos: { value: [new THREE.Vector4(), new THREE.Vector4()] },
      uLCol: { value: [new THREE.Color(), new THREE.Color()] },
      uLDir: { value: [new THREE.Vector4(0, -1, 0, -1), new THREE.Vector4(0, -1, 0, -1)] },
      uLTint: { value: new THREE.Vector2(0.15, 0.5) },
    };
    this.acc = new FullScreenQuad(
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: ACC_FRAG,
        uniforms: { tSrc: { value: null }, uW: { value: 1 } },
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.present = new FullScreenQuad(
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: PRESENT_FRAG,
        uniforms: { tAcc: { value: null }, uRes: { value: new THREE.Vector2() }, uVig: { value: 0.3 }, uSeed: { value: 0 } },
        depthTest: false,
        depthWrite: false,
      }),
    );
  }

  add(part: Part, parent: THREE.Object3D = this.scene) {
    parent.add(part);
    this.parts.push(part);
    return part;
  }

  part(o: PartOpts, parent: THREE.Object3D = this.scene) {
    return this.add(new Part(this, o), parent);
  }

  get ambient() {
    return this.shared.uAmb.value as THREE.Color;
  }

  private ensure() {
    const { pxW, pxH } = this.cin;
    if (pxW === this.w && pxH === this.h) return;
    this.w = pxW;
    this.h = pxH;
    this.rtSub?.dispose();
    this.rtAcc?.dispose();
    const opts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false } as const;
    this.rtSub = new THREE.WebGLRenderTarget(pxW, pxH, { ...opts, colorSpace: THREE.LinearSRGBColorSpace });
    this.rtAcc = new THREE.WebGLRenderTarget(pxW, pxH, { ...opts, type: THREE.FloatType });
  }

  private syncShared() {
    const cam = this.camera;
    const s = this.shared;
    s.uFocus.value = this.focus;
    // blur diameter in pixels for a point at depth z: aperture * |1/z - 1/focus| * pixels per unit at the near plane
    s.uCoC.value = (2 * this.aperture * this.h) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    this.lights.forEach((l, i) => {
      (s.uLPos.value[i] as THREE.Vector4).set(l.pos.x, l.pos.y, l.pos.z, l.radius);
      (s.uLCol.value[i] as THREE.Color).copy(l.color);
      (s.uLDir.value[i] as THREE.Vector4).set(l.dir.x, l.dir.y, l.dir.z, l.cone);
    });
    (s.uLTint.value as THREE.Vector2).set(this.lights[0].tint, this.lights[1].tint);
  }

  /**
   * Render the frame at time t: `pose(ts)` must pose every part, the camera
   * (stage.camera, stage.focus, stage.aperture) and the lights for time ts.
   * Averages `samples` sub-frames across the shutter (motion blur), then draws
   * the finished sRGB picture into the Cinema's HUD layer.
   */
  render(t: number, pose: (ts: number) => void, samples = 4, shutter = 0.5) {
    this.ensure();
    const r = this.cin.renderer;
    const fps = this.cin.fps;
    const n = Math.max(1, samples | 0);
    const seed = Math.floor(t * 12 + 1e-4) % 997;
    this.shared.uSeed.value = seed;
    const accM = this.acc.material as THREE.ShaderMaterial;
    const prevAuto = r.autoClear;
    for (let k = 0; k < n; k++) {
      const ts = n > 1 ? t + ((k + 0.5) / n - 0.5) * (shutter / fps) : t;
      pose(ts);
      this.camera.aspect = this.w / this.h;
      this.camera.updateProjectionMatrix();
      this.scene.updateMatrixWorld(true);
      this.camera.updateMatrixWorld(true);
      for (const p of this.parts) p.syncBasis();
      this.syncShared();
      r.setRenderTarget(this.rtSub);
      r.setClearColor(this.background, 1);
      r.autoClear = true;
      r.render(this.scene, this.camera);
      accM.uniforms.tSrc.value = this.rtSub.texture;
      accM.uniforms.uW.value = 1 / n;
      r.setRenderTarget(this.rtAcc);
      if (k === 0) {
        r.setClearColor(0x000000, 0);
        r.clear(true, false, false);
      }
      r.autoClear = false;
      this.acc.render(r);
    }
    const pm = this.present.material as THREE.ShaderMaterial;
    pm.uniforms.tAcc.value = this.rtAcc.texture;
    pm.uniforms.uRes.value.set(this.w, this.h);
    pm.uniforms.uVig.value = this.vignette;
    pm.uniforms.uSeed.value = seed * 13.1;
    r.setRenderTarget(null);
    r.autoClear = true;
    this.present.render(r);
    r.autoClear = prevAuto;
    // hand the finished picture to the Cinema's HUD layer (composited after its tone curve)
    const c = this.cin.hud;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.imageSmoothingEnabled = false;
    c.drawImage(r.domElement, 0, 0);
    c.restore();
  }

  /** world point → design-unit screen coordinates (for HUD work on top of the stage) */
  project(p: THREE.Vector3Like) {
    const v = new THREE.Vector3(p.x, p.y, p.z).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.cin.W, y: ((1 - v.y) / 2) * this.cin.H, z: v.z };
  }
}
