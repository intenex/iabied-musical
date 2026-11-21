import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../cinema.ts';
import { hash, seg, smooth, clamp01, lerp } from '../kit/anim.ts';
import { fitText, drawFitted, type FitOptions } from '../kit/fit.ts';
import { SD } from '../songs/shut/palette.ts';
import { RealHand } from './hand-real.ts';
import { ANATOMY, restPose, clonePose, solveGrip, type HandPose } from './ay-hand.ts';

/**
 * THE SEAT CARD and YOUR HANDS (No. 18 "Shut It Down"; builder C owns it; E uses it in the outro).
 *
 * One seat in the stand, close up: a moulded plastic tip-up seat (it sits over the stadium's own instanced seat,
 * a little larger, so it hides it), the STUNT CARD lying on it back-up (matte card stock 40 × 30 cm, slightly
 * bowed; the back is white stock with `SEC 37 · ROW 12 · SEAT 9` sprayed through a stencil; the front is this
 * seat's colour in the picture), and the printed INSTRUCTION CARD (the slip) taped to the card's back along its
 * top edge with a strip of masking tape: on its front the seat, `· YOU`, the flip schedule and DO NOT THROW
 * CARDS; on its back (printed head to foot, so it reads upright once flipped up on its tape hinge) AFTER THE
 * RALLY, the four asks and PLEASE TAKE YOUR CARD HOME. And YOUR HANDS, point of view: No. 02's anatomical hand
 * (heroes/ay-hand.ts) meshed once in a grip solved against the card (fingers flat on its front face, the thumb
 * on its back, never through it), mirrored for the left; they come up into the frame, close on the card's side
 * edges, pick it up and hold it, lift it to eye level, or hold it low in the lap to read.
 *
 * FRAME: the SEAT's frame (A's seatFrame(i)): origin = the seat pan's centre, +z toward the field, +y up,
 * +x the fan's LEFT. `place(frame)` takes A's SeatFrame (or {pos, quat}).
 *
 * API (a pure function of time; the caller drives the pose per sub-frame):
 *   const sc = new SeatCard({ id: 'shut/pre1', env: cin.envMap, words: C_SEATCARD, front: SD.cardSea });
 *   await sc.ready();  ctx.group.add(sc.group);  sc.place(seatFrame(seatIndex(37, 12, 9)));
 *   sc.update(t, {
 *     hands: 0..1      the hands come up into the frame (0 = below it) and close on the card (1 = gripping)
 *     pick: 0..1       the card from lying on the seat (0) to held at chest height (1)
 *     lift: 0..1       from chest height to eye level, arms out (the stunt pose; the card faces the field)
 *     lap: 0..1        instead: held low in the lap, tilted toward you to read (the outro)
 *     turn: 0..1       the slip flipped up on its tape hinge (0 = front, 1 = its back, upright)
 *     underline: [p0, p1, p2, p3]   each ask underlined left to right in pencil (0..1)
 *     flip: 0..1       the card turned face-out (its colour toward you; for a reveal)
 *   });
 *   sc.eye()           the seated fan's eye (world), for the point-of-view camera; sc.world(x, y, z) seat → world
 *   sc.cardCentre()    the card's centre now (world), for focus and look-at
 *
 * Words come from the caller (copy.ts › C_SEATCARD); every printed line is laid out with kit/fit.ts.
 */

// ---------------------------------------------------------------- dimensions (metres)
export const CARD = { w: 0.4, h: 0.3, t: 0.0035, bow: -0.002 };
/** the slip: its size and where its tape hinge sits on the card's back (card coords: x across, y up) */
/** the slip hangs below the stencil (and, flipped up, still ends below it: both read whole in either state) */
export const SLIP = { w: 0.2, h: 0.098, hingeY: -0.014, t: 0.0004 };
/**
 * THE SLIP'S PRINT (sweep 10 round 3). "And that means you" lands on the slip's SEAT 9 · YOU, and YOU was the seat
 * line's size, about 12 px tall in the point-of-view shot: never read. Now the seat line and the flip schedule keep
 * to a left column (`col` of the print's width) and YOU fills the right one in print red, about three times the
 * height. The masking tape was one strip along the slip's top edge: on cream stock over cream stock it read as a
 * blank yellow label; now two short tabs across the top corners (`tab`: m wide and tall, `inset` m in from the
 * corner, `tilt` rad). `&sdslip=0`: the slip as before
 */
export const SLIP_PRINT = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdslip') !== '0',
  col: 0.6,
  tab: { w: 0.034, h: 0.013, inset: 0.004, tilt: 0.62 },
};
/** the hero seat */
const SEAT = { w: 0.45, d: 0.405, t: 0.066, backH: 0.39, backT: 0.046, backTilt: 0.12, dish: 0.004 };

// ---------------------------------------------------------------- the grip (solved offline in the card frame)
/**
 * The right hand on the card's right edge (as you hold it: x = −W/2), thumb on the back (toward you), fingers
 * flat on the front; the left hand is its mirror. `tilt` turns the fingers up into the card; `y` is the grip's
 * height on the edge; `thumb` = flex0, swing, roll, MCP, IP (ay-hand's thumb).
 */
export const GRIP = {
  tilt: 0.5,
  y: -0.02,
  thumb: [1.5, 0.734, -1.093, 0.536, -0.149] as [number, number, number, number, number],
  /** the open hand before it closes (fingers lifted, thumb swung off) */
  open: { flex: -0.12, thumbSwing: 0.4, thumbFlex: -0.25 },
  skin: 0xa77e68,
  /** the skin relief's depth (1 = as authored) and saturation under the floods */
  bump: 2.6,
  sat: 0.8,
  /** sleeve: a dark knit cuff over the forearm (radius, length from the wrist) */
  sleeve: { r: 0.042, len: 0.2, color: '#2B3346' },
};

