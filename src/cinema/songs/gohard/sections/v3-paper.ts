import * as THREE from 'three';
import { blockFont, type BlockFont } from '../../../heroes/blocktype.ts';
import type { Cinema } from '../../../cinema.ts';

/**
 * CUT PAPER (builder E's kit for verse 3 and the bridge): "Saul Bass in 3D".
 *
 * Everything in these shots is a sheet of coloured paper with a real
 * thickness, hand-cut edges and a fibre surface, standing in layers at real
 * depths and lit by noir spotlights that cast real (soft) shadows, so one
 * layer drops its shadow on the next exactly like a paper diorama under a
 * lamp. The AI's own light (Cherenkov blue) and the reward light (gold) are
 * the only emissive things.
 *
 *   PAL                         the palette (black, red, cream, mustard, teal, ochre, gold, blue)
 *   paperMats(color)            [face, edge] materials (the cut edge is the paler paper core)
 *   cutShape(shape, depth, c)   an extruded sheet (Mesh, casts and receives shadows)
 *   rag(points, seed, amp)      a hand-cut outline (subdivided, wobbled)
 *   rect / disc / poly          outlines (THREE.Shape) for common cut-outs
 *   paperType(font, str, ...)   cut-paper letters (extruded TrueType, real shadows)
 *   Spot                        a noir spotlight with soft shadows and an optional gobo
 *   blindsTexture()             the venetian-blind gobo
 *   enableShadows(cin)          turn on the renderer's soft shadow maps (harmless to other sections)
 *
 * Units are free; the shots use metres-ish (a city block ≈ 1, a pawn ≈ 0.3).
 */

export const PAL = {
  black: '#161412',
  ink: '#0B0A09',
  red: '#C92A1E',
  cream: '#EDE2C8',
  paper: '#F3EBD8',
  mustard: '#DE9E1F',
  teal: '#1D6765',
  tealDark: '#0F3E3E',
  ochre: '#B65A26',
  umber: '#5A3218',
  gold: '#FFB02A',
  blue: '#3D7BFF',
  grey: '#8C8476',
} as const;

// ---------------------------------------------------------------- textures
const texCache = new Map<string, THREE.Texture>();

