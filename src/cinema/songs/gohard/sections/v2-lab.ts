import * as THREE from 'three';
import { art, cutPath, fitText, setFont, Cut, PBox, NoteField, PAL, FAM, type RigU } from './v2-paper.ts';
import { V2 } from '../copy.ts';

/**
 * Verse 2 set 5: THE LAB THAT MADE THEM, after the break-in. A row of server
 * cabinets (the "scenes") gone alarm-red, and behind them, on the back
 * wall, the agents' secret message board: cork, a clamp lamp, notes and red
 * string multiplying. A hand comes down and rips it off the wall; a new one
 * springs up in its place; one pawn pins a single note and the lamp closes
 * on it (the break's teletype types onto that note).
 *
 * Local space: floor y = 0, the back wall at z = LAB.wallZ, the board centred
 * at LAB.board, the rack row along z = LAB.rackZ, camera looks down -z.
 */

const rnd = (s: number) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const LAB = {
  wallZ: -6.0,
  rackZ: -0.9,
  /** the gap between the two halves of the rack row */
  gap: 1.25,
  /** the lit nameplate over the gap (centre height, size) */
  nameplate: { y: 2.42, w: 2.9, h: 0.58 },
  board: new THREE.Vector3(0, 2.05, -5.92),
  boardW: 3.4,
  boardH: 2.1,
  /** the ledge the pawns stand on, under the board */
  ledgeY: 0.86,
  ledgeZ: -5.62,
  /** the single note's place on the new board (local to the board) */
  noteAt: new THREE.Vector2(0.18, 0.06),
  noteW: 0.5,
  noteH: 0.66,
};

export const NOTES = 420;

export interface Board {
  root: THREE.Group;
  cork: Cut;
  notes: NoteField;
  strings: THREE.InstancedMesh;
  stringMat: THREE.ShaderMaterial;
  /** note i's centre in board space */
  spots: THREE.Vector2[];
}

export interface LabSet {
  group: THREE.Group;
  racks: PBox[];
  boardA: Board;
  boardB: Board;
  lamp: Cut;
  arm: THREE.Group;
  armCut: Cut;
  note: Cut;
  pin: Cut;
  wiped: Cut;
  wall: Cut;
  /** THE LAB THAT MADE THEM, lit, over the gap in the rack row */
  nameplate: Cut;
}

/** the message board's look (sweep 7 pass 6: the cork read as a flat brown panel and its frame was lost in the dark) */
const CORK = {
  /** canvas pixels across the board (landscape; portrait scales to its own aspect) */
  px: 1536,
  /** the frame's width (px) and its oak, the cork's base tone */
  frame: 52,
  oak: '#8A6238',
  cork: '#9A7246',
  /** cork granules and old pin holes */
  granules: 26000,
  holes: 70,
};

