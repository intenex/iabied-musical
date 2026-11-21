import * as THREE from 'three';
import { boneFrames, restPose, ANATOMY, NBONES, boneOf, type HandPose } from './ay-hand.ts';
import { BIND_POSE } from './hand-real.ts';
import { BONES, J, FACE, shoulderX, specFor, PIECES, SCULPT_KEY, MOUTH_SHAPES, pieceVariant, type Role, type MouthName, type GeoData, type Spec, type Detail } from './al-people-sculpt.ts';
import { peopleMaterial, plainMaterial, PEOPLE_CLOTH, type RegionLook, type Medium } from './al-people-mat.ts';
import { sourceHash, cacheFile, decodeGeo, CACHE_DIR } from './al-people-cache.ts';
import { specFor as specFor2, PIECES as PIECES2, pieceVariant as pieceVariant2 } from './al-people-sculpt2.ts';
import srcSculpt from './al-people-sculpt.ts?raw';
import srcSculpt2 from './al-people-sculpt2.ts?raw';
import srcMesh from './qz-puppets-mesh.ts?raw';
import srcPieces from './pieces-sculpt.ts?raw';

export type { Role, MouthName, Detail } from './al-people-sculpt.ts';
export { specFor, MOUTH_SHAPES } from './al-people-sculpt.ts';

/**
 * THE PEOPLE'S PARTS (internal to heroes/al-people.ts, builder C, No. 16): the rig (bones in metres), the
 * cast's wardrobe in both modes, the sculpted pieces (meshed once per page in Web Workers and shared), the
 * replacement mouths, the anatomical hands, and the props (boater, megaphone, hats, flash pan …).
 * al-people.ts poses what this file builds.
 *
 * ── Frame ────────────────────────────────────────────────────────────────
 *   Metres; feet at y = 0, facing +Z, +X = the figure's own LEFT. Built for a standard man (1.78 m to the
 *   crown) and scaled by the role's stature (STATURE).
 *
 * ── Two modes, one wardrobe ──────────────────────────────────────────────
 *   Every surface has a `live` colour (sRGB, the burning theatre in colour) and a `film` silver tone (0..1,
 *   authored for an ORTHOCHROMATIC print: reds and lips go dark, blues pale, skin a powdered grey, as 1920s
 *   stock saw them). Film materials carry no hue at all: A's film stock tints the print. Edit WARDROBE and
 *   LOOKS below.
 */

export type Mode = 'film' | 'live';
export type V3 = [number, number, number];
export const ROLES: Role[] = ['crooner', 'barber', 'midgley', 'photographer', 'millionaire', 'friend', 'lady', 'sailor', 'groom', 'bride', 'technician', 'official'];

// ====================================================================== the rig (standard man)
/** chest-local and head-local constants the poser uses (see al-people-sculpt.ts J and FACE) */
export const RIG = {
  hips: J.hips,
  spine: J.spine - J.hips,
  chest: J.chest - J.spine,
  neck: J.neck - J.chest,
  head: J.head - J.neck,
  /** the left shoulder, chest-local (x depends on girth: see shoulderX) */
  shoulder: [J.shoulder[0], J.shoulder[1] - J.chest, J.shoulder[2]] as V3,
  upper: J.upper,
  fore: J.fore,
  hip: [J.hip[0], J.hip[1] - J.hips, J.hip[2]] as V3,
  thigh: J.thigh,
  shin: J.shin,
  /** the face (head-local): the mouth's front, the left eye's centre, where a hat sits */
  mouth: [0, FACE.my, FACE.mz] as V3,
  eye: FACE.eye,
  hatSeat: [0, 0.172, -0.006] as V3,
  crown: 1.78,
};

/** stature (m to the crown) per role and variant */
export const STATURE: Record<Role, number[]> = {
  crooner: [1.78],
  barber: [1.7, 1.83, 1.68, 1.75],
  midgley: [1.8],
  photographer: [1.74, 1.7, 1.77],
  millionaire: [1.79],
  friend: [1.76],
  lady: [1.64],
  sailor: [1.75, 1.72, 1.8],
  groom: [1.78],
  bride: [1.63],
  technician: [1.76],
  official: [1.8],
};

