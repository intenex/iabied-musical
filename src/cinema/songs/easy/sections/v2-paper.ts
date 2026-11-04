import * as THREE from 'three';
import { V2 } from '../copy.ts';
import { fitWidth } from '../../../kit/fit.ts';
import { DESK_LAMP, OCC_GLSL, occUniforms } from './v2-desk.ts';

/**
 * Verse 2's paper: the typed strip (Wilbur to Orville), the forecast cards
 * (struck through in red, corrected in blue pencil), the blueprints of things
 * called in advance (flight, nuclear energy, the Moon rocket, and the brain:
 * the existence proof), and the stamp. All drawn procedurally on canvases and
 * shown on lit sheets that curl a little and catch the key light.
 *
 * Their words come from copy.ts (V2); drawn once at setup. Note: a card's grain
 * and a blueprint's mottling are seeded by its text length.
 */

const BONE = '#ECE6D8';
const INK = '#18140F';
const RED = '#C9372A';
const PENCIL = '#1F3F99';
const BP = '#123A86';
const BPL = 'rgba(226,238,255,0.92)';

export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function grain(c: CanvasRenderingContext2D, w: number, h: number, seed: number, a = 0.035) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < (w * h) / 220; i++) {
    c.fillStyle = `rgba(80,60,35,${a * r()})`;
    c.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1);
  }
}

// ------------------------------------------------------------------ the typed strip
export interface Tape {
  tex: THREE.CanvasTexture;
  /** per word: u range on the strip [0..1] */
  words: { u0: number; u1: number }[];
  aspect: number;
}
export function tapeTexture(words: string[]): Tape {
  const H = 96;
  const font = '500 50px "Martian Mono"';
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const gapW = probe.measureText(' ').width;
  const pad = 60;
  let W = pad;
  const spans: { x0: number; x1: number }[] = [];
  for (const w of words) {
    const ww = probe.measureText(w).width;
    spans.push({ x0: W, x1: W + ww });
    W += ww + gapW * 1.4;
  }
  W += pad * 3;
  const tex = canvasTex(Math.ceil(W), H, (c) => {
    c.fillStyle = '#E4DCC8';
    c.fillRect(0, 0, W, H);
    grain(c, W, H, 3, 0.05);
    // a faint guide line and perforation dots at the edges
    c.fillStyle = 'rgba(60,45,25,0.18)';
    for (let x = 10; x < W; x += 24) {
      c.fillRect(x, 6, 3, 3);
      c.fillRect(x, H - 9, 3, 3);
    }
    c.font = font;
    c.textBaseline = 'middle';
    words.forEach((w, i) => {
      // struck by a ribbon: slightly uneven ink
      for (let k = 0; k < w.length; k++) {
        const ch = w[k];
        const x = spans[i].x0 + probe.measureText(w.slice(0, k)).width;
        c.fillStyle = `rgba(24,20,15,${0.78 + 0.2 * Math.sin(k * 3.1 + i)})`;
        c.fillText(ch, x, H / 2 + 3 + Math.sin(k * 7.3 + i) * 1.2);
      }
    });
  });
  return { tex, words: spans.map((s) => ({ u0: s.x0 / W, u1: s.x1 / W })), aspect: W / H };
}

