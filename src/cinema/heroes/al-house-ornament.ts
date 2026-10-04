import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { hash } from '../kit/anim.ts';
import { AL } from '../songs/alarm/palette.ts';

/**
 * THE TRANQUIL's ornament (internal to heroes/al-house.ts; builder A). A 1920s "atmospheric" picture palace
 * dresses its side walls as a Mediterranean courtyard at night under the painted sky: plaster house fronts
 * with tiled eaves, arched windows lit from within, shutters and wrought-iron balconettes, cypresses and urns
 * against the stars. Its proscenium is gilt plaster: bead-and-reel and egg-and-dart running round the opening,
 * fluted columns, and gilding that has gone a little dark in the recesses.
 *
 *   giltPatina(cin, o)          gilt with a mottled patina (metres-UV: repeats every metre)
 *   runAlong(path, spec, mat)   instanced ornament along a THREE.Path (bead-and-reel, egg-and-dart, dentils)
 *   Facade(cin, o)              one courtyard bay (local: wall at z = 0, +z into the room, centred on x = 0)
 *   flutedColumn(r, h, n)       a fluted column shaft
 *   houseGlow                   uniforms the facades read: the house lights' level (al-house sets it per frame)
 */

export const houseGlow = { uGlow: { value: 0.05 } };

// ---------------------------------------------------------------- materials
let patinaTex: THREE.CanvasTexture | null = null;
function patina(): THREE.CanvasTexture {
  if (patinaTex) return patinaTex;
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#e8e8e8';
  c.fillRect(0, 0, 512, 512);
  // mottled tarnish and rubbed-bright highlights (tileable: wrap the blobs)
  for (let i = 0; i < 900; i++) {
    const x = hash(i * 1.37) * 512;
    const y = hash(i * 2.91) * 512;
    const r = 4 + 40 * Math.pow(hash(i * 3.3), 2);
    const dark = hash(i * 5.7) < 0.62;
    for (const ox of [-512, 0, 512])
      for (const oy of [-512, 0, 512]) {
        const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        g.addColorStop(0, dark ? 'rgba(70,58,40,0.16)' : 'rgba(255,255,255,0.14)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g;
        c.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r);
      }
  }
  patinaTex = new THREE.CanvasTexture(cv);
  patinaTex.colorSpace = THREE.SRGBColorSpace;
  patinaTex.wrapS = patinaTex.wrapT = THREE.RepeatWrapping;
  return patinaTex;
}
export function giltPatina(cin: Cinema, o: { rough?: number; dark?: boolean; env?: number } = {}) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(o.dark ? AL.giltDark : AL.gilt),
    map: patina(),
    metalness: 0.92,
    roughness: o.rough ?? 0.34,
    envMap: cin.envMap,
    envMapIntensity: o.env ?? 0.2,
  });
}
/** plaster that takes a little of the house's general glow (the room is never pitch black where a facade is) */
export function glowPlaster(cin: Cinema, hex: string, k = 0.5) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).multiplyScalar(k), roughness: 0.9, envMap: cin.envMap, envMapIntensity: 0.01 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = houseGlow.uGlow;
    sh.fragmentShader = 'uniform float uGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * uGlow * vec3(1.0, 0.82, 0.62);');
  };
  m.customProgramCacheKey = () => 'al-glow-plaster';
  return m;
}

