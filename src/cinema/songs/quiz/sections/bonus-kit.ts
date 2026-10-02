import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { canvas, texture, artReady } from '../../../heroes/hc-art.ts';
import { QZ } from '../palette.ts';

/**
 * Builder D's small kit for bonus / br1 / br2: the show's materials and the
 * printed card every exhibit tag, plate, clipping and badge is drawn on.
 *
 *   await kitReady()                     fonts for canvas art (once)
 *   const M = showMats(cin)              shared materials (env set explicitly, docs/07-cinema.md)
 *   const card = new Card(cin, { w, h, px, paint, face, edge, depth, emissive, round })
 *   card.group                           add it; card.set({ pos, quat | yaw/pitch/roll, scale, show })
 *     the card's face is local +z, text reads along +x, up is +y; origin at the centre.
 *     paint(c, W, H) draws the face (canvas px; use kit/fit.ts for every word).
 *   card.repaint()                       redraw (call from prepare() for live text)
 *
 * Everything is a pure function of what set() is given (no state between frames).
 */

export const kitReady = () => artReady();

export const lin = (hex: string | number) => new THREE.Color(hex as THREE.ColorRepresentation);

export interface ShowMats {
  brass: THREE.MeshStandardMaterial;
  gold: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshStandardMaterial;
  black: THREE.MeshStandardMaterial;
  walnut: THREE.MeshStandardMaterial;
  turquoise: THREE.MeshPhysicalMaterial;
  cream: THREE.MeshStandardMaterial;
  beige: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
}

const cache = new WeakMap<Cinema, ShowMats>();

/** a MeshStandardMaterial whose env reflections we control (three r186 forces envMapIntensity to 1 otherwise) */
export function stdMat(cin: Cinema, o: THREE.MeshStandardMaterialParameters & { env?: number } = {}) {
  const { env, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0, ...rest });
  m.envMap = cin.envMap;
  m.envMapIntensity = env ?? 0.12;
  return m;
}
export function physMat(cin: Cinema, o: THREE.MeshPhysicalMaterialParameters & { env?: number } = {}) {
  const { env, ...rest } = o;
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.4, metalness: 0, ...rest });
  m.envMap = cin.envMap;
  m.envMapIntensity = env ?? 0.2;
  return m;
}

let brushTex: { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } | null = null;
/** a brushed-metal grain (colour mottle + roughness streaks), shared by brass and gold */
function brush() {
  if (brushTex) return brushTex;
  const S = 256;
  const [mc, m] = canvas(S, S);
  const [rc, r] = canvas(S, S);
  const mi = m.createImageData(S, S);
  const ri = r.createImageData(S, S);
  const h = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      const streak = h(0, y) * 0.6 + h(1, (y >> 2) + 7) * 0.4;
      const mot = 0.5 + 0.5 * Math.sin(x * 0.05 + y * 0.03) * Math.cos(y * 0.041 - x * 0.02);
      const k = 0.86 + 0.1 * mot + 0.05 * streak;
      mi.data[i] = 255 * k;
      mi.data[i + 1] = 245 * k;
      mi.data[i + 2] = 225 * k;
      mi.data[i + 3] = 255;
      const rv = 0.55 + 0.35 * streak + 0.1 * mot;
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = Math.min(255, rv * 255);
      ri.data[i + 3] = 255;
    }
  m.putImageData(mi, 0, 0);
  r.putImageData(ri, 0, 0);
  brushTex = { map: texture(mc, true, true), rough: texture(rc, false, true) };
  return brushTex;
}

export function showMats(cin: Cinema): ShowMats {
  const hit = cache.get(cin);
  if (hit) return hit;
  const b = brush();
  const M: ShowMats = {
    brass: stdMat(cin, { color: QZ.brass, map: b.map, roughnessMap: b.rough, metalness: 1, roughness: 0.38, env: 0.5 }),
    gold: physMat(cin, { color: '#E9B949', map: b.map, roughnessMap: b.rough, metalness: 1, roughness: 0.22, env: 0.9, clearcoat: 0.3, clearcoatRoughness: 0.2 }),
    chrome: stdMat(cin, { color: '#D8DCE0', metalness: 1, roughness: 0.12, env: 0.9 }),
    black: stdMat(cin, { color: '#0B0B0D', roughness: 0.45, env: 0.25 }),
    walnut: stdMat(cin, { color: '#3B2416', roughness: 0.35, env: 0.25 }),
    turquoise: physMat(cin, { color: QZ.turquoise, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, env: 0.45 }),
    cream: stdMat(cin, { color: QZ.cream, roughness: 0.6, env: 0.15 }),
    beige: stdMat(cin, { color: '#CFC4A6', roughness: 0.55, env: 0.15 }),
    glass: physMat(cin, { color: '#FFFFFF', roughness: 0.05, transparent: true, opacity: 0.18, env: 1.2, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide }),
  };
  cache.set(cin, M);
  return M;
}