// ====================================================================== the wardrobe (both modes)
const L = (live: number, film: number, rough: number, medium: Medium, o: Partial<RegionLook> = {}): RegionLook => ({ live, film, rough, medium, ...o });
/** every surface the people wear: live colour (sRGB), film silver tone (0..1), roughness, medium */
export const WARDROBE = {
  skin: L(0xe2b898, 0.62, 0.62, 'skin', { sheen: 0.32, coat: 0.03, cav: 0.38 }),
  skinOld: L(0xd6a888, 0.58, 0.64, 'skin', { sheen: 0.28, coat: 0.02, cav: 0.42 }),
  skinWoman: L(0xecc6aa, 0.68, 0.58, 'skin', { sheen: 0.34, coat: 0.03, cav: 0.32 }),
  // (r2: the men's lips a lighter silver, 0.34 → 0.46: the period's dark lips without a dark ring round the mouth)
  lips: L(0xa8484c, 0.5, 0.38, 'gloss', { coat: 0.3 }),
  lipsWoman: L(0xb0303a, 0.22, 0.3, 'gloss', { coat: 0.5 }),
  // (sweep 9) film: the mouth's inside a deep brown-grey, not black (0.04 read as a black slot, a moustache switching on and off)
  inner: L(0x3a0e0e, 0.12, 0.8, 'gloss'),
  teeth: L(0xf0ead8, 0.86, 0.3, 'gloss', { coat: 0.4 }),
  lash: L(0x1a120e, 0.06, 0.6, 'gloss'),
  sclera: L(0xf0ebe2, 0.74, 0.2, 'gloss', { coat: 1 }),
  // (r2: the light irises a mid silver, 0.62 → 0.36: true to ortho stock, which pales blue eyes, but not blank)
  iris: L(0x4a6688, 0.22, 0.2, 'gloss', { coat: 1 }),
  irisBrown: L(0x4a3020, 0.13, 0.2, 'gloss', { coat: 1 }),
  hairBlack: L(0x120e0b, 0.05, 0.22, 'hair', { coat: 1, sheen: 0.5 }),
  hairBrown: L(0x3e2818, 0.12, 0.32, 'hair', { coat: 0.6, sheen: 0.4 }),
  hairGrey: L(0x9a948a, 0.58, 0.42, 'hair', { coat: 0.3, sheen: 0.3 }),
  /** (sweep 10, lift 3) iron grey: the official's. hairGrey is his skin's own tone on film (0.58), so his combed hair read as a bald dome */
  hairIron: L(0x5c574f, 0.24, 0.4, 'hair', { coat: 0.45, sheen: 0.35 }),
  hairFair: L(0xb89458, 0.42, 0.38, 'hair', { coat: 0.4, sheen: 0.4 }),
  dinner: L(0x0c0c10, 0.07, 0.78, 'wool', { sheen: 0.18 }),
  satin: L(0x060608, 0.05, 0.24, 'satin', { coat: 0.35, sheen: 0.6 }),
  shirt: L(0xf4f1ea, 0.8, 0.48, 'poplin', { sheen: 0.2, cav: 0.4 }),
  tieBlack: L(0x0a0a0c, 0.05, 0.26, 'satin', { coat: 0.4, sheen: 0.7 }),
  tieDark: L(0x2a2438, 0.2, 0.4, 'satin', { sheen: 0.5 }),
  tieStripe: L(0x7a2020, 0.18, 0.4, 'satin', { sheen: 0.5 }),
  tieWhite: L(0xf2f0ea, 0.9, 0.3, 'satin', { sheen: 0.6 }),
  studs: L(0x101010, 0.05, 0.12, 'patent', { coat: 1 }),
  blazer: L(0xf2ece0, 0.9, 0.7, 'stripes', { sheen: 0.3 }),
  flannel: L(0xece6da, 0.86, 0.75, 'wool', { sheen: 0.3 }),
  waistcoat: L(0x3e3a34, 0.32, 0.7, 'tweed', { sheen: 0.25 }),
  trousers: L(0x24221e, 0.16, 0.72, 'wool', { sheen: 0.3 }),
  tweed: L(0x5e5040, 0.36, 0.85, 'tweed'),
  overcoat: L(0x1c1a18, 0.1, 0.78, 'wool', { sheen: 0.3 }),
  fur: L(0x3a2c22, 0.14, 0.95, 'fur'),
  serge: L(0x1a2232, 0.42, 0.8, 'wool'),
  jersey: L(0x1e2638, 0.46, 0.9, 'knit'),
  coatGown: L(0x6a6e80, 0.68, 0.7, 'wool', { sheen: 0.4 }),
  lace: L(0xf4efe4, 0.9, 0.62, 'lace', { sheen: 0.5 }),
  labcoat: L(0xeeeee8, 0.78, 0.66, 'poplin', { cav: 0.45 }),
  suitGrey: L(0x4a4c52, 0.42, 0.72, 'wool', { sheen: 0.25 }),
  suitDark: L(0x26282e, 0.2, 0.7, 'wool', { sheen: 0.3 }),
  patent: L(0x0c0a08, 0.04, 0.12, 'patent', { coat: 1 }),
  boot: L(0x1a1410, 0.08, 0.38, 'patent', { coat: 0.6 }),
  button: L(0x1a1410, 0.08, 0.2, 'patent', { coat: 0.8 }),
  brassBtn: L(0xb08a40, 0.5, 0.3, 'patent', { metal: 1 }),
  glove: L(0xf2eee6, 0.76, 0.6, 'skin', { sheen: 0.3 }),
  // props
  straw: L(0xd8be7c, 0.46, 0.75, 'wool'),
  band: L(0x15151a, 0.06, 0.45, 'satin', { sheen: 0.5 }),
  bandStripe: L(0x8a1c1c, 0.16, 0.45, 'satin', { sheen: 0.5 }),
  silk: L(0x0a0a0a, 0.05, 0.14, 'satin', { coat: 1 }),
  felt: L(0x2a2420, 0.16, 0.85, 'wool', { sheen: 0.3 }),
  feltLight: L(0x7a6e60, 0.5, 0.85, 'wool', { sheen: 0.3 }),
  feather: L(0xece6da, 0.88, 0.8, 'fur', { sheen: 0.6 }),
  megaphone: L(0xe8e0cc, 0.62, 0.45, 'gloss', { coat: 0.5 }),
  megaBand: L(0x7a1a1a, 0.2, 0.45, 'gloss', { coat: 0.5 }),
  wood: L(0x6a4428, 0.3, 0.55, 'wool'),
  metal: L(0x9a9a9a, 0.62, 0.3, 'gloss', { metal: 1 }),
  carnation: L(0xc8202c, 0.22, 0.7, 'gloss'),
  carnationWhite: L(0xf6f2ea, 0.66, 0.7, 'gloss'),
};
export type SurfName = keyof typeof WARDROBE;

/** each role's region palette: body [skin, jacket, trim, shirt, tie, trousers, shoes, extra] and face details */
interface Look {
  body: SurfName[];
  skin: SurfName;
  lips: SurfName;
  iris: SurfName;
  hair: SurfName;
  hands: SurfName;
  hat: 'boater' | 'topHat' | 'bowler' | 'cap' | 'sailorCap' | 'ladyHat' | 'veil' | 'none';
  carnation?: SurfName;
  megaphone?: boolean;
  prop?: 'flash' | 'hanky';
  pleats?: number;
}
export function lookFor(role: Role, variant: number): Look {
  const v = variant;
  const base = (body: SurfName[], o: Partial<Look> = {}): Look => ({ body, skin: 'skin', lips: 'lips', iris: 'irisBrown', hair: 'hairBrown', hands: 'skin', hat: 'none', ...o });
  switch (role) {
    case 'crooner':
      return base(['skin', 'dinner', 'satin', 'shirt', 'tieBlack', 'dinner', 'patent', 'satin'], { hair: 'hairBlack', hat: 'boater', carnation: 'carnationWhite', megaphone: true, pleats: 0.05 });
    case 'barber': {
      const hair: SurfName[] = ['hairBrown', 'hairBlack', 'hairGrey', 'hairFair'];
      const blz = [
        { live2: 0xb02a2a, film2: 0.2 },
        { live2: 0x2a6a3a, film2: 0.36 },
        { live2: 0x2a3e8a, film2: 0.52 },
        { live2: 0xc89a2a, film2: 0.42 },
      ][v % 4];
      const lk = base(['skin', 'blazer', 'blazer', 'shirt', 'tieBlack', 'flannel', 'patent', 'button'], { hair: hair[v % 4], iris: v % 2 ? 'iris' : 'irisBrown', hat: 'boater' });
      (lk as Look & { blazer?: typeof blz }).blazer = blz;
      return lk;
    }
    case 'midgley':
      return base(['skin', 'waistcoat', 'waistcoat', 'shirt', 'tieStripe', 'trousers', 'boot', 'waistcoat'], { hair: 'hairBrown', iris: 'iris' });
    case 'photographer':
      return base(['skin', 'tweed', 'tweed', 'shirt', 'tieDark', 'tweed', 'boot', 'button'], { hat: v === 1 ? 'bowler' : 'cap', prop: 'flash' });
    case 'millionaire':
      return base(['skinOld', 'overcoat', 'overcoat', 'shirt', 'tieWhite', 'dinner', 'patent', 'fur'], { skin: 'skinOld', hair: 'hairGrey', hat: 'topHat', hands: 'glove' });
    case 'friend':
      return base(['skin', 'overcoat', 'overcoat', 'shirt', 'tieBlack', 'dinner', 'patent', 'button'], { hat: 'bowler', prop: 'hanky', iris: 'iris' });
    case 'lady':
      return base(['skinWoman', 'coatGown', 'coatGown', 'lace', 'coatGown', 'coatGown', 'patent', 'fur'], { skin: 'skinWoman', lips: 'lipsWoman', hair: 'hairBrown', hat: 'ladyHat', hands: 'glove' });
    case 'sailor':
      return base(['skin', 'jersey', 'jersey', 'shirt', 'tieBlack', 'serge', 'boot', 'brassBtn'], { hat: 'sailorCap', iris: v === 1 ? 'iris' : 'irisBrown' });
    case 'groom':
      return base(['skin', 'suitDark', 'suitDark', 'shirt', 'tieDark', 'suitDark', 'patent', 'button'], { carnation: 'carnationWhite' });
    case 'bride':
      return base(['skinWoman', 'lace', 'lace', 'lace', 'lace', 'lace', 'patent', 'lace'], { skin: 'skinWoman', lips: 'lipsWoman', hair: 'hairFair', hat: 'veil', iris: 'iris' });
    case 'technician':
      return base(['skin', 'labcoat', 'labcoat', 'shirt', 'tieDark', 'suitGrey', 'boot', 'button'], { hat: 'cap' });
    case 'official':
      return base(['skinOld', 'suitDark', 'suitDark', 'shirt', 'tieDark', 'suitDark', 'patent', 'button'], { skin: 'skinOld', hair: PEOPLE_FACES.officialHair });
  }
}

