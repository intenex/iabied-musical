import * as THREE from 'three';
import { clamp01, seg, hash, lerp } from '../../../kit/anim.ts';
import { fitText, drawFitted, fitWidth } from '../../../kit/fit.ts';
import { V3 } from '../copy.ts';
import { canvas, canvasTex, lacquer, brass } from './v2-props.ts';

/**
 * HIS GUESS · THE BLUEPRINT (builder C, verse 3, shot C2). The skeptic's
 * imagined self-copying factory as a MEDIUM SWITCH: a cyanotype blueprint on a
 * 1960s pull-down chart (a wooden roller with brass caps, a batten and a pull
 * ring) that unrolls in front of the curtain. Drawn the way a blueprint is
 * made (docs/15-style-fidelity.md): a Prussian-blue ground with paper fibre,
 * uneven exposure and fold creases; constant-width white line work with a
 * faint ink bleed; dimension lines with extension lines and arrowheads; drafting
 * lettering (monoline caps) for labels; a stencilled sheet title and title
 * block; border zone marks. The drawing draws itself on the words.
 *
 * What's on it (book: his design "smelts iron and copper and makes basic
 * circuits, and picks up wood and burns it for fuel"; a kiln "just from
 * clay"): a factory elevation (wood furnace and woodpile, a smoking chimney, a
 * blast-furnace smelter pouring, a beehive clay kiln, a sawtooth-roof circuit
 * shop, an assembly hall, a conveyor), an arrow BUILDS A COPY OF ITSELF to a
 * dashed small COPY of the whole factory, the 10 m dimension (AT LEAST), a
 * drafted BUILD TIME calendar whose months are crossed off, YEARS?, and the
 * title block HIS GUESS · SIZE: 10 m · TIME: YEARS? · NEVER BUILT · NOT TO SCALE.
 *
 *   const bp = new BlueprintChart(env);  group.add(bp.group)
 *   bp.draw(state)      in prepare(): redraws the sheet (skipped when nothing changed)
 *       state = { lines 0..1, labels 0..1, dim 0..1, cal 0..12 (months crossed), years 0..1,
 *                 block 0..1, stamp 0..1, copy 0..1 }
 *   bp.pose(u, t, tDown)  every sub-frame: unrolled 0..1 (the batten swings after it lands)
 *   bp.uv(x, y) → world point of a sheet coordinate (0..1 across, 0..1 down) for the camera
 *   BP = { w, h } the sheet's size (m); the group's origin is the roller's centre
 * Words: copy.ts V3.blueprint, V3.ten, V3.years, V3.months.
 */

export const BP = { w: 3.6, h: 2.4 };
const CW = 2400;
const CH = 1600;
const INK = 'rgba(246,251,255,0.94)';
/** the sheet's border: heavy outer rule, fine inner rule (px in from the edge), and the zone marks' size, which
 * must sit in the band between the two rules with a margin (at 26 px in a 22 px band they touched both) */
const RULE_OUT = 40;
const RULE_IN = 68;
const ZONE_FONT = 20;
const BLEED = 'rgba(220,236,255,0.12)';

export interface BlueprintState {
  lines: number;
  labels: number;
  dim: number;
  cal: number;
  years: number;
  block: number;
  stamp: number;
  copy: number;
}

type Pt = [number, number];
interface Stroke {
  pts: Pt[];
  dash?: boolean;
  /** window of the line-work progress in which it draws */
  a: number;
  b: number;
  w?: number;
}

const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
  [x0, y0],
];
const arcPts = (cx: number, cy: number, r: number, a0: number, a1: number, n = 24, ry = r): Pt[] => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(a0 + ((a1 - a0) * i) / n) * r, cy + Math.sin(a0 + ((a1 - a0) * i) / n) * ry] as Pt);