// ---------------------------------------------------------------- ornament runs
export type RunKind = 'bead' | 'egg' | 'dentil';
/** instanced ornament along a path in the xy plane (at z), facing +z; returns the instanced meshes */
export function runAlong(path: THREE.Curve<THREE.Vector2>, kind: RunKind, mat: THREE.Material, o: { z: number; size: number; y0?: number }) {
  const len = path.getLength();
  const s = o.size;
  const step = kind === 'bead' ? s * 3.2 : kind === 'egg' ? s * 2.4 : s * 1.8;
  const n = Math.floor(len / step);
  const out: THREE.InstancedMesh[] = [];
  const geoA =
    kind === 'bead'
      ? new THREE.SphereGeometry(s, 10, 8)
      : kind === 'egg'
        ? (() => {
            // an egg in its cup: a half-ellipsoid inside a raised rim
            const g = new THREE.SphereGeometry(s, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2);
            g.rotateX(Math.PI / 2);
            g.scale(0.62, 1, 0.55);
            return g;
          })()
        : new THREE.BoxGeometry(s, s * 1.4, s * 0.9);
  const geoB =
    kind === 'bead'
      ? (() => {
          const g = new THREE.CylinderGeometry(s * 0.42, s * 0.42, s * 1.25, 10);
          g.scale(1, 1, 0.8);
          return g;
        })()
      : kind === 'egg'
        ? (() => {
            const g = new THREE.ConeGeometry(s * 0.18, s * 1.5, 6);
            g.rotateZ(Math.PI);
            return g;
          })()
        : null;
  const A = new THREE.InstancedMesh(geoA, mat, n);
  const B = geoB ? new THREE.InstancedMesh(geoB, mat, n) : null;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const p = path.getPointAt(u);
    const tg = path.getTangentAt(u);
    const ang = Math.atan2(tg.y, tg.x);
    // A: the element sits across the run (its long axis perpendicular to the tangent)
    q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang + Math.PI / 2);
    m4.compose(new THREE.Vector3(p.x, p.y + (o.y0 ?? 0), o.z), q, new THREE.Vector3(1, 1, 1));
    A.setMatrixAt(i, m4);
    if (B) {
      const u2 = Math.min(1, (i + 1) / n);
      const p2 = path.getPointAt(u2);
      const t2 = path.getTangentAt(u2);
      const a2 = Math.atan2(t2.y, t2.x);
      q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), kind === 'bead' ? a2 : a2 + Math.PI / 2);
      m4.compose(new THREE.Vector3(p2.x, p2.y + (o.y0 ?? 0), o.z - s * 0.1), q, new THREE.Vector3(1, 1, 1));
      B.setMatrixAt(i, m4);
    }
  }
  out.push(A);
  if (B) out.push(B);
  return out;
}

/** the proscenium opening's edge as an open path (up the left side, over the top, down the right) */
export function openingPath(w: number, h: number, r: number) {
  const p = new THREE.Path();
  p.moveTo(-w / 2, 0);
  p.lineTo(-w / 2, h - r);
  p.quadraticCurveTo(-w / 2, h, -w / 2 + r, h);
  p.lineTo(w / 2 - r, h);
  p.quadraticCurveTo(w / 2, h, w / 2, h - r);
  p.lineTo(w / 2, 0);
  return p;
}

/** a fluted column shaft (radius r, height h, n flutes), base at y = 0 */
export function flutedColumn(r: number, h: number, n = 20) {
  const g = new THREE.CylinderGeometry(r, r * 1.04, h, n * 6, 1, false);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const rr = Math.hypot(x, z);
    if (rr < 1e-6) continue;
    const f = 1 - 0.06 * Math.pow(Math.max(0, Math.cos(a * n)), 0.6);
    p.setX(i, x * f);
    p.setZ(i, z * f);
  }
  g.computeVertexNormals();
  g.translate(0, h / 2, 0);
  return g;
}

// ---------------------------------------------------------------- the courtyard facade
const OCHRE = '#C9A06A';
const TERRACOTTA = '#8E4A30';
const SHUTTER = '#304638';
const IRON = '#161412';
const CYPRESS = '#17221A';

function archShape(w: number, h: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h - w / 2);
  s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
  s.lineTo(-w / 2, 0);
  return s;
}

let windowTex: THREE.CanvasTexture | null = null;
/** a warm room seen through glass: a lamp's glow, a curtain's edge, the mullions' shadow */
function windowGlow() {
  if (windowTex) return windowTex;
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 384;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(150, 250, 10, 128, 220, 260);
  g.addColorStop(0, '#ffd9a0');
  g.addColorStop(0.5, '#e08a3a');
  g.addColorStop(1, '#5a2410');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 384);
  // a curtain gathered at the left
  c.fillStyle = 'rgba(80,20,10,0.55)';
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(70, 160, 30, 384);
  c.lineTo(0, 384);
  c.fill();
  windowTex = new THREE.CanvasTexture(cv);
  windowTex.colorSpace = THREE.SRGBColorSpace;
  return windowTex;
}

export interface FacadeOpts {
  /** bay width (m) */
  w?: number;
  /** the wall's base and the eave's height (m) */
  y0?: number;
  y1?: number;
  /** how many arched windows */
  windows?: number;
  seed?: number;
}

