import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { CodexCard, CODEX, cr, rrect, circle, ellipse, type Pen, type P2 } from '../../../heroes/ps-codex.ts';
import { SegBuilder, LatticeLines } from '../../../heroes/ps-lattice.ts';
import { PS } from '../palette.ts';
import { PRE } from '../copy.ts';

/**
 * THE LOOKOUT'S CODEX STRIP (builder B, pre): a long screenfold of amate
 * unfolded on the sand, from beside the fire out past the edge of the light,
 * painted in builder A's codex idiom (heroes/ps-codex.ts: bold even contours,
 * flat mineral colour) so it is her own hand:
 *
 *   row 1   [canoe]  →  [SHIP]                (what she has seen: boats got bigger)
 *   row 2   [bow]  ═══════════════════════▶   (so weapons got bigger too… into the dark)
 *                                       [ ? ]  an empty picture frame standing in the dark
 *
 * The bow's arrow runs the length of the strip and off its end into the dark
 * beyond the lit circle, where an empty codex picture frame stands with a big
 * "?" in it. On "picture" its border is ruled in LATTICE light (the other
 * drawing system, from outside the circle): the only ruled lines near her page.
 *
 * Strip space: centimetres, x along the strip (-330 … 330), y across (-60 … 60; +y is the far
 * edge). The contours draw on stroke by stroke (ink layers); each glyph's flat colour floods in
 * when its contour is complete (a fill card under the ink, shown at the end of its layer).
 *   layer 0 canoe + CANOE · 1 arrow + ship + SHIP · 2 bow + BOW · 3 the long arrow
 */

export const STRIP = {
  x0: -330,
  x1: 330,
  y0: -60,
  y1: 60,
  row1: 27,
  row2: -21,
  folds: [-220, -110, 0, 110, 220],
  /** the long arrow (cm): from the bow to the strip's end */
  arrow2: { x0: -236, x1: 326 },
  /** the standing frame (cm, its own drawing space): width, height */
  frame: { w: 96, h: 112 },
};

const W = 2.2; // main contour (cm)
const W2 = 1.2; // detail
const LABEL = 13; // label size (cm)
const FONT = '600 {S}px "Fraunces"';

type Pts = P2[];
const off = (pts: Pts, dx: number, dy: number, s = 1) => pts.map(([x, y]) => [dx + x * s, dy + y * s] as P2);

/** a straight ink line broken into short strokes, so it draws on progressively along its length */
function runLine(pen: Pen, a: P2, b: P2, step: number, w: number) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(len / step));
  for (let i = 0; i < n; i++) {
    const u0 = i / n;
    const u1 = (i + 1) / n;
    pen.ink([[a[0] + (b[0] - a[0]) * u0, a[1] + (b[1] - a[1]) * u0], [a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1]], w);
  }
}
/** a codex arrow head (a solid ink chevron) pointing +x at tip */
function head(pen: Pen, tip: P2, s: number) {
  pen.blot([tip, [tip[0] - s, tip[1] + s * 0.62], [tip[0] - s * 0.72, tip[1]], [tip[0] - s, tip[1] - s * 0.62]]);
}

// ---------------------------------------------------------------- the glyphs (shapes in local cm, centred)
const CANOE = {
  hull: cr([[-34, 1], [-28, -6], [-14, -9], [14, -9], [28, -6], [34, 1], [30, 4], [-30, 4]]),
  band: cr([[-30, 0.5], [30, 0.5], [31, 3.4], [-31, 3.4]]),
  paddlers: [-17, -6, 5, 16],
};
const SHIP = {
  hull: cr([[-56, -4], [-52, -14], [-36, -18], [38, -18], [52, -11], [60, -1], [48, 0], [-48, 0]]),
  stern: rrect(-56, -1, -34, 12, 1.5, 3),
  fore: rrect(36, -1, 54, 7, 1.5, 3),
  masts: [
    [-22, 22],
    [4, 26],
    [28, 20],
  ] as [number, number][],
};
const sail = (x: number, h: number) => {
  const s = h * 0.4;
  return cr([[x - s, h - 2], [x + s, h - 2], [x + s + 2.4, h * 0.46], [x + s, 3], [x - s, 3], [x - s + 2.4, h * 0.46]]);
};
const paddlerBody = (x: number): Pts => [[x - 2.6, 7.6], [x + 2.6, 7.6], [x + 3, 4], [x - 3, 4]];

