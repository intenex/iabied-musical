import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ACCUM_FRAG, BLOOM_DOWN_FRAG, BLOOM_UP_FRAG, FINAL_FRAG, QUAD_VERT } from './post.glsl.ts';

/**
 * Cinema: an offline-quality 3D renderer for the music videos.
 *
 * Every output frame is the average of N sub-frames rendered at different
 * instants inside the shutter (true motion blur) through different points of
 * a thin lens (true depth of field and bokeh), each with a sub-pixel offset
 * (anti-aliasing). Scenes are pure functions of time, so this is exact and
 * deterministic, like a path tracer's accumulation, not a screen-space fake.
 *
 * The accumulated HDR image goes through bloom, halation, a filmic curve,
 * grade, chromatic aberration, vignette and grain; a Canvas2D HUD layer (type,
 * callouts, instruments) is composited crisp on top.
 *
 * Design units match the 2D Stage: the short side of the frame is 1080 units.
 */

export interface Lens {
  /** vertical field of view, degrees */
  fov: number;
  /** distance to the plane in focus (world units) */
  focus: number;
  /** aperture radius in world units (0 = pinhole) */
  aperture: number;
  /**
   * the aperture samples' spiral re-centred on the lens axis (its mean offset over the frame's n sub-frames taken off).
   * The golden-angle spiral's first n samples don't average to the middle (n 4: +0.14, +0.09 of the radius; n 5:
   * -0.09, +0.03), so a defocused foreground stood a few pixels to one side or the other as a frame's sub-frame count
   * changed: the toy look's adaptive count (STROBE) going 4 -> 5 -> 4 nudged the soft foreground ear of an
   * over-the-shoulder shot for a frame. Off by default: every film that doesn't set it renders as before
   */
  centred?: boolean;
}

export interface Grade {
  exposure: number;
  bloom: number;
  bloomRadius: number;
  halation: number;
  vignette: number;
  aberration: number;
  grain: number;
  /** lift/gamma/gain per channel */
  lift: [number, number, number];
  gamma: [number, number, number];
  gain: [number, number, number];
  saturation: number;
  contrast: number;
  flash: number;
  /** a flash composited under the HUD (lyrics stay legible through it) */
  flashUnder: number;
  flashColor: [number, number, number];
  fade: number;
  /** 0..1 horizontal glitch tearing */
  glitch: number;
  /**
   * 0..1 the picture seen on a CRT tube face: barrel-distorted (the whole frame
   * bulges), black outside a rounded tube-face mask, a faint edge falloff. The
   * HUD bends with it (the whole broadcast is on the tube). No. 09's switch-off.
   */
  crt: number;
  /** 0..1 a horizontal raster (about one line per 3 output px) with a faint RGB phosphor-triad tint */
  scanlines: number;
  /** HDR gain of the emissive overlay (cin.glow) */
  overlayGlow: number;
}

export const defaultGrade = (): Grade => ({
  exposure: 1,
  bloom: 0.35,
  bloomRadius: 0.8,
  halation: 0.25,
  vignette: 0.35,
  aberration: 0.6,
  grain: 0.06,
  lift: [0.004, 0.006, 0.012],
  gamma: [1, 1, 1],
  gain: [1, 1, 1],
  saturation: 1,
  contrast: 1.05,
  flash: 0,
  flashUnder: 0,
  flashColor: [1, 1, 1],
  fade: 0,
  glitch: 0,
  crt: 0,
  scanlines: 0,
  overlayGlow: 2.5,
});

