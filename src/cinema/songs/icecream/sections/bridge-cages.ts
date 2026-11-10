import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { IC } from '../palette.ts';
import { paperMats, sheetGeometry, discPts, rectPts, label, rng, env, planarUV, fitText, additiveCard, fogTexture } from './bridge-kit.ts';

/**
 * THE CAGES (builder E, pair 0: "Cheapest smiles? Humans in cages, happy on a
 * drip, contained"). Two identical sheds seen through two freezer doors, side
 * by side, built from paper cut-outs (objects, distanced, never suffering):
 *
 *   Shed('human')  Mink's door: rows of small candy-coloured cages along both
 *                  walls, receding into blue fog; in each a paper-doll person
 *                  with the same painted smile, an IV bag (HAPPY) dripping
 *                  into the arm. The smiles glow first (the "wall of smiles"),
 *                  then the shed lights reveal the cages.
 *   Shed('hen')    the human world's twin: a battery-hen shed in the same
 *                  paper style, rows of galvanised cages, hens poking their
 *                  heads through to the feed trough (the book's own comparison).
 *
 * Door-local metres (y = world y, z = 0 on the glass). The TRUE shed is 3 m
 * deep (cages along the outer wall, x0 or x1, a walkway beside them), but the
 * cabinet is only 0.72 m: everything is placed by FORCED PERSPECTIVE, slid
 * along its ray from the nominal eye `eye` (where the pair shot stands) to a
 * compressed depth and scaled to match, like a stage set: from the eye it is
 * exactly the deep shed (the floor rakes up, the far rows shrink).
 *
 *   const s = new Shed(kind, { x0, x1, depth, wall, eye, drip })
 *   door.content.add(s.group)
 *   s.pose(t, { smiles, lights, drip })   smiles 0..1 (the painted smiles glow),
 *                                         lights 0..1 (the shed's own lamps),
 *                                         drip = time of the synchronised drip (or -1)
 */

export type ShedKind = 'human' | 'hen';

export interface ShedOpts {
  x0: number;
  x1: number;
  depth: number;
  /** which wall carries the cages (-1 = x0, +1 = x1): the OUTER wall of the pair */
  wall: -1 | 1;
  /** where the viewer stands (door-local), so every figure turns to face it */
  eye: THREE.Vector3;
  /** the IV bag's label (copy.ts BRIDGE.drip) */
  drip?: string;
  seed?: number;
}

/** shed layout (metres) */
export const SHED = {
  /** cage width along the wall (z), depth into the walkway (x), height */
  cw: 0.31,
  cd: 0.27,
  ch: 0.35,
  levels: 4,
  y0: 0.31,
  levelPitch: 0.385,
  rows: 10,
  rowPitch: 0.335,
  z0: -0.22,
  /** the diorama's depth range in the cabinet (z on the glass = 0) */
  zNear: -0.05,
  zFar: -0.62,
  /** true-depth falloff of the compression (m) */
  zK: 1.5,
};

/** forced perspective: the true point p (door-local) → its diorama point and scale */
export function forced(p: THREE.Vector3, eye: THREE.Vector3, out = new THREE.Vector3()) {
  const zt = Math.min(-0.001, p.z);
  const zd = SHED.zNear + (SHED.zFar - SHED.zNear) * (1 - Math.exp(zt / SHED.zK));
  const s = (zd - eye.z) / (zt - eye.z);
  out.copy(p).sub(eye).multiplyScalar(s).add(eye);
  out.z = zd + (p.z - zt);
  return { p: out, s };
}

/** the paper people's size in their cages (1 = a 0.21 m bust) */
const PERSON_SCALE = 1.22;
/** the die-cut's white margin round each paper doll (how much bigger its backing sheet is than the part it backs), so that it
 *  reads as a paper doll cut from a book at any size */
const DIE_CUT = { torso: [1.075, 1.05], head: 1.12, hair: 1.07, color: '#FFFDF6' };

/** THE SHED AT NIGHT (shot B's long lens, before the lights come on at "Humans"; and the lit shed after).
 *  The far end is a real end wall (dim boards, `wall` × the shed's light), with a door left ajar: a tall slit of
 *  cold light (`slit`, true metres: its width, height and how far along the walkway from the inner wall) and the
 *  soft spill round it (`halo`). It used to be one big gaussian on the backdrop: under shot B's 11 degree lens it
 *  filled the left third of the frame as a flat bright-blue plane. */
export const SHED_FAR = {
  slit: { w: 0.07, h: 1.55, along: 0.24 },
  wall: [0.05, 0.42],
  slitGlow: [0.9, 1.5],
  /** the light in the gap is the lit room beyond: crisp jamb edges (`edge`, the soft share of each half-width) and
   *  brighter low, where that room's floor shows (`low` at the bottom, `high` at the top): an even, soft-edged
   *  bar with a glow round it read as a fluorescent tube in 16:9 */
  gap: { edge: 0.18, low: 1.25, high: 0.62 },
  halo: [0.05, 0.2],
  /** the door's light on the walkway's floor (true metres): a wedge fanning from the gap (`reach` long, `spread`
   *  wide at its near end), brightest at the door, × the shed's light (dark → lit) */
  floor: { reach: 0.95, spread: 0.5, power: [0.55, 0.7] },
  /** the cold spill through the door: a real light just inside it (true metres from the far wall), so the cage
   *  fronts down the walkway catch thin cold edges that recede into the dark */
  spill: { power: 0.1, back: 0.35, y: 1.0, distance: 1.8, decay: 1.4 },
  /** the depth haze, × the shed's light (dark → lit): haze in the dark read as a flat blue veil */
  haze: [0.45, 1],
};
/** the shed's own lamps (real point lights at the nearest bulbs, true positions, forced): a night-light level before
 *  "Humans" (`night`, × the full level) so the near cages and the wire catch a soft key from the walkway, full after */
export const SHED_LAMP = { bulbs: [0, 1, 2], power: 0.3, night: 0.62, distance: 0.75, decay: 1.6, bulbNight: 0.3 };
/** the painted smiles' own glow on the wire right in front of each face (cage-local face centre, radius, colour):
 *  the bars catch the grin's light, so in the dark the smiles read as lanterns behind bars */
export const SMILE_SPILL = { at: [0.135, 0.21, 0.02] as const, r: 0.06, xK: 0.5, color: '#FF8FBF', power: 0.45 };
/** how much the printed face glows when the smiles light (a warm lift, so it reads as a kind face in the dim shed; at 1.4 the
 *  mouth burned out of a dark head) */
const FACE_GLOW = 0.14;
/** a soft fill low in the human shed (door-local x toward the walkway, height, depth; power), so the lower cages read as paper
 *  dolls too: the bulbs hang high, and under them the dark faces with lit cheeks read as red eyes in the dark */
const SHED_LOW_FILL = { x: 0.05, y: 0.72, z: 0.14, power: 0.42, distance: 1.5, decay: 1.4 };
/** the human shed's rows behind the long lens's subject (the big doll is row 0, level 2) fall off to a soft dark: each row's
 *  cages, dolls, prints, faces and bags × floor + (1 - floor) exp(-row k) (row 0 is at the glass). `dark` while the shed is
 *  dark (shot B: the smiling doll in front, the rows behind it only a hint), easing to `lit` as the shed's lights come on at
 *  "Humans" (the light reveals the rows). Sweep 9: the far rows' lit candy cages stacked into coloured strips at shot B's left */
export const ROW_FADE = { dark: { k: 1.4, floor: 0.05 }, lit: { k: 0.32, floor: 0.28 } };
export function rowFade(row: number, lit = 0) {
  const k = ROW_FADE.dark.k + (ROW_FADE.lit.k - ROW_FADE.dark.k) * lit;
  const floor = ROW_FADE.dark.floor + (ROW_FADE.lit.floor - ROW_FADE.dark.floor) * lit;
  return floor + (1 - floor) * Math.exp(-row * k);
}
/** "happy on a drip": ONE big IV bag (HAPPY) outside the bars, hanging in the walkway on a rod from the shed's ceiling, its
 *  pink tube running down and in between two front bars to the sleeve of the big doll (`row`, `level`: shot B's subject).
 *  True metres: the bag's centre (above shot B's frame in both aspects, so the long lens shows only the tube coming down
 *  into the arm and the zoom-out reveals the bag), its size; the drop falls in its chamber on "drip" with every other
 *  bag's. The cages' own bags were tiny and behind bars (sweep 9). */
