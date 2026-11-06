import * as THREE from 'three';
import { loadFonts } from '../../motion/fonts.ts';
import { DICTIONARY } from '../songs/gohard/copy.ts';

/**
 * THE DICTIONARY CARD (No. 04 "Go Hard"): a 1960s index card pulled from a
 * dictionary's card file: cream stock, a red head rule and blue lines, the
 * drawer letter in the corner, a punched rod hole. Every sung "(it wants)"
 * flips it; in the last chorus a red rubber stamp lands on it. Owner:
 * builder B (gh-b). Words: copy.ts DICTIONARY (all SETUP: drawn at load).
 *
 * ── Setup ────────────────────────────────────────────────────────────────
 *   await dictionaryReady()           fonts (call once before building)
 *   const card = new DictCard()       ~40 ms; faces drawn from copy.ts
 *   ctx.group.add(card.group)
 *
 * ── Units ────────────────────────────────────────────────────────────────
 *   CARD_SIZE = { w: 3, h: 1.8 } (a 5 × 3 index card). The card stands in
 *   its group's XY plane, centred, face toward +Z. Scale/rotate card.group.
 *
 * ── Faces ────────────────────────────────────────────────────────────────
 *   'back'  blank card stock (the card's reverse, before it is read)
 *   'prof'  the Professor's entry:  want n. a feeling. Machines have none.
 *   'def'   the book's:  want v. to steer toward something and defeat
 *           whatever's in the way.  not: (a feeling, struck through)
 *   'use'   want v. looks like: guards the queen · sets the trap · finds the
 *           gap · takes the game (each row has a tick box; set ticks)
 *
 * ── Posing (every sub-frame; nothing is remembered) ──────────────────────
 *   card.set({
 *     seq: ['prof', 'def', 'use'],   faces in flip order
 *     flip: 0..seq.length-1,         continuous: 0 shows seq[0], 1 seq[1] (the
 *                                    card has turned over once), 2 seq[2]…
 *     ticks: [0..1 ×4],              the 'use' face's tick marks (red pencil)
 *     stamp: 0..1,                   the CALL IT WHAT YOU WANT stamp lands (ink spreads)
 *     bend, glow, dim,
 *   })
 *   flipMotion(t, tFlips[])  → { flip, bend, lift, kick }: a flip lands on each
 *                              time in tFlips (key them to "(it wants)")
 *   stampMotion(t, tStamp)   → { stamp, drop, squash, kick }: the stamp's
 *                              impression and the block's fall (pose your
 *                              own stamp block with drop/squash, or use card.block)
 *   card.block                  a rubber stamp (wood handle, red rubber) you
 *                              may add and pose: card.block.position…
 *   card.stand / setStand(h)    (sweep 7) a brass display stand: a weighted
 *                              foot, a stem h card units long from the foot
 *                              to the card's bottom edge, a swivel clip with a
 *                              pin through the card's rod hole (it turns with
 *                              the flips). Hidden until you show it; keep the
 *                              group level (rotation.x = 0) so the foot sits
 *                              flat on the table.
 */

export const CARD_SIZE = { w: 3, h: 1.8 };
export type FaceKey = 'back' | 'prof' | 'def' | 'use';

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

let readyP: Promise<void> | null = null;
export function dictionaryReady() {
  readyP ??= (async () => {
    await loadFonts();
    await Promise.all(
      ['700 100px "Fraunces"', 'italic 400 100px "Fraunces"', '400 100px "Fraunces"', '500 40px "Martian Mono"', '900 100px "Big Shoulders Display"'].map((f) =>
        document.fonts.load(f),
      ),
    );
  })();
  return readyP;
}

// ---------------------------------------------------------------- face art
const PX = 1400; // canvas px per card unit ÷ … (canvas is 2100 × 1260)
const CW = 2100;
const CH = 1260;
const RADIUS = 46;
const HOLE = { x: CW / 2, y: CH - 92, r: 34 };
/** the 'def' face's definition size (canvas px; the card is 2100 wide) */
const DEF_PX = 118;
/** where the stamp lands on the card (card units) and its size: on the empty ruled lower right, clear of the definition
 *  (sweep 8: across the middle it printed over "whatever's in the way") */
