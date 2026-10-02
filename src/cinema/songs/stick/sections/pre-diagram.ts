import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { CodexCard, CODEX, cr, rrect, circle, type Pen, type P2 } from '../../../heroes/ps-codex.ts';
import { SegBuilder, LatticeLines } from '../../../heroes/ps-lattice.ts';
import { PS } from '../palette.ts';
import { PRE } from '../copy.ts';

/**
 * THE LOOKOUT'S CODEX STRIP (builder B, pre): a long screenfold of amate
 * unfolded on the sand, from beside the fire out to the edge of the light,
 * drawn in builder A's codex ink (heroes/ps-codex.ts) so it is her own hand:
 *
 *   row 1   CANOE  →  SHIP            (what she has seen: boats got bigger)
 *   row 2   BOW  ────────────────→ ?  [ empty picture cell ]
 *                                       (if boats got bigger, so did weapons: but what?)
 *
 * The BOW arrow runs the length of the strip into the dark at the circle's
 * edge, where the last panel is a codex picture cell with nothing in it. On
 * "picture" its border is ruled in LATTICE light (the other drawing system,
 * from outside the circle): the only ruled lines on her page.
 *
 * Strip space: centimetres, x along the strip (-330 … 330), y across (-42 … 42; +y is the
 * far edge). Layers draw on stroke by stroke with layer(i).set({ draw }):
 *   0 canoe + CANOE · 1 arrow + ship + SHIP · 2 bow + BOW · 3 the long arrow + "?"
 */

export const STRIP = {
  /** box (cm) */
  x0: -330,
  x1: 330,
  y0: -42,
  y1: 42,
  /** the empty picture cell (cm) */
  cell: { x0: 228, x1: 322, y0: -36, y1: 36 },
  /** row centre lines (cm) */
  row1: 21,
  row2: -21,
  /** the panel edges (fold creases), cm */
  folds: [-220, -110, 0, 110, 220],
  /** where the long arrow runs (cm) */
  arrow2: { x0: -244, x1: 222 },
};

const W = 1.5; // main ink line (cm)
const W2 = 0.85; // detail
const LABEL = 9; // label size (cm)
const FONT = '600 {S}px "Fraunces"';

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
function arrowHead(pen: Pen, tip: P2, dir: P2, s: number) {
  const [dx, dy] = dir;
  const l = Math.hypot(dx, dy) || 1;
  const ux = dx / l;
  const uy = dy / l;
  const back: P2 = [tip[0] - ux * s, tip[1] - uy * s];
  pen.ink([[back[0] - uy * s * 0.55, back[1] + ux * s * 0.55], tip, [back[0] + uy * s * 0.55, back[1] - ux * s * 0.55]], W);
}

function drawCanoe(pen: Pen, cx: number, cy: number) {
  const P = (pts: P2[]) => pts.map(([x, y]) => [cx + x, cy + y] as P2);
  // a dugout war canoe, small: a long low hull and four paddlers
  pen.ink(cr(P([[-30, -2], [-24, -6], [-12, -7.5], [12, -7.5], [24, -6], [30, -2], [26, 0], [-26, 0]])), W, true);
  pen.ink(P([[-24, -3.2], [24, -3.2]]), W2);
  for (let i = 0; i < 4; i++) {
    const x = -15 + i * 10;
    pen.ink(circle(cx + x, cy + 7.8, 2.2, 18), W2, true);
    pen.ink(P([[x, 5.6], [x, 0.6]]), W2);
    pen.ink(P([[x + 3.6, 7], [x - 2.4, -9]]), W2 * 0.8);
  }
}

