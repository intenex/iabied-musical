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
 *                 red grease pencil and OUTRO.sheetMark scrawled beside them; a photographer's loupe (clear skirt,
 *                 black knurled barrel) whose lens shows a magnified frame (the violet "language" frame).
 *                 Its desk (sweep 7: it lay on the bench's flat grey under the room's even light, the loupe a white
 *                 tub): a desk lamp's warm pool from back left that casts (LAMP), a cutting mat (MAT), the china
 *                 marker that drew the circles (MARKER), the night's printout folded at the back (PRINTOUT), the
 *                 engineers' coffee (COFFEE); the RC paper curls a little at its long edges (CURL)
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

// The desk, in the sheet group's local metres: x right, z toward the lens (O3/O4 look from +z, down), y up from the
// bench top. Everything here is only seen in O3 and O4.
/** the desk lamp: a warm spot from back left of the sheet (out of frame); its pool falls off over the mat; it casts */
const LAMP = { color: '#ffd2a0', power: 3.4, pos: new THREE.Vector3(-0.52, 0.46, -0.06), aim: new THREE.Vector3(0.04, 0, 0.04), angle: 0.6, penumbra: 0.85, map: 1024, soft: 4 };
/** the desk lamp itself (an anglepoise in dark green enamel; out of O3/O4's frames, seen on the bench in O2): its weighted
 *  base on the bench (`base`, radius, height), the two arms' length, which way the elbow rises (`bend`, from the
 *  base-head line), the shade (length, mouth radius) round the bulb at LAMP.pos, and the bulb's glow. It casts no
 *  shadow (the lamp's own light starts inside its shade) */
const LAMP_BODY = { base: new THREE.Vector3(-0.7, 0, -0.36), baseR: 0.075, baseH: 0.026, arm: 0.4, bend: new THREE.Vector3(-0.6, 0.4, -0.7), shadeLen: 0.12, mouthR: 0.078, enamel: '#1d2a25', bulb: 2.4 };
/** the cutting mat under the sheet (a cm grid, rulers, knife scores): size, thickness, centre, turn, colour. Its top is
 *  the group's y 0 (outro.ts's SHEET_AT sits on it); the bench is at y −MAT.t */
const MAT = { w: 0.6, d: 0.45, t: 0.003, at: new THREE.Vector3(0.03, 0, -0.03), yaw: -0.035, color: '#162c27' };
/** the china marker that drew the circles, lying beside the sheet (length, radius) */
const MARKER = { at: new THREE.Vector3(0.232, 0, -0.08), yaw: 0.62, len: 0.125, r: 0.0055 };
/** the night's printout, folded green-bar, at the back left (a 15 x 11 in page; its stack's height) */
const PRINTOUT = { at: new THREE.Vector3(-0.22, 0, -0.41), yaw: 0.1, w: 0.381, d: 0.279, h: 0.016 };
/** the engineers' coffee at the back right */
const COFFEE = { at: new THREE.Vector3(0.17, 0, -0.33), yaw: 2.4, glaze: '#34505e' };
/** the sheet's curl: RC paper lifts along its long edges (metres at the edge) */
const CURL = 0.0025;
/** the loupe's skirt radius (its footprint) */
const LOUPE_R = 0.0332;
/** the sheet's soft contact shadow on the mat (it lies a hair above it): darkness, spread, offset away from the lamp */
const CONTACT = { a: 0.55, spread: 0.008, off: new THREE.Vector3(0.004, 0, 0.002) };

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

/** shadows on: cast and receive for every mesh under `o` */
function shade(o: THREE.Object3D, cast = true, receive = true) {
  o.traverse((m) => {
    if ((m as THREE.Mesh).isMesh) {
      m.castShadow = cast;
      m.receiveShadow = receive;
    }
  });
}

