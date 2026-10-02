import * as THREE from 'three';
import { clamp01, seg, hash, lerp, smooth } from '../../../kit/anim.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { V3 } from '../copy.ts';
import { canvas, canvasTex } from './v2-props.ts';
import { lawnTexture } from './v3-lawn.ts';

/**
 * PLATE 9 · THE ALGAE CELL (builder C, verse 3, shot E). A MEDIUM SWITCH to a
 * 1960s textbook colour plate (docs/15-style-fidelity.md): an open book, the
 * right-hand page a colour plate of one green alga (a Chlamydomonas-like cell:
 * two flagella, a cup-shaped chloroplast with its lamellae and pyrenoid, an
 * orange eyespot, the nucleus with its chromatin, ribosomes strung along the
 * membranes, two little vacuoles), the left-hand page the chapter's text.
 *
 * How it reads as print, not a tint: the art is drawn in continuous tone on a
 * canvas, then the page shader SEPARATES it into cyan, magenta, yellow and
 * black and prints each as a rotated dot screen (15°, 75°, 0°, 45°) on cream
 * stock with paper fibre, with the plates a hair out of register; the type is
 * printed solid (its own plate) with a little ink spread; the page bends into
 * the gutter with a soft shadow. The cell divides on "copy": the outline
 * pinches, the chloroplast and nucleus split, two cells (fig. a, fig. b).
 *
 *   const pl = new TextbookPlate();  group.add(pl.group)
 *   pl.draw(state)   in prepare(): state = { divide 0..1, labels 0..1, scale 0..1 (the scale bar),
 *                    copy 0..1 (A COPY IN HOURS), t (the flagella's beat) }
 *   pl.pose(light)   every sub-frame (light 0..1: the page's light)
 *   pl.anchor(name) world points: 'page' (the plate's centre), 'cell', 'cellB', 'caption', 'spread'
 *   PLATE = { w, h } one page (m); the group's origin is the gutter at the spread's centre
 * Words: copy.ts V3.plate, V3.cellParts, V3.size, V3.copy, V3.copySub.
 */

export const PLATE = { w: 1.0, h: 1.32 };
const PW = 1500;
const PH = 1980;
/** the cell's centre on the plate (canvas px): right of the label column */
const CELL_X = 880;

export interface PlateState {
  divide: number;
  labels: number;
  scale: number;
  copy: number;
  t: number;
}

