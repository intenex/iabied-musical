import * as THREE from 'three';
import { IC } from '../palette.ts';

/**
 * BRIDGE KIT (builder E): the small shared pieces of the night-aisle bridge.
 *
 *   NIGHT                    the bridge's own colours (built on palette.ts)
 *   rng(seed)                deterministic random (setup only)
 *   fibreTexture(seed)       paper fibre (map + bump) for the cut-paper people and hens
 *   paperMats(color, o)      [face, edge] materials for a sheet of coloured paper
 *   cutSheet(pts, depth, c)  an extruded paper cut-out with a hand-cut (wobbled) edge
 *   rag / rectPts / discPts  outlines
 *   label(draw, w, h)        a canvas texture drawn once at setup (copy.ts words)
 *   frostTexture()           frost and condensation for the freezer glass (alpha)
 *   fogTexture()             a soft cloud puff for the cold fog
 *   glowMaterial(color)      an additive glow card that always faces the camera
 *   setEnv / fixEnv          the r186 env gotcha: every lit material gets cin.envMap explicitly
 *   fontsReady()             wait for the site's fonts before drawing canvas labels
 *
 * Units are metres. Everything here runs once at setup.
 */

export const NIGHT = {
  /** the aisle at night: blue-black */
  void: '#06080C',
  floor: '#0E1016',
  /** the one flickering tube: sickly green-white */
  tube: '#D8F2D0',
  /** the human world's doors (warm pastel) */
  warm: '#FFC7DE',
  warmDeep: IC.pinkDeep,
  /** Mink's doors (the AI): only Cherenkov */
  ai: IC.cherenkov,
  aiHot: '#9CC2FF',
  chrome: IC.chrome,
  ink: IC.ink,
  cream: IC.cream,
  red: IC.red,
} as const;

export function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------------------------------------------------------------- env
let ENV: THREE.Texture | null = null;
/** call once in setup with cin.envMap */
export function setEnv(t: THREE.Texture) {
  ENV = t;
}
export function env() {
  return ENV;
}
/**
 * three r186 forces envMapIntensity = scene.environmentIntensity (1, a milky
 * fill) on any lit material without its OWN envMap; give every lit material
 * under `root` the env map explicitly so its intensity counts (cap: max).
 */
export function fixEnv(root: THREE.Object3D, cap = 0.05) {
  root.traverse((o) => {
    const ms = (o as THREE.Mesh).material;
    if (!ms) return;
    for (const m of Array.isArray(ms) ? ms : [ms]) {
      const sm = m as THREE.MeshStandardMaterial;
      if (sm.isMeshStandardMaterial && !sm.envMap && ENV) {
        sm.envMap = ENV;
        sm.envMapIntensity = Math.min(sm.envMapIntensity ?? 1, cap);
        sm.needsUpdate = true;
      }
    }
  });
}

export async function fontsReady() {
  await document.fonts.ready;
  await Promise.all([
    document.fonts.load('500 64px "Martian Mono"'),
    document.fonts.load('300 64px "Martian Mono"'),
    document.fonts.load('900 64px "Big Shoulders Display"'),
    document.fonts.load('700 64px "Big Shoulders Display"'),
    document.fonts.load('italic 520 32px "Fraunces"'),
    document.fonts.load('700 32px "Fraunces"'),
    document.fonts.load('800 32px "Inter Tight"'),
    document.fonts.load('500 32px "Inter Tight"'),
  ]).catch(() => undefined);
}

// ---------------------------------------------------------------- textures
const texCache = new Map<string, THREE.Texture>();

