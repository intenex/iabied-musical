import * as THREE from 'three';
import { hash, noise1, clamp01, smooth } from '../kit/anim.ts';
import { HC } from '../songs/hopes/palette.ts';
import { SHARED } from '../songs/hopes/copy.ts';

/**
 * THE THEATRE OF PROOFS (No. 07 "Hopes and Copes", builder B). A Victorian toy
 * theatre standing on the office desk, where each rebuttal is played out by
 * living miniatures: a printed-card proscenium with real gilt (foil columns,
 * a cartouche header lettered THE THEATRE OF PROOFS), a red card act-drop that
 * rolls up on its roller and rolls back down, candle footlights (real little
 * flames that flicker, behind a tin trough, lighting the stage warm from
 * below), painted wings and borders, slots for painted backdrops that fly in
 * from behind the header, and a boarded stage floor for the models.
 *
 * Units: metres. The stage opening is THEATRE.OPEN_W × OPEN_H (0.56 × 0.38).
 * Models at miniature scale: horses ~0.13 m, dogs ~0.08 m, people ~0.17 m.
 *
 * Coordinates (theatre.root local): origin on the desk at the centre of the
 * proscenium's foot, +y up, +z toward the audience. The stage floor's top is at
 * y = THEATRE.FLOOR_Y; it runs from z = +THEATRE.APRON (the footlights) back to
 * z = -THEATRE.DEPTH. Put actors in `theatre.stage`, whose origin is the centre
 * of the playing area ON the floor: x ∈ ±0.25, z ∈ ±0.11 (z = +0.11 is
 * downstage, near the footlights).
 *
 * ---------------------------------------------------------------- API
 *   import { Theatre, THEATRE, PAINT, curtainCurve } from '../../../heroes/hc-theatre.ts';
 *
 *   const th = await Theatre.create({         // in setup() (async: waits for the header's fonts)
 *     env: cin.envMap,                        // always pass it (the r186 env gotcha, docs/07-cinema.md)
 *     title?: string,                         // header words (default copy.ts SHARED.theatre)
 *     sub?: string,                           // the small line under the title ('' = none)
 *     slots?: number,                         // backdrop slots (3); slot 0 is the frontmost
 *     candles?: number,                       // footlight candles (9)
 *     lights?: number,                        // warm point lights the footlights throw (3)
 *     shadows?: boolean,                      // the centre footlight casts shadows (false: costly point shadow)
 *   })
 *   group.add(th.root); th.root.position.set(x, deskY, z); th.root.rotation.y = ...
 *   th.stage.add(horse.root)                  // actors (stage-local; floor at y = 0)
 *
 *   th.paint(slot, (c, w, h) => { ... })      // paint a backdrop (Canvas2D, w × h px, 2048 × 1400). Call in
 *                                             //   setup for a still drop, or from prepare(ctx, t) for an animated
 *                                             //   one (it re-uploads that slot's texture). PAINT helps (below).
 *   th.paintWings((c, w, h, side, i) => {...})  // repaint the wing flats (side -1 left / +1 right, i 0 = front)
 *                                             //   on a transparent canvas: what you leave clear is cut away
 *   th.update({                               // every sub-frame, pure function of its params
 *     t,
 *     curtain?: number,                       // 0 = act-drop down (closed) .. 1 = rolled right up (open). Default 1
 *     drops?: number[],                       // per slot: 1 = flown in (in place) .. 0 = flown out above the
 *                                             //   header. Default [1, 0, 0, ...]. A slot in front hides those behind.
 *     footlights?: number,                    // 0..1+ candle brightness (1); 0 = snuffed (no flame, no light)
 *     flicker?: number,                       // flame and light flicker amount (1)
 *     glow?: number,                          // 0..1 extra warm bounce on the backdrop (the stage "lit" look; 0.5)
 *     tint?: THREE.ColorRepresentation,       // footlight colour (HC.lamp)
 *     stageKey?: number,                      // 0..1+ the warm spot hidden in the flies (behind the front
 *                                             //   border) that lights the actors and throws their shadows on the
 *                                             //   floor and backdrop (1). It's what makes the stage read; the office
 *                                             //   lamp can't reach inside the box
 *     keyAim?: THREE.Vector3Like,             // stage-local point the stage key aims at (0, 0.04, 0)
 *     keyTint?: THREE.ColorRepresentation,    // the stage key's colour (HC.lampHot)
 *   })
 *   curtainCurve(t, tUp, tDown?, dur?)        // 0..1 curtain value that rises from tUp (with a little settle)
 *                                             //   and drops from tDown: th.update({ t, curtain: curtainCurve(t, a, b) })
 *   th.frontShot({ portrait, fill?, lift?, side?, fov?, aim? })  // a camera framing the opening from the stalls:
 *                                             //   → { pos, target, fov, focus } in world space. aim = the target's
 *                                             //   height as a fraction of OPEN_H (0.45; ~0.7 brings the header in)
 *   th.slotMesh(slot)                         // a backdrop's plane (its local frame: x right, y up, facing the
 *                                             //   audience; THEATRE slot size W × H): add overlays as children
 *                                             //   (z ≈ +0.001) and they fly with it
 *   th.slotSize                               // { w, h } of a backdrop plane (m, theatre-local)
 *   th.stageWorld(local, out?)                // stage-local point → world (labels, camera targets)
 *   th.openingWorld()                         // { centre, width, height } of the opening (world)
 *
 * PAINT (hand-tinted engraving helpers for backdrops, any Canvas2D):
 *   PAINT.ground(c, w, h, seed?)              // cream paper ground with mottling
 *   PAINT.sky(c, w, h, horizonY, top?, low?)  // a washed sky with engraved horizontal hatching (dense at the top)
 *   PAINT.wash(c, path, colour, alpha?)       // watercolour wash with a darker pooled edge (path: Path2D)
 *   PAINT.hatch(c, path, { angle?, gap?, width?, colour?, alpha? })  // engraved parallel lines clipped to path
 *   PAINT.ink(c, path, width?, colour?)       // the engraver's outline
 *   PAINT.label(c, str, x, y, size, { font?, colour?, align?, track? })  // lettering (Fraunces / Big Shoulders)
 *   PAINT.vignette(c, w, h, amt?)             // darken toward the edges (stage depth)
 */

export const THEATRE = {
  /** the stage opening */
  OPEN_W: 0.56,
  OPEN_H: 0.38,
  /** stage floor above the desk */
  FLOOR_Y: 0.085,
  /** proscenium plane to the back wall */
  DEPTH: 0.34,
  /** floor in front of the proscenium (the footlights) */
  APRON: 0.07,
  /** the proscenium card's outer size (from the floor up) */
  OUTER_W: 0.84,
  HEADER: 0.15,
  CREST: 0.065,
  /** the stage group's origin (centre of the playing area) */
  STAGE_Z: -0.14,
  /** backdrop slots: z of slot 0, spacing back */
  SLOT_Z: -0.285,
  SLOT_DZ: 0.018,
} as const;

export interface TheatreOpts {
  env?: THREE.Texture;
  title?: string;
  sub?: string;
  slots?: number;
  candles?: number;
  lights?: number;
  shadows?: boolean;
}

export interface TheatreParams {
  t: number;
  curtain?: number;
  drops?: number[];
  footlights?: number;
  flicker?: number;
  glow?: number;
  tint?: THREE.ColorRepresentation;
  stageKey?: number;
  keyAim?: THREE.Vector3Like;
  keyTint?: THREE.ColorRepresentation;
  /** 0..1 the printed proscenium's brightness (header, pilasters, gilt; default 1): lower it when another light
   *  (the dame's limelight) rakes the theatre, so the header stays legible instead of burning out */
  face?: number;
}

