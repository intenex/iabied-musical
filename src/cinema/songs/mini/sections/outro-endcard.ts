import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { seg, smooth, easeInOutCubic, lerp, hash, noise1 } from '../../../kit/anim.ts';
import { FONT_BYTES, glyphIndex } from '../../../heroes/sh-log-font.ts';
import { SHARED } from '../copy.ts';

/**
 * THE END CARD (No. 11 outro, builder E): SHARED.endCard in THE LOG's type, as
 * No. 10's film ends: printed by the LOG's 9-pin printer (heroes/sh-log-font.ts,
 * its 5×7 draft font) in ribbon ink on a sheet of green-bar fan-fold paper,
 * lying on the top of the night's stack, the next sheet rising away toward the
 * (unseen) printer. A real object in a pool of warm light on a dark desk: paper
 * fibre, pale green bands every half inch, tractor-feed holes punched through
 * both margins, perforated tear lines, a worn pin that prints one row of every
 * letter a little fainter, double-struck headline dots.
 *
 *   const card = new EndCard(cin);    ctx.group.add(card.group)   (builds the paper for cin.portrait)
 *   card.update(cin, t, t0)           per sub-frame while on screen: lights up from t0, poses the camera
 *
 * Layout: each block's text is wrapped and sized to its box like kit/fit.ts does
 * for canvas fonts (largest dot pitch that fits, a safe margin, never a fixed
 * size); anything that still can't fit at the smallest pitch is reported in
 * window.__fitOverflows, so render/qa-fit.ts catches it.
 */

// ---------------------------------------------------------------- tweakables
/** paper: cream stock, the pale green bars, ribbon ink (blue-black, a little worn) */
const PAPER = '#EFEDE0';
const BAR = '#CDE4C8';
const INK = 'rgba(22,27,30,A)';
/** the printed dot's radius (share of the pin pitch) */
const DOT_R = 0.7;
/** pixels per inch of the paper texture */
const PPI = 150;
/** the sheet (inches): 14 7/8 × 11 wide-carriage stock in 16:9; 9 1/2 × 11 in 9:16 */
const SHEET = { l: { w: 14.875, h: 11 }, p: { w: 9.5, h: 11 } };
/** one inch in world units (the scene is in metres) */
const IN = 0.0254;
/** the stack of the night's sheets under the card (m) */
const STACK = 0.018;
/** the next sheet rising away from the top fold toward the printer (radians up from flat) */
const RISE = 1.05;
/** the light comes up over this long from t0 (s) */
const FADE = 0.9;
/** camera: distance (m), tilt from straight down (rad), field of view, slow push (start → end distance factor) */
const CAM = { l: { d: 0.47, tilt: 0.42, fov: 30, push: [1.05, 0.97] }, p: { d: 0.47, tilt: 0.3, fov: 50, push: [1.04, 0.98] } };
/** the weak pin (row 0..6) that prints a little fainter on every letter */
const WEAK_PIN = 3;
/** the lamp's strength */
const KEY = 1.9;
/**
 * (sweep 10 round 9) KANA AND HANZI: THE LOG's 5x7 font has slots for Latin only, so in ja and zh-Hans every line of
 * the card printed as rows of '?'. A character it has no slot for is struck as a 24-pin printer sets kanji: a
 * `KANJI.n` x `KANJI.n` grid of half-pitch dots, two cells wide, cut from the language's own face (the canvas font
 * setter adds it), its top `KANJI.rise` rows of the Latin pitch above the caps. `?mnendcjk=0` = the '?' rows.
 */