export interface SubFrame {
  /** sub-frame time (seconds) */
  t: number;
  /** output frame time */
  frameT: number;
  k: number;
  n: number;
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** the mean of the aperture spiral's n samples (in aperture radii), for Lens.centred */
const SPIRAL_MEAN = new Map<number, [number, number]>();
function spiralMean(n: number): [number, number] {
  let m = SPIRAL_MEAN.get(n);
  if (!m) {
    let x = 0, y = 0;
    for (let k = 0; k < n; k++) {
      const r = Math.sqrt((k + 0.5) / n);
      x += Math.cos(k * GOLDEN) * r;
      y += Math.sin(k * GOLDEN) * r;
    }
    m = [x / n, y / n];
    SPIRAL_MEAN.set(n, m);
  }
  return m;
}

export class Cinema {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.05, 400);
  readonly lens: Lens = { fov: 35, focus: 10, aperture: 0 };
  grade: Grade = defaultGrade();
  /** sub-frames per output frame */
  samples = 8;
  /** shutter as a fraction of the frame (0.5 = 180 degrees) */
  shutter = 0.5;
  fps = 30;
  W = 1920;
  H = 1080;
  pxW = 1920;
  pxH = 1080;
  scale = 1;
  /** Canvas2D overlay in design units */
  readonly hudCanvas: HTMLCanvasElement;
  readonly hud: CanvasRenderingContext2D;
  /**
   * Emissive overlay (design units, like the HUD): whatever is drawn here is
   * added to the HDR image before bloom, so it glows, blooms, fringes and
   * takes grain like light in the scene. Draw the crisp version on `hud`.
   */
  readonly glowCanvas: HTMLCanvasElement;
  readonly glow: CanvasRenderingContext2D;
  readonly envMap: THREE.Texture;

  private rtScene!: THREE.WebGLRenderTarget;
  private rtAccum!: THREE.WebGLRenderTarget;
  private bloomMips: THREE.WebGLRenderTarget[] = [];
  /**
   * The bloom level the composite reads: 0 below a 2160 short side; 1 at 2160 and up, where resize() adds one
   * coarser level. The composite then reads the 1080p film's pyramid (960x540 .. 15x8), so the glow reaches as far
   * across a 4K frame as across the film's. Parked for the final 4K pass (branch bloom-4k; grown EDIT.md section 6).
   */
  private bloomBase = 0;
  private accumQuad: FullScreenQuad;
  private downQuad: FullScreenQuad;
  private upQuad: FullScreenQuad;
  private finalQuad: FullScreenQuad;
  private hudTex: THREE.CanvasTexture;
  private glowTex: THREE.CanvasTexture;
  private glowQuad: FullScreenQuad;
  private base = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  /**
   * Shared uniforms for materials that defocus themselves (point sprites):
   * the camera before lens jitter, the focus distance and the circle of
   * confusion scale (pixels of blur per unit of 1/depth difference).
   */
  readonly lensUniforms = {
    uBaseView: { value: new THREE.Matrix4() },
    uBaseProj: { value: new THREE.Matrix4() },
    uFocus: { value: 10 },
    uCoC: { value: 0 },
    uPxH: { value: 1080 },
  };