/** a curtain cue: rises from tUp over `dur` (with a small settle), drops from tDown */
export function curtainCurve(t: number, tUp: number, tDown = Infinity, dur = 0.9) {
  const up = clamp01((t - tUp) / dur);
  const rise = up <= 0 ? 0 : 1 - Math.pow(1 - up, 3) + Math.sin(up * Math.PI) * 0.03;
  const down = clamp01((t - tDown) / (dur * 0.6));
  const fall = down * down * (3 - 2 * down);
  return clamp01(rise) * (1 - fall);
}

// ---------------------------------------------------------------- painting helpers
export const PAINT = {
  ground(c: CanvasRenderingContext2D, w: number, h: number, seed = 1) {
    c.fillStyle = HC.paper;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const x = hash(seed + i * 3.1) * w, y = hash(seed + i * 7.7) * h, r = 10 + hash(seed + i * 1.3) * 90;
      c.globalAlpha = 0.03;
      c.fillStyle = i % 3 ? HC.paperShadow : '#fff8e8';
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  },
  sky(c: CanvasRenderingContext2D, w: number, h: number, horizonY: number, top = '#6f8aa6', low = '#f1d9b0') {
    const g = c.createLinearGradient(0, 0, 0, horizonY);
    g.addColorStop(0, top);
    g.addColorStop(1, low);
    c.fillStyle = g;
    c.globalAlpha = 0.85;
    c.fillRect(0, 0, w, horizonY);
    c.globalAlpha = 1;
    // engraved sky: horizontal lines, heavier and closer near the top
    c.strokeStyle = HC.ink;
    for (let y = 6; y < horizonY; ) {
      const k = y / horizonY;
      c.globalAlpha = 0.5 * (1 - k) + 0.05;
      c.lineWidth = 2.2 * (1 - k) + 0.4;
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= w; x += 64) c.lineTo(x, y + Math.sin(x * 0.01 + y) * 0.8);
      c.stroke();
      y += 5 + k * 12;
    }
    c.globalAlpha = 1;
  },
  wash(c: CanvasRenderingContext2D, path: Path2D, colour: string, alpha = 0.55) {
    c.save();
    c.fillStyle = colour;
    c.globalAlpha = alpha * 0.7;
    c.fill(path);
    c.globalAlpha = alpha * 0.3;
    c.translate(1.5, 1);
    c.fill(path);
    c.restore();
    c.save();
    c.clip(path);
    c.strokeStyle = colour;
    c.globalAlpha = alpha * 0.5;
    c.lineWidth = 7;
    c.filter = 'blur(2px)';
    c.stroke(path);
    c.restore();
  },
  hatch(c: CanvasRenderingContext2D, path: Path2D, o: { angle?: number; gap?: number; width?: number; colour?: string; alpha?: number } = {}) {
    const ang = o.angle ?? -0.6;
    const gap = o.gap ?? 9;
    c.save();
    c.clip(path);
    c.strokeStyle = o.colour ?? HC.ink;
    c.globalAlpha = o.alpha ?? 0.6;
    c.lineWidth = o.width ?? 1.6;
    const R = 4000;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    c.beginPath();
    for (let d = -R; d < R; d += gap) {
      c.moveTo(-ca * R - sa * d, -sa * R + ca * d);
      c.lineTo(ca * R - sa * d, sa * R + ca * d);
    }
    c.stroke();
    c.restore();
  },
  ink(c: CanvasRenderingContext2D, path: Path2D, width = 3, colour: string = HC.ink) {
    c.save();
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.stroke(path);
    c.restore();
  },
  label(
    c: CanvasRenderingContext2D,
    str: string,
    x: number,
    y: number,
    size: number,
    o: { font?: 'serif' | 'serifBold' | 'display' | 'italic'; colour?: string; align?: CanvasTextAlign; track?: number } = {},
  ) {
    const f = o.font ?? 'serifBold';
    c.save();
    c.font =
      f === 'display'
        ? `900 ${size}px "Big Shoulders Display"`
        : f === 'italic'
          ? `italic 400 ${size}px "Fraunces"`
          : f === 'serif'
            ? `400 ${size}px "Fraunces"`
            : `700 ${size}px "Fraunces"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${(o.track ?? 0.04) * size}px`;
    c.fillStyle = o.colour ?? HC.ink;
    c.textAlign = o.align ?? 'center';
    c.textBaseline = 'alphabetic';
    c.fillText(str, x, y);
    c.restore();
  },
  vignette(c: CanvasRenderingContext2D, w: number, h: number, amt = 0.45) {
    const g = c.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.3, w / 2, h * 0.55, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(20,12,6,0)');
    g.addColorStop(1, `rgba(20,12,6,${amt})`);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  },
};

// ---------------------------------------------------------------- internals
const BD_W = 2048;
const BD_H = 1400;

function canvas(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return { cv, c: cv.getContext('2d', { willReadFrequently: true })! };
}

function texOf(cv: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

/** discard above a world height (flown scenery disappears into the fly loft behind the header) */
function clipAbove(m: THREE.Material, u: { uClipY: { value: number } }) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uClipY = u.uClipY;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vWY;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uClipY; varying float vWY;')
      .replace('void main() {', 'void main() {\nif (vWY > uClipY) discard;');
  };
  m.customProgramCacheKey = () => 'hc-th-clip';
}

const FLAME_VERT = /* glsl */ `
  uniform float uTime, uSeed, uW, uH, uFlick;
  varying vec2 vUv;
  float h1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
  float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(h1(i), h1(i+1.0), f) * 2.0 - 1.0; }
  void main(){
    vUv = uv;
    vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec3 right = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
    float tt = uTime * 9.0 + uSeed * 31.0;
    float stretch = 1.0 + uFlick * (0.16 * n1(tt) + 0.08 * n1(tt * 2.3 + 4.0));
    float lean = uFlick * (0.25 * n1(tt * 0.7 + 9.0) + 0.1 * n1(tt * 1.9));
    float y = position.y * uH * stretch;
    float x = position.x * uW + lean * uW * pow(max(position.y, 0.0), 2.0);
    vec3 wp = c + right * x + vec3(0.0, y, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }`;

const FLAME_FRAG = /* glsl */ `
  uniform float uI;
  uniform vec3 uTint;
  varying vec2 vUv;
  void main(){
    // teardrop: widest a third of the way up, a rounded base, a pointed tip
    float y = vUv.y;
    float x = (vUv.x - 0.5) * 2.0;
    float w = pow(max(sin(3.14159 * pow(clamp(y, 0.0, 1.0), 0.62)), 0.0), 0.9) * 0.92 + 0.0001;
    float d = abs(x) / w;
    float body = smoothstep(1.0, 0.55, d) * smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.7, y);
    float core = smoothstep(0.62, 0.1, d) * smoothstep(0.05, 0.25, y) * smoothstep(0.78, 0.35, y);
    float blue = smoothstep(0.32, 0.0, y) * smoothstep(1.0, 0.3, d) * 0.6;
    vec3 col = uTint * vec3(1.0, 0.55, 0.18) * body * 1.4 + vec3(1.0, 0.92, 0.72) * core * 2.6 + vec3(0.15, 0.3, 1.0) * blue * 0.5;
    gl_FragColor = vec4(col * uI, 1.0);
  }`;

const HALO_FRAG = /* glsl */ `
  uniform float uI;
  uniform vec3 uTint;
  varying vec2 vUv;
  void main(){
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float g = exp(-r * r * 5.0) * 0.6 + exp(-r * 9.0) * 0.4;
    gl_FragColor = vec4(uTint * vec3(1.0, 0.62, 0.3) * g * uI * smoothstep(1.0, 0.7, r), 1.0);
  }`;

interface Candle {
  flame: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  halo: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  seed: number;
}

/** the title keeps this far (m, theatre-local) from each end of its panel */
const HEADER_MARGIN = 0.03;

