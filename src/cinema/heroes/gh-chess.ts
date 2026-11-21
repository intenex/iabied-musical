import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { text3d, type Text3D } from '../kit/text3d.ts';
import { CHESS } from '../songs/gohard/copy.ts';
import { loadFonts } from '../../motion/fonts.ts';

/**
 * THE CHESS SET (No. 04 "Go Hard"): a lacquered Staunton set on a cut-paper
 * board, lit like a 1960s caper title (noir spot through venetian blinds,
 * soft real shadows, a Cherenkov rim). Owner: builder B (gh-b). Used by the
 * choruses (B), the machine's board (A), the vault floor (C) and the
 * bridge's minds and boards (E). Stable API; it only grows.
 *
 * ── Units and frames ──────────────────────────────────────────────────────
 *   Board units: one square = 1 (SQUARE). The board's origin is its centre,
 *   ON the playing surface (y = 0 is the top of the squares). Files a..h run
 *   along +x (a = -3.5, h = +3.5); ranks 1..8 run along -z (rank 1 at
 *   z = +3.5, nearest a camera at +z; rank 8 at z = -3.5). Pieces stand on
 *   y = 0; a king is 1.25 tall, a pawn 0.64 (Staunton ratios), so builder C's
 *   glass Pawns (1 unit tall) match at scale 0.64 (PAWN_SCALE).
 *   Scale the whole thing with game.group.scale (e.g. 0.25 for a tabletop).
 *
 * ── Setup ────────────────────────────────────────────────────────────────
 *   await chessReady()   fonts for the frame's printed files/ranks (once, before building a board)
 *
 * ── Squares ──────────────────────────────────────────────────────────────
 *   sq('e4') → THREE.Vector3      centre of a square, board space (y = 0)
 *   sqName(file 0..7, rank 0..7)  'a1' .. 'h8'
 *
 * ── ChessGame: board + pieces + a timed move list (pure function of time) ──
 *   const game = new ChessGame({
 *     position: '5rk1/bp3ppp/2p1p3/8/3Q4/5N2/PP3PPP/3R2K1',   // FEN placement
 *     white: 'ink', black: 'cream',          // PieceStyle per side (FEN case)
 *     board: { squares: 'redblack' },        // ChessBoardOpts (optional)
 *     moves: [ { from: 'd4', to: 'h4', t: 23.18, dur: 0.45 }, … ],  // optional
 *     topples: [ { sq: 'g8', t: 25.3 } ],    // a king falls over (checkmate)
 *     env: ctx.cin.envMap,                   // REQUIRED for noir light (three r186; see applyEnv)
 *   });
 *   ctx.group.add(game.group);
 *   game.setMoves(moves, topples?)           // (re)build the timeline (setup only)
 *   game.pose(t, mod?)                       // every sub-frame: poses every piece
 *       mod(id, pose) may edit a piece's PiecePose before it is applied
 *       (add glow, hide it, lift it). id = the piece's START square ('d4').
 *   game.piece('d4') → ChessPiece            the piece that started on d4
 *   game.squareOf('d4', t) → 'h4'            where it stands (or is heading) at t
 *   game.posOf('d4', t) → Vector3            its board-space position at t
 *   game.moveAt(i) → resolved move i: { id, from, to, t0, t, victim? }
 *   game.board → ChessBoard                  (marks, dim, walls of your own…)
 *
 *   Move = { from, to, t, dur?, style?, promote? }
 *     t       the moment the piece LANDS: key it to a sung word
 *     dur     travel time before t (default 0.38 s; knights default to a hop)
 *     style   'slide' (lean in, glide, land with a bounce) | 'hop' (an arc)
 *     promote a PieceKind: a pawn that lands becomes this piece (flash and grow)
 *     A piece standing on `to` when the mover lands is captured: it is
 *     knocked off the board along the move, tumbling, and hidden after 1.2 s.
 *   Topple = { sq, t, dir? }   the piece standing on sq at t tips over
 *     (dir = fall direction, radians about +y, 0 = toward +z).
 *
 * ── ChessPiece (also usable on its own) ──────────────────────────────────
 *   new ChessPiece(kind: 'K'|'Q'|'R'|'B'|'N'|'P', style: PieceStyle, { promoteTo? })
 *   piece.group   origin = the centre of the base, on the board; show side +Z
 *   piece.set(p: Partial<PiecePose>)   every sub-frame (nothing is remembered):
 *       pos (parent space), lift, yaw, lean (tilt along the travel, rad),
 *       leanYaw, topple (0..1 fallen over), toppleYaw, scale, glow (0..3:
 *       accent light / rim swell), dim (0..1 darken), promote (0..1 pawn →
 *       promoteTo), visible, time
 *   piece.anchor('top' | 'head' | 'base' | 'center') → world Vector3
 *   PieceStyle:
 *     'ink'    black lacquer, Cherenkov-blue collar seams (the AI's side)
 *     'cream'  ivory lacquer, gold seams (the human opponent)
 *     'red'    signal-red lacquer, black seams
 *     'light'  Cherenkov glass lit from within (matches builder C's pawns)
 *     'copper' polished copper, dark seams (the Professor's machine)
 *
 * ── ChessBoard ───────────────────────────────────────────────────────────
 *   new ChessBoard({ squares?: 'redblack'|'creamblack'|'creamred', frame?, plinth?, labels? })
 *     hand-cut paper tiles (each a little crooked, hairline cream gaps),
 *     a cream frame printed with the files and ranks, a red lacquer plinth.
 *   board.mark(sq, color, amount)   light a square (emissive; blooms > 1);
 *                                    marks accumulate until board.clearMarks()
 *   board.set({ dim, time })        every sub-frame
 *   BOARD = { half: 4, frame: 0.62, plinthH: 0.34 }   outer sizes
 *
 * ── Props ────────────────────────────────────────────────────────────────
 *   new ChessArrow(color, { width?, head?, glow? })
 *     arrow.set({ from: 'f3', to: 'g5', grow 0..1, alpha?, lift?, glow? })
 *     a cut-paper strip on the board with an arrowhead (threats, plans).
 *     from/to may also be Vector3 (board space).
 *   new ChessTag(text, { color?, ink?, size? })   an engraved plate (SETUP text
 *     from your copy.ts) — tag.set({ pos, yaw, tilt, show 0..1, glow })
 *   new ChessLights(renderer)  the noir rig (call enableShadows once):
 *     lights.set({ key: {pos, target, color, power, angle, penumbra, blinds},
 *                  rim: {pos, target, color, power}, fill, sweep: [{pos, target,
 *                  color, power, angle}] , sub })  sub = the SubFrame: the key
 *     wobbles over a disc per sub-frame, so shadows come out soft.
 *   new SpotBeam()  a volumetric haze cone: beam.set({ from, to, radius, color, amt })
 *   enableShadows(renderer)    turns on PCF shadow maps (idempotent)
 *   applyEnv(obj, cin.envMap)  gives every material under obj the env map so its
 *                              envMapIntensity holds (r186 otherwise forces 1: milky)
 *   GH                          the film's palette (linear THREE.Colors)
 */

// ---------------------------------------------------------------- palette
const C = (hex: number) => new THREE.Color(hex);
/** the film's palette: Saul Bass cut paper + the AI's Cherenkov light */
export const GH = {
  red: C(0xc81f18),
  redHot: C(0xff3b2f),
  black: C(0x0c0c0e),
  cream: C(0xefe4cc),
  paper: C(0xe8dcc0),
  mustard: C(0xe0a526),
  teal: C(0x1f8a8a),
  blue: C(0x3d7bff),
  gold: C(0xc99a3a),
  copper: C(0xb8673a),
};

export const SQUARE = 1;
export const PAWN_SCALE = 0.64;
export const BOARD = { half: 4, frame: 0.62, plinthH: 0.34, tileH: 0.035 };
export type PieceKind = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
export type PieceStyle = 'ink' | 'cream' | 'red' | 'light' | 'copper';

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOutBack = (x: number, s = 1.6) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

let readyP: Promise<void> | null = null;
/** fonts for the frame's printed coordinates (await once before building a board) */
export function chessReady() {
  readyP ??= loadFonts().then(() => document.fonts.load('800 60px "Big Shoulders Display"').then(() => undefined));
  return readyP;
}

/**
 * three r186: scene.environment forces envMapIntensity = 1 on any Standard /
 * Physical material without its own envMap (a milky fill that kills noir
 * light). Give every material under obj the env map explicitly so the
 * envMapIntensity set on it holds. Call once after building (setup).
 */
export function applyEnv(obj: THREE.Object3D, env: THREE.Texture) {
  obj.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (!m) return;
    for (const mm of Array.isArray(m) ? m : [m]) {
      const sm = mm as THREE.MeshStandardMaterial;
      if ((sm.isMeshStandardMaterial || (sm as unknown as THREE.MeshLambertMaterial).isMeshLambertMaterial) && !sm.envMap) {
        sm.envMap = env;
        sm.needsUpdate = true;
      }
    }
  });
}

// ---------------------------------------------------------------- squares
export function sq(name: string): THREE.Vector3 {
  const f = name.charCodeAt(0) - 97;
  const r = Number(name[1]) - 1;
  return new THREE.Vector3(f - 3.5, 0, 3.5 - r);
}
export const sqName = (file: number, rank: number) => String.fromCharCode(97 + file) + String(rank + 1);
const fileOf = (name: string) => name.charCodeAt(0) - 97;
const rankOf = (name: string) => Number(name[1]) - 1;

// ---------------------------------------------------------------- geometry
type P2 = [number, number];
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): P2[] => {
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n);
    out.push([Math.max(0, cx + rx * Math.cos(a)), cy + ry * Math.sin(a)]);
  }
  return out;
};
/** the turned foot every piece shares (plinth, bead, cove), scaled to base radius rb */
const foot = (rb: number): P2[] => {
  const k = rb / 0.33;
  return [
    [0, 0],
    [0.31 * k, 0],
    [0.328 * k, 0.008],
    [0.335 * k, 0.026],
    [0.331 * k, 0.046],
    [0.318 * k, 0.062],
    [0.292 * k, 0.071],
    [0.281 * k, 0.083],
    [0.288 * k, 0.098],
    [0.279 * k, 0.112],
    [0.255 * k, 0.122],
    [0.226 * k, 0.136],
  ];
};