// ---------------------------------------------------------------- fonts
const SANS = 'SDPrintSans';
const MONO = 'SDPrintMono';
const STEN = 'SDStencil';
let fontsP: Promise<void> | null = null;
function fontsReady() {
  if (!fontsP)
    fontsP = Promise.all(
      [
        [SANS, '/fonts/static/InterTight-800.ttf'],
        [`${SANS}5`, '/fonts/static/InterTight-500.ttf'],
        [MONO, '/fonts/static/MartianMono-500.ttf'],
        [STEN, '/fonts/static/BigShoulders-900.ttf'],
      ].map(async ([fam, url]) => {
        const f = new FontFace(fam, `url(${url})`);
        document.fonts.add(await f.load());
      }),
    ).then(() => undefined);
  return fontsP;
}

const rng = (seed: number) => {
  let k = 0;
  return () => hash(seed * 17.3 + (k++) * 1.618);
};
const mkCanvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
};
const mkTex = (c: HTMLCanvasElement, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

// ---------------------------------------------------------------- the words (the caller passes copy.ts › C_SEATCARD)
export interface SeatCardWords {
  sec: number;
  row: number;
  seat: number;
  /** the stencil on the card's back, e.g. SEC 37 · ROW 12 · SEAT 9 */
  stencil: string;
  /** the slip's front */
  head: string;
  seatLine: string;
  you: string;
  flips: string[];
  noThrow: string;
  small: string;
  /** the slip's back */
  backHead: string;
  asks: string[];
  backFoot: string;
}

// ---------------------------------------------------------------- textures
/** card stock: a fibre ground in `base`, with the cut edge's slight darkening */
function stock(c: CanvasRenderingContext2D, W: number, H: number, base: string, R: () => number, fibre = 1) {
  c.fillStyle = base;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600 * fibre; i++) {
    const x = R() * W;
    const y = R() * H;
    const a = R() * Math.PI;
    const l = 3 + R() * 14;
    c.strokeStyle = R() < 0.5 ? `rgba(255,255,255,${0.04 + 0.05 * R()})` : `rgba(60,50,40,${0.03 + 0.04 * R()})`;
    c.lineWidth = 0.6 + R();
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(40,30,20,0.12)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}

/** the card's back: white stock, the seat sprayed through a stencil (a soft overspray) */
function cardBack(words: SeatCardWords, id: string) {
  const W = 1600;
  const H = 1200;
  const cv = mkCanvas(W, H);
  const c = cv.getContext('2d')!;
  const R = rng(37.12);
  stock(c, W, H, '#E6E1D6', R);
  // the stencil band across the top
  // one line across the top, clear of the slip below it (card y 0.141 … 0.099; the flipped slip ends at 0.084)
  const box = { x: W * 0.05, y: H * 0.03, w: W * 0.9, h: H * 0.14 };
  const ink = document.createElement('canvas');
  ink.width = W;
  ink.height = H;
  const k = ink.getContext('2d')!;
  k.fillStyle = SD.cardBackInk;
  const r = fitText(k, words.stencil, box, { id: `${id}/card-stencil`, family: STEN, weight: 900, maxSize: box.h * 0.9, minSize: 30, upper: true, align: 'center', tracking: 0.08, maxLines: 1 });
  drawFitted(k, r);
  // (sweep 8: no bridges cut across the line: straight through every letter at one height they read as a strikethrough)
  // overspray: a blurred copy under the crisp one, and speckle
  c.save();
  c.filter = 'blur(6px)';
  c.globalAlpha = 0.35;
  c.drawImage(ink, 0, 0);
  c.restore();
  c.globalAlpha = 0.9;
  c.drawImage(ink, 0, 0);
  c.globalAlpha = 1;
  for (let i = 0; i < 900; i++) {
    c.fillStyle = `rgba(80,82,88,${0.08 + 0.15 * R()})`;
    const x = box.x + R() * box.w;
    const y = box.y - 20 + R() * (box.h + 40);
    c.fillRect(x, y, 1 + R() * 2, 1 + R() * 2);
  }
  return mkTex(cv);
}

/** the card's front: one flat colour of stock (this seat's ink in the picture) */
function cardFront(color: string) {
  const W = 512;
  const H = 384;
  const cv = mkCanvas(W, H);
  const c = cv.getContext('2d')!;
  stock(c, W, H, color, rng(9.1), 0.5);
  return mkTex(cv);
}

const fit = (c: CanvasRenderingContext2D, text: string, box: { x: number; y: number; w: number; h: number }, o: Partial<FitOptions> & { id: string; family: string; maxSize: number }) => {
  const r = fitText(c, text, box, { align: 'left', maxLines: 1, padding: 2, ...o });
  drawFitted(c, r);
  return r;
};

/** the slip's two printed sides (the back printed head to foot) */
function slipFaces(w: SeatCardWords, id: string) {
  const W = 1520;
  const H = Math.round((W * SLIP.h) / SLIP.w);
  const R = rng(5.5);
  // ---- front
  const fc = mkCanvas(W, H);
  const c = fc.getContext('2d')!;
  stock(c, W, H, SD.stock, R, 0.6);
  const m = W * 0.05;
  // the masking tape's tabs cover the slip's top corners (its hinge): the print starts below them (fractions of H)
  const L = SLIP_PRINT.on
    ? { head: [0.14, 0.1], seat: [0.265, 0.13], rule1: 0.415, flips: [0.435, 0.075], rule2: 0.762, no: [0.775, 0.085], small: [0.875, 0.06] }
    : { head: [0.18, 0.1], seat: [0.3, 0.16], rule1: 0.475, flips: [0.49, 0.066], rule2: 0.762, no: [0.775, 0.085], small: [0.875, 0.06] };
  // the left column's width (the seat line and the flip schedule); YOU fills the right one
  const colW = SLIP_PRINT.on ? (W - 2 * m) * SLIP_PRINT.col : W - 2 * m;
  const Y = (f: number) => H * f;
  // the header bar
  c.fillStyle = SD.ink;
  c.fillRect(m, Y(L.head[0]), W - 2 * m, Y(L.head[1]));
  c.fillStyle = SD.stock;
  fit(c, w.head, { x: m * 1.4, y: Y(L.head[0]), w: W - 2.8 * m, h: Y(L.head[1]) }, { id: `${id}/slip-head`, family: SANS, weight: 800, maxSize: Y(L.head[1]) * 0.7, tracking: 0.06 });
  // the seat line, big, then · YOU in print red
  c.fillStyle = SD.ink;
  const sy = Y(L.seat[0]);
  const sh = Y(L.seat[1]);
  const r1 = fit(c, w.seatLine, { x: m, y: sy, w: SLIP_PRINT.on ? colW * 0.94 : (W - 2 * m) * 0.8, h: sh }, { id: `${id}/slip-seat`, family: SANS, weight: 800, maxSize: sh * 0.85, tracking: 0.01 });
  const endX = Math.max(...r1.lines.map((l) => l.x + l.w));
  c.fillStyle = SD.printRed;
  if (SLIP_PRINT.on) {
    // SEAT 9 · YOU: the dot closes the seat line, and YOU fills the right column in print red (SLIP_PRINT)
    fit(c, '·', { x: endX + W * 0.008, y: sy, w: W * 0.03, h: sh }, { id: `${id}/slip-dot`, family: SANS, weight: 800, maxSize: r1.size });
    const x0 = m + colW + W * 0.012;
    fit(c, w.you, { x: x0, y: Y(L.seat[0]), w: W - m - x0, h: Y(L.rule2 - 0.02 - L.seat[0]) }, { id: `${id}/slip-you`, family: SANS, weight: 800, maxSize: Y(L.rule2 - L.seat[0]) * 0.92, tracking: 0.01, align: 'center' });
  } else fit(c, `· ${w.you}`, { x: endX + W * 0.012, y: sy, w: W - m - endX - W * 0.012, h: sh }, { id: `${id}/slip-you`, family: SANS, weight: 800, maxSize: r1.size, tracking: 0.01 });
  // a rule, then the flip schedule in mono
  c.fillStyle = SD.ink;
  c.fillRect(m, Y(L.rule1), colW, 3);
  w.flips.forEach((f, i) => {
    fit(c, f, { x: m, y: Y(L.flips[0] + i * L.flips[1]), w: colW, h: Y(L.flips[1]) }, { id: `${id}/slip-flip${i}`, family: MONO, weight: 500, maxSize: Y(L.flips[1]) * 0.8 });
  });
  c.fillRect(m, Y(L.rule2), W - 2 * m, 3);
  c.fillStyle = SD.printRed;
  fit(c, w.noThrow, { x: m, y: Y(L.no[0]), w: W - 2 * m, h: Y(L.no[1]) }, { id: `${id}/slip-nothrow`, family: SANS, weight: 800, maxSize: Y(L.no[1]) * 0.85, tracking: 0.04 });
  c.fillStyle = SD.ink;
  fit(c, w.small, { x: m, y: Y(L.small[0]), w: W - 2 * m, h: Y(L.small[1]) }, { id: `${id}/slip-small`, family: `${SANS}5`, weight: 500, maxSize: Y(L.small[1]) * 0.75, tracking: 0.03 });
  // a faint print texture: ink not quite solid
  for (let i = 0; i < 1600; i++) {
    c.fillStyle = `rgba(244,241,232,${0.15 + 0.25 * R()})`;
    c.fillRect(R() * W, R() * H, 1 + R() * 2, 1 + R() * 2);
  }

  // ---- back (the canvas is drawn upright; the mesh maps it head to foot)
  const bc = mkCanvas(W, H);
  const b = bc.getContext('2d')!;
  stock(b, W, H, SD.stock, R, 0.6);
  b.fillStyle = SD.ink;
  b.fillRect(m, m, W - 2 * m, H * 0.15);
  b.fillStyle = SD.stock;
  fit(b, w.backHead, { x: m * 1.4, y: m, w: W - 2.8 * m, h: H * 0.15 }, { id: `${id}/slip-backhead`, family: SANS, weight: 800, maxSize: H * 0.11, tracking: 0.08 });
  b.fillStyle = SD.ink;
  const ay = m + H * 0.2;
  const ah = H * 0.14;
  const lines: { x: number; y: number; w: number }[] = [];
  w.asks.forEach((a, i) => {
    const y = ay + i * ah;
    // a check box, then the ask
    b.lineWidth = 4;
    b.strokeStyle = SD.ink;
    b.strokeRect(m + 4, y + ah * 0.2, ah * 0.5, ah * 0.5);
    const r = fit(b, `${i + 1}. ${a}`, { x: m + ah * 0.75, y, w: W - 2 * m - ah * 0.75, h: ah * 0.9 }, { id: `${id}/slip-ask${i}`, family: SANS, weight: 800, maxSize: ah * 0.62, tracking: 0.01 });
    const l = r.lines[0];
    lines.push({ x: l.x, y: l.y + r.size * 0.12, w: l.w });
  });
  b.fillRect(m, ay + w.asks.length * ah + H * 0.01, W - 2 * m, 3);
  b.fillStyle = SD.printRed;
  fit(b, w.backFoot, { x: m, y: ay + w.asks.length * ah + H * 0.03, w: W - 2 * m, h: H * 0.1 }, { id: `${id}/slip-backfoot`, family: SANS, weight: 800, maxSize: H * 0.08, tracking: 0.04, align: 'center' });
  for (let i = 0; i < 1600; i++) {
    b.fillStyle = `rgba(244,241,232,${0.15 + 0.25 * R()})`;
    b.fillRect(R() * W, R() * H, 1 + R() * 2, 1 + R() * 2);
  }
  // the underline positions in slip-back coords (metres from the slip's top-left, x right, y down)
  const under = lines.map((l) => ({ x0: (l.x / W) * SLIP.w, x1: ((l.x + l.w) / W) * SLIP.w, y: (l.y / H) * SLIP.h }));
  return { front: mkTex(fc), back: mkTex(bc), under };
}

/** masking tape: creamy crepe paper, torn ends */
function tapeTexture() {
  const W = 512;
  const H = 96;
  const cv = mkCanvas(W, H);
  const c = cv.getContext('2d')!;
  const R = rng(3.3);
  c.clearRect(0, 0, W, H);
  c.beginPath();
  c.moveTo(8, 0);
  for (let y = 0; y <= H; y += 6) c.lineTo(4 + R() * 10, y);
  for (let y = H; y >= 0; y -= 6) c.lineTo(W - 4 - R() * 10, y);
  c.closePath();
  c.fillStyle = 'rgba(226,212,168,0.92)';
  c.fill();
  for (let x = 0; x < W; x += 3) {
    c.fillStyle = `rgba(150,130,90,${0.04 + 0.05 * R()})`;
    c.fillRect(x, 0, 1, H);
  }
  return mkTex(cv);
}

/** a pencil stroke (graphite: grey, a little sheen, ragged) */
function pencilTexture() {
  const W = 512;
  const H = 32;
  const cv = mkCanvas(W, H);
  const c = cv.getContext('2d')!;
  const R = rng(8.8);
  c.clearRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) {
    const x = R() * W;
    const y = H / 2 + (R() - 0.5) * H * 0.5 * (0.6 + 0.4 * Math.sin(x * 0.05));
    c.fillStyle = `rgba(50,52,58,${0.25 + 0.45 * R()})`;
    c.fillRect(x, y, 2 + R() * 6, 1 + R() * 2);
  }
  return mkTex(cv);
}

