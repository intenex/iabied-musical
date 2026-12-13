import * as THREE from 'three';
import { art, cutPath, fitText, setFont, Cut, PBox, PAL, FAM, type RigU } from './v2-paper.ts';
import { V2 } from '../copy.ts';

/**
 * Verse 2 set 4: THE HEIST MAP. A 1960s city map on a desk under a lamp,
 * its buildings standing up out of it as pop-up cut-outs. The exam is a red
 * dotted line round the lab's district ("where they were meant to stay");
 * past it, printed in red, OUT OF SCOPE; across town, the Hugging Face
 * library. The swarm is tiny pawns streaming along the streets.
 *
 * Map space: x east (-4.6..4.6), z south (-3..3), the map on y = 0.
 */

/** sweep 10 round 9 (critic 9, AAA 1 and 3): how the map is made and lit, by level. 0 = before; 1 = the film's shared look
 *  in the map shot (corner shading, contact shadows, the film response; v2.ts `poseMapShot`); 2 = 1 + the desk lamp as a
 *  pool (v2.ts `MAP_POOL`); 3 = 2 + the paper's make (MAP_PAPER, painted at SETUP: in the two-up as well).
 *  `&ghmapmake=0..3` picks a level; `&ghmapmake=0` shows the before */
export const MAP_MAKE = Number(/[?&]ghmapmake=([0-3])(&|$)/.exec(typeof location !== 'undefined' ? location.search : '')?.[1] ?? 3);
/** the paper's make (level 3). The sheet was folded in six and opened flat: every other panel is `panel` darker, each
 *  crease has a lit side and a shaded side (`crease`: strength, `creaseW`: half-width, canvas px of 2048). `neat`: the
 *  printed neat line's distance from the sheet's edge (px); `edge`: how much the sheet's edge has darkened with age;
 *  `cut`: how bright the pop-ups' cut edges are (the card's cream core showing round each silhouette) and `base`, the
 *  shade along their feet */
export const MAP_PAPER = { panel: 0.035, crease: 0.12, creaseW: 30, neat: 10, edge: 0.1, cut: 0.45, base: 0.28 };

const rnd = (s: number) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const MAP = {
  W: 9.2,
  D: 6.0,
  avenues: [-3.7, -2.35, -1.0, 0.35, 1.7, 3.05, 4.2],
  streets: [-2.3, -1.0, 0.3, 1.6, 2.6],
  street: 0.2,
  exam: { x0: -4.45, x1: -1.3, z0: -2.85, z1: 1.05 },
  /** the gap in the dotted line (on the exam's east side) */
  gate: new THREE.Vector3(-1.3, 0, 0.3),
  lab: new THREE.Vector3(-2.95, 0, -1.55),
  library: new THREE.Vector3(3.0, 0, 1.1),
};

export interface MapSet {
  group: THREE.Group;
  labFace: Cut;
  labRoom: THREE.Group;
  labRacks: PBox[];
  library: Cut;
  beacon: Cut;
  /** the route out (lab gate → library) and the route back (library → lab) */
  out: THREE.CatmullRomCurve3;
  back: THREE.CatmullRomCurve3;
  inside: (i: number) => { x: number; z: number };
}

const mx = (x: number) => ((x + MAP.W / 2) / MAP.W) * 2048;
const mz = (z: number) => ((z + MAP.D / 2) / MAP.D) * 1336;

