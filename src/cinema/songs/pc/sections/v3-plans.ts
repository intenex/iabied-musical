import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted, type FitOptions } from '../../../kit/fit.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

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
  // h clears the brain box: the lower link's underside rides ≥ 1 cm over the box's lid (mv7-14: at 0.075 / 0.11
  // the links swept through the lids)
  machines: [
    { x: -0.24, z: -0.16, scale: 1, h: 0.09, arms: [{ dx: 0, l1: 0.15, l2: 0.15 }] },
    {
      x: 0.27,
      z: -0.215,
      scale: 1.55,
      h: 0.135,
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
  /** a two-arm machine's second arm runs this much higher (× scale), so the arms pass over each other, never through
   *  (mv7-14: both ran at one height and crossed in an X through each other) */
  stack: 0.02,
  /** pen-up travel between strokes: it costs `base` + `perUnit` × the distance in drawing length (so a long hop takes
   *  longer, eased from rest to rest, never a jump); the pen lifts and lowers over `liftShare` of each hop. It was a
   *  fixed 0.04, so long hops whipped across in a frame or two (a fan of ghost arms at 220.5) */
  travel: { base: 0.03, perUnit: 0.6, liftShare: 0.3 },
  /** the self-healing drafting mat under the sheets and machines (m: centre x/z, size, thickness, colours) */
  mat: { x: 0.06, z: -0.02, w: 0.98, d: 0.53, t: 0.003, ground: '#24392f', grid: 'rgba(214,232,214,0.16)', major: 'rgba(214,232,214,0.32)' },
  /** each sheet's paper thickness (m) and the masking tape at its corners (m: strip length, width) */
  paper: 0.00035,
  tape: { l: 0.038, w: 0.0125, colour: '#d6c9a2' },
};
/** the links' brass: roughness, brushing (anisotropy) and how much of the room it reflects */
const BRASS = { roughness: 0.48, anisotropy: 0.3, env: 0.45 };

const BP_W = [1536, 2048];

// ---------------------------------------------------------------- the drawings
type Pt = [number, number];
interface Drawing {
  strokes: Pt[][];
  /** drawing length (sheet units 0..1 of the width) where each stroke's pen goes down (`len`) and lifts (`end`), and
   *  the total; the pen-up hops from `park`, between strokes and back to `park` are counted in */
  len: number[];
  end: number[];
  total: number;
  park: Pt;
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

const hop = (a: Pt, b: Pt) => PLANS.travel.base + PLANS.travel.perUnit * Math.hypot(b[0] - a[0], b[1] - a[1]);
const strokeLen = (s: Pt[]) => s.reduce((L, p, i) => (i ? L + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0);

function prep(strokes: Pt[][], park: Pt): Drawing {
  const len: number[] = [];
  const end: number[] = [];
  let total = 0;
  let at = park;
  for (const s of strokes) {
    total += hop(at, s[0]);
    len.push(total);
    total += strokeLen(s);
    end.push(total);
    at = s[s.length - 1];
  }
  total += hop(at, park);
  return { strokes, len, end, total, park };
}

/** the point the pen is at after `d` of the drawing's length, and how far it is lifted (0 down … 1 up). Parked it is
 *  up; each hop eases from rest to rest (minJerk), lifting over its first `liftShare` and lowering over its last */
function penAt(D: Drawing, d: number): { p: Pt; lift: number } {
  const L = PLANS.travel.liftShare;
  const n = D.strokes.length;
  for (let k = 0; k <= n; k++) {
    const from = k === 0 ? D.park : D.strokes[k - 1][D.strokes[k - 1].length - 1];
    const to = k < n ? D.strokes[k][0] : D.park;
    const h0 = k === 0 ? 0 : D.end[k - 1];
    const h1 = k < n ? D.len[k] : D.total;
    if (d <= h1 || k === n) {
      const f = clamp01((d - h0) / Math.max(1e-6, h1 - h0));
      const m = minJerk(f);
      const up = k === 0 ? 1 : minJerk(clamp01(f / L));
      const down = k === n ? 1 : minJerk(clamp01((1 - f) / L));
      return { p: [from[0] + (to[0] - from[0]) * m, from[1] + (to[1] - from[1]) * m], lift: Math.min(up, down) };
    }
    if (d <= D.end[k]) {
      const s = D.strokes[k];
      let acc = D.len[k];
      for (let i = 1; i < s.length; i++) {
        const l = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
        if (d <= acc + l) {
          const g = l > 0 ? (d - acc) / l : 0;
          return { p: [s[i - 1][0] + (s[i][0] - s[i - 1][0]) * g, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * g], lift: 0 };
        }
        acc += l;
      }
      return { p: s[s.length - 1], lift: 0 };
    }
  }
  return { p: D.park, lift: 1 };
}

/** split a sheet's strokes between a machine's arms by side (left to right, about equal ink each), so each arm keeps
 *  to its own half and the arms never reach across each other; returns each stroke's [arm, index in its list] */
function splitBySide(strokes: Pt[][], nA: number): { lists: Pt[][][]; owner: [number, number][] } {
  const lists: Pt[][][] = Array.from({ length: nA }, () => []);
  const owner: [number, number][] = [];
  if (nA === 1) {
    strokes.forEach((s, i) => (lists[0].push(s), owner.push([0, i])));
    return { lists, owner };
  }
  const cx = strokes.map((s) => s.reduce((a, p) => a + p[0], 0) / s.length);
  const order = strokes.map((_, i) => i).sort((a, b) => cx[a] - cx[b]);
  const total = strokes.reduce((a, s) => a + strokeLen(s), 0);
  const armOf: number[] = [];
  let acc = 0;
  for (const i of order) {
    armOf[i] = Math.min(nA - 1, Math.floor((acc / total) * nA));
    acc += strokeLen(strokes[i]);
  }
  strokes.forEach((s, i) => {
    owner.push([armOf[i], lists[armOf[i]].length]);
    lists[armOf[i]].push(s);
  });
  return { lists, owner };
}
/** where arm j of an n-arm machine rests, pen up, in sheet units (toward its own side) */
const parkOf = (j: number, nA: number): Pt => [nA === 1 || j > 0 ? 0.88 : 0.12, 0.1];

// ---------------------------------------------------------------- the sheets
interface Sheet {
  canvas: HTMLCanvasElement;
  c: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  ground: HTMLCanvasElement;
  mesh: THREE.Mesh;
  D: Drawing;
  /** the drawing split between the machine's arms by side (`splitBySide`); `owner[i]` = stroke i's [arm, index] */
  parts: Drawing[];
  owner: [number, number][];
  /** sheet aspect (d / w) */
  asp: number;
  art: SheetArt;
}

export class Plans {
  readonly group = new THREE.Group();
  private sheets: Sheet[] = [];
  /** per machine, per arm */
  private arms: { root: THREE.Group; shoulder: THREE.Group; elbow: THREE.Group; pen: THREE.Group; body: THREE.Group; tip: THREE.Object3D; l1: number; l2: number; bx: number; bz: number; h: number; scale: number }[][] = [];
  private grilles: THREE.MeshStandardMaterial[] = [];
  private lamps: THREE.SpotLight[] = [];
  readonly light: THREE.PointLight;

  constructor(cin: Cinema) {
    const env = cin.envMap;
    const fibreTex = mkTexture(grainCanvas(512, 'fibre'), false, true);
    fibreTex.repeat.set(3, 3);
    const crinkleTex = mkTexture(grainCanvas(256, 'crinkle'), false, true);
    crinkleTex.repeat.set(2, 2);
    const MT = PLANS.mat;
    // the self-healing drafting mat everything stands on (dark green, a printed centimetre grid, a ruler edge)
    {
      const matMat = new THREE.MeshPhysicalMaterial({ map: mkTexture(matCanvas()), roughness: 0.78, sheen: 0.3, sheenRoughness: 0.8, sheenColor: new THREE.Color(0x6f8a78) });
      matMat.envMap = env;
      matMat.envMapIntensity = 0.04;
      const mat = new THREE.Mesh(new RoundedBoxGeometry(MT.w, MT.t, MT.d, 2, MT.t * 0.45), matMat);
      mat.position.set(MT.x, MT.t / 2, MT.z);
      mat.receiveShadow = true;
      this.group.add(mat);
    }
    const paperEdge = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.9 });
    const tapeMat = new THREE.MeshStandardMaterial({ map: mkTexture(tapeCanvas()), color: 0xffffff, roughness: 0.62, transparent: true, opacity: 0.93 });
    tapeMat.envMap = env;
    tapeMat.envMapIntensity = 0.06;
    PLANS.sheets.forEach((S, k) => {
      const W = BP_W[k], H = Math.round((W * S.d) / S.w);
      const asp = S.d / S.w;
      const [cv, c] = mkCanvas(W, H);
      const tex = mkTexture(cv);
      const ground = groundCanvas(W, H, k);
      // pre-printed: the title block (who drew it, what it is), the big name and the notes: the sheet tells its story
      // before the pen is done
      ground.getContext('2d')!.drawImage(titleBlock(k, W, H), 0, 0);
      // cyanotype on rag paper: the paper's tooth in the bump, a little sheen where the emulsion is thick
      const mat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.86, bumpMap: fibreTex, bumpScale: 0.35, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.05, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x5b78c8) });
      mat.envMap = env;
      mat.envMapIntensity = 0.02;
      // a real sheet: a thin board of paper (white core at the edges) lying on the mat
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(S.w, PLANS.paper, S.d), [paperEdge, paperEdge, mat, paperEdge, paperEdge, paperEdge]);
      mesh.position.set(S.x, sheetY(k) - PLANS.paper / 2, S.z);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      // masking tape across each corner, lying over the paper and the mat
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        const tp = new THREE.Mesh(new THREE.PlaneGeometry(PLANS.tape.l, PLANS.tape.w), tapeMat);
        tp.rotation.set(-Math.PI / 2, 0, sx * sz > 0 ? -Math.PI / 4 : Math.PI / 4);
        tp.position.set(S.x + sx * (S.w / 2 - 0.004), sheetY(k) + 0.00025 + k * 0.00005, S.z + sz * (S.d / 2 - 0.004));
        tp.receiveShadow = true;
        this.group.add(tp);
      }
      // the machine it shows (sheet 1 = AI No. 2, two arms; sheet 2 = AI No. 3, four arms), beside dashed outlines of
      // the machines before it, and the dimension arrow between their heights
      const art = sheetArt(k);
      // the drawing is shared out between the machine's arms by side: they ink at once, each in its own half
      const nA = PLANS.machines[k].arms.length;
      const { lists, owner } = splitBySide(art.strokes, nA);
      const parts = lists.map((L, j) => prep(L, parkOf(j, nA)));
      this.sheets.push({ canvas: cv, c, tex, ground, mesh, D: prep(art.strokes, parkOf(0, 1)), parts, owner, asp, art });
    });
    // the machines: machined brass links with round ends (brushed along their length, bevelled edges that catch the
    // lamp), steel pivot screws, black crinkle-enamel brain boxes with a chrome bezel round the glowing grille, on
    // brushed steel base plates; each pen a black technical pen in a brass collar
    // satin, not mirror: at roughness 0.3 the lamp straight overhead mirrored in the links' flat tops as a glowing tube
    const brass = new THREE.MeshPhysicalMaterial({ color: 0xa88550, roughness: BRASS.roughness, metalness: 1, anisotropy: BRASS.anisotropy });
    brass.envMap = env;
    brass.envMapIntensity = BRASS.env;
    const black = new THREE.MeshPhysicalMaterial({ color: 0x141517, roughness: 0.55, bumpMap: crinkleTex, bumpScale: 0.6, clearcoat: 0.35, clearcoatRoughness: 0.45 });
    black.envMap = env;
    black.envMapIntensity = 0.12;
    const steel = new THREE.MeshPhysicalMaterial({ color: 0xb4b8bd, roughness: 0.26, metalness: 1, anisotropy: 0.4 });
    steel.envMap = env;
    steel.envMapIntensity = 0.45;
    const chrome = new THREE.MeshPhysicalMaterial({ color: 0xdfe3e8, roughness: 0.12, metalness: 1 });
    chrome.envMap = env;
    chrome.envMapIntensity = 0.7;
    const penBlack = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.15 });
    penBlack.envMap = env;
    penBlack.envMapIntensity = 0.3;
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.8 });
    /** a slotted steel screw head with its washer, on top at height y (local), radius r */
    const screw = (parent: THREE.Object3D, x: number, y: number, z: number, r: number, turn: number) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.45, r * 1.45, r * 0.22, 24), steel);
      w.position.set(x, y + r * 0.11, z);
      const hd = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel);
      hd.scale.y = 0.45;
      hd.position.set(x, y + r * 0.22, z);
      const sl = new THREE.Mesh(new THREE.BoxGeometry(r * 2.02, r * 0.3, r * 0.26), slotMat);
      sl.position.set(x, y + r * 0.22 + r * 0.38, z);
      sl.rotation.y = turn;
      parent.add(w, hd, sl);
    };
    PLANS.machines.forEach((Mc, k) => {
      const s = Mc.scale;
      const nA = Mc.arms.length;
      const root = new THREE.Group();
      root.position.set(Mc.x, MT.t, Mc.z);
      this.group.add(root);
      // the base plate and the brain box with its glowing grille (as drawn: plate, box, four slots)
      const plate = new THREE.Mesh(new RoundedBoxGeometry(0.16 * s, 0.008 * s, 0.07 * s, 2, 0.0025 * s), steel);
      plate.position.y = 0.004 * s;
      plate.castShadow = plate.receiveShadow = true;
      const boxM = new THREE.Mesh(new RoundedBoxGeometry(0.1 * s, 0.06 * s, 0.05 * s, 3, 0.005 * s), black);
      boxM.position.y = 0.008 * s + 0.03 * s;
      boxM.castShadow = boxM.receiveShadow = true;
      root.add(plate, boxM);
      for (const [px, pz] of [[-0.07, -0.028], [0.07, -0.028], [-0.07, 0.028], [0.07, 0.028]]) screw(root, px * s, 0.008 * s, pz * s, 0.0032 * s, px * 7 + pz * 13);
      const grille = new THREE.MeshStandardMaterial({ color: 0x050810, emissive: 0x3d7bff, emissiveIntensity: 0, roughness: 0.4 });
      grille.envMap = env;
      grille.envMapIntensity = 0.02;
      this.grilles.push(grille);
      const gy0 = 0.008 * s + 0.026 * s, fz = 0.025 * s;
      for (let g = 0; g < 4; g++) {
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, 0.004 * s, 0.002), grille);
        slot.position.set(0, gy0 + g * 0.009 * s, fz + 0.0012);
        root.add(slot);
      }
      // the chrome bezel round the grille (four bars, proud of the face)
      const bw = 0.078 * s, bh = 0.036 * s, bt = 0.0026 * s, gyc = gy0 + 0.0135 * s;
      for (const [w, h, x, y] of [[bw, bt, 0, gyc + bh / 2], [bw, bt, 0, gyc - bh / 2], [bt, bh, -bw / 2, gyc], [bt, bh, bw / 2, gyc]]) {
        const bar = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.003 * s, 2, 0.0009 * s), chrome);
        bar.position.set(x, y, fz + 0.0015);
        root.add(bar);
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
      const boxTop = 0.068 * s;
      Mc.arms.forEach((A, j) => {
        // arm j's shoulder height above the mat (the second arm of a pair rides higher: they pass over each other)
        const h = Mc.h + (nA > 1 ? j * PLANS.stack * s : 0);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.006 * s, 0.008 * s, h - boxTop, 20), steel);
        post.position.set(A.dx * s, boxTop + (h - boxTop) / 2, 0);
        post.castShadow = true;
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0105 * s, 0.0105 * s, 0.006 * s, 24), steel);
        collar.position.set(A.dx * s, boxTop + 0.003 * s, 0);
        root.add(post, collar);
        const shoulder = new THREE.Group();
        shoulder.position.set(A.dx * s, h, 0);
        root.add(shoulder);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.012 * s, 0.012 * s, 0.012 * s, 28), brass);
        hub.castShadow = true;
        shoulder.add(hub);
        screw(shoulder, 0, 0.006 * s, 0, 0.0045 * s, 0.6 + j);
        const link1 = new THREE.Mesh(linkGeo(A.l1, 0.016 * s, 0.006 * s), brass);
        link1.castShadow = true;
        shoulder.add(link1);
        const elbow = new THREE.Group();
        elbow.position.x = A.l1;
        shoulder.add(elbow);
        const hub2 = new THREE.Mesh(new THREE.CylinderGeometry(0.011 * s, 0.011 * s, 0.014 * s, 28), brass);
        hub2.castShadow = true;
        elbow.add(hub2);
        screw(elbow, 0, 0.007 * s, 0, 0.004 * s, 1.9 + j);
        const link2 = new THREE.Mesh(linkGeo(A.l2, 0.014 * s, 0.006 * s), brass);
        link2.position.y = -0.006 * s;
        link2.castShadow = true;
        elbow.add(link2);
        const pen = new THREE.Group();
        pen.position.set(A.l2, 0, 0);
        elbow.add(pen);
        // the pen: a brass collar with a thumbscrew, a black technical pen down to a steel tube nib that, pen down,
        // stands exactly on the sheet's face (it sank 2-3 mm into it)
        const reach = h - (sheetY(k) - MT.t);
        const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.0075 * s, 0.0075 * s, 0.018 * s, 24), brass);
        holder.position.y = -0.006 * s;
        holder.castShadow = true;
        const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.0028 * s, 0.0028 * s, 0.009 * s, 12), steel);
        thumb.rotation.z = Math.PI / 2;
        // under the arm's link, so it never sweeps through it as the pen turns (mv7-14: at the link's height it cut
        // 2-4 mm into the brass)
        thumb.position.set(0.0105 * s, -0.0122 * s, 0);
        pen.add(holder, thumb);
        const nibL = 0.007 * s, coneL = 0.008 * s, barTop = -0.015 * s;
        const barL = reach + barTop - nibL - coneL;
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0042 * s, 0.0042 * s, barL, 20), penBlack);
        barrel.position.y = barTop - barL / 2;
        barrel.castShadow = true;
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0045 * s, 0.0045 * s, 0.003 * s, 20), chrome);
        ring.position.y = barTop - barL + 0.0035 * s;
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.0012 * s, 0.0042 * s, coneL, 20), chrome);
        cone.position.y = barTop - barL - coneL / 2;
        const nib = new THREE.Mesh(new THREE.CylinderGeometry(0.0006 * s, 0.0007 * s, nibL, 10), steel);
        nib.position.y = barTop - barL - coneL - nibL / 2;
        // the collar and its thumbscrew are fixed on the link's end; the pen itself slides up and down in the collar
        // (mv7-14: the whole pen lifted, collar and all, and the thumbscrew rose through the link)
        const body = new THREE.Group();
        body.add(barrel, ring, cone, nib);
        pen.add(body);
        const tip = new THREE.Object3D();
        tip.position.y = -reach;
        body.add(tip);
        list.push({ root, shoulder, elbow, pen, body, tip, l1: A.l1, l2: A.l2, bx: Mc.x + A.dx * s, bz: Mc.z, h, scale: s });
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
      const done = (i: number) => {
        const [a, j] = S.owner[i];
        return clamp01((p * Lmax - S.parts[a].end[j] + 0.01) / 0.03);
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
        // every arm runs its own list from its park and back, eased hop by hop (penAt); before and after, parked
        const at = penAt(S.parts[j], Math.min(p * Lmax, S.parts[j].total));
        const pt = at.p;
        const lx = SH.x - SH.w / 2 + pt[0] * SH.w;
        const lz = SH.z - SH.d / 2 + (pt[1] / S.asp) * SH.d;
        const dx = lx - arm.bx, dz = lz - arm.bz;
        const r = Math.min(Math.hypot(dx, dz), arm.l1 + arm.l2 - 1e-4);
        const cos2 = (r * r - arm.l1 * arm.l1 - arm.l2 * arm.l2) / (2 * arm.l1 * arm.l2);
        // the elbow bends outward, away from the machine's other arm (left arm's elbow left, right arm's right), so a
        // pair never folds across itself
        const outward = this.arms[k].length > 1 ? (j ? 1 : -1) : 1;
        const th2 = Math.acos(Math.max(-1, Math.min(1, cos2))) * outward;
        const phi = Math.atan2(dz, dx);
        const th1 = phi - Math.atan2(arm.l2 * Math.sin(th2), arm.l1 + arm.l2 * Math.cos(th2));
        arm.shoulder.rotation.y = -th1;
        arm.elbow.rotation.y = -th2;
        arm.pen.rotation.y = th1 + th2;
        arm.body.position.y = at.lift * PLANS.lift * arm.scale;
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

/** the face of sheet k above the desk (m): on the mat, one paper thick */
const sheetY = (_k: number) => PLANS.mat.t + PLANS.paper;

/** a linkage bar from x = 0 to `len` with round ends (width w, thickness t, centred on y = 0), bevelled so its edges
 *  catch the lamp; UVs run along its length (the brushing) */
function linkGeo(len: number, w: number, t: number) {
  const r = w / 2;
  const sh = new THREE.Shape();
  sh.moveTo(0, -r);
  sh.lineTo(len, -r);
  sh.absarc(len, 0, r, -Math.PI / 2, Math.PI / 2, false);
  sh.lineTo(0, r);
  sh.absarc(0, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  const bev = t * 0.2;
  const g = new THREE.ExtrudeGeometry(sh, { depth: t - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 3, curveSegments: 18 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -(t - 2 * bev) / 2, 0);
  g.computeVertexNormals();
  return g;
}

/** tileable grain for bump maps: 'fibre' (rag paper's tooth: short crossing fibres over a soft mottle) or 'crinkle'
 *  (crinkle enamel's wrinkled skin) */
function grainCanvas(n: number, kind: 'fibre' | 'crinkle') {
  const [cv, c] = mkCanvas(n, n);
  const img = c.createImageData(n, n);
  const d = img.data;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      let v: number;
      if (kind === 'fibre') v = 0.55 * vnoise2(x / 24, y / 24) + 0.3 * vnoise2(x / 5, y / 5) + 0.15 * h2(x, y);
      else {
        const w = vnoise2(x / 7 + 3 * vnoise2(x / 31, y / 31), y / 7);
        v = 0.5 + 0.5 * Math.sin(w * 18) * (0.6 + 0.4 * vnoise2(x / 13, y / 13));
      }
      const g = Math.max(0, Math.min(255, v * 255));
      d[i] = d[i + 1] = d[i + 2] = g;
      d[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  if (kind === 'fibre') {
    c.globalAlpha = 0.18;
    c.lineWidth = 1;
    for (let k = 0; k < 900; k++) {
      const x = h2(k, 1) * n, y = h2(k, 2) * n, a = h2(k, 3) * Math.PI, l = 4 + 14 * h2(k, 4);
      c.strokeStyle = h2(k, 5) > 0.5 ? '#fff' : '#000';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  return cv;
}

/** the drafting mat: dark green with a soft mottle, a printed centimetre grid (every 5 cm bolder), 45° and 60° guide
 *  lines faint across it, and ruler ticks with numbers along its top and left edges */
function matCanvas() {
  const M = PLANS.mat;
  const W = 2048, H = Math.round((W * M.d) / M.w);
  const pxm = W / M.w;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = M.ground;
  c.fillRect(0, 0, W, H);
  const img = c.getImageData(0, 0, W, H);
  const d = img.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const e = (0.7 * vnoise2(x / 160, y / 160) + 0.3 * h2(x, y) - 0.5) * 14;
      d[i] += e;
      d[i + 1] += e;
      d[i + 2] += e;
    }
  c.putImageData(img, 0, 0);
  const x0 = 0.03 * pxm, y0 = 0.03 * pxm;
  for (let k = 0; ; k++) {
    const x = x0 + k * 0.01 * pxm;
    if (x > W) break;
    c.strokeStyle = k % 5 ? M.grid : M.major;
    c.lineWidth = k % 5 ? 1.2 : 2;
    c.beginPath();
    c.moveTo(x, y0);
    c.lineTo(x, H);
    c.stroke();
    if (k % 5 === 0) {
      c.fillStyle = M.major;
      c.font = `600 ${Math.round(0.011 * pxm)}px "IBM Plex Mono", monospace`;
      c.textAlign = 'center';
      // a number only where it fits whole on the mat (sweep 9: "95" ran 14 px past the canvas's right edge)
      if (x + c.measureText(String(k)).width / 2 <= W - 2) c.fillText(String(k), x, y0 - 0.008 * pxm);
    }
  }
  for (let k = 0; ; k++) {
    const y = y0 + k * 0.01 * pxm;
    if (y > H) break;
    c.strokeStyle = k % 5 ? M.grid : M.major;
    c.lineWidth = k % 5 ? 1.2 : 2;
    c.beginPath();
    c.moveTo(x0, y);
    c.lineTo(W, y);
    c.stroke();
  }
  c.strokeStyle = M.grid;
  c.lineWidth = 1.4;
  for (const a of [Math.PI / 4, Math.PI / 3]) {
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x0 + Math.cos(a) * W * 2, y0 + Math.sin(a) * W * 2);
    c.stroke();
  }
  return cv;
}

/** masking tape: cream crepe paper, a little darker at its torn ends */
function tapeCanvas() {
  const W = 256, H = 84;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = PLANS.tape.colour;
  c.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 2) {
    c.fillStyle = `rgba(120,100,60,${0.05 + 0.06 * h2(x, 7)})`;
    c.fillRect(x, 0, 1, H);
  }
  c.globalCompositeOperation = 'destination-out';
  for (const e of [0, 1]) {
    c.beginPath();
    c.moveTo(e ? W : 0, 0);
    for (let y = 0; y <= H; y += 6) c.lineTo(e ? W - 4 - 6 * h2(y, 11 + e) : 4 + 6 * h2(y, 11 + e), y);
    c.lineTo(e ? W : 0, H);
    c.fill();
  }
  c.globalCompositeOperation = 'source-over';
  return cv;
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