/** knit wool: fine vertical rib and a fuzz of fibres (repeats round the sleeve) */
let woolTex: THREE.CanvasTexture | null = null;
function woolTexture() {
  if (woolTex) return woolTex;
  const W = 256;
  const cv = mkCanvas(W, W);
  const c = cv.getContext('2d')!;
  const R = rng(2.2);
  c.fillStyle = '#d8d8d8';
  c.fillRect(0, 0, W, W);
  for (let x = 0; x < W; x += 8) {
    const g = c.createLinearGradient(x, 0, x + 8, 0);
    g.addColorStop(0, 'rgba(70,70,70,0.5)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.25)');
    g.addColorStop(1, 'rgba(70,70,70,0.5)');
    c.fillStyle = g;
    c.fillRect(x, 0, 8, W);
  }
  for (let i = 0; i < 1500; i++) {
    c.strokeStyle = `rgba(${R() < 0.5 ? '255,255,255' : '40,40,40'},${0.08 + 0.1 * R()})`;
    c.lineWidth = 0.6;
    const x = R() * W, y = R() * W, a = R() * Math.PI;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
    c.stroke();
  }
  woolTex = mkTex(cv);
  woolTex.wrapS = woolTex.wrapT = THREE.RepeatWrapping;
  woolTex.repeat.set(3, 2);
  return woolTex;
}