/** one courtyard bay: a plaster house front, tiled eave, arched windows lit within, shutters, balconettes */
export class Facade {
  readonly group = new THREE.Group();
  readonly windowMat: THREE.MeshStandardMaterial;
  constructor(cin: Cinema, o: FacadeOpts = {}) {
    const G = this.group;
    const w = o.w ?? 6.2;
    const y0 = o.y0 ?? 5.4;
    const y1 = o.y1 ?? 12.6;
    const seed = o.seed ?? 1;
    const plasterM = glowPlaster(cin, OCHRE, 0.5);
    const trimM = glowPlaster(cin, '#E3CFA8', 0.55);
    const tileM = new THREE.MeshStandardMaterial({ color: new THREE.Color(TERRACOTTA).multiplyScalar(0.7), roughness: 0.7, envMap: cin.envMap, envMapIntensity: 0.04 });
    const ironM = new THREE.MeshStandardMaterial({ color: new THREE.Color(IRON), roughness: 0.5, metalness: 0.6, envMap: cin.envMap, envMapIntensity: 0.1 });
    const shutM = new THREE.MeshStandardMaterial({ color: new THREE.Color(SHUTTER).multiplyScalar(0.6), roughness: 0.7, envMap: cin.envMap, envMapIntensity: 0.03 });
    this.windowMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0, 0, 0), emissive: new THREE.Color(1, 1, 1), emissiveMap: windowGlow(), emissiveIntensity: 1.2, roughness: 0.2 });
    // the house front (it stands proud of the theatre wall), a string course, quoins
    const front = new THREE.Mesh(new THREE.BoxGeometry(w, y1 - y0, 0.35), plasterM);
    front.position.set(0, (y0 + y1) / 2, 0.175);
    G.add(front);
    const string = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.16, 0.48), trimM);
    string.position.set(0, y0 + 0.08, 0.24);
    G.add(string);
    for (const sx of [-1, 1])
      for (let k = 0; k < 9; k++) {
        const q = new THREE.Mesh(new THREE.BoxGeometry(k % 2 ? 0.34 : 0.5, 0.3, 0.42), trimM);
        q.position.set(sx * (w / 2 - (k % 2 ? 0.17 : 0.25)), y0 + 0.5 + k * 0.42, 0.21);
        G.add(q);
      }
    // the eave: a moulded cornice on corbels, a sloping roof of barrel tiles
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.22, 0.85), trimM);
    cornice.position.set(0, y1 + 0.11, 0.42);
    G.add(cornice);
    const corbel = new THREE.BoxGeometry(0.14, 0.22, 0.5);
    const cor = new THREE.InstancedMesh(corbel, trimM, Math.floor(w / 0.45));
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < cor.count; i++) {
      m4.makeTranslation(-w / 2 + 0.2 + i * 0.45, y1 - 0.11, 0.6);
      cor.setMatrixAt(i, m4);
    }
    G.add(cor);
    const rows = 4;
    const cols = Math.floor((w + 0.4) / 0.24);
    const tileG = new THREE.CylinderGeometry(0.12, 0.13, 0.42, 10, 1, true, 0, Math.PI);
    tileG.rotateX(Math.PI / 2);
    const tiles = new THREE.InstancedMesh(tileG, tileM, rows * cols);
    const pitch = 0.42;
    const q = new THREE.Quaternion();
    let n = 0;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const x = -w / 2 - 0.2 + (c + 0.5) * 0.24;
        const z = 0.85 - r * 0.34;
        const y = y1 + 0.26 + r * 0.34 * Math.tan(pitch);
        q.setFromEuler(new THREE.Euler(-pitch, 0, c % 2 ? Math.PI : 0));
        const yo = c % 2 ? 0.03 : 0;
        m4.compose(new THREE.Vector3(x, y + yo, z), q, new THREE.Vector3(1, 1, 1 + 0.06 * hash(seed + r * 9 + c)));
        tiles.setMatrixAt(n++, m4);
      }
    G.add(tiles);
    // the windows: arched openings (a recess frame), lit rooms within, shutters folded back, balconettes
    const nw = o.windows ?? 2;
    for (let i = 0; i < nw; i++) {
      const x = nw === 1 ? 0 : -w / 2 + (w / nw) * (i + 0.5);
      const ww = 1.1;
      const wh = 2.3;
      const wy = y0 + 2.2 + (hash(seed * 7 + i) - 0.5) * 0.3;
      const recess = new THREE.Shape();
      recess.moveTo(-ww / 2 - 0.22, -0.18);
      recess.lineTo(ww / 2 + 0.22, -0.18);
      recess.lineTo(ww / 2 + 0.22, wh - ww / 2);
      recess.absarc(0, wh - ww / 2, ww / 2 + 0.22, 0, Math.PI, false);
      recess.lineTo(-ww / 2 - 0.22, -0.18);
      recess.holes.push(archShape(ww, wh) as unknown as THREE.Path);
      const surround = new THREE.Mesh(new THREE.ExtrudeGeometry(recess, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 20 }), trimM);
      surround.position.set(x, wy, 0.35);
      G.add(surround);
      const glass = new THREE.Mesh(new THREE.ShapeGeometry(archShape(ww, wh), 20), this.windowMat);
      // ShapeGeometry UVs are in metres: map them onto the window texture
      const uv = glass.geometry.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / ww + 0.5, uv.getY(k) / wh);
      glass.position.set(x, wy, 0.3);
      G.add(glass);
      // mullions
      const mull = new THREE.Mesh(new THREE.BoxGeometry(0.05, wh - 0.1, 0.05), ironM);
      mull.position.set(x, wy + (wh - 0.1) / 2, 0.33);
      const tran = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.05, 0.05), ironM);
      tran.position.set(x, wy + wh - ww / 2, 0.33);
      G.add(mull, tran);
      // shutters, folded back against the wall, louvred
      for (const sx of [-1, 1]) {
        const sh = new THREE.Group();
        const panel = new THREE.Mesh(new THREE.BoxGeometry(ww / 2, wh - ww / 2, 0.04), shutM);
        panel.position.set((sx * ww) / 4, (wh - ww / 2) / 2, 0);
        sh.add(panel);
        for (let k = 0; k < 12; k++) {
          const lv = new THREE.Mesh(new THREE.BoxGeometry(ww / 2 - 0.06, 0.02, 0.05), shutM);
          lv.position.set((sx * ww) / 4, 0.1 + k * ((wh - ww / 2 - 0.2) / 11), 0.02);
          lv.rotation.x = 0.5;
          sh.add(lv);
        }
        sh.position.set(x + sx * (ww / 2 + 0.24), wy, 0.4);
        sh.rotation.y = sx * -1.35;
        G.add(sh);
      }
      // the balconette: a slab on brackets, iron bars and a rail
      const slab = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.6, 0.1, 0.5), trimM);
      slab.position.set(x, wy - 0.05, 0.6);
      G.add(slab);
      const nb = 11;
      const bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.75, 6), ironM, nb + 4);
      for (let k = 0; k < nb; k++) {
        m4.makeTranslation(x - (ww + 0.5) / 2 + (k / (nb - 1)) * (ww + 0.5), wy + 0.37, 0.83);
        bars.setMatrixAt(k, m4);
      }
      for (let k = 0; k < 4; k++) {
        m4.makeTranslation(x + (k < 2 ? -1 : 1) * (ww + 0.5) / 2, wy + 0.37, 0.4 + (k % 2) * 0.25);
        bars.setMatrixAt(nb + k, m4);
      }
      G.add(bars);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.56, 0.04, 0.05), ironM);
      rail.position.set(x, wy + 0.76, 0.83);
      G.add(rail);
      // a scroll of ironwork: a ring under the rail
      const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.01, 6, 24), ironM);
      scroll.position.set(x, wy + 0.42, 0.84);
      G.add(scroll);
      // a pot of geraniums on the balconette (dark leaves, a few red flowers)
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.16, 12), tileM);
      pot.position.set(x + 0.4, wy + 0.08, 0.62);
      const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: new THREE.Color('#1d2a18'), roughness: 0.8 }));
      leaves.position.set(x + 0.4, wy + 0.24, 0.62);
      leaves.scale.set(1.2, 0.8, 1);
      G.add(pot, leaves);
    }
    // a lantern on an iron bracket beside the first window
    const lant = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.24, 6), this.windowMat);
    lant.position.set(-w / 2 + 0.75, y0 + 1.25, 0.75);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.4), ironM);
    arm.position.set(-w / 2 + 0.75, y0 + 1.42, 0.55);
    G.add(lant, arm);
  }
  /** the windows' and lantern's glow (0..) */
  glow(k: number) {
    this.windowMat.emissiveIntensity = k;
  }
}