/** a glazed mug of coffee (also on the control-room bench in O3, the engineers' morning coffee: outro-sheet.ts) */
export function mug(cin: Cinema, glazeColor = '#efebe3') {
  const g = new THREE.Group();
  const pts = [
    [0.0, 0.0],
    [0.034, 0.0],
    [0.039, 0.003],
    [0.041, 0.015],
    [0.0425, 0.09],
    [0.0423, 0.0955],
    [0.0405, 0.0965],
    [0.0388, 0.093],
    [0.0382, 0.012],
    [0.0, 0.009],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const glaze = std(cin, { color: glazeColor, roughness: 0.22, env: 0.6 });
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 56), glaze);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.0062, 14, 40, Math.PI * 1.15), glaze);
  handle.rotation.z = -Math.PI * 0.575;
  handle.position.set(0.04, 0.05, 0);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.0385, 48), std(cin, { color: '#24130a', roughness: 0.06, env: 0.9 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.079;
  g.add(body, handle, coffee);
  shade(g);
  return g;
}

/** a self-healing cutting mat: mottled dark green, a 1 cm grid (every 5 cm stronger), rulers on two edges, the 45° and
 *  60° guides, knife scores */
function matTex() {
  const W = 2048;
  const H = Math.round((W * MAT.d) / MAT.w);
  const cm = W / (MAT.w * 100);
  return canvasTex(W, H, (c) => {
    c.fillStyle = MAT.color;
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) {
      const v = hash(i * 3.1) > 0.5 ? 255 : 0;
      c.fillStyle = `rgba(${v},${v},${v},${0.012 + 0.02 * hash(i * 7.7)})`;
      const r = 2 + 9 * hash(i * 1.9);
      c.fillRect(hash(i) * W, hash(i + 9999) * H, r, r);
    }
    const m = 1.5 * cm;
    for (let x = 0, k = 0; m + x <= W - m + 1; x += cm, k++) {
      c.strokeStyle = k % 5 ? 'rgba(160,200,180,0.16)' : 'rgba(175,215,195,0.34)';
      c.lineWidth = k % 5 ? 1.3 : 2.2;
      c.beginPath();
      c.moveTo(m + x, m);
      c.lineTo(m + x, H - m);
      c.stroke();
    }
    for (let y = 0, k = 0; m + y <= H - m + 1; y += cm, k++) {
      c.strokeStyle = k % 5 ? 'rgba(160,200,180,0.16)' : 'rgba(175,215,195,0.34)';
      c.lineWidth = k % 5 ? 1.3 : 2.2;
      c.beginPath();
      c.moveTo(m, m + y);
      c.lineTo(W - m, m + y);
      c.stroke();
    }
    // the rulers: ticks every mm along the top and left margins, numbers every cm
    c.fillStyle = 'rgba(190,225,205,0.5)';
    c.font = `500 ${Math.round(cm * 0.42)}px "${CF.mono}"`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let k = 0; m + k * cm <= W - m + 1; k++) c.fillText(String(k), m + k * cm, m * 0.42);
    for (let k = 1; m + k * cm <= H - m + 1; k++) c.fillText(String(k), m * 0.42, m + k * cm);
    c.strokeStyle = 'rgba(175,215,195,0.3)';
    c.lineWidth = 1;
    for (let k = 0; m + k * cm * 0.1 <= W - m; k++) {
      const x = m + k * cm * 0.1;
      c.beginPath();
      c.moveTo(x, m);
      c.lineTo(x, m - (k % 10 ? (k % 5 ? 0.12 : 0.2) : 0.3) * cm);
      c.stroke();
    }
    // the angle guides from the bottom left corner
    c.strokeStyle = 'rgba(175,215,195,0.2)';
    c.lineWidth = 1.6;
    for (const a of [Math.PI / 4, Math.PI / 3]) {
      c.beginPath();
      c.moveTo(m, H - m);
      c.lineTo(m + Math.cos(a) * 14 * cm, H - m - Math.sin(a) * 14 * cm);
      c.stroke();
    }
    // knife scores: years of trimming prints
    for (let i = 0; i < 70; i++) {
      const x = hash(i * 5.3) * W;
      const y = hash(i * 8.1 + 2) * H;
      const a = hash(i * 2.2) > 0.6 ? (hash(i) > 0.5 ? 0 : Math.PI / 2) + (hash(i * 4.4) - 0.5) * 0.04 : hash(i * 6.6) * Math.PI;
      const l = (2 + 16 * hash(i * 9.9)) * cm;
      c.strokeStyle = `rgba(200,230,215,${0.05 + 0.08 * hash(i * 3.3)})`;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      c.stroke();
    }
  });
}