/** lathe profiles (radius, height); every piece's collar height for its accent ring */
const PROFILES: Record<PieceKind, { pts: P2[]; collar: [number, number]; top: number; head: number }> = {
  K: {
    pts: [
      ...foot(0.335),
      [0.2, 0.17], [0.176, 0.23], [0.156, 0.32], [0.141, 0.42], [0.131, 0.52], [0.126, 0.6],
      [0.132, 0.62], [0.19, 0.636], [0.206, 0.652], [0.2, 0.668], [0.17, 0.68], [0.142, 0.69], [0.162, 0.701], [0.166, 0.713], [0.142, 0.726],
      [0.12, 0.742], [0.131, 0.78], [0.161, 0.84], [0.19, 0.9], [0.206, 0.928], [0.2, 0.948],
      [0.17, 0.958], [0.131, 0.983], [0.09, 0.998], [0.05, 1.007], [0.02, 1.011], [0, 1.012],
    ],
    collar: [0.2, 0.652],
    top: 1.26,
    head: 0.95,
  },
  Q: {
    pts: [
      ...foot(0.325),
      [0.196, 0.168], [0.17, 0.225], [0.148, 0.31], [0.132, 0.4], [0.122, 0.48], [0.117, 0.55],
      [0.122, 0.566], [0.178, 0.58], [0.193, 0.595], [0.188, 0.61], [0.158, 0.622], [0.132, 0.632], [0.15, 0.642], [0.152, 0.654], [0.13, 0.665],
      [0.11, 0.68], [0.12, 0.72], [0.148, 0.77], [0.178, 0.82], [0.196, 0.852], [0.192, 0.866],
      [0.162, 0.872], [0.12, 0.89], [0.08, 0.906], [0.04, 0.914], [0, 0.916],
    ],
    collar: [0.193, 0.595],
    top: 1.03,
    head: 0.88,
  },
  B: {
    pts: [
      ...foot(0.305),
      [0.18, 0.165], [0.156, 0.22], [0.137, 0.3], [0.123, 0.38], [0.115, 0.44],
      [0.12, 0.455], [0.17, 0.468], [0.183, 0.482], [0.178, 0.496], [0.15, 0.506], [0.112, 0.516],
      [0.098, 0.528],
      ...arc(0, 0.67, 0.13, 0.165, -1.2, 1.05, 14),
      [0.045, 0.83], [0.022, 0.846], [0, 0.85],
    ],
    collar: [0.183, 0.482],
    top: 0.92,
    head: 0.7,
  },
  N: {
    pts: [...foot(0.31), [0.2, 0.16], [0.185, 0.19], [0.18, 0.215], [0.15, 0.226], [0, 0.228]],
    collar: [0.18, 0.2],
    top: 0.93,
    head: 0.72,
  },
  R: {
    pts: [
      ...foot(0.315),
      [0.218, 0.16], [0.206, 0.22], [0.198, 0.33], [0.194, 0.44], [0.196, 0.5],
      [0.2, 0.512], [0.226, 0.522], [0.236, 0.536], [0.228, 0.55], [0.212, 0.556],
      [0.238, 0.572], [0.248, 0.59], [0.25, 0.62], [0.25, 0.672],
      [0.19, 0.672], [0.19, 0.648], [0, 0.648],
    ],
    collar: [0.236, 0.536],
    top: 0.77,
    head: 0.62,
  },
  P: {
    // builder C's pawn profile (heroes/gh-pawns.ts) at PAWN_SCALE, so lacquer and glass pawns share a silhouette
    pts: (
      [
        [0.0, 0.0], [0.36, 0.0], [0.4, 0.006], [0.418, 0.022], [0.421, 0.042], [0.412, 0.062], [0.39, 0.077], [0.362, 0.086], [0.352, 0.097],
        [0.36, 0.114], [0.356, 0.132], [0.338, 0.147], [0.305, 0.157], [0.268, 0.168], [0.236, 0.188], [0.208, 0.222], [0.184, 0.27],
        [0.163, 0.34], [0.145, 0.42], [0.131, 0.5], [0.121, 0.56], [0.13, 0.582], [0.165, 0.594], [0.198, 0.607], [0.212, 0.622],
        [0.208, 0.638], [0.18, 0.65], [0.13, 0.658], [0.1, 0.668],
      ] as P2[]
    )
      .concat(
        (() => {
          const out: P2[] = [];
          const R = 0.164;
          const c = 0.826;
          const th0 = Math.asin(0.1 / R);
          for (let k = 0; k <= 16; k++) {
            const th = lerp(th0, Math.PI, k / 16);
            out.push([Math.max(0, R * Math.sin(th)), c - R * Math.cos(th)]);
          }
          return out;
        })(),
      )
      .map(([r, y]) => [r * PAWN_SCALE, y * PAWN_SCALE] as P2),
    collar: [0.212 * PAWN_SCALE, 0.622 * PAWN_SCALE],
    top: 0.99 * PAWN_SCALE,
    head: 0.826 * PAWN_SCALE,
  },
};

/** the knight's head: a 1960s cut-paper horse, snout toward +x, extruded */
function knightHead(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.17, 0);
  s.lineTo(-0.15, 0.1);
  // the mane, cut in a zigzag down the back of the neck
  s.lineTo(-0.205, 0.17);
  s.lineTo(-0.16, 0.215);
  s.lineTo(-0.215, 0.29);
  s.lineTo(-0.16, 0.33);
  s.lineTo(-0.205, 0.41);
  s.lineTo(-0.14, 0.445);
  s.lineTo(-0.165, 0.52);
  s.lineTo(-0.1, 0.56);
  s.lineTo(-0.085, 0.63);
  // ears
  s.lineTo(-0.045, 0.705);
  s.lineTo(-0.01, 0.64);
  s.lineTo(0.02, 0.69);
  s.lineTo(0.045, 0.615);
  // forehead and the long nose
  s.quadraticCurveTo(0.13, 0.585, 0.205, 0.47);
  s.lineTo(0.285, 0.355);
  s.quadraticCurveTo(0.31, 0.3, 0.262, 0.279);
  s.lineTo(0.185, 0.268);
  s.lineTo(0.16, 0.295);
  s.lineTo(0.12, 0.3);
  s.lineTo(0.065, 0.318);
  // the throat curves back down to the chest
  s.quadraticCurveTo(0.025, 0.24, 0.1, 0.13);
  s.lineTo(0.165, 0);
  s.lineTo(-0.17, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -0.1);
  g.translate(0, 0.205, 0);
  return g;
}

const geoCache = new Map<string, { body: THREE.BufferGeometry; accent: THREE.BufferGeometry }>();
const prep = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  if (n.getAttribute('uv')) n.deleteAttribute('uv');
  return n;
};
/** body and accent geometry for a kind (cached, shared) */
export function pieceGeometry(kind: PieceKind) {
  const hit = geoCache.get(kind);
  if (hit) return hit;
  const P = PROFILES[kind];
  const body: THREE.BufferGeometry[] = [];
  const accent: THREE.BufferGeometry[] = [];
  body.push(new THREE.LatheGeometry(P.pts.map(([r, y]) => new THREE.Vector2(r, y)), 48));
  // the collar seam: a thin ring that carries the side's accent (light, gold…)
  const [cr, cy] = P.collar;
  accent.push(new THREE.TorusGeometry(cr + 0.002, 0.011, 8, 48).rotateX(Math.PI / 2).translate(0, cy, 0));
  // and a seam around the foot
  const fr = P.pts[3][0];
  accent.push(new THREE.TorusGeometry(fr - 0.004, 0.008, 6, 48).rotateX(Math.PI / 2).translate(0, P.pts[3][1], 0));
  if (kind === 'K') {
    accent.push(new THREE.BoxGeometry(0.056, 0.25, 0.056).translate(0, 1.13, 0));
    accent.push(new THREE.BoxGeometry(0.17, 0.052, 0.056).translate(0, 1.165, 0));
    body.push(new THREE.CylinderGeometry(0.05, 0.07, 0.03, 24).translate(0, 1.02, 0));
  }
  if (kind === 'Q') {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      body.push(new THREE.SphereGeometry(0.032, 12, 8).translate(Math.cos(a) * 0.19, 0.878, Math.sin(a) * 0.19));
    }
    body.push(new THREE.CylinderGeometry(0.028, 0.045, 0.06, 16).translate(0, 0.935, 0));
    accent.push(new THREE.SphereGeometry(0.05, 20, 14).translate(0, 0.98, 0));
  }
  if (kind === 'B') {
    // the mitre's slit: a diagonal seam
    accent.push(new THREE.BoxGeometry(0.29, 0.024, 0.29).rotateZ(0.62).translate(0.01, 0.73, 0));
    accent.push(new THREE.SphereGeometry(0.036, 14, 10).translate(0, 0.875, 0));
  }
  if (kind === 'R') {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3;
      const b = new THREE.BoxGeometry(0.13, 0.095, 0.062);
      b.translate(0, 0.672 + 0.047, 0.218);
      b.rotateY(a);
      body.push(b);
    }
  }
  if (kind === 'N') body.push(knightHead());
  const out = { body: mergeGeometries(body.map(prep), false)!, accent: mergeGeometries(accent.map(prep), false)! };
  out.body.computeVertexNormals();
  geoCache.set(kind, out);
  return out;
}

// ---------------------------------------------------------------- the studio (what the lacquer reflects)
/**
 * LOOK: lacquer shows what it reflects, so the set is lit like a product shot.
 * Two light cards that only the lacquer sees: the key's card is the window the
 * key comes through (tall, with the same venetian slats as its gobo), the rim's
 * card is a strip light behind the set. ChessLights moves both with its lamps
 * (see ChessLights.studio, ChessGame.setStudio, attachStudio). A set with no
 * ChessLights reflects the still default below.
 */
export const STUDIO = {
  /** the key's window: width and height (m), radiance per unit of the key's illuminance, slats */
  key: { w: 2.6, h: 4.6, gain: 5.5, slats: 9 },
  /** the rim's strip light */
  rim: { w: 1.2, h: 4.4, gain: 2.4 },
  /** how dark the blinds' slats are in the window's reflection (0 = a plain window) */
  slatDepth: 0.6,
  /** the most illuminance a lamp can count for (a slam's swell doesn't white out the lacquer) */
  maxE: 4.5,
  /** the brightest a card gets at a grazing edge (the Fresnel ceiling) */
  maxF: 0.42,
  /** how much of the cards each surface shows: pieces' lacquer, gold and copper, the board's squares, its frame and plinth */
  piece: 1.0,
  metal: 0.22,
  tile: 0.8,
  /** how much of the rim's strip the board shows (its lamp already leaves a sheen there) */
  tileRim: 0,
  frame: 0.3,
  plinth: 0.9,
  /** the cards' edge softness on the pieces' clear coat and on the board (0 = a mirror) */
  softPiece: 0.14,
  softBoard: 0.3,
};
/** LOOK: turned wood under the lacquer (0 = plain colour) and the contact shadows */
export const WOOD = { cream: 0.2, ink: 0.35, red: 0.16 };
export const CONTACT = {
  /** how dark the board gets at a piece's foot, and how far out it reaches (in foot radii) */
  board: 0.6,
  reach: 2.1,
  /** how much darker a piece's own foot is where it meets the board */
  foot: 0.3,
  /** the lift (m) over which a raised piece's contact shadow lets go */
  release: 0.45,
};
/** the board's lacquer: ripple in the reflection, each inlaid square a hair off level */
export const LACQUER = { wave: 0.012, tilt: 0.007 };
/**
 * LOOK (sweep 10 round 3): the chorus board's squares as veneer under the lacquer
 * (ChessBoard squares: 'wood'). `&ghwood=0` on the URL shows the plain red and black
 * tiles again; `&ghwood=2` shows the maple and walnut pair (too bright under the
 * read-along: kept only to look at).
 */
