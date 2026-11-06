import * as THREE from 'three';
import { SEA_C, seaR, type Watershed } from '../../../heroes/terrain.ts';
import { PRE } from '../copy.ts';
import { fitWidth } from '../../../kit/fit.ts';

/**
 * THE MAP: a big folded road map that unfolds toward the lens, takes a red
 * NOT REQUIRED stamp on "map", and is snatched away by the wind.
 *
 *  - 'map' (pre1): an engraved ROUTE MAP of this very land. Its contour lines
 *    are traced from the watershed's own heights, and its roads are the
 *    watershed's own rivers, so every road on the map visibly ends in the
 *    same sea (it is literally true, not drawn to look true).
 *  - 'roadmap' (pre2): AI ROADMAP · WHEN: TBD. Six lanes (the six routes)
 *    whose phases all arrow into one box: SUPERINTELLIGENCE.
 *
 * The sheet is a grid folded on the CPU every sub-frame: a four-panel
 * accordion, one half-fold across the middle, a flutter wave. Shaded as
 * bone paper lit by the key, with light glowing through it from behind and
 * the stamp composited in the shader (so it follows every fold).
 */

const PAPER = '#ECE4D1';
const INK = '#1B1712';
const SEPIA = 'rgba(92,64,34,';
const BLUE = '#1F3F99';
const ROAD = '#B2382A';

// map extent in world units (x across, z down the sheet)
const MX0 = -66;
const MX1 = 66;
const MZ0 = -58;
const MZ1 = 30;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function paperBase(c: CanvasRenderingContext2D, W: number, H: number, seed: number) {
  c.fillStyle = PAPER;
  c.fillRect(0, 0, W, H);
  const r = rng(seed);
  for (let i = 0; i < 9000; i++) {
    c.fillStyle = `${SEPIA}${0.012 + r() * 0.03})`;
    c.fillRect(r() * W, r() * H, 1 + r() * 4, 1);
  }
  const g = c.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `${SEPIA}0.18)`);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}

function creases(c: CanvasRenderingContext2D, W: number, H: number) {
  c.save();
  for (const u of [0.25, 0.5, 0.75]) {
    const g = c.createLinearGradient(u * W - 14, 0, u * W + 14, 0);
    g.addColorStop(0, `${SEPIA}0)`);
    g.addColorStop(0.5, `${SEPIA}0.2)`);
    g.addColorStop(1, `${SEPIA}0)`);
    c.fillStyle = g;
    c.fillRect(u * W - 14, 0, 28, H);
  }
  const g = c.createLinearGradient(0, H / 2 - 14, 0, H / 2 + 14);
  g.addColorStop(0, `${SEPIA}0)`);
  g.addColorStop(0.5, `${SEPIA}0.18)`);
  g.addColorStop(1, `${SEPIA}0)`);
  c.fillStyle = g;
  c.fillRect(0, H / 2 - 14, W, 28);
  c.restore();
}

function border(c: CanvasRenderingContext2D, W: number, H: number) {
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.strokeRect(30, 30, W - 60, H - 60);
  c.lineWidth = 1.5;
  c.strokeRect(46, 46, W - 92, H - 92);
  // graticule ticks with alternating bars (the neat line of an old survey sheet)
  for (let x = 46, k = 0; x < W - 46; x += 64, k++) {
    if (k % 2 === 0) {
      c.fillStyle = INK;
      c.fillRect(x, 30, 64, 16);
      c.fillRect(x, H - 46, 64, 16);
    }
  }
  for (let y = 46, k = 0; y < H - 46; y += 64, k++) {
    if (k % 2 === 0) {
      c.fillStyle = INK;
      c.fillRect(30, y, 16, 64);
      c.fillRect(W - 46, y, 16, 64);
    }
  }
}