/** the top page of the night's green-bar printout: tractor strips with their holes, pale green bars three lines tall,
 *  the dot-matrix lines (grey dashes), the fold's perforation */
function greenBarTex() {
  const W = 1536;
  const H = Math.round((W * PRINTOUT.d) / PRINTOUT.w);
  const inch = W / 15;
  return canvasTex(W, H, (c) => {
    c.fillStyle = '#EEF0E8';
    c.fillRect(0, 0, W, H);
    const x0 = inch * 0.5;
    const x1 = W - inch * 0.5;
    for (let y = 0, k = 0; y < H; y += inch * 0.5, k++) {
      if (k % 2 === 0) {
        c.fillStyle = 'rgba(132,192,146,0.78)';
        c.fillRect(x0, y, x1 - x0, inch * 0.5);
      }
    }
    // tractor holes every half inch, the strips' perforation
    c.fillStyle = '#1b1d1c';
    for (let y = inch * 0.25; y < H; y += inch * 0.5) {
      for (const x of [inch * 0.25, W - inch * 0.25]) {
        c.beginPath();
        c.arc(x, y, inch * 0.078, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.strokeStyle = 'rgba(80,90,85,0.35)';
    c.setLineDash([4, 5]);
    for (const x of [x0, x1]) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, H);
      c.stroke();
    }
    c.setLineDash([]);
    // the printed lines: a dot-matrix log, grey dashes of varying length
    c.fillStyle = 'rgba(40,46,44,0.55)';
    for (let line = 0; line < 60; line++) {
      const y = inch * 0.35 + line * (inch / 6);
      if (y > H - inch * 0.2 || hash(line * 3.7) < 0.18) continue;
      let x = x0 + inch * 0.3;
      const end = x0 + inch * (2.5 + 10.5 * hash(line * 1.3));
      while (x < end) {
        const w = inch * (0.08 + 0.5 * hash(x * 0.013 + line));
        c.fillRect(x, y, Math.min(w, end - x), inch * 0.07);
        x += w + inch * 0.1;
      }
    }
  });
}

/** the stack's sides: the edges of the folded pages, fine lines */
function pageEdgeTex() {
  return canvasTex(512, 64, (c) => {
    c.fillStyle = '#d9dbd2';
    c.fillRect(0, 0, 512, 64);
    for (let y = 0; y < 64; y += 2) {
      c.fillStyle = `rgba(90,96,92,${0.12 + 0.2 * hash(y * 1.7)})`;
      c.fillRect(0, y, 512, 1);
    }
  });
}

/** the china marker: a wax core in a red paper wrap with its peel string; the tip worn round from the circles */
function marker(cin: Cinema) {
  const g = new THREE.Group();
  const wrap = canvasTex(512, 96, (c) => {
    c.fillStyle = '#B5231C';
    c.fillRect(0, 0, 512, 96);
    // the wrap's spiral seams and the peel string (lighter thread)
    for (let k = -2; k < 14; k++) {
      c.strokeStyle = 'rgba(70,8,6,0.55)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(k * 40, 0);
      c.lineTo(k * 40 + 60, 96);
      c.stroke();
    }
    c.strokeStyle = 'rgba(245,235,220,0.85)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, 20);
    c.lineTo(512, 70);
    c.stroke();
  });
  wrap.wrapS = THREE.RepeatWrapping;
  const L = MARKER.len;
  const R = MARKER.r;
  const bodyLen = L * 0.84;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, bodyLen, 28, 1), std(cin, { map: wrap, roughness: 0.75, env: 0.05 }));
  body.rotation.z = Math.PI / 2;
  // the wax where the wrap is peeled back, and the worn tip
  const wax = std(cin, { color: '#A51E18', roughness: 0.32, env: 0.25 });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.82, R * 0.82, L * 0.06, 24), wax);
  core.rotation.z = Math.PI / 2;
  core.position.x = bodyLen / 2 + L * 0.03;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(R * 0.82, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), wax);
  tip.scale.set(1, 1.5, 1);
  tip.rotation.z = -Math.PI / 2;
  tip.position.x = bodyLen / 2 + L * 0.06;
  const cap = new THREE.Mesh(new THREE.CircleGeometry(R, 28), std(cin, { color: '#8E1A14', roughness: 0.6 }));
  cap.rotation.y = -Math.PI / 2;
  cap.position.x = -bodyLen / 2;
  g.add(body, core, tip, cap);
  shade(g);
  return g;
}