function drawShip(pen: Pen, cx: number, cy: number) {
  const P = (pts: P2[]) => pts.map(([x, y]) => [cx + x, cy + y] as P2);
  // her drawing of the big boat (the codex has no word for it): a tall hull with castles, three masts, sails
  pen.ink(cr(P([[-50, -6], [-46, -13], [-30, -16], [36, -16], [48, -10], [54, -2], [44, -1], [-44, -1]])), W, true);
  pen.ink(P([[-46, -8], [48, -8]]), W2);
  pen.ink(rrect(cx - 50, cy - 1, cx - 30, cy + 9, 1, 3), W, true); // stern castle
  pen.ink(rrect(cx + 32, cy - 1, cx + 48, cy + 5, 1, 3), W, true); // forecastle
  for (let i = 0; i < 5; i++) pen.ink(circle(cx - 20 + i * 11, cy - 11.5, 1.4, 12), W2, true); // gunports
  const masts = [
    [-20, 14],
    [4, 17],
    [26, 13],
  ];
  for (const [x, h] of masts) {
    pen.ink(P([[x, -1], [x, h]]), W);
    // a square sail, bellied
    const s = h * 0.36;
    pen.ink(cr(P([[x - s, h - 2], [x + s, h - 2], [x + s + 2, h * 0.45], [x + s, 2.5], [x - s, 2.5], [x - s + 2, h * 0.45]])), W2, true);
  }
  pen.ink(P([[4, 17], [12, 15.4], [4, 14]]), W2); // pennant
}

function drawBow(pen: Pen, cx: number, cy: number) {
  const P = (pts: P2[]) => pts.map(([x, y]) => [cx + x, cy + y] as P2);
  pen.ink(cr(P([[-4, -15], [5, -8], [7, 0], [5, 8], [-4, 15]]), false), W);
  pen.ink(P([[-4, -15], [-4, 15]]), W2);
  pen.ink(P([[-16, 0], [18, 0]]), W2);
  arrowHead(pen, [cx + 18, cy], [1, 0], 4);
  pen.ink(P([[-16, 0], [-19, 2.6]]), W2 * 0.8);
  pen.ink(P([[-16, 0], [-19, -2.6]]), W2 * 0.8);
  pen.ink(P([[-13, 0], [-16, 2.6]]), W2 * 0.8);
  pen.ink(P([[-13, 0], [-16, -2.6]]), W2 * 0.8);
}

/** the strip as a codex card lying on the sand, plus the lattice rule round its empty cell */
export class CodexStrip {
  readonly card: CodexCard;
  readonly rule: LatticeLines;
  readonly light: THREE.PointLight;
  private cin: Cinema;

  constructor(cin: Cinema) {
    this.cin = cin;
    const S = STRIP;
    const words = PRE.diagram;
    this.card = new CodexCard(cin, {
      box: [S.x0, S.y0, S.x1, S.y1],
      anchor: [0, 0],
      res: 1.6,
      seed: 91,
      thick: 0.15,
      blank: CODEX.amateLight,
      paint(pen) {
        // the screenfold: slightly uneven long edges
        const top: P2[] = [];
        const bot: P2[] = [];
        for (let x = S.x0; x <= S.x1 + 1e-6; x += 30) {
          top.push([x, S.y1 - 1.2 + 1.0 * Math.sin(x * 0.07)]);
          bot.push([x, S.y0 + 1.2 + 1.0 * Math.sin(x * 0.05 + 1)]);
        }
        pen.fill([...bot, ...top.reverse()], CODEX.amateLight);
        // red guide lines along both edges (the codex page's frame)
        pen.fill(rrect(S.x0 + 4, S.y1 - 7, S.x1 - 4, S.y1 - 4.5, 0.5, 2), CODEX.red);
        pen.fill(rrect(S.x0 + 4, S.y0 + 4.5, S.x1 - 4, S.y0 + 7, 0.5, 2), CODEX.red);
        // fold creases
        for (const x of S.folds) pen.ink([[x, S.y0 + 2], [x, S.y1 - 2]], 0.3);
        // the empty picture cell: a painted frame, nothing inside
        const c = S.cell;
        pen.fill(rrect(c.x0, c.y0, c.x1, c.y1, 1, 3), CODEX.red);
        pen.fill(rrect(c.x0 + 4, c.y0 + 4, c.x1 - 4, c.y1 - 4, 0.6, 3), CODEX.amateLight);
        pen.ink(rrect(c.x0, c.y0, c.x1, c.y1, 1, 3), W, true);
        pen.ink(rrect(c.x0 + 4, c.y0 + 4, c.x1 - 4, c.y1 - 4, 0.6, 3), W2, true);
      },
      layers: [
        (pen) => {
          drawCanoe(pen, -276, S.row1);
          pen.text(words.canoe, -276, S.row1 - 17, LABEL, { font: FONT });
        },
        (pen) => {
          runLine(pen, [-238, S.row1], [-176, S.row1], 7, W);
          arrowHead(pen, [-172, S.row1], [1, 0], 6);
          drawShip(pen, -96, S.row1 + 2);
          pen.text(words.ship, -96, S.row1 - 21, LABEL, { font: FONT });
        },
        (pen) => {
          drawBow(pen, -276, S.row2);
          pen.text(words.bow, -276, S.row2 - 21, LABEL, { font: FONT });
        },
        (pen) => {
          runLine(pen, [S.arrow2.x0, S.row2], [S.arrow2.x1 - 6, S.row2], 9, W);
          arrowHead(pen, [S.arrow2.x1, S.row2], [1, 0], 6);
          pen.text(words.unknown, S.arrow2.x1 - 14, S.row2 - 21, LABEL * 1.6, { font: FONT });
        },
      ],
    });
    this.rule = new LatticeLines(cin, new SegBuilder(), { width: 1.4 });
    this.light = new THREE.PointLight(new THREE.Color(PS.lattice), 0, 4, 2);
  }

