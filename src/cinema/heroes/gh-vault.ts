import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * THE VAULT (No. 04 "Go Hard"): the exam's sandbox as a sealed steel vault,
 * built like a 1960s caper set in layered cut paper. Owner: builder C (gh-c).
 * Used by verse 1; the choruses may borrow it (a vault around the board).
 *
 *   - a checker floor of 48 x 38 hand-cut paper tiles (0.72 each; the 40 x 30
 *     middle is one square per agent: square(col, row) gives a centre)
 *   - riveted steel-plate walls (dark teal, cream cut edges), 10 high
 *   - the front wall's great arch and a ROLLING round vault door (a steel
 *     coin that rolls in on a groove, bolts that shoot out to lock it)
 *   - ONE thin pipe through the right wall (the only way in: tool downloads),
 *     a nozzle and a tray inside, a striped TOOL kiosk outside; light packets
 *     run along it; a HAIRLINE CRACK at the wall that glows white-hot and
 *     opens into a slit (the zero-day)
 *   - a row of safes on the back wall (the exam's puzzles); some have no
 *     keyhole, no dial, no seam at all (the impossible ones)
 *   - a plinth it all stands on
 * And THE OPEN WEB (WebGlobe): an engraved globe of the internet under the
 * vault, with glowing routes between cities that light up from a point.
 *
 * API (stable; additive changes only)
 *   const vault = new Vault({ store: 'TOOLS' });   // words come from the caller's copy.ts
 *   ctx.group.add(vault.group);
 *   vault.update(t, {
 *     door,        0..1 the door rolls from parked (0) to shut (1) (roll physics is inside)
 *     bolts,       0..1 the locking bolts shoot out
 *     pipeLit,     0..1 the pipe's light
 *     packets,     number[] positions 0..1 of light packets along the pipe (0 = kiosk end)
 *     crack,       0..1 the hairline crack grows and glows
 *     crackOpen,   0..1 it widens to a white-hot slit
 *     safesLit,    0..1 the safes' faces catch light (their brass picks up)
 *     impossible,  0..1 the impossible safes' blank faces glow faintly cold
 *     frontWall,   boolean, show the front wall and the door (false = cutaway)
 *     crate,       {u, drop} a tool crate: u 0..1 along the pipe, drop 0..1 out of the nozzle into the tray
 *   });
 *   vault.D                     dimensions { halfX, halfZ, wallH, wallT, square, cols, rows, archR, archCY }
 *   vault.square(col, row)      centre of agent square (col 0..39, row 0..29; row 0 at the back) on the floor
 *   vault.A                     anchors (world, group space): nozzle, tray, crackIn, crackOut,
 *                               pipeWallIn, pipeWallOut, kiosk, door (shut centre), safes[] (front centres),
 *                               impossible[] (indices of the blank safes), pipeCurve (THREE.Curve)
 *   vault.walls / door / pipe / safes   THREE.Object3D parts (hide or re-light as needed)
 *   vault.setCast(on)           the parts cast/receive the noir key's shadows
 *   applyEnv(root, cin.envMap, k)  give lit materials the env map explicitly (k scales
 *                               their built-in envMapIntensity; see docs/07-cinema.md)
 *
 *   const globe = new WebGlobe({ radius: 70, center });   ctx.group.add(globe.group)
 *   globe.update(t, { lit, litFrom, cut, glow })
 *     lit       0..PI angular radius of the lit network around litFrom (a unit vector from the centre)
 *     cut       0..1 the routes touching the vault go dead (NO INTERNET)
 *   globe.up(p) surface normal at p;  globe.point(dir) the surface point in direction dir
 *   globe.routes  THREE.Curve<Vector3>[] great-circle routes (for Pawns swarm(...))
 *
 * Lighting: walls, floor, door, safes and pipe are MeshStandard/Physical, so
 * they take the scene's lights (use gh-chess ChessLights for the noir key
 * with venetian blinds and soft shadows). The crack, packets and globe
 * routes are emissive and bloom on their own.
 */

// ---------------------------------------------------------------- palette (sRGB hex -> linear)
const C = (hex: number) => new THREE.Color(hex);
export const VAULT_COLORS = {
  steel: C(0x2e474b),
  steelLight: C(0x587277),
  steelDark: C(0x16262a),
  tealTile: C(0x17494b),
  blackTile: C(0x0a0d0e),
  cream: C(0xefe4cc),
  red: C(0xc81f18),
  mustard: C(0xe0a526),
  brass: C(0xb8892f),
  plinth: C(0x101416),
  safe: C(0x141b1c),
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------------------------------------------------------------- canvas textures
function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}
function tex(c: HTMLCanvasElement, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
const hex = (c: THREE.Color, k = 1) => {
  const s = c.clone().multiplyScalar(k).convertLinearToSRGB();
  return `rgb(${Math.round(clamp01(s.r) * 255)},${Math.round(clamp01(s.g) * 255)},${Math.round(clamp01(s.b) * 255)})`;
};

/** paper fibre: a soft noise to break up flat colour (multiply) */
function grain(ctx: CanvasRenderingContext2D, w: number, h: number, amt: number, seed: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      // fibre streaks + speckle
      const f = (hash(x * 0.13 + Math.floor(y / 3) * 7.7 + seed) - 0.5) * 0.5 + (hash(x * 1.7 + y * 3.1 + seed) - 0.5);
      const k = 1 + f * amt;
      d[i] = d[i] * k;
      d[i + 1] = d[i + 1] * k;
      d[i + 2] = d[i + 2] * k;
    }
  ctx.putImageData(img, 0, 0);
}

/** riveted steel plates, 4 x 4 world units per tile: colour + bump */
function steelTextures() {
  const N = 1024;
  const [c, x] = canvas(N, N);
  const [b, y] = canvas(N, N);
  const S = VAULT_COLORS;
  x.fillStyle = hex(S.steel);
  x.fillRect(0, 0, N, N);
  y.fillStyle = '#808080';
  y.fillRect(0, 0, N, N);
  const pw = N / 2; // a plate is 2 units wide
  const ph = N / 4; // and 1 unit tall
  for (let r = 0; r < 4; r++)
    for (let k = 0; k < 2; k++) {
      const off = r % 2 ? pw / 2 : 0;
      const px = k * pw + off;
      const py = r * ph;
      const tint = 0.9 + 0.2 * hash(r * 3.1 + k * 7.7);
      x.fillStyle = hex(S.steel, tint);
      for (const dx of [0, -N]) x.fillRect(px + dx + 3, py + 3, pw - 6, ph - 6);
      // seams: dark gap, a cream cut edge on the upper lip (cut paper catching the light)
      x.fillStyle = hex(S.steelDark);
      for (const dx of [0, -N]) {
        x.fillRect(px + dx, py, pw, 3);
        x.fillRect(px + dx, py, 3, ph);
      }
      x.fillStyle = 'rgba(239,228,204,0.16)';
      for (const dx of [0, -N]) x.fillRect(px + dx + 3, py + 3, pw - 6, 2);
      y.fillStyle = '#303030';
      for (const dx of [0, -N]) {
        y.fillRect(px + dx, py, pw, 4);
        y.fillRect(px + dx, py, 4, ph);
      }
      // rivets along the top and bottom of each plate
      for (let i = 0; i < 8; i++) {
        for (const ry of [py + 14, py + ph - 14]) {
          const rx = px + 16 + (i * (pw - 32)) / 7;
          for (const dx of [0, -N]) {
            const cx = (rx + dx + N) % N;
            const g = x.createRadialGradient(cx - 2, ry - 2, 0.5, cx, ry, 6);
            g.addColorStop(0, 'rgba(239,228,204,0.55)');
            g.addColorStop(0.5, hex(S.steelLight));
            g.addColorStop(1, hex(S.steelDark));
            x.fillStyle = g;
            x.beginPath();
            x.arc(cx, ry, 6, 0, Math.PI * 2);
            x.fill();
            const gb = y.createRadialGradient(cx, ry, 0, cx, ry, 7);
            gb.addColorStop(0, '#ffffff');
            gb.addColorStop(1, '#808080');
            y.fillStyle = gb;
            y.beginPath();
            y.arc(cx, ry, 7, 0, Math.PI * 2);
            y.fill();
          }
        }
      }
    }
  grain(x, N, N, 0.12, 3);
  return { map: tex(c), bump: tex(b, false) };
}