function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** paper fibre: a light grey canvas (≈0.82–1.0) with fibres and flecks; used as map and bump */
export function fibreTexture(seed = 1): THREE.CanvasTexture {
  const key = `fibre${seed}`;
  const hit = texCache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const N = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#F2F2F2';
  c.fillRect(0, 0, N, N);
  const r = rng(seed);
  // mottling: big soft blotches
  for (let i = 0; i < 260; i++) {
    const x = r() * N;
    const y = r() * N;
    const rad = 10 + r() * 60;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    const a = 0.025 + r() * 0.04;
    g.addColorStop(0, `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      c.save();
      c.translate(ox, oy);
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      c.restore();
    }
  }
  // fibres: short curved strokes
  c.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = r() * N;
    const y = r() * N;
    const L = 4 + r() * 18;
    const a = r() * Math.PI * 2;
    const bend = (r() - 0.5) * 0.8;
    c.strokeStyle = r() < 0.6 ? `rgba(0,0,0,${0.04 + r() * 0.07})` : `rgba(255,255,255,${0.1 + r() * 0.2})`;
    c.lineWidth = 0.5 + r() * 1.1;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a + bend) * L * 0.5, y + Math.sin(a + bend) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L);
    c.stroke();
  }
  // flecks
  for (let i = 0; i < 900; i++) {
    c.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.12})`;
    c.fillRect(r() * N, r() * N, 1 + r() * 1.5, 1 + r() * 1.5);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  texCache.set(key, t);
  return t;
}

/** venetian blinds for a spotlight gobo: horizontal slats (white = light), soft edges */
export function blindsTexture(slats = 9, duty = 0.55, soft = 0.12): THREE.CanvasTexture {
  const key = `blinds${slats}_${duty}_${soft}`;
  const hit = texCache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const N = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    const v = y / N;
    const f = (v * slats) % 1;
    let a = f < duty ? Math.min(1, Math.min(f, duty - f) / Math.max(1e-3, soft * duty)) : 0;
    a = a * a * (3 - 2 * a);
    for (let x = 0; x < N; x++) {
      // round falloff at the window edge (a pool, not a hard frame)
      const dx = (x / N - 0.5) * 2;
      const dy = (v - 0.5) * 2;
      const pool = Math.max(0, 1 - Math.pow(Math.max(Math.abs(dx), Math.abs(dy)), 6));
      const k = (y * N + x) * 4;
      const val = Math.round(255 * a * pool);
      img.data[k] = img.data[k + 1] = img.data[k + 2] = val;
      img.data[k + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

// ---------------------------------------------------------------- materials
export interface PaperOpts {
  /** fibre texture seed */
  seed?: number;
  /** world units per fibre tile */
  tile?: number;
  roughness?: number;
  /** image-based fill (the room environment); keep low for noir */
  env?: number;
  /** emissive colour and amount (lit paper, signs) */
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  side?: THREE.Side;
  /** paler cut edge (the paper core); 0 = same as face */
  edgeLift?: number;
  transparent?: boolean;
  opacity?: number;
}

const matCache = new Map<string, THREE.MeshStandardMaterial[]>();

/**
 * The room environment for paper materials. three r186 ignores
 * envMapIntensity unless the material has its OWN envMap (with only
 * scene.environment it forces intensity 1, a milky fill that kills noir
 * light), so every paper material gets this texture explicitly. Call
 * setPaperEnv(cin.envMap) in setup before building anything.
 */
let PAPER_ENV: THREE.Texture | null = null;
export function setPaperEnv(t: THREE.Texture) {
  PAPER_ENV = t;
}
/**
 * Make envMapIntensity effective on every lit material under `root` that has
 * no envMap of its own (see setPaperEnv). `cap` limits the intensity.
 */
export function fixEnv(root: THREE.Object3D, cap = 0.05) {
  root.traverse((o) => {
    const ms = (o as THREE.Mesh).material;
    if (!ms) return;
    for (const m of Array.isArray(ms) ? ms : [ms]) {
      const sm = m as THREE.MeshStandardMaterial;
      if ((sm.isMeshStandardMaterial || (m as THREE.MeshLambertMaterial).isMeshLambertMaterial) && !sm.envMap && PAPER_ENV) {
        sm.envMap = PAPER_ENV;
        sm.envMapIntensity = Math.min(sm.envMapIntensity ?? 1, cap);
        sm.needsUpdate = true;
      }
    }
  });
}

/** [face, edge] materials for a sheet of coloured paper */
export function paperMats(color: THREE.ColorRepresentation, o: PaperOpts = {}): THREE.MeshStandardMaterial[] {
  const key = JSON.stringify([new THREE.Color(color).getHexString(), o]);
  const hit = matCache.get(key);
  if (hit && !o.transparent) return hit;
  const fib = fibreTexture(o.seed ?? 1);
  const tile = o.tile ?? 1.2;
  const mk = (c: THREE.Color) => {
    const m = new THREE.MeshStandardMaterial({
      color: c,
      map: fib,
      bumpMap: fib,
      bumpScale: 0.6,
      roughness: o.roughness ?? 0.88,
      metalness: 0,
      envMap: PAPER_ENV,
      envMapIntensity: o.env ?? 0.03,
      side: o.side ?? THREE.FrontSide,
      transparent: !!o.transparent,
      opacity: o.opacity ?? 1,
    });
    if (o.emissive !== undefined) {
      m.emissive = new THREE.Color(o.emissive);
      m.emissiveIntensity = o.emissiveIntensity ?? 1;
    }
    // world-scaled fibre: ExtrudeGeometry caps carry the shape's xy as uv
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = uv / ${tile.toFixed(3)};\n#endif\n#ifdef USE_BUMPMAP\n vBumpMapUv = uv / ${tile.toFixed(3)};\n#endif`);
    };
    m.customProgramCacheKey = () => `paper${tile.toFixed(3)}`;
    return m;
  };
  const face = new THREE.Color(color);
  const edge = face.clone().lerp(new THREE.Color(PAL.paper), o.edgeLift ?? 0.3);
  const out = [mk(face), mk(edge)];
  if (!o.transparent) matCache.set(key, out);
  return out;
}

// ---------------------------------------------------------------- outlines
/** subdivide a closed outline to ~`step` and wobble it (a scissor-cut edge) */
export function rag(pts: THREE.Vector2[], seed = 1, amp = 0.006, step = 0.04): THREE.Vector2[] {
  if (amp <= 0) return pts;
  const r = rng(seed);
  const out: THREE.Vector2[] = [];
  const n = pts.length;
  // low-frequency wander + tiny jitter, continuous along the outline
  let phase = r() * 10;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const L = a.distanceTo(b);
    const k = Math.max(1, Math.ceil(L / step));
    const nx = -(b.y - a.y) / (L || 1);
    const ny = (b.x - a.x) / (L || 1);
    for (let j = 0; j < k; j++) {
      const u = j / k;
      phase += (L / k) * 7;
      const w = (Math.sin(phase) * 0.6 + Math.sin(phase * 2.7 + 1.3) * 0.4) * amp + (r() - 0.5) * amp * 0.6;
      // keep corners crisp
      const corner = Math.min(1, Math.min(u, 1 - u) * L / (step * 1.5));
      out.push(new THREE.Vector2(a.x + (b.x - a.x) * u + nx * w * corner, a.y + (b.y - a.y) * u + ny * w * corner));
    }
  }
  return out;
}

export function shapeOf(pts: THREE.Vector2[], holes: THREE.Vector2[][] = []): THREE.Shape {
  const s = new THREE.Shape(pts);
  for (const h of holes) s.holes.push(new THREE.Path(h));
  return s;
}

export function rectPts(w: number, h: number, cx = 0, cy = 0): THREE.Vector2[] {
  return [new THREE.Vector2(cx - w / 2, cy - h / 2), new THREE.Vector2(cx + w / 2, cy - h / 2), new THREE.Vector2(cx + w / 2, cy + h / 2), new THREE.Vector2(cx - w / 2, cy + h / 2)];
}

export function discPts(r: number, n = 48, cx = 0, cy = 0, ry = r): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * ry));
  }
  return out;
}