  constructor(readonly out: HTMLCanvasElement, opts: { preserve?: boolean } = {}) {
    this.renderer = new THREE.WebGLRenderer({
      canvas: out,
      antialias: false,
      alpha: false,
      preserveDrawingBuffer: !!opts.preserve,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.autoClear = true;
    this.hudCanvas = document.createElement('canvas');
    this.hud = this.hudCanvas.getContext('2d')!;
    this.hudTex = new THREE.CanvasTexture(this.hudCanvas);
    this.hudTex.colorSpace = THREE.NoColorSpace;
    this.hudTex.premultiplyAlpha = false;
    this.hudTex.minFilter = THREE.LinearFilter;
    this.hudTex.generateMipmaps = false;
    this.glowCanvas = document.createElement('canvas');
    this.glow = this.glowCanvas.getContext('2d')!;
    this.glowTex = new THREE.CanvasTexture(this.glowCanvas);
    this.glowTex.colorSpace = THREE.NoColorSpace;
    this.glowTex.minFilter = THREE.LinearFilter;
    this.glowTex.generateMipmaps = false;
    this.glowQuad = new FullScreenQuad(
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: /* glsl */ `
          uniform sampler2D tSrc; uniform float uGain; varying vec2 vUv;
          void main(){ vec4 c = texture2D(tSrc, vUv); vec3 lin = pow(c.rgb, vec3(2.2)) * c.a; gl_FragColor = vec4(lin * uGain, 0.0); }`,
        uniforms: { tSrc: { value: this.glowTex }, uGain: { value: 2.5 } },
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendEquation: THREE.AddEquation,
        depthTest: false,
        depthWrite: false,
      }),
    );
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.scene.environment = this.envMap;
    this.scene.background = new THREE.Color(0x05070b);
    this.accumQuad = new FullScreenQuad(
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: ACCUM_FRAG,
        uniforms: { tSrc: { value: null }, uWeight: { value: 1 } },
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendEquation: THREE.AddEquation,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.downQuad = new FullScreenQuad(
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: BLOOM_DOWN_FRAG,
        uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } },
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.upQuad = new FullScreenQuad(
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: BLOOM_UP_FRAG,
        uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 1 } },
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendEquation: THREE.AddEquation,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.finalQuad = new FullScreenQuad(
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: FINAL_FRAG,
        uniforms: {
          tAccum: { value: null },
          tBloom: { value: null },
          tHud: { value: this.hudTex },
          uRes: { value: new THREE.Vector2() },
          uTime: { value: 0 },
          uExposure: { value: 1 },
          uBloom: { value: 0.35 },
          uHalation: { value: 0.25 },
          uVignette: { value: 0.35 },
          uAberr: { value: 0.6 },
          uGrain: { value: 0.06 },
          uLift: { value: new THREE.Vector3() },
          uGamma: { value: new THREE.Vector3(1, 1, 1) },
          uGain: { value: new THREE.Vector3(1, 1, 1) },
          uSat: { value: 1 },
          uContrast: { value: 1 },
          uFlash: { value: 0 },
          uFlashUnder: { value: 0 },
          uFlashColor: { value: new THREE.Vector3(1, 1, 1) },
          uFade: { value: 0 },
          uGlitch: { value: 0 },
          uCrt: { value: 0 },
          uScan: { value: 0 },
          uSeed: { value: 0 },
        },
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.resize(1920, 1080);
  }

  get aspect() {
    return this.W / this.H;
  }
  get portrait() {
    return this.H > this.W;
  }
  get cx() {
    return this.W / 2;
  }
  get cy() {
    return this.H / 2;
  }

