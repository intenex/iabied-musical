import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted, type FitOptions } from '../../../kit/fit.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';

import { V3 } from '../copy.ts';
import { mkCanvas, mkTexture, h2, vnoise2 } from './e-art.ts';
import type { V3Times } from './v3-time.ts';

/**
 * THE PLANS (builder E, v3 S5b FEEDS ITSELF: "A smart enough AI could build a smarter one, and that one, a smarter
 * one still."). On the desk under the AI twin, lit by its blue: two blueprint sheets (cyanotype: white line on
 * Prussian blue, a stencilled title block) and two drafting machines built exactly as drawn: a black "brain" box
 * with a glowing blue grille on a base plate, brass arms on posts, a pen at each arm's end. AI No. 1 (one arm) draws
 * AI No. 2 on the first sheet: a machine with two arms. Then AI No. 2 stands there for real, bigger, drawing AI No. 3
 * (four arms) on a sheet twice as big with both its pens at once. Each title block: DRAWN BY / SUBJECT (A SMARTER ONE …), SCALE: N.T.S.,
 * SHEET k OF ?. The pens really draw: each arm's pen tip follows the stroke being inked (two-link inverse
 * kinematics), lifting between strokes.
 *
 *   const plans = new Plans(cin);   plans.group.position/quaternion = A's desk frame (room.deskPoint, deskNormal)
 *   prepare: plans.draw(t, T)      the sheets' ink at t
 *   update:  plans.update(t, T)    the arms' poses at t
 *   plans.anchor('sheet1' | 'sheet2' | 'arm1' | 'arm2' | 'pen1' | 'pen2') → world point
 *
 * Local frame (m): the desk plane is y = 0, +y its normal, +z down the slope toward the operator, x right.
 */

/** tweakables (m, s) */
export const PLANS = {
  /** the two sheets: centre (x, z on the desk), size (w × d) */
  sheets: [
    { x: -0.24, z: 0.0, w: 0.3, d: 0.21 },
    { x: 0.27, z: 0.03, w: 0.5, d: 0.35 },
  ],
  /** each machine k (AI No. k+1) draws sheet k: where its brain box sits (x, z on the desk, toward the panel), its
   *  scale, its arms (base x offsets on the box, link lengths) and the height the arms run at */
  machines: [
    { x: -0.24, z: -0.16, scale: 1, h: 0.075, arms: [{ dx: 0, l1: 0.15, l2: 0.15 }] },
    {
      x: 0.27,
      z: -0.215,
      scale: 1.55,
      h: 0.11,
      arms: [
        { dx: -0.07, l1: 0.24, l2: 0.24 },
        { dx: 0.07, l1: 0.24, l2: 0.24 },
      ],
    },
  ],
  /** how many arms each sheet's drawn machine has (sheet 1 shows AI No. 2 = machine 1, so its count matches) */
  drawnArms: [2, 4],
  /** when each sheet's drawing starts and ends (keys into the word times, with leads) */
  draw1: { from: 'l14', lead: 0.1, to: 'one14', lag: 0.15 },
  draw2: { from: 'l15', lead: -0.1, to: 'still', lag: 0.25 },
  /** the pen lifts this high between strokes (m, at scale 1) */
  lift: 0.012,
  /** the blueprint's colours */
  ground: '#1B3F8E',
  line: '#E8F0FF',
};

const BP_W = [1536, 2048];

// ---------------------------------------------------------------- the drawings
type Pt = [number, number];
interface Drawing {
  strokes: Pt[][];
  /** cumulative arc length per stroke start (in sheet units 0..1 of the width) and total */
  len: number[];
  total: number;
}

/** an arm machine's elevation (side view) on a sheet: `arms` drafting arms branching from one brain box, in sheet
 *  coordinates (x 0..1 across, y 0..aspect down) inside the box (x0, y0, w, h) */