// ------------------------------------------------------------------ forecast cards
export interface CardSpec {
  subject: string;
  asked: string;
  forecast: string;
  actual: string;
}
export function cardTexture(s: CardSpec, hero: boolean) {
  return canvasTex(900, 560, (c) => {
    c.fillStyle = '#EDE6D4';
    c.fillRect(0, 0, 900, 560);
    grain(c, 900, 560, 9 + s.subject.length);
    // index card rules
    c.strokeStyle = 'rgba(31,63,153,0.25)';
    c.lineWidth = 2;
    for (let y = 150; y < 540; y += 52) {
      c.beginPath();
      c.moveTo(30, y);
      c.lineTo(870, y);
      c.stroke();
    }
    c.strokeStyle = 'rgba(201,55,42,0.45)';
    c.beginPath();
    c.moveTo(30, 110);
    c.lineTo(870, 110);
    c.stroke();
    c.fillStyle = INK;
    c.font = '500 30px "Martian Mono"';
    c.fillText(V2.card.head, 40, 70);
    c.textAlign = 'right';
    c.fillText(s.asked, 860, 70);
    c.textAlign = 'left';
    c.font = `900 ${hero ? 74 : 70}px "Big Shoulders Display"`;
    c.fillText(s.subject, 40, 200);
    c.font = '900 120px "Big Shoulders Display"';
    c.fillText(s.forecast, 40, 380);
    const fw = c.measureText(s.forecast).width;
    // struck through in red
    c.strokeStyle = RED;
    c.lineWidth = 11;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(30, 350);
    c.lineTo(50 + fw, 322);
    c.stroke();
    c.beginPath();
    c.moveTo(34, 300);
    c.lineTo(56 + fw, 360);
    c.globalAlpha = 0.0;
    c.stroke();
    c.globalAlpha = 1;
    // corrected in blue pencil
    c.save();
    c.translate(80 + fw, 470);
    c.rotate(-0.12);
    c.fillStyle = PENCIL;
    // the correction fits the card to the right of the struck forecast (kit/fit.ts); SOONER used to run off the card
    fitWidth(c, s.actual, c.canvas.width - (80 + fw) - 40, { id: 'easy/v2-paper/actual', family: 'Fraunces', weight: 460, italic: true, maxSize: 150, minSize: 60 });
    c.fillText(s.actual, 0, 0);
    c.restore();
    c.fillStyle = PENCIL;
    c.font = 'italic 460 34px "Fraunces"';
    c.fillText(V2.card.actual, 70 + fw, 515);
  });
}

// ------------------------------------------------------------------ blueprints
function bpBase(c: CanvasRenderingContext2D, W: number, H: number, title: string, sub: string) {
  const g = c.createRadialGradient(W * 0.45, H * 0.4, 50, W / 2, H / 2, W * 0.75);
  g.addColorStop(0, '#1A4BA0');
  g.addColorStop(1, '#0C2A66');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // paper mottling
  let s = title.length * 31 + 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 3000; i++) {
    c.fillStyle = `rgba(255,255,255,${0.012 * r()})`;
    c.fillRect(r() * W, r() * H, 2 + r() * 4, 2);
  }
  c.strokeStyle = 'rgba(226,238,255,0.13)';
  c.lineWidth = 1;
  for (let x = 40; x < W; x += 40) {
    c.beginPath();
    c.moveTo(x, 30);
    c.lineTo(x, H - 30);
    c.stroke();
  }
  for (let y = 40; y < H; y += 40) {
    c.beginPath();
    c.moveTo(30, y);
    c.lineTo(W - 30, y);
    c.stroke();
  }
  c.strokeStyle = BPL;
  c.lineWidth = 4;
  c.strokeRect(24, 24, W - 48, H - 48);
  c.lineWidth = 1.5;
  c.strokeRect(34, 34, W - 68, H - 68);
  // title block
  c.strokeRect(W - 470, H - 150, 436, 116);
  c.beginPath();
  c.moveTo(W - 470, H - 100);
  c.lineTo(W - 34, H - 100);
  c.stroke();
  c.fillStyle = BPL;
  // both lines shrink to fit the title block (436 px wide, 15 px in from each side)
  fitWidth(c, title, 406, { id: 'easy/v2/blueprint-title', family: 'Big Shoulders Display', weight: 900, maxSize: 40 });
  c.fillText(title, W - 455, H - 112);
  fitWidth(c, sub, 406, { id: 'easy/v2/blueprint-sub', family: 'Martian Mono', weight: 500, maxSize: 18 });
  c.fillText(sub, W - 455, H - 62);
}