  /** lay it on the sand, centred on `pos` (the card's origin is the drawing's (0, 0)); call once in setup, before ruleOnCell */
  place(pos: THREE.Vector3, yaw = 0) {
    this.card.set({ pos, yaw, tilt: -Math.PI / 2, draw: 1 });
    this.card.root.updateMatrixWorld(true);
  }

  /** a strip point (cm) in world space */
  at(x: number, y: number, lift = 0) {
    const p = this.card.world(x, y);
    p.y += lift;
    return p;
  }

  /** build the lattice rule round the empty cell (world space; call after place()) */
  ruleOnCell(group: THREE.Group) {
    const c = STRIP.cell;
    const b = new SegBuilder();
    const L = 0.006;
    const A = this.at(c.x0 - 1, c.y0 - 1, L);
    const B = this.at(c.x1 + 1, c.y0 - 1, L);
    const C = this.at(c.x1 + 1, c.y1 + 1, L);
    const D = this.at(c.x0 - 1, c.y1 + 1, L);
    // the border, ruled edge by edge, then construction: diagonals, rays out past the corners into the dark, ticks
    b.window(0, 0, 0.55).window(1, 0.35, 0.85).window(2, 0.6, 1);
    b.line(D, C, { kind: 0, key: 0, bright: 1.2 });
    b.line(C, B, { kind: 0, key: 1, bright: 1.2 });
    b.line(B, A, { kind: 0, key: 2, bright: 1.2 });
    b.line(A, D, { kind: 0, key: 3, bright: 1.2 });
    b.line(A, C, { kind: 1, key: 0, bright: 0.45 });
    b.line(B, D, { kind: 1, key: 1, bright: 0.45 });
    const out = 1.6; // m past the corners
    const ex = C.clone().sub(D).normalize();
    const ey = D.clone().sub(A).normalize();
    for (const [p, d] of [
      [C, ex],
      [B, ex],
      [D, ey],
      [C, ey],
      [A, ey.clone().negate()],
      [B, ey.clone().negate()],
    ] as const)
      b.line(p, p.clone().addScaledVector(d, out), { kind: 1, key: 2, bright: 0.5 });
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const p = D.clone().lerp(C, i / n);
      b.line(p, p.clone().addScaledVector(ey, i % 4 === 0 ? 0.07 : 0.035), { kind: 2, key: i, bright: 0.8 });
      const q = A.clone().lerp(B, i / n);
      b.line(q, q.clone().addScaledVector(ey, i % 4 === 0 ? -0.07 : -0.035), { kind: 2, key: i, bright: 0.8 });
    }
    const rule = new LatticeLines(this.cin, b, { width: 1.5, intensity: 2.6, haloPx: 2.6, halo: 0.3 });
    group.remove(this.rule.mesh);
    (this as { rule: LatticeLines }).rule = rule;
    group.add(rule.mesh);
    const mid = A.clone().lerp(C, 0.5);
    this.light.position.copy(mid).add(new THREE.Vector3(0, 0.45, 0));
    group.add(this.light);
  }

  /** draw state: the four ink layers (0..1 each) and the lattice rule (0..1) */
  set(s: { layers: number[]; rule: number; glow?: number }) {
    s.layers.forEach((d, i) => this.card.layer(i)?.set({ draw: d }));
    this.rule.set({ draw: s.rule, glow: s.glow ?? 1 });
    this.light.intensity = 1.6 * Math.min(1, s.rule * 1.5) * (s.glow ?? 1);
  }
}