export const STAMP_ON_CARD = { x: 0.39, y: -0.42, k: 0.8 };
/** the 'use' face's tick boxes (canvas px, centre) */
const TICK_ROWS = [0, 1, 2, 3].map((i) => ({ x: 236, y: 640 + i * 132 }));

function stock(c: CanvasRenderingContext2D, seed: number) {
  c.clearRect(0, 0, CW, CH);
  c.save();
  c.beginPath();
  c.roundRect(0, 0, CW, CH, RADIUS);
  c.arc(HOLE.x, HOLE.y, HOLE.r, 0, Math.PI * 2, true);
  c.clip('evenodd');
  const g = c.createLinearGradient(0, 0, CW, CH);
  g.addColorStop(0, '#F4ECD6');
  g.addColorStop(1, '#EDE2C6');
  c.fillStyle = g;
  c.fillRect(0, 0, CW, CH);
  // paper tooth and a little foxing
  for (let i = 0; i < 14000; i++) {
    const x = hash(i * 1.37 + seed) * CW;
    const y = hash(i * 2.71 + seed * 3) * CH;
    c.fillStyle = hash(i * 4.1 + seed) > 0.5 ? 'rgba(110,86,50,0.045)' : 'rgba(255,255,255,0.05)';
    c.fillRect(x, y, 1.5 + hash(i) * 4, 1 + hash(i * 7) * 1.5);
  }
  for (let i = 0; i < 9; i++) {
    const x = hash(i * 9.1 + seed) * CW;
    const y = hash(i * 5.3 + seed) * CH;
    const rg = c.createRadialGradient(x, y, 0, x, y, 60 + hash(i * 3.3) * 120);
    rg.addColorStop(0, 'rgba(150,110,50,0.05)');
    rg.addColorStop(1, 'rgba(150,110,50,0)');
    c.fillStyle = rg;
    c.fillRect(x - 200, y - 200, 400, 400);
  }
  c.restore();
}

function rules(c: CanvasRenderingContext2D) {
  // the index card's red head rule and blue lines
  c.save();
  c.beginPath();
  c.roundRect(0, 0, CW, CH, RADIUS);
  c.clip();
  c.strokeStyle = 'rgba(70,110,190,0.38)';
  c.lineWidth = 3;
  for (let y = 430; y < CH - 150; y += 132) {
    c.beginPath();
    c.moveTo(0, y + 50);
    c.lineTo(CW, y + 50);
    c.stroke();
  }
  c.strokeStyle = 'rgba(200,40,30,0.75)';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(0, 318);
  c.lineTo(CW, 318);
  c.stroke();
  c.restore();
}

function tab(c: CanvasRenderingContext2D) {
  // the drawer letter, boxed, top right
  c.save();
  c.strokeStyle = '#1A1612';
  c.lineWidth = 4;
  c.strokeRect(CW - 250, 70, 150, 150);
  c.fillStyle = '#1A1612';
  c.font = '900 120px "Big Shoulders Display"';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(DICTIONARY.tab, CW - 175, 150);
  c.restore();
}

function headword(c: CanvasRenderingContext2D, word: string, pos: string) {
  c.save();
  c.fillStyle = '#16120E';
  c.textBaseline = 'alphabetic';
  c.font = '700 230px "Fraunces"';
  c.fillText(word, 150, 270);
  const w = c.measureText(word).width;
  c.font = 'italic 400 120px "Fraunces"';
  c.fillStyle = '#3A3128';
  c.fillText(pos, 150 + w + 50, 268);
  c.restore();
}

