import * as THREE from 'three';
import type { LumenLines } from './lines.ts';
import { Loft, ORDER, occluderMaterial } from './forms.ts';
import { Form } from './form.ts';
import { GlowQuad } from './glow.ts';
import { ROOM } from './room.ts';
import { RIG, shade } from './light.ts';
import { letterTexture } from './props.ts';

/**
 * LUMEN STAGE PROPS: the table's things in the show's room (room.ts), driven by
 * the blocking's prop states each sub-frame.
 *
 *   laptop   on | dim | closed. The machine: Cherenkov-blue lines, a glowing
 *            screen facing June; it is RIG's main light (RIG.scr).
 *   phone    down (face-down on the table, dark) | up (lit: a notification on a
 *            blue screen). Held: it rides Felix's hand (placePhone(wrist)) and
 *            lights his face from below (RIG.scr2).
 *   glass    the ice cube shrinks with `icecube` (1 → 0; at 0 just water)
 *   mugs, the offer letter lying on the table, June's box with the desk plant.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const BLUE: [number, number, number] = [0.047, 0.198, 1.0];
const LEAF: [number, number, number] = [0.5, 0.86, 0.5];
const WARM: [number, number, number] = [0.95, 0.82, 0.66];
const GLASS: [number, number, number] = [0.82, 0.9, 1.0];
const C: number[] = [];
const Wd: number[] = [];

function pushV(a: number[], v: THREE.Vector3) {
  a.push(v.x, v.y, v.z);
}
function circle(c: THREE.Vector3, r: number, n = 48, a0 = 0, a1 = Math.PI * 2) {
  const a: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = a0 + (a1 - a0) * (i / n);
    a.push(c.x + Math.cos(t) * r, c.y, c.z + Math.sin(t) * r);
  }
  return a;
}

/** the phone's screen copy (book-11's chime) */
export const PHONE_COPY = { app: 'Galvanic', msg: 'Still up? Want me to draft your yes to Galvanic?' };

function phoneTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 512;
  const g = cv.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, '#1d3a8c');
  grd.addColorStop(1, '#0a1640');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 512);
  // a notification card
  g.fillStyle = 'rgba(255,255,255,0.92)';
  const r = 18, x = 18, y = 120, w = 220, h = 112;
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.fill();
  g.fillStyle = '#0a1640';
  g.font = '700 20px "Inter Tight"';
  g.fillText(PHONE_COPY.app, x + 16, y + 32);
  g.font = '400 17px "Inter Tight"';
  const words = PHONE_COPY.msg.split(' ');
  let line = '', ly = y + 58;
  for (const wd of words) {
    if (g.measureText(line + wd).width > w - 32) {
      g.fillText(line, x + 16, ly);
      line = '';
      ly += 22;
    }
    line += wd + ' ';
  }
  g.fillText(line, x + 16, ly);
  g.font = '300 64px "Inter Tight"';
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillText('3:41', 70, 90);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

export interface PropFrame {
  laptop: string;
  phone: string;
  /** the phone's world frame when someone holds it (else it lies on the table) */
  phoneHeld: THREE.Matrix4 | null;
  icecube: number;
  t: number;
}

