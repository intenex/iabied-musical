import * as THREE from 'three';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { V2 } from '../copy.ts';
import { SH } from '../palette.ts';
import { canvas, paper, plate, printPlate, tex, rng } from './v2-print.ts';

/**
 * THE STORM (builder D; v2 shot D, "Now I'm thinking in a language that I made
 * up overnight"). The book's own analogy made literal, as two real media on
 * one sheet:
 *   - THE OLD LANGUAGE: a woodcut broadside of the god of thunder in his cloud, hurling a bolt at a
 *     harbour town's church tower over a heaving sea (relief print: black ink from a carved block,
 *     white gouge lines that follow the forms, the wood's grain in the solids, ink voids, the
 *     paper's deboss; a dogtooth border and a ribbon banner);
 *   - THE NEW LANGUAGE: a surface-pressure weather chart of the SAME storm, composed to rhyme with
 *     it: the god's head is the low centre (L 976), his arm and bolt are the cold front running
 *     down to the town, which is a cluster of lightning strikes; the sea is wind barbs; the banner
 *     is the title block.
 * On "language" the chart spreads out from the low centre across the woodcut (a violet edge of
 * light: Sable's new language writing over the old one).
 *
 *   const s = new StormSheet()            group: the sheet on a dark drafting table, a lamp's warm pool
 *   s.update({ change, t })               change 0..1: woodcut → chart (radial, from the low centre)
 *   s.point(u, v)                         world point on the sheet at canvas fractions (u right, v down)
 *   STORM.low / STORM.town / STORM.fist   canvas fractions of the rhyming features (for HUD and cameras)
 * Words: copy.ts V2.storm (SETUP).
 */

const PX = { w: 2400, h: 1600 };
/** the sheet's size on the table (m) */
export const SHEET = { w: 0.72, h: 0.48 };
/** the rhyming features, as canvas fractions */
export const STORM = {
  low: { u: 0.235, v: 0.37 },
  fist: { u: 0.47, v: 0.29 },
  town: { u: 0.79, v: 0.6 },
  horizon: 0.6,
};

const WOOD_PAPER = '#ECE2C8';
const WOOD_INK = '#16130F';

// ---------------------------------------------------------------- the woodcut
function cloudBillows(r: () => number) {
  // the storm cloud: a bank of billows around the god, and a tail drifting right
  const b: [number, number, number][] = [];
  const cx = STORM.low.u * PX.w;
  const cy = STORM.low.v * PX.h;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const rad = 230 + r() * 60;
    b.push([cx + Math.cos(a) * rad * 1.25, cy + Math.sin(a) * rad * 0.8, 70 + r() * 70]);
  }
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    b.push([cx + 260 + u * 520, cy - 60 + Math.sin(u * 5) * 30 + (r() - 0.5) * 30, 62 + r() * 40 - u * 20]);
  }
  for (let i = 0; i < 9; i++) b.push([cx - 260 - r() * 200, cy - 220 + r() * 300, 60 + r() * 50]);
  return b;
}