/** wrap text into lines that fit maxW */
function wrap(c: CanvasRenderingContext2D, s: string, maxW: number) {
  const words = s.split(' ');
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (c.measureText(t).width > maxW && cur) {
      out.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

function pencilStrike(c: CanvasRenderingContext2D, x0: number, x1: number, y: number, seed: number) {
  c.save();
  c.strokeStyle = 'rgba(205,35,25,0.92)';
  c.lineCap = 'round';
  for (let k = 0; k < 2; k++) {
    c.lineWidth = 11 - k * 3;
    c.beginPath();
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const x = x0 - 18 + ((x1 - x0 + 36) * i) / n;
      const yy = y - 6 + k * 16 + Math.sin(i * 1.3 + seed + k) * 4 + (hash(i * 3.1 + seed + k) - 0.5) * 5;
      if (i === 0) c.moveTo(x, yy);
      else c.lineTo(x, yy);
    }
    c.stroke();
  }
  c.restore();
}

/** the small source line, bottom right, kept clear of the rod hole */
function srcLine(c: CanvasRenderingContext2D, s: string) {
  c.save();
  c.fillStyle = 'rgba(40,34,28,0.6)';
  c.textAlign = 'right';
  const maxW = CW - 120 - (HOLE.x + HOLE.r + 60);
  let size = 40;
  do {
    c.font = `500 ${size}px "Martian Mono"`;
    size -= 2;
  } while (c.measureText(s.toUpperCase()).width > maxW && size > 18);
  c.fillText(s.toUpperCase(), CW - 120, CH - 70);
  c.restore();
}

function drawFace(key: FaceKey): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = CW;
  cv.height = CH;
  const c = cv.getContext('2d')!;
  stock(c, key.length * 17.3);
  if (key === 'back') return cv;
  rules(c);
  tab(c);
  const D = DICTIONARY;
  if (key === 'prof') {
    headword(c, D.prof.word, D.prof.pos);
    c.fillStyle = '#2A231C';
    c.font = 'italic 400 104px "Fraunces"';
    wrap(c, D.prof.def, CW - 330).forEach((ln, i) => c.fillText(ln, 150, 568 + i * 132));
    c.font = '500 50px "Martian Mono"';
    c.fillStyle = 'rgba(40,34,28,0.7)';
    c.fillText(D.prof.note, 150, 568 + 2 * 132 + 40);
  }
  if (key === 'def') {
    headword(c, D.def.word, D.def.pos);
    c.fillStyle = '#16120E';
    // sweep 7: 96 -> DEF_PX, so the definition the chorus turns on reads on a phone (three lines on the rules)
    c.font = `400 ${DEF_PX}px "Fraunces"`;
    const lines = wrap(c, D.def.def, CW - 330);
    lines.forEach((ln, i) => c.fillText(ln, 150, 568 + i * 132));
    // the Professor's version, struck out in red pencil
    const y = 568 + lines.length * 132;
    c.font = 'italic 400 70px "Fraunces"';
    c.fillStyle = 'rgba(40,34,28,0.75)';
    c.fillText(D.def.notLabel, 150, y);
    const lw = c.measureText(D.def.notLabel + ' ').width;
    c.fillText(D.def.not, 150 + lw, y);
    const nw = c.measureText(D.def.not).width;
    pencilStrike(c, 150 + lw, 150 + lw + nw, y - 22, 3.1);
    srcLine(c, D.def.src);
  }
  if (key === 'use') {
    headword(c, D.use.word, D.use.pos);
    c.fillStyle = '#3A3128';
    c.font = 'italic 400 80px "Fraunces"';
    c.fillText(D.use.head, 150, 436 + 50 - 10);
    c.fillStyle = '#16120E';
    c.font = '400 92px "Fraunces"';
    D.use.rows.forEach((r, i) => {
      const { x, y } = TICK_ROWS[i];
      c.save();
      c.strokeStyle = '#1A1612';
      c.lineWidth = 5;
      c.strokeRect(x - 34, y - 34 - 28, 68, 68);
      c.restore();
      c.fillText(r, x + 80, y);
    });
    srcLine(c, D.use.src);
  }
  return cv;
}

