import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { loadCanvasFonts, CF } from '../../../heroes/ic-studio.ts';
import { INTRO } from '../copy.ts';
import { SH } from '../palette.ts';

/**
 * THE TASK AS A DOCUMENT (builder A; intro "The task, the most famous unsolved problem in mathematics."): an
 * engraved plate from an 1859 journal, a medium switch inside the control room. The plate shows the critical
 * strip of the zeta function hatched in fine engraved lines, the critical line σ = ½ hand-coloured in gold (the
 * film's colour for the famous problem), the first five zeros as open circles with their heights in German
 * decimal commas, the trivial zeros at −2 and −4, the pole at 1, the plate mark pressed into cream laid paper
 * with foxing. The caption ends in a question mark: the hypothesis. A job ticket is clipped to its corner
 * (TASK … PRIORITY: HYPE). It slides across the bench into the pool of a desk lamp.
 *
 *   const plate = await RiemannPlate.create(cin);  group.add(plate.group);   // place group on the bench top
 *   plate.update({ slide: 0..1, lamp: 0..1 });
 *   plate.anchor('line' | 'zero0'..'zero4' | 'ticket' | 'center') -> world point
 */

const PAGE = { w: 0.3, h: 0.42 };
/** the job ticket under its binder clip at the page's top right: its centre x (page metres from the centre), how far
 *  down from the top edge, its turn (sweep 7: x was PAGE.w / 2 − 0.035, which hung 2.5 cm of it off the page's edge,
 *  where a shadow band split it and PRIORITY read cut) */
const TICKET = { x: PAGE.w / 2 - 0.068, down: 0.06, yaw: -0.09 };
/** the page's curl (m): its sides lift by `side` × x² and its top-right corner by `corner` × (x·y)² more (x, y from −1
 *  to 1 across the page); the page sits `y0` over the desk. The ticket lies on it, `gap` above (sweep 7: it lay flat at
 *  4 mm, and the curled corner rose through its right half) */
const PAGE_CURL = { side: 0.004, corner: 0.006, y0: 0.0015, gap: 0.0012 };
/** the page's surface height (over the desk) at page point (x, z) in metres from its centre (z toward the bottom edge) */
function pageLift(x: number, z: number) {
  const u = x / (PAGE.w / 2);
  const v = -z / (PAGE.h / 2);
  return PAGE_CURL.y0 + PAGE_CURL.side * u * u + PAGE_CURL.corner * Math.max(0, u * v) ** 2;
}
const PX = { w: 1500, h: 2100 };
const INK = '#241C14';
const PAPER = '#EDE3CB';

/** plate-space (σ, t) to canvas px, inside the plate mark */
const PLATE = { x0: 210, y0: 330, x1: 1290, y1: 1700 };
const SIG = { min: -4.6, max: 2.2 };
const T = { min: -4, max: 36 };
const sx = (s: number) => PLATE.x0 + 70 + ((s - SIG.min) / (SIG.max - SIG.min)) * (PLATE.x1 - PLATE.x0 - 140);
const ty = (t: number) => PLATE.y1 - 70 - ((t - T.min) / (T.max - T.min)) * (PLATE.y1 - PLATE.y0 - 140);
/** how much heavier the engraving's lines run than they were cut (sweep 8: hairlines minified to grey on the lit page) */
const INK_K = 2;
const ZEROS = [14.1347, 21.022, 25.0109, 30.4249, 32.9351];
/** the zeros' height labels keep this far (canvas px) inside the plate's right border */
const ZERO_LABEL_INSET = 18;

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** a hand-engraved line: a slight wobble and a swelling width */
function graver(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, seed: number) {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 18));
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const wob = (hash(seed + i * 1.7) - 0.5) * 0.9;
    const x = x0 + (x1 - x0) * u + wob;
    const y = y0 + (y1 - y0) * u + wob;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.lineWidth = w * INK_K;
  c.stroke();
}

