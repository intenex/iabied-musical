import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mkCanvas, mkTexture, h2, vnoise2 } from '../../../heroes/ft-page.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';

/**
 * LETTERPRESS for v3 (builder D): metal sorts and compositor's trays, built in
 * code. A sort is a little block of type metal (lead, tin, antimony: grey,
 * satin, a nick groove across its belly, old ink in the corners) with its
 * letter cast in relief on the top, REVERSED, and inked. A tray is a beech
 * case divided into equal compartments by thin slats, a deeper rail along its
 * top edge carrying a brass card holder and its typed card.
 *
 *   const atlas = glyphAtlas(chars);                 // every letter a sort may show
 *   const tray = new TypeTray(16, 16, { card });     // 256 slots; tray.group in page cm (z out of the paper)
 *   const sorts = new Sorts(280, atlas);             // instanced; sorts.group
 *   sorts.set(i, pos, quat, scale, atlas.index('A'), ink)  then sorts.commit()  (every sub-frame)
 *
 * Units: centimetres, z up (out of the paper). TypeTray local frame: x/y origin
 * at the centre of the slot grid, z = 0 on the tray's base; tray.slot(i) = the
 * floor centre of slot i in reading order (row 0 at the top, +y).
 */

export const TYPE = {
  /** slot pitch (cm) */
  pitch: 0.72,
  /** a sort's body (square, cm) and its height (type-high, scaled) */
  body: 0.58,
  high: 0.92,
  /** divider slat thickness, compartment depth, floor board, outer rim, the top rail (card holder) */
  wall: 0.06,
  depth: 0.5,
  floor: 0.2,
  rim: 0.26,
  rail: 1.2,
};

// ---------------------------------------------------------------- the glyph atlas
const CELL = 128;
const GRID = 16;

export interface GlyphAtlas {
  tex: THREE.CanvasTexture;
  index(ch: string): number;
  chars: string[];
}

/** every glyph a sort may carry, cast in a bookface (Fraunces) and REVERSED, as on real type */
export function glyphAtlas(chars: string[]): GlyphAtlas {
  const [cv, c] = mkCanvas(CELL * GRID, CELL * GRID);
  c.fillStyle = '#000';
  c.fillRect(0, 0, cv.width, cv.height);
  const list = Array.from(new Set(chars)).slice(0, GRID * GRID);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  list.forEach((ch, i) => {
    const cx = (i % GRID) * CELL, cy = Math.floor(i / GRID) * CELL;
    c.save();
    c.beginPath();
    c.rect(cx, cy, CELL, CELL);
    c.clip();
    c.translate(cx + CELL / 2, cy);
    c.scale(-1, 1);
    // size the face to the body: the cap fills ~70% of the square
    let size = CELL * 0.86;
    c.font = `700 ${size}px "Fraunces"`;
    let m = c.measureText(ch);
    const wMax = CELL * 0.8;
    const ink = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    if (ink > wMax) {
      size *= wMax / ink;
      c.font = `700 ${size}px "Fraunces"`;
      m = c.measureText(ch);
    }
    const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
    const base = CELL / 2 + (asc - desc) / 2;
    const dx = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2;
    c.filter = 'blur(1.2px)';
    c.fillText(ch, dx, base);
    c.filter = 'none';
    c.restore();
  });
  const tex = mkTexture(cv, false);
  const map = new Map(list.map((ch, i) => [ch, i]));
  return { tex, chars: list, index: (ch: string) => map.get(ch) ?? 0 };
}

// ---------------------------------------------------------------- wood (a beech type case, ink-grimed)
let woodTexC: THREE.CanvasTexture | null = null;
function woodTexture() {
  if (woodTexC) return woodTexC;
  const S = 1024;
  const [cv, c] = mkCanvas(S, S);
  const img = c.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      // long grain along x: rings from a warped y
      const w = y / S * 46 + 0.7 * vnoise2(x / 260, y / 90, 4) + 0.18 * vnoise2(x / 60, y / 20, 5);
      const ring = 0.5 + 0.5 * Math.sin(w * Math.PI * 2);
      const fleck = h2(x >> 1, y >> 3, 7) > 0.985 ? 0.12 : 0;
      const v = 0.84 - 0.1 * Math.pow(ring, 4) - 0.06 * vnoise2(x / 140, y / 40, 6) - 0.03 * h2(x, y >> 1, 8) - fleck;
      const i = (y * S + x) * 4;
      img.data[i] = 214 * v;
      img.data[i + 1] = 176 * v;
      img.data[i + 2] = 126 * v;
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  // decades of ink and finger grime
  for (let k = 0; k < 70; k++) {
    c.fillStyle = `rgba(30,22,16,${0.04 + 0.08 * h2(k, 21)})`;
    c.beginPath();
    c.ellipse(h2(k, 22) * S, h2(k, 23) * S, 10 + 70 * h2(k, 24), 6 + 30 * h2(k, 25), h2(k, 26) * 3, 0, 6.28);
    c.fill();
  }
  woodTexC = mkTexture(cv, true, true);
  return woodTexC;
}