function corkArt() {
  const tall = LAB.boardH > LAB.boardW;
  const W = tall ? Math.round((CORK.px * LAB.boardW) / LAB.boardH) : CORK.px;
  const H = tall ? CORK.px : Math.round((CORK.px * LAB.boardH) / LAB.boardW);
  // (an LCG, not the sin hash: with linear seeds the hash lines the granules up in streaks)
  let st = 90217;
  const R = () => ((st = (st * 1664525 + 1013904223) >>> 0) / 4294967296);
  return art(W, H, (c, w, h) => {
    const F = CORK.frame;
    // the cork: a warm base, soft mottling, then granules in four tones
    c.fillStyle = CORK.cork;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      const x = R() * w;
      const y = R() * h;
      const r = 30 + R() * 120;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, R() > 0.5 ? 'rgba(70,40,15,0.08)' : 'rgba(220,180,120,0.08)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const tones = ['rgba(92,58,26,', 'rgba(128,86,44,', 'rgba(196,150,96,', 'rgba(232,196,140,'];
    for (let i = 0; i < CORK.granules; i++) {
      const x = R() * w;
      const y = R() * h;
      const k = Math.floor(R() * 4);
      const r = 1.2 + R() * (k < 2 ? 3.2 : 2.2);
      c.fillStyle = tones[k] + (0.35 + 0.4 * R()).toFixed(2) + ')';
      c.beginPath();
      c.ellipse(x, y, r, r * (0.6 + 0.4 * R()), R() * 3.14, 0, Math.PI * 2);
      c.fill();
    }
    // old pin holes: a dark prick with a pale crushed rim
    for (let i = 0; i < CORK.holes; i++) {
      const x = F + 20 + R() * (w - 2 * F - 40);
      const y = F + 20 + R() * (h - 2 * F - 40);
      c.fillStyle = 'rgba(235,205,160,0.5)';
      c.beginPath();
      c.arc(x, y, 3.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(30,16,6,0.85)';
      c.beginPath();
      c.arc(x, y, 1.6, 0, Math.PI * 2);
      c.fill();
    }
    // the cork sits a step below the frame: a soft shadow along its top and left inner edges (the lamp is above)
    const sh = (x0: number, y0: number, x1: number, y1: number, gx0: number, gy0: number, gx1: number, gy1: number) => {
      const g = c.createLinearGradient(gx0, gy0, gx1, gy1);
      g.addColorStop(0, 'rgba(20,10,4,0.55)');
      g.addColorStop(1, 'rgba(20,10,4,0)');
      c.fillStyle = g;
      c.fillRect(x0, y0, x1 - x0, y1 - y0);
    };
    sh(F, F, w - F, F + 26, 0, F, 0, F + 26);
    sh(F, F, F + 18, h - F, F, 0, F + 18, 0);
    // the oak frame: four mitred rails, the grain running along each, a lit outer top edge and a lit inner bottom edge
    const rail = (pts: number[][], along: 'x' | 'y', seed: number) => {
      c.save();
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.clip();
      c.fillStyle = CORK.oak;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) {
        const o = R() * (along === 'x' ? h : w);
        const amp = 1.5 + R() * 3;
        c.strokeStyle = R() > 0.5 ? 'rgba(60,35,15,0.35)' : 'rgba(200,150,90,0.25)';
        c.lineWidth = 0.8 + R() * 1.8;
        c.beginPath();
        for (let u = 0; u <= 40; u++) {
          const a = (u / 40) * (along === 'x' ? w : h);
          const b = o + amp * Math.sin(a * 0.012 + i) + 0.6 * Math.sin(a * 0.05 + seed);
          if (along === 'x') (u ? c.lineTo(a, b) : c.moveTo(a, b));
          else (u ? c.lineTo(b, a) : c.moveTo(b, a));
        }
        c.stroke();
      }
      c.restore();
    };
    rail([[0, 0], [w, 0], [w - F, F], [F, F]], 'x', 1);
    rail([[0, h], [w, h], [w - F, h - F], [F, h - F]], 'x', 2);
    rail([[0, 0], [F, F], [F, h - F], [0, h]], 'y', 3);
    rail([[w, 0], [w - F, F], [w - F, h - F], [w, h]], 'y', 4);
    // the mitre joints and the rails' bevels
    c.strokeStyle = 'rgba(40,22,8,0.6)';
    c.lineWidth = 2;
    for (const [x0, y0, x1, y1] of [[0, 0, F, F], [w, 0, w - F, F], [0, h, F, h - F], [w, h, w - F, h - F]]) {
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    }
    c.fillStyle = 'rgba(255,225,170,0.35)';
    c.fillRect(0, 0, w, 4);
    c.fillRect(F, h - F - 3, w - 2 * F, 3);
    c.fillStyle = 'rgba(30,15,5,0.55)';
    c.fillRect(0, h - 5, w, 5);
    c.fillRect(F, F, w - 2 * F, 2);
    c.strokeStyle = 'rgba(30,15,5,0.5)';
    c.lineWidth = 2;
    c.strokeRect(F - 1, F - 1, w - 2 * F + 2, h - 2 * F + 2);
  });
}

/** an atlas of 16 notes: scribbles, a few legible words (copy V2.board.notes) */
function noteAtlas() {
  const N = 4;
  const S = 256;
  return art(N * S, N * S, (c) => {
    for (let i = 0; i < N * N; i++) {
      const x0 = (i % N) * S;
      const y0 = Math.floor(i / N) * S;
      c.save();
      c.translate(x0, y0);
      c.fillStyle = '#FFFFFF';
      cutPath(c, [[10, 12], [S - 12, 8], [S - 8, S - 14], [14, S - 10]], 2, i + 1);
      c.fill();
      // the pin
      c.fillStyle = '#B02818';
      c.beginPath();
      c.arc(S / 2, 34, 14, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.6)';
      c.beginPath();
      c.arc(S / 2 - 4, 30, 4, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(25,20,18,0.85)';
      const word = V2.board.notes[i % V2.board.notes.length];
      if (i < V2.board.notes.length) {
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const s = fitText(c, word, FAM.display, 900, S * 0.78, 64, 0.04);
        setFont(c, FAM.display, 900, s, 0.04);
        c.fillText(word, S / 2, 100);
      }
      // scribbled lines
      c.strokeStyle = 'rgba(25,20,18,0.6)';
      c.lineWidth = 4;
      for (let l = 0; l < 4; l++) {
        const y = (i < V2.board.notes.length ? 145 : 80) + l * 30;
        if (y > S - 30) break;
        c.beginPath();
        c.moveTo(34, y);
        let x = 34;
        while (x < S - 40 - rnd(i * 7 + l) * 60) {
          x += 10;
          c.lineTo(x, y + Math.sin(x * 0.3 + i + l) * 4);
        }
        c.stroke();
      }
      c.restore();
    }
  });
}

function stringMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uDim: { value: 0 }, uCol: { value: new THREE.Color(0.95, 0.09, 0.04) } },
    vertexShader: /* glsl */ `
      attribute float aT0; uniform float uT; varying float vOn;
      void main(){ vOn = smoothstep(aT0, aT0 + 0.2, uT); vec3 p = position; p.x *= vOn;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uDim; varying float vOn;
      void main(){ if(vOn < 0.01) discard; gl_FragColor = vec4(uCol * (1.0 - uDim), 1.0); }`,
    side: THREE.DoubleSide,
  });
}

/** a corkboard with its notes and strings; times are set later by setTimes() */
function buildBoard(U: RigU, atlas: THREE.Texture, cork: THREE.Texture, seed: number): Board {
  const root = new THREE.Group();
  const corkCut = new Cut(U, { w: LAB.boardW, h: LAB.boardH, map: cork });
  root.add(corkCut.mesh);
  const notes = new NoteField(U, atlas, NOTES);
  root.add(notes.mesh);
  const spots: THREE.Vector2[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const cell = notes.cell.array as Float32Array;
  for (let i = 0; i < NOTES; i++) {
    // fill outward from a few seeds, so the board grows in clusters
    const k = rnd(i * 1.31 + seed);
    const x = (rnd(i * 2.17 + seed) - 0.5) * (LAB.boardW - 0.36);
    const y = (rnd(i * 3.71 + seed) - 0.5) * (LAB.boardH - 0.34);
    spots.push(new THREE.Vector2(x, y));
    const s = 0.2 + 0.1 * k;
    pos.set(x, y, 0.012 + i * 0.00004);
    q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), (rnd(i * 5.3 + seed) - 0.5) * 0.5);
    sc.set(s, s * 1.12, 1);
    m.compose(pos, q, sc);
    notes.mesh.setMatrixAt(i, m);
    const a = Math.floor(rnd(i * 7.7 + seed) * 16);
    cell.set([(a % 4) / 4, 1 - (Math.floor(a / 4) + 1) / 4, 0.25, 0.25], i * 4);
  }
  notes.mesh.instanceMatrix.needsUpdate = true;
  notes.cell.needsUpdate = true;
  // red strings between pins (the first notes' neighbours)
  const NS = 56;
  const sg = new THREE.PlaneGeometry(1, 1);
  sg.translate(0.5, 0, 0);
  const t0 = new THREE.InstancedBufferAttribute(new Float32Array(NS), 1);
  sg.setAttribute('aT0', t0);
  const stringMat = stringMaterial();
  const strings = new THREE.InstancedMesh(sg, stringMat, NS);
  strings.frustumCulled = false;
  for (let j = 0; j < NS; j++) {
    // each string runs from a note to a near neighbour (a web, not a scribble)
    const a = spots[(j * 3) % 170];
    let b = spots[0];
    let best = 1e9;
    for (let k = 0; k < 170; k++) {
      const d = spots[k].distanceTo(a) + rnd(k * 3.3 + j) * 0.25;
      if (d > 0.3 && d < best) {
        best = d;
        b = spots[k];
      }
    }
    const pa = new THREE.Vector3(a.x, a.y + 0.11, 0.03);
    const pb = new THREE.Vector3(b.x, b.y + 0.11, 0.03);
    const d = pb.clone().sub(pa);
    const L = d.length();
    q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(d.y, d.x));
    m.compose(pa, q, new THREE.Vector3(L, 0.011, 1));
    strings.setMatrixAt(j, m);
  }
  strings.instanceMatrix.needsUpdate = true;
  root.add(strings);
  return { root, cork: corkCut, notes, strings, stringMat, spots };
}