/** paper fibre: light grey (≈0.84–1.0) with fibres and flecks; used as map and bump */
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
  for (let i = 0; i < 220; i++) {
    const x = r() * N;
    const y = r() * N;
    const rad = 10 + r() * 60;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + r() * 0.035})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    for (const ox of [-N, 0, N])
      for (const oy of [-N, 0, N]) {
        c.save();
        c.translate(ox, oy);
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
        c.restore();
      }
  }
  c.lineCap = 'round';
  for (let i = 0; i < 2400; i++) {
    const x = r() * N;
    const y = r() * N;
    const L = 4 + r() * 16;
    const a = r() * Math.PI * 2;
    const bend = (r() - 0.5) * 0.8;
    c.strokeStyle = r() < 0.6 ? `rgba(0,0,0,${0.035 + r() * 0.06})` : `rgba(255,255,255,${0.1 + r() * 0.2})`;
    c.lineWidth = 0.5 + r() * 1.0;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a + bend) * L * 0.5, y + Math.sin(a + bend) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L);
    c.stroke();
  }
  for (let i = 0; i < 700; i++) {
    c.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.1})`;
    c.fillRect(r() * N, r() * N, 1 + r() * 1.5, 1 + r() * 1.5);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  texCache.set(key, t);
  return t;
}

/**
 * Frost on the freezer glass (alpha in the red channel, white elsewhere):
 * feathery crystals growing in from the bottom and the corners, a fog band
 * along the bottom edge, condensation beads in the clear middle.
 */
export function frostTexture(seed = 3): THREE.CanvasTexture {
  const key = `frost${seed}`;
  const hit = texCache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const W = 512;
  const H = 1024;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  const r = rng(seed);
  // soft fog band at the bottom and a thinner one at the top, vignette at the sides
  let g = c.createLinearGradient(0, H, 0, H * 0.55);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.32)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  g = c.createLinearGradient(0, 0, 0, H * 0.18);
  g.addColorStop(0, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  for (const side of [0, 1]) {
    g = c.createLinearGradient(side ? W : 0, 0, side ? W * 0.82 : W * 0.18, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  // feathery crystals: branching strokes from the edges
  const fern = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    if (depth <= 0 || len < 3) return;
    const x2 = x + Math.cos(a) * len;
    const y2 = y + Math.sin(a) * len;
    c.strokeStyle = `rgba(255,255,255,${0.18 + 0.12 * depth})`;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x2, y2);
    c.stroke();
    const n = 3 + Math.floor(r() * 3);
    for (let i = 1; i <= n; i++) {
      const u = i / (n + 1);
      const px = x + (x2 - x) * u;
      const py = y + (y2 - y) * u;
      const sl = len * (0.35 + r() * 0.25) * (1 - u * 0.5);
      fern(px, py, a + 1.05 + (r() - 0.5) * 0.3, sl, w * 0.6, depth - 1);
      fern(px, py, a - 1.05 + (r() - 0.5) * 0.3, sl, w * 0.6, depth - 1);
    }
  };
  c.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = r() * W;
    fern(x, H + 4, -Math.PI / 2 + (r() - 0.5) * 1.2, 60 + r() * 150, 2.2, 3);
  }
  for (let i = 0; i < 26; i++) {
    const side = r() < 0.5;
    const y = H * (0.2 + r() * 0.75);
    fern(side ? -4 : W + 4, y, (side ? 0 : Math.PI) + (r() - 0.5) * 0.9, 40 + r() * 90, 1.8, 3);
  }
  for (let i = 0; i < 10; i++) {
    const x = r() * W;
    fern(x, -4, Math.PI / 2 + (r() - 0.5) * 1.0, 30 + r() * 70, 1.6, 2);
  }
  // condensation beads (small bright rims)
  for (let i = 0; i < 520; i++) {
    const x = r() * W;
    const y = H * (0.12 + r() * 0.8);
    const rad = 0.8 + Math.pow(r(), 3) * 5;
    c.fillStyle = `rgba(255,255,255,${0.12 + r() * 0.2})`;
    c.beginPath();
    c.arc(x, y, rad, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.beginPath();
    c.arc(x - rad * 0.3, y - rad * 0.35, rad * 0.32, 0, Math.PI * 2);
    c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  texCache.set(key, t);
  return t;
}

/** a soft cloud puff (white, alpha in luminance), for fog sprites */
export function fogTexture(seed = 5): THREE.CanvasTexture {
  const key = `fog${seed}`;
  const hit = texCache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, N, N);
  const r = rng(seed);
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.pow(r(), 0.7) * N * 0.28;
    const x = N / 2 + Math.cos(a) * d;
    const y = N / 2 + Math.sin(a) * d * 0.8;
    const rad = N * (0.06 + r() * 0.14);
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(255,255,255,${0.07 + r() * 0.08})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, N, N);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  texCache.set(key, t);
  return t;
}

/** a canvas texture drawn once (w × h px); `draw` gets the 2D context */
export function label(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** fit a string into width w by shrinking the font size (returns the size used) */
export function fitText(c: CanvasRenderingContext2D, s: string, font: (px: number) => string, px: number, w: number) {
  let p = px;
  c.font = font(p);
  while (c.measureText(s).width > w && p > 6) {
    p *= 0.94;
    c.font = font(p);
  }
  return p;
}

// ---------------------------------------------------------------- paper
export interface PaperOpts {
  seed?: number;
  /** world units per fibre tile */
  tile?: number;
  roughness?: number;
  env?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  side?: THREE.Side;
  /** paler cut edge (the paper core) */
  edgeLift?: number;
  map?: THREE.Texture | null;
}

const matCache = new Map<string, THREE.MeshStandardMaterial[]>();

/** [face, edge] materials for a sheet of coloured paper */
export function paperMats(color: THREE.ColorRepresentation, o: PaperOpts = {}): THREE.MeshStandardMaterial[] {
  const key = JSON.stringify([new THREE.Color(color).getHexString(), { ...o, map: o.map ? o.map.uuid : null }]);
  const hit = matCache.get(key);
  if (hit) return hit;
  const fib = fibreTexture(o.seed ?? 1);
  const tile = o.tile ?? 0.35;
  const mk = (c: THREE.Color, face: boolean) => {
    const m = new THREE.MeshStandardMaterial({
      color: c,
      map: face && o.map ? o.map : fib,
      bumpMap: fib,
      bumpScale: 0.5,
      roughness: o.roughness ?? 0.86,
      metalness: 0,
      envMap: ENV,
      envMapIntensity: o.env ?? 0.04,
      side: o.side ?? THREE.FrontSide,
    });
    if (o.emissive !== undefined) {
      m.emissive = new THREE.Color(o.emissive);
      m.emissiveIntensity = o.emissiveIntensity ?? 1;
    }
    if (!(face && o.map)) {
      // world-scaled fibre (ExtrudeGeometry caps carry the shape's xy as uv)
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = uv / ${tile.toFixed(3)};\n#endif\n#ifdef USE_BUMPMAP\n vBumpMapUv = uv / ${tile.toFixed(3)};\n#endif`,
        );
      };
      m.customProgramCacheKey = () => `icpaper${tile.toFixed(3)}`;
    }
    return m;
  };
  const face = new THREE.Color(color);
  const edge = face.clone().lerp(new THREE.Color('#FFF6E8'), o.edgeLift ?? 0.35);
  const out = [mk(face, true), mk(edge, false)];
  matCache.set(key, out);
  return out;
}