function machine(arms: number, x0: number, y0: number, w: number, h: number, seed: number): Pt[][] {
  const S: Pt[][] = [];
  const P = (x: number, y: number): Pt => [x0 + x * w, y0 + y * h];
  const rect = (x: number, y: number, ww: number, hh: number) => S.push([P(x, y), P(x + ww, y), P(x + ww, y + hh), P(x, y + hh), P(x, y)]);
  const circ = (x: number, y: number, r: number, n = 20) => S.push(Array.from({ length: n + 1 }, (_, i) => P(x + Math.cos((i / n) * Math.PI * 2) * r * (h / w), y + Math.sin((i / n) * Math.PI * 2) * r)));
  // the base plate and the brain box
  rect(0.3, 0.88, 0.4, 0.08);
  rect(0.38, 0.6, 0.24, 0.28);
  // the brain box's grille (a few slots)
  for (let k = 0; k < 4; k++) S.push([P(0.42, 0.66 + k * 0.05), P(0.58, 0.66 + k * 0.05)]);
  // arms: fanned out from the top of the brain box, each two links and a pen
  for (let a = 0; a < arms; a++) {
    const f = arms === 1 ? 0.5 : a / (arms - 1);
    const sx = 0.42 + 0.16 * f;
    const ang1 = -Math.PI / 2 + (f - 0.5) * 1.9 + (h2(seed, a) - 0.5) * 0.2;
    const l1 = 0.26, l2 = 0.22;
    const ex = sx + Math.cos(ang1) * l1 * (h / w), ey = 0.6 + Math.sin(ang1) * l1;
    const ang2 = ang1 + (f < 0.5 ? -1 : 1) * (0.9 + 0.3 * h2(seed + 3, a));
    const px = ex + Math.cos(ang2) * l2 * (h / w), py = ey + Math.sin(ang2) * l2;
    S.push([P(sx, 0.6), P(ex, ey)]);
    S.push([P(ex, ey), P(px, py)]);
    circ(sx, 0.6, 0.018, 12);
    circ(ex, ey, 0.022, 12);
    // the pen: a short stroke downward from the tip
    S.push([P(px, py), P(px, py + 0.06)]);
  }
  return S;
}

/** a dimension line with ticks (drawn instantly with the title block, after the machine) */
function dims(x0: number, y0: number, w: number, h: number): Pt[][] {
  const y = y0 + h * 0.99;
  return [
    [[x0 + w * 0.3, y], [x0 + w * 0.7, y]],
    [[x0 + w * 0.3, y - 0.012], [x0 + w * 0.3, y + 0.012]],
    [[x0 + w * 0.7, y - 0.012], [x0 + w * 0.7, y + 0.012]],
  ];
}

function prep(strokes: Pt[][]): Drawing {
  const len: number[] = [];
  let total = 0;
  for (const s of strokes) {
    len.push(total);
    for (let i = 1; i < s.length; i++) total += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    total += 0.04; // pen-up travel counts as a little time
  }
  return { strokes, len, total };
}

/** the point the pen is at after `d` of the drawing's length, and whether it is down */
function penAt(D: Drawing, d: number): { p: Pt; down: boolean } {
  for (let k = 0; k < D.strokes.length; k++) {
    const s = D.strokes[k];
    let acc = D.len[k];
    const next = k + 1 < D.strokes.length ? D.len[k + 1] : D.total;
    if (d > next) continue;
    for (let i = 1; i < s.length; i++) {
      const l = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
      if (d <= acc + l) {
        const f = l > 0 ? (d - acc) / l : 0;
        return { p: [s[i - 1][0] + (s[i][0] - s[i - 1][0]) * f, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * f], down: true };
      }
      acc += l;
    }
    // travelling to the next stroke (pen up)
    const a = s[s.length - 1];
    const b = D.strokes[k + 1]?.[0] ?? a;
    const f = clamp01((d - acc) / 0.04);
    return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], down: false };
  }
  const last = D.strokes[D.strokes.length - 1];
  return { p: last[last.length - 1], down: false };
}