function inkCanoe(pen: Pen, cx: number, cy: number) {
  pen.ink(off(CANOE.hull, cx, cy), W, true);
  pen.ink(off(CANOE.band, cx, cy), W2, true);
  for (const x of CANOE.paddlers) {
    pen.ink(circle(cx + x, cy + 11, 3.2, 20), W2, true);
    pen.ink(off(paddlerBody(x), cx, cy), W2, true);
    pen.ink(off([[x + 5, 10], [x - 3, -10]], cx, cy), W2);
  }
}
function fillCanoe(pen: Pen, cx: number, cy: number) {
  pen.fill(off(CANOE.hull, cx, cy), CODEX.wood);
  pen.fill(off(CANOE.band, cx, cy), CODEX.red);
  CANOE.paddlers.forEach((x, i) => {
    pen.fill(circle(cx + x, cy + 11, 3.2, 20), CODEX.skin);
    pen.fill(off(paddlerBody(x), cx, cy), [CODEX.white, CODEX.yellow, CODEX.red, CODEX.white][i]);
  });
}
function inkShip(pen: Pen, cx: number, cy: number) {
  pen.ink(off(SHIP.hull, cx, cy), W, true);
  pen.ink(off([[-50, -9], [54, -9]], cx, cy), W2);
  pen.ink(off(SHIP.stern, cx, cy), W, true);
  pen.ink(off(SHIP.fore, cx, cy), W, true);
  for (let i = 0; i < 5; i++) pen.ink(circle(cx - 22 + i * 12, cy - 13.5, 1.8, 14), W2, true);
  for (const [x, h] of SHIP.masts) {
    pen.ink(off([[x, 0], [x, h]], cx, cy), W);
    pen.ink(off(sail(x, h), cx, cy), W2, true);
  }
  pen.ink(off([[4, 26], [13, 24], [4, 22]], cx, cy), W2, true);
}
function fillShip(pen: Pen, cx: number, cy: number) {
  pen.fill(off(SHIP.hull, cx, cy), CODEX.woodDeep);
  pen.fill(off(SHIP.stern, cx, cy), CODEX.wood);
  pen.fill(off(SHIP.fore, cx, cy), CODEX.wood);
  for (const [x, h] of SHIP.masts) pen.fill(off(sail(x, h), cx, cy), CODEX.white);
  pen.fill(off([[4, 26], [13, 24], [4, 22]], cx, cy), CODEX.red);
}
const BOW = cr(
  [
    [-5, -18],
    [5, -10],
    [8, 0],
    [5, 10],
    [-5, 18],
    [-3, 18.6],
    [8, 10.4],
    [11, 0],
    [8, -10.4],
    [-3, -18.6],
  ],
  true,
  4,
);
function inkBow(pen: Pen, cx: number, cy: number) {
  pen.ink(off(BOW, cx, cy), W, true);
  pen.ink(off([[-4.4, -18], [-4.4, 18]], cx, cy), W2);
  // its arrow, nocked: shaft, fletching, head
  pen.ink(off([[-16, 0], [20, 0]], cx, cy), W2);
  head(pen, [cx + 24, cy], 6);
  for (const k of [0, 3.2]) {
    pen.ink(off([[-16 + k, 0], [-20 + k, 3.4]], cx, cy), W2 * 0.8);
    pen.ink(off([[-16 + k, 0], [-20 + k, -3.4]], cx, cy), W2 * 0.8);
  }
}
function fillBow(pen: Pen, cx: number, cy: number) {
  pen.fill(off(BOW, cx, cy), CODEX.wood);
  pen.fill(off([[-16, 0], [-21, 3.6], [-17, 0], [-21, -3.6]], cx, cy), CODEX.red);
}

export const GLYPH = {
  canoe: [-282, STRIP.row1 + 2] as P2,
  ship: [-96, STRIP.row1] as P2,
  bow: [-288, STRIP.row2 + 1] as P2,
};

/** the strip, its colour fills, the standing empty frame, and the lattice rule round the frame */
export class CodexStrip {
  readonly card: CodexCard;
  readonly fills: CodexCard[];
  readonly frame: CodexCard;
  rule: LatticeLines;
  readonly light: THREE.PointLight;
  private cin: Cinema;