export class Theatre {
  readonly root = new THREE.Group();
  /** actors go here: origin = centre of the playing area on the floor */
  readonly stage = new THREE.Group();
  private opts: TheatreOpts;
  private env: THREE.Texture | null;
  private slots: { mesh: THREE.Mesh; cv: HTMLCanvasElement; c: CanvasRenderingContext2D; tex: THREE.CanvasTexture; mat: THREE.MeshStandardMaterial }[] = [];
  private wings: { mesh: THREE.Mesh; cv: HTMLCanvasElement; c: CanvasRenderingContext2D; tex: THREE.CanvasTexture; side: number; i: number }[] = [];
  private clipU = { uClipY: { value: 1 } };
  private curtain!: { mesh: THREE.Mesh; geo: THREE.BufferGeometry; base: Float32Array; roller: THREE.Mesh; segX: number; segY: number; W: number; H: number; top: number; z: number };
  private candles: Candle[] = [];
  private lights: THREE.PointLight[] = [];
  private bounce!: THREE.PointLight;
  private key!: THREE.SpotLight;
  private faceMats: THREE.MeshStandardMaterial[] = [];
  private faceBase: THREE.Color[] = [];

  static async create(o: TheatreOpts = {}) {
    try {
      await Promise.all([
        document.fonts.load('900 64px "Big Shoulders Display"'),
        document.fonts.load('700 64px "Fraunces"'),
        document.fonts.load('italic 400 64px "Fraunces"'),
      ]);
    } catch {
      /* fonts are a nicety: the header still draws in the fallback */
    }
    return new Theatre(o);
  }

  constructor(o: TheatreOpts = {}) {
    this.opts = o;
    this.env = o.env ?? null;
    this.root.name = 'hc-theatre';
    this.stage.position.set(0, THEATRE.FLOOR_Y, THEATRE.STAGE_Z);
    this.root.add(this.stage);
    this.buildBox();
    this.buildProscenium(o.title ?? SHARED.theatre, o.sub ?? '');
    this.buildCurtain();
    this.buildFootlights(o.candles ?? 9, o.lights ?? 3, !!o.shadows);
    this.buildSlots(o.slots ?? 3);
    this.buildWings();
    this.update({ t: 0 });
  }

  private std(p: THREE.MeshStandardMaterialParameters & { envMapIntensity?: number }) {
    return new THREE.MeshStandardMaterial({ envMap: this.env, envMapIntensity: 0.08, ...p });
  }