/** the factory's line work (canvas px), ground line at y = G; s scales it about (ox, G) */
function factory(ox: number, G: number, s: number, dash: boolean, a0: number, a1: number): Stroke[] {
  const S: Stroke[] = [];
  const T = (x: number, y: number): Pt => [ox + (x - 180) * s, G + (y - 1100) * s];
  const add = (pts: Pt[], f0: number, f1: number) => S.push({ pts: pts.map(([x, y]) => T(x, y)), dash, a: lerp(a0, a1, f0), b: lerp(a0, a1, f1) });
  add([[150, 1100], [1530, 1100]], 0, 0.08);
  // woodpile (log ends) and the wood furnace with its firebox arch
  for (let i = 0; i < 6; i++) add(arcPts(175 + (i % 3) * 22, 1088 - Math.floor(i / 3) * 21, 11, 0, Math.PI * 2, 14), 0.06 + i * 0.005, 0.1 + i * 0.005);
  add(rect(240, 900, 400, 1100), 0.08, 0.16);
  add(arcPts(320, 1100, 34, Math.PI, Math.PI * 2, 16), 0.12, 0.17);
  add([[300, 900], [300, 860], [330, 860], [330, 900]], 0.14, 0.18);
  // the chimney and its smoke
  add([[420, 1100], [432, 420], [474, 420], [486, 1100]], 0.16, 0.26);
  for (let k = 0; k < 6; k++) add([[428 + k * 0.4, 520 + k * 110], [478 - k * 0.4, 520 + k * 110]], 0.2 + k * 0.01, 0.24 + k * 0.01);
  const smoke: Pt[] = [];
  for (let i = 0; i <= 60; i++) {
    const u = i / 60;
    smoke.push([455 + u * 210 + Math.sin(u * 14) * 26 * (0.4 + u), 405 - u * 190 + Math.cos(u * 14) * 18 * (0.4 + u)]);
  }
  add(smoke, 0.24, 0.32);
  // the smelter: a tapered blast furnace with bands, a skip hoist, a pouring ladle
  add([[530, 1100], [575, 720], [665, 720], [710, 1100], [530, 1100]], 0.3, 0.4);
  for (let k = 1; k < 5; k++) {
    const y = 720 + k * 76;
    const half = 45 + (k * 76 * 45) / 380;
    add([[620 - half, y], [620 + half, y]], 0.36 + k * 0.01, 0.39 + k * 0.01);
  }
  add([[575, 720], [575, 690], [665, 690], [665, 720]], 0.38, 0.41);
  add([[730, 1100], [640, 690]], 0.4, 0.44);
  add([[724, 960], [770, 960], [762, 1000], [732, 1000], [724, 960]], 0.42, 0.46);
  add([[748, 1005], [748, 1020]], 0.45, 0.47);
  add([[748, 1030], [748, 1040]], 0.46, 0.48);
  // the clay kiln: a beehive dome with an arched door and a vent
  add(arcPts(870, 1100, 92, Math.PI, Math.PI * 2, 28, 210), 0.46, 0.56);
  add(arcPts(870, 1100, 30, Math.PI, Math.PI * 2, 14, 50), 0.52, 0.57);
  add([[860, 892], [860, 868], [880, 868], [880, 892]], 0.54, 0.58);
  // the circuit shop: a sawtooth roof, windows, a resistor zigzag on its wall (wit)
  add(rect(1000, 880, 1260, 1100), 0.56, 0.64);
  const saw: Pt[] = [[1000, 880]];
  for (let k = 0; k < 4; k++) saw.push([1000 + k * 65, 820], [1000 + (k + 1) * 65, 880]);
  add(saw, 0.6, 0.66);
  for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) add(rect(1018 + k * 62, 915 + r * 60, 1052 + k * 62, 950 + r * 60), 0.64 + (r * 4 + k) * 0.004, 0.67 + (r * 4 + k) * 0.004);
  add([[1030, 1060], [1050, 1060], [1058, 1046], [1070, 1074], [1082, 1046], [1094, 1074], [1106, 1046], [1114, 1060], [1134, 1060]], 0.66, 0.7);
  // the assembly hall: a gable and a big door
  add([[1280, 1100], [1280, 840], [1390, 770], [1500, 840], [1500, 1100]], 0.7, 0.78);
  add(rect(1340, 960, 1440, 1100), 0.75, 0.8);
  for (let k = 1; k < 5; k++) add([[1340, 960 + k * 28], [1440, 960 + k * 28]], 0.77, 0.8);
  // the conveyor along the front: belt lines and rollers
  add([[220, 1118], [1490, 1118]], 0.8, 0.9);
  add([[220, 1140], [1490, 1140]], 0.82, 0.92);
  for (let k = 0; k < 15; k++) add(arcPts(240 + k * 89, 1129, 9, 0, Math.PI * 2, 10), 0.86 + k * 0.004, 0.9 + k * 0.004);
  return S;
}