export const VENEER = {
  /** the two woods: the light squares (padauk, the film's red as a wood) and the dark (ebony) */
  light: 0xa83616,
  dark: 0x38241a,
  /** each square leans this far toward a second tone of its wood (0 = one colour for all) */
  light2: 0x8e2a14,
  dark2: 0x1e140e,
  /** growth rings across one square, and how far they wander */
  rings: 5.5,
  wander: 0.42,
  /** depth of the rings, of the fine fibre, of the pores, and the tone step from square to square */
  ringDepth: [0.5, 0.6] as [number, number],
  fibre: [0.22, 0.3] as [number, number],
  pores: [0.25, 0.3] as [number, number],
  /** broad light and dark streaks along the grain */
  streak: 0.3,
  tone: 0.16,
  /** how far a veneer's grain may sit off true (radians) */
  skew: 0.14,
  /**
   * the lacquer coat's one long soft highlight: a strip of the key's light bounced off the wall behind the table,
   * mirrored in the squares. A shot switches it on with `board.set({ sheen: { gain, rise } })` (gain 0 = none;
   * rise = how high the strip stands, degrees: the band lies where the lens looks down at that angle). `tall` and
   * `soft`: the band's half height and its edge (degrees); `wide`: how far round it reaches to each side of straight
   * behind (degrees); `level`: its brightness per unit of the key; `pieces`: how dark a piece's own soft reflection
   * cuts into it (0 = the band runs through). Try a gain with `&ghsheen=2`.
   */
  sheen: { level: 0.1, tall: 2.5, soft: 4, wide: 75, pieces: 0.75 },
};
const VENEER_MAPLE = { light: 0xc79a62, dark: 0x3d2616, light2: 0xb5864f, dark2: 0x2c1a0f };
/** a look switch on the URL: `&name=0` shows the before (default on) */
export const lookFlag = (name: string) => !(typeof location !== 'undefined' && new RegExp('[?&]' + name + '=0(&|$)').test(location.search));
export const lookNum = (name: string, d: number) => {
  const m = typeof location !== 'undefined' ? new RegExp('[?&]' + name + '=([-\\d.]+)').exec(location.search) : null;
  return m ? Number(m[1]) : d;
};
const RAD = Math.PI / 180;
const lookIs = (name: string, v: string) => typeof location !== 'undefined' && new RegExp('[?&]' + name + '=' + v + '(&|$)').test(location.search);

const CARD_AXIS = new THREE.Vector3(0.5, 1, 0).normalize();
export class Studio {
  readonly keyP = new THREE.Vector3();
  readonly keyN = new THREE.Vector3();
  readonly keyU = new THREE.Vector3();
  /** half width, half height, how open the slats are (1 = no slats), slat count */
  readonly keyS = new THREE.Vector4(STUDIO.key.w / 2, STUDIO.key.h / 2, 1, STUDIO.key.slats);
  readonly keyC = new THREE.Color();
  readonly rimP = new THREE.Vector3();
  readonly rimN = new THREE.Vector3();
  readonly rimU = new THREE.Vector3();
  readonly rimS = new THREE.Vector4(STUDIO.rim.w / 2, STUDIO.rim.h / 2, 1, 1);
  readonly rimC = new THREE.Color();
  constructor() {
    this.card('key', { x: -5, y: 8, z: 7 }, { x: 0, y: 0.5, z: 0 }, 0xfff0d8, 2.2, 1);
    this.card('rim', { x: 3, y: 3, z: -9 }, { x: 0, y: 1, z: 0 }, 0x4d7dff, 1.2);
  }
  /** place a card at a lamp: E is the lamp's illuminance at its target, open the slats (key only) */
  card(which: 'key' | 'rim', pos: THREE.Vector3Like, target: THREE.Vector3Like, color: THREE.ColorRepresentation, E: number, open = 1) {
    const k = which === 'key';
    const P = k ? this.keyP : this.rimP;
    const N = k ? this.keyN : this.rimN;
    const U = k ? this.keyU : this.rimU;
    P.set(pos.x, pos.y, pos.z);
    N.set(target.x - pos.x, target.y - pos.y, target.z - pos.z).normalize();
    U.crossVectors(CARD_AXIS, N).normalize();
    (k ? this.keyC : this.rimC).set(color).multiplyScalar((k ? STUDIO.key.gain : STUDIO.rim.gain) * Math.min(STUDIO.maxE, Math.max(0, E)));
    if (k) this.keyS.z = open;
  }
}
const STUDIO0 = new Studio();
type U = Record<string, THREE.IUniform>;
function studioUniforms(card: number, soft: number, f0?: THREE.Color): U {
  const S = STUDIO0;
  return {
    uCkP: { value: S.keyP }, uCkN: { value: S.keyN }, uCkU: { value: S.keyU }, uCkS: { value: S.keyS }, uCkC: { value: S.keyC },
    uCrP: { value: S.rimP }, uCrN: { value: S.rimN }, uCrU: { value: S.rimU }, uCrS: { value: S.rimS }, uCrC: { value: S.rimC },
    uCard: { value: card },
    uCardSoft: { value: soft },
    uCardRim: { value: 1 },
    uCardF0: { value: f0 ? f0.clone() : new THREE.Color(0.04, 0.04, 0.04) },
  };
}
/** point every chess material under root at a rig's cards (ChessLights.studio) */
export function attachStudio(root: THREE.Object3D, S: Studio) {
  root.traverse((o) => {
    const mm = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const m of Array.isArray(mm) ? mm : mm ? [mm] : []) {
      const u = m.userData.u as U | undefined;
      if (!u || !u.uCkP) continue;
      u.uCkP.value = S.keyP; u.uCkN.value = S.keyN; u.uCkU.value = S.keyU; u.uCkS.value = S.keyS; u.uCkC.value = S.keyC;
      u.uCrP.value = S.rimP; u.uCrN.value = S.rimN; u.uCrU.value = S.rimU; u.uCrS.value = S.rimS; u.uCrC.value = S.rimC;
    }
  });
}
const STUDIO_VERT_PARS = 'varying vec3 vWP;';
const STUDIO_VERT = 'vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;';
const STUDIO_PARS = /* glsl */ `
  varying vec3 vWP;
  uniform vec3 uCkP, uCkN, uCkU, uCkC, uCrP, uCrN, uCrU, uCrC, uCardF0; uniform vec4 uCkS, uCrS; uniform float uCard, uCardSoft, uCardRim;
  // a light card seen in a reflection: P the surface point, R the mirror ray (world); 0..1
  float ghCard(vec3 P, vec3 R, vec3 C, vec3 N, vec3 U, vec4 S, float soft){
    float d = dot(R, N);
    if(d > -0.02) return 0.0;
    float s = dot(C - P, N) / d;
    if(s <= 0.0) return 0.0;
    vec3 H = P + R * s - C;
    vec2 q = vec2(dot(H, U) / S.x, dot(H, cross(N, U)) / S.y);
    vec2 a = abs(q);
    float sy = soft * S.x / S.y;
    float m = (1.0 - smoothstep(1.0 - soft, 1.0 + soft, a.x)) * (1.0 - smoothstep(1.0 - sy, 1.0 + sy, a.y));
    if(S.z < 0.999 && m > 0.0){
      float sl = (q.y * 0.5 + 0.5) * S.w;
      float f = abs(fract(sl) - 0.5) * 2.0;
      float bar = clamp((f - 0.42) / 0.16, 0.0, 1.0);
      bar = mix(bar, 0.5, smoothstep(0.35, 1.0, fwidth(sl)));
      m *= 1.0 - (1.0 - S.z) * (1.0 - bar);
    }
    return m * smoothstep(-0.02, -0.16, d);
  }
  vec3 ghStudio(vec3 nWorld){
    vec3 V = normalize(cameraPosition - vWP);
    float nv = clamp(dot(nWorld, V), 0.0, 1.0);
    vec3 R = reflect(-V, nWorld);
    vec3 F = uCardF0 + (1.0 - uCardF0) * pow(1.0 - nv, 5.0);
    F = min(F, max(uCardF0, vec3(${STUDIO.maxF.toFixed(3)})));
    return (uCkC * ghCard(vWP, R, uCkP, uCkN, uCkU, uCkS, uCardSoft) + uCrC * uCardRim * ghCard(vWP, R, uCrP, uCrN, uCrU, uCrS, uCardSoft)) * F * uCard;
  }`;

// ---------------------------------------------------------------- materials
/**
 * Patch a MeshStandard/Physical material with: a glow uniform (emissive in
 * its accent colour), a fresnel rim, a dim, cut-paper fibre noise, turned
 * wood under the lacquer, a darker foot, and the studio's cards in its gloss.
 */
function patch(
  mat: THREE.MeshStandardMaterial,
  o: { rim?: THREE.Color; rimAmt?: number; fibre?: number; glowCol?: THREE.Color; wood?: number; card?: number; soft?: number; f0?: THREE.Color; foot?: boolean },
) {
  const u: U = {
    uGlow: { value: 0 },
    uGlowCol: { value: (o.glowCol ?? new THREE.Color(0, 0, 0)).clone() },
    uRimCol: { value: (o.rim ?? new THREE.Color(0.24, 0.48, 1)).clone() },
    uRimAmt: { value: o.rimAmt ?? 0.0 },
    uDim: { value: 0 },
    uFibre: { value: o.fibre ?? 0 },
    uWood: { value: o.wood ?? 0 },
    uFoot: { value: 0 },
    ...studioUniforms(o.card ?? 0, o.soft ?? STUDIO.softPiece, o.f0),
  };
  mat.userData.u = u;
  mat.userData.foot = o.foot === true;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObjP; ${STUDIO_VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvObjP = position; ${STUDIO_VERT}`);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vObjP;
        uniform float uGlow, uRimAmt, uDim, uFibre, uWood, uFoot; uniform vec3 uGlowCol, uRimCol;
        ${STUDIO_PARS}
        float ghh(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x+p.y)*p.z); }
        float ghn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(ghh(i), ghh(i+vec3(1,0,0)), f.x), mix(ghh(i+vec3(0,1,0)), ghh(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(ghh(i+vec3(0,0,1)), ghh(i+vec3(1,0,1)), f.x), mix(ghh(i+vec3(0,1,1)), ghh(i+vec3(1,1,1)), f.x), f.y), f.z); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if(uFibre > 0.0){
          float fb = ghn(vObjP * vec3(60.0, 60.0, 9.0)) * 0.6 + ghn(vObjP * 210.0) * 0.4;
          diffuseColor.rgb *= 1.0 - uFibre * (fb - 0.5);
        }
        if(uWood > 0.0){
          // turned from one blank: the grain runs up the piece, the figure crosses it
          vec3 wq = vObjP * vec3(52.0, 3.6, 52.0);
          float wfw = fwidth(wq.x) + fwidth(wq.z);
          float g1 = mix(ghn(wq), 0.5, smoothstep(0.6, 1.6, wfw));
          float g2 = mix(ghn(wq * 3.3 + 7.1), 0.5, smoothstep(0.2, 0.55, wfw));
          float fig = sin((vObjP.x * 0.8 + vObjP.z * 0.35) * 34.0 + (ghn(vObjP * vec3(5.0, 1.4, 5.0)) - 0.5) * 7.0);
          float w = (g1 - 0.5) * 0.9 + (g2 - 0.5) * 0.6 + fig * 0.16;
          diffuseColor.rgb *= max(vec3(0.0), 1.0 + uWood * w * vec3(1.0, 1.2, 1.6));
        }
        diffuseColor.rgb *= 1.0 - uFoot * (1.0 - smoothstep(0.0, 0.2, vObjP.y));
        diffuseColor.rgb *= 1.0 - uDim;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlowCol * uGlow;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float ghF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        outgoingLight += uRimCol * ghF * uRimAmt * (1.0 - uDim);
        if(uCard > 0.0) outgoingLight += ghStudio(normalize(inverseTransformDirection(normal, viewMatrix))) * (1.0 - uDim);
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => 'gh-chess-patch-v2';
  return mat;
}
export type PatchedMaterial = THREE.MeshStandardMaterial & { userData: { u: Record<string, THREE.IUniform> } };

/** the glass-lit-from-within look (builder C's pawns), for any piece */
function lightMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCore: { value: new THREE.Color(0.22, 0.48, 1.0).multiplyScalar(2.0) },
      uBody: { value: new THREE.Color(0.01, 0.04, 0.2) },
      uRim: { value: new THREE.Color(0.25, 0.5, 1.0).multiplyScalar(0.7) },
      uKey: { value: new THREE.Vector3(-0.45, 0.85, 0.3).normalize() },
      uGlow: { value: 1 },
      uHot: { value: 0 },
      uHeadY: { value: 0.8 },
      uDim: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWP; varying vec3 vWN; varying vec3 vLP;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; vLP = position;
        vWN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCore, uBody, uRim, uKey; uniform float uGlow, uHot, uHeadY, uDim;
      varying vec3 vWP; varying vec3 vWN; varying vec3 vLP;
      void main(){
        vec3 n = normalize(vWN); if(!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vWP);
        float ndv = clamp(dot(n, v), 0.0, 1.0);
        float h = vLP.y / max(uHeadY, 0.01);
        float bulb = exp(-pow(length(vLP - vec3(0.0, uHeadY, 0.0)), 2.0) / 0.012) * 1.6;
        float fil = exp(-dot(vLP.xz, vLP.xz) / 0.004) * smoothstep(0.05, 0.4, h);
        float f = vLP.y * 70.0; float fw = fwidth(f); float x = abs(fract(f) - 0.5);
        float key = clamp(dot(n, uKey), 0.0, 1.0);
        float ring = mix(0.12, 1.0 - smoothstep(0.06 - fw, 0.06 + fw, x), 1.0 - smoothstep(0.35, 0.8, fw));
        vec3 core = mix(uCore, vec3(1.5, 1.45, 1.4), uHot);
        vec3 col = uBody * (0.35 + 0.65 * ndv * ndv) * (1.0 + uHot * 3.0) * uGlow + core * (bulb + 0.35 * fil + 0.18) * uGlow;
        col *= 1.0 - 0.3 * ring;
        col += vec3(1.0, 0.96, 0.88) * ring * (0.02 + 0.2 * key * key);
        col += uRim * pow(max(1.0 - ndv, 0.0), 3.0) * (0.4 + 0.6 * uGlow);
        vec3 hv = normalize(uKey + v);
        col += vec3(1.0, 0.96, 0.88) * pow(clamp(dot(n, hv), 0.0, 1.0), 90.0) * 0.7;
        gl_FragColor = vec4(col * (1.0 - uDim), 1.0);
      }`,
  });
}