/** the paper's surface: fibre under the gloss (a roughness map) */
function paperRoughTex() {
  return canvasTex(
    512,
    512,
    (c) => {
      c.fillStyle = 'rgb(105,105,105)';
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 6000; i++) {
        const v = 80 + 70 * hash(i * 2.9);
        c.fillStyle = `rgba(${v},${v},${v},0.35)`;
        c.fillRect(hash(i) * 512, hash(i + 77) * 512, 1 + 3 * hash(i * 5.1), 1);
      }
    },
  );
}

/** the desk lamp's body (LAMP_BODY): base, two parallel-rod arms with springs, the shade aimed along LAMP's beam with
 *  the bulb at LAMP.pos */
function deskLamp(cin: Cinema) {
  const B = LAMP_BODY;
  const g = new THREE.Group();
  const enamel = std(cin, { color: B.enamel, roughness: 0.38, metalness: 0.2, env: 0.25 });
  const steel = std(cin, { color: '#9a9c98', roughness: 0.3, metalness: 1, env: 0.5 });
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) => {
    const d = b.clone().sub(a);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), m);
    c.position.copy(a).add(b).multiplyScalar(0.5);
    c.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    g.add(c);
    return c;
  };
  // the base: a weighted disc with a bevel, and the pivot's yoke on it
  const base = new THREE.Mesh(new THREE.CylinderGeometry(B.baseR * 0.92, B.baseR, B.baseH, 40), enamel);
  base.position.copy(B.base).setY(B.baseH / 2 - MAT.t);
  g.add(base);
  const pivot = B.base.clone().setY(B.baseH - MAT.t + 0.03);
  rod(B.base.clone().setY(B.baseH - MAT.t), pivot, 0.012, enamel);
  // the head's pivot behind the shade, the elbow where two equal arms meet (raised back and up, `bend`)
  const dir = LAMP.aim.clone().sub(LAMP.pos).normalize();
  const head = LAMP.pos.clone().addScaledVector(dir, -B.shadeLen * 0.75);
  const bh = head.clone().sub(pivot);
  const half = bh.length() / 2;
  const up = B.bend.clone().addScaledVector(bh.clone().normalize(), -B.bend.dot(bh.clone().normalize())).normalize();
  const elbow = pivot.clone().addScaledVector(bh, 0.5).addScaledVector(up, Math.sqrt(Math.max(0, B.arm * B.arm - half * half)));
  // each arm is a pair of rods 2 cm apart (across the arm's plane), with a spring beside the lower one
  const side = bh.clone().cross(up).normalize().multiplyScalar(0.011);
  for (const s of [1, -1]) {
    rod(pivot.clone().addScaledVector(side, s), elbow.clone().addScaledVector(side, s), 0.0045, enamel);
    rod(elbow.clone().addScaledVector(side, s), head.clone().addScaledVector(side, s), 0.0045, enamel);
  }
  rod(pivot.clone().addScaledVector(side, 2.6).addScaledVector(up, 0.03), elbow.clone().addScaledVector(side, 2.6).addScaledVector(bh, -0.1), 0.006, steel);
  for (const p of [pivot, elbow, head]) rod(p.clone().addScaledVector(side, -1.6), p.clone().addScaledVector(side, 1.6), 0.008, steel);
  // the shade: an open cone from its neck at the head pivot to the mouth past the bulb; dark outside, a warm-white
  // reflector inside lit by the bulb
  const shadeGeo = new THREE.CylinderGeometry(0.026, B.mouthR, B.shadeLen, 36, 1, true);
  const outer = new THREE.Mesh(shadeGeo, enamel);
  const inner = new THREE.Mesh(shadeGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2bd').multiplyScalar(0.9), side: THREE.BackSide }));
  inner.scale.setScalar(0.985);
  const neck = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 10), enamel);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0d8').multiplyScalar(B.bulb), toneMapped: false }));
  for (const m of [outer, inner]) {
    m.position.copy(head).addScaledVector(dir, B.shadeLen / 2);
    m.quaternion.setFromUnitVectors(V(0, -1, 0), dir); // the wide mouth (−y) forward
    g.add(m);
  }
  neck.position.copy(head);
  bulb.position.copy(LAMP.pos);
  g.add(neck, bulb);
  shade(g, false, true);
  return g;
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
    // the sheet: RC paper, a little curl along its long edges, fibre under the gloss
    const geo = new THREE.PlaneGeometry(SHEET.w, SHEET.h, 36, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const e = Math.abs(pos.getX(i)) / (SHEET.w / 2);
      pos.setZ(i, CURL * Math.pow(e, 6));
    }
    geo.computeVertexNormals();
    const rough = paperRoughTex();
    rough.colorSpace = THREE.NoColorSpace;
    rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
    rough.repeat.set(3, 3);
    const sheet = new THREE.Mesh(geo, std(cin, { map: this.tex, roughness: 0.5, roughnessMap: rough, env: 0.05 }));
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.y = 0.001;
    sheet.receiveShadow = true; // the loupe's and the marker's shadows (it doesn't cast: a flat sheet shadowed itself black)
    this.group.add(sheet);
    // its soft contact shadow on the mat
    // (the plane is the sheet + 2 cm a side; the blurred core is the sheet + CONTACT.spread a side)
    const cs = canvasTex(256, 200, (c) => {
      const fx = (SHEET.w + CONTACT.spread * 2) / (SHEET.w + 0.04);
      const fy = (SHEET.h + CONTACT.spread * 2) / (SHEET.h + 0.04);
      c.fillStyle = '#000';
      c.filter = 'blur(5px)';
      c.fillRect((256 * (1 - fx)) / 2, (200 * (1 - fy)) / 2, 256 * fx, 200 * fy);
    });
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(SHEET.w + 0.04, SHEET.h + 0.04),
      new THREE.MeshBasicMaterial({ map: cs, transparent: true, opacity: CONTACT.a, depthWrite: false, color: '#000' }),
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(CONTACT.off.x, 0.0003, CONTACT.off.z);
    this.group.add(contact);
    // the loupe: a photographer's loupe; a clear acrylic skirt lets the lamp in, a black knurled barrel, the lens on
    // top shows one frame magnified (kept at 0.0505 m, where O4 aims)
    const skirtPts = [
      [0.0332, 0.0],
      [0.0332, 0.0016],
      [0.0296, 0.024],
      [0.0284, 0.024],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const acr = new THREE.MeshPhysicalMaterial({ color: '#eef5f4', roughness: 0.04, transparent: true, opacity: 0.1, envMap: cin.envMap, envMapIntensity: 0.55, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
    const skirt = new THREE.Mesh(new THREE.LatheGeometry(skirtPts, 72), acr);
    // the skirt's polished foot catches the lamp
    const foot = new THREE.Mesh(new THREE.TorusGeometry(0.0331, 0.0011, 8, 72), std(cin, { color: '#f6fbf9', roughness: 0.08, env: 0.5, transparent: true, opacity: 0.32, emissive: '#ffe2c0', emissiveIntensity: 0.04 }));
    foot.rotation.x = Math.PI / 2;
    foot.position.y = 0.0011;
    const black = std(cin, { color: '#0d0e0f', roughness: 0.42, env: 0.22 });
    const barrelPts = [
      [0.0286, 0.0236],
      [0.031, 0.0262],
      [0.031, 0.0478],
      [0.0298, 0.0512],
      [0.0279, 0.0518],
      [0.0276, 0.0506],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const barrel = new THREE.Mesh(new THREE.LatheGeometry(barrelPts, 72), black);
    // the grip: a knurled band (ribs)
    const ribs = new THREE.Group();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.012, 0.0012), black);
      rib.position.set(Math.cos(a) * 0.0313, 0.037, Math.sin(a) * 0.0313);
      rib.rotation.y = -a;
      ribs.add(rib);
    }
    const mag = this.tex.clone();
    mag.needsUpdate = true;
    const f = frameRect(LOUPE_FRAME[0], LOUPE_FRAME[1]);
    const zoomW = (f.w * 1.15) / PX.w;
    const zoomH = (f.w * 1.15) / PX.h;
    mag.repeat.set(zoomW, zoomH);
    mag.offset.set((f.x + f.w / 2) / PX.w - zoomW / 2, 1 - (f.y + f.h / 2) / PX.h - zoomH / 2);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0277, 64), std(cin, { map: mag, roughness: 0.5, env: 0.04, emissive: '#ffffff', emissiveMap: mag, emissiveIntensity: 0.25 }));
    lens.rotation.x = -Math.PI / 2;
    lens.position.y = 0.0505;
    // the lens's glass: the lamp's highlight and the room in it
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.0277, 64), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.04, envMap: cin.envMap, envMapIntensity: 0.5, clearcoat: 1, depthWrite: false }));
    glass.rotation.x = -Math.PI / 2;
    glass.position.y = 0.0509;
    this.loupe.add(skirt, foot, barrel, ribs, lens, glass);
    barrel.castShadow = true;
    ribs.traverse((o) => (o.castShadow = true));
    this.group.add(this.loupe);
    this.placeLoupe(1);
    // ---- the desk
    const matEdge = std(cin, { color: '#0e1a17', roughness: 0.85, env: 0.02 });
    const matTop = std(cin, { map: matTex(), roughness: 0.82, env: 0.03 });
    const mat = new THREE.Mesh(new THREE.BoxGeometry(MAT.w, MAT.t, MAT.d), [matEdge, matEdge, matTop, matEdge, matEdge, matEdge]);
    mat.rotation.y = MAT.yaw;
    mat.position.set(MAT.at.x, -MAT.t / 2, MAT.at.z);
    mat.receiveShadow = true;
    const mk = marker(cin);
    mk.position.set(MARKER.at.x, MARKER.r, MARKER.at.z);
    mk.rotation.y = MARKER.yaw;
    const page = std(cin, { map: greenBarTex(), roughness: 0.85, env: 0.03 });
    const edge = std(cin, { map: pageEdgeTex(), roughness: 0.9, env: 0.02 });
    const stack = new THREE.Mesh(new THREE.BoxGeometry(PRINTOUT.w, PRINTOUT.h, PRINTOUT.d), [edge, edge, page, edge, edge, edge]);
    stack.position.set(PRINTOUT.at.x, PRINTOUT.h / 2 - MAT.t, PRINTOUT.at.z);
    stack.rotation.y = PRINTOUT.yaw;
    shade(stack);
    const cup = mug(cin, COFFEE.glaze);
    cup.position.copy(COFFEE.at).setY(-MAT.t);
    cup.rotation.y = COFFEE.yaw;
    this.group.add(mat, mk, stack, cup);
    // the desk lamp's warm spot (the shot's key); the renderer's shadow map is on for the film (intro.ts, the office)
    cin.renderer.shadowMap.enabled = true;
    const lamp = new THREE.SpotLight(LAMP.color, LAMP.power, 0, LAMP.angle, LAMP.penumbra, 2);
    lamp.position.copy(LAMP.pos);
    lamp.target.position.copy(LAMP.aim);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(LAMP.map, LAMP.map);
    lamp.shadow.radius = LAMP.soft;
    lamp.shadow.bias = -0.0003;
    lamp.shadow.normalBias = 0.004;
    lamp.shadow.camera.near = 0.1;
    lamp.shadow.camera.far = 2;
    this.group.add(lamp, lamp.target);
    this.group.add(deskLamp(cin));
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
    // it rides up onto the paper (and its curled edge) as its skirt slides over it, never through it
    const x = Math.abs(this.loupe.position.x);
    const over = Math.min(1, Math.max(0, (SHEET.w / 2 - (x - LOUPE_R)) / 0.012));
    const e = Math.min(1, (x + LOUPE_R) / (SHEET.w / 2));
    this.loupe.position.y = over * (0.001 + CURL * Math.pow(e, 6));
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
/** (sweep 7, eighth pass) tower A's curtain wall, so it reads as glass with rooms behind it, not a grid of flat
 *  tiles: how much each pane reflects (`reflect`; the rest shows the room), the clouds drifting across the glass
 *  (`cloud`: scale, strength), each pane's own tilt (`pane`: the brightness spread of panes never quite flat), the
 *  share of windows with blinds down (`blinds`) and how far, the room's ceiling light band (`ceiling`), the shadow the
 *  slab above throws into each window's reveal (`reveal`), and the share of windows with no screen (`empty`) */