  // the base box, side walls, back wall, roof and the boarded floor
  private buildBox() {
    const { OPEN_W, FLOOR_Y, DEPTH, APRON, OUTER_W } = THEATRE;
    const wood = this.std({ color: new THREE.Color('#3a2014'), roughness: 0.5, envMapIntensity: 0.1 });
    const black = this.std({ color: new THREE.Color('#0b0907'), roughness: 0.9 });
    const W = OUTER_W * 0.96;
    // base box under the stage
    const base = new THREE.Mesh(new THREE.BoxGeometry(W, FLOOR_Y - 0.004, DEPTH + APRON), wood);
    base.position.set(0, (FLOOR_Y - 0.004) / 2, (APRON - DEPTH) / 2);
    base.castShadow = base.receiveShadow = true;
    // a moulded gilt lip round the apron edge
    const gilt = this.std({ color: new THREE.Color(HC.gilt), metalness: 1, roughness: 0.3, envMapIntensity: 0.5 });
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, W, 12), gilt);
    lip.rotation.z = Math.PI / 2;
    lip.position.set(0, FLOOR_Y - 0.002, APRON);
    const lip2 = lip.clone();
    lip2.position.y = 0.006;
    // the painted front panel of the base (ornamental cartouche)
    const { cv, c } = canvas(1024, Math.round((1024 * (FLOOR_Y - 0.016)) / W));
    c.fillStyle = '#5a1712';
    c.fillRect(0, 0, cv.width, cv.height);
    c.strokeStyle = HC.gilt;
    c.lineWidth = 4;
    c.strokeRect(10, 8, cv.width - 20, cv.height - 16);
    c.lineWidth = 1.5;
    c.strokeRect(20, 15, cv.width - 40, cv.height - 30);
    for (let i = 0; i < 9; i++) {
      const x = 60 + (i * (cv.width - 120)) / 8;
      c.beginPath();
      c.ellipse(x, cv.height / 2, 14, cv.height * 0.22, 0, 0, Math.PI * 2);
      c.stroke();
    }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.004, FLOOR_Y - 0.016), this.std({ map: texOf(cv), roughness: 0.6 }));
    front.position.set(0, (FLOOR_Y - 0.004) / 2, APRON + 0.0006);
    front.receiveShadow = true;
    // the boarded floor
    const fl = canvas(1024, 1024);
    {
      const g = fl.c;
      g.fillStyle = '#6b4a30';
      g.fillRect(0, 0, 1024, 1024);
      const boards = 14;
      for (let i = 0; i < boards; i++) {
        const y0 = (i * 1024) / boards;
        const tone = 0.85 + hash(i * 3.7) * 0.3;
        g.fillStyle = `rgb(${Math.round(107 * tone)},${Math.round(74 * tone)},${Math.round(48 * tone)})`;
        g.fillRect(0, y0, 1024, 1024 / boards);
        g.globalAlpha = 0.18;
        g.strokeStyle = '#2a170c';
        for (let k = 0; k < 8; k++) {
          g.lineWidth = 1 + hash(i * 9 + k) * 1.5;
          g.beginPath();
          const yy = y0 + hash(i * 5 + k * 1.3) * (1024 / boards);
          g.moveTo(0, yy);
          for (let x = 0; x <= 1024; x += 64) g.lineTo(x, yy + Math.sin(x * 0.01 + k + i) * 2.5);
          g.stroke();
        }
        g.globalAlpha = 0.9;
        g.fillStyle = '#1c0f07';
        g.fillRect(0, y0, 1024, 3);
        g.globalAlpha = 1;
      }
    }
    const floorTex = texOf(fl.cv);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.01, DEPTH + APRON - 0.004), this.std({ map: floorTex, roughness: 0.62, envMapIntensity: 0.12 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, FLOOR_Y - 0.0035, (APRON - DEPTH) / 2);
    floor.receiveShadow = true;
    // black box round the stage (side walls, back wall, roof) so no gap ever shows the room
    const H = THEATRE.OPEN_H + THEATRE.HEADER + 0.02;
    const side = new THREE.BoxGeometry(0.008, H, DEPTH);
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(side, black);
      m.position.set((s * W) / 2, FLOOR_Y + H / 2, -DEPTH / 2);
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.008), black);
    back.position.set(0, FLOOR_Y + H / 2, -DEPTH);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W, 0.008, DEPTH), black);
    roof.position.set(0, FLOOR_Y + H, -DEPTH / 2);
    roof.castShadow = true;
    this.root.add(base, lip, lip2, front, floor, back, roof);
    this.clipU.uClipY.value = FLOOR_Y + THEATRE.OPEN_H + THEATRE.HEADER * 0.6;
    void OPEN_W;
  }

  // the printed-card proscenium with gilt
  private buildProscenium(title: string, sub: string) {
    const { OPEN_W, OPEN_H, OUTER_W, HEADER, CREST, FLOOR_Y } = THEATRE;
    const W = OUTER_W, H = OPEN_H + HEADER + CREST;
    const ow = OPEN_W / 2, R = 0.06;
    // outline: pillars, a cornice, a crest arch with scrolls
    const sh = new THREE.Shape();
    sh.moveTo(-W / 2, 0);
    sh.lineTo(W / 2, 0);
    sh.lineTo(W / 2, OPEN_H + HEADER);
    sh.lineTo(W / 2 - 0.02, OPEN_H + HEADER);
    sh.quadraticCurveTo(W * 0.32, OPEN_H + HEADER + CREST * 0.15, W * 0.2, OPEN_H + HEADER + CREST * 0.35);
    sh.quadraticCurveTo(W * 0.1, OPEN_H + HEADER + CREST * 0.95, 0, OPEN_H + HEADER + CREST);
    sh.quadraticCurveTo(-W * 0.1, OPEN_H + HEADER + CREST * 0.95, -W * 0.2, OPEN_H + HEADER + CREST * 0.35);
    sh.quadraticCurveTo(-W * 0.32, OPEN_H + HEADER + CREST * 0.15, -W / 2 + 0.02, OPEN_H + HEADER);
    sh.lineTo(-W / 2, OPEN_H + HEADER);
    sh.lineTo(-W / 2, 0);
    // the opening, its top corners rounded into a shallow arch
    const hole = new THREE.Path();
    hole.moveTo(-ow, 0);
    hole.lineTo(-ow, OPEN_H - R);
    hole.quadraticCurveTo(-ow, OPEN_H, -ow + R, OPEN_H + 0.004);
    hole.quadraticCurveTo(0, OPEN_H + 0.026, ow - R, OPEN_H + 0.004);
    hole.quadraticCurveTo(ow, OPEN_H, ow, OPEN_H - R);
    hole.lineTo(ow, 0);
    hole.lineTo(-ow, 0);
    sh.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 48 });
    // the print (colour) and its gilt mask (roughness in G, metalness in B)
    const PX = 2048;
    const PY = Math.round((PX * H) / W);
    const art = canvas(PX, PY);
    const mr = canvas(PX, PY);
    const c = art.c, m = mr.c;
    const X = (x: number) => ((x + W / 2) / W) * PX;
    const Y = (y: number) => PY - (y / H) * PY;
    const S = PX / W; // px per metre
    m.fillStyle = 'rgb(0,200,0)';
    m.fillRect(0, 0, PX, PY);
    const giltOn = (fn: (g: CanvasRenderingContext2D) => void, rough = 80, metal = 255) => {
      m.save();
      m.fillStyle = m.strokeStyle = `rgb(0,${rough},${metal})`;
      fn(m);
      m.restore();
    };
    // ground: deep crimson card with a fine engraved texture
    c.fillStyle = '#5c1410';
    c.fillRect(0, 0, PX, PY);
    PAINT.hatch(c, new Path2D(`M0 0H${PX}V${PY}H0Z`), { angle: 0.9, gap: 7, width: 1, colour: '#2a0705', alpha: 0.35 });
    // pillars: painted gilt pilasters with fluting, capitals and bases
    const pil = (cx: number) => {
      const pw = 0.085, x0 = X(cx - pw / 2), x1 = X(cx + pw / 2);
      const gr = c.createLinearGradient(x0, 0, x1, 0);
      gr.addColorStop(0, '#7a5a22');
      gr.addColorStop(0.35, '#f1d48a');
      gr.addColorStop(0.6, '#c9a14e');
      gr.addColorStop(1, '#5e4318');
      c.fillStyle = gr;
      c.fillRect(x0, Y(OPEN_H + 0.01), x1 - x0, Y(0.02) - Y(OPEN_H + 0.01));
      c.strokeStyle = '#3c2a0e';
      c.lineWidth = 2;
      for (let i = 1; i < 6; i++) {
        const x = x0 + ((x1 - x0) * i) / 6;
        c.beginPath();
        c.moveTo(x, Y(OPEN_H - 0.02));
        c.lineTo(x, Y(0.05));
        c.stroke();
      }
      // capital and base blocks
      c.fillStyle = '#e2bf6e';
      c.fillRect(x0 - 10, Y(OPEN_H + 0.03), x1 - x0 + 20, Y(OPEN_H - 0.005) - Y(OPEN_H + 0.03));
      c.fillRect(x0 - 10, Y(0.03), x1 - x0 + 20, Y(0) - Y(0.03));
      c.strokeRect(x0 - 10, Y(OPEN_H + 0.03), x1 - x0 + 20, Y(OPEN_H - 0.005) - Y(OPEN_H + 0.03));
      giltOn((g) => {
        g.fillRect(x0 - 10, Y(OPEN_H + 0.03), x1 - x0 + 20, Y(0) - Y(OPEN_H + 0.03));
      });
    };
    pil(-(ow + 0.07));
    pil(ow + 0.07);
    // a gilt bead round the opening
    const opening = new Path2D();
    opening.moveTo(X(-ow), Y(0));
    opening.lineTo(X(-ow), Y(OPEN_H - R));
    opening.quadraticCurveTo(X(-ow), Y(OPEN_H), X(-ow + R), Y(OPEN_H + 0.004));
    opening.quadraticCurveTo(X(0), Y(OPEN_H + 0.026), X(ow - R), Y(OPEN_H + 0.004));
    opening.quadraticCurveTo(X(ow), Y(OPEN_H), X(ow), Y(OPEN_H - R));
    opening.lineTo(X(ow), Y(0));
    c.save();
    c.strokeStyle = '#e8c878';
    c.lineWidth = 0.012 * S;
    c.stroke(opening);
    c.strokeStyle = '#6a4a1a';
    c.lineWidth = 0.003 * S;
    c.stroke(opening);
    c.restore();
    giltOn((g) => {
      g.lineWidth = 0.012 * S;
      g.stroke(opening);
    });
    // painted drapery swags hanging inside the top of the opening
    const swag = (xa: number, xb: number) => {
      const p = new Path2D();
      const yTop = OPEN_H + 0.01, dip = 0.05;
      p.moveTo(X(xa), Y(yTop));
      p.quadraticCurveTo(X((xa + xb) / 2), Y(yTop - dip * 2), X(xb), Y(yTop));
      p.lineTo(X(xb), Y(yTop + 0.01));
      p.quadraticCurveTo(X((xa + xb) / 2), Y(yTop - dip * 1.1), X(xa), Y(yTop + 0.01));
      p.closePath();
      return p;
    };
    for (let i = 0; i < 3; i++) {
      const xa = -ow + (i * OPEN_W) / 3, xb = -ow + ((i + 1) * OPEN_W) / 3;
      const p = swag(xa, xb);
      const gr = c.createLinearGradient(0, Y(OPEN_H + 0.02), 0, Y(OPEN_H - 0.09));
      gr.addColorStop(0, '#7c1914');
      gr.addColorStop(1, '#a8261c');
      c.fillStyle = gr;
      c.fill(p);
      PAINT.hatch(c, p, { angle: 1.2, gap: 6, width: 1.2, colour: '#2a0604', alpha: 0.5 });
      c.strokeStyle = '#e2bf6e';
      c.lineWidth = 6;
      c.stroke(p);
    }
    // the header cartouche: an ivory panel with the title in wood type
    const hx = OPEN_W * 0.47, hy0 = OPEN_H + 0.035, hy1 = OPEN_H + HEADER - 0.018;
    const cart = new Path2D();
    const r = 0.022;
    cart.moveTo(X(-hx + r), Y(hy1));
    cart.lineTo(X(hx - r), Y(hy1));
    cart.quadraticCurveTo(X(hx), Y(hy1), X(hx), Y(hy1 - r));
    cart.lineTo(X(hx), Y(hy0 + r));
    cart.quadraticCurveTo(X(hx), Y(hy0), X(hx - r), Y(hy0));
    cart.lineTo(X(-hx + r), Y(hy0));
    cart.quadraticCurveTo(X(-hx), Y(hy0), X(-hx), Y(hy0 + r));
    cart.lineTo(X(-hx), Y(hy1 - r));
    cart.quadraticCurveTo(X(-hx), Y(hy1), X(-hx + r), Y(hy1));
    c.fillStyle = '#efe2c2';
    c.fill(cart);
    PAINT.hatch(c, cart, { angle: 0, gap: 5, width: 0.8, colour: '#b9a57c', alpha: 0.25 });
    c.strokeStyle = '#d9b260';
    c.lineWidth = 0.007 * S;
    c.stroke(cart);
    c.strokeStyle = '#5c3e12';
    c.lineWidth = 0.0016 * S;
    c.stroke(cart);
    giltOn((g) => {
      g.lineWidth = 0.007 * S;
      g.stroke(cart);
    });
    // title: auto-fit wood type, ink with a red shadow (playbill)
    const words = title.toUpperCase();
    let fs = 0.06 * S;
    c.save();
    c.font = `900 ${fs}px "Big Shoulders Display"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${fs * 0.05}px`;
    // (sweep 8, the user's note on labels: the width was measured without the tracking it's set in, so the T and the S ran
    // up to the panel's edge; HEADER_MARGIN is kept clear each side)
    const maxW = (hx - HEADER_MARGIN) * 2 * S;
    const tw = c.measureText(words).width;
    if (tw > maxW) fs *= maxW / tw;
    c.font = `900 ${fs}px "Big Shoulders Display"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${fs * 0.05}px`;
    const capH = c.measureText('H').actualBoundingBoxAscent / S;
    // (no second line: the caps centred on the panel)
    const ty = sub ? hy0 + (hy1 - hy0) * 0.42 : (hy0 + hy1) / 2 - capH / 2;
    c.restore();
    c.save();
    c.font = `900 ${fs}px "Big Shoulders Display"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${fs * 0.05}px`;
    c.textAlign = 'center';
    c.fillStyle = HC.stampDeep;
    c.fillText(words, X(0) + fs * 0.03, Y(ty) + fs * 0.03);
    c.fillStyle = HC.ink;
    c.fillText(words, X(0), Y(ty));
    c.restore();
    if (sub) PAINT.label(c, sub, X(0), Y(hy0 + (hy1 - hy0) * 0.14), fs * 0.32, { font: 'italic', colour: '#5c3e12', track: 0.02 });
    // crest: a gilt shell / sunburst with a little lyre
    const cy = OPEN_H + HEADER + CREST * 0.25;
    giltOn((g) => {
      g.beginPath();
      g.ellipse(X(0), Y(cy), 0.075 * S, 0.06 * S, 0, Math.PI, 0);
      g.fill();
    });
    c.save();
    const sg = c.createRadialGradient(X(0), Y(cy), 4, X(0), Y(cy), 0.075 * S);
    sg.addColorStop(0, '#f6dc96');
    sg.addColorStop(1, '#9a7430');
    c.fillStyle = sg;
    c.beginPath();
    c.ellipse(X(0), Y(cy), 0.075 * S, 0.06 * S, 0, Math.PI, 0);
    c.fill();
    c.strokeStyle = '#5c3e12';
    c.lineWidth = 2.5;
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI + (i / 12) * Math.PI;
      c.beginPath();
      c.moveTo(X(0), Y(cy));
      c.lineTo(X(0) + Math.cos(a) * 0.072 * S, Y(cy) + Math.sin(a) * 0.058 * S);
      c.stroke();
    }
    c.restore();
    // a gilt line along the cornice
    c.fillStyle = '#e2bf6e';
    c.fillRect(X(-W / 2 + 0.01), Y(OPEN_H + HEADER - 0.002), (W - 0.02) * S, 0.006 * S);
    giltOn((g) => g.fillRect(X(-W / 2 + 0.01), Y(OPEN_H + HEADER - 0.002), (W - 0.02) * S, 0.006 * S));
    // little painted masks (comedy / tragedy) on the header's ends
    for (const s of [-1, 1]) {
      const mx = X(s * (ow + 0.07)), my = Y(OPEN_H + HEADER * 0.55);
      c.save();
      c.fillStyle = '#e8c878';
      c.beginPath();
      c.ellipse(mx, my, 0.024 * S, 0.03 * S, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#3c2a0e';
      c.beginPath();
      c.ellipse(mx - 0.008 * S, my - 0.006 * S, 0.004 * S, 0.003 * S, 0, 0, Math.PI * 2);
      c.ellipse(mx + 0.008 * S, my - 0.006 * S, 0.004 * S, 0.003 * S, 0, 0, Math.PI * 2);
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = '#3c2a0e';
      c.beginPath();
      if (s < 0) c.arc(mx, my + 0.004 * S, 0.01 * S, 0.15 * Math.PI, 0.85 * Math.PI);
      else c.arc(mx, my + 0.018 * S, 0.01 * S, 1.15 * Math.PI, 1.85 * Math.PI);
      c.stroke();
      c.restore();
      giltOn((g) => {
        g.beginPath();
        g.ellipse(mx, my, 0.024 * S, 0.03 * S, 0, 0, Math.PI * 2);
        g.fill();
      }, 110, 200);
    }
    const map = texOf(art.cv);
    const mrT = texOf(mr.cv, false);
    for (const t of [map, mrT]) {
      t.repeat.set(1 / W, 1 / H);
      t.offset.set(0.5, 0);
    }
    const face = this.std({ map, roughnessMap: mrT, metalnessMap: mrT, roughness: 1, metalness: 1, envMapIntensity: 0.45 });
    const edge = this.std({ color: new THREE.Color('#2a1a10'), roughness: 0.8 });
    this.faceMats.push(face);
    const pro = new THREE.Mesh(geo, [face, edge]);
    pro.position.set(0, FLOOR_Y, -0.006);
    pro.castShadow = pro.receiveShadow = true;
    this.root.add(pro);
    // real gilt half-columns standing proud of the pilasters (for parallax and highlights)
    const gilt = this.std({ color: new THREE.Color(HC.gilt), metalness: 1, roughness: 0.26, envMapIntensity: 0.6 });
    this.faceMats.push(gilt);
    const prof: THREE.Vector2[] = [];
    const ch = OPEN_H - 0.02;
    const pts: [number, number][] = [
      [0.0, 0],
      [0.019, 0],
      [0.019, 0.006],
      [0.016, 0.01],
      [0.016, 0.014],
      [0.0145, 0.02],
      [0.0135, ch - 0.03],
      [0.015, ch - 0.024],
      [0.0135, ch - 0.02],
      [0.019, ch - 0.012],
      [0.021, ch - 0.004],
      [0.021, ch],
      [0.0, ch],
    ];
    for (const [x, y] of pts) prof.push(new THREE.Vector2(x, y));
    const colG = new THREE.LatheGeometry(prof, 40, -Math.PI / 2, Math.PI);
    // fluting: a radial ripple on the shaft
    {
      const p = colG.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        if (y < 0.022 || y > ch - 0.032) continue;
        const a = Math.atan2(z, x);
        const k = 1 - 0.07 * Math.pow(Math.abs(Math.cos(a * 6)), 4);
        p.setXYZ(i, x * k, y, z * k);
      }
      colG.computeVertexNormals();
    }
    for (const s of [-1, 1]) {
      const col = new THREE.Mesh(colG, gilt);
      col.position.set(s * (ow + 0.07), FLOOR_Y + 0.006, 0.001);
      col.castShadow = col.receiveShadow = true;
      this.root.add(col);
    }
  }

  // the act-drop: a red card curtain that rolls up onto its roller
  private buildCurtain() {
    const { OPEN_W, OPEN_H, FLOOR_Y } = THEATRE;
    const W = OPEN_W + 0.04, Hc = OPEN_H + 0.03;
    const segX = 72, segY = 90;
    const geo = new THREE.PlaneGeometry(W, Hc, segX, segY);
    const base = Float32Array.from((geo.attributes.position as THREE.BufferAttribute).array as Float32Array);
    // the painted drop: velvet folds, a gold fringe with tassels, an embroidered border and a crest
    const PX = 1536, PY = Math.round((PX * Hc) / W);
    const { cv, c } = canvas(PX, PY);
    const folds = 13;
    for (let x = 0; x < PX; x++) {
      const u = x / PX;
      const f = Math.sin(u * folds * Math.PI * 2);
      const l = 0.55 + 0.32 * f + 0.1 * Math.sin(u * folds * Math.PI * 6);
      c.fillStyle = `rgb(${Math.round(150 * l + 20)},${Math.round(22 * l + 6)},${Math.round(20 * l + 6)})`;
      c.fillRect(x, 0, 1, PY);
    }
    // soft shading top and bottom
    const sg = c.createLinearGradient(0, 0, 0, PY);
    sg.addColorStop(0, 'rgba(10,0,0,0.45)');
    sg.addColorStop(0.2, 'rgba(10,0,0,0)');
    sg.addColorStop(0.85, 'rgba(10,0,0,0)');
    sg.addColorStop(1, 'rgba(10,0,0,0.3)');
    c.fillStyle = sg;
    c.fillRect(0, 0, PX, PY);
    PAINT.hatch(c, new Path2D(`M0 0H${PX}V${PY}H0Z`), { angle: Math.PI / 2, gap: 5, width: 1, colour: '#1a0202', alpha: 0.18 });
    // embroidered gold border and fringe
    const fy = PY * 0.9;
    c.fillStyle = '#d8b25a';
    c.fillRect(0, fy, PX, PY * 0.022);
    c.fillStyle = '#7a5420';
    c.fillRect(0, fy + PY * 0.022, PX, 3);
    for (let x = 6; x < PX; x += 9) {
      c.strokeStyle = x % 2 ? '#e7c672' : '#b88c3a';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, fy + PY * 0.025);
      c.lineTo(x + 1, PY - 10);
      c.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const x = ((i + 0.5) / 12) * PX;
      c.fillStyle = '#e7c672';
      c.beginPath();
      c.ellipse(x, PY - 22, 9, 18, 0, 0, Math.PI * 2);
      c.fill();
    }
    // a gilt crest in the middle: a wreath round the letters TP (theatre of proofs)
    const cx = PX / 2, cy = PY * 0.48, rr = PY * 0.12;
    c.strokeStyle = '#d8b25a';
    c.lineWidth = 8;
    c.beginPath();
    c.arc(cx, cy, rr, 0.6 * Math.PI, 2.4 * Math.PI);
    c.stroke();
    for (let i = 0; i < 16; i++) {
      const a = 0.65 * Math.PI + (i / 15) * 1.7 * Math.PI;
      c.save();
      c.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      c.rotate(a + Math.PI / 2);
      c.fillStyle = '#d8b25a';
      c.beginPath();
      c.ellipse(0, -10, 6, 14, 0.4, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    PAINT.label(c, 'T·P', cx, cy + rr * 0.3, rr * 0.8, { font: 'serifBold', colour: '#e2bf6e', track: 0 });
    // fringe alpha: the tassels and fringe hang free below the hem
    const a = canvas(PX, PY);
    a.c.fillStyle = '#fff';
    a.c.fillRect(0, 0, PX, fy + PY * 0.03);
    a.c.strokeStyle = '#fff';
    for (let x = 6; x < PX; x += 9) {
      a.c.lineWidth = 3;
      a.c.beginPath();
      a.c.moveTo(x, fy);
      a.c.lineTo(x + 1, PY - 10);
      a.c.stroke();
    }
    for (let i = 0; i < 12; i++) {
      a.c.fillStyle = '#fff';
      a.c.beginPath();
      a.c.ellipse(((i + 0.5) / 12) * PX, PY - 22, 9, 18, 0, 0, Math.PI * 2);
      a.c.fill();
    }
    const mat = this.std({ map: texOf(cv), alphaMap: texOf(a.cv, false), alphaTest: 0.5, roughness: 0.75, side: THREE.DoubleSide, envMapIntensity: 0.06 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, W + 0.02, 20), this.std({ color: new THREE.Color(HC.gilt), metalness: 1, roughness: 0.3, envMapIntensity: 0.5 }));
    roller.rotation.z = Math.PI / 2;
    roller.castShadow = true;
    const top = FLOOR_Y + OPEN_H + 0.03;
    this.curtain = { mesh, geo, base, roller, segX, segY, W, H: Hc, top, z: -0.022 };
    this.root.add(mesh, roller);
  }

  private buildFootlights(n: number, nl: number, shadows: boolean) {
    const { OPEN_W, FLOOR_Y, APRON } = THEATRE;
    const wax = this.std({ color: new THREE.Color('#efe2c4'), roughness: 0.45, emissive: new THREE.Color('#ffb060'), emissiveIntensity: 0.06 });
    const brass = this.std({ color: new THREE.Color(HC.brass), metalness: 1, roughness: 0.32, envMapIntensity: 0.5 });
    const candleG = new THREE.CylinderGeometry(0.0042, 0.0045, 0.026, 16);
    const cupG = new THREE.CylinderGeometry(0.0075, 0.006, 0.006, 18);
    const wickG = new THREE.CylinderGeometry(0.0006, 0.0006, 0.004, 6);
    const wickM = this.std({ color: new THREE.Color('#120a05'), roughness: 0.9 });
    const flameM = (seed: number, frag: string, w: number, h: number) =>
      new THREE.ShaderMaterial({
        vertexShader: FLAME_VERT,
        fragmentShader: frag,
        uniforms: { uTime: { value: 0 }, uSeed: { value: seed }, uW: { value: w }, uH: { value: h }, uFlick: { value: 1 }, uI: { value: 1 }, uTint: { value: new THREE.Color(HC.lamp) } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
    const zc = APRON - 0.026;
    for (let i = 0; i < n; i++) {
      const x = (n === 1 ? 0 : -1 + (2 * i) / (n - 1)) * (OPEN_W / 2 - 0.04);
      const seed = hash(i * 7.31 + 1.7);
      const cup = new THREE.Mesh(cupG, brass);
      cup.position.set(x, FLOOR_Y + 0.003, zc);
      const cd = new THREE.Mesh(candleG, wax);
      cd.position.set(x, FLOOR_Y + 0.006 + 0.013, zc);
      cd.castShadow = false;
      const wick = new THREE.Mesh(wickG, wickM);
      wick.position.set(x, FLOOR_Y + 0.006 + 0.026 + 0.0015, zc);
      const plane = new THREE.PlaneGeometry(1, 1);
      plane.translate(0, 0.5, 0);
      const flame = new THREE.Mesh(plane, flameM(seed, FLAME_FRAG, 0.0062, 0.017));
      flame.position.set(x, FLOOR_Y + 0.006 + 0.026 + 0.001, zc);
      flame.frustumCulled = false;
      flame.renderOrder = 5;
      const hp = new THREE.PlaneGeometry(1, 1);
      hp.translate(0, 0.5, 0);
      const halo = new THREE.Mesh(hp, flameM(seed, HALO_FRAG, 0.03, 0.03));
      halo.position.set(x, FLOOR_Y + 0.006 + 0.026 - 0.008, zc);
      halo.frustumCulled = false;
      halo.renderOrder = 4;
      this.root.add(cup, cd, wick, flame, halo);
      this.candles.push({ flame, halo, seed });
    }
    // the tin trough on the audience side: hides the candles' feet and throws their light up-stage
    const tr = new THREE.Shape();
    tr.moveTo(0, 0);
    tr.quadraticCurveTo(0.012, 0.004, 0.014, 0.026);
    tr.lineTo(0.0125, 0.026);
    tr.quadraticCurveTo(0.0105, 0.006, 0, 0.0016);
    tr.closePath();
    const trough = new THREE.Mesh(
      new THREE.ExtrudeGeometry(tr, { depth: OPEN_W - 0.02, bevelEnabled: false, curveSegments: 12 }),
      this.std({ color: new THREE.Color('#9a8a6a'), metalness: 0.9, roughness: 0.35, envMapIntensity: 0.4, side: THREE.DoubleSide }),
    );
    trough.rotation.y = -Math.PI / 2;
    trough.position.set((OPEN_W - 0.02) / 2, FLOOR_Y, zc + 0.004);
    trough.castShadow = trough.receiveShadow = true;
    this.root.add(trough);
    // the footlights' light
    for (let i = 0; i < nl; i++) {
      const x = (nl === 1 ? 0 : -1 + (2 * i) / (nl - 1)) * (OPEN_W / 2 - 0.1);
      const L = new THREE.PointLight(HC.lamp, 0.05, 1.4, 2);
      L.position.set(x, FLOOR_Y + 0.05, zc - 0.01);
      if (shadows && i === Math.floor(nl / 2)) {
        L.castShadow = true;
        L.shadow.mapSize.set(1024, 1024);
        L.shadow.camera.near = 0.01;
        L.shadow.camera.far = 1.2;
        L.shadow.bias = -0.002;
        L.shadow.radius = 4;
      }
      this.root.add(L);
      this.lights.push(L);
    }
    // a soft warm bounce from the stage onto the backdrop
    this.bounce = new THREE.PointLight(HC.lamp, 0.02, 0.8, 2);
    this.bounce.position.set(0, FLOOR_Y + 0.18, THEATRE.STAGE_Z + 0.02);
    this.root.add(this.bounce);
    // the stage key: a warm spot in the flies just behind the front border, aimed down at the stage
    this.key = new THREE.SpotLight(HC.lampHot, 3, 1.6, 0.42, 0.8, 2);
    this.key.position.set(-0.12, FLOOR_Y + THEATRE.OPEN_H + 0.05, -0.03);
    this.key.target.position.set(0, FLOOR_Y + 0.04, THEATRE.STAGE_Z);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.002;
    this.key.shadow.radius = 5;
    this.key.shadow.camera.near = 0.03;
    this.key.shadow.camera.far = 1.2;
    this.root.add(this.key, this.key.target);
  }

  private buildSlots(n: number) {
    const { OPEN_W, OPEN_H, FLOOR_Y } = THEATRE;
    const W = OPEN_W + 0.14, H = OPEN_H + 0.1;
    for (let i = 0; i < n; i++) {
      const { cv, c } = canvas(BD_W, BD_H);
      PAINT.ground(c, BD_W, BD_H, i + 3);
      PAINT.vignette(c, BD_W, BD_H, 0.5);
      const tex = texOf(cv);
      const mat = this.std({ map: tex, roughness: 0.85, envMapIntensity: 0.05, side: THREE.FrontSide });
      clipAbove(mat, this.clipU);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
      mesh.position.set(0, FLOOR_Y + H / 2 - 0.004, THEATRE.SLOT_Z - i * THEATRE.SLOT_DZ);
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.slots.push({ mesh, cv, c, tex, mat });
    }
  }

  private buildWings() {
    const { OPEN_W, OPEN_H, FLOOR_Y } = THEATRE;
    const depths = [-0.05, -0.135, -0.22];
    const w = 0.11, h = OPEN_H + 0.05;
    for (let i = 0; i < depths.length; i++)
      for (const side of [-1, 1]) {
        const { cv, c } = canvas(384, Math.round((384 * h) / w));
        const tex = texOf(cv);
        const mat = this.std({ map: tex, alphaTest: 0.5, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.05 });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        mesh.position.set(side * (OPEN_W / 2 + 0.03 + i * 0.012), FLOOR_Y + h / 2 - 0.003, depths[i]);
        mesh.rotation.y = -side * 0.35;
        mesh.castShadow = mesh.receiveShadow = true;
        this.root.add(mesh);
        this.wings.push({ mesh, cv, c, tex, side, i });
      }
    // painted borders (valances) across the top, hiding the flies
    for (let i = 0; i < depths.length; i++) {
      const bw = OPEN_W + 0.1, bh = 0.07;
      const { cv, c } = canvas(1024, Math.round((1024 * bh) / bw));
      drapery(c, cv.width, cv.height, 'border', i);
      const mat = this.std({ map: texOf(cv), alphaTest: 0.5, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.05 });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), mat);
      m.position.set(0, FLOOR_Y + OPEN_H + 0.01 - i * 0.004, depths[i] - 0.01);
      m.castShadow = true;
      this.root.add(m);
    }
    this.paintWings((c, w2, h2, side, i) => drapery(c, w2, h2, 'leg', i, side));
  }

  /** which wing flats stand in their grooves (side -1 left / +1 right, i 0 = front); a toy theatre's wings slide out
   *  so a wide piece (the v1 team, the motorcar) can come on between the flats that stay, never through one */
  showWings(f: (side: number, i: number) => boolean) {
    for (const wg of this.wings) wg.mesh.visible = f(wg.side, wg.i);
  }
  /** repaint every wing flat (transparent canvas: what you leave clear is cut away) */
  paintWings(draw: (c: CanvasRenderingContext2D, w: number, h: number, side: number, i: number) => void) {
    for (const wg of this.wings) {
      wg.c.clearRect(0, 0, wg.cv.width, wg.cv.height);
      draw(wg.c, wg.cv.width, wg.cv.height, wg.side, wg.i);
      wg.tex.needsUpdate = true;
    }
  }

  /** paint a backdrop slot (call in setup, or from prepare() for an animated drop) */
  paint(slot: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
    const s = this.slots[slot];
    if (!s) return;
    s.c.save();
    draw(s.c, s.cv.width, s.cv.height);
    s.c.restore();
    s.tex.needsUpdate = true;
  }

  /** a backdrop's plane: add overlays as children (z ≈ +0.001) and they fly with it */
  slotMesh(slot: number) {
    return this.slots[slot]?.mesh;
  }
  get slotSize() {
    return { w: THEATRE.OPEN_W + 0.14, h: THEATRE.OPEN_H + 0.1 };
  }

  /** the slot's canvas (to draw into directly; then call touch(slot)) */
  canvasOf(slot: number) {
    return this.slots[slot]?.c;
  }
  touch(slot: number) {
    if (this.slots[slot]) this.slots[slot].tex.needsUpdate = true;
  }

  update(p: TheatreParams) {
    const { OPEN_H } = THEATRE;
    const t = p.t;
    // backdrops: flown in (1) or out above the header (0)
    const drops = p.drops ?? [1];
    for (let i = 0; i < this.slots.length; i++) {
      const d = clamp01(drops[i] ?? 0);
      const s = this.slots[i];
      const H = OPEN_H + 0.1;
      s.mesh.position.y = THEATRE.FLOOR_Y + H / 2 - 0.004 + (1 - smooth(d)) * (OPEN_H + 0.16);
      s.mesh.visible = d > 0.001;
    }
    this.updateCurtain(clamp01(p.curtain ?? 1), t);
    // footlights
    const fl = Math.max(0, p.footlights ?? 1);
    const fk = p.flicker ?? 1;
    const tint = new THREE.Color(p.tint ?? HC.lamp);
    let sum = 0;
    for (const cd of this.candles) {
      const f = 1 + fk * (0.12 * noise1(t * 7 + cd.seed * 40, 3) + 0.06 * noise1(t * 17 + cd.seed * 9, 5));
      sum += f;
      for (const m of [cd.flame.material, cd.halo.material]) {
        m.uniforms.uTime.value = t;
        m.uniforms.uFlick.value = fk;
        m.uniforms.uTint.value.copy(tint);
      }
      cd.flame.material.uniforms.uI.value = fl * f * 1.0;
      cd.halo.material.uniforms.uI.value = fl * f * 0.12;
      cd.flame.visible = cd.halo.visible = fl > 0.001;
    }
    const avg = this.candles.length ? sum / this.candles.length : 1;
    for (let i = 0; i < this.lights.length; i++) {
      const L = this.lights[i];
      L.color.copy(tint);
      L.intensity = 0.1 * fl * (avg + fk * 0.05 * noise1(t * 11 + i * 3.3, 7));
      L.visible = fl > 0.001;
    }
    this.bounce.color.copy(tint);
    this.bounce.intensity = 0.04 * fl * (p.glow ?? 0.5) * avg;
    const sk = Math.max(0, p.stageKey ?? 1);
    this.key.intensity = 0.7 * sk;
    this.key.visible = sk > 0.001;
    this.key.color.set(p.keyTint ?? HC.lampHot);
    const aim = p.keyAim ?? { x: 0, y: 0.04, z: 0 };
    this.key.target.position.set(aim.x, THEATRE.FLOOR_Y + aim.y, THEATRE.STAGE_Z + aim.z);
    const fc = clamp01(p.face ?? 1);
    if (!this.faceBase.length) this.faceBase = this.faceMats.map((m) => m.color.clone());
    this.faceMats.forEach((m, i) => m.color.copy(this.faceBase[i]).multiplyScalar(fc));
  }

  private updateCurtain(open: number, t: number) {
    const C = this.curtain;
    const pos = C.geo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const rolled = open * (C.H - 0.004); // length of drop wound onto the roller
    const r0 = 0.0065;
    const thick = 0.0009;
    // free drop hangs from the top down to the roller
    const free = C.H - rolled;
    // roller radius grows with the cloth wound on it
    const turns = rolled / (2 * Math.PI * r0);
    const rr = r0 + thick * turns;
    const yR = C.top - free; // roller axis height (the cloth leaves the roller at its front)
    const sway = (1 - open) * 0.002 * Math.sin(t * 1.3) + open * (1 - open) * 0.004 * Math.sin(t * 5.1);
    for (let i = 0; i < pos.count; i++) {
      const bx = C.base[i * 3], by = C.base[i * 3 + 1];
      const s = C.H / 2 - by; // distance down the drop from the top edge
      const u = bx / C.W + 0.5;
      const pleat = 0.0035 * Math.sin(u * 13 * Math.PI * 2);
      let x = bx, y: number, z: number;
      if (s <= free) {
        y = C.top - s;
        const k = s / Math.max(free, 1e-4);
        z = C.z + pleat * (1 - open * 0.6) + sway * k * k;
      } else {
        // wound onto the roller: the cloth wraps forward, under and up the back
        const a = (s - free) / rr;
        const rad = r0 + thick * ((s - free) / (2 * Math.PI * r0)) * 0.5 + (rr - r0) * 0.5;
        y = yR - Math.sin(a) * rad + 0.0;
        z = C.z + 0.0 + Math.cos(a) * rad - rad + pleat * 0.2 + rr;
        void x;
      }
      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
    }
    pos.needsUpdate = true;
    C.geo.computeVertexNormals();
    C.roller.position.set(0, yR - rr * 0.0, C.z + rr * 0.0);
    C.roller.scale.set(rr / 0.006, 1, rr / 0.006);
    C.roller.visible = true;
  }

  /** stage-local → world */
  stageWorld(local: THREE.Vector3Like, out = new THREE.Vector3()) {
    this.stage.updateWorldMatrix(true, false);
    return out.set(local.x, local.y, local.z).applyMatrix4(this.stage.matrixWorld);
  }

  openingWorld() {
    this.root.updateWorldMatrix(true, false);
    const s = new THREE.Vector3().setFromMatrixScale(this.root.matrixWorld).x;
    const centre = new THREE.Vector3(0, THEATRE.FLOOR_Y + THEATRE.OPEN_H / 2, 0).applyMatrix4(this.root.matrixWorld);
    return { centre, width: THEATRE.OPEN_W * s, height: THEATRE.OPEN_H * s };
  }

  /**
   * a camera framing the opening from the stalls: `fill` = how much of the
   * frame's width (16:9) or height-limited width (9:16) the opening fills;
   * `lift` raises the eye (m, local), `side` swings round (radians).
   */
  frontShot(o: { portrait: boolean; fill?: number; lift?: number; side?: number; fov?: number; aim?: number }) {
    const fov = o.fov ?? (o.portrait ? 40 : 28);
    const aspect = o.portrait ? 9 / 16 : 16 / 9;
    const fill = o.fill ?? 0.92;
    const hHalf = Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect);
    const widthD = (THEATRE.OPEN_W / fill / 2) / Math.tan(hHalf);
    const heightD = (THEATRE.OPEN_H / fill / 2) / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const d = Math.max(widthD, o.portrait ? 0 : heightD);
    const side = o.side ?? 0;
    const lift = o.lift ?? 0.03;
    this.root.updateWorldMatrix(true, false);
    const tLocal = new THREE.Vector3(0, THEATRE.FLOOR_Y + THEATRE.OPEN_H * (o.aim ?? 0.45), THEATRE.STAGE_Z * 0.5);
    const pLocal = tLocal.clone().add(new THREE.Vector3(Math.sin(side) * d, lift, Math.cos(side) * d));
    const target = tLocal.applyMatrix4(this.root.matrixWorld);
    const pos = pLocal.applyMatrix4(this.root.matrixWorld);
    return { pos, target, fov, focus: pos.distanceTo(target) };
  }
}