function stampArt(): HTMLCanvasElement {
  const W = 1500;
  const H = 420;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.strokeStyle = '#fff';
  c.fillStyle = '#fff';
  c.lineWidth = 22;
  c.strokeRect(24, 24, W - 48, H - 48);
  c.lineWidth = 7;
  c.strokeRect(58, 58, W - 116, H - 116);
  c.font = '900 210px "Big Shoulders Display"';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const words = DICTIONARY.stamp;
  let size = 210;
  while (size > 60) {
    c.font = `900 ${size}px "Big Shoulders Display"`;
    if (c.measureText(words).width < W - 190) break;
    size -= 6;
  }
  c.fillText(words, W / 2, H / 2 + 8);
  // rubber-stamp wear: knock out speckles so the ink reads as pressed, not printed
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2600; i++) {
    const x = hash(i * 1.91) * W;
    const y = hash(i * 3.77 + 1) * H;
    c.globalAlpha = 0.25 + 0.75 * hash(i * 5.5);
    c.beginPath();
    c.arc(x, y, 1 + hash(i * 7.7) * 5, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  return cv;
}

function tickArt(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const c = cv.getContext('2d')!;
  c.strokeStyle = '#fff';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = 34;
  c.beginPath();
  c.moveTo(40, 140);
  c.lineTo(100, 205);
  c.lineTo(222, 40);
  c.stroke();
  return cv;
}

const tex = (cv: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

// ---------------------------------------------------------------- the card
/** the card's stock: its thickness (the cream edge you see as it turns edge-on), card units */
const STOCK = 0.014;
/** the display stand (card units): the foot's radius and height, the stem's radius, the clip's jaws (height they
 *  grip, width), the pin's radius (the rod hole's) */
export const STAND = { footR: 0.34, footH: 0.07, stemR: 0.024, jawH: 0.09, jawW: 0.3, pinR: 0.03 };
const HOLE_Y = 0.5 * CARD_SIZE.h - (HOLE.y / CH) * CARD_SIZE.h;
const HOLE_X = (HOLE.x / CW - 0.5) * CARD_SIZE.w;

/** the card's edge: a strip round the rounded outline, STOCK deep, finely divided so it bends with the faces */
function edgeGeometry() {
  const w = CARD_SIZE.w / 2;
  const h = CARD_SIZE.h / 2;
  const r = (RADIUS / CW) * CARD_SIZE.w;
  const pts: THREE.Vector2[] = [];
  const line = (x0: number, y0: number, x1: number, y1: number, n: number) => {
    for (let i = 0; i < n; i++) pts.push(new THREE.Vector2(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n));
  };
  const arc = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i < 6; i++) {
      const a = a0 + (i / 6) * (Math.PI / 2);
      pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
  };
  line(-w + r, -h, w - r, -h, 48);
  arc(w - r, -h + r, -Math.PI / 2);
  line(w, -h + r, w, h - r, 4);
  arc(w - r, h - r, 0);
  line(w - r, h, -w + r, h, 48);
  arc(-w + r, h - r, Math.PI / 2);
  line(-w, h - r, -w, -h + r, 4);
  arc(-w + r, -h + r, Math.PI);
  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const o = pts[(i - 1 + pts.length) % pts.length];
    const t = q.clone().sub(o).normalize();
    for (const z of [-STOCK / 2, STOCK / 2]) {
      pos.push(p.x, p.y, z);
      nrm.push(t.y, -t.x, 0);
    }
    const a = i * 2;
    const b = ((i + 1) % pts.length) * 2;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0.5), 2));
  g.setIndex(idx);
  return g;
}