// ---------------------------------------------------------------- geometry helpers
/** a card-sized box bowed along x (its faces stay parallel), for the stunt card */
function bowedCard(w: number, h: number, t: number, bow: number) {
  const g = new THREE.BoxGeometry(w, h, t, 24, 2, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (w / 2);
    p.setZ(i, p.getZ(i) + bow * (1 - x * x));
  }
  g.computeVertexNormals();
  return g;
}
/** a sheet (the slip) as a thin box: front +z, back −z */
function sheet(w: number, h: number, t: number) {
  const g = new THREE.BoxGeometry(w, h, t, 16, 2, 1);
  // the back face (group 5, −z) is printed head to foot: turn its uv 180° so it reads upright once the slip is
  // flipped up about its top edge
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const grp = g.groups[5];
  const done = new Set<number>();
  for (let k = grp.start; k < grp.start + grp.count; k++) {
    const vi = g.index!.getX(k);
    if (done.has(vi)) continue;
    done.add(vi);
    uv.setXY(vi, 1 - uv.getX(vi), 1 - uv.getY(vi));
  }
  uv.needsUpdate = true;
  return g;
}

/** follow the card's bow (card x → z offset), for things lying on its back */
function bowAlong(g: THREE.BufferGeometry) {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (CARD.w / 2);
    p.setZ(i, p.getZ(i) + CARD.bow * (1 - x * x));
  }
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- the hands
/** the card as an SDF in its own frame */
const cardSDF = (x: number, y: number, z: number) => {
  const qx = Math.abs(x) - CARD.w / 2;
  const qy = Math.abs(y) - CARD.h / 2;
  const qz = Math.abs(z) - CARD.t / 2;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
};
/** the right hand's frame in the card's frame (hand → card) */
function gripMatrix() {
  const a = GRIP.tilt;
  const X = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
  const Y = new THREE.Vector3(0, 0, 1);
  const Z = new THREE.Vector3().crossVectors(X, Y);
  const M = new THREE.Matrix4().makeBasis(X, Y, Z);
  const D = ANATOMY.digits[1];
  const knuck = new THREE.Vector3(...D.base).applyMatrix4(M);
  M.setPosition(-CARD.w / 2 - knuck.x, GRIP.y - knuck.y, CARD.t / 2 + D.r[0] * 0.98 + 0.0003);
  return M;
}
function gripPose(): HandPose {
  const P = restPose();
  P.fingers.forEach((f, i) => {
    f.flex = [-0.03, 0.0, -0.02];
    f.yaw = [0.06, 0.0, -0.05, -0.11][i];
  });
  const q = GRIP.thumb;
  P.thumb = { flex0: q[0], swing: q[1], roll: q[2], flex: [q[3], q[4]] };
  // the forearm runs out of the hand toward you and down
  P.armDir = [-0.55, -0.45, 0.7];
  const M = gripMatrix();
  const e = M.elements;
  const obstacle = (x: number, y: number, z: number) => cardSDF(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
  // the fingers lie flat on the card's front (a board is flat): no curl; the thumb's pose is solved offline
  void obstacle;
  void solveGrip;
  return P;
}
function openPose(G: HandPose): HandPose {
  const P = clonePose(G);
  P.fingers.forEach((f) => (f.flex = [f.flex[0] + GRIP.open.flex, f.flex[1] * 0.4, f.flex[2] * 0.4]));
  P.thumb.swing += GRIP.open.thumbSwing;
  P.thumb.flex = [P.thumb.flex[0] + GRIP.open.thumbFlex, P.thumb.flex[1] * 0.3];
  return P;
}
const lerpPose = (a: HandPose, b: HandPose, u: number): HandPose => {
  const P = clonePose(a);
  P.fingers.forEach((f, i) => {
    f.flex = f.flex.map((v, k) => lerp(v, b.fingers[i].flex[k], u)) as [number, number, number];
    f.yaw = lerp(f.yaw, b.fingers[i].yaw, u);
  });
  P.thumb.flex0 = lerp(a.thumb.flex0, b.thumb.flex0, u);
  P.thumb.swing = lerp(a.thumb.swing, b.thumb.swing, u);
  P.thumb.roll = lerp(a.thumb.roll, b.thumb.roll, u);
  P.thumb.flex = [lerp(a.thumb.flex[0], b.thumb.flex[0], u), lerp(a.thumb.flex[1], b.thumb.flex[1], u)];
  return P;
};

/** the sleeve over your forearm: a ribbed knit cuff at the wrist (ribs every 7 mm, a soft roll at its edge), then
 *  the jacket's sleeve, wider and creased (local: −y runs up the arm from the wrist) */
function sleeveGeometry() {
  const L = GRIP.sleeve.len;
  const cuff = 0.06;
  const g = new THREE.CylinderGeometry(1, 1, L, 64, 40, true);
  g.translate(0, -L / 2 - 0.03, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const d = -y - 0.03; // distance up the arm from the cuff's edge
    let r: number;
    if (d < cuff) {
      // the knit rib: a fine ripple round the cuff, and a rolled edge
      r = GRIP.sleeve.r * 0.92 * (1 + 0.035 * Math.max(0, Math.cos(a * 46))) + 0.004 * Math.exp(-d / 0.006);
    } else {
      // the jacket: wider, with soft creases bunching above the cuff
      const k = Math.min(1, (d - cuff) / 0.04);
      r = GRIP.sleeve.r * (0.92 + 0.3 * k) * (1 + 0.04 * k * Math.sin(a * 3 + d * 40) * Math.exp(-(d - cuff) / 0.12));
    }
    p.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
  }
  g.computeVertexNormals();
  return g;
}

class PovHand {
  readonly real: RealHand;
  readonly root: THREE.Group;
  readonly sleeve: THREE.Mesh;
  constructor(
    readonly pose: HandPose,
    readonly open: HandPose,
    env: THREE.Texture | null,
    sleeveMat: THREE.Material,
  ) {
    // the real hand (sweep 8: heroes/hand-real.ts); its relief a little deeper than authored, so it reads at a hand's
    // length under a far floodlight; a touch less saturated (not a pink plastic)
    this.real = RealHand.make({ look: { skin: GRIP.skin, veins: 0.5, env: 0.04 }, env });
    const skin = this.real.mat;
    skin.sheen = 0.06;
    skin.specularIntensity = 0.38;
    const inner = skin.onBeforeCompile;
    skin.onBeforeCompile = (sh, r) => {
      inner.call(skin, sh, r);
      sh.uniforms.uBumpK = { value: GRIP.bump };
      sh.uniforms.uSkinSat = { value: GRIP.sat };
      sh.fragmentShader = sh.fragmentShader
        .replace('normal = bumpN(normal, -vViewPosition, gH);', 'normal = bumpN(normal, -vViewPosition, gH * uBumpK);')
        .replace('#include <common>', '#include <common>\nuniform float uBumpK, uSkinSat;')
        .replace('#include <opaque_fragment>', 'outgoingLight = mix(vec3(dot(outgoingLight, vec3(0.3, 0.55, 0.15))), outgoingLight, uSkinSat);\n#include <opaque_fragment>');
    };
    const key = skin.customProgramCacheKey?.bind(skin);
    skin.customProgramCacheKey = () => `${key?.() ?? ''}-sd`;
    this.root = this.real.group;
    this.root.matrixAutoUpdate = false;
    // a knit sleeve over the forearm (hand frame: the arm runs along armDir from the wrist)
    this.sleeve = new THREE.Mesh(sleeveGeometry(), sleeveMat);
    const ad = new THREE.Vector3(...pose.armDir).normalize();
    this.sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), ad);
    this.root.add(this.sleeve);
  }
  /** pose: the hand's frame in the parent (Matrix4), and how closed (0 open .. 1 grip) */
  set(M: THREE.Matrix4, grip: number) {
    this.root.matrix.copy(M);
    this.root.matrixWorldNeedsUpdate = true;
    this.real.setPose(lerpPose(this.open, this.pose, grip));
  }
}