  constructor(cin: Cinema) {
    this.cin = cin;
    const S = STRIP;
    const words = PRE.diagram;
    const box: [number, number, number, number] = [S.x0, S.y0, S.x1, S.y1];
    this.card = new CodexCard(cin, {
      box,
      anchor: [0, 0],
      res: 2.2,
      seed: 91,
      thick: 0.15,
      blank: CODEX.amateLight,
      paint(pen) {
        const top: P2[] = [];
        const bot: P2[] = [];
        for (let x = S.x0; x <= S.x1 + 1e-6; x += 30) {
          top.push([x, S.y1 - 1.2 + 1.0 * Math.sin(x * 0.07)]);
          bot.push([x, S.y0 + 1.2 + 1.0 * Math.sin(x * 0.05 + 1)]);
        }
        pen.fill([...bot, ...top.reverse()], CODEX.amateLight);
        pen.fill(rrect(S.x0 + 4, S.y1 - 5, S.x1 - 4, S.y1 - 2.8, 0.5, 2), CODEX.red);
        pen.fill(rrect(S.x0 + 4, S.y0 + 2.8, S.x1 - 4, S.y0 + 5, 0.5, 2), CODEX.red);
        for (const x of S.folds) pen.ink([[x, S.y0 + 2], [x, S.y1 - 2]], 0.35);
      },
      layers: [
        (pen) => {
          inkCanoe(pen, ...GLYPH.canoe);
          pen.text(words.canoe, GLYPH.canoe[0], GLYPH.canoe[1] - 25, LABEL, { font: FONT });
        },
        (pen) => {
          runLine(pen, [-232, S.row1], [-170, S.row1], 6, W);
          head(pen, [-160, S.row1], 9);
          inkShip(pen, ...GLYPH.ship);
          pen.text(words.ship, GLYPH.ship[0], GLYPH.ship[1] - 34, LABEL, { font: FONT });
        },
        (pen) => {
          inkBow(pen, ...GLYPH.bow);
          pen.text(words.bow, GLYPH.bow[0], GLYPH.bow[1] - 35, LABEL, { font: FONT });
        },
        (pen) => {
          // a bold codex arrow: a doubled shaft that runs the whole strip, off its end into the dark
          runLine(pen, [S.arrow2.x0, S.row2 + 1.6], [S.arrow2.x1 - 12, S.row2 + 1.6], 8, W);
          runLine(pen, [S.arrow2.x0, S.row2 - 1.6], [S.arrow2.x1 - 12, S.row2 - 1.6], 8, W);
          head(pen, [S.arrow2.x1, S.row2], 14);
        },
      ],
    });
    // the colour fills (paint only), one card per glyph, between the strip and its ink
    const fillCard = (seed: number, paint: (p: Pen) => void) => {
      const c = new CodexCard(cin, { box, anchor: [0, 0], res: 2.2, seed, thick: 0.02, shadows: false, paint });
      c.root.position.z = 0.0006;
      this.card.piece.parts.card.add(c.root);
      return c;
    };
    this.fills = [fillCard(92, (p) => fillCanoe(p, ...GLYPH.canoe)), fillCard(93, (p) => fillShip(p, ...GLYPH.ship)), fillCard(94, (p) => fillBow(p, ...GLYPH.bow))];
    // the empty picture frame that stands in the dark at the arrow's end, with a big "?"
    const F = S.frame;
    this.frame = new CodexCard(cin, {
      box: [-F.w / 2, 0, F.w / 2, F.h],
      anchor: [0, 0],
      res: 6,
      seed: 95,
      thick: 0.4,
      blank: CODEX.amateLight,
      paint(pen) {
        pen.fill(rrect(-F.w / 2, 0, F.w / 2, F.h, 2, 3), CODEX.red);
        pen.fill(rrect(-F.w / 2 + 8, 8, F.w / 2 - 8, F.h - 8, 1, 3), CODEX.amateLight);
        pen.ink(rrect(-F.w / 2, 0, F.w / 2, F.h, 2, 3), W, true);
        pen.ink(rrect(-F.w / 2 + 8, 8, F.w / 2 - 8, F.h - 8, 1, 3), W2, true);
        for (const [x, y] of [
          [-F.w / 2 + 4, 4],
          [F.w / 2 - 4, 4],
          [-F.w / 2 + 4, F.h - 4],
          [F.w / 2 - 4, F.h - 4],
        ] as P2[])
          pen.fill(ellipse(x, y, 2, 2), CODEX.amateLight, W2 * 0.7);
      },
      layers: [(pen) => pen.text(words.unknown, 0, F.h * 0.27, F.h * 0.62, { font: FONT })],
    });
    this.rule = new LatticeLines(cin, new SegBuilder(), { width: 1.4 });
    this.light = new THREE.PointLight(new THREE.Color(PS.lattice), 0, 5, 2);
  }