// ====================================================================== meshing: a worker pool, a page-wide cache
/**
 * (sweep 8) THE SECOND SCULPT. No. 16's cast is sculpted in al-people-sculpt2.ts (real shoulders, a tailored jacket,
 * sleeves that bend, a rebuilt face); al-people-sculpt.ts stays as it was for No. 18, whose heads come from it. No. 16's
 * sections import './people-gen.ts', which sets gen 2 for the page before any figure is built; every other page stays
 * on gen 1. The poser, the rig and the constants (J, FACE, MOUTH_SHAPES) are the same in both.
 */
export const PEOPLE_SCULPT = { gen: 1 as 1 | 2 };
interface Job {
  gen: 1 | 2;
  role: Role | 'hand';
  variant: number;
  piece: string;
  detail: Detail;
  resolve: (d: GeoData) => void;
  reject: (e: unknown) => void;
}
const queue: Job[] = [];
const idle: Worker[] = [];
let alive = 0;
let nextId = 1;
let workersBroken = false;
const pending = new Map<number, Job>();
let reapTimer: ReturnType<typeof setTimeout> | null = null;
const poolSize = () => Math.max(2, Math.min(8, (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4) - 2));

function spawn(): Worker | null {
  if (workersBroken || typeof Worker === 'undefined') return null;
  try {
    const w = new Worker(new URL('./al-people-worker.ts', import.meta.url), { type: 'module' });
    alive++;
    w.onmessage = (e: MessageEvent<{ id: number; data?: GeoData; error?: string }>) => {
      const jb = pending.get(e.data.id);
      pending.delete(e.data.id);
      if (jb) {
        if (e.data.data) jb.resolve(e.data.data);
        else jb.reject(new Error(e.data.error));
      }
      idle.push(w);
      pump();
    };
    w.onerror = (e) => {
      console.warn('[al-people] worker failed, meshing on the main thread', e.message);
      workersBroken = true;
      for (const [id, jb] of pending) {
        pending.delete(id);
        queue.unshift(jb);
      }
      pump();
    };
    return w;
  } catch {
    workersBroken = true;
    return null;
  }
}
async function runLocal(jb: Job) {
  try {
    if (jb.role === 'hand') {
      const ay = await import('./ay-hand.ts');
      const P = ay.restPose();
      const g = ay.buildHandGeometry(P, ay.handField(P), { cell: Number(jb.piece) });
      const attrs: GeoData['attrs'] = {};
      for (const k of ['position', 'normal', 'skinIndex', 'skinWeight', 'aAO']) attrs[k === 'aAO' ? 'ao' : k] = { array: g.getAttribute(k).array as Float32Array, itemSize: g.getAttribute(k).itemSize };
      jb.resolve({ attrs, index: g.getIndex()!.array as Uint32Array, ms: 0 });
    } else {
      const { buildPiece } = jb.gen === 2 ? await import('./al-people-sculpt2.ts') : await import('./al-people-sculpt.ts');
      jb.resolve(buildPiece(jb.role, jb.variant, jb.piece, jb.detail));
    }
  } catch (e) {
    jb.reject(e);
  }
}
function pump() {
  while (queue.length) {
    if (workersBroken) {
      void runLocal(queue.shift()!);
      continue;
    }
    let w = idle.pop();
    if (!w && alive < poolSize()) w = spawn() ?? undefined;
    if (!w) {
      if (workersBroken) continue;
      break;
    }
    const jb = queue.shift()!;
    const id = nextId++;
    pending.set(id, jb);
    w.postMessage({ id, gen: jb.gen, role: jb.role, variant: jb.variant, piece: jb.piece, detail: jb.detail });
  }
  if (!queue.length && !pending.size) {
    if (reapTimer) clearTimeout(reapTimer);
    reapTimer = setTimeout(() => {
      if (queue.length || pending.size) return;
      for (const w of idle) w.terminate();
      alive -= idle.length;
      idle.length = 0;
    }, 3000);
  }
}
const COST: Record<string, number> = { body: 10, head: 9, arms: 5, hair: 6, hand: 4 };
const cost = (piece: string) => COST[piece] ?? (piece.startsWith('mouth:') ? 3 : 1);
function job(role: Role | 'hand', variant: number, piece: string, detail: Detail = 'crowd', gen: 1 | 2 = 1) {
  return new Promise<GeoData>((resolve, reject) => {
    queue.push({ gen, role, variant, piece, detail, resolve, reject });
    queue.sort((a, b) => cost(b.piece) - cost(a.piece));
    queueMicrotask(pump);
  });
}
function toGeometry(d: GeoData) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(d.attrs)) g.setAttribute(name, new THREE.BufferAttribute(a.array, a.itemSize));
  g.setIndex(new THREE.BufferAttribute(d.index, 1));
  g.computeBoundingSphere();
  return g;
}
interface PageCache {
  piece: Map<string, Promise<THREE.BufferGeometry>>;
  hand?: Promise<THREE.BufferGeometry>;
}
const PAGE: PageCache = ((globalThis as unknown as { __alPeople2?: PageCache }).__alPeople2 ??= { piece: new Map() });
/** (sweep 10) whether a figure's face (head, mouths, hair, brows, lids) takes shadows when a film has shadow maps on. A
 *  film sets it before it builds its people (No. 16: songs/alarm/shadows.ts); true = as ever */