// ---------------------------------------------------------------- the sheets
interface Sheet {
  canvas: HTMLCanvasElement;
  c: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  ground: HTMLCanvasElement;
  mesh: THREE.Mesh;
  D: Drawing;
  /** the drawing split between the machine's arms */
  parts: Drawing[];
  /** sheet aspect (d / w) */
  asp: number;
}

export class Plans {
  readonly group = new THREE.Group();
  private sheets: Sheet[] = [];
  /** per machine, per arm */
  private arms: { root: THREE.Group; shoulder: THREE.Group; elbow: THREE.Group; pen: THREE.Group; tip: THREE.Object3D; l1: number; l2: number; bx: number; bz: number; h: number; scale: number }[][] = [];
  private grilles: THREE.MeshStandardMaterial[] = [];
  readonly light: THREE.PointLight;
  private titles: HTMLCanvasElement[] = [];

  constructor(cin: Cinema) {
    const env = cin.envMap;
    PLANS.sheets.forEach((S, k) => {
      const W = BP_W[k], H = Math.round((W * S.d) / S.w);
      const asp = S.d / S.w;
      const [cv, c] = mkCanvas(W, H);
      const tex = mkTexture(cv);
      const ground = groundCanvas(W, H, k);
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.05 });
      mat.envMap = env;
      mat.envMapIntensity = 0.02;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.d), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(S.x, 0.0015 + k * 0.0005, S.z);
      this.group.add(mesh);
      // the machine it shows: sheet 1 = AI No. 2 (two arms), sheet 2 = AI No. 3 (five arms)
      const box = { x0: 0.06, y0: 0.08 * asp, w: 0.6, h: asp * 0.84 };
      const strokes = machine(PLANS.drawnArms[k], box.x0, box.y0, box.w, box.h, 7 + k * 11);
      // the drawing is shared out between the machine's arms (stroke i → arm i mod n): they ink at once
      const nA = PLANS.machines[k].arms.length;
      const parts = Array.from({ length: nA }, (_, j) => prep(strokes.filter((_, i) => i % nA === j)));
      this.sheets.push({ canvas: cv, c, tex, ground, mesh, D: prep(strokes), parts, asp });
      this.titles.push(titleBlock(k, W, H));
    });
    // the arms (brass links on black-enamel bases; arm 2 is the machine sheet 1 drew, built big)
    const brass = new THREE.MeshPhysicalMaterial({ color: 0xc19a58, roughness: 0.3, metalness: 1 });
    brass.envMap = env;
    brass.envMapIntensity = 0.15;
    const black = new THREE.MeshPhysicalMaterial({ color: 0x101113, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 });
    black.envMap = env;
    black.envMapIntensity = 0.05;
    const steel = new THREE.MeshPhysicalMaterial({ color: 0x9aa0a6, roughness: 0.25, metalness: 1 });
    steel.envMap = env;
    steel.envMapIntensity = 0.12;
    PLANS.machines.forEach((Mc, k) => {
      const s = Mc.scale;
      const root = new THREE.Group();
      root.position.set(Mc.x, 0, Mc.z);
      this.group.add(root);
      // the base plate and the brain box with its glowing grille (as drawn: plate, box, four slots)
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.008 * s, 0.07 * s), black);
      plate.position.y = 0.004 * s;
      const boxM = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.06 * s, 0.05 * s), black);
      boxM.position.y = 0.008 * s + 0.03 * s;
      root.add(plate, boxM);
      const grille = new THREE.MeshStandardMaterial({ color: 0x050810, emissive: 0x3d7bff, emissiveIntensity: 0, roughness: 0.4 });
      grille.envMap = env;
      grille.envMapIntensity = 0.02;
      this.grilles.push(grille);
      for (let g = 0; g < 4; g++) {
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, 0.004 * s, 0.002), grille);
        slot.position.set(0, 0.008 * s + 0.015 * s + g * 0.01 * s, 0.025 * s + 0.0012);
        root.add(slot);
      }
      const list: Plans['arms'][number] = [];
      Mc.arms.forEach((A) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.006 * s, 0.008 * s, Mc.h - 0.068 * s, 16), steel);
        post.position.set(A.dx * s, 0.068 * s + (Mc.h - 0.068 * s) / 2, 0);
        root.add(post);
        const shoulder = new THREE.Group();
        shoulder.position.set(A.dx * s, Mc.h, 0);
        root.add(shoulder);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.012 * s, 0.012 * s, 0.012 * s, 24), brass);
        shoulder.add(hub);
        const link1 = new THREE.Mesh(new THREE.BoxGeometry(A.l1, 0.006 * s, 0.012 * s), brass);
        link1.position.x = A.l1 / 2;
        shoulder.add(link1);
        const elbow = new THREE.Group();
        elbow.position.x = A.l1;
        shoulder.add(elbow);
        const hub2 = new THREE.Mesh(new THREE.CylinderGeometry(0.011 * s, 0.011 * s, 0.014 * s, 24), brass);
        elbow.add(hub2);
        const link2 = new THREE.Mesh(new THREE.BoxGeometry(A.l2, 0.006 * s, 0.01 * s), brass);
        link2.position.set(A.l2 / 2, -0.006 * s, 0);
        elbow.add(link2);
        const pen = new THREE.Group();
        pen.position.set(A.l2, 0, 0);
        elbow.add(pen);
        const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.007 * s, 0.007 * s, 0.018 * s, 16), black);
        pen.add(holder);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.003 * s, 0.003 * s, Mc.h * 0.9, 12), steel);
        barrel.position.y = -Mc.h * 0.45;
        pen.add(barrel);
        const nib = new THREE.Mesh(new THREE.ConeGeometry(0.003 * s, 0.008 * s, 12), black);
        nib.rotation.x = Math.PI;
        nib.position.y = -Mc.h * 0.9 - 0.004 * s;
        pen.add(nib);
        const tip = new THREE.Object3D();
        tip.position.y = -Mc.h * 0.9 - 0.008 * s;
        pen.add(tip);
        list.push({ root, shoulder, elbow, pen, tip, l1: A.l1, l2: A.l2, bx: Mc.x + A.dx * s, bz: Mc.z, h: Mc.h, scale: s });
      });
      this.arms.push(list);
    });
    // the AI twin's blue, spilling down onto the desk from above (the drawings are lit by the machine they're about)
    this.light = new THREE.PointLight(0x5d8dff, 0.55, 0, 1.4);
    this.light.position.set(0.05, 0.42, -0.3);
    this.group.add(this.light);
  }

  /** drawing progress 0..1 of sheet k at t */
  private prog(k: number, t: number, T: V3Times) {
    const D = k === 0 ? PLANS.draw1 : PLANS.draw2;
    const a = (T as unknown as Record<string, number>)[D.from] + D.lead;
    const b = (T as unknown as Record<string, number>)[D.to] + D.lag;
    return clamp01((t - a) / (b - a));
  }

  draw(t: number, T: V3Times) {
    this.sheets.forEach((S, k) => {
      const c = S.c;
      const W = S.canvas.width;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(S.ground, 0, 0);
      const p = this.prog(k, t, T);
      const sc = W; // sheet units are fractions of the width
      const Lmax = Math.max(...S.parts.map((d) => d.total));
      c.strokeStyle = PLANS.line;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      for (const [lw, a] of [
        [12, 0.1],
        [5, 0.95],
      ] as const) {
        c.lineWidth = lw * (W / 1536);
        c.globalAlpha = a;
        for (const D of S.parts) {
          const d = p * Lmax;
          for (let i = 0; i < D.strokes.length; i++) {
            if (D.len[i] > d) break;
            const st = D.strokes[i];
            c.beginPath();
            let acc = D.len[i];
            c.moveTo(st[0][0] * sc, st[0][1] * sc);
            for (let j = 1; j < st.length; j++) {
              const l = Math.hypot(st[j][0] - st[j - 1][0], st[j][1] - st[j - 1][1]);
              if (acc + l <= d) c.lineTo(st[j][0] * sc, st[j][1] * sc);
              else {
                const f = (d - acc) / l;
                c.lineTo((st[j - 1][0] + (st[j][0] - st[j - 1][0]) * f) * sc, (st[j - 1][1] + (st[j][1] - st[j - 1][1]) * f) * sc);
                break;
              }
              acc += l;
            }
            c.stroke();
          }
        }
      }
      c.globalAlpha = 1;
      // the title block and dimensions print in as the drawing finishes
      const ta = seg(p, 0.82, 1);
      if (ta > 0) {
        c.globalAlpha = ta;
        c.drawImage(this.titles[k], 0, 0);
        c.globalAlpha = 1;
      }
      S.tex.needsUpdate = true;
    });
  }

  update(t: number, T: V3Times) {
    PLANS.machines.forEach((Mc, k) => {
      const S = this.sheets[k];
      const SH = PLANS.sheets[k];
      const p = this.prog(k, t, T);
      const busy = p > 0 && p < 1;
      // the brain box's grille glows while it draws (and dimly before / after)
      this.grilles[k].emissiveIntensity = (busy ? 2.2 + 0.6 * Math.sin(t * 40 + k) : 0.5);
      const Lmax = Math.max(...S.parts.map((d) => d.total));
      this.arms[k].forEach((arm, j) => {
        const D = S.parts[j];
        const d = p * Lmax;
        const at = penAt(D, Math.min(d, D.total));
        const mine = busy && d < D.total;
        // parked: the pen up, off the drawing, toward its own side
        const park: Pt = [j === 0 ? 0.88 : 0.12, 0.1];
        const pt = mine ? at.p : park;
        const lx = SH.x - SH.w / 2 + pt[0] * SH.w;
        const lz = SH.z - SH.d / 2 + (pt[1] / S.asp) * SH.d;
        const dx = lx - arm.bx, dz = lz - arm.bz;
        const r = Math.min(Math.hypot(dx, dz), arm.l1 + arm.l2 - 1e-4);
        const cos2 = (r * r - arm.l1 * arm.l1 - arm.l2 * arm.l2) / (2 * arm.l1 * arm.l2);
        const th2 = Math.acos(Math.max(-1, Math.min(1, cos2))) * (j % 2 ? -1 : 1);
        const phi = Math.atan2(dz, dx);
        const th1 = phi - Math.atan2(arm.l2 * Math.sin(th2), arm.l1 + arm.l2 * Math.cos(th2));
        arm.shoulder.rotation.y = -th1;
        arm.elbow.rotation.y = -th2;
        arm.pen.rotation.y = th1 + th2;
        arm.pen.position.y = (mine && at.down ? 0 : 1) * PLANS.lift * arm.scale;
      });
    });
  }

  anchor(name: 'sheet1' | 'sheet2' | 'arm1' | 'arm2' | 'pen1' | 'pen2') {
    this.group.updateMatrixWorld(true);
    const k = name.endsWith('2') ? 1 : 0;
    if (name.startsWith('sheet')) return this.sheets[k].mesh.getWorldPosition(new THREE.Vector3());
    if (name.startsWith('arm')) return this.arms[k][0].root.localToWorld(new THREE.Vector3(0, PLANS.machines[k].h, 0));
    return this.arms[k][0].tip.getWorldPosition(new THREE.Vector3());
  }
}