function drawPlate(c: CanvasRenderingContext2D) {
  const W = PX.w;
  const H = PX.h;
  // laid paper: cream, chain lines, fibre, foxing, darker edges
  c.fillStyle = PAPER;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 6000; i++) {
    const x = hash(i * 3.1) * W;
    const y = hash(i * 7.7) * H;
    c.fillStyle = `rgba(120,95,60,${0.03 + hash(i) * 0.05})`;
    c.fillRect(x, y, 1 + hash(i * 2.3) * 3, 1);
  }
  c.strokeStyle = 'rgba(140,115,80,0.06)';
  c.lineWidth = 2;
  for (let x = 40; x < W; x += 62) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, H);
    c.stroke();
  }
  for (let i = 0; i < 90; i++) {
    const r = 3 + hash(i * 5.1) * 16;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(150,100,50,0.22)');
    g.addColorStop(1, 'rgba(150,100,50,0)');
    c.save();
    c.translate(hash(i * 9.3) * W, hash(i * 4.4) * H);
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  const edge = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.75);
  edge.addColorStop(0, 'rgba(110,80,40,0)');
  edge.addColorStop(1, 'rgba(110,80,40,0.28)');
  c.fillStyle = edge;
  c.fillRect(0, 0, W, H);
  // the running head and the paper's title
  c.fillStyle = INK;
  let r = fitText(c, INTRO.plate.journal, { x: 120, y: 70, w: W - 240, h: 60 }, { id: 'sixteen/intro/plate-journal', family: CF.serif, weight: 500, maxSize: 30, minSize: 14, align: 'center', tracking: 0.12, maxLines: 1 });
  drawFitted(c, r);
  c.fillRect(160, 142, W - 320, 2);
  r = fitText(c, INTRO.plate.title, { x: 160, y: 160, w: W - 320, h: 70 }, { id: 'sixteen/intro/plate-title', family: CF.serifIt, weight: 500, italic: true, maxSize: 46, minSize: 20, align: 'center', maxLines: 1 });
  drawFitted(c, r);
  r = fitText(c, INTRO.plate.author, { x: 160, y: 232, w: W - 320, h: 50 }, { id: 'sixteen/intro/plate-author', family: CF.serif, weight: 500, maxSize: 30, minSize: 14, align: 'center', tracking: 0.25, maxLines: 1 });
  drawFitted(c, r);
  // the plate mark: the pressed rectangle (a faint tone inside, a shadowed bevel)
  c.fillStyle = 'rgba(120,90,50,0.1)';
  c.fillRect(PLATE.x0, PLATE.y0, PLATE.x1 - PLATE.x0, PLATE.y1 - PLATE.y0);
  c.strokeStyle = 'rgba(50,36,20,0.7)';
  c.lineWidth = 5;
  c.strokeRect(PLATE.x0, PLATE.y0, PLATE.x1 - PLATE.x0, PLATE.y1 - PLATE.y0);
  c.strokeStyle = 'rgba(255,250,235,0.6)';
  c.lineWidth = 2;
  c.strokeRect(PLATE.x0 + 4, PLATE.y0 + 4, PLATE.x1 - PLATE.x0 - 8, PLATE.y1 - PLATE.y0 - 8);
  r = fitText(c, INTRO.plate.plateNo, { x: PLATE.x0 + 30, y: PLATE.y0 + 20, w: 220, h: 60 }, { id: 'sixteen/intro/plate-no', family: CF.serifIt, weight: 500, italic: true, maxSize: 44, minSize: 18, align: 'left', maxLines: 1 });
  c.fillStyle = INK;
  drawFitted(c, r);
  // the blank field left of the axis: an engraver's fine tone, the formula cut large in it (sweep 8: half the plate was empty)
  c.save();
  c.beginPath();
  c.rect(PLATE.x0 + 8, PLATE.y0 + 8, sx(0) - PLATE.x0 - 40, PLATE.y1 - PLATE.y0 - 16);
  c.clip();
  c.strokeStyle = INK;
  for (let y = PLATE.y0 + 8; y < PLATE.y1; y += 10) {
    c.globalAlpha = 0.16 + 0.12 * Math.sin(y * 0.004);
    graver(c, PLATE.x0, y, sx(0), y, 0.55, y);
  }
  c.globalAlpha = 1;
  c.restore();
  c.fillStyle = PAPER;
  c.fillRect(PLATE.x0 + 70, PLATE.y0 + 190, sx(0) - PLATE.x0 - 150, 360);
  c.strokeStyle = INK;
  c.lineWidth = 3;
  c.strokeRect(PLATE.x0 + 70, PLATE.y0 + 190, sx(0) - PLATE.x0 - 150, 360);
  c.fillStyle = INK;
  r = fitText(c, INTRO.plate.formula, { x: PLATE.x0 + 100, y: PLATE.y0 + 215, w: sx(0) - PLATE.x0 - 210, h: 170 }, { id: 'sixteen/intro/plate-formula', family: CF.serifIt, weight: 500, italic: true, maxSize: 130, minSize: 48, align: 'center', valign: 'middle' });
  drawFitted(c, r);
  r = fitText(c, INTRO.plate.formula2, { x: PLATE.x0 + 100, y: PLATE.y0 + 385, w: sx(0) - PLATE.x0 - 210, h: 140 }, { id: 'sixteen/intro/plate-formula2', family: CF.serifIt, weight: 500, italic: true, maxSize: 96, minSize: 40, align: 'center', valign: 'middle' });
  drawFitted(c, r);
  // the critical strip 0 ≤ σ ≤ 1: fine engraved hatching, denser near the line (shading toward it)
  c.save();
  c.beginPath();
  c.rect(sx(0), ty(T.max - 0.5), sx(1) - sx(0), ty(T.min + 0.5) - ty(T.max - 0.5));
  c.clip();
  c.strokeStyle = INK;
  const top = ty(T.max);
  const bot = ty(T.min);
  for (let k = -60; k < 200; k++) {
    const x = sx(0) + k * 7.5;
    const d = Math.abs(x - sx(0.5)) / (sx(1) - sx(0.5));
    graver(c, x, bot, x + (bot - top) * 0.62, top, 0.9 + 1.1 * (1 - Math.min(1, d)), k);
  }
  c.restore();
  // the axes, ticks and numerals
  c.strokeStyle = INK;
  c.fillStyle = INK;
  graver(c, sx(SIG.min + 0.15), ty(0), sx(SIG.max - 0.1), ty(0), 3.2, 1);
  graver(c, sx(0), ty(T.min + 0.5), sx(0), ty(T.max - 0.2), 3.2, 2);
  graver(c, sx(1), ty(T.min + 0.5), sx(1), ty(T.max - 0.2), 1.6, 3);
  c.font = `500 44px "${CF.serif}"`;
  c.textAlign = 'right';
  c.textBaseline = 'middle';
  for (let t = 5; t <= 35; t += 5) {
    graver(c, sx(0) - 14, ty(t), sx(0), ty(t), 2.2, t);
    c.fillText(String(t), sx(0) - 22, ty(t));
  }
  c.textAlign = 'center';
  c.textBaseline = 'top';
  for (const s of [-4, -3, -2, -1, 1, 2]) {
    graver(c, sx(s), ty(0), sx(s), ty(0) + 14, 2.2, s + 40);
    c.fillText(String(s), sx(s), ty(0) + 22);
  }
  c.font = `500 italic 56px "${CF.serifIt}"`;
  // above the axis: below it, it sat on the "2" tick's numeral
  c.textBaseline = 'bottom';
  c.fillText(INTRO.plate.re, sx(SIG.max - 0.25), ty(0) - 12);
  c.textBaseline = 'middle';
  c.fillText(INTRO.plate.im, sx(0) + 34, ty(T.max - 0.6));
  // the trivial zeros (dots) and the pole at 1 (a cross)
  for (const s of [-2, -4]) {
    c.beginPath();
    c.arc(sx(s), ty(0), 8, 0, Math.PI * 2);
    c.fill();
  }
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(sx(1) - 11, ty(0) - 11);
  c.lineTo(sx(1) + 11, ty(0) + 11);
  c.moveTo(sx(1) + 11, ty(0) - 11);
  c.lineTo(sx(1) - 11, ty(0) + 11);
  c.stroke();
  // THE CRITICAL LINE σ = ½: hand-coloured gold over the engraving
  c.strokeStyle = '#B8862A';
  c.lineWidth = 9;
  c.beginPath();
  c.moveTo(sx(0.5), ty(T.min + 0.6));
  c.lineTo(sx(0.5), ty(T.max - 0.3));
  c.stroke();
  c.strokeStyle = 'rgba(255,216,119,0.85)';
  c.lineWidth = 4;
  c.stroke();
  c.fillStyle = INK;
  c.font = `500 italic 50px "${CF.serifIt}"`;
  c.textAlign = 'center';
  c.fillText(INTRO.plate.half, sx(0.5), ty(T.min + 0.5) + 30);
  // the zeros: open circles on the line, leaders out to their heights
  c.strokeStyle = INK;
  c.font = `500 46px "${CF.serif}"`;
  c.textAlign = 'left';
  ZEROS.forEach((z, i) => {
    const x = sx(0.5);
    const y = ty(z);
    c.lineWidth = 3;
    c.fillStyle = PAPER;
    c.beginPath();
    c.arc(x, y, 12, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    graver(c, x + 16, y, sx(1.55), y, 1.2, 70 + i);
    c.fillStyle = INK;
    // measured, not assumed: in ja and zh-Hans the serif's digits are wider and 46 px ran 17 px past the plate's border
    // (sweep 9); shrink to the room left between the leader's end and the border
    const label = INTRO.plate.zeros[i];
    const room = PLATE.x1 - ZERO_LABEL_INSET - sx(1.62);
    const wide = c.measureText(label).width;
    if (wide > room) {
      c.save();
      c.font = `500 ${Math.floor((46 * room) / wide)}px "${CF.serif}"`;
      c.fillText(label, sx(1.62), y);
      c.restore();
    } else c.fillText(label, sx(1.62), y);
  });
  // the caption under the plate (the hypothesis, as a question)
  r = fitText(c, INTRO.plate.caption, { x: 170, y: PLATE.y1 + 40, w: W - 340, h: 120 }, { id: 'sixteen/intro/plate-caption', family: CF.serifIt, weight: 500, italic: true, maxSize: 46, minSize: 20, align: 'center', maxLines: 2 });
  c.fillStyle = INK;
  drawFitted(c, r);
  // page number
  c.font = `300 30px "${CF.serif}"`;
  c.textAlign = 'center';
  c.fillText(INTRO.plate.page, W / 2, H - 90);
}