const KANJI = { n: 22, rise: 2, cut: 0.4 };
const CJK_OLD = typeof location !== 'undefined' && location.search.includes('mnendcjk=0');
const Q_SLOT = glyphIndex('?');
/** a character struck from the kanji grid (two cells wide) rather than THE LOG's font */
const isKanji = (ch: string) => !CJK_OLD && ch !== '?' && glyphIndex(ch) === Q_SLOT;
/** a string's width in printer cells (a kanji takes two) */
const cells = (s: string) => {
  let n = 0;
  for (const ch of s) n += isKanji(ch) ? 2 : 1;
  return n;
};
const kanjiMemo = new Map<string, Uint8Array>();
/** the dots of a kanji cell, row by row (1 = strike), from the face drawn large and sampled per dot */
function kanjiBits(ch: string): Uint8Array {
  const hit = kanjiMemo.get(ch);
  if (hit) return hit;
  const N = KANJI.n;
  const k = 4;
  const S = N * k;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#000';
  g.font = `700 ${Math.round(S * 0.94)}px "Inter Tight", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ch, S / 2, S / 2);
  const d = g.getImageData(0, 0, S, S).data;
  const bits = new Uint8Array(N * N);
  for (let r = 0; r < N; r++)
    for (let q = 0; q < N; q++) {
      let a = 0;
      for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) a += d[((r * k + y) * S + q * k + x) * 4 + 3];
      bits[r * N + q] = a / (k * k * 255) > KANJI.cut ? 1 : 0;
    }
  kanjiMemo.set(ch, bits);
  return bits;
}

/**
 * The blocks, top to bottom (inches from the sheet's top edge; box height; largest cap height; most lines;
 * double-strike). x spans the printable width (inside the tractor margins).
 */
type Block = { text: string; y: number; h: number; cap: number; lines: number; bold?: boolean; id: string };
function blocks(P: boolean): Block[] {
  const E = SHARED.endCard;
  const rule = '='.repeat(64);
  return P
    ? [
        { id: 'mini/outro/end-title', text: E.title, y: 0.9, h: 0.55, cap: 0.23, lines: 1, bold: true },
        { id: 'mini/outro/end-rule1', text: rule, y: 1.55, h: 0.3, cap: 0.1, lines: 1 },
        { id: 'mini/outro/end-1', text: E.line1, y: 2.0, h: 1.95, cap: 0.5, lines: 2, bold: true },
        { id: 'mini/outro/end-2', text: bySentence(E.line2), y: 4.2, h: 2.2, cap: 0.22, lines: 3, bold: true },
        { id: 'mini/outro/end-rule2', text: rule, y: 6.8, h: 0.3, cap: 0.1, lines: 1 },
        { id: 'mini/outro/end-next', text: E.next, y: 7.1, h: 1.45, cap: 0.25, lines: 3, bold: true },
        { id: 'mini/outro/end-sub', text: E.sub, y: 8.85, h: 0.9, cap: 0.17, lines: 2, bold: true },
      ]
    : [
        { id: 'mini/outro/end-title', text: E.title, y: 0.95, h: 0.55, cap: 0.22, lines: 1, bold: true },
        { id: 'mini/outro/end-rule1', text: rule, y: 1.6, h: 0.3, cap: 0.1, lines: 1 },
        { id: 'mini/outro/end-1', text: E.line1, y: 2.05, h: 1.25, cap: 0.5, lines: 1, bold: true },
        { id: 'mini/outro/end-2', text: bySentence(E.line2), y: 3.5, h: 1.75, cap: 0.27, lines: 2, bold: true },
        { id: 'mini/outro/end-rule2', text: rule, y: 5.55, h: 0.3, cap: 0.1, lines: 1 },
        { id: 'mini/outro/end-next', text: E.next, y: 6.05, h: 0.75, cap: 0.23, lines: 1, bold: true },
        { id: 'mini/outro/end-sub', text: E.sub, y: 7.1, h: 0.6, cap: 0.17, lines: 1, bold: true },
      ];
}

// ---------------------------------------------------------------- the dot-matrix printing
interface Laid {
  lines: string[];
  /** vertical dot pitch (px); the horizontal pitch is 1.2× (1/60" vs 1/72") */
  py: number;
  px: number;
  overflow: boolean;
}

/** greedy word wrap at `cols` characters (a word longer than cols stays whole and overflows) */
function wrapCols(text: string, cols: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const w of para.split(/ +/).filter(Boolean)) {
      // a space between two kanji is the language's marked break (kit/i18n.ts breakMarks): break there, print nothing
      const soft = !!line && isKanji(line[line.length - 1]) && isKanji(w[0]);
      const next = line ? `${line}${soft ? '' : ' '}${w}` : w;
      if (cells(next) > cols && line) {
        out.push(line);
        line = w;
      } else line = next;
    }
    if (line) out.push(line);
  }
  return out;
}

/** one sentence per printed line (a layout choice; the words stay SHARED.endCard's) */
const bySentence = (s: string) => s.replace(/\. (?=\S)/g, '.\n');

/** the largest dot pitch at which `text` wraps into `maxLines` lines inside w × h (px), as fitText does */
function layDots(text: string, w: number, h: number, capMax: number, maxLines: number): Laid {
  const capMin = capMax * 0.3;
  let cap = capMax;
  for (; ; cap *= 0.97) {
    const py = cap / 7;
    const px = py * 1.2;
    const cell = 6 * px;
    const cols = Math.floor((w + px) / cell);
    const lines = wrapCols(text, cols);
    const lineH = 12 * py;
    const tall = (lines.length - 1) * lineH + 8 * py;
    const wide = Math.max(...lines.map((l) => cells(l))) * cell - px;
    const fits = lines.length <= maxLines && tall <= h && wide <= w;
    if (fits || cap * 0.97 < capMin) return { lines, py, px, overflow: !fits };
  }
}

function reportOverflow(id: string, text: string) {
  if (typeof window === 'undefined') return;
  const list = ((window as unknown as { __fitOverflows?: { id: string; text: string; need: string }[] }).__fitOverflows ??= []);
  if (list.some((x) => x.id === id)) return;
  list.push({ id, text, need: 'dot-matrix block too small at the smallest pitch' });
  console.warn(`[fit] OVERFLOW ${id}: "${text}"`);
}

/** print one laid block, centred in [x0, x0 + w], top at y0 (px), in ribbon ink */
function printBlock(c: CanvasRenderingContext2D, L: Laid, x0: number, y0: number, w: number, h: number, bold: boolean, seed: number) {
  const lineH = 12 * L.py;
  const tall = (L.lines.length - 1) * lineH + 8 * L.py;
  const top = y0 + (h - tall) / 2;
  // (sweep 8: a heavier ribbon and every line double-struck: the small lines were a pale grey that hardly read)
  const r = L.py * DOT_R;
  L.lines.forEach((s, li) => {
    const wide = cells(s) * 6 * L.px - L.px;
    const lx = x0 + (w - wide) / 2;
    const base = top + li * lineH;
    // the ribbon's density drifts along the line (fresh and worn stretches)
    let at = 0;
    for (let i = 0; i < s.length; i++) {
      const cx = lx + at * 6 * L.px;
      if (isKanji(s[i])) {
        at += 2;
        const bits = kanjiBits(s[i]);
        const N = KANJI.n;
        const qx = (11 * L.px) / N;
        const qy = (11 * L.py) / N;
        const dens = 0.9 + 0.1 * noise1((cx + seed * 37) / (60 * L.px), seed);
        for (let row = 0; row < N; row++)
          for (let col = 0; col < N; col++) {
            if (!bits[row * N + col]) continue;
            const x = cx + col * qx;
            const y = base - KANJI.rise * L.py + row * qy;
            const a = dens * (0.86 + 0.14 * hash(x * 0.37 + y * 1.71));
            strikeDot(c, x, y, r * 0.62, a);
            if (bold) strikeDot(c, x + qx * 0.33, y, r * 0.62, a * 0.8);
          }
        continue;
      }
      at += 1;
      const g = glyphIndex(s[i]);
      if (!g) continue;
      const jy = (hash(seed + li * 131 + i * 7.3) - 0.5) * L.py * 0.16;
      const dens = 0.9 + 0.1 * noise1((cx + seed * 37) / (60 * L.px), seed) + 0.06 * (hash(seed * 3 + i) - 0.5);
      for (let col = 0; col < 5; col++) {
        const byte = FONT_BYTES[g * 5 + col];
        for (let row = 0; row < 8; row++) {
          if (!((byte >> row) & 1)) continue;
          const x = cx + col * L.px;
          const y = base + jy + row * L.py;
          const a = dens * (row === WEAK_PIN ? 0.7 : 1) * (0.86 + 0.14 * hash(x * 0.37 + y * 1.71));
          strikeDot(c, x, y, r, a);
          // double strike: the head passes again a hair to the right
          if (bold) strikeDot(c, x + L.px * 0.33, y, r, a * 0.8);
        }
      }
    }
  });
}

function strikeDot(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, INK.replace('A', Math.min(1, 1.1 * a).toFixed(3)));
  g.addColorStop(0.6, INK.replace('A', Math.min(1, 0.95 * a).toFixed(3)));
  g.addColorStop(1, INK.replace('A', '0'));
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

// ---------------------------------------------------------------- the paper
/** cream stock with fibre, green bars every half inch, tractor holes (punched to alpha 0), tear perforations */
function paperCanvas(wIn: number, hIn: number, print?: (c: CanvasRenderingContext2D) => void) {
  const W = Math.round(wIn * PPI);
  const H = Math.round(hIn * PPI);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = PAPER;
  c.fillRect(0, 0, W, H);
  // the green bars: half an inch each, alternating, inside the tractor margins (they start a half inch down)
  const m = 0.5 * PPI;
  c.fillStyle = BAR;
  for (let y = 0.5 * PPI; y < H; y += PPI) c.fillRect(m + 0.12 * PPI, y, W - 2 * m - 0.24 * PPI, 0.5 * PPI);
  // fibre: short faint strokes and a mottled tone (deterministic)
  for (let i = 0; i < W * H * 0.0016; i++) {
    const x = hash(i * 1.37) * W;
    const y = hash(i * 2.91 + 5) * H;
    const len = 2 + hash(i * 0.73) * 7;
    const ang = hash(i * 4.1) * Math.PI;
    c.strokeStyle = hash(i * 9.7) > 0.5 ? 'rgba(120,110,90,0.06)' : 'rgba(255,255,250,0.10)';
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    c.stroke();
  }
  for (let i = 0; i < 260; i++) {
    const x = hash(i * 7.7 + 1) * W;
    const y = hash(i * 3.3 + 2) * H;
    const r = 20 + hash(i * 5.1) * 90;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(150,140,110,${0.012 + 0.018 * hash(i)})`);
    g.addColorStop(1, 'rgba(150,140,110,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // the margin perforations (tiny slits a half inch in) and the fold perforations at the sheet's ends
  c.fillStyle = 'rgba(70,64,52,0.35)';
  for (let y = 0; y < H; y += 0.06 * PPI) {
    c.fillRect(m - 0.6, y, 1.2, 0.035 * PPI);
    c.fillRect(W - m - 0.6, y, 1.2, 0.035 * PPI);
  }
  for (let x = 0; x < W; x += 0.06 * PPI) {
    c.fillRect(x, 0, 0.035 * PPI, 1.4);
    c.fillRect(x, H - 1.4, 0.035 * PPI, 1.4);
  }
  print?.(c);
  // tractor-feed holes every half inch down both margins, punched clean through (alpha 0), a faint crushed rim
  const hr = 0.078 * PPI;
  for (let y = 0.25 * PPI; y < H; y += 0.5 * PPI) {
    for (const x of [0.25 * PPI, W - 0.25 * PPI]) {
      c.strokeStyle = 'rgba(90,82,66,0.25)';
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(x, y, hr + 1.2, 0, Math.PI * 2);
      c.stroke();
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath();
      c.arc(x, y, hr, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }
  return cv;
}

/** a grey bump map of the fibre (so raking light shows the stock's tooth) */
function bumpCanvas(W: number, H: number) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(W / 2);
  cv.height = Math.round(H / 2);
  const c = cv.getContext('2d')!;
  c.fillStyle = '#808080';
  c.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < cv.width * cv.height * 0.01; i++) {
    const x = hash(i * 1.91 + 3) * cv.width;
    const y = hash(i * 2.37 + 7) * cv.height;
    const v = Math.round(110 + hash(i * 3.3) * 40);
    c.fillStyle = `rgb(${v},${v},${v})`;
    c.fillRect(x, y, 1 + hash(i) * 2.5, 1);
  }
  return cv;
}