function compass(c: CanvasRenderingContext2D, cx: number, cy: number, R: number) {
  c.save();
  c.translate(cx, cy);
  c.strokeStyle = INK;
  c.fillStyle = INK;
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(0, 0, R, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.arc(0, 0, R * 0.86, 0, Math.PI * 2);
  c.stroke();
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * Math.PI * 2;
    const l = k % 9 === 0 ? 0.8 : 0.9;
    c.beginPath();
    c.moveTo(Math.cos(a) * R * l, Math.sin(a) * R * l);
    c.lineTo(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86);
    c.stroke();
  }
  // 16-point star: long cardinal points half-filled, short intercardinals
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 - Math.PI / 2;
    const L = k % 4 === 0 ? R * 1.25 : k % 2 === 0 ? R * 0.78 : R * 0.5;
    const w = k % 4 === 0 ? R * 0.13 : R * 0.08;
    const ax = Math.cos(a);
    const ay = Math.sin(a);
    const px = -ay;
    const py = ax;
    c.beginPath();
    c.moveTo(ax * L, ay * L);
    c.lineTo(px * w, py * w);
    c.lineTo(0, 0);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(ax * L, ay * L);
    c.lineTo(-px * w, -py * w);
    c.lineTo(0, 0);
    c.closePath();
    c.stroke();
  }
  c.font = '700 34px "Fraunces"';
  c.textAlign = 'center';
  c.fillText(PRE.map.north, 0, -R * 1.32);
  c.restore();
}

