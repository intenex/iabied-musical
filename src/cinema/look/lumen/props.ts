import * as THREE from 'three';
import type { LumenLines } from './lines.ts';
import { Loft, ORDER, occluderMaterial } from './forms.ts';
import { Form } from './form.ts';
import { GlowQuad } from './glow.ts';
import { LAYOUT } from './layout.ts';
import { RIG, shade } from './light.ts';

/**
 * LUMEN PROPS: everything on the table.
 *   laptop   the machine: Cherenkov-blue lines, a glowing screen that lights
 *            June's face (it drives RIG.scr), a blue spill on the table
 *   mugs     outlined from the camera, rims, handles, steam that curls (t)
 *   glass    no occluder (you see the ice through it), water line, the ice
 *            cube melting at the surface, a drip, a ring on the table
 *   box      June's desk in a cardboard box: flaps, a framed photo, the desk
 *            plant trailing heart leaves over the edge (soft green)
 *   letter   Felix's offer: an occluding sheet with its edge in light and the
 *            text glowing on the side facing June (LETTER_COPY)
 */

/** the words on the offer letter (all on-screen copy for this lab lives here) */
export const LETTER_COPY = {
  mark: 'GALVANIC',
  title: 'Offer of Employment',
  greeting: 'Dear Felix,',
  body: [
    'Galvanic is pleased to offer you the position of',
    'Senior Research Engineer, Frontier Models.',
    '',
    'Start date: Monday. Equity: generous.',
    'Benefits: health, dental, and a fleece vest.',
    '',
    'We are building the future, and we would',
    'love for you to help us build it faster.',
  ],
  deadline: 'Please reply by 9:00 a.m.',
  sign: 'The People Team',
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const BLUE: [number, number, number] = [0.047, 0.198, 1.0];
export const LEAF: [number, number, number] = [0.5, 0.86, 0.5];
const WARM: [number, number, number] = [1.0, 0.86, 0.7];
const GLASS: [number, number, number] = [0.82, 0.9, 1.0];
const C: number[] = [];
const Wd: number[] = [];

function pushV(a: number[], v: THREE.Vector3) {
  a.push(v.x, v.y, v.z);
}

function circle(c: THREE.Vector3, r: number, n = 48, a0 = 0, a1 = Math.PI * 2, rz = r) {
  const a: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = a0 + (a1 - a0) * (i / n);
    a.push(c.x + Math.cos(t) * r, c.y, c.z + Math.sin(t) * rz);
  }
  return a;
}