/** a box whose UVs are in world cm (so grain density is the same on every piece) */
function woodBox(w: number, h: number, d: number, cx: number, cy: number, cz: number, alongY = false, seed = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  const P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute, U = g.attributes.uv as THREE.BufferAttribute;
  const ou = h2(seed, 1) * 7, ov = h2(seed, 2) * 7;
  const TILE = 9;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i) + cx, y = P.getY(i) + cy, z = P.getZ(i) + cz;
    const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i));
    let a: number, b: number;
    if (nz >= nx && nz >= ny) [a, b] = alongY ? [y, x] : [x, y];
    else if (nx >= ny) [a, b] = alongY ? [y, z] : [z, y];
    else [a, b] = [x, z];
    U.setXY(i, a / TILE + ou, b / TILE + ov);
  }
  g.translate(cx, cy, cz);
  return g;
}

// ---------------------------------------------------------------- brass
export function brassMaterial(o: { rough?: number; tint?: number } = {}) {
  return new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#C9A24B').multiplyScalar(o.tint ?? 1), metalness: 1, roughness: o.rough ?? 0.32, clearcoat: 0.2, clearcoatRoughness: 0.5 });
}

// ---------------------------------------------------------------- the tray
export interface TrayOpts {
  /** the card in the brass holder (a canvas, drawn by the caller) */
  card?: HTMLCanvasElement;
  /** card size as a fraction of the grid width */
  cardW?: number;
  /** the top rail's depth (cm; default TYPE.rail): a deeper rail carries a bigger card */
  rail?: number;
  seed?: number;
}

export class TypeTray {
  readonly group = new THREE.Group();
  readonly gridW: number;
  readonly gridH: number;
  /** outer extents in local cm */
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  /** heights: the floor's top and the walls' top */
  readonly floorZ = TYPE.floor;
  readonly topZ = TYPE.floor + TYPE.depth;
  cardMesh?: THREE.Mesh;
  cardTex?: THREE.CanvasTexture;
  readonly wood: THREE.MeshStandardMaterial;
  readonly rail: number;

