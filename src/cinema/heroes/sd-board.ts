import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash, seg, smooth, clamp01 } from '../kit/anim.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { SD } from '../songs/shut/palette.ts';
import { boardFrame } from './sd-stadium.ts';
import { SDL_U, PYLON_COUNT, EXTRA, WIDE_LOOK } from './sd-stadium-light.ts';

/**
 * THE SCOREBOARD (No. 18 "Shut It Down"; builder C owns it; A, B, D and E use it).
 *
 * A big hand-operated scoreboard of dark-green painted steel at the north end
 * of the bowl, the way old grounds still count in public: rows of slots in the
 * face, sign-painted WORD BOARDS set into them (white boards, black or red
 * sign-painter's caps, one board per word, so a caption lands word by word),
 * white NUMBER PLATES hung on hooks in lit windows by an operator behind the
 * face, a row of gooseneck work lamps over the top edge, and the big clock on
 * top whose every numeral reads NOW. Every move is physical: a word board tips
 * up into its slot from the operator's room and lands against the stops with a
 * clunk (or a whole row is pushed in from the side, shunting the old one out);
 * a plate is lifted off its hooks, the next one dropped on, and it swings and
 * settles. Chips and rust at the bolt holes, seams and rivets, paint wear.
 *
 * FRAME (metres): origin = the bottom centre of the FACE, +x right as seen from
 * the field, +y up, +z out of the face toward the field. Face 30 × 14.6 m
 * (`BOARD.w`, `BOARD.h`); the clock drum on top (centre `BOARD.clock`); the
 * operator's room behind the face to z = −3; lamp arms reach z ≈ +2.2.
 *
 * THE SLOTS (`SlotId`; positions in BOARD.slots):
 *     head                      one short board centred at the top (TONIGHT · THE FIX? · WORLD WAR II)
 *     line1                     the long top row, up to two lines (the fixture; a question)
 *     line2                     the long second row, one line (VS · EVERYONE ALIVE; a sub-line)
 *     nameL [numL]  nameR [numR] the score row: two name boards, each with a number window
 *                               (WATCHED [n]   UNWATCHED [n]; CARDS UP [25%])
 *     cap                       the caption row at the bottom, up to two lines (names the picture)
 *     next                      NEXT FIXTURE: a smaller panel hung on chains under the face (one line)
 *   Text: one word board per word; ' · ' is a small board with a painted dot; '\n' forces the break in a
 *   two-line slot.
 *
 * API (all a pure function of time; schedule in setup, pose in update):
 *     const board = new Scoreboard({ id: 'shut/pre1', env: cin.envMap });
 *     await board.ready();                  // fonts + the painted steel (cached across instances)
 *     ctx.group.add(board.group);
 *     board.place(boardFrame);              // optional: it already stands on A's mount (sd-stadium.ts › boardFrame);
 *                                           // place() takes a Matrix4 | Object3D | {position, quaternion|yaw}
 *     board.set('nameL', 'WATCHED');        // state before any cue (no move)
 *     board.drop('cap', SHARED.count.map, 55.0);   // word boards tip in left to right, the LAST lands at t
 *     board.slide('line1', text, 5.9);      // the whole row pushed in from the right, landing at t
 *     board.hang('numR', '12', 57.84);      // old plate lifted off, new one dropped on the hooks AT t, swings
 *     board.clear('cap', 60);               // the row's boards tip back out (empty slot) by t
 *     board.count(unwatchedAt, 52, 72);     // hang numR at every step of B's unwatchedAt(t) in [t0, t1]
 *     board.clock(41.82, { turns: 3 });     // the hands spin and stop at t (on "when?")
 *     board.update(sub.t, { floods: 1, windows: [1, 1] });  // pose everything
 *   cue options: { ink: 'black' | 'red', tone: 'white' | 'yellow', lines: 1 | 2, stagger, dur, crooked,
 *                  lift (hang: when the old plate comes off its hooks), from ('left' | 'right' for slide) }
 *   helpers: board.slotWorld(slot) (world centre of a slot), board.world(x, y, z) (board → world),
 *            board.view(name, portrait) → { pos, target, fov } for 'face' | 'clock' | a SlotId.
 *
 * Words come from the caller (copy.ts); every board and plate is laid out with kit/fit.ts.
 */

// ---------------------------------------------------------------- dimensions
export type SlotId = 'head' | 'line1' | 'line2' | 'nameL' | 'numL' | 'nameR' | 'numR' | 'cap' | 'next';
interface SlotDef {
  x: number;
  y: number;
  w: number;
  h: number;
  plate?: boolean;
  /** most lines of word boards the slot takes */
  lines: number;
}
export const BOARD = {
  w: 30,
  h: 14.6,
  /** face plate thickness; the slots' boards ride behind it */
  faceT: 0.25,
  /** the recess back (slot floors) */
  backZ: -0.62,
  /** the boards' centre plane */
  boardZ: -0.37,
  /** the operator's room depth */
  roomD: 3.0,
  clock: { x: 0, y: 19.0, z: 0.05, r: 3.2 },
  slots: {
    head: { x: 0, y: 13.15, w: 13, h: 1.5, lines: 1 },
    line1: { x: 0, y: 10.65, w: 27.4, h: 2.8, lines: 2 },
    line2: { x: 0, y: 8.0, w: 27.4, h: 1.7, lines: 1 },
    nameL: { x: -9.15, y: 5.2, w: 9.1, h: 1.7, lines: 1 },
    numL: { x: -2.6, y: 5.2, w: 3.2, h: 2.9, lines: 1, plate: true },
    nameR: { x: 5.55, y: 5.2, w: 9.1, h: 1.7, lines: 1 },
    numR: { x: 12.1, y: 5.2, w: 3.2, h: 2.9, lines: 1, plate: true },
    cap: { x: 0, y: 2.0, w: 27.4, h: 2.2, lines: 2 },
    /** NEXT FIXTURE: a smaller panel hung on chains under the face (E's end card: what comes next) */
    next: { x: 0, y: -2.35, w: 17, h: 1.35, lines: 1 },
  } as Record<SlotId, SlotDef>,
  /** the hanging NEXT panel (board coords): its size, its bottom edge, the chains' drop from the face's frame */
  nextPanel: { w: 18.4, h: 2.15, y0: -3.43, chains: [-7.6, 7.6] },
};
/** where the board stands by default: A's mount over the north rim (sd-stadium.ts › boardFrame; facing +z, the field) */
export const BOARD_STANDIN = boardFrame;

// ---------------------------------------------------------------- tweakables
/** a word board's tip-in (s) and the gap between words landing (s) */
const TIP_DUR = 0.3;
const STAGGER = 0.07;
/** the old row tips out this long before the new one starts */
const TIP_OUT_LEAD = 0.12;
/** a slide's base duration (s) + per metre of row */
const SLIDE_BASE = 0.35;
const SLIDE_PER_M = 0.022;
/** a plate change: lift off (s), up and away, the new one down and onto the hooks (lands at t) */
const HANG_LIFT = 0.32;
const HANG_DOWN = 0.42;
/** a plate off its hooks travels this deep in the operator's room (behind the other slots' floors, so it never
 *  shows through another opening) */
const ROOM_Z = -0.8;
/** the swing after a plate lands: amplitude (rad), period (s), decay (s) */
const SWING = { amp: 0.11, period: 0.85, tau: 0.42, twist: 0.035 };
/** the clock's spin (s) */
const SPIN_DUR = 1.25;
/** px per metre of a board's painted face (capped at 4096 px wide) */
const PPM = 150;

// ---------------------------------------------------------------- fonts
const FAM7 = 'SDSign7';
const FAM9 = 'SDSign9';
let fontsP: Promise<void> | null = null;
export function boardFontsReady() {
  if (!fontsP)
    fontsP = Promise.all(
      [
        [FAM7, '/fonts/static/BigShoulders-700.ttf'],
        [FAM9, '/fonts/static/BigShoulders-900.ttf'],
      ].map(async ([fam, url]) => {
        const f = new FontFace(fam, `url(${url})`);
        document.fonts.add(await f.load());
      }),
    ).then(() => undefined);
  return fontsP;
}

const rng = (seed: number) => {
  let k = 0;
  return () => hash(seed * 31.7 + (k++) * 1.618);
};
const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = Math.max(4, Math.round(w));
  c.height = Math.max(4, Math.round(h));
  return c;
};
const tex = (c: HTMLCanvasElement, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
};

// ---------------------------------------------------------------- painted steel (the face)
interface Painted {
  color: THREE.CanvasTexture;
  data: THREE.CanvasTexture;
}
const steelCache = new Map<string, Painted>();
/** a steel panel to paint: its size, its bottom edge (board y), the slots cut in it, the panel seams, a seed */
interface PanelSpec {
  key: string;
  w: number;
  h: number;
  y0: number;
  slots: [SlotId, SlotDef][];
  seamsY: number[];
  seed: number;
  /** canvas width (px) */
  px: number;
}

