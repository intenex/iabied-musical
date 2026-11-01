import * as THREE from 'three';
import type { BlockFont } from '../../../heroes/blocktype.ts';
import { PAL, cutSheet, rectPts, discPts, paperType, paperMats } from './v3-paper.ts';
import { BRIDGE } from '../copy.ts';

/**
 * BRIDGE, shots 5–6: WHERE THE ADVERT LIES (sweep 7 pass 6). The advert is the right-hand page of an open 1960s
 * magazine on a reading table under a warm lamp: the facing page is the magazine's chess column (two printed columns
 * and a diagram: the boards of shots 1–4 end up in print), the page block fans out under both pages with the red
 * cover at the bottom, the gutter darkens where the pages dive into the fold, and the reader's coffee stands on its
 * saucer at the table's right (landscape; in portrait the read-along has that space). Everything is cut paper like
 * the rest of the bridge: the table is walnut paper with cut-paper grain.
 *
 * Coordinates are the advert group's (`bridge-advert.ts` PAGE_AT): the advert page spans x -PAGE_W/2..PAGE_W/2,
 * y 0..PAGE_H, its front at z = 0; the gutter is at x = -PAGE_W/2; the table's top is at z = DESK.top; +z is up out of
 * the table, toward the camera. Words: copy.ts BRIDGE.ad.facing.
 */

// ---------------------------------------------------------------- tuning
/** the reading table and its lamp (the lamp is the advert's key light, `AdSet.key`) */
export const DESK = {
  /** the table top's surface (z) and its size */
  top: -0.05,
  w: 14,
  h: 9,
  wood: '#5E3C22',
  /** cut-paper grain: bands that follow one gentle flow so they never cross */
  grain: ['#50321C', '#694429', '#56361F', '#704A2C'],
  grainBands: 64,
  /** the reading lamp: above the table, up and left of the magazine; a wide soft pool that falls off to the right */
  lamp: new THREE.Vector3(-2.3, 4.4, 5.2),
  lampAim: new THREE.Vector3(0.2, 1.35, 0),
  lampColor: 0xffe4bf,
  lampIntensity: 26,
  lampAngle: 0.8,
  lampPenumbra: 0.9,
  /** the cup and saucer (landscape only; x, y of the cup's centre) */
  cup: new THREE.Vector2(3.45, 0.14),
};

/** the magazine: its page block fans out a little under both top pages, the red cover lowest */
export const MAG = {
  /** how far each sheet under a top page reaches past the one above it (x outward, y down) */
  fanX: 0.011,
  fanY: 0.008,
  sheets: ['#E6DABD', '#D9CBAA'],
  cover: '#A3281C',
  /** the gutter's shading: how far from the fold it reaches and how dark it gets there */
  gutter: 0.3,
  gutterDark: 0.5,
  /** canvas pixels per world unit for the printed pages */
  px: 640,
};

/** the reader's teacup: rim and foot radius, height, how far the coffee sits below the rim, its colour, the handle's angle */
export const CUP = { r: 0.26, foot: 0.17, h: 0.19, below: 0.03, coffee: '#57321C', handleAt: -0.95 };

const V = (x: number, y: number) => new THREE.Vector2(x, y);