  constructor(readonly cols: number, readonly rows: number, o: TrayOpts = {}) {
    const P = TYPE.pitch;
    this.rail = o.rail ?? TYPE.rail;
    this.gridW = cols * P;
    this.gridH = rows * P;
    this.x0 = -this.gridW / 2 - TYPE.rim;
    this.x1 = this.gridW / 2 + TYPE.rim;
    this.y0 = -this.gridH / 2 - TYPE.rim;
    this.y1 = this.gridH / 2 + this.rail;
    const seed = o.seed ?? 1;
    const parts: THREE.BufferGeometry[] = [];
    const W = this.x1 - this.x0, H = this.y1 - this.y0;
    const cxO = (this.x0 + this.x1) / 2, cyO = (this.y0 + this.y1) / 2;
    // floor board
    parts.push(woodBox(W, H, TYPE.floor, cxO, cyO, TYPE.floor / 2, false, seed));
    const zW = TYPE.floor + TYPE.depth / 2;
    // the outer rim: left, right, front, and the deep rail at the top (slightly taller)
    parts.push(woodBox(TYPE.rim, H, TYPE.depth, this.x0 + TYPE.rim / 2, cyO, zW, true, seed + 1));
    parts.push(woodBox(TYPE.rim, H, TYPE.depth, this.x1 - TYPE.rim / 2, cyO, zW, true, seed + 2));
    parts.push(woodBox(W - 2 * TYPE.rim, TYPE.rim, TYPE.depth, cxO, this.y0 + TYPE.rim / 2, zW, false, seed + 3));
    parts.push(woodBox(W - 2 * TYPE.rim, this.rail, TYPE.depth + 0.06, cxO, this.y1 - this.rail / 2, TYPE.floor + (TYPE.depth + 0.06) / 2, false, seed + 4));
    // the dividers: slats a little lower than the rim (a real case's partitions)
    const dz = TYPE.depth * 0.86;
    for (let c = 1; c < cols; c++) parts.push(woodBox(TYPE.wall, this.gridH, dz, -this.gridW / 2 + c * P, 0, TYPE.floor + dz / 2, true, seed + 10 + c));
    for (let r = 1; r < rows; r++) parts.push(woodBox(this.gridW, TYPE.wall, dz, 0, this.gridH / 2 - r * P, TYPE.floor + dz / 2, false, seed + 40 + r));
    const geo = mergeGeometries(parts, false)!;
    this.wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.62, metalness: 0, envMapIntensity: 0.5 });
    const mesh = new THREE.Mesh(geo, this.wood);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);

    // the brass card holder on the rail, and its card
    if (o.card) {
      const cw = this.gridW * (o.cardW ?? 0.62), ch = this.rail * 0.7;
      const cy = this.y1 - this.rail / 2, cz = this.topZ + 0.06;
      this.cardTex = mkTexture(o.card);
      const card = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), new THREE.MeshStandardMaterial({ map: this.cardTex, roughness: 0.85, envMapIntensity: 0.3 }));
      card.position.set(0, cy, cz + 0.012);
      card.receiveShadow = true;
      this.cardMesh = card;
      this.group.add(card);
      const brass = brassMaterial({ rough: 0.38 });
      const fr = 0.07, ft = 0.035;
      const frame = mergeGeometries([
        new THREE.BoxGeometry(cw + 2 * fr, fr, ft).translate(0, ch / 2 + fr / 2 - 0.02, 0),
        new THREE.BoxGeometry(cw + 2 * fr, fr * 1.4, ft).translate(0, -ch / 2 - fr * 0.7 + 0.03, 0),
        new THREE.BoxGeometry(fr, ch, ft).translate(-cw / 2 - fr / 2 + 0.02, 0, 0),
        new THREE.BoxGeometry(fr, ch, ft).translate(cw / 2 + fr / 2 - 0.02, 0, 0),
      ])!;
      const fm = new THREE.Mesh(frame, brass);
      fm.position.set(0, cy, cz + 0.03);
      fm.castShadow = true;
      this.group.add(fm);
      for (const sx of [-1, 1]) {
        const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), brass);
        rivet.scale.z = 0.5;
        rivet.position.set(sx * (cw / 2 + fr * 0.5), cy, cz + 0.05);
        this.group.add(rivet);
      }
    }
  }

  /** floor centre of slot i (reading order: row 0 at the top) in tray-local cm */
  slot(i: number, out = new THREE.Vector3()) {
    const c = i % this.cols, r = Math.floor(i / this.cols);
    return out.set(-this.gridW / 2 + (c + 0.5) * TYPE.pitch, this.gridH / 2 - (r + 0.5) * TYPE.pitch, this.floorZ);
  }
}

