import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { WL } from '../palette.ts';
import { REG, drawStandIn, type Sched, type Stitch, type StitchPlan } from './c-plan.ts';

/**
 * C's STAGE (builder C): where C's panels hang and how they're lit, behind one small interface so the sections
 * don't care whether A's wl-hall / wl-stitch or the stand-ins draw them.
 *
 * STAND-IN until wl-hall and wl-stitch land (wl-a's pinned numbers, 2026-10-05): world metres, x east (west wall
 * 0, east wall 48), y up (floor 0, ceiling 8), z south (north wall z = 0, south wall z = 11, the south windows on
 * it). The hanging is 0.50 m tall, bottom hem at y 1.30. Runs: R1 north wall, cloth faces +z, panel x = world +x
 * (panels 1–4, x 5.5–26); R2 the crossing screen for Panel 5 at world x = 29.0, cloth from z 0.5 to 5.5, front
 * faces WEST (−x), panel x runs north → south (world +z); R3 north wall again, Panel 6 x 31.0–36.5.
 */

export type PanelId = 'p3' | 'p5' | 'p6';

export interface PanelFrame {
  origin: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  normal: THREE.Vector3;
  len: number;
}

/** STAND-IN panel map (wl-hall's RUNS and PANELS, 2026-10-05; wl-hall's panelFrame replaces it) */
export const STAND_PANELS: Record<PanelId, { origin: [number, number, number]; right: [number, number, number]; normal: [number, number, number]; len: number }> = {
  p3: { origin: [16.5, 1.3, 0.07], right: [1, 0, 0], normal: [0, 0, 1], len: 4.5 },
  p5: { origin: [29.0, 1.3, 0.5], right: [0, 0, 1], normal: [-1, 0, 0], len: 5.0 },
  p6: { origin: [31.0, 1.3, 0.07], right: [1, 0, 0], normal: [0, 0, 1], len: 5.5 },
};

export function panelFrame(id: PanelId): PanelFrame {
  const s = STAND_PANELS[id];
  return {
    origin: new THREE.Vector3(...s.origin),
    right: new THREE.Vector3(...s.right),
    up: new THREE.Vector3(0, 1, 0),
    normal: new THREE.Vector3(...s.normal),
    len: s.len,
  };
}

/** world point of a panel-local (x, y), `off` metres out along the cloth's normal (front side) */
export function P(id: PanelId, x: number, y: number, off = 0, out = new THREE.Vector3()) {
  const f = panelFrame(id);
  return out.copy(f.origin).addScaledVector(f.right, x).addScaledVector(f.up, y).addScaledVector(f.normal, off);
}

/**
 * A fixed camera pose that frames a panel-local rectangle (cx, cy centre; w × h metres) square-on, with an
 * optional sideways/vertical angle (yawDeg turns the eye toward +x of the panel, pitchDeg raises it).
 */
export function frameRect(id: PanelId, cx: number, cy: number, w: number, h: number, aspect: number, o: { fov?: number; yawDeg?: number; pitchDeg?: number; margin?: number; room?: number } = {}) {
  const fov = o.fov ?? 30;
  const m = o.margin ?? 1.08;
  // `room`: the bottom fraction of the frame kept clear for the read-along line (the rect sits above it)
  const room = o.room ?? 0;
  const t = Math.tan(((fov / 2) * Math.PI) / 180);
  const dH = (h * m) / (1 - room) / (2 * t);
  const dW = (w * m) / (2 * t * aspect);
  const d = Math.max(dH, dW);
  const FH = 2 * t * d;
  const f = panelFrame(id);
  const target = P(id, cx, cy - (room * FH) / 2);
  const yaw = ((o.yawDeg ?? 0) * Math.PI) / 180;
  const pitch = ((o.pitchDeg ?? 0) * Math.PI) / 180;
  const dir = f.normal.clone().multiplyScalar(Math.cos(yaw) * Math.cos(pitch)).addScaledVector(f.right, -Math.sin(yaw) * Math.cos(pitch)).addScaledVector(f.up, Math.sin(pitch));
  const pos = target.clone().addScaledVector(dir, d);
  return { pos, target, focus: d, fov };
}

// ------------------------------------------------------------------ STAND-IN hall and cloth

/** STAND-IN: lime-wash walls, oak floor, the hanging as a lit canvas, a low sun */
export class StandInStage {
  readonly group = new THREE.Group();
  readonly sun: THREE.DirectionalLight;
  readonly fill: THREE.HemisphereLight;
  private cloths = new Map<PanelId, { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; plan: StitchPlan; sched: Sched; len: number; mesh: THREE.Mesh; back: boolean; backThreads: Stitch[]; lastT: number; backCv?: HTMLCanvasElement; backTex?: THREE.CanvasTexture }>();
  static PPM = 900;
  /** STAND-IN backlit amount 0..1: the back's travelling threads show through the front as soft shadow */
  backlit = 0;
  static PAD = 0.0;