function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const canvasTex = (cv: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

// ---------------------------------------------------------------- printing
const INK = '#2A2420';

/**
 * Justified body text as a printer's greeking: word-long bars on 11-pt leading, paragraphs with an indent and a ragged
 * last line (no legible words: it is texture at this size; every legible word is cut type from copy.ts).
 */
function columnText(c: CanvasRenderingContext2D, r: () => number, x: number, y: number, w: number, y1: number, px: number) {
  const lead = 0.044 * px;
  const bar = 0.017 * px;
  const gap = 0.012 * px;
  let para = 3 + Math.floor(r() * 7);
  let first = false;
  for (let yy = y; yy + bar <= y1; yy += lead) {
    const last = para === 0;
    const x0 = x + (first ? 0.045 * px : 0);
    const x1 = last ? x + w * (0.25 + 0.6 * r()) : x + w;
    const words: number[] = [];
    let cx = x0;
    for (;;) {
      const L = (0.025 + Math.pow(r(), 1.6) * 0.1) * px;
      if (cx + L > x1 && words.length) break;
      words.push(L);
      cx += L + gap;
    }
    // justify every line but a paragraph's last
    const sum = words.reduce((a, b) => a + b, 0);
    const g = last || words.length < 2 ? gap : (x1 - x0 - sum) / (words.length - 1);
    let wx = x0;
    for (const L of words) {
      c.globalAlpha = 0.62 + r() * 0.22;
      c.fillRect(wx, yy, Math.min(L, x1 - wx), bar);
      wx += L + g;
    }
    first = last;
    if (last) {
      para = 3 + Math.floor(r() * 8);
      yy += lead * 0.45;
    } else para--;
  }
  c.globalAlpha = 1;
}

/** a printed chess diagram: hatched dark squares (the old newspaper way), outlined white men and solid black ones */
function diagram(c: CanvasRenderingContext2D, x: number, y: number, S: number) {
  const q = S / 8;
  c.save();
  // the dark squares, engraved with diagonal hatching
  for (let f = 0; f < 8; f++)
    for (let k = 0; k < 8; k++) {
      if ((f + k) % 2 === 0) continue;
      c.save();
      c.beginPath();
      c.rect(x + f * q, y + k * q, q, q);
      c.clip();
      c.strokeStyle = INK;
      c.lineWidth = q * 0.07;
      for (let d = -q; d < q * 2; d += q * 0.2) {
        c.beginPath();
        c.moveTo(x + f * q + d, y + k * q + q);
        c.lineTo(x + f * q + d + q, y + k * q);
        c.stroke();
      }
      c.restore();
    }
  c.strokeStyle = INK;
  c.lineWidth = q * 0.09;
  c.strokeRect(x, y, S, S);
  c.lineWidth = q * 0.035;
  c.strokeRect(x - q * 0.12, y - q * 0.12, S + q * 0.24, S + q * 0.24);
  // a quiet middle game: White to play (files a–h = 0–7, ranks 8–1 = rows 0–7)
  const men: [string, boolean, number, number][] = [
    ['k', false, 6, 0], ['r', false, 4, 0], ['q', false, 3, 1], ['p', false, 5, 1], ['p', false, 6, 1], ['p', false, 7, 1], ['n', false, 2, 2], ['p', false, 3, 3],
    ['k', true, 6, 7], ['r', true, 4, 7], ['q', true, 3, 4], ['b', true, 2, 4], ['p', true, 5, 6], ['p', true, 6, 6], ['p', true, 7, 6], ['n', true, 5, 5],
  ];
  for (const [kind, white, f, k] of men) man(c, kind, white, x + f * q, y + k * q, q);
  c.restore();
}

/** one man in a unit square (paths in 0..1), white = paper with an ink outline, black = solid ink */
function man(c: CanvasRenderingContext2D, kind: string, white: boolean, x: number, y: number, q: number) {
  const P = (pts: number[][]) => {
    c.beginPath();
    pts.forEach(([u, v], i) => (i ? c.lineTo(x + u * q, y + v * q) : c.moveTo(x + u * q, y + v * q)));
    c.closePath();
  };
  const base = [[0.2, 0.86], [0.8, 0.86], [0.8, 0.78], [0.2, 0.78]];
  const shapes: number[][][] = [base];
  if (kind === 'p') shapes.push([[0.32, 0.78], [0.68, 0.78], [0.58, 0.48], [0.42, 0.48]]);
  if (kind === 'r') shapes.push([[0.3, 0.78], [0.7, 0.78], [0.66, 0.36], [0.74, 0.34], [0.74, 0.18], [0.64, 0.18], [0.64, 0.25], [0.55, 0.25], [0.55, 0.18], [0.45, 0.18], [0.45, 0.25], [0.36, 0.25], [0.36, 0.18], [0.26, 0.18], [0.26, 0.34], [0.34, 0.36]]);
  if (kind === 'n') shapes.push([[0.28, 0.78], [0.76, 0.78], [0.72, 0.45], [0.62, 0.2], [0.48, 0.12], [0.44, 0.2], [0.24, 0.36], [0.26, 0.46], [0.42, 0.42], [0.3, 0.62]]);
  if (kind === 'b') shapes.push([[0.34, 0.78], [0.66, 0.78], [0.58, 0.56], [0.66, 0.4], [0.5, 0.17], [0.34, 0.4], [0.42, 0.56]]);
  if (kind === 'q') shapes.push([[0.28, 0.78], [0.72, 0.78], [0.8, 0.26], [0.65, 0.48], [0.58, 0.2], [0.5, 0.46], [0.42, 0.2], [0.35, 0.48], [0.2, 0.26]]);
  if (kind === 'k') shapes.push([[0.28, 0.78], [0.72, 0.78], [0.76, 0.42], [0.55, 0.36], [0.55, 0.28], [0.64, 0.28], [0.64, 0.2], [0.55, 0.2], [0.55, 0.1], [0.45, 0.1], [0.45, 0.2], [0.36, 0.2], [0.36, 0.28], [0.45, 0.28], [0.45, 0.36], [0.24, 0.42]]);
  for (const s of shapes) {
    P(s);
    c.fillStyle = white ? '#EBDFC4' : INK;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = q * 0.06;
    c.stroke();
  }
  if (kind === 'p') {
    c.beginPath();
    c.arc(x + 0.5 * q, y + 0.36 * q, 0.13 * q, 0, Math.PI * 2);
    c.fillStyle = white ? '#EBDFC4' : INK;
    c.fill();
    c.stroke();
  }
}

/** the facing page (left of the gutter): the chess column, two columns of print with the diagram atop the inner one */
function facingPrint(pw: number, ph: number) {
  const px = MAG.px;
  const cv = document.createElement('canvas');
  cv.width = Math.round(pw * px);
  cv.height = Math.round(ph * px);
  const c = cv.getContext('2d')!;
  const r = rng(4417);
  c.fillStyle = INK;
  const outer = 0.17 * px;
  const inner = 0.15 * px;
  const colGap = 0.1 * px;
  const colW = (cv.width - outer - inner - colGap) / 2;
  const top = 0.2 * px;
  const bottom = cv.height - 0.2 * px;
  // the running rule
  c.fillRect(outer, top - 0.06 * px, cv.width - outer - inner, 0.006 * px);
  // the outer column: the column's text from the top
  columnText(c, r, outer, top + 0.02 * px, colW, bottom, px);
  // the inner column: kicker space (the cut-paper CHESS is laid over it), the diagram, its caption, more text
  const x2 = outer + colW + colGap;
  const S = 0.84 * px;
  const dy = top + 0.2 * px;
  diagram(c, x2 + (colW - S) / 2, dy, S);
  // the caption: one short italic-weight line, centred
  c.globalAlpha = 0.75;
  const capW = colW * 0.55;
  c.fillRect(x2 + (colW - capW) / 2, dy + S + 0.07 * px, capW, 0.015 * px);
  c.globalAlpha = 1;
  columnText(c, r, x2, dy + S + 0.17 * px, colW, bottom, px);
  return canvasTex(cv);
}

/** the page under the advert (seen for a moment while the advert turns down over it): an article with a picture block */
function underPrint(pw: number, ph: number) {
  const px = MAG.px;
  const cv = document.createElement('canvas');
  cv.width = Math.round(pw * px);
  cv.height = Math.round(ph * px);
  const c = cv.getContext('2d')!;
  const r = rng(5113);
  c.fillStyle = INK;
  const inner = 0.15 * px;
  const outer = 0.17 * px;
  const colGap = 0.1 * px;
  const colW = (cv.width - outer - inner - colGap) / 2;
  const top = 0.2 * px;
  // a picture block across both columns: an engraved dusk (hatching thickening downwards)
  const bw = cv.width - outer - inner;
  const bh = 1.0 * px;
  c.save();
  c.beginPath();
  c.rect(inner, top, bw, bh);
  c.clip();
  c.strokeStyle = INK;
  for (let yy = top; yy < top + bh; yy += 0.022 * px) {
    c.lineWidth = 0.002 * px + ((yy - top) / bh) * 0.012 * px;
    c.beginPath();
    c.moveTo(inner, yy);
    c.lineTo(inner + bw, yy);
    c.stroke();
  }
  c.restore();
  c.lineWidth = 0.006 * px;
  c.strokeRect(inner, top, bw, bh);
  // a headline set as two heavy bars, then the text
  c.fillRect(inner, top + bh + 0.1 * px, bw * 0.78, 0.07 * px);
  c.fillRect(inner, top + bh + 0.21 * px, bw * 0.46, 0.07 * px);
  const ty = top + bh + 0.38 * px;
  columnText(c, r, inner, ty, colW, cv.height - 0.2 * px, px);
  columnText(c, r, inner + colW + colGap, ty, colW, cv.height - 0.2 * px, px);
  return canvasTex(cv);
}

/** ink on a page: the printed canvas on a plane a hair above the sheet, lit like the paper */
function inkPlane(tex: THREE.Texture, w: number, h: number) {
  const m = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.82,
    metalness: 0,
    envMapIntensity: 0.03,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  p.receiveShadow = true;
  return p;
}

/** the gutter's shading: dark at the fold, gone by MAG.gutter (u = 0 at the fold) */
let gutterTexCache: THREE.Texture | null = null;
function gutterTex() {
  if (gutterTexCache) return gutterTexCache;
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 4;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(256, 4);
  for (let i = 0; i < 256; i++) {
    const s = i / 255;
    const a = MAG.gutterDark * Math.pow(1 - s, 2.2);
    for (let j = 0; j < 4; j++) {
      const o = (j * 256 + i) * 4;
      img.data[o] = 26;
      img.data[o + 1] = 16;
      img.data[o + 2] = 8;
      img.data[o + 3] = Math.round(a * 255);
    }
  }
  c.putImageData(img, 0, 0);
  gutterTexCache = canvasTex(cv);
  return gutterTexCache;
}
/** a gutter shade plane, `side` +1 = it reaches right of the fold, -1 = left */
export function gutterShade(h: number, side: 1 | -1) {
  const t = gutterTex().clone();
  t.needsUpdate = true;
  if (side < 0) {
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.x = -1;
    t.offset.x = 1;
  }
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: true });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(MAG.gutter, h), m);
  p.position.x = (side * MAG.gutter) / 2;
  p.renderOrder = 2;
  return p;
}