export const PEOPLE_SHADOWS = { face: true };
/** (sweep 10, lift 3) the official's hair: a film sets it before it builds its people (No. 16: songs/alarm/shadows.ts > alShadows; 'hairGrey' = as ever) */
export const PEOPLE_FACES: { officialHair: SurfName } = { officialHair: 'hairGrey' };
/** one sculpted piece (meshed once per page; shared by every figure that uses it) */
const HASH = sourceHash([srcSculpt, srcMesh, srcPieces]);
const HASH2 = sourceHash([srcSculpt2, srcMesh, srcPieces]);
/** the baked file for a piece (tools/people/bake.ts, gen 2: tools/people/bake2.ts), or null when it isn't there */
async function baked(name: string, gen: 1 | 2 = 1): Promise<GeoData | null> {
  try {
    const r = await fetch(`/${CACHE_DIR}/${gen === 2 ? HASH2 : HASH}/${name}`);
    if (!r.ok || !(r.headers.get('content-type') ?? '').match(/octet|binary|bin/)) return null;
    return decodeGeo(await r.arrayBuffer());
  } catch {
    return null;
  }
}
function pieceGeometry(role: Role, variant: number, piece: string, detail: Detail, gen: 1 | 2) {
  const pv = (gen === 2 ? pieceVariant2 : pieceVariant)(role, variant, piece);
  const key = `${gen}|${role}|${pv}|${piece}|${detail}|${SCULPT_KEY}`;
  let p = PAGE.piece.get(key);
  if (!p) {
    p = baked(cacheFile(role, pv, piece, detail), gen).then((d) => (d ? toGeometry(d) : job(role, pv, piece, detail, gen).then(toGeometry)));
    PAGE.piece.set(key, p);
  }
  return p;
}
/** every sculpted piece of a role's figure */
export async function figureGeometry(role: Role, variant: number, detail: Detail = 'crowd') {
  const t0 = performance.now();
  const gen = PEOPLE_SCULPT.gen;
  const names = gen === 2 ? PIECES2(specFor2(role, variant)) : PIECES(specFor(role, variant));
  const geos = await Promise.all(names.map((n) => pieceGeometry(role, variant, n, detail, gen)));
  const out: Record<string, THREE.BufferGeometry> = {};
  names.forEach((n, i) => (out[n] = geos[i]));
  const nv = geos.reduce((a, g) => a + g.getAttribute('position').count, 0);
  console.warn(`[al-people] ${role}/${variant} (${detail}): ${names.length} pieces, ${nv} vertices, ready after ${(performance.now() - t0).toFixed(0)} ms`);
  return out;
}
const HAND_CELL = 0.0011;
export function handGeometry() {
  if (!PAGE.hand) PAGE.hand = baked('hand-real.bin').then((d) => (d ? toGeometry(d) : job('hand', 0, String(HAND_CELL), 'crowd').then(toGeometry)));
  return PAGE.hand;
}
/** start meshing these roles now (call early in setup; figures built later reuse the work) */
export function preloadPeople(roles: [Role, number?, Detail?][]) {
  void handGeometry();
  for (const [r, v, d] of roles) void figureGeometry(r, v ?? 0, d ?? (r === 'crooner' ? 'hero' : 'crowd'));
}

// ====================================================================== hands (No. 02's anatomical hand, skinned)
/** a hand shape: curls index..pinky 0 straight … 1 fist; thumb flex; finger fan; thumb across the palm */
export interface HandShape {
  curl: [number, number, number, number];
  thumb: number;
  spread: number;
  thumbIn: number;
}
export const HAND_SHAPES = {
  relaxed: { curl: [0.22, 0.28, 0.34, 0.4], thumb: 0.2, spread: 0.2, thumbIn: 0.15 },
  open: { curl: [0.05, 0.06, 0.08, 0.1], thumb: 0.05, spread: 0.45, thumbIn: -0.1 },
  flat: { curl: [0.02, 0.02, 0.03, 0.04], thumb: 0.05, spread: 0.12, thumbIn: -0.6 },
  fist: { curl: [0.95, 0.97, 0.98, 1.0], thumb: 0.8, spread: 0.0, thumbIn: 0.9 },
  grip: { curl: [0.78, 0.82, 0.85, 0.88], thumb: 0.55, spread: 0.0, thumbIn: 0.85 },
  point: { curl: [0.0, 0.92, 0.96, 0.98], thumb: 0.6, spread: 0.0, thumbIn: 0.9 },
  pinch: { curl: [0.5, 0.42, 0.5, 0.58], thumb: 0.45, spread: 0.05, thumbIn: 0.75 },
  snap: { curl: [0.25, 0.42, 0.92, 0.95], thumb: 0.5, spread: 0.05, thumbIn: 0.95 },
  /** (mv7) a radio knob's grip (No. 16 v1's ALARM, 44 mm across): the thumb's pad and the index's land on opposite
   *  sides of the knob's rim, the middle beside the index, the ring and little fingers tucked (solved on the rig's
   *  real fingertips; v1.ts V1_GRIP) */
  knob: { curl: [0.65, 0.75, 0.9, 1.0], thumb: 0.6, spread: 0.1, thumbIn: 0.2 },
  /** (sweep 8) "a teeny one": index and thumb nearly meeting; (sweep 9) the other fingers curled loosely into the palm
   *  (fanned up at 0.34-0.22 the hand read as a raised salute, critic 16 #13) */
  teeny: { curl: [0.66, 0.72, 0.8, 0.86], thumb: 0.62, spread: 0.08, thumbIn: 1.0 },
} satisfies Record<string, HandShape>;
export type HandShapeName = keyof typeof HAND_SHAPES;

function ayPose(h: HandShape): HandPose {
  const base = restPose();
  const fan = [0.1, 0.02, -0.06, -0.15];
  base.fingers.forEach((f, i) => {
    const c = h.curl[i];
    f.yaw = fan[i] * (0.4 + h.spread * 1.2) * (1 - c * 0.6);
    f.flex = [0.05 + c * 1.35, 0.08 + c * 1.6, 0.04 + c * 1.05];
  });
  const ti = h.thumbIn;
  // (a tucked thumb, sweep 8: from thumbIn 0.3 up it folds in over the fingers, pad toward the palm; it stuck out past the fist)
  const tuck = Math.min(1, Math.max(0, (ti - 0.3) / 0.4));
  const tk = tuck * tuck * (3 - 2 * tuck);
  base.thumb = { flex0: 0.05 + ti * 0.55, swing: ti * 0.45 + tk * (-ti * 0.95), roll: ti * 0.35 + tk * (-0.3 - ti * 0.95), flex: [0.1 + h.thumb * 0.55, 0.1 + h.thumb * 0.75] };
  return base;
}