// ---------------------------------------------------------------- the hero
export interface SeatCardOpts {
  /** a stable id for kit/fit.ts QA reports */
  id: string;
  env?: THREE.Texture;
  words: SeatCardWords;
  /** the card's front colour (this seat's ink in the picture) */
  front?: string;
  /** build the hero seat (default true) */
  seat?: boolean;
  /** build the hands (default true) */
  hands?: boolean;
}
export interface SeatCardPose {
  hands?: number;
  pick?: number;
  lift?: number;
  lap?: number;
  turn?: number;
  underline?: number[];
  flip?: number;
  /** a small tremble/breath in the held card (0..1; default 1 when held) */
  life?: number;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);

export class SeatCard {
  readonly group = new THREE.Group();
  /** the seat's frame (place() moves this) */
  readonly body = new THREE.Group();
  /** the stunt card's frame (x across, y up, z = its front) */
  readonly card = new THREE.Group();
  readonly slip = new THREE.Group();
  private slipHinge = new THREE.Group();
  private o: SeatCardOpts;
  private hands: PovHand[] = [];
  private unders: THREE.Mesh[] = [];
  private under: { x0: number; x1: number; y: number }[] = [];
  private frontMat!: THREE.MeshStandardMaterial;
  private tape?: THREE.Object3D;
  private camEye = new THREE.Vector3(-0.0, 0.78, -0.04);