interface StyleMats {
  body: THREE.Material;
  accent: THREE.Material;
}
function styleMaterials(style: PieceStyle): StyleMats {
  if (style === 'light') {
    const body = lightMaterial();
    const accent = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.85, 1.6) });
    return { body, accent };
  }
  const phys = (color: THREE.Color, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) =>
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 0.14, ...o });
  if (style === 'ink') {
    const body = patch(phys(new THREE.Color(0x0e0f13), { roughness: 0.3, clearcoatRoughness: 0.14, envMapIntensity: 0.08 }), { rim: new THREE.Color(0.2, 0.42, 1), rimAmt: 0.22, glowCol: new THREE.Color(0.05, 0.12, 0.4), wood: WOOD.ink, card: STUDIO.piece, foot: true });
    const accent = patch(new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(0.24, 0.48, 1.0).multiplyScalar(1.7), roughness: 0.4, envMapIntensity: 0.05 }), { glowCol: new THREE.Color(0.24, 0.48, 1.0) });
    return { body, accent };
  }
  if (style === 'cream') {
    const body = patch(phys(GH.cream.clone(), { roughness: 0.4, clearcoat: 0.85 }), { rim: new THREE.Color(1, 0.92, 0.8), rimAmt: 0.06, glowCol: new THREE.Color(0.5, 0.4, 0.2), wood: WOOD.cream, card: STUDIO.piece, foot: true });
    const accent = patch(new THREE.MeshStandardMaterial({ color: GH.gold.clone(), metalness: 1, roughness: 0.28, envMapIntensity: 0.6 }), { card: STUDIO.metal, f0: GH.gold });
    return { body, accent };
  }
  if (style === 'red') {
    const body = patch(phys(GH.red.clone()), { rim: new THREE.Color(1, 0.4, 0.3), rimAmt: 0.08, glowCol: new THREE.Color(0.6, 0.08, 0.04), wood: WOOD.red, card: STUDIO.piece, foot: true });
    const accent = patch(new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.3, envMapIntensity: 0.12 }), {});
    return { body, accent };
  }
  const body = patch(new THREE.MeshPhysicalMaterial({ color: GH.copper.clone(), metalness: 1, roughness: 0.26, clearcoat: 0.4, envMapIntensity: 0.6 }), { glowCol: new THREE.Color(0.5, 0.3, 0.1), card: STUDIO.metal, f0: GH.copper, foot: true });
  const accent = patch(new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.4, envMapIntensity: 0.12 }), {});
  return { body, accent };
}

// ---------------------------------------------------------------- the piece
export interface PiecePose {
  pos: THREE.Vector3Like;
  lift: number;
  yaw: number;
  lean: number;
  leanYaw: number;
  topple: number;
  toppleYaw: number;
  scale: number;
  glow: number;
  dim: number;
  promote: number;
  visible: boolean;
  time: number;
}
const POSE0 = (): PiecePose => ({ pos: { x: 0, y: 0, z: 0 }, lift: 0, yaw: 0, lean: 0, leanYaw: 0, topple: 0, toppleYaw: 0, scale: 1, glow: 0, dim: 0, promote: 0, visible: true, time: 0 });

/** fallen-over rest angle (the piece lies on its collar, not flat) */
const REST: Record<PieceKind, number> = { K: 1.32, Q: 1.3, B: 1.27, N: 1.25, R: 1.33, P: 1.22 };

export class ChessPiece {
  readonly group = new THREE.Group();
  private tiltG = new THREE.Group();
  private inner = new THREE.Group();
  private parts: { body: THREE.Mesh; accent: THREE.Mesh; kind: PieceKind }[] = [];
  private mats: StyleMats[] = [];
  readonly promoteTo?: PieceKind;
  /** the last pose applied (read it for HUD / effects) */
  pose: PiecePose = POSE0();
  constructor(readonly kind: PieceKind, readonly style: PieceStyle, o: { promoteTo?: PieceKind } = {}) {
    this.promoteTo = o.promoteTo;
    this.group.add(this.tiltG);
    this.tiltG.add(this.inner);
    const kinds = [kind, ...(o.promoteTo ? [o.promoteTo] : [])];
    for (const k of kinds) {
      const g = pieceGeometry(k);
      const m = styleMaterials(style);
      this.mats.push(m);
      const body = new THREE.Mesh(g.body, m.body);
      const accent = new THREE.Mesh(g.accent, m.accent);
      body.castShadow = body.receiveShadow = style !== 'light';
      accent.castShadow = style !== 'light';
      if (k === 'N') {
        body.rotation.y = 0;
      }
      const holder = new THREE.Group();
      holder.add(body, accent);
      this.inner.add(holder);
      this.parts.push({ body, accent, kind: k });
    }
    if (this.parts[1]) this.parts[1].body.parent!.visible = false;
  }
  get height() {
    return PROFILES[this.kind].top;
  }
  set(p: Partial<PiecePose>) {
    const P = (this.pose = { ...POSE0(), ...p });
    this.group.visible = P.visible;
    if (!P.visible) return;
    this.group.position.set(P.pos.x, P.pos.y + P.lift, P.pos.z);
    this.group.scale.setScalar(P.scale);
    // topple: rotate about the foot's rim on the side it falls toward
    const kind = this.parts[1] && P.promote >= 0.5 ? this.parts[1].kind : this.kind;
    const rb = PROFILES[kind].pts[3][0];
    const th = P.topple * REST[kind] + P.lean;
    const dir = P.topple > 0 ? P.toppleYaw : P.leanYaw;
    const ax = new THREE.Vector3(Math.cos(dir), 0, -Math.sin(dir));
    const pivot = new THREE.Vector3(Math.sin(dir), 0, Math.cos(dir)).multiplyScalar(P.topple > 0 ? rb : 0);
    this.tiltG.position.copy(pivot);
    this.tiltG.quaternion.setFromAxisAngle(ax, th);
    this.inner.position.copy(pivot).multiplyScalar(-1);
    this.inner.rotation.y = P.yaw;
    // promotion: the pawn swells into light and the new piece grows out of it
    const pr = this.parts[1] ? clamp01(P.promote) : 0;
    const a = this.parts[0].body.parent!;
    a.visible = pr < 0.55;
    a.scale.set(1 + 0.5 * seg(pr, 0, 0.55), 1 + 0.9 * seg(pr, 0, 0.55), 1 + 0.5 * seg(pr, 0, 0.55));
    if (this.parts[1]) {
      const b = this.parts[1].body.parent!;
      b.visible = pr >= 0.45;
      const gk = easeOutBack(seg(pr, 0.45, 1), 2.2);
      b.scale.setScalar(Math.max(0.001, gk));
    }
    const foot = CONTACT.foot * (1 - clamp01((P.lift + Math.max(0, P.pos.y)) / CONTACT.release)) * (1 - clamp01(P.topple * 2));
    this.mats.forEach((m, i) => {
      const fu = (m.body.userData.u as U | undefined)?.uFoot;
      if (fu && m.body.userData.foot) fu.value = foot;
      const flash = i === 0 ? 2.5 * seg(pr, 0.1, 0.55) : 2.5 * (1 - seg(pr, 0.55, 1));
      const glow = P.glow + (this.parts[1] ? flash : 0);
      if (m.body instanceof THREE.ShaderMaterial) {
        m.body.uniforms.uGlow.value = 1 + 0.6 * glow;
        m.body.uniforms.uHot.value = clamp01(0.3 * glow);
        m.body.uniforms.uDim.value = P.dim;
        m.body.uniforms.uHeadY.value = PROFILES[this.parts[i].kind].head;
      } else {
        const u = (m.body as PatchedMaterial).userData.u;
        u.uGlow.value = glow * 0.45;
        u.uDim.value = P.dim * 0.85;
        u.uRimAmt.value = (this.style === 'ink' ? 0.22 : this.style === 'cream' ? 0.05 : 0.08) * (1 + glow);
      }
      const au = (m.accent as PatchedMaterial).userData?.u;
      if (au) {
        au.uGlow.value = glow * (this.style === 'ink' ? 1.1 : 0.6);
        au.uDim.value = P.dim * 0.8;
      }
    });
  }
  /** world-space anchor (call after set) */
  anchor(name: 'top' | 'head' | 'base' | 'center'): THREE.Vector3 {
    const kind = this.parts[1] && this.pose.promote >= 0.5 ? this.parts[1].kind : this.kind;
    const P = PROFILES[kind];
    const y = name === 'top' ? P.top + 0.06 : name === 'head' ? P.head : name === 'center' ? P.top * 0.5 : 0;
    this.group.updateWorldMatrix(true, true);
    return this.inner.localToWorld(new THREE.Vector3(0, y, 0));
  }
}

// ---------------------------------------------------------------- the board
export interface ChessBoardOpts {
  /** 'wood': padauk and ebony veneer under lacquer (VENEER); falls back to 'redblack' with `&ghwood=0` */
  squares?: 'redblack' | 'creamblack' | 'creamred' | 'wood';
  frame?: boolean;
  plinth?: boolean;
  labels?: boolean;
  /** 'leather': a stitched leather border with gilt letters (LEATHER); the default is the cream printed frame */
  border?: 'paper' | 'leather';
}