function woodKey(r: () => number): HTMLCanvasElement {
  const W = PX.w;
  const H = PX.h;
  const HZ = STORM.horizon * H;
  return plate(W, H, (k) => {
    k.fillStyle = '#000';
    k.strokeStyle = '#000';
    k.lineCap = 'round';
    k.lineJoin = 'round';
    const IN = 96;
    // ---- the sky: a solid block, carved with horizontal gouges that widen toward the horizon
    k.fillRect(IN, IN, W - IN * 2, HZ - IN);
    k.save();
    k.globalCompositeOperation = 'destination-out';
    for (let y = IN + 18; y < HZ - 4; y += 15) {
      const f = (y - IN) / (HZ - IN);
      const lw = 1.2 + f * f * 9;
      let x = IN + r() * 30;
      while (x < W - IN) {
        const len = 80 + r() * 300;
        k.lineWidth = lw * (0.6 + r() * 0.6);
        k.beginPath();
        k.moveTo(x, y + (r() - 0.5) * 3);
        k.quadraticCurveTo(x + len / 2, y + (r() - 0.5) * 5, Math.min(W - IN, x + len), y + (r() - 0.5) * 3);
        k.stroke();
        x += len + 10 + r() * 50;
      }
    }
    // rain: short diagonal gouges under the cloud, over the sea
    k.lineWidth = 2.4;
    for (let i = 0; i < 520; i++) {
      const x = IN + 80 + r() * 1500;
      const y = STORM.low.v * H + 120 + r() * (HZ - STORM.low.v * H - 130);
      k.beginPath();
      k.moveTo(x, y);
      k.lineTo(x - 14, y + 34);
      k.stroke();
    }
    // the clouds: knock out billows, then draw them back as outlined, hatched forms
    const bill = cloudBillows(r);
    for (const [x, y, rad] of bill) {
      k.beginPath();
      k.arc(x, y, rad, 0, Math.PI * 2);
      k.fill();
    }
    k.restore();
    // billow outlines (upper arcs) and shading lines (lower arcs)
    for (const [x, y, rad] of bill) {
      k.lineWidth = 7;
      k.beginPath();
      k.arc(x, y, rad, Math.PI * 1.05, Math.PI * 1.95);
      k.stroke();
      for (let j = 1; j <= 3; j++) {
        k.lineWidth = 3.6 - j * 0.6;
        k.beginPath();
        k.arc(x, y - rad * 0.1, rad * (1 - j * 0.16), Math.PI * 0.15, Math.PI * 0.85);
        k.stroke();
      }
    }
    // ---- the god of thunder: a bearded head in profile, glaring right at the town, hair and beard streaming
    // back on the gale (cut the way a block cutter cuts a face: a firm contour, white gouges in the black
    // locks, a few hatched lines for the planes of the cheek and brow)
    const fx = STORM.low.u * W;
    const fy = STORM.low.v * H;
    const R = 150;
    const HS = 380; // head height (px)
    const Q = (u: number, v: number): [number, number] => [fx + (u - 0.45) * HS, fy + (v - 0.45) * HS];
    const poly = (pts: [number, number][], close = true) => {
      k.beginPath();
      pts.forEach((p, i) => (i ? k.lineTo(...Q(p[0], p[1])) : k.moveTo(...Q(p[0], p[1]))));
      if (close) k.closePath();
    };
    /** a tapered lock along a quadratic (u,v) curve: width w0 at the root, a point at the tip; a white gouge down its middle */
    const lock = (a: [number, number], c: [number, number], e: [number, number], w0: number, gouge = true) => {
      const N = 14;
      const L: [number, number][] = [];
      const Rr: [number, number][] = [];
      const mid: [number, number][] = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const x = (1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * c[0] + u * u * e[0];
        const y = (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * c[1] + u * u * e[1];
        const dx = 2 * (1 - u) * (c[0] - a[0]) + 2 * u * (e[0] - c[0]);
        const dy = 2 * (1 - u) * (c[1] - a[1]) + 2 * u * (e[1] - c[1]);
        const l = Math.hypot(dx, dy) || 1;
        const w = w0 * (1 - u) * (0.6 + 0.4 * Math.sin(u * Math.PI + 0.3)) * 0.5;
        L.push([x - (dy / l) * w, y + (dx / l) * w]);
        Rr.push([x + (dy / l) * w, y - (dx / l) * w]);
        mid.push([x, y]);
      }
      poly([...L, ...Rr.reverse()]);
      k.fill();
      if (gouge) {
        k.save();
        k.globalCompositeOperation = 'destination-out';
        k.lineWidth = 2.6;
        k.beginPath();
        mid.slice(1, N - 3).forEach((p, i) => (i ? k.lineTo(...Q(p[0], p[1])) : k.moveTo(...Q(p[0], p[1]))));
        k.stroke();
        k.restore();
      }
    };
    // the hair: locks streaming back and up from the crown and the back of the skull
    // first a solid mass behind the skull, then the locks over it
    k.beginPath();
    k.ellipse(...Q(0.36, 0.36), HS * 0.3, HS * 0.36, -0.3, 0, Math.PI * 2);
    k.fill();
    for (let i = 0; i < 10; i++) {
      const ang = Math.PI * (0.9 + (i / 9) * 0.8); // from lower back round to the crown
      const ru = 0.42 + Math.cos(ang) * 0.28;
      const rv = 0.38 + Math.sin(ang) * 0.32;
      const len = 0.5 + r() * 0.32;
      const dir = ang - 0.4;
      const e: [number, number] = [ru + Math.cos(dir) * len - 0.14, rv + Math.sin(dir) * len * 0.8 - 0.05];
      const c: [number, number] = [(ru + e[0]) / 2 + 0.07 * Math.sin(i * 1.3), (rv + e[1]) / 2 - 0.1];
      lock([ru, rv], c, e, 0.2 + r() * 0.06);
    }
    // the face, knocked out of the cloud and the hair, its contour cut firm
    const face: [number, number][] = [
      [0.46, 0.02],
      [0.6, 0.05],
      [0.68, 0.14],
      [0.71, 0.24],
      [0.735, 0.3],
      [0.705, 0.345],
      [0.725, 0.4],
      [0.79, 0.49],
      [0.855, 0.565],
      [0.79, 0.6],
      [0.765, 0.62],
      [0.775, 0.655],
      [0.8, 0.675],
      [0.72, 0.695],
      [0.785, 0.735],
      [0.735, 0.785],
      [0.56, 0.8],
      [0.42, 0.7],
      [0.36, 0.5],
      [0.38, 0.26],
    ];
    k.save();
    k.globalCompositeOperation = 'destination-out';
    poly(face);
    k.fill();
    k.restore();
    k.lineWidth = 8;
    poly(face.slice(0, 16), false);
    k.stroke();
    // the brow: a heavy scowl over the eye; forehead furrows
    poly([
      [0.52, 0.305],
      [0.6, 0.262],
      [0.735, 0.298],
      [0.715, 0.335],
      [0.6, 0.31],
      [0.54, 0.335],
    ]);
    k.fill();
    k.lineWidth = 3.5;
    for (let j = 0; j < 3; j++) {
      k.beginPath();
      k.moveTo(...Q(0.55 + j * 0.02, 0.13 + j * 0.045));
      k.quadraticCurveTo(...Q(0.6 + j * 0.02, 0.11 + j * 0.045), ...Q(0.66 + j * 0.01, 0.135 + j * 0.045));
      k.stroke();
    }
    // the eye: an almond under the brow, the pupil glaring ahead and down
    k.lineWidth = 4.5;
    k.beginPath();
    k.moveTo(...Q(0.585, 0.375));
    k.quadraticCurveTo(...Q(0.63, 0.345), ...Q(0.69, 0.372));
    k.quadraticCurveTo(...Q(0.635, 0.405), ...Q(0.585, 0.375));
    k.stroke();
    k.beginPath();
    k.arc(...Q(0.655, 0.378), HS * 0.016, 0, Math.PI * 2);
    k.fill();
    // a crow's foot and the bag under the eye
    k.lineWidth = 2.6;
    for (let j = 0; j < 3; j++) {
      k.beginPath();
      k.moveTo(...Q(0.575, 0.37 + j * 0.016));
      k.lineTo(...Q(0.545, 0.36 + j * 0.03));
      k.stroke();
    }
    k.beginPath();
    k.moveTo(...Q(0.6, 0.415));
    k.quadraticCurveTo(...Q(0.64, 0.435), ...Q(0.69, 0.41));
    k.stroke();
    // the cheek's plane: hatching that follows the bone, heavier toward the back
    for (let j = 0; j < 7; j++) {
      k.lineWidth = 2.2 + (6 - j) * 0.35;
      k.beginPath();
      k.moveTo(...Q(0.46 + j * 0.022, 0.46 + j * 0.006));
      k.quadraticCurveTo(...Q(0.49 + j * 0.022, 0.55), ...Q(0.47 + j * 0.02, 0.64 - j * 0.004));
      k.stroke();
    }
    // the nostril
    k.lineWidth = 3.5;
    k.beginPath();
    k.arc(...Q(0.775, 0.575), HS * 0.022, Math.PI * 0.6, Math.PI * 1.7);
    k.stroke();
    // the roaring mouth (a black wedge) and the moustache sweeping back over it
    poly([
      [0.8, 0.675],
      [0.72, 0.695],
      [0.785, 0.735],
      [0.7, 0.722],
    ]);
    k.fill();
    lock([0.77, 0.625], [0.7, 0.62], [0.58, 0.7], 0.07, true);
    lock([0.77, 0.63], [0.72, 0.66], [0.66, 0.74], 0.05, false);
    // the ear, half under the hair
    k.lineWidth = 5;
    k.beginPath();
    k.arc(...Q(0.43, 0.47), HS * 0.045, -Math.PI * 0.5, Math.PI * 0.6);
    k.stroke();
    // the beard: long locks from the jaw and chin, flowing down and back on the wind
    for (let i = 0; i < 12; i++) {
      const u0 = 0.4 + (i / 11) * 0.36;
      const v0 = 0.7 + Math.sin((i / 11) * Math.PI) * 0.09;
      const len = 0.38 + Math.sin((i / 11) * Math.PI) * 0.32 + r() * 0.08;
      const e: [number, number] = [u0 - 0.2 - len * 0.35, v0 + len];
      const c: [number, number] = [u0 + 0.04 + 0.04 * Math.sin(i * 1.7), v0 + len * 0.5];
      lock([u0, v0], c, e, 0.13 + r() * 0.04);
    }
    // the cloud closes round his shoulders: a few billows over the beard's tips and the arm's root
    for (const [bu, bv, br] of [
      [0.28, 1.28, 0.16],
      [0.5, 1.33, 0.18],
      [0.74, 1.24, 0.15],
      [0.95, 1.12, 0.14],
    ] as [number, number, number][]) {
      k.save();
      k.globalCompositeOperation = 'destination-out';
      k.beginPath();
      k.arc(...Q(bu, bv), br * HS, 0, Math.PI * 2);
      k.fill();
      k.restore();
      k.lineWidth = 7;
      k.beginPath();
      k.arc(...Q(bu, bv), br * HS, Math.PI * 1.05, Math.PI * 1.95);
      k.stroke();
      for (let j = 1; j <= 2; j++) {
        k.lineWidth = 3 - j * 0.6;
        k.beginPath();
        k.arc(...Q(bu, bv - br * 0.1), br * HS * (1 - j * 0.18), Math.PI * 0.15, Math.PI * 0.85);
        k.stroke();
      }
    }
    // ---- the arm: out of the cloud below his cheek, raised, the bolt in his fist (an outlined tube)
    const ex = STORM.fist.u * W;
    const ey = STORM.fist.v * H;
    const arm: number[][] = [
      [fx + R * 1.25, fy + R * 1.45],
      [fx + R * 1.85, fy + R * 1.1],
      [fx + R * 2.45, fy + R * 0.6],
      [ex - 30, ey + 40],
    ];
    const tube = (pts: number[][], w0: number, w1: number) => {
      // a tapered tube as a filled polygon along the polyline
      const left: number[][] = [];
      const right: number[][] = [];
      for (let i = 0; i < pts.length; i++) {
        const a0 = pts[Math.max(0, i - 1)];
        const a1 = pts[Math.min(pts.length - 1, i + 1)];
        const dx = a1[0] - a0[0];
        const dy = a1[1] - a0[1];
        const l = Math.hypot(dx, dy) || 1;
        const w = (w0 + (w1 - w0) * (i / (pts.length - 1))) / 2;
        left.push([pts[i][0] - (dy / l) * w, pts[i][1] + (dx / l) * w]);
        right.push([pts[i][0] + (dy / l) * w, pts[i][1] - (dx / l) * w]);
      }
      k.beginPath();
      left.forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y)));
      right.reverse().forEach(([x, y]) => k.lineTo(x, y));
      k.closePath();
    };
    tube(arm, 104, 82);
    k.fill();
    k.save();
    k.globalCompositeOperation = 'destination-out';
    tube(arm, 88, 66);
    k.fill();
    k.restore();
    // muscle: hatching along the underside of the forearm, a bracelet at the wrist
    k.lineWidth = 3.4;
    for (let j = 1; j < 16; j++) {
      const u = j / 16;
      const seg0 = Math.min(2, Math.floor(u * 3));
      const f = u * 3 - seg0;
      const p0 = arm[seg0];
      const p1 = arm[seg0 + 1];
      const x = p0[0] + (p1[0] - p0[0]) * f;
      const y = p0[1] + (p1[1] - p0[1]) * f;
      const dx = p1[0] - p0[0];
      const dy = p1[1] - p0[1];
      const l = Math.hypot(dx, dy);
      const nx = -dy / l;
      const ny = dx / l;
      k.beginPath();
      k.moveTo(x + nx * 36, y + ny * 36);
      k.lineTo(x + nx * 14 + (dx / l) * 10, y + ny * 14 + (dy / l) * 10);
      k.stroke();
    }
    k.lineWidth = 6;
    k.beginPath();
    k.moveTo(ex - 70, ey + 40);
    k.lineTo(ex - 20, ey + 92);
    k.moveTo(ex - 58, ey + 26);
    k.lineTo(ex - 6, ey + 80);
    k.stroke();
    // the fist
    k.save();
    k.globalCompositeOperation = 'destination-out';
    k.beginPath();
    k.ellipse(ex, ey + 6, 52, 44, -0.6, 0, Math.PI * 2);
    k.fill();
    k.restore();
    k.lineWidth = 8;
    k.beginPath();
    k.ellipse(ex, ey + 6, 52, 44, -0.6, 0, Math.PI * 2);
    k.stroke();
    k.lineWidth = 4.5;
    for (let j = 0; j < 4; j++) {
      k.beginPath();
      k.arc(ex + 16 + j * 3, ey - 22 + j * 15, 13, -Math.PI * 0.55, Math.PI * 0.5);
      k.stroke();
    }
    // ---- the thunderbolt: a carved zig-zag gripped in the fist, pointing at the town
    const tx = STORM.town.u * W;
    const ty = STORM.town.v * H - 150;
    const ang = Math.atan2(ty - ey, tx - ex);
    const boltShape = [
      [-130, -16],
      [-30, -40],
      [-44, -6],
      [70, -30],
      [56, 4],
      [190, -6],
      [40, 30],
      [56, -2],
      [-60, 24],
      [-46, -10],
    ].map(([x, y]) => [x * 1.55, y * 1.7]);
    k.save();
    k.translate(ex, ey);
    k.rotate(ang);
    k.beginPath();
    boltShape.forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y)));
    k.closePath();
    k.save();
    k.globalCompositeOperation = 'destination-out';
    k.fill();
    k.restore();
    k.lineWidth = 7;
    k.stroke();
    // its inner gouges
    k.lineWidth = 2.5;
    k.beginPath();
    k.moveTo(-140, -24);
    k.lineTo(-56, -40);
    k.moveTo(16, -20);
    k.lineTo(93, -27);
    k.moveTo(140, 0);
    k.lineTo(232, -7);
    k.stroke();
    k.restore();
    // the fist re-drawn over the bolt (he grips it)
    k.save();
    k.globalCompositeOperation = 'destination-out';
    k.beginPath();
    k.ellipse(ex, ey + 6, 40, 32, -0.6, 0, Math.PI * 2);
    k.fill();
    k.restore();
    k.lineWidth = 6;
    k.beginPath();
    k.arc(ex + 4, ey + 2, 34, Math.PI * 0.9, Math.PI * 2.1);
    k.stroke();
    // the strike: a jagged white path from the bolt's tip to the spire, with forks
    const tip = [ex + Math.cos(ang) * 295, ey + Math.sin(ang) * 295];
    const strike: number[][] = [tip];
    const n = 14;
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      strike.push([tip[0] + (tx - tip[0]) * u + (i < n ? (r() - 0.5) * 70 : 0), tip[1] + (ty - 110 - tip[1]) * u + (i < n ? (r() - 0.5) * 30 : 0)]);
    }
    const carve = (pts: number[][], w: number) => {
      k.save();
      k.globalCompositeOperation = 'destination-out';
      k.lineWidth = w;
      k.beginPath();
      pts.forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y)));
      k.stroke();
      k.restore();
    };
    carve(strike, 16);
    for (let f = 0; f < 4; f++) {
      const p0 = strike[3 + f * 3];
      const fork = [p0];
      let [x, y] = p0;
      for (let j = 0; j < 5; j++) {
        x += (r() - 0.3) * 50;
        y += 30 + r() * 40;
        fork.push([x, y]);
      }
      carve(fork, 6);
    }
    // radiating lines round the fist (the god's glare)
    k.save();
    k.globalCompositeOperation = 'destination-out';
    k.lineWidth = 4;
    for (let j = 0; j < 14; j++) {
      const a = -Math.PI * 0.95 + j * 0.13;
      k.beginPath();
      k.moveTo(ex + Math.cos(a) * 90, ey + Math.sin(a) * 90);
      k.lineTo(ex + Math.cos(a) * 165, ey + Math.sin(a) * 165);
      k.stroke();
    }
    k.restore();

    // ---- the land on the right: a dark hill with gouged contours, the harbour town, the church struck
    const hill = (x: number) => HZ - 40 - Math.sin(Math.max(0, Math.min(1, (x - W * 0.6) / (W * 0.36))) * Math.PI) * 120;
    k.beginPath();
    k.moveTo(W * 0.6, HZ + 6);
    for (let x = W * 0.6; x <= W - IN; x += 16) k.lineTo(x, hill(x));
    k.lineTo(W - IN, H - IN);
    k.lineTo(W * 0.7, H - IN);
    k.quadraticCurveTo(W * 0.62, HZ + 160, W * 0.6, HZ + 6);
    k.closePath();
    k.fill();
    k.save();
    k.globalCompositeOperation = 'destination-out';
    k.lineWidth = 3;
    for (let j = 0; j < 24; j++) {
      const yo = 40 + j * 24;
      k.beginPath();
      let first = true;
      for (let x = W * 0.62 + j * 6; x <= W - IN - 10; x += 20) {
        const y = hill(x) + yo + Math.sin(x * 0.012 + j) * 5;
        if (first) k.moveTo(x, y);
        else k.lineTo(x, y);
        first = false;
      }
      k.stroke();
    }
    k.restore();
    // houses along the hill: white walls, black roofs and windows
    const house = (x: number, w: number, h: number) => {
      const y = hill(x) + 26;
      k.save();
      k.globalCompositeOperation = 'destination-out';
      k.fillRect(x - w / 2, y - h, w, h);
      k.restore();
      k.lineWidth = 5;
      k.strokeRect(x - w / 2, y - h, w, h);
      k.beginPath();
      k.moveTo(x - w / 2 - 10, y - h + 2);
      k.lineTo(x, y - h - 46);
      k.lineTo(x + w / 2 + 10, y - h + 2);
      k.closePath();
      k.fill();
      k.fillRect(x - w * 0.22, y - h * 0.62, w * 0.18, h * 0.28);
      k.fillRect(x + w * 0.06, y - h * 0.62, w * 0.18, h * 0.28);
    };
    [
      [0.655, 70, 70],
      [0.69, 84, 86],
      [0.727, 66, 62],
      [0.84, 80, 78],
      [0.875, 70, 92],
      [0.91, 76, 70],
    ].forEach(([u, w, h]) => house(u * W, w, h));
    // the church: a nave, and a tower with a spire; the bolt strikes the spire
    {
      const y0 = hill(tx) + 30;
      const knock = (x: number, y: number, w: number, h: number) => {
        k.save();
        k.globalCompositeOperation = 'destination-out';
        k.fillRect(x, y, w, h);
        k.restore();
        k.lineWidth = 6;
        k.strokeRect(x, y, w, h);
      };
      knock(tx + 10, y0 - 110, 150, 110);
      k.beginPath();
      k.moveTo(tx, y0 - 108);
      k.lineTo(tx + 85, y0 - 170);
      k.lineTo(tx + 170, y0 - 108);
      k.closePath();
      k.fill();
      const tw = 62;
      const ttop = ty;
      knock(tx - tw / 2, ttop, tw, y0 - ttop);
      // arched windows and a belfry slot
      for (const wy of [ttop + 40, ttop + 120]) {
        k.beginPath();
        k.moveTo(tx - 9, wy + 34);
        k.lineTo(tx - 9, wy + 10);
        k.arc(tx, wy + 10, 9, Math.PI, 0);
        k.lineTo(tx + 9, wy + 34);
        k.closePath();
        k.fill();
      }
      for (let j = 0; j < 3; j++) k.fillRect(tx + 40 + j * 38, y0 - 80, 14, 34);
      // the spire
      k.beginPath();
      k.moveTo(tx - tw / 2 - 8, ttop);
      k.lineTo(tx, ttop - 110);
      k.lineTo(tx + tw / 2 + 8, ttop);
      k.closePath();
      k.fill();
      // the strike's burst at the spire's tip
      k.lineWidth = 5;
      for (let j = 0; j < 12; j++) {
        const a = (j / 12) * Math.PI * 2;
        k.beginPath();
        k.moveTo(tx + Math.cos(a) * 28, ttop - 110 + Math.sin(a) * 28);
        k.lineTo(tx + Math.cos(a) * 64, ttop - 110 + Math.sin(a) * 64);
        k.stroke();
      }
    }
    // ---- the sea: an engraver's swell, wavy bands that thicken in the troughs, whitecaps curling
    for (let row = 0; ; row++) {
      const y = HZ + 22 + row * 20 + row * row * 0.9;
      if (y > H - IN - 6) break;
      const amp = 4 + row * 1.0;
      const wl = 70 + row * 9;
      const xEnd = W * 0.61 + (y - HZ) * 0.18;
      const top: number[][] = [];
      const bot: number[][] = [];
      for (let x = IN; x <= xEnd; x += 5) {
        const ph = ((x + row * 53) / wl) * Math.PI * 2;
        const yy = y + Math.sin(ph) * amp;
        const th = 1.6 + (row * 0.12 + 1.2) * (0.5 + 0.5 * Math.sin(ph + 1.3)) * 2.2;
        top.push([x, yy]);
        bot.push([x, yy + th]);
      }
      k.beginPath();
      top.forEach(([x, yy], i) => (i ? k.lineTo(x, yy) : k.moveTo(x, yy)));
      bot.reverse().forEach(([x, yy]) => k.lineTo(x, yy));
      k.closePath();
      k.fill();
      // whitecaps: a few curling hooks on the crests
      if (row % 2 === 1) {
        k.lineWidth = 2.6;
        for (let x = IN + ((row * 97) % wl); x < xEnd - 20; x += wl * 2.3) {
          const ph = ((x + row * 53) / wl) * Math.PI * 2;
          const cy = y + Math.sin(ph) * amp - amp * 0.6;
          k.beginPath();
          k.arc(x, cy, amp * 0.9 + 3, Math.PI * 1.1, Math.PI * 1.95);
          k.stroke();
        }
      }
    }
    // a small ship, heeled over
    const shx = W * 0.36;
    const shy = HZ + 130;
    k.save();
    k.translate(shx, shy);
    k.rotate(-0.22);
    k.beginPath();
    k.moveTo(-90, 0);
    k.lineTo(90, 0);
    k.lineTo(64, 34);
    k.lineTo(-70, 34);
    k.closePath();
    k.fill();
    k.lineWidth = 6;
    k.beginPath();
    k.moveTo(0, 0);
    k.lineTo(0, -170);
    k.stroke();
    k.lineWidth = 5;
    k.beginPath();
    k.moveTo(4, -160);
    k.quadraticCurveTo(70, -110, 6, -40);
    k.closePath();
    k.stroke();
    k.beginPath();
    k.moveTo(-4, -150);
    k.quadraticCurveTo(-60, -100, -4, -50);
    k.closePath();
    k.stroke();
    k.restore();
    // ---- the border: rules and a dogtooth band
    k.lineWidth = 10;
    k.strokeRect(36, 36, W - 72, H - 72);
    k.lineWidth = 7;
    k.strokeRect(IN - 6, IN - 6, W - (IN - 6) * 2, H - (IN - 6) * 2);
    const tooth = 26;
    for (const [x0, y0, x1, y1] of [
      [52, 50, W - 52, 50],
      [52, H - 50, W - 52, H - 50],
    ]) {
      for (let x = x0; x < x1 - tooth; x += tooth) {
        k.beginPath();
        k.moveTo(x, y0 - 12);
        k.lineTo(x + tooth / 2, y0 + 12);
        k.lineTo(x + tooth, y0 - 12);
        k.closePath();
        k.fill();
      }
      void y1;
    }
    for (const x0 of [50, W - 50]) {
      for (let y = 52; y < H - 52 - tooth; y += tooth) {
        k.beginPath();
        k.moveTo(x0 - 12, y);
        k.lineTo(x0 + 12, y + tooth / 2);
        k.lineTo(x0 - 12, y + tooth);
        k.closePath();
        k.fill();
      }
    }
    // ---- the banner: a ribbon with folded tails, the heading cut in old roman capitals
    const bx0 = W * 0.47;
    const bx1 = W * 0.93;
    const by = 150;
    const bh = 120;
    k.save();
    k.globalCompositeOperation = 'destination-out';
    k.beginPath();
    k.moveTo(bx0, by);
    k.quadraticCurveTo((bx0 + bx1) / 2, by - 30, bx1, by);
    k.lineTo(bx1, by + bh);
    k.quadraticCurveTo((bx0 + bx1) / 2, by + bh - 30, bx0, by + bh);
    k.closePath();
    k.fill();
    // tails
    for (const [x, s] of [
      [bx0, -1],
      [bx1, 1],
    ] as [number, number][]) {
      k.beginPath();
      k.moveTo(x, by + 30);
      k.lineTo(x + s * 90, by + 30);
      k.lineTo(x + s * 60, by + 30 + bh / 2);
      k.lineTo(x + s * 90, by + 30 + bh);
      k.lineTo(x, by + 30 + bh);
      k.closePath();
      k.fill();
    }
    k.restore();
    k.lineWidth = 6;
    k.beginPath();
    k.moveTo(bx0, by);
    k.quadraticCurveTo((bx0 + bx1) / 2, by - 30, bx1, by);
    k.lineTo(bx1, by + bh);
    k.quadraticCurveTo((bx0 + bx1) / 2, by + bh - 30, bx0, by + bh);
    k.closePath();
    k.stroke();
    for (const [x, s] of [
      [bx0, -1],
      [bx1, 1],
    ] as [number, number][]) {
      k.beginPath();
      k.moveTo(x, by + 30 + bh);
      k.lineTo(x + s * 90, by + 30 + bh);
      k.lineTo(x + s * 60, by + 30 + bh / 2);
      k.lineTo(x + s * 90, by + 30);
      k.lineTo(x, by + 30);
      k.stroke();
    }
    const hr = fitText(k, V2.storm.woodcut.head, { x: bx0 + 30, y: by - 6, w: bx1 - bx0 - 60, h: bh }, { id: 'sixteen/v2/woodcut-head', family: 'Fraunces', weight: 900, maxSize: 96, minSize: 40, upper: true, tracking: 0.06, maxLines: 1, padding: 8 });
    drawFitted(k, hr);
    // the sub line, small caps under the banner
    const sr = fitText(k, V2.storm.woodcut.sub, { x: bx0 - 40, y: by + bh + 40, w: bx1 - bx0 + 80, h: 56 }, { id: 'sixteen/v2/woodcut-sub', family: 'Fraunces', weight: 700, italic: true, maxSize: 46, minSize: 22, maxLines: 1, padding: 4 });
    // it sits on the black sky: carve it out (white letters)
    k.save();
    k.globalCompositeOperation = 'destination-out';
    drawFitted(k, sr);
    k.restore();
  });
}

