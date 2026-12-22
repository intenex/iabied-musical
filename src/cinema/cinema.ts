import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { devEnv } from './kit/env.ts';
import { ACCUM_FRAG, BLOOM_DOWN_FRAG, BLOOM_UP_FRAG, FINAL_FRAG, QUAD_VERT } from './post.glsl.ts';
import { GROUND_ACCUM_FRAG, GROUND_FRAG, HALO_FRAG, LENS_FILL_FRAG, bloomDownFrag2, bloomUpFrag2, finalFrag2 } from './look.glsl.ts';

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

/**
 * The look options (sweep 10). Every one is off until a film sets it, and a film that sets none renders exactly as it
 * did before: the default path runs the same GL calls and the same shaders. Set them per frame on `cin.grade` (it is
 * reset every frame) or once for the whole film in `cin.filmLook`. Recipes and values per medium:
 * docs/film-look.md.
 */
export interface LookOptions {
  // --- grounding: things sit on things ---
  /**
   * ambient occlusion, 0..1.5 (0.7 is a good start): a soft dark where surfaces meet and in creases, worked out from
   * depth in every sub-frame. Only what writes depth takes part (not additive sprites, not the void background)
   */
  ao?: number;
  /**
   * the occlusion's reach in world units: about the size of the objects that should ground each other. Unset, it is
   * 0.06 x the focus distance, so it follows the shot's scale; set it to pin it through a focus pull
   */
  aoRadius?: number;
  /**
   * The reach as a share of the focus distance, used when aoRadius is unset (default 0.06, about a ninth of the frame
   * height at the focus plane). On a macro, where a thin thing (a cable, a stem) sits just off a surface, the default
   * draws a band several widths wide behind it: 0.02 to 0.03 draws a contact line. Unlike aoRadius it travels from
   * shot to shot, so it can sit in the film-wide look
   */
  aoReach?: number;
  /** the tight ring's reach as a fraction of aoRadius (default 0.22): the dark line right at a contact */
  aoTight?: number;
  /**
   * 1 (the default): nearer than the focus plane the grounding's reaches shrink with the distance (the same reach on
   * screen as at the focus plane), and what the lens blurs away in front of the focus plane loses its grounding. So a
   * piece near the lens isn't blackened and a hand in front of the focus plane gets no dark slits between its fingers.
   * 0: one reach in world units at every distance, as before sweep 10's round 2 (look-dev: the before of a pair)
   */
  aoNear?: number;
  /**
   * Creases narrower than this share of the reach draw no dark line (0..0.6; default 0: every crease counts). 0.3 lets a
   * designed seam (the curl line on a scoop, a panel gap) stay as modelled while the wide shading under and between
   * things stays; it also softens the dark line at a contact, so keep it for films whose seams read as dirt
   */
  aoWidth?: number;
  /**
   * How steeply a neighbour must rise above the surface before it occludes: the sine of the angle, 0..0.6. Shallow
   * modelling (the tendons on the back of a hand, a gentle dish) then draws no dark streaks, and real creases and
   * contacts keep their weight. Default 0.3 (17 degrees); 0.2 keeps more of the soft shading in shallow hollows, 0.4
   * leaves only real creases. 0: every rise counts, as before sweep 10's round 2 (look-dev: the before of a pair)
   */
  aoAngle?: number;
  /** what full occlusion multiplies the colour by (default black): a warm dark like [0.3, 0.2, 0.14] reads as bounce light on paper and wood */
  aoTint?: [number, number, number];
  /** pixels brighter than [lo, hi] in scene light keep their light (default [2.5, 6]): lit signs, flames, glowing type */
  aoKeep?: [number, number];
  /**
   * contact shadows, 0..1: a short hard shadow toward the key light, marched through the depth buffer. It closes the
   * gap a shadow map's bias leaves under a piece (the floating look). Needs `contactLight`, or it takes the brightest
   * visible shadow-casting light
   */
  contact?: number;
  /** the contact shadow's reach in world units (unset: 0.025 x the focus distance) */
  contactLength?: number;
  /** the key light: a light, or a world position */
  contactLight?: THREE.Light | THREE.Vector3Like;
  /** look-dev: show the grounding alone on grey (what the option adds) */
  groundView?: boolean;

