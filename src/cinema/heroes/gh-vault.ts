import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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
 * The open web the agents pour out into is heroes/gh-web.ts (OpenWeb: No. 01's
 * engraved Earth under the vault, the jet out of the outer slit, the comets).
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
 *     jet,         {pos, color, intensity, range} the jet's light: only the outside parts take it (hull, plinth, kiosk)
 *   });
 *   vault.D                     dimensions { halfX, halfZ, wallH, wallT, square, cols, rows, archR, archCY }
 *   vault.square(col, row)      centre of agent square (col 0..39, row 0..29; row 0 at the back) on the floor
 *   vault.A                     anchors (world, group space): nozzle, tray, crackIn, crackOut,
 *                               pipeWallIn, pipeWallOut, kiosk, door (shut centre), safes[] (front centres),
 *                               impossible[] (indices of the blank safes), pipeCurve (THREE.Curve)
 *   vault.walls / door / pipe / safes   THREE.Object3D parts (hide or re-light as needed)
 *   vault.setCast(on)           the parts cast/receive the noir key's shadows
 *   vault.hull                  the +x outer face's plates, rivets and rods (HULL; part of walls)
 *   vault.foot                  the plinth's footprint {x0, x1, z0, z1} (V1-H's footing meets the sea here)
 *   vault.jetLit(material)      a caller's outside part takes the jet's light too
 *   applyEnv(root, cin.envMap, k)  give lit materials the env map explicitly (k scales
 *                               their built-in envMapIntensity; see docs/07-cinema.md)
 *
 *
 * Lighting: walls, floor, door, safes and pipe are MeshStandard/Physical, so
 * they take the scene's lights (use gh-chess ChessLights for the noir key
 * with venetian blinds and soft shadows). The crack (inner and outer
 * faces) and the packets are emissive and bloom on their own.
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

// ---------------------------------------------------------------- the outer hull (sweep 7 pass 5)
/** the +x outer face (the one V1-H's wide shot over the open web looks down on) is plated at that shot's scale:
 *  plates `plate` long in courses about `course` tall (staggered by half a plate), each `proud` off the wall with `gap`
 *  seams, tilted up to `tilt` rad (so each catches the jet's light its own way); rivets `rivet` across at `pitch`,
 *  `inset` in from every plate's edge; a round steel lip (`lipR`) under the cream cap and a rubbing strake (`footR`) at
 *  the foot; plates within `still` of the pipe stay flat (the slit and the flange sit on them) */
export const HULL = { course: 1.95, plate: 5.4, proud: 0.05, gap: 0.06, tilt: 0.02, rivet: 0.05, pitch: 0.32, inset: 0.13, lipR: 0.1, footR: 0.08, still: 2.4 };

/** one hull plate's face: mottled mill scale, faint streaks run down from the top rivet row, a grimier foot, a light
 *  top lip (the cut edge catching the light) */
function hullTexture() {
  const W = 512;
  const H = 256;
  const [c, x] = canvas(W, H);
  const S = VAULT_COLORS;
  x.fillStyle = hex(S.steel);
  x.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    const cx = hash(i * 3.7) * W;
    const cy = hash(i * 5.3 + 1) * H;
    const r = 20 + hash(i * 1.9 + 2) * 70;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, hash(i * 7.1 + 3) < 0.5 ? 'rgba(10,22,24,0.12)' : 'rgba(130,160,160,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    for (const dx of [0, -W, W]) x.fillRect(cx - r + dx, cy - r, 2 * r, 2 * r);
  }
  for (let i = 0; i < 26; i++) {
    const sx = 10 + hash(i * 2.3 + 9) * (W - 20);
    const len = 40 + hash(i * 4.1 + 7) * 150;
    const w = 1 + hash(i * 6.7) * 3;
    const g = x.createLinearGradient(0, 18, 0, 18 + len);
    g.addColorStop(0, 'rgba(8,16,18,0.3)');
    g.addColorStop(1, 'rgba(8,16,18,0)');
    x.fillStyle = g;
    x.fillRect(sx, 18, w, len);
  }
  const gf = x.createLinearGradient(0, H * 0.55, 0, H);
  gf.addColorStop(0, 'rgba(5,10,12,0)');
  gf.addColorStop(1, 'rgba(5,10,12,0.35)');
  x.fillStyle = gf;
  x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(239,228,204,0.22)';
  x.fillRect(0, 0, W, 5);
  x.fillStyle = 'rgba(0,0,0,0.35)';
  x.fillRect(0, H - 4, W, 4);
  grain(x, W, H, 0.1, 11);
  return tex(c, true, true);
}