function frameTexture(): THREE.CanvasTexture {
  const W = 2048;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = W;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#EFE4CC';
  c.fillRect(0, 0, W, W);
  // paper tooth
  for (let i = 0; i < 9000; i++) {
    const x = hash(i * 1.7) * W;
    const y = hash(i * 3.1 + 7) * W;
    c.fillStyle = hash(i * 5.3) > 0.5 ? 'rgba(120,96,60,0.05)' : 'rgba(255,255,255,0.06)';
    c.fillRect(x, y, 2 + hash(i) * 5, 1 + hash(i * 9) * 2);
  }
  // inner rule (a printed black line around the squares)
  const half = BOARD.half + BOARD.frame;
  const px = (u: number) => ((u + half) / (2 * half)) * W;
  c.strokeStyle = '#15110D';
  c.lineWidth = 9;
  c.strokeRect(px(-BOARD.half - 0.12), px(-BOARD.half - 0.12), px(BOARD.half + 0.12) - px(-BOARD.half - 0.12), px(BOARD.half + 0.12) - px(-BOARD.half - 0.12));
  c.lineWidth = 3;
  c.strokeRect(px(-half + 0.08), px(-half + 0.08), px(half - 0.08) - px(-half + 0.08), px(half - 0.08) - px(-half + 0.08));
  c.fillStyle = '#15110D';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `800 ${Math.round(W * 0.03)}px "Big Shoulders Display"`;
  const files = CHESS.files;
  const ranks = CHESS.ranks;
  for (let i = 0; i < 8; i++) {
    const x = px(i - 3.5);
    c.fillText(files[i].toUpperCase(), x, px(BOARD.half + BOARD.frame * 0.47));
    c.save();
    c.translate(x, px(-BOARD.half - BOARD.frame * 0.47));
    c.rotate(Math.PI);
    c.fillText(files[i].toUpperCase(), 0, 0);
    c.restore();
    const z = px(3.5 - i);
    c.fillText(ranks[i], px(-BOARD.half - BOARD.frame * 0.47), z);
    c.save();
    c.translate(px(BOARD.half + BOARD.frame * 0.47), z);
    c.rotate(Math.PI);
    c.fillText(ranks[i], 0, 0);
    c.restore();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * LOOK (sweep 10 round 3): the chorus board's border as leather with a stitched edge and gilt letters
 * (ChessBoard `border: 'leather'`; `&ghrail=0` on the URL shows the cream printed frame again).
 */
export const LEATHER = {
  /** the hide, the thread, the gilt of the letters and the rule round the squares */
  hide: '#2c1711',
  thread: '#e4d6b2',
  gilt: '#c8a45a',
  /** a stitch's length and the gap to the next (board units), and how far the row sits in from the outer edge */
  stitch: 0.105,
  gap: 0.06,
  inset: 0.075,
  /** how far the pebble grain and the stitches stand up (the bump's scale), and the leather's gloss */
  bump: 2.2,
  roughness: 0.58,
};
function leatherTextures(labels: boolean): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const W = 2048;
  const mk = () => {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = W;
    return cv;
  };
  const cv = mk();
  const bv = mk();
  const c = cv.getContext('2d')!;
  const b = bv.getContext('2d')!;
  c.fillStyle = LEATHER.hide;
  c.fillRect(0, 0, W, W);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, W, W);
  const half = BOARD.half + BOARD.frame;
  const px = (u: number) => ((u + half) / (2 * half)) * W;
  const k = W / (2 * half);
  // pebble grain (only where the border shows)
  for (let i = 0; i < 90000; i++) {
    const x = hash(i * 1.7) * W;
    const y = hash(i * 3.1 + 7) * W;
    if (Math.max(Math.abs(x / W - 0.5), Math.abs(y / W - 0.5)) * 2 * half < BOARD.half - 0.03) continue;
    const r = 2.2 + hash(i * 5.3) * 3.8;
    c.fillStyle = hash(i * 7.7) > 0.55 ? 'rgba(255,214,190,0.04)' : 'rgba(0,0,0,0.12)';
    c.beginPath();
    c.arc(x, y, r, 0, 6.3);
    c.fill();
    b.fillStyle = hash(i * 2.3) > 0.4 ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)';
    b.beginPath();
    b.arc(x, y, r * 0.85, 0, 6.3);
    b.fill();
  }
  // the gilt rule round the squares, pressed in
  const ri = BOARD.half + 0.1;
  for (const [ctx, col, lw] of [[c, LEATHER.gilt, 6], [b, '#404040', 9]] as [CanvasRenderingContext2D, string, number][]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.strokeRect(px(-ri), px(-ri), px(ri) - px(-ri), px(ri) - px(-ri));
  }
  // the stitched edge: a pressed channel, then the stitches over it, each a hair aslant between two awl holes
  const ro = half - LEATHER.inset;
  b.strokeStyle = '#3c3c3c';
  b.lineWidth = 11;
  b.strokeRect(px(-ro), px(-ro), px(ro) - px(-ro), px(ro) - px(-ro));
  c.strokeStyle = 'rgba(0,0,0,0.35)';
  c.lineWidth = 11;
  c.strokeRect(px(-ro), px(-ro), px(ro) - px(-ro), px(ro) - px(-ro));
  const step = LEATHER.stitch + LEATHER.gap;
  const n = Math.floor((2 * ro - 0.1) / step);
  const s0 = -(n * step - LEATHER.gap) / 2;
  for (let side = 0; side < 4; side++) {
    for (const ctx of [c, b]) {
      ctx.save();
      ctx.translate(W / 2, W / 2);
      ctx.rotate((side * Math.PI) / 2);
      ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const x0 = (s0 + i * step) * k;
        const x1 = x0 + LEATHER.stitch * k;
        const y = ro * k;
        if (ctx === c) {
          ctx.fillStyle = 'rgba(0,0,0,0.7)';
          for (const xx of [x0, x1]) {
            ctx.beginPath();
            ctx.arc(xx, y, 4.2, 0, 6.3);
            ctx.fill();
          }
        }
        ctx.strokeStyle = ctx === c ? LEATHER.thread : '#f4f4f4';
        ctx.lineWidth = ctx === c ? 5 : 6;
        ctx.beginPath();
        ctx.moveTo(x0 + 1, y - 1.6);
        ctx.lineTo(x1 - 1, y + 1.6);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  if (labels) {
    c.fillStyle = LEATHER.gilt;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 ${Math.round(W * 0.027)}px "Big Shoulders Display"`;
    const files = CHESS.files;
    const ranks = CHESS.ranks;
    const at = BOARD.half + BOARD.frame * 0.44;
    for (let i = 0; i < 8; i++) {
      const x = px(i - 3.5);
      c.fillText(files[i].toUpperCase(), x, px(at));
      c.save();
      c.translate(x, px(-at));
      c.rotate(Math.PI);
      c.fillText(files[i].toUpperCase(), 0, 0);
      c.restore();
      const z = px(3.5 - i);
      c.fillText(ranks[i], px(-at), z);
      c.save();
      c.translate(px(at), z);
      c.rotate(Math.PI);
      c.fillText(ranks[i], 0, 0);
      c.restore();
    }
  }
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bump = new THREE.CanvasTexture(bv);
  bump.anisotropy = 8;
  return { map, bump };
}

export class ChessBoard {
  readonly group = new THREE.Group();
  readonly tiles: THREE.Mesh;
  private tileMat: THREE.MeshPhysicalMaterial;
  private marks = new Float32Array(64 * 3);
  private markU: { value: THREE.Vector3[] };
  private occU: { value: THREE.Vector4[] };
  private tileU: U;
  private frameMat?: THREE.MeshPhysicalMaterial;
  private plinthMat?: THREE.MeshPhysicalMaterial;
  constructor(o: ChessBoardOpts = {}) {
    const veneer = o.squares === 'wood' && lookFlag('ghwood');
    const pal = o.squares === 'wood' ? 'redblack' : (o.squares ?? 'redblack');
    const vp = lookIs('ghwood', '2') ? VENEER_MAPLE : VENEER;
    const [light, dark] = veneer
      ? [C(vp.light), C(vp.dark)]
      : pal === 'creamblack' ? [GH.cream, GH.black] : pal === 'creamred' ? [GH.cream, GH.red] : [GH.red, GH.black];
    // ---- 64 hand-cut tiles, one merged mesh, a tile index per vertex
    const parts: THREE.BufferGeometry[] = [];
    for (let f = 0; f < 8; f++)
      for (let r = 0; r < 8; r++) {
        const idx = r * 8 + f;
        const s = new THREE.Shape();
        const j = (k: number) => (hash(idx * 13.7 + k * 3.3) - 0.5) * 0.03;
        const h = 0.485;
        s.moveTo(-h + j(1), -h + j(2));
        s.lineTo(h + j(3), -h + j(4));
        s.lineTo(h + j(5), h + j(6));
        s.lineTo(-h + j(7), h + j(8));
        s.lineTo(-h + j(1), -h + j(2));
        const g = new THREE.ExtrudeGeometry(s, { depth: BOARD.tileH, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
        g.rotateX(-Math.PI / 2);
        g.rotateY((hash(idx * 7.1) - 0.5) * 0.012);
        const c = sq(sqName(f, r));
        g.translate(c.x, -BOARD.tileH, c.z);
        const n = g.getAttribute('position').count;
        const isDark = (f + r) % 2 === 0;
        const col = veneer ? (isDark ? dark : light).clone().lerp(C(isDark ? vp.dark2 : vp.light2), hash(idx * 4.3 + 1.7)) : isDark ? dark : light;
        const cols = new Float32Array(n * 3);
        const tint = 0.94 + 0.08 * hash(idx * 2.9);
        for (let i = 0; i < n; i++) cols.set([col.r * tint, col.g * tint, col.b * tint], i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        g.setAttribute('aTile', new THREE.BufferAttribute(new Float32Array(n).fill(idx), 1));
        g.deleteAttribute('uv');
        parts.push(g);
      }
    const tg = mergeGeometries(parts, false)!;
    // lacquered inlay: each square a veneer under clear lacquer, its grain turned a quarter from its neighbours
    this.tileMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.05 });
    this.markU = { value: Array.from({ length: 64 }, () => new THREE.Vector3()) };
    this.occU = { value: Array.from({ length: 32 }, () => new THREE.Vector4(0, 0, 1, 0)) };
    const tu: U = { uMark: this.markU, uOcc: this.occU, ...studioUniforms(STUDIO.tile, STUDIO.softBoard) };
    tu.uSheen = { value: new THREE.Vector2(0, 0.6) };
    tu.uCardRim.value = STUDIO.tileRim;
    this.tileU = tu;
    this.tileMat.userData.u = tu;
    this.tileMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, tu);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nattribute float aTile; varying vec3 vMark; varying vec3 vObjP; varying float vTile; uniform vec3 uMark[64]; ${STUDIO_VERT_PARS}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvMark = uMark[int(aTile + 0.5)]; vObjP = position; vTile = aTile; ${STUDIO_VERT}`);
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vMark; varying vec3 vObjP; varying float vTile;
          uniform vec4 uOcc[32]; uniform vec2 uSheen;
          ${STUDIO_PARS}
          float gth(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
          float gtn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
            return mix(mix(gth(i), gth(i+vec2(1,0)), f.x), mix(gth(i+vec2(0,1)), gth(i+vec2(1,1)), f.x), f.y); }`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float gTi = floor(vTile + 0.5);
          float gTh = gth(vec2(gTi, 7.3));
          float gLt = step(0.5, mod(floor(gTi / 8.0) + mod(gTi, 8.0), 2.0));
          vec2 gp = gLt > 0.5 ? vObjP.xz : vObjP.zx;
          ${veneer ? /* glsl */ `
          // a veneer cut from its own part of the plank: its own place in the grain, a few degrees off true
          float gA = (gTh - 0.5) * ${(VENEER.skew * 2).toFixed(4)};
          gp = mat2(cos(gA), -sin(gA), sin(gA), cos(gA)) * gp + vec2(gTh * 31.0, fract(gTh * 13.7) * 17.0);
          float gfw = fwidth(gp.x * 70.0);
          // growth rings: bands across the grain that wander slowly along it; the late wood is a thin dark line
          float gW = (gtn(gp * vec2(1.1, 0.2)) - 0.5) * 2.0 + (gtn(gp * vec2(3.6, 0.65)) - 0.5) * 0.6;
          float gR = (gp.x + gW * ${VENEER.wander.toFixed(4)}) * ${VENEER.rings.toFixed(4)};
          float gFr = fract(gR);
          float gRing = smoothstep(0.0, 0.82, gFr) * (1.0 - smoothstep(0.88, 1.0, gFr));
          gRing = mix(gRing, 0.42, smoothstep(0.3, 0.8, fwidth(gR)));
          float gFib = mix(gtn(gp * vec2(70.0, 2.6)), 0.5, smoothstep(0.6, 1.6, gfw)) * 0.6 + mix(gtn(gp * vec2(230.0, 8.0)), 0.5, smoothstep(0.18, 0.5, gfw)) * 0.4;
          float gPor = smoothstep(0.7, 0.84, gtn(gp * vec2(120.0, 5.5) + 9.0)) * (1.0 - smoothstep(0.35, 0.9, gfw));
          float gSt = (gtn(gp * vec2(2.4, 0.3) + 3.0) - 0.5) * ${(VENEER.streak * 2).toFixed(4)};
          float gWd = 1.0 + gSt - mix(${VENEER.ringDepth[1].toFixed(3)}, ${VENEER.ringDepth[0].toFixed(3)}, gLt) * (gRing - 0.42)
            - mix(${VENEER.fibre[1].toFixed(3)}, ${VENEER.fibre[0].toFixed(3)}, gLt) * (gFib - 0.5) * 2.0
            - mix(${VENEER.pores[1].toFixed(3)}, ${VENEER.pores[0].toFixed(3)}, gLt) * gPor;
          // the late wood is redder as well as darker
          diffuseColor.rgb *= max(vec3(0.0), gWd * mix(vec3(1.0), vec3(1.0, 0.8, 0.62), gRing * 0.7)) * (1.0 - ${(VENEER.tone / 2).toFixed(4)} + ${VENEER.tone.toFixed(4)} * fract(gTh * 5.77));` : /* glsl */ `
          gp += gTh * 31.0;
          float gfw = fwidth(gp.x * 70.0);
          float fb = mix(gtn(gp * vec2(70.0, 5.0)), 0.5, smoothstep(0.6, 1.6, gfw)) * 0.6 + mix(gtn(gp * vec2(230.0, 18.0)), 0.5, smoothstep(0.18, 0.5, gfw)) * 0.4;
          diffuseColor.rgb *= (0.9 + 0.2 * fb) * (0.96 + 0.08 * gTh);`}
          // contact: the board darkens at every foot
          float gOcc = 1.0;
          for(int i = 0; i < 32; i++){
            vec4 oc = uOcc[i];
            if(oc.w > 0.0){ float od = length(vObjP.xz - oc.xy) / oc.z; float ok = 1.0 - smoothstep(0.85, ${CONTACT.reach.toFixed(2)}, od); gOcc *= 1.0 - oc.w * ok * ok; }
          }
          diffuseColor.rgb *= gOcc;`,
        )
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vMark;')
        .replace(
          '#include <opaque_fragment>',
          `{
            vec3 gN = inverseTransformDirection(normal, viewMatrix);
            gN.xz += (vec2(gtn(vObjP.xz * 2.3 + gTh * 17.0), gtn(vObjP.xz * 2.3 + 31.0 + gTh * 5.0)) - 0.5) * ${(LACQUER.wave * 2).toFixed(4)} + (vec2(gTh, fract(gTh * 7.31)) - 0.5) * ${(LACQUER.tilt * 2).toFixed(4)};
            gN = normalize(gN);
            outgoingLight += ghStudio(gN) * gOcc;
            ${veneer ? /* glsl */ `
            if(uSheen.x > 0.0){
              vec3 gV = normalize(cameraPosition - vWP);
              vec3 gR = reflect(-gV, gN);
              float gEl = asin(clamp(gR.y, -1.0, 1.0));
              float gB = (1.0 - smoothstep(${((VENEER.sheen.tall - VENEER.sheen.soft / 2) * RAD).toFixed(4)}, ${((VENEER.sheen.tall + VENEER.sheen.soft / 2) * RAD).toFixed(4)}, abs(gEl - uSheen.y)))
                * (1.0 - smoothstep(${((VENEER.sheen.wide - 15) * RAD).toFixed(4)}, ${((VENEER.sheen.wide + 15) * RAD).toFixed(4)}, abs(atan(gR.x, -gR.z))));
              // the pieces' own soft reflections stand in the band
              vec2 gD = normalize(gR.xz + vec2(1e-5));
              float gTan = gR.y / max(1e-3, length(gR.xz));
              float gCut = 1.0;
              for(int i = 0; i < 32; i++){
                vec4 oc = uOcc[i];
                if(oc.w > 0.0){
                  vec2 gq = oc.xy - vObjP.xz;
                  float gt = dot(gq, gD);
                  float gl = length(gq - gD * gt);
                  gCut *= 1.0 - ${VENEER.sheen.pieces.toFixed(3)} * step(0.0, gt) * (1.0 - smoothstep(oc.z * 0.55, oc.z * 1.25, gl)) * (1.0 - smoothstep(oc.z * 2.6, oc.z * 4.2, gt * gTan));
                }
              }
              float gFr = min(0.04 + 0.96 * pow(1.0 - clamp(dot(gN, gV), 0.0, 1.0), 5.0), ${STUDIO.maxF.toFixed(3)});
              outgoingLight += uCkC * (gB * gCut * gFr * uSheen.x * ${(VENEER.sheen.level * lookNum('ghsheen', 1)).toFixed(4)}) * gOcc;
            }` : ''}
          }
          #include <opaque_fragment>`,
        );
    };
    this.tileMat.customProgramCacheKey = () => (veneer ? 'gh-chess-tiles-v3-wood' : 'gh-chess-tiles-v2');
    this.tiles = new THREE.Mesh(tg, this.tileMat);
    this.tiles.receiveShadow = true;
    this.group.add(this.tiles);
    const half = BOARD.half + BOARD.frame;
    if (o.frame !== false) {
      // the cream frame (printed files and ranks), a hair below the tiles
      const fg = new THREE.BoxGeometry(half * 2, 0.08, half * 2);
      fg.translate(0, -BOARD.tileH - 0.04 + 0.004, 0);
      if (o.border === 'leather' && lookFlag('ghrail')) {
        const lt = leatherTextures(o.labels !== false);
        this.frameMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: lt.map, bumpMap: lt.bump, bumpScale: LEATHER.bump, roughness: LEATHER.roughness, envMapIntensity: 0.03 });
      } else
        this.frameMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: o.labels === false ? null : frameTexture(), roughness: 0.7, clearcoat: 0.15, envMapIntensity: 0.03 });
      patch(this.frameMat, { card: STUDIO.frame, soft: STUDIO.softBoard });
      const fm = new THREE.Mesh(fg, [this.frameMat, this.frameMat, this.frameMat, this.frameMat, this.frameMat, this.frameMat]);
      fm.receiveShadow = true;
      fm.castShadow = true;
      this.group.add(fm);
    }
    if (o.plinth !== false) {
      const p = half + 0.12;
      const s = new THREE.Shape();
      s.moveTo(-p, -p);
      s.lineTo(p, -p);
      s.lineTo(p, p);
      s.lineTo(-p, p);
      s.lineTo(-p, -p);
      const pg = new THREE.ExtrudeGeometry(s, { depth: BOARD.plinthH - 0.04, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 });
      pg.rotateX(-Math.PI / 2);
      pg.translate(0, -BOARD.tileH - 0.08 - BOARD.plinthH + 0.01, 0);
      this.plinthMat = new THREE.MeshPhysicalMaterial({ color: GH.red.clone().multiplyScalar(0.85), roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.12 });
      patch(this.plinthMat, { card: STUDIO.plinth, soft: STUDIO.softBoard });
      const pm = new THREE.Mesh(pg, this.plinthMat);
      pm.receiveShadow = true;
      pm.castShadow = true;
      this.group.add(pm);
    }
  }
  /** the contact shadow under piece i (board space): its foot radius and how dark (0 = none) */
  contact(i: number, x: number, z: number, radius: number, amount: number) {
    if (i < 32) this.occU.value[i].set(x, z, Math.max(0.01, radius), amount);
  }
  clearContacts() {
    for (const v of this.occU.value) v.w = 0;
  }
  /** add light to a square (accumulates until clearMarks) */
  mark(name: string, color: THREE.Color, amount: number) {
    if (amount <= 0) return;
    const i = rankOf(name) * 8 + fileOf(name);
    if (i < 0 || i > 63) return;
    this.marks[i * 3] += color.r * amount;
    this.marks[i * 3 + 1] += color.g * amount;
    this.marks[i * 3 + 2] += color.b * amount;
  }
  clearMarks() {
    this.marks.fill(0);
  }
  /** every sub-frame (after marks): uploads marks, sets dim */
  set(p: { dim?: number; time?: number; sheen?: { gain: number; rise: number } } = {}) {
    for (let i = 0; i < 64; i++) this.markU.value[i].set(this.marks[i * 3], this.marks[i * 3 + 1], this.marks[i * 3 + 2]);
    const d = 1 - (p.dim ?? 0);
    this.tileMat.color.setScalar(d);
    this.tileU.uCard.value = STUDIO.tile * d;
    (this.tileU.uSheen.value as THREE.Vector2).set((p.sheen?.gain ?? 0) * d, (p.sheen?.rise ?? 35) * RAD);
    if (this.frameMat) (this.frameMat.userData.u as U).uCard.value = STUDIO.frame * d;
    if (this.plinthMat) (this.plinthMat.userData.u as U).uCard.value = STUDIO.plinth * d;
    this.frameMat?.color.setScalar(d);
    this.plinthMat?.color.copy(GH.red).multiplyScalar(0.85 * d);
  }
}