/** the blueprint ground: Prussian blue with the paper's tooth, uneven exposure, a faint grid, fold creases, border */
function groundCanvas(W: number, H: number, k: number) {
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = PLANS.ground;
  c.fillRect(0, 0, W, H);
  const img = c.getImageData(0, 0, W, H);
  const d = img.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const n = 0.6 * vnoise2(x / 90, y / 90) + 0.25 * vnoise2(x / 9, y / 9) + 0.15 * h2(x, y + k * 977);
      const e = (n - 0.5) * 26;
      d[i] = Math.max(0, Math.min(255, d[i] + e * 0.5));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + e * 0.7));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + e));
    }
  c.putImageData(img, 0, 0);
  const s = W / 1536;
  // the faint printed grid
  c.strokeStyle = 'rgba(220,232,255,0.10)';
  c.lineWidth = 1.2 * s;
  for (let x = 0; x < W; x += 48 * s) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, H);
    c.stroke();
  }
  for (let y = 0; y < H; y += 48 * s) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }
  // the border (double rule)
  c.strokeStyle = 'rgba(232,240,255,0.85)';
  c.lineWidth = 4 * s;
  c.strokeRect(28 * s, 28 * s, W - 56 * s, H - 56 * s);
  c.lineWidth = 1.5 * s;
  c.strokeRect(40 * s, 40 * s, W - 80 * s, H - 80 * s);
  // fold creases (lighter where the emulsion cracked)
  c.strokeStyle = 'rgba(232,240,255,0.08)';
  c.lineWidth = 3 * s;
  c.beginPath();
  c.moveTo(W / 2, 0);
  c.lineTo(W / 2, H);
  c.moveTo(0, H / 2);
  c.lineTo(W, H / 2);
  c.stroke();
  return cv;
}