// ---------------------------------------------------------------- sheets
export interface CutOpts extends PaperOpts {
  /** wobble of the cut edge (world units; 0 = clean) */
  ragAmp?: number;
  ragStep?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  curveSegments?: number;
}

/** an extruded sheet from outline points (front face at z = 0, extruding back to -depth) */
export function cutSheet(pts: THREE.Vector2[], depth: number, color: THREE.ColorRepresentation, o: CutOpts = {}, holes: THREE.Vector2[][] = []): THREE.Mesh {
  const seed = o.seed ?? 1;
  const outline = rag(pts, seed * 7 + 3, o.ragAmp ?? 0.004, o.ragStep ?? 0.03);
  const hs = holes.map((h, i) => rag(h, seed * 11 + i, (o.ragAmp ?? 0.004) * 0.7, o.ragStep ?? 0.03));
  return cutShape(shapeOf(outline, hs), depth, color, o);
}

export function cutShape(shape: THREE.Shape | THREE.Shape[], depth: number, color: THREE.ColorRepresentation, o: CutOpts = {}): THREE.Mesh {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: o.curveSegments ?? 8 });
  g.translate(0, 0, -depth);
  const m = new THREE.Mesh(g, paperMats(color, o));
  m.castShadow = o.castShadow ?? true;
  m.receiveShadow = o.receiveShadow ?? true;
  return m;
}

/** a flat sheet lying in XZ (top face up at y = 0, extruded down to -depth) */
export function floorSheet(pts: THREE.Vector2[], depth: number, color: THREE.ColorRepresentation, o: CutOpts = {}, holes: THREE.Vector2[][] = []) {
  const m = cutSheet(pts, depth, color, o, holes);
  // shape xy -> world x, -z ; front face (z=0) -> top (y=0)
  m.geometry.rotateX(-Math.PI / 2);
  return m;
}

// ---------------------------------------------------------------- type
let fontP: Promise<BlockFont> | null = null;
const fontPs = new Map<string, Promise<BlockFont>>();
/** the display face as cut paper (Big Shoulders 900), or another TTF */
export function paperFont(url?: string): Promise<BlockFont> {
  if (!url) return (fontP ??= blockFont({ depth: 0.06, bevel: 0 }));
  let p = fontPs.get(url);
  if (!p) fontPs.set(url, (p = blockFont({ depth: 0.06, bevel: 0 }, url)));
  return p;
}
export const FONT_URL = {
  display: '/fonts/static/BigShoulders-900.ttf',
  display700: '/fonts/static/BigShoulders-700.ttf',
  serif: '/fonts/static/Fraunces-700.ttf',
  serifItalic: '/fonts/static/Fraunces-300i.ttf',
  sans: '/fonts/static/InterTight-800.ttf',
  mono: '/fonts/static/MartianMono-500.ttf',
} as const;