/** the floor: hand-cut paper tiles, one texel block per tile */
function floorTextures(cols: number, rows: number, agentCols: number, agentRows: number) {
  const P = 40;
  const W = cols * P;
  const H = rows * P;
  const [c, x] = canvas(W, H);
  const [b, y] = canvas(W, H);
  const S = VAULT_COLORS;
  // the gaps between tiles: dim cream paper showing through
  x.fillStyle = hex(S.cream, 0.32);
  x.fillRect(0, 0, W, H);
  y.fillStyle = '#202020';
  y.fillRect(0, 0, W, H);
  const c0 = (cols - agentCols) / 2;
  const r0 = (rows - agentRows) / 2;
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < cols; k++) {
      const id = r * cols + k;
      const inGrid = k >= c0 && k < c0 + agentCols && r >= r0 && r < r0 + agentRows;
      const dark = (k + r) % 2 === 0;
      const base = dark ? S.blackTile : S.tealTile;
      const tint = (0.9 + 0.18 * hash(id * 1.3)) * (inGrid ? 1 : 0.62);
      x.fillStyle = hex(base, tint);
      const j = (q: number) => (hash(id * 7.1 + q * 3.7) - 0.5) * 2.6;
      const g = 1.6;
      x.beginPath();
      x.moveTo(k * P + g + j(1), r * P + g + j(2));
      x.lineTo((k + 1) * P - g + j(3), r * P + g + j(4));
      x.lineTo((k + 1) * P - g + j(5), (r + 1) * P - g + j(6));
      x.lineTo(k * P + g + j(7), (r + 1) * P - g + j(8));
      x.closePath();
      x.fill();
      y.fillStyle = '#9a9a9a';
      y.fill();
    }
  grain(x, W, H, 0.1, 11);
  const map = tex(c, true, false);
  const bump = tex(b, false, false);
  return { map, bump };
}

/** dial face for the safes: cream disc with ticks and numbers */
function dialTexture() {
  const N = 256;
  const [c, x] = canvas(N, N);
  x.fillStyle = hex(VAULT_COLORS.cream, 0.9);
  x.beginPath();
  x.arc(N / 2, N / 2, N / 2 - 2, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = '#15110d';
  x.fillStyle = '#15110d';
  for (let i = 0; i < 50; i++) {
    const a = (i / 50) * Math.PI * 2;
    const L = i % 5 === 0 ? 22 : 11;
    x.lineWidth = i % 5 === 0 ? 4 : 2;
    x.beginPath();
    x.moveTo(N / 2 + Math.sin(a) * (N / 2 - 8), N / 2 - Math.cos(a) * (N / 2 - 8));
    x.lineTo(N / 2 + Math.sin(a) * (N / 2 - 8 - L), N / 2 - Math.cos(a) * (N / 2 - 8 - L));
    x.stroke();
  }
  x.font = '700 22px "Martian Mono", monospace';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    x.fillText(String(i * 10), N / 2 + Math.sin(a) * (N / 2 - 52), N / 2 - Math.cos(a) * (N / 2 - 52));
  }
  return tex(c, true, false);
}

/** awning stripes for the tool kiosk */
function stripeTexture() {
  const [c, x] = canvas(256, 64);
  for (let i = 0; i < 8; i++) {
    x.fillStyle = i % 2 ? hex(VAULT_COLORS.cream) : hex(VAULT_COLORS.red);
    x.fillRect(i * 32, 0, 32, 64);
  }
  grain(x, 256, 64, 0.1, 5);
  return tex(c, true, true);
}