function bendMaterial(map: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.82, metalness: 0, alphaTest: 0.5, side: THREE.FrontSide, envMapIntensity: 0.03 });
  const u = { uBend: { value: 0 }, uGlow: { value: 0 } };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uBend;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // paper flex: as the card turns about its middle (sweep 7: pinned there on its stand), the air holds both
        // wings back, so they trail in opposite directions; the middle, where the pin is, stays put
        float bx = position.x / ${(CARD_SIZE.w / 2).toFixed(3)};
        transformed.z -= uBend * bx * abs(bx) * 0.35;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        objectNormal = normalize(objectNormal + vec3(uBend * 0.47 * abs(position.x / ${(CARD_SIZE.w / 2).toFixed(3)}), 0.0, 0.0) * sign(objectNormal.z));`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow;');
  };
  m.customProgramCacheKey = () => 'gh-dict-bend-v2';
  return m;
}

export interface CardPose {
  seq: FaceKey[];
  flip: number;
  ticks: number[];
  stamp: number;
  bend: number;
  glow: number;
  dim: number;
}

export class DictCard {
  readonly group = new THREE.Group();
  /** the turning part (flip happens about its local Y axis) */
  readonly pivot = new THREE.Group();
  readonly faces: Record<FaceKey, THREE.CanvasTexture>;
  readonly block: THREE.Group;
  /** the display stand's fixed part (foot and stem); the swivel clip and pin ride on the pivot */
  readonly stand = new THREE.Group();
  private stem: THREE.Mesh;
  private clip = new THREE.Group();
  private front: THREE.Mesh;
  private back: THREE.Mesh;
  private fMat: THREE.MeshStandardMaterial;
  private bMat: THREE.MeshStandardMaterial;
  private eMat: THREE.MeshStandardMaterial;
  private ticks: THREE.Mesh[] = [];
  private stampMesh: THREE.Mesh;
  private stampMat: THREE.MeshBasicMaterial;
  constructor() {
    this.faces = { back: tex(drawFace('back')), prof: tex(drawFace('prof')), def: tex(drawFace('def')), use: tex(drawFace('use')) };
    const g = new THREE.PlaneGeometry(CARD_SIZE.w, CARD_SIZE.h, 48, 2);
    this.fMat = bendMaterial(this.faces.prof);
    this.bMat = bendMaterial(this.faces.def);
    this.front = new THREE.Mesh(g, this.fMat);
    this.front.position.z = STOCK / 2;
    this.back = new THREE.Mesh(g, this.bMat);
    this.back.rotation.y = Math.PI;
    this.back.position.z = -STOCK / 2;
    // the stock's cream edge (it bends with the faces)
    const cream = document.createElement('canvas');
    cream.width = cream.height = 4;
    const cc = cream.getContext('2d')!;
    cc.fillStyle = '#E2D6B8';
    cc.fillRect(0, 0, 4, 4);
    this.eMat = bendMaterial(tex(cream));
    const edge = new THREE.Mesh(edgeGeometry(), this.eMat);
    for (const m of [this.front, this.back, edge]) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    this.pivot.add(this.front, this.back, edge);
    // the display stand: a weighted brass foot and a stem (fixed), a swivel clip gripping the card's foot with a pin
    // through its rod hole (it turns with the card)
    const brass = new THREE.MeshPhysicalMaterial({ color: 0xb48a3c, metalness: 1, roughness: 0.32, clearcoat: 0.3, envMapIntensity: 0.6 });
    const S = STAND;
    const foot = new THREE.Mesh(
      new THREE.LatheGeometry(
        [[0, 0], [S.footR, 0], [S.footR, S.footH * 0.35], [S.footR * 0.9, S.footH * 0.8], [S.footR * 0.55, S.footH], [S.stemR * 2.2, S.footH * 1.25], [0, S.footH * 1.25]].map(([x, y]) => new THREE.Vector2(x, y)),
        48,
      ),
      brass,
    );
    this.stem = new THREE.Mesh(new THREE.CylinderGeometry(S.stemR, S.stemR, 1, 16).translate(0, 0.5, 0), brass);
    this.stem.position.y = S.footH;
    this.stand.add(foot, this.stem);
    const jaw = new THREE.BoxGeometry(S.jawW, S.jawH + 0.04, 0.014);
    for (const z of [STOCK / 2 + 0.008, -STOCK / 2 - 0.008]) {
      const j = new THREE.Mesh(jaw, brass);
      j.position.set(0, -CARD_SIZE.h / 2 + (S.jawH - 0.04) / 2, z);
      this.clip.add(j);
    }
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(S.jawW, 0.04, STOCK + 0.032), brass);
    shoe.position.y = -CARD_SIZE.h / 2 - 0.02;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(S.stemR * 1.8, S.stemR * 1.8, 0.05, 16), brass);
    collar.position.y = -CARD_SIZE.h / 2 - 0.065;
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(S.pinR, S.pinR, STOCK + 0.05, 16).rotateX(Math.PI / 2), brass);
    pin.position.set(HOLE_X, HOLE_Y, 0);
    const heads = [1, -1].map((k) => {
      const hd = new THREE.Mesh(new THREE.CylinderGeometry(S.pinR * 1.7, S.pinR * 1.7, 0.012, 20).rotateX(Math.PI / 2), brass);
      hd.position.set(HOLE_X, HOLE_Y, k * (STOCK / 2 + 0.02));
      return hd;
    });
    this.clip.add(shoe, collar, pin, ...heads);
    for (const m of [foot, this.stem, shoe, collar, pin, ...heads, ...this.clip.children]) {
      (m as THREE.Mesh).castShadow = true;
      (m as THREE.Mesh).receiveShadow = true;
    }
    this.pivot.add(this.clip);
    this.group.add(this.stand);
    this.stand.visible = false;
    this.clip.visible = false;
    // tick marks (red pencil) over the 'use' rows, on the front plane
    const tk = tex(tickArt());
    for (const r of TICK_ROWS) {
      const tm = new THREE.Mesh(
        new THREE.PlaneGeometry(0.15, 0.15),
        new THREE.MeshBasicMaterial({ map: tk, color: new THREE.Color(0.8, 0.12, 0.08), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      );
      tm.position.set((r.x / CW - 0.5) * CARD_SIZE.w + 0.01, (0.5 - (r.y - 28) / CH) * CARD_SIZE.h + 0.01, 0.006);
      tm.rotation.z = 0.08;
      this.ticks.push(tm);
      this.front.add(tm);
      tm.position.z = 0.002;
    }
    // the stamp's impression
    this.stampMat = new THREE.MeshBasicMaterial({ map: tex(stampArt()), color: new THREE.Color(0.62, 0.035, 0.025), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    this.stampMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.3 * STAMP_ON_CARD.k, 2.3 * STAMP_ON_CARD.k * (420 / 1500)), this.stampMat);
    this.stampMesh.position.set(STAMP_ON_CARD.x, STAMP_ON_CARD.y, 0.003);
    this.stampMesh.rotation.z = 0.11;
    // the stamp block: turned wooden handle on a block with red rubber
    this.block = new THREE.Group();
    const wood = new THREE.MeshPhysicalMaterial({ color: 0x5a3418, roughness: 0.45, clearcoat: 0.7, envMapIntensity: 0.1 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x8a1610, roughness: 0.8, envMapIntensity: 0.05 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.75), wood);
    base.position.y = 0.16;
    const rub = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.07, 0.71), rubber);
    rub.position.y = 0.035;
    const knob = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0, 0], [0.22, 0], [0.2, 0.06], [0.11, 0.14], [0.09, 0.42], [0.13, 0.52], [0.2, 0.62], [0.21, 0.72], [0.15, 0.8], [0, 0.82],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        32,
      ),
      wood,
    );
    knob.position.y = 0.25;
    for (const m of [base, rub, knob]) m.castShadow = true;
    this.block.add(base, rub, knob);
    this.block.visible = false;
    this.group.add(this.pivot);
  }
  /** show the display stand with a stem h card units from the foot's top to the card's bottom edge (the foot then
   *  stands h + STAND.footH below it); null hides it */
  setStand(h: number | null) {
    const on = h !== null && h > 0;
    this.stand.visible = on;
    this.clip.visible = on;
    if (!on) return;
    this.stand.position.y = -CARD_SIZE.h / 2 - h - STAND.footH;
    this.stem.scale.y = h;
  }
  set(p: Partial<CardPose>) {
    const seq = p.seq ?? ['prof', 'def', 'use'];
    const f = Math.max(0, Math.min(seq.length - 1, p.flip ?? 0));
    const fi = Math.round(f / 2) * 2;
    const bi = Math.floor(f / 2) * 2 + 1;
    this.fMat.map = this.faces[seq[Math.min(seq.length - 1, fi)]];
    this.bMat.map = this.faces[seq[Math.min(seq.length - 1, bi)]];
    this.pivot.rotation.y = Math.PI * f;
    const bend = p.bend ?? 0;
    const dim = 1 - (p.dim ?? 0);
    for (const m of [this.fMat, this.bMat, this.eMat]) {
      (m.userData.u as Record<string, THREE.IUniform>).uBend.value = bend;
      (m.userData.u as Record<string, THREE.IUniform>).uGlow.value = p.glow ?? 0;
      m.color.setScalar(dim);
    }
    // ticks and stamp belong to the face that's up: the front plane when fi's face is up
    const frontKey = seq[Math.min(seq.length - 1, fi)];
    const backKey = seq[Math.min(seq.length - 1, bi)];
    const useOnFront = frontKey === 'use';
    const useOnBack = backKey === 'use';
    const holder = useOnFront ? this.front : useOnBack ? this.back : null;
    this.ticks.forEach((tm, i) => {
      if (holder && tm.parent !== holder) holder.add(tm);
      const k = clamp01(p.ticks?.[i] ?? 0);
      tm.visible = !!holder && k > 0.01 && Math.abs(bend) < 0.05;
      tm.scale.set(k, k, 1);
    });
    const s = clamp01(p.stamp ?? 0);
    const upFront = Math.cos(Math.PI * f) >= 0;
    const host = upFront ? this.front : this.back;
    if (this.stampMesh.parent !== host) host.add(this.stampMesh);
    this.stampMesh.visible = s > 0.001 && Math.abs(bend) < 0.05;
    this.stampMat.opacity = Math.min(1, s * 1.6) * 0.92;
    const sp = 1.06 - 0.06 * s;
    this.stampMesh.scale.set(sp, sp, 1);
  }
}

// ---------------------------------------------------------------- motion
const FLIP_DUR = 0.36;
/** flips landing at each time in tFlips: flip count, paper bend, lift, a landing kick */
export function flipMotion(t: number, tFlips: number[]) {
  let flip = 0;
  let bend = 0;
  let lift = 0;
  let kick = 0;
  for (const tf of tFlips) {
    const u = seg(t, tf - FLIP_DUR, tf);
    const e = u < 1 ? 1 - Math.pow(1 - u, 2.4) : 1;
    // a little overshoot past flat that settles
    const settle = t > tf ? -0.05 * Math.sin((t - tf) * 22) * Math.exp(-(t - tf) * 9) : 0;
    flip += e + settle;
    bend += Math.sin(Math.PI * u) * 0.6;
    lift += Math.sin(Math.PI * u) * 0.35;
    if (t >= tf) kick += Math.exp(-(t - tf) / 0.12);
  }
  return { flip, bend, lift, kick };
}

/** the stamp: block drops onto the card at tStamp, squashes, the ink spreads, the block lifts away */
export function stampMotion(t: number, tStamp: number) {
  const fall = seg(t, tStamp - 0.22, tStamp);
  const drop = t < tStamp ? 1 - fall * fall : t < tStamp + 0.16 ? 0 : Math.pow(seg(t, tStamp + 0.16, tStamp + 0.6), 1.6) * 1.4;
  const squash = t >= tStamp ? Math.exp(-(t - tStamp) / 0.08) : 0;
  const stamp = t >= tStamp ? 1 - Math.exp(-(t - tStamp) / 0.05) : 0;
  const kick = t >= tStamp ? Math.exp(-(t - tStamp) / 0.13) : 0;
  return { stamp, drop, squash, kick, visible: t > tStamp - 0.6 && t < tStamp + 0.62 };
}