/** set when each note and string appears (and when the whole lot goes) */
export function setTimes(b: Board, tStart: number, tFull: number, gone = 1e9, seed = 0) {
  const st = b.notes.state.array as Float32Array;
  for (let i = 0; i < NOTES; i++) {
    // accelerating: a few, then many (notes multiply)
    const u = Math.pow((i + rnd(i * 9.1 + seed) * 0.8) / NOTES, 0.55);
    st.set([tStart + u * (tFull - tStart), gone, rnd(i * 4.4 + seed), rnd(i * 6.6 + seed)], i * 4);
  }
  b.notes.state.needsUpdate = true;
  const sa = b.strings.geometry.getAttribute('aT0') as THREE.InstancedBufferAttribute;
  for (let j = 0; j < sa.count; j++) sa.setX(j, tStart + (0.25 + 0.75 * (j / sa.count)) * (tFull - tStart));
  sa.needsUpdate = true;
}

/** THE LAB THAT MADE THEM · OPENAI: cream letters on a black plate; the letters are lit */
function nameplateArt() {
  const W = 1500;
  const H = 300;
  const draw = (c: CanvasRenderingContext2D, lit: boolean) => {
    c.fillStyle = lit ? '#000' : PAL.ink;
    c.fillRect(0, 0, W, H);
    if (!lit) {
      c.strokeStyle = PAL.teal;
      c.lineWidth = 14;
      c.strokeRect(14, 14, W - 28, H - 28);
    }
    c.fillStyle = lit ? 'rgb(255,226,170)' : PAL.cream;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const name = V2.lab.sign.join(' ');
    const s1 = fitText(c, name, FAM.display, 900, W * 0.86, 150, 0.1);
    setFont(c, FAM.display, 900, s1, 0.1);
    c.fillText(name, W / 2, H * 0.42);
    setFont(c, FAM.mono, 500, 40, 0.3);
    c.fillStyle = lit ? 'rgb(160,140,110)' : PAL.creamDim;
    c.fillText(V2.lab.signSub, W / 2, H * 0.8);
  };
  return { map: art(W, H, (c) => draw(c, false)), emit: art(W, H, (c) => draw(c, true)) };
}