export const HERO_DRIP = { row: 0, level: 2, at: [0.012, 1.78, -0.19] as const, size: [0.165, 0.24, 0.03] as const, glow: [0.0, 0.05], body: '#C9628E', drop: [0.5, 0.7] };
const SKIN = ['#F6D3B8', '#E8B48F', '#C68A63', '#8D5A3B', '#5E3A26', '#F1C9A5', '#D9A27E'];
const HAIR = ['#2B1B12', '#4A2C1A', '#8A5A2B', '#D8B26A', '#1A1416', '#A0522D', '#3A2A20'];
const SHIRT = [IC.pink, IC.mint, IC.lilac, IC.butter, '#FFB7A0', IC.cream, '#F7A8C8'];
const CAGE = ['#FFB3D4', '#9FF0D2', '#D3BDFF', '#FFE58A', '#FFC4B0'];

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _e = new THREE.Euler();

/**
 * The paper doll's printed face (alpha = ink): the pastel print of a children's paper-doll book, not a mask. Closed happy eyes
 * with lashes, soft brows, a nose, rosy cheeks, a calm open smile with one row of teeth. (It was an enormous grin in a dark
 * head: in the dark shed only the mouth showed, a row of glowing teeth behind bars.) `WARM_INK`: a warm brown line, never black.
 */
const WARM_INK = '#4A2A22';
function faceTexture() {
  return label(512, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const cx = w / 2;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // cheeks: a soft dab of colour
    for (const sx of [-1, 1]) {
      const g = c.createRadialGradient(cx + sx * 118, h * 0.59, 4, cx + sx * 118, h * 0.59, 62);
      g.addColorStop(0, 'rgba(255,120,140,0.62)');
      g.addColorStop(1, 'rgba(255,120,140,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(cx + sx * 118, h * 0.59, 62, 0, Math.PI * 2);
      c.fill();
    }
    // closed happy eyes, three lashes each
    c.strokeStyle = WARM_INK;
    c.lineWidth = 13;
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.arc(cx + sx * 88, h * 0.5, 34, Math.PI * 1.14, Math.PI * 1.86);
      c.stroke();
      c.lineWidth = 7;
      for (const k of [-1, 0, 1]) {
        const a0 = Math.PI * 1.5 + sx * (0.55 + k * 0.2);
        const ex = cx + sx * 88 + Math.cos(a0) * 34;
        const ey = h * 0.5 + Math.sin(a0) * 34;
        c.beginPath();
        c.moveTo(ex, ey);
        c.lineTo(ex + Math.cos(a0) * 15, ey + Math.sin(a0) * 15);
        c.stroke();
      }
      c.lineWidth = 13;
    }
    // brows, raised and soft
    c.lineWidth = 9;
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.arc(cx + sx * 90, h * 0.36, 46, Math.PI * 1.25, Math.PI * 1.75);
      c.stroke();
    }
    // a nose: one small stroke
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(cx - 6, h * 0.55);
    c.quadraticCurveTo(cx + 16, h * 0.605, cx - 8, h * 0.615);
    c.stroke();
    // the smile: small, open, one row of teeth, a lip line
    c.fillStyle = '#8A2E3A';
    c.beginPath();
    c.moveTo(cx - 74, h * 0.685);
    c.quadraticCurveTo(cx, h * 0.72, cx + 74, h * 0.685);
    c.quadraticCurveTo(cx + 50, h * 0.84, cx, h * 0.845);
    c.quadraticCurveTo(cx - 50, h * 0.84, cx - 74, h * 0.685);
    c.fill();
    c.fillStyle = '#FFF6EA';
    c.beginPath();
    c.moveTo(cx - 62, h * 0.7);
    c.quadraticCurveTo(cx, h * 0.73, cx + 62, h * 0.7);
    c.lineTo(cx + 52, h * 0.745);
    c.quadraticCurveTo(cx, h * 0.77, cx - 52, h * 0.745);
    c.closePath();
    c.fill();
    c.strokeStyle = WARM_INK;
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(cx - 78, h * 0.68);
    c.quadraticCurveTo(cx, h * 0.72, cx + 78, h * 0.68);
    c.quadraticCurveTo(cx + 52, h * 0.85, cx, h * 0.852);
    c.quadraticCurveTo(cx - 52, h * 0.85, cx - 78, h * 0.68);
    c.stroke();
  });
}

/** the doll's printed clothes over the shirt's colour (alpha = ink): the collar and neck shadow, a pocket, the sleeve seams and
 *  the arm lines; it lies on the torso cut-out, whose colour shows through */
const PRINT_W = 0.165;
const PRINT_H = 0.118;
function shirtPrint() {
  return label(512, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const cx = w / 2;
    const Y = (u: number) => h * (1 - u); // 0 at the bust's bottom, 1 at the neck
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // everything stays on the cut-out: the torso's own outline (the quad is PRINT_W × PRINT_H metres)
    c.beginPath();
    torsoPts().forEach((q, i) => {
      const x = cx + (q.x / PRINT_W) * w;
      const y = Y(q.y / PRINT_H);
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    });
    c.closePath();
    c.clip();
    // soft fold shading down the sides, as if printed
    for (const sx of [-1, 1]) {
      const g = c.createLinearGradient(cx + sx * 140, 0, cx + sx * 245, 0);
      g.addColorStop(0, 'rgba(60,20,40,0)');
      g.addColorStop(1, 'rgba(60,20,40,0.22)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    // the neck's shadow and a round collar
    c.fillStyle = 'rgba(60,20,40,0.26)';
    c.beginPath();
    c.ellipse(cx, Y(0.97), 58, 24, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(cx + sx * 8, Y(0.84));
      c.quadraticCurveTo(cx + sx * 74, Y(0.8), cx + sx * 96, Y(0.95));
      c.quadraticCurveTo(cx + sx * 60, Y(1.03), cx + sx * 28, Y(1.0));
      c.closePath();
      c.fill();
    }
    c.strokeStyle = 'rgba(74,42,34,0.55)';
    c.lineWidth = 5;
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(cx + sx * 8, Y(0.84));
      c.quadraticCurveTo(cx + sx * 74, Y(0.8), cx + sx * 96, Y(0.95));
      c.stroke();
    }
    // the arms: a line down each side from the shoulder seam, the sleeve's hem
    c.strokeStyle = 'rgba(74,42,34,0.42)';
    c.lineWidth = 6;
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(cx + sx * 150, Y(0.86));
      c.quadraticCurveTo(cx + sx * 138, Y(0.5), cx + sx * 146, Y(0.02));
      c.stroke();
      c.beginPath();
      c.moveTo(cx + sx * 152, Y(0.42));
      c.lineTo(cx + sx * 232, Y(0.44));
      c.stroke();
    }
    // a little pocket with a stitched edge
    c.strokeStyle = 'rgba(74,42,34,0.4)';
    c.lineWidth = 5;
    c.setLineDash([12, 9]);
    c.beginPath();
    c.moveTo(cx - 118, Y(0.56));
    c.lineTo(cx - 44, Y(0.56));
    c.lineTo(cx - 44, Y(0.3));
    c.quadraticCurveTo(cx - 81, Y(0.24), cx - 118, Y(0.3));
    c.closePath();
    c.stroke();
    c.setLineDash([]);
  });
}

/** an IV bag's printed label (k: the canvas's scale; `body`: fill the bag's film too, for the hero bag) */
function bagTexture(word: string, k = 1, body?: string) {
  return label(128 * k, 192 * k, (c, w, h) => {
    c.fillStyle = 'rgba(255,255,255,0)';
    c.clearRect(0, 0, w, h);
    if (body) {
      c.fillStyle = body;
      c.fillRect(0, 0, w, h);
    }
    c.fillStyle = 'rgba(255,255,255,0.92)';
    c.fillRect(14 * k, 50 * k, w - 28 * k, 74 * k);
    c.fillStyle = '#E2477F';
    c.textAlign = 'center';
    fitText(c, word, (p) => `900 ${p}px "Big Shoulders Display"`, 44 * k, w - 36 * k);
    c.fillText(word, w / 2, 96 * k);
    // a little smiley
    c.strokeStyle = '#E2477F';
    c.lineWidth = 3 * k;
    c.beginPath();
    c.arc(w / 2, 112 * k, 7 * k, 0.2, Math.PI - 0.2);
    c.stroke();
    // graduations
    c.fillStyle = body ? 'rgba(226,71,127,0.55)' : 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 6; i++) c.fillRect(w - 26 * k, (132 + i * 9) * k, (i % 2 ? 6 : 10) * k, 2 * k);
  });
}

// ---------------------------------------------------------------- cut-out outlines
const V2 = (x: number, y: number) => new THREE.Vector2(x, y);

