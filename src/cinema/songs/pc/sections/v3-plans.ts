import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted, type FitOptions } from '../../../kit/fit.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';

import { V3 } from '../copy.ts';
import { mkCanvas, mkTexture, h2, vnoise2, plateCanvas } from './e-art.ts';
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
  /** each sheet's drafting lamp (a spot hung `height` m over it): colour, cone, level per sheet; and the faint blue
   *  ambience from the AI twin above */
  lamp: { colour: 0xeef2ff, angle: 0.42, height: 0.85, level: [1.6, 2.4], ambience: 0.25 },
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

/**
 * An arm machine's elevation (side view), drawn to the physical machine's proportions (the box is 1 unit wide and
 * 0.6 tall on a 1.6-unit base plate; a post per arm; two-link arms raised, each ending in a pen). `cx` is its centre
 * and `baseY` the line it stands on, `u` its unit, all in sheet units (x 0..1 across, y down).
 */
function machine(arms: number, cx: number, baseY: number, u: number, seed: number): Pt[][] {
  const S: Pt[][] = [];
  const rect = (x: number, y: number, w: number, h: number) => S.push([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]);
  const circ = (x: number, y: number, r: number, n = 14) => S.push(Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r] as Pt));
  // the base plate, the brain box, its four grille slots and its name plate
  rect(cx - 0.8 * u, baseY - 0.08 * u, 1.6 * u, 0.08 * u);
  const top = baseY - 0.68 * u;
  rect(cx - 0.5 * u, top, u, 0.6 * u);
  for (let k = 0; k < 4; k++) S.push([[cx - 0.35 * u, top + 0.1 * u + k * 0.09 * u], [cx + 0.35 * u, top + 0.1 * u + k * 0.09 * u]]);
  rect(cx - 0.3 * u, top + 0.45 * u, 0.6 * u, 0.09 * u);
  // the arms: a post each from the box's top, two links raised and bent outward, a pen
  for (let a = 0; a < arms; a++) {
    const f = arms === 1 ? 0.5 : a / (arms - 1);
    const sx = cx + (f - 0.5) * 0.7 * u;
    const sy = top - 0.4 * u;
    S.push([[sx, top], [sx, sy]]);
    const side = arms === 1 ? 1 : f < 0.5 ? -1 : 1;
    const ang1 = -Math.PI / 2 + (f - 0.5) * 0.9 + (h2(seed, a) - 0.5) * 0.15 + (arms === 1 ? 0.35 : 0);
    const ang2 = ang1 + side * (0.75 + 0.25 * h2(seed + 3, a));
    const L = 1.05 * u;
    const ex = sx + Math.cos(ang1) * L, ey = sy + Math.sin(ang1) * L;
    const px = ex + Math.cos(ang2) * L, py = ey + Math.sin(ang2) * L;
    S.push([[sx, sy], [ex, ey]]);
    S.push([[ex, ey], [px, py]]);
    circ(sx, sy, 0.09 * u);
    circ(ex, ey, 0.1 * u);
    S.push([[px, py], [px, py + 0.3 * u]]);
  }
  return S;
}
const topOf = (S: Pt[][]) => Math.min(...S.flat().map((p) => p[1]));

/** a stroke list broken into dashes (the older machines are drawn dashed, "for scale") */
function dashed(strokes: Pt[][], dash = 0.011, gap = 0.007): Pt[][] {
  const out: Pt[][] = [];
  for (const st of strokes) {
    let on = true, left = dash;
    let cur: Pt[] = [st[0]];
    for (let i = 1; i < st.length; i++) {
      let a = st[i - 1];
      const b = st[i];
      let l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (l > left) {
        const f = left / l;
        const m: Pt = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        if (on) out.push([...cur, m]);
        on = !on;
        cur = [m];
        l -= left;
        left = on ? dash : gap;
        a = m;
      }
      left -= l;
      cur.push(b);
    }
    if (on && cur.length > 1) out.push(cur);
  }
  return out;
}

/** each machine's height relative to AI No. 1 (AI No. k+1 is MACHINE_GROWTH^k as tall: each draws a bigger one) */
const MACHINE_GROWTH = PLANS.machines[1].scale;

interface SheetArt {
  /** the pen's strokes in drawing order: the older machines dashed, the new one, then the dimension arrow */
  strokes: Pt[][];
  /** where the older machines' labels go (sheet units: centre x, top y, width) and the stroke count after which each
   *  is drawn (its label prints then) */
  ghosts: { x: number; y: number; w: number; name: number; doneAt: number }[];
  /** the dimension arrow: x, from the tallest older machine's top (y0) to the new one's (y1); printed label after */
  dim: { x: number; y0: number; y1: number; doneAt: number };
}

/** where each sheet's machines stand (sheet units): the baseline, the new machine's unit and centre, the older
 *  machines' centres (oldest first; each is MACHINE_GROWTH times smaller than the next) */