/** a cypress: a tall dark flame of foliage on a short trunk, base at y = 0 */
export function cypress(cin: Cinema, h: number, seed = 1) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const r = Math.sin(Math.PI * Math.pow(u, 0.75)) * (0.42 + 0.06 * Math.sin(u * 31 + seed)) * (1 - u * 0.25);
    pts.push(new THREE.Vector2(Math.max(0.001, r), u * h));
  }
  const g = new THREE.LatheGeometry(pts, 18);
  // ruffle the silhouette (tufts)
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.16 * Math.sin(a * 5 + y * 3.1 + seed) * Math.sin(y * 2.3 + seed * 2);
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color(CYPRESS), roughness: 0.85, envMap: cin.envMap, envMapIntensity: 0.02 }));
  return m;
}

/** a terracotta urn on a plinth, base at y = 0 */
export function urn(cin: Cinema) {
  const g = new THREE.LatheGeometry(
    [new THREE.Vector2(0.0, 0), new THREE.Vector2(0.14, 0), new THREE.Vector2(0.12, 0.06), new THREE.Vector2(0.08, 0.12), new THREE.Vector2(0.22, 0.32), new THREE.Vector2(0.2, 0.48), new THREE.Vector2(0.24, 0.54), new THREE.Vector2(0.2, 0.56)],
    24,
  );
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color(TERRACOTTA).multiplyScalar(0.75), roughness: 0.6, envMap: cin.envMap, envMapIntensity: 0.05 }));
}