/** the side of the stack: hundreds of sheet edges, a fold every few millimetres */
function edgeCanvas() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#CFCBBA';
  c.fillRect(0, 0, 512, 128);
  for (let y = 0; y < 128; y += 1.5) {
    c.fillStyle = `rgba(80,74,60,${0.1 + 0.25 * hash(y * 3.1)})`;
    c.fillRect(0, y, 512, 0.6);
  }
  return cv;
}

// ---------------------------------------------------------------- the card
export class EndCard {
  readonly group = new THREE.Group();
  private key: THREE.SpotLight;
  private fill: THREE.PointLight;
  private target = new THREE.Object3D();
  private P: boolean;
  private sheetW: number;
  private sheetH: number;
  /** the printed area's centre (world), where the camera aims */
  readonly aim: THREE.Vector3;

  constructor(cin: Cinema) {
    this.P = cin.portrait;
    const S = this.P ? SHEET.p : SHEET.l;
    this.sheetW = S.w * IN;
    this.sheetH = S.h * IN;
    const env = cin.envMap;

    // the printed sheet
    const B = blocks(this.P);
    const x0 = 1.0 * PPI;
    const w = (S.w - 2.0) * PPI;
    const printed = paperCanvas(S.w, S.h, (c) => {
      B.forEach((b, i) => {
        const L = layDots(b.text, w, b.h * PPI, b.cap * PPI, b.lines);
        if (L.overflow) reportOverflow(b.id, b.text);
        printBlock(c, L, x0, b.y * PPI, w, b.h * PPI, !!b.bold, 11 + i * 17);
      });
    });
    const tex = new THREE.CanvasTexture(printed);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const bump = new THREE.CanvasTexture(bumpCanvas(printed.width, printed.height));
    const paperMat = (map: THREE.Texture) =>
      new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.6, roughness: 0.88, metalness: 0, alphaTest: 0.5, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.04 });
    const geo = new THREE.PlaneGeometry(this.sheetW, this.sheetH, 48, 36);
    // a gentle lift toward the fold and a soft wave (paper that has been folded flat, not glass)
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / this.sheetW;
      const y = pos.getY(i) / this.sheetH;
      const lift = 0.0028 * Math.pow(Math.max(0, y + 0.1), 2.2) + 0.0009 * Math.sin(x * 5.1 + y * 2.3) + 0.0012 * Math.pow(Math.abs(x) * 2, 3);
      pos.setZ(i, lift);
    }
    geo.computeVertexNormals();
    const sheet = new THREE.Mesh(geo, paperMat(tex));
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.y = STACK + 0.0004;
    this.group.add(sheet);

    // the next sheet, blank, rising from the top fold toward the printer
    const blank = new THREE.CanvasTexture(paperCanvas(S.w, S.h));
    blank.colorSpace = THREE.SRGBColorSpace;
    const next = new THREE.Mesh(new THREE.PlaneGeometry(this.sheetW, this.sheetH), paperMat(blank));
    const hinge = new THREE.Group();
    hinge.position.set(0, STACK + 0.0035, -this.sheetH / 2);
    hinge.rotation.x = -Math.PI / 2 + RISE;
    next.position.y = this.sheetH / 2;
    hinge.add(next);
    this.group.add(hinge);

    // the stack of the night's sheets
    const edge = new THREE.CanvasTexture(edgeCanvas());
    edge.colorSpace = THREE.SRGBColorSpace;
    const stackMat = new THREE.MeshStandardMaterial({ map: edge, roughness: 0.95, envMap: env, envMapIntensity: 0.03 });
    const stack = new THREE.Mesh(new THREE.BoxGeometry(this.sheetW * 0.995, STACK - 0.002, this.sheetH * 0.995), stackMat);
    stack.position.y = (STACK - 0.002) / 2;
    this.group.add(stack);

    // the desk: dark, matte, a faint grain; a soft contact shadow around the stack
    const desk = new THREE.Mesh(
      new THREE.PlaneGeometry(4, 4),
      new THREE.MeshStandardMaterial({ color: '#0D0C10', roughness: 0.92, metalness: 0, envMap: env, envMapIntensity: 0.02 }),
    );
    desk.rotation.x = -Math.PI / 2;
    this.group.add(desk);
    const sh = document.createElement('canvas');
    sh.width = sh.height = 128;
    const sc = sh.getContext('2d')!;
    const g = sc.createRadialGradient(64, 64, 20, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.7)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    sc.fillStyle = g;
    sc.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(this.sheetW * 1.25, this.sheetH * 1.3),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.0005;
    this.group.add(shadow);

    // the light: one warm key from the upper left (a desk lamp), a faint cool fill from the dark
    this.key = new THREE.SpotLight('#FFE6C8', 0, 3, 0.34, 0.9, 2);
    this.key.position.set(-0.32, 0.62, 0.05);
    this.target.position.set(0.02, 0, -0.01);
    this.key.target = this.target;
    this.group.add(this.key, this.target);
    this.fill = new THREE.PointLight('#8FA6FF', 0, 2, 2);
    this.fill.position.set(0.5, 0.3, 0.4);
    this.group.add(this.fill);

    // aim at the printed blocks' middle (inches from the top → world z)
    const mid = (B[0].y + B[B.length - 1].y + B[B.length - 1].h) / 2;
    this.aim = new THREE.Vector3(0, STACK, -this.sheetH / 2 + mid * IN);
  }

  /** per sub-frame while the card is on screen: the lamp comes up from t0; the camera's slow push */
  update(cin: Cinema, t: number, t0: number, t1: number) {
    const up = smooth(seg(t, t0, t0 + FADE));
    this.key.intensity = KEY * up;
    this.fill.intensity = 0.05 * up;
    const C = this.P ? CAM.p : CAM.l;
    const u = easeInOutCubic(seg(t, t0, t1));
    const d = C.d * lerp(C.push[0], C.push[1], u);
    const drift = lerp(-0.012, 0.01, u);
    const pos = new THREE.Vector3(this.aim.x + drift, this.aim.y + d * Math.cos(C.tilt), this.aim.z + d * Math.sin(C.tilt));
    cin.shot(pos, this.aim, { fov: C.fov, focus: pos.distanceTo(this.aim), aperture: 0.0025 });
    cin.scene.background = new THREE.Color('#000000');
  }
}