  // --- optics ---
  /**
   * Fills the depth of field. The lens is a handful of views from points across the aperture, so anything far out of
   * focus shows as that many separate copies; this blurs each view by the gap between lens points, and the copies
   * melt into one soft disc. 0 = off, 1 = the gaps exactly filled (the start value), up to 1.5 for a creamier blur.
   * What is in focus is untouched. Only what writes depth is filled: additive sprites and glass take the blur of
   * the surface behind them. Needs an aperture (`lens.aperture > 0`).
   */
  dofFill?: number;
  /**
   * 0..1 the film tone curve blended over AgX: the same mid grey, deeper blacks, a real shoulder (white paper reaches
   * 0.88 instead of 0.79, lights roll off instead of going flat) and colour that stays rich in the mids
   */
  film?: number;
  /** the film curve's contrast (default 1.35; 1.2 gentle, 1.5 hard) */
  filmContrast?: number;
  /** 0..1 how much very hot colours burn toward white (default 0.6) */
  filmDesat?: number;
  /**
   * 0..1 a toe lift for the film curve: below mid grey the contrast eases toward 1, so warm mid-darks (toasted browns,
   * dark wood, skin in shade) keep their colour instead of burning. Mid grey and the highlights don't move. Default 0
   */
  filmToe?: number;
  /** scene light above which things bloom (default 0.8, which lets lit paper glow; 1.2 to 2 keeps bloom for real lights) */
  bloomThreshold?: number;
  /** the threshold's soft knee (default 0.45) */
  bloomKnee?: number;
  /** each wider bloom level counts this much of the one before (default 1: a wide veil; 0.6 to 0.75: the glow hugs its source) */
  bloomFalloff?: number;
  /**
   * A cap on what feeds the bloom, in scene light, for a shot or a film: a pixel hotter than the cap blooms as if it
   * were the cap, and the picture itself is untouched. 1.5 to 2 pulls the glow of big hot type and bright cards in
   * tight (No. 02 at 140: 1.6); 3 and up only catches lamps and glints. For one material, see capLight()
   */
  bloomCap?: number;
  /** halation, 0..1.5: film's tight red-orange glow around hot edges, from its own narrow blur (set `halation` 0 with it) */
  halo?: number;
  haloTint?: [number, number, number];
  /** the halation blur's spread (default 1; 0.5 tight, 2 wide) */
  haloRadius?: number;
  /** new grain patterns a second (default 12). 0 holds one pattern still: paper tooth, a print's surface */
  grainRate?: number;
  /** the grain's cell size in design px (default 1; 1.6 to 2.5 reads as film stock through an encode) */
  grainSize?: number;
  /** 0..1 how much of each grain frame crossfades to the next (default 0: a hard swap) */
  grainSoft?: number;
  /** 0..1 grain strongest in the midtones like film (default 0: strongest in the shadows) */
  grainMids?: number;
}