export class StageProps {
  readonly group = new THREE.Group();
  private mugJ: Form;
  private mugF: Form;
  private glass: Form;
  private pot: Form;
  private carton: Form;
  readonly screenGlow: GlowQuad;
  readonly spill: GlowQuad;
  readonly phoneGlow: GlowQuad;
  readonly phoneSpill: GlowQuad;
  private phoneOcc: THREE.Mesh;
  private phoneBack: GlowQuad;
  private letterText: GlowQuad;
  readonly laptopM = new THREE.Matrix4();
  readonly screenM = new THREE.Matrix4();
  readonly boxM = new THREE.Matrix4();
  readonly phoneM = new THREE.Matrix4();
  private lidOcc: THREE.Mesh;
  /** phone size */
  readonly PW = 0.072;
  readonly PH = 0.15;

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
    const P = ROOM.props;
    const mug = new Loft(0, 0.094, [
      { h: 0, rx: 0.039, rz: 0.039 },
      { h: 0.1, rx: 0.041, rz: 0.041 },
      { h: 1, rx: 0.042, rz: 0.042 },
    ], 0.006, 0.0015);
    this.mugJ = new Form(mug.geometry(10, 36), { minLen: 0.02, step: 0.004 }).addTo(this.group);
    this.mugF = new Form(mug.geometry(10, 36), { minLen: 0.02, step: 0.004 }).addTo(this.group);
    this.mugJ.place(new THREE.Matrix4().makeTranslation(P.mugJune.x, P.mugJune.y, P.mugJune.z));
    this.mugF.place(new THREE.Matrix4().makeTranslation(P.mugFelix.x, P.mugFelix.y, P.mugFelix.z));
    const gl = new Loft(0, 0.1, [
      { h: 0, rx: 0.033, rz: 0.033 },
      { h: 1, rx: 0.038, rz: 0.038 },
    ], 0.004, 0.001);
    this.glass = new Form(gl.geometry(8, 36), { minLen: 0.02, step: 0.004 });
    this.glass.place(new THREE.Matrix4().makeTranslation(P.glass.x, P.glass.y, P.glass.z));
    // laptop
    const Lt = { w: 0.31, d: 0.215, open: 1.86 };
    this.laptopM.compose(P.laptop.pos, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), P.laptop.yaw), V(1, 1, 1));
    this.screenM.copy(this.laptopM).multiply(new THREE.Matrix4().makeTranslation(0, 0.012, -Lt.d / 2)).multiply(new THREE.Matrix4().makeRotationX(-(Lt.open - Math.PI / 2)));
    const base = new THREE.Mesh(new THREE.BoxGeometry(Lt.w, 0.012, Lt.d), occluderMaterial(-0.001));
    base.matrixAutoUpdate = false;
    base.matrix.copy(this.laptopM).multiply(new THREE.Matrix4().makeTranslation(0, 0.006, 0));
    this.lidOcc = new THREE.Mesh(new THREE.BoxGeometry(Lt.w, 0.205, 0.006), occluderMaterial(-0.001));
    this.lidOcc.matrixAutoUpdate = false;
    this.lidOcc.matrix.copy(this.screenM).multiply(new THREE.Matrix4().makeTranslation(0, 0.1025, -0.003));
    this.group.add(base, this.lidOcc);
    this.screenGlow = new GlowQuad({ w: Lt.w - 0.02, h: 0.185, color: new THREE.Color(...BLUE), intensity: 0.55, shape: 'rect', soft: 0.06, side: THREE.FrontSide });
    this.screenGlow.mesh.matrixAutoUpdate = false;
    this.screenGlow.mesh.matrix.copy(this.screenM).multiply(new THREE.Matrix4().makeTranslation(0, 0.104, 0.0015));
    this.spill = new GlowQuad({ w: 0.62, h: 0.5, color: new THREE.Color(...BLUE), intensity: 0.28, soft: 3.0 });
    this.spill.mesh.matrixAutoUpdate = false;
    this.spill.mesh.matrix.copy(this.laptopM).multiply(new THREE.Matrix4().makeTranslation(0, 0.0015, 0.1)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    this.group.add(this.screenGlow.mesh, this.spill.mesh);
    // phone
    this.phoneOcc = new THREE.Mesh(new THREE.BoxGeometry(this.PW, this.PH, 0.008), occluderMaterial(-0.0005));
    this.phoneOcc.matrixAutoUpdate = false;
    this.phoneGlow = new GlowQuad({ w: this.PW - 0.006, h: this.PH - 0.01, color: new THREE.Color(1, 1, 1), intensity: 0, shape: 'rect', soft: 0.02, side: THREE.FrontSide, map: phoneTexture() });
    this.phoneGlow.mesh.matrixAutoUpdate = false;
    this.phoneSpill = new GlowQuad({ w: 0.6, h: 0.6, color: new THREE.Color(...BLUE), intensity: 0, soft: 3.4 });
    this.phoneSpill.mesh.matrixAutoUpdate = false;
    // seen from behind, a lit phone still reads as a slab of blue light (its glow through the case and round the edges)
    this.phoneBack = new GlowQuad({ w: this.PW + 0.01, h: this.PH + 0.01, color: new THREE.Color(...BLUE), intensity: 0, shape: 'rect', soft: 0.12, side: THREE.DoubleSide });
    this.phoneBack.mesh.matrixAutoUpdate = false;
    this.group.add(this.phoneOcc, this.phoneGlow.mesh, this.phoneSpill.mesh, this.phoneBack.mesh);
    // box
    const B = { w: 0.34, d: 0.24, h: 0.19 };
    this.boxM.compose(P.box.pos, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), P.box.yaw), V(1, 1, 1));
    const box = new THREE.Mesh(new THREE.BoxGeometry(B.w, B.h, B.d), occluderMaterial(-0.002));
    box.matrixAutoUpdate = false;
    box.matrix.copy(this.boxM).multiply(new THREE.Matrix4().makeTranslation(0, B.h / 2, 0));
    this.group.add(box);
    const potL = new Loft(0, 0.085, [
      { h: 0, rx: 0.042, rz: 0.042 },
      { h: 0.85, rx: 0.05, rz: 0.05 },
      { h: 0.9, rx: 0.054, rz: 0.054 },
      { h: 1, rx: 0.054, rz: 0.054 },
    ], 0.004, 0.002);
    this.pot = new Form(potL.geometry(8, 32), { minLen: 0.02, step: 0.004 }).addTo(this.group);
    this.pot.place(new THREE.Matrix4().copy(this.boxM).multiply(new THREE.Matrix4().makeTranslation(-0.07, B.h - 0.06, 0.0)));
    // the ice-cream carton (a pint) and the plate: occluders, outlined from the camera
    const cartonL = new Loft(0, 0.105, [
      { h: 0, rx: 0.041, rz: 0.041 },
      { h: 1, rx: 0.046, rz: 0.046 },
    ], 0.003, 0.003);
    this.carton = new Form(cartonL.geometry(6, 32), { minLen: 0.02, step: 0.004 }).addTo(this.group);
    if (P.carton) this.carton.place(new THREE.Matrix4().makeTranslation(P.carton.pos.x, P.carton.pos.y, P.carton.pos.z));
    this.carton.visible = !!P.carton;
    // the letter, lying on the table
    const lw = 0.216, lh = 0.279;
    this.letterText = new GlowQuad({ w: lw, h: lh, color: new THREE.Color(1.0, 0.84, 0.66), intensity: 0.55, shape: 'rect', soft: 0.001, side: THREE.FrontSide, map: letterTexture() });
    this.letterText.mesh.position.copy(P.letter.pos).add(V(0, 0.0012, 0));
    this.letterText.mesh.rotation.set(-Math.PI / 2, 0, P.letter.yaw);
    this.group.add(this.letterText.mesh);
    // the screen is the room's light
    RIG.scr.set(0, 0.104, 0.02).applyMatrix4(this.screenM);
    RIG.scrDir.set(0, 0, 1).transformDirection(this.screenM);
  }

  private strokeForm(L: LumenLines, f: Form, eye: THREE.Vector3, col: [number, number, number], w: number, k: number) {
    for (const c of f.outline(eye)) {
      const n = c.p.length / 3;
      shade(c.p, c.n, n, C, Wd, { scrK: 0.6 });
      if (c.closed) {
        c.p.push(c.p[0], c.p[1], c.p[2]);
        C.push(C[0], C[1], C[2]);
        Wd.push(Wd[0]);
      }
      L.stroke(c.p, c.p.length / 3, { width: w, color: col, intensity: k }, Wd, C);
    }
  }

  /** the phone's world frame: in a hand, or face-down on the table; +Z = its screen side */
  phoneFrame(f: PropFrame) {
    if (f.phoneHeld) return this.phoneM.copy(f.phoneHeld);
    const p = ROOM.props.phone;
    const up = f.phone === 'up';
    // on the table: flat; face-down shows its back (screen side -Y)
    return this.phoneM.compose(p.pos.clone().add(V(0, 0.0045, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(up ? -Math.PI / 2 : Math.PI / 2, 0, p.yaw, 'YXZ')), V(1, 1, 1));
  }

  /** per sub-frame: lights (laptop + phone) and every prop's lines into L */
  draw(L: LumenLines, eye: THREE.Vector3, f: PropFrame) {
    const P = ROOM.props;
    // ── laptop
    const lap = f.laptop === 'closed' ? 0 : f.laptop === 'dim' ? 0.4 : 1;
    this.screenGlow.set(0.55 * lap);
    this.spill.set(0.28 * lap);
    RIG.scrAmt = lap;
    this.lidOcc.visible = lap > 0;
    // ── phone
    const pm = this.phoneFrame(f);
    const lit = f.phone === 'up' ? 1 : 0;
    this.phoneOcc.matrix.copy(pm);
    this.phoneOcc.matrixWorldNeedsUpdate = true;
    this.phoneGlow.mesh.matrix.copy(pm).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.0046));
    this.phoneGlow.mesh.matrixWorldNeedsUpdate = true;
    this.phoneGlow.set(lit * 1.4);
    this.phoneBack.mesh.matrix.copy(pm).multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.0048));
    this.phoneBack.mesh.matrixWorldNeedsUpdate = true;
    this.phoneBack.set(lit * 0.9);
    // its light on whatever is in front of it (Felix's face)
    RIG.scr2.set(0, 0, 0.03).applyMatrix4(pm);
    RIG.scr2Dir.set(0, 0, 1).transformDirection(pm);
    RIG.scr2Amt = lit;
    this.phoneSpill.mesh.matrix.copy(pm).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.004));
    this.phoneSpill.mesh.matrixWorldNeedsUpdate = true;
    // a pool of blue on the table only while it lies there lit
    this.phoneSpill.set(f.phoneHeld ? 0 : lit * 0.06);
    {
      const hw = this.PW / 2, hh = this.PH / 2, r = 0.008;
      const edge: number[] = [];
      for (const [cx, cy, a0] of [[hw - r, hh - r, 0], [-hw + r, hh - r, Math.PI / 2], [-hw + r, -hh + r, Math.PI], [hw - r, -hh + r, Math.PI * 1.5]] as [number, number, number][])
        for (let i = 0; i <= 5; i++) {
          const a = a0 + (i / 5) * (Math.PI / 2);
          pushV(edge, V(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.0045).applyMatrix4(pm));
        }
      edge.push(edge[0], edge[1], edge[2]);
      L.stroke(edge, edge.length / 3, { width: lit ? 1.8 : 1.3, color: lit ? BLUE : WARM, intensity: lit ? 3.2 : 0.5 });
      if (lit) {
        // the back edge too, so the slab reads from any side
        const back: number[] = [];
        for (let i = 0; i < edge.length; i += 3) {
          const v = V(edge[i], edge[i + 1], edge[i + 2]).applyMatrix4(new THREE.Matrix4().copy(pm).invert());
          v.z = -0.0045;
          pushV(back, v.applyMatrix4(pm));
        }
        L.stroke(back, back.length / 3, { width: 1.6, color: BLUE, intensity: 2.4 });
      }
    }
    // ── mugs (cold coffee: no steam at this hour)
    for (const [fm, p, hand] of [[this.mugJ, P.mugJune, 2.3], [this.mugF, P.mugFelix, 0.9]] as [Form, THREE.Vector3, number][]) {
      this.strokeForm(L, fm, eye, WARM, 1.6, 0.8);
      const top = p.clone().setY(p.y + 0.0955);
      L.stroke(circle(top, 0.042, 48), 49, { width: 1.5, color: WARM, intensity: 0.7 });
      L.stroke(circle(top.clone().setY(top.y - 0.016), 0.038, 40), 41, { width: 1.0, color: [1, 0.7, 0.5], intensity: 0.28 });
      const hdl: number[] = [];
      const dx = Math.cos(hand), dz = Math.sin(hand);
      for (let i = 0; i <= 16; i++) {
        const a = -Math.PI / 2 + (i / 16) * Math.PI;
        const rr = 0.041 + 0.022 * Math.cos(a);
        hdl.push(p.x + dx * rr, p.y + 0.05 + Math.sin(a) * 0.028, p.z + dz * rr);
      }
      L.stroke(hdl, 17, { width: 1.9, color: WARM, intensity: 0.65 });
    }
    // ── the glass and what's left of the ice
    {
      const p = P.glass;
      this.strokeForm(L, this.glass, eye, GLASS, 1.4, 0.55);
      const top = p.clone().setY(p.y + 0.1);
      L.stroke(circle(top, 0.038, 48), 49, { width: 1.3, color: GLASS, intensity: 0.6 });
      const wl = p.clone().setY(p.y + 0.062 + 0.004 * (1 - f.icecube));
      L.stroke(circle(wl, 0.0365, 48), 49, { width: 1.0, color: GLASS, intensity: 0.42 });
      const ice = Math.max(0, Math.min(1, f.icecube));
      if (ice > 0.01) {
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, 0.6 + Math.sin(f.t * 0.4) * 0.03, 0.12));
        const s = 0.0125 * Math.cbrt(ice);
        const melt = 0.22 + 0.2 * (1 - ice);
        const cube = (x: number, y: number, z: number) => V(x * s, y * s, z * s).applyQuaternion(q).add(V(p.x, wl.y + s * 0.25 + Math.sin(f.t * 0.7) * 0.0005, p.z));
        const edges: [number[], number[]][] = [
          [[-1, -1, -1], [1, -1, -1]], [[-1, 1, -1], [1, 1, -1]], [[-1, -1, 1], [1, -1, 1]], [[-1, 1, 1], [1, 1, 1]],
          [[-1, -1, -1], [-1, 1, -1]], [[1, -1, -1], [1, 1, -1]], [[-1, -1, 1], [-1, 1, 1]], [[1, -1, 1], [1, 1, 1]],
          [[-1, -1, -1], [-1, -1, 1]], [[1, -1, -1], [1, -1, 1]], [[-1, 1, -1], [-1, 1, 1]], [[1, 1, -1], [1, 1, 1]],
        ];
        for (const [a, b] of edges) {
          const A = cube(a[0] * (1 - melt) + b[0] * melt, a[1] * (1 - melt) + b[1] * melt, a[2] * (1 - melt) + b[2] * melt);
          const Bp = cube(b[0] * (1 - melt) + a[0] * melt, b[1] * (1 - melt) + a[1] * melt, b[2] * (1 - melt) + a[2] * melt);
          const above = (A.y + Bp.y) / 2 > wl.y;
          L.stroke([A.x, A.y, A.z, Bp.x, Bp.y, Bp.z], 2, { width: 1.1, color: [0.9, 0.96, 1.0], intensity: above ? 0.75 : 0.35 });
        }
      }
      L.stroke(circle(p.clone().setY(p.y + 0.0008), 0.046, 48, 0.3, 5.6), 49, { width: 0.9, color: GLASS, intensity: 0.2 });
    }
    // ── the laptop (the machine is blue)
    {
      const M = this.laptopM, S = this.screenM;
      const Pm = (m: THREE.Matrix4, x: number, y: number, z: number) => V(x, y, z).applyMatrix4(m);
      const box = (m: THREE.Matrix4, x0: number, x1: number, y: number, z0: number, z1: number) => {
        const a: number[] = [];
        for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]]) pushV(a, Pm(m, x, y, z));
        return a;
      };
      const hw = 0.155, hd = 0.1075, k = 0.35 + 0.65 * lap;
      L.stroke(box(M, -hw, hw, 0.012, -hd, hd), 5, { width: 1.7, color: BLUE, intensity: 2.2 * k });
      L.stroke(box(M, -hw, hw, 0.0005, -hd, hd), 5, { width: 1.2, color: BLUE, intensity: 1.0 * k });
      for (let r = 0; r < 5; r++) {
        const zz = -hd + 0.03 + r * 0.019;
        for (let kk = 0; kk < 12; kk++) {
          const x0 = -hw + 0.03 + kk * 0.0215 + (r % 2) * 0.006;
          const a = Pm(M, x0, 0.0125, zz), b = Pm(M, x0 + 0.015, 0.0125, zz);
          L.stroke([a.x, a.y, a.z, b.x, b.y, b.z], 2, { width: 0.9, color: BLUE, intensity: 0.75 * k });
        }
      }
      L.stroke(box(M, -0.05, 0.05, 0.0125, hd - 0.075, hd - 0.012), 5, { width: 1.0, color: BLUE, intensity: 0.9 * k });
      if (lap > 0) {
        const sh = 0.205;
        const lidA: number[] = [];
        for (const [x, y] of [[-hw, 0], [hw, 0], [hw, sh], [-hw, sh], [-hw, 0]]) pushV(lidA, Pm(S, x, y, 0.0005));
        L.stroke(lidA, 5, { width: 1.8, color: BLUE, intensity: 2.4 * k });
        // the lid's back (what June's across-the-table close-ups see in the foreground)
        const lidB: number[] = [];
        for (const [x, y] of [[-hw, 0], [hw, 0], [hw, sh], [-hw, sh], [-hw, 0]]) pushV(lidB, Pm(S, x, y, -0.0068));
        L.stroke(lidB, 5, { width: 1.6, color: BLUE, intensity: 1.6 * k });
        for (const [x, y] of [[-hw, sh], [hw, sh]]) {
          const a = Pm(S, x, y, 0.0005), b = Pm(S, x, y, -0.0068);
          L.stroke([a.x, a.y, a.z, b.x, b.y, b.z], 2, { width: 1.4, color: BLUE, intensity: 1.4 * k });
        }
        const scrA: number[] = [];
        for (const [x, y] of [[-hw + 0.01, 0.012], [hw - 0.01, 0.012], [hw - 0.01, sh - 0.01], [-hw + 0.01, sh - 0.01], [-hw + 0.01, 0.012]]) pushV(scrA, Pm(S, x, y, 0.0012));
        L.stroke(scrA, 5, { width: 1.0, color: BLUE, intensity: 1.2 * k });
        for (let r = 0; r < 9; r++) {
          const y = sh - 0.03 - r * 0.017;
          const len = 0.08 + 0.16 * Math.abs(Math.sin(r * 2.7 + 1.3));
          const a = Pm(S, -hw + 0.03, y, 0.0016), b = Pm(S, -hw + 0.03 + len, y, 0.0016);
          L.stroke([a.x, a.y, a.z, b.x, b.y, b.z], 2, { width: 1.0, color: [0.4, 0.62, 1.0], intensity: (r === 0 ? 1.6 : 0.9) * lap });
        }
        if (Math.floor(f.t * 1.6) % 2 === 0) {
          const a = Pm(S, -hw + 0.035, sh - 0.03 - 9 * 0.017, 0.0016), b = Pm(S, -hw + 0.035, sh - 0.03 - 9 * 0.017 + 0.011, 0.0016);
          L.stroke([a.x, a.y, a.z, b.x, b.y, b.z], 2, { width: 1.4, color: [0.5, 0.7, 1.0], intensity: 1.8 * lap });
        }
      } else {
        // closed: the lid lies on the base
        L.stroke(box(M, -hw, hw, 0.02, -hd, hd), 5, { width: 1.6, color: BLUE, intensity: 1.2 });
      }
    }
    // ── the box: edges, flaps, a framed photo, the plant
    {
      const B = { w: 0.34, d: 0.24, h: 0.19 }, M = this.boxM;
      const Pb = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(M);
      const hw = B.w / 2, hd = B.d / 2;
      const line = (pts: THREE.Vector3[], w: number, k: number, col = WARM) => {
        const a: number[] = [];
        for (const p of pts) pushV(a, p);
        L.stroke(a, pts.length, { width: w, color: col, intensity: k });
      };
      line([Pb(-hw, B.h, -hd), Pb(hw, B.h, -hd), Pb(hw, B.h, hd), Pb(-hw, B.h, hd), Pb(-hw, B.h, -hd)], 1.5, 0.65);
      line([Pb(-hw, 0, hd), Pb(hw, 0, hd), Pb(hw, 0, -hd)], 1.2, 0.4);
      for (const [x, z] of [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd]]) line([Pb(x, 0, z), Pb(x, B.h, z)], 1.3, 0.5);
      const flap = (a: THREE.Vector3, b: THREE.Vector3, out: THREE.Vector3, len: number, ang: number) => {
        const d = out.clone().multiplyScalar(Math.cos(ang) * len).add(V(0, Math.sin(ang) * len, 0));
        line([a, a.clone().add(d), b.clone().add(d), b], 1.2, 0.45);
      };
      const ox = V(1, 0, 0).transformDirection(M), oz = V(0, 0, 1).transformDirection(M);
      flap(Pb(-hw, B.h, hd), Pb(hw, B.h, hd), oz, hd * 0.95, 0.5);
      flap(Pb(-hw, B.h, -hd), Pb(hw, B.h, -hd), oz.clone().negate(), hd * 0.95, 0.9);
      flap(Pb(hw, B.h, -hd), Pb(hw, B.h, hd), ox, hd * 0.9, 0.25);
      flap(Pb(-hw, B.h, -hd), Pb(-hw, B.h, hd), ox.clone().negate(), hd * 0.9, 1.15);
      const ph = (x: number, y: number) => Pb(0.06 + x * 0.98, B.h - 0.04 + y, -0.04 - y * 0.35 + x * 0.1);
      line([ph(0, 0), ph(0.13, 0), ph(0.13, 0.17), ph(0, 0.17), ph(0, 0)], 1.3, 0.6);
      line([ph(0.015, 0.015), ph(0.115, 0.015), ph(0.115, 0.155), ph(0.015, 0.155), ph(0.015, 0.015)], 0.9, 0.35);
      this.strokeForm(L, this.pot, eye, WARM, 1.4, 0.6);
      const potTop = Pb(-0.07, B.h - 0.06 + 0.087, 0);
      const stems: [number, number, number, number][] = [
        [1.55, 0.05, 0.16, 0.3], [1.95, 0.04, 0.2, 0.34], [0.2, 0.07, 0.1, 0.24], [3.0, 0.08, 0.06, 0.2], [-1.2, 0.18, -0.02, 0.14],
      ];
      let si = 0;
      for (const [dir, rise, droop, len] of stems) {
        const pts: THREE.Vector3[] = [];
        const n = 18;
        const dx = Math.cos(dir), dz = Math.sin(dir);
        for (let i = 0; i <= n; i++) {
          const u = i / n;
          const out = len * Math.min(1, u * 1.6) * 0.75;
          const y = rise * Math.sin(Math.PI * Math.min(1, u * 1.4) * 0.5) - droop * Math.max(0, u - 0.45) * 2.2;
          pts.push(V(dx * out, y, dz * out).applyMatrix4(new THREE.Matrix4().makeRotationY(ROOM.props.box.yaw)).add(potTop));
        }
        line(pts, 1.0, 0.5, LEAF);
        const nl = len > 0.2 ? 3 : 2;
        for (let k = 1; k <= nl; k++) {
          const i = Math.min(n, Math.round(((k - 0.35) / nl) * n));
          const at = pts[i];
          const tang = pts[Math.min(n, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
          const side = V().crossVectors(tang, V(0, 1, 0)).normalize().multiplyScalar(k % 2 ? 1 : -1);
          const up = V().crossVectors(side, tang).normalize();
          const size = 0.07 - k * 0.008;
          const leaf: THREE.Vector3[] = [];
          for (let j = 0; j <= 28; j++) {
            const a = (j / 28) * Math.PI * 2;
            const hx = Math.pow(Math.sin(a), 3);
            const hy = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16;
            leaf.push(at.clone().addScaledVector(side, (0.62 - hy * 0.5) * size).addScaledVector(tang, hx * size * 0.55).addScaledVector(up, (0.25 + hy * 0.15) * size * 0.6));
          }
          line(leaf, 1.05, 0.6, LEAF);
        }
        si++;
      }
      void si;
    }
    // ── the sandwich on its plate, the ice-cream carton and its spoon (Act II's table, as in the toy kitchen)
    if (P.plate) {
      const c = P.plate.pos, yw = P.plate.yaw;
      L.stroke(circle(c.clone().setY(c.y + 0.004), 0.11, 56), 57, { width: 1.4, color: WARM, intensity: 0.6 });
      L.stroke(circle(c.clone().setY(c.y + 0.006), 0.075, 48), 49, { width: 1.0, color: WARM, intensity: 0.28 });
      // a half sandwich: a triangular wedge lying on the plate (two triangles, the filling line between)
      const tri = (y: number, k: number, w: number) => {
        const pts: number[] = [];
        for (const [x, z] of [[-0.05, -0.045], [0.06, -0.045], [-0.05, 0.06], [-0.05, -0.045]]) {
          const xx = x * Math.cos(yw) + z * Math.sin(yw), zz = -x * Math.sin(yw) + z * Math.cos(yw);
          pts.push(c.x + xx, c.y + y, c.z + zz);
        }
        L.stroke(pts, 4, { width: w, color: WARM, intensity: k });
      };
      tri(0.016, 0.45, 1.1);
      tri(0.024, 0.32, 0.9);
      tri(0.034, 0.6, 1.3);
    }
    if (P.carton) {
      this.strokeForm(L, this.carton, eye, WARM, 1.5, 0.75);
      const c = P.carton.pos;
      L.stroke(circle(c.clone().setY(c.y + 0.106), 0.046, 40), 41, { width: 1.4, color: WARM, intensity: 0.7 });
      L.stroke(circle(c.clone().setY(c.y + 0.092), 0.0455, 40), 41, { width: 1.0, color: WARM, intensity: 0.3 });
      L.stroke(circle(c.clone().setY(c.y + 0.05), 0.0435, 40, 1.6, 4.7), 41, { width: 1.0, color: WARM, intensity: 0.3 });
    }
    if (P.spoon) {
      const c = P.spoon.pos, yw = P.spoon.yaw;
      const dx = Math.sin(yw), dz = Math.cos(yw);
      const a = c.clone().add(V(-dx * 0.07, 0.003, -dz * 0.07)), b = c.clone().add(V(dx * 0.03, 0.004, dz * 0.03));
      L.stroke([a.x, a.y, a.z, b.x, b.y, b.z], 2, { width: 1.1, color: GLASS, intensity: 0.6 });
      const bowl: number[] = [];
      for (let i = 0; i <= 20; i++) {
        const t = (i / 20) * Math.PI * 2;
        const u = Math.cos(t) * 0.022, v = Math.sin(t) * 0.014;
        bowl.push(b.x + dx * (0.022 + u) + dz * v, c.y + 0.005, b.z + dz * (0.022 + u) - dx * v);
      }
      L.stroke(bowl, 21, { width: 1.0, color: GLASS, intensity: 0.6 });
    }
    // ── the letter on the table: its edge
    {
      const p = P.letter.pos, yw = P.letter.yaw, hw = 0.108, hh = 0.1395;
      const c = Math.cos(yw), s = Math.sin(yw);
      const Q = (x: number, z: number) => V(p.x + x * c + z * s, p.y + 0.0015, p.z - x * s + z * c);
      const e: number[] = [];
      for (const [x, z] of [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh], [-hw, -hh]]) pushV(e, Q(x, z));
      L.stroke(e, 5, { width: 1.1, color: [1, 0.92, 0.82], intensity: 0.55 });
    }
    void ORDER;
  }
}