// ---------------------------------------------------------------- the game
export interface Move {
  from: string;
  to: string;
  /** the moment the piece lands */
  t: number;
  dur?: number;
  style?: 'slide' | 'hop';
  promote?: PieceKind;
}
export interface Topple {
  sq: string;
  t: number;
  dir?: number;
}
interface Resolved {
  id: string;
  from: string;
  to: string;
  t0: number;
  t: number;
  style: 'slide' | 'hop';
  victim?: string;
  promote?: PieceKind;
}

export interface ChessGameOpts {
  position: string;
  white?: PieceStyle;
  black?: PieceStyle;
  board?: ChessBoardOpts | false;
  moves?: Move[];
  topples?: Topple[];
  /** per-piece style overrides by start square, e.g. { e2: 'light' } */
  styles?: Record<string, PieceStyle>;
  /** pass cin.envMap: applied to every material (see applyEnv) */
  env?: THREE.Texture;
}

/** a capture: the victim is knocked off when the mover's centre is this close (units, on the board) to the victim's
 *  square: two bases touching (a hop lands from above, so later) */
const CAPTURE_CONTACT = 0.52;
const CAPTURE_CONTACT_HOP = 0.3;

export class ChessGame {
  readonly group = new THREE.Group();
  readonly board?: ChessBoard;
  readonly pieces = new Map<string, ChessPiece>();
  private start = new Map<string, string>();
  private res: Resolved[] = [];
  private topp: { id: string; t: number; dir: number }[] = [];
  private env?: THREE.Texture;
  private studio?: Studio;
  /** the lacquer reflects this rig's cards (ChessLights.studio); also for pieces made later */
  setStudio(S: Studio) {
    this.studio = S;
    attachStudio(this.group, S);
  }
  constructor(o: ChessGameOpts) {
    if (o.board !== false) {
      this.board = new ChessBoard(o.board || {});
      this.group.add(this.board.group);
    }
    const rows = o.position.split(' ')[0].split('/');
    // pawns that will promote need both meshes: scan the moves first
    const promo = new Map<string, PieceKind>();
    rows.forEach((row, ri) => {
      let f = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) {
          f += Number(ch);
          continue;
        }
        const name = sqName(f, 7 - ri);
        const kind = ch.toUpperCase() as PieceKind;
        const white = ch === ch.toUpperCase();
        const style = o.styles?.[name] ?? (white ? o.white ?? 'ink' : o.black ?? 'cream');
        this.start.set(name, name);
        this.pieces.set(name, new ChessPiece(kind, style));
        (this.pieces.get(name)! as ChessPiece & { white?: boolean }).white = white;
        f++;
      }
    });
    this.env = o.env;
    if (o.moves) this.setMoves(o.moves, o.topples);
    for (const p of this.pieces.values()) this.group.add(p.group);
    if (o.env) applyEnv(this.group, o.env);
    void promo;
  }
  /** (re)build the timeline; call in setup (pawns that promote get their new mesh here) */
  setMoves(moves: Move[], topples: Topple[] = []) {
    const occ = new Map<string, string>();
    for (const id of this.pieces.keys()) occ.set(id, id);
    const sorted = [...moves].sort((a, b) => a.t - b.t);
    this.res = [];
    for (const m of sorted) {
      const id = occ.get(m.from);
      if (!id) {
        console.warn(`gh-chess: no piece on ${m.from} for move to ${m.to}`);
        continue;
      }
      const victim = occ.get(m.to);
      occ.delete(m.from);
      occ.set(m.to, id);
      const p = this.pieces.get(id)!;
      const style = m.style ?? (p.kind === 'N' ? 'hop' : 'slide');
      const dur = m.dur ?? (style === 'hop' ? 0.42 : 0.38);
      this.res.push({ id, from: m.from, to: m.to, t0: m.t - dur, t: m.t, style, victim, promote: m.promote });
      if (m.promote && !p.promoteTo) {
        const np = new ChessPiece(p.kind, p.style, { promoteTo: m.promote });
        (np as ChessPiece & { white?: boolean }).white = (p as ChessPiece & { white?: boolean }).white;
        this.group.remove(p.group);
        this.pieces.set(id, np);
        this.group.add(np.group);
        if (this.env) applyEnv(np.group, this.env);
        if (this.studio) attachStudio(np.group, this.studio);
      }
    }
    this.topp = [];
    for (const tp of topples) {
      // whoever stands on sq at that time
      let id: string | undefined;
      for (const [pid] of this.pieces) if (this.squareOf(pid, tp.t) === tp.sq) id = pid;
      if (id) this.topp.push({ id, t: tp.t, dir: tp.dir ?? 0 });
    }
  }
  piece(id: string) {
    return this.pieces.get(id)!;
  }
  moveAt(i: number) {
    return this.res[i];
  }
  /** the square a piece stands on (or is heading to) at t */
  squareOf(id: string, t: number): string {
    let s = id;
    for (const r of this.res) if (r.id === id && t >= r.t0) s = r.to;
    return s;
  }
  private capturedAt(id: string): Resolved | undefined {
    return this.res.find((r) => r.victim === id);
  }
  /** when a capturing mover reaches its victim (sweep 7): the victim is knocked off from then, so the mover never
   *  glides into it (r3 knocked it on the landing time, after the mover had slid through its base) */
  private contactT(r: Resolved): number {
    const a = sq(r.from);
    const b = sq(r.to);
    const L = a.distanceTo(b);
    const reach = r.style === 'hop' ? CAPTURE_CONTACT_HOP : CAPTURE_CONTACT;
    if (L <= reach) return r.t0;
    for (let i = 0; i <= 80; i++) {
      const u = i / 80;
      const e = r.style === 'hop' ? easeInOut(u) : easeInOut(clamp01(u * 1.05));
      if ((1 - e) * L <= reach) return r.t0 + (r.t - r.t0) * u;
    }
    return r.t;
  }
  /** board-space position of a piece at t (before mods; knocked-off pieces fly) */
  posOf(id: string, t: number): THREE.Vector3 {
    return this.poseOf(id, t).pos as THREE.Vector3;
  }
  /** what a piece covers on the board at t (board space; before mods): its foot's centre (x, z), and, once it tips
   *  over, how far its body reaches along the board from there (reach, toward dir: 0 = +z) and its body's radius;
   *  lift = how high its foot is off the board (a captured piece flies off). Sweep 7: the agents keep clear of a
   *  toppled king's whole body, not just its square */
  footprint(id: string, t: number) {
    const P = this.poseOf(id, t);
    const piece = this.pieces.get(id)!;
    const kind = piece.kind;
    const pr = PROFILES[kind];
    const th = P.topple * REST[kind];
    const reach = P.topple > 0 ? (pr.pts[3][0] * (1 - Math.cos(th)) + pr.top * Math.sin(th)) * P.scale : 0;
    return { x: P.pos.x, z: P.pos.z, dir: P.toppleYaw, reach, body: 0.21 * P.scale, foot: pr.pts[3][0] * P.scale, lift: P.lift, visible: P.visible };
  }
  private poseOf(id: string, t: number): PiecePose {
    const P = POSE0();
    P.time = t;
    const p = this.pieces.get(id)!;
    let at = sq(id);
    let cur: Resolved | undefined;
    for (const r of this.res) {
      if (r.id !== id) continue;
      if (t >= r.t) at = sq(r.to);
      else if (t >= r.t0) cur = r;
    }
    const white = (p as ChessPiece & { white?: boolean }).white;
    P.yaw = p.kind === 'N' ? (white ? Math.PI / 4 : -Math.PI * 0.75) : 0;
    if (cur) {
      const a = sq(cur.from);
      const b = sq(cur.to);
      const u = seg(t, cur.t0, cur.t);
      const dir = Math.atan2(b.x - a.x, b.z - a.z);
      if (cur.style === 'hop') {
        const e = easeInOut(u);
        at = a.clone().lerp(b, e);
        P.lift = Math.sin(Math.PI * u) * (0.55 + 0.1 * a.distanceTo(b));
        P.lean = 0.25 * Math.sin(Math.PI * u) * (1 - 2 * u);
      } else {
        // slide: anticipation, glide, land on t
        const e = easeInOut(clamp01(u * 1.05));
        at = a.clone().lerp(b, e);
        P.lift = 0.07 * Math.sin(Math.PI * u);
        P.lean = 0.22 * Math.sin(Math.PI * Math.min(1, u * 1.15));
      }
      P.leanYaw = dir;
      P.glow = 0.6 * Math.sin(Math.PI * u);
    }
    // landing bounce and settle
    for (const r of this.res) {
      if (r.id !== id || t < r.t) continue;
      const k = t - r.t;
      if (k < 0.5) {
        P.lift += Math.max(0, Math.sin(k * 26) * Math.exp(-k * 11)) * 0.06;
        const dir = Math.atan2(sq(r.to).x - sq(r.from).x, sq(r.to).z - sq(r.from).z);
        P.lean -= 0.12 * Math.sin(k * 20) * Math.exp(-k * 9);
        P.leanYaw = dir;
        P.glow += 1.2 * Math.exp(-k * 6);
      }
      if (r.promote) P.promote = clamp01((t - r.t) / 0.7);
    }
    // captured: knocked off along the capturing move
    const cap = this.capturedAt(id);
    const tc = cap ? this.contactT(cap) : Infinity;
    if (cap && t >= tc) {
      const k = t - tc;
      const a = sq(cap.from);
      const b = sq(cap.to);
      const d = b.clone().sub(a).setY(0).normalize();
      const side = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(0.35 * (hash(id.charCodeAt(0) + id.charCodeAt(1)) - 0.5));
      const v = 5.5;
      at = b.clone().addScaledVector(d.add(side).normalize(), v * k);
      P.lift = Math.max(-BOARD.plinthH - 0.1, 2.6 * k - 9.8 * k * k);
      P.topple = clamp01(k * 3);
      P.toppleYaw = Math.atan2(d.x, d.z);
      P.lean = k * 9;
      P.visible = k < 1.2;
    }
    // topples (checkmate)
    for (const tp of this.topp) {
      if (tp.id !== id || t < tp.t) continue;
      const k = t - tp.t;
      const fall = Math.min(1, Math.pow(k / 0.42, 2));
      const bounce = k > 0.42 ? 0.1 * Math.abs(Math.sin((k - 0.42) * 14)) * Math.exp(-(k - 0.42) * 7) : 0;
      P.topple = fall - bounce;
      P.toppleYaw = tp.dir;
    }
    P.pos = at;
    return P;
  }
  /** pose every piece for time t; mod may edit a pose before it is applied */
  pose(t: number, mod?: (id: string, p: PiecePose) => void) {
    this.board?.clearContacts();
    let i = 0;
    for (const [id, piece] of this.pieces) {
      const P = this.poseOf(id, t);
      mod?.(id, P);
      piece.set(P);
      // the contact shadow at its foot (none under glass lit from within)
      if (this.board && P.visible && piece.style !== 'light') {
        const up = clamp01((P.lift + Math.max(0, P.pos.y)) / CONTACT.release);
        this.board.contact(i, P.pos.x, P.pos.z, PROFILES[piece.kind].pts[3][0] * P.scale, CONTACT.board * (1 - up) * (1 - 0.5 * clamp01(P.topple)) * (1 - clamp01(P.dim)));
      }
      i++;
    }
  }
}