const VS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vW;
  uniform float uBend;
  uniform float uSide;  // +1 right page, -1 left page
  void main() {
    vUv = uv;
    vec3 p = position;
    // the page curls down into the gutter (x near 0)
    float g = clamp(1.0 - abs(p.x) / 0.22, 0.0, 1.0);
    p.z -= uBend * g * g * 0.06;
    vN = normalize(normalMatrix * vec3(uSide * g * 0.9, 0.0, 1.0));
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const FS = /* glsl */ `
  uniform sampler2D uArt;
  uniform sampler2D uType;
  uniform vec2 uRes;
  uniform float uCell;
  uniform float uLight;
  uniform float uSide;
  uniform float uHalftone;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vW;
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
  vec4 cmyk(vec3 c) {
    float k = 1.0 - max(max(c.r, c.g), c.b);
    float d = max(1e-4, 1.0 - k);
    return vec4((1.0 - c.r - k) / d, (1.0 - c.g - k) / d, (1.0 - c.b - k) / d, k);
  }
  float screen(vec2 px, float ang, float ink) {
    float s = sin(ang), c = cos(ang);
    vec2 p = mat2(c, -s, s, c) * px / uCell;
    vec2 cell = fract(p) - 0.5;
    float r = sqrt(clamp(ink, 0.0, 1.0)) * 0.76;
    float d = length(cell);
    float aa = fwidth(p.x) * 0.9 + 0.02;
    return smoothstep(r + aa, r - aa, d);
  }
  void main() {
    vec2 px = vUv * uRes;
    // each plate a hair out of register
    vec2 mC = vec2(1.6, -0.8) / uRes, mM = vec2(-1.2, 1.1) / uRes, mY = vec2(0.6, 1.8) / uRes;
    float c = cmyk(texture2D(uArt, vUv + mC).rgb).x;
    float m = cmyk(texture2D(uArt, vUv + mM).rgb).y;
    float y = cmyk(texture2D(uArt, vUv + mY).rgb).z;
    float k = cmyk(texture2D(uArt, vUv).rgb).w;
    float cC = mix(c, screen(px, 0.2618, c), uHalftone);
    float cM = mix(m, screen(px, 1.309, m), uHalftone);
    float cY = mix(y, screen(px, 0.0, y), uHalftone);
    float cK = mix(k, screen(px, 0.7854, k), uHalftone);
    // the stock: cream, with fibre and a faint mottle
    float fib = vnoise(px * vec2(0.9, 0.12)) * 0.5 + vnoise(px * 0.35) * 0.5;
    vec3 paper = vec3(0.955, 0.925, 0.845) * (0.965 + 0.05 * fib);
    vec3 col = paper;
    col *= mix(vec3(1.0), vec3(0.08, 0.62, 0.86), cC * 0.92);
    col *= mix(vec3(1.0), vec3(0.86, 0.12, 0.52), cM * 0.88);
    col *= mix(vec3(1.0), vec3(1.0, 0.9, 0.08), cY * 0.92);
    col *= mix(vec3(1.0), vec3(0.12, 0.11, 0.12), cK);
    // the type plate: solid black ink with a little spread
    float t = texture2D(uType, vUv).a;
    float t2 = texture2D(uType, vUv + vec2(0.7, 0.0) / uRes).a;
    float ink = clamp(max(t, t2 * 0.6) * 1.15, 0.0, 1.0);
    col = mix(col, vec3(0.09, 0.08, 0.08), ink);
    // light: a warm sun, the gutter in shade
    vec3 L = normalize(vec3(-0.4 * uSide + 0.2, 0.5, 0.8));
    float sh = clamp(dot(normalize(vN), L), 0.0, 1.0);
    float gut = smoothstep(0.0, 0.07, abs(vUv.x - (uSide > 0.0 ? 0.0 : 1.0)));
    col *= uLight * (0.86 + 0.18 * sh) * mix(0.7, 1.0, gut);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export class TextbookPlate {
  readonly group = new THREE.Group();
  private art: HTMLCanvasElement;
  private ac: CanvasRenderingContext2D;
  private type: HTMLCanvasElement;
  private tc: CanvasRenderingContext2D;
  private artTex: THREE.CanvasTexture;
  private typeTex: THREE.CanvasTexture;
  private mats: THREE.ShaderMaterial[] = [];
  private key = '';
  private right: THREE.Mesh;
  private cellAt = { a: new THREE.Vector2(CELL_X, 960), b: new THREE.Vector2(CELL_X, 960) };

  constructor() {
    [this.art, this.ac] = canvas(PW, PH);
    [this.type, this.tc] = canvas(PW, PH);
    this.artTex = canvasTex(this.art);
    this.artTex.colorSpace = THREE.NoColorSpace;
    this.typeTex = canvasTex(this.type, false);
    const mk = (side: number, art: THREE.Texture, type: THREE.Texture) =>
      new THREE.ShaderMaterial({
        vertexShader: VS,
        fragmentShader: FS,
        uniforms: { uArt: { value: art }, uType: { value: type }, uRes: { value: new THREE.Vector2(PW, PH) }, uCell: { value: 11.0 }, uLight: { value: 1 }, uSide: { value: side }, uBend: { value: 1 }, uHalftone: { value: 1 } },
      });
    // the right-hand page: the plate
    const geoR = new THREE.PlaneGeometry(PLATE.w, PLATE.h, 40, 4);
    geoR.translate(PLATE.w / 2, 0, 0);
    const mR = mk(1, this.artTex, this.typeTex);
    this.right = new THREE.Mesh(geoR, mR);
    this.group.add(this.right);
    // the left-hand page: the chapter's text (drawn once)
    const [la, lac] = canvas(PW, PH);
    lac.fillStyle = '#ffffff';
    lac.fillRect(0, 0, PW, PH);
    const [lt, ltc] = canvas(PW, PH);
    this.drawLeft(ltc);
    const laT = canvasTex(la);
    laT.colorSpace = THREE.NoColorSpace;
    const mL = mk(-1, laT, canvasTex(lt, false));
    const geoL = new THREE.PlaneGeometry(PLATE.w, PLATE.h, 40, 4);
    geoL.translate(-PLATE.w / 2, 0, 0);
    const left = new THREE.Mesh(geoL, mL);
    this.group.add(left);
    this.mats.push(mR, mL);
    // the book's boards and the page block's edge under the pages
    const board = new THREE.Mesh(new THREE.BoxGeometry(PLATE.w * 2 + 0.06, PLATE.h + 0.06, 0.03), new THREE.MeshBasicMaterial({ color: 0x1d3b2a }));
    board.position.z = -0.13;
    this.group.add(board);
    const block = new THREE.Mesh(new THREE.BoxGeometry(PLATE.w * 2 - 0.02, PLATE.h - 0.01, 0.04), new THREE.MeshBasicMaterial({ color: 0xd9cfb6 }));
    block.position.z = -0.1;
    this.group.add(block);
    // the book lies open on the lawn outside, in the sun
    const lt2 = lawnTexture();
    lt2.repeat.set(3, 3);
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: lt2, color: new THREE.Color(0.42, 0.46, 0.38) }));
    lawn.position.z = -0.15;
    this.group.add(lawn);
    // the book's shadow on the grass
    const [scv, sc] = canvas(256, 256);
    const rg = sc.createRadialGradient(128, 128, 40, 128, 128, 128);
    rg.addColorStop(0, 'rgba(0,0,0,0.55)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    sc.fillStyle = rg;
    sc.fillRect(0, 0, 256, 256);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(PLATE.w * 2.6, PLATE.h * 1.5), new THREE.MeshBasicMaterial({ map: canvasTex(scv), transparent: true, depthWrite: false }));
    shadow.position.set(0.06, -0.05, -0.145);
    this.group.add(shadow);
  }

  private drawLeft(c: CanvasRenderingContext2D) {
    c.clearRect(0, 0, PW, PH);
    c.fillStyle = '#000';
    const P = V3.plate;
    drawFitted(c, fitText(c, P.runHead, { x: 140, y: 80, w: 600, h: 40 }, { id: 'quiz/v3/plate/runL', family: 'Fraunces', weight: 500, maxSize: 30, upper: true, tracking: 0.18, align: 'left', padding: 2 }));
    drawFitted(c, fitText(c, '116', { x: PW - 340, y: 80, w: 200, h: 40 }, { id: 'quiz/v3/plate/folioL', family: 'Fraunces', weight: 500, maxSize: 30, align: 'right', padding: 2 }));
    drawFitted(c, fitText(c, P.chapter, { x: 160, y: 300, w: PW - 320, h: 160 }, { id: 'quiz/v3/plate/chapter', family: 'Fraunces', weight: 700, maxSize: 64, upper: true, tracking: 0.06, align: 'left', maxLines: 2, padding: 2 }));
    c.fillRect(160, 480, 300, 4);
    drawFitted(c, fitText(c, P.body, { x: 160, y: 540, w: PW - 320, h: 760 }, { id: 'quiz/v3/plate/body', family: 'Fraunces', weight: 400, maxSize: 52, minSize: 20, align: 'left', lineHeight: 1.4, padding: 2 }));
  }

  /** where an organelle sits for a cell centred at (cx, cy) with scale s */
  private org(cx: number, cy: number, s: number) {
    return {
      chloro: new THREE.Vector2(cx - 170 * s, cy + 150 * s),
      nucleus: new THREE.Vector2(cx, cy - 60 * s),
      ribo: new THREE.Vector2(cx + 120 * s, cy - 150 * s),
    };
  }

  private drawCell(c: CanvasRenderingContext2D, cx: number, cy: number, s: number, t: number, seed: number, clipOther?: { x: number; y: number; s: number }) {
    const RX = 250 * s;
    const RY = 320 * s;
    c.save();
    // flagella first (behind): two whips from the anterior end, beating
    c.strokeStyle = '#3A2E3A';
    c.lineWidth = 6 * s;
    c.lineCap = 'round';
    for (const sd of [-1, 1]) {
      c.beginPath();
      for (let i = 0; i <= 30; i++) {
        const u = i / 30;
        const x = cx + sd * (20 * s + u * 230 * s) + Math.sin(u * 7 + t * 9 + sd) * 18 * s * u;
        const y = cy - RY + 10 * s - u * 260 * s + Math.cos(u * 5 + t * 9) * 10 * s * u;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    }
    // the cell body: pale cytoplasm in a double wall
    c.fillStyle = '#EAF2C6';
    c.beginPath();
    c.ellipse(cx, cy, RX, RY, 0, 0, Math.PI * 2);
    c.fill();
    // the cup-shaped chloroplast (green), lamellae, the pyrenoid with its starch ring
    c.save();
    c.beginPath();
    c.ellipse(cx, cy, RX * 0.94, RY * 0.95, 0, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = '#4E9A3A';
    c.beginPath();
    c.ellipse(cx, cy + 40 * s, RX * 0.95, RY * 0.9, 0, 0, Math.PI * 2);
    c.ellipse(cx, cy - 70 * s, RX * 0.62, RY * 0.62, 0, 0, Math.PI * 2, true);
    c.fill('evenodd');
    c.strokeStyle = '#2C6A22';
    c.lineWidth = 3.2 * s;
    for (let k = 0; k < 9; k++) {
      c.beginPath();
      c.ellipse(cx, cy + 40 * s, RX * (0.9 - k * 0.035), RY * (0.86 - k * 0.035), 0, 0.15 * Math.PI, 0.85 * Math.PI);
      c.stroke();
    }
    c.fillStyle = '#D6E3A6';
    c.beginPath();
    c.arc(cx, cy + 205 * s, 52 * s, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#F4F2DC';
    c.lineWidth = 9 * s;
    c.beginPath();
    c.arc(cx, cy + 205 * s, 58 * s, 0, Math.PI * 2);
    c.stroke();
    // the eyespot
    c.fillStyle = '#E8742A';
    c.beginPath();
    c.ellipse(cx - RX * 0.82, cy - 30 * s, 16 * s, 26 * s, 0.2, 0, Math.PI * 2);
    c.fill();
    c.restore();
    // the nucleus: mauve, a dark nucleolus, chromatin threads (the BLUEPRINT)
    c.fillStyle = '#B98BB4';
    c.beginPath();
    c.arc(cx, cy - 60 * s, 84 * s, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#6A3E6A';
    c.lineWidth = 3 * s;
    c.beginPath();
    c.arc(cx, cy - 60 * s, 84 * s, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = '#4A2450';
    c.lineWidth = 4 * s;
    for (let k = 0; k < 5; k++) {
      c.beginPath();
      for (let i = 0; i <= 18; i++) {
        const u = i / 18;
        const a = hash(seed * 7 + k) * 6.28 + u * 3;
        const r = (12 + u * 58) * s;
        const x = cx + Math.cos(a) * r + Math.sin(u * 17 + k) * 6 * s;
        const y = cy - 60 * s + Math.sin(a) * r * 0.9;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    }
    c.fillStyle = '#3A1840';
    c.beginPath();
    c.arc(cx + 10 * s, cy - 66 * s, 20 * s, 0, Math.PI * 2);
    c.fill();
    // membranes strung with ribosomes (the ASSEMBLY LINES), arcing round the nucleus
    for (let k = 0; k < 3; k++) {
      const rr = (112 + k * 26) * s;
      c.strokeStyle = '#C9A9C6';
      c.lineWidth = 3 * s;
      c.beginPath();
      c.arc(cx, cy - 60 * s, rr, -1.25, 0.15);
      c.stroke();
      c.fillStyle = '#3A2840';
      for (let i = 0; i <= 14; i++) {
        const a = -1.25 + (i / 14) * 1.4;
        c.beginPath();
        c.arc(cx + Math.cos(a) * (rr + 6 * s), cy - 60 * s + Math.sin(a) * (rr + 6 * s), 4.6 * s, 0, Math.PI * 2);
        c.fill();
      }
    }
    // two contractile vacuoles at the front
    c.fillStyle = '#FBFBF2';
    for (const sd of [-1, 1]) {
      c.beginPath();
      c.arc(cx + sd * 50 * s, cy - RY + 70 * s, 18 * s, 0, Math.PI * 2);
      c.fill();
    }
    // the double wall, except where it overlaps a dividing sister (the furrow)
    if (clipOther) {
      c.beginPath();
      c.rect(0, 0, PW, PH);
      c.ellipse(clipOther.x, clipOther.y, 250 * clipOther.s * 0.985, 320 * clipOther.s * 0.985, 0, 0, Math.PI * 2);
      c.clip('evenodd');
    }
    c.strokeStyle = '#7A6A8A';
    c.lineWidth = 7 * s;
    c.beginPath();
    c.ellipse(cx, cy, RX, RY, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = '#B8AFC6';
    c.lineWidth = 4 * s;
    c.beginPath();
    c.ellipse(cx, cy, RX + 10 * s, RY + 10 * s, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  draw(s: PlateState) {
    const key = [s.divide, s.labels, s.scale, s.copy, Math.round(s.t * 15)].map((v) => v.toFixed(3)).join('|');
    if (key === this.key) return;
    this.key = key;
    const c = this.ac;
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, PW, PH);
    // the cell: one, then two (they pinch apart and settle a little smaller)
    const d = smooth(s.divide);
    // the mother cell stays (shrinking a little) while its copy pinches off to the right
    const sc = lerp(1, 0.66, d);
    const cy = lerp(980, 1000, d);
    const ax = CELL_X - 70 * d;
    const bx = CELL_X + 370 * d;
    this.cellAt.a.set(ax, cy);
    this.cellAt.b.set(bx, cy);
    if (d < 0.001) this.drawCell(c, CELL_X, cy, 1, s.t, 1);
    else {
      this.drawCell(c, ax, cy, sc, s.t, 1, { x: bx, y: cy, s: sc });
      this.drawCell(c, bx, cy, sc, s.t + 0.3, 2, { x: ax, y: cy, s: sc });
    }
    this.artTex.needsUpdate = true;
    // the type plate
    const t = this.tc;
    t.clearRect(0, 0, PW, PH);
    t.fillStyle = '#000';
    t.strokeStyle = '#000';
    const P = V3.plate;
    drawFitted(t, fitText(t, P.runHead, { x: PW - 740, y: 80, w: 600, h: 40 }, { id: 'quiz/v3/plate/run', family: 'Fraunces', weight: 500, maxSize: 30, upper: true, tracking: 0.18, align: 'right', padding: 2 }));
    drawFitted(t, fitText(t, P.folio, { x: 140, y: 80, w: 200, h: 40 }, { id: 'quiz/v3/plate/folio', family: 'Fraunces', weight: 500, maxSize: 30, align: 'left', padding: 2 }));
    drawFitted(t, fitText(t, P.no, { x: 300, y: 170, w: PW - 600, h: 110 }, { id: 'quiz/v3/plate/no', family: 'Fraunces', weight: 700, maxSize: 96, upper: true, tracking: 0.3, padding: 2 }));
    t.fillRect(PW / 2 - 120, 300, 240, 3);
    // labels with leader lines (keyed letters a, b, c in the old style) to the first cell
    const o = this.org(ax, cy, sc);
    const labels: [string, string, THREE.Vector2, number][] = [
      [V3.cellParts.chloroplast.tag, V3.cellParts.chloroplast.sub, o.chloro, 1220],
      [V3.cellParts.ribosomes.tag, V3.cellParts.ribosomes.sub, o.ribo, 560],
      [V3.cellParts.dna.tag, V3.cellParts.dna.sub, o.nucleus, 880],
    ];
    labels.forEach(([tag, sub, at, ly], i) => {
      const a = clamp01((s.labels - i * 0.25) / 0.25) * (1 - smooth(seg(s.divide, 0.05, 0.4)) * 0.0);
      if (a <= 0.01) return;
      t.save();
      t.globalAlpha = a;
      const right = false;
      const lx = right ? PW - 120 : 120;
      const box = { x: right ? PW - 560 : 150, y: ly - 70, w: 400, h: 120 };
      const tr = fitText(t, tag, { x: box.x, y: box.y, w: box.w, h: 64 }, { id: `quiz/v3/plate/lab${i}`, family: 'Fraunces', weight: 700, maxSize: 52, upper: true, tracking: 0.08, align: right ? 'right' : 'left', padding: 2 });
      drawFitted(t, tr);
      const sr = fitText(t, sub, { x: box.x, y: box.y + 62, w: box.w, h: 52 }, { id: `quiz/v3/plate/labsub${i}`, family: 'Fraunces', weight: 400, italic: true, maxSize: 42, align: right ? 'right' : 'left', padding: 2 });
      drawFitted(t, sr);
      // the leader: from under the label to the organelle, a dot at the end
      t.lineWidth = 3;
      t.beginPath();
      const x0 = right ? tr.lines[0].x - 14 : tr.lines[0].x + tr.lines[0].w + 14;
      t.moveTo(x0, ly - 30);
      t.lineTo(at.x, at.y);
      t.stroke();
      t.beginPath();
      t.arc(at.x, at.y, 8, 0, Math.PI * 2);
      t.fill();
      void lx;
      t.restore();
    });
    // the scale bar under the cell: A FEW MICRONS WIDE (too small to see)
    if (s.scale > 0) {
      t.save();
      t.globalAlpha = clamp01(s.scale * 1.5);
      const w = 500 * sc;
      const y0 = 1430;
      const x0 = ax - w / 2;
      const e = clamp01(s.scale * 1.4);
      t.lineWidth = 4;
      t.beginPath();
      t.moveTo(x0, y0);
      t.lineTo(x0 + w * e, y0);
      t.moveTo(x0, y0 - 18);
      t.lineTo(x0, y0 + 18);
      if (e >= 1) {
        t.moveTo(x0 + w, y0 - 18);
        t.lineTo(x0 + w, y0 + 18);
      }
      t.stroke();
      const cx = Math.min(PW - 400, Math.max(400, x0 + w / 2));
      drawFitted(t, fitText(t, V3.size, { x: cx - 380, y: y0 + 26, w: 760, h: 64 }, { id: 'quiz/v3/plate/size', family: 'Fraunces', weight: 700, maxSize: 50, upper: true, tracking: 0.06, padding: 2 }));
      drawFitted(t, fitText(t, V3.sizeSub, { x: cx - 380, y: y0 + 88, w: 760, h: 50 }, { id: 'quiz/v3/plate/sizesub', family: 'Fraunces', weight: 400, italic: true, maxSize: 40, padding: 2 }));
      t.restore();
    }
    // fig. a / fig. b, and the arrow A COPY IN HOURS between them
    if (d > 0.4) {
      t.save();
      t.globalAlpha = clamp01((d - 0.4) / 0.3);
      drawFitted(t, fitText(t, P.figA, { x: ax - 200, y: 1250, w: 400, h: 50 }, { id: 'quiz/v3/plate/figA', family: 'Fraunces', weight: 400, italic: true, maxSize: 40, padding: 2 }));
      drawFitted(t, fitText(t, P.figB, { x: bx - 260, y: 1250, w: 520, h: 50 }, { id: 'quiz/v3/plate/figB', family: 'Fraunces', weight: 400, italic: true, maxSize: 40, padding: 2 }));
      t.restore();
    }
    if (s.copy > 0) {
      t.save();
      t.globalAlpha = clamp01(s.copy * 2);
      t.lineWidth = 5;
      t.beginPath();
      const y = 440;
      const e = clamp01(s.copy * 1.5);
      t.moveTo(ax, y + 60);
      t.quadraticCurveTo(PW / 2, y - 40, ax + (bx - ax) * e, y + 60 - Math.sin(e * Math.PI) * 10);
      t.stroke();
      if (e >= 1) {
        t.beginPath();
        t.moveTo(bx, y + 60);
        t.lineTo(bx - 34, y + 30);
        t.lineTo(bx - 38, y + 70);
        t.closePath();
        t.fill();
      }
      drawFitted(t, fitText(t, V3.copy, { x: PW / 2 - 420, y: y - 130, w: 840, h: 76 }, { id: 'quiz/v3/plate/copy', family: 'Fraunces', weight: 700, maxSize: 64, upper: true, tracking: 0.06, padding: 2 }));
      t.restore();
    }
    // the caption block (serif): the plate's own line, then its italic gloss
    drawFitted(t, fitText(t, P.caption, { x: 140, y: 1640, w: PW - 280, h: 70 }, { id: 'quiz/v3/plate/caption', family: 'Fraunces', weight: 600, maxSize: 44, upper: true, tracking: 0.05, padding: 2 }));
    drawFitted(t, fitText(t, P.captionSub, { x: 140, y: 1716, w: PW - 280, h: 60 }, { id: 'quiz/v3/plate/captionSub', family: 'Fraunces', weight: 400, italic: true, maxSize: 40, padding: 2 }));
    t.fillRect(140, 1630, PW - 280, 2);
    this.typeTex.needsUpdate = true;
  }

  pose(light: number) {
    for (const m of this.mats) m.uniforms.uLight.value = light;
  }

  /** world point of a page coordinate (canvas px on the right page) */
  pagePoint(x: number, y: number, out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, false);
    return out.set((x / PW) * PLATE.w, (0.5 - y / PH) * PLATE.h, 0).applyMatrix4(this.group.matrixWorld);
  }
  anchor(name: 'page' | 'cell' | 'cellB' | 'caption' | 'spread', out = new THREE.Vector3()) {
    if (name === 'page') return this.pagePoint(PW / 2, PH / 2, out);
    if (name === 'cell') return this.pagePoint(this.cellAt.a.x, this.cellAt.a.y, out);
    if (name === 'cellB') return this.pagePoint(this.cellAt.b.x, this.cellAt.b.y, out);
    if (name === 'caption') return this.pagePoint(PW / 2, 1700, out);
    this.group.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(this.group.matrixWorld);
  }
}