// ---------------------------------------------------------------- the table
function table() {
  const g = new THREE.Group();
  const top = cutSheet(rectPts(DESK.w, DESK.h), 0.02, DESK.wood, { seed: 2000, ragAmp: 0, castShadow: false, tile: 2.4 });
  top.position.z = DESK.top;
  g.add(top);
  // the grain: bands stacked up the table, all bent by one flow so neighbours run parallel and never cross
  const r = rng(2301);
  const flow = (x: number, y: number) => 0.16 * Math.sin(0.31 * x + 0.9 + 0.05 * y) + 0.05 * Math.sin(0.83 * x + 2.1 + 0.3 * y) + 0.012 * Math.sin(2.7 * x + y);
  let y = -DESK.h / 2 + 0.05;
  const step = DESK.h / DESK.grainBands;
  for (let k = 0; y < DESK.h / 2 - 0.1; k++) {
    const w0 = step * (0.18 + r() * 0.42);
    // (some run the table's length, others end in a taper part-way, like figure in a veneer)
    const x0 = -DESK.w / 2 + (r() < 0.5 ? r() * 6 : 0);
    const x1 = DESK.w / 2 - (r() < 0.5 ? r() * 6 : 0);
    const n = Math.ceil((x1 - x0) / 0.12);
    const ph = r() * 6.28;
    const upper: THREE.Vector2[] = [];
    const lower: THREE.Vector2[] = [];
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const taper = Math.min(1, (i / n) * 6, ((n - i) / n) * 6);
      const half = (w0 / 2) * taper * (0.75 + 0.25 * Math.sin(x * 0.7 + ph));
      const cy = y + flow(x, y);
      upper.push(V(x, cy + half));
      lower.push(V(x, cy - half));
    }
    const band = cutSheet([...lower, ...upper.reverse()], 0.0015, DESK.grain[k % DESK.grain.length], { seed: 2310 + k, ragAmp: 0.003, ragStep: 0.1, castShadow: false, tile: 2.4 });
    band.position.z = DESK.top + 0.0015;
    g.add(band);
    y += step * (0.7 + r() * 0.6);
  }
  g.position.y = 0;
  return g;
}