// ---------------------------------------------------------------- arrows
export class ChessArrow {
  readonly group = new THREE.Group();
  private shaft: THREE.Mesh;
  private head: THREE.Mesh;
  private mat: THREE.MeshStandardMaterial;
  private base: THREE.Color;
  constructor(color: THREE.Color, readonly o: { width?: number; head?: number; glow?: number } = {}) {
    const w = o.width ?? 0.16;
    const hd = o.head ?? 0.34;
    this.base = color.clone();
    this.mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: color.clone().multiplyScalar(o.glow ?? 0.6), transparent: true, envMapIntensity: 0.05 });
    const sg = new THREE.BoxGeometry(1, 0.016, w);
    sg.translate(0.5, 0.008, 0);
    this.shaft = new THREE.Mesh(sg, this.mat);
    const hs = new THREE.Shape();
    hs.moveTo(0, -hd * 0.62);
    hs.lineTo(hd, 0);
    hs.lineTo(0, hd * 0.62);
    hs.lineTo(0, -hd * 0.62);
    const hg = new THREE.ExtrudeGeometry(hs, { depth: 0.016, bevelEnabled: false });
    hg.rotateX(Math.PI / 2);
    hg.translate(0, 0.016, 0);
    this.head = new THREE.Mesh(hg, this.mat);
    this.shaft.receiveShadow = this.head.receiveShadow = true;
    this.group.add(this.shaft, this.head);
  }
  set(p: { from: string | THREE.Vector3; to: string | THREE.Vector3; grow?: number; alpha?: number; lift?: number; glow?: number }) {
    const a = typeof p.from === 'string' ? sq(p.from) : p.from.clone();
    const b = typeof p.to === 'string' ? sq(p.to) : p.to.clone();
    const g = clamp01(p.grow ?? 1);
    const alpha = p.alpha ?? 1;
    this.group.visible = g > 0.001 && alpha > 0.001;
    if (!this.group.visible) return;
    const d = b.clone().sub(a);
    const L = d.length();
    const ang = Math.atan2(-d.z, d.x);
    const hd = this.o.head ?? 0.34;
    const start = 0.3;
    const len = Math.max(0.001, (L - start - 0.18) * g);
    this.group.position.set(a.x, (p.lift ?? 0.004) + a.y, a.z);
    this.group.rotation.set(0, ang, 0);
    this.shaft.position.x = start;
    this.shaft.scale.x = Math.max(0.001, len - hd * 0.6);
    this.head.position.x = start + len - hd * 0.6;
    this.mat.opacity = alpha;
    this.mat.emissive.copy(this.base).multiplyScalar(this.o.glow ?? 0.6).multiplyScalar(1 + (p.glow ?? 0));
  }
}