/** the head's outline: face, ears and neck (one merged sheet, origin at the head's centre) */
function headGeometry(k = 1) {
  const sheets = [sheetGeometry(discPts(0.041 * k, 40, 0, 0, 0.046 * k), 0.004, 5, 0.0007), sheetGeometry(rectPts(0.026 * k, 0.03 * k, 0, -0.05), 0.004, 6, 0.0005)];
  for (const sx of [-1, 1]) sheets.push(sheetGeometry(discPts(0.0085 * k, 16, sx * 0.0405, -0.002, 0.012 * k), 0.004, 7, 0.0003));
  return mergeGeometries(sheets.map((g) => g.toNonIndexed()));
}

/** scale an outline about its middle (a die-cut's margin) */
function grown(pts: THREE.Vector2[], kx: number, ky = kx) {
  let cx = 0;
  let cy = 0;
  for (const q of pts) {
    cx += q.x;
    cy += q.y;
  }
  cx /= pts.length;
  cy /= pts.length;
  return pts.map((q) => new THREE.Vector2(cx + (q.x - cx) * kx, cy + (q.y - cy) * ky));
}

/** a paper-doll bust: torso with arms, origin at the bottom centre (front face z = 0) */
function torsoPts(): THREE.Vector2[] {
  const s = new THREE.Shape();
  const W = 0.062;
  s.moveTo(-W - 0.012, 0);
  s.lineTo(-W - 0.014, 0.05);
  s.quadraticCurveTo(-W - 0.016, 0.098, -W + 0.01, 0.108);
  s.lineTo(-0.016, 0.118);
  s.lineTo(0.016, 0.118);
  s.lineTo(W - 0.01, 0.108);
  s.quadraticCurveTo(W + 0.016, 0.098, W + 0.014, 0.05);
  s.lineTo(W + 0.012, 0);
  s.closePath();
  return s.getPoints(10);
}

function hairBack(v: number): THREE.Vector2[] {
  const R = 0.041;
  switch (v % 4) {
    case 0: // bob
      return [...discPts(R * 1.2, 30, 0, R * 0.05, R * 1.2, Math.PI * -0.12, Math.PI * 1.12), V2(-R * 1.15, -R * 0.75), V2(R * 1.15, -R * 0.75)].reverse();
    case 1: // long
      return [...discPts(R * 1.18, 30, 0, 0, R * 1.18, Math.PI * -0.05, Math.PI * 1.05), V2(-R * 1.3, -R * 1.9), V2(R * 1.3, -R * 1.9)].reverse();
    case 2: // curly: a bumpy halo
      return Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        const r = R * (1.38 + 0.08 * Math.cos(a * 9));
        return V2(Math.cos(a) * r, Math.sin(a) * r * 1.02 + R * 0.12);
      });
    default: // short cap
      return discPts(R * 1.1, 30, 0, R * 0.12, R * 1.08, Math.PI * 0.02, Math.PI * 0.98);
  }
}

function hairFront(v: number): THREE.Vector2[] {
  const R = 0.041;
  switch (v % 4) {
    case 0: {
      // straight fringe
      const pts = discPts(R * 1.06, 24, 0, 0, R * 1.06, Math.PI * 0.05, Math.PI * 0.95);
      pts.push(V2(-R * 0.98, R * 0.42), V2(R * 0.98, R * 0.42));
      return [pts[0], ...pts.slice(1, 25), V2(-R * 0.9, R * 0.38), V2(-R * 0.3, R * 0.5), V2(R * 0.4, R * 0.46), V2(R * 0.92, R * 0.36)];
    }
    case 1: {
      // side part
      const pts = discPts(R * 1.05, 24, 0, 0, R * 1.05, Math.PI * 0.02, Math.PI * 0.98);
      return [...pts, V2(-R * 0.96, R * 0.1), V2(-R * 0.5, R * 0.62), V2(R * 0.2, R * 0.52), V2(R * 0.96, R * 0.2)];
    }
    case 2:
      return discPts(R * 1.02, 24, 0, R * 0.45, R * 0.6, Math.PI * 0.0, Math.PI * 1.0);
    default: {
      const pts = discPts(R * 1.04, 24, 0, 0, R * 1.04, Math.PI * 0.08, Math.PI * 0.92);
      return [...pts, V2(-R * 0.9, R * 0.48), V2(0, R * 0.62), V2(R * 0.9, R * 0.5)];
    }
  }
}

/** a paper hen in profile facing +x: body origin at the feet line, centre of the body */
function henParts() {
  const body = new THREE.Shape();
  body.moveTo(-0.1, 0.07);
  body.quadraticCurveTo(-0.13, 0.13, -0.115, 0.165); // tail up
  body.lineTo(-0.09, 0.15);
  body.quadraticCurveTo(-0.085, 0.175, -0.065, 0.18);
  body.lineTo(-0.06, 0.13);
  body.quadraticCurveTo(-0.02, 0.15, 0.03, 0.135);
  body.quadraticCurveTo(0.05, 0.18, 0.075, 0.195); // neck up
  body.quadraticCurveTo(0.1, 0.205, 0.108, 0.18); // head top
  body.quadraticCurveTo(0.112, 0.155, 0.09, 0.145);
  body.quadraticCurveTo(0.085, 0.12, 0.07, 0.1);
  body.quadraticCurveTo(0.06, 0.03, 0.0, 0.025);
  body.quadraticCurveTo(-0.07, 0.025, -0.1, 0.07);
  const wing = new THREE.Shape();
  wing.moveTo(-0.07, 0.11);
  wing.quadraticCurveTo(-0.02, 0.135, 0.03, 0.105);
  wing.quadraticCurveTo(0.0, 0.055, -0.06, 0.07);
  wing.quadraticCurveTo(-0.085, 0.085, -0.07, 0.11);
  const comb = new THREE.Shape();
  comb.moveTo(0.07, 0.195);
  comb.quadraticCurveTo(0.07, 0.215, 0.08, 0.212);
  comb.quadraticCurveTo(0.083, 0.226, 0.093, 0.218);
  comb.quadraticCurveTo(0.1, 0.228, 0.105, 0.214);
  comb.quadraticCurveTo(0.115, 0.212, 0.108, 0.196);
  comb.closePath();
  const wattle = new THREE.Shape();
  wattle.moveTo(0.1, 0.155);
  wattle.quadraticCurveTo(0.112, 0.13, 0.098, 0.128);
  wattle.quadraticCurveTo(0.09, 0.14, 0.094, 0.155);
  wattle.closePath();
  const beak = new THREE.Shape();
  beak.moveTo(0.106, 0.175);
  beak.lineTo(0.128, 0.168);
  beak.lineTo(0.106, 0.16);
  beak.closePath();
  return {
    body: body.getPoints(8),
    wing: wing.getPoints(8),
    comb: comb.getPoints(6),
    wattle: wattle.getPoints(6),
    beak: beak.getPoints(2),
  };
}

// ---------------------------------------------------------------- cages
/**
 * The candy cages' panels (sweep 9). Shot B's long lens looks along the row, so every doll was seen through the side
 * panels of every cage in front of it: the bars stacked into coloured strips and moiré, the dolls ghosted behind
 * layers of wire. Now a human cage has bars only on its front (the walkway side) and the row's END panel (the side
 * toward the glass, on the first row only: `end`); the panels between cages are open frames (their top and bottom
 * rails). From the pair's eye each doll is behind one plane of bars. The hens keep their full galvanised cages.
 */
