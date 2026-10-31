import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { loadCanvasFonts, CF } from '../../../heroes/ic-studio.ts';
import { sableLine } from '../../../heroes/sh-chorus.ts';
import { SHARED, OUTRO } from '../copy.ts';
import { SH } from '../palette.ts';

/**
 * THE MORNING'S PROPS (builder A; outro):
 *   ContactSheet  the night's film as a contact sheet on the control-room bench: four strips of six frames, each a
 *                 small long exposure of the hall (blue trails early, violet glyph-trails late), the rebate with
 *                 sprocket holes, the stock's edge print and frame numbers (SHARED.edge); three frames circled in
 *                 red grease pencil and OUTRO.sheetMark scrawled beside them; an acrylic loupe whose top shows a
 *                 magnified frame (the violet "language" frame)
 *   DeskCalendar  a flip desk calendar on a stand: OUTRO.calendar (no year, ever)
 *   Windows       a wall of company office windows at morning, each with a monitor that flips to OUTRO.upgraded at
 *                 its own moment (generic marks, no brands)
 * Each is a Group placed by the outro; update() poses it.
 */

const SHEET = { w: 0.36, h: 0.28 };
const PX = { w: 2400, h: 1866 };
const GRID = { cols: 6, rows: 4, x0: 120, y0: 140, fw: 330, fh: 220, gapX: 26, stripH: 340 };
/** the circled frames (row, col) and the magnified "language" frame */
const CIRCLED: [number, number][] = [
  [1, 2],
  [2, 4],
  [3, 1],
];
const LOUPE_FRAME: [number, number] = [3, 4];

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** one frame of the night: a long exposure down an aisle; `era` 0 blue streaks → 1 violet glyph-trails */
function drawFrame(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, era: number, seed: number) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.fillStyle = '#04060B';
  c.fillRect(x, y, w, h);
  const vx = x + w * (0.45 + 0.1 * hash(seed));
  const vy = y + h * 0.48;
  // the aisle: racks receding, LED dots, the skylight strip
  c.strokeStyle = 'rgba(40,60,90,0.6)';
  c.lineWidth = 1;
  for (let i = -6; i <= 6; i++) {
    c.beginPath();
    c.moveTo(vx, vy);
    c.lineTo(x + w / 2 + i * w * 0.18, y + h);
    c.stroke();
  }
  for (let i = 0; i < 160; i++) {
    const a = hash(seed * 7 + i) * Math.PI * 2;
    const r = Math.pow(hash(seed * 3 + i * 1.3), 0.6) * w * 0.7;
    c.fillStyle = `rgba(110,150,255,${0.25 + 0.5 * hash(i)})`;
    c.fillRect(vx + Math.cos(a) * r, vy + Math.sin(a) * r * 0.5, 1.5, 1.5);
  }
  // the trails: blue streaks converging (early) → violet looping glyph-strokes (late)
  const blue = [61, 123, 255];
  const vio = [122, 77, 255];
  const col = blue.map((b, k) => Math.round(b + (vio[k] - b) * era));
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const yy = vy + (hash(seed + i) - 0.5) * h * 0.7;
    c.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},0.55)`;
    c.lineWidth = 1 + hash(i + seed) * 2;
    c.beginPath();
    c.moveTo(vx + side * 4, vy + (yy - vy) * 0.08);
    const ex = side > 0 ? x + w : x;
    if (era < 0.5) c.lineTo(ex, yy);
    else c.bezierCurveTo(vx + side * w * 0.2, yy - h * 0.3 * hash(i), ex - side * w * 0.2, yy + h * 0.3 * hash(i + 1), ex, yy);
    c.stroke();
  }
  if (era > 0.5) {
    // the new language: glyph-trails nobody can read
    const g = sableLine(seed * 13.7, 5, 1);
    const all = g.strokes.flat();
    const minX = Math.min(...all.map((p) => p[0]));
    const maxX = Math.max(...all.map((p) => p[0]));
    const minY = Math.min(...all.map((p) => p[1]));
    const maxY = Math.max(...all.map((p) => p[1]));
    const s = Math.min((w * 0.84) / (maxX - minX || 1), (h * 0.34) / (maxY - minY || 1));
    c.strokeStyle = 'rgba(217,201,255,0.9)';
    c.shadowColor = 'rgba(122,77,255,0.9)';
    c.shadowBlur = 6;
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    for (const st of g.strokes) {
      c.beginPath();
      st.forEach(([px, py], k) => {
        const X = x + w * 0.08 + (px - minX) * s;
        const Y = y + h * 0.33 + (maxY - py) * s;
        if (k === 0) c.moveTo(X, Y);
        else c.lineTo(X, Y);
      });
      c.stroke();
    }
    c.shadowBlur = 0;
  }
  c.globalCompositeOperation = 'source-over';
  c.restore();
}

function frameRect(r: number, k: number) {
  const x = GRID.x0 + k * (GRID.fw + GRID.gapX);
  const y = GRID.y0 + r * GRID.stripH + 60;
  return { x, y, w: GRID.fw, h: GRID.fh };
}

function drawSheet(c: CanvasRenderingContext2D) {
  // fibre-based glossy paper, white border
  c.fillStyle = '#F2F0EA';
  c.fillRect(0, 0, PX.w, PX.h);
  for (let r = 0; r < GRID.rows; r++) {
    // the strip: film base, sprockets, edge print
    const sy = GRID.y0 + r * GRID.stripH;
    c.fillStyle = '#0A0806';
    c.fillRect(GRID.x0 - 40, sy, GRID.cols * (GRID.fw + GRID.gapX) + 54, GRID.stripH - 30);
    c.fillStyle = '#F2F0EA';
    for (let k = 0; k < 44; k++) {
      const hx = GRID.x0 - 20 + k * 47;
      c.fillRect(hx, sy + 16, 22, 26);
      c.fillRect(hx, sy + GRID.stripH - 74, 22, 26);
    }
    c.fillStyle = 'rgba(255,190,90,0.85)';
    c.font = `500 22px "${CF.mono}"`;
    c.textBaseline = 'middle';
    c.fillText(SHARED.edge.stock, GRID.x0 + 40, sy + 54);
    for (let k = 0; k < GRID.cols; k++) {
      const n = r * GRID.cols + k + 1;
      const f = frameRect(r, k);
      const era = Math.min(1, Math.max(0, (n - 6) / 10));
      drawFrame(c, f.x, f.y, f.w, f.h, era, n * 3.1);
      c.fillStyle = 'rgba(255,190,90,0.85)';
      c.fillText(`${SHARED.edge.frame(n)} ▸`, f.x + 6, f.y + f.h + 22);
    }
  }
  // grease pencil: circles around three frames, the verdict scrawled beside the last
  c.strokeStyle = 'rgba(205,30,25,0.92)';
  c.lineWidth = 11;
  c.lineCap = 'round';
  CIRCLED.forEach(([r, k], i) => {
    const f = frameRect(r, k);
    c.beginPath();
    for (let a = 0; a <= Math.PI * 2.15; a += 0.05) {
      const rr = 1 + 0.04 * Math.sin(a * 3 + i);
      c.lineTo(f.x + f.w / 2 + Math.cos(a - 0.3) * (f.w * 0.6) * rr, f.y + f.h / 2 + Math.sin(a - 0.3) * (f.h * 0.68) * rr);
    }
    c.stroke();
  });
  c.save();
  c.translate(PX.w - 900, PX.h - 120);
  c.rotate(-0.06);
  c.fillStyle = 'rgba(205,30,25,0.92)';
  const r = fitText(c, OUTRO.sheetMark, { x: 0, y: -90, w: 860, h: 110 }, { id: 'sixteen/outro/sheet-mark', family: CF.serifBold, weight: 700, maxSize: 96, minSize: 30, align: 'center', valign: 'middle', maxLines: 1 });
  drawFitted(c, r);
  c.restore();
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function std(cin: Cinema, o: THREE.MeshStandardMaterialParameters & { env?: number } = {}) {
  const { env, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, ...rest });
  m.envMap = cin.envMap;
  m.envMapIntensity = env ?? 0.04;
  return m;
}

// ---------------------------------------------------------------- the contact sheet and loupe
export class ContactSheet {
  readonly group = new THREE.Group();
  readonly loupe = new THREE.Group();
  private tex: THREE.CanvasTexture;

  static async create(cin: Cinema) {
    await loadCanvasFonts();
    return new ContactSheet(cin);
  }
  private constructor(cin: Cinema) {
    this.tex = canvasTex(PX.w, PX.h, drawSheet);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(SHEET.w, SHEET.h), std(cin, { map: this.tex, roughness: 0.25, env: 0.12 }));
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.y = 0.001;
    this.group.add(sheet);
    // the loupe: a clear acrylic cylinder, its top a magnifier showing one frame
    const acr = new THREE.MeshPhysicalMaterial({ color: '#dfe8ee', roughness: 0.05, transparent: true, opacity: 0.22, envMap: cin.envMap, envMapIntensity: 0.8, clearcoat: 1, depthWrite: false });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.05, 40, 1, true), acr);
    body.position.y = 0.025;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0025, 8, 40), std(cin, { color: '#111214', roughness: 0.4, env: 0.2 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.05;
    const mag = this.tex.clone();
    mag.needsUpdate = true;
    const f = frameRect(LOUPE_FRAME[0], LOUPE_FRAME[1]);
    const zoomW = (f.w * 1.15) / PX.w;
    const zoomH = (f.w * 1.15) / PX.h;
    mag.repeat.set(zoomW, zoomH);
    mag.offset.set((f.x + f.w / 2) / PX.w - zoomW / 2, 1 - (f.y + f.h / 2) / PX.h - zoomH / 2);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.029, 48), std(cin, { map: mag, roughness: 0.08, env: 0.35, emissive: '#ffffff', emissiveMap: mag, emissiveIntensity: 0.25 }));
    lens.rotation.x = -Math.PI / 2;
    lens.position.y = 0.0505;
    this.loupe.add(body, rim, lens);
    this.group.add(this.loupe);
    this.placeLoupe(1);
  }
  /** local point (on the sheet) of a frame's centre */
  frameLocal(r: number, k: number) {
    const f = frameRect(r, k);
    return new THREE.Vector3(((f.x + f.w / 2) / PX.w - 0.5) * SHEET.w, 0.002, ((f.y + f.h / 2) / PX.h - 0.5) * SHEET.h);
  }
  /** slide the loupe from beside the sheet (0) onto the language frame (1) */
  placeLoupe(u: number) {
    const on = this.frameLocal(LOUPE_FRAME[0], LOUPE_FRAME[1]);
    const off = new THREE.Vector3(SHEET.w * 0.62, 0, SHEET.h * 0.2);
    this.loupe.position.copy(off).lerp(on.setY(0), u);
  }
  anchor(name: 'circled0' | 'circled1' | 'circled2' | 'loupe' | 'mark' | 'center') {
    let p: THREE.Vector3;
    if (name === 'loupe') p = this.loupe.position.clone().add(new THREE.Vector3(0, 0.05, 0));
    else if (name === 'mark') p = new THREE.Vector3((PX.w - 470) / PX.w - 0.5, 0.002, (PX.h - 165) / PX.h - 0.5).multiply(new THREE.Vector3(SHEET.w, 1, SHEET.h));
    else if (name === 'center') p = new THREE.Vector3(0, 0.002, 0);
    else {
      const [r, k] = CIRCLED[Number(name.slice(7))];
      p = this.frameLocal(r, k);
    }
    this.group.updateWorldMatrix(true, false);
    return p.applyMatrix4(this.group.matrixWorld);
  }
}

// ---------------------------------------------------------------- the desk calendar
export class DeskCalendar {
  readonly group = new THREE.Group();
  static async create(cin: Cinema) {
    await loadCanvasFonts();
    return new DeskCalendar(cin);
  }
  private constructor(cin: Cinema) {
    const tex = canvasTex(900, 1100, (c) => {
      c.fillStyle = '#F4F1EA';
      c.fillRect(0, 0, 900, 1100);
      c.fillStyle = '#C8281E';
      c.fillRect(0, 0, 900, 250);
      // spiral binding holes
      c.fillStyle = '#2a2a2a';
      for (let i = 0; i < 12; i++) c.fillRect(60 + i * 68, 22, 26, 26);
      c.fillStyle = '#FFFFFF';
      let r = fitText(c, OUTRO.calendar.season, { x: 50, y: 70, w: 800, h: 160 }, { id: 'sixteen/outro/cal-season', family: CF.display7, weight: 700, maxSize: 130, minSize: 40, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.08 });
      drawFitted(c, r);
      c.fillStyle = '#1A1A1A';
      r = fitText(c, OUTRO.calendar.day, { x: 50, y: 330, w: 800, h: 560 }, { id: 'sixteen/outro/cal-day', family: CF.display, weight: 900, maxSize: 420, minSize: 120, align: 'center', valign: 'middle', maxLines: 1 });
      drawFitted(c, r);
      c.strokeStyle = 'rgba(0,0,0,0.12)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(60, 960);
      c.lineTo(840, 960);
      c.stroke();
    });
    // the page: paper with a slight lift at its bottom corners (a curl), on a black wire stand, a soft shadow below
    const pg = new THREE.PlaneGeometry(0.16, 0.195, 16, 20);
    const pp = pg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i) / 0.08;
      const y = (pp.getY(i) + 0.0975) / 0.195; // 0 bottom .. 1 top
      pp.setZ(i, 0.012 * Math.pow(1 - y, 3) * (0.6 + 0.4 * x * x) + 0.004 * Math.max(0, x) * Math.pow(1 - y, 2));
    }
    pg.computeVertexNormals();
    const page = new THREE.Mesh(pg, std(cin, { map: tex, roughness: 0.85, env: 0.08, side: THREE.DoubleSide }));
    page.position.set(0, 0.105, 0.012);
    page.rotation.x = -0.18;
    const scv = document.createElement('canvas');
    scv.width = scv.height = 128;
    const sc = scv.getContext('2d')!;
    const sg = sc.createRadialGradient(64, 64, 4, 64, 64, 64);
    sg.addColorStop(0, 'rgba(0,0,0,0.55)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    sc.fillStyle = sg;
    sc.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(scv), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(-0.06, 0.002, 0.03);
    this.group.add(shadow);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.012, 0.11), std(cin, { color: '#1c1d1f', roughness: 0.5 }));
    stand.position.set(0, 0.006, -0.02);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.2), std(cin, { color: '#2a2b2e', roughness: 0.6, side: THREE.DoubleSide }));
    back.position.set(0, 0.1, -0.03);
    back.rotation.x = 0.25;
    this.group.add(stand, back, page);
  }
}

// ---------------------------------------------------------------- a laptop on the office sill (its screen flips to UPGRADED)
export class Laptop {
  readonly group = new THREE.Group();
  private before: THREE.CanvasTexture;
  private after: THREE.CanvasTexture;
  private screen: THREE.MeshBasicMaterial;
  static async create(cin: Cinema) {
    await loadCanvasFonts();
    return new Laptop(cin);
  }
  private constructor(cin: Cinema) {
    this.before = canvasTex(800, 500, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 500);
      g.addColorStop(0, '#1d2a3c');
      g.addColorStop(1, '#0c121c');
      c.fillStyle = g;
      c.fillRect(0, 0, 800, 500);
      c.fillStyle = 'rgba(160,190,230,0.35)';
      for (let i = 0; i < 7; i++) c.fillRect(70, 90 + i * 48, 300 + ((i * 97) % 300), 14);
    });
    this.after = canvasTex(800, 500, (c) => {
      c.fillStyle = '#04120A';
      c.fillRect(0, 0, 800, 500);
      c.strokeStyle = 'rgba(61,255,122,0.5)';
      c.lineWidth = 4;
      c.strokeRect(30, 30, 740, 440);
      c.fillStyle = '#3DFF7A';
      let r = fitText(c, OUTRO.upgraded, { x: 60, y: 110, w: 680, h: 170 }, { id: 'sixteen/outro/laptop-upgraded', family: CF.display7, weight: 700, maxSize: 170, minSize: 40, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.06 });
      drawFitted(c, r);
      c.fillStyle = '#BFFFD2';
      r = fitText(c, OUTRO.upgradedSub, { x: 80, y: 300, w: 640, h: 80 }, { id: 'sixteen/outro/laptop-sub', family: CF.mono, weight: 500, maxSize: 52, minSize: 16, align: 'center', valign: 'middle', maxLines: 1 });
      drawFitted(c, r);
    });
    const alu = std(cin, { color: '#9aa0a8', metalness: 0.9, roughness: 0.35, env: 0.6 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.22), alu);
    base.position.y = 0.006;
    const lid = new THREE.Group();
    lid.position.set(0, 0.012, -0.105);
    lid.rotation.x = -0.32;
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.21, 0.008), alu);
    shell.position.set(0, 0.105, -0.004);
    this.screen = new THREE.MeshBasicMaterial({ map: this.before, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.181), this.screen);
    scr.position.set(0, 0.105, 0.001);
    lid.add(shell, scr);
    this.group.add(base, lid);
  }
  /** on 0 → 1: the screen flips from the old generic app to UPGRADED (a white flash at the swap) */
  update(o: { on: number }) {
    this.screen.map = o.on >= 0.5 ? this.after : this.before;
    const flash = Math.max(0, 1 - Math.abs(o.on - 0.5) * 8);
    this.screen.color.setScalar(1.6 + flash * 3);
  }
}

// ---------------------------------------------------------------- the windows of the companies that get Sable
const WIN_FRAG = /* glsl */ `
  uniform float uT, uFlip, uDawn;
  uniform sampler2D uUp;
  varying vec2 vUv; varying vec3 vW;
  float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  void main(){
    // towers of curtain wall: 26 × 18 windows, each with a desk monitor facing out
    vec2 g = vUv * vec2(14.0, 10.0);
    vec2 id = floor(g); vec2 f = fract(g);
    float mull = step(0.06, f.x) * step(f.x, 0.94) * step(0.1, f.y) * step(f.y, 0.92);
    vec3 glass = mix(vec3(0.09, 0.12, 0.16), vec3(0.55, 0.62, 0.7), uDawn * (0.6 + 0.4 * vUv.y));
    // (sweep 7) the glass reflects the morning sky: warm low, blue high, a soft diagonal sun glare across the face
    glass = mix(glass, mix(vec3(0.78, 0.62, 0.48), vec3(0.42, 0.55, 0.72), vUv.y), 0.35 * uDawn);
    float glare = exp(-pow(vUv.x * 0.8 + vUv.y * 0.6 - 0.62, 2.0) / 0.012);
    vec3 col = glass * (0.85 + 0.3 * h12(id)) + vec3(1.0, 0.85, 0.65) * glare * 0.35 * uDawn;
    // the monitor in each window: a generic mark (two bars) before, UPGRADED after its own moment
    vec2 m = (f - vec2(0.5, 0.42)) / vec2(0.62, 0.42);
    float scr = step(abs(m.x), 0.5) * step(abs(m.y), 0.5);
    float at = h12(id + 7.0);
    float flipped = step(at, uFlip);
    vec3 before = mix(vec3(0.05, 0.08, 0.12), vec3(0.2, 0.35, 0.6), step(abs(m.y + 0.1), 0.08) * step(abs(m.x), 0.3));
    vec3 after = texture2D(uUp, m + 0.5).rgb * vec3(0.24, 1.0, 0.48) * 1.6;
    vec3 screen = mix(before, after, flipped);
    // the instant of the flip: a white wipe
    float wipe = smoothstep(0.02, 0.0, abs(uFlip - at)) * step(abs(m.x), 0.5);
    col = mix(col, screen + wipe * 1.5, scr * 0.95);
    col *= mix(0.25, 1.0, mull);
    // (sweep 7) the floor slabs: a sunlit spandrel band under each row of windows, and a fin at each bay
    float slab = 1.0 - step(0.1, f.y);
    float fin = 1.0 - step(0.035, f.x);
    vec3 stone = vec3(0.74, 0.68, 0.6) * (0.75 + 0.25 * vUv.y) * (0.92 + 0.08 * h12(id + 3.0));
    col = mix(col, stone, slab * 0.9);
    col = mix(col, vec3(0.16, 0.17, 0.19), fin * 0.8);
    gl_FragColor = vec4(col, 1.0);
  }`;

export class Windows {
  readonly group = new THREE.Group();
  private mat: THREE.ShaderMaterial;
  static async create() {
    await loadCanvasFonts();
    return new Windows();
  }
  private constructor() {
    const up = canvasTex(512, 256, (c) => {
      c.fillStyle = '#000000';
      c.fillRect(0, 0, 512, 256);
      c.fillStyle = '#FFFFFF';
      let r = fitText(c, OUTRO.upgraded, { x: 20, y: 40, w: 472, h: 120 }, { id: 'sixteen/outro/win-upgraded', family: CF.display7, weight: 700, maxSize: 120, minSize: 30, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.06 });
      drawFitted(c, r);
      r = fitText(c, OUTRO.upgradedSub, { x: 40, y: 165, w: 432, h: 60 }, { id: 'sixteen/outro/win-sub', family: CF.mono, weight: 500, maxSize: 40, minSize: 14, align: 'center', valign: 'middle', maxLines: 1 });
      drawFitted(c, r);
    });
    up.flipY = true;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: WIN_FRAG,
      uniforms: { uT: { value: 0 }, uFlip: { value: 0 }, uDawn: { value: 1 }, uUp: { value: up } },
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(14 * 2.4, 10 * 3.0), this.mat);
    this.group.add(wall);
  }
  /** flip 0 (none) .. 1 (every screen upgraded) */
  update(o: { flip: number; dawn?: number }) {
    this.mat.uniforms.uFlip.value = o.flip;
    this.mat.uniforms.uDawn.value = o.dawn ?? 1;
  }
}
void SH;