  constructor(o: SeatCardOpts) {
    this.o = o;
    this.group.add(this.body);
  }

  place(frame: { pos?: THREE.Vector3Like; position?: THREE.Vector3Like; quat?: THREE.Quaternion; quaternion?: THREE.Quaternion; eye?: THREE.Vector3 }) {
    const p = frame.pos ?? frame.position!;
    this.body.position.set(p.x, p.y, p.z);
    this.body.quaternion.copy(frame.quat ?? frame.quaternion ?? new THREE.Quaternion());
    this.body.updateMatrixWorld(true);
    if (frame.eye) this.camEye.copy(this.body.worldToLocal(frame.eye.clone()));
  }

  async ready() {
    await fontsReady();
    const o = this.o;
    const env = o.env;
    const envd = <T extends THREE.MeshStandardMaterial>(m: T, k = 0.03) => {
      if (env) {
        m.envMap = env;
        m.envMapIntensity = k;
      }
      return m;
    };
    // ---- the seat
    if (o.seat !== false) {
      const plastic = envd(new THREE.MeshPhysicalMaterial({ color: SD.seat, roughness: 0.42, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.35 }) as THREE.MeshStandardMaterial, 0.05);
      const pan = new RoundedBoxGeometry(SEAT.w, SEAT.t, SEAT.d, 4, 0.022);
      // a dished pan: lower in the middle, a rolled front lip
      const pp = pan.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pp.count; i++) {
        const x = pp.getX(i) / (SEAT.w / 2);
        const z = pp.getZ(i) / (SEAT.d / 2);
        if (pp.getY(i) > 0) pp.setY(i, pp.getY(i) - SEAT.dish * (1 - x * x) * (1 - z * z));
      }
      pan.computeVertexNormals();
      const panM = new THREE.Mesh(pan, plastic);
      panM.position.set(0, 0, 0.02);
      this.body.add(panM);
      const back = new RoundedBoxGeometry(SEAT.w, SEAT.backH, SEAT.backT, 4, 0.02);
      const bm = new THREE.Mesh(back, plastic);
      bm.rotation.x = -SEAT.backTilt;
      bm.position.set(0, 0.2, -0.185);
      this.body.add(bm);
      const steel = envd(new THREE.MeshStandardMaterial({ color: '#2b2e33', roughness: 0.5, metalness: 0.7 }), 0.08);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.05), steel);
      leg.position.set(0, -0.23, -0.12);
      this.body.add(leg);
      // the seat number, moulded on a little plate at the top of the backrest
      const nc = mkCanvas(256, 160);
      const n = nc.getContext('2d')!;
      n.fillStyle = '#C9CDD2';
      n.fillRect(0, 0, 256, 160);
      n.fillStyle = '#1b1d22';
      const r = fitText(n, String(o.words.seat), { x: 0, y: 0, w: 256, h: 160 }, { id: `${o.id}/seat-number`, family: STEN, weight: 900, maxSize: 140, upper: true, align: 'center', maxLines: 1 });
      drawFitted(n, r);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.0375), envd(new THREE.MeshStandardMaterial({ map: mkTex(nc), roughness: 0.4, metalness: 0.3 }), 0.06));
      plate.position.set(0, 0.165, SEAT.backT / 2 + 0.001);
      bm.add(plate);
    }

    // ---- the stunt card
    const backTex = cardBack(o.words, o.id);
    this.frontMat = envd(new THREE.MeshStandardMaterial({ map: cardFront(o.front ?? SD.cardSea), roughness: 0.82, metalness: 0 }));
    const backMat = envd(new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.85, metalness: 0 }));
    const edgeMat = envd(new THREE.MeshStandardMaterial({ color: '#d8d0bf', roughness: 0.9, metalness: 0 }));
    // box groups: +x, −x, +y, −y, +z (front), −z (back)
    const cardMesh = new THREE.Mesh(bowedCard(CARD.w, CARD.h, CARD.t, CARD.bow), [edgeMat, edgeMat, edgeMat, edgeMat, this.frontMat, backMat]);
    this.card.add(cardMesh);
    this.body.add(this.card);

    // ---- the slip, hinged on its top edge on the card's back (−z side), and its tape
    const faces = slipFaces(o.words, o.id);
    this.under = faces.under;
    const slipEdge = envd(new THREE.MeshStandardMaterial({ color: SD.stock, roughness: 0.9 }));
    const slipFront = envd(new THREE.MeshStandardMaterial({ map: faces.front, roughness: 0.88 }));
    const slipBack = envd(new THREE.MeshStandardMaterial({ map: faces.back, roughness: 0.88 }));
    // the slip's printed front faces you (the card's −z side): build it with its front on −z
    const sg = sheet(SLIP.w, SLIP.h, SLIP.t);
    sg.translate(0, -SLIP.h / 2, 0);
    // front on −z: flip the sheet about y so its +z face (front material) points to −z
    sg.rotateY(Math.PI);
    const slipMesh = new THREE.Mesh(sg, [slipEdge, slipEdge, slipEdge, slipEdge, slipFront, slipBack]);
    this.slipHinge.position.set(0, SLIP.hingeY, -CARD.t / 2 - SLIP.t / 2 + CARD.bow - 0.0002);
    this.slipHinge.add(slipMesh);
    this.slip.add(this.slipHinge);
    this.card.add(this.slip);
    const tapeMat = envd(new THREE.MeshStandardMaterial({ map: tapeTexture(), transparent: true, roughness: 0.75 }));
    let tape: THREE.Object3D;
    if (SLIP_PRINT.on) {
      // two short tabs across the slip's top corners (SLIP_PRINT.tab): one strip along the top edge read as a blank label
      tape = new THREE.Group();
      for (const sx of [-1, 1]) {
        const tg = new THREE.PlaneGeometry(SLIP_PRINT.tab.w, SLIP_PRINT.tab.h, 6, 1);
        tg.rotateY(Math.PI);
        const tab = new THREE.Mesh(tg, tapeMat);
        tab.position.set(sx * (SLIP.w / 2 - SLIP_PRINT.tab.inset), 0.004 - SLIP_PRINT.tab.inset, 0);
        tab.rotation.z = sx * SLIP_PRINT.tab.tilt;
        tape.add(tab);
      }
    } else {
      const tg = new THREE.PlaneGeometry(0.11, 0.022, 12, 1);
      tg.rotateY(Math.PI);
      tape = new THREE.Mesh(tg, tapeMat);
    }
    tape.position.set(0, SLIP.hingeY - 0.004, -CARD.t / 2 - SLIP.t + CARD.bow - 0.0008);
    this.card.add(tape);
    this.tape = tape;
    // the pencil underlines: thin strips on the slip's back, scaled by progress (anchored at their left)
    const pencil = envd(new THREE.MeshStandardMaterial({ map: pencilTexture(), transparent: true, roughness: 0.45, metalness: 0.15, depthWrite: false, side: THREE.DoubleSide }));
    for (const u of this.under) {
      const g = new THREE.PlaneGeometry(1, 0.0028);
      g.translate(0.5, 0, 0);
      const m = new THREE.Mesh(g, pencil);
      m.visible = false;
      this.unders.push(m);
      slipMesh.add(m);
      void u;
    }

    // ---- your hands
    if (o.hands !== false) {
      const pose = gripPose();
      const open = openPose(pose);
      const sleeveMat = envd(new THREE.MeshStandardMaterial({ color: GRIP.sleeve.color, roughness: 0.97, map: woolTexture(), bumpMap: woolTexture(), bumpScale: 0.6 }));
      for (let side = 0; side < 2; side++) {
        const h = new PovHand(pose, open, env ?? null, sleeveMat);
        this.hands.push(h);
        this.card.add(h.root);
      }
    }
    this.update(0, {});
  }

  /** the card's frame in the seat (lying on the pan, held at chest, held up, in the lap) */
  private cardFrame(p: SeatCardPose, t: number) {
    const pick = smooth(clamp01(p.pick ?? 0));
    const lift = smooth(clamp01(p.lift ?? 0));
    const lap = smooth(clamp01(p.lap ?? 0));
    const eye = this.camEye;
    // lying back-up on the pan, its top toward the field (the stencil and the slip read from the seat, as its
    // owner will see them; picking it up tips it toward you)
    const lieP = new THREE.Vector3(0.01, SEAT.t / 2 - SEAT.dish + CARD.t / 2 + 0.0005, 0.03);
    const lieQ = new THREE.Quaternion().setFromEuler(_e.set(Math.PI / 2, 0, 0, 'YXZ'));
    // held at chest: in front of the eye, below it, tilted back toward you
    const chestP = eye.clone().add(new THREE.Vector3(0, -0.3, 0.36));
    const chestQ = new THREE.Quaternion().setFromEuler(_e.set(0.42, 0, 0, 'YXZ'));
    const upP = eye.clone().add(new THREE.Vector3(0, -0.02, 0.44));
    const upQ = new THREE.Quaternion().setFromEuler(_e.set(0.06, 0, 0, 'YXZ'));
    const lapP = eye.clone().add(new THREE.Vector3(0, -0.5, 0.3));
    const lapQ = new THREE.Quaternion().setFromEuler(_e.set(0.95, 0, 0, 'YXZ'));
    const pos = lieP.clone().lerp(chestP, pick);
    // rise in an arc (lift off the pan first)
    pos.y += Math.sin(pick * Math.PI) * 0.06;
    const q = lieQ.clone().slerp(chestQ, pick);
    pos.lerp(upP, lift);
    q.slerp(upQ, lift);
    pos.lerp(lapP, lap);
    q.slerp(lapQ, lap);
    // held: a breath and a tremble
    const held = Math.max(pick, lap) * (p.life ?? 1);
    pos.y += held * (0.004 * Math.sin(t * 1.7) + 0.0015 * Math.sin(t * 7.3 + 1));
    pos.x += held * 0.002 * Math.sin(t * 1.1 + 2);
    q.multiply(_q.setFromEuler(_e.set(held * 0.01 * Math.sin(t * 1.3), 0, held * 0.012 * Math.sin(t * 0.9 + 1))));
    // flip face-out toward you (rotation about the card's vertical axis)
    if (p.flip) q.multiply(_q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI * smooth(p.flip)));
    return { pos, q };
  }

  update(t: number, p: SeatCardPose) {
    const { pos, q } = this.cardFrame(p, t);
    this.card.position.copy(pos);
    this.card.quaternion.copy(q);
    // the slip: flipped up about its hinge (top edge) by 180°
    const turn = clamp01(p.turn ?? 0);
    const a = Math.PI * smooth(turn);
    // a page lifts: the slip curls a touch while turning (the hinge rotates; the slip stays flat)
    this.slipHinge.rotation.set(a, 0, 0);
    if (this.tape) {
      const f = smooth(seg(turn, 0.35, 0.65));
      this.tape.scale.set(1, 1 - 0.5 * f, 1);
      // flipped right over, the tape's strip under the slip read as a blank label (sweep 8)
      this.tape.visible = turn < 0.999;
      this.tape.position.y = SLIP.hingeY - 0.004 - 0.0055 * f;
    }
    // underlines
    const ul = p.underline ?? [];
    this.unders.forEach((m, i) => {
      const u = this.under[i];
      const k = clamp01(ul[i] ?? 0);
      m.visible = k > 0.001;
      // slip-back coords: from the slip's top-left (as printed); the back is mapped head to foot on the −z… face
      m.scale.set((u.x1 - u.x0) * k, 1, 1);
      // the back (as you read it, flipped up) runs right along local −x and down along local +y, on the +z face
      m.position.set(SLIP.w / 2 - u.x0, -SLIP.h + u.y, SLIP.t / 2 + 0.0003);
      m.rotation.set(0, 0, Math.PI);
    });
    // the hands: come up from below the frame (toward you and down), close on the card's edges
    const h = clamp01(p.hands ?? 0);
    const grip = smooth(seg(h, 0.7, 1));
    const reach = 1 - smooth(seg(h, 0, 0.8));
    const G = gripMatrix();
    this.hands.forEach((hand, i) => {
      const off = new THREE.Matrix4().makeTranslation(0, -0.16 * reach, -0.22 * reach);
      const M = off.multiply(G.clone());
      if (i === 1) M.premultiply(MIRROR);
      hand.set(M, grip);
      hand.root.visible = h > 0.001;
    });
    this.group.updateMatrixWorld(true);
  }

  /** the card's front colour (this seat's ink in the picture), e.g. INK_HEX[cards.inkAt(i)] */
  setFront(color: string) {
    if (!this.frontMat) return;
    this.frontMat.map?.dispose();
    this.frontMat.map = cardFront(color);
    this.frontMat.needsUpdate = true;
  }

  /** the seated fan's eye (world) */
  eye() {
    return this.body.localToWorld(this.camEye.clone());
  }
  world(x: number, y: number, z: number) {
    this.body.updateMatrixWorld(true);
    return this.body.localToWorld(new THREE.Vector3(x, y, z));
  }
  cardCentre() {
    this.card.updateMatrixWorld(true);
    return this.card.getWorldPosition(new THREE.Vector3());
  }
  /** a point on the card (card coords) in world */
  cardPoint(x: number, y: number, z = 0) {
    this.card.updateMatrixWorld(true);
    return this.card.localToWorld(new THREE.Vector3(x, y, z));
  }
}

/** for cameras: a look from the seat's front at the card lying on the pan */
export function seatCloseView(sc: SeatCard, dist = 0.9, height = 0.55, portrait = false) {
  const tg = sc.world(0, 0.02, 0.03);
  const pos = sc.world(0, height, dist);
  return { pos, target: tg, fov: portrait ? 50 : 34 };
}
export type { Cinema };
void _m;
void _v;