export class BlueprintChart {
  readonly group = new THREE.Group();
  private cv: HTMLCanvasElement;
  private c: CanvasRenderingContext2D;
  private paper: HTMLCanvasElement;
  private tex: THREE.CanvasTexture;
  private sheet: THREE.Mesh;
  private sheetMat: THREE.MeshStandardMaterial;
  private batten: THREE.Group;
  private key = '';
  private strokes: Stroke[];
  private copyStrokes: Stroke[];
  private stencilCv: HTMLCanvasElement;
  private stencilC: CanvasRenderingContext2D;

  constructor(readonly env: THREE.Texture) {
    [this.cv, this.c] = canvas(CW, CH);
    [this.stencilCv, this.stencilC] = canvas(1400, 260);
    this.paper = this.makePaper();
    this.strokes = factory(180, 1100, 1, false, 0, 1);
    this.copyStrokes = factory(1690, 1100, 0.3, true, 0, 1);
    this.tex = canvasTex(this.cv);
    // the sheet: its top edge at y = 0 (the roller), hanging down
    const g = new THREE.PlaneGeometry(BP.w, BP.h, 48, 24);
    g.translate(0, -BP.h / 2, 0);
    // a gentle sag and wave (the paper's own memory of the roll)
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      p.setZ(i, 0.025 * Math.sin((x / BP.w) * Math.PI * 3 + 0.5) * (-y / BP.h) + 0.03 * Math.pow(-y / BP.h, 3));
    }
    g.computeVertexNormals();
    this.sheetMat = new THREE.MeshStandardMaterial({ map: this.tex, emissiveMap: this.tex, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.32, roughness: 0.86, metalness: 0, envMap: env, envMapIntensity: 0.15, side: THREE.DoubleSide });
    this.sheet = new THREE.Mesh(g, this.sheetMat);
    this.sheet.castShadow = true;
    this.group.add(this.sheet);
    // the roller: lacquered wood with brass caps, hung on two cords from the flies
    const wood = lacquer(0x5a3a22, env, { roughness: 0.4 });
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, BP.w + 0.16, 32), wood);
    roller.rotation.z = Math.PI / 2;
    roller.position.z = -0.02;
    this.group.add(roller);
    for (const sx of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 32), brass(env));
      cap.rotation.z = Math.PI / 2;
      cap.position.set(sx * (BP.w / 2 + 0.1), 0, -0.02);
      this.group.add(cap);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 8, 6), new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.9 }));
      cord.position.set(sx * (BP.w / 2 + 0.1), 4, -0.02);
      this.group.add(cord);
    }
    // the batten and its pull ring
    this.batten = new THREE.Group();
    const bat = new THREE.Mesh(new THREE.BoxGeometry(BP.w + 0.06, 0.05, 0.03), wood);
    this.batten.add(bat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 10, 32), brass(env));
    ring.position.set(0, -0.08, 0);
    this.batten.add(ring);
    this.group.add(this.batten);
  }

  private makePaper() {
    const [cv, c] = canvas(CW, CH);
    // Prussian blue, unevenly exposed
    const g = c.createRadialGradient(CW * 0.45, CH * 0.45, 100, CW * 0.5, CH * 0.5, CW * 0.75);
    g.addColorStop(0, '#2462A6');
    g.addColorStop(0.6, '#1D5394');
    g.addColorStop(1, '#143E72');
    c.fillStyle = g;
    c.fillRect(0, 0, CW, CH);
    for (let i = 0; i < 9; i++) {
      const x = hash(i * 3.7) * CW;
      const y = hash(i * 5.3) * CH;
      const r = 200 + hash(i * 8.1) * 500;
      const rg = c.createRadialGradient(x, y, 0, x, y, r);
      const light = i % 2 === 0;
      rg.addColorStop(0, light ? 'rgba(80,140,210,0.10)' : 'rgba(8,24,60,0.14)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = rg;
      c.fillRect(0, 0, CW, CH);
    }
    // fibre: specks and short hairs
    for (let i = 0; i < 26000; i++) {
      const x = hash(i * 1.37) * CW;
      const y = hash(i * 2.71 + 9) * CH;
      c.fillStyle = i % 3 === 0 ? 'rgba(170,205,255,0.10)' : 'rgba(5,20,50,0.12)';
      c.fillRect(x, y, 1.5, 1.5);
    }
    c.lineWidth = 1;
    for (let i = 0; i < 900; i++) {
      const x = hash(i * 4.1) * CW;
      const y = hash(i * 6.7) * CH;
      const a = hash(i * 9.3) * Math.PI;
      c.strokeStyle = 'rgba(160,200,255,0.08)';
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8 + 3, x + Math.cos(a) * 16, y + Math.sin(a) * 16);
      c.stroke();
    }
    // fold creases (a highlight with a shadow beside it)
    for (const [x0, y0, x1, y1] of [
      [CW * 0.5, 0, CW * 0.5, CH],
      [0, CH * 0.5, CW, CH * 0.5],
    ]) {
      c.strokeStyle = 'rgba(150,195,255,0.10)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
      c.strokeStyle = 'rgba(5,15,40,0.14)';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(x0 + (x0 === x1 ? 4 : 0), y0 + (y0 === y1 ? 4 : 0));
      c.lineTo(x1 + (x0 === x1 ? 4 : 0), y1 + (y0 === y1 ? 4 : 0));
      c.stroke();
    }
    // the border: a heavy outer rule and a fine inner one, with zone marks
    c.strokeStyle = INK;
    c.lineWidth = 6;
    const O = RULE_OUT;
    const I = RULE_IN;
    const mid = (O + I) / 2;
    c.strokeRect(O, O, CW - 2 * O, CH - 2 * O);
    c.lineWidth = 2;
    c.strokeRect(I, I, CW - 2 * I, CH - 2 * I);
    c.font = `500 ${ZONE_FONT}px "Martian Mono"`;
    c.fillStyle = INK;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 0; i < 6; i++) {
      const x = I + ((CW - 2 * I) * (i + 0.5)) / 6;
      c.fillText(String(i + 1), x, mid);
      c.fillText(String(i + 1), x, CH - mid);
      if (i) {
        c.beginPath();
        c.moveTo(I + ((CW - 2 * I) * i) / 6, O);
        c.lineTo(I + ((CW - 2 * I) * i) / 6, I);
        c.moveTo(I + ((CW - 2 * I) * i) / 6, CH - I);
        c.lineTo(I + ((CW - 2 * I) * i) / 6, CH - O);
        c.stroke();
      }
    }
    for (let i = 0; i < 4; i++) {
      const y = I + ((CH - 2 * I) * (i + 0.5)) / 4;
      c.fillText('ABCD'[i], mid, y);
      c.fillText('ABCD'[i], CW - mid, y);
    }
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    return cv;
  }

  /** a white polyline drawn up to fraction r of its length (with a faint ink bleed) */
  private stroke(pts: Pt[], r: number, dash = false, w = 4.6) {
    if (r <= 0) return;
    const c = this.c;
    let L = 0;
    for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const want = L * clamp01(r);
    const path = new Path2D();
    path.moveTo(pts[0][0], pts[0][1]);
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (acc + d >= want) {
        const u = (want - acc) / Math.max(1e-6, d);
        path.lineTo(lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u));
        break;
      }
      path.lineTo(pts[i][0], pts[i][1]);
      acc += d;
    }
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.setLineDash(dash ? [14, 10] : []);
    c.strokeStyle = BLEED;
    c.lineWidth = w * 2.2;
    c.stroke(path);
    c.strokeStyle = INK;
    c.lineWidth = w;
    c.stroke(path);
    c.setLineDash([]);
  }

  private arrowHead(x: number, y: number, ang: number, s = 22) {
    const c = this.c;
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - Math.cos(ang - 0.28) * s, y - Math.sin(ang - 0.28) * s);
    c.lineTo(x - Math.cos(ang + 0.28) * s, y - Math.sin(ang + 0.28) * s);
    c.closePath();
    c.fill();
  }

  /** drafting lettering (monoline caps), fitted to a box */
  private letter(text: string, box: { x: number; y: number; w: number; h: number }, id: string, a = 1, align: 'left' | 'center' | 'right' = 'left', weight = 500) {
    if (a <= 0.01) return;
    const c = this.c;
    c.save();
    c.globalAlpha = a;
    c.fillStyle = INK;
    drawFitted(c, fitText(c, text, box, { id: `quiz/v3/bp/${id}`, family: 'Martian Mono', weight, maxSize: box.h * 0.9, minSize: 10, upper: true, tracking: 0.06, align, padding: 2 }));
    c.restore();
  }

  /** stencilled caps: drawn offscreen, bridges cut through the letters, then laid down */
  private stencil(text: string, box: { x: number; y: number; w: number; h: number }, id: string, a = 1) {
    if (a <= 0.01) return;
    const s = this.stencilC;
    const sw = this.stencilCv.width;
    const sh = this.stencilCv.height;
    s.clearRect(0, 0, sw, sh);
    const size = fitWidth(s, text.toUpperCase(), Math.min(sw - 20, box.w * (sw / box.w)), { id: `quiz/v3/bp/${id}`, family: 'Big Shoulders Display', weight: 900, maxSize: Math.min(sh * 0.86, (box.h * sw) / box.w), minSize: 12, tracking: 0.12 });
    s.font = `900 ${size}px "Big Shoulders Display"`;
    (s as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${size * 0.12}px`;
    s.fillStyle = '#fff';
    s.textBaseline = 'middle';
    s.textAlign = 'left';
    const str = text.toUpperCase();
    s.fillText(str, 10, sh / 2);
    // the bridges: a thin gap through each letter's middle
    s.globalCompositeOperation = 'destination-out';
    let x = 10;
    for (const ch of str) {
      const w = s.measureText(ch).width;
      if (ch !== ' ' && !'ILT1-·:.'.includes(ch)) s.fillRect(x + w * 0.46, sh / 2 - size * 0.55, Math.max(2, size * 0.07), size * 1.1);
      x += w + size * 0.12;
    }
    s.globalCompositeOperation = 'source-over';
    (s as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    const used = Math.min(sw, x + 10);
    const k = Math.min(box.w / used, box.h / sh);
    const c = this.c;
    c.save();
    c.globalAlpha = a * 0.95;
    c.drawImage(this.stencilCv, 0, 0, used, sh, box.x, box.y + (box.h - sh * k) / 2, used * k, sh * k);
    c.restore();
  }

  /** redraw the sheet (prepare only) */
  draw(s: BlueprintState) {
    const key = Object.values(s)
      .map((v) => v.toFixed(3))
      .join('|');
    if (key === this.key) return;
    this.key = key;
    const c = this.c;
    const B = V3.blueprint;
    c.drawImage(this.paper, 0, 0);
    // the sheet title (stencil) and ELEVATION
    this.stencil(B.title, { x: 110, y: 96, w: 900, h: 96 }, 'title', clamp01(s.lines * 4));
    this.stroke([[110, 205], [1010, 205]], s.lines * 3);
    // the factory
    for (const st of this.strokes) this.stroke(st.pts, seg(s.lines, st.a, st.b), st.dash, st.w);
    // the labels with leader lines (in a staggered row above the buildings)
    const labels: [string, number, number, number, number][] = [
      [B.parts[0], 120, 760, 320, 900],
      [B.parts[1], 500, 600, 620, 720],
      [B.parts[2], 790, 760, 870, 890],
      [B.parts[3], 990, 700, 1130, 820],
      [B.parts[4], 1290, 640, 1390, 770],
    ];
    labels.forEach(([txt, x, y, tx, ty], i) => {
      const a = clamp01((s.labels - i * 0.15) / 0.2);
      if (a <= 0) return;
      const w = i === 1 ? 420 : 300;
      this.letter(txt, { x, y: y - 52, w: w + 40, h: 48 }, `label${i}`, a, 'left', 600);
      c.save();
      c.globalAlpha = a;
      this.stroke([[x + 20, y + 2], [tx, ty - 8]], a, false, 2.6);
      c.fillStyle = INK;
      c.beginPath();
      c.arc(tx, ty - 8, 5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });
    // the copy: an arrow over the top and the dashed small factory
    if (s.copy > 0) {
      const arc: Pt[] = [];
      for (let i = 0; i <= 30; i++) {
        const u = i / 30;
        arc.push([1440 + u * 380, 760 - Math.sin(u * Math.PI) * 170]);
      }
      this.stroke(arc, s.copy * 1.6, false, 3);
      if (s.copy > 0.62) this.arrowHead(1820, 760, Math.PI * 0.42);
      {
        // beside the arrowhead, above the dashed copy (two lines of drafting caps)
        const a2 = clamp01((s.copy - 0.3) / 0.3);
        if (a2 > 0.01) {
          c.save();
          c.globalAlpha = a2;
          c.fillStyle = INK;
          drawFitted(c, fitText(c, B.copyArrow, { x: 1880, y: 700, w: 400, h: 110 }, { id: 'quiz/v3/bp/copyArrow', family: 'Martian Mono', weight: 600, maxSize: 46, minSize: 12, upper: true, tracking: 0.06, align: 'left', maxLines: 2, lineHeight: 1.15, padding: 2 }));
          c.restore();
        }
      }
      for (const st of this.copyStrokes) this.stroke(st.pts, clamp01((s.copy - 0.4) / 0.6) * 1.2 - st.a * 0.2, true, 2.4);
      this.stencil(B.copy, { x: 1810, y: 1140, w: 160, h: 56 }, 'copy', clamp01((s.copy - 0.7) / 0.3));
    }
    // the 10 m dimension: extension lines, the line with arrowheads, the figure in a gap, AT LEAST
    if (s.dim > 0) {
      const d = s.dim;
      this.stroke([[180, 1160], [180, 1300]], d * 3, false, 2);
      this.stroke([[1500, 1160], [1500, 1300]], d * 3, false, 2);
      const mid = 840;
      const r = clamp01(d * 1.6);
      this.stroke([[mid - 110, 1270], [180 + 4, 1270]], r, false, 2.4);
      this.stroke([[mid + 110, 1270], [1500 - 4, 1270]], r, false, 2.4);
      if (r >= 1) {
        this.arrowHead(184, 1270, Math.PI);
        this.arrowHead(1496, 1270, 0);
      }
      this.stencil(V3.ten, { x: mid - 100, y: 1232, w: 200, h: 78 }, 'ten', clamp01((d - 0.35) / 0.25));
      this.letter(B.atLeast, { x: mid - 140, y: 1318, w: 280, h: 40 }, 'atLeast', clamp01((d - 0.7) / 0.3), 'center');
    }
    // the drafted calendar: a 4 × 3 grid of months, crossed off on "years of toil"; YEARS? beneath
    const cx = 1680;
    const cy = 150;
    const cw = 600;
    const chh = 330;
    if (s.cal > 0 || s.years > 0 || s.lines > 0.9) {
      const ca = clamp01((s.lines - 0.9) / 0.1);
      c.save();
      c.globalAlpha = Math.max(ca, s.cal > 0 ? 1 : 0);
      this.stroke(rect(cx, cy, cx + cw, cy + chh), 1, false, 2.4);
      this.stroke([[cx, cy + 60], [cx + cw, cy + 60]], 1, false, 2);
      this.letter(B.calendar, { x: cx + 10, y: cy + 8, w: cw - 20, h: 46 }, 'calendar', 1, 'center', 600);
      const gw = cw / 4;
      const gh = (chh - 60) / 3;
      for (let i = 0; i < 12; i++) {
        const gx = cx + (i % 4) * gw;
        const gy = cy + 60 + Math.floor(i / 4) * gh;
        if (i % 4) this.stroke([[gx, gy], [gx, gy + gh]], 1, false, 1.5);
        if (i >= 4 && i % 4 === 0) this.stroke([[cx, gy], [cx + cw, gy]], 1, false, 1.5);
        this.letter(V3.months[i], { x: gx + 8, y: gy + 6, w: gw - 16, h: 36 }, `m${i}`, 1, 'center');
        const xr = clamp01(s.cal - i);
        if (xr > 0) {
          this.stroke([[gx + 16, gy + 46], [gx + gw - 16, gy + gh - 10]], xr * 2, false, 3);
          this.stroke([[gx + gw - 16, gy + 46], [gx + 16, gy + gh - 10]], xr * 2 - 1, false, 3);
        }
      }
      c.restore();
    }
    if (s.years > 0) {
      this.stencil(V3.years, { x: cx + 60, y: cy + chh + 30, w: cw - 120, h: 150 }, 'years', s.years);
      // a draftsman's ring round it
      const ring = arcPts(cx + cw / 2, cy + chh + 105, cw * 0.46, -2.4, -2.4 + Math.PI * 2.1, 48, 92);
      this.stroke(ring, clamp01((s.years - 0.3) / 0.7), false, 3);
    }
    // the title block (bottom right): cells drawn, then filled
    if (s.block > 0) {
      const bx = 1640;
      const by = 1180;
      const bw = 680;
      const bh = 340;
      const b = s.block;
      this.stroke(rect(bx, by, bx + bw, by + bh), b * 1.5, false, 3);
      this.stroke([[bx, by + 120], [bx + bw, by + 120]], b * 2 - 0.3, false, 2);
      this.stroke([[bx, by + 200], [bx + bw, by + 200]], b * 2 - 0.4, false, 2);
      this.stroke([[bx, by + 280], [bx + bw, by + 280]], b * 2 - 0.5, false, 2);
      this.stroke([[bx + bw / 2, by + 120], [bx + bw / 2, by + 280]], b * 2 - 0.6, false, 2);
      this.stroke([[bx + bw / 3, by + 280], [bx + bw / 3, by + bh]], b * 2 - 0.7, false, 2);
      this.stroke([[bx + (bw * 2) / 3, by + 280], [bx + (bw * 2) / 3, by + bh]], b * 2 - 0.7, false, 2);
      const fa = clamp01((b - 0.5) / 0.3);
      const K = B.block;
      this.stencil(K.head, { x: bx + 20, y: by + 12, w: bw - 40, h: 100 }, 'head', fa);
      this.letter(K.size, { x: bx + 14, y: by + 132, w: bw / 2 - 28, h: 56 }, 'size', fa);
      this.letter(K.time, { x: bx + bw / 2 + 14, y: by + 132, w: bw / 2 - 28, h: 56 }, 'time', s.years > 0.3 ? 1 : 0);
      this.letter(K.scale, { x: bx + bw / 2 + 14, y: by + 212, w: bw / 2 - 28, h: 56 }, 'scale', fa);
      this.letter(K.drawn, { x: bx + 10, y: by + 290, w: bw / 3 - 20, h: 40 }, 'drawn', fa);
      this.letter(K.rev, { x: bx + bw / 3 + 10, y: by + 290, w: bw / 3 - 20, h: 40 }, 'rev', fa, 'center');
      this.letter(K.sheet, { x: bx + (bw * 2) / 3 + 10, y: by + 290, w: bw / 3 - 20, h: 40 }, 'sheet', fa, 'right');
      // NEVER BUILT: stamped in last, on "toil"
      if (s.stamp > 0) this.stencil(K.status, { x: bx + 14, y: by + 206, w: bw / 2 - 28, h: 68 }, 'status', s.stamp);
    }
    this.tex.needsUpdate = true;
  }

  /** pose: u = unrolled 0..1; the batten swings a little after it lands at tDown */
  pose(u: number, t: number, tDown: number) {
    const e = clamp01(u);
    this.sheet.visible = e > 0.002;
    this.sheet.scale.y = Math.max(0.002, e);
    this.tex.repeat.set(1, Math.max(0.002, e));
    this.tex.offset.set(0, 1 - Math.max(0.002, e));
    const sw = t > tDown ? Math.exp(-(t - tDown) / 0.5) * Math.sin((t - tDown) * 9) : 0;
    this.batten.position.set(0, -BP.h * e - 0.02, 0.03 + sw * 0.03);
    this.batten.rotation.x = sw * 0.05;
  }

  /** world point of a sheet coordinate (x 0..1 across, y 0..1 down from the top), fully unrolled */
  uv(x: number, y: number, out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, false);
    return out.set((x - 0.5) * BP.w, -y * BP.h, 0.02).applyMatrix4(this.group.matrixWorld);
  }
}