/** the stencilled title block (bottom right) and the machine's big name, for sheet k (drawn by AI No. k+1) */
function titleBlock(k: number, W: number, H: number) {
  const [cv, c] = mkCanvas(W, H);
  const P = V3.plans;
  const s = W / 1536;
  const bw = W * 0.34, bh = H * 0.34;
  const bx = W - 40 * s - bw, by = H - 40 * s - bh;
  c.strokeStyle = 'rgba(232,240,255,0.92)';
  c.fillStyle = 'rgba(232,240,255,0.95)';
  c.lineWidth = 3 * s;
  c.strokeRect(bx, by, bw, bh);
  const rows = 4;
  for (let r = 1; r < rows; r++) {
    c.beginPath();
    c.moveTo(bx, by + (bh * r) / rows);
    c.lineTo(bx + bw, by + (bh * r) / rows);
    c.stroke();
  }
  const f = (id: string, max: number, o: Partial<FitOptions> = {}): FitOptions => ({ id, family: 'Big Shoulders Display', weight: 800, maxSize: max, minSize: 8, upper: true, tracking: 0.08, align: 'left', maxLines: 1, padding: 6 * s, ...o });
  const row = (r: number, label: string, value: string, id: string) => {
    const y = by + (bh * r) / rows, hh = bh / rows;
    drawFitted(c, fitText(c, label, { x: bx + 10 * s, y, w: bw * 0.32, h: hh }, f(`${id}-l`, hh * 0.42, { family: 'Martian Mono', weight: 500, tracking: 0.04 })));
    drawFitted(c, fitText(c, value, { x: bx + bw * 0.33, y, w: bw * 0.65, h: hh }, f(`${id}-v`, hh * 0.6)));
  };
  row(0, P.drawnBy, P.names[k], `pc/v3/plan${k}-drawn`);
  row(1, P.subject, `${P.names[k + 1]} · ${P.subjects[k]}`, `pc/v3/plan${k}-subject`);
  row(2, '', P.scale, `pc/v3/plan${k}-scale`);
  row(3, '', P.sheet(k + 1), `pc/v3/plan${k}-sheet`);
  // the machine's big stencilled name over the drawing (top right)
  drawFitted(c, fitText(c, P.names[k + 1], { x: W * 0.62, y: H * 0.08, w: W * 0.34, h: H * 0.2 }, f(`pc/v3/plan${k}-name`, H * 0.18, { align: 'right', weight: 900 })));
  // dimension line under the machine (a deadpan "bigger")
  const dl = dims(0.06, 0.08 * (H / W), 0.6, (H / W) * 0.84);
  c.lineWidth = 2.2 * s;
  for (const st of dl) {
    c.beginPath();
    st.forEach(([x, y], i) => (i ? c.lineTo(x * W, y * W) : c.moveTo(x * W, y * W)));
    c.stroke();
  }
  return cv;
}