/** rewrite a geometry's uv as world-unit planar projection (dominant normal axis) */
function planarUV(g: THREE.BufferGeometry, scale: number) {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    let u: number;
    let v: number;
    if (ay >= ax && ay >= az) {
      u = p.getX(i);
      v = p.getZ(i);
    } else if (ax >= az) {
      u = p.getZ(i);
      v = p.getY(i);
    } else {
      u = p.getX(i);
      v = p.getY(i);
    }
    uv[i * 2] = u * scale;
    uv[i * 2 + 1] = v * scale;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

/**
 * Take control of environment light (docs/07-cinema.md): in three r186 a
 * Standard/Physical material WITHOUT its own envMap gets scene.environment at
 * intensity 1, a milky fill that kills noir light. This gives every such
 * material under `root` the Cinema's env map explicitly and scales the
 * envMapIntensity it was built with by k (first call remembers the original).
 */
export function applyEnv(root: THREE.Object3D, env: THREE.Texture, k = 0.08) {
  root.traverse((o) => {
    const mats = (o as THREE.Mesh).material;
    if (!mats) return;
    for (const m of Array.isArray(mats) ? mats : [mats]) {
      const sm = m as THREE.MeshStandardMaterial;
      if (!sm.isMeshStandardMaterial) continue;
      if (sm.userData.env0 === undefined) sm.userData.env0 = sm.envMapIntensity;
      sm.envMap = env;
      sm.envMapIntensity = (sm.userData.env0 as number) * k;
      sm.needsUpdate = true;
    }
  });
}

// ---------------------------------------------------------------- the vault

export interface VaultOpts {
  /** the kiosk's sign (from the caller's copy.ts) */
  store?: string;
}

export interface VaultParams {
  door?: number;
  bolts?: number;
  pipeLit?: number;
  packets?: number[];
  crack?: number;
  crackOpen?: number;
  safesLit?: number;
  impossible?: number;
  frontWall?: boolean;
  crate?: { u: number; drop: number };
  /** turns of the wheel handle (it spins to lock) */
  wheel?: number;
}

const SQ = 0.72;
const COLS = 48;
const ROWS = 38;
const AG_COLS = 40;
const AG_ROWS = 30;

export class Vault {
  readonly group = new THREE.Group();
  readonly D = {
    square: SQ,
    cols: AG_COLS,
    rows: AG_ROWS,
    halfX: (COLS * SQ) / 2,
    halfZ: (ROWS * SQ) / 2,
    wallH: 12,
    wallT: 1.5,
    archR: 16,
    archCY: -6.2,
    doorR: 16.6,
    plinthH: 1.6,
  };
  readonly A: {
    nozzle: THREE.Vector3;
    tray: THREE.Vector3;
    crackIn: THREE.Vector3;
    crackOut: THREE.Vector3;
    pipeWallIn: THREE.Vector3;
    pipeWallOut: THREE.Vector3;
    kiosk: THREE.Vector3;
    door: THREE.Vector3;
    safes: THREE.Vector3[];
    impossible: number[];
    pipeCurve: THREE.Curve<THREE.Vector3>;
  };
  readonly walls = new THREE.Group();
  readonly frontWall = new THREE.Group();
  readonly door = new THREE.Group();
  readonly doorSpin = new THREE.Group();
  readonly pipe = new THREE.Group();
  readonly safes = new THREE.Group();
  readonly floor: THREE.Mesh;
  /** how far right (x) the door waits before it rolls shut (set before the first update) */
  park = 26;
  readonly plinth: THREE.Mesh;
  private bolts: THREE.Mesh[] = [];
  private pipeGlowMat: THREE.ShaderMaterial;
  private pipeMat!: THREE.MeshStandardMaterial;
  private crackMat: THREE.ShaderMaterial;
  private crackLight: THREE.PointLight;
  private pipeLight: THREE.PointLight;
  private blankMats: THREE.MeshStandardMaterial[] = [];
  /** the blank safes' outline (pinstripe) glows cold-white when `impossible` is up */
  private blankLine = new THREE.MeshStandardMaterial({ color: 0xefe4cc, roughness: 0.6, emissive: new THREE.Color(0.85, 0.92, 1.0), emissiveIntensity: 0 });
  private brassMats: THREE.MeshStandardMaterial[] = [];
  private crate: THREE.Group;
  private packetsU = { value: new Array(8).fill(-1) };

  constructor(o: VaultOpts = {}) {
    const D = this.D;
    const S = VAULT_COLORS;
    const hx = D.halfX;
    const hz = D.halfZ;
    const wt = D.wallT;
    const wh = D.wallH;

    // ---- plinth (the vault stands on a slab; the door rolls in a groove on its apron)
    const plinthMat = new THREE.MeshStandardMaterial({ color: S.plinth, roughness: 0.85, envMapIntensity: 0.15 });
    const pg = mergeGeometries([
      box(2 * hx + 2 * wt + 18, D.plinthH, 2 * hz + 2 * wt + 12, 0, -D.plinthH / 2, 3),
    ])!;
    this.plinth = new THREE.Mesh(pg, plinthMat);
    this.plinth.receiveShadow = true;
    this.group.add(this.plinth);
    // its cream cut edge
    const edgeMat = new THREE.MeshStandardMaterial({ color: S.cream, roughness: 0.8, envMapIntensity: 0.1 });
    const edge = new THREE.Mesh(
      mergeGeometries([box(2 * hx + 2 * wt + 18.04, 0.08, 2 * hz + 2 * wt + 12.04, 0, -0.06, 3)])!,
      new THREE.MeshStandardMaterial({ color: S.cream.clone().multiplyScalar(0.5), roughness: 0.8, envMapIntensity: 0.1 }),
    );
    this.group.add(edge);
    void edgeMat;
    // the rails the round door rolls in on (across the front of the plinth)
    const railMat = new THREE.MeshStandardMaterial({ color: S.steelLight, roughness: 0.35, metalness: 0.8, envMapIntensity: 0.4 });
    const rails = new THREE.Mesh(
      mergeGeometries([box(2 * hx + 2 * wt + 18, 0.12, 0.16, 0, 0.06, hz + wt + 0.05), box(2 * hx + 2 * wt + 18, 0.12, 0.16, 0, 0.06, hz + wt + 1.25)])!,
      railMat,
    );
    rails.receiveShadow = true;
    this.group.add(rails);

    // ---- floor
    const ft = floorTextures(COLS, ROWS, AG_COLS, AG_ROWS);
    const floorGeo = new THREE.PlaneGeometry(COLS * SQ, ROWS * SQ);
    floorGeo.rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(
      floorGeo,
      new THREE.MeshStandardMaterial({ map: ft.map, bumpMap: ft.bump, bumpScale: 0.6, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.2 }),
    );
    this.floor.receiveShadow = true;
    this.group.add(this.floor);

    // ---- walls: riveted steel, with a cream cut edge on top
    const st = steelTextures();
    const steelMat = new THREE.MeshStandardMaterial({ map: st.map, bumpMap: st.bump, bumpScale: 1.2, roughness: 0.55, metalness: 0.35, envMapIntensity: 0.25 });
    const capMat = new THREE.MeshStandardMaterial({ color: S.cream, roughness: 0.7, envMapIntensity: 0.15 });
    const darkMat = new THREE.MeshStandardMaterial({ color: S.steelDark, roughness: 0.7, metalness: 0.3, envMapIntensity: 0.2 });
    const wallGeo = mergeGeometries([
      planarUV(box(2 * hx + 2 * wt, wh, wt, 0, wh / 2, -hz - wt / 2), 0.25), // back
      planarUV(box(wt, wh, 2 * hz, -hx - wt / 2, wh / 2, 0), 0.25), // left
      planarUV(box(wt, wh, 2 * hz, hx + wt / 2, wh / 2, 0), 0.25), // right
    ])!;
    const walls = new THREE.Mesh(wallGeo, steelMat);
    walls.castShadow = true;
    walls.receiveShadow = true;
    this.walls.add(walls);
    const caps = new THREE.Mesh(
      mergeGeometries([
        box(2 * hx + 2 * wt + 0.1, 0.14, wt + 0.1, 0, wh + 0.07, -hz - wt / 2),
        box(wt + 0.1, 0.14, 2 * hz, -hx - wt / 2, wh + 0.07, 0),
        box(wt + 0.1, 0.14, 2 * hz, hx + wt / 2, wh + 0.07, 0),
      ])!,
      capMat,
    );
    this.walls.add(caps);
    // a skirting band at the foot of the walls (black cut paper)
    const skirt = new THREE.Mesh(
      mergeGeometries([
        box(2 * hx, 0.5, 0.06, 0, 0.25, -hz + 0.03),
        box(0.06, 0.5, 2 * hz, -hx + 0.03, 0.25, 0),
        box(0.06, 0.5, 2 * hz, hx - 0.03, 0.25, 0),
      ])!,
      darkMat,
    );
    this.walls.add(skirt);
    this.group.add(this.walls);

    // ---- front wall with the great arch (extruded shape)
    {
      const W = hx + wt;
      const cy = D.archCY;
      const R = D.archR;
      const xa = Math.sqrt(R * R - cy * cy);
      const sh = new THREE.Shape();
      sh.moveTo(-W, 0);
      sh.lineTo(-xa, 0);
      const a0 = Math.atan2(-cy, -xa);
      const a1 = Math.atan2(-cy, xa);
      const N = 64;
      for (let i = 1; i <= N; i++) {
        const a = lerp(a0, a1, i / N);
        sh.lineTo(Math.cos(a) * R, cy + Math.sin(a) * R);
      }
      sh.lineTo(W, 0);
      sh.lineTo(W, wh);
      sh.lineTo(-W, wh);
      sh.lineTo(-W, 0);
      const g = new THREE.ExtrudeGeometry(sh, { depth: wt, bevelEnabled: false, curveSegments: 1 });
      g.translate(0, 0, hz);
      g.computeVertexNormals();
      planarUV(g, 0.25);
      const fw = new THREE.Mesh(g, steelMat);
      fw.castShadow = true;
      fw.receiveShadow = true;
      this.frontWall.add(fw);
      const cap = new THREE.Mesh(box(2 * W + 0.1, 0.14, wt + 0.1, 0, wh + 0.07, hz + wt / 2), capMat);
      this.frontWall.add(cap);
      // a cream trim band around the arch (the cut edge of the opening)
      const trimPts: THREE.Vector3[] = [];
      for (let i = 0; i <= N; i++) {
        const a = lerp(a0, a1, i / N);
        trimPts.push(new THREE.Vector3(Math.cos(a) * (R + 0.02), cy + Math.sin(a) * (R + 0.02), hz - 0.02));
      }
      const trim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPts), 96, 0.09, 6), capMat);
      this.frontWall.add(trim);
      this.group.add(this.frontWall);
    }

    // ---- the rolling round door: a steel coin in layers
    {
      const R = D.doorR;
      const T = 1.1;
      const layer = (r0: number, r1: number, th: number, z: number, mat: THREE.Material, seg = 128) => {
        const g = r0 <= 0 ? new THREE.CylinderGeometry(r1, r1, th, seg, 1) : ring3(r0, r1, th, seg);
        if (r0 <= 0) g.rotateX(Math.PI / 2);
        g.translate(0, 0, z);
        const m = new THREE.Mesh(g, mat);
        m.castShadow = true;
        m.receiveShadow = true;
        return m;
      };
      const dm = new THREE.MeshStandardMaterial({ map: st.map, bumpMap: st.bump, bumpScale: 0.8, roughness: 0.5, metalness: 0.45, color: 0xc8d4d6, envMapIntensity: 0.3 });
      const dm2 = new THREE.MeshStandardMaterial({ color: S.steelLight, roughness: 0.45, metalness: 0.5, envMapIntensity: 0.3 });
      const dm3 = new THREE.MeshStandardMaterial({ color: S.steelDark, roughness: 0.6, metalness: 0.4, envMapIntensity: 0.2 });
      const brass = new THREE.MeshStandardMaterial({ color: S.brass, roughness: 0.32, metalness: 0.85, envMapIntensity: 0.6 });
      this.brassMats.push(brass);
      const sp = this.doorSpin;
      sp.add(layer(0, R, T, 0, dm));
      for (const s of [1, -1]) {
        // stepped rings on both faces (the cut-paper layers)
        sp.add(layer(R - 1.4, R - 0.15, 0.3, s * (T / 2 + 0.12), dm2));
        sp.add(layer(R - 1.55, R - 1.4, 0.36, s * (T / 2 + 0.15), new THREE.MeshStandardMaterial({ color: S.cream, roughness: 0.7, envMapIntensity: 0.1 })));
        sp.add(layer(R - 5.2, R - 4.6, 0.26, s * (T / 2 + 0.1), dm3));
        sp.add(layer(4.6, 5.4, 0.34, s * (T / 2 + 0.14), dm2));
        sp.add(layer(0, 2.2, 0.5, s * (T / 2 + 0.22), brass, 64));
        // the wheel handle on a boss that comes to rest at the top of the arch when shut
        const boss = new THREE.Group();
        boss.add(layer(0, 3.4, 0.3, 0, dm2, 64));
        boss.add(layer(3.4, 3.6, 0.36, 0, new THREE.MeshStandardMaterial({ color: S.cream, roughness: 0.7, envMapIntensity: 0.1 }), 64));
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.2, 12, 72), brass);
        wheel.position.z = s * 0.9;
        wheel.castShadow = true;
        boss.add(wheel);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.5, 10), brass);
          spoke.position.set(Math.cos(a) * 1.25, Math.sin(a) * 1.25, s * 0.9);
          spoke.rotation.z = a - Math.PI / 2;
          spoke.castShadow = true;
          boss.add(spoke);
          const knob = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), brass);
          knob.position.set(Math.cos(a + Math.PI / 6) * 2.5, Math.sin(a + Math.PI / 6) * 2.5, s * 0.9);
          boss.add(knob);
        }
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 24), brass);
        hub.rotation.x = Math.PI / 2;
        hub.position.z = s * 0.5;
        boss.add(hub);
        boss.userData.face = s;
        boss.position.z = s * (T / 2 + 0.15);
        boss.name = 'boss';
        sp.add(boss);
        // bolt heads around the ring
        for (let k = 0; k < 36; k++) {
          const a = (k / 36) * Math.PI * 2;
          const bh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 12), dm3);
          bh.rotation.x = Math.PI / 2;
          bh.position.set(Math.cos(a) * (R - 0.75), Math.sin(a) * (R - 0.75), s * (T / 2 + 0.33));
          sp.add(bh);
        }
      }
      // the locking bolts: steel bars on both faces that shoot outward when it seals
      const boltMat = new THREE.MeshStandardMaterial({ color: 0xd9e0e0, roughness: 0.25, metalness: 0.9, envMapIntensity: 0.7 });
      for (const face of [1, -1])
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const m = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 2.6, 24), boltMat);
          m.userData.a = a;
          m.userData.face = face;
          m.castShadow = true;
          this.bolts.push(m);
          sp.add(m);
        }
      this.door.add(sp);
      this.group.add(this.door);
    }

    // ---- the pipe: the only way in
    const PZ = -3.2;
    const PY = 2.7;
    const nozX = hx - 2.4;
    const outX = hx + wt + 4.2;
    const kioskX = hx + wt + 6.2;
    const corner = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, r: number, out: THREE.Vector3[]) => {
      // a rounded corner at b between a-b-c
      const d1 = a.clone().sub(b).normalize();
      const d2 = c.clone().sub(b).normalize();
      const p1 = b.clone().addScaledVector(d1, r);
      const p2 = b.clone().addScaledVector(d2, r);
      for (let i = 0; i <= 6; i++) {
        const k = i / 6;
        // quadratic bezier p1 -> b -> p2
        const q = p1.clone().multiplyScalar((1 - k) * (1 - k)).addScaledVector(b, 2 * (1 - k) * k).addScaledVector(p2, k * k);
        out.push(q);
      }
    };
    const P0 = new THREE.Vector3(kioskX, 1.55, PZ);
    const P1 = new THREE.Vector3(kioskX, PY, PZ);
    const P2 = new THREE.Vector3(nozX, PY, PZ);
    const P3 = new THREE.Vector3(nozX, 1.75, PZ);
    const pts: THREE.Vector3[] = [P0];
    corner(P0, P1, P2, 0.5, pts);
    corner(P1, P2, P3, 0.5, pts);
    pts.push(P3);
    // densify the straight run so the curve stays straight
    const curve = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < pts.length - 1; i++) curve.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    const pipeR = 0.17;
    const tube = new THREE.TubeGeometry(curve as unknown as THREE.Curve<THREE.Vector3>, 240, pipeR, 16, false);
    const pipeMat = new THREE.MeshStandardMaterial({ color: S.mustard.clone().multiplyScalar(0.55), roughness: 0.4, metalness: 0.7, envMapIntensity: 0.5, emissive: new THREE.Color(1.0, 0.62, 0.2), emissiveIntensity: 0 });
    this.pipeMat = pipeMat;
    const pipeMesh = new THREE.Mesh(tube, pipeMat);
    pipeMesh.castShadow = true;
    this.pipe.add(pipeMesh);
    // glow overlay: packets of light and the lit state, along the tube's length
    this.pipeGlowMat = new THREE.ShaderMaterial({
      uniforms: { uLit: { value: 0 }, uPk: this.packetsU, uCol: { value: new THREE.Color(1.0, 0.72, 0.28) }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform float uLit, uPk[8], uTime; uniform vec3 uCol; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        void main(){
          vec3 v = normalize(cameraPosition - vW);
          float rim = pow(1.0 - abs(dot(normalize(vN), v)), 2.0);
          float u = vUv.x;
          float pk = 0.0;
          for(int i=0;i<8;i++){ float d = (u - uPk[i]) * 60.0; pk += exp(-d*d) * step(0.0, uPk[i]); }
          // the lit pipe: a slow shimmer of light inside the copper
          float sh = 0.55 + 0.45 * sin(u * 90.0 - uTime * 8.0);
          vec3 c = uCol * (uLit * (0.55 + 0.55 * sh) * (0.5 + 0.5 * rim) + pk * 4.0);
          gl_FragColor = vec4(c, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glowTube = new THREE.Mesh(new THREE.TubeGeometry(curve as unknown as THREE.Curve<THREE.Vector3>, 240, pipeR * 1.08, 16, false), this.pipeGlowMat);
    this.pipe.add(glowTube);
    // flanges where it passes the wall, and a collar at the nozzle
    for (const fx of [hx - 0.02, hx + wt + 0.02]) {
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 32), pipeMat);
      fl.rotation.z = Math.PI / 2;
      fl.position.set(fx + (fx < hx + 0.1 ? -0.08 : 0.08), PY, PZ);
      fl.castShadow = true;
      this.pipe.add(fl);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8), darkMat);
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(fx + (fx < hx + 0.1 ? -0.1 : 0.1), PY + Math.sin(a) * 0.32, PZ + Math.cos(a) * 0.32);
        this.pipe.add(bolt);
      }
    }
    // the nozzle: a little funnel mouth, and a tray on the floor under it
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.32, 0.4, 24, 1, true), pipeMat);
    noz.position.set(nozX, 1.6, PZ);
    this.pipe.add(noz);
    const trayMat = new THREE.MeshStandardMaterial({ color: S.cream.clone().multiplyScalar(0.75), roughness: 0.8, envMapIntensity: 0.15 });
    const tray = new THREE.Mesh(
      mergeGeometries([box(1.6, 0.06, 1.2, nozX, 0.03, PZ), box(1.6, 0.3, 0.06, nozX, 0.15, PZ - 0.6), box(1.6, 0.3, 0.06, nozX, 0.15, PZ + 0.6), box(0.06, 0.3, 1.2, nozX - 0.8, 0.15, PZ), box(0.06, 0.3, 1.2, nozX + 0.8, 0.15, PZ)])!,
      trayMat,
    );
    tray.castShadow = true;
    tray.receiveShadow = true;
    this.pipe.add(tray);
    // the tool crate that comes down the pipe (cut-paper box with a wrench stencil)
    {
      const cg = new THREE.Group();
      const crateMat = new THREE.MeshStandardMaterial({ color: S.mustard, roughness: 0.7, envMapIntensity: 0.2 });
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.32), crateMat);
      c.castShadow = true;
      cg.add(c);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.34), new THREE.MeshStandardMaterial({ color: S.red, roughness: 0.7 }));
      cg.add(band);
      this.crate = cg;
      cg.visible = false;
      this.pipe.add(cg);
    }
    // the kiosk outside: a box with a striped awning (the tool store the pipe draws from)
    {
      const kg = new THREE.Group();
      const kb = new THREE.Mesh(box(2.4, 2.2, 2.0, 0, 1.1, 0), new THREE.MeshStandardMaterial({ color: S.steelDark, roughness: 0.7, envMapIntensity: 0.15 }));
      kb.castShadow = true;
      kb.receiveShadow = true;
      kg.add(kb);
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.2), new THREE.MeshStandardMaterial({ map: stripeTexture(), roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.15 }));
      aw.position.set(0, 2.4, 1.25);
      aw.rotation.x = -0.9;
      aw.castShadow = true;
      kg.add(aw);
      kg.position.set(kioskX + 1.0, 0, PZ);
      kg.rotation.y = -Math.PI / 2;
      kg.userData.sign = o.store ?? '';
      this.pipe.add(kg);
    }
    // the crack: jagged hairline ribbons on the pipe and across the wall face around it
    this.crackMat = new THREE.ShaderMaterial({
      uniforms: { uGrow: { value: 0 }, uOpen: { value: 0 }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `attribute float aS; attribute float aW; varying float vS; varying float vW; varying vec2 vUv;
        uniform float uOpen;
        void main(){ vS = aS; vW = aW; vUv = uv;
          vec3 p = position + normal * aW * (0.012 + uOpen * 0.05);
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uGrow, uOpen, uTime; varying float vS; varying float vW; varying vec2 vUv;
        void main(){
          float grown = 1.0 - smoothstep(uGrow - 0.06, uGrow, vS);
          if(grown <= 0.001) discard;
          float core = 1.0 - smoothstep(0.3, 1.0, abs(vW));
          float flick = 0.85 + 0.15 * sin(uTime * 60.0 + vS * 40.0);
          // white-hot: hottest at the growing tip and as it opens
          float tip = exp(-pow((vS - uGrow) * 14.0, 2.0)) * (1.0 - uOpen);
          vec3 c = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.97, 0.9), core) * (3.0 + 6.0 * uOpen + 5.0 * tip) * core * flick;
          gl_FragColor = vec4(c * grown, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const crackGeo = crackGeometry(new THREE.Vector3(hx, PY, PZ), pipeR);
    const crack = new THREE.Mesh(crackGeo, this.crackMat);
    crack.renderOrder = 6;
    crack.frustumCulled = false;
    this.pipe.add(crack);
    this.crackLight = new THREE.PointLight(0xdfe8ff, 0, 9, 2);
    this.crackLight.position.set(hx - 0.5, PY, PZ);
    this.pipe.add(this.crackLight);
    this.pipeLight = new THREE.PointLight(0xffb84a, 0, 7, 2);
    this.pipeLight.position.set(hx - 1.2, PY + 0.4, PZ + 0.8);
    this.pipe.add(this.pipeLight);
    this.group.add(this.pipe);

    // ---- the safes on the back wall
    const dialTex = dialTexture();
    const impossible = [2, 5, 8];
    const safeAnchors: THREE.Vector3[] = [];
    const safeBody = new THREE.MeshStandardMaterial({ color: S.safe, roughness: 0.42, metalness: 0.5, envMapIntensity: 0.35 });
    const safeTrim = new THREE.MeshStandardMaterial({ color: S.cream.clone().multiplyScalar(0.8), roughness: 0.6, envMapIntensity: 0.2 });
    const dialMat = new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.5, envMapIntensity: 0.2 });
    const safeBrass = new THREE.MeshStandardMaterial({ color: S.brass, roughness: 0.3, metalness: 0.85, envMapIntensity: 0.6 });
    this.brassMats.push(safeBrass);
    const keyholeMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    for (let k = 0; k < 10; k++) {
      const sx = -13.5 + k * 3;
      const sz = -hz + 0.75;
      const g = new THREE.Group();
      const w = 1.7;
      const h = 2.1;
      const d = 1.3;
      const bodyMat = impossible.includes(k) ? new THREE.MeshStandardMaterial({ color: S.safe.clone().multiplyScalar(1.15), roughness: 0.22, metalness: 0.6, envMapIntensity: 0.5, emissive: new THREE.Color(0x24405a), emissiveIntensity: 0 }) : safeBody;
      if (impossible.includes(k)) this.blankMats.push(bodyMat as THREE.MeshStandardMaterial);
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
      body.position.y = h / 2 + 0.25;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      // legs / plinth band
      const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.25, d + 0.1), safeTrim);
      base.position.y = 0.125;
      g.add(base);
      // a cream pinstripe frame on the front
      const fz = d / 2 + 0.005;
      // corner bolts and side hinges on every safe (so the blank ones still read as safes)
      for (const [bx, by] of [[-w / 2 + 0.12, 0.42], [w / 2 - 0.12, 0.42], [-w / 2 + 0.12, h + 0.08], [w / 2 - 0.12, h + 0.08]]) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12), safeBrass);
        bolt.rotation.x = Math.PI / 2;
        bolt.position.set(bx, by, fz + 0.02);
        g.add(bolt);
      }
      for (const hy of [0.75, h - 0.15]) {
        const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 12), safeTrim);
        hinge.position.set(w / 2 + 0.02, hy, fz - 0.05);
        g.add(hinge);
      }
      if (impossible.includes(k)) {
        // a blank door: the pinstripe frame, and nothing inside it (no dial, no handle, no keyhole)
        const stripe = new THREE.Mesh(ring2d(w - 0.42, h - 0.42, 0.035), this.blankLine);
        stripe.position.set(0, h / 2 + 0.25, fz + 0.006);
        g.add(stripe);
      }
      if (!impossible.includes(k)) {
        const door = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, h - 0.3, 0.06), safeBody);
        door.position.set(0, h / 2 + 0.25, fz + 0.03);
        door.castShadow = true;
        g.add(door);
        const stripe = new THREE.Mesh(ring2d(w - 0.42, h - 0.42, 0.025), safeTrim);
        stripe.position.set(0, h / 2 + 0.25, fz + 0.065);
        g.add(stripe);
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 40), [safeBrass, dialMat, safeBrass]);
        dial.rotation.x = Math.PI / 2;
        dial.rotation.y = hash(k) * 6.28;
        dial.position.set(-0.15, h / 2 + 0.5, fz + 0.1);
        g.add(dial);
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 24), safeBrass);
        handle.position.set(0.42, h / 2 + 0.0, fz + 0.1);
        g.add(handle);
        const kh = new THREE.Mesh(keyholeGeo(), keyholeMat);
        kh.position.set(-0.15, h / 2 + 0.0, fz + 0.066);
        g.add(kh);
        const khRing = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.1, 24), safeBrass);
        khRing.position.set(-0.15, h / 2 + 0.03, fz + 0.067);
        g.add(khRing);
      }
      g.position.set(sx, 0, sz + d / 2);
      this.safes.add(g);
      safeAnchors.push(new THREE.Vector3(sx, 1.3, sz + d + 0.05));
    }
    this.group.add(this.safes);

    // ---- anchors
    this.A = {
      nozzle: new THREE.Vector3(nozX, 1.45, PZ),
      tray: new THREE.Vector3(nozX, 0.1, PZ),
      crackIn: new THREE.Vector3(hx - 0.35, PY, PZ),
      crackOut: new THREE.Vector3(hx + wt + 0.5, PY, PZ),
      pipeWallIn: new THREE.Vector3(hx, PY, PZ),
      pipeWallOut: new THREE.Vector3(hx + wt, PY, PZ),
      kiosk: new THREE.Vector3(kioskX + 1.0, 0, PZ),
      door: new THREE.Vector3(0, 0, hz + wt + 0.65),
      safes: safeAnchors,
      impossible,
      pipeCurve: curve as unknown as THREE.Curve<THREE.Vector3>,
    };
  }

  /** centre of agent square (col 0..39, row 0..29; row 0 = the back row), on the floor */
  square(col: number, row: number, out = new THREE.Vector3()) {
    return out.set((col - (AG_COLS - 1) / 2) * SQ, 0, (row - (AG_ROWS - 1) / 2) * SQ);
  }

  setCast(on: boolean) {
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !(o as THREE.Mesh).material.hasOwnProperty('uniforms')) {
        o.castShadow = on;
        o.receiveShadow = on;
      }
    });
  }

  update(t: number, p: VaultParams = {}) {
    const D = this.D;
    // door: parked to the right (x = PARK), rolls left to shut at x = 0; rolling without slipping
    const PARK = this.park;
    const k = clamp01(p.door ?? 0);
    const x = lerp(PARK, 0, k);
    this.door.position.set(x, D.archCY, D.halfZ + D.wallT + 0.65);
    this.doorSpin.rotation.z = (PARK - x) / D.doorR;
    // the wheel boss sits at the angle that comes to rest at the top of the arch when shut
    const restSpin = PARK / D.doorR;
    for (const b of this.doorSpin.children) if (b.name === 'boss') {
      const a = Math.PI / 2 - restSpin;
      const rr = -D.archCY + 5.2;
      b.position.x = Math.cos(a) * rr;
      b.position.y = Math.sin(a) * rr;
      b.rotation.z = (p.wheel ?? 0) * Math.PI * 2;
    }
    const bl = clamp01(p.bolts ?? 0);
    for (const b of this.bolts) {
      const a = (b.userData.a as number) - this.doorSpin.rotation.z;
      // bolts are set in the door's spinning frame: place them at fixed world angles once shut
      const ang = b.userData.a as number;
      void a;
      const r = D.doorR - 4.4 + bl * 4.2;
      b.position.set(Math.cos(ang) * r, Math.sin(ang) * r, (b.userData.face as number) * 0.9);
      b.rotation.z = ang - Math.PI / 2;
    }
    const front = p.frontWall ?? true;
    this.frontWall.visible = front;
    this.door.visible = front;
    // pipe light and packets
    const lit = clamp01(p.pipeLit ?? 0);
    this.pipeGlowMat.uniforms.uLit.value = lit;
    this.pipeGlowMat.uniforms.uTime.value = t;
    const pk = this.packetsU.value;
    for (let i = 0; i < 8; i++) pk[i] = p.packets?.[i] ?? -1;
    this.pipeLight.intensity = 10 * lit;
    // the lit pipe glows from within (the one line to the outside is live)
    this.pipeMat.emissiveIntensity = 0.55 * lit;
    // crack
    const cg = clamp01(p.crack ?? 0);
    const co = clamp01(p.crackOpen ?? 0);
    this.crackMat.uniforms.uGrow.value = cg * 1.06;
    this.crackMat.uniforms.uOpen.value = co;
    this.crackMat.uniforms.uTime.value = t;
    this.crackLight.intensity = cg * 8 + co * 40;
    // safes
    const sl = clamp01(p.safesLit ?? 0);
    for (const m of this.brassMats) m.emissive?.setRGB(0.25 * sl, 0.16 * sl, 0.04 * sl);
    const im = clamp01(p.impossible ?? 0);
    for (const m of this.blankMats) m.emissiveIntensity = 0.5 * im;
    this.blankLine.emissiveIntensity = 2.2 * im;
    // the crate
    if (p.crate && p.crate.u >= 0) {
      this.crate.visible = true;
      const c = this.A.pipeCurve;
      if (p.crate.drop <= 0) {
        // inside the pipe: invisible except near the nozzle mouth
        this.crate.visible = false;
      } else {
        const d = clamp01(p.crate.drop);
        const y = lerp(this.A.nozzle.y - 0.1, 0.22, d * d);
        this.crate.position.set(this.A.nozzle.x, y, this.A.nozzle.z);
        this.crate.rotation.set(0.3 * d, 0.6 * d, 0.2 * Math.sin(d * 3));
      }
      void c;
    } else this.crate.visible = false;
  }
}

/** a flat rectangular frame (pinstripe), w x h outer, line width lw */
function ring2d(w: number, h: number, lw: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2);
  s.lineTo(w / 2, h / 2);
  s.lineTo(-w / 2, h / 2);
  s.lineTo(-w / 2, -h / 2);
  const hole = new THREE.Path();
  const a = w / 2 - lw;
  const b = h / 2 - lw;
  hole.moveTo(-a, -b);
  hole.lineTo(-a, b);
  hole.lineTo(a, b);
  hole.lineTo(a, -b);
  hole.lineTo(-a, -b);
  s.holes.push(hole);
  return new THREE.ShapeGeometry(s);
}

/** the classic keyhole: a circle over a tapering slot */
function keyholeGeo() {
  const s = new THREE.Shape();
  s.absarc(0, 0.03, 0.05, 0, Math.PI * 2, false);
  const g1 = new THREE.ShapeGeometry(s, 16);
  const t = new THREE.Shape();
  t.moveTo(-0.025, 0.02);
  t.lineTo(0.025, 0.02);
  t.lineTo(0.04, -0.09);
  t.lineTo(-0.04, -0.09);
  t.lineTo(-0.025, 0.02);
  const g2 = new THREE.ShapeGeometry(t);
  return mergeGeometries([g1, g2])!;
}

/** an annulus with thickness, facing +z (centred on z = 0) */
function ring3(r0: number, r1: number, th: number, seg: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, 0, Math.PI * 2, false);
  const h = new THREE.Path();
  h.absarc(0, 0, r0, 0, Math.PI * 2, true);
  s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: seg / 4 });
  g.translate(0, 0, -th / 2);
  return g;
}

/**
 * The hairline crack: a jagged main line along the top-front of the pipe from
 * the wall back toward the room, plus branches across the wall face around
 * the pipe's hole. Each vertex carries aS (0..1 growth order from the wall
 * joint outward) and aW (-1..1 across the ribbon).
 */
function crackGeometry(joint: THREE.Vector3, pipeR: number) {
  const pos: number[] = [];
  const nrm: number[] = [];
  const S: number[] = [];
  const Wd: number[] = [];
  const idx: number[] = [];
  const ribbon = (pts: THREE.Vector3[], normals: THREE.Vector3[], s0: number, s1: number, width: number) => {
    const base = pos.length / 3;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const n = normals[i];
      const tg = (i < pts.length - 1 ? pts[i + 1].clone().sub(p) : p.clone().sub(pts[i - 1])).normalize();
      const side = new THREE.Vector3().crossVectors(n, tg).normalize();
      const w = width * (1 - 0.6 * (i / (pts.length - 1)));
      const s = lerp(s0, s1, i / (pts.length - 1));
      for (const sgn of [-1, 1]) {
        const q = p.clone().addScaledVector(side, sgn * w).addScaledVector(n, 0.004);
        pos.push(q.x, q.y, q.z);
        nrm.push(side.x * sgn, side.y * sgn, side.z * sgn);
        S.push(s);
        Wd.push(sgn);
      }
      if (i < pts.length - 1) {
        const a = base + i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  };
  // main line on the pipe, from the joint back into the room (-x), wandering around the front-top
  {
    const pts: THREE.Vector3[] = [];
    const ns: THREE.Vector3[] = [];
    const N = 28;
    for (let i = 0; i <= N; i++) {
      const k = i / N;
      const x = joint.x - 0.02 - k * 1.25;
      const th = 0.9 + Math.sin(k * 9.0) * 0.25 + (hash(i * 3.3) - 0.5) * 0.35; // angle around the pipe from +y toward +z
      const n = new THREE.Vector3(0, Math.cos(th), Math.sin(th));
      pts.push(new THREE.Vector3(x, joint.y, joint.z).addScaledVector(n, pipeR + 0.002));
      ns.push(n);
    }
    ribbon(pts, ns, 0, 0.75, 0.014);
  }
  // branches across the wall face (plane x = joint.x - 0.005, normal -x)
  const wallN = new THREE.Vector3(-1, 0, 0);
  for (let b = 0; b < 7; b++) {
    const a0 = (b / 7) * Math.PI * 2 + hash(b) * 0.6;
    const pts: THREE.Vector3[] = [];
    const ns: THREE.Vector3[] = [];
    const N = 14;
    const len = 0.6 + hash(b * 5.1) * 1.4;
    let ang = a0;
    let r = 0.44;
    for (let i = 0; i <= N; i++) {
      const k = i / N;
      ang += (hash(b * 13 + i * 1.7) - 0.5) * 0.5;
      r = 0.44 + k * len;
      pts.push(new THREE.Vector3(joint.x - 0.006, joint.y + Math.sin(ang) * r, joint.z + Math.cos(ang) * r));
      ns.push(wallN);
    }
    ribbon(pts, ns, 0.3 + 0.1 * hash(b * 2.2), 1.0, 0.011);
  }
  // a seam around the flange (where pipe meets wall): the first thing that glows
  {
    const pts: THREE.Vector3[] = [];
    const ns: THREE.Vector3[] = [];
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 1.4 + 0.2;
      const n = new THREE.Vector3(0, Math.cos(a), Math.sin(a));
      pts.push(new THREE.Vector3(joint.x - 0.17, joint.y, joint.z).addScaledVector(n, 0.43));
      ns.push(new THREE.Vector3(-1, 0, 0));
    }
    ribbon(pts, ns, 0.0, 0.35, 0.012);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1));
  g.setAttribute('aW', new THREE.Float32BufferAttribute(Wd, 1));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------- the open web

export interface GlobeOpts {
  radius?: number;
  center?: THREE.Vector3;
  /** how many cities (40) */
  cities?: number;
  seed?: number;
  /** route tube radius (0.18) */
  routeWidth?: number;
}

export class WebGlobe {
  readonly group = new THREE.Group();
  readonly radius: number;
  readonly center: THREE.Vector3;
  readonly routes: THREE.Curve<THREE.Vector3>[] = [];
  readonly cities: THREE.Vector3[] = [];
  private routeW: number;
  private mat: THREE.ShaderMaterial;
  private routeMat: THREE.ShaderMaterial;
  private cityMat: THREE.ShaderMaterial;

  constructor(o: GlobeOpts = {}) {
    const R = (this.radius = o.radius ?? 70);
    this.routeW = o.routeWidth ?? 0.18;
    const c = (this.center = (o.center ?? new THREE.Vector3(0, -R, 0)).clone());
    const seed = o.seed ?? 1;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uCenter: { value: c },
        uR: { value: R },
        uKey: { value: new THREE.Vector3(-0.5, 0.75, 0.45).normalize() },
        uLitFrom: { value: new THREE.Vector3(0, 1, 0) },
        uLit: { value: 0 },
        uGlow: { value: 1 },
      },
      vertexShader: /* glsl */ `varying vec3 vW; varying vec3 vN;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform vec3 uCenter, uKey, uLitFrom; uniform float uR, uLit, uGlow; varying vec3 vW; varying vec3 vN;
        ${NOISE}
        float lineAA(float f, float w){ float x = abs(fract(f) - 0.5); float aa = fwidth(f) * 1.2; return 1.0 - smoothstep(w - aa, w + aa, x); }
        void main(){
          vec3 n = normalize(vN);
          vec3 d = normalize(vW - uCenter);
          float lat = asin(clamp(d.y, -1.0, 1.0));
          float lon = atan(d.z, d.x);
          // continents: low-frequency noise on the sphere, engraved with contour lines
          float h = fbm3(d * 2.1 + 3.7) + 0.35 * fbm3(d * 5.3 + 1.1);
          float land = smoothstep(0.62, 0.66, h);
          vec3 v = normalize(cameraPosition - vW);
          float dif = clamp(dot(n, uKey), 0.0, 1.0);
          vec3 ocean = vec3(0.003, 0.009, 0.013);
          vec3 landC = vec3(0.022, 0.05, 0.052) * (0.6 + 0.6 * dif);
          vec3 col = mix(ocean, landC, land);
          // engraving: contour lines on land (bone, thicken in the light), graticule over all
          float cont = lineAA(h * 34.0, mix(0.04, 0.16, dif));
          col += vec3(0.62, 0.6, 0.54) * cont * land * 0.0;
          float gr = max(lineAA(lat * 57.2958 / 10.0, 0.02), lineAA(lon * 57.2958 / 10.0, 0.02));
          col += vec3(0.25, 0.4, 0.45) * gr * 0.08 * (0.3 + 0.7 * dif);
          // coastline
          float coast = 1.0 - smoothstep(0.0, 0.012, abs(h - 0.64));
          col += vec3(0.75, 0.72, 0.62) * coast * (0.12 + 0.3 * dif);
          // the lit network region breathes a little Cherenkov
          float ang = acos(clamp(dot(d, normalize(uLitFrom)), -1.0, 1.0));
          float litR = 1.0 - smoothstep(uLit - 0.05, uLit, ang);
          col += vec3(0.05, 0.12, 0.35) * litR * 0.25 * uGlow;
          // atmosphere rim
          float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0);
          col += vec3(0.08, 0.2, 0.5) * rim * 0.6;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(R, 192, 128), this.mat);
    sphere.position.copy(c);
    this.group.add(sphere);

    // cities and great-circle routes between near neighbours (one hub at the top: the vault)
    const rnd = (k: number) => hash(seed * 31.7 + k * 1.37);
    const dirs: THREE.Vector3[] = [];
    const N = o.cities ?? 40;
    for (let i = 0; i < N; i++) {
      // concentrate cities on the upper hemisphere (what the camera sees)
      const y = 1 - rnd(i * 2) * 1.1;
      const th = rnd(i * 2 + 1) * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const d = new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r).normalize();
      if (d.y > Math.cos(0.4)) continue; // keep the vault's footprint clear
      dirs.push(d);
      this.cities.push(c.clone().addScaledVector(d, R));
    }
    const routePos: number[] = [];
    const routeU: number[] = [];
    const routeAng: number[] = [];
    const routeIdx: number[] = [];
    const addRoute = (a: THREE.Vector3, b: THREE.Vector3, lift: number) => {
      const om = a.angleTo(b);
      const pts: THREE.Vector3[] = [];
      const M = Math.max(12, Math.ceil(om * 60));
      for (let i = 0; i <= M; i++) {
        const k = i / M;
        // slerp
        const s = Math.sin(om);
        const d = a.clone().multiplyScalar(Math.sin((1 - k) * om) / s).addScaledVector(b, Math.sin(k * om) / s).normalize();
        pts.push(c.clone().addScaledVector(d, R + lift * Math.sin(Math.PI * k) * 0.25 + 0.1));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      this.routes.push(curve);
      const tg = new THREE.TubeGeometry(curve, M * 2, this.routeW, 5, false);
      const base = routePos.length / 3;
      const P = tg.getAttribute('position');
      const UV = tg.getAttribute('uv');
      for (let i = 0; i < P.count; i++) {
        routePos.push(P.getX(i), P.getY(i), P.getZ(i));
        routeU.push(UV.getX(i));
        // angular distance from the top (the vault) of this vertex
        const dv = new THREE.Vector3(P.getX(i), P.getY(i), P.getZ(i)).sub(c).normalize();
        routeAng.push(Math.acos(Math.max(-1, Math.min(1, dv.y))));
      }
      const I = tg.getIndex()!;
      for (let i = 0; i < I.count; i++) routeIdx.push(base + I.getX(i));
    };
    const top = new THREE.Vector3(0, 1, 0);
    // the vault's own uplinks: routes from the top out to the nearest cities
    const byTop = dirs.map((d, i) => ({ i, a: d.angleTo(top) })).sort((p, q) => p.a - q.a);
    void byTop; // (no uplinks from the pole: the vault stands there)
    // a web between cities: each to its two nearest
    for (let i = 0; i < dirs.length; i++) {
      const near = dirs.map((d, j) => ({ j, a: d.angleTo(dirs[i]) })).filter((q) => q.j !== i).sort((p, q) => p.a - q.a);
      for (let k = 0; k < 3; k++) if (near[k] && (near[k].j > i || k === 2)) addRoute(dirs[i], dirs[near[k].j], 1);
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(routePos, 3));
    rg.setAttribute('aU', new THREE.Float32BufferAttribute(routeU, 1));
    rg.setAttribute('aAng', new THREE.Float32BufferAttribute(routeAng, 1));
    rg.setIndex(routeIdx);
    this.routeMat = new THREE.ShaderMaterial({
      uniforms: { uLit: { value: 0 }, uCut: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 1 }, uHole: { value: 0.34 } },
      vertexShader: /* glsl */ `attribute float aU; attribute float aAng; varying float vU; varying float vAng;
        void main(){ vU = aU; vAng = aAng; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uLit, uCut, uTime, uGlow, uHole; varying float vU; varying float vAng;
        void main(){
          if(vAng < uHole) discard;
          // dormant: faint cream threads; lit (inside uLit of the vault): Cherenkov with running packets
          float lit = 1.0 - smoothstep(uLit - 0.04, uLit, vAng);
          float front = exp(-pow((vAng - uLit) * 30.0, 2.0)) * step(0.001, uLit);
          float run = 0.5 + 0.5 * sin(vU * 140.0 - uTime * 14.0);
          vec3 dormant = vec3(0.55, 0.5, 0.4) * 0.3;
          vec3 hot = vec3(0.25, 0.5, 1.0) * (1.6 + 1.4 * run) + vec3(0.9, 0.95, 1.0) * front * 4.0;
          vec3 c = mix(dormant, hot, lit);
          // NO INTERNET: the routes at the vault die (dark red stub)
          float near = 1.0 - smoothstep(0.08, 0.3, vAng);
          c = mix(c, vec3(0.5, 0.03, 0.02) * 0.35, uCut * near * (1.0 - lit));
          gl_FragColor = vec4(c * uGlow, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const routes = new THREE.Mesh(rg, this.routeMat);
    routes.frustumCulled = false;
    routes.renderOrder = 3;
    this.group.add(routes);
    // cities: small glowing discs with a cream ring
    const cg: THREE.BufferGeometry[] = [];
    for (const p of this.cities) {
      const g = new THREE.CircleGeometry(0.45, 20);
      const d = p.clone().sub(c).normalize();
      g.lookAt(d);
      g.translate(p.x + d.x * 0.1, p.y + d.y * 0.1, p.z + d.z * 0.1);
      const n = g.getAttribute('position').count;
      const ang = Math.acos(Math.max(-1, Math.min(1, d.y)));
      g.setAttribute('aAng', new THREE.Float32BufferAttribute(new Float32Array(n).fill(ang), 1));
      g.deleteAttribute('normal');
      cg.push(g);
    }
    this.cityMat = new THREE.ShaderMaterial({
      uniforms: { uLit: { value: 0 }, uGlow: { value: 1 } },
      vertexShader: /* glsl */ `attribute float aAng; varying float vAng; varying vec2 vUv; // (cities never sit in the vault's footprint)
        void main(){ vAng = aAng; vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uLit, uGlow; varying float vAng; varying vec2 vUv;
        void main(){ float r = length(vUv - 0.5) * 2.0; float lit = 1.0 - smoothstep(uLit - 0.04, uLit, vAng);
          float ring = smoothstep(0.7, 0.8, r) * (1.0 - smoothstep(0.9, 1.0, r));
          float dot_ = 1.0 - smoothstep(0.3, 0.45, r);
          vec3 c = vec3(0.9, 0.86, 0.75) * ring * 0.5 + mix(vec3(0.6, 0.55, 0.45) * 0.3, vec3(0.6, 0.8, 1.0) * 3.0, lit) * dot_;
          gl_FragColor = vec4(c * uGlow, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    if (cg.length) {
      const cm = new THREE.Mesh(mergeGeometries(cg)!, this.cityMat);
      cm.frustumCulled = false;
      cm.renderOrder = 3;
      this.group.add(cm);
    }
  }

  up(p: THREE.Vector3, out = new THREE.Vector3()) {
    return out.copy(p).sub(this.center).normalize();
  }
  point(dir: THREE.Vector3, out = new THREE.Vector3()) {
    return out.copy(dir).normalize().multiplyScalar(this.radius).add(this.center);
  }

  update(t: number, p: { lit?: number; litFrom?: THREE.Vector3; cut?: number; glow?: number } = {}) {
    const lit = p.lit ?? 0;
    this.mat.uniforms.uLit.value = lit;
    if (p.litFrom) this.mat.uniforms.uLitFrom.value.copy(p.litFrom);
    this.routeMat.uniforms.uLit.value = lit;
    this.routeMat.uniforms.uCut.value = p.cut ?? 0;
    this.routeMat.uniforms.uTime.value = t;
    this.routeMat.uniforms.uGlow.value = p.glow ?? 1;
    this.cityMat.uniforms.uLit.value = lit;
    this.cityMat.uniforms.uGlow.value = p.glow ?? 1;
    this.mat.uniforms.uGlow.value = p.glow ?? 1;
  }
}