const SHEET_LAYOUT = [
  { base: 0.56, u: 0.13, cx: 0.44, ghosts: [0.15] },
  { base: 0.56, u: 0.115, cx: 0.5, ghosts: [0.09, 0.24] },
];

/**
 * Sheet k (drawn by AI No. k+1) shows AI No. k+2 in elevation, standing on one baseline with dashed outlines of the
 * machines before it (FOR SCALE), and a dimension arrow from the tallest older one up to the new one (SMARTER …).
 */
function sheetArt(k: number): SheetArt {
  const Ly = SHEET_LAYOUT[k];
  const n = k + 2; // the new machine is AI No. n
  const S: Pt[][] = [];
  const ghosts: SheetArt['ghosts'] = [];
  let gTop = Ly.base;
  Ly.ghosts.forEach((cx, j) => {
    const u = Ly.u / MACHINE_GROWTH ** (n - 1 - j);
    const m = machine(PLANS.drawnArms[j - 1] ?? 1, cx, Ly.base, u, 3 + j);
    gTop = topOf(m);
    S.push(...dashed(m));
    ghosts.push({ x: cx, y: Ly.base + 0.012, w: Math.max(1.7 * u, 0.12), name: j, doneAt: S.length });
  });
  const main = machine(PLANS.drawnArms[k], Ly.cx, Ly.base, Ly.u, 7 + k * 11);
  S.push(...main);
  // the dimension arrow, just left of the new machine's plate: from the tallest older top to the new top
  const dx = Ly.cx - 0.95 * Ly.u;
  const y0 = gTop, y1 = topOf(main);
  const ah = 0.012;
  S.push([[dx - 0.012, y0], [dx + 0.03, y0]]);
  S.push([[dx - 0.012, y1], [dx + 0.03, y1]]);
  S.push([[dx, y0], [dx, y1]]);
  S.push([[dx - ah * 0.6, y1 + ah], [dx, y1], [dx + ah * 0.6, y1 + ah]]);
  S.push([[dx - ah * 0.6, y0 - ah], [dx, y0], [dx + ah * 0.6, y0 - ah]]);
  return { strokes: S, ghosts, dim: { x: dx, y0, y1, doneAt: S.length } };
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
  /** the drawing split between the machine's arms (stroke i → arm i mod n) */
  parts: Drawing[];
  /** sheet aspect (d / w) */
  asp: number;
  art: SheetArt;
}

export class Plans {
  readonly group = new THREE.Group();
  private sheets: Sheet[] = [];
  /** per machine, per arm */
  private arms: { root: THREE.Group; shoulder: THREE.Group; elbow: THREE.Group; pen: THREE.Group; tip: THREE.Object3D; l1: number; l2: number; bx: number; bz: number; h: number; scale: number }[][] = [];
  private grilles: THREE.MeshStandardMaterial[] = [];
  private lamps: THREE.SpotLight[] = [];
  readonly light: THREE.PointLight;