function drawTicket(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = '#F1EEE4';
  c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(61,255,122,0.18)';
  c.fillRect(0, 0, w, h * 0.16);
  c.strokeStyle = 'rgba(26,29,26,0.5)';
  c.lineWidth = 3;
  c.strokeRect(10, 10, w - 20, h - 20);
  c.fillStyle = SH.ink;
  const rows = [INTRO.ticket.job, INTRO.ticket.task, INTRO.ticket.priority];
  const boxes = [
    { x: 30, y: 26, w: w - 60, h: h * 0.16 - 20 },
    { x: 30, y: h * 0.22, w: w - 60, h: h * 0.42 },
    { x: 30, y: h * 0.68, w: w - 60, h: h * 0.22 },
  ];
  rows.forEach((t, i) => {
    const r = fitText(c, t, boxes[i], { id: `sixteen/intro/ticket-${i}`, family: CF.mono, weight: 500, maxSize: i === 2 ? 64 : 40, minSize: 14, align: 'left', valign: 'middle', maxLines: i === 1 ? 3 : 1, upper: true });
    drawFitted(c, r);
  });
  // a rubber stamp circle around PRIORITY: HYPE
  c.strokeStyle = 'rgba(200,40,30,0.75)';
  c.lineWidth = 6;
  c.beginPath();
  c.ellipse(w * 0.52, h * 0.79, w * 0.46, h * 0.12, -0.04, 0, Math.PI * 2);
  c.stroke();
}