function dim(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, label: string) {
  c.save();
  c.strokeStyle = BPL;
  c.fillStyle = BPL;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
  const a = Math.atan2(y1 - y0, x1 - x0);
  for (const [x, y, s] of [
    [x0, y0, 1],
    [x1, y1, -1],
  ]) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + s * 12 * Math.cos(a) - 5 * Math.sin(a), y + s * 12 * Math.sin(a) + 5 * Math.cos(a));
    c.lineTo(x + s * 12 * Math.cos(a) + 5 * Math.sin(a), y + s * 12 * Math.sin(a) - 5 * Math.cos(a));
    c.fill();
  }
  c.font = '500 16px "Martian Mono"';
  c.textAlign = 'center';
  c.translate((x0 + x1) / 2, (y0 + y1) / 2);
  c.rotate(a);
  c.fillText(label, 0, -8);
  c.restore();
}

function drawFlyerBP(c: CanvasRenderingContext2D, W: number, H: number) {
  const B = V2.blueprints.flight;
  bpBase(c, W, H, B.title, B.sub);
  c.strokeStyle = BPL;
  c.lineWidth = 2;
  // top view: wings with ribs, canard, rudders, props
  const cx = W * 0.4;
  const cy = H * 0.34;
  const sp = 620;
  const ch = 100;
  c.strokeRect(cx - sp / 2, cy - ch / 2, sp, ch);
  c.lineWidth = 0.8;
  for (let x = cx - sp / 2; x <= cx + sp / 2; x += 15) {
    c.beginPath();
    c.moveTo(x, cy - ch / 2);
    c.lineTo(x, cy + ch / 2);
    c.stroke();
  }
  c.lineWidth = 2;
  c.strokeRect(cx - 90, cy - ch / 2 - 150, 180, 38);
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(cx + s * 22, cy - ch / 2);
    c.lineTo(cx + s * 22, cy - ch / 2 - 112);
    c.stroke();
    c.beginPath();
    c.ellipse(cx + s * 82, cy + ch / 2 + 12, 64, 7, 0, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(cx + s * 14, cy + ch / 2);
    c.lineTo(cx + s * 14, cy + ch / 2 + 110);
    c.stroke();
  }
  c.strokeRect(cx - 16, cy + ch / 2 + 110, 32, 22);
  dim(c, cx - sp / 2, cy + ch / 2 + 165, cx + sp / 2, cy + ch / 2 + 165, B.span);
  // front view: biplane, struts, droop
  const fy = H * 0.73;
  c.lineWidth = 2;
  for (const yy of [fy - 46, fy + 46]) {
    c.beginPath();
    c.moveTo(cx - sp / 2, yy + 12);
    c.quadraticCurveTo(cx, yy - 10, cx + sp / 2, yy + 12);
    c.stroke();
  }
  c.lineWidth = 1.2;
  for (let k = -6; k <= 6; k++) {
    if (k === 0) continue;
    const x = cx + k * 48;
    const d = 12 * Math.pow(k / 6.5, 2);
    c.beginPath();
    c.moveTo(x, fy - 46 + d);
    c.lineTo(x, fy + 46 + d);
    c.stroke();
  }
  for (const s of [-1, 1]) {
    c.beginPath();
    c.arc(cx + s * 82, fy, 52, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = BPL;
  c.font = '500 18px "Martian Mono"';
  c.fillText(B.top, cx - sp / 2, cy - ch / 2 - 175);
  c.fillText(B.front, cx - sp / 2, fy - 80);
  c.fillText(B.specs, cx + sp / 2 - 250, fy + 110);
}

function drawNuclearBP(c: CanvasRenderingContext2D, W: number, H: number) {
  const B = V2.blueprints.nuclear;
  bpBase(c, W, H, B.title, B.sub);
  c.strokeStyle = BPL;
  c.fillStyle = BPL;
  c.lineWidth = 2;
  // the chain reaction: a neutron splits a nucleus, which frees more neutrons
  const nuc = (x: number, y: number, r: number) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.stroke();
    for (let k = 0; k < 9; k++) {
      c.beginPath();
      c.arc(x + Math.cos(k * 2.4) * r * 0.5, y + Math.sin(k * 2.4) * r * 0.5, r * 0.22, 0, Math.PI * 2);
      c.stroke();
    }
  };
  const arrow = (x0: number, y0: number, x1: number, y1: number) => {
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
    const a = Math.atan2(y1 - y0, x1 - x0);
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x1 - 14 * Math.cos(a - 0.4), y1 - 14 * Math.sin(a - 0.4));
    c.lineTo(x1 - 14 * Math.cos(a + 0.4), y1 - 14 * Math.sin(a + 0.4));
    c.closePath();
    c.fill();
  };
  const y = H * 0.4;
  c.beginPath();
  c.arc(110, y, 8, 0, Math.PI * 2);
  c.fill();
  arrow(122, y, 230, y);
  nuc(300, y, 62);
  arrow(370, y - 10, 470, y - 90);
  arrow(370, y + 10, 470, y + 90);
  nuc(530, y - 110, 44);
  nuc(530, y + 110, 44);
  for (let k = 0; k < 3; k++) {
    const a = -0.5 + k * 0.5;
    arrow(370, y, 370 + Math.cos(a) * 160, y + Math.sin(a) * 160);
    c.beginPath();
    c.arc(378 + Math.cos(a) * 172, y + Math.sin(a) * 172, 7, 0, Math.PI * 2);
    c.fill();
  }
  c.font = '500 18px "Martian Mono"';
  c.fillText(B.neutron, 102, y - 18);
  c.fillText(B.fuel, 266, y + 92);
  c.fillText(B.formula, 610, y - 150);
  // a reactor pile in section: graphite blocks, control rods
  const px = W * 0.66;
  const py = H * 0.2;
  for (let r = 0; r < 9; r++)
    for (let k = 0; k < 10; k++) {
      c.lineWidth = 1;
      c.strokeRect(px + k * 34, py + r * 34, 34, 34);
    }
  c.lineWidth = 3;
  for (const k of [2, 5, 8]) {
    c.beginPath();
    c.moveTo(px + k * 34 + 17, py - 60);
    c.lineTo(px + k * 34 + 17, py + 200);
    c.stroke();
  }
  c.font = '500 16px "Martian Mono"';
  c.fillText(B.rods, px, py - 70);
  c.fillText(B.pile, px, py + 340);
}