/** a rounded rectangle path centred on 0 (THREE.Shape) */
export function roundRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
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

/** canvas helper: a rounded-rect path in canvas px */
export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export interface CardOpts {
  /** size (world units) */
  w: number;
  h: number;
  /** canvas px per world unit (default 1600) */
  px?: number;
  paint: (c: CanvasRenderingContext2D, W: number, H: number) => void;
  /** slab depth (default 1.5% of the short side) and edge material */
  depth?: number;
  edge?: THREE.Material;
  /** corner radius as a fraction of the short side (default 0.06) */
  round?: number;
  /** face roughness / metalness (paper 0.8/0; a printed brass plate ~0.35/0.6) */
  rough?: number;
  metal?: number;
  /** how much the face lights itself (0 = printed, lit only by the scene; ~0.5 = a light box) */
  emissive?: number;
  env?: number;
  /** alpha cut-out from the painted canvas (ragged clippings) */
  alpha?: boolean;
}

export interface CardPose {
  pos?: THREE.Vector3Like;
  quat?: THREE.Quaternion;
  yaw?: number;
  pitch?: number;
  roll?: number;
  scale?: number;
  /** 0 hides */
  show?: number;
  /** face self-light override */
  emissive?: number;
}

export class Card {
  readonly group = new THREE.Group();
  readonly face: THREE.Mesh;
  readonly cv: HTMLCanvasElement;
  readonly c: CanvasRenderingContext2D;
  readonly tex: THREE.CanvasTexture;
  readonly mat: THREE.MeshStandardMaterial;
  private o: CardOpts;
  constructor(cin: Cinema, o: CardOpts) {
    this.o = o;
    const px = o.px ?? 1600;
    const W = Math.max(64, Math.round(o.w * px));
    const H = Math.max(64, Math.round(o.h * px));
    [this.cv, this.c] = canvas(W, H);
    o.paint(this.c, W, H);
    this.tex = texture(this.cv, true);
    const short = Math.min(o.w, o.h);
    const r = (o.round ?? 0.06) * short;
    const depth = o.depth ?? short * 0.015;
    this.mat = stdMat(cin, {
      map: this.tex,
      roughness: o.rough ?? 0.78,
      metalness: o.metal ?? 0,
      emissive: new THREE.Color(1, 1, 1),
      emissiveMap: this.tex,
      emissiveIntensity: o.emissive ?? 0,
      env: o.env ?? 0.1,
      transparent: !!o.alpha,
      alphaTest: o.alpha ? 0.5 : 0,
      side: THREE.FrontSide,
    });
    const shape = roundRect(o.w, o.h, r);
    const fg = new THREE.ShapeGeometry(shape, 6);
    const uv = fg.attributes.uv as THREE.BufferAttribute;
    const p = fg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / o.w + 0.5, p.getY(i) / o.h + 0.5);
    this.face = new THREE.Mesh(fg, this.mat);
    this.face.position.z = depth / 2 + 0.0005;
    this.group.add(this.face);
    if (!o.alpha && depth > 0) {
      const sg = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 });
      sg.translate(0, 0, -depth / 2);
      const slab = new THREE.Mesh(sg, o.edge ?? stdMat(cin, { color: '#2A2420', roughness: 0.6 }));
      this.group.add(slab);
      // the back is plain card
      const back = new THREE.Mesh(fg, stdMat(cin, { color: '#BFB49A', roughness: 0.85 }));
      back.rotation.y = Math.PI;
      back.position.z = -depth / 2 - 0.0005;
      this.group.add(back);
    } else if (o.alpha) {
      const back = new THREE.Mesh(fg, this.mat.clone());
      (back.material as THREE.MeshStandardMaterial).color.set('#9C9282');
      back.rotation.y = Math.PI;
      this.group.add(back);
    }
  }
  repaint() {
    this.c.clearRect(0, 0, this.cv.width, this.cv.height);
    this.o.paint(this.c, this.cv.width, this.cv.height);
    this.tex.needsUpdate = true;
  }
  set(p: CardPose) {
    const g = this.group;
    const show = p.show ?? 1;
    g.visible = show > 0.001;
    if (!g.visible) return;
    if (p.pos) g.position.set(p.pos.x, p.pos.y, p.pos.z);
    if (p.quat) g.quaternion.copy(p.quat);
    else g.rotation.set(p.pitch ?? 0, p.yaw ?? 0, p.roll ?? 0, 'YXZ');
    g.scale.setScalar((p.scale ?? 1) * (show < 1 ? 0.6 + 0.4 * show : 1));
    if (p.emissive !== undefined) this.mat.emissiveIntensity = p.emissive;
  }
}

/** a quaternion that turns local +z toward `to` from `from` (cards facing the camera), keeping +y up */
export function faceQuat(from: THREE.Vector3, to: THREE.Vector3, roll = 0) {
  const m = new THREE.Matrix4().lookAt(to, from, new THREE.Vector3(0, 1, 0));
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
  return q;
}