function tex(cv: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export class RiemannPlate {
  readonly group = new THREE.Group();
  /** the page (it slides) */
  readonly page = new THREE.Group();
  private lamp: THREE.SpotLight;
  private bulbMat: THREE.MeshBasicMaterial;

  static async create(cin: Cinema) {
    await loadCanvasFonts();
    return new RiemannPlate(cin);
  }

  private constructor(cin: Cinema) {
    const cv = document.createElement('canvas');
    cv.width = PX.w;
    cv.height = PX.h;
    drawPlate(cv.getContext('2d')!);
    // a page with a slight curl (lifted corners)
    const g = new THREE.PlaneGeometry(PAGE.w, PAGE.h, 24, 32);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / (PAGE.w / 2);
      const y = pos.getY(i) / (PAGE.h / 2);
      pos.setZ(i, PAGE_CURL.side * (x * x) + PAGE_CURL.corner * Math.max(0, x * y) ** 2);
    }
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ map: tex(cv), roughness: 0.88, metalness: 0 });
    m.envMap = cin.envMap;
    m.envMapIntensity = 0.03;
    const mesh = new THREE.Mesh(g, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = PAGE_CURL.y0;
    this.page.add(mesh);
    // the job ticket under a binder clip at the top-right corner
    const tc = document.createElement('canvas');
    tc.width = 600;
    tc.height = 700;
    drawTicket(tc.getContext('2d')!, 600, 700);
    const tm = new THREE.MeshStandardMaterial({ map: tex(tc), roughness: 0.8 });
    tm.envMap = cin.envMap;
    tm.envMapIntensity = 0.03;
    // the ticket follows the page's curl, PAGE_CURL.gap above it
    const tg = new THREE.PlaneGeometry(0.12, 0.14, 12, 14);
    const tp = tg.attributes.position as THREE.BufferAttribute;
    const cy = Math.cos(TICKET.yaw), sy = Math.sin(TICKET.yaw);
    for (let i = 0; i < tp.count; i++) {
      const px = tp.getX(i), py = tp.getY(i);
      const wx = TICKET.x + px * cy - py * sy;
      const wz = -PAGE.h / 2 + TICKET.down - (px * sy + py * cy);
      tp.setZ(i, pageLift(wx, wz) + PAGE_CURL.gap);
    }
    tg.computeVertexNormals();
    const ticket = new THREE.Mesh(tg, tm);
    ticket.rotation.x = -Math.PI / 2;
    ticket.rotation.z = TICKET.yaw;
    ticket.position.set(TICKET.x, 0, -PAGE.h / 2 + TICKET.down);
    ticket.name = 'ticket';
    this.page.add(ticket);
    const clipM = new THREE.MeshStandardMaterial({ color: '#0c0c0d', metalness: 0.6, roughness: 0.3 });
    clipM.envMap = cin.envMap;
    clipM.envMapIntensity = 0.4;
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.025), clipM);
    clip.position.set(TICKET.x + 0.005, 0.008, -PAGE.h / 2 + 0.003);
    this.page.add(clip);
    this.group.add(this.page);
    // the desk lamp: a weighted base, two arms, a conical shade, a warm bulb; a real spot on the page
    const lampM = new THREE.MeshStandardMaterial({ color: '#1d2a24', metalness: 0.3, roughness: 0.4 });
    lampM.envMap = cin.envMap;
    lampM.envMapIntensity = 0.3;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.025, 24), lampM);
    base.position.set(-0.32, 0.0125, -0.12);
    const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.36, 8), lampM);
    arm1.position.set(-0.3, 0.18, -0.12);
    arm1.rotation.z = -0.25;
    const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.32, 8), lampM);
    arm2.position.set(-0.16, 0.36, -0.1);
    arm2.rotation.z = -1.2;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.12, 24, 1, true), lampM);
    shade.material = lampM.clone();
    (shade.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    shade.position.set(-0.03, 0.4, -0.08);
    shade.rotation.z = 0.5;
    this.bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.3, 1.5), toneMapped: false });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), this.bulbMat);
    bulb.position.set(-0.015, 0.37, -0.08);
    this.group.add(base, arm1, arm2, shade, bulb);
    this.lamp = new THREE.SpotLight('#FFD2A0', 0.3, 2.5, 0.8, 0.7, 2);
    this.lamp.position.set(-0.01, 0.36, -0.08);
    this.lamp.target.position.set(0.05, 0, 0.02);
    this.group.add(this.lamp, this.lamp.target);
  }

  /** slide 0 = off the edge of the lamp's pool (left) .. 1 = settled under the lamp; lamp 0..1 */
  update(o: { slide?: number; lamp?: number }) {
    const s = o.slide ?? 1;
    this.page.position.set((1 - s) * -0.5, 0, (1 - s) * 0.05);
    this.page.rotation.y = (1 - s) * 0.25 + 0.06;
    const l = o.lamp ?? 1;
    this.lamp.intensity = 0.3 * l;
    this.bulbMat.color.setRGB(3 * l, 2.3 * l, 1.5 * l);
  }

  anchor(name: 'line' | 'zero0' | 'zero1' | 'zero2' | 'zero3' | 'zero4' | 'ticket' | 'center') {
    const toLocal = (px: number, py: number) => new THREE.Vector3((px / PX.w - 0.5) * PAGE.w, 0.003, (py / PX.h - 0.5) * PAGE.h);
    let p: THREE.Vector3;
    if (name === 'center') p = new THREE.Vector3(0, 0.003, 0);
    else if (name === 'ticket') p = new THREE.Vector3(TICKET.x, 0.005, -PAGE.h / 2 + TICKET.down);
    else if (name === 'line') p = toLocal(sx(0.5), ty(20));
    else p = toLocal(sx(0.5), ty(ZEROS[Number(name.slice(4))]));
    this.page.updateWorldMatrix(true, false);
    return p.applyMatrix4(this.page.matrixWorld);
  }
}