export function letterTexture() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 1324;
  const g = cv.getContext('2d')!;
  // the sheet itself catches a little lamplight: it reads as paper, the type as ink-light
  const grd = g.createLinearGradient(0, 0, cv.width * 0.4, cv.height);
  grd.addColorStop(0, '#0b0a09');
  grd.addColorStop(1, '#040403');
  g.fillStyle = grd;
  g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';
  const L = LETTER_COPY;
  // mark: a ring and a spark
  g.lineWidth = 7;
  g.beginPath();
  g.arc(110, 120, 30, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(116, 96); g.lineTo(100, 124); g.lineTo(118, 122); g.lineTo(104, 148);
  g.lineWidth = 6;
  g.stroke();
  g.font = '700 46px "Inter Tight"';
  (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '9px';
  g.fillText(L.mark, 162, 137);
  (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
  g.fillRect(80, 196, 864, 3);
  g.font = '600 78px "Fraunces"';
  g.fillText(L.title, 80, 318);
  g.font = '400 34px "Inter Tight"';
  g.fillText(L.greeting, 80, 420);
  let y = 486;
  for (const line of L.body) {
    g.fillText(line, 80, y);
    y += 50;
  }
  g.font = '700 36px "Inter Tight"';
  g.fillText(L.deadline, 80, y + 40);
  // a signature
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(84, y + 160);
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    g.lineTo(84 + u * 300, y + 160 - Math.sin(u * 14) * 22 * (1 - u * 0.6) - u * 18);
  }
  g.stroke();
  g.font = '400 30px "Inter Tight"';
  g.fillText(L.sign, 80, y + 220);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

export class Props {
  readonly group = new THREE.Group();
  private mugJ: Form;
  private mugF: Form;
  private glass: Form;
  private pot: Form;
  readonly screenGlow: GlowQuad;
  readonly spill: GlowQuad;
  readonly letterText: GlowQuad;
  private letterOcc: THREE.Mesh;
  private letterGeom: THREE.BufferGeometry;
  readonly laptopM = new THREE.Matrix4();
  readonly screenM = new THREE.Matrix4();
  readonly boxM = new THREE.Matrix4();
  readonly letterM = new THREE.Matrix4();
  /** letter size */
  readonly LW = 0.216;
  readonly LH = 0.279;
  /** hide the letter (when it's down) */
  letterOn = true;

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
    const mug = new Loft(0, 0.094, [
      { h: 0, rx: 0.039, rz: 0.039 },
      { h: 0.1, rx: 0.041, rz: 0.041 },
      { h: 1, rx: 0.042, rz: 0.042 },
    ], 0.006, 0.0015);
    this.mugJ = new Form(mug.geometry(10, 36), { minLen: 0.02, step: 0.004 }).addTo(this.group);
    this.mugF = new Form(mug.geometry(10, 36), { minLen: 0.02, step: 0.004 }).addTo(this.group);
    this.mugJ.place(new THREE.Matrix4().makeTranslation(LAYOUT.mugJune.x, LAYOUT.mugJune.y, LAYOUT.mugJune.z));
    this.mugF.place(new THREE.Matrix4().makeTranslation(LAYOUT.mugFelix.x, LAYOUT.mugFelix.y, LAYOUT.mugFelix.z));
    const gl = new Loft(0, 0.1, [
      { h: 0, rx: 0.033, rz: 0.033 },
      { h: 1, rx: 0.038, rz: 0.038 },
    ], 0.004, 0.001);
    this.glass = new Form(gl.geometry(8, 36), { minLen: 0.02, step: 0.004 });
    this.glass.place(new THREE.Matrix4().makeTranslation(LAYOUT.glass.x, LAYOUT.glass.y, LAYOUT.glass.z));
    // laptop frames
    const Lt = LAYOUT.laptop;
    this.laptopM.compose(Lt.pos, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Lt.yaw), V(1, 1, 1));
    this.screenM.copy(this.laptopM).multiply(new THREE.Matrix4().makeTranslation(0, 0.012, -Lt.d / 2)).multiply(new THREE.Matrix4().makeRotationX(-(Lt.open - Math.PI / 2)));
    const base = new THREE.Mesh(new THREE.BoxGeometry(Lt.w, 0.012, Lt.d), occluderMaterial(-0.001));
    base.matrixAutoUpdate = false;
    base.matrix.copy(this.laptopM).multiply(new THREE.Matrix4().makeTranslation(0, 0.006, 0));
    const lid = new THREE.Mesh(new THREE.BoxGeometry(Lt.w, 0.205, 0.006), occluderMaterial(-0.001));
    lid.matrixAutoUpdate = false;
    lid.matrix.copy(this.screenM).multiply(new THREE.Matrix4().makeTranslation(0, 0.1025, -0.003));
    this.group.add(base, lid);
    // screen face glow (seen from June's side only) and its spill on the table
    this.screenGlow = new GlowQuad({ w: Lt.w - 0.02, h: 0.185, color: new THREE.Color(BLUE[0], BLUE[1], BLUE[2]), intensity: 0.55, shape: 'rect', soft: 0.06, side: THREE.FrontSide });
    this.screenGlow.mesh.matrixAutoUpdate = false;
    this.screenGlow.mesh.matrix.copy(this.screenM).multiply(new THREE.Matrix4().makeTranslation(0, 0.104, 0.0015));
    this.spill = new GlowQuad({ w: 0.5, h: 0.4, color: new THREE.Color(BLUE[0], BLUE[1], BLUE[2]), intensity: 0.22, soft: 3.0 });
    this.spill.mesh.matrixAutoUpdate = false;
    this.spill.mesh.matrix.copy(this.laptopM).multiply(new THREE.Matrix4().makeTranslation(0, 0.0015, 0.08)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    this.group.add(this.screenGlow.mesh, this.spill.mesh);
    // the screen is a light: it drives the rig
    RIG.scr.set(0, 0.104, 0.02).applyMatrix4(this.screenM);
    RIG.scrDir.set(0, 0, 1).transformDirection(this.screenM);
    // box
    const B = LAYOUT.box;
    this.boxM.compose(B.pos, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), B.yaw), V(1, 1, 1));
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
    // letter: a gently curled sheet
    const g = new THREE.PlaneGeometry(this.LW, this.LH, 12, 2);
    const pa = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i) / (this.LW / 2);
      pa.setZ(i, -0.014 * x * x);
    }
    g.computeVertexNormals();
    this.letterGeom = g;
    const occM = occluderMaterial(0);
    occM.side = THREE.DoubleSide;
    this.letterOcc = new THREE.Mesh(g, occM);
    this.letterOcc.matrixAutoUpdate = false;
    this.letterOcc.renderOrder = ORDER.occ;
    this.letterText = new GlowQuad({ w: 1, h: 1, color: new THREE.Color(1.0, 0.84, 0.66), intensity: 1.15, shape: 'rect', soft: 0.001, side: THREE.FrontSide, map: letterTexture() });
    this.letterText.mesh.geometry = g;
    this.letterText.mesh.matrixAutoUpdate = false;
    this.group.add(this.letterOcc, this.letterText.mesh);
  }

  /** where the letter is (world frame of its centre; +Z = its printed face) */
  placeLetter(m: THREE.Matrix4) {
    this.letterM.copy(m);
    this.letterOcc.matrix.copy(m);
    this.letterOcc.matrixWorldNeedsUpdate = true;
    // text floats a hair in front of the sheet
    this.letterText.mesh.matrix.copy(m).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.0012));
    this.letterText.mesh.matrixWorldNeedsUpdate = true;
    this.letterOcc.visible = this.letterText.mesh.visible = this.letterOn;
  }

  private strokeForm(L: LumenLines, f: Form, eye: THREE.Vector3, col: [number, number, number], w: number, k: number) {
    for (const c of f.outline(eye)) {
      const n = c.p.length / 3;
      shade(c.p, c.n, n, C, Wd);
      if (c.closed) {
        c.p.push(c.p[0], c.p[1], c.p[2]);
        C.push(C[0], C[1], C[2]);
        Wd.push(Wd[0]);
      }
      L.stroke(c.p, c.p.length / 3, { width: w, color: col, intensity: k }, Wd, C);
    }
  }

  /** draw everything for this sub-frame */
  draw(L: LumenLines, eye: THREE.Vector3, t: number) {
    // ── mugs
    for (const [f, p, hand] of [[this.mugJ, LAYOUT.mugJune, 2.3], [this.mugF, LAYOUT.mugFelix, 0.9]] as [Form, THREE.Vector3, number][]) {
      this.strokeForm(L, f, eye, WARM, 1.7, 0.9);
      const top = p.clone().setY(p.y + 0.0955);
      const rim = circle(top, 0.042, 48);
      shade(rim, null, 49, C, Wd);
      L.stroke(rim, 49, { width: 1.6, color: WARM, intensity: 0.85 }, null, C);
      L.stroke(circle(top.clone().setY(top.y - 0.013), 0.038, 40), 41, { width: 1.0, color: [1, 0.7, 0.5], intensity: 0.35 });
      // handle
      const hdl: number[] = [];
      const dx = Math.cos(hand), dz = Math.sin(hand);
      for (let i = 0; i <= 16; i++) {
        const a = -Math.PI / 2 + (i / 16) * Math.PI;
        const rr = 0.041 + 0.022 * Math.cos(a);
        hdl.push(p.x + dx * rr, p.y + 0.05 + Math.sin(a) * 0.028, p.z + dz * rr);
      }
      L.stroke(hdl, 17, { width: 2.0, color: WARM, intensity: 0.75 });
      // steam: two strands curling up, breathing in and out
      for (let s = 0; s < 2; s++) {
        const st: number[] = [];
        const cw: number[] = [];
        const n = 24;
        const ph = s * 2.1 + p.x * 9;
        for (let i = 0; i <= n; i++) {
          const u = i / n;
          const y = top.y + 0.01 + u * 0.17;
          const sw = 0.016 * u + 0.003;
          st.push(
            top.x + Math.sin(u * 7 - t * 1.4 + ph) * sw + (s - 0.5) * 0.012 + u * 0.01,
            y,
            top.z + Math.cos(u * 5.3 - t * 1.1 + ph * 1.3) * sw * 0.8,
          );
          const env = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.05)), 1.4) * (0.7 + 0.3 * Math.sin(t * 0.9 + ph));
          cw.push(env, env, env);
        }
        L.stroke(st, n + 1, { width: 1.3, color: [1, 0.9, 0.82], intensity: 0.42, glow: 1.6, taper: [0.2, 0.4] }, null, cw);
      }
    }
    // ── the glass, its water, the melting ice cube
    {
      const p = LAYOUT.glass;
      this.strokeForm(L, this.glass, eye, GLASS, 1.4, 0.55);
      const top = p.clone().setY(p.y + 0.1);
      L.stroke(circle(top, 0.038, 48), 49, { width: 1.3, color: GLASS, intensity: 0.6 });
      const wl = p.clone().setY(p.y + 0.062);
      L.stroke(circle(wl, 0.0365, 48), 49, { width: 1.0, color: GLASS, intensity: 0.42 });
      // ice: a rounded cube bobbing at the surface, tipped
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, 0.6 + Math.sin(t * 0.4) * 0.03, 0.12));
      const s = 0.0125;
      const cube = (x: number, y: number, z: number) => V(x * s, y * s, z * s).applyQuaternion(q).add(V(p.x, wl.y + 0.003 + Math.sin(t * 0.7) * 0.0006, p.z));
      const edges: [number[], number[]][] = [
        [[-1, -1, -1], [1, -1, -1]], [[-1, 1, -1], [1, 1, -1]], [[-1, -1, 1], [1, -1, 1]], [[-1, 1, 1], [1, 1, 1]],
        [[-1, -1, -1], [-1, 1, -1]], [[1, -1, -1], [1, 1, -1]], [[-1, -1, 1], [-1, 1, 1]], [[1, -1, 1], [1, 1, 1]],
        [[-1, -1, -1], [-1, -1, 1]], [[1, -1, -1], [1, -1, 1]], [[-1, 1, -1], [-1, 1, 1]], [[1, 1, -1], [1, 1, 1]],
      ];
      for (const [a, b] of edges) {
        // shorten each edge: melted corners
        const A = cube(a[0] * 0.78 + b[0] * 0.22, a[1] * 0.78 + b[1] * 0.22, a[2] * 0.78 + b[2] * 0.22);
        const Bp = cube(b[0] * 0.78 + a[0] * 0.22, b[1] * 0.78 + a[1] * 0.22, b[2] * 0.78 + a[2] * 0.22);
        const above = (A.y + Bp.y) / 2 > wl.y;
        L.stroke([A.x, A.y, A.z, Bp.x, Bp.y, Bp.z], 2, { width: 1.2, color: [0.9, 0.96, 1.0], intensity: above ? 0.8 : 0.38 });
      }
      // a drip running down the outside, and the wet ring on the table
      const drip: number[] = [];
      const da = 2.0;
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        const r = 0.0375 - u * 0.004;
        drip.push(p.x + Math.cos(da) * r, p.y + 0.07 - u * 0.05, p.z + Math.sin(da) * r);
      }
      L.stroke(drip, 11, { width: 1.0, color: GLASS, intensity: 0.55, taper: [0.3, 0.05] });
      L.dot(drip[30], drip[31], drip[32], 2.4, GLASS, 0.9);
      L.stroke(circle(p.clone().setY(p.y + 0.0008), 0.046, 48, 0.3, 5.6), 49, { width: 0.9, color: GLASS, intensity: 0.22 });
    }
    // ── the laptop (the machine is blue)
    {
      const Lt = LAYOUT.laptop;
      const M = this.laptopM, S = this.screenM;
      const P = (m: THREE.Matrix4, x: number, y: number, z: number) => V(x, y, z).applyMatrix4(m);
      const box = (m: THREE.Matrix4, x0: number, x1: number, y: number, z0: number, z1: number) => {
        const a: number[] = [];
        for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]]) pushV(a, P(m, x, y, z));
        return a;
      };
      const hw = Lt.w / 2, hd = Lt.d / 2;
      L.stroke(box(M, -hw, hw, 0.012, -hd, hd), 5, { width: 1.7, color: BLUE, intensity: 2.2 });
      L.stroke(box(M, -hw, hw, 0.0005, -hd, hd), 5, { width: 1.2, color: BLUE, intensity: 1.0 });
      // keys: rows of short dashes; trackpad
      for (let r = 0; r < 5; r++) {
        const zz = -hd + 0.03 + r * 0.019;
        for (let k = 0; k < 12; k++) {
          const x0 = -hw + 0.03 + k * 0.0215 + (r % 2) * 0.006;
          const a = [P(M, x0, 0.0125, zz), P(M, x0 + 0.015, 0.0125, zz)];
          L.stroke([a[0].x, a[0].y, a[0].z, a[1].x, a[1].y, a[1].z], 2, { width: 0.9, color: BLUE, intensity: 0.75 });
        }
      }
      L.stroke(box(M, -0.05, 0.05, 0.0125, hd - 0.075, hd - 0.012), 5, { width: 1.0, color: BLUE, intensity: 0.9 });
      // lid: outer edge, the screen's edge, and lines of text on it
      const sh = 0.205;
      const lidA: number[] = [];
      for (const [x, y] of [[-hw, 0], [hw, 0], [hw, sh], [-hw, sh], [-hw, 0]]) pushV(lidA, P(S, x, y, 0.0005));
      L.stroke(lidA, 5, { width: 1.8, color: BLUE, intensity: 2.4 });
      const scrA: number[] = [];
      for (const [x, y] of [[-hw + 0.01, 0.012], [hw - 0.01, 0.012], [hw - 0.01, sh - 0.01], [-hw + 0.01, sh - 0.01], [-hw + 0.01, 0.012]]) pushV(scrA, P(S, x, y, 0.0012));
      L.stroke(scrA, 5, { width: 1.0, color: BLUE, intensity: 1.2 });
      for (let r = 0; r < 9; r++) {
        const y = sh - 0.03 - r * 0.017;
        const len = 0.08 + 0.16 * Math.abs(Math.sin(r * 2.7 + 1.3));
        const x0 = -hw + 0.03;
        const a = P(S, x0, y, 0.0016), b = P(S, x0 + len, y, 0.0016);
        L.stroke([a.x, a.y, a.z, b.x, b.y, b.z], 2, { width: 1.0, color: [0.4, 0.62, 1.0], intensity: r === 0 ? 1.6 : 0.9 });
      }
      // a cursor that blinks
      if (Math.floor(t * 1.6) % 2 === 0) {
        const a = P(S, -hw + 0.035, sh - 0.03 - 9 * 0.017, 0.0016), b = P(S, -hw + 0.035, sh - 0.03 - 9 * 0.017 + 0.011, 0.0016);
        L.stroke([a.x, a.y, a.z, b.x, b.y, b.z], 2, { width: 1.4, color: [0.5, 0.7, 1.0], intensity: 1.8 });
      }
    }
    // ── the box: edges, open flaps, a framed photo, the plant
    {
      const B = LAYOUT.box, M = this.boxM;
      const P = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(M);
      const hw = B.w / 2, hd = B.d / 2;
      const line = (pts: THREE.Vector3[], w: number, k: number, col = WARM) => {
        const a: number[] = [];
        for (const p of pts) pushV(a, p);
        L.stroke(a, pts.length, { width: w, color: col, intensity: k });
      };
      line([P(-hw, B.h, -hd), P(hw, B.h, -hd), P(hw, B.h, hd), P(-hw, B.h, hd), P(-hw, B.h, -hd)], 1.6, 0.8);
      line([P(-hw, 0, hd), P(hw, 0, hd), P(hw, 0, -hd)], 1.3, 0.5);
      for (const [x, z] of [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd]]) line([P(x, 0, z), P(x, B.h, z)], 1.4, 0.6);
      // tape seam on the front
      line([P(-0.02, B.h, hd + 0.0005), P(-0.02, B.h * 0.55, hd + 0.0005)], 1.0, 0.35);
      line([P(0.02, B.h, hd + 0.0005), P(0.02, B.h * 0.55, hd + 0.0005)], 1.0, 0.35);
      // flaps folded out and down
      const flap = (a: THREE.Vector3, b: THREE.Vector3, out: THREE.Vector3, len: number, ang: number) => {
        const d = out.clone().multiplyScalar(Math.cos(ang) * len).add(V(0, Math.sin(ang) * len, 0));
        line([a, a.clone().add(d), b.clone().add(d), b], 1.3, 0.55);
      };
      const ox = V(1, 0, 0).transformDirection(M), oz = V(0, 0, 1).transformDirection(M);
      flap(P(-hw, B.h, hd), P(hw, B.h, hd), oz, hd * 0.95, 0.5);
      flap(P(-hw, B.h, -hd), P(hw, B.h, -hd), oz.clone().negate(), hd * 0.95, 0.9);
      flap(P(hw, B.h, -hd), P(hw, B.h, hd), ox, hd * 0.9, 0.25);
      flap(P(-hw, B.h, -hd), P(-hw, B.h, hd), ox.clone().negate(), hd * 0.9, 1.15);
      // a framed photo leaning out of the box
      const ph = (x: number, y: number) => P(0.06 + x * 0.98, B.h - 0.04 + y, -0.04 - y * 0.35 + x * 0.1);
      line([ph(0, 0), ph(0.13, 0), ph(0.13, 0.17), ph(0, 0.17), ph(0, 0)], 1.4, 0.7);
      line([ph(0.015, 0.015), ph(0.115, 0.015), ph(0.115, 0.155), ph(0.015, 0.155), ph(0.015, 0.015)], 1.0, 0.4);
      // two little figures in the photo (a sibling snapshot): heads and shoulders
      for (const cx of [0.045, 0.085]) {
        const hd2: THREE.Vector3[] = [];
        for (let i = 0; i <= 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          hd2.push(ph(cx + Math.cos(a) * 0.012, 0.1 + Math.sin(a) * 0.014));
        }
        line(hd2, 0.8, 0.4);
        const sh2: THREE.Vector3[] = [];
        for (let i = 0; i <= 10; i++) {
          const a = Math.PI * (i / 10);
          sh2.push(ph(cx + Math.cos(a) * 0.02, 0.03 + Math.sin(a) * 0.04));
        }
        line(sh2, 0.8, 0.35);
      }
      // the plant: pot outline, trailing pothos stems with heart leaves
      this.strokeForm(L, this.pot, eye, WARM, 1.5, 0.7);
      const potTop = P(-0.07, B.h - 0.06 + 0.087, 0);
      // vines: [direction in box space, rise, how far it trails down, length]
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
          const sway = Math.sin(t * 0.8 + si * 1.7) * 0.003 * u;
          // out over the rim, then hanging down
          const out = len * Math.min(1, u * 1.6) * 0.75;
          const y = rise * Math.sin(Math.PI * Math.min(1, u * 1.4) * 0.5) - droop * Math.max(0, u - 0.45) * 2.2;
          const lp = V(dx * out + sway, y, dz * out);
          pts.push(lp.applyMatrix4(new THREE.Matrix4().makeRotationY(B.yaw)).add(potTop));
        }
        line(pts, 1.0, 0.55, LEAF);
        // heart leaves along it, alternating sides, the biggest near the pot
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
            // a heart, tip pointing away from the vine
            const hx = Math.pow(Math.sin(a), 3);
            const hy = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16;
            const lp = at.clone().addScaledVector(side, (0.62 - hy * 0.5) * size).addScaledVector(tang, hx * size * 0.55).addScaledVector(up, (0.25 + hy * 0.15) * size * 0.6);
            leaf.push(lp);
          }
          line(leaf, 1.1, 0.68, LEAF);
          line([at.clone().addScaledVector(side, size * 0.2), at.clone().addScaledVector(side, size * 1.05)], 0.7, 0.3, LEAF);
        }
        si++;
      }
    }
    // ── the letter's edge
    if (this.letterOn) {
      const m = this.letterM;
      const e: number[] = [];
      const hw = this.LW / 2, hh = this.LH / 2;
      const P = (x: number, y: number) => V(x, y, -0.014 * (x / hw) ** 2).applyMatrix4(m);
      const N = 12;
      for (let i = 0; i <= N; i++) pushV(e, P(-hw + (2 * hw * i) / N, -hh));
      for (let i = 1; i <= 4; i++) pushV(e, P(hw, -hh + (2 * hh * i) / 4));
      for (let i = 1; i <= N; i++) pushV(e, P(hw - (2 * hw * i) / N, hh));
      for (let i = 1; i <= 4; i++) pushV(e, P(-hw, hh - (2 * hh * i) / 4));
      const n = e.length / 3;
      shade(e, null, n, C, Wd);
      L.stroke(e, n, { width: 1.15, color: [1, 0.92, 0.82], intensity: 0.75 }, null, C);
    }
  }
}