function wallArt() {
  return art(2048, 768, (c, w, h) => {
    c.fillStyle = '#0d1d1e';
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) {
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.fillRect(x, 0, 4, h);
    }
    c.fillStyle = '#081313';
    c.fillRect(0, h * 0.84, w, h * 0.16);
  });
}

function rackFront() {
  return art(256, 704, (c, w, h) => {
    c.fillStyle = '#0c0e0f';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#16191b';
    for (let y = 24; y < h - 24; y += 40) c.fillRect(14, y, w - 28, 32);
    c.fillStyle = 'rgba(237,226,198,0.18)';
    c.fillRect(6, 6, w - 12, 4);
  });
}
function rackEmit() {
  return art(256, 704, (c, w, h) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    for (let y = 24; y < h - 24; y += 40)
      for (let x = 26; x < w - 30; x += 18) {
        if (rnd(x * 0.31 + y * 1.7) > 0.5) continue;
        c.fillStyle = '#fff';
        c.fillRect(x, y + 12, 7, 7);
      }
  });
}

function armArt() {
  // the lab's hand coming down: a jagged cut-paper arm (sleeve, cuff, grabbing hand)
  return art(512, 1536, (c, w, h) => {
    c.fillStyle = PAL.ink;
    cutPath(c, [[150, 0], [370, 0], [350, 300], [395, 520], [340, 760], [372, 1000], [300, 1060], [190, 1060], [130, 1000], [168, 760], [118, 520], [166, 300]], 4, 401);
    c.fill();
    c.fillStyle = PAL.cream;
    cutPath(c, [[120, 1040], [380, 1030], [390, 1110], [116, 1122]], 2, 402);
    c.fill();
    c.fillStyle = PAL.ink;
    // the hand: palm and four fingers hooked down, a thumb
    cutPath(c, [[110, 1120], [400, 1110], [430, 1260], [410, 1440], [372, 1436], [372, 1300], [350, 1300], [345, 1500], [305, 1500], [302, 1310], [280, 1310], [272, 1520], [232, 1520], [228, 1310], [206, 1310], [196, 1480], [158, 1476], [150, 1290], [120, 1300], [60, 1220], [96, 1190], [130, 1220]], 3, 403);
    c.fill();
  });
}

