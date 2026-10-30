import * as THREE from 'three';

/**
 * TILE LETTERS QA (tools/mvqa/textfit.mts --flaps): are split-flap and tile letters whole and centred in their cells?
 *
 * Two checks, both on what the page built (no guessing):
 *   - every glyph atlas (registered here by the code that builds it): each glyph's ink in its slot, centred on the
 *     slot's middle (the split of a split-flap card) and clear of its edges;
 *   - every 3D split-flap board (heroes/flapboard.ts registers them): nothing in the scene sits in front of a cell's
 *     window, between its letters and the camera (No. 01's monumental board's rail hid the top of the header's
 *     EASY CALL letters, 2026-10-30).
 * Registering costs nothing: an atlas or a board is only measured when the check asks.
 */

export interface TileAtlas {
  /** who built it (file and what) */
  id: string;
  /** the atlas pixels: RGBA canvas data, or one channel (an SDF) */
  read: () => { data: Uint8Array | Uint8ClampedArray; width: number; height: number; channels: 1 | 4 };
  /** slot size (px) and how many slots per row */
  slotW: number;
  slotH: number;
  cols: number;
  /** the glyph in each slot ('' or ' ' = blank) */
  glyphs: string[];
  /** a pixel is ink when this channel (0 = R, 3 = A) is past this level */
  channel: number;
  level: number;
  /** the slot's ink is light on dark (true) or dark on light */
  light: boolean;
  /** where in the slot the glyph's cap band should be centred, as a fraction of the slot height (the split: 0.5) */
  centre?: number;
}

export const TILE_ATLASES: TileAtlas[] = [];
export const registerAtlas = (a: TileAtlas) => {
  if (!TILE_ATLASES.some((x) => x.id === a.id)) TILE_ATLASES.push(a);
};

export interface AtlasFit {
  id: string;
  glyph: string;
  /** ink rows in the slot (px) */
  top: number;
  bottom: number;
  /** the slot's centre (or `centre`) minus the ink's centre (px, + = the glyph sits high) */
  dy: number;
  /** the least room between the ink and the slot's edge (px) */
  clear: number;
}

/** caps and digits only (they share the cap band; Q's tail hangs below it); punctuation and blanks are skipped */
const CAPS = /^[A-PR-Z0-9]+$/;

export function measureAtlases(): AtlasFit[] {
  const out: AtlasFit[] = [];
  for (const a of TILE_ATLASES) {
    const { data, width, channels } = a.read();
    a.glyphs.forEach((g, i) => {
      if (!g.trim() || !CAPS.test(g)) return;
      const sx = (i % a.cols) * a.slotW;
      const sy = Math.floor(i / a.cols) * a.slotH;
      let top = -1;
      let bottom = -1;
      let left = Infinity;
      let right = -1;
      for (let y = 0; y < a.slotH; y++) {
        let row = false;
        for (let x = 0; x < a.slotW; x++) {
          const v = data[((sy + y) * width + sx + x) * channels + (channels === 1 ? 0 : a.channel)];
          if (a.light ? v > a.level : v < a.level) {
            row = true;
            left = Math.min(left, x);
            right = Math.max(right, x);
          }
        }
        if (row) {
          if (top < 0) top = y;
          bottom = y;
        }
      }
      if (top < 0) return;
      const c = a.slotH * (a.centre ?? 0.5);
      out.push({ id: a.id, glyph: g, top, bottom, dy: Math.round((c - (top + bottom + 1) / 2) * 10) / 10, clear: Math.min(top, a.slotH - 1 - bottom, left, a.slotW - 1 - right) });
    });
  }
  return out;
}

export interface FlapCellQA {
  /** the board's cells (board-local), its cell height multiplier, the window's width/height, and the cap band's half-height (cell units) */
  cells: { x: number; y: number; z?: number; s: number }[];
  group: THREE.Object3D;
  aspect: number;
  capHalf: number;
  /** the card plane's z (cell units) */
  cardZ: number;
  /** the board's own meshes (not occluders) */
  own: THREE.Object3D[];
  /** the cells showing a letter now (others are blank: nothing to hide) */
  lit: (i: number) => boolean;
}

export const FLAP_BOARDS: FlapCellQA[] = [];

export interface FlapHit {
  board: number;
  cell: number;
  at: [number, number];
  /** what's in front of it */
  what: string;
  /** which edge of the letters it cuts: their top, their bottom, or all of them */
  edge: 'top' | 'bottom' | 'whole';
  /** how much of the letters' height it covers (cell units, 0..2 × capHalf) */
  covers: number;
}