// ---------------------------------------------------------------- the cup
function cupAndSaucer() {
  const g = new THREE.Group();
  const cream = paperMats(PAL.cream, { seed: 2401 })[0];
  const saucer = cutSheet(discPts(0.42, 72), 0.022, PAL.cream, { seed: 2402, ragAmp: 0.002 });
  saucer.position.z = 0.022;
  g.add(saucer);
  const well = cutSheet(discPts(0.27, 64), 0.002, '#E0D2B4', { seed: 2403, ragAmp: 0.0015, castShadow: false });
  well.position.z = 0.024;
  g.add(well);
  const rimBand = cutSheet(discPts(0.42, 72), 0.002, PAL.red, { seed: 2404, ragAmp: 0.0015, castShadow: false }, [discPts(0.403, 72)]);
  rimBand.position.z = 0.024;
  g.add(rimBand);
  // the cup: a rolled cream wall flaring up from the saucer (a teacup), a red band under its lip, the coffee near the rim
  const H = CUP.h;
  const wallMat = cream.clone();
  wallMat.side = THREE.DoubleSide;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(CUP.r, CUP.foot, H, 72, 1, true), wallMat);
  wall.rotation.x = Math.PI / 2;
  wall.position.z = 0.024 + H / 2;
  wall.castShadow = wall.receiveShadow = true;
  g.add(wall);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(CUP.r + 0.0015, CUP.r - 0.004, 0.03, 72, 1, true), paperMats(PAL.red, { seed: 2405 })[0]);
  band.rotation.x = Math.PI / 2;
  band.position.z = 0.024 + H - 0.035;
  g.add(band);
  const lip = cutSheet(discPts(CUP.r + 0.002, 72), 0.006, PAL.cream, { seed: 2406, ragAmp: 0 }, [discPts(CUP.r - 0.018, 72)]);
  lip.position.z = 0.024 + H + 0.004;
  g.add(lip);
  const level = 0.024 + H - CUP.below;
  const rr = CUP.r - (CUP.below / H) * (CUP.r - CUP.foot) - 0.002;
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(rr, 72), new THREE.MeshStandardMaterial({ color: CUP.coffee, roughness: 0.3, metalness: 0, envMapIntensity: 0.15 }));
  coffee.position.z = level;
  coffee.receiveShadow = true;
  g.add(coffee);
  // the lamp's reflection on the coffee: a pale cut crescent on the side toward the lamp
  const cres: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = 2.0 + (i / 16) * 1.4;
    cres.push(V(Math.cos(a) * rr * 0.8, Math.sin(a) * rr * 0.8));
  }
  for (let i = 16; i >= 0; i--) {
    const a = 2.0 + (i / 16) * 1.4;
    const k = 0.62 + 0.1 * Math.sin((i / 16) * Math.PI);
    cres.push(V(Math.cos(a) * rr * k + 0.012, Math.sin(a) * rr * k - 0.006));
  }
  const glint = cutSheet(cres, 0.001, '#C9A27A', { seed: 2407, ragAmp: 0, castShadow: false, emissive: '#C9A27A', emissiveIntensity: 0.15 });
  glint.position.z = level + 0.0015;
  g.add(glint);
  // the handle: a loop standing up off the wall, turned toward the reader's right hand (down-right in the frame, where
  // the camera sees the loop side-on). The torus's arc is turned to centre on +x, stood up, then swung round the cup.
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.024, 12, 28, Math.PI * 1.15), cream);
  handle.rotation.set(Math.PI / 2, 0, -Math.PI * 0.575);
  handle.position.set(CUP.foot + (CUP.r - CUP.foot) * 0.55 + 0.015, 0, 0.024 + H * 0.55);
  handle.castShadow = true;
  const swing = new THREE.Group();
  swing.rotation.z = CUP.handleAt;
  swing.add(handle);
  g.add(swing);
  return g;
}