  /** lay the strip on the sand, centred on `pos`; stand the frame at `framePos` turned by `frameYaw` */
  place(pos: THREE.Vector3, framePos: THREE.Vector3, frameYaw: number) {
    this.card.set({ pos, yaw: 0, tilt: -Math.PI / 2, draw: 1 });
    this.frame.set({ pos: framePos, yaw: frameYaw, tilt: -0.08, draw: 1 });
    this.card.root.updateMatrixWorld(true);
    this.frame.root.updateMatrixWorld(true);
  }

  /** a strip point (cm) in world space */
  at(x: number, y: number, lift = 0) {
    const p = this.card.world(x, y);
    p.y += lift;
    return p;
  }

  /** build the lattice rule round the standing frame (world space; call after place()) */
  ruleOnFrame(group: THREE.Group) {
    const F = STRIP.frame;
    const b = new SegBuilder();
    const nrm = new THREE.Vector3(0, 0, 1).applyQuaternion(this.frame.root.getWorldQuaternion(new THREE.Quaternion()));
    const P = (x: number, y: number) => this.frame.world(x, y).addScaledVector(nrm, 0.012);
    const A = P(-F.w / 2 - 1, -1);
    const B = P(F.w / 2 + 1, -1);
    const C = P(F.w / 2 + 1, F.h + 1);
    const D = P(-F.w / 2 - 1, F.h + 1);
    b.window(0, 0, 0.55).window(1, 0.35, 0.85).window(2, 0.6, 1);
    b.line(D, C, { kind: 0, key: 0, bright: 1.2 });
    b.line(C, B, { kind: 0, key: 1, bright: 1.2 });
    b.line(B, A, { kind: 0, key: 2, bright: 1.2 });
    b.line(A, D, { kind: 0, key: 3, bright: 1.2 });
    const ex = C.clone().sub(D).normalize();
    const ey = D.clone().sub(A).normalize();
    // construction rays out past the corners into the dark, and ticks along the top and bottom
    for (const [p, d] of [
      [C, ex],
      [B, ex],
      [D, ey],
      [C, ey],
      [D, ex.clone().negate()],
      [A, ex.clone().negate()],
    ] as const)
      b.line(p, p.clone().addScaledVector(d, 0.9), { kind: 1, key: 2, bright: 0.5 });
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const p = D.clone().lerp(C, i / n);
      b.line(p, p.clone().addScaledVector(ey, i % 4 === 0 ? 0.07 : 0.035), { kind: 2, key: i, bright: 0.8 });
      const q = A.clone().lerp(B, i / n);
      b.line(q, q.clone().addScaledVector(ey, i % 4 === 0 ? -0.07 : -0.035), { kind: 2, key: i, bright: 0.8 });
    }
    group.remove(this.rule.mesh);
    this.rule = new LatticeLines(this.cin, b, { width: 1.5, intensity: 2.6, haloPx: 2.6, halo: 0.3 });
    group.add(this.rule.mesh);
    this.light.position.copy(A.clone().lerp(C, 0.5)).addScaledVector(nrm, 0.6);
    group.add(this.light);
  }

  /**
   * layers: the four ink layers' draw (0..1); mark: the frame's "?" (0..1); rule: the lattice
   * border (0..1); ruleVis: hide the rule (0) once the shot has left the strip; frameLift: the
   * frame's faint self-light in the dark
   */
  set(s: { layers: number[]; mark: number; rule: number; glow?: number; frameLift?: number; ruleVis?: number }) {
    s.layers.forEach((d, i) => this.card.layer(i)?.set({ draw: d }));
    // each glyph's colour floods in as its contour completes
    this.fills.forEach((f, i) => f.set({ show: (s.layers[i] ?? 0) >= 0.999 ? 1 : 0 }));
    this.frame.layer(0)?.set({ draw: s.mark });
    this.frame.piece.U.uLift.value = s.frameLift ?? 0.04;
    const vis = s.ruleVis ?? 1;
    this.rule.set({ draw: s.rule, glow: (s.glow ?? 1) * vis });
    this.rule.mesh.visible = vis > 0.001;
    this.light.intensity = 2.2 * Math.min(1, s.rule * 1.5) * (s.glow ?? 1) * vis;
  }
}