export interface TypeOpts extends PaperOpts {
  /** cap height in world units */
  size?: number;
  /** extrusion (world units) */
  depth?: number;
  tracking?: number;
  /** 0 = left, 0.5 = centre, 1 = right */
  anchor?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

/**
 * Cut-paper letters: one mesh for the string (front face at z = 0, baseline at
 * y = 0), paper face + paler cut edge, casting real shadows. Returns the mesh
 * and its width in world units.
 */
export function paperType(font: BlockFont, str: string, color: THREE.ColorRepresentation, o: TypeOpts = {}) {
  const size = o.size ?? 1;
  const depth = o.depth ?? 0.04;
  const { geometry, width } = font.word(str, { tracking: o.tracking ?? 0.04, anchor: o.anchor ?? 0.5 });
  // font geometry is 1 = cap height, depth 0.06 (from paperFont): rescale
  geometry.scale(size, size, depth / 0.06);
  geometry.computeBoundingBox();
  // BlockFont geometry has no uv: planar uv from xy for the fibre
  const pos = geometry.getAttribute('position');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i);
    uv[i * 2 + 1] = pos.getY(i);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mats = paperMats(color, o);
  const mesh = new THREE.Mesh(geometry, mats[0]);
  mesh.scale.set(1, 1, 1);
  mesh.castShadow = o.castShadow ?? true;
  mesh.receiveShadow = o.receiveShadow ?? true;
  return { mesh, width: width * size };
}

// ---------------------------------------------------------------- light
export interface SpotOpts {
  color?: THREE.ColorRepresentation;
  intensity?: number;
  angle?: number;
  penumbra?: number;
  /** shadow softness (PCF radius, texels) */
  soft?: number;
  mapSize?: number;
  near?: number;
  far?: number;
  bias?: number;
  normalBias?: number;
  gobo?: THREE.Texture | null;
  decay?: number;
}

/** a noir spotlight with soft shadows (and an optional gobo projected through it) */
export class Spot {
  readonly light: THREE.SpotLight;
  constructor(parent: THREE.Object3D, o: SpotOpts = {}) {
    const l = new THREE.SpotLight(o.color ?? 0xfff1d8, o.intensity ?? 40, 0, o.angle ?? 0.5, o.penumbra ?? 0.5, o.decay ?? 1.4);
    l.castShadow = true;
    l.shadow.mapSize.set(o.mapSize ?? 2048, o.mapSize ?? 2048);
    l.shadow.radius = o.soft ?? 6;
    l.shadow.bias = o.bias ?? -0.0004;
    l.shadow.normalBias = o.normalBias ?? 0.01;
    l.shadow.camera.near = o.near ?? 0.5;
    l.shadow.camera.far = o.far ?? 60;
    if (o.gobo) l.map = o.gobo;
    parent.add(l, l.target);
    this.light = l;
  }
  aim(pos: THREE.Vector3Like, target: THREE.Vector3Like, intensity?: number, angle?: number) {
    this.light.position.set(pos.x, pos.y, pos.z);
    this.light.target.position.set(target.x, target.y, target.z);
    if (intensity !== undefined) this.light.intensity = intensity;
    if (angle !== undefined) this.light.angle = angle;
    this.light.target.updateMatrixWorld();
  }
}

/** turn on soft shadow maps (only shadow-casting lights in visible groups pay for them) */
export function enableShadows(cin: Cinema) {
  setPaperEnv(cin.envMap);
  cin.renderer.shadowMap.enabled = true;
  cin.renderer.shadowMap.type = THREE.PCFShadowMap;
}

// ---------------------------------------------------------------- glow sprite
/** an additive glow card (always faces camera); for light sources (pawn halo, bulbs) */
export function glowMaterial(color: THREE.ColorRepresentation, amt = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uAmt: { value: amt } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(0.0,0.0,0.0,1.0); mv.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uAmt; varying vec2 vUv;
      void main(){ vec2 q = (vUv - 0.5) * 2.0; float r = length(q);
        float g = exp(-r*r*14.0) * 0.6 + exp(-r*7.0) * 0.5;
        g *= 1.0 - smoothstep(0.8, 1.0, r);
        gl_FragColor = vec4(uColor * g * uAmt, 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}