  constructor(cin: Cinema) {
    const env = (m: THREE.MeshStandardMaterial, k = 0.05) => {
      m.envMap = cin.envMap;
      m.envMapIntensity = k;
      return m;
    };
    const wallM = env(new THREE.MeshStandardMaterial({ color: WL.limewash, roughness: 0.95 }));
    const floorM = env(new THREE.MeshStandardMaterial({ color: WL.oak, roughness: 0.7 }));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(48, 11), floorM);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(24, 0, 5.5);
    floor.receiveShadow = true;
    const north = new THREE.Mesh(new THREE.PlaneGeometry(48, 8), wallM);
    north.position.set(24, 4, 0);
    north.receiveShadow = true;
    const south = new THREE.Mesh(new THREE.PlaneGeometry(48, 8), wallM);
    south.rotation.y = Math.PI;
    south.position.set(24, 4, 11);
    const east = new THREE.Mesh(new THREE.PlaneGeometry(11, 8), wallM);
    east.rotation.y = -Math.PI / 2;
    east.position.set(48, 4, 5.5);
    const west = new THREE.Mesh(new THREE.PlaneGeometry(11, 8), wallM);
    west.rotation.y = Math.PI / 2;
    west.position.set(0, 4, 5.5);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(48, 11), wallM);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(24, 8, 5.5);
    // the rail along the north wall and over the crossing beam
    const oakM = env(new THREE.MeshStandardMaterial({ color: WL.oak, roughness: 0.6 }));
    const rail = new THREE.Mesh(new THREE.BoxGeometry(37, 0.06, 0.06), oakM);
    rail.position.set(5.5 + 18.5, 1.86, 0.06);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 5.6), oakM);
    beam.position.set(29.0, 1.9, 2.9);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.97, 0.14), oakM);
    post.position.set(29.0, 0.98, 5.65);
    this.group.add(floor, north, south, east, west, ceil, rail, beam, post);
    this.sun = new THREE.DirectionalLight(WL.dawn, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -8;
    this.sun.shadow.camera.right = 8;
    this.sun.shadow.camera.top = 6;
    this.sun.shadow.camera.bottom = -6;
    this.group.add(this.sun, this.sun.target);
    this.fill = new THREE.HemisphereLight(WL.skylight, WL.oak, 0.7);
    this.group.add(this.fill);
  }

  /** add a panel's cloth (front; `back` also shows the reversed back, for the crossing screen) */
  addPanel(id: PanelId, plan: StitchPlan, sched: Sched, cin: Cinema, o: { back?: boolean; backThreads?: Stitch[] } = {}) {
    const ppm = StandInStage.PPM;
    const back = o.back ?? false;
    const len = panelFrame(id).len;
    const H = REG.h;
    const cv = document.createElement('canvas');
    cv.width = Math.round(len * ppm);
    cv.height = Math.round(H * ppm);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, side: back ? THREE.DoubleSide : THREE.FrontSide });
    m.envMap = cin.envMap;
    m.envMapIntensity = 0.06;
    const geo = new THREE.PlaneGeometry(len, H, 64, 4);
    // a gentle sag between the tapes
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const u = (x + len / 2) / 0.6;
      pos.setZ(i, 0.012 * (1 - Math.abs(Math.cos(u * Math.PI))) * (0.5 - y / H));
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, m);
    mesh.receiveShadow = true;
    const f = panelFrame(id);
    const c = P(id, len / 2, H / 2);
    mesh.position.copy(c);
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.right, f.up, f.normal));
    this.group.add(mesh);
    const entry: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; plan: StitchPlan; sched: Sched; len: number; mesh: THREE.Mesh; back: boolean; backThreads: Stitch[]; lastT: number; backCv?: HTMLCanvasElement; backTex?: THREE.CanvasTexture } = { cv, tex, plan, sched, len, mesh, back, backThreads: o.backThreads ?? [], lastT: -1 };
    if (back) {
      // the back of the cloth: its own mirrored canvas on a second face, a hair behind the front
      const bcv = document.createElement('canvas');
      bcv.width = cv.width;
      bcv.height = cv.height;
      const btex = new THREE.CanvasTexture(bcv);
      btex.colorSpace = THREE.SRGBColorSpace;
      const bm = new THREE.MeshStandardMaterial({ map: btex, roughness: 0.92, side: THREE.BackSide });
      bm.envMap = cin.envMap;
      bm.envMapIntensity = 0.06;
      // the back face shows the canvas mirrored by the geometry already; draw it un-mirrored
      const bmesh = new THREE.Mesh(geo, bm);
      bmesh.position.copy(mesh.position).addScaledVector(f.normal, -0.002);
      bmesh.quaternion.copy(mesh.quaternion);
      this.group.add(bmesh);
      m.side = THREE.FrontSide;
      entry.backCv = bcv;
      entry.backTex = btex;
    }
    this.cloths.set(id, entry);
    return mesh;
  }

  /** redraw the stand-in cloths at time t (call from prepare) */
  draw(t: number) {
    for (const [, c] of this.cloths) {
      const key = t + this.backlit * 1000;
      if (Math.abs(c.lastT - key) < 1e-4) continue;
      c.lastT = key;
      const g = c.cv.getContext('2d')!;
      g.fillStyle = WL.linen;
      g.fillRect(0, 0, c.cv.width, c.cv.height);
      // the borders (D's), plain bands for now
      const ppm = StandInStage.PPM;
      g.fillStyle = WL.linenDeep;
      g.globalAlpha = 0.35;
      g.fillRect(0, c.cv.height - 0.08 * ppm, c.cv.width, 0.004 * ppm);
      g.fillRect(0, 0.08 * ppm, c.cv.width, 0.004 * ppm);
      g.globalAlpha = 1;
      drawStandIn(g, c.plan, c.sched, t, ppm, c.len, REG.h);
      if (this.backlit > 0.01 && c.backThreads.length) {
        // the sun through the linen: the back's threads as soft shadows on the front
        g.save();
        g.filter = `blur(${Math.round(ppm * 0.0015)}px)`;
        drawStandIn(g, { items: c.backThreads.map((it) => ({ ...it, color: '#3a2a1c' })) }, c.sched, t, ppm, c.len, REG.h, false, [], false, 0.6 * this.backlit);
        g.restore();
      }
      c.tex.needsUpdate = true;
      if (c.backCv && c.backTex) {
        const b = c.backCv.getContext('2d')!;
        b.fillStyle = WL.linenDeep;
        b.fillRect(0, 0, c.backCv.width, c.backCv.height);
        // drawn un-mirrored: the BackSide face mirrors it, as the back of a cloth is
        drawStandIn(b, c.plan, c.sched, t, ppm, c.len, REG.h, false, c.backThreads, true);
        c.backTex.needsUpdate = true;
      }
    }
  }

  /** STAND-IN dawn: the sun low in the south-east, warming with t */
  light(t: number) {
    const k = Math.min(1, Math.max(0, (t - 120) / 70));
    this.sun.intensity = 1.6 + 2.2 * k;
    this.sun.color.set(WL.dawn).lerp(new THREE.Color(WL.sun), k);
    this.fill.intensity = 0.5 + 0.4 * k;
  }

  /** aim the sun at a point from the south-east (a low raking light) */
  aimSun(at: THREE.Vector3, elevDeg = 14, fromEastDeg = 35) {
    const e = (elevDeg * Math.PI) / 180;
    const a = (fromEastDeg * Math.PI) / 180;
    const dir = new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    this.sun.position.copy(at).addScaledVector(dir, 10);
    this.sun.target.position.copy(at);
  }
}

