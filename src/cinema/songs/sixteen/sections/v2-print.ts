import * as THREE from 'three';

/**
 * PRINT: the material kit for builder D's printed media (v2's safety poster,
 * the storm-god woodcut and the weather chart). Everything is painted once at
 * setup into canvas textures, with a SEEDED random (never Math.random: frames
 * render in parallel pages and must agree).
 *
 *   rng(seed)                     mulberry32: a deterministic 0..1 generator
 *   canvas(w, h)                  a 2D canvas + context
 *   paper(c, w, h, o)             a sheet of stock: base colour, fibre, mottling, edge yellowing, stains
 *   plate(w, h, draw)             an ink plate: a transparent canvas you draw one ink into
 *   printPlate(c, plate, o)       print a plate onto the paper: multiply overprint, misregistration offset,
 *                                 ink voids (screen-print / relief speckle), an ink-density wobble
 *   halftone(c, w, h, mask, o)    a dot screen of one ink through a mask canvas (angle, cell, density)
 *   crease(c, ...)                ink flaking along a fold line (paper shows through)
 *   tex(cv, srgb)                 a THREE.CanvasTexture with mipmaps and anisotropy
 */

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvas(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  return { cv, c };
}

export interface PaperO {
  base: string;
  seed: number;
  /** fibre strokes per megapixel */
  fibres?: number;
  /** 0..1 yellowing toward the edges */
  age?: number;
  /** number of faint stains */
  stains?: number;
  /** 0..1 large-scale mottling */
  mottle?: number;
}