// ---------------------------------------------------------------- sorts
let bodyTexC: THREE.CanvasTexture | null = null;
/** the sort's sides: satin type metal, the nick groove across the belly, old ink near the face */
function bodyTexture() {
  if (bodyTexC) return bodyTexC;
  const S = 256;
  const [cv, c] = mkCanvas(S, S);
  const img = c.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const v = 0.78 + 0.1 * vnoise2(x / 30, y / 6, 2) + 0.06 * (h2(x, y, 3) - 0.5);
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = 255 * v;
      img.data[i + 2] = 255 * v * 1.02;
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  // ink grime toward the face (top of the side = v 1 = canvas top)
  const g = c.createLinearGradient(0, 0, 0, S * 0.35);
  g.addColorStop(0, 'rgba(10,10,12,0.75)');
  g.addColorStop(1, 'rgba(10,10,12,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, S, S * 0.35);
  // the nick: a rounded groove (dark line with a light lip under it)
  c.fillStyle = 'rgba(20,20,24,0.8)';
  c.fillRect(0, S * 0.66, S, S * 0.05);
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.fillRect(0, S * 0.71, S, S * 0.015);
  bodyTexC = mkTexture(cv);
  return bodyTexC;
}

/** black ink (linear); the blue is mixed in the face shader */
const INK_BLACK = new THREE.Color('#050506');

export class Sorts {
  readonly group = new THREE.Group();
  readonly bodies: THREE.InstancedMesh;
  readonly faces: THREE.InstancedMesh;
  private aGlyph: THREE.InstancedBufferAttribute;
  private aInk: THREE.InstancedBufferAttribute;
  private m = new THREE.Matrix4();
  private faceOff = new THREE.Matrix4();
  /** blue ink's glow (an HDR lift on the blue faces) */
  readonly uBlueGlow = { value: 0 };

  constructor(readonly n: number, readonly atlas: GlyphAtlas, o: { seed?: number } = {}) {
    const B = TYPE.body, Hh = TYPE.high;
    // built standing along y (so every side face runs v up the sort), then stood on z
    const bodyGeo = new THREE.BoxGeometry(B, Hh, B, 1, 1, 1);
    bodyGeo.translate(0, Hh / 2, 0);
    bodyGeo.rotateX(Math.PI / 2);
    const bodyMat = new THREE.MeshStandardMaterial({ map: bodyTexture(), color: 0x9a9da3, metalness: 0.88, roughness: 0.4, envMapIntensity: 1 });
    this.bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, n);
    this.bodies.castShadow = true;
    this.bodies.receiveShadow = true;
    this.bodies.frustumCulled = false;
    const seed = o.seed ?? 1;
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const k = 0.82 + 0.3 * h2(i, seed, 4);
      this.bodies.setColorAt(i, col.setRGB(k, k, k * 1.01));
    }
    // the face: a plate on top carrying the reversed, inked letter in relief
    const faceGeo = new THREE.PlaneGeometry(B * 0.98, B * 0.98);
    this.aGlyph = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    this.aInk = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    this.aGlyph.setUsage(THREE.DynamicDrawUsage);
    this.aInk.setUsage(THREE.DynamicDrawUsage);
    faceGeo.setAttribute('aGlyph', this.aGlyph);
    faceGeo.setAttribute('aInk', this.aInk);
    const faceMat = new THREE.MeshStandardMaterial({ map: atlas.tex, bumpMap: atlas.tex, bumpScale: 2.2, metalness: 0.85, roughness: 0.35, envMapIntensity: 1 });
    const uBlue = this.uBlueGlow;
    faceMat.onBeforeCompile = (sh) => {
      sh.uniforms.uBlueGlow = uBlue;
      sh.vertexShader = 'attribute float aGlyph;\nattribute float aInk;\nvarying float vInk;\n' + sh.vertexShader.replace(
        '#include <uv_vertex>',
        /* glsl */ `#include <uv_vertex>
        {
          vec2 cell = vec2(mod(aGlyph, ${GRID}.0), floor(aGlyph / ${GRID}.0 + 0.001));
          vec2 auv = vec2((cell.x + uv.x) / ${GRID}.0, 1.0 - (cell.y + 1.0 - uv.y) / ${GRID}.0);
          vMapUv = auv;
          vBumpMapUv = auv;
        }
        vInk = aInk;`,
      );
      sh.fragmentShader = 'uniform float uBlueGlow;\nvarying float vInk;\nfloat gInk;\n' + sh.fragmentShader
        .replace(
          '#include <map_fragment>',
          /* glsl */ `
          gInk = smoothstep(0.3, 0.7, texture2D(map, vMapUv).r);
          vec3 metalC = vec3(0.2, 0.205, 0.215);
          vec3 inkC = mix(vec3(${INK_BLACK.r.toFixed(4)}, ${INK_BLACK.g.toFixed(4)}, ${INK_BLACK.b.toFixed(4)}), vec3(0.012, 0.06, 0.42), vInk);
          diffuseColor.rgb = mix(metalC, inkC, gInk);`,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, gInk);',
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.2, gInk);',
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.05, 0.16, 0.9) * gInk * vInk * uBlueGlow;',
        );
    };
    faceMat.customProgramCacheKey = () => 'v3-sort-face';
    this.faces = new THREE.InstancedMesh(faceGeo, faceMat, n);
    this.faces.receiveShadow = true;
    this.faces.frustumCulled = false;
    this.faceOff.makeTranslation(0, 0, Hh + 0.002);
    this.group.add(this.bodies, this.faces);
    for (let i = 0; i < n; i++) this.hide(i);
    this.commit();
  }

  /** tint sort i's metal (e.g. the AI's sorts, cast in a blued steel) */
  tint(i: number, r: number, g: number, b: number) {
    this.bodies.setColorAt(i, new THREE.Color(r, g, b));
    if (this.bodies.instanceColor) this.bodies.instanceColor.needsUpdate = true;
  }

  hide(i: number) {
    this.m.makeScale(0, 0, 0);
    this.bodies.setMatrixAt(i, this.m);
    this.faces.setMatrixAt(i, this.m);
  }

  /** pose sort i: base centre `pos` (parent cm), orientation `q`, glyph index, ink 0 (black) … 1 (machine blue) */
  set(i: number, pos: THREE.Vector3, q: THREE.Quaternion, glyph: number, ink = 0, scale = 1) {
    this.m.compose(pos, q, new THREE.Vector3(scale, scale, scale));
    this.bodies.setMatrixAt(i, this.m);
    this.faces.setMatrixAt(i, this.m.multiply(this.faceOff));
    this.aGlyph.setX(i, glyph);
    this.aInk.setX(i, ink);
  }

  commit() {
    this.bodies.instanceMatrix.needsUpdate = true;
    this.faces.instanceMatrix.needsUpdate = true;
    this.aGlyph.needsUpdate = true;
    this.aInk.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- motion helpers
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

/**
 * A sort dropped into place: it falls from `h` cm above `rest` and lands at `tLand` with a small bounce and a
 * settling wobble. Returns null before it appears (`fall` s before landing). `tilt` = its tumble in the air about the
 * horizontal axes (rad, the full spread; default 0.7), `spin` = its turn about the vertical, `wob` = the settling
 * wobble's tilt (full spread; default 0.16). Sorts that fall side by side at once need a smaller `tilt`, and sorts
 * landing in neighbouring cells a smaller `wob` (sweep 7: two neighbours leaning toward each other at 0.08 rad met at
 * their tops; the cell walls would stop a real one first).
 */
export function dropPose(t: number, tLand: number, rest: THREE.Vector3, o: { h?: number; fall?: number; seed?: number; spin?: number; tilt?: number; wob?: number } = {}) {
  const fall = o.fall ?? 0.16, h = o.h ?? 3.2, seed = o.seed ?? 0, tilt = o.tilt ?? 0.7, wob = o.wob ?? 0.16;
  if (t < tLand - fall) return null;
  const pos = rest.clone();
  let rx = 0, ry = 0, rz = 0;
  if (t < tLand) {
    const u = seg(t, tLand - fall, tLand);
    pos.z += h * (1 - u * u);
    const w = 1 - u;
    rx = (h2(seed, 1) - 0.5) * tilt * w;
    ry = (h2(seed, 2) - 0.5) * tilt * w;
    rz = (h2(seed, 3) - 0.5) * (o.spin ?? 0.9) * w;
  } else {
    const a = t - tLand;
    const b = Math.exp(-a / 0.05);
    pos.z += 0.18 * Math.abs(Math.sin(a * 38)) * b;
    rx = (h2(seed, 4) - 0.5) * wob * b * Math.sin(a * 50);
    ry = (h2(seed, 5) - 0.5) * wob * b * Math.cos(a * 47);
    rz = (h2(seed, 6) - 0.5) * 0.08 * clamp01(1 - a * 4) + (h2(seed, 7) - 0.5) * 0.04;
  }
  return { pos, q: _q.setFromEuler(_e.set(rx, ry, rz)).clone() };
}

/**
 * A sort tumbling over an edge: from `a` (on the rim) over to `b` (its square on the paper), one forward flip,
 * landing face up at t1 and settling. Before t0 it rests at `a`. `twist` = its turn on the paper once it lies there
 * (radians about the vertical; default a small random one): the flight turns into it, so nothing snaps on landing.
 *
 * Sweep 7: it turns round its MIDDLE (a real sort tumbles round its centre of mass). It used to turn round its foot,
 * which swung half the body down through the tray's rim on the way over; and its middle runs forward fast (ease out)
 * so it is past the rim's face before it drops. Its sideways roll and twist are small, so a sort never swings into
 * its neighbour's column (the squares are TYPE.pitch apart, 0.14 cm between bodies).
 */
export function tumblePose(t: number, t0: number, t1: number, a: THREE.Vector3, b: THREE.Vector3, o: { arc?: number; seed?: number; flips?: number; twist?: number; sway?: number } = {}) {
  const seed = o.seed ?? 0;
  const half = TYPE.high / 2;
  const rest = o.twist ?? (h2(seed, 3) - 0.5) * 0.18;
  const pos = new THREE.Vector3();
  let rx = 0, ry = 0, rz = 0;
  if (t <= t0) {
    pos.copy(a);
    rx = -0.06 * Math.sin(t * 30 + seed);
  } else if (t < t1) {
    const u = seg(t, t0, t1);
    // the middle: forward fast and over the lip, up a little, then down faster (gravity)
    const uf = 1 - (1 - u) * (1 - u);
    const c = new THREE.Vector3(a.x + (b.x - a.x) * uf, a.y + (b.y - a.y) * uf, a.z + (b.z - a.z) * u * u + (o.arc ?? 1.6) * 4 * u * (1 - u) * (1 - u) + half);
    // the flip turns its top toward where it is going (+x turns +z toward −y)
    const dir = b.y < a.y ? 1 : -1;
    rx = dir * (o.flips ?? 1) * Math.PI * 2 * (u * u * (3 - 2 * u));
    // (`sway` scales its roll and its swing about the vertical mid-flight: sorts tumbling side by side in neighbouring
    // columns need less, or the long body swung across meets the next one's; default 1)
    const sw = o.sway ?? 1;
    ry = (h2(seed, 1) - 0.5) * 0.3 * sw * Math.sin(u * Math.PI);
    rz = rest * u + (h2(seed, 2) - 0.5) * 0.4 * sw * Math.sin(u * Math.PI);
    const q = _q.setFromEuler(_e.set(rx, ry, rz)).clone();
    pos.copy(c).sub(new THREE.Vector3(0, 0, half).applyQuaternion(q));
    return { pos, q };
  } else {
    const d = t - t1;
    const bnc = Math.exp(-d / 0.06);
    pos.copy(b);
    pos.z += 0.25 * Math.abs(Math.sin(d * 30)) * bnc;
    rx = 0.25 * bnc * Math.sin(d * 44) * Math.min(1, Math.abs(Math.sin(d * 30)) * 3); // (no deeper than its bounce: its edge never dips into the paper)
    rz = rest;
  }
  return { pos, q: _q.setFromEuler(_e.set(rx, ry, rz)).clone() };
}

/** a sort turned `angle` about its own x axis round its MIDDLE (not its foot, which put half of it through the paper),
 *  lifted `lift` cm: the NEXT re-rolls (sweep 7). Edits pose in place. */
export function flipAboutMiddle(pose: { pos: THREE.Vector3; q: THREE.Quaternion }, angle: number, lift = 0) {
  const half = TYPE.high / 2;
  const before = new THREE.Vector3(0, 0, half).applyQuaternion(pose.q);
  pose.q.multiply(_q.setFromEuler(_e.set(angle, 0, 0)));
  const after = new THREE.Vector3(0, 0, half).applyQuaternion(pose.q);
  pose.pos.add(before).sub(after);
  pose.pos.z += lift;
  return pose;
}

// ---------------------------------------------------------------- a typed card (the tray's label)
/** a typed index card for a tray's brass holder: a small head line and the label (both fitted) */
export function cardCanvas(head: string, label: string, id: string, o: { w?: number; h?: number; blue?: boolean } = {}) {
  const W = 2048, H = Math.round(2048 * ((o.h ?? 1) / (o.w ?? 6)));
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#F2ECDB';
  c.fillRect(0, 0, W, H);
  // card fibre, a faint ruled line under the head
  for (let k = 0; k < 1600; k++) {
    c.fillStyle = `rgba(120,100,70,${0.04 + 0.06 * h2(k, 3)})`;
    c.fillRect(h2(k, 4) * W, h2(k, 5) * H, 1 + 4 * h2(k, 6), 1.5);
  }
  c.fillStyle = 'rgba(200,60,60,0.45)';
  c.fillRect(W * 0.04, H * 0.42, W * 0.92, Math.max(2, H * 0.012));
  const padX = W * 0.07;
  let r = fitText(c, head, { x: padX, y: H * 0.06, w: W - 2 * padX, h: H * 0.34 }, { id: `${id}-head`, family: 'Martian Mono', weight: 600, maxSize: H * 0.3, minSize: 8, tracking: 0.14, align: 'center', valign: 'middle', upper: true, padding: 2 });
  c.fillStyle = '#26241F';
  drawFitted(c, r);
  // (maxSize: "(256 LETTERS)"'s brackets stand taller than the caps: at 0.4 of the card their ink ran past the box)
  r = fitText(c, label, { x: padX, y: H * 0.47, w: W - 2 * padX, h: H * 0.46 }, { id: `${id}-label`, family: 'Martian Mono', weight: 700, maxSize: H * 0.33, minSize: 8, tracking: 0.03, align: 'center', valign: 'middle', upper: true, padding: 3 });
  c.fillStyle = o.blue ? '#1F3E8C' : '#18171B';
  drawFitted(c, r);
  return cv;
}