const WIN_LOOK = { reflect: 0.6, cloud: [2.6, 0.35], pane: 0.26, blinds: 0.4, blindMax: 0.55, ceiling: 0.45, reveal: 0.4, empty: 0.12 };
const WIN_FRAG = /* glsl */ `
  uniform float uT, uFlip, uDawn;
  uniform sampler2D uUp;
  varying vec2 vUv; varying vec3 vW;
  float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vn(vec2 p){ vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); return mix(mix(h12(i), h12(i + vec2(1.0, 0.0)), u.x), mix(h12(i + vec2(0.0, 1.0)), h12(i + vec2(1.0, 1.0)), u.x), u.y); }
  void main(){
    // towers of curtain wall: 14 × 10 windows, each with a desk monitor facing out
    vec2 g = vUv * vec2(14.0, 10.0);
    vec2 id = floor(g); vec2 f = fract(g);
    float mull = step(0.06, f.x) * step(f.x, 0.94) * step(0.1, f.y) * step(f.y, 0.92);
    vec3 glass = mix(vec3(0.09, 0.12, 0.16), vec3(0.55, 0.62, 0.7), uDawn * (0.6 + 0.4 * vUv.y));
    // (sweep 7) the glass reflects the morning sky: warm low, blue high, a soft diagonal sun glare across the face
    glass = mix(glass, mix(vec3(0.78, 0.62, 0.48), vec3(0.42, 0.55, 0.72), vUv.y), 0.35 * uDawn);
    // (eighth pass) the sky's clouds drift across the glass, and each pane, never quite flat, catches its own share
    float cloud = 0.65 * vn(vUv * ${WIN_LOOK.cloud[0].toFixed(2)} + vec2(3.1, 7.7)) + 0.35 * vn(vUv * ${(WIN_LOOK.cloud[0] * 2.7).toFixed(2)} + vec2(9.2, 1.3));
    float tilt = h12(id + 11.0);
    glass *= (1.0 - ${WIN_LOOK.cloud[1].toFixed(2)} * 0.5 + ${WIN_LOOK.cloud[1].toFixed(2)} * cloud) * (1.0 - ${WIN_LOOK.pane.toFixed(2)} * 0.5 + ${WIN_LOOK.pane.toFixed(2)} * tilt) * (1.0 + 0.16 * (f.y - 0.5) * (tilt - 0.5));
    float glare = exp(-pow(vUv.x * 0.8 + vUv.y * 0.6 - 0.62, 2.0) / 0.012);
    // the room behind: a dim floor and back wall, the ceiling's light band at the top, blinds part-way down in some
    vec3 room = mix(vec3(0.05, 0.055, 0.065), vec3(0.11, 0.115, 0.12), smoothstep(0.1, 0.7, f.y)) * (0.8 + 0.4 * h12(id + 29.0));
    room += vec3(0.75, 0.78, 0.8) * ${WIN_LOOK.ceiling.toFixed(2)} * smoothstep(0.76, 0.8, f.y) * (1.0 - smoothstep(0.85, 0.88, f.y)) * step(0.25, h12(id + 31.0));
    float hasBlind = step(1.0 - ${WIN_LOOK.blinds.toFixed(2)}, h12(id + 5.0));
    float drop = 0.92 - (0.12 + ${(WIN_LOOK.blindMax - 0.12).toFixed(2)} * h12(id + 13.0)) * hasBlind;
    float blind = hasBlind * step(drop, f.y);
    vec3 slats = vec3(0.7, 0.68, 0.63) * (0.9 + 0.1 * step(0.5, fract(f.y * 36.0))) * (0.85 + 0.15 * tilt);
    room = mix(room, slats, blind);
    float refl = ${WIN_LOOK.reflect.toFixed(2)} * (0.75 + 0.5 * cloud * tilt);
    vec3 col = mix(room, glass, refl) * (0.9 + 0.2 * h12(id)) + vec3(1.0, 0.85, 0.65) * glare * 0.35 * uDawn;
    // the monitor in each window (a little off-centre, a little bigger or smaller; a few rooms have none): a generic
    // mark (two bars) before, UPGRADED after its own moment
    vec2 mc = vec2(0.5 + (h12(id + 17.0) - 0.5) * 0.22, 0.4);
    float ms = 0.88 + 0.24 * h12(id + 19.0);
    vec2 m = (f - mc) / (vec2(0.62, 0.42) * ms);
    float scr = step(abs(m.x), 0.5) * step(abs(m.y), 0.5) * step(${WIN_LOOK.empty.toFixed(2)}, h12(id + 23.0)) * (1.0 - blind);
    float at = h12(id + 7.0);
    float flipped = step(at, uFlip);
    vec3 before = mix(vec3(0.05, 0.08, 0.12), vec3(0.2, 0.35, 0.6), step(abs(m.y + 0.1), 0.08) * step(abs(m.x), 0.3));
    vec3 after = texture2D(uUp, m + 0.5).rgb * vec3(0.24, 1.0, 0.48) * 1.6;
    vec3 screen = mix(before, after, flipped);
    // the instant of the flip: a white wipe
    float wipe = smoothstep(0.02, 0.0, abs(uFlip - at)) * step(abs(m.x), 0.5);
    col = mix(col, screen + wipe * 1.5, scr * 0.95);
    // the slab above shades the top of each window's reveal
    col *= 1.0 - ${WIN_LOOK.reveal.toFixed(2)} * smoothstep(0.78, 0.92, f.y);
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