export function paper(c: CanvasRenderingContext2D, w: number, h: number, o: PaperO) {
  const r = rng(o.seed);
  c.fillStyle = o.base;
  c.fillRect(0, 0, w, h);
  // mottling: big soft blobs a touch darker / lighter
  const mot = o.mottle ?? 0.5;
  for (let i = 0; i < 70; i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = (0.05 + r() * 0.2) * Math.max(w, h);
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() < 0.55;
    g.addColorStop(0, dark ? `rgba(90,70,40,${0.035 * mot})` : `rgba(255,255,245,${0.04 * mot})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // fibres: short hairlines, mostly along the grain
  const n = Math.round(((o.fibres ?? 900) * w * h) / 1e6);
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = r() * w;
    const y = r() * h;
    const len = 3 + r() * 14;
    const a = (r() - 0.5) * 1.2 + (r() < 0.5 ? 0 : Math.PI / 2) * 0.2;
    c.strokeStyle = r() < 0.6 ? `rgba(110,90,60,${0.05 + r() * 0.09})` : `rgba(255,255,250,${0.06 + r() * 0.1})`;
    c.lineWidth = 0.6 + r() * 0.9;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (r() - 0.5) * 3, y + Math.sin(a) * len * 0.5 + (r() - 0.5) * 3, x + Math.cos(a) * len, y + Math.sin(a) * len);
    c.stroke();
  }
  // edge yellowing (sun and handling)
  const age = o.age ?? 0.4;
  if (age > 0) {
    const m = Math.min(w, h);
    for (const [x0, y0, x1, y1] of [
      [0, 0, m * 0.18, 0],
      [w, 0, w - m * 0.18, 0],
      [0, 0, 0, m * 0.18],
      [0, h, 0, h - m * 0.18],
    ]) {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(160,120,50,${0.22 * age})`);
      g.addColorStop(1, 'rgba(160,120,50,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
  }
  // stains: soft rings (a mug, a drip)
  for (let i = 0; i < (o.stains ?? 0); i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = (0.03 + r() * 0.07) * Math.min(w, h);
    c.strokeStyle = `rgba(120,85,40,${0.05 + r() * 0.05})`;
    c.lineWidth = 2 + r() * 5;
    c.beginPath();
    c.ellipse(x, y, rad, rad * (0.85 + r() * 0.3), r() * 3, 0, Math.PI * (1.4 + r() * 0.6));
    c.stroke();
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(150,110,50,${0.03 + r() * 0.03})`);
    g.addColorStop(1, 'rgba(150,110,50,0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
}

/** an ink plate: draw one ink (any colour; it's recoloured when printed) into a transparent canvas */
export function plate(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const { cv, c } = canvas(w, h);
  draw(c);
  return cv;
}

let speckCache: HTMLCanvasElement | null = null;
/** a tileable speckle of tiny voids (where the ink didn't take) */
function speckle(seed: number) {
  if (speckCache) return speckCache;
  const S = 512;
  const { cv, c } = canvas(S, S);
  const r = rng(seed);
  for (let i = 0; i < 2600; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 0.4 + Math.pow(r(), 3) * 2.6;
    c.fillStyle = `rgba(0,0,0,${0.35 + r() * 0.65})`;
    c.beginPath();
    c.ellipse(x, y, rad * (1 + r()), rad, r() * 3, 0, Math.PI * 2);
    c.fill();
    // tile wrap
    for (const [dx, dy] of [
      [S, 0],
      [-S, 0],
      [0, S],
      [0, -S],
    ]) {
      if (x + dx > -4 && x + dx < S + 4 && y + dy > -4 && y + dy < S + 4) {
        c.beginPath();
        c.ellipse(x + dx, y + dy, rad * (1 + r() * 0), rad, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  speckCache = cv;
  return cv;
}

export interface PrintO {
  color: string;
  /** misregistration offset (px) */
  dx?: number;
  dy?: number;
  /** 0..1 how many voids punch through the ink */
  voids?: number;
  /** 0..1 large-scale ink density wobble (a hand-pulled squeegee, an unevenly inked block) */
  wobble?: number;
  seed?: number;
  /** blend: 'multiply' (overprint, default) or 'source-over' (opaque white ink) */
  mode?: GlobalCompositeOperation;
  alpha?: number;
}

/** print one ink plate onto the sheet */
export function printPlate(c: CanvasRenderingContext2D, pl: HTMLCanvasElement, o: PrintO) {
  const w = pl.width;
  const h = pl.height;
  const { cv, c: k } = canvas(w, h);
  // recolour: the plate's alpha in the ink colour
  k.drawImage(pl, 0, 0);
  k.globalCompositeOperation = 'source-in';
  k.fillStyle = o.color;
  k.fillRect(0, 0, w, h);
  // ink density wobble: lighten in soft patches
  const r = rng(o.seed ?? 7);
  k.globalCompositeOperation = 'destination-out';
  const wob = o.wobble ?? 0.3;
  for (let i = 0; i < 40; i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = (0.04 + r() * 0.16) * Math.max(w, h);
    const g = k.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(0,0,0,${0.22 * wob * r()})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    k.fillStyle = g;
    k.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // voids
  const v = o.voids ?? 0.5;
  if (v > 0) {
    k.globalAlpha = v;
    const sp = speckle(1234);
    const ox = Math.floor(r() * 512);
    const oy = Math.floor(r() * 512);
    k.save();
    k.translate(-ox, -oy);
    const pat = k.createPattern(sp, 'repeat')!;
    k.fillStyle = pat;
    k.fillRect(ox, oy, w, h);
    k.restore();
    k.globalAlpha = 1;
  }
  c.save();
  c.globalCompositeOperation = o.mode ?? 'multiply';
  c.globalAlpha = o.alpha ?? 1;
  c.drawImage(cv, o.dx ?? 0, o.dy ?? 0);
  c.restore();
}

export interface HalftoneO {
  color: string;
  /** cell size (px) */
  cell: number;
  /** screen angle (deg) */
  angle: number;
  /** 0..1 dot coverage */
  density: number;
}

/** a dot screen in one ink, clipped to a mask (any opaque pixels of `mask`) */
export function halftone(c: CanvasRenderingContext2D, w: number, h: number, mask: HTMLCanvasElement, o: HalftoneO) {
  const { cv, c: k } = canvas(w, h);
  k.fillStyle = o.color;
  const a = (o.angle * Math.PI) / 180;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const R = Math.hypot(w, h);
  const rad = o.cell * 0.5 * Math.sqrt(Math.max(0, Math.min(1, o.density))) * 1.13;
  for (let u = -R; u < R; u += o.cell) {
    for (let v = -R; v < R; v += o.cell) {
      const x = w / 2 + u * ca - v * sa;
      const y = h / 2 + u * sa + v * ca;
      if (x < -o.cell || y < -o.cell || x > w + o.cell || y > h + o.cell) continue;
      k.beginPath();
      k.arc(x, y, rad, 0, Math.PI * 2);
      k.fill();
    }
  }
  k.globalCompositeOperation = 'destination-in';
  k.drawImage(mask, 0, 0);
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.drawImage(cv, 0, 0);
  c.restore();
}

/** ink flaking along a fold: paper-coloured specks scattered along the line (a, b) */
export function crease(c: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, paperCol: string, seed: number, amount = 1) {
  const r = rng(seed);
  const len = Math.hypot(bx - ax, by - ay);
  const nx = -(by - ay) / len;
  const ny = (bx - ax) / len;
  const n = Math.round(len * 0.9 * amount);
  c.save();
  c.fillStyle = paperCol;
  for (let i = 0; i < n; i++) {
    const u = r();
    const off = (r() - 0.5) * (r() < 0.8 ? 4 : 12);
    const x = ax + (bx - ax) * u + nx * off;
    const y = ay + (by - ay) * u + ny * off;
    c.globalAlpha = 0.35 + r() * 0.6;
    c.beginPath();
    c.ellipse(x, y, 0.6 + r() * 2.2, 0.5 + r() * 1.2, Math.atan2(by - ay, bx - ax), 0, Math.PI * 2);
    c.fill();
  }
  // the fold's own line: a faint light seam beside a faint dark one
  c.globalAlpha = 0.18 * amount;
  c.strokeStyle = '#fffaf0';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(ax + nx, ay + ny);
  c.lineTo(bx + nx, by + ny);
  c.stroke();
  c.strokeStyle = '#5a4a30';
  c.globalAlpha = 0.12 * amount;
  c.beginPath();
  c.moveTo(ax - nx, ay - ny);
  c.lineTo(bx - nx, by - ny);
  c.stroke();
  c.restore();
}

export function tex(cv: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

/** a rounded-rectangle path */
export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}