function cageGeometry(kind: ShedKind, part: 'box' | 'end' = 'box') {
  const { cw, cd, ch } = SHED;
  const r = kind === 'human' ? 0.0017 : 0.0014;
  const parts: THREE.BufferGeometry[] = [];
  const bar = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, rr = r) => {
    const a = new THREE.Vector3(x0, y0, z0);
    const b = new THREE.Vector3(x1, y1, z1);
    const L = a.distanceTo(b);
    const g = new THREE.CylinderGeometry(rr, rr, L, 6, 1, true);
    g.translate(0, L / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.applyQuaternion(q);
    g.translate(a.x, a.y, a.z);
    parts.push(g);
  };
  // the cage occupies x 0..cd (wall at x = 0, front at x = cd), z -cw/2..cw/2, y 0..ch
  const nS = kind === 'human' ? 6 : 8;
  if (part === 'end') {
    // the row's end panel (toward the glass, +z): its vertical bars only (the box carries its rails)
    for (let i = 1; i < nS; i++) {
      const x = (cd * i) / nS;
      bar(x, 0, cw / 2, x, ch, cw / 2);
    }
    return mergeGeometries(parts.map((g) => g.toNonIndexed()));
  }
  const nF = kind === 'human' ? 7 : 10;
  for (let i = 0; i <= nF; i++) {
    const z = -cw / 2 + (cw * i) / nF;
    bar(cd, 0, z, cd, ch, z); // front (walkway) bars
  }
  for (const y of kind === 'human' ? [0.004, ch * 0.5, ch - 0.004] : [0.004, ch * 0.33, ch * 0.66, ch - 0.004]) bar(cd, y, -cw / 2, cd, y, cw / 2, r * 1.3);
  for (const z of [-cw / 2, cw / 2]) {
    if (kind === 'hen')
      for (let i = 1; i < nS; i++) {
        const x = (cd * i) / nS;
        bar(x, 0, z, x, ch, z);
      }
    bar(0, ch - 0.004, z, cd, ch - 0.004, z, r * 1.3);
    bar(0, 0.004, z, cd, 0.004, z, r * 1.3);
  }
  // roof bars
  for (let i = 0; i <= 5; i++) {
    const z = -cw / 2 + (cw * i) / 5;
    bar(0, ch, z, cd, ch, z);
  }
  // corner posts (thicker)
  for (const z of [-cw / 2, cw / 2]) bar(cd, 0, z, cd, ch, z, r * 1.8);
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}

// ---------------------------------------------------------------- the shed
/** slide a built object into forced perspective (instances per instance; plain meshes per vertex) */
function applyForced(root: THREE.Object3D, eye: THREE.Vector3) {
  const M = new THREE.Matrix4();
  const P = new THREE.Vector3();
  const Q = new THREE.Quaternion();
  const S = new THREE.Vector3();
  root.updateMatrixWorld(true);
  const rootInv = root.matrixWorld.clone().invert();
  const list: THREE.Object3D[] = [];
  root.traverse((o) => list.push(o));
  for (const o of list) {
    if (o.userData.real) continue;
    if ((o as THREE.InstancedMesh).isInstancedMesh) {
      const im = o as THREE.InstancedMesh;
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, M);
        M.decompose(P, Q, S);
        const f = forced(P, eye);
        S.multiplyScalar(f.s);
        M.compose(f.p, Q, S);
        im.setMatrixAt(i, M);
      }
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
    } else if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      const g = m.geometry.clone();
      const toRoot = rootInv.clone().multiply(m.matrixWorld);
      g.applyMatrix4(toRoot);
      const pos = g.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        P.fromBufferAttribute(pos, i);
        const f = forced(P, eye);
        pos.setXYZ(i, f.p.x, f.p.y, f.p.z);
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
      m.geometry = g;
      m.position.set(0, 0, 0);
      m.quaternion.identity();
      m.scale.set(1, 1, 1);
      if (m.parent !== root) {
        root.add(m);
      }
    }
  }
}

/** an instanced material's glow (emissive) scaled by the instance colour too, so a faded row's faces and bags don't glow
 *  out of the dark (ROW_FADE) */
function fadeGlow(m: THREE.MeshStandardMaterial, key: string) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n totalEmissiveRadiance *= vColor;\n#endif');
  };
  m.customProgramCacheKey = () => key;
}

export class Shed {
  readonly group = new THREE.Group();
  readonly kind: ShedKind;
  readonly eye: THREE.Vector3;
  private faceMat?: THREE.MeshStandardMaterial;
  private bagMat?: THREE.MeshStandardMaterial;
  private drops?: THREE.InstancedMesh;
  private dropMat?: THREE.MeshBasicMaterial;
  private dropBase: THREE.Vector3[] = [];
  private farMat: THREE.ShaderMaterial;
  private floorSpill: THREE.ShaderMaterial;
  private haze: THREE.ShaderMaterial;
  private cageMat: THREE.MeshStandardMaterial;
  readonly count: number;
  readonly slots: { x: number; y: number; z: number; wall: -1 | 1; row: number; level: number }[] = [];