export interface Grade extends LookOptions {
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
/** Grade.aoAngle when a film sets none */
const AO_ANGLE = 0.3;
/** the radical inverse of i in a base: the Halton sequence, for the soft lights' sample points */
function halton(i: number, base: number): number {
  let f = 1, r = 0;
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
}
function eachVisible(o: THREE.Object3D, fn: (o: THREE.Object3D) => void) {
  if (!o.visible) return;
  fn(o);
  for (const c of o.children) eachVisible(c, fn);
}
type ShadowLight = THREE.DirectionalLight | THREE.SpotLight | THREE.PointLight;
const isShadowLight = (o: THREE.Object3D): o is ShadowLight =>
  (o as THREE.DirectionalLight).isDirectionalLight || (o as THREE.SpotLight).isSpotLight || (o as THREE.PointLight).isPointLight;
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

/**
 * A bloom cap for one material (opt-in; nothing calls it by default). The material's light is clamped at `cap` (scene
 * light: 1 is paper white), hue kept, before it reaches the frame. Below the cap its picture is the same, and the
 * curve takes anything much above 2 to white anyway, but it stops feeding the bloom the way an HDR glint does: thin
 * polished rings, hot type and small lamps can be bright without veiling the shot or the lyric. The clamp happens
 * before the multisample resolve, so thin specular lines also crawl less. 1.2 takes the whole veil off polished
 * metal that mirrors a hot light (No. 06's rings); 2 leaves some; 3 and up only catches glints.
 * `mat.userData.lightCap.value` changes it later (per shot). It also caps that material's out-of-focus discs.
 * A custom ShaderMaterial needs `#include <tonemapping_fragment>` in its fragment shader; without it this warns and
 * leaves the material as it was. Call it once per material, after any other onBeforeCompile patch.
 */
export function capLight<T extends THREE.Material>(mat: T, cap = 1.5): T {
  const u = { value: cap };
  mat.userData.lightCap = u;
  const before = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey;
  mat.onBeforeCompile = function (this: THREE.Material, shader, renderer) {
    before.call(this, shader, renderer);
    const at = '#include <tonemapping_fragment>';
    const main = /void\s+main\s*\(/;
    if (!shader.fragmentShader.includes(at) || !main.test(shader.fragmentShader)) {
      console.warn(`capLight: no tonemapping_fragment in ${mat.type} "${mat.name}", left as it was`);
      return;
    }
    shader.uniforms.uLightCap = u;
    shader.fragmentShader = shader.fragmentShader
      .replace(main, 'uniform float uLightCap;\nvoid main(')
      .replace(
        at,
        `gl_FragColor.rgb *= min(1.0, uLightCap / max(max(gl_FragColor.r, gl_FragColor.g), max(gl_FragColor.b, 1e-4)));\n${at}`,
      );
  };
  mat.customProgramCacheKey = function (this: THREE.Material) {
    return `${key.call(this)}|lightCap`;
  };
  mat.needsUpdate = true;
  return mat;
}

export class Cinema {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.05, 400);
  readonly lens: Lens = { fov: 35, focus: 10, aperture: 0 };
  grade: Grade = defaultGrade();
  /**
   * The film's own look: grade fields (the look options above all) that every frame starts from. Set it once in the
   * film's `shared()`; a section can still change any field per frame on `cin.grade`. Empty by default.
   */
  filmLook: Partial<Grade> = {};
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
  /**
   * A finished picture for this frame (kit/plates.ts): a frame of a song staged on June and Felix's renderer. It goes
   * to the screen exactly as it was made (no tone curve, grade or grain); what's drawn on `glow` is laid over it as
   * light, and `hud` on top. Reset every frame; null (the usual) leaves the picture to the scene.
   */
  plate: ImageBitmap | null = null;
  readonly envMap: THREE.Texture;

  private rtScene!: THREE.WebGLRenderTarget;
  private rtAccum!: THREE.WebGLRenderTarget;
  private bloomMips: THREE.WebGLRenderTarget[] = [];
  private accumQuad: FullScreenQuad;
  private downQuad: FullScreenQuad;
  private upQuad: FullScreenQuad;
  private finalQuad: FullScreenQuad;
  private hudTex: THREE.CanvasTexture;
  private plateTex = new THREE.Texture();
  private glowTex: THREE.CanvasTexture;
  private glowQuad: FullScreenQuad;
  private base = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  // the look options' targets and passes: made the first time a frame asks for them
  private rtGround: THREE.WebGLRenderTarget | null = null;
  private rtHalo: THREE.WebGLRenderTarget | null = null;
  private rtOccl: THREE.WebGLRenderTarget | null = null;
  private rtMid: THREE.WebGLRenderTarget | null = null;
  private fillQuad: FullScreenQuad | null = null;
  private occlQuad: FullScreenQuad | null = null;
  private groundQuad: FullScreenQuad | null = null;
  private downQuad2: FullScreenQuad | null = null;
  private upQuad2: FullScreenQuad | null = null;
  private finalQuad2: FullScreenQuad | null = null;
  private haloQuad: FullScreenQuad | null = null;
  private softLights = new Map<ShadowLight, number>();
  private spread: { light: ShadowLight; pos: THREE.Vector3 }[] = [];
  /** the camera of the frame just drawn, the mean of its sub-frames: position, quaternion, fov (deg), focus (m),
   *  aperture (m). render/lens.ts writes a shot's down so its people can be filmed from the same spot (kit/cutout.ts) */
  taken: number[] = [];
  /** look-dev: `&lookdev=ao:0.8,film:1,aoTint:0.3/0.2/0.1,softlights:0.4` lays grade fields over every frame (proofs and A/B frames; releases never pass it) */
  private devLook: Partial<Grade> | null = null;
  private devSoft = 0;
  /** look-dev: `&envdev=desk:1.2` lays one of kit/env.ts's rooms over the film's reflections (proofs; releases never pass it) */
  private devRoom: string | null = null;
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
    this.plateTex.colorSpace = THREE.NoColorSpace;
    this.plateTex.minFilter = THREE.LinearFilter;
    this.plateTex.generateMipmaps = false;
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
          tPlate: { value: this.plateTex },
          uPlate: { value: 0 },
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
    const dev = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lookdev') : null;
    if (dev) {
      const look: Record<string, unknown> = {};
      for (const pair of dev.split(',')) {
        const [key, val] = pair.split(':');
        if (!key || val === undefined) continue;
        const v = val.includes('/') ? val.split('/').map(Number) : val === 'true' ? true : Number(val);
        if (key === 'softlights') this.devSoft = Number(val);
        else look[key] = v;
      }
      this.devLook = look as Partial<Grade>;
    }
    this.devRoom = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('envdev') : null;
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
    this.rtGround?.dispose();
    this.rtGround = null;
    this.rtHalo?.dispose();
    this.rtHalo = null;
    this.rtOccl?.dispose();
    this.rtOccl = null;
    this.rtMid?.dispose();
    this.rtMid = null;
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
    let w = pxW;
    let h = pxH;
    for (let i = 0; i < 7; i++) {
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
    this.plate = null;
    this.layLook(this.filmLook);
  }

  private layLook(look: Partial<Grade> | null) {
    if (!look) return;
    const g = this.grade as unknown as Record<string, unknown>;
    for (const key in look) {
      const v = (look as Record<string, unknown>)[key];
      if (v !== undefined) g[key] = Array.isArray(v) ? v.slice() : v;
    }
  }

  /**
   * Give a shadow-casting light a size: a real area light, for free. Each sub-frame renders the light's shadow from a
   * different point of a disc of this radius (world units) facing its target (a ball for a point light), so the
   * frame's sub-frames add up to a true penumbra: sharp where a thing touches the floor, wider the farther the shadow
   * falls. Call it once in setup; radius 0 switches it off.
   *
   * - The points are fixed per sub-frame (no shimmer) and centred, so the shadow stays where the light puts it.
   * - The penumbra is n overlapping copies: keep the light's own blur (`shadow.radius` 2 to 4) so they melt together,
   *   and prefer 12+ sub-frames for a radius over a tenth of the light's distance.
   * - The shadow map is redrawn every sub-frame while a soft light is lit (also where a section froze it).
   */
  softLight(light: THREE.Light, radius: number) {
    if (!isShadowLight(light)) return;
    if (radius > 0) this.softLights.set(light, radius);
    else this.softLights.delete(light);
  }

  /** move every soft light to its point for sub-frame k of n (and remember where it was) */
  private spreadLights(k: number, n: number) {
    const list: [ShadowLight, number][] = [...this.softLights];
    if (this.devSoft > 0) {
      eachVisible(this.scene, (o) => {
        if (isShadowLight(o) && o.castShadow && !this.softLights.has(o)) list.push([o, this.devSoft]);
      });
    }
    this.spread.length = 0;
    const off = new THREE.Vector3();
    const d = new THREE.Vector3();
    const u = new THREE.Vector3();
    const v = new THREE.Vector3();
    const m4 = new THREE.Matrix4();
    const m3 = new THREE.Matrix3();
    list.forEach(([light, radius], li) => {
      if (!(radius > 0) || !light.castShadow || !light.visible) return;
      // a Halton point per sub-frame, turned per light (two lights don't move together), its mean over the frame taken off
      const r1 = (li * 0.38196601) % 1;
      const r2 = (li * 0.61803399 + 0.25) % 1;
      const pt = (i: number): [number, number, number] => {
        const a = (halton(i + 1, 2) + r1) % 1;
        const b = ((halton(i + 1, 3) + r2) % 1) * Math.PI * 2;
        if ((light as THREE.PointLight).isPointLight) {
          const z = 1 - 2 * a;
          const s = Math.sqrt(Math.max(0, 1 - z * z));
          const rr = Math.cbrt((halton(i + 1, 5) + r1) % 1);
          return [Math.cos(b) * s * rr, Math.sin(b) * s * rr, z * rr];
        }
        const rr = Math.sqrt(a);
        return [Math.cos(b) * rr, Math.sin(b) * rr, 0];
      };
      let mx = 0, my = 0, mz = 0;
      for (let i = 0; i < n; i++) {
        const p = pt(i);
        mx += p[0] / n;
        my += p[1] / n;
        mz += p[2] / n;
      }
      const p = pt(k);
      light.updateWorldMatrix(true, false);
      if ((light as THREE.PointLight).isPointLight) {
        off.set(p[0] - mx, p[1] - my, p[2] - mz).multiplyScalar(radius);
      } else {
        const tl = light as THREE.DirectionalLight | THREE.SpotLight;
        tl.target.updateWorldMatrix(true, false);
        d.setFromMatrixPosition(tl.target.matrixWorld).sub(u.setFromMatrixPosition(tl.matrixWorld)).normalize();
        u.set(0, 1, 0).cross(d);
        if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
        u.normalize();
        v.crossVectors(d, u);
        off.set(0, 0, 0).addScaledVector(u, (p[0] - mx) * radius).addScaledVector(v, (p[1] - my) * radius);
      }
      if (light.parent) off.applyMatrix3(m3.setFromMatrix4(m4.copy(light.parent.matrixWorld).invert()));
      this.spread.push({ light, pos: light.position.clone() });
      light.position.add(off);
      light.updateMatrixWorld();
    });
  }

  private gatherLights() {
    for (const s of this.spread) {
      s.light.position.copy(s.pos);
      s.light.updateMatrixWorld();
    }
    this.spread.length = 0;
  }

  private groundTarget(): THREE.WebGLRenderTarget {
    if (!this.rtGround) {
      // rtScene with a depth texture the grounding pass can read (the same 24-bit depth, so surfaces sort as they did)
      const depth = new THREE.DepthTexture(this.pxW, this.pxH, THREE.UnsignedIntType);
      depth.minFilter = THREE.NearestFilter;
      depth.magFilter = THREE.NearestFilter;
      this.rtGround = new THREE.WebGLRenderTarget(this.pxW, this.pxH, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        colorSpace: THREE.LinearSRGBColorSpace,
        depthBuffer: true,
        depthTexture: depth,
        samples: 4,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: false,
      });
    }
    return this.rtGround;
  }