  constructor(cin: Cinema) {
    const env = cin.envMap;
    PLANS.sheets.forEach((S, k) => {
      const W = BP_W[k], H = Math.round((W * S.d) / S.w);
      const asp = S.d / S.w;
      const [cv, c] = mkCanvas(W, H);
      const tex = mkTexture(cv);
      const ground = groundCanvas(W, H, k);
      // pre-printed: the title block (who drew it, what it is), the big name and the notes: the sheet tells its story
      // before the pen is done
      ground.getContext('2d')!.drawImage(titleBlock(k, W, H), 0, 0);
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.05 });
      mat.envMap = env;
      mat.envMapIntensity = 0.02;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.d), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(S.x, 0.0015 + k * 0.0005, S.z);
      this.group.add(mesh);
      // the machine it shows (sheet 1 = AI No. 2, two arms; sheet 2 = AI No. 3, four arms), beside dashed outlines of
      // the machines before it, and the dimension arrow between their heights
      const art = sheetArt(k);
      // the drawing is shared out between the machine's arms (stroke i → arm i mod n): they ink at once
      const nA = PLANS.machines[k].arms.length;
      const parts = Array.from({ length: nA }, (_, j) => prep(art.strokes.filter((_, i) => i % nA === j)));
      this.sheets.push({ canvas: cv, c, tex, ground, mesh, D: prep(art.strokes), parts, asp, art });
    });
    // the arms (brass links on black-enamel bases; arm 2 is the machine sheet 1 drew, built big)
    const brass = new THREE.MeshPhysicalMaterial({ color: 0xa8824a, roughness: 0.5, metalness: 1 });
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
        slot.position.set(0, 0.008 * s + 0.026 * s + g * 0.009 * s, 0.025 * s + 0.0012);
        root.add(slot);
      }
      // its engraved name plate under the grille (what it is, in the same words as the sheets)
      const npc = plateCanvas(V3.plans.names[k], { w: 640, h: 140, id: `pc/v3/plan-machine${k}`, screws: true });
      const np = new THREE.Mesh(new THREE.PlaneGeometry(0.084 * s, 0.0184 * s), new THREE.MeshStandardMaterial({ map: mkTexture(npc), roughness: 0.4, envMap: env, envMapIntensity: 0.1 }));
      np.position.set(0, 0.008 * s + 0.013 * s, 0.025 * s + 0.0012);
      root.add(np);
      // a drafting lamp hung high over its sheet (out of frame): high enough that the arms, swinging 10 cm over the
      // paper, take no more light than the paper does
      const SH = PLANS.sheets[k];
      const lamp = new THREE.SpotLight(PLANS.lamp.colour, 0, 3, PLANS.lamp.angle, 0.7, 2);
      lamp.position.set(SH.x - 0.05, PLANS.lamp.height, SH.z - 0.05);
      lamp.target.position.set(SH.x, 0, SH.z);
      lamp.castShadow = true;
      lamp.shadow.mapSize.set(1024, 1024);
      lamp.shadow.bias = -0.0004;
      lamp.shadow.radius = 3;
      this.group.add(lamp, lamp.target);
      this.lamps.push(lamp);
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
    // the AI twin's blue, spilling down onto the desk from above (a faint ambience; each machine's lamp does the work)
    this.light = new THREE.PointLight(0x5d8dff, PLANS.lamp.ambience, 1.4, 1.6);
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
      // the hand-lettered labels, each once the pen has drawn what it names
      const nA = S.parts.length;
      const done = (i: number) => {
        const D = S.parts[i % nA], j = Math.floor(i / nA);
        return clamp01((p * Lmax - (j + 1 < D.len.length ? D.len[j + 1] : D.total) + 0.02) / 0.03);
      };
      const P = V3.plans;
      for (const g of S.art.ghosts) {
        const a = done(g.doneAt - 1);
        if (a <= 0) continue;
        c.globalAlpha = a;
        letter(c, `${P.names[g.name]}`, (g.x - g.w / 2) * sc, g.y * sc, g.w * sc, 0.034 * sc, `pc/v3/plan${k}-g${g.name}`);
        letter(c, P.forScale, (g.x - g.w / 2) * sc, (g.y + 0.036) * sc, g.w * sc, 0.026 * sc, `pc/v3/plan${k}-g${g.name}-fs`);
      }
      const da = done(S.art.dim.doneAt - 1);
      if (da > 0) {
        c.globalAlpha = da;
        const D = S.art.dim;
        c.save();
        c.translate((D.x - 0.022) * sc, ((D.y0 + D.y1) / 2) * sc);
        c.rotate(-Math.PI / 2);
        const L = Math.abs(D.y0 - D.y1) * sc;
        letter(c, P.dim[k], -L * 0.48, -0.017 * sc, L * 0.96, 0.03 * sc, `pc/v3/plan${k}-dim`);
        c.restore();
      }
      c.globalAlpha = 1;
      S.tex.needsUpdate = true;
    });
  }

  update(t: number, T: V3Times) {
    PLANS.machines.forEach((Mc, k) => {
      const S = this.sheets[k];
      const SH = PLANS.sheets[k];
      const p = this.prog(k, t, T);
      const busy = p > 0 && p < 1;
      // the brain box's grille glows while it draws (and dimly before / after); its lamp is on from the line's start
      this.grilles[k].emissiveIntensity = (busy ? 2.2 + 0.6 * Math.sin(t * 40 + k) : 0.5);
      this.lamps[k].intensity = PLANS.lamp.level[k] * (p > 0 ? 1 : 0.55);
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
  // the printed notes between the name and the title block
  const nx = W * 0.66, ny = H * 0.32, nw = W * 0.3, nh = H * 0.26;
  const lines = [`${P.notesHead}:`, ...P.notes.map((x, i) => `${i + 1}. ${x}`), `${P.notes.length + 1}. ${P.caption}.`];
  lines.forEach((line, i) => {
    const hh = nh / lines.length;
    drawFitted(c, fitText(c, line, { x: nx, y: ny + i * hh, w: nw, h: hh }, f(`pc/v3/plan${k}-note${i}`, hh * 0.62, { family: 'Martian Mono', weight: i ? 500 : 700, tracking: 0.03 })));
  });
  return cv;
}



/** a hand-lettered drafting label (stencil caps in the blueprint's white), fitted into its box */
function letter(c: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number, id: string) {
  c.fillStyle = PLANS.line;
  drawFitted(c, fitText(c, text, { x, y, w, h }, { id, family: 'Big Shoulders Display', weight: 700, maxSize: h, minSize: 6, upper: true, tracking: 0.08, align: 'center', valign: 'middle', maxLines: 1, padding: 0 }));
}