export interface HandRig {
  /** my hand frame: the wrist at the origin, fingers −Y, palm +Z, thumb +X (left) / −X (right) */
  root: THREE.Object3D;
  set(h: HandShape, wrist?: THREE.Quaternion): void;
  /** a point on a hand bone (bone-local metres), world */
  pt(bone: number, x: number, y: number, z: number, out?: THREE.Vector3): THREE.Vector3;
  spheres(side: 'L' | 'R'): { c: THREE.Vector3; r: number; name: string }[];
}
const S_Z = new THREE.Matrix4().makeScale(1, 1, -1);
/** after No. 09's buildHandRig: ay-hand's frame (fingers +X, back +Y, thumb −Z: a right hand) → ours */
function buildHandRig(geo: THREE.BufferGeometry, mat: THREE.Material, side: 'L' | 'R'): HandRig {
  const mirror = side === 'L';
  const root = new THREE.Object3D();
  const inner = new THREE.Group();
  // No. 09's frame (fingers −Y, back +X on the left hand / −X on the right, thumb +Z) …
  const M = new THREE.Matrix4();
  if (mirror) M.makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1));
  else M.makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1));
  inner.quaternion.setFromRotationMatrix(M);
  // … turned a quarter about Y to ours (palm +Z)
  const turn = new THREE.Object3D();
  turn.rotation.y = mirror ? Math.PI / 2 : -Math.PI / 2;
  turn.add(inner);
  root.add(turn);
  const g = mirror ? mirrorGeoZ(geo) : geo;
  const bones = Array.from({ length: NBONES }, () => {
    const b = new THREE.Bone();
    b.matrixAutoUpdate = false;
    inner.add(b);
    return b;
  });
  const fix = (m: THREE.Matrix4) => (mirror ? S_Z.clone().multiply(m).multiply(S_Z) : m.clone());
  const bind = boneFrames(BIND_POSE());
  bones.forEach((b, i) => b.matrix.copy(fix(bind[i])));
  const mesh = new THREE.SkinnedMesh(g, mat);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  inner.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld);
  const C = new THREE.Quaternion().copy(turn.quaternion).multiply(inner.quaternion);
  const tmp = new THREE.Vector3();
  const rig: HandRig = {
    root,
    set(h, wrist) {
      const F = boneFrames(ayPose(h));
      bones.forEach((b, i) => {
        b.matrix.copy(fix(F[i]));
        b.matrixWorldNeedsUpdate = true;
      });
      // the forearm stub (bone 0) stays along the forearm whatever the wrist does
      if (wrist) {
        const Rq = C.clone().invert().multiply(wrist.clone().invert()).multiply(C);
        bones[0].matrix.premultiply(new THREE.Matrix4().makeRotationFromQuaternion(Rq));
      }
    },
    pt(b, x, y, z, out = new THREE.Vector3()) {
      return out.set(x, y, mirror ? -z : z).applyMatrix4(bones[b].matrixWorld);
    },
    spheres(sd) {
      const out: { c: THREE.Vector3; r: number; name: string }[] = [];
      const ws = root.getWorldScale(tmp).x;
      for (let d = 0; d < 5; d++) {
        const D = ANATOMY.digits[d];
        for (let k = 0; k < 3; k++) {
          const b = boneOf(d, k);
          for (const u of [0.3, 0.75]) out.push({ c: rig.pt(b, D.len[k] * u, 0, 0), r: D.r[k] * 0.85 * ws, name: `${sd}.${['index', 'middle', 'ring', 'pinky', 'thumb'][d]}.${k}` });
        }
      }
      for (const [x, z] of [
        [0.04, -0.01],
        [0.065, 0.01],
      ])
        out.push({ c: rig.pt(1, x, 0, z), r: 0.016 * ws, name: `${sd}.palm` });
      return out;
    },
  };
  return rig;
}
function mirrorGeoZ(g0: THREE.BufferGeometry) {
  const g = g0.clone();
  for (const name of ['position', 'normal']) {
    const a = g.getAttribute(name);
    for (let i = 0; i < a.count; i++) a.setZ(i, -a.getZ(i));
  }
  const idx = g.getIndex()!;
  for (let i = 0; i < idx.count; i += 3) {
    const b = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, b);
  }
  g.computeBoundingSphere();
  return g;
}

// ====================================================================== props (lathes; a few textures)
function strawTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c8c0ac';
  g.fillRect(0, 0, 64, 512);
  // concentric plaits of straw: each band a herringbone of little diagonal strokes
  for (let b = 0; b < 64; b++) {
    const y = b * 8;
    g.fillStyle = b % 2 ? '#d6cfbc' : '#bab29c';
    g.fillRect(0, y, 64, 8);
    g.strokeStyle = 'rgba(70,60,40,0.35)';
    g.lineWidth = 1;
    for (let x = 0; x < 64; x += 4) {
      g.beginPath();
      g.moveTo(x, y + (b % 2 ? 0 : 8));
      g.lineTo(x + 4, y + 4);
      g.lineTo(x, y + (b % 2 ? 8 : 0));
      g.stroke();
    }
    g.fillStyle = 'rgba(40,30,20,0.4)';
    g.fillRect(0, y + 7, 64, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(12, 1);
  t.anisotropy = 8;
  return t;
}
let STRAW: THREE.Texture | null = null;

const W = (n: SurfName, mode: Mode, env?: THREE.Texture, extra: THREE.MeshPhysicalMaterialParameters = {}) => plainMaterial(WARDROBE[n], mode, env, extra);

function latheGeo(profile: [number, number][], depth = 1, seg = 40) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y)),
    seg,
  );
  g.scale(1, 1, depth);
  g.computeVertexNormals();
  return g;
}
function mesh(g: THREE.BufferGeometry, m: THREE.Material, at?: V3, rot?: V3) {
  const o = new THREE.Mesh(g, m);
  if (at) o.position.set(...at);
  if (rot) o.rotation.set(...rot);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}

/** hats' front-to-back stretch: a head with its hair is an oval about 0.17 × 0.20 m at the brow, so a crown
 *  must be too (or the forehead and the back of the hair come through it) */