/**
 * A museum lectern (builder C's prop): an oak post on a foot, a sloped top that holds a label tilted up toward the
 * visitor. `at` is the floor point under its centre, `yaw` the direction its reader stands (0 = +z, −π/2 = −x).
 * Returns the group and where to put the label (its centre on the sloped top, and the label's yaw and pitch).
 */
export function lectern(cin: Cinema, at: THREE.Vector3, yaw: number, o: { top?: number; tilt?: number; w?: number; d?: number } = {}) {
  const top = o.top ?? 1.02;
  const tilt = o.tilt ?? 0.62;
  const w = o.w ?? 0.4;
  const d = o.d ?? 0.3;
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: WL.oak, roughness: 0.55 });
  m.envMap = cin.envMap;
  m.envMapIntensity = 0.08;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.3), m);
  foot.position.y = 0.02;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, top - 0.06, 0.07), m);
  post.position.y = (top - 0.06) / 2 + 0.04;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.025, d), m);
  slab.position.set(0, top, 0);
  slab.rotation.x = tilt; // the near edge (toward +z, the reader) lower
  const lip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, 0.012), m);
  lip.position.set(0, top - Math.sin(tilt) * d * 0.5 + 0.005, Math.cos(tilt) * d * 0.5);
  lip.rotation.x = tilt;
  for (const p of [foot, post, slab, lip]) p.castShadow = p.receiveShadow = true;
  g.add(foot, post, slab, lip);
  g.position.copy(at);
  g.rotation.y = yaw;
  g.updateMatrixWorld(true);
  // the label lies on the slab's top face
  const labelPos = new THREE.Vector3(0, top + 0.0125 * Math.cos(tilt), 0.0125 * Math.sin(tilt)).applyMatrix4(g.matrixWorld);
  return { group: g, labelPos, labelYaw: yaw, labelPitch: -(Math.PI / 2 - tilt) };
}