function paintWoodcut(): HTMLCanvasElement {
  const r = rng(1859);
  const { cv, c } = canvas(PX.w, PX.h);
  paper(c, PX.w, PX.h, { base: WOOD_PAPER, seed: 13, fibres: 1400, age: 0.6, stains: 2, mottle: 1 });
  const key = woodKey(r);
  // the wood's grain shows in the solids: faint lighter streaks along the plank
  {
    const g = key.getContext('2d')!;
    g.save();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) {
      const y = r() * PX.h;
      g.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.12})`;
      g.lineWidth = 0.8 + r() * 2.2;
      g.beginPath();
      let x = -20;
      g.moveTo(x, y);
      while (x < PX.w + 20) {
        x += 60 + r() * 80;
        g.lineTo(x, y + Math.sin(x * 0.004 + i) * 14 + (r() - 0.5) * 3);
      }
      g.stroke();
    }
    g.restore();
  }
  printPlate(c, key, { color: WOOD_INK, voids: 0.7, wobble: 0.55, seed: 17 });
  return cv;
}

// ---------------------------------------------------------------- the weather chart
function paintChart(): HTMLCanvasElement {
  const W = PX.w;
  const H = PX.h;
  const C = V2.storm.chart;
  const r = rng(976);
  const { cv, c } = canvas(W, H);
  paper(c, W, H, { base: '#F3F4F0', seed: 29, fibres: 500, age: 0.15, mottle: 0.4 });
  const IN = 96;
  // land: the same coast as the woodcut's hill (right), a buff tint with a firm coastline
  const coast: number[][] = [];
  for (let i = 0; i <= 40; i++) {
    const v = i / 40;
    const y = IN + v * (H - IN * 2);
    const x = W * (0.6 + 0.07 * Math.sin(v * 5.2 + 0.6) + 0.03 * Math.sin(v * 13.1) - 0.05 * v);
    coast.push([x, y]);
  }
  c.fillStyle = '#E7E0CB';
  c.beginPath();
  coast.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.lineTo(W - IN, H - IN);
  c.lineTo(W - IN, IN);
  c.closePath();
  c.fill();
  c.strokeStyle = '#3A3A36';
  c.lineWidth = 3.5;
  c.beginPath();
  coast.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
  // graticule
  c.strokeStyle = 'rgba(60,110,190,0.28)';
  c.lineWidth = 1.5;
  for (let x = IN; x <= W - IN; x += 220) {
    c.beginPath();
    c.moveTo(x, IN);
    c.lineTo(x + 40, H - IN);
    c.stroke();
  }
  for (let y = IN; y <= H - IN; y += 200) {
    c.beginPath();
    c.moveTo(IN, y);
    c.quadraticCurveTo(W / 2, y - 40, W - IN, y);
    c.stroke();
  }
  // isobars round the low (irregular, stretched toward the town as the front drags them)
  const lx = STORM.low.u * W;
  const ly = STORM.low.v * H;
  c.strokeStyle = '#1C1C1A';
  c.lineWidth = 3.2;
  const labels: [number, number, string][] = [];
  C.isobars.forEach((lab, i) => {
    const R0 = 70 + i * 92 + i * i * 6;
    c.beginPath();
    for (let j = 0; j <= 160; j++) {
      const a = (j / 160) * Math.PI * 2;
      const stretch = 1 + 0.35 * Math.max(0, Math.cos(a - 0.6)) * (i / 7);
      const rr = R0 * stretch * (1 + 0.06 * Math.sin(a * 3 + i) + 0.03 * Math.sin(a * 7 + i * 2));
      const x = lx + Math.cos(a) * rr * 1.22;
      const y = ly + Math.sin(a) * rr * 0.86;
      if (j === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    const la = -2.2 + i * 0.05;
    // (the innermost ring's label sat under the big L; it has the low's own number below it)
    if (i > 0) labels.push([lx + Math.cos(la) * R0 * 1.22, ly + Math.sin(la) * R0 * 0.86, lab]);
  });
  // labels break their lines
  c.font = '500 30px "Martian Mono"';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const [x, y, lab] of labels) {
    if (x < IN + 40 || y < IN + 30 || x > W - IN - 40 || y > H - IN - 30) continue;
    const w = c.measureText(lab).width + 16;
    c.fillStyle = '#F3F4F0';
    c.fillRect(x - w / 2, y - 20, w, 40);
    c.fillStyle = '#1C1C1A';
    c.fillText(lab, x, y);
  }
  // the low centre
  c.fillStyle = '#C8281E';
  c.font = '900 150px "Inter Tight"';
  c.fillText(C.low, lx, ly - 18);
  c.fillStyle = '#1C1C1A';
  c.font = '700 44px "Martian Mono"';
  c.fillText(C.isobars[0], lx, ly + 70);
  c.fillRect(lx - 60, ly + 98, 120, 4);
  // a high far to the south-east
  c.fillStyle = '#1D4FC4';
  c.font = '900 120px "Inter Tight"';
  c.fillText(C.high, W * 0.9, H * 0.86);
  // fronts: the cold front runs down the god's arm and bolt to the town; the warm front east along the cloud's tail
  const tx = STORM.town.u * W;
  const ty = STORM.town.v * H;
  const cold: number[][] = [];
  for (let i = 0; i <= 30; i++) {
    const u = i / 30;
    const x = lx + 120 + (tx - lx - 120) * u;
    const y = ly + 20 + (ty - ly - 20) * u - Math.sin(u * Math.PI) * 120;
    cold.push([x, y]);
  }
  const warm: number[][] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    warm.push([lx + 120 + u * 980, ly + 20 - u * 210 + Math.sin(u * 4) * 30]);
  }
  const frontLine = (pts: number[][], col: string, kind: 'cold' | 'warm') => {
    c.strokeStyle = col;
    c.fillStyle = col;
    c.lineWidth = 7;
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
    for (let i = 2; i < pts.length - 1; i += 3) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const a = Math.atan2(y1 - y0, x1 - x0);
      const nx = Math.sin(a);
      const ny = -Math.cos(a);
      const mx = (x0 + x1) / 2;
      const my = (y0 + y1) / 2;
      c.beginPath();
      if (kind === 'cold') {
        c.moveTo(mx - Math.cos(a) * 22, my - Math.sin(a) * 22);
        c.lineTo(mx + nx * 34, my + ny * 34);
        c.lineTo(mx + Math.cos(a) * 22, my + Math.sin(a) * 22);
      } else {
        c.arc(mx, my, 22, a + Math.PI, a + Math.PI * 2);
      }
      c.closePath();
      c.fill();
    }
  };
  // the cold front's triangles point toward the warm side (right): flip its normal by reversing
  frontLine(cold.slice().reverse(), '#1D4FC4', 'cold');
  frontLine(warm, '#C8281E', 'warm');
  // lightning strikes: crosses along the cold front, thickest over the town
  c.strokeStyle = '#B4229C';
  c.lineWidth = 4;
  const cross = (x: number, y: number, s: number) => {
    c.beginPath();
    c.moveTo(x - s, y - s);
    c.lineTo(x + s, y + s);
    c.moveTo(x + s, y - s);
    c.lineTo(x - s, y + s);
    c.stroke();
  };
  for (let i = 0; i < 70; i++) {
    const u = 0.3 + r() * 0.75;
    const p = cold[Math.min(30, Math.floor(u * 30))];
    cross(p[0] + (r() - 0.5) * 120, p[1] + 40 + (r() - 0.5) * 110, 9);
  }
  for (let i = 0; i < 60; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.pow(r(), 0.6) * 120;
    cross(tx + Math.cos(a) * d * 1.3, ty + Math.sin(a) * d * 0.8, 10);
  }
  // wind barbs over the sea (where the woodcut's waves were)
  c.strokeStyle = '#1C1C1A';
  c.lineWidth = 3;
  for (let gx = IN + 140; gx < W * 0.56; gx += 190) {
    for (let gy = H * 0.66; gy < H - IN - 60; gy += 150) {
      // wind circulates anticlockwise round the low
      const a = Math.atan2(gy - ly, gx - lx) + Math.PI / 2 + 0.3;
      const L = 70;
      const x1 = gx + Math.cos(a) * L;
      const y1 = gy + Math.sin(a) * L;
      c.beginPath();
      c.moveTo(gx, gy);
      c.lineTo(x1, y1);
      const fe = 2 + ((gx + gy) % 3);
      for (let f = 0; f < fe; f++) {
        const fx = x1 - Math.cos(a) * f * 14;
        const fy = y1 - Math.sin(a) * f * 14;
        c.moveTo(fx, fy);
        c.lineTo(fx + Math.cos(a + 1.2) * 28, fy + Math.sin(a + 1.2) * 28);
      }
      c.stroke();
      c.beginPath();
      c.arc(gx, gy, 6, 0, Math.PI * 2);
      c.stroke();
    }
  }
  // title block (where the woodcut's banner was)
  const bx = W * 0.5;
  const by = 120;
  const bw = W * 0.4;
  const bh = 200;
  c.fillStyle = '#FFFFFF';
  c.fillRect(bx, by, bw, bh);
  c.strokeStyle = '#1C1C1A';
  c.lineWidth = 4;
  c.strokeRect(bx, by, bw, bh);
  c.beginPath();
  c.moveTo(bx, by + 120);
  c.lineTo(bx + bw, by + 120);
  c.stroke();
  c.fillStyle = '#1C1C1A';
  drawFitted(c, fitText(c, C.title, { x: bx + 20, y: by + 8, w: bw - 40, h: 108 }, { id: 'sixteen/v2/chart-title', family: 'Inter Tight', weight: 800, maxSize: 72, minSize: 30, upper: true, maxLines: 1, padding: 6, tracking: 0.02 }));
  drawFitted(c, fitText(c, C.sub, { x: bx + 20, y: by + 124, w: bw - 40, h: 70 }, { id: 'sixteen/v2/chart-sub', family: 'Martian Mono', weight: 500, maxSize: 38, minSize: 18, upper: false, maxLines: 1, padding: 6 }));
  // legend (bottom left)
  const gx = IN + 30;
  const gy = H - IN - 250;
  c.fillStyle = 'rgba(255,255,255,0.94)';
  c.fillRect(gx, gy, 720, 220);
  c.strokeRect(gx, gy, 720, 220);
  C.legend.forEach((lab, i) => {
    const yy = gy + 46 + i * 64;
    if (i === 0) frontLine([[gx + 30, yy], [gx + 75, yy], [gx + 120, yy], [gx + 165, yy], [gx + 210, yy]].reverse(), '#1D4FC4', 'cold');
    if (i === 1) frontLine([[gx + 30, yy], [gx + 75, yy], [gx + 120, yy], [gx + 165, yy], [gx + 210, yy]], '#C8281E', 'warm');
    if (i === 2) {
      c.strokeStyle = '#B4229C';
      c.lineWidth = 4;
      for (let j = 0; j < 4; j++) cross(gx + 50 + j * 44, yy, 10);
    }
    c.fillStyle = '#1C1C1A';
    drawFitted(c, fitText(c, lab, { x: gx + 240, y: yy - 28, w: 460, h: 56 }, { id: `sixteen/v2/chart-legend-${i}`, family: 'Martian Mono', weight: 500, maxSize: 30, minSize: 16, maxLines: 1, padding: 4, align: 'left', upper: true }));
  });
  // the chart's frame
  c.strokeStyle = '#1C1C1A';
  c.lineWidth = 6;
  c.strokeRect(IN - 10, IN - 10, W - (IN - 10) * 2, H - (IN - 10) * 2);
  return cv;
}

// ---------------------------------------------------------------- the table
function paintTable(): HTMLCanvasElement {
  const { cv, c } = canvas(1024, 1024);
  const r = rng(44);
  c.fillStyle = '#2A1D14';
  c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 420; i++) {
    const y = r() * 1024;
    c.strokeStyle = r() < 0.5 ? `rgba(10,6,3,${0.15 + r() * 0.3})` : `rgba(90,60,35,${0.08 + r() * 0.15})`;
    c.lineWidth = 0.6 + r() * 2.4;
    c.beginPath();
    c.moveTo(0, y);
    for (let x = 0; x <= 1024; x += 64) c.lineTo(x, y + Math.sin(x * 0.006 + i * 0.7) * 10);
    c.stroke();
  }
  return cv;
}

const SHEET_VERT = /* glsl */ `
  varying vec2 vUv; varying vec3 vW; varying vec3 vN;
  void main(){
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const SHEET_FRAG = /* glsl */ `
  uniform sampler2D uA, uB; uniform float uChange, uT; uniform vec2 uLow; uniform vec3 uLamp, uLampCol, uAmb, uEdge;
  uniform vec2 uTexel;
  varying vec2 vUv; varying vec3 vW; varying vec3 vN;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  void main(){
    vec3 a = texture2D(uA, vUv).rgb;
    vec3 b = texture2D(uB, vUv).rgb;
    // the change spreads from the low centre, its edge ragged
    vec2 d = (vUv - uLow) * vec2(1.5, 1.0);
    float r = length(d) + (vn(vUv * 9.0) - 0.5) * 0.12 + (vn(vUv * 40.0) - 0.5) * 0.03;
    float R = uChange * 1.9 - 0.05;
    float m = smoothstep(R + 0.02, R - 0.02, r);
    vec3 col = mix(a, b, m);
    // relief print deboss: the woodcut's inked areas sit a hair lower (raking light picks it up)
    float la = dot(texture2D(uA, vUv + vec2(uTexel.x, 0.0)).rgb, vec3(0.33)) - dot(texture2D(uA, vUv - vec2(uTexel.x, 0.0)).rgb, vec3(0.33));
    float lb = dot(texture2D(uA, vUv + vec2(0.0, uTexel.y)).rgb, vec3(0.33)) - dot(texture2D(uA, vUv - vec2(0.0, uTexel.y)).rgb, vec3(0.33));
    vec3 n = normalize(vN + (1.0 - m) * vec3(la, 0.0, -lb) * 0.6);
    vec3 L = uLamp - vW; float dist = length(L); L /= dist;
    float pool = smoothstep(0.95, 0.2, dist);
    float dif = max(dot(n, L), 0.0);
    vec3 lit = col * (uAmb + uLampCol * dif * pool);
    // the edge of the new language: a violet line of light with a hot core
    float e = exp(-pow((r - R) / 0.012, 2.0)) * step(0.001, uChange) * step(uChange, 0.999);
    lit += uEdge * e * 3.0 + vec3(1.0) * pow(e, 4.0) * 1.5;
    gl_FragColor = vec4(lit, 1.0);
  }`;

export class StormSheet {
  readonly group = new THREE.Group();
  readonly sheet: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  /** the lamp's position (local to the group), warm, low and raking from the upper left */
  readonly lamp = new THREE.Vector3(-0.36, 0.36, -0.34);

  constructor(envMap: THREE.Texture) {
    const a = tex(paintWoodcut());
    const b = tex(paintChart());
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uA: { value: a },
        uB: { value: b },
        uChange: { value: 0 },
        uT: { value: 0 },
        uLow: { value: new THREE.Vector2(STORM.low.u, 1 - STORM.low.v) },
        uLamp: { value: new THREE.Vector3() },
        uLampCol: { value: new THREE.Color(1.0, 0.86, 0.66).multiplyScalar(1.25) },
        uAmb: { value: new THREE.Color(0.035, 0.038, 0.05) },
        uEdge: { value: new THREE.Color(SH.violet).multiplyScalar(2.2) },
        uTexel: { value: new THREE.Vector2(1.5 / PX.w, 1.5 / PX.h) },
      },
      vertexShader: SHEET_VERT,
      fragmentShader: SHEET_FRAG,
    });
    // the sheet lies on the table (y up), long side along x; a slight cockle
    const g = new THREE.PlaneGeometry(SHEET.w, SHEET.h, 96, 64);
    g.rotateX(-Math.PI / 2);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, 0.0045 + 0.0016 * Math.sin(x * 9 + 1) * Math.sin(z * 11 + 2) + 0.004 * Math.pow(Math.max(0, x / (SHEET.w / 2) - 0.75), 2) * 4);
    }
    g.computeVertexNormals();
    this.sheet = new THREE.Mesh(g, this.mat);
    this.group.add(this.sheet);
    // the drafting table
    const tt = tex(paintTable());
    tt.wrapS = tt.wrapT = THREE.RepeatWrapping;
    tt.repeat.set(2, 2);
    const tm = new THREE.MeshStandardMaterial({ map: tt, roughness: 0.6, metalness: 0 });
    tm.envMap = envMap;
    tm.envMapIntensity = 0.03;
    const table = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), tm);
    table.rotation.x = -Math.PI / 2;
    this.group.add(table);
    // the lamp itself (for the table: a real light), matching the sheet's own lamp term
    const spot = new THREE.SpotLight(0xffd9a8, 6, 3, 0.75, 0.7, 1.5);
    spot.position.copy(this.lamp);
    spot.target.position.set(0.05, 0, 0.02);
    this.group.add(spot, spot.target);
  }

  /** world point on the sheet at canvas fractions (u right, v down) */
  point(u: number, v: number, out = new THREE.Vector3()) {
    out.set((u - 0.5) * SHEET.w, 0.002, (v - 0.5) * SHEET.h);
    return this.group.localToWorld(out);
  }

  update(o: { change: number; t: number }) {
    this.mat.uniforms.uChange.value = o.change;
    this.mat.uniforms.uT.value = o.t;
    this.group.updateWorldMatrix(true, false);
    this.mat.uniforms.uLamp.value.copy(this.lamp).applyMatrix4(this.group.matrixWorld);
  }
}