// ---------------------------------------------------------------- the magazine
export interface DeskSet {
  group: THREE.Group;
  cup: THREE.Group;
}

/**
 * The table, the magazine around the advert page (the facing page, the page block, the cover, the gutter) and the
 * cup. The advert page itself and its own gutter shade are built in bridge-advert.ts.
 */
export function buildDesk(font: BlockFont, pageW: number, pageH: number, portrait: boolean): DeskSet {
  const group = new THREE.Group();
  group.add(table());
  const gx = -pageW / 2;
  const cy = pageH / 2;
  const sheet = (x: number, y: number, z: number, depth: number, col: string, seed: number) => {
    const m = cutSheet(rectPts(pageW, pageH, x, y), depth, col, { seed, ragAmp: 0.0012 });
    m.position.z = z;
    group.add(m);
    return m;
  };
  // the cover, under both stacks (its edge shows past the fanned sheets)
  const fan = MAG.sheets.length + 1;
  for (const side of [-1, 1]) {
    const x = gx + (side * pageW) / 2 + side * MAG.fanX * fan;
    sheet(x, cy - MAG.fanY * fan, -0.038, 0.009, MAG.cover, 2500 + side);
  }
  // the page block under each top page, fanning outward and down
  MAG.sheets.forEach((col, k) => {
    for (const side of [-1, 1]) {
      const x = gx + (side * pageW) / 2 + side * MAG.fanX * (k + 1);
      sheet(x, cy - MAG.fanY * (k + 1), -0.016 - 0.011 * k, 0.01, col, 2510 + k * 2 + side);
    }
  });
  // the spine under the fold (no table shows between the two top pages)
  const spine = cutSheet(rectPts(0.05, pageH, gx, cy), 0.02, '#D9CBAA', { seed: 2520, ragAmp: 0 });
  spine.position.z = -0.006;
  group.add(spine);
  // the facing page (left) and the page under the advert (right), each with its print
  sheet(gx - pageW / 2, cy, -0.003, 0.012, '#EFE3C8', 2530);
  sheet(gx + pageW / 2, cy, -0.0045, 0.011, '#EFE3C8', 2531);
  const fp = inkPlane(facingPrint(pageW, pageH), pageW, pageH);
  fp.position.set(gx - pageW / 2, cy, -0.0024);
  group.add(fp);
  const up = inkPlane(underPrint(pageW, pageH), pageW, pageH);
  up.position.set(gx + pageW / 2, cy, -0.0039);
  group.add(up);
  // the column's kicker in cut-paper type over the inner column, above the diagram
  const kick = paperType(font, BRIDGE.ad.facing.kicker, PAL.red, { size: 0.085, depth: 0.003, seed: 2540, tracking: 0.12, anchor: 0.5 });
  const colW = (pageW - 0.17 - 0.15 - 0.1) / 2;
  kick.mesh.position.set(gx - 0.15 - colW / 2, cy + pageH / 2 - 0.2 - 0.14, 0.0);
  group.add(kick.mesh);
  // the fold's shading on both static pages (the advert page carries its own)
  const shadeL = gutterShade(pageH, -1);
  shadeL.position.x += gx;
  shadeL.position.y = cy;
  shadeL.position.z = -0.0015;
  const shadeR = gutterShade(pageH, 1);
  shadeR.position.x += gx;
  shadeR.position.y = cy;
  shadeR.position.z = -0.0035;
  group.add(shadeL, shadeR);
  // the reader's coffee (landscape only: in portrait the read-along sits on the table under the page)
  const cup = cupAndSaucer();
  cup.position.set(DESK.cup.x, DESK.cup.y, DESK.top + 0.0015);
  cup.visible = !portrait;
  group.add(cup);
  return { group, cup };
}