const visibleChain = (o: THREE.Object3D) => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
};

/**
 * every lit cell of every registered board on screen: an opaque mesh of the scene (not the board's own) in front
 * of the cell's card, within `depth` cell heights of it, that cuts the top or the bottom edge of the cell's letters
 * as seen straight on (a rail or hood over them). A bar across their middle, clear of both edges, is drawn there on
 * purpose (No. 01's strike-throughs) and isn't counted.
 */
export function flapOcclusion(depth = 1.5): FlapHit[] {
  const hits: FlapHit[] = [];
  FLAP_BOARDS.forEach((b, bi) => {
    if (!visibleChain(b.group)) return;
    let root: THREE.Object3D = b.group;
    while (root.parent) root = root.parent;
    root.updateMatrixWorld(true);
    const inv = b.group.matrixWorld.clone().invert();
    const own = new Set<THREE.Object3D>();
    for (const o of b.own) o.traverse((x) => own.add(x));
    // the opaque things near the board, as boxes in the board's own frame (each confirmed by rays below)
    const boxes: { box: THREE.Box3; what: string; mesh: THREE.Mesh }[] = [];
    const m = new THREE.Matrix4();
    const im = new THREE.Matrix4();
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || own.has(o) || !visibleChain(o)) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (mats.every((mt) => !mt || mt.transparent || mt.depthWrite === false || mt.blending !== THREE.NormalBlending || !mt.visible)) return;
      // (a mirrored twin under the floor and the like are skipped by their place; the hall's walls and floor by their size)
      const g = mesh.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const inst = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh) : null;
      const n = inst ? inst.count : 1;
      for (let k = 0; k < n; k++) {
        m.copy(mesh.matrixWorld);
        if (inst) {
          inst.getMatrixAt(k, im);
          m.multiply(im);
        }
        m.premultiply(inv);
        const box = g.boundingBox!.clone().applyMatrix4(m);
        const size = box.getSize(new THREE.Vector3());
        if (size.x > 60 || size.y > 60 || size.z > 60) continue;
        boxes.push({ box, mesh, what: `${o.name || o.type}${inst ? `#${k}` : ''} (${g.type} ${size.x.toFixed(2)}×${size.y.toFixed(2)}×${size.z.toFixed(2)})` });
      }
    });
    const ray = new THREE.Raycaster();
    const dir = new THREE.Vector3(0, 0, -1).transformDirection(b.group.matrixWorld);
    const P = new THREE.Vector3();
    /** does a ray straight at the card, at board-local (x, y), meet the mesh in front of the card? */
    const blocks = (mesh: THREE.Mesh, x: number, y: number, zFront: number, len: number) => {
      ray.set(P.set(x, y, zFront).applyMatrix4(b.group.matrixWorld), dir);
      ray.far = len;
      return ray.intersectObject(mesh, false).length > 0;
    };
    b.cells.forEach((c, ci) => {
      if (!b.lit(ci)) return;
      const z0 = (c.z ?? 0) + b.cardZ * c.s;
      const hw = (b.aspect / 2) * c.s;
      const y0 = c.y - b.capHalf * c.s;
      const y1 = c.y + b.capHalf * c.s;
      for (const { box, what, mesh } of boxes) {
        if (box.max.z <= z0 + 1e-4 || box.min.z > z0 + depth * c.s) continue;
        if (box.max.x <= c.x - hw || box.min.x >= c.x + hw) continue;
        if (box.max.y <= y0 || box.min.y >= y1) continue;
        // its box reaches the letters' top or bottom edge: rays across that edge confirm it (a ring's box is mostly air)
        const zf = z0 + depth * c.s;
        const len = (zf - z0 - 1e-4) * b.group.matrixWorld.getMaxScaleOnAxis();
        const xs = [-0.8, -0.4, 0, 0.4, 0.8].map((f) => c.x + f * hw * 0.8);
        const top = box.max.y >= y1 && box.min.y < y1 && xs.some((x) => blocks(mesh, x, y1 - 0.01 * c.s, zf, len));
        const bottom = box.min.y <= y0 && box.max.y > y0 && xs.some((x) => blocks(mesh, x, y0 + 0.01 * c.s, zf, len));
        if (!top && !bottom) continue;
        const covers = Math.min(y1, box.max.y) - Math.max(y0, box.min.y);
        hits.push({ board: bi, cell: ci, at: [c.x, c.y], what, edge: top && bottom ? 'whole' : top ? 'top' : 'bottom', covers: Math.round((covers / c.s) * 1000) / 1000 });
      }
    });
  });
  return hits;
}