function drawMoonBP(c: CanvasRenderingContext2D, W: number, H: number) {
  const B = V2.blueprints.moon;
  bpBase(c, W, H, B.title, B.sub);
  c.strokeStyle = BPL;
  c.fillStyle = BPL;
  c.lineWidth = 2;
  // the rocket lying along the sheet, nose right
  const y = H * 0.42;
  const x0 = 90;
  const L = 900;
  const R = 52;
  const sec = [
    [0, 0.36, B.stages[0]],
    [0.36, 0.63, B.stages[1]],
    [0.63, 0.8, B.stages[2]],
    [0.8, 0.88, B.stages[3]],
  ] as const;
  for (const [a, b, lab] of sec) {
    const r = a < 0.62 ? R : R * 0.7;
    c.strokeRect(x0 + a * L, y - r, (b - a) * L, r * 2);
    c.font = '500 17px "Martian Mono"';
    c.fillText(lab, x0 + a * L + 12, y + r + 26);
  }
  // command module + escape tower
  c.beginPath();
  c.moveTo(x0 + 0.88 * L, y - R * 0.7);
  c.lineTo(x0 + 0.93 * L, y - 14);
  c.lineTo(x0 + 0.93 * L, y + 14);
  c.lineTo(x0 + 0.88 * L, y + R * 0.7);
  c.stroke();
  c.beginPath();
  c.moveTo(x0 + 0.93 * L, y);
  c.lineTo(x0 + L, y);
  c.stroke();
  // engines
  for (let k = -2; k <= 2; k++) {
    c.beginPath();
    c.moveTo(x0, y + k * 18 - 7);
    c.lineTo(x0 - 30, y + k * 18 - 12);
    c.lineTo(x0 - 30, y + k * 18 + 12);
    c.lineTo(x0, y + k * 18 + 7);
    c.stroke();
  }
  dim(c, x0, y - R - 30, x0 + L, y - R - 30, B.length);
  // the trajectory: Earth to the Moon
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(220, H * 0.78, 54, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.arc(880, H * 0.72, 18, 0, Math.PI * 2);
  c.stroke();
  c.setLineDash([10, 8]);
  c.beginPath();
  c.moveTo(270, H * 0.76);
  c.bezierCurveTo(460, H * 0.62, 720, H * 0.62, 865, H * 0.7);
  c.stroke();
  c.setLineDash([]);
  c.font = '500 16px "Martian Mono"';
  c.fillText(B.earth, 190, H * 0.78 + 80);
  c.fillText(B.moon, 858, H * 0.72 + 44);
}

/** a human brain in side view (cortex, sulci, cerebellum, stem), and the annotation */
export function brainOutline(W: number, H: number) {
  // a closed outline in canvas px: an asymmetric ovoid, flatter underneath
  const pts: [number, number][] = [];
  const cx = W * 0.44;
  const cy = H * 0.44;
  const rx = W * 0.3;
  const ry = H * 0.28;
  const g = (a: number, c: number, w: number) => {
    let d = a - c;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return Math.exp(-(d * d) / w);
  };
  for (let k = 0; k < 240; k++) {
    const a = (k / 240) * Math.PI * 2;
    // lateral view, frontal lobe to the left, occipital to the right (canvas y points down):
    // a domed crown, a temporal lobe bulging low at the front with the lateral-sulcus notch above it,
    // a tucked-in base where the cerebellum sits, and small gyral bumps along the rim
    let r = 1 + 0.05 * Math.sin(3 * a + 0.6) + 0.025 * Math.sin(7 * a);
    r += 0.09 * g(a, 2.35, 0.09) - 0.085 * g(a, 2.9, 0.012) + 0.05 * g(a, 3.6, 0.12) - 0.07 * g(a, 1.1, 0.06);
    r += 0.012 * Math.sin(a * 29.0) + 0.008 * Math.sin(a * 47.0 + 1.3);
    let y = Math.sin(a);
    if (y > 0) y *= 0.78 + 0.1 * Math.cos(a); // flatter base
    const x = Math.cos(a) * (1 + (Math.cos(a) > 0 ? 0.05 : 0));
    pts.push([cx + x * rx * r, cy + y * ry * r]);
  }
  return { pts, cx, cy, rx, ry };
}

function drawBrainBP(c: CanvasRenderingContext2D, W: number, H: number) {
  const B = V2.blueprints.brain;
  bpBase(c, W, H, B.title, B.sub);
  c.strokeStyle = BPL;
  c.fillStyle = BPL;
  const b = brainOutline(W, H);
  c.lineWidth = 3;
  c.beginPath();
  b.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.stroke();
  // sulci: meandering grooves inside the outline
  c.save();
  c.beginPath();
  b.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.clip();
  c.lineWidth = 1.6;
  let s = 5;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 70; k++) {
    let x = b.cx + (r() - 0.5) * b.rx * 2;
    let y = b.cy + (r() - 0.5) * b.ry * 2;
    let a = r() * 6.28;
    c.beginPath();
    c.moveTo(x, y);
    for (let i = 0; i < 26; i++) {
      a += (r() - 0.5) * 1.3;
      x += Math.cos(a) * 9;
      y += Math.sin(a) * 9;
      c.lineTo(x, y);
    }
    c.stroke();
  }
  // the lateral sulcus and central sulcus, drawn heavier
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(b.cx - b.rx * 0.55, b.cy + b.ry * 0.25);
  c.bezierCurveTo(b.cx - b.rx * 0.1, b.cy + b.ry * 0.05, b.cx + b.rx * 0.2, b.cy - b.ry * 0.05, b.cx + b.rx * 0.45, b.cy - b.ry * 0.25);
  c.stroke();
  c.beginPath();
  c.moveTo(b.cx + b.rx * 0.05, b.cy - b.ry * 0.95);
  c.bezierCurveTo(b.cx + b.rx * 0.1, b.cy - b.ry * 0.5, b.cx - b.rx * 0.05, b.cy - b.ry * 0.3, b.cx + b.rx * 0.05, b.cy);
  c.stroke();
  c.restore();
  // cerebellum and stem
  c.lineWidth = 2.5;
  const cbx = b.cx + b.rx * 0.62;
  const cby = b.cy + b.ry * 0.78;
  c.beginPath();
  c.ellipse(cbx, cby, b.rx * 0.3, b.ry * 0.24, -0.2, 0, Math.PI * 2);
  c.stroke();
  for (let k = 1; k < 6; k++) {
    c.beginPath();
    c.ellipse(cbx, cby, b.rx * 0.3 * (k / 6), b.ry * 0.24 * (k / 6), -0.2, 0.2, 2.9);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(b.cx + b.rx * 0.22, b.cy + b.ry * 0.62);
  c.quadraticCurveTo(b.cx + b.rx * 0.3, b.cy + b.ry * 1.25, b.cx + b.rx * 0.2, b.cy + b.ry * 1.55);
  c.moveTo(b.cx + b.rx * 0.38, b.cy + b.ry * 0.7);
  c.quadraticCurveTo(b.cx + b.rx * 0.42, b.cy + b.ry * 1.2, b.cx + b.rx * 0.36, b.cy + b.ry * 1.55);
  c.stroke();
  dim(c, b.cx - b.rx, b.cy - b.ry - 40, b.cx + b.rx * 1.05, b.cy - b.ry - 40, B.length);
  c.font = '500 19px "Martian Mono"';
  c.fillText(B.specs, 70, H - 70);
}

export type BPKind = 'flight' | 'nuclear' | 'moon' | 'brain';
export function blueprintTexture(kind: BPKind) {
  const W = 1400;
  const H = 1000;
  return canvasTex(W, H, (c) => {
    if (kind === 'flight') drawFlyerBP(c, W, H);
    else if (kind === 'nuclear') drawNuclearBP(c, W, H);
    else if (kind === 'moon') drawMoonBP(c, W, H);
    else drawBrainBP(c, W, H);
  });
}

export function stampTexture(lines: string[], color = BONE) {
  return canvasTex(900, 320, (c) => {
    c.clearRect(0, 0, 900, 320);
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = 12;
    c.strokeRect(20, 20, 860, 280);
    c.lineWidth = 4;
    c.strokeRect(40, 40, 820, 240);
    c.textAlign = 'center';
    c.font = '900 108px "Big Shoulders Display"';
    c.fillText(lines[0], 450, lines[1] ? 150 : 200);
    if (lines[1]) {
      c.font = '700 54px "Martian Mono"';
      c.fillText(lines[1], 450, 240);
    }
    // worn ink: knock out flecks
    c.globalCompositeOperation = 'destination-out';
    let s = 11;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = `rgba(0,0,0,${0.3 + 0.7 * r()})`;
      c.fillRect(r() * 900, r() * 320, 1 + r() * 5, 1 + r() * 3);
    }
  });
}