/** the jet's light (V1-H): a private point light that only the outside parts take (the hull, the plinth, the kiosk,
 *  the footing), so nothing inside the walls is lit through them; set by update({ jet }) */
type JetU = { pos: { value: THREE.Vector3 }; col: { value: THREE.Color }; range: { value: number } };
function jetLit<M extends THREE.Material>(m: M, U: JetU): M {
  m.onBeforeCompile = (sh) => {
    const hook = '#include <lights_fragment_begin>';
    if (!sh.fragmentShader.includes(hook)) console.warn('[gh-vault] patch jet light: lights_fragment_begin not found');
    sh.uniforms.uJetPos = U.pos;
    sh.uniforms.uJetCol = U.col;
    sh.uniforms.uJetRange = U.range;
    sh.fragmentShader =
      'uniform vec3 uJetPos;\nuniform vec3 uJetCol;\nuniform float uJetRange;\n' +
      sh.fragmentShader.replace(
        hook,
        `${hook}
  {
    vec3 jv = (viewMatrix * vec4(uJetPos, 1.0)).xyz - geometryPosition;
    float jd = max(length(jv), 1e-3);
    IncidentLight jl;
    jl.direction = jv / jd;
    jl.color = uJetCol * getDistanceAttenuation(jd, uJetRange, 2.0);
    jl.visible = true;
    RE_Direct(jl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }`,
      );
  };
  m.customProgramCacheKey = () => 'gh-jet';
  return m;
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
  /** the jet's light on the outside parts (V1-H2): world point, colour, intensity (candela, as a PointLight), range */
  jet?: { pos: THREE.Vector3; color: THREE.ColorRepresentation; intensity: number; range?: number };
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
  private crackLightOut!: THREE.PointLight;
  private pipeLight: THREE.PointLight;
  private blankMats: THREE.MeshStandardMaterial[] = [];
  /** the blank safes' outline (pinstripe) glows cold-white when `impossible` is up */
  private blankLine = new THREE.MeshStandardMaterial({ color: 0xefe4cc, roughness: 0.6, emissive: new THREE.Color(0.85, 0.92, 1.0), emissiveIntensity: 0 });
  private brassMats: THREE.MeshStandardMaterial[] = [];
  private crate: THREE.Group;
  /** the outer hull's plates, rivets and rods (HULL), part of `walls` */
  readonly hull = new THREE.Group();
  /** the plinth's footprint (world x0..x1, z0..z1): a footing under it meets the sea here */
  readonly foot: { x0: number; x1: number; z0: number; z1: number };
  private jetU: JetU = { pos: { value: new THREE.Vector3() }, col: { value: new THREE.Color(0, 0, 0) }, range: { value: 30 } };
  private packetsU = { value: new Array(8).fill(-1) };

  constructor(o: VaultOpts = {}) {
    const D = this.D;
    const S = VAULT_COLORS;
    const hx = D.halfX;
    const hz = D.halfZ;
    const wt = D.wallT;
    const wh = D.wallH;

    // ---- plinth (the vault stands on a slab; the door rolls in a groove on its apron)
    const plinthMat = jetLit(new THREE.MeshStandardMaterial({ color: S.plinth, roughness: 0.85, envMapIntensity: 0.15 }), this.jetU);
    this.foot = { x0: -(hx + wt + 9), x1: hx + wt + 9, z0: 3 - (hz + wt + 6), z1: 3 + (hz + wt + 6) };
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
      jetLit(new THREE.MeshStandardMaterial({ color: S.cream.clone().multiplyScalar(0.5), roughness: 0.8, envMapIntensity: 0.1 }), this.jetU),
    );
    this.group.add(edge);
    void edgeMat;
    // the rails the round door rolls in on (across the front of the plinth)
    const railMat = jetLit(new THREE.MeshStandardMaterial({ color: S.steelLight, roughness: 0.35, metalness: 0.8, envMapIntensity: 0.4 }), this.jetU);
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
          float rim = pow(max(1.0 - abs(dot(normalize(vN), v)), 0.0), 2.0);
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
      // the outer one sits on the hull's plates (HULL.proud)
      const out = fx < hx + 0.1 ? 0 : HULL.proud - 0.02;
      fl.position.set(fx + (fx < hx + 0.1 ? -0.08 : 0.08) + out, PY, PZ);
      fl.castShadow = true;
      this.pipe.add(fl);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8), darkMat);
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(fx + (fx < hx + 0.1 ? -0.1 : 0.1) + out, PY + Math.sin(a) * 0.32, PZ + Math.cos(a) * 0.32);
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
      const kb = new THREE.Mesh(box(2.4, 2.2, 2.0, 0, 1.1, 0), jetLit(new THREE.MeshStandardMaterial({ color: S.steelDark, roughness: 0.7, envMapIntensity: 0.15 }), this.jetU));
      kb.castShadow = true;
      kb.receiveShadow = true;
      kg.add(kb);
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.2), jetLit(new THREE.MeshStandardMaterial({ map: stripeTexture(), roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.15 }), this.jetU));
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
    // the same crack through to the wall's outer face (mirrored across the wall): the slit the agents leave by, seen
    // from outside in V1-H (the open web); it grows and opens with the inner one, and lights the outer wall and pipe
    {
      const outer = crackGeo.clone();
      outer.applyMatrix4(new THREE.Matrix4().makeTranslation(2 * hx + wt + HULL.proud + 0.008, 0, 0).multiply(new THREE.Matrix4().makeScale(-1, 1, 1)));
      const crackOut = new THREE.Mesh(outer, this.crackMat);
      crackOut.renderOrder = 6;
      crackOut.frustumCulled = false;
      this.pipe.add(crackOut);
      this.crackLightOut = new THREE.PointLight(0xcfe0ff, 0, 12, 2);
      this.crackLightOut.position.set(hx + wt + 0.7, PY + 0.6, PZ);
      this.pipe.add(this.crackLightOut);
    }
    this.pipeLight = new THREE.PointLight(0xffb84a, 0, 7, 2);
    this.pipeLight.position.set(hx - 1.2, PY + 0.4, PZ + 0.8);
    this.pipe.add(this.pipeLight);
    // ---- the outer hull: the +x face plated at the wide shot's scale (HULL), lit by the jet (update({ jet }))
    {
      const H = HULL;
      const x0 = hx + wt;
      const zA = -hz - wt;
      const zB = hz + wt;
      const yTop = wh - 2 * H.lipR - 0.12; // the plates stop under the lip
      const courses = Math.round(yTop / H.course);
      const ch = yTop / courses;
      const T = 0.12; // a plate's thickness (its back sits in the wall, so a tilt never shows it)
      const plates: THREE.BufferGeometry[] = [];
      const rivetM: THREE.Matrix4[] = [];
      const q = new THREE.Quaternion();
      const one = new THREE.Vector3(1, 1, 1);
      let n = 0;
      for (let k = 0; k < courses; k++) {
        const y0 = k * ch;
        const y1 = (k + 1) * ch;
        const off = k % 2 ? H.plate / 2 : 0;
        for (let za = zA - off; za < zB; za += H.plate) {
          const z0 = Math.max(zA, za) + H.gap / 2;
          const z1 = Math.min(zB, za + H.plate) - H.gap / 2;
          if (z1 - z0 < 0.5) continue;
          const pw = z1 - z0;
          const ph = y1 - y0 - H.gap;
          const cz = (z0 + z1) / 2;
          const cy = (y0 + y1) / 2;
          const dz = Math.max(0, Math.abs(PZ - cz) - pw / 2);
          const dy = Math.max(0, Math.abs(PY - cy) - ph / 2);
          const still = Math.hypot(dz, dy) < H.still;
          const a = still ? 0 : (hash(n * 3.3 + 1) - 0.5) * 2 * H.tilt;
          const b = still ? 0 : (hash(n * 5.9 + 2) - 0.5) * 2 * H.tilt;
          q.setFromEuler(new THREE.Euler(0, a, b));
          const m4 = new THREE.Matrix4().compose(new THREE.Vector3(x0 + H.proud - T / 2, cy, cz), q, one);
          const g = new THREE.BoxGeometry(T, ph, pw);
          // each plate its own patch of the texture and its own tint
          const uv = g.getAttribute('uv');
          const du = hash(n * 2.1 + 4);
          for (let i = 0; i < uv.count; i++) uv.setX(i, du + uv.getX(i) * (pw / H.plate));
          const tint = 0.84 + 0.3 * hash(n * 9.7 + 5);
          g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(tint), 3));
          g.applyMatrix4(m4);
          plates.push(g);
          // rivets round the plate, on its face
          const put = (yy: number, zz: number) => rivetM.push(m4.clone().multiply(new THREE.Matrix4().makeTranslation(T / 2, yy, zz)));
          const nz = Math.max(2, Math.round((pw - 2 * H.inset) / H.pitch));
          for (let i = 0; i <= nz; i++) {
            const zz = -pw / 2 + H.inset + (i * (pw - 2 * H.inset)) / nz;
            put(ph / 2 - H.inset, zz);
            put(-ph / 2 + H.inset, zz);
          }
          const ny = Math.max(2, Math.round((ph - 2 * H.inset) / H.pitch));
          for (let i = 1; i < ny; i++) {
            const yy = -ph / 2 + H.inset + (i * (ph - 2 * H.inset)) / ny;
            put(yy, -pw / 2 + H.inset);
            put(yy, pw / 2 - H.inset);
          }
          n++;
        }
      }
      const hullMat = jetLit(new THREE.MeshStandardMaterial({ map: hullTexture(), vertexColors: true, roughness: 0.55, metalness: 0.35, envMapIntensity: 0.25 }), this.jetU);
      const hull = new THREE.Mesh(mergeGeometries(plates)!, hullMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      this.hull.add(hull);
      const rg = new THREE.SphereGeometry(H.rivet, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
      rg.rotateZ(-Math.PI / 2);
      const rivetMat = jetLit(new THREE.MeshStandardMaterial({ color: S.steelLight, roughness: 0.3, metalness: 0.75, envMapIntensity: 0.35 }), this.jetU);
      const rivets = new THREE.InstancedMesh(rg, rivetMat, rivetM.length);
      rivetM.forEach((mm, i) => rivets.setMatrixAt(i, mm));
      rivets.instanceMatrix.needsUpdate = true;
      rivets.computeBoundingSphere();
      this.hull.add(rivets);
      // a round steel lip under the cream cap, a rubbing strake along the foot
      const rodMat = jetLit(new THREE.MeshStandardMaterial({ color: S.steelLight, roughness: 0.26, metalness: 0.8, envMapIntensity: 0.4 }), this.jetU);
      const len = zB - zA;
      const lip = new THREE.CylinderGeometry(H.lipR, H.lipR, len, 20);
      lip.rotateX(Math.PI / 2);
      lip.translate(x0 + H.lipR * 0.6, wh - H.lipR - 0.04, 0);
      const foot = new THREE.CylinderGeometry(H.footR, H.footR, len, 16);
      foot.rotateX(Math.PI / 2);
      foot.translate(x0 + H.proud + H.footR * 0.4, H.footR + 0.02, 0);
      const rods = new THREE.Mesh(mergeGeometries([lip, foot])!, rodMat);
      rods.castShadow = true;
      this.hull.add(rods);
      this.walls.add(this.hull);
    }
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

  /** let a caller's outside part take the jet's light too (V1-H's footing) */
  jetLit<M extends THREE.Material>(m: M) {
    return jetLit(m, this.jetU);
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
    this.crackLightOut.intensity = co * 30;
    // the jet's light on the outside parts (V1-H2): a point, its colour x intensity, its range
    const j = p.jet;
    if (j && j.intensity > 0) {
      this.jetU.pos.value.copy(j.pos);
      this.jetU.col.value.set(j.color).multiplyScalar(j.intensity);
      this.jetU.range.value = j.range ?? 30;
    } else this.jetU.col.value.setRGB(0, 0, 0);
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
