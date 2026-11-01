import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { loadFonts } from '../../../../motion/fonts.ts';
import { QZ } from '../palette.ts';

/**
 * EXHIBIT PROPS for builder C's sections (v2, v3): the 1960s science-show
 * materials (brass, chrome, lacquer, Bakelite, enamel), a studio reflection
 * map, and printed plates/tags whose words are laid out with kit/fit.ts.
 * Used by v2-computer.ts, v3-factory.ts, v3-lawn.ts, v3-cell.ts and the two
 * section files. Words come from copy.ts (V2 / V3); plates are drawn at setup.
 *
 *   qzcEnv(renderer)            a PMREM of a dark TV studio: warm tungsten softboxes overhead,
 *                               a row of gold bulbs, a turquoise lacquer strip (cached per renderer)
 *   brass(env, o?) chrome(env, o?) lacquer(color, env, o?) bakelite(color, env, o?)
 *   satin(color, env, o?)       materials with their envMap set explicitly (docs/07-cinema.md)
 *   plate(o)                    a printed plate: brass (engraved, black infill), enamel (cream,
 *                               ink letters, a chrome rim) or card (a cream luggage tag); returns
 *                               { group, w, h } with the face toward +z, centred on the origin
 *   roundedRect(w, h, r)        a THREE.Shape
 *   canvasTex(cv)               an sRGB, mipmapped canvas texture
 */

export const lin = (hex: string | number) => new THREE.Color(hex as THREE.ColorRepresentation);