export const HAT_DEPTH = 1.14;
/** the boater: a flat crown, a stiff brim, a ribbon band; origin at the seat */
function boater(mode: Mode, env?: THREE.Texture, stripe = false) {
  STRAW ??= strawTexture();
  const g = new THREE.Group();
  const straw = W('straw', mode, env, { map: STRAW, color: mode === 'film' ? 0xffffff : 0xffe8b0 });
  // (sweep 8, gen 2) straw's a mid tone on the print: at 0.95 under the back light his hat burned out into glowing bands
  if (mode === 'film') straw.color.setScalar(PEOPLE_SCULPT.gen === 2 ? 0.42 : 0.95);
  // (sweep 8, gen 2) a real boater's brim, about 5.5 cm all round (r1's 8 cm made a sombrero of it in his close-ups)
  const b = PEOPLE_SCULPT.gen === 2 ? 0.148 : 0.168;
  g.add(mesh(latheGeo([[0.0, 0.074], [0.084, 0.074], [0.09, 0.07], [0.093, 0.004], [b, 0.002], [b + 0.003, -0.004], [b - 0.003, -0.007], [0.092, -0.003], [0.087, 0.064], [0.0, 0.066]], HAT_DEPTH, 48), straw));
  g.add(mesh(latheGeo([[0.0938, 0.003], [0.095, 0.034], [0.0935, 0.035]], HAT_DEPTH, 48), W(stripe ? 'bandStripe' : 'band', mode, env)));
  return g;
}
function topHat(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  g.add(mesh(latheGeo([[0.0, 0.17], [0.09, 0.17], [0.094, 0.162], [0.086, 0.02], [0.09, 0.0], [0.142, 0.006], [0.15, 0.02], [0.153, 0.014], [0.138, -0.006], [0.088, -0.004], [0.082, 0.16], [0.0, 0.165]], HAT_DEPTH, 48), W('silk', mode, env)));
  g.add(mesh(latheGeo([[0.0915, 0.008], [0.091, 0.04], [0.09, 0.041]], HAT_DEPTH, 48), W('band', mode, env)));
  return g;
}
function bowler(mode: Mode, env?: THREE.Texture) {
  const prof: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const a = (Math.PI / 2) * (i / 12);
    prof.push([Math.sin(a) * 0.096, 0.005 + Math.cos(a) * 0.103]);
  }
  prof.push([0.13, 0.0], [0.138, 0.014], [0.132, -0.004], [0.094, -0.004], [0.0, 0.08]);
  const g = new THREE.Group();
  g.add(mesh(latheGeo(prof, HAT_DEPTH * 0.98, 40), W('felt', mode, env)));
  g.add(mesh(latheGeo([[0.0965, 0.004], [0.0965, 0.026], [0.095, 0.027]], HAT_DEPTH * 0.98, 40), W('band', mode, env)));
  return g;
}
function flatCap(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const tw = W('tweed', mode, env);
  const c = new THREE.SphereGeometry(1, 32, 16);
  c.scale(0.105, 0.048, 0.118);
  g.add(mesh(c, tw, [0, 0.012, 0.016]));
  const peak = new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  peak.scale(0.085, 0.012, 0.065);
  g.add(mesh(peak, tw, [0, -0.012, 0.1], [0.12, 0, 0]));
  return g;
}
function sailorCap(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  g.add(mesh(latheGeo([[0.0, 0.05], [0.112, 0.056], [0.116, 0.046], [0.094, 0.0], [0.092, -0.01], [0.0, 0.0]], HAT_DEPTH * 0.98, 40), W('serge', mode, env)));
  const peak = new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  peak.scale(0.08, 0.01, 0.055);
  g.add(mesh(peak, W('silk', mode, env), [0, -0.01, 0.094], [0.2, 0, 0]));
  return g;
}
function ladyHat(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  g.add(mesh(latheGeo([[0.0, 0.09], [0.08, 0.085], [0.095, 0.03], [0.24, 0.0], [0.25, -0.014], [0.235, -0.01], [0.095, 0.0], [0.0, 0.04]], HAT_DEPTH * 0.96, 56), W('feltLight', mode, env)));
  g.add(mesh(latheGeo([[0.098, 0.004], [0.094, 0.035], [0.092, 0.036]], 0.92, 48), W('band', mode, env)));
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.05, 0.07, -0.02), new THREE.Vector3(0.14, 0.13, -0.06), new THREE.Vector3(0.24, 0.12, -0.12), new THREE.Vector3(0.29, 0.05, -0.16)]);
  g.add(mesh(new THREE.TubeGeometry(curve, 32, 0.022, 10), W('feather', mode, env)));
  return g;
}
function veil(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  g.add(mesh(latheGeo([[0.0, 0.02], [0.07, 0.015], [0.1, -0.05], [0.13, -0.2], [0.17, -0.44]], 0.8, 40).translate(0, 0, -0.035), W('lace', mode, env, { transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false })));
  g.add(mesh(new THREE.TorusGeometry(0.084, 0.011, 10, 32).rotateX(Math.PI / 2), W('feather', mode, env), [0, 0.01, 0]));
  return g;
}
/** the cheerleader's megaphone: mouthpiece at the origin, +Z out of the bell; a wooden handle underneath */
export const MEGA = { length: 0.36, bell: 0.085, grip: new THREE.Vector3(0, -0.078, 0.13) };
function megaphone(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const L0 = MEGA.length;
  const shell = W('megaphone', mode, env, { side: THREE.DoubleSide });
  const prof: [number, number][] = [[0.019, -0.004], [0.022, 0.0], [0.024, 0.006], [0.027, 0.03]];
  for (let i = 1; i <= 14; i++) {
    const u = i / 14;
    prof.push([0.027 + (MEGA.bell - 0.027) * Math.pow(u, 1.15), 0.03 + (L0 - 0.03) * u]);
  }
  prof.push([MEGA.bell + 0.006, L0 + 0.004], [MEGA.bell + 0.004, L0 + 0.009], [MEGA.bell - 0.001, L0 + 0.006]);
  const geo = latheGeo(prof, 1, 48);
  geo.rotateX(Math.PI / 2);
  g.add(mesh(geo, shell));
  // a painted band near the bell and a thin one by the mouthpiece
  for (const [a, b] of [
    [L0 - 0.075, L0 - 0.035],
    [0.05, 0.062],
  ]) {
    const ra = 0.027 + (MEGA.bell - 0.027) * Math.pow((a - 0.03) / (L0 - 0.03), 1.15) + 0.0012;
    const rb = 0.027 + (MEGA.bell - 0.027) * Math.pow((b - 0.03) / (L0 - 0.03), 1.15) + 0.0012;
    const band = latheGeo([[ra, a], [rb, b]], 1, 48);
    band.rotateX(Math.PI / 2);
    g.add(mesh(band, W('megaBand', mode, env, { side: THREE.DoubleSide })));
  }
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.03, 0.07), new THREE.Vector3(0, -0.074, 0.095), new THREE.Vector3(0, -0.082, 0.15), new THREE.Vector3(0, -0.055, 0.19)]);
  g.add(mesh(new THREE.TubeGeometry(curve, 20, 0.0095, 10), W('wood', mode, env)));
  return g;
}
/** the photographer's flash lamp (right hand): a handle standing up through the fist along the hand's x (its thumb
 *  end is local −x on the right hand) and the powder trough across its top, over the thumb (FLASH_PAN, hand units) */