/** default painted drapery for wing legs and borders (crimson velvet, gilt trim) */
function drapery(c: CanvasRenderingContext2D, w: number, h: number, kind: 'leg' | 'border', i: number, side = 1) {
  c.save();
  if (kind === 'leg') {
    // a hanging velvet leg with a scalloped inner edge
    const p = new Path2D();
    const inner = side < 0 ? w : 0;
    const outer = side < 0 ? 0 : w;
    p.moveTo(outer, 0);
    p.lineTo(inner, 0);
    for (let y = 0; y <= h; y += h / 24) p.lineTo(inner + (side < 0 ? -1 : 1) * (8 + 6 * Math.sin(y * 0.05 + i)), y);
    p.lineTo(outer, h);
    p.closePath();
    const g = c.createLinearGradient(0, 0, w, 0);
    const dk = 0.6 + i * 0.12;
    g.addColorStop(0, `rgb(${Math.round(90 * dk)},${Math.round(14 * dk)},${Math.round(12 * dk)})`);
    g.addColorStop(0.5, `rgb(${Math.round(140 * dk)},${Math.round(26 * dk)},${Math.round(20 * dk)})`);
    g.addColorStop(1, `rgb(${Math.round(70 * dk)},${Math.round(10 * dk)},${Math.round(8 * dk)})`);
    c.fillStyle = g;
    c.fill(p);
    for (let k = 0; k < 5; k++) {
      const x = ((k + 0.5) / 5) * w;
      const gg = c.createLinearGradient(x - w / 10, 0, x + w / 10, 0);
      gg.addColorStop(0, 'rgba(0,0,0,0)');
      gg.addColorStop(0.5, 'rgba(0,0,0,0.35)');
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      c.save();
      c.clip(p);
      c.fillStyle = gg;
      c.fillRect(x - w / 10, 0, w / 5, h);
      c.restore();
    }
    PAINT.hatch(c, p, { angle: Math.PI / 2, gap: 6, width: 1, colour: '#140202', alpha: 0.3 });
    c.strokeStyle = '#9a7632';
    c.lineWidth = 3;
    c.beginPath();
    for (let y = 0; y <= h; y += h / 24) c.lineTo(inner + (side < 0 ? -1 : 1) * (14 + 6 * Math.sin(y * 0.05 + i)), y);
    c.stroke();
  } else {
    const p = new Path2D();
    p.moveTo(0, 0);
    p.lineTo(w, 0);
    p.lineTo(w, h * 0.55);
    const sc = 7;
    for (let k = sc; k >= 0; k--) {
      const x = (k / sc) * w;
      p.quadraticCurveTo(x + w / sc / 2, h * 1.0, x, h * 0.55);
    }
    p.closePath();
    const g = c.createLinearGradient(0, 0, 0, h);
    const dk = 0.55 + i * 0.12;
    g.addColorStop(0, `rgb(${Math.round(60 * dk)},${Math.round(8 * dk)},${Math.round(6 * dk)})`);
    g.addColorStop(1, `rgb(${Math.round(140 * dk)},${Math.round(26 * dk)},${Math.round(20 * dk)})`);
    c.fillStyle = g;
    c.fill(p);
    PAINT.hatch(c, p, { angle: Math.PI / 2, gap: 6, width: 1, colour: '#140202', alpha: 0.3 });
    c.strokeStyle = '#9a7632';
    c.lineWidth = 3;
    c.stroke(p);
  }
  c.restore();
}