// ---------------------------------------------------------------- env
const envCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
export function qzcEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const hit = envCache.get(renderer);
  if (hit) return hit;
  const scene = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(20, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uTop: { value: lin(0x1a1410) }, uBot: { value: lin(0x040406) } },
      vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uTop, uBot; varying vec3 vP; void main(){ float h = normalize(vP).y; gl_FragColor = vec4(mix(uBot, uTop, smoothstep(-0.3, 0.9, h)), 1.0); }`,
    }),
  );
  scene.add(room);
  const panel = (w: number, h: number, col: THREE.Color, k: number, p: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel(9, 5, lin(0xfff0d8), 3.0, [-6, 13, 5]); // the big tungsten softbox overhead-left
  panel(5, 4, lin(0xffe6c0), 1.6, [8, 9, 8]); // a warm fill from the right
  panel(22, 1.2, lin(QZ.bulb), 2.4, [0, 6, -16]); // the row of bulbs upstage
  panel(2.2, 12, lin(QZ.turquoise), 1.1, [16, 2, -3]); // turquoise lacquer strip, right
  panel(2.2, 12, lin(QZ.turquoiseDeep), 0.9, [-16, 2, -4]);
  panel(12, 3, lin(0x2a2018), 0.6, [0, -8, 10]); // the dark stage floor bounce
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(scene, 0.02).texture;
  pm.dispose();
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    (m.material as THREE.Material | undefined)?.dispose?.();
  });
  envCache.set(renderer, tex);
  return tex;
}

// ---------------------------------------------------------------- materials
export interface MatO {
  roughness?: number;
  env?: number;
  color?: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  side?: THREE.Side;
}
export function brass(env: THREE.Texture, o: MatO = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(o.color ?? 0xd9a95a),
    metalness: 1,
    roughness: o.roughness ?? 0.3,
    clearcoat: 0.3,
    clearcoatRoughness: 0.2,
    envMap: env,
    envMapIntensity: o.env ?? 1,
    map: o.map ?? null,
    side: o.side ?? THREE.FrontSide,
  });
}
export function chrome(env: THREE.Texture, o: MatO = {}) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(o.color ?? 0xeef0f4),
    metalness: 1,
    roughness: o.roughness ?? 0.12,
    envMap: env,
    envMapIntensity: o.env ?? 1.1,
    side: o.side ?? THREE.FrontSide,
  });
}
/** glossy lacquer (wood bases, the turntable rim) */
export function lacquer(color: THREE.ColorRepresentation, env: THREE.Texture, o: MatO = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    metalness: 0,
    roughness: o.roughness ?? 0.35,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMap: env,
    envMapIntensity: o.env ?? 0.8,
    map: o.map ?? null,
    side: o.side ?? THREE.FrontSide,
  });
}
/** Bakelite: dense, satin-glossy, a little warm */
export function bakelite(color: THREE.ColorRepresentation, env: THREE.Texture, o: MatO = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    metalness: 0,
    roughness: o.roughness ?? 0.42,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
    envMap: env,
    envMapIntensity: o.env ?? 0.6,
    map: o.map ?? null,
    emissive: new THREE.Color(o.emissive ?? 0x000000),
    emissiveIntensity: o.emissiveIntensity ?? 1,
    side: o.side ?? THREE.FrontSide,
  });
}
export function satin(color: THREE.ColorRepresentation, env: THREE.Texture, o: MatO = {}) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    metalness: 0,
    roughness: o.roughness ?? 0.7,
    envMap: env,
    envMapIntensity: o.env ?? 0.4,
    map: o.map ?? null,
    emissive: new THREE.Color(o.emissive ?? 0x000000),
    emissiveIntensity: o.emissiveIntensity ?? 1,
    side: o.side ?? THREE.FrontSide,
  });
}

// ---------------------------------------------------------------- canvas
export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w);
  cv.height = Math.round(h);
  return [cv, cv.getContext('2d')!];
}
export function canvasTex(cv: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}
export function rrPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, begin = true) {
  if (begin) c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
export function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
/** remap an extruded shape's UVs so the face's 0..1 spans the w x h box */
export function boxUV(g: THREE.BufferGeometry, w: number, h: number) {
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / w + 0.5;
    uv[i * 2 + 1] = p.getY(i) / h + 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// ---------------------------------------------------------------- plates
export type PlateStyle = 'brass' | 'enamel' | 'card' | 'gold';
export interface PlateO {
  /** stable QA id for fit.ts (e.g. 'quiz/v2/tag-wifi') */
  id: string;
  title: string;
  sub?: string;
  /** metres */
  w: number;
  h: number;
  style?: PlateStyle;
  depth?: number;
  /** a punched hole at the top (a luggage tag on a string) */
  hole?: boolean;
  /** title type: display caps (default) or the serif */
  titleFont?: 'display' | 'serif' | 'mono';
  /** fraction of the face height the title may use when there is a sub-line (0.58) */
  split?: number;
  /** canvas px per metre (default chosen for ~1100 px across) */
  ppm?: number;
}

export interface Plate {
  group: THREE.Group;
  face: THREE.Mesh;
  w: number;
  h: number;
  /** top centre (local), where a string attaches */
  top: THREE.Vector3;
  /** with `hole`: the punched hole (local y of its centre, its open radius after the bevel) and the sheet's faces (local z) */
  hole?: { y: number; r: number; front: number; back: number };
}

const INK = '#17110A';
/** a tag's punched hole (sweep 7, item 12): a real hole through the sheet (radius as a fraction of the plate's short side),
 *  with a thin brass eyelet pressed round it on both faces; the hook it hangs from passes through it */
export const PLATE_HOLE = { r: 0.032, eyelet: 0.0006 };

/** a printed plate (face toward +z). Await loadFonts() first (plates() does). */
export function plate(env: THREE.Texture, o: PlateO): Plate {
  const style = o.style ?? 'brass';
  const ppm = o.ppm ?? Math.min(2400, 1100 / o.w);
  const W = Math.round(o.w * ppm);
  const H = Math.round(o.h * ppm);
  const [cv, c] = canvas(W, H);
  const r = Math.min(W, H) * (o.hole ? 0.14 : 0.1);
  const pad = Math.min(W, H) * 0.075;
  // ground
  if (style === 'brass' || style === 'gold') {
    const g = c.createLinearGradient(0, 0, W, H);
    if (style === 'brass') {
      g.addColorStop(0, '#E9C37A');
      g.addColorStop(0.5, '#C99A4B');
      g.addColorStop(1, '#A87C35');
    } else {
      g.addColorStop(0, '#FFE19A');
      g.addColorStop(0.5, '#E8B33A');
      g.addColorStop(1, '#C58F1E');
    }
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // brushed grain
    c.globalAlpha = 0.07;
    for (let i = 0; i < H; i += 2) {
      c.fillStyle = (i * 7919) % 3 === 0 ? '#FFF2C8' : '#6E4E1E';
      c.fillRect(0, i, W, 1);
    }
    c.globalAlpha = 1;
  } else if (style === 'enamel') {
    c.fillStyle = QZ.cream;
    c.fillRect(0, 0, W, H);
  } else {
    c.fillStyle = '#EFE4CC';
    c.fillRect(0, 0, W, H);
    c.globalAlpha = 0.05;
    for (let i = 0; i < 900; i++) {
      c.fillStyle = i % 2 ? '#7A6040' : '#FFFFFF';
      const x = ((i * 9301 + 49297) % 233280) / 233280;
      const y = ((i * 4583 + 1291) % 99991) / 99991;
      c.fillRect(x * W, y * H, 2, 2);
    }
    c.globalAlpha = 1;
  }
  // the engraved rule inset
  const ink = style === 'enamel' || style === 'card' ? INK : '#2A1A08';
  c.strokeStyle = ink;
  c.lineWidth = Math.max(2, Math.min(W, H) * 0.012);
  rrPath(c, pad * 0.55, pad * 0.55, W - pad * 1.1, H - pad * 1.1, r * 0.7);
  c.stroke();
  c.lineWidth = Math.max(1, Math.min(W, H) * 0.004);
  rrPath(c, pad * 0.8, pad * 0.8, W - pad * 1.6, H - pad * 1.6, r * 0.55);
  c.stroke();
  // the text box (below the hole if any)
  const holeH = o.hole ? H * 0.2 : 0;
  const box = { x: pad * 1.2, y: pad * 1.15 + holeH, w: W - pad * 2.4, h: H - pad * 2.3 - holeH };
  const fam = o.titleFont === 'serif' ? 'Fraunces' : o.titleFont === 'mono' ? 'Martian Mono' : 'Big Shoulders Display';
  const weight = o.titleFont === 'serif' ? 600 : o.titleFont === 'mono' ? 600 : 800;
  const split = o.sub ? (o.split ?? 0.58) : 1;
  const tb = { x: box.x, y: box.y, w: box.w, h: box.h * split };
  const tr = fitText(c, o.title, tb, { id: `${o.id}/title`, family: fam, weight, maxSize: tb.h * 0.9, minSize: 10, upper: o.titleFont !== 'serif', align: 'center', valign: o.sub ? 'bottom' : 'middle', tracking: o.titleFont === 'mono' ? 0.04 : 0.03, padding: 2 });
  const engrave = (r2: ReturnType<typeof fitText>) => {
    if (style === 'brass' || style === 'gold') {
      c.fillStyle = 'rgba(255,240,200,0.55)';
      c.save();
      c.translate(0, Math.max(1, r2.size * 0.03));
      drawFitted(c, r2);
      c.restore();
    }
    c.fillStyle = ink;
    drawFitted(c, r2);
  };
  engrave(tr);
  if (o.sub) {
    const sb = { x: box.x, y: box.y + box.h * split, w: box.w, h: box.h * (1 - split) };
    const sr = fitText(c, o.sub, sb, { id: `${o.id}/sub`, family: 'Fraunces', weight: 500, italic: true, maxSize: Math.min(sb.h * 0.8, tr.size * 0.55), minSize: 8, align: 'center', valign: 'middle', padding: 2, maxLines: 2 });
    engrave(sr);
  }
  // the hole is punched through the sheet (below), centred where the text box leaves room for it
  const holeY = o.h / 2 - (Math.min(o.w, o.h) * 0.075 + o.h * 0.2 * 0.35);
  const holeR = Math.min(o.w, o.h) * PLATE_HOLE.r;
  const map = canvasTex(cv);
  const depth = o.depth ?? Math.min(o.w, o.h) * (style === 'card' ? 0.012 : 0.05);
  const shape = roundedRect(o.w, o.h, Math.min(o.w, o.h) * (o.hole ? 0.14 : 0.1));
  if (o.hole) shape.holes.push(new THREE.Path().absarc(0, holeY, holeR, 0, Math.PI * 2, true));
  const geo = boxUV(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: style !== 'card', bevelThickness: depth * 0.4, bevelSize: depth * 0.4, bevelSegments: 2, curveSegments: 8 }), o.w, o.h);
  geo.translate(0, 0, -depth);
  let mat: THREE.Material;
  if (style === 'brass' || style === 'gold') {
    // engraved brass: metallic enough to flash in the light, diffuse enough that a plate facing the
    // dark house still reads (a pure mirror would only show the black audience)
    const m = brass(env, { color: 0xffffff, roughness: 0.42, map });
    m.metalness = 0.6;
    m.envMapIntensity = 1.4;
    mat = m;
  } else if (style === 'enamel') {
    mat = lacquer(0xffffff, env, { map, roughness: 0.25, env: 0.6 });
  } else {
    mat = satin(0xffffff, env, { map, roughness: 0.85, env: 0.25 });
  }
  const face = new THREE.Mesh(geo, mat);
  const group = new THREE.Group();
  group.add(face);
  if (style === 'enamel') {
    // a chrome rim
    const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(o.w * 1.04, o.h * 1.04 + o.w * 0.04 - o.w * 0.04, Math.min(o.w, o.h) * 0.12), { depth: depth * 0.8, bevelEnabled: true, bevelThickness: depth * 0.3, bevelSize: depth * 0.3, bevelSegments: 2 }), chrome(env));
    rim.position.z = -depth * 1.3;
    group.add(rim);
  }
  let hole: Plate['hole'];
  if (o.hole) {
    const bevel = style !== 'card' ? depth * 0.4 : 0;
    const front = bevel;
    const back = -depth - bevel;
    // the eyelet: a thin brass ring pressed round the hole on each face (it sits on the bevel, clear of the open hole)
    const ey = PLATE_HOLE.eyelet;
    const eGeo = new THREE.TorusGeometry(holeR + ey * 0.6, ey, 8, 28);
    const eMat = brass(env, { roughness: 0.3 });
    for (const z of [front, back]) {
      const e = new THREE.Mesh(eGeo, eMat);
      e.position.set(0, holeY, z);
      e.castShadow = true;
      group.add(e);
    }
    hole = { y: holeY, r: holeR - bevel, front: front + ey, back: back - ey };
  }
  return { group, face, w: o.w, h: o.h, top: new THREE.Vector3(0, o.h / 2 - (o.hole ? o.h * 0.12 : 0), 0), hole };
}

let fontsP: Promise<void> | null = null;
/** the site fonts for canvas plates (await once in setup) */
export function plateFonts() {
  if (!fontsP) fontsP = loadFonts();
  return fontsP;
}