  /**
   * Grounding for this sub-frame: works the occlusion out of the depth just rendered and returns the accumulate pass
   * that folds it in. Call it while the camera is still at the sub-frame's lens point.
   */
  private groundPass(k: number, n: number): FullScreenQuad {
    if (!this.groundQuad || !this.occlQuad) {
      this.occlQuad = new FullScreenQuad(
        new THREE.ShaderMaterial({
          vertexShader: QUAD_VERT,
          fragmentShader: GROUND_FRAG,
          uniforms: {
            tDepth: { value: null },
            uSub: { value: 0 },
            uPz: { value: new THREE.Vector2() },
            uPxy: { value: new THREE.Vector4() },
            uRes: { value: new THREE.Vector2() },
            uProjScale: { value: 1 },
            uAo: { value: 0 },
            uAoRadius: { value: 0.6 },
            uAoTight: { value: 0.22 },
            uAoWidth: { value: 0 },
            uContact: { value: 0 },
            uContactLen: { value: 0.25 },
            uLight: { value: new THREE.Vector4(0, 1, 0, 0) },
            uLens: { value: new THREE.Vector2(10, 0) },
            uAoAngle: { value: 0 },
          },
          depthTest: false,
          depthWrite: false,
        }),
      );
      this.groundQuad = new FullScreenQuad(
        new THREE.ShaderMaterial({
          vertexShader: QUAD_VERT,
          fragmentShader: GROUND_ACCUM_FRAG,
          uniforms: {
            tSrc: { value: null },
            tGround: { value: null },
            uWeight: { value: 1 },
            uShift: { value: 0.5 },
            uView: { value: 0 },
            uRes: { value: new THREE.Vector2() },
            uAoTint: { value: new THREE.Vector3() },
            uKeep: { value: new THREE.Vector2(2.5, 6) },
          },
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
          blendEquation: THREE.AddEquation,
          depthTest: false,
          depthWrite: false,
        }),
      );
    }
    if (!this.rtOccl) {
      this.rtOccl = new THREE.WebGLRenderTarget(this.pxW, this.pxH, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        colorSpace: THREE.LinearSRGBColorSpace,
        depthBuffer: false,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: false,
      });
    }
    const G = this.grade;
    const cam = this.camera;
    const u = (this.occlQuad.material as THREE.ShaderMaterial).uniforms;
    const ua = (this.groundQuad.material as THREE.ShaderMaterial).uniforms;
    const e = cam.projectionMatrix.elements;
    u.tDepth.value = this.groundTarget().depthTexture;
    u.uSub.value = k;
    u.uPz.value.set(e[10], e[14]);
    u.uPxy.value.set(1 / e[0], 1 / e[5], e[8], e[9]);
    u.uRes.value.set(this.pxW, this.pxH);
    u.uProjScale.value = (e[5] * this.pxH) / 2;
    u.uAo.value = G.ao ?? 0;
    // unset reaches follow the shot's scale (the focus distance): a table-top shot and a hall both ground
    u.uAoRadius.value = G.aoRadius ?? (G.aoReach ?? 0.06) * this.lens.focus;
    u.uAoTight.value = G.aoTight ?? 0.22;
    u.uAoWidth.value = Math.min(0.6, Math.max(0, G.aoWidth ?? 0));
    u.uContactLen.value = G.contactLength ?? 0.025 * this.lens.focus;
    // the focus plane, and the lens blur's diameter in frame heights per unit of 1/z (none without an aperture)
    u.uAoAngle.value = Math.min(0.6, Math.max(0, G.aoAngle ?? AO_ANGLE));
    u.uLens.value.set(G.aoNear === 0 ? 0 : Math.max(cam.near * 2, this.lens.focus), this.lens.aperture > 0 && n > 1 ? this.lensUniforms.uCoC.value / this.pxH : 0);
    ua.tGround.value = this.rtOccl.texture;
    ua.uRes.value.set(this.pxW, this.pxH);
    ua.uShift.value = k % 2 ? -0.5 : 0.5;
    ua.uAoTint.value.set(...(G.aoTint ?? [0, 0, 0]));
    ua.uKeep.value.set(...(G.aoKeep ?? [2.5, 6]));
    ua.uView.value = G.groundView ? 1 : 0;
    let contact = G.contact ?? 0;
    if (contact > 0) {
      let key: THREE.Light | THREE.Vector3Like | null = G.contactLight ?? null;
      if (!key) {
        // no key named: the brightest visible shadow-casting light
        let best: ShadowLight | null = null;
        eachVisible(this.scene, (o) => {
          if (isShadowLight(o) && o.castShadow && o.intensity > (best ? best.intensity : 0)) best = o;
        });
        key = best;
      }
      const L = u.uLight.value as THREE.Vector4;
      const p = new THREE.Vector3();
      if (!key) contact = 0;
      else if ((key as THREE.Light).isLight) {
        const light = key as THREE.Light;
        light.updateWorldMatrix(true, false);
        p.setFromMatrixPosition(light.matrixWorld);
        if ((light as THREE.DirectionalLight).isDirectionalLight) {
          const tgt = (light as THREE.DirectionalLight).target;
          tgt.updateWorldMatrix(true, false);
          p.sub(new THREE.Vector3().setFromMatrixPosition(tgt.matrixWorld)).transformDirection(cam.matrixWorldInverse);
          L.set(p.x, p.y, p.z, 0);
        } else {
          p.applyMatrix4(cam.matrixWorldInverse);
          L.set(p.x, p.y, p.z, 1);
        }
      } else {
        const w = key as THREE.Vector3Like;
        p.set(w.x, w.y, w.z).applyMatrix4(cam.matrixWorldInverse);
        L.set(p.x, p.y, p.z, 1);
      }
    }
    u.uContact.value = contact;
    this.renderer.setRenderTarget(this.rtOccl);
    this.occlQuad.render(this.renderer);
    return this.groundQuad;
  }

  /**
   * The lens fill for this sub-frame (Grade.dofFill): returns the pass that folds the sub-frame into the accumulation
   * through a blur as wide as the gap between lens points. Call it while the camera is still at the sub-frame's lens
   * point; the caller renders the sub-frame's own accumulate pass into `rtMid` first (a clean copy with mips).
   */
  private fillPass(k: number, n: number): FullScreenQuad {
    if (!this.fillQuad) {
      this.fillQuad = new FullScreenQuad(
        new THREE.ShaderMaterial({
          vertexShader: QUAD_VERT,
          fragmentShader: LENS_FILL_FRAG,
          uniforms: {
            tSrc: { value: null },
            tDepth: { value: null },
            uWeight: { value: 1 },
            uSub: { value: 0 },
            uCoc: { value: 0 },
            uInvFocus: { value: 0 },
            uMaxR: { value: 0 },
            uPz: { value: new THREE.Vector2() },
            uRes: { value: new THREE.Vector2() },
          },
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
          blendEquation: THREE.AddEquation,
          depthTest: false,
          depthWrite: false,
        }),
      );
    }
    if (!this.rtMid) {
      this.rtMid = new THREE.WebGLRenderTarget(this.pxW, this.pxH, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        colorSpace: THREE.LinearSRGBColorSpace,
        depthBuffer: false,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: true,
      });
    }
    const u = (this.fillQuad.material as THREE.ShaderMaterial).uniforms;
    const e = this.camera.projectionMatrix.elements;
    u.tSrc.value = this.rtMid.texture;
    u.tDepth.value = this.groundTarget().depthTexture;
    u.uSub.value = k;
    u.uPz.value.set(e[10], e[14]);
    u.uRes.value.set(this.pxW, this.pxH);
    // each lens point stands for 1/n of the aperture's area: a disc of radius R / sqrt(n), a touch over so discs meet
    u.uCoc.value = ((this.grade.dofFill ?? 0) * 1.05 * 0.5 * this.lensUniforms.uCoC.value) / Math.sqrt(n);
    u.uInvFocus.value = 1 / Math.max(this.camera.near * 2, this.lens.focus);
    u.uMaxR.value = 0.04 * this.pxH;
    return this.fillQuad;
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
      this.layLook(this.devLook);
      if (this.devRoom && k === 0) devEnv(this, this.devRoom);
      // the look options (off unless the film asked): soft lights take their point for this sub-frame, and a frame
      // with grounding renders to the target whose depth the grounding pass reads
      const G = this.grade;
      const ground = (G.ao ?? 0) > 0 || (G.contact ?? 0) > 0;
      const soft = this.softLights.size > 0 || this.devSoft > 0;
      if (soft) {
        this.spreadLights(k, n);
        if (this.spread.length) r.shadowMap.needsUpdate = true;
      }
      // the lens fill needs the depth too, and takes the sub-frame through a blur on its way into the accumulation
      const fill = (G.dofFill ?? 0) > 0 && this.lens.aperture > 0 && n > 1;
      this.applyLens(k, n);
      const rt = ground || fill ? this.groundTarget() : this.rtScene;
      r.setRenderTarget(rt);
      r.setClearColor(this.scene.background instanceof THREE.Color && !this.plate ? this.scene.background : new THREE.Color(0), 1);
      if (this.plate) r.clear();
      else r.render(this.scene, this.camera);
      let quad = ground ? this.groundPass(k, n) : this.accumQuad;
      const fillQuad = fill ? this.fillPass(k, n) : null;
      this.restoreCamera();
      if (soft) this.gatherLights();
      const m = quad.material as THREE.ShaderMaterial;
      m.uniforms.tSrc.value = rt.texture;
      m.uniforms.uWeight.value = fillQuad ? 1 : 1 / n;
      if (fillQuad) {
        // the sub-frame at full weight into a mip-mapped copy (bad pixels cleaned before the mips spread them)
        r.setRenderTarget(this.rtMid);
        r.setClearColor(0x000000, 0);
        r.clear(true, false, false);
        r.autoClear = false;
        quad.render(r);
        r.autoClear = true;
        quad = fillQuad;
        (quad.material as THREE.ShaderMaterial).uniforms.uWeight.value = 1 / n;
      }
      r.setRenderTarget(this.rtAccum);
      if (k === 0) {
        r.setClearColor(0x000000, 0);
        r.clear(true, false, false);
      }
      r.autoClear = false;
      quad.render(r);
      r.autoClear = true;
    }
    hud?.();
    this.post(t);
  }

  private applyLens(k: number, n: number) {
    const cam = this.camera;
    this.base.pos.copy(cam.position);
    this.base.quat.copy(cam.quaternion);
    if (k === 0) this.taken = new Array(10).fill(0);
    const q = cam.quaternion;
    const flip = k > 0 && q.x * this.taken[3] + q.y * this.taken[4] + q.z * this.taken[5] + q.w * this.taken[6] < 0 ? -1 : 1;
    [cam.position.x, cam.position.y, cam.position.z, q.x * flip, q.y * flip, q.z * flip, q.w * flip, this.lens.fov, this.lens.focus, this.lens.aperture].forEach((v, i) => (this.taken[i] += v / n));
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
    // the bloom's look options swap in their own passes; a frame without them runs the passes it always ran
    const bloom2 = G.bloomThreshold !== undefined || G.bloomKnee !== undefined || G.bloomFalloff !== undefined || G.bloomCap !== undefined;
    const downQuad = bloom2 ? this.lookDown() : this.downQuad;
    const upQuad = bloom2 ? this.lookUp() : this.upQuad;
    const down = downQuad.material as THREE.ShaderMaterial;
    if (bloom2) {
      down.uniforms.uThr.value = G.bloomThreshold ?? 0.8;
      down.uniforms.uKnee.value = G.bloomKnee ?? 0.45;
      down.uniforms.uCap.value = G.bloomCap ?? 1e9;
    }
    let src: THREE.Texture = this.rtAccum.texture;
    let sw = this.pxW;
    let sh = this.pxH;
    this.bloomMips.forEach((mip, i) => {
      down.uniforms.tSrc.value = src;
      down.uniforms.uTexel.value.set(1 / sw, 1 / sh);
      down.uniforms.uFirst.value = i === 0 ? 1 : 0;
      r.setRenderTarget(mip);
      downQuad.render(r);
      src = mip.texture;
      sw = mip.width;
      sh = mip.height;
    });
    const halo = (G.halo ?? 0) > 0;
    if (halo) this.haloPass(G.haloRadius ?? 1);
    const up = upQuad.material as THREE.ShaderMaterial;
    if (bloom2) up.uniforms.uW.value = G.bloomFalloff ?? 1;
    r.autoClear = false;
    for (let i = this.bloomMips.length - 1; i > 0; i--) {
      const from = this.bloomMips[i];
      up.uniforms.tSrc.value = from.texture;
      up.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
      up.uniforms.uRadius.value = G.bloomRadius;
      r.setRenderTarget(this.bloomMips[i - 1]);
      upQuad.render(r);
    }
    r.autoClear = true;
    this.hudTex.needsUpdate = true;
    const grain2 = G.grainRate !== undefined || G.grainSize !== undefined || G.grainSoft !== undefined || G.grainMids !== undefined;
    const optics = halo || grain2 || (G.film ?? 0) > 0;
    const finalQuad = optics ? this.lookFinal() : this.finalQuad;
    const u = (finalQuad.material as THREE.ShaderMaterial).uniforms;
    if (optics) {
      u.tHalo.value = halo ? this.rtHalo!.texture : null;
      u.uHalo.value = halo ? G.halo! : 0;
      u.uHaloTint.value.set(...(G.haloTint ?? [1, 0.3, 0.1]));
      u.uFilm.value = G.film ?? 0;
      u.uFilmN.value = G.filmContrast ?? 1.35;
      u.uFilmDesat.value = G.filmDesat ?? 0.6;
      u.uFilmToe.value = G.filmToe ?? 0;
      u.uGrainMode.value = grain2 ? 1 : 0;
      // the grain's pattern number and its crossfade to the next, from the frame time alone
      const rate = G.grainRate ?? 12;
      const gt = t * rate + 1e-4;
      const soft = G.grainSoft ?? 0;
      const fr = gt - Math.floor(gt);
      u.uGrainSeed.value = rate > 0 ? Math.floor(gt) : 0;
      u.uGrainMix.value = rate > 0 && soft > 0 ? THREE.MathUtils.smoothstep(fr, 1 - soft, 1) : 0;
      u.uGrainSize.value = (G.grainSize ?? 1) * this.scale;
      u.uGrainMids.value = G.grainMids ?? 0;
    }
    u.tAccum.value = this.rtAccum.texture;
    u.tBloom.value = this.bloomMips[0].texture;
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
    u.uPlate.value = this.plate ? 1 : 0;
    if (this.plate && this.plateTex.image !== this.plate) {
      const old = this.plateTex.image as ImageBitmap | null;
      if (old && (old.width !== this.plate.width || old.height !== this.plate.height)) this.plateTex.dispose();
      this.plateTex.image = this.plate;
      this.plateTex.needsUpdate = true;
    }
    r.setRenderTarget(null);
    finalQuad.render(r);
  }

  private lookDown(): FullScreenQuad {
    this.downQuad2 ??= new FullScreenQuad(
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: bloomDownFrag2(),
        uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 }, uThr: { value: 0.8 }, uKnee: { value: 0.45 }, uCap: { value: 1e9 } },
        depthTest: false,
        depthWrite: false,
      }),
    );
    return this.downQuad2;
  }

  private lookUp(): FullScreenQuad {
    this.upQuad2 ??= new FullScreenQuad(
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: bloomUpFrag2(),
        uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 1 }, uW: { value: 1 } },
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendEquation: THREE.AddEquation,
        depthTest: false,
        depthWrite: false,
      }),
    );
    return this.upQuad2;
  }

  private lookFinal(): FullScreenQuad {
    this.finalQuad2 ??= new FullScreenQuad(
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: finalFrag2(),
        uniforms: {
          // (the same uniform objects as the plain final pass: post() fills them once)
          ...(this.finalQuad.material as THREE.ShaderMaterial).uniforms,
          tHalo: { value: null },
          uHalo: { value: 0 },
          uHaloTint: { value: new THREE.Vector3(1, 0.3, 0.1) },
          uFilm: { value: 0 },
          uFilmN: { value: 1.35 },
          uFilmDesat: { value: 0.6 },
          uFilmToe: { value: 0 },
          uGrainMode: { value: 0 },
          uGrainSeed: { value: 0 },
          uGrainMix: { value: 0 },
          uGrainSize: { value: 1 },
          uGrainMids: { value: 0 },
        },
        depthTest: false,
        depthWrite: false,
      }),
    );
    return this.finalQuad2;
  }

  /** halation's source: the thresholded highlights (the bloom chain's third level, before the wide levels are added back), spread once */
  private haloPass(radius: number) {
    const from = this.bloomMips[2];
    const to = this.bloomMips[1];
    if (!this.rtHalo) {
      this.rtHalo = new THREE.WebGLRenderTarget(to.width, to.height, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        colorSpace: THREE.LinearSRGBColorSpace,
        depthBuffer: false,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: false,
      });
    }
    this.haloQuad ??= new FullScreenQuad(
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: HALO_FRAG,
        uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 1 } },
        depthTest: false,
        depthWrite: false,
      }),
    );
    const u = (this.haloQuad.material as THREE.ShaderMaterial).uniforms;
    u.tSrc.value = from.texture;
    u.uTexel.value.set(1 / from.width, 1 / from.height);
    u.uRadius.value = radius;
    this.renderer.setRenderTarget(this.rtHalo);
    this.haloQuad.render(this.renderer);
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