// ---------------------------------------------------------------- tags
export class ChessTag {
  readonly group = new THREE.Group();
  readonly text: Text3D;
  private plate: THREE.Mesh;
  private plateMat: THREE.MeshPhysicalMaterial;
  private ink: THREE.Color;
  constructor(str: string, o: { color?: THREE.Color; ink?: THREE.Color; size?: number } = {}) {
    const size = o.size ?? 0.2;
    this.ink = (o.ink ?? new THREE.Color(0x15110d)).clone();
    this.text = text3d(str, { font: 'display', size, color: this.ink, anchorX: 'center', anchorY: 'middle', letterSpacing: 0.06 });
    this.text.position.z = 0.012;
    this.plateMat = new THREE.MeshPhysicalMaterial({ color: o.color ?? GH.cream.clone(), roughness: 0.5, clearcoat: 0.6, metalness: 0, envMapIntensity: 0.06 });
    const w = Math.max(0.6, str.length * size * 0.48 + size * 1.2);
    const h = size * 1.75;
    const pg = new THREE.BoxGeometry(w, h, 0.02);
    this.plate = new THREE.Mesh(pg, this.plateMat);
    this.plate.castShadow = true;
    this.plate.receiveShadow = true;
    this.group.add(this.plate, this.text);
  }
  set(p: { pos: THREE.Vector3Like; yaw?: number; tilt?: number; show?: number; glow?: number; scale?: number }) {
    const s = clamp01(p.show ?? 1);
    this.group.visible = s > 0.001;
    if (!this.group.visible) return;
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.set(p.tilt ?? 0, p.yaw ?? 0, 0, 'YXZ');
    const pop = easeOutBack(s, 2.0);
    this.group.scale.setScalar(Math.max(0.001, pop * (p.scale ?? 1)));
    this.plateMat.emissive.copy(GH.cream).multiplyScalar(0.25 * (p.glow ?? 0));
  }
}

// ---------------------------------------------------------------- light
let shadowsOn = false;
/** PCF shadow maps on the shared renderer (idempotent; lights without castShadow cost nothing) */
export function enableShadows(r: THREE.WebGLRenderer) {
  if (shadowsOn && r.shadowMap.enabled) return;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  shadowsOn = true;
}

function goboTexture(slats: number, open: number): THREE.DataTexture {
  const N = 256;
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = x / (N - 1) - 0.5;
      const v = y / (N - 1) - 0.5;
      const r = Math.hypot(u, v) * 2;
      // the slats of a venetian blind, a hair soft
      const s = (v + 0.5) * slats;
      const f = Math.abs((s % 1) - 0.5) * 2;
      const slat = open >= 1 ? 1 : 1 - (1 - open) * (1 - Math.min(1, Math.max(0, (f - 0.42) / 0.16)));
      // a frame bar down the middle (the window's mullion), faint
      const mull = open >= 1 ? 1 : 1 - 0.85 * (1 - open) * Math.max(0, 1 - Math.abs(u) / 0.012);
      const edge = Math.max(0, Math.min(1, (1 - r) / 0.15));
      const val = Math.round(255 * slat * mull * edge);
      d.set([val, val, val, 255], (y * N + x) * 4);
    }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.colorSpace = THREE.NoColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export interface SpotSpec {
  pos: THREE.Vector3Like;
  target: THREE.Vector3Like;
  color?: THREE.ColorRepresentation;
  power?: number;
  angle?: number;
  penumbra?: number;
}
export interface LightSet {
  key?: SpotSpec & { blinds?: number; soft?: number };
  rim?: SpotSpec;
  fill?: number;
  fillColor?: THREE.ColorRepresentation;
  sweep?: SpotSpec[];
  /** the current sub-frame (k, n) for soft shadows */
  sub?: { k: number; n: number };
}

const GOLD_ANGLE = Math.PI * (3 - Math.sqrt(5));

export class ChessLights {
  readonly group = new THREE.Group();
  readonly key: THREE.SpotLight;
  readonly rim: THREE.SpotLight;
  readonly fill: THREE.HemisphereLight;
  readonly sweeps: THREE.SpotLight[] = [];
  private gobos: THREE.DataTexture[];
  /** the light cards the lacquer reflects; they follow the key and the rim (game.setStudio(lights.studio)) */
  readonly studio = new Studio();
  constructor(r: THREE.WebGLRenderer, o: { sweeps?: number; shadowSize?: number } = {}) {
    enableShadows(r);
    this.gobos = [0, 0.25, 0.5, 0.75, 1].map((open) => goboTexture(11, open));
    this.key = new THREE.SpotLight(0xfff1dc, 300, 0, 0.5, 0.35, 2);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(o.shadowSize ?? 2048, o.shadowSize ?? 2048);
    this.key.shadow.bias = -0.00025;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 60;
    this.key.map = this.gobos[0];
    this.rim = new THREE.SpotLight(0x5a8cff, 200, 0, 0.6, 0.6, 2);
    this.fill = new THREE.HemisphereLight(0x262a33, 0x0c0706, 0.2);
    this.group.add(this.key, this.key.target, this.rim, this.rim.target, this.fill);
    for (let i = 0; i < (o.sweeps ?? 2); i++) {
      const s = new THREE.SpotLight(0xffe6c8, 0, 0, 0.18, 0.5, 2);
      this.sweeps.push(s);
      this.group.add(s, s.target);
    }
  }
  set(p: LightSet) {
    const spot = (L: THREE.SpotLight, s: SpotSpec | undefined) => {
      if (!s) {
        L.intensity = 0;
        return;
      }
      L.position.set(s.pos.x, s.pos.y, s.pos.z);
      L.target.position.set(s.target.x, s.target.y, s.target.z);
      if (s.color !== undefined) L.color.set(s.color as THREE.ColorRepresentation);
      L.intensity = s.power ?? L.intensity;
      if (s.angle !== undefined) L.angle = s.angle;
      if (s.penumbra !== undefined) L.penumbra = s.penumbra;
      L.target.updateMatrixWorld();
    };
    spot(this.key, p.key);
    const E = (s: SpotSpec) => (s.power ?? 0) / Math.max(1e-3, (s.pos.x - s.target.x) ** 2 + (s.pos.y - s.target.y) ** 2 + (s.pos.z - s.target.z) ** 2);
    if (p.key) this.studio.card('key', p.key.pos, p.key.target, p.key.color ?? this.key.color, E(p.key), 1 - STUDIO.slatDepth * clamp01(p.key.blinds ?? 0));
    else this.studio.keyC.setScalar(0);
    if (p.rim) this.studio.card('rim', p.rim.pos, p.rim.target, p.rim.color ?? this.rim.color, E(p.rim));
    else this.studio.rimC.setScalar(0);
    if (p.key) {
      // soft shadows: the key wobbles over a small disc, one position per sub-frame
      const soft = p.key.soft ?? 0.35;
      if (p.sub && p.sub.n > 1 && soft > 0) {
        const k = p.sub.k;
        const rr = Math.sqrt((k + 0.5) / p.sub.n) * soft;
        const th = k * GOLD_ANGLE + 1.3;
        const d = new THREE.Vector3().subVectors(this.key.target.position, this.key.position).normalize();
        const a = new THREE.Vector3(0, 1, 0).cross(d).normalize();
        const b = d.clone().cross(a).normalize();
        this.key.position.addScaledVector(a, Math.cos(th) * rr).addScaledVector(b, Math.sin(th) * rr);
      }
      const bl = clamp01(p.key.blinds ?? 0);
      this.key.map = this.gobos[Math.round((1 - bl) * 4)];
    }
    spot(this.rim, p.rim);
    this.fill.intensity = p.fill ?? 0.2;
    if (p.fillColor !== undefined) this.fill.color.set(p.fillColor as THREE.ColorRepresentation);
    this.sweeps.forEach((s, i) => spot(s, p.sweep?.[i]));
  }
}

// ---------------------------------------------------------------- haze beams
export class SpotBeam {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  constructor() {
    const g = new THREE.CylinderGeometry(0.02, 1, 1, 48, 12, true);
    g.translate(0, -0.5, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(1, 0.95, 0.85) }, uAmt: { value: 0.1 }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `varying float vY; varying vec3 vN; varying vec3 vW; varying vec3 vL;
        void main(){ vY = -position.y; vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
          vN = normalize(mat3(modelMatrix) * vec3(position.x, 0.0, position.z)); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uAmt, uTime; varying float vY; varying vec3 vN; varying vec3 vW; varying vec3 vL;
        float bh(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x+p.y)*p.z); }
        float bn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(bh(i), bh(i+vec3(1,0,0)), f.x), mix(bh(i+vec3(0,1,0)), bh(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(bh(i+vec3(0,0,1)), bh(i+vec3(1,0,1)), f.x), mix(bh(i+vec3(0,1,1)), bh(i+vec3(1,1,1)), f.x), f.y), f.z); }
        void main(){
          vec3 v = normalize(cameraPosition - vW);
          float side = pow(abs(dot(normalize(vN), v)), 1.6);
          float along = smoothstep(0.0, 0.12, vY) * (1.0 - smoothstep(0.75, 1.0, vY));
          float haze = 0.65 + 0.7 * bn(vW * 0.9 + vec3(0.0, -uTime * 0.15, uTime * 0.05));
          // never fog the lens: the haze thins out near the camera
          float near = smoothstep(1.5, 4.5, length(cameraPosition - vW));
          gl_FragColor = vec4(uCol * side * along * haze * uAmt * near, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
  set(p: { from: THREE.Vector3Like; to: THREE.Vector3Like; radius: number; color?: THREE.ColorRepresentation; amt?: number; time?: number }) {
    const a = new THREE.Vector3(p.from.x, p.from.y, p.from.z);
    const b = new THREE.Vector3(p.to.x, p.to.y, p.to.z);
    const d = b.clone().sub(a);
    const L = d.length();
    this.mesh.position.copy(a);
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.clone().normalize());
    this.mesh.scale.set(p.radius, L, p.radius);
    if (p.color !== undefined) this.mat.uniforms.uCol.value.set(p.color as THREE.ColorRepresentation);
    this.mat.uniforms.uAmt.value = p.amt ?? 0.1;
    this.mat.uniforms.uTime.value = p.time ?? 0;
    this.mesh.visible = (p.amt ?? 0.1) > 0.001;
  }
}