  constructor(kind: ShedKind, o: ShedOpts) {
    this.kind = kind;
    this.eye = o.eye.clone();
    const S = SHED;
    const r = rng((o.seed ?? 1) * 97 + (kind === 'hen' ? 5 : 1));
    const build = new THREE.Group();
    for (let row = 0; row < S.rows; row++)
      for (let lv = 0; lv < S.levels; lv++) {
        const wall = o.wall;
        this.slots.push({ x: wall === -1 ? o.x0 : o.x1, y: S.y0 + lv * S.levelPitch, z: S.z0 - row * S.rowPitch, wall, row, level: lv });
      }
    this.count = this.slots.length;
    const tz = -(S.rows * S.rowPitch + 0.4);
    // ---- the shed's shell (true size; forced below): floor, inner wall, ceiling
    const shellMat = new THREE.MeshStandardMaterial({ color: kind === 'human' ? '#232A3A' : '#2E2925', roughness: 0.8, envMap: env(), envMapIntensity: 0.02 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(o.x1 - o.x0, -tz, 1, 24), shellMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((o.x0 + o.x1) / 2, S.y0 - 0.014, tz / 2);
    const wallMat = new THREE.MeshStandardMaterial({ color: kind === 'human' ? '#1A2030' : '#26211E', roughness: 0.85, envMap: env(), envMapIntensity: 0.02 });
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(-tz, 1.9, 24, 1), wallMat);
    inner.rotation.y = o.wall === -1 ? -Math.PI / 2 : Math.PI / 2;
    inner.position.set(o.wall === -1 ? o.x1 : o.x0, 1.05, tz / 2);
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(-tz, 1.9, 24, 1), wallMat);
    outer.rotation.y = o.wall === -1 ? Math.PI / 2 : -Math.PI / 2;
    outer.position.set(o.wall === -1 ? o.x0 - 0.002 : o.x1 + 0.002, 1.05, tz / 2);
    const ceilM = new THREE.Mesh(new THREE.PlaneGeometry(o.x1 - o.x0, -tz, 1, 24), wallMat);
    ceilM.rotation.x = Math.PI / 2;
    ceilM.position.set((o.x0 + o.x1) / 2, 1.98, tz / 2);
    build.add(floor, inner, outer, ceilM);
    // hanging shed lamps down the walkway (little bulbs; their light is the pose's `lights`)
    const bulbG = new THREE.SphereGeometry(0.03, 12, 8);
    this.bulbMat = new THREE.MeshBasicMaterial({ color: '#000000' });
    const cordMat = new THREE.MeshBasicMaterial({ color: '#0A0A0E' });
    const bulbAt: THREE.Vector3[] = [];
    for (let i = 0; i < 6; i++) {
      const z = -0.5 - i * 0.62;
      const bx = (o.x0 + o.x1) / 2 + o.wall * -0.05;
      bulbAt.push(V3(bx, 1.84 - 0.05, z));
      const bulb = new THREE.Mesh(bulbG, this.bulbMat);
      bulb.position.set(bx, 1.84, z);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 4), cordMat);
      cord.position.set(bx, 1.92, z);
      build.add(bulb, cord);
    }
    // ---- cages
    const cg = cageGeometry(kind);
    this.cageMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      metalness: kind === 'human' ? 0.25 : 0.85,
      roughness: kind === 'human' ? 0.42 : 0.35,
      envMap: env(),
      envMapIntensity: kind === 'human' ? 0.05 : 0.12,
      side: THREE.DoubleSide,
    });
    if (kind === 'human') {
      const su = { uSmileSpill: { value: 0 }, uSmileCol: { value: new THREE.Color(SMILE_SPILL.color) } };
      this.smileSpill = su.uSmileSpill;
      const [fx, fy, fz] = SMILE_SPILL.at;
      this.cageMat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, su);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCageL;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vCageL = position;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vCageL; uniform float uSmileSpill; uniform vec3 uSmileCol;')
          .replace(
            '#include <emissivemap_fragment>',
            // the spill fades with the row (ROW_FADE: the instance colour's brightest channel carries it)
            `#include <emissivemap_fragment>\n{ vec3 d = (vCageL - vec3(${fx.toFixed(3)}, ${fy.toFixed(3)}, ${fz.toFixed(3)})) * vec3(${SMILE_SPILL.xK.toFixed(3)}, 1.0, 1.0); float rf = 1.0;\n#ifdef USE_INSTANCING_COLOR\n rf = max(vColor.r, max(vColor.g, vColor.b));\n#endif\n totalEmissiveRadiance += uSmileCol * uSmileSpill * rf * exp(-dot(d, d) / ${(SMILE_SPILL.r * SMILE_SPILL.r).toFixed(5)}); }`,
          );
      };
      this.cageMat.customProgramCacheKey = () => 'icShedCageSpill2';
    }
    const cages = new THREE.InstancedMesh(cg, this.cageMat, this.count);
    // the row's end panel (human: the first row's side toward the glass; see cageGeometry)
    const endSlots = kind === 'human' ? this.slots.map((sl, i) => (sl.row === 0 ? i : -1)).filter((i) => i >= 0) : [];
    const ends = endSlots.length ? new THREE.InstancedMesh(cageGeometry(kind, 'end'), this.cageMat, endSlots.length) : null;
    const trayG = new RoundedBoxGeometry(S.cd, 0.012, S.cw - 0.004, 1, 0.003);
    trayG.translate(S.cd / 2, -0.004, 0);
    const trayMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', metalness: kind === 'human' ? 0 : 0.7, roughness: 0.5, envMap: env(), envMapIntensity: 0.04 });
    const trays = new THREE.InstancedMesh(trayG, trayMat, this.count);
    this.slots.forEach((sl, i) => {
      _p.set(sl.x, sl.y, sl.z);
      _s.set(sl.wall === -1 ? 1 : -1, 1, 1);
      _m.compose(_p, _q.identity(), _s);
      cages.setMatrixAt(i, _m);
      trays.setMatrixAt(i, _m);
      const col = new THREE.Color(kind === 'human' ? CAGE[Math.floor(r() * CAGE.length)] : '#B9C0C8');
      const row = kind === 'human' ? sl.row : -1;
      this.paint(cages, i, col, row);
      this.paint(trays, i, kind === 'human' ? col.clone().lerp(new THREE.Color('#FFFFFF'), 0.4) : new THREE.Color('#8F969E'), row);
      const e = ends ? endSlots.indexOf(i) : -1;
      if (ends && e >= 0) {
        ends.setMatrixAt(e, _m);
        this.paint(ends, e, col, row);
      }
    });
    build.add(cages, trays);
    if (ends) build.add(ends);
    if (kind === 'human') this.buildPeople(o, r, build);
    else this.buildHens(o, r, build);
    // the door's light on the floor (true size, forced with the shed): a wedge from the gap toward the walkway
    {
      const F = SHED_FAR.floor;
      this.floorSpill = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(0, 0, 0) }, uDoor: { value: SHED_FAR.slit.w / F.spread } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; uniform float uDoor; varying vec2 vUv;
          void main(){
            float v = 1.0 - vUv.y;                          // 0 at the door, 1 at the near end
            float hw = mix(uDoor, 1.0, v) * 0.5;            // the wedge's half-width (u units)
            float ax = abs(vUv.x - 0.5);
            float edge = 1.0 - smoothstep(hw * mix(0.7, 0.35, v), hw, ax);
            float fade = pow(max(1.0 - v, 0.0), 1.8);
            gl_FragColor = vec4(uColor * edge * fade, 1.0);
          }`,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const walkIn = o.wall === -1 ? o.x1 : o.x0;
      const sx = walkIn + (o.wall === -1 ? -1 : 1) * SHED_FAR.slit.along;
      const spill = new THREE.Mesh(new THREE.PlaneGeometry(F.spread, F.reach, 1, 24), this.floorSpill);
      spill.rotation.x = -Math.PI / 2;
      spill.position.set(sx, S.y0 - 0.012, tz + F.reach / 2);
      spill.renderOrder = 1;
      build.add(spill);
    }
    this.group.add(build);
    applyForced(build, this.eye);
    // ---- real (not forced): the far glow, the depth haze, partitions at the door edges, the lamps
    this.farMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0, 0, 0) }, uSlit: { value: new THREE.Color(0, 0, 0) }, uWall: { value: 0 }, uHalo: { value: 0 }, uC: { value: new THREE.Vector2(0.5, 0.5) }, uH: { value: new THREE.Vector2(0.05, 0.2) }, uPlank: { value: 20 }, uGap: { value: new THREE.Vector3(SHED_FAR.gap.edge, SHED_FAR.gap.low, SHED_FAR.gap.high) } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor, uSlit, uGap; uniform float uWall, uHalo, uPlank; uniform vec2 uC, uH; varying vec2 vUv;
        float h1(float n){ return fract(sin(n * 91.7) * 43758.5453); }
        void main(){
          vec2 q = (vUv - uC) / uH;                       // in the slit's half-sizes
          vec2 a = abs(q);
          float slit = (1.0 - smoothstep(1.0 - uGap.x, 1.0, a.x)) * (1.0 - smoothstep(0.97, 1.0, a.y));
          slit *= mix(uGap.y, uGap.z, smoothstep(-1.0, 1.0, q.y)); // the lit room beyond: brighter low, at its floor
          vec2 hq = q * vec2(0.16, 0.62);
          float halo = exp(-dot(hq, hq) * 1.6);
          // the end wall's boards: vertical planks with dark seams and a little tone each
          float u = vUv.x * uPlank;
          float seam = smoothstep(0.0, 0.06, abs(fract(u) - 0.5) * 2.0 - 0.9) ;
          float tone = 0.85 + 0.3 * h1(floor(u));
          float wall = uWall * tone * (1.0 - 0.6 * seam) * (0.6 + 0.4 * halo);
          gl_FragColor = vec4(uColor * (wall + uHalo * halo) + uSlit * slit, 1.0);
        }`,
    });
    const far = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.9), this.farMat);
    far.position.set(0, 1.1, S.zFar - 0.06);
    {
      // the door left ajar in the TRUE far wall, seen from the eye on the backdrop's plane (a projection, so the
      // forced shell's open end frames it exactly as the true shed would)
      const zp = far.position.z;
      const onPanel = (p: THREE.Vector3) => p.clone().sub(this.eye).multiplyScalar((zp - this.eye.z) / (p.z - this.eye.z)).add(this.eye);
      const walkIn = o.wall === -1 ? o.x1 : o.x0;
      const sx = walkIn + (o.wall === -1 ? -1 : 1) * SHED_FAR.slit.along;
      const fy = S.y0 - 0.014;
      const lo = onPanel(V3(sx - SHED_FAR.slit.w / 2, fy, tz));
      const hi = onPanel(V3(sx + SHED_FAR.slit.w / 2, fy + SHED_FAR.slit.h, tz));
      const toUv = (p: THREE.Vector3) => new THREE.Vector2((p.x + 0.4) / 0.8, (p.y - (1.1 - 0.95)) / 1.9);
      const a = toUv(lo);
      const b = toUv(hi);
      this.farMat.uniforms.uC.value.set((a.x + b.x) / 2, (a.y + b.y) / 2);
      this.farMat.uniforms.uH.value.set(Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2);
      // a board is ~0.14 m in the true wall
      this.farMat.uniforms.uPlank.value = 0.8 / ((0.14 * (zp - this.eye.z)) / (tz - this.eye.z));
      const sp = SHED_FAR.spill;
      const f = forced(V3(sx, sp.y, tz + sp.back), this.eye);
      this.farSpill = new THREE.PointLight('#FFFFFF', 0, sp.distance * f.s, sp.decay);
      this.farSpill.position.copy(f.p);
      this.group.add(this.farSpill);
    }
    // the shed's own lamps: real lights at the nearest bulbs (their forced places), night-light low until "Humans"
    for (const bi of SHED_LAMP.bulbs) {
      const f = forced(bulbAt[bi], this.eye);
      const L = new THREE.PointLight('#FFFFFF', 0, SHED_LAMP.distance * f.s, SHED_LAMP.decay);
      L.position.copy(f.p);
      this.lamps.push(L);
      this.group.add(L);
    }
    if (kind === 'human') {
      this.lowFill = new THREE.PointLight('#FFF1E6', 0, SHED_LOW_FILL.distance, SHED_LOW_FILL.decay);
      this.lowFill.position.set(SHED_LOW_FILL.x * o.wall, SHED_LOW_FILL.y, SHED_LOW_FILL.z);
      this.group.add(this.lowFill);
    }
    this.haze = additiveCard(fogTexture(9), '#000000', 1);
    for (let i = 0; i < 5; i++) {
      const hz = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.7), this.haze);
      hz.position.set((r() - 0.5) * 0.1, 1.05 + (r() - 0.5) * 0.2, -0.2 - i * 0.09);
      this.group.add(hz);
    }
    const partMat = new THREE.MeshStandardMaterial({ color: '#0C0E12', roughness: 0.9, envMap: env(), envMapIntensity: 0.01, side: THREE.DoubleSide });
    for (const x of [-0.4, 0.4]) {
      const pw = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.9), partMat);
      pw.rotation.y = Math.PI / 2;
      pw.position.set(x, 1.1, -0.36);
      this.group.add(pw);
    }
    this.group.add(far);
  }
  private bulbMat: THREE.MeshBasicMaterial;
  private lamps: THREE.PointLight[] = [];
  private lowFill?: THREE.PointLight;
  private farSpill!: THREE.PointLight;
  private smileSpill?: { value: number };

  private buildPeople(o: ShedOpts, r: () => number, root: THREE.Group) {
    const S = SHED;
    const n = this.count;
    const face = faceTexture();
    const torsoG = sheetGeometry(torsoPts(), 0.004, 3, 0.0008);
    const torsoMat = paperMats('#FFFFFF', { seed: 2, tile: 0.18 });
    const torsos = new THREE.InstancedMesh(torsoG, torsoMat, n);
    const headG = headGeometry();
    // one material: the merged head has no groups (a material array would draw nothing)
    const headMat = paperMats('#FFFFFF', { seed: 3, tile: 0.18 })[0];
    const heads = new THREE.InstancedMesh(headG, headMat, n);
    const faceG = new THREE.PlaneGeometry(0.084, 0.084);
    this.faceMat = new THREE.MeshStandardMaterial({ map: face, transparent: true, alphaTest: 0.05, roughness: 0.7, emissive: new THREE.Color('#FFFFFF'), emissiveMap: face, emissiveIntensity: 0, envMap: env(), envMapIntensity: 0.02, depthWrite: false });
    fadeGlow(this.faceMat, 'icShedFace');
    const faces = new THREE.InstancedMesh(faceG, this.faceMat, n);
    // the printed clothes, and the white die-cut sheet behind the whole doll
    const printG = new THREE.PlaneGeometry(PRINT_W, PRINT_H);
    printG.translate(0, PRINT_H / 2, 0);
    const prints = new THREE.InstancedMesh(printG, new THREE.MeshStandardMaterial({ map: shirtPrint(), transparent: true, alphaTest: 0.03, roughness: 0.8, envMap: env(), envMapIntensity: 0.02, depthWrite: false }), n);
    const dieMat = paperMats(DIE_CUT.color, { seed: 5, tile: 0.18 })[0];
    const dieTorsoPts = grown(torsoPts(), DIE_CUT.torso[0], DIE_CUT.torso[1]);
    const dieTorsos = new THREE.InstancedMesh(sheetGeometry(dieTorsoPts, 0.002, 3, 0.0004), dieMat, n);
    const dieHeads = new THREE.InstancedMesh(headGeometry(DIE_CUT.head), dieMat, n);
    const dieHairs: THREE.InstancedMesh[] = [];
    const hairBacks: THREE.InstancedMesh[] = [];
    const hairFronts: THREE.InstancedMesh[] = [];
    const hairMat = paperMats('#FFFFFF', { seed: 4, tile: 0.18 });
    const variants: number[] = [];
    for (let i = 0; i < n; i++) variants.push(Math.floor(r() * 4));
    for (let v = 0; v < 4; v++) {
      const k = variants.filter((x) => x === v).length;
      hairBacks.push(new THREE.InstancedMesh(sheetGeometry(hairBack(v), 0.003, 10 + v, 0.0008), hairMat, Math.max(1, k)));
      hairFronts.push(new THREE.InstancedMesh(sheetGeometry(hairFront(v), 0.003, 20 + v, 0.0006), hairMat, Math.max(1, k)));
      hairBacks[v].count = k;
      hairFronts[v].count = k;
      const die = new THREE.InstancedMesh(sheetGeometry(grown(hairBack(v), DIE_CUT.hair), 0.002, 10 + v, 0.0004), dieMat, Math.max(1, k));
      die.count = k;
      dieHairs.push(die);
    }
    const bagG = new RoundedBoxGeometry(0.05, 0.072, 0.014, 2, 0.006);
    const bagTex = bagTexture(o.drip ?? 'HAPPY');
    this.bagMat = new THREE.MeshStandardMaterial({ color: '#FFD0E2', map: bagTex, transparent: true, opacity: 0.92, roughness: 0.15, metalness: 0, emissive: new THREE.Color('#FF7FB0'), emissiveIntensity: 0, envMap: env(), envMapIntensity: 0.25 });
    fadeGlow(this.bagMat, 'icShedBag');
    const bags = new THREE.InstancedMesh(bagG, this.bagMat, n);
    const chamberG = new THREE.CylinderGeometry(0.006, 0.006, 0.022, 10);
    const tubeMat = new THREE.MeshStandardMaterial({ color: '#F4F8FF', transparent: true, opacity: 0.6, roughness: 0.1, envMap: env(), envMapIntensity: 0.3, side: THREE.DoubleSide });
    const chambers = new THREE.InstancedMesh(chamberG, tubeMat, n);
    const tubeG = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0, -0.05, 0.01), V3(-0.01, -0.1, 0.04), V3(-0.035, -0.13, 0.06), V3(-0.05, -0.145, 0.07)]), 24, 0.0016, 6, false);
    const tubes = new THREE.InstancedMesh(tubeG, tubeMat, n);
    this.dropMat = new THREE.MeshBasicMaterial({ color: '#FF9CC4' });
    this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.004, 8, 6), this.dropMat, n);
    this.drops.userData.real = true;
    const vi = [0, 0, 0, 0];
    const tmpQ = new THREE.Quaternion();
    const H = HERO_DRIP;
    let heroArm: THREE.Vector3 | null = null;
    let heroEntry: THREE.Vector3 | null = null;
    this.slots.forEach((sl, i) => {
      const inX = sl.wall === -1 ? sl.x + S.cd * 0.5 : sl.x - S.cd * 0.5;
      // turned to face the viewer (a little short of it: the cut-out still reads as paper)
      const yaw = Math.atan2(o.eye.x - inX, o.eye.z - sl.z) * 0.85;
      tmpQ.setFromEuler(_e.set(0, yaw, 0));
      const base = V3(inX, sl.y + 0.004, sl.z + 0.02);
      const sc = PERSON_SCALE * (0.94 + r() * 0.12);
      const row = sl.row;
      const grey = new THREE.Color(1, 1, 1);
      _s.setScalar(sc);
      _m.compose(base, tmpQ, _s);
      torsos.setMatrixAt(i, _m);
      this.paint(torsos, i, new THREE.Color(SHIRT[Math.floor(r() * SHIRT.length)]), row);
      const at = (x: number, y: number, z: number) => V3(x, y, z).multiplyScalar(sc).applyQuaternion(tmpQ).add(base);
      _m.compose(at(0, 0, 0.0008), tmpQ, _s);
      prints.setMatrixAt(i, _m);
      this.paint(prints, i, grey, row);
      _m.compose(at(0, 0, -0.0052), tmpQ, _s);
      dieTorsos.setMatrixAt(i, _m);
      this.paint(dieTorsos, i, grey, row);
      _m.compose(at(0, 0.168, -0.0072), tmpQ, _s);
      dieHeads.setMatrixAt(i, _m);
      this.paint(dieHeads, i, grey, row);
      _m.compose(at(0, 0.168, 0.003), tmpQ, _s);
      heads.setMatrixAt(i, _m);
      this.paint(heads, i, new THREE.Color(SKIN[Math.floor(r() * SKIN.length)]), row);
      _m.compose(at(0, 0.166, 0.0062), tmpQ, _s);
      faces.setMatrixAt(i, _m);
      this.paint(faces, i, grey, row);
      const v = variants[i];
      const hc = new THREE.Color(HAIR[Math.floor(r() * HAIR.length)]);
      _m.compose(at(0, 0.168, -0.0045), tmpQ, _s);
      hairBacks[v].setMatrixAt(vi[v], _m);
      this.paint(hairBacks[v], vi[v], hc, row);
      _m.compose(at(0, 0.168, 0.0075), tmpQ, _s);
      hairFronts[v].setMatrixAt(vi[v], _m);
      this.paint(hairFronts[v], vi[v], hc, row);
      _m.compose(at(0, 0.168, -0.0092), tmpQ, _s);
      dieHairs[v].setMatrixAt(vi[v], _m);
      this.paint(dieHairs[v], vi[v], grey, row);
      vi[v]++;
      // the bag hangs from the cage roof at the person's side, toward the walkway
      const side = sl.wall === -1 ? 1 : -1;
      const bx = inX + side * 0.075;
      const bz = sl.z - 0.04;
      // the hero doll's drip is the big bag outside the bars (HERO_DRIP): its own small bag, chamber and tube go
      const hero = sl.row === H.row && sl.level === H.level;
      if (hero) {
        // its arm on the walkway side (the paper bust's sleeve), and where the tube comes in between two front bars
        heroArm = at(-0.058 * sl.wall, 0.05, 0.004);
        heroEntry = V3(sl.wall === -1 ? sl.x + S.cd : sl.x - S.cd, sl.y + S.ch * 0.36, sl.z + 0.004);
      }
      _s.setScalar(hero ? 0.0001 : 1);
      _m.compose(V3(bx, sl.y + S.ch - 0.06, bz), tmpQ, _s);
      bags.setMatrixAt(i, _m);
      this.paint(bags, i, grey, row);
      _m.compose(V3(bx, sl.y + S.ch - 0.11, bz), _q.identity(), _s);
      chambers.setMatrixAt(i, _m);
      this.paint(chambers, i, grey, row);
      _s.set(side, 1, 1).multiplyScalar(hero ? 0.0001 : 1);
      _m.compose(V3(bx, sl.y + S.ch - 0.122, bz), _q.identity(), _s);
      tubes.setMatrixAt(i, _m);
      this.paint(tubes, i, grey, row);
      _s.setScalar(1);
      this.dropBase.push(V3(bx, sl.y + S.ch - 0.104, bz));
      this.dropFade.push(hero ? 0 : 1);
      this.paint(this.drops!, i, grey, row);
    });
    root.add(torsos, prints, dieTorsos, dieHeads, ...dieHairs, heads, faces, bags, chambers, tubes, ...hairBacks, ...hairFronts);
    // ---- the hero drip (true metres, forced with the shed): the bag on a hook from the ceiling, its chamber, the pink tube
    {
      const [hx, hy, hz] = H.at;
      const [bw, bh, bd] = H.size;
      // the film is the pink fluid seen through clear plastic; the white label and its pink word carry the read
      const tex = bagTexture(o.drip ?? 'HAPPY', 3, H.body);
      this.heroBagMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: tex, roughness: 0.5, metalness: 0, emissive: new THREE.Color('#FFFFFF'), emissiveMap: tex, emissiveIntensity: H.glow[0], envMap: env(), envMapIntensity: 0.1 });
      const bag = new THREE.Mesh(new RoundedBoxGeometry(bw, bh, bd, 3, Math.min(bd * 0.45, 0.012)), this.heroBagMat);
      bag.position.set(hx, hy, hz);
      // face the viewer (the label reads square-on from the pair's eye)
      bag.rotation.y = Math.atan2(o.eye.x - hx, o.eye.z - hz);
      const steel = new THREE.MeshStandardMaterial({ color: '#C9CED6', metalness: 0.9, roughness: 0.3, envMap: env(), envMapIntensity: 0.5 });
      const ceilY = 1.98;
      const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, ceilY - (hy + bh / 2), 6), steel);
      hook.position.set(hx, (ceilY + hy + bh / 2) / 2, hz);
      const chTop = hy - bh / 2;
      const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.04, 14, 1, true), new THREE.MeshStandardMaterial({ color: '#F4F8FF', transparent: true, opacity: 0.55, roughness: 0.1, envMap: env(), envMapIntensity: 0.4, side: THREE.DoubleSide }));
      chamber.position.set(hx, chTop - 0.024, hz);
      this.heroDropAt = V3(hx, chTop - 0.01, hz);
      root.add(bag, hook, chamber);
      if (heroArm && heroEntry) {
        const a = V3(hx, chTop - 0.044, hz);
        const e = heroEntry as THREE.Vector3;
        const arm = heroArm as THREE.Vector3;
        // a slack loop: down from the chamber, sagging below the entry, in between the bars to the sleeve
        // down from the chamber, drifting over to hang just outside the front bars, then in between two of them to the sleeve
        const sx = Math.sign(e.x - a.x);
        const curve = new THREE.CatmullRomCurve3([a, V3(a.x + 0.01 * sx, a.y - 0.07, a.z), V3(e.x - 0.03 * sx, (a.y + e.y) / 2 - 0.04, (a.z + e.z) / 2), V3(e.x - 0.022 * sx, e.y + 0.012, e.z), e, arm]);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.0022, 8, false), new THREE.MeshStandardMaterial({ color: '#FFB3CF', emissive: new THREE.Color('#FF7FB0'), emissiveIntensity: 0.12, roughness: 0.2, envMap: env(), envMapIntensity: 0.3 }));
        root.add(tube);
      }
      this.heroDropMat = new THREE.MeshBasicMaterial({ color: '#FF9CC4' });
      this.heroDrop = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 10, 8), this.heroDropMat);
      this.heroDrop.userData.real = true;
      this.group.add(this.heroDrop);
    }
    this.group.add(this.drops);
  }
  /** every instance whose colour fades with its row (ROW_FADE): its base colour and row (-1: never fades) */
  private faded: { m: THREE.InstancedMesh; i: number; base: THREE.Color; row: number }[] = [];
  private fadeLit = -1;
  private paint(m: THREE.InstancedMesh, i: number, c: THREE.Color, row: number) {
    this.faded.push({ m, i, base: c.clone(), row });
    m.setColorAt(i, row < 0 ? c : c.clone().multiplyScalar(rowFade(row, 0)));
  }
  private applyFade(lit: number) {
    if (lit === this.fadeLit) return;
    this.fadeLit = lit;
    const touched = new Set<THREE.InstancedMesh>();
    const c = new THREE.Color();
    for (const f of this.faded) {
      if (f.row < 0) continue;
      f.m.setColorAt(f.i, c.copy(f.base).multiplyScalar(rowFade(f.row, lit)));
      touched.add(f.m);
    }
    for (const m of touched) if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  private heroBagMat?: THREE.MeshStandardMaterial;
  private heroDrop?: THREE.Mesh;
  private heroDropMat?: THREE.MeshBasicMaterial;
  private heroDropAt?: THREE.Vector3;
  private dropFade: number[] = [];

  private buildHens(o: ShedOpts, r: () => number, root: THREE.Group) {
    const n = this.count;
    const S = SHED;
    const P = henParts();
    const mk = (pts: THREE.Vector2[], seed: number, depth = 0.004) => new THREE.InstancedMesh(sheetGeometry(pts, depth, seed, 0.0007), paperMats('#FFFFFF', { seed: seed % 5, tile: 0.18 }), n);
    const bodies = mk(P.body, 31);
    const wings = mk(P.wing, 32, 0.003);
    const combs = mk(P.comb, 33, 0.003);
    const wattles = mk(P.wattle, 34, 0.003);
    const beaks = mk(P.beak, 35, 0.003);
    const eyes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0045, 12), new THREE.MeshBasicMaterial({ color: '#141010' }), n);
    const PLUM = ['#FFF6EA', '#F2E3CC', '#C8783F', '#A65A2C', '#FFFFFF', '#E9D2B0'];
    const troughMat = new THREE.MeshStandardMaterial({ color: '#AEB5BE', metalness: 0.85, roughness: 0.35, envMap: env(), envMapIntensity: 0.12 });
    const feedMat = paperMats('#E2B85A', { seed: 7, tile: 0.1 })[0];
    const len = S.rows * S.rowPitch + 0.1;
    for (let lv = 0; lv < S.levels; lv++) {
      const x = o.wall === -1 ? o.x0 + S.cd + 0.03 : o.x1 - S.cd - 0.03;
      const y = S.y0 + lv * S.levelPitch + 0.03;
      const zc = S.z0 + S.rowPitch / 2 - len / 2;
      const tr = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.028, len, 1, 1, 24), troughMat);
      tr.position.set(x, y, zc);
      const feed = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.006, len - 0.01, 1, 1, 24), feedMat);
      feed.position.set(x, y + 0.013, zc);
      root.add(tr, feed);
    }
    this.slots.forEach((sl, i) => {
      // the body plane faces the viewer; the head toward the walkway and the trough
      const flip = sl.wall === -1 ? 1 : -1;
      const base = V3(sl.wall === -1 ? sl.x + 0.105 : sl.x - 0.105, sl.y + 0.004, sl.z + 0.03);
      const yaw = Math.atan2(o.eye.x - base.x, o.eye.z - sl.z) * 0.8;
      const sc = 0.95 + r() * 0.12;
      _s.set(flip * sc, sc, sc);
      const lean = (r() - 0.5) * 0.1 - 0.05;
      _q.setFromEuler(_e.set(0, yaw, lean * flip));
      const plum = new THREE.Color(PLUM[Math.floor(r() * PLUM.length)]);
      const at = (x: number, y: number, z: number) => V3(x * flip * sc, y * sc, z * sc).applyQuaternion(_q).add(base);
      _m.compose(base, _q, _s);
      bodies.setMatrixAt(i, _m);
      bodies.setColorAt(i, plum);
      _m.compose(at(0, 0, 0.0042 * flip), _q, _s);
      wings.setMatrixAt(i, _m);
      wings.setColorAt(i, plum.clone().multiplyScalar(0.8));
      _m.compose(at(0, 0, -0.001 * flip), _q, _s);
      combs.setMatrixAt(i, _m);
      combs.setColorAt(i, new THREE.Color('#E0352B'));
      wattles.setMatrixAt(i, _m);
      wattles.setColorAt(i, new THREE.Color('#E0352B'));
      beaks.setMatrixAt(i, _m);
      beaks.setColorAt(i, new THREE.Color('#F3A72E'));
      _m.compose(at(0.094, 0.178, 0.0048), _q, V3(sc, sc, sc));
      eyes.setMatrixAt(i, _m);
    });
    root.add(bodies, wings, combs, wattles, beaks, eyes);
  }

  pose(t: number, o: { smiles?: number; lights?: number; drip?: number; tint: THREE.Color; far?: number }) {
    const L = o.lights ?? 0;
    const on = o.far ?? 1;
    // the bulbs: a night-light glow while the door is lit but the shed is dark, full on with the lights
    const bulb = Math.max(L, SHED_LAMP.bulbNight * on);
    this.bulbMat.color.copy(o.tint).lerp(new THREE.Color('#FFFFFF'), 0.6).multiplyScalar(3 * bulb);
    const lampLv = on * (SHED_LAMP.night + (1 - SHED_LAMP.night) * L);
    for (const lp of this.lamps) {
      lp.color.copy(o.tint).lerp(new THREE.Color('#FFFFFF'), 0.55);
      lp.intensity = SHED_LAMP.power * lampLv;
    }
    if (this.lowFill) this.lowFill.intensity = SHED_LOW_FILL.power * on;
    const fu = this.farMat.uniforms;
    (fu.uColor.value as THREE.Color).copy(o.tint);
    (fu.uSlit.value as THREE.Color).copy(o.tint).lerp(new THREE.Color('#FFFFFF'), 0.25).multiplyScalar(on * (SHED_FAR.slitGlow[0] + (SHED_FAR.slitGlow[1] - SHED_FAR.slitGlow[0]) * L));
    fu.uWall.value = on * (SHED_FAR.wall[0] + (SHED_FAR.wall[1] - SHED_FAR.wall[0]) * L);
    fu.uHalo.value = on * (SHED_FAR.halo[0] + (SHED_FAR.halo[1] - SHED_FAR.halo[0]) * L);
    (this.floorSpill.uniforms.uColor.value as THREE.Color)
      .copy(o.tint)
      .lerp(new THREE.Color('#FFFFFF'), 0.3)
      .multiplyScalar(on * (SHED_FAR.floor.power[0] + (SHED_FAR.floor.power[1] - SHED_FAR.floor.power[0]) * L));
    this.farSpill.color.copy(o.tint).lerp(new THREE.Color('#FFFFFF'), 0.3);
    this.farSpill.intensity = SHED_FAR.spill.power * on;
    (this.haze.uniforms.uColor.value as THREE.Color).copy(o.tint).multiplyScalar(0.05 * on * (SHED_FAR.haze[0] + (SHED_FAR.haze[1] - SHED_FAR.haze[0]) * L));
    if (this.smileSpill) this.smileSpill.value = SMILE_SPILL.power * (o.smiles ?? 0);
    if (this.faceMat) this.faceMat.emissiveIntensity = FACE_GLOW * (o.smiles ?? 0);
    if (this.bagMat) this.bagMat.emissiveIntensity = 0.05 + 0.45 * L;
    if (this.kind === 'human') this.applyFade(L);
    if (this.heroBagMat) this.heroBagMat.emissiveIntensity = HERO_DRIP.glow[0] + (HERO_DRIP.glow[1] - HERO_DRIP.glow[0]) * L;
    if (this.drops && this.dropMat) {
      const d = o.drip ?? -1;
      // each bag drips on its own rhythm; on the synchronised word every drop falls together
      const dropU = (ph: number) => (d > 0 && t > d - 0.05 && t < d + 0.6 ? Math.min(1, Math.max(0, (t - d) / 0.35)) : (t * 0.9 + ph) % 1);
      this.dropBase.forEach((b, i) => {
        const u = dropU((i * 0.618) % 1);
        const f = forced(V3(b.x, b.y - 0.014 * u * u, b.z), this.eye);
        _m.compose(f.p, _q.identity(), _s.setScalar(u < 1 && this.dropFade[i] > 0 ? f.s : 0.0001));
        this.drops!.setMatrixAt(i, _m);
      });
      this.drops.instanceMatrix.needsUpdate = true;
      this.dropMat.color.set('#FF9CC4').multiplyScalar(0.6 + 1.6 * L);
      if (this.heroDrop && this.heroDropAt) {
        // the hero chamber's drop: it forms, then falls the chamber's height (on "drip" with all the others)
        const u = dropU(0.37);
        const b = this.heroDropAt;
        const f = forced(V3(b.x, b.y - 0.024 * u * u, b.z), this.eye);
        this.heroDrop.position.copy(f.p);
        this.heroDrop.scale.setScalar(u < 1 ? f.s * (0.6 + 0.4 * Math.min(1, u * 3)) : 0.0001);
        this.heroDropMat!.color.set('#FF9CC4').multiplyScalar(HERO_DRIP.drop[0] + (HERO_DRIP.drop[1] - HERO_DRIP.drop[0]) * L);
      }
    }
  }
}

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/**
 * One paper person (the same cut-out as in the cages), as plain meshes: the
 * "you" that the puppets replace. Origin at the bottom centre of the bust,
 * front face +z, ~0.21 m tall at scale 1.
 */