export const FLASH_PAN = { grip: [-0.004, -0.078, 0.03] as const, below: 0.05, above: 0.17, trough: [0.22, 0.05] as const };
function flashPan(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const met = W('metal', mode, env);
  const F = FLASH_PAN;
  const [gx, gy, gz] = F.grip;
  const len = F.below + F.above;
  g.add(mesh(new THREE.CylinderGeometry(0.009, 0.009, len, 10), met, [gx + (F.below - F.above) / 2, gy, gz], [0, 0, Math.PI / 2]));
  // the trough: long across the body (hand z), shallow, its open side up (−x)
  g.add(mesh(new THREE.BoxGeometry(0.014, F.trough[1], F.trough[0]), met, [gx - F.above - 0.007, gy, gz]));
  g.add(mesh(new THREE.BoxGeometry(0.01, F.trough[1] - 0.01, F.trough[0] - 0.01), W('band', mode, env), [gx - F.above - 0.015, gy, gz]));
  return g;
}
function hanky(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(0.16, 0.2, 8, 8);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getY(i) * 30 + p.getX(i) * 12) * 0.01);
  geo.computeVertexNormals();
  geo.translate(0, -0.1, 0);
  g.add(mesh(geo, W('shirt', mode, env, { side: THREE.DoubleSide })));
  return g;
}
/** a carnation: a frilly ball of petals and a green-black calyx, pinned to the left lapel */
function carnation(surf: SurfName, mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const m = W(surf, mode, env, { side: THREE.DoubleSide });
  for (let i = 0; i < 22; i++) {
    const a = i * 2.39996;
    const r = 0.004 + 0.009 * Math.sqrt(i / 22);
    const p = new THREE.CircleGeometry(0.0072, 7);
    const pos = p.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k);
      pos.setZ(k, 0.0015 * Math.sin(Math.atan2(y, x) * 7));
    }
    const pm = mesh(p, m, [Math.cos(a) * r, Math.sin(a) * r, 0.012 - r * 0.6], [Math.sin(a) * 0.8, -Math.cos(a) * 0.8, a]);
    g.add(pm);
  }
  return g;
}

// ====================================================================== the parts
export interface FigureParts {
  root: THREE.Group;
  body: THREE.Object3D;
  hips: THREE.Bone;
  spine: THREE.Bone;
  chest: THREE.Bone;
  neck: THREE.Bone;
  head: THREE.Bone;
  shoulder: { L: THREE.Bone; R: THREE.Bone };
  upper: { L: THREE.Bone; R: THREE.Bone };
  fore: { L: THREE.Bone; R: THREE.Bone };
  /** the hand holders (my hand frame: wrist at the origin, fingers −Y, palm +Z) and their rigs */
  hand: { L: THREE.Object3D; R: THREE.Object3D };
  handRig: { L: HandRig; R: HandRig };
  thigh: { L: THREE.Bone; R: THREE.Bone };
  shin: { L: THREE.Bone; R: THREE.Bone };
  skirt: boolean;
  /** show one replacement mouth */
  mouths: Record<MouthName, THREE.Object3D>;
  /** the lids (eye-local holders; rotation.x from LID.open to LID.closed); empty when the eyes are sculpted shut */
  lids: THREE.Object3D[];
  brows: THREE.Object3D[];
  hat?: THREE.Object3D;
  hatGrip?: THREE.Vector3;
  megaphone?: THREE.Object3D;
  megaGrip?: THREE.Vector3;
  propR?: THREE.Object3D;
  k: number;
  girth: number;
  eyesOpen: boolean;
  spec: Spec;
  /** (r3) the hinged jaw's angle (rad, + open), for the JAW_RIG roles */
  jaw?: { value: number };
}
/** the head's scale over life size (everything on the head bone: face, hair, hat, the megaphone at the lips) */
export const HEAD_SCALE = 1.08;
/** lid rotations (rad about the eye's X): open, closed */
export const LID = { open: -0.32, closed: 1.32 };
/** (r3) the roles whose jaw is hinged (al-people-mat.ts › JawSkin; the angle comes from al-people.ts › JAW), and the
 *  skin's weights in head space (m): the hinge (y, z: FACE.hinge, in front of the ear), the lips' parting line, the
 *  band's half-width at the mouth, where it starts widening (|x|) and by how much, the jaw's front ramp (z), and (sweep 9)
 *  the corners' pinch (al-people-mat JawSkin.pinch) */
export const JAW_RIG = { roles: ['crooner'] as Role[], hinge: [FACE.hinge[1], FACE.hinge[2]] as [number, number], lip: FACE.my - 0.0002, band: 0.0015, corner: 0.02, widen: 0.5, front: [0.0, 0.05] as [number, number], pinch: [0.006, 0.021, 0.012] as [number, number, number] };

function bone(name: string, at: V3, parent: THREE.Object3D) {
  const b = new THREE.Bone();
  b.name = name;
  b.position.set(...at);
  parent.add(b);
  return b;
}