/** the face's paint: dark-green enamel on riveted steel panels, worn, chipped and rusting at the bolts */
function paintFace(P: PanelSpec): Painted {
  const hitP = steelCache.get(P.key);
  if (hitP) return hitP;
  const W = P.px;
  const H = Math.round((W * P.h) / P.w);
  const ppm = W / P.w;
  const col = canvas(W, H);
  const c = col.getContext('2d')!;
  const dat = canvas(W, H);
  const d = dat.getContext('2d')!;
  const R = rng(P.seed);
  const X = (x: number) => (x + P.w / 2) * ppm;
  const Y = (y: number) => (P.y0 + P.h - y) * ppm;

  // base paint, sun-faded toward the top, grimier at the foot
  c.fillStyle = SD.board;
  c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(150,180,150,0.10)');
  g.addColorStop(0.5, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(10,14,8,0.28)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // repainted patches (a slightly different green) and brush streaks
  for (let i = 0; i < 90; i++) {
    const w = (0.6 + R() * 3.5) * ppm;
    const h = (0.4 + R() * 2.2) * ppm;
    c.fillStyle = R() < 0.5 ? `rgba(40,78,58,${0.10 + 0.12 * R()})` : `rgba(14,32,22,${0.10 + 0.14 * R()})`;
    c.fillRect(R() * W, R() * H, w, h);
  }
  for (let i = 0; i < 2200; i++) {
    const x = R() * W;
    const y = R() * H;
    const len = (0.2 + R() * 1.4) * ppm;
    c.strokeStyle = R() < 0.5 ? `rgba(90,120,95,${0.03 + 0.05 * R()})` : `rgba(5,12,8,${0.04 + 0.06 * R()})`;
    c.lineWidth = 1 + R() * 3;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (R() - 0.5) * 6, y + len);
    c.stroke();
  }
  // data: paint is mid-rough (G ≈ 0.55) and flat (R = 128)
  d.fillStyle = 'rgb(128,140,0)';
  d.fillRect(0, 0, W, H);
  for (let i = 0; i < 3000; i++) {
    d.fillStyle = `rgba(${120 + Math.floor(R() * 16)},${120 + Math.floor(R() * 60)},0,0.35)`;
    d.fillRect(R() * W, R() * H, 2 + R() * 10, 2 + R() * 30);
  }

  // panel seams (vertical every 2.5 m, horizontal at 4.9 and 9.8 m) with rivet rows
  const seamsX: number[] = [];
  for (let x = -P.w / 2 + 2.5; x < P.w / 2 - 0.1; x += 2.5) seamsX.push(x);
  const seamsY = P.seamsY;
  const seam = (x0: number, y0: number, x1: number, y1: number) => {
    c.strokeStyle = 'rgba(4,10,7,0.75)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(X(x0), Y(y0));
    c.lineTo(X(x1), Y(y1));
    c.stroke();
    c.strokeStyle = 'rgba(120,160,130,0.18)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(X(x0) + 3, Y(y0) + 3);
    c.lineTo(X(x1) + 3, Y(y1) + 3);
    c.stroke();
    d.strokeStyle = 'rgb(60,200,0)';
    d.lineWidth = 4;
    d.beginPath();
    d.moveTo(X(x0), Y(y0));
    d.lineTo(X(x1), Y(y1));
    d.stroke();
  };
  const rivet = (x: number, y: number, big = false) => {
    const r = (big ? 0.07 : 0.045) * ppm;
    const px = X(x);
    const py = Y(y);
    const rg = c.createRadialGradient(px - r * 0.35, py - r * 0.35, r * 0.1, px, py, r);
    rg.addColorStop(0, 'rgba(110,150,120,0.9)');
    rg.addColorStop(1, 'rgba(10,25,16,0.95)');
    c.fillStyle = rg;
    c.beginPath();
    c.arc(px, py, r, 0, Math.PI * 2);
    c.fill();
    const dg = d.createRadialGradient(px, py, 0, px, py, r * 1.1);
    dg.addColorStop(0, 'rgb(230,110,0)');
    dg.addColorStop(1, 'rgba(128,140,0,0)');
    d.fillStyle = dg;
    d.beginPath();
    d.arc(px, py, r * 1.1, 0, Math.PI * 2);
    d.fill();
  };
  for (const x of seamsX) {
    seam(x, P.y0, x, P.y0 + P.h);
    for (let y = P.y0 + 0.2; y < P.y0 + P.h; y += 0.32) rivet(x - 0.09, y), rivet(x + 0.09, y);
  }
  for (const y of seamsY) {
    seam(-P.w / 2, y, P.w / 2, y);
    for (let x = -P.w / 2 + 0.2; x < P.w / 2; x += 0.32) rivet(x, y + 0.08), rivet(x, y - 0.08);
  }
  // the border: a rolled steel frame line inside the edge
  c.strokeStyle = 'rgba(4,10,7,0.7)';
  c.lineWidth = 5;
  c.strokeRect(X(-P.w / 2 + 0.35), Y(P.y0 + P.h - 0.35), (P.w - 0.7) * ppm, (P.h - 0.7) * ppm);
  for (let x = -P.w / 2 + 0.2; x < P.w / 2; x += 0.4) rivet(x, P.y0 + 0.18, true), rivet(x, P.y0 + P.h - 0.18, true);
  for (let y = P.y0 + 0.6; y < P.y0 + P.h - 0.3; y += 0.4) rivet(-P.w / 2 + 0.18, y, true), rivet(P.w / 2 - 0.18, y, true);

  // chips and rust: round bolts at the slot corners and along the foot
  const chip = (x: number, y: number, r: number, k: number) => {
    const px = X(x);
    const py = Y(y);
    const m = 9 + Math.floor(R() * 6);
    const pts: [number, number][] = [];
    for (let i = 0; i < m; i++) {
      const a = (i / m) * Math.PI * 2 + R() * 0.4;
      const rr = r * ppm * (0.5 + 0.6 * R());
      pts.push([px + Math.cos(a) * rr, py + Math.sin(a) * rr * (0.7 + 0.5 * R())]);
    }
    const poly = (ctx: CanvasRenderingContext2D, s: number) => {
      ctx.beginPath();
      pts.forEach(([qx, qy], i) => {
        const ax = px + (qx - px) * s;
        const ay = py + (qy - py) * s;
        if (i) ctx.lineTo(ax, ay);
        else ctx.moveTo(ax, ay);
      });
      ctx.closePath();
    };
    c.fillStyle = '#5d6b5a'; // grey primer
    poly(c, 1.0);
    c.fill();
    c.fillStyle = '#3a2416'; // rusty steel
    poly(c, 0.7);
    c.fill();
    for (let i = 0; i < 5; i++) {
      c.fillStyle = `rgba(${120 + Math.floor(R() * 40)},${55 + Math.floor(R() * 20)},${22 + Math.floor(R() * 12)},${0.4 + 0.4 * R()})`;
      c.beginPath();
      c.arc(px + (R() - 0.5) * r * ppm, py + (R() - 0.5) * r * ppm, r * ppm * (0.12 + 0.25 * R()), 0, Math.PI * 2);
      c.fill();
    }
    d.fillStyle = 'rgb(100,190,0)';
    poly(d, 1.0);
    d.fill();
    d.fillStyle = 'rgb(70,235,0)';
    poly(d, 0.7);
    d.fill();
    // rust bleeding down the paint
    const n = 1 + Math.floor(R() * 3 * k);
    for (let i = 0; i < n; i++) {
      const sx = px + (R() - 0.5) * r * ppm;
      const len = r * ppm * (2 + 9 * R()) * k;
      const w = r * ppm * (0.1 + 0.3 * R());
      const gg = c.createLinearGradient(sx, py, sx, py + len);
      gg.addColorStop(0, 'rgba(120,58,26,0.55)');
      gg.addColorStop(0.5, 'rgba(110,60,28,0.2)');
      gg.addColorStop(1, 'rgba(110,60,28,0)');
      c.fillStyle = gg;
      c.beginPath();
      c.moveTo(sx - w / 2, py);
      c.quadraticCurveTo(sx + (R() - 0.5) * w * 2, py + len * 0.5, sx + (R() - 0.5) * w, py + len);
      c.quadraticCurveTo(sx + w * 0.5, py + len * 0.5, sx + w / 2, py);
      c.fill();
    }
  };

  // each slot: a painted yellow keyline round the opening, bolts at its corners
  for (const [id, s] of P.slots) {
    const o = 0.16;
    c.strokeStyle = SD.boardYellow;
    c.globalAlpha = 0.85;
    c.lineWidth = 0.05 * ppm;
    c.strokeRect(X(s.x - s.w / 2 - o), Y(s.y + s.h / 2 + o), (s.w + o * 2) * ppm, (s.h + o * 2) * ppm);
    c.globalAlpha = 1;
    // the painted line wears off in places
    for (let i = 0; i < 18; i++) {
      const side = Math.floor(R() * 4);
      const u = R();
      const x = side < 2 ? s.x - s.w / 2 - o + u * (s.w + o * 2) : side === 2 ? s.x - s.w / 2 - o : s.x + s.w / 2 + o;
      const y = side >= 2 ? s.y - s.h / 2 - o + u * (s.h + o * 2) : side === 0 ? s.y + s.h / 2 + o : s.y - s.h / 2 - o;
      c.fillStyle = R() < 0.5 ? SD.board : '#2b4636';
      c.fillRect(X(x) - 0.08 * ppm, Y(y) - 0.04 * ppm, (0.05 + R() * 0.2) * ppm, 0.08 * ppm);
    }
    for (const [cx, cy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const bx = s.x + cx * (s.w / 2 + o + 0.22);
      const by = s.y + cy * (s.h / 2 + o + 0.0);
      if (R() < 0.55) chip(bx, by, 0.07 + R() * 0.12, 0.7 + R() * 0.6);
      rivet(bx, by, true);
    }
    if (s.plate) {
      // a little painted hook number beside each window's top corner, as numbered hooks are on
      // real boards (on the steel right of the keyline: above it there's only a hand's width
      // before the next row's keyline, which the number used to sit on)
      c.fillStyle = SD.boardYellow;
      c.globalAlpha = 0.7;
      c.font = `900 ${Math.round(0.28 * ppm)}px "${FAM9}"`;
      c.textAlign = 'center';
      c.fillText(id === 'numL' ? '1' : '2', X(s.x + s.w / 2 + o + 0.38), Y(s.y + s.h / 2 - 0.42));
      c.globalAlpha = 1;
    }
  }
  // the foot: weathered most (splash from the stand's roof drip)
  for (let i = 0; i < 40; i++) chip(-P.w / 2 + R() * P.w, P.y0 + 0.1 + R() * 0.8 * R(), 0.03 + R() * 0.1, 0.5 + R());
  for (let i = 0; i < 26; i++) chip(-P.w / 2 + R() * P.w, P.y0 + R() * P.h, 0.02 + R() * 0.06, 0.4 + R());
  // grime streaks down from the top edge (rain off the cornice)
  for (let i = 0; i < 160; i++) {
    const x = R() * W;
    const len = (0.5 + R() * 4) * ppm;
    const gg = c.createLinearGradient(0, 0, 0, len);
    gg.addColorStop(0, `rgba(8,12,8,${0.12 + 0.18 * R()})`);
    gg.addColorStop(1, 'rgba(8,12,8,0)');
    c.fillStyle = gg;
    c.fillRect(x, 0, 2 + R() * 10, len);
  }

  const color = tex(col);
  const data = tex(dat, false);
  const out = { color, data };
  steelCache.set(P.key, out);
  return out;
}

/** a small tiling paint texture for the body, frame and channels */
let plainCache: Painted | null = null;
function paintPlain(): Painted {
  if (plainCache) return plainCache;
  const W = 512;
  const col = canvas(W, W);
  const c = col.getContext('2d')!;
  const dat = canvas(W, W);
  const d = dat.getContext('2d')!;
  const R = rng(7.1);
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, W, W);
  d.fillStyle = 'rgb(128,150,0)';
  d.fillRect(0, 0, W, W);
  for (let i = 0; i < 900; i++) {
    const v = 200 + Math.floor(R() * 55);
    c.fillStyle = `rgba(${v},${v},${v},0.25)`;
    c.fillRect(R() * W, R() * W, 2 + R() * 6, 4 + R() * 40);
    d.fillStyle = `rgba(${115 + Math.floor(R() * 25)},${120 + Math.floor(R() * 70)},0,0.3)`;
    d.fillRect(R() * W, R() * W, 2 + R() * 8, 2 + R() * 24);
  }
  const color = tex(col);
  const data = tex(dat, false);
  for (const t of [color, data]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  plainCache = { color, data };
  return plainCache;
}

// ---------------------------------------------------------------- word boards and plates
export type Ink = 'black' | 'red';
export type Tone = 'white' | 'yellow';
interface CueOpts {
  ink?: Ink;
  tone?: Tone;
  /** force one or two lines of word boards (default: the slot's lines, the fit picks the biggest type) */
  lines?: number;
  /** word-to-word landing gap for drop (s) */
  stagger?: number;
  /** the move's length (s) */
  dur?: number;
  /** a plate that hangs crooked (rad, + = clockwise), stays so */
  crooked?: number;
  /** slide from the 'right' (default) or 'left' */
  from?: 'left' | 'right';
  /** hang: when the old plate starts coming off its hooks (s; default ≈0.86 s before t) */
  lift?: number;
}
type How = 'set' | 'drop' | 'slide' | 'hang' | 'clear';
interface Cue extends CueOpts {
  slot: SlotId;
  t: number;
  text: string | null;
  how: How;
}

/** one word board's place in its row (metres, row-local: x from the slot's centre, y from its centre) */
interface WordBoard {
  word: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** its rect on the row's canvas (px) */
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}
interface RowArt {
  boards: WordBoard[];
  material: THREE.MeshStandardMaterial;
  /** total width of the row (m) */
  width: number;
}
const rowCache = new Map<string, RowArt>();
const plateCache = new Map<string, THREE.MeshStandardMaterial>();

/** a row's words, one board each ('·' separators become gaps) */
export const splitWords = (text: string) =>
  text
    .toUpperCase()
    .replace(/\s*·\s*/g, ' · ')
    .replace(/\s*\n\s*/g, ' \n ')
    .split(/ +/)
    .filter((w) => w && w !== '\n');
/** the forced lines of a text ('\n' breaks), each a word list */
const forcedLines = (text: string) => text.split('\n').map((l) => splitWords(l)).filter((l) => l.length);
const DOT = '·';

/**
 * THE BOARD'S LIGHT (sweep 7: the face read flat, evenly green, like an illustration: A's pylons lit it from across
 * the bowl with no falloff and the four gooseneck lamps barely reached it). Now the far floods only wash the board
 * (`fill`, a share of their light on everything else) and the work lamps over the top edge throw real pools down
 * the face: warm and bright under each lamp at the top, falling off toward the caption row, which the floods' wash
 * keeps legible.
 */
export const BOARD_LIGHT = {
  /** the floodlight pylons' light on the board's steel, boards and plates (× what it is on everything else).
   *  Sweep 10, round 2: the board faces the fill end's two pylons (LIGHT_SHAPE.share in sd-stadium-light.ts: 0.6 each,
   *  where round 1 had 1.3 and 0.72), so the wash went from 0.55 to 0.93 to keep the board's face as bright as it was */
  fill: WIDE_LOOK ? 0.93 : 0.55,
  /** the gooseneck work lamps: candela at full, their cone (rad) and its soft edge, and the height on the face (m)
   *  each lamp aims at, straight down under it */
  lampPower: 260,
  /** the lamps' candela with the floods off (the quarter's dark, the outro's full time): there they are the board's
   *  only light, and the pools that read against the floods' wash would burn the top row out; the lamps follow
   *  the pylons' level between the two (read from A's shared light in the shader, so it's the frame's own) */
  darkPower: 40,
  lampAngle: 0.72,
  lampPenumbra: 0.55,
  aimY: 8.5,
};
const BOARD_FILL_U = { value: BOARD_LIGHT.fill };
const BOARD_DARK_U = { value: BOARD_LIGHT.darkPower / BOARD_LIGHT.lampPower };
/** the four pylons' summed light (r + g + b of SDL_U.sdlC) with every bank on */
const PYLONS_FULL = 26;
/** a board material lit like the board: the pylons' light (three.js SpotLights without decay: A's) scaled by `fill` */
function boardLit<T extends THREE.MeshStandardMaterial>(m: T): T {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBoardFill = BOARD_FILL_U;
    sh.uniforms.uLampDark = BOARD_DARK_U;
    sh.uniforms.sdlC = SDL_U.sdlC;
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uBoardFill, uLampDark; uniform vec3 sdlC[${PYLON_COUNT + EXTRA}];
        float boardFloods(){ vec3 a = vec3(0.0); for (int i = 0; i < ${PYLON_COUNT}; i++) a += sdlC[i]; return clamp((a.x + a.y + a.z) / ${PYLONS_FULL.toFixed(1)}, 0.0, 1.0); }`,
      )
      .replace(
        '#include <lights_fragment_begin>',
        'float bFl = boardFloods();\n' +
          THREE.ShaderChunk.lights_fragment_begin.replace(
            'getSpotLightInfo( spotLight, geometryPosition, directLight );',
            'getSpotLightInfo( spotLight, geometryPosition, directLight );\n\t\tdirectLight.color *= spotLight.decay < 0.5 ? uBoardFill : mix( uLampDark, 1.0, bFl );',
          ),
      );
  };
  m.customProgramCacheKey = () => 'sd-board-lit';
  return m;
}

/** the boards' paint under A's floods: SD.plate dulled by weather and grime (white paint ≈ 0.7 albedo, so a white
 *  board under the floods and the work lamps stays below clipping and its black letters keep their bite) */
const BOARD_WHITE = '#DAD5C8';
const BOARD_YELLOW = '#D9AE2E';
const toneCol = (t: Tone) => (t === 'yellow' ? BOARD_YELLOW : BOARD_WHITE);
const inkCol = (k: Ink) => (k === 'red' ? SD.cardRed : SD.ink);

/** paint a sign-painter's board (background, wear) into rect (x,y,w,h) of c and its data into d */
function paintBoardGround(c: CanvasRenderingContext2D, d: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, tone: Tone, R: () => number) {
  c.fillStyle = toneCol(tone);
  c.fillRect(x, y, w, h);
  // brush marks along the board, a soft grime toward the foot, the edges darker where the paint is thin
  for (let i = 0; i < Math.max(20, (w * h) / 900); i++) {
    c.fillStyle = R() < 0.5 ? `rgba(255,255,250,${0.05 + 0.06 * R()})` : `rgba(120,110,90,${0.03 + 0.05 * R()})`;
    c.fillRect(x + R() * w, y + R() * h, 10 + R() * w * 0.2, 1 + R() * 3);
  }
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255,255,255,0.05)');
  g.addColorStop(0.75, 'rgba(90,80,60,0.03)');
  g.addColorStop(1, 'rgba(70,60,40,0.22)');
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  const e = Math.max(2, h * 0.04);
  c.strokeStyle = 'rgba(70,64,52,0.45)';
  c.lineWidth = e;
  c.strokeRect(x + e / 2, y + e / 2, w - e, h - e);
  d.fillStyle = 'rgb(128,205,0)';
  d.fillRect(x, y, w, h);
}

/** wear over the letters and the board: flecks, a chipped corner or two */
function paintBoardWear(c: CanvasRenderingContext2D, d: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, R: () => number) {
  for (let i = 0; i < Math.max(10, (w * h) / 2500); i++) {
    const r = 0.5 + R() * 2.2;
    c.fillStyle = R() < 0.6 ? `rgba(245,240,228,${0.4 + 0.4 * R()})` : `rgba(60,55,45,${0.25 + 0.3 * R()})`;
    c.beginPath();
    c.arc(x + R() * w, y + R() * h, r, 0, Math.PI * 2);
    c.fill();
  }
  const corners: [number, number][] = [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ];
  for (const [cx, cy] of corners) {
    if (R() < 0.45) continue;
    const r = h * (0.05 + 0.08 * R());
    c.fillStyle = '#3b2b20';
    c.beginPath();
    c.moveTo(cx, cy);
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fill();
    d.fillStyle = 'rgb(100,220,0)';
    d.beginPath();
    d.arc(cx, cy, r, 0, Math.PI * 2);
    d.fill();
  }
}

/**
 * Lay a row's words out as separate boards: one common size (the biggest that fits the slot in up to
 * `maxLines` lines, a sign painter's balanced break for two), each board as wide as its word plus margins.
 */
function rowArt(slotId: SlotId, text: string, ink: Ink, tone: Tone, maxLines: number, idBase: string): RowArt {
  const s = BOARD.slots[slotId];
  const key = `${slotId}|${text}|${ink}|${tone}|${maxLines}`;
  const hit = rowCache.get(key);
  if (hit) return hit;
  const ppm = Math.min(PPM, 4096 / s.w);
  const CW = Math.round(s.w * ppm);
  const CH = Math.round(s.h * ppm);
  const col = canvas(CW, CH);
  const c = col.getContext('2d')!;
  const dat = canvas(CW, CH);
  const d = dat.getContext('2d')!;
  const R = rng(text.length * 13.1 + text.charCodeAt(0) * 0.37 + slotId.length);
  // every word its own board; a '·' is a small board with a painted dot; a '\n' forces the break
  const words = splitWords(text);
  const forced = text.includes('\n') ? forcedLines(text) : null;
  const fam = slotId === 'head' || s.plate ? FAM9 : FAM7;
  const weight = fam === FAM9 ? 900 : 700;
  const gapY = 0.12 * ppm;
  const gapX = 0.16 * ppm;
  const inkW = (t: string, size: number) => {
    c.font = `${weight} ${size}px "${fam}"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${0.02 * size}px`;
    const m = c.measureText(t);
    return Math.max(m.width, (m.actualBoundingBoxLeft ?? 0) + (m.actualBoundingBoxRight ?? m.width));
  };
  // a board's margins: side margin 0.32 of the size, top/bottom set by the board height
  const boardW = (wd: string, size: number) => (wd === DOT ? size * 0.5 : inkW(wd, size) + size * 0.64);
  let best: { size: number; lines: string[][]; bh: number } | null = null;
  for (let L = 1; L <= maxLines; L++) {
    const bh = (CH - (L - 1) * gapY) / L;
    let size = Math.floor(bh * 0.74);
    for (; size >= 8; size -= 2) {
      // break into L lines: greedy for 1, balanced for 2
      let lines: string[][] | null = null;
      const lineW = (ws: string[]) => ws.reduce((a, wd) => a + boardW(wd, size), 0) + gapX * (ws.length - 1);
      if (forced) {
        if (forced.length === L && forced.every((ws) => lineW(ws) <= CW)) lines = forced;
      } else if (L === 1) {
        if (lineW(words) <= CW) lines = [words];
      } else {
        let sc = Infinity;
        for (let j = 1; j < words.length; j++) {
          const a = words.slice(0, j);
          const b = words.slice(j);
          const wa = lineW(a);
          const wb = lineW(b);
          if (Math.max(wa, wb) > CW) continue;
          const v = Math.abs(wa - wb) - (/[?:,.;]$/.test(a[a.length - 1]) ? CW * 0.25 : 0);
          if (v < sc) {
            sc = v;
            lines = [a, b];
          }
        }
      }
      if (lines) {
        if (!best || size > best.size * 1.08) best = { size, lines, bh };
        break;
      }
    }
  }
  if (!best) best = { size: 8, lines: forced ?? [words], bh: (CH - ((forced?.length ?? 1) - 1) * gapY) / (forced?.length ?? 1) };
  const boards: WordBoard[] = [];
  const nL = best.lines.length;
  const blockH = nL * best.bh + (nL - 1) * gapY;
  best.lines.forEach((ws, li) => {
    const widths = ws.map((wd) => boardW(wd, best!.size));
    const total = widths.reduce((a, b) => a + b, 0) + gapX * (ws.length - 1);
    let x = (CW - total) / 2;
    const y = (CH - blockH) / 2 + li * (best!.bh + gapY);
    ws.forEach((wd, i) => {
      const w = widths[i];
      paintBoardGround(c, d, x, y, w, best!.bh, tone, R);
      c.fillStyle = inkCol(ink);
      if (wd === DOT) {
        // the separator: a round painted dot at mid cap height
        const r0 = best!.size * 0.11;
        c.beginPath();
        c.arc(x + w / 2, y + best!.bh / 2, r0, 0, Math.PI * 2);
        c.fill();
        d.fillStyle = 'rgb(150,170,0)';
        d.beginPath();
        d.arc(x + w / 2, y + best!.bh / 2, r0, 0, Math.PI * 2);
        d.fill();
        paintBoardWear(c, d, x, y, w, best!.bh, R);
        boards.push({ word: wd, x: (x + w / 2) / ppm - s.w / 2, y: s.h / 2 - (y + best!.bh / 2) / ppm, w: w / ppm, h: best!.bh / ppm, u0: x / CW, u1: (x + w) / CW, v0: 1 - (y + best!.bh) / CH, v1: 1 - y / CH });
        x += w + gapX;
        return;
      }
      const r = fitText(c, wd, { x, y, w, h: best!.bh }, {
        id: `${idBase}/${slotId}/${wd}`,
        family: fam,
        weight,
        maxSize: best!.size,
        minSize: Math.max(8, Math.floor(best!.size * 0.85)),
        upper: true,
        align: 'center',
        tracking: 0.02,
        maxLines: 1,
        padding: Math.round(best!.size * 0.2),
      });
      drawFitted(c, r);
      // the letters are paint: a touch glossier and raised
      d.fillStyle = 'rgb(150,170,0)';
      drawFitted(d, r);
      paintBoardWear(c, d, x, y, w, best!.bh, R);
      boards.push({
        word: wd,
        x: (x + w / 2) / ppm - s.w / 2,
        y: s.h / 2 - (y + best!.bh / 2) / ppm,
        w: w / ppm,
        h: best!.bh / ppm,
        u0: x / CW,
        u1: (x + w) / CW,
        v0: 1 - (y + best!.bh) / CH,
        v1: 1 - y / CH,
      });
      x += w + gapX;
    });
  });
  const material = boardLit(
    new THREE.MeshStandardMaterial({
      map: tex(col),
      roughnessMap: tex(dat, false),
      roughness: 1,
      metalness: 0,
    }),
  );
  const width = boards.length ? Math.max(...boards.map((b) => b.x + b.w / 2)) - Math.min(...boards.map((b) => b.x - b.w / 2)) : 0;
  const art = { boards, material, width };
  rowCache.set(key, art);
  return art;
}

/** a white number plate (enamelled steel, two hook holes, black sign-painter's numerals) */
function plateMaterial(text: string, ink: Ink, idBase: string, slotId: SlotId) {
  const key = `${text}|${ink}`;
  const hit = plateCache.get(key);
  if (hit) return hit;
  const pw = PLATE.w;
  const ph = PLATE.h;
  const ppm = 220;
  const CW = Math.round(pw * ppm);
  const CH = Math.round(ph * ppm);
  const col = canvas(CW, CH);
  const c = col.getContext('2d')!;
  const dat = canvas(CW, CH);
  const d = dat.getContext('2d')!;
  const R = rng(text.length * 7.7 + (text.charCodeAt(0) || 3) * 0.91);
  paintBoardGround(c, d, 0, 0, CW, CH, 'white', R);
  // hook holes near the top, rust round them
  for (const hx of [0.22, 0.78]) {
    const x = hx * CW;
    const y = 0.075 * CH;
    const r = 0.035 * CH;
    c.fillStyle = 'rgba(110,60,30,0.35)';
    c.beginPath();
    c.arc(x, y, r * 2.1, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#121212';
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = inkCol(ink);
  const r = fitText(c, text, { x: 0, y: CH * 0.14, w: CW, h: CH * 0.84 }, {
    id: `${idBase}/${slotId}/plate`,
    family: FAM9,
    weight: 900,
    maxSize: CH * 0.78,
    minSize: 24,
    upper: true,
    align: 'center',
    tracking: 0.0,
    maxLines: 1,
    padding: Math.round(CW * 0.07),
  });
  drawFitted(c, r);
  d.fillStyle = 'rgb(150,170,0)';
  drawFitted(d, r);
  paintBoardWear(c, d, 0, 0, CW, CH, R);
  const m = boardLit(new THREE.MeshStandardMaterial({ map: tex(col), roughnessMap: tex(dat, false), roughness: 1, metalness: 0 }));
  plateCache.set(key, m);
  return m;
}
/** a number plate: about a man's arm span wide (he hauls it on a rope; it hangs on two hooks) */
const PLATE = { w: 2.75, h: 2.35, t: 0.035 };

/** a box whose +z face shows (u0..u1, v0..v1) of its material's map; the rest is the board's edge */
function boardGeometry(w: number, h: number, t: number, u0: number, u1: number, v0: number, v1: number) {
  const g = new THREE.BoxGeometry(w, h, t);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // +z is group 4: vertices 16..19 (BoxGeometry builds px, nx, py, ny, pz, nz with 4 verts each)
  for (let i = 0; i < 24; i++) {
    const face = Math.floor(i / 4);
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (face === 4) uv.setXY(i, u0 + (u1 - u0) * u, v0 + (v1 - v0) * v);
    else uv.setXY(i, u0 + 0.004, v0 + 0.004); // edges: the board's own paint at a corner
  }
  uv.needsUpdate = true;
  return g;
}

// ---------------------------------------------------------------- the clock (every numeral reads NOW)
let dialCache: THREE.CanvasTexture | null = null;
function dialTexture() {
  if (dialCache) return dialCache;
  const S = 1536;
  const col = canvas(S, S);
  const c = col.getContext('2d')!;
  const R = rng(4.4);
  const cx = S / 2;
  const r = S / 2;
  // opal glass, warm, faintly mottled, a soft vignette toward the rim
  const g = c.createRadialGradient(cx, cx, 0, cx, cx, r);
  g.addColorStop(0, '#F6F0DE');
  g.addColorStop(0.85, '#EAE0C6');
  g.addColorStop(1, '#BDAF8E');
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  for (let i = 0; i < 400; i++) {
    c.fillStyle = `rgba(${R() < 0.5 ? '255,250,235' : '150,135,100'},${0.02 + 0.04 * R()})`;
    c.beginPath();
    c.arc(R() * S, R() * S, 10 + R() * 60, 0, Math.PI * 2);
    c.fill();
  }
  // the chapter ring and minute ticks
  c.strokeStyle = SD.ink;
  c.lineWidth = S * 0.006;
  c.beginPath();
  c.arc(cx, cx, r * 0.93, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.arc(cx, cx, r * 0.83, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const big = i % 5 === 0;
    const r0 = r * (big ? 0.835 : 0.86);
    const r1 = r * 0.925;
    c.lineWidth = S * (big ? 0.012 : 0.004);
    c.beginPath();
    c.moveTo(cx + Math.sin(a) * r0, cx - Math.cos(a) * r0);
    c.lineTo(cx + Math.sin(a) * r1, cx - Math.cos(a) * r1);
    c.stroke();
  }
  // twelve numerals, every one NOW (upright, as a station clock's numerals are)
  c.fillStyle = SD.ink;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rr = r * 0.66;
    const bw = S * 0.17;
    const bh = S * 0.1;
    const x = cx + Math.sin(a) * rr - bw / 2;
    const y = cx - Math.cos(a) * rr - bh / 2;
    const f = fitText(c, 'NOW', { x, y, w: bw, h: bh }, {
      id: 'shut/board/clock-now',
      family: FAM9,
      weight: 900,
      maxSize: bh,
      minSize: 20,
      upper: true,
      align: 'center',
      tracking: 0.02,
      maxLines: 1,
      padding: 2,
    });
    drawFitted(c, f);
  }
  dialCache = tex(col);
  return dialCache;
}

// ---------------------------------------------------------------- the operator (behind each number window)
/**
 * THE OPERATOR: a man in a flat cap and a canvas work jacket standing right behind a number window, lit by his work
 * lamp. A plate is heavy steel about his arm span wide: it hangs from a rope over a pulley above the window, and he
 * hauls it up and lets it down hand over hand (his leather gloves on the rope in front of his chest); with no plate
 * up, he fills the empty window, waiting with his hands on the rope. Never a close face: the cap's brim and the
 * lamp behind him keep it in shadow.
 */
const OP = {
  /** where he stands (slot coords: just behind the window, in front of the plates' travel at ROOM_Z) */
  z: -1.18,
  /** his shoulders' height (slot coords; the window spans ±1.45) and width */
  shoulderY: 0.02,
  shoulderW: 0.46,
  /** the haul rope (slot x, in front of his chest) */
  ropeX: 0.16,
  ropeZ: -1.0,
  glove: '#7E5F40',
  jacket: '#4A4232',
  cap: '#2E3128',
};
function gloveGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    parts.push(g.index ? g.toNonIndexed() : g);
  };
  // a fist round a vertical rope at the origin: the palm behind it, four curled fingers in front, the thumb over them
  add(new RoundedBoxGeometry(0.095, 0.1, 0.05, 3, 0.016), 0, 0, -0.04);
  for (let k = 0; k < 4; k++) add(new THREE.TorusGeometry(0.028, 0.011, 6, 10, Math.PI * 1.3), 0, 0.034 - k * 0.023, -0.004, Math.PI / 2, 0, -0.5);
  add(new THREE.CapsuleGeometry(0.012, 0.04, 4, 8), -0.035, 0.045, 0.012, 0, 0, 1.2);
  // the gauntlet cuff
  add(new THREE.CylinderGeometry(0.048, 0.056, 0.09, 14), 0, -0.02, -0.12, Math.PI / 2, 0, 0);
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  return g;
}
let gloveGeo: THREE.BufferGeometry | null = null;

class Operator {
  readonly group = new THREE.Group();
  readonly hands: THREE.Mesh[] = [];
  readonly arms: THREE.Mesh[] = [];
  readonly rope: THREE.Mesh;
  readonly lift: THREE.Mesh;
  private body: THREE.Group;
  constructor(env: (m: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial) {
    gloveGeo ??= gloveGeometry();
    const leather = env(new THREE.MeshStandardMaterial({ color: OP.glove, roughness: 0.7, metalness: 0 }));
    const jacket = env(new THREE.MeshStandardMaterial({ color: OP.jacket, roughness: 0.92, metalness: 0 }));
    const cap = env(new THREE.MeshStandardMaterial({ color: OP.cap, roughness: 0.88, metalness: 0 }));
    const skin = env(new THREE.MeshStandardMaterial({ color: '#7E5A48', roughness: 0.65, metalness: 0 }));
    const hemp = env(new THREE.MeshStandardMaterial({ color: '#A08A62', roughness: 0.95, metalness: 0 }));
    for (let i = 0; i < 2; i++) {
      const h = new THREE.Mesh(gloveGeo, leather);
      this.hands.push(h);
      this.group.add(h);
      // upper arm and forearm as one bent sleeve (two segments)
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1, 12, 1, false), jacket);
      this.arms.push(arm);
      this.group.add(arm);
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 1, 12, 1, false), jacket);
      this.arms.push(fore);
      this.group.add(fore);
    }
    // the haul rope: from the pulley above the window down through his hands to the floor
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 8), hemp);
    this.group.add(this.rope);
    // the lifting rope from a plate's top to the pulley, while it's moving
    this.lift = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 8), hemp);
    this.group.add(this.lift);
    // the man: a torso with shoulders and a collar, a neck, a head under a flat cap
    this.body = new THREE.Group();
    const torso = new THREE.Mesh(new RoundedBoxGeometry(OP.shoulderW + 0.02, 0.62, 0.26, 4, 0.1), jacket);
    torso.position.set(0, OP.shoulderY - 0.28, 0);
    const belly = new THREE.Mesh(new RoundedBoxGeometry(OP.shoulderW - 0.04, 0.45, 0.28, 4, 0.12), jacket);
    belly.position.set(0, OP.shoulderY - 0.72, 0.01);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.03, 8, 16), jacket);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, OP.shoulderY + 0.03, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.12, 12), skin);
    neck.position.set(0, OP.shoulderY + 0.08, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), skin);
    head.scale.set(0.95, 1.12, 1.02);
    head.position.set(0, OP.shoulderY + 0.24, 0.01);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.118, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), cap);
    crown.scale.set(1, 0.55, 1.15);
    crown.position.set(0, OP.shoulderY + 0.31, -0.005);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.11, 0.014, 20, 1, false, -Math.PI / 2, Math.PI), cap);
    brim.position.set(0, OP.shoulderY + 0.305, 0.075);
    brim.rotation.x = 0.12;
    brim.scale.set(1, 1, 0.85);
    this.body.add(torso, belly, collar, neck, head, crown, brim);
    this.body.position.set(0, 0, OP.z);
    this.group.add(this.body);
  }
  /**
   * Pose at t. `haul` = the rope's travel (m, cumulative: hand-over-hand follows it), or null when idle (his hands
   * rest on the rope); `plateTop` = the moving plate's top centre (slot coords) when one is on the rope.
   */
  pose(t: number, haul: number | null, plateTop: THREE.Vector3 | null, seed: number, top: number) {
    const sway = 0.04 * Math.sin(t * 0.37 + seed);
    this.body.position.x = sway;
    this.body.rotation.y = 0.06 * Math.sin(t * 0.23 + seed * 2);
    // the haul rope: a straight vertical line in front of his chest
    const rx = OP.ropeX;
    const y0 = OP.shoulderY - 1.6;
    const y1 = top + 0.4;
    this.rope.position.set(rx, (y0 + y1) / 2, OP.ropeZ);
    this.rope.scale.set(1, y1 - y0, 1);
    // hand over hand: each hand travels with the rope for half a stroke, then reaches back for a new grip
    const stroke = 0.42;
    const ph = haul == null ? 0 : haul / stroke;
    for (let i = 0; i < 2; i++) {
      const k = ph + i * 0.5;
      const f = k - Math.floor(k);
      // gripping for f < 0.5 (moving with the rope), returning for f ≥ 0.5 (off the rope, a little forward)
      const grip = f < 0.5;
      const along = grip ? f * 2 : 1 - (f - 0.5) * 2;
      const hy = OP.shoulderY - 0.05 - 0.45 * along + (haul == null ? -0.12 - i * 0.16 : 0);
      const off = grip ? 0 : 0.06 * Math.sin((f - 0.5) * 2 * Math.PI);
      const hand = new THREE.Vector3(rx + off * 0.3, hy, OP.ropeZ + off);
      const h = this.hands[i];
      h.position.copy(hand);
      h.rotation.set(0, 0, i === 0 ? 0.25 : -0.15);
      // the arm: shoulder → elbow (out and down) → wrist (behind the glove)
      const sh = new THREE.Vector3(sway + (i === 0 ? -1 : 1) * OP.shoulderW * 0.45, OP.shoulderY - 0.06, OP.z);
      const wrist = hand.clone().add(new THREE.Vector3(0, -0.02, -0.11));
      const mid = sh.clone().lerp(wrist, 0.5);
      const elbow = mid.add(new THREE.Vector3((i === 0 ? -1 : 1) * 0.16, -0.12, -0.06));
      const seg = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) => {
        const d = b.clone().sub(a);
        m.position.copy(a).addScaledVector(d, 0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
        m.scale.set(1, d.length() + 0.04, 1);
      };
      seg(this.arms[i * 2], sh, elbow);
      seg(this.arms[i * 2 + 1], elbow, wrist);
    }
    this.lift.visible = !!plateTop;
    if (plateTop) {
      const a = plateTop.clone().add(new THREE.Vector3(0, 0.05, 0));
      const b = new THREE.Vector3(plateTop.x, Math.max(top + 0.4, a.y + 0.1), plateTop.z);
      this.lift.position.copy(a).lerp(b, 0.5);
      this.lift.scale.set(1, b.y - a.y, 1);
    }
  }
}

// ---------------------------------------------------------------- the hero
export interface BoardOpts {
  /** a stable id for kit/fit.ts QA reports, e.g. 'shut/pre1' */
  id: string;
  /** cin.envMap: keeps the scene's room environment from flattening the night (see docs/07-cinema.md) */
  env?: THREE.Texture;
  /** environment light strength (default 0.04) */
  envIntensity?: number;
  /** steel legs below the face (m; default 0) */
  legs?: number;
  /** work lamps' light (candela at full; default BOARD_LIGHT.lampPower: the pools down the face under A's floods, the board's only light with them off) */
  lampPower?: number;
}
export interface BoardLight {
  /** 0..1 the gooseneck floods over the top edge (default 1) */
  floods?: number;
  /** 0..1 each number window's work lamp [numL, numR] (default [1, 1]) */
  windows?: [number, number];
  /** 0..1 the clock's backlight (default 1) */
  clock?: number;
  /** 0..1 everything (multiplies all) */
  level?: number;
}

interface RowInstance {
  group: THREE.Group;
  meshes: THREE.Mesh[];
  art: RowArt;
}

export type SpinOpts = { turns?: number; h?: number; m?: number; dur?: number };

export class Scoreboard {
  readonly group = new THREE.Group();
  /** the board's own frame (place() moves this) */
  readonly body = new THREE.Group();
  private o: BoardOpts;
  private cues: Cue[] = [];
  private rows = new Map<string, RowInstance>();
  private plates = new Map<string, THREE.Mesh>();
  private slotGroups = new Map<SlotId, THREE.Group>();
  private spins: (SpinOpts & { t: number })[] = [];
  private hourHand!: THREE.Mesh;
  private minHand!: THREE.Mesh;
  private dialMat!: THREE.MeshStandardMaterial;
  private floods: THREE.SpotLight[] = [];
  private bulbs: THREE.Mesh[] = [];
  private bulbMat!: THREE.MeshStandardMaterial;
  private winLights: THREE.PointLight[] = [];
  private winGlow: THREE.MeshStandardMaterial[] = [];
  private operators = new Map<SlotId, Operator>();
  private built = false;

  constructor(o: BoardOpts) {
    this.o = o;
    this.group.add(this.body);
    this.place(BOARD_STANDIN);
  }

  async ready() {
    await boardFontsReady();
    if (!this.built) this.build();
  }

  /** put the board on a mount: A's boardFrame (origin at the face's bottom centre, +z toward the field) */
  place(frame: THREE.Matrix4 | THREE.Object3D | { position: THREE.Vector3Like; quaternion?: THREE.Quaternion; yaw?: number; scale?: number }) {
    const b = this.body;
    if (frame instanceof THREE.Matrix4) {
      frame.decompose(b.position, b.quaternion, b.scale);
    } else if (frame instanceof THREE.Object3D) {
      frame.updateWorldMatrix(true, false);
      frame.matrixWorld.decompose(b.position, b.quaternion, b.scale);
    } else {
      b.position.set(frame.position.x, frame.position.y, frame.position.z);
      if (frame.quaternion) b.quaternion.copy(frame.quaternion);
      else b.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), frame.yaw ?? 0);
      b.scale.setScalar(frame.scale ?? 1);
    }
    b.updateMatrixWorld(true);
  }

  // ---- the program
  set(slot: SlotId, text: string | null, o: CueOpts = {}) {
    this.cues.push({ slot, t: -1e9, text, how: 'set', ...o });
    return this;
  }
  drop(slot: SlotId, text: string, t: number, o: CueOpts = {}) {
    this.cues.push({ slot, t, text, how: BOARD.slots[slot].plate ? 'hang' : 'drop', ...o });
    return this;
  }
  slide(slot: SlotId, text: string, t: number, o: CueOpts = {}) {
    this.cues.push({ slot, t, text, how: BOARD.slots[slot].plate ? 'hang' : 'slide', ...o });
    return this;
  }
  hang(slot: SlotId, text: string, t: number, o: CueOpts = {}) {
    this.cues.push({ slot, t, text, how: BOARD.slots[slot].plate ? 'hang' : 'drop', ...o });
    return this;
  }
  clear(slot: SlotId, t: number, o: CueOpts = {}) {
    this.cues.push({ slot, t, text: null, how: BOARD.slots[slot].plate ? 'hang' : 'clear', ...o });
    return this;
  }
  /** hang `slot` (default numR) at every step of fn in [t0, t1]: its value at t0 is set, each change is hung on its step */
  count(fn: (t: number) => number, t0: number, t1: number, slot: SlotId = 'numR', o: CueOpts = {}) {
    const dt = 1 / 120;
    let prev = fn(t0);
    this.cues.push({ slot, t: -1e9, text: String(prev), how: 'set', ...o });
    for (let t = t0 + dt; t <= t1; t += dt) {
      const v = fn(t);
      if (v !== prev) {
        // refine the step to 1 ms
        let a = t - dt;
        let b = t;
        for (let k = 0; k < 8; k++) {
          const m = (a + b) / 2;
          if (fn(m) === prev) a = m;
          else b = m;
        }
        this.cues.push({ slot, t: b, text: String(v), how: 'hang', ...o });
        prev = v;
      }
    }
    return this;
  }
  /** the clock's hands spin and stop at t (turns: whole turns of the minute hand; h/m: where they stop) */
  clock(t: number, o: SpinOpts = {}) {
    this.spins.push({ t, ...o });
    this.spins.sort((a, b) => a.t - b.t);
    return this;
  }

  // ---- geometry
  private build() {
    this.built = true;
    const B = this.body;
    const env = this.o.env;
    const ei = this.o.envIntensity ?? 0.04;
    const NP = BOARD.nextPanel;
    const mainSpec: PanelSpec = {
      key: 'main',
      w: BOARD.w,
      h: BOARD.h,
      y0: 0,
      slots: (Object.entries(BOARD.slots) as [SlotId, SlotDef][]).filter(([id]) => id !== 'next'),
      seamsY: [3.35, 9.1],
      seed: 18.3,
      px: 4096,
    };
    const nextSpec: PanelSpec = { key: 'next', w: NP.w, h: NP.h, y0: NP.y0, slots: [['next', BOARD.slots.next]], seamsY: [], seed: 7.7, px: 2048 };
    const plain = paintPlain();
    const envd = <T extends THREE.MeshStandardMaterial>(m: T) => {
      if (env) {
        m.envMap = env;
        m.envMapIntensity = ei;
      }
      return boardLit(m);
    };
    /** a steel panel (face) with its slots cut through, painted (PanelSpec) */
    const panelMesh = (P: PanelSpec) => {
      const face = paintFace(P);
      for (const t of [face.color, face.data]) {
        t.repeat.set(1 / P.w, 1 / P.h);
        t.offset.set(0.5, -P.y0 / P.h);
      }
      const steel = envd(new THREE.MeshStandardMaterial({ map: face.color, roughnessMap: face.data, bumpMap: face.data, bumpScale: 1.2, roughness: 1, metalness: 0 }));
      const shape = new THREE.Shape();
      shape.moveTo(-P.w / 2, P.y0);
      shape.lineTo(P.w / 2, P.y0);
      shape.lineTo(P.w / 2, P.y0 + P.h);
      shape.lineTo(-P.w / 2, P.y0 + P.h);
      shape.closePath();
      for (const [, s] of P.slots) {
        const h = new THREE.Path();
        h.moveTo(s.x - s.w / 2, s.y - s.h / 2);
        h.lineTo(s.x - s.w / 2, s.y + s.h / 2);
        h.lineTo(s.x + s.w / 2, s.y + s.h / 2);
        h.lineTo(s.x + s.w / 2, s.y - s.h / 2);
        h.closePath();
        shape.holes.push(h);
      }
      const fg = new THREE.ExtrudeGeometry(shape, { depth: BOARD.faceT, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 1 });
      fg.translate(0, 0, -BOARD.faceT);
      return new THREE.Mesh(fg, steel);
    };
    const greenPlain = (col: string, rough = 0.62) => {
      const m = envd(new THREE.MeshStandardMaterial({ color: col, map: plain.color, roughnessMap: plain.data, roughness: rough / 0.6, metalness: 0 }));
      return m;
    };
    const bodyMat = greenPlain(SD.board);
    const darkMat = greenPlain(SD.boardShadow, 0.8);
    const channelMat = greenPlain('#16261d', 0.75);

    // the face: one plate with a hole per slot
    B.add(panelMesh(mainSpec));
    // the NEXT panel hung on two chains under the face's bottom frame: its own little face, body and frame
    {
      B.add(panelMesh(nextSpec));
      const back = new THREE.Mesh(new THREE.BoxGeometry(NP.w, NP.h, 0.5), bodyMat);
      back.position.set(0, NP.y0 + NP.h / 2, BOARD.backZ - 0.25);
      B.add(back);
      const ft = 0.16;
      for (const [x, y, w, h] of [
        [0, NP.y0 - ft / 2, NP.w + ft * 2, ft],
        [0, NP.y0 + NP.h + ft / 2, NP.w + ft * 2, ft],
        [-NP.w / 2 - ft / 2, NP.y0 + NP.h / 2, ft, NP.h],
        [NP.w / 2 + ft / 2, NP.y0 + NP.h / 2, ft, NP.h],
      ] as [number, number, number, number][]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.9), bodyMat);
        m.position.set(x, y, -0.4);
        B.add(m);
      }
      // the chains: oval links, alternately turned, from the face's bottom frame to the panel's top
      const linkG = new THREE.TorusGeometry(0.075, 0.018, 6, 12);
      linkG.scale(1, 1.6, 1);
      const chainMat = envd(new THREE.MeshStandardMaterial({ color: '#3b3a36', roughness: 0.55, metalness: 0.8 }));
      const top = -0.45;
      const bot = NP.y0 + NP.h + 0.16;
      const n = Math.max(2, Math.round((top - bot) / 0.2));
      const links = new THREE.InstancedMesh(linkG, chainMat, n * NP.chains.length);
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      let k = 0;
      for (const cx of NP.chains)
        for (let i = 0; i < n; i++) {
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i % 2 ? Math.PI / 2 : 0);
          m4.compose(new THREE.Vector3(cx, top - ((i + 0.5) * (top - bot)) / n, -0.3), q, new THREE.Vector3(1, 1, 1));
          links.setMatrixAt(k++, m4);
        }
      B.add(links);
    }

    // the body behind the face (the operator's room) and the recess floors
    // (the room is open behind the face: its back wall here, its sides are the frame below)
    const room = new THREE.Mesh(new THREE.BoxGeometry(BOARD.w + 0.4, BOARD.h + 0.4, 0.2), bodyMat);
    room.position.set(0, BOARD.h / 2, -BOARD.faceT - BOARD.roomD - 0.1);
    B.add(room);
    // the frame: a heavier rolled edge round the face, and the cornice
    const frameT = 0.45;
    const edges: [number, number, number, number][] = [
      [0, -frameT / 2, BOARD.w + frameT * 2, frameT],
      [0, BOARD.h + frameT / 2, BOARD.w + frameT * 2, frameT],
      [-BOARD.w / 2 - frameT / 2, BOARD.h / 2, frameT, BOARD.h],
      [BOARD.w / 2 + frameT / 2, BOARD.h / 2, frameT, BOARD.h],
    ];
    for (const [x, y, w, h] of edges) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, BOARD.roomD + 0.6), bodyMat);
      m.position.set(x, y, -BOARD.roomD / 2 + 0.05);
      B.add(m);
    }
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(BOARD.w + 1.6, 0.5, BOARD.roomD + 1.4), darkMat);
    cornice.position.set(0, BOARD.h + frameT + 0.25, -BOARD.roomD / 2 + 0.35);
    B.add(cornice);

    // each slot: a channel (floor, top and bottom rails) and its group of boards
    for (const [id, s] of Object.entries(BOARD.slots) as [SlotId, SlotDef][]) {
      const g = new THREE.Group();
      g.position.set(s.x, s.y, 0);
      B.add(g);
      this.slotGroups.set(id, g);
      if (s.plate) {
        // a lit window into the operator's room: warm back wall, two hooks
        const depth = 1.6;
        const glow = envd(new THREE.MeshStandardMaterial({ color: '#2a2016', emissive: new THREE.Color(SD.floodWarm), emissiveIntensity: 0.0, roughness: 0.9 }));
        this.winGlow.push(glow);
        const back = new THREE.Mesh(new THREE.PlaneGeometry(s.w + 0.6, s.h + 0.6), glow);
        back.position.set(0, 0, -BOARD.faceT - depth);
        g.add(back);
        for (const [w, h, x, y, ry, rx] of [
          [depth, s.h, -s.w / 2, 0, Math.PI / 2, 0],
          [depth, s.h, s.w / 2, 0, -Math.PI / 2, 0],
          [s.w, depth, 0, s.h / 2, 0, Math.PI / 2],
          [s.w, depth, 0, -s.h / 2, 0, -Math.PI / 2],
        ] as [number, number, number, number, number, number][]) {
          const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), channelMat);
          wall.position.set(x, y, -BOARD.faceT - depth / 2);
          wall.rotation.set(rx, ry, 0);
          g.add(wall);
        }
        // the hooks: two steel pegs at the window's top
        for (const hx of [-0.5, 0.5]) {
          const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 8), darkMat);
          hook.rotation.x = Math.PI / 2;
          hook.position.set(hx * PLATE.w * 0.56, s.h / 2 - 0.26, BOARD.boardZ + 0.05);
          g.add(hook);
        }
        // the operator's work lamp behind (a bulb in the room) and its light
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), (this.bulbMat ??= envd(new THREE.MeshStandardMaterial({ color: '#111', emissive: new THREE.Color(SD.floodWarm), emissiveIntensity: 0 }))));
        bulb.position.set(s.w * 0.3, s.h / 2 - 0.25, -BOARD.faceT - depth + 0.25);
        g.add(bulb);
        this.bulbs.push(bulb);
        const pl = new THREE.PointLight(SD.floodWarm, 0, 5, 2);
        pl.position.copy(bulb.position);
        g.add(pl);
        this.winLights.push(pl);
        // the operator behind the window
        const op = new Operator(envd);
        g.add(op.group);
        this.operators.set(id, op);
      } else {
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(s.w + 2.4, s.h + 0.3), channelMat);
        floor.position.set(0, 0, BOARD.backZ);
        g.add(floor);
        for (const sy of [-1, 1]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(s.w + 2.4, 0.06, 0.32), darkMat);
          rail.position.set(0, sy * (s.h / 2 + 0.02), BOARD.backZ + 0.18);
          g.add(rail);
        }
        // the lip's shadow on the boards: a soft dark band under the top edge (the face overhangs the channel)
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(s.w, Math.min(0.5, s.h * 0.3)), lipShadow());
        sh.position.set(0, s.h / 2 - Math.min(0.5, s.h * 0.3) / 2, -BOARD.faceT - 0.015);
        sh.renderOrder = 2;
        g.add(sh);
      }
    }

    // the clock on top: a drum on a short pedestal, an opal dial, black hands
    const C = BOARD.clock;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 1.6), bodyMat);
    ped.position.set(C.x, BOARD.h + frameT + 0.5 + 1.1, -0.9);
    B.add(ped);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(C.r + 0.35, C.r + 0.35, 1.1, 64), bodyMat);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(C.x, C.y, -0.55);
    B.add(drum);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(C.r + 0.12, 0.16, 12, 96), darkMat);
    bezel.position.set(C.x, C.y, C.z);
    B.add(bezel);
    this.dialMat = envd(new THREE.MeshStandardMaterial({ map: dialTexture(), emissiveMap: dialTexture(), emissive: new THREE.Color('#FFE6B8'), emissiveIntensity: 0.1, roughness: 0.6, metalness: 0, color: '#d8d2c2' }));
    const dial = new THREE.Mesh(new THREE.CircleGeometry(C.r, 96), this.dialMat);
    dial.position.set(C.x, C.y, C.z - 0.03);
    B.add(dial);
    const handMat = envd(new THREE.MeshStandardMaterial({ color: '#0d0e10', roughness: 0.45, metalness: 0.3 }));
    const handShape = (len: number, wid: number, tail: number) => {
      const s = new THREE.Shape();
      s.moveTo(-wid * 0.5, -tail);
      s.lineTo(wid * 0.5, -tail);
      s.lineTo(wid * 0.42, len * 0.82);
      s.lineTo(wid * 1.1, len * 0.84);
      s.lineTo(0, len);
      s.lineTo(-wid * 1.1, len * 0.84);
      s.lineTo(-wid * 0.42, len * 0.82);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
      return g;
    };
    this.hourHand = new THREE.Mesh(handShape(C.r * 0.55, 0.2, 0.45), handMat);
    this.minHand = new THREE.Mesh(handShape(C.r * 0.85, 0.13, 0.6), handMat);
    this.hourHand.position.set(C.x, C.y, C.z + 0.02);
    this.minHand.position.set(C.x, C.y, C.z + 0.09);
    B.add(this.hourHand, this.minHand);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 24), handMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(C.x, C.y, C.z + 0.15);
    B.add(cap);

    // the gooseneck work lamps over the top edge, each throwing its pool down the face
    const lampXs = [-11.25, -3.75, 3.75, 11.25];
    const shadeMat = darkMat;
    const bulbFace = envd(new THREE.MeshStandardMaterial({ color: '#222', emissive: new THREE.Color(SD.floodWarm), emissiveIntensity: 0 }));
    this.bulbs.push(...[]);
    const power = this.o.lampPower ?? BOARD_LIGHT.lampPower;
    for (const x of lampXs) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, BOARD.h + frameT + 0.4, -0.6),
        new THREE.Vector3(x, BOARD.h + 1.6, 0.6),
        new THREE.Vector3(x, BOARD.h + 1.55, 1.7),
        new THREE.Vector3(x, BOARD.h + 1.15, 2.2),
      ]);
      const arm = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.07, 8, false), darkMat);
      B.add(arm);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.6, 24, 1, true), shadeMat);
      shade.position.set(x, BOARD.h + 0.95, 2.25);
      shade.rotation.x = -0.55;
      shade.material.side = THREE.DoubleSide;
      B.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), bulbFace);
      bulb.position.set(x, BOARD.h + 0.72, 2.12);
      B.add(bulb);
      const sp = new THREE.SpotLight(SD.floodWarm, power, 0, BOARD_LIGHT.lampAngle, BOARD_LIGHT.lampPenumbra, 2);
      sp.position.set(x, BOARD.h + 0.7, 2.3);
      sp.target.position.set(x, BOARD_LIGHT.aimY, 0);
      B.add(sp, sp.target);
      this.floods.push(sp);
    }
    this.lampBulbMat = bulbFace;

    // legs (optional)
    const legs = this.o.legs ?? 0;
    if (legs > 0) {
      for (const x of [-9, 9]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.2, legs, 1.6), bodyMat);
        leg.position.set(x, -legs / 2 - frameT, -BOARD.roomD / 2);
        B.add(leg);
      }
    }
  }
  private lampBulbMat!: THREE.MeshStandardMaterial;

  // ---- per-text instances (built lazily, kept)
  private row(slot: SlotId, cue: Cue): RowInstance {
    const s = BOARD.slots[slot];
    const lines = Math.min(s.lines, cue.lines ?? s.lines);
    const key = `${slot}|${cue.text}|${cue.ink ?? 'black'}|${cue.tone ?? 'white'}|${lines}`;
    let r = this.rows.get(key);
    if (r) return r;
    const art = rowArt(slot, cue.text ?? '', cue.ink ?? 'black', cue.tone ?? 'white', lines, this.o.id);
    if (this.o.env) {
      art.material.envMap = this.o.env;
      art.material.envMapIntensity = this.o.envIntensity ?? 0.04;
    }
    const group = new THREE.Group();
    const meshes = art.boards.map((b) => {
      // pivot at the board's foot (it tips up into the slot about its bottom edge)
      const geo = boardGeometry(b.w, b.h, 0.06, b.u0, b.u1, b.v0, b.v1);
      geo.translate(0, b.h / 2, 0);
      const m = new THREE.Mesh(geo, art.material);
      m.position.set(b.x, b.y - b.h / 2, BOARD.boardZ);
      group.add(m);
      return m;
    });
    group.visible = false;
    this.slotGroups.get(slot)!.add(group);
    r = { group, meshes, art };
    this.rows.set(key, r);
    return r;
  }
  private plate(slot: SlotId, cue: Cue): THREE.Mesh {
    const key = `${slot}|${cue.text}|${cue.ink ?? 'black'}`;
    let p = this.plates.get(key);
    if (p) return p;
    const mat = plateMaterial(cue.text ?? '', cue.ink ?? 'black', this.o.id, slot);
    if (this.o.env) {
      mat.envMap = this.o.env;
      mat.envMapIntensity = this.o.envIntensity ?? 0.04;
    }
    const geo = boardGeometry(PLATE.w, PLATE.h, PLATE.t, 0, 1, 0, 1);
    geo.translate(0, -PLATE.h / 2, 0); // pivot at the top edge (it hangs from its hooks)
    p = new THREE.Mesh(geo, mat);
    p.visible = false;
    this.slotGroups.get(slot)!.add(p);
    this.plates.set(key, p);
    return p;
  }

  // ---- posing
  update(t: number, light: BoardLight = {}) {
    if (!this.built) return;
    const lvl = light.level ?? 1;
    const fl = (light.floods ?? 1) * lvl;
    const power = this.o.lampPower ?? BOARD_LIGHT.lampPower;
    for (const sp of this.floods) sp.intensity = power * fl;
    this.lampBulbMat.emissiveIntensity = 6 * fl;
    const win = light.windows ?? [1, 1];
    this.winLights.forEach((pl, i) => (pl.intensity = 18 * win[i] * lvl));
    this.winGlow.forEach((m, i) => (m.emissiveIntensity = 0.22 * win[i] * lvl));
    if (this.bulbMat) this.bulbMat.emissiveIntensity = 5 * Math.max(win[0], win[1]) * lvl;
    this.dialMat.emissiveIntensity = 0.1 * (light.clock ?? 1) * lvl;

    for (const r of this.rows.values()) r.group.visible = false;
    for (const p of this.plates.values()) p.visible = false;
    for (const id of Object.keys(BOARD.slots) as SlotId[]) {
      const list = this.cues.filter((c) => c.slot === id).sort((a, b) => a.t - b.t);
      if (!list.length) continue;
      if (BOARD.slots[id].plate) this.posePlate(id, list, t);
      else this.poseRow(id, list, t);
    }
    this.poseClock(t);
  }

  private moveStart(c: Cue, s: SlotDef): number {
    if (c.how === 'slide') return c.t - (c.dur ?? SLIDE_BASE + SLIDE_PER_M * s.w);
    if (c.how === 'drop') {
      const n = this.wordCount(c);
      return c.t - (c.dur ?? TIP_DUR) - (n - 1) * (c.stagger ?? STAGGER);
    }
    if (c.how === 'clear') return c.t - (c.dur ?? TIP_DUR) - TIP_OUT_LEAD;
    return c.t;
  }
  private wordCount(c: Cue) {
    return Math.max(1, splitWords(c.text ?? '').length);
  }

  private poseRow(id: SlotId, list: Cue[], t: number) {
    const s = BOARD.slots[id];
    // the cue in play: the last whose move has started
    let k = -1;
    for (let i = 0; i < list.length; i++) if (t >= this.moveStart(list[i], s)) k = i;
    if (k < 0) return;
    const cur = list[k];
    const prev = k > 0 ? list[k - 1] : null;
    const start = this.moveStart(cur, s);
    const show = (c: Cue | null) => (c && c.text ? this.row(id, c) : null);
    const inst = show(cur);
    const old = show(prev);
    if (cur.how === 'set') {
      if (inst) this.restRow(inst);
      return;
    }
    if (cur.how === 'slide') {
      const u = seg(t, start, cur.t);
      const dir = cur.from === 'left' ? -1 : 1;
      const span = s.w + 1.2;
      // ease-out with a short clunk at the end
      const p = 1 - Math.pow(1 - u, 3);
      const clunk = t > cur.t ? -0.05 * dir * Math.sin(Math.PI * seg(t, cur.t, cur.t + 0.16)) : 0;
      const xNew = dir * span * (1 - p) + clunk;
      if (inst) this.slideRow(inst, xNew, s);
      if (old && u < 1) this.slideRow(old, xNew - dir * span, s);
      return;
    }
    // drop or clear: the old row tips back out (all its boards together), then the new words tip in
    const n = inst ? inst.meshes.length : 0;
    const stg = cur.stagger ?? STAGGER;
    const dur = cur.dur ?? TIP_DUR;
    const inStart = cur.how === 'clear' ? cur.t : cur.t - dur - (n - 1) * stg;
    const outStart = inStart - dur * 0.7 - TIP_OUT_LEAD;
    if (old && t < inStart + 0.05) {
      const u = seg(t, outStart, outStart + dur * 0.7);
      if (u < 1) {
        old.group.visible = true;
        old.meshes.forEach((m, i) => {
          const b = old.art.boards[i];
          const a = -1.5 * (u * u);
          m.rotation.set(a, 0, 0);
          m.position.set(b.x, b.y - b.h / 2 - 0.25 * u * u, BOARD.boardZ - 0.1 * u);
        });
      }
    }
    if (!inst || cur.how === 'clear') return;
    inst.group.visible = true;
    inst.meshes.forEach((m, i) => {
      const b = inst.art.boards[i];
      const t0 = inStart + i * stg;
      const u = seg(t, t0, t0 + dur);
      // tipping up from lying back in the room, accelerating, then a clunk against the stops
      const a = u < 1 ? -1.5 * Math.pow(1 - u, 2) * (1 - u * 0.2) : 0;
      const after = t - (t0 + dur);
      const bounce = after > 0 ? -0.06 * Math.exp(-after / 0.06) * Math.sin(after * 60) : 0;
      m.visible = t >= t0;
      m.rotation.set(a + bounce, 0, 0);
      m.position.set(b.x, b.y - b.h / 2, BOARD.boardZ - 0.12 * (1 - smooth(u)));
    });
  }
  private restRow(inst: RowInstance) {
    inst.group.visible = true;
    inst.meshes.forEach((m, i) => {
      const b = inst.art.boards[i];
      m.visible = true;
      m.rotation.set(0, 0, 0);
      m.position.set(b.x, b.y - b.h / 2, BOARD.boardZ);
    });
  }
  private slideRow(inst: RowInstance, dx: number, s: SlotDef) {
    inst.group.visible = true;
    const lim = s.w / 2 + (s === BOARD.slots.next ? 0.55 : 1.0); // the channel runs on behind the face this far each side; past it a board is gone
    inst.meshes.forEach((m, i) => {
      const b = inst.art.boards[i];
      const x = b.x + dx;
      m.visible = Math.abs(x) - b.w / 2 < lim;
      m.rotation.set(0, 0, 0);
      m.position.set(x, b.y - b.h / 2, BOARD.boardZ);
    });
  }

  private posePlate(id: SlotId, list: Cue[], t: number) {
    const s = BOARD.slots[id];
    const hookY = s.h / 2 - 0.12;
    const z = BOARD.boardZ + 0.04;
    const lead = HANG_LIFT + 0.12 + HANG_DOWN;
    let k = -1;
    const liftAt = (c: Cue) => Math.min(c.lift ?? c.t - lead, c.t - HANG_DOWN - 0.1);
    for (let i = 0; i < list.length; i++) if (t >= (list[i].how === 'set' ? -1e9 : liftAt(list[i]))) k = i;
    if (k < 0) return;
    const cur = list[k];
    const prev = k > 0 ? list[k - 1] : null;
    const sw = (p: THREE.Mesh, since: number, crooked: number) => {
      const a = since > 0 ? SWING.amp * Math.exp(-since / SWING.tau) * Math.sin((since / SWING.period) * Math.PI * 2) : 0;
      const tw = since > 0 ? SWING.twist * Math.exp(-since / (SWING.tau * 1.4)) * Math.sin((since / (SWING.period * 1.3)) * Math.PI * 2 + 1.1) : 0;
      p.rotation.set(-Math.abs(a) * 0.4 + a, 0, -crooked + tw);
    };
    const op = this.operators.get(id);
    // the rope's travel this change (cumulative: his hands go hand over hand with it), the moving plate's top
    let haul: number | null = null;
    let top: THREE.Vector3 | null = null;
    const done = () => op?.pose(t, haul, top, id === 'numL' ? 1.3 : 4.1, s.h / 2);
    const topOf = (p: THREE.Mesh) => new THREE.Vector3(p.position.x, p.position.y, p.position.z);
    if (cur.how === 'set') {
      if (!cur.text) return done();
      const p = this.plate(id, cur);
      p.visible = true;
      p.position.set(0, hookY, z);
      sw(p, 0, cur.crooked ?? 0);
      return done();
    }
    const tl = liftAt(cur); // lift starts
    let up = 0;
    // the old plate: hauled up off its hooks, back into the room (behind the other slots' channel floors), then up
    // out of sight on the rope
    if (prev && prev.text && t < Math.max(cur.t - HANG_DOWN + 0.05, tl + HANG_LIFT + 0.32)) {
      const p = this.plate(id, prev);
      p.visible = true;
      const u1 = smooth(seg(t, tl, tl + HANG_LIFT));
      const u2 = seg(t, tl + HANG_LIFT, tl + HANG_LIFT + 0.3);
      up = 0.3 * u1 + 4.5 * u2 * u2;
      p.position.set(0, hookY + up, z - (z - ROOM_Z) * u1);
      p.rotation.set(0.05 * u1, 0, -(prev.crooked ?? 0) * (1 - u1));
      if (t >= tl - 0.25) top = topOf(p);
    }
    if (t >= tl - 0.25 && t < cur.t + 0.35) haul = prev && prev.text ? 0.3 * smooth(seg(t, tl, tl + HANG_LIFT)) + 4.5 * seg(t, tl + HANG_LIFT, tl + HANG_LIFT + 0.3) ** 2 : 0;
    if (!cur.text) return done();
    const p = this.plate(id, cur);
    const d0 = cur.t - HANG_DOWN;
    if (t < d0) return done();
    p.visible = true;
    // let down from above (hidden behind the face) in the room, forward to the hooks, the last 0.3 m a drop onto them
    const u = seg(t, d0, cur.t);
    const y = u < 0.75 ? hookY + 0.3 + 4.5 * Math.pow(1 - u / 0.75, 2) : hookY + 0.3 * (1 - Math.pow((u - 0.75) / 0.25, 2));
    const zz = ROOM_Z + (z - ROOM_Z) * smooth(seg(u, 0.5, 0.78));
    p.position.set(0, y, zz);
    if (haul != null) haul += hookY + 4.8 - y;
    if (t < cur.t + 0.12) top = topOf(p);
    sw(p, t - cur.t, (cur.crooked ?? 0) * smooth(seg(t, cur.t, cur.t + 0.4)));
    void up;
    done();
  }

  private poseClock(t: number) {
    // rest: ten past ten (a clock's display time); each spin adds whole turns and lands on its h/m
    let minutes = 10 * 60 + 8.5;
    for (const s of this.spins) {
      const dur = s.dur ?? SPIN_DUR;
      const target = s.h != null || s.m != null ? (s.h ?? 0) * 60 + (s.m ?? 0) : minutes;
      let delta = ((target - minutes) % 720 + 720) % 720;
      delta += 60 * (s.turns ?? 2);
      if (t < s.t - dur) break;
      const u = seg(t, s.t - dur, s.t);
      // wound fast, slowing into the stop, a small overshoot and settle
      const p = 1 - Math.pow(1 - u, 3);
      const after = t - s.t;
      const settle = after > 0 ? 1.4 * Math.exp(-after / 0.12) * Math.sin(after * 40) : 0;
      minutes = minutes + delta * p + settle;
    }
    const mAng = -(minutes / 60) * Math.PI * 2;
    const hAng = -(minutes / 720) * Math.PI * 2;
    this.minHand.rotation.set(0, 0, mAng);
    this.hourHand.rotation.set(0, 0, hAng);
  }

  // ---- helpers for cameras
  /** board-local point → world */
  world(x: number, y: number, z = 0) {
    this.body.updateMatrixWorld(true);
    return this.body.localToWorld(new THREE.Vector3(x, y, z));
  }
  /** a slot's centre on the face (world) */
  slotWorld(slot: SlotId) {
    const s = BOARD.slots[slot];
    return this.world(s.x, s.y, 0);
  }
  /**
   * A camera that frames part of the board square-on from the field side: 'face' (the whole board and its
   * clock), 'clock', or a slot. fov in degrees; the distance makes the subject fill ~80% of the frame.
   */
  view(name: 'face' | 'clock' | SlotId, portrait = false, fov = 30) {
    let cx = 0;
    let cy = BOARD.h / 2 + 2;
    let w = BOARD.w + 2;
    let h = BOARD.h + 8;
    if (name === 'clock') {
      cx = BOARD.clock.x;
      cy = BOARD.clock.y;
      w = h = BOARD.clock.r * 2.6;
    } else if (name !== 'face') {
      const s = BOARD.slots[name];
      cx = s.x;
      cy = s.y;
      w = s.w + 1.5;
      h = s.h + 1.5;
    }
    const aspect = portrait ? 9 / 16 : 16 / 9;
    const vf = (fov * Math.PI) / 180;
    const dH = h / 2 / Math.tan(vf / 2);
    const dW = w / 2 / (Math.tan(vf / 2) * aspect);
    const d = Math.max(dH, dW) / 0.85;
    return { pos: this.world(cx, cy, d), target: this.world(cx, cy, 0), fov };
  }
}

let lipCache: THREE.MeshBasicMaterial | null = null;
function lipShadow() {
  if (lipCache) return lipCache;
  const c = canvas(4, 128);
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(0,0,0,0.75)');
  g.addColorStop(0.4, 'rgba(0,0,0,0.3)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 128);
  lipCache = new THREE.MeshBasicMaterial({ map: tex(c, false), transparent: true, depthWrite: false, color: 0x000000 });
  lipCache.map!.colorSpace = THREE.NoColorSpace;
  return lipCache;
}

/** clamp helper for callers composing lamp levels */
export const lampLevel = (t: number, on: number, off = Infinity, rise = 0.08) => clamp01((t - on) / rise) * (t < off ? 1 : 0);