function cartouche(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string, sub: string, sub2: string) {
  c.save();
  c.fillStyle = PAPER;
  c.fillRect(x, y, w, h);
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.strokeRect(x, y, w, h);
  c.lineWidth = 1.4;
  c.strokeRect(x + 10, y + 10, w - 20, h - 20);
  // corner flourishes
  for (const [px, py, sx, sy] of [
    [x + 10, y + 10, 1, 1],
    [x + w - 10, y + 10, -1, 1],
    [x + 10, y + h - 10, 1, -1],
    [x + w - 10, y + h - 10, -1, -1],
  ]) {
    c.beginPath();
    c.arc(px + sx * 18, py + sy * 18, 12, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = INK;
  c.textAlign = 'center';
  c.font = '900 118px "Big Shoulders Display"';
  c.fillText(title, x + w / 2, y + 128);
  c.font = 'italic 460 36px "Fraunces"';
  c.fillText(sub, x + w / 2, y + 176);
  c.font = '500 20px "Martian Mono"';
  c.fillText(sub2, x + w / 2, y + 214);
  c.restore();
}

/** marching-squares contour lines of the watershed's heights, in canvas space */
function contours(c: CanvasRenderingContext2D, ws: Watershed, toC: (x: number, z: number) => [number, number]) {
  const NX = 240;
  const NZ = Math.round((NX * (MZ1 - MZ0)) / (MX1 - MX0));
  const g = new Float32Array((NX + 1) * (NZ + 1));
  for (let j = 0; j <= NZ; j++)
    for (let i = 0; i <= NX; i++) g[j * (NX + 1) + i] = ws.height(MX0 + ((MX1 - MX0) * i) / NX, MZ0 + ((MZ1 - MZ0) * j) / NZ);
  const step = 1.1;
  const P = (i: number, j: number) => toC(MX0 + ((MX1 - MX0) * i) / NX, MZ0 + ((MZ1 - MZ0) * j) / NZ);
  for (let L = 1; L * step < ws.maxH; L++) {
    const lv = L * step;
    const index = L % 5 === 0;
    c.strokeStyle = index ? `${SEPIA}0.95)` : `${SEPIA}0.72)`;
    c.lineWidth = index ? 4.2 : 2.2;
    c.beginPath();
    for (let j = 0; j < NZ; j++)
      for (let i = 0; i < NX; i++) {
        const a = g[j * (NX + 1) + i] - lv;
        const b = g[j * (NX + 1) + i + 1] - lv;
        const d = g[(j + 1) * (NX + 1) + i] - lv;
        const e = g[(j + 1) * (NX + 1) + i + 1] - lv;
        const code = (a > 0 ? 1 : 0) | (b > 0 ? 2 : 0) | (e > 0 ? 4 : 0) | (d > 0 ? 8 : 0);
        if (code === 0 || code === 15) continue;
        const pts: [number, number][] = [];
        const lerpE = (p: number, q: number) => p / (p - q);
        if ((a > 0) !== (b > 0)) pts.push([i + lerpE(a, b), j]);
        if ((b > 0) !== (e > 0)) pts.push([i + 1, j + lerpE(b, e)]);
        if ((d > 0) !== (e > 0)) pts.push([i + lerpE(d, e), j + 1]);
        if ((a > 0) !== (d > 0)) pts.push([i, j + lerpE(a, d)]);
        for (let k = 0; k + 1 < pts.length; k += 2) {
          const [x0, y0] = P(pts[k][0], pts[k][1]);
          const [x1, y1] = P(pts[k + 1][0], pts[k + 1][1]);
          c.moveTo(x0, y0);
          c.lineTo(x1, y1);
        }
      }
    c.stroke();
  }
}

/** highway shields closer than this to the map's edge (px) are left off */
const SHIELD_EDGE = 44;

function drawMap(c: CanvasRenderingContext2D, W: number, H: number, ws: Watershed | null) {
  paperBase(c, W, H, 7);
  const pad = 70;
  const sx = (W - pad * 2) / (MX1 - MX0);
  const sz = (H - pad * 2) / (MZ1 - MZ0);
  const toC = (x: number, z: number): [number, number] => [pad + (x - MX0) * sx, pad + (z - MZ0) * sz];
  c.save();
  c.beginPath();
  c.rect(pad, pad, W - pad * 2, H - pad * 2);
  c.clip();
  if (ws) contours(c, ws, toC);
  // the sea: filled, engraved with water lines, outlined twice (a coastal shading band)
  const seaPath = new Path2D();
  for (let k = 0; k <= 180; k++) {
    const th = (k / 180) * Math.PI * 2;
    const r = seaR(th) - 0.4;
    const [x, y] = toC(SEA_C.x + Math.cos(th) * r, SEA_C.z + Math.sin(th) * r);
    if (k === 0) seaPath.moveTo(x, y);
    else seaPath.lineTo(x, y);
  }
  seaPath.closePath();
  c.fillStyle = 'rgba(70,110,190,0.28)';
  c.fill(seaPath);
  c.save();
  c.clip(seaPath);
  c.strokeStyle = 'rgba(31,63,153,0.45)';
  c.lineWidth = 1.2;
  for (let y = 0; y < H; y += 9) {
    c.beginPath();
    for (let x = 0; x < W; x += 16) c.lineTo(x, y + 2.5 * Math.sin(x * 0.02 + y * 0.1));
    c.stroke();
  }
  c.restore();
  c.strokeStyle = BLUE;
  c.lineWidth = 3;
  c.stroke(seaPath);
  // roads: the watershed's own rivers, every one of which ends in the sea
  if (ws) {
    const lines = ws.rivers.filter((l) => l.p.length > 8);
    const draw = (l: (typeof lines)[number], width: number, color: string, dash: number[] = []) => {
      c.setLineDash(dash);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.beginPath();
      for (let q = 0; q < l.p.length / 2; q++) {
        const [x, y] = toC(l.p[q * 2], l.p[q * 2 + 1]);
        if (q === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
      c.setLineDash([]);
    };
    const wMax = (l: (typeof lines)[number]) => Math.max(...l.w);
    // tracks (dashed), roads (solid), highways (red with a cased edge), drawn small to large
    const sorted = [...lines].sort((a, b) => wMax(a) - wMax(b));
    for (const l of sorted) {
      const w = wMax(l);
      if (w < 1.1) draw(l, 3.2, INK, [12, 9]);
      else if (w < 2.0) draw(l, 5.5, INK);
      else {
        draw(l, 15, INK);
        draw(l, 9, ROAD);
      }
    }
    // shields on the highways
    let n = 0;
    for (const l of sorted.slice(-9)) {
      const q = Math.floor(l.p.length / 2 / 3);
      const [x, y] = toC(l.p[q * 2], l.p[q * 2 + 1]);
      // a shield cut by the map's edge reads as a mistake: only whole ones
      if (x < SHIELD_EDGE || y < SHIELD_EDGE || x > W - SHIELD_EDGE || y > H - SHIELD_EDGE) continue;
      c.fillStyle = PAPER;
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x - 20, y - 16);
      c.lineTo(x + 20, y - 16);
      c.lineTo(x + 20, y + 4);
      c.quadraticCurveTo(x, y + 22, x - 20, y + 4);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = INK;
      c.font = '700 20px "Martian Mono"';
      c.textAlign = 'center';
      c.fillText(String(PRE.map.shields[n++ % PRE.map.shields.length]), x, y + 1);
    }
    // towns along the way (every one of them on a road to the same place)
    const names = PRE.map.towns;
    let k = 0;
    for (const l of sorted.slice(-40).filter((_, i) => i % 5 === 0)) {
      const q = Math.floor((l.p.length / 2) * 0.55);
      const [x, y] = toC(l.p[q * 2], l.p[q * 2 + 1]);
      if (x < pad + 40 || x > W - pad - 200 || y < pad + 30 || y > H - pad - 30) continue;
      c.fillStyle = INK;
      c.beginPath();
      c.arc(x, y, 9, 0, Math.PI * 2);
      c.fill();
      c.font = 'italic 600 34px "Fraunces"';
      // right of its dot, or left of it if the name would run into the sea (DETOUR did)
      const name = names[k++ % names.length];
      const nw = c.measureText(name).width;
      const wet = [0, 0.25, 0.5, 0.75, 1].some((u) => c.isPointInPath(seaPath, x + 14 + nw * u, y - 24));
      c.textAlign = wet ? 'right' : 'left';
      c.fillText(name, wet ? x - 14 : x + 14, y - 12);
    }
  }
  c.fillStyle = BLUE;
  c.font = 'italic 700 78px "Fraunces"';
  c.textAlign = 'center';
  const [sxC, syC] = toC(SEA_C.x, SEA_C.z - 1);
  c.fillText(PRE.map.sea, sxC, syC);
  c.font = 'italic 600 34px "Fraunces"';
  c.fillText(PRE.map.seaSub, sxC, syC + 46);
  c.restore();
  border(c, W, H);
  cartouche(c, pad + 30, pad + 30, 640, 250, PRE.map.title, PRE.map.sub, PRE.map.sub2);
  compass(c, W - pad - 120, H - pad - 140, 80);
  // legend and scale bar
  c.save();
  c.fillStyle = PAPER;
  c.fillRect(pad + 30, H - pad - 170, 420, 140);
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.strokeRect(pad + 30, H - pad - 170, 420, 140);
  c.font = '500 22px "Martian Mono"';
  c.fillStyle = INK;
  const items: [string, number, string, number[]][] = [
    [PRE.map.legend.highway, 6, ROAD, []],
    [PRE.map.legend.road, 3, INK, []],
    [PRE.map.legend.track, 1.6, INK, [7, 6]],
  ];
  items.forEach(([s, w, col, dash], i) => {
    const yy = H - pad - 138 + i * 36;
    c.setLineDash(dash);
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(pad + 50, yy);
    c.lineTo(pad + 130, yy);
    c.stroke();
    c.setLineDash([]);
    c.fillText(s, pad + 150, yy + 6);
  });
  c.fillText(PRE.map.legend.all, pad + 150, H - pad - 138 + 3 * 36 - 4);
  c.restore();
  creases(c, W, H);
}

function drawRoadmap(c: CanvasRenderingContext2D, W: number, H: number) {
  paperBase(c, W, H, 23);
  border(c, W, H);
  c.fillStyle = INK;
  c.textAlign = 'left';
  c.font = '900 210px "Big Shoulders Display"';
  c.fillText(PRE.roadmap.title, 110, 270);
  c.font = '700 44px "Martian Mono"';
  c.fillText(PRE.roadmap.sub, 118, 336);
  c.fillRect(110, 362, W - 220, 8);
  const lanes = PRE.routes;
  const bw = 560;
  const bx = W - bw - 110;
  const top = 420;
  const by = top + 20;
  const bh = H - by - 130;
  const rowH = (H - top - 120) / lanes.length;
  lanes.forEach((s, i) => {
    const y = top + i * rowH + rowH * 0.5;
    c.lineWidth = 5;
    c.strokeStyle = INK;
    c.fillStyle = PAPER;
    c.fillRect(110, y - 46, 640, 92);
    c.strokeRect(110, y - 46, 640, 92);
    c.fillStyle = INK;
    c.font = '700 42px "Martian Mono"';
    c.fillText(s, 136, y + 15);
    // every lane arrows into the same box
    const ty = by + bh * (0.14 + 0.72 * (i / (lanes.length - 1)));
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(752, y);
    c.bezierCurveTo(1150, y, bx - 330, ty, bx - 26, ty);
    c.stroke();
    c.beginPath();
    c.moveTo(bx - 6, ty);
    c.lineTo(bx - 50, ty - 22);
    c.lineTo(bx - 50, ty + 22);
    c.closePath();
    c.fill();
    // a date on each lane, all of them the same shrug
    c.font = '500 34px "Martian Mono"';
    c.fillStyle = 'rgba(27,23,18,0.75)';
    c.fillText(PRE.roadmap.date, 800, y - 18);
    c.fillStyle = INK;
  });
  c.lineWidth = 12;
  c.strokeRect(bx, by, bw, bh);
  c.lineWidth = 3;
  c.strokeRect(bx + 18, by + 18, bw - 36, bh - 36);
  c.textAlign = 'center';
  // the words shrink to fit inside the inner rule with 24 px to spare each side (the longer word sets both lines' size)
  const inner = bw - 36 - 48;
  const longer = PRE.roadmap.box.reduce((a, w) => (w.length > a.length ? w : a), '');
  fitWidth(c, longer, inner, { id: 'easy/pre/roadmap-box', family: 'Big Shoulders Display', weight: 900, maxSize: 106 });
  c.fillText(PRE.roadmap.box[0], bx + bw / 2, by + bh / 2 - 30);
  c.fillText(PRE.roadmap.box[1], bx + bw / 2, by + bh / 2 + 80);
  fitWidth(c, PRE.roadmap.eta, inner, { id: 'easy/pre/roadmap-eta', family: 'Martian Mono', weight: 700, maxSize: 38 });
  c.fillText(PRE.roadmap.eta, bx + bw / 2, by + bh / 2 + 170);
  // a margin scrawl in blue pencil
  c.save();
  c.translate(bx - 60, by + 30);
  c.rotate(-0.06);
  c.fillStyle = BLUE;
  c.font = 'italic 600 70px "Fraunces"';
  c.textAlign = 'right';
  c.fillText(PRE.roadmap.scrawl, 0, 0);
  c.restore();
  creases(c, W, H);
}

export function paperTexture(kind: 'map' | 'roadmap', ws: Watershed | null = null) {
  const W = 2400;
  const H = 1600;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  if (kind === 'map') drawMap(c, W, H, ws);
  else drawRoadmap(c, W, H);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** the mark on the paper: how far the print under it pales (`pale`), how much the ink covers (`cover`, over its worn alpha) and how dark it is (`dark`, of the stamp's red) */
const MAP_STAMP_INK = { pale: 0.62, cover: 1.5, dark: 0.82 };

/** the rubber stamp: worn red ink, transparent */
export function stampTexture(text = PRE.mapStamp) {
  const W = 1400;
  const H = 360;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.clearRect(0, 0, W, H);
  c.strokeStyle = '#C3301F';
  c.fillStyle = '#C3301F';
  c.lineWidth = 18;
  c.strokeRect(24, 24, W - 48, H - 48);
  c.lineWidth = 6;
  c.strokeRect(52, 52, W - 104, H - 104);
  c.font = '900 210px "Big Shoulders Display"';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, W / 2, H / 2 + 8);
  c.globalCompositeOperation = 'destination-out';
  const r = rng(5);
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = `rgba(0,0,0,${0.25 + 0.75 * r()})`;
    c.fillRect(r() * W, r() * H, 1 + r() * 6, 1 + r() * 3);
  }
  // a dry edge: ink thinner on one side
  const g = c.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.35)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export interface PaperPose {
  /** 0 flat .. 1 accordion fully closed */
  fold: number;
  /** the half fold across the middle, radians (0 flat, ~3 closed) */
  half: number;
  flutter: number;
  time: number;
}

export class FoldPaper {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  private geo: THREE.PlaneGeometry;
  constructor(tex: THREE.Texture, readonly w = 1.0, readonly h = 0.667, readonly nx = 96, readonly ny = 64, stamp: THREE.Texture | null = null) {
    this.geo = new THREE.PlaneGeometry(w, h, nx, ny);
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        tMap: { value: tex },
        tStamp: { value: stamp },
        uStamp: { value: 0 },
        uStampXf: { value: new THREE.Vector4(0.6, 0.5, 0.46, -0.2) },
        uKey: { value: new THREE.Vector3(-0.6, 0.6, 0.5).normalize() },
        uKeyCol: { value: new THREE.Color(1.0, 0.96, 0.9) },
        uKeyI: { value: 1.2 },
        uAmb: { value: new THREE.Color(0.06, 0.07, 0.09) },
        uBack: { value: 0.6 },
        uFade: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap, tStamp; uniform vec3 uKey, uKeyCol, uAmb; uniform float uKeyI, uBack, uFade, uStamp;
        uniform vec4 uStampXf; // centre uv, width (uv), rotation
        varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        void main(){
          vec3 n = normalize(vN);
          vec3 v = normalize(cameraPosition - vW);
          bool front = gl_FrontFacing;
          if(!front) n = -n;
          vec3 ink = texture2D(tMap, vUv).rgb;
          // the stamp, in the paper's own uv (it follows every fold)
          if(uStamp > 0.001){
            vec2 d = vUv - uStampXf.xy;
            d.x *= 1.5;
            float c = cos(uStampXf.w), s = sin(uStampXf.w);
            d = mat2(c, -s, s, c) * d;
            vec2 su = d / vec2(uStampXf.z, uStampXf.z * 360.0 / 1400.0) + 0.5;
            if(su.x > 0.0 && su.x < 1.0 && su.y > 0.0 && su.y < 1.0){
              vec4 st = texture2D(tStamp, su);
              // the map's red roads pale under the mark, and the ink covers them: the words read on a sheet of red lines (MAP_STAMP_INK)
              ink = mix(ink, mix(ink, vec3(0.86, 0.82, 0.72), ${MAP_STAMP_INK.pale.toFixed(2)}), uStamp);
              ink = mix(ink, st.rgb * ${MAP_STAMP_INK.dark.toFixed(2)}, clamp(st.a * ${MAP_STAMP_INK.cover.toFixed(2)}, 0.0, 1.0) * uStamp);
            }
          }
          vec3 through = mix(vec3(1.0), ink, 0.22);
          vec3 alb = front ? ink : vec3(0.91, 0.88, 0.8) * through;
          float ndl = dot(n, uKey);
          float dif = max(ndl, 0.0);
          float trans = max(-ndl, 0.0) * uBack;
          vec3 col = alb * (uAmb + uKeyCol * (0.25 + 0.75 * dif) * uKeyI);
          col += vec3(0.9, 0.86, 0.78) * through * trans * 0.4;
          // a soft sheen at grazing angles
          col += vec3(0.25, 0.27, 0.3) * pow(max(1.0 - abs(dot(n, v)), 0.0), 4.0) * 0.3;
          gl_FragColor = vec4(col * uFade, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
  }

  /** fold the sheet (local space: x across, y up the sheet, z its normal) */
  pose(p: PaperPose) {
    const { w, h, nx, ny } = this;
    const pos = this.geo.getAttribute('position') as THREE.BufferAttribute;
    const th = Math.min(1, p.fold) * 1.5;
    const colX = new Float32Array(nx + 1);
    const colZ = new Float32Array(nx + 1);
    let X = 0;
    let Z = 0;
    const dx = w / nx;
    for (let i = 0; i <= nx; i++) {
      colX[i] = X;
      colZ[i] = Z;
      const u = (i + 0.5) / nx;
      const panel = Math.min(3, Math.floor(u * 4));
      const fr = u * 4 - panel;
      const sgn = panel % 2 ? -1 : 1;
      let a = sgn * th;
      if (fr < 0.06 && panel > 0) a = THREE.MathUtils.lerp(-sgn * th, sgn * th, 0.5 + fr / 0.12);
      if (fr > 0.94 && panel < 3) a = THREE.MathUtils.lerp(sgn * th, -sgn * th, (fr - 0.94) / 0.12);
      X += Math.cos(a) * dx;
      Z += Math.sin(a) * dx;
    }
    const cxm = colX[nx] / 2;
    const czm = (colZ[0] + colZ[nx]) / 2;
    for (let j = 0; j <= ny; j++) {
      const v = j / ny;
      const y = (0.5 - v) * h;
      for (let i = 0; i <= nx; i++) {
        const k = j * (nx + 1) + i;
        const u = i / nx;
        let px = colX[i] - cxm;
        let pz = colZ[i] - czm;
        let py = y;
        // half fold: the top half swings over toward +z about the middle crease
        if (y > 0) {
          const a = p.half * Math.min(1, y / (h * 0.04));
          py = Math.cos(a) * y;
          pz += Math.sin(a) * y;
        }
        const edge = Math.pow(Math.abs(u - 0.5) * 2, 1.5) * 0.7 + Math.abs(y / h) * 0.6;
        pz += p.flutter * edge * Math.sin(u * 7.0 + p.time * 11.0) * Math.cos(v * 4.0 - p.time * 7.0) * 0.03;
        px += p.flutter * edge * Math.sin(v * 5.0 + p.time * 9.0) * 0.006;
        pos.setXYZ(k, px, py, pz);
      }
    }
    pos.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}