export function paperPerson(o: { skin?: string; hair?: string; shirt?: string; variant?: number; seed?: number } = {}) {
  const g = new THREE.Group();
  const v = o.variant ?? 0;
  const dieMat = paperMats(DIE_CUT.color, { seed: 5, tile: 0.18 })[0];
  const dieTorso = new THREE.Mesh(sheetGeometry(grown(torsoPts(), DIE_CUT.torso[0], DIE_CUT.torso[1]), 0.002, 3, 0.0004), dieMat);
  dieTorso.position.z = -0.0052;
  const dieHead = new THREE.Mesh(headGeometry(DIE_CUT.head), dieMat);
  dieHead.position.set(0, 0.168, -0.0072);
  const dieHair = new THREE.Mesh(sheetGeometry(grown(hairBack(v), DIE_CUT.hair), 0.002, 10 + v, 0.0004), dieMat);
  dieHair.position.set(0, 0.168, -0.0092);
  const torso = new THREE.Mesh(sheetGeometry(torsoPts(), 0.004, 3, 0.0008), paperMats(o.shirt ?? IC.mint, { seed: 2, tile: 0.18 }));
  const printG = new THREE.PlaneGeometry(PRINT_W, PRINT_H);
  printG.translate(0, PRINT_H / 2, 0);
  const print = new THREE.Mesh(printG, new THREE.MeshStandardMaterial({ map: shirtPrint(), transparent: true, alphaTest: 0.03, roughness: 0.8, envMap: env(), envMapIntensity: 0.02, depthWrite: false }));
  print.position.z = 0.0008;
  // one material: the merged head has no groups (a material array would draw nothing)
  const head = new THREE.Mesh(headGeometry(), paperMats(o.skin ?? '#E8B48F', { seed: 3, tile: 0.18 })[0]);
  head.position.set(0, 0.168, 0.003);
  const face = faceTexture();
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(0.084, 0.084), new THREE.MeshStandardMaterial({ map: face, transparent: true, alphaTest: 0.05, roughness: 0.7, envMap: env(), envMapIntensity: 0.02, depthWrite: false }));
  fm.position.set(0, 0.166, 0.0062);
  const hm = paperMats(o.hair ?? '#4A2C1A', { seed: 4, tile: 0.18 });
  const hb = new THREE.Mesh(sheetGeometry(hairBack(v), 0.003, 10 + v, 0.0008), hm);
  hb.position.set(0, 0.168, -0.0045);
  const hf = new THREE.Mesh(sheetGeometry(hairFront(v), 0.003, 20 + v, 0.0006), hm);
  hf.position.set(0, 0.168, 0.0075);
  g.add(dieTorso, dieHead, dieHair, torso, print, head, fm, hb, hf);
  return g;
}