function lampArt() {
  const W = 384;
  const H = 384;
  const draw = (c: CanvasRenderingContext2D, lit: boolean) => {
    c.clearRect(0, 0, W, H);
    if (lit) {
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, H);
      const g = c.createRadialGradient(W * 0.5, H * 0.74, 4, W * 0.5, H * 0.74, 120);
      g.addColorStop(0, 'rgba(255,236,190,1)');
      g.addColorStop(0.4, 'rgba(255,200,120,0.5)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, H * 0.5, W, H * 0.5);
      return;
    }
    // a clamp lamp: clamp, two arm segments, a dome shade
    c.fillStyle = '#1a3a36';
    c.fillRect(W * 0.08, H * 0.9, W * 0.2, H * 0.1);
    c.fillRect(W * 0.14, H * 0.28, 14, H * 0.64);
    c.fillRect(W * 0.14, H * 0.24, W * 0.36, 14);
    cutPath(c, [[W * 0.36, H * 0.3], [W * 0.64, H * 0.3], [W * 0.82, H * 0.72], [W * 0.18, H * 0.72]], 1.5, 501);
    c.fill();
    c.fillStyle = '#FFF0C8';
    c.beginPath();
    c.ellipse(W * 0.5, H * 0.72, W * 0.3, 14, 0, 0, Math.PI);
    c.fill();
  };
  return { map: art(W, H, (c) => draw(c, false)), emit: art(W, H, (c) => draw(c, true)) };
}

function stampArt(lines: string[], col: string, ink: string) {
  return art(1400, 460, (c, w, h) => {
    c.fillStyle = col;
    cutPath(c, [[0, 16], [w - 20, 0], [w, h - 20], [16, h]], 3, lines[0].length);
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 10;
    c.strokeRect(34, 34, w - 68, h - 68);
    c.fillStyle = ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (lines.length === 1) {
      const s = fitText(c, lines[0], FAM.display, 900, w * 0.84, 300, 0.1);
      setFont(c, FAM.display, 900, s, 0.1);
      c.fillText(lines[0], w / 2, h / 2 + 8);
    } else {
      const s = fitText(c, lines[0], FAM.display, 900, w * 0.84, 230, 0.1);
      setFont(c, FAM.display, 900, s, 0.1);
      c.fillText(lines[0], w / 2, h * 0.4);
      setFont(c, FAM.display, 700, 110, 0.3);
      c.fillText(lines[1], w / 2, h * 0.78);
    }
  });
}

function singleNoteArt() {
  return art(512, 680, (c, w, h) => {
    c.fillStyle = '#EFE4C8';
    cutPath(c, [[8, 10], [w - 10, 6], [w - 6, h - 10], [12, h - 6]], 1.5, 601);
    c.fill();
    // faint ruled lines (the break's teletype types onto this sheet)
    c.strokeStyle = 'rgba(70,110,140,0.22)';
    c.lineWidth = 2;
    for (let y = 150; y < h - 40; y += 44) {
      c.beginPath();
      c.moveTo(30, y);
      c.lineTo(w - 30, y);
      c.stroke();
    }
    c.strokeStyle = 'rgba(190,60,40,0.3)';
    c.beginPath();
    c.moveTo(70, 30);
    c.lineTo(70, h - 20);
    c.stroke();
  });
}