function mapArt() {
  return art(2048, 1336, (c, w, h) => {
    // paper and blocks
    c.fillStyle = '#E9DDBC';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#DCC690';
    const A = MAP.avenues;
    const S = MAP.streets;
    const xs = [-MAP.W / 2, ...A, MAP.W / 2];
    const zs = [-MAP.D / 2, ...S, MAP.D / 2];
    const hw = MAP.street / 2;
    for (let i = 0; i < xs.length - 1; i++)
      for (let j = 0; j < zs.length - 1; j++) {
        const x0 = xs[i] + (i ? hw : 0);
        const x1 = xs[i + 1] - (i + 1 < xs.length - 1 ? hw : 0);
        const z0 = zs[j] + (j ? hw : 0);
        const z1 = zs[j + 1] - (j + 1 < zs.length - 1 ? hw : 0);
        c.fillStyle = rnd(i * 13 + j) > 0.85 ? '#B9C9A0' : '#DCC690';
        c.fillRect(mx(x0) + 3, mz(z0) + 3, mx(x1) - mx(x0) - 6, mz(z1) - mz(z0) - 6);
      }
    // the river across the top right
    c.fillStyle = '#5E9C97';
    c.beginPath();
    c.moveTo(mx(0.9), 0);
    c.bezierCurveTo(mx(1.6), mz(-2.4), mx(3.2), mz(-2.0), w, mz(-2.6));
    c.lineTo(w, mz(-2.05));
    c.bezierCurveTo(mx(3.2), mz(-1.5), mx(1.4), mz(-1.9), mx(0.5), 0);
    c.fill();
    // the exam: a red dotted line round the lab's district, with a gap at the gate
    const E = MAP.exam;
    c.strokeStyle = PAL.red;
    c.lineWidth = 9;
    c.setLineDash([26, 18]);
    c.beginPath();
    c.moveTo(mx(E.x1), mz(MAP.gate.z - 0.32));
    c.lineTo(mx(E.x1), mz(E.z0));
    c.lineTo(mx(E.x0), mz(E.z0));
    c.lineTo(mx(E.x0), mz(E.z1));
    c.lineTo(mx(E.x1), mz(E.z1));
    c.lineTo(mx(E.x1), mz(MAP.gate.z + 0.32));
    c.stroke();
    c.setLineDash([]);
    // its label, in a cream box
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const lx = mx(E.x0 + 0.12);
    const ly = mz(E.z1 - 0.32);
    setFont(c, FAM.display, 900, 54, 0.08);
    c.fillStyle = PAL.red;
    c.fillText(V2.map.exam, lx, ly);
    setFont(c, FAM.mono, 500, 19, 0.04);
    c.fillStyle = 'rgba(120,20,10,0.9)';
    c.fillText(V2.map.examSub, lx, ly + 40);
    // OUT OF SCOPE, printed past the line
    c.save();
    c.translate(mx(0.15), mz(-0.42));
    c.rotate(-0.06);
    setFont(c, FAM.display, 900, 84, 0.1);
    c.fillStyle = PAL.red;
    c.textAlign = 'center';
    c.fillText(V2.map.outOfScope, 0, 0);
    c.restore();
    // a coffee ring
    c.strokeStyle = 'rgba(90,50,20,0.25)';
    c.lineWidth = 10;
    c.beginPath();
    c.arc(mx(3.6), mz(-1.0), 70, 0.3, 5.7);
    c.stroke();
    // folds
    if (MAP_MAKE < 3) {
      c.fillStyle = 'rgba(0,0,0,0.05)';
      c.fillRect(w / 3, 0, 4, h);
      c.fillRect((2 * w) / 3, 0, 4, h);
      c.fillRect(0, h / 2, w, 4);
      return;
    }
    // ...as a folded sheet opened flat (MAP_PAPER): panels that take the lamp a little differently, creases with relief
    const K = MAP_PAPER;
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++)
        if ((i + j) % 2) {
          c.fillStyle = `rgba(40,25,5,${K.panel})`;
          c.fillRect((i * w) / 3, (j * h) / 2, w / 3, h / 2);
        }
    const crease = (at: number, vertical: boolean) => {
      const g = vertical ? c.createLinearGradient(at - K.creaseW, 0, at + K.creaseW, 0) : c.createLinearGradient(0, at - K.creaseW, 0, at + K.creaseW);
      g.addColorStop(0, 'rgba(255,248,228,0)');
      g.addColorStop(0.45, `rgba(255,248,228,${K.crease})`);
      g.addColorStop(0.5, `rgba(50,30,8,${K.crease * 1.6})`);
      g.addColorStop(0.56, `rgba(50,30,8,${K.crease})`);
      g.addColorStop(1, 'rgba(50,30,8,0)');
      c.fillStyle = g;
      if (vertical) c.fillRect(at - K.creaseW, 0, 2 * K.creaseW, h);
      else c.fillRect(0, at - K.creaseW, w, 2 * K.creaseW);
    };
    crease(w / 3, true);
    crease((2 * w) / 3, true);
    crease(h / 2, false);
    // the printed neat line, and the sheet's edge gone a little brown
    c.strokeStyle = 'rgba(30,62,60,0.75)';
    c.lineWidth = 4;
    c.strokeRect(K.neat, K.neat, w - 2 * K.neat, h - 2 * K.neat);
    for (const [x0, y0, x1, y1, rw, rh] of [[0, 0, 18, 0, 18, h], [w, 0, w - 18, 0, -18, h], [0, 0, 0, 18, w, 18], [0, h, 0, h - 18, w, -18]] as const) {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(60,35,10,${K.edge})`);
      g.addColorStop(1, 'rgba(60,35,10,0)');
      c.fillStyle = g;
      c.fillRect(x0, y0, rw, rh);
    }
  });
}

/** a pop-up building cut-out: a blocky silhouette with a grid of windows */
function standupArt(seed: number, col: string) {
  return art(256, 256, (c, w, h) => {
    c.fillStyle = col;
    const top = 30 + rnd(seed) * 80;
    const step = rnd(seed + 1) > 0.5;
    const pts: [number, number][] = step
      ? [[0, h], [0, top + 40], [w * 0.3, top + 40], [w * 0.3, top], [w * 0.75, top], [w * 0.75, top + 20], [w, top + 20], [w, h]]
      : [[0, h], [0, top], [w, top], [w, h]];
    cutPath(c, pts, 1.5, seed);
    c.fill();
    c.fillStyle = 'rgba(10,20,20,0.55)';
    for (let y = top + 56; y < h - 20; y += 30) for (let x = 20; x < w - 30; x += 30) if (rnd(x + y * 3 + seed) > 0.25) c.fillRect(x, y, 14, 18);
    if (MAP_MAKE >= 3) {
      // the card's cut edge (its cream core shows round the silhouette) and the shade along its foot
      c.strokeStyle = `rgba(255,246,225,${MAP_PAPER.cut})`;
      c.lineWidth = 5;
      cutPath(c, pts, 1.5, seed);
      c.stroke();
      c.fillStyle = `rgba(10,8,5,${MAP_PAPER.base})`;
      c.fillRect(0, h - 10, w, 10);
    }
  });
}

function labArt() {
  // the lab: a modernist slab with a sign on the roof; its windows are holes
  return art(768, 768, (c, w, h) => {
    c.fillStyle = PAL.teal;
    cutPath(c, [[0, h], [0, 230], [w, 230], [w, h]], 1.2, 201);
    c.fill();
    // the sign frame on the roof
    c.fillStyle = PAL.ink;
    c.fillRect(70, 30, w - 140, 170);
    c.fillRect(140, 200, 20, 32);
    c.fillRect(w - 160, 200, 20, 32);
    c.fillStyle = PAL.cream;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const [a, b] = V2.map.lab === 'THE LAB' ? V2.lab.sign : V2.lab.sign;
    const s1 = fitText(c, a, FAM.display, 900, w * 0.7, 76, 0.1);
    setFont(c, FAM.display, 900, s1, 0.1);
    c.fillText(a, w / 2, 82);
    const s2 = fitText(c, b, FAM.display, 900, w * 0.74, 64, 0.1);
    setFont(c, FAM.display, 900, s2, 0.1);
    c.fillText(b, w / 2, 152);
    // window holes
    c.globalCompositeOperation = 'destination-out';
    for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) c.fillRect(56 + k * 112, 280 + r * 110, 72, 72);
    c.globalCompositeOperation = 'source-over';
    // a company plate by the door
    c.fillStyle = PAL.cream;
    c.fillRect(w / 2 - 110, h - 60, 220, 44);
    c.fillStyle = PAL.ink;
    setFont(c, FAM.mono, 500, 26, 0.18);
    c.fillText(V2.lab.signSub, w / 2, h - 37);
  });
}

function libraryArt() {
  return art(640, 520, (c, w, h) => {
    c.fillStyle = PAL.cream;
    cutPath(c, [[20, h], [20, h - 30], [40, h - 30], [40, 200], [w - 40, 200], [w - 40, h - 30], [w - 20, h - 30], [w - 20, h]], 1.2, 301);
    c.fill();
    cutPath(c, [[10, 200], [w / 2, 30], [w - 10, 200]], 1.2, 302);
    c.fill();
    c.fillStyle = PAL.mustard;
    cutPath(c, [[60, 186], [w / 2, 66], [w - 60, 186]], 1, 303);
    c.fill();
    // columns (gaps are mustard wall)
    c.fillStyle = PAL.mustard;
    for (let i = 0; i < 5; i++) c.fillRect(78 + i * 104, 262, 52, h - 300);
    // the frieze name
    c.fillStyle = PAL.mustardDeep;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const s = fitText(c, V2.map.library, FAM.display, 900, w * 0.8, 70, 0.08);
    setFont(c, FAM.display, 900, s, 0.08);
    c.fillText(V2.map.library, w / 2, 230);
  });
}

function deskArt() {
  return art(1024, 1024, (c, w, h) => {
    c.fillStyle = '#2a170c';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) {
      c.fillStyle = `rgba(10,4,2,${0.12 + 0.18 * rnd(i)})`;
      c.fillRect(0, rnd(i * 2.3) * h, w, 1 + rnd(i) * 4);
    }
  });
}

export function buildMap(U: RigU): MapSet {
  const group = new THREE.Group();
  const add = <T extends { mesh: THREE.Object3D }>(o: T, parent: THREE.Object3D = group) => {
    parent.add(o.mesh);
    return o;
  };
  add(new Cut(U, { w: 30, h: 22, map: deskArt(), cast: false })).at(0, -0.01, 0, 0, -Math.PI / 2);
  const paper = add(new Cut(U, { w: MAP.W, h: MAP.D, map: mapArt(), cast: false }));
  paper.at(0, 0.002, 0, 0, -Math.PI / 2);
  // pop-up blocks (skip the streets, the exam's open ground and the landmarks)
  const cols = [PAL.tealDeep, '#2c5552', PAL.creamDim, '#8C6A3A', PAL.ink];
  const A = MAP.avenues;
  const S = MAP.streets;
  const xs = [-MAP.W / 2, ...A, MAP.W / 2];
  const zs = [-MAP.D / 2, ...S, MAP.D / 2];
  let seed = 1;
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < zs.length - 1; j++) {
      const cx = (xs[i] + xs[i + 1]) / 2;
      const cz = (zs[j] + zs[j + 1]) / 2;
      if (Math.hypot(cx - MAP.lab.x, cz - MAP.lab.z) < 1.2) continue;
      // the exam's ground stays open (the crowd and its label), and so does OUT OF SCOPE
      if (cx > MAP.exam.x0 && cx < MAP.exam.x1 && cz > MAP.exam.z0 && cz < MAP.exam.z1) continue;
      if (cx > -1.6 && cx < 1.2 && cz > -1.1 && cz < 0.35) continue;
      if (Math.hypot(cx - MAP.library.x, cz - MAP.library.z) < 0.9) continue;
      const bw = xs[i + 1] - xs[i] - MAP.street;
      const n = bw > 1.1 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        seed++;
        const w = (bw / n) * (0.7 + 0.25 * rnd(seed));
        const hgt = 0.25 + 0.55 * rnd(seed * 1.7);
        const x = xs[i] + MAP.street / 2 + (bw / n) * (k + 0.5);
        const z = zs[j + 1] - MAP.street / 2 - 0.12 - rnd(seed * 3) * 0.2;
        const col = cols[Math.floor(rnd(seed * 5) * cols.length)];
        add(new Cut(U, { w, h: hgt, map: standupArt(seed, col), anchor: 'bottom' })).at(x, 0, z, (rnd(seed * 7) - 0.5) * 0.2);
      }
    }
  // the lab, with its rooms (and servers) behind the windows
  const labFace = add(new Cut(U, { w: 1.6, h: 1.6, map: labArt(), anchor: 'bottom' }));
  labFace.at(MAP.lab.x, 0, MAP.lab.z + 0.45);
  const labRoom = new THREE.Group();
  labRoom.position.set(MAP.lab.x, 0, MAP.lab.z);
  group.add(labRoom);
  // a hollow room behind the facade: back wall, roof (the servers show through the windows)
  const dark = art(64, 64, (c) => ((c.fillStyle = '#0a1414'), c.fillRect(0, 0, 64, 64)));
  add(new Cut(U, { w: 1.6, h: 1.12, map: dark, anchor: 'bottom' }), labRoom).at(0, 0, -0.2);
  add(new Cut(U, { w: 1.6, h: 0.7, map: dark }), labRoom).at(0, 1.12, 0.12, 0, -Math.PI / 2);
  for (const sx of [-0.8, 0.8]) add(new Cut(U, { w: 0.68, h: 1.12, map: dark, anchor: 'bottom' }), labRoom).at(sx, 0, 0.12, Math.PI / 2);
  const labRacks: PBox[] = [];
  const rf = art(64, 160, (c, w, h) => { c.fillStyle = '#0d0f10'; c.fillRect(0, 0, w, h); });
  const re = art(64, 160, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for (let y = 10; y < h - 10; y += 14) for (let x = 8; x < w - 8; x += 10) if (rnd(x + y * 7) > 0.4) c.fillRect(x, y, 4, 4); });
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < 5; k++) {
      const b = add(new PBox(U, { w: 0.16, h: 0.42, d: 0.16, maps: [rf, rf, rf, rf, rf, rf], emits: [null, null, null, null, re, null] }), group);
      b.at(MAP.lab.x - 0.6 + k * 0.3, 0.02 + r * 0.55, MAP.lab.z + 0.3);
      b.emitCol.value.setRGB(0.3, 0.55, 1.0);
      b.emitGain.value = 1.4;
      labRacks.push(b);
    }
  // a floor plate inside the lab so the upper rack row stands on something
  add(new PBox(U, { w: 1.55, h: 0.04, d: 0.85, maps: rf }), labRoom).at(0, 0.5, 0);
  // the alarm beacon on the lab's sign (it lights on "broke into")
  const beacon = add(new Cut(U, { w: 0.18, h: 0.16, map: art(64, 64, (c) => { c.fillStyle = '#5a1008'; c.beginPath(); c.arc(32, 40, 26, Math.PI, 0); c.fill(); c.fillRect(4, 40, 56, 14); }), emit: art(64, 64, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#ff3020'; c.beginPath(); c.arc(32, 40, 24, Math.PI, 0); c.fill(); }), anchor: 'bottom', cast: false }));
  beacon.at(MAP.lab.x + 0.55, 1.6, MAP.lab.z + 0.47);
  beacon.u.uEmitGain.value = 0;
  // the library
  const library = add(new Cut(U, { w: 1.25, h: 1.0, map: libraryArt(), anchor: 'bottom' }));
  library.at(MAP.library.x, 0, MAP.library.z, -0.18);
  // routes: out of the gate, along the street, to the library; and back along another street
  const P = (x: number, z: number) => new THREE.Vector3(x, 0, z);
  const out = new THREE.CatmullRomCurve3([P(-2.4, -0.6), P(-1.9, 0.3), P(-1.3, 0.3), P(-0.4, 0.3), P(1.0, 0.3), P(1.7, 0.5), P(1.75, 1.2), P(2.3, 1.55), P(2.9, 1.5)], false, 'centripetal');
  const back = new THREE.CatmullRomCurve3([P(3.0, 1.45), P(2.2, 1.6), P(1.75, 1.0), P(1.6, -0.9), P(0.4, -1.0), P(-0.9, -1.0), P(-1.3, -0.4), P(-1.6, 0.3), P(-2.4, 0.1), P(-2.9, -0.85)], false, 'centripetal');
  // the 500 who stayed: a loose crowd in the exam ground
  const inside = (i: number) => {
    const cols2 = 40;
    const r = Math.floor(i / cols2);
    const k = i % cols2;
    return { x: MAP.exam.x0 + 0.2 + k * 0.072 + (rnd(i * 3.1) - 0.5) * 0.03, z: -0.85 + r * 0.072 + (rnd(i * 1.9) - 0.5) * 0.03 };
  };
  return { group, labFace, labRoom, labRacks, library, out, back, inside, beacon };
}