// ------------------------------------------------------------------ a lit sheet of paper (curls a little)
export class Sheet {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  /** opts.occ: on the drafting table (v2-desk.ts): the lamp's cone, and shadows from the sheets above it */
  constructor(tex: THREE.Texture, readonly w = 1.4, readonly h = 1.0, opts: { seg?: number; transparent?: boolean; emissive?: number; occ?: boolean } = {}) {
    const seg = opts.seg ?? 24;
    const g = new THREE.PlaneGeometry(w, h, seg, Math.max(2, Math.round((seg * h) / w)));
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: !!opts.transparent,
      depthWrite: !opts.transparent,
      uniforms: {
        tMap: { value: tex },
        uKey: { value: new THREE.Vector3(-0.4, 0.6, 0.7).normalize() },
        uKeyCol: { value: new THREE.Color(1, 0.96, 0.9) },
        uKeyI: { value: 1.0 },
        uAmb: { value: new THREE.Color(0.06, 0.07, 0.09) },
        uCurl: { value: 0 },
        uWave: { value: 0 },
        uTime: { value: 0 },
        uAlpha: { value: 1 },
        uEmis: { value: opts.emissive ?? 0 },
        uLamp: { value: new THREE.Vector3(0, 3, 2) },
        uLampI: { value: 0 },
        uFogD: { value: 0 },
        uFog: { value: new THREE.Color(0.05, 0.06, 0.08) },
        ...(opts.occ ? { ...occUniforms(), uLampAim: { value: DESK_LAMP.aim.clone() }, uLampCone: { value: DESK_LAMP.cone.clone() } } : {}),
      },
      defines: opts.occ ? { OCC: 1 } : {},
      vertexShader: /* glsl */ `
        uniform float uCurl, uWave, uTime;
        varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        void main(){
          vUv = uv;
          vec3 p = position;
          // curl up at the right edge, and a slow ripple
          float cx = max(0.0, p.x / ${(0.5).toFixed(1)} );
          p.z += uCurl * pow(max(0.0, uv.x - 0.55) / 0.45, 2.0) * 0.18 + uWave * sin(uv.x * 6.0 + uTime * 2.0) * sin(uv.y * 4.0) * 0.015;
          vec3 n = normalize(vec3(-uCurl * 2.0 * max(0.0, uv.x - 0.55) / 0.2025 * 0.18 / ${(1).toFixed(1)}, 0.0, 1.0));
          vec4 w = modelMatrix * vec4(p, 1.0);
          vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap; uniform vec3 uKey, uKeyCol, uAmb, uLamp, uFog; uniform float uKeyI, uAlpha, uEmis, uLampI, uFogD;
        varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        #ifdef OCC
        uniform vec3 uLampAim; uniform vec2 uLampCone;
        ${OCC_GLSL}
        #endif
        void main(){
          vec4 tx = texture2D(tMap, vUv);
          vec3 n = normalize(vN);
          if(!gl_FrontFacing) n = -n;
          vec3 v = normalize(cameraPosition - vW);
          float dif = max(dot(n, uKey), 0.0);
          vec3 Ld = uLamp - vW; float ld = length(Ld); Ld /= ld;
          float lamp = max(dot(n, Ld), 0.0) * uLampI / (1.0 + 0.15 * ld * ld);
          #ifdef OCC
          lamp *= smoothstep(uLampCone.y, uLampCone.x, dot(-Ld, normalize(uLampAim - uLamp))) * occLit(vW);
          #endif
          vec3 col = tx.rgb * (uAmb + uKeyCol * (dif * uKeyI + lamp)) + tx.rgb * uEmis;
          #ifdef OCC
          col *= occAO(vW);
          #endif
          col += vec3(0.2, 0.22, 0.25) * pow(max(1.0 - abs(dot(n, v)), 0.0), 5.0) * 0.3;
          float d = length(cameraPosition - vW);
          col = mix(col, uFog, 1.0 - exp(-d * uFogD));
          gl_FragColor = vec4(col, tx.a * uAlpha);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
  get u() {
    return this.mat.uniforms;
  }
}