  resize(pxW: number, pxH: number) {
    pxW = Math.max(2, Math.round(pxW));
    pxH = Math.max(2, Math.round(pxH));
    this.pxW = pxW;
    this.pxH = pxH;
    this.scale = Math.min(pxW, pxH) / 1080;
    this.W = pxW / this.scale;
    this.H = pxH / this.scale;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(pxW, pxH, false);
    this.hudCanvas.width = pxW;
    this.hudCanvas.height = pxH;
    this.glowCanvas.width = pxW;
    this.glowCanvas.height = pxH;
    this.camera.aspect = pxW / pxH;
    const mk = (w: number, h: number, depth: boolean) =>
      new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        colorSpace: THREE.LinearSRGBColorSpace,
        depthBuffer: depth,
        samples: depth ? 4 : 0,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: false,
      });
    this.rtScene?.dispose();
    this.rtAccum?.dispose();
    this.bloomMips.forEach((m) => m.dispose());
    this.rtScene = mk(pxW, pxH, true);
    this.rtAccum = new THREE.WebGLRenderTarget(pxW, pxH, {
      type: THREE.FloatType,
      format: THREE.RGBAFormat,
      depthBuffer: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: false,
    });
    this.bloomMips = [];
    this.bloomBase = Math.min(pxW, pxH) >= 2160 ? 1 : 0;
    let w = pxW;
    let h = pxH;
    for (let i = 0; i < 7 + this.bloomBase; i++) {
      w = Math.max(2, w >> 1);
      h = Math.max(2, h >> 1);
      this.bloomMips.push(mk(w, h, false));
    }
  }

  /** set the camera's base pose (before lens jitter) */
  shot(pos: THREE.Vector3Like, target: THREE.Vector3Like, opts: { fov?: number; roll?: number; focus?: number; aperture?: number } = {}) {
    this.camera.position.set(pos.x, pos.y, pos.z);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(target.x, target.y, target.z);
    if (opts.roll) this.camera.rotateZ(opts.roll);
    this.lens.fov = opts.fov ?? this.lens.fov;
    this.lens.focus =
      opts.focus ?? Math.hypot(target.x - pos.x, target.y - pos.y, target.z - pos.z);
    this.lens.aperture = opts.aperture ?? this.lens.aperture;
  }

  /** begin a frame: clears the HUD (drawn in design units) and resets the grade */
  begin() {
    const c = this.hud;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, this.pxW, this.pxH);
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    c.textBaseline = 'alphabetic';
    // canvas state that save/restore elsewhere may not cover must not leak
    // between frames (a frame has to look the same rendered alone or in sequence)
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    const g = this.glow;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, this.pxW, this.pxH);
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    g.textBaseline = 'alphabetic';
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    this.grade = defaultGrade();
  }

  /**
   * Render one output frame. `update(sub)` must pose the whole scene (objects,
   * uniforms, camera via shot()) for sub.t; it is called once per sub-frame.
   */
  frame(t: number, update: (sub: SubFrame) => void, hud?: () => void) {
    const r = this.renderer;
    const n = Math.max(1, this.samples | 0);
    for (let k = 0; k < n; k++) {
      const ts = t + ((k + 0.5) / n - 0.5) * (this.shutter / this.fps);
      update({ t: ts, frameT: t, k, n });
      this.applyLens(k, n);
      r.setRenderTarget(this.rtScene);
      r.setClearColor(this.scene.background instanceof THREE.Color ? this.scene.background : new THREE.Color(0), 1);
      r.render(this.scene, this.camera);
      this.restoreCamera();
      const m = this.accumQuad.material as THREE.ShaderMaterial;
      m.uniforms.tSrc.value = this.rtScene.texture;
      m.uniforms.uWeight.value = 1 / n;
      r.setRenderTarget(this.rtAccum);
      if (k === 0) {
        r.setClearColor(0x000000, 0);
        r.clear(true, false, false);
      }
      r.autoClear = false;
      this.accumQuad.render(r);
      r.autoClear = true;
    }
    hud?.();
    this.post(t);
  }

  private applyLens(k: number, n: number) {
    const cam = this.camera;
    this.base.pos.copy(cam.position);
    this.base.quat.copy(cam.quaternion);
    cam.fov = this.lens.fov;
    cam.updateMatrixWorld(true);
    const near = cam.near;
    const top = near * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const right = top * cam.aspect;
    // aperture sample: golden-angle spiral over the disk; pixel jitter: R2 sequence
    let ox = 0;
    let oy = 0;
    if (this.lens.aperture > 0 && n > 1) {
      const rr = Math.sqrt((k + 0.5) / n) * this.lens.aperture;
      const th = k * GOLDEN;
      ox = Math.cos(th) * rr;
      oy = Math.sin(th) * rr;
      if (this.lens.centred) {
        const m = spiralMean(n);
        ox -= m[0] * this.lens.aperture;
        oy -= m[1] * this.lens.aperture;
      }
    }
    const jx = n > 1 ? ((0.5 + k * 0.7548776662) % 1) - 0.5 : 0;
    const jy = n > 1 ? ((0.5 + k * 0.5698402909) % 1) - 0.5 : 0;
    cam.updateProjectionMatrix();
    this.lensUniforms.uBaseView.value.copy(cam.matrixWorldInverse);
    this.lensUniforms.uBaseProj.value.copy(cam.projectionMatrix);
    this.lensUniforms.uFocus.value = this.lens.focus;
    // blur diameter in pixels for a point at depth z: aperture * |1/z - 1/focus| * near-plane scale
    this.lensUniforms.uCoC.value = (2 * this.lens.aperture * this.pxH) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    this.lensUniforms.uPxH.value = this.pxH;
    const rightV = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const upV = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    cam.position.addScaledVector(rightV, ox).addScaledVector(upV, oy);
    const f = Math.max(near * 2, this.lens.focus);
    const sx = (-near * ox) / f + (jx * 2 * right) / this.pxW;
    const sy = (-near * oy) / f + (jy * 2 * top) / this.pxH;
    cam.updateMatrixWorld(true);
    cam.projectionMatrix.makePerspective(-right + sx, right + sx, top + sy, -top + sy, near, cam.far);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }

  private restoreCamera() {
    this.camera.position.copy(this.base.pos);
    this.camera.quaternion.copy(this.base.quat);
    this.camera.updateMatrixWorld(true);
    this.camera.updateProjectionMatrix();
  }

  private post(t: number) {
    const r = this.renderer;
    const G = this.grade;
    // bloom: 13-tap downsample chain, tent upsample accumulate
    // emissive overlay joins the HDR image before bloom
    this.glowTex.needsUpdate = true;
    (this.glowQuad.material as THREE.ShaderMaterial).uniforms.uGain.value = G.overlayGlow;
    r.setRenderTarget(this.rtAccum);
    r.autoClear = false;
    this.glowQuad.render(r);
    r.autoClear = true;
    const down = this.downQuad.material as THREE.ShaderMaterial;
    let src: THREE.Texture = this.rtAccum.texture;
    let sw = this.pxW;
    let sh = this.pxH;
    this.bloomMips.forEach((mip, i) => {
      down.uniforms.tSrc.value = src;
      down.uniforms.uTexel.value.set(1 / sw, 1 / sh);
      down.uniforms.uFirst.value = i === 0 ? 1 : 0;
      r.setRenderTarget(mip);
      this.downQuad.render(r);
      src = mip.texture;
      sw = mip.width;
      sh = mip.height;
    });
    const up = this.upQuad.material as THREE.ShaderMaterial;
    r.autoClear = false;
    for (let i = this.bloomMips.length - 1; i > this.bloomBase; i--) {
      const from = this.bloomMips[i];
      up.uniforms.tSrc.value = from.texture;
      up.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
      up.uniforms.uRadius.value = G.bloomRadius;
      r.setRenderTarget(this.bloomMips[i - 1]);
      this.upQuad.render(r);
    }
    r.autoClear = true;
    this.hudTex.needsUpdate = true;
    const u = (this.finalQuad.material as THREE.ShaderMaterial).uniforms;
    u.tAccum.value = this.rtAccum.texture;
    u.tBloom.value = this.bloomMips[this.bloomBase].texture;
    u.uRes.value.set(this.pxW, this.pxH);
    u.uTime.value = t;
    u.uSeed.value = Math.floor(t * 12);
    u.uExposure.value = G.exposure;
    u.uBloom.value = G.bloom;
    u.uHalation.value = G.halation;
    u.uVignette.value = G.vignette;
    u.uAberr.value = G.aberration;
    u.uGrain.value = G.grain;
    u.uLift.value.set(...G.lift);
    u.uGamma.value.set(...G.gamma);
    u.uGain.value.set(...G.gain);
    u.uSat.value = G.saturation;
    u.uContrast.value = G.contrast;
    u.uFlash.value = G.flash;
    u.uFlashUnder.value = G.flashUnder ?? 0;
    u.uFlashColor.value.set(...G.flashColor);
    u.uFade.value = G.fade;
    u.uGlitch.value = G.glitch;
    u.uCrt.value = G.crt;
    u.uScan.value = G.scanlines;
    r.setRenderTarget(null);
    this.finalQuad.render(r);
  }

  /** project a world point to design-unit screen coordinates (for HUD callouts) */
  project(p: THREE.Vector3Like): { x: number; y: number; z: number; visible: boolean } {
    const v = new THREE.Vector3(p.x, p.y, p.z);
    this.camera.updateMatrixWorld(true);
    this.camera.fov = this.lens.fov;
    this.camera.updateProjectionMatrix();
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.W, y: ((1 - v.y) / 2) * this.H, z: v.z, visible: v.z > -1 && v.z < 1 };
  }
}