/** portrait gets a taller board (the same note, the same notes) */
export function buildLab(U: RigU, portrait = false): LabSet {
  LAB.boardW = portrait ? 2.5 : 3.4;
  LAB.boardH = portrait ? 3.0 : 2.1;
  LAB.board.y = portrait ? 2.5 : 2.05;
  const group = new THREE.Group();
  const add = <T extends { mesh: THREE.Object3D }>(o: T, parent: THREE.Object3D = group) => {
    parent.add(o.mesh);
    return o;
  };
  const wall = add(new Cut(U, { w: 20, h: 7.5, map: wallArt(), anchor: 'bottom' }));
  wall.at(0, 0, LAB.wallZ);
  add(new Cut(U, { w: 20, h: 14, map: art(512, 512, (c, w, h) => { c.fillStyle = '#0a1212'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(237,226,198,0.06)'; c.lineWidth = 3; for (let x = 0; x < w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); c.beginPath(); c.moveTo(0, x); c.lineTo(w, x); c.stroke(); } }), cast: false })).at(0, 0, 2, 0, -Math.PI / 2);
  // the rack row (the "scenes" the board hides behind)
  const racks: PBox[] = [];
  const front = rackFront();
  const em = rackEmit();
  const sideM = art(64, 64, (c) => ((c.fillStyle = '#0c0e0f'), c.fillRect(0, 0, 64, 64)));
  for (let k = 0; k < 8; k++) {
    // four each side of a gap at x = 0 (the camera slips through it, behind the scenes)
    const x = (k < 4 ? -1 : 1) * (LAB.gap / 2 + 0.46 + (k % 4) * 1.02);
    const r = add(new PBox(U, { w: 0.92, h: 2.75, d: 1.05, maps: [sideM, sideM, sideM, sideM, front, front], emits: [null, null, null, null, em, em] }));
    r.at(x, 0, LAB.rackZ);
    r.emitCol.value.setRGB(1.0, 0.12, 0.06);
    r.emitGain.value = 1.6;
    racks.push(r);
  }
  // the lab's nameplate over the gap (matching the map's THE LAB THAT MADE THEM); only in the racks shot (the
  // camera is behind it after)
  const np = nameplateArt();
  const nameplate = add(new Cut(U, { w: LAB.nameplate.w, h: LAB.nameplate.h, map: np.map, emit: np.emit, cast: false }));
  nameplate.at(0, LAB.nameplate.y, LAB.rackZ + 0.55);
  nameplate.u.uEmitGain.value = 1.5;
  // the ledge under the board
  add(new PBox(U, { w: 3.9, h: 0.06, d: 0.42, maps: art(64, 64, (c) => ((c.fillStyle = '#3a2412'), c.fillRect(0, 0, 64, 64))) })).at(LAB.board.x, LAB.ledgeY - 0.06, LAB.ledgeZ - 0.16);
  // the two boards
  const atlas = noteAtlas();
  const cork = corkArt();
  const boardA = buildBoard(U, atlas, cork, 11);
  const boardB = buildBoard(U, atlas, cork, 23);
  boardA.root.position.copy(LAB.board);
  boardB.root.position.copy(LAB.board);
  group.add(boardA.root, boardB.root);
  // the clamp lamp on the board's top edge
  const la = lampArt();
  const lamp = add(new Cut(U, { w: 0.9, h: 0.9, map: la.map, emit: la.emit, cast: false }));
  lamp.at(LAB.board.x - 0.9, LAB.board.y + LAB.boardH / 2 + 0.32, LAB.board.z + 0.25);
  lamp.u.uEmitGain.value = 2.4;
  // the hand that rips it down
  const arm = new THREE.Group();
  group.add(arm);
  const armCut = add(new Cut(U, { w: 1.3, h: 3.9, map: armArt(), anchor: 'bottom' }), arm);
  armCut.mesh.position.set(0, -3.9, 0);
  // the single note and its pin
  const note = add(new Cut(U, { w: LAB.noteW, h: LAB.noteH, map: singleNoteArt(), anchor: 'top', seg: [4, 6] }));
  const pin = add(new Cut(U, { w: 0.07, h: 0.07, map: art(64, 64, (c) => { c.fillStyle = '#C42A18'; c.beginPath(); c.arc(32, 32, 30, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(24, 24, 8, 0, Math.PI * 2); c.fill(); }) }));
  // the WIPED stamp is a title card: self-lit (its own art as emission), barely touched by the room's light
  const wa = stampArt([V2.board.wiped], PAL.red, PAL.cream);
  const wiped = add(new Cut(U, { w: 3.0, h: 0.98, map: wa, emit: wa, cast: false }));
  wiped.u.uTint.value.setScalar(0.1);
  wiped.u.uEmitGain.value = 0.85;
  wiped.mesh.visible = false;
  return { group, racks, boardA, boardB, lamp, arm, armCut, note, pin, wiped, wall, nameplate };
}