/** subdivide a closed outline and wobble it (a scissor-cut edge) */
export function rag(pts: THREE.Vector2[], seed = 1, amp = 0.0015, step = 0.01): THREE.Vector2[] {
  if (amp <= 0) return pts;
  const r = rng(seed);
  const out: THREE.Vector2[] = [];
  const n = pts.length;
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
      phase += (L / k) * 40;
      const w = (Math.sin(phase) * 0.6 + Math.sin(phase * 2.7 + 1.3) * 0.4) * amp + (r() - 0.5) * amp * 0.5;
      out.push(new THREE.Vector2(a.x + (b.x - a.x) * u + nx * w, a.y + (b.y - a.y) * u + ny * w));
    }
  }
  return out;
}

export function rectPts(w: number, h: number, cx = 0, cy = 0): THREE.Vector2[] {
  return [new THREE.Vector2(cx - w / 2, cy - h / 2), new THREE.Vector2(cx + w / 2, cy - h / 2), new THREE.Vector2(cx + w / 2, cy + h / 2), new THREE.Vector2(cx - w / 2, cy + h / 2)];
}

export function discPts(r: number, n = 40, cx = 0, cy = 0, ry = r, a0 = 0, a1 = Math.PI * 2): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
  const m = full ? n : n + 1;
  for (let i = 0; i < m; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * ry));
  }
  return out;
}

/** an extruded paper sheet (front face at z = 0, back at -depth); returns its geometry */
export function sheetGeometry(pts: THREE.Vector2[], depth: number, seed = 1, ragAmp = 0.0012, holes: THREE.Vector2[][] = []): THREE.ExtrudeGeometry {
  const s = new THREE.Shape(rag(pts, seed, ragAmp));
  for (const h of holes) s.holes.push(new THREE.Path(rag(h, seed + 7, ragAmp * 0.6)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -depth);
  return g;
}

/**
 * Planar UVs from xy into [0,1] over the given rect (for a painted face map on a
 * cut-out: the face texture lines up with the outline).
 */
export function planarUV(g: THREE.BufferGeometry, x0: number, y0: number, w: number, h: number) {
  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (p.getX(i) - x0) / w;
    uv[i * 2 + 1] = (p.getY(i) - y0) / h;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// ---------------------------------------------------------------- glow
/** an additive glow card (always faces the camera) for light sources */
export function glowMaterial(color: THREE.ColorRepresentation, amt = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uAmt: { value: amt } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(0.0,0.0,0.0,1.0); mv.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uAmt; varying vec2 vUv;
      void main(){ vec2 q = (vUv - 0.5) * 2.0; float r = length(q);
        float g = exp(-r*r*12.0) * 0.6 + exp(-r*6.0) * 0.45;
        g *= 1.0 - smoothstep(0.75, 1.0, r);
        gl_FragColor = vec4(uColor * g * uAmt, 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/** an additive textured card (fog, light leaks); tint * amt, alpha from the texture's red channel */
export function additiveCard(tex: THREE.Texture, color: THREE.ColorRepresentation, amt = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { uTex: { value: tex }, uColor: { value: new THREE.Color(color) }, uAmt: { value: amt } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `uniform sampler2D uTex; uniform vec3 uColor; uniform float uAmt; varying vec2 vUv;
      void main(){ float a = texture2D(uTex, vUv).r; gl_FragColor = vec4(uColor * a * uAmt, 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