/**
 * A theatre box (local: the wall at z = 0, +z into the room, centred on x = 0; heights absolute): a bowed gilt
 * front with a velvet-cushioned rail and rosettes, a corbelled underside ending in a pendant finial, fluted
 * colonettes, a draped arch behind, and a velvet canopy with a gilt crest. `floorY` is the floor's top.
 */
export function theatreBox(cin: Cinema, o: { floorY: number; r?: number; velvet: THREE.Material }) {
  const G = new THREE.Group();
  const r = o.r ?? 1.35;
  const fy = o.floorY;
  const gilt = giltPatina(cin, { rough: 0.36 });
  const bright = giltPatina(cin, { rough: 0.22, env: 0.3 });
  const half = (geo: THREE.BufferGeometry) => geo;
  // the floor and the bowed front
  const floor = new THREE.Mesh(half(new THREE.CylinderGeometry(r, r, 0.12, 40, 1, false, -Math.PI / 2, Math.PI)), glowPlaster(cin, '#6a5238', 0.4));
  floor.position.set(0, fy - 0.06, 0);
  const front = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.97, 0.95, 48, 1, true, -Math.PI / 2, Math.PI), gilt);
  front.position.set(0, fy + 0.4, 0);
  (front.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  const railG = new THREE.TorusGeometry(r, 0.06, 10, 48, Math.PI);
  railG.rotateX(Math.PI / 2);
  const rail = new THREE.Mesh(railG, bright);
  rail.position.set(0, fy + 0.9, 0);
  const cushG = new THREE.TorusGeometry(r - 0.02, 0.085, 10, 48, Math.PI);
  cushG.rotateX(Math.PI / 2);
  const cush = new THREE.Mesh(cushG, o.velvet);
  cush.position.set(0, fy + 0.99, 0);
  const footG = new THREE.TorusGeometry(r * 0.975, 0.05, 8, 48, Math.PI);
  footG.rotateX(Math.PI / 2);
  const foot = new THREE.Mesh(footG, bright);
  foot.position.set(0, fy - 0.08, 0);
  G.add(floor, front, rail, cush, foot);
  // rosettes and a central cartouche on the front
  const rosG = new THREE.SphereGeometry(0.075, 14, 10);
  rosG.scale(1, 1, 0.45);
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / 7) * Math.PI;
    const big = i === 3;
    const m = new THREE.Mesh(rosG, bright);
    m.scale.setScalar(big ? 2.2 : 1);
    m.position.set(Math.sin(a) * (r + 0.02), fy + 0.42, Math.cos(a) * (r + 0.02));
    m.lookAt(Math.sin(a) * 5, fy + 0.42, Math.cos(a) * 5);
    G.add(m);
  }
  // the corbelled underside: a tapering bowl down to a pendant finial
  const under = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, -0.95), new THREE.Vector2(0.08, -0.9), new THREE.Vector2(0.12, -0.78), new THREE.Vector2(0.3, -0.62), new THREE.Vector2(0.75, -0.38), new THREE.Vector2(r, -0.12), new THREE.Vector2(r, 0)], 40, -Math.PI / 2, Math.PI), gilt);
  (under.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  under.position.set(0, fy - 0.12, 0);
  const fin = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), bright);
  fin.position.set(0, fy - 1.12, 0.05);
  G.add(under, fin);
  // the draped arch behind (on the wall)
  const archW = 2.2;
  const archH = 2.9;
  const ring = new THREE.Shape();
  ring.moveTo(-archW / 2 - 0.16, 0);
  ring.lineTo(archW / 2 + 0.16, 0);
  ring.lineTo(archW / 2 + 0.16, archH - archW / 2);
  ring.absarc(0, archH - archW / 2, archW / 2 + 0.16, 0, Math.PI, false);
  ring.lineTo(-archW / 2 - 0.16, 0);
  const hole = new THREE.Path();
  hole.moveTo(-archW / 2, 0);
  hole.lineTo(archW / 2, 0);
  hole.lineTo(archW / 2, archH - archW / 2);
  hole.absarc(0, archH - archW / 2, archW / 2, 0, Math.PI, false);
  hole.lineTo(-archW / 2, 0);
  ring.holes.push(hole);
  const arch = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 24 }), gilt);
  arch.position.set(0, fy, 0.02);
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(archW, archH), new THREE.MeshStandardMaterial({ color: new THREE.Color('#0a0605'), roughness: 1 }));
  dark.position.set(0, fy + archH / 2, 0.015);
  G.add(arch, dark);
  // velvet drapes either side of the arch, gathered with tie-backs
  for (const sx of [-1, 1]) {
    const g = new THREE.PlaneGeometry(0.62, archH, 30, 20);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + 0.31;
      const y = p.getY(i) + archH / 2;
      const v = y / archH;
      const gather = Math.exp(-Math.pow((v - 0.42) / 0.16, 2)) * 0.45;
      const xx = x * (1 - gather);
      p.setXYZ(i, sx * (archW / 2 - 0.05 - xx), y, 0.06 + 0.04 * Math.sin(x * 26 + v * 2) + gather * 0.08);
    }
    g.computeVertexNormals();
    const d = new THREE.Mesh(g, o.velvet);
    d.position.set(0, fy, 0.04);
    (d.material as THREE.Material).side = THREE.DoubleSide;
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.025, 8, 16), bright);
    tie.position.set(sx * (archW / 2 - 0.3), fy + archH * 0.42, 0.14);
    G.add(d, tie);
  }
  // fluted colonettes at the front corners, carrying the canopy
  const top = fy + archH + 0.35;
  for (const sx of [-1, 1]) {
    const c = new THREE.Mesh(flutedColumn(0.075, top - fy - 1.0, 12), gilt);
    c.position.set(sx * (r - 0.12), fy + 1.0, 0.22);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.22), bright);
    cap.position.set(sx * (r - 0.12), top + 0.05, 0.22);
    G.add(c, cap);
  }
  // the canopy: a velvet quarter-dome with a gilt fringe and a sunburst crest
  const can = new THREE.Mesh(new THREE.SphereGeometry(r + 0.1, 32, 12, 0, Math.PI, 0, Math.PI / 2), o.velvet);
  can.scale.set(1, 0.42, 0.62);
  can.position.set(0, top + 0.1, 0);
  const frG = new THREE.TorusGeometry(r + 0.1, 0.035, 8, 48, Math.PI);
  frG.rotateX(Math.PI / 2);
  frG.scale(1, 1, 0.62);
  const fr = new THREE.Mesh(frG, bright);
  fr.position.set(0, top + 0.1, 0);
  G.add(can, fr);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.12 + 0.76 * (i / 8));
    const ray = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.5, 0.03), bright);
    ray.position.set(Math.cos(a) * 0.4, top + 0.62 + Math.sin(a) * 0.32, 0.12);
    ray.rotation.z = a - Math.PI / 2;
    G.add(ray);
  }
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), bright);
  shell.scale.set(1.2, 1, 0.4);
  shell.position.set(0, top + 0.55, 0.12);
  G.add(shell);
  return G;
}