/** build a figure (awaits its meshing: once per role and variant per page) */
export async function buildFigure(role: Role, variant: number, mode: Mode, env?: THREE.Texture, detail: Detail = role === 'crooner' ? 'hero' : 'crowd'): Promise<FigureParts> {
  const spec = PEOPLE_SCULPT.gen === 2 ? specFor2(role, variant) : specFor(role, variant);
  const look = lookFor(role, variant);
  const [geo, handGeo] = await Promise.all([figureGeometry(role, variant, detail), handGeometry()]);
  const k = (STATURE[role][variant % STATURE[role].length] ?? 1.78) / RIG.crown;
  const gi = spec.body.girth;

  const root = new THREE.Group();
  root.scale.setScalar(k);
  const body = new THREE.Object3D();
  root.add(body);
  const hips = bone('hips', [0, J.hips, 0], body);
  const spine = bone('spine', [0, J.spine - J.hips, 0], hips);
  const chest = bone('chest', [0, J.chest - J.spine, 0], spine);
  const neck = bone('neck', [0, J.neck - J.chest, 0], chest);
  const head = bone('head', [0, J.head - J.neck, 0], neck);
  // a touch more head than life (period screen figures read better, and the collar sits closer under the chin)
  head.scale.setScalar(HEAD_SCALE);
  const sx = shoulderX(gi);
  const shoulder = { L: bone('shoulderL', [sx, J.shoulder[1] - J.chest, J.shoulder[2]], chest), R: bone('shoulderR', [-sx, J.shoulder[1] - J.chest, J.shoulder[2]], chest) };
  const upper = { L: bone('upperL', [0, 0, 0], shoulder.L), R: bone('upperR', [0, 0, 0], shoulder.R) };
  const fore = { L: bone('foreL', [0, -J.upper, 0], upper.L), R: bone('foreR', [0, -J.upper, 0], upper.R) };
  const hx = J.hip[0] * gi;
  const thigh = { L: bone('thighL', [hx, J.hip[1] - J.hips, 0], hips), R: bone('thighR', [-hx, J.hip[1] - J.hips, 0], hips) };
  const shin = { L: bone('shinL', [0, -J.thigh, 0], thigh.L), R: bone('shinR', [0, -J.thigh, 0], thigh.R) };
  const byName: Record<string, THREE.Bone> = { hips, spine, chest, neck, head, upperL: upper.L, foreL: fore.L, upperR: upper.R, foreR: fore.R, thighL: thigh.L, shinL: shin.L, thighR: thigh.R, shinR: shin.R };
  const skelBones = BONES.map((n) => byName[n]);

  // ---- materials
  const blz = (look as Look & { blazer?: { live2: number; film2: number } }).blazer;
  const bodyRegions: RegionLook[] = look.body.map((n, i) => (blz && (i === 1 || i === 2) ? { ...WARDROBE[n], ...blz } : WARDROBE[n]));
  const bodyMat = peopleMaterial({ regions: bodyRegions, mode, env, pleats: look.pleats ?? 0 });
  // (sweep 10, the cloth) the sleeves' folds live on the arms' piece only (PEOPLE_CLOTH.fold); with the cloth off it is the body's material, as before
  const armsMat = PEOPLE_CLOTH.on ? peopleMaterial({ regions: bodyRegions, mode, env, pleats: look.pleats ?? 0, arms: true }) : bodyMat;
  const skinL = WARDROBE[look.skin];
  const crease: RegionLook = { ...skinL, film: skinL.film * 0.8, live: new THREE.Color().setHex(skinL.live).multiplyScalar(0.78).getHex(), cav: 0.6 };
  const jaw = JAW_RIG.roles.includes(role) ? { value: 0 } : undefined;
  const J_ = JAW_RIG;
  const headMat = peopleMaterial({
    regions: [skinL, WARDROBE[look.lips], WARDROBE.inner, WARDROBE.teeth, WARDROBE.lash, WARDROBE.sclera, WARDROBE[look.iris], crease],
    mode,
    env,
    jaw: jaw ? { angle: jaw, hinge: J_.hinge, lip: J_.lip, band: J_.band, corner: J_.corner, widen: J_.widen, front: J_.front, pinch: J_.pinch } : undefined,
  });
  const hairL = WARDROBE[look.hair];
  const hairMat = peopleMaterial({ regions: [hairL, { ...hairL, medium: 'fur', film: hairL.film * 0.62, live: hairL.live, rough: 0.7, coat: 0.1, cav: 0.7 }], mode, env, part: spec.face.part });
  // (sweep 8) film: the lid a shade under the powder, the period's eye-shadow
  const lidMat = peopleMaterial({ regions: [PEOPLE_SCULPT.gen === 2 ? { ...WARDROBE[look.skin], film: WARDROBE[look.skin].film * 0.72 } : WARDROBE[look.skin], WARDROBE.lash], mode, env });

  // ---- the skinned body and arms
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(skelBones);
  for (const name of ['body', 'arms']) {
    const m = new THREE.SkinnedMesh(geo[name], name === 'arms' ? armsMat : bodyMat);
    m.frustumCulled = false;
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    m.updateMatrixWorld(true);
    m.bind(skeleton, m.matrixWorld);
  }
  // ---- the head, its replacement mouths, the hair, brows, lids (rigid on the head bone)
  const headG = new THREE.Object3D();
  head.add(headG);
  const rigid = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = true;
    o.receiveShadow = PEOPLE_SHADOWS.face;
    return o;
  };
  headG.add(rigid(geo.head, headMat));
  const mouths = {} as Record<MouthName, THREE.Object3D>;
  for (const mn of MOUTH_SHAPES) {
    const o = rigid(geo[`mouth:${mn}`], headMat);
    o.visible = mn === 'm0n';
    headG.add(o);
    mouths[mn] = o;
  }
  if (geo.hair) headG.add(rigid(geo.hair, hairMat));
  const browMat = peopleMaterial({ regions: [{ ...WARDROBE[look.hair], medium: 'fur', coat: 0, rough: 0.8, sheen: 0.2 }], mode, env });
  const brows: THREE.Object3D[] = [];
  for (const s of [1, -1]) {
    const b = rigid(geo.brow, browMat);
    b.position.set(s * FACE.brow[0], FACE.brow[1], FACE.brow[2]);
    b.scale.x = s;
    headG.add(b);
    brows.push(b);
  }
  const lids: THREE.Object3D[] = [];
  if (geo.lid) {
    for (const s of [1, -1]) {
      const holder = new THREE.Object3D();
      holder.position.set(s * FACE.eye[0], FACE.eye[1], FACE.eye[2] + 0.0008);
      const l = rigid(geo.lid, lidMat);
      l.scale.x = s;
      holder.add(l);
      headG.add(holder);
      lids.push(holder);
    }
  }

  // ---- hands
  const handMat = W(look.hands, mode, env);
  const handObj = { L: new THREE.Object3D(), R: new THREE.Object3D() };
  const handRig = { L: buildHandRig(handGeo, handMat, 'L'), R: buildHandRig(handGeo, handMat, 'R') };
  for (const s of ['L', 'R'] as const) {
    handObj[s].position.y = -J.fore;
    fore[s].add(handObj[s]);
    handObj[s].add(handRig[s].root);
    handRig[s].set(HAND_SHAPES.relaxed);
  }

  // ---- props
  let hat: THREE.Object3D | undefined;
  let hatGrip: THREE.Vector3 | undefined;
  switch (look.hat) {
    case 'boater':
      hat = boater(mode, env, role === 'barber');
      hatGrip = new THREE.Vector3(0.105, 0.0, 0.118);
      break;
    case 'topHat':
      hat = topHat(mode, env);
      hatGrip = new THREE.Vector3(0.0, 0.17, 0.0);
      break;
    case 'bowler':
      hat = bowler(mode, env);
      hatGrip = new THREE.Vector3(0.0, 0.108, 0.0);
      break;
    case 'cap':
      hat = flatCap(mode, env);
      hatGrip = new THREE.Vector3(0.0, -0.01, 0.15);
      break;
    case 'sailorCap':
      hat = sailorCap(mode, env);
      hatGrip = new THREE.Vector3(0.0, -0.005, 0.12);
      break;
    case 'ladyHat':
      hat = ladyHat(mode, env);
      hatGrip = new THREE.Vector3(0.2, 0.0, 0.1);
      break;
    case 'veil':
      hat = veil(mode, env);
      break;
  }
  if (hat) {
    hat.position.set(...RIG.hatSeat);
    head.add(hat);
  }
  let mega: THREE.Object3D | undefined;
  if (look.megaphone) {
    mega = megaphone(mode, env);
    handObj.R.add(mega);
  }
  let propR: THREE.Object3D | undefined;
  if (look.prop === 'flash') propR = flashPan(mode, env);
  if (look.prop === 'hanky') propR = hanky(mode, env);
  if (propR) handObj.R.add(propR);
  if (look.carnation) {
    const c = carnation(look.carnation, mode, env);
    // (sweep 8, gen 2) on the lapel of the second sculpt's fuller chest; a mid tone on film (at 0.92 it glowed like a lamp on his chest)
    c.position.set(0.098 * gi, J.shoulder[1] - 0.105 - J.chest, (PEOPLE_SCULPT.gen === 2 ? 0.128 : 0.118) * gi);
    c.rotation.set(-0.25, 0.35, 0);
    chest.add(c);
  }
  return {
    root,
    body,
    hips,
    spine,
    chest,
    neck,
    head,
    shoulder,
    upper,
    fore,
    hand: handObj,
    handRig,
    thigh,
    shin,
    skirt: spec.body.skirt,
    mouths,
    lids,
    brows,
    hat,
    hatGrip,
    megaphone: mega,
    megaGrip: mega ? MEGA.grip.clone() : undefined,
    propR,
    k,
    girth: gi,
    eyesOpen: !spec.face.eyesClosed,
    spec,
    jaw,
  };
}
