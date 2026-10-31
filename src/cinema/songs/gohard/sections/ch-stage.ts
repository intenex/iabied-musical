import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOARD, GH } from '../../../heroes/gh-chess.ts';
import { text3d, setText, type Text3D } from '../../../kit/text3d.ts';
import { CHORUS } from '../copy.ts';

/**
 * THE CHORUS STAGE (builder B): everything around the board in the three
 * choruses. The black lacquer table, the Saul Bass backdrop (a red paper
 * wall, black bars that slide on the beat), the vault walls that rise out of
 * the board's edges ("Locked inside a test"), the Professor's placard
 * ("Say it doesn't care") and the two plates of "Call it what you want, it's
 * the same" (the name riffles, the result never changes). Words: copy.ts CHORUS.
 */

export const TABLE_Y = -BOARD.tileH - 0.08 - BOARD.plinthH + 0.01 - 0.03;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const easeOutBack = (x: number, s = 1.7) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);

function paperMat(color: THREE.Color, o: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, envMapIntensity: 0.02, ...o });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWp;
        float sph(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float spn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
          return mix(mix(sph(i), sph(i+vec2(1,0)), f.x), mix(sph(i+vec2(0,1)), sph(i+vec2(1,1)), f.x), f.y); }`,
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat pf = spn(vWp.xy * vec2(9.0, 40.0)) * 0.5 + spn(vWp.xy * 3.0 + vWp.z) * 0.5; diffuseColor.rgb *= 0.9 + 0.2 * pf;');
  };
  m.customProgramCacheKey = () => 'gh-ch-paper-v1';
  return m;
}

// ---------------------------------------------------------------- table + backdrop
export class Stage {
  readonly group = new THREE.Group();
  readonly table: THREE.Mesh;
  readonly wall: THREE.Mesh;
  private wallMat: THREE.MeshStandardMaterial;
  readonly bars: THREE.Mesh[] = [];
  private barMat: THREE.MeshStandardMaterial;
  constructor() {
    this.table = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2),
      new THREE.MeshPhysicalMaterial({ color: 0x060607, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.0 }),
    );
    this.table.position.y = TABLE_Y;
    this.table.receiveShadow = true;
    this.wallMat = paperMat(GH.red.clone(), { emissive: GH.red.clone(), emissiveIntensity: 0.0 });
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), this.wallMat);
    this.wall.position.set(0, 12, -24);
    this.wall.receiveShadow = true;
    this.barMat = paperMat(new THREE.Color(0x0a0a0b), { roughness: 0.8 });
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1, 40, 0.05), this.barMat);
      b.receiveShadow = true;
      this.bars.push(b);
    }
    this.group.add(this.table, this.wall, ...this.bars);
  }
  /**
   * wallGlow: the red wall's own light (0 = only what the spots give it);
   * bars: 0..1 how far the black bars have slid in; barShift: a slide on the beat
   */
  set(p: { wallGlow?: number; wall?: THREE.Color; bars?: number; barShift?: number; t: number }) {
    this.wallMat.color.copy(p.wall ?? GH.red);
    this.wallMat.emissive.copy(p.wall ?? GH.red);
    this.wallMat.emissiveIntensity = p.wallGlow ?? 0.05;
    const n = this.bars.length;
    this.bars.forEach((b, i) => {
      const w = 1.2 + 3.2 * hash(i * 3.7);
      const x0 = -36 + (72 * (i + 0.5)) / n + (hash(i * 9.1) - 0.5) * 6;
      const k = clamp01((p.bars ?? 0) * 1.4 - i * 0.06);
      const from = x0 + (i % 2 === 0 ? -60 : 60);
      b.position.set(from + (x0 - from) * k + (p.barShift ?? 0) * (i % 2 === 0 ? 1 : -1) * (1 + hash(i)), 12, -20 + (i % 3) * 0.8);
      b.scale.x = w;
      b.visible = k > 0.001;
    });
  }
}

// ---------------------------------------------------------------- the vault
const WALL_H = 2.9;
const WALL_T = 0.22;
/** the breach's burst (ch2, ch3; sweep 7 pass 3): a panel flies out at BURST_OUT[0] + BURST_OUT[1] x (1 - its distance
 *  from the burst's centre / radius) units/s, so even the edge ones lead the agents pouring after them (r3: 2-9, the
 *  agents overtook the edge panels as they fell and ran through them); it spreads away from the centre in the wall's
 *  plane at BURST_SPREAD units/s, and its tumble eases in over BURST_SPIN_IN s, so neighbours part before they turn
 *  (r3 tumbled from the first frame and the panels cut through each other, 15 px at 82.8) */
const BURST_OUT = [5, 7] as const;
const BURST_SPREAD = 2.4;
const BURST_SPIN_IN = 0.18;
const panelCache = new Map<string, THREE.BufferGeometry>();
/** a steel wall panel with a rivet in each corner (shared geometry) */
function panelGeo(w: number, h: number) {
  const key = `${w.toFixed(3)}x${h.toFixed(3)}`;
  const hit = panelCache.get(key);
  if (hit) return hit;
  const parts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(w, h, WALL_T).toNonIndexed()];
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    for (const sz of [1, -1]) {
      const r = new THREE.SphereGeometry(0.045, 10, 6).toNonIndexed();
      r.scale(1, 1, 0.55);
      r.translate(sx * (w / 2 - 0.14), sy * (h / 2 - 0.14), sz * (WALL_T / 2));
      parts.push(r);
    }
  }
  for (const p of parts) p.deleteAttribute('uv');
  const g = mergeGeometries(parts, false)!;
  panelCache.set(key, g);
  return g;
}
interface Panel {
  mesh: THREE.Mesh;
  home: THREE.Vector3;
  out: THREE.Vector3;
  wall: number;
  u: number;
  v: number;
}
export class Vault {
  readonly group = new THREE.Group();
  readonly panels: Panel[] = [];
  private mat: THREE.MeshPhysicalMaterial;
  private rimMat: THREE.MeshPhysicalMaterial;
  readonly crack: THREE.Mesh;
  private crackMat: THREE.MeshBasicMaterial;
  private crackGeo: THREE.BufferGeometry;
  readonly inner = BOARD.half + BOARD.frame + 0.12 + 0.06;
  /** the vault door on the far wall: a steel disc, a red ring, the wheel that spins to lock */
  readonly door = new THREE.Group();
  private wheel = new THREE.Group();
  constructor() {
    this.mat = new THREE.MeshPhysicalMaterial({ color: 0x1c1d21, roughness: 0.38, metalness: 0.55, clearcoat: 0.6, envMapIntensity: 0.25 });
    this.rimMat = new THREE.MeshPhysicalMaterial({ color: GH.red.clone(), roughness: 0.3, clearcoat: 1, envMapIntensity: 0.1 });
    const half = this.inner + WALL_T / 2;
    const cols = 6;
    const rows = 3;
    for (let w = 0; w < 4; w++) {
      const yaw = (w * Math.PI) / 2; // 0 far (-z), 1 right (+x), 2 near (+z), 3 left (-x)
      const len = 2 * (half + WALL_T / 2);
      for (let c = 0; c < cols; c++)
        for (let r = 0; r < rows; r++) {
          const pw = len / cols - 0.03;
          const ph = WALL_H / rows - 0.03;
          const g = panelGeo(pw, ph);
          const m = new THREE.Mesh(g, this.mat);
          m.castShadow = true;
          m.receiveShadow = true;
          const lx = -len / 2 + (len / cols) * (c + 0.5);
          const ly = (WALL_H / rows) * (r + 0.5);
          const local = new THREE.Vector3(lx, ly, -half);
          const home = local.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
          const out = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
          m.rotation.y = -yaw;
          this.panels.push({ mesh: m, home, out, wall: w, u: (c + 0.5) / cols, v: (r + 0.5) / rows });
          this.group.add(m);
        }
      // the red lip along the top of each wall
    }
    {
      const steel = new THREE.MeshPhysicalMaterial({ color: 0x2a2c31, roughness: 0.3, metalness: 0.8, clearcoat: 0.5, envMapIntensity: 0.35 });
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.1, 64).rotateX(Math.PI / 2), steel);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.055, 12, 64), this.rimMat);
      ring.position.z = 0.05;
      const bolts: THREE.Mesh[] = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12).rotateX(Math.PI / 2), steel);
        b.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.07);
        bolts.push(b);
      }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 24).rotateX(Math.PI / 2), this.rimMat);
      hub.position.z = 0.12;
      const rimW = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.04, 10, 48), this.rimMat);
      rimW.position.z = 0.16;
      this.wheel.add(hub, rimW);
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.88, 10), this.rimMat);
        sp.rotation.z = (i / 3) * Math.PI;
        sp.position.z = 0.16;
        this.wheel.add(sp);
      }
      this.door.add(disc, ring, this.wheel, ...bolts);
      this.door.traverse((o) => ((o as THREE.Mesh).castShadow = true));
      this.group.add(this.door);
    }
    // the crack: a jagged ribbon of white-hot light on the far wall's inner face
    this.crackGeo = new THREE.BufferGeometry();
    const pts: number[] = [];
    const N = 22;
    let x = 0.4;
    for (let i = 0; i <= N; i++) {
      const y = (i / N) * WALL_H * 0.92;
      x += (hash(i * 5.3) - 0.5) * 0.32;
      const w = 0.035 * (1 - (i / N) * 0.6);
      pts.push(x - w, y, 0, x + w, y, 0);
    }
    const idx: number[] = [];
    for (let i = 0; i < N; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.crackGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.crackGeo.setIndex(idx);
    this.crackMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.8, 2.4), side: THREE.DoubleSide });
    this.crack = new THREE.Mesh(this.crackGeo, this.crackMat);
    this.group.add(this.crack);
  }
  /**
   * rise 0..1 per wall [far, right, near, left]; breach: a burst on a wall
   * (wall index, u along it 0..1, t0, now); crack 0..1 up the far wall
   */
  set(p: { rise: number[]; t: number; breach?: { wall: number; u: number; v?: number; t0: number; radius?: number }[]; crack?: number; crackU?: number; dim?: number; lock?: number }) {
    const t = p.t;
    const lift = (w: number) => {
      const r = clamp01(p.rise[w] ?? 0);
      return (easeOutBack(r, 1.2) - 1) * (WALL_H + 0.6);
    };
    for (const P of this.panels) {
      const y = lift(P.wall);
      let pos = P.home.clone();
      pos.y += TABLE_Y + y;
      let rx = 0;
      let ry = 0;
      let vis = (p.rise[P.wall] ?? 0) > 0.001;
      for (const b of p.breach ?? []) {
        if (b.wall !== P.wall || t < b.t0) continue;
        const d = Math.hypot((P.u - b.u) * 2.2, P.v - (b.v ?? 0.3));
        const R = b.radius ?? 0.75;
        if (d > R) continue;
        const k = t - b.t0 - d * 0.12;
        if (k <= 0) continue;
        const sp = BURST_OUT[1] * (1 - d / R) + BURST_OUT[0];
        // away from the burst's centre in the wall's plane (u runs along the wall's local x)
        const du = (P.u - b.u) * 2.2;
        // never down: the lowest panels would spread into the agents pouring out along the floor
        const dv = Math.max(0, P.v - (b.v ?? 0.3));
        const dl = Math.hypot(du, dv) || 1;
        const along = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), -(P.wall * Math.PI) / 2);
        pos = pos
          .clone()
          .addScaledVector(P.out, sp * k)
          .addScaledVector(along, (BURST_SPREAD * k * du) / dl)
          .add(new THREE.Vector3(0, 3.2 * k - 6 * k * k + (BURST_SPREAD * k * dv) / dl, 0));
        // the tumble's angle grows as k^2 / (k + BURST_SPIN_IN): still at first, then the full rate
        const spin = (k * k) / (k + BURST_SPIN_IN);
        rx = spin * 7 * (hash(P.u * 91 + P.v * 13) - 0.5) * 2;
        ry = spin * 5 * (hash(P.u * 37 + P.v * 71) - 0.5) * 2;
        if (k > 1.6) vis = false;
      }
      P.mesh.position.copy(pos);
      P.mesh.rotation.set(rx, -(P.wall * Math.PI) / 2 + ry, 0);
      P.mesh.visible = vis;
    }
    const farY = lift(0);
    this.door.position.set(0, TABLE_Y + farY + WALL_H * 0.4, -this.inner + 0.03);
    this.door.visible = (p.rise[0] ?? 0) > 0.001 && !(p.breach ?? []).some((b) => b.wall === 0 && t > b.t0);
    this.wheel.rotation.z = -(p.lock ?? 0) * Math.PI * 1.5;
    const c = clamp01(p.crack ?? 0);
    this.crack.visible = c > 0.01 && (p.rise[0] ?? 0) > 0.9;
    this.crack.position.set(-this.inner * 0.98 + (p.crackU ?? 0.55) * 2 * this.inner - 0.4, TABLE_Y + farY + 0.02, -this.inner + 0.01);
    this.crack.scale.set(1, c, 1);
  }
}

// ---------------------------------------------------------------- the Professor's placard
function placardArt(): HTMLCanvasElement {
  const W = 1400;
  const H = 900;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#F2E9D2';
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 6000; i++) {
    c.fillStyle = hash(i * 1.3) > 0.5 ? 'rgba(110,86,50,0.05)' : 'rgba(255,255,255,0.05)';
    c.fillRect(hash(i * 2.1) * W, hash(i * 3.7) * H, 2 + hash(i) * 4, 1 + hash(i * 5) * 2);
  }
  // a prim double rule border
  c.strokeStyle = '#1A1612';
  c.lineWidth = 10;
  c.strokeRect(36, 36, W - 72, H - 72);
  c.lineWidth = 3;
  c.strokeRect(62, 62, W - 124, H - 124);
  c.fillStyle = '#16120E';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const [a, b] = CHORUS.placard;
  c.font = 'italic 500 210px "Fraunces"';
  c.fillText(a, W / 2, 330);
  let size = 200;
  do {
    c.font = `italic 500 ${size}px "Fraunces"`;
    size -= 6;
  } while (c.measureText(b).width > W - 200 && size > 60);
  c.fillText(b, W / 2, 620);
  return cv;
}
function fixArt(): HTMLCanvasElement {
  const W = 900;
  const H = 300;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#C81F18';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#F2E9D2';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  let size = 230;
  do {
    c.font = `900 ${size}px "Big Shoulders Display"`;
    size -= 6;
  } while (c.measureText(CHORUS.placardFix).width > W - 90 && size > 60);
  c.fillText(CHORUS.placardFix, W / 2, H / 2 + 10);
  return cv;
}
const canvasTex = (cv: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

export class Placard {
  readonly group = new THREE.Group();
  private board: THREE.Mesh;
  private strike: THREE.Mesh;
  private fix: THREE.Mesh;
  private hand: THREE.Group;
  readonly W = 2.0;
  readonly H = 1.29;
  constructor() {
    const face = new THREE.MeshStandardMaterial({ map: canvasTex(placardArt()), roughness: 0.85, envMapIntensity: 0.03 });
    const edge = new THREE.MeshStandardMaterial({ color: 0xd8ccb0, roughness: 0.9, envMapIntensity: 0.03 });
    this.board = new THREE.Mesh(new THREE.BoxGeometry(this.W, this.H, 0.03), [edge, edge, edge, edge, face, edge]);
    this.board.castShadow = true;
    this.board.receiveShadow = true;
    // the stick and the gloved hand (black cut paper)
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 12), new THREE.MeshPhysicalMaterial({ color: 0x6b4423, roughness: 0.5, clearcoat: 0.5, envMapIntensity: 0.1 }));
    stick.position.set(0, -this.H / 2 - 1.0, -0.04);
    stick.castShadow = true;
    this.hand = new THREE.Group();
    const glove = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, roughness: 0.55, clearcoat: 0.3, envMapIntensity: 0.15 });
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), glove);
    fist.scale.set(1.25, 1.0, 0.9);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.42, 18), glove);
    cuff.position.set(0.12, -0.27, 0.0);
    cuff.rotation.z = 0.45;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.4, 18), new THREE.MeshPhysicalMaterial({ color: 0x3a3330, roughness: 0.85, envMapIntensity: 0.05 }));
    sleeve.position.set(0.55, -0.98, 0.0);
    sleeve.rotation.z = 0.5;
    this.hand.add(fist, cuff, sleeve);
    this.hand.position.set(0, -this.H / 2 - 0.75, 0.06);
    for (const m of [fist, cuff, sleeve]) m.castShadow = true;
    // the strike: a red cut-paper strip across "DOESN'T CARE"
    this.strike = new THREE.Mesh(new THREE.BoxGeometry(1, 0.075, 0.012), new THREE.MeshStandardMaterial({ color: GH.red, roughness: 0.7, emissive: GH.red, emissiveIntensity: 0.25, envMapIntensity: 0.03 }));
    this.strike.castShadow = true;
    this.fix = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.29, 0.012), [edge, edge, edge, edge, new THREE.MeshStandardMaterial({ map: canvasTex(fixArt()), roughness: 0.75, envMapIntensity: 0.03 }), edge]);
    this.fix.castShadow = true;
    this.group.add(this.board, stick, this.hand, this.strike, this.fix);
  }
  /** show: 0..1 rises into place; strike 0..1 slashes; fix 0..1 the WANTS slip slaps on */
  set(p: { pos: THREE.Vector3; yaw?: number; show: number; strike: number; fix: number; t: number; shake?: number }) {
    const s = p.show;
    this.group.visible = s > 0.001;
    if (!this.group.visible) return;
    const e = easeOutBack(clamp01(s), 1.4);
    const sway = Math.sin(p.t * 1.7) * 0.025 + (p.shake ?? 0) * Math.sin(p.t * 40) * 0.05;
    this.group.position.set(p.pos.x, p.pos.y - (1 - e) * 3.2, p.pos.z);
    this.group.rotation.set(0, p.yaw ?? 0, sway);
    const k = clamp01(p.strike);
    // the strip shoots across the second line, from the left, a hair crooked
    const len = 1.75 * k;
    this.strike.visible = k > 0.001;
    this.strike.scale.x = Math.max(0.001, len);
    this.strike.position.set(-0.875 + len / 2, -0.17, 0.03);
    this.strike.rotation.z = -0.05;
    const f = clamp01(p.fix);
    this.fix.visible = f > 0.001;
    const fe = easeOutBack(f, 2.2);
    this.fix.position.set(0.22, -0.48 + (1 - f) * 0.4, 0.045);
    this.fix.rotation.z = 0.12 - (1 - f) * 0.5;
    this.fix.scale.setScalar(Math.max(0.001, fe));
  }
}

// ---------------------------------------------------------------- the attack laser
/** a thin red beam of light from an attacker to its target (a 60s laser sight) */
export class Laser {
  readonly group = new THREE.Group();
  private core: THREE.Mesh;
  private halo: THREE.Mesh;
  private coreMat: THREE.MeshBasicMaterial;
  private haloMat: THREE.MeshBasicMaterial;
  constructor(color = new THREE.Color(1, 0.16, 0.1)) {
    this.coreMat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(5) });
    this.haloMat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(0.5), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
    const g = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).rotateZ(Math.PI / 2).translate(0.5, 0, 0);
    this.core = new THREE.Mesh(g, this.coreMat);
    this.halo = new THREE.Mesh(g, this.haloMat);
    this.group.add(this.core, this.halo);
  }
  set(p: { from: THREE.Vector3; to: THREE.Vector3; grow: number; amt?: number; width?: number }) {
    const g = clamp01(p.grow);
    this.group.visible = g > 0.001 && (p.amt ?? 1) > 0.001;
    if (!this.group.visible) return;
    const d = p.to.clone().sub(p.from);
    const L = d.length();
    this.group.position.copy(p.from);
    this.group.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
    const w = p.width ?? 0.012;
    this.core.scale.set(L * g, w, w);
    this.halo.scale.set(L * g, w * 4, w * 4);
    this.haloMat.opacity = 0.5 * (p.amt ?? 1);
    this.coreMat.color.setRGB(5 * (p.amt ?? 1), 0.8 * (p.amt ?? 1), 0.5 * (p.amt ?? 1));
  }
}

// ---------------------------------------------------------------- name + result plates
export class Plates {
  readonly group = new THREE.Group();
  readonly nameLabel: Text3D;
  readonly name: Text3D;
  readonly resLabel: Text3D;
  readonly result: Text3D;
  readonly stamp: Text3D;
  private namePlate = new THREE.Group();
  private resPlate = new THREE.Group();
  private stampBox: THREE.Mesh;
  private stampG!: THREE.Group;
  constructor() {
    const black = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, roughness: 0.5, clearcoat: 0.7, envMapIntensity: 0.12 });
    const cream = paperMat(GH.cream.clone(), { roughness: 0.8 });
    const nb = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.15, 0.05), black);
    const rb = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.95, 0.05), cream);
    for (const m of [nb, rb]) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    this.nameLabel = text3d(CHORUS.names.label, { font: 'display700', size: 0.2, color: GH.cream.clone().multiplyScalar(0.7), letterSpacing: 0.2, anchorX: 'left', anchorY: 'middle' });
    this.name = text3d(CHORUS.names.ch1[0], { font: 'display', size: 0.62, color: GH.cream.clone().multiplyScalar(1.05), letterSpacing: 0.03, anchorX: 'left', anchorY: 'middle' });
    this.resLabel = text3d(CHORUS.result.label, { font: 'display700', size: 0.2, color: new THREE.Color(0x3a3128), letterSpacing: 0.2, anchorX: 'left', anchorY: 'middle' });
    this.result = text3d(CHORUS.result.value, { font: 'display', size: 0.56, color: new THREE.Color(0x15110d), letterSpacing: 0.03, anchorX: 'left', anchorY: 'middle' });
    this.stamp = text3d(CHORUS.result.stamp, { font: 'display', size: 0.5, color: GH.red.clone().multiplyScalar(1.3), letterSpacing: 0.12, anchorX: 'center', anchorY: 'middle' });
    this.nameLabel.position.set(-1.9, 0.36, 0.03);
    this.name.position.set(-1.9, -0.1, 0.03);
    this.resLabel.position.set(-1.9, 0.27, 0.03);
    this.result.position.set(-1.9, -0.1, 0.03);
    this.stampBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 0.01), new THREE.MeshBasicMaterial({ color: GH.red.clone().multiplyScalar(1.2), wireframe: false, transparent: true, opacity: 0 }));
    this.namePlate.add(nb, this.nameLabel, this.name);
    this.resPlate.add(rb, this.resLabel, this.result);
    // the SAME stamp: red letters in a rubber-stamp frame, slapped on the right of the plate
    const sg = new THREE.Group();
    const ink = new THREE.MeshBasicMaterial({ color: GH.red.clone().multiplyScalar(1.1) });
    const bw = 1.25;
    const bh = 0.62;
    const th = 0.05;
    for (const [w, h, x, y] of [
      [bw, th, 0, bh / 2],
      [bw, th, 0, -bh / 2],
      [th, bh, -bw / 2, 0],
      [th, bh, bw / 2, 0],
    ])
      sg.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(x, y, 0), ink));
    sg.add(this.stamp);
    this.stamp.position.set(0, -0.01, 0.002);
    sg.position.set(1.35, -0.02, 0.03);
    sg.rotation.z = 0.14;
    this.stampG = sg;
    this.resPlate.add(sg);
    this.group.add(this.namePlate, this.resPlate);
    void this.stampBox;
  }
  /** change the riffling name (prepare only) */
  setName(s: string) {
    setText(this.name, s);
  }
  set(p: { pos: THREE.Vector3; yaw?: number; tilt?: number; show: number; flip: number; stamp: number; scale?: number }) {
    const s = clamp01(p.show);
    this.group.visible = s > 0.001;
    if (!this.group.visible) return;
    this.group.position.copy(p.pos);
    this.group.rotation.set(p.tilt ?? 0, p.yaw ?? 0, 0, 'YXZ');
    this.group.scale.setScalar(p.scale ?? 1);
    const e = easeOutBack(s, 1.5);
    this.namePlate.position.set(0, 0.62 + (1 - e) * 2.5, 0);
    this.resPlate.position.set(0, -0.5 - (1 - e) * 2.5, 0.02);
    // the riffle: the name plate flips over its long axis on each change
    this.namePlate.rotation.x = p.flip * Math.PI * 2;
    const st = clamp01(p.stamp);
    this.stampG.visible = st > 0.001;
    const se = 1 + 1.6 * Math.pow(1 - st, 3);
    this.stampG.scale.setScalar(se);
  }
}
