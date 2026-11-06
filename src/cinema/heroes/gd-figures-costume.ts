import { GD } from '../songs/gold/palette.ts';
import {
  PartArt, RES_BODY, RES_HEAD, blob, curve, ellipse, cyl, ball, drape, flat, h1, tr, cr,
  type Pt, type PartBuild, type Field,
} from './gd-figures-art.ts';

/**
 * THE PAPER FIGURES' COSTUMES (No. 15, builder C; the API is gd-figures.ts, the drawing kit gd-figures-art.ts).
 *
 * Every role is one standard jointed paper doll, dressed and drawn as a copperplate engraving of about 1617:
 *   body (torso, skirts or legs), head (on a pin at the neck), and each arm in two pieces (upper arm on a pin at the
 *   shoulder, forearm and hand on a pin at the elbow). The far arm sits behind the body, the near arm in front; the
 *   head sits just behind the collar. Figure units: a standard man stands 1.0 tall, feet at y = 0, facing +x in
 *   three-quarter view. Joint pivots are the same for every role (scaled by stature), so poses mean the same thing
 *   on every figure.
 */

export type Role =
  | 'brother' | 'sister' | 'king' | 'washer' | 'townsman' | 'townswoman' | 'child'
  | 'elder' | 'alchemist' | 'boss' | 'mother' | 'engineer';

export const ROLES: Role[] = ['brother', 'sister', 'king', 'washer', 'townsman', 'townswoman', 'child', 'elder', 'alchemist', 'boss', 'mother', 'engineer'];

export type PartName = 'body' | 'head' | 'armN' | 'foreN' | 'armF' | 'foreF' | 'baby' | 'satchel' | 'lectern';

export interface Joints {
  neck: Pt;
  shN: Pt;
  shF: Pt;
  elN: Pt;
  elF: Pt;
  /** where the hand holds things (end of the forearm), rest pose */
  handN: Pt;
  handF: Pt;
  /** the mouth (for the banderole anchor), rest pose */
  mouth: Pt;
  /** the top of the head / hat */
  crown: Pt;
}

export interface RoleArt {
  role: Role;
  variant: number;
  /** the figure's height relative to a standard man (the whole doll is scaled by it) */
  stature: number;
  /** the joints in figure units BEFORE the stature scale (the same for every role) */
  joints: Joints;
  parts: Partial<Record<PartName, PartBuild>>;
}

/** the colourist's pigments (css, multiplied over the paper) */
const C = {
  vermilion: GD.vermilion,
  vermLight: '#E2785A',
  verdigris: GD.verdigris,
  verdLight: '#7FB09C',
  ochre: GD.ochre,
  azurite: GD.azurite,
  azLight: '#7C9FCC',
  flesh: '#EDB79A',
  leather: '#9C6A3E',
  hair: '#8A6040',
  grey: '#A8A196',
  umber: '#7A5A3A',
  white: '#F4EEDF',
  /** rose madder lake: the King's robe (no one else wears it) */
  madder: '#9A4E66',
};

/** the standard joints (man, stature 1) */
const J0: Joints = {
  neck: [0.006, 0.846],
  shN: [0.032, 0.792],
  shF: [-0.05, 0.798],
  elN: [0.036, 0.632],
  elF: [-0.056, 0.638],
  handN: [0.042, 0.452],
  handF: [-0.06, 0.458],
  mouth: [0.05, 0.895],
  crown: [0.0, 1.0],
};


// ================================================================ heads

type Hat = 'none' | 'cap' | 'coif' | 'kerchief' | 'crown' | 'tall' | 'skull' | 'mortar' | 'brimmed' | 'hood' | 'bun';
type Beard = 'none' | 'short' | 'long' | 'forked' | 'stubble';
interface HeadOpts {
  hat: Hat;
  beard: Beard;
  hair: 'curly' | 'short' | 'long' | 'bald' | 'tied';
  age: 'young' | 'mid' | 'old' | 'child';
  female?: boolean;
  hatWash?: string;
  hairWash?: string;
  smile?: number;
  seed: number;
}

/**
 * a head in three-quarter view facing +x, on a neck stub that tucks under the collar. Stipple face, hatched hair
 * and hat, engraved features; the mouth exists closed (G) and open (B).
 */
function head(o: HeadOpts): PartBuild {
  const A = new PartArt('head', RES_HEAD, o.seed);
  const old = o.age === 'old', child = o.age === 'child';
  const fem = !!o.female;
  // face profile, lower half: from the back of the neck round under the chin to the brow
  const jaw = fem || child ? 0.004 : 0;
  const lower: Pt[] = [
    [-0.02, 0.828], [0.022, 0.828], [0.024, 0.858],
    [0.03 - jaw, 0.868], [0.043 - jaw, 0.876], [0.049, 0.887], [0.051, 0.896], [0.053, 0.903], [0.061, 0.912], [0.06, 0.92], [0.052, 0.932], [0.049, 0.945],
  ];
  // top half (bare head): forehead over the crown to the occiput
  let top: Pt[] = [[0.046, 0.962], [0.028, 0.985], [-0.005, 0.993], [-0.036, 0.978], [-0.051, 0.945], [-0.046, 0.905], [-0.03, 0.876]];
  const hairTop = top;
  let hatPts: Pt[] | null = null;
  let hatField: Field | null = null;
  let hatBand: Pt[] | null = null;
  switch (o.hat) {
    case 'cap': // a soft flat cap, cocked over the brow
      top = [[0.05, 0.958], [0.078, 0.968], [0.07, 0.982], [0.05, 1.004], [0.0, 1.022], [-0.03, 1.026], [-0.066, 1.038], [-0.097, 1.03], [-0.106, 1.01], [-0.088, 1.0], [-0.078, 0.994], [-0.07, 0.97], [-0.052, 0.94], [-0.046, 0.905], [-0.03, 0.876]];
      hatPts = blob([[0.078, 0.968], [0.07, 0.982], [0.05, 1.004], [0.0, 1.022], [-0.05, 1.016], [-0.078, 0.994], [-0.07, 0.97], [-0.03, 0.968], [0.02, 0.962]], 8);
      hatField = ball([-0.004, 0.99], 0.07, 0.03, 0.34, 0, 0.6);
      break;
    case 'coif': // a linen coif framing the face, tied under the chin
    case 'kerchief':
      top = [[0.044, 0.968], [0.03, 0.992], [-0.006, 1.002], [-0.042, 0.988], [-0.058, 0.952], [-0.056, 0.905], [-0.04, 0.87], [-0.025, 0.85]];
      hatPts = blob([[0.044, 0.968], [0.03, 0.992], [-0.006, 1.002], [-0.042, 0.988], [-0.058, 0.952], [-0.056, 0.905], [-0.04, 0.87], [-0.012, 0.88], [-0.012, 0.93], [0.012, 0.958], [0.04, 0.958]], 8);
      hatField = { ...ball([-0.012, 0.95], 0.055, 0.06, 0.0, 0, 0.5), ph: (x: number, y: number) => [(x + 0.012) * 0.9 + 0.002 * Math.sin(y * 220), y * 0.6 + x * 0.4] as [number, number] };
      break;
    case 'crown':
      top = [[0.047, 0.962], [0.05, 0.99], [0.044, 1.06], [0.02, 1.04], [0.0, 1.075], [-0.02, 1.04], [-0.044, 1.062], [-0.052, 0.99], [-0.05, 0.945], [-0.046, 0.905], [-0.03, 0.876]];
      hatPts = [[0.05, 0.975], [0.047, 1.0], [0.044, 1.06], [0.02, 1.04], [0.0, 1.075], [-0.02, 1.04], [-0.044, 1.062], [-0.05, 1.0], [-0.05, 0.975]];
      hatField = flat(0.12, 1.4);
      hatBand = [[0.05, 0.975], [0.05, 0.998], [-0.05, 0.998], [-0.05, 0.975]];
      break;
    case 'tall': // a tall brimless felt hat (an elder's)
      top = [[0.052, 0.962], [0.06, 0.975], [0.045, 1.0], [0.04, 1.08], [0.0, 1.095], [-0.042, 1.082], [-0.05, 1.0], [-0.062, 0.976], [-0.05, 0.94], [-0.046, 0.905], [-0.03, 0.876]];
      hatPts = blob([[0.06, 0.975], [0.045, 1.0], [0.04, 1.08], [0.0, 1.095], [-0.042, 1.082], [-0.05, 1.0], [-0.062, 0.976], [0.0, 0.966]], 8);
      hatField = cyl([0.0, 0.97], [0.0, 1.09], 0.046, 0.35, { ring: 0.35 });
      break;
    case 'skull': // a close skull cap
      top = [[0.046, 0.962], [0.03, 0.99], [-0.005, 1.0], [-0.04, 0.984], [-0.053, 0.945], [-0.046, 0.905], [-0.03, 0.876]];
      hatPts = blob([[0.04, 0.975], [0.03, 0.99], [-0.005, 1.0], [-0.04, 0.984], [-0.05, 0.96], [0.0, 0.968]], 8);
      hatField = ball([-0.005, 0.975], 0.05, 0.03, 0.35, 0, 0.6);
      break;
    case 'mortar': // an academic mortarboard: a square board seen from a little above, a skull cap, a tassel
      top = [[0.05, 0.962], [0.058, 0.985], [0.088, 1.003], [0.012, 1.043], [-0.078, 1.008], [-0.084, 0.935], [-0.068, 0.93], [-0.05, 0.955], [-0.046, 0.905], [-0.03, 0.876]];
      hatPts = blob([[0.05, 0.962], [0.054, 0.99], [-0.05, 0.993], [-0.052, 0.958], [0.0, 0.966]], 6);
      hatField = cyl([-0.052, 0.977], [0.054, 0.977], 0.016, 0.45, { ring: 0.3 });
      break;
    case 'brimmed': // a broad-brimmed felt hat
      top = [[0.05, 0.958], [0.085, 0.968], [0.06, 0.985], [0.04, 1.035], [-0.035, 1.04], [-0.05, 0.99], [-0.085, 0.975], [-0.06, 0.95], [-0.046, 0.905], [-0.03, 0.876]];
      hatPts = blob([[0.085, 0.968], [0.06, 0.985], [0.04, 1.035], [-0.035, 1.04], [-0.05, 0.99], [-0.085, 0.975], [0.0, 0.962]], 8);
      hatField = cyl([0.0, 0.965], [0.0, 1.04], 0.05, 0.3, { ring: 0.6 });
      break;
    case 'hood':
      top = [[0.05, 0.965], [0.045, 0.995], [0.0, 1.02], [-0.05, 1.0], [-0.07, 0.95], [-0.065, 0.88], [-0.05, 0.84]];
      hatPts = blob([[0.05, 0.965], [0.045, 0.995], [0.0, 1.02], [-0.05, 1.0], [-0.07, 0.95], [-0.065, 0.88], [-0.05, 0.84], [-0.015, 0.87], [-0.015, 0.93], [0.02, 0.962]], 8);
      hatField = drape({ xL: -0.07, xR: 0.05, yTop: 1.02, yBot: 0.84, folds: 3, base: 0.3, fan: 0.2 });
      break;
    case 'bun':
      top = [[0.046, 0.962], [0.028, 0.985], [-0.005, 0.995], [-0.045, 0.99], [-0.075, 0.975], [-0.072, 0.945], [-0.05, 0.93], [-0.046, 0.905], [-0.03, 0.876]];
      break;
    default:
      break;
  }
  if (o.hair === 'long' && !hatPts) top = [[0.046, 0.962], [0.028, 0.988], [-0.005, 0.998], [-0.04, 0.985], [-0.058, 0.945], [-0.062, 0.88], [-0.05, 0.845]];
  const outline = blob([...lower, ...top], 6);
  A.outline(outline);
  // neck and face
  const neck: Pt[] = [[-0.02, 0.828], [0.022, 0.828], [0.026, 0.87], [-0.02, 0.88]];
  A.region(neck, cyl([0.002, 0.83], [0.002, 0.88], 0.022, 0.25, { ring: 0.1 }));
  const face = blob([...lower.slice(2), ...hairTop], 6);
  A.region(face, ball([0.004, 0.925], 0.054, 0.07, old ? 0.16 : 0.1, 1, 0.74));
  // the face's shadow side (toward the ear) and under the jaw: hatched over the stipple
  const shade = blob([[0.012, 0.95], [-0.004, 0.93], [-0.002, 0.9], [0.014, 0.878], [0.03, 0.872], [0.018, 0.866], [-0.01, 0.872], [-0.024, 0.9], [-0.022, 0.94]], 6);
  A.region(shade, { tone: (x, y) => 0.32 + 0.25 * Math.max(0, 0.01 - x) * 25, ph: (x, y) => [x * 0.5 + y * 0.86, x * 0.86 - y * 0.5], stip: 0.25 });
  // the hair (bare-headed or under a brim)
  const hairPts: Pt[] =
    o.hair === 'bald' ? []
      : o.hair === 'long' ? blob([[0.04, 0.975], [0.028, 0.99], [-0.005, 0.998], [-0.04, 0.985], [-0.058, 0.945], [-0.062, 0.88], [-0.05, 0.845], [-0.028, 0.87], [-0.026, 0.92], [-0.004, 0.955], [0.03, 0.962]], 8)
        : o.hair === 'tied' ? blob([[0.042, 0.97], [0.028, 0.988], [-0.005, 0.995], [-0.045, 0.99], [-0.075, 0.975], [-0.072, 0.945], [-0.05, 0.93], [-0.03, 0.915], [-0.02, 0.945], [0.01, 0.962]], 8)
          : blob([[0.044, 0.966], [0.03, 0.988], [-0.005, 0.996], [-0.04, 0.983], [-0.054, 0.945], [-0.048, 0.905], [-0.03, 0.9], [-0.026, 0.935], [-0.004, 0.955], [0.03, 0.958]], 8);
  if (hairPts.length && o.hat !== 'coif' && o.hat !== 'kerchief' && o.hat !== 'hood') {
    // hair, engraved in locks: lines sweep back from the brow round the skull, gathered into clumps (darker
    // between locks, a highlight band where the candle catches the crown); curly hair breaks into tight curls
    const curly = o.hair === 'curly';
    const hc: Pt = [0.004, 0.938];
    A.region(hairPts, {
      tone: (x, y) => {
        const a = Math.atan2(y - hc[1], x - hc[0]);
        const r = Math.hypot(x - hc[0], y - hc[1]);
        const lock = 0.5 + 0.5 * Math.sin(a * (curly ? 22 : 13) + r * 90 + o.seed);
        const shade = Math.max(0, -(x - hc[0]) * 9) + Math.max(0, (0.05 - r) * 4);
        const hi = Math.exp(-Math.pow((a - 1.25) / 0.35, 2)) * 0.35;
        return 0.16 + 0.3 * lock + 0.22 * shade - hi;
      },
      ph: (x, y) => {
        const a = Math.atan2(y - hc[1], x - hc[0]);
        const r = Math.hypot(x - hc[0], y - hc[1]);
        // strands: iso-lines of a swirled angle (they run outward from the crown, curving back)
        return [(a + r * 9) * 0.052 + (curly ? 0.0035 * Math.sin(r * 520 + a * 7) : 0.0012 * Math.sin(r * 160)), r * 0.7];
      },
    });
    A.wash(hairPts, o.hairWash ?? C.hair, 0.42);
    // the locks' edges: a few long swelling strokes (curls for curly hair)
    for (let i = 0; i < 10; i++) {
      const a0 = 0.15 + i * 0.27 + (h1(o.seed + i) - 0.5) * 0.12;
      const r0 = 0.016, r1 = 0.044 + 0.012 * h1(o.seed + i * 3);
      const p0: Pt = [hc[0] + Math.cos(a0) * r0, hc[1] + Math.sin(a0) * r0];
      const a1 = a0 + 0.35;
      const p1: Pt = [hc[0] + Math.cos(a1) * r1, hc[1] + Math.sin(a1) * r1 * 1.15];
      if (p1[0] > 0.036 && p1[1] < 0.962) continue;
      const pm: Pt = [(p0[0] + p1[0]) / 2 + Math.cos(a0 + 1.6) * 0.004, (p0[1] + p1[1]) / 2 + Math.sin(a0 + 1.6) * 0.004];
      A.stroke(curve([p0, pm, p1], 6), 0.0014, { swell: 0.4, taper: 0.45 });
      if (curly) A.stroke(curve([p1, [p1[0] + Math.cos(a1 + 1.4) * 0.006, p1[1] + Math.sin(a1 + 1.4) * 0.006], [p1[0] + Math.cos(a1 + 2.6) * 0.004, p1[1] + Math.sin(a1 + 2.6) * 0.008]], 5), 0.0012, { swell: 0.3, taper: 0.4 });
    }
  }
  if (o.hair === 'tied' || o.hat === 'bun') {
    const bun = ellipse([-0.066, 0.966], 0.017, 0.016, 24);
    A.region(bun, ball([-0.066, 0.966], 0.018, 0.017, 0.4, 0, 0.6));
    A.wash(bun, o.hairWash ?? C.hair, 0.35);
    A.stroke(bun, 0.0018, { closed: true, swell: 0.8 });
  }
  // beard
  if (o.beard !== 'none' && !fem && !child) {
    const len = o.beard === 'long' ? 0.07 : o.beard === 'forked' ? 0.06 : o.beard === 'stubble' ? 0.0 : 0.025;
    const bp: Pt[] = o.beard === 'stubble'
      ? blob([[0.05, 0.9], [0.046, 0.876], [0.028, 0.866], [-0.01, 0.875], [-0.022, 0.9], [-0.01, 0.89], [0.02, 0.882]], 6)
      : blob([[0.052, 0.905], [0.05, 0.88], [0.045, 0.875 - len * 0.6], o.beard === 'forked' ? [0.035, 0.87 - len] : [0.03, 0.872 - len], [0.022, 0.86 - len * 0.6], [0.005, 0.87 - len * 0.7], [-0.015, 0.875], [-0.022, 0.905], [-0.01, 0.9], [0.02, 0.888], [0.04, 0.895]], 6);
    A.region(bp, {
      tone: (x) => (o.beard === 'stubble' ? 0.2 : 0.45) + 0.2 * Math.max(0, -x * 6),
      ph: (x, y) => [x * 0.9 + 0.003 * Math.sin(y * 500), y * 0.4 + x * 0.6],
      stip: o.beard === 'stubble' ? 1 : 0,
    });
    if (o.beard !== 'stubble') {
      A.wash(bp, old ? C.grey : C.hair, old ? 0.15 : 0.3);
      for (let i = 0; i < 7; i++) {
        const x = 0.04 - i * 0.008;
        A.stroke(curve([[x, 0.888], [x - 0.002, 0.875 - len * 0.4], [x - 0.004 + (o.beard === 'forked' ? (i < 3 ? 0.004 : -0.004) : 0), 0.872 - len * (0.7 + 0.25 * h1(i + o.seed))]], 5), 0.0013, { swell: 0.2, taper: 0.45 });
      }
      A.stroke(curve([[0.052, 0.905], [0.04, 0.902], [0.03, 0.905]], 4), 0.0018, { taper: 0.4 }); // moustache
    }
  }
  // hat on top
  if (hatPts && hatField) {
    A.region(hatPts, hatField);
    const hw = o.hatWash;
    if (o.hat === 'crown') {
      A.wash(hatPts, GD.goldLeaf, 1, { gold: true });
      if (hatBand) A.region(hatBand, flat(0.25, 0.0));
      // jewels: dots on the band, fleurons
      for (let i = 0; i < 5; i++) A.dot([-0.04 + i * 0.02, 0.987], 0.0028);
      A.stroke(hatPts, 0.0022, { closed: true, swell: 0.8 });
    } else {
      if (hw && o.hat !== 'coif' && o.hat !== 'kerchief') A.wash(hatPts, hw, 0.6);
      A.stroke(hatPts, 0.0024, { closed: true, swell: 0.9 });
    }
    if (o.hat === 'tall' || o.hat === 'brimmed') A.stroke(curve([[-0.062, 0.976], [0.0, 0.968], [0.06, 0.975]], 6), 0.0026, { taper: 0.15 });
    if (o.hat === 'mortar') {
      // the board (a square in perspective), its edge's thickness, the button, the tassel hanging over the side
      const board: Pt[] = [[-0.076, 1.004], [0.012, 1.038], [0.086, 1.002], [-0.002, 0.976]];
      const edge: Pt[] = [[-0.076, 1.004], [-0.002, 0.976], [0.086, 1.002], [0.086, 0.996], [-0.002, 0.969], [-0.076, 0.998]];
      A.region(edge, flat(0.85, 0.0));
      A.region(board, { tone: (x, y) => 0.5 + 0.2 * (x + 0.08) * 4, ph: (x, y) => [x * 0.78 + y * 0.62, x * 0.62 - y * 0.78] });
      if (hw) A.wash([...board], hw, 0.55);
      A.stroke(board, 0.0024, { closed: true, swell: 0.6 });
      A.stroke(edge, 0.0016, { closed: true, swell: 0.4 });
      A.dot([0.005, 1.007], 0.004);
      // the tassel's cord over the left corner and its tuft
      A.stroke(curve([[0.005, 1.007], [-0.04, 1.006], [-0.074, 1.002], [-0.076, 0.975], [-0.075, 0.955]], 8), 0.0016, { taper: 0.15 });
      const tuft = blob([[-0.071, 0.958], [-0.068, 0.94], [-0.074, 0.934], [-0.082, 0.94], [-0.079, 0.958]], 5);
      A.region(tuft, { tone: () => 0.55, ph: (x) => [x * 1.0, 0] });
      A.stroke(tuft, 0.0014, { closed: true });
      for (let i = 0; i < 4; i++) A.stroke(curve([[-0.077 + i * 0.002, 0.956], [-0.077 + i * 0.0025, 0.937]], 2), 0.0008, { taper: 0.3 });
    }
    if (o.hat === 'coif' || o.hat === 'kerchief') {
      // the coif's turned-back band framing the face, its gathers, the tie under the chin, a fringe of hair
      A.stroke(curve([[0.042, 0.962], [0.016, 0.958], [-0.008, 0.94], [-0.014, 0.905], [-0.012, 0.878]], 8), 0.0042, { taper: 0.12, swell: 0.6 });
      A.stroke(curve([[0.04, 0.968], [0.012, 0.966], [-0.014, 0.948], [-0.022, 0.91], [-0.02, 0.872]], 8), 0.0012, { taper: 0.2 });
      for (let i = 0; i < 5; i++) A.stroke(curve([[-0.054 + i * 0.008, 0.982 - i * 0.003], [-0.05 + i * 0.008, 0.94], [-0.044 + i * 0.006, 0.89]], 6), 0.0012, { taper: 0.4, swell: 0.3 });
      for (let i = 0; i < 4; i++) A.stroke(curve([[-0.03 + i * 0.016, 0.998 - Math.abs(i - 1.5) * 0.002], [-0.026 + i * 0.016, 0.984], [-0.02 + i * 0.014, 0.972]], 4), 0.001, { taper: 0.4 });
      A.stroke(curve([[0.034, 0.874], [0.016, 0.86], [-0.012, 0.862], [-0.016, 0.85]], 5), 0.0018, { taper: 0.3 });
      for (let i = 0; i < 5; i++) A.stroke(curve([[0.036 - i * 0.006, 0.96], [0.034 - i * 0.006, 0.953 - (i % 2) * 0.002]], 2), 0.0012, { taper: 0.5 });
      if (o.hat === 'kerchief' && o.hatWash) A.wash(hatPts!, o.hatWash, 0.4);
      if (o.hat === 'coif') {
        // (sweep 8) she read as bald or in a leather helmet: chestnut hair parted under the cap's edge, the cap's frilled
        // border and a tie, so the coif reads as linen over hair
        const hairBand = blob([[0.042, 0.958], [0.03, 0.951], [0.012, 0.947], [-0.004, 0.932], [-0.01, 0.905], [-0.016, 0.902], [-0.016, 0.94], [0.006, 0.962], [0.04, 0.966]], 6);
        A.region(hairBand, { tone: () => 0.62, ph: (x, y) => [x * 0.5 + y, x - y * 0.4] as [number, number] });
        A.wash(hairBand, C.hair, 0.85);
        for (let i = 0; i < 4; i++) A.stroke(curve([[0.038 - i * 0.012, 0.961 - i * 0.002], [0.026 - i * 0.012, 0.953 - i * 0.005], [0.012 - i * 0.008, 0.945 - i * 0.01]], 4), 0.0009, { taper: 0.4 });
        for (let i = 0; i < 16; i++) {
          const u = i / 15;
          const px = 0.044 - 0.066 * u + 0.012 * Math.sin(u * 3.0);
          const py = 0.97 - 0.1 * u * u;
          A.stroke(curve([[px, py], [px + 0.003 * (1 - u) - 0.003 * u, py + 0.005 * (1 - u)]], 2), 0.0013, { taper: 0.3 });
        }
        A.stroke(curve([[-0.016, 0.862], [-0.024, 0.846], [-0.03, 0.828]], 4), 0.0016, { taper: 0.3 });
        A.stroke(curve([[-0.016, 0.862], [-0.012, 0.842], [-0.018, 0.824]], 4), 0.0016, { taper: 0.3 });
      }
    }
    if (o.hat === 'cap') {
      // the bonnet's pleats, its brim and a feather
      for (let i = 0; i < 6; i++) A.stroke(curve([[-0.06 + i * 0.022, 0.975], [-0.05 + i * 0.02, 0.996], [-0.035 + i * 0.016, 1.014]], 5), 0.0013, { taper: 0.4 });
      A.stroke(curve([[-0.072, 0.968], [0.0, 0.962], [0.076, 0.968]], 6), 0.0034, { taper: 0.08 });
      // an ostrich plume laid back along the crown, its barbs combed down
      const fe = curve([[-0.01, 1.018], [-0.045, 1.03], [-0.075, 1.029], [-0.097, 1.012]], 10);
      const plume = blob([[-0.012, 1.022], [-0.045, 1.035], [-0.077, 1.034], [-0.1, 1.014], [-0.088, 1.004], [-0.06, 1.016], [-0.03, 1.016]], 6);
      A.region(plume, { tone: (x, y) => 0.12 + 0.25 * Math.max(0, 1.02 - y) * 40, ph: (x, y) => [x * 0.7 + y * 0.7, y] });
      A.wash(plume, C.vermLight, 0.5);
      A.stroke(fe, 0.0016, { taper: 0.3 });
      for (let i = 1; i < 12; i++) {
        const q = fe[Math.min(fe.length - 1, Math.round((i / 12) * (fe.length - 1)))];
        A.stroke([[q[0], q[1]], [q[0] - 0.007, q[1] + 0.006]], 0.0008, { taper: 0.5 });
        A.stroke([[q[0], q[1]], [q[0] - 0.004, q[1] - 0.008]], 0.0008, { taper: 0.5 });
      }
    }
  }
  // face washes: a light flesh tint, a blush on the cheek
  A.wash(face, C.flesh, child ? 0.32 : 0.26, { pool: 0.25 });
  A.wash(ellipse([0.03, 0.91], 0.012, 0.009, 20), '#E07A62', fem || child ? 0.2 : 0.1, { pool: 0.1 });
  // --- the features (three-quarter, facing +x)
  const eyeY = 0.932;
  // brow
  A.stroke(curve([[0.018, eyeY + 0.013], [0.032, eyeY + 0.017], [0.046, eyeY + 0.013]], 6), old ? 0.003 : 0.0026, { taper: 0.35, swell: 0.4 });
  // upper lid and lash line, lower lid, iris
  A.stroke(curve([[0.022, eyeY + 0.001], [0.031, eyeY + 0.006], [0.041, eyeY + 0.002]], 6), 0.0028, { taper: 0.25, swell: 0.3 });
  A.stroke(curve([[0.025, eyeY - 0.003], [0.033, eyeY - 0.0045], [0.039, eyeY - 0.002]], 5), 0.0009, { taper: 0.4 });
  A.ink(ellipse([0.0335, eyeY + 0.0005], 0.004, 0.0044, 14));
  // the far eye's lashes, half hidden by the nose
  A.stroke(curve([[0.05, eyeY + 0.003], [0.054, eyeY + 0.005], [0.057, eyeY + 0.002]], 4), 0.0012, { taper: 0.3 });
  // nose: the bridge's shadow down the near side, the nostril
  A.stroke(curve([[0.047, eyeY + 0.006], [0.05, 0.92], [0.054, 0.911], [0.05, 0.906]], 6), 0.0017, { taper: 0.3, swell: 0.5 });
  A.stroke(curve([[0.05, 0.909], [0.045, 0.907], [0.046, 0.904]], 4), 0.0012, { taper: 0.3 });
  // ear (on the back of the head)
  if (o.hat !== 'coif' && o.hat !== 'kerchief' && o.hat !== 'hood' && o.hair !== 'long') {
    A.stroke(curve([[-0.006, 0.928], [-0.016, 0.932], [-0.022, 0.92], [-0.018, 0.905], [-0.008, 0.902]], 6), 0.0017, { taper: 0.2 });
    A.stroke(curve([[-0.01, 0.922], [-0.015, 0.917], [-0.012, 0.91]], 4), 0.001, { taper: 0.3 });
  }
  // the jaw's line and the chin
  A.stroke(curve([[0.036, 0.872], [0.022, 0.866], [0.0, 0.874], [-0.012, 0.89]], 6), 0.0013, { taper: 0.4, swell: 0.5 });
  if (old) {
    A.stroke(curve([[0.018, 0.948], [0.03, 0.95], [0.04, 0.949]], 4), 0.0008, { taper: 0.4 });
    A.stroke(curve([[0.042, 0.905], [0.036, 0.896], [0.034, 0.886]], 4), 0.0009, { taper: 0.4 });
  }
  // the mouth, closed (G) and open (B)
  const sm = o.smile ?? 0;
  A.stroke(curve([[0.034, 0.894 + sm * 0.003], [0.042, 0.892], [0.05, 0.8945]], 5), 0.0019, { taper: 0.3, ch: 'g' });
  A.stroke(curve([[0.04, 0.887], [0.045, 0.886], [0.049, 0.888]], 4), 0.0009, { taper: 0.4, ch: 'g' });
  A.ink(blob([[0.036, 0.894], [0.043, 0.8965], [0.05, 0.8948], [0.0485, 0.887], [0.043, 0.884], [0.0375, 0.888]], 5), { ch: 'b' });
  A.stroke(curve([[0.04, 0.8825], [0.045, 0.881], [0.049, 0.883]], 4), 0.0009, { taper: 0.4, ch: 'b' });
  // keyline
  A.keyline(0.0034);
  return A.build();
}

// ================================================================ bodies

interface BodyOpts {
  kind: 'doublet' | 'gown' | 'dress' | 'modern' | 'kingrobe';
  main: string; // wash of the main garment
  mainA?: number;
  second?: string; // breeches, skirt or under-robe
  secondA?: number;
  apron?: boolean;
  belt?: boolean;
  trim?: 'fur' | 'ermine' | 'none';
  hem?: number; // skirt hem height (dress / gown)
  width?: number; // girth factor
  patched?: boolean;
  /** an open academic gown over a modern suit and tie (today's AI bosses): trousers and shoes below its hem */
  suit?: boolean;
  seed: number;
}

/** the body piece: neck stub to shoes */
function body(o: BodyOpts): PartBuild {
  const A = new PartArt('body', RES_BODY, o.seed);
  const g = o.width ?? 1;
  const X = (x: number) => x * g;
  if (o.kind === 'doublet' || o.kind === 'modern') {
    const modern = o.kind === 'modern';
    const kneeY = modern ? 0.04 : 0.33;
    // outline: neck, chest, waist, (peplum), breeches/trousers, two legs, shoes
    const outline = blob([
      [X(0.02), 0.862], [X(0.045), 0.83], [X(0.078), 0.765], [X(0.085), 0.68], [X(0.072), 0.59], [X(0.088), modern ? 0.56 : 0.548],
      [X(0.098), 0.49], [X(modern ? 0.07 : 0.1), 0.41], [X(0.068), 0.335], [X(0.058), 0.25], [X(0.054), 0.14], [X(0.046), 0.06],
      [0.11, 0.018], [0.108, 0.0], [0.018, 0.0], [0.014, 0.03], [X(0.004), 0.12], [X(-0.002), 0.25], [X(0.004), 0.33],
      [X(-0.006), 0.36], [X(-0.012), 0.3], [X(-0.022), 0.15], [X(-0.026), 0.055], [0.028, 0.014], [0.024, 0.0], [-0.06, 0.0], [-0.064, 0.03],
      [X(-0.074), 0.13], [X(-0.076), 0.24], [X(-0.07), 0.33], [X(modern ? -0.075 : -0.094), 0.41], [X(-0.096), 0.49], [X(-0.086), 0.55],
      [X(-0.066), 0.59], [X(-0.074), 0.7], [X(-0.084), 0.785], [X(-0.058), 0.825], [X(-0.022), 0.858],
    ], 5);
    A.outline(outline);
    // torso (doublet / waistcoat)
    const torso = blob([[X(0.022), 0.86], [X(0.045), 0.83], [X(0.078), 0.765], [X(0.085), 0.68], [X(0.072), 0.585], [X(-0.066), 0.585], [X(-0.074), 0.7], [X(-0.084), 0.785], [X(-0.058), 0.825], [X(-0.022), 0.856]], 6);
    A.region(torso, cyl([0.0, 0.84], [0.0, 0.58], X(0.085), 0.12, { ring: 0.5 }));
    A.wash(torso, o.main, o.mainA ?? 0.62);
    // legs
    const legN = blob([[X(0.068), 0.335], [X(0.058), 0.25], [X(0.054), 0.14], [X(0.046), 0.06], [0.022, 0.05], [X(0.004), 0.12], [X(-0.002), 0.25], [X(0.004), 0.335]], 6);
    const legF = blob([[X(-0.006), 0.36], [X(-0.012), 0.3], [X(-0.022), 0.15], [X(-0.026), 0.055], [-0.062, 0.05], [X(-0.074), 0.13], [X(-0.076), 0.24], [X(-0.07), 0.34]], 6);
    A.region(legF, cyl([X(-0.042), 0.34], [X(-0.044), 0.05], X(0.03), 0.25));
    A.region(legN, cyl([X(0.032), 0.34], [X(0.028), 0.05], X(0.03), 0.12));
    // breeches (puffed, paned) or trousers
    const br = modern
      ? blob([[X(0.072), 0.585], [X(0.088), 0.56], [X(0.07), 0.41], [X(0.06), 0.25], [X(0.054), 0.1], [X(0.004), 0.1], [X(-0.002), 0.3], [X(-0.012), 0.3], [X(-0.022), 0.1], [X(-0.07), 0.1], [X(-0.076), 0.3], [X(-0.075), 0.41], [X(-0.086), 0.55], [X(-0.066), 0.585]], 6)
      : blob([[X(0.072), 0.585], [X(0.09), 0.545], [X(0.1), 0.47], [X(0.098), 0.4], [X(0.07), 0.335], [X(0.004), 0.335], [X(-0.006), 0.36], [X(-0.07), 0.335], [X(-0.094), 0.4], [X(-0.098), 0.48], [X(-0.086), 0.55], [X(-0.066), 0.585]], 6);
    A.region(br, drape({ xL: X(-0.098), xR: X(0.1), yTop: 0.585, yBot: kneeY, folds: modern ? 3 : 6, base: modern ? 0.22 : 0.16, depth: modern ? 0.25 : 0.7, fan: 0.1, seed: o.seed }));
    A.wash(br, o.second ?? o.main, o.secondA ?? 0.45);
    // stockings: a lighter wash; shoes: black with a highlight
    if (!modern) {
      A.wash(legN, C.white, 0.0);
    }
    const shoeN = blob([[X(0.046), 0.062], [0.11, 0.02], [0.108, 0.0], [0.018, 0.0], [0.016, 0.04]], 6);
    const shoeF = blob([[X(-0.026), 0.058], [0.028, 0.016], [0.024, 0.0], [-0.06, 0.0], [-0.064, 0.035]], 6);
    A.region(shoeF, flat(0.9, 0.0));
    A.region(shoeN, flat(0.78, 0.0));
    A.stroke(shoeN, 0.002, { closed: true });
    A.stroke(shoeF, 0.002, { closed: true });
    // torso details: the hem of the doublet, a row of buttons, the collar
    if (!modern) {
      const pep = blob([[X(0.072), 0.59], [X(0.09), 0.545], [X(0.04), 0.53], [X(-0.02), 0.535], [X(-0.07), 0.54], [X(-0.086), 0.55], [X(-0.066), 0.59]], 6);
      A.region(pep, cyl([0.0, 0.59], [0.0, 0.53], X(0.09), 0.2, { ring: 0.3 }));
      A.wash(pep, o.main, (o.mainA ?? 0.62) * 0.9);
      A.stroke(pep, 0.0022, { closed: true });
      for (let i = 0; i < 8; i++) A.dot([X(0.062 - i * 0.0005) + Math.sin(i * 0.4) * 0.002, 0.81 - i * 0.028], 0.0032);
      A.stroke(curve([[X(0.058), 0.82], [X(0.07), 0.74], [X(0.066), 0.6]], 6), 0.0014, { taper: 0.2 });
      // knee garters
      A.stroke(curve([[X(0.07), 0.338], [X(0.035), 0.33], [X(0.004), 0.338]], 5), 0.003, { taper: 0.1 });
      A.stroke(curve([[X(-0.008), 0.36], [X(-0.04), 0.338], [X(-0.07), 0.338]], 5), 0.003, { taper: 0.1 });
      // paned breeches: the slashes' seams
      for (let i = 0; i < 6; i++) {
        const x = X(-0.08 + i * 0.033);
        A.stroke(curve([[x, 0.578], [x + 0.006, 0.46], [x * 0.85, 0.345]], 6), 0.0018, { taper: 0.25, swell: 0.6 });
      }
    } else {
      // waistcoat: buttons, its V, the trousers' crease, a belt
      for (let i = 0; i < 5; i++) A.dot([X(0.06), 0.77 - i * 0.04], 0.0026);
      A.stroke(curve([[X(0.035), 0.835], [X(0.055), 0.79], [X(0.062), 0.6]], 6), 0.0016, { taper: 0.2 });
      A.stroke(curve([[X(0.072), 0.592], [X(0.0), 0.586], [X(-0.066), 0.592]], 5), 0.004, { taper: 0.05 });
      A.stroke(curve([[X(0.035), 0.55], [X(0.03), 0.3], [X(0.028), 0.1]], 6), 0.0012, { taper: 0.3 });
      A.stroke(curve([[X(-0.04), 0.53], [X(-0.045), 0.3], [X(-0.045), 0.1]], 6), 0.0012, { taper: 0.3 });
    }
    // collar: a small falling band of white linen
    const collar = blob([[X(0.045), 0.835], [X(0.06), 0.815], [X(0.02), 0.808], [X(-0.03), 0.815], [X(-0.05), 0.83], [X(-0.01), 0.842]], 6);
    A.region(collar, flat(0.08, 0.4));
    A.stroke(collar, 0.0018, { closed: true });
    if (o.belt) {
      A.stroke(curve([[X(0.073), 0.598], [X(0.0), 0.588], [X(-0.067), 0.598]], 5), 0.005, { taper: 0.05 });
      const pouch = blob([[X(0.07), 0.585], [X(0.078), 0.54], [X(0.06), 0.515], [X(0.042), 0.535], [X(0.045), 0.585]], 6);
      A.region(pouch, ball([X(0.06), 0.55], 0.02, 0.03, 0.25, 0, 0.6));
      A.wash(pouch, C.leather, 0.45);
      A.stroke(pouch, 0.0018, { closed: true });
    }
    if (o.apron) {
      const ap = blob([[X(0.072), 0.6], [X(0.09), 0.5], [X(0.085), 0.36], [X(0.02), 0.34], [X(0.0), 0.45], [X(0.005), 0.6]], 6);
      A.region(ap, drape({ xL: X(0.0), xR: X(0.09), yTop: 0.6, yBot: 0.34, folds: 2, base: 0.18, depth: 0.3 }));
      A.wash(ap, C.leather, 0.5);
      A.stroke(ap, 0.002, { closed: true });
    }
    A.keyline(0.0042);
    return A.build();
  }
  // ---- long garments: gown (elders, alchemists, bosses), the King's robe, a woman's dress
  const dress = o.kind === 'dress';
  const king = o.kind === 'kingrobe';
  const suit = !!o.suit;
  const hem = o.hem ?? (dress ? 0.03 : suit ? 0.2 : 0.04);
  const flare = dress ? 0.17 : king ? 0.17 : suit ? 0.12 : 0.13;
  const waistY = dress ? 0.6 : 0.58;
  // (sweep 8) a skirt cut above the ankle (the mother's, hem 0.16) has legs under it: she stood on two brown cones, her
  // shoes stretched up to the hem from the floor, 147-170
  const calf = dress && hem > 0.1;
  // below a short gown's hem: a suit's trousers and a pair of modern shoes
  const legsUnder: Pt[] = calf
    ? [[X(0.05), hem - 0.004], [X(0.046), 0.12], [X(0.036), 0.055], [0.108, 0.018], [0.104, 0.0], [0.02, 0.0], [0.018, 0.035], [X(0.012), 0.12], [X(0.008), hem - 0.01], [X(-0.02), hem - 0.01], [X(-0.026), 0.12], [X(-0.032), 0.05], [0.016, 0.014], [0.012, 0.0], [-0.058, 0.0], [-0.062, 0.026], [X(-0.062), 0.12], [X(-0.062), hem - 0.01]]
    : suit
    ? [[X(0.064), hem - 0.004], [X(0.058), 0.12], [X(0.05), 0.06], [0.112, 0.02], [0.108, 0.0], [0.018, 0.0], [0.014, 0.03], [X(0.004), 0.12], [X(-0.004), hem - 0.01], [X(-0.014), hem - 0.01], [X(-0.022), 0.12], [X(-0.026), 0.056], [0.028, 0.016], [0.024, 0.0], [-0.062, 0.0], [-0.066, 0.03], [X(-0.074), 0.13], [X(-0.074), hem - 0.004]]
    : [[0.11, hem * 0.4], [0.105, 0.0], [0.02, 0.0], [-0.05, 0.0], [-0.07, hem * 0.4]];
  const outline = blob([
    [X(0.02), 0.862], [X(0.045), 0.83], [X(dress ? 0.07 : 0.08), 0.765], [X(dress ? 0.074 : 0.084), 0.69], [X(dress ? 0.05 : 0.07), waistY],
    [X(flare * 0.75), 0.4], [X(flare), hem + 0.03], [X(flare * 1.02), hem],
    ...legsUnder,
    [X(-flare * 1.08), hem], [X(-flare * 1.04), hem + 0.04], [X(-flare * 0.78), 0.4], [X(dress ? -0.056 : -0.07), waistY], [X(dress ? -0.068 : -0.078), 0.7],
    [X(-0.08), 0.785], [X(-0.058), 0.825], [X(-0.022), 0.858],
  ], 5);
  if (calf) {
    // stockings, drawn first: the skirt hangs over them
    const legN = blob([[X(0.05), hem + 0.01], [X(0.046), 0.12], [X(0.036), 0.05], [0.02, 0.05], [X(0.012), 0.12], [X(0.008), hem + 0.01]], 5);
    const legF = blob([[X(-0.02), hem + 0.01], [X(-0.026), 0.12], [X(-0.032), 0.05], [-0.05, 0.05], [X(-0.062), 0.12], [X(-0.062), hem + 0.01]], 5);
    A.region(legF, cyl([X(-0.042), hem], [X(-0.042), 0.05], X(0.022), 0.34));
    A.region(legN, cyl([X(0.028), hem], [X(0.026), 0.05], X(0.022), 0.2));
    A.wash(legF, C.hair, 0.22);
    A.wash(legN, C.hair, 0.22);
  }
  if (suit) {
    // the trousers (dark, a crease down each leg) and the shoes, drawn first: the gown hangs over them
    const legN = blob([[X(0.064), hem + 0.01], [X(0.058), 0.12], [X(0.05), 0.06], [0.016, 0.05], [X(0.004), 0.12], [X(-0.004), hem + 0.01]], 5);
    const legF = blob([[X(-0.014), hem + 0.01], [X(-0.022), 0.12], [X(-0.026), 0.056], [-0.064, 0.05], [X(-0.074), 0.13], [X(-0.074), hem + 0.01]], 5);
    A.region(legF, cyl([X(-0.046), hem], [X(-0.046), 0.05], X(0.028), 0.55));
    A.region(legN, cyl([X(0.03), hem], [X(0.028), 0.05], X(0.028), 0.42));
    A.wash(legF, C.grey, 0.5);
    A.wash(legN, C.grey, 0.5);
    A.stroke(curve([[X(0.032), hem], [X(0.03), 0.11], [X(0.028), 0.06]], 4), 0.0014, { taper: 0.3 });
    A.stroke(curve([[X(-0.046), hem], [X(-0.046), 0.11], [X(-0.045), 0.06]], 4), 0.0014, { taper: 0.3 });
  }
  A.outline(outline);
  const torso = blob([[X(0.022), 0.86], [X(0.045), 0.83], [X(0.075), 0.765], [X(0.08), 0.69], [X(0.06), waistY], [X(-0.062), waistY], [X(-0.075), 0.7], [X(-0.08), 0.785], [X(-0.058), 0.825], [X(-0.022), 0.856]], 6);
  const skirt = blob([[X(dress ? 0.05 : 0.07), waistY + 0.005], [X(flare * 0.75), 0.4], [X(flare), hem + 0.03], [X(flare * 1.02), hem], [X(-flare * 1.08), hem], [X(-flare * 1.04), hem + 0.04], [X(-flare * 0.78), 0.4], [X(dress ? -0.056 : -0.07), waistY + 0.005]], 6);
  // shoes peeping from under the hem (a suit's low shoes under a short gown)
  const shoeN = suit || calf ? blob([[X(0.05), 0.06], [0.112, 0.02], [0.108, 0.0], [0.018, 0.0], [0.014, 0.04]], 6) : blob([[0.03, hem + 0.004], [0.11, 0.02], [0.108, 0.0], [0.018, 0.0]], 6);
  const shoeF = suit || calf ? blob([[X(-0.026), 0.056], [0.028, 0.016], [0.024, 0.0], [-0.062, 0.0], [-0.066, 0.03]], 6) : blob([[-0.04, hem + 0.004], [0.02, 0.012], [0.018, 0.0], [-0.06, 0.0], [-0.066, 0.02]], 6);
  A.region(shoeF, flat(0.88, 0.0));
  A.region(shoeN, flat(0.75, 0.0));
  A.stroke(shoeN, 0.002, { closed: true });
  A.stroke(shoeF, 0.002, { closed: true });
  A.region(skirt, drape({ xL: X(-flare * 1.06), xR: X(flare), yTop: waistY, yBot: hem, folds: dress ? 7 : king ? 8 : 6, base: dress ? 0.12 : suit ? 0.68 : 0.28, depth: 0.65, fan: dress ? 0.9 : 0.6, seed: o.seed }));
  A.wash(skirt, o.second ?? o.main, o.secondA ?? (o.mainA ?? 0.55) * 0.85);
  A.region(torso, cyl([0.0, 0.84], [0.0, waistY], X(0.08), dress ? 0.1 : suit ? 0.64 : 0.24, { ring: 0.4 }));
  A.wash(torso, o.main, o.mainA ?? 0.55);
  // folds in the skirt: long swelling strokes from waist to hem
  const nF = dress ? 7 : king ? 8 : 6;
  for (let i = 0; i < nF; i++) {
    const u = (i + 0.5) / nF;
    const xw = X(-0.06 + u * 0.12);
    const xh = X(-flare * 1.04 + u * flare * 2.02) + (h1(o.seed + i) - 0.5) * 0.012;
    A.stroke(curve([[xw, waistY - 0.01], [(xw + xh) / 2 + (h1(i * 3 + o.seed) - 0.5) * 0.01, (waistY + hem) / 2], [xh, hem + 0.008]], 8), 0.0022, { taper: 0.35, swell: 0.8 });
  }
  // the hem: a wavy line where the folds break
  A.stroke(curve(Array.from({ length: 13 }, (_, i) => [X(-flare * 1.06 + (i / 12) * flare * 2.06), hem + 0.006 * Math.sin(i * 1.7 + o.seed)] as Pt), 4), 0.0022, { taper: 0.05 });
  if (suit) {
    // the gown hangs open down the front: a dark suit jacket inside it, a white shirt's V and a tie
    const open = blob([[X(0.042), 0.842], [X(0.078), 0.832], [X(0.098), 0.7], [X(0.11), 0.45], [X(0.124), hem + 0.004], [X(0.058), hem + 0.004], [X(0.05), 0.45], [X(0.04), 0.7]], 6);
    A.region(open, cyl([X(0.076), 0.84], [X(0.088), hem], 0.03, 0.5, { ring: 0.2 }));
    A.wash(open, C.grey, 0.55);
    const shirt = blob([[X(0.046), 0.84], [X(0.078), 0.834], [X(0.072), 0.76], [X(0.062), 0.72], [X(0.054), 0.76]], 5);
    A.region(shirt, flat(0.04, 1.4));
    A.wash(shirt, C.white, 0.0);
    A.stroke(shirt, 0.0016, { closed: true });
    const tie = blob([[X(0.058), 0.826], [X(0.068), 0.826], [X(0.07), 0.812], [X(0.072), 0.74], [X(0.064), 0.728], [X(0.058), 0.74], [X(0.06), 0.812]], 4);
    A.region(tie, { tone: () => 0.7, ph: (x, y) => [x * 0.7 + y * 0.7, x * 0.7 - y * 0.7] });
    A.wash(tie, GD.azurite, 0.6);
    A.stroke(tie, 0.0014, { closed: true });
    // the jacket's lapels and its buttons
    A.stroke(curve([[X(0.046), 0.84], [X(0.058), 0.76], [X(0.062), 0.7]], 5), 0.0018, { taper: 0.2 });
    A.stroke(curve([[X(0.078), 0.834], [X(0.072), 0.76], [X(0.064), 0.7]], 5), 0.0018, { taper: 0.2 });
    A.dot([X(0.068), 0.66], 0.0026);
    A.dot([X(0.07), 0.61], 0.0026);
    // the gown's velvet facings down both edges of the opening (azurite: the second chapter)
    for (const [a0, a1] of [[0.036, 0.048], [0.094, 0.108]] as [number, number][]) {
      const band = blob([[X(a0), 0.846], [X(a1), 0.842], [X(a1 + (a1 > 0.07 ? 0.02 : 0.012)), hem + 0.004], [X(a0 + (a1 > 0.07 ? 0.02 : 0.012)), hem + 0.004]], 3);
      A.region(band, { tone: () => 0.45, ph: (x, y) => [y * 1.0, x], stip: 0.0 });
      A.wash(band, GD.azurite, 0.85);
      A.stroke(band, 0.0016, { closed: true });
    }
  }
  if (dress) {
    // bodice lacing, a white apron, a falling collar
    for (let i = 0; i < 6; i++) {
      const y = 0.79 - i * 0.03;
      A.stroke([[X(0.045), y], [X(0.062), y - 0.015]], 0.0012, { taper: 0.2 });
      A.stroke([[X(0.062), y], [X(0.045), y - 0.015]], 0.0012, { taper: 0.2 });
    }
    A.stroke(curve([[X(0.07), waistY + 0.002], [X(0.0), waistY - 0.008], [X(-0.058), waistY + 0.002]], 5), 0.0035, { taper: 0.05 });
    if (o.apron) {
      // a white linen apron over the front of the skirt, tied at the waist (gathered at the top, falling in folds)
      const ap = blob([[X(0.058), waistY - 0.002], [X(0.11), 0.4], [X(0.14), 0.12], [X(0.125), 0.07], [X(0.04), 0.06], [X(-0.035), 0.08], [X(-0.03), 0.3], [X(-0.012), waistY - 0.004]], 6);
      A.region(ap, drape({ xL: X(-0.035), xR: X(0.14), yTop: waistY, yBot: 0.06, folds: 4, base: 0.0, depth: 0.4, fan: 0.5, seed: o.seed + 3, k: 0.5 }));
      A.stroke(ap, 0.0028, { closed: true, swell: 0.9 });
      for (let i = 0; i < 4; i++) A.stroke(curve([[X(-0.004 + i * 0.016), waistY - 0.012], [X(0.0 + i * 0.03), 0.33], [X(-0.012 + i * 0.042), 0.075]], 6), 0.0014, { taper: 0.45 });
      // the apron's strings tied at the waist
      A.stroke(curve([[X(-0.012), waistY - 0.004], [X(-0.03), waistY - 0.03], [X(-0.022), waistY - 0.06]], 5), 0.0016, { taper: 0.3 });
      A.stroke(curve([[X(-0.012), waistY - 0.004], [X(-0.04), waistY - 0.018], [X(-0.05), waistY - 0.045]], 5), 0.0016, { taper: 0.3 });
    }
    const collar = blob([[X(0.045), 0.835], [X(0.072), 0.79], [X(0.03), 0.775], [X(-0.04), 0.785], [X(-0.06), 0.82], [X(-0.01), 0.842]], 6);
    A.region(collar, flat(0.06, 0.5));
    A.stroke(collar, 0.0018, { closed: true });
  } else {
    // gown: an open front edge with a fur or ermine facing, a girdle
    const trim = o.trim ?? 'none';
    if (trim !== 'none') {
      const fac = blob([[X(0.045), 0.835], [X(0.07), 0.8], [X(0.075), 0.6], [X(flare * 0.9), 0.2], [X(flare * 0.95), hem + 0.01], [X(flare * 0.65), hem + 0.01], [X(0.035), 0.4], [X(0.03), 0.7], [X(0.0), 0.835]], 6);
      if (trim === 'ermine') {
        A.region(fac, flat(0.05, 0.0));
        for (let i = 0; i < 26; i++) {
          const v = i / 25;
          const x = X(0.04 + v * (flare * 0.75 - 0.04)) + (h1(i * 2.1) - 0.5) * 0.02, y = 0.81 - v * (0.81 - hem - 0.03);
          A.ink(blob([[x, y + 0.008], [x + 0.003, y], [x, y - 0.006], [x - 0.003, y]], 3));
        }
      } else {
        A.region(fac, { tone: (x, y) => 0.35 + 0.25 * Math.sin(x * 900 + y * 300), ph: (x, y) => [x * 0.5 + 0.004 * Math.sin(y * 700), y], stip: 0.3 });
        A.wash(fac, C.umber, 0.35);
      }
      A.stroke(fac, 0.0018, { closed: true, swell: 0.5 });
    }
    A.stroke(curve([[X(0.06), waistY + 0.004], [X(0.0), waistY - 0.006], [X(-0.06), waistY + 0.004]], 5), 0.0032, { taper: 0.1 });
    if (king) {
      // a royal mantle hangs behind: its edge visible beyond the robe on the back
      A.stroke(curve([[X(-0.08), 0.79], [X(-0.12), 0.5], [X(-0.16), 0.1], [X(-0.17), hem]], 8), 0.0026, { taper: 0.1 });
    }
    if (o.patched) {
      // the rival alchemist's patches: little squares with stitches
      for (let i = 0; i < 3; i++) {
        const cx = X(-0.06 + 0.06 * i + (h1(o.seed + i) - 0.5) * 0.03), cy = 0.15 + 0.17 * i + h1(o.seed * 3 + i) * 0.05;
        const pa = tr([[-0.016, -0.014], [0.017, -0.012], [0.015, 0.016], [-0.014, 0.014]], cx, cy);
        A.region(pa, flat(0.35, 0.9 + i));
        A.stroke(pa, 0.0014, { closed: true, swell: 0.2 });
        for (let k = 0; k < 6; k++) A.stroke([[cx - 0.016 + k * 0.006, cy - 0.016], [cx - 0.016 + k * 0.006 + 0.002, cy - 0.011]], 0.0009, { taper: 0 });
      }
    }
  }
  A.keyline(0.0042);
  return A.build();
}

// ================================================================ arms

type Sleeve = 'fitted' | 'wide' | 'puffed' | 'rolled' | 'shirt' | 'gown';
type Hand = 'open' | 'fist' | 'point' | 'hold' | 'wave' | 'none';
interface ArmOpts {
  sleeve: Sleeve;
  wash: string;
  washA?: number;
  hand: Hand;
  far?: boolean;
  /** a thing in the hand (drawn on the forearm piece) */
  /** extra engraved tone in the sleeves (a black gown) */
  dark?: number;
  prop?: 'sliderule' | 'list' | 'crucible' | 'staff' | 'sceptre' | 'stick' | 'basket' | 'pen' | 'clicker' | 'none';
  seed: number;
}

/** an arm's own frame: u along the limb (from its pin, toward the hand), v across it (+ = the front, the thumb side) */
function limb(o: Pt, to: Pt) {
  const ax = to[0] - o[0], ay = to[1] - o[1];
  const L = Math.hypot(ax, ay) || 1;
  const a: Pt = [ax / L, ay / L];
  const p: Pt = [-a[1], a[0]];
  // p must point to the front (+x) for a hanging arm
  const s = p[0] >= 0 ? 1 : -1;
  const P = (u: number, v: number): Pt => [o[0] + a[0] * u + p[0] * v * s, o[1] + a[1] * u + p[1] * v * s];
  return { L, P, map: (uv: Pt[]) => uv.map(([u, v]) => P(u, v)) };
}

/** the upper arm: from the shoulder pin to the elbow (rest pose: hanging) */
function upperArm(o: ArmOpts, sh: Pt, el: Pt): PartBuild {
  const A = new PartArt(o.far ? 'armF' : 'armN', RES_BODY, o.seed);
  const wide = o.sleeve === 'wide' || o.sleeve === 'gown';
  const puff = o.sleeve === 'puffed';
  const F = limb(sh, el);
  const L = F.L;
  // half-widths down the sleeve: shoulder cap, upper, mid, above the elbow, the elbow's round end
  const w = wide ? [0.03, 0.034, 0.036, 0.038, 0.034] : puff ? [0.03, 0.042, 0.036, 0.024, 0.021] : [0.027, 0.029, 0.027, 0.024, 0.021];
  const uv: Pt[] = [
    [-0.03, 0.0], [-0.026, w[0] * 0.75], [0.0, w[0]], [L * 0.28, w[1]], [L * 0.6, w[2]], [L * 0.88, w[3]],
    [L + w[4] * 0.55, w[4] * 0.8], [L + w[4], 0.0], [L + w[4] * 0.55, -w[4] * 0.8],
    [L * 0.88, -w[3]], [L * 0.6, -w[2]], [L * 0.28, -w[1]], [0.0, -w[0]], [-0.026, -w[0] * 0.75],
  ];
  const outline = blob(F.map(uv), 6);
  A.outline(outline);
  A.region(outline, cyl(sh, el, (w[1] + w[3]) * 0.5, (o.far ? 0.26 : 0.06) + (o.dark ?? 0), { ring: 0.55, k: 0.62 }));
  A.wash(outline, o.wash, o.washA ?? 0.72);
  if (puff) {
    // the puff's gathers: long curved strokes from the shoulder seam, and the band that pulls it in
    for (let i = 0; i < 5; i++) {
      const v0 = -0.022 + i * 0.011;
      A.stroke(curve(F.map([[0.004, v0 * 0.8], [L * 0.28, v0 * 1.35], [L * 0.52, v0 * 0.9]]), 6), 0.0014, { taper: 0.35 });
    }
    A.stroke(curve(F.map([[L * 0.56, -0.03], [L * 0.6, 0.0], [L * 0.56, 0.032]]), 5), 0.0022, { taper: 0.1 });
  } else {
    // the crease where the sleeve bends, and the shoulder seam
    for (let i = 0; i < 3; i++) A.stroke(curve(F.map([[L * (0.66 + i * 0.07), w[3] * 0.9], [L * (0.7 + i * 0.07), 0.0], [L * (0.67 + i * 0.07), -w[3] * 0.8]]), 5), 0.0011, { taper: 0.45 });
    A.stroke(curve(F.map([[0.006, -w[0] * 0.95], [0.012, 0.0], [0.006, w[0] * 0.95]]), 5), wide ? 0.0016 : 0.0024, { taper: 0.12 });
  }
  if (wide) for (let i = 0; i < 3; i++) A.stroke(curve(F.map([[0.02, -0.02 + i * 0.018], [L * 0.5, -0.024 + i * 0.022], [L * 0.95, -0.026 + i * 0.024]]), 6), 0.0013, { taper: 0.4 });
  A.keyline(0.0038);
  return A.build();
}

/** the rival alchemists' gowns, by variant: umber, slate, oxblood, soot */
const ALCHEMIST_GOWN = ['#6B4A2E', '#34506B', '#6E3128', '#4C4C40'];

type HandShape = { outline: Pt[]; lines: Pt[][]; nails?: Pt[] };

/** a hand in the forearm's (u, v) frame, its wrist at u = U (rest pose: hanging, thumb to the front) */
function handShape(kind: Hand, U: number): HandShape {
  const S = (pts: Pt[]) => pts.map(([u, v]) => [U + u, v] as Pt);
  switch (kind) {
    case 'fist':
    case 'hold':
      return {
        outline: S([[0.0, 0.016], [0.014, 0.021], [0.036, 0.022], [0.052, 0.014], [0.058, 0.0], [0.052, -0.014], [0.034, -0.019], [0.0, -0.016]]),
        lines: [
          S([[0.016, 0.02], [0.034, 0.014], [0.044, 0.004]]), // the thumb across the knuckles
          S([[0.04, -0.017], [0.046, -0.008], [0.05, 0.002]]),
          S([[0.03, -0.018], [0.038, -0.009], [0.042, 0.0]]),
          S([[0.02, -0.017], [0.026, -0.008]]),
        ],
      };
    case 'point':
      return {
        outline: S([[0.0, 0.016], [0.014, 0.021], [0.034, 0.02], [0.05, 0.016], [0.088, 0.012], [0.094, 0.007], [0.09, 0.003], [0.054, 0.003], [0.056, -0.006], [0.05, -0.016], [0.032, -0.019], [0.0, -0.016]]),
        lines: [
          S([[0.05, 0.009], [0.07, 0.008], [0.086, 0.007]]),
          S([[0.016, 0.02], [0.032, 0.012], [0.044, 0.008]]),
          S([[0.036, -0.018], [0.046, -0.01], [0.05, -0.002]]),
        ],
      };
    case 'wave':
      return {
        outline: S([[0.0, 0.016], [0.012, 0.024], [0.026, 0.036], [0.032, 0.033], [0.026, 0.019], [0.06, 0.024], [0.08, 0.026], [0.082, 0.02], [0.062, 0.012], [0.09, 0.012], [0.092, 0.005], [0.066, 0.002], [0.086, -0.006], [0.084, -0.012], [0.062, -0.01], [0.074, -0.019], [0.07, -0.024], [0.046, -0.02], [0.028, -0.02], [0.0, -0.016]]),
        lines: [S([[0.03, 0.006], [0.044, 0.008]]), S([[0.034, -0.006], [0.046, -0.006]])],
      };
    case 'none':
      return { outline: [], lines: [] };
    case 'open':
    default:
      // (sweep 8) a real open hand: the thumb apart from the palm and four fingers cut into its outline, a little spread;
      // it was a mitten with three lines, a paddle at any distance
      return {
        outline: S([
          [0.0, 0.016], [0.012, 0.022], [0.028, 0.028], [0.042, 0.034], [0.05, 0.033], [0.049, 0.027], [0.036, 0.018], [0.03, 0.0145],
          [0.05, 0.0165], [0.066, 0.0185], [0.077, 0.0185], [0.0795, 0.0145], [0.0745, 0.0105], [0.058, 0.0085],
          [0.072, 0.0078], [0.0855, 0.0068], [0.0885, 0.0024], [0.0845, -0.0012], [0.06, -0.0009],
          [0.073, -0.0032], [0.0835, -0.0052], [0.0855, -0.0094], [0.0815, -0.0124], [0.057, -0.0102],
          [0.066, -0.0138], [0.0725, -0.0162], [0.0725, -0.0202], [0.0675, -0.0222], [0.05, -0.0205], [0.026, -0.019], [0.0, -0.016],
        ]),
        lines: [
          S([[0.05, 0.0088], [0.058, 0.0085]]),
          S([[0.05, -0.0009], [0.06, -0.0009]]),
          S([[0.048, -0.0102], [0.057, -0.0102]]),
          S([[0.022, 0.014], [0.034, 0.012], [0.04, 0.006]]), // the thumb's root
          S([[0.046, 0.012], [0.046, 0.002], [0.044, -0.012]]), // the knuckles' line
        ],
      };
  }
}

/** the forearm and hand: from the elbow pin down (rest pose: hanging, thumb forward) */
function forearm(o: ArmOpts, el: Pt, hand: Pt): PartBuild {
  const A = new PartArt(o.far ? 'foreF' : 'foreN', RES_BODY, o.seed + 1);
  const wide = o.sleeve === 'wide' || o.sleeve === 'gown';
  const bare = o.sleeve === 'rolled';
  // the wrist sits 0.045 above the hold point (the palm's centre)
  const F = limb(el, hand);
  const U = F.L - 0.045;
  const H = handShape(o.hand, U);
  const noHand = o.hand === 'none';
  // the sleeve's half-widths: round elbow end, mid, wrist (a bell for gowns)
  const wE = wide ? 0.033 : 0.021, wM = wide ? 0.042 : 0.022, wW = wide ? 0.056 : bare ? 0.015 : 0.019;
  const cuffU = bare ? 0.045 : U;
  // outline: the elbow's round end, down the front, (the bell's mouth), the hand, back up
  const front: Pt[] = [[-wE * 0.55, wE * 0.82], [0.0, wE], [U * 0.45, wM], [U * 0.92, wW]];
  const back: Pt[] = [[U * 0.92, -wW], [U * 0.45, -wM], [0.0, -wE], [-wE * 0.55, -wE * 0.82], [-wE, 0.0]];
  let uv: Pt[];
  if (wide) uv = [...front, [U + 0.004, wW * 1.05], [U - 0.004, 0.017], ...(noHand ? [] : H.outline.slice(1, -1)), [U - 0.004, -0.017], [U + 0.004, -wW * 1.05], ...back];
  else uv = [...front, [U, wW], ...(noHand ? [[U + 0.01, 0.0] as Pt] : H.outline.slice(1, -1)), [U, -wW], ...back];
  // bare forearms taper from the rolled cuff to the wrist
  if (bare) {
    uv = [[-wE * 0.55, wE * 0.82], [0.0, wE], [cuffU, 0.022], [cuffU + 0.004, 0.018], [U * 0.6, 0.019], [U, 0.016], ...H.outline.slice(1, -1), [U, -0.016], [U * 0.6, -0.019], [cuffU + 0.004, -0.018], [cuffU, -0.022], [0.0, -wE], [-wE * 0.55, -wE * 0.82], [-wE, 0.0]];
  }
  const outline = cr(F.map(uv), true, 4);
  A.outline(outline);
  // regions: the sleeve, the bare forearm, the hand
  const sleeveUV: Pt[] = bare
    ? [[-wE, 0.0], [-wE * 0.55, wE * 0.82], [0.0, wE], [cuffU, 0.023], [cuffU, -0.023], [0.0, -wE], [-wE * 0.55, -wE * 0.82]]
    : [...front, [U + (wide ? 0.004 : 0.002), wW * (wide ? 1.05 : 1.0)], [U + (wide ? 0.004 : 0.002), -wW * (wide ? 1.05 : 1.0)], ...back];
  const sleeve = blob(F.map(sleeveUV), 5);
  if (bare) {
    const arm = blob(F.map([[cuffU - 0.004, 0.02], [U * 0.6, 0.0195], [U + 0.004, 0.0165], [U + 0.004, -0.0165], [U * 0.6, -0.0195], [cuffU - 0.004, -0.02]]), 5);
    A.region(arm, { ...cyl(F.P(cuffU, 0), F.P(U, 0), 0.019, 0.02, { ring: 0.3, k: 0.6 }), stip: 1 });
    A.wash(arm, C.flesh, 0.3, { pool: 0.25 });
  }
  if (!noHand) {
    const hp = blob(F.map(H.outline), 4);
    const hc = F.P(U + 0.035, 0.0);
    A.region(hp, ball(hc, 0.03, 0.03, 0.02, 1, 0.55));
    A.wash(hp, C.flesh, 0.3, { pool: 0.25 });
    for (const l of H.lines) A.stroke(curve(F.map(l), 4), 0.0011, { taper: 0.35, swell: 0.4 });
    A.stroke(cr(F.map(H.outline), true, 4), 0.0016, { closed: true, swell: 0.8 });
  }
  A.region(sleeve, cyl(el, F.P(U, 0), (wE + wW) * 0.5, (o.far ? 0.26 : 0.06) + (o.dark ?? 0), { ring: 0.5, k: 0.62 }));
  A.wash(sleeve, o.wash, o.washA ?? 0.72);
  // the cuff: a white linen band at the wrist (or the rolled sleeve's band)
  if (!wide) {
    const c0 = bare ? cuffU - 0.014 : U - 0.012;
    const cw = bare ? 0.024 : wW + 0.0025;
    const cuff = blob(F.map([[c0, cw], [c0 + 0.014, cw + 0.001], [c0 + 0.014, -cw - 0.001], [c0, -cw]]), 3);
    A.region(cuff, flat(0.05, 0.2));
    A.wash(cuff, C.white, 0.0);
    A.stroke(cuff, 0.0015, { closed: true, swell: 0.6 });
    for (let i = 1; i < 4; i++) A.stroke(curve(F.map([[c0 + 0.0035 * i, cw * 0.8], [c0 + 0.0035 * i, -cw * 0.8]]), 2), 0.0007, { taper: 0.3 });
  } else {
    // the bell's lining shows at its mouth; folds run down it
    A.stroke(curve(F.map([[U - 0.002, wW * 1.0], [U + 0.006, 0.0], [U - 0.002, -wW * 1.0]]), 5), 0.002, { taper: 0.1 });
    for (let i = 0; i < 4; i++) A.stroke(curve(F.map([[0.01, -0.024 + i * 0.016], [U * 0.5, -0.03 + i * 0.02], [U * 0.95, -0.044 + i * 0.03]]), 6), 0.0013, { taper: 0.4 });
  }
  if (!wide && !bare) for (let i = 0; i < 2; i++) A.stroke(curve(F.map([[0.02 + i * 0.03, wE * 0.8], [0.026 + i * 0.03, 0.0], [0.02 + i * 0.03, -wE * 0.7]]), 4), 0.0011, { taper: 0.45 });
  A.stroke(sleeve, 0.0018, { closed: true, swell: 0.8 });
  // props in the hand
  drawProp(A, o.prop ?? 'none', hand);
  A.keyline(0.0038);
  return A.build();
}

/** a convex-ish smooth hull of points (gift-wrap, then Catmull-Rom) */
function hullSmooth(pts: Pt[]): Pt[] {
  const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Pt[] = [];
  for (const p of P) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  return blob(hull, 5);
}

/** a thing held in the hand, drawn on the forearm piece (it turns with the hand) */
function drawProp(A: PartArt, prop: NonNullable<ArmOpts['prop']>, hand: Pt) {
  const [hx, hy] = hand;
  switch (prop) {
    case 'sliderule': {
      const r = tr([[-0.008, -0.12], [0.008, -0.12], [0.008, 0.07], [-0.008, 0.07]], hx + 0.004, hy + 0.03);
      A.region(r, flat(0.08, 1.57));
      A.wash(r, C.white, 0.0);
      A.stroke(r, 0.0018, { closed: true });
      A.stroke([[hx + 0.004, hy - 0.09], [hx + 0.004, hy + 0.1]], 0.001, { taper: 0 });
      for (let i = 0; i < 28; i++) A.stroke([[hx - 0.004, hy - 0.085 + i * 0.0065], [hx - 0.004 + (i % 5 === 0 ? 0.006 : 0.003), hy - 0.085 + i * 0.0065]], 0.0007, { taper: 0 });
      const cur = tr([[-0.011, -0.006], [0.011, -0.006], [0.011, 0.006], [-0.011, 0.006]], hx + 0.004, hy - 0.04);
      A.stroke(cur, 0.0012, { closed: true });
      break;
    }
    case 'list': {
      const r = tr([[-0.03, -0.02], [0.022, -0.026], [0.03, 0.05], [-0.022, 0.056]], hx + 0.01, hy - 0.025);
      A.region(r, flat(0.03, 0.1));
      A.stroke(r, 0.0016, { closed: true });
      for (let i = 0; i < 7; i++) A.stroke([[hx - 0.012, hy + 0.02 - i * 0.009], [hx + 0.02 - h1(i) * 0.012, hy + 0.019 - i * 0.009]], 0.0009, { taper: 0.2 });
      for (let i = 0; i < 7; i++) A.stroke([[hx - 0.017, hy + 0.019 - i * 0.009], [hx - 0.014, hy + 0.021 - i * 0.009]], 0.0009, { taper: 0 }); // tick boxes
      break;
    }
    case 'crucible': {
      const cr2 = blob([[hx - 0.02, hy - 0.004], [hx + 0.03, hy - 0.004], [hx + 0.024, hy - 0.04], [hx + 0.005, hy - 0.05], [hx - 0.014, hy - 0.04]], 6);
      A.region(cr2, ball([hx + 0.005, hy - 0.025], 0.026, 0.025, 0.3, 0, 0.6));
      A.wash(cr2, C.umber, 0.4);
      A.stroke(cr2, 0.0022, { closed: true });
      A.stroke(curve([[hx - 0.02, hy - 0.004], [hx + 0.005, hy + 0.002], [hx + 0.03, hy - 0.004]], 5), 0.0018, { taper: 0.1 });
      break;
    }
    case 'staff':
    case 'stick': {
      const L = prop === 'staff' ? 0.5 : 0.42;
      const st = tr([[-0.005, -L * 0.85], [0.005, -L * 0.85], [0.006, L * 0.4], [-0.006, L * 0.4]], hx + 0.003, hy + 0.025);
      A.region(st, cyl([hx + 0.003, hy - L * 0.8], [hx + 0.003, hy + L * 0.4], 0.006, 0.3));
      A.wash(st, C.umber, 0.35);
      A.stroke(st, 0.0018, { closed: true });
      break;
    }
    case 'sceptre': {
      const st = tr([[-0.004, -0.06], [0.004, -0.06], [0.004, 0.22], [-0.004, 0.22]], hx + 0.003, hy + 0.03);
      A.region(st, flat(0.3, 1.57));
      A.wash(st, GD.goldLeaf, 1, { gold: true });
      A.stroke(st, 0.0016, { closed: true });
      const orb = ellipse([hx + 0.003, hy + 0.265], 0.016, 0.016, 20);
      A.region(orb, ball([hx + 0.003, hy + 0.265], 0.016, 0.016, 0.2, 0, 0.6));
      A.wash(orb, GD.goldLeaf, 1, { gold: true });
      A.stroke(orb, 0.0016, { closed: true });
      A.stroke([[hx + 0.003, hy + 0.281], [hx + 0.003, hy + 0.3]], 0.002);
      A.stroke([[hx - 0.006, hy + 0.292], [hx + 0.012, hy + 0.292]], 0.002);
      break;
    }
    case 'basket': {
      const b = blob([[hx - 0.04, hy - 0.004], [hx + 0.045, hy - 0.004], [hx + 0.035, hy - 0.06], [hx - 0.03, hy - 0.06]], 5);
      A.region(b, { tone: (x, y) => 0.3 + 0.2 * Math.sin(x * 600) * Math.sin(y * 600), ph: (x, y) => [x + y, x - y] });
      A.wash(b, C.ochre, 0.35);
      A.stroke(b, 0.002, { closed: true });
      A.stroke(curve([[hx - 0.035, hy - 0.004], [hx, hy + 0.05], [hx + 0.04, hy - 0.004]], 6), 0.002);
      break;
    }
    case 'clicker': {
      // a slide clicker in the fist: a small rounded wand with two buttons, its tip toward the audience
      const k = tr([[-0.006, -0.02], [0.006, -0.02], [0.008, 0.05], [0.0, 0.056], [-0.008, 0.05]], hx + 0.012, hy - 0.04);
      A.region(k, { tone: () => 0.7, ph: (x, y) => [y, x] });
      A.wash(k, GD.azurite, 0.4);
      A.stroke(k, 0.0016, { closed: true });
      A.dot([hx + 0.012, hy + 0.0], 0.0024);
      A.dot([hx + 0.012, hy - 0.012], 0.0024);
      break;
    }
    case 'pen': {
      A.stroke(curve([[hx - 0.01, hy + 0.01], [hx + 0.01, hy - 0.03], [hx + 0.03, hy - 0.07]], 5), 0.0025, { taper: 0.4 });
      break;
    }
    default:
      break;
  }
}

// ================================================================ extras

/** the washing-woman's baby, swaddled, pinned at her breast (part 'baby'; its pin sits at the baby's centre) */
function baby(seed: number, at: Pt): PartBuild {
  const A = new PartArt('baby', RES_HEAD, seed);
  const [x, y] = at;
  const K = 1.45;
  const B = (pts: Pt[]) => pts.map(([px, py]) => [x + (px - x) * K, y + (py - y) * K] as Pt);
  const wrap = B(blob([[x - 0.055, y + 0.01], [x - 0.03, y + 0.035], [x + 0.02, y + 0.03], [x + 0.05, y + 0.012], [x + 0.045, y - 0.012], [x - 0.02, y - 0.03], [x - 0.06, y - 0.015]], 6));
  const face = B(ellipse([x + 0.034, y + 0.012], 0.017, 0.016, 24));
  A.outline(hullSmooth([...wrap, ...face]));
  A.region(wrap, drape({ xL: x - 0.09, xR: x + 0.075, yTop: y + 0.05, yBot: y - 0.045, folds: 3, base: 0.05, depth: 0.4 }));
  A.wash(wrap, C.white, 0.0);
  for (let i = 0; i < 4; i++) A.stroke(B(curve([[x - 0.05 + i * 0.022, y + 0.02], [x - 0.04 + i * 0.022, y], [x - 0.045 + i * 0.022, y - 0.02]], 5)), 0.0012, { taper: 0.3 });
  A.region(face, ball([x + 0.034 * K, y + 0.012 * K], 0.017 * K, 0.016 * K, 0.0, 1, 0.5));
  A.wash(face, C.flesh, 0.3);
  A.stroke(face, 0.0014, { closed: true });
  A.stroke(B(curve([[x + 0.03, y + 0.016], [x + 0.034, y + 0.018], [x + 0.038, y + 0.016]], 3)), 0.0009, { taper: 0.3 }); // sleeping eye
  A.stroke(B(curve([[x + 0.042, y + 0.017], [x + 0.045, y + 0.018], [x + 0.047, y + 0.016]], 3)), 0.0009, { taper: 0.3 });
  A.stroke(B(curve([[x + 0.036, y + 0.005], [x + 0.04, y + 0.004]], 2)), 0.0009, { taper: 0.3 });
  // a wisp of hair, a tiny fist at the blanket's edge
  A.stroke(B(curve([[x + 0.026, y + 0.026], [x + 0.032, y + 0.03], [x + 0.038, y + 0.028]], 3)), 0.0009, { taper: 0.3 });
  A.stroke(B(ellipse([x + 0.012, y + 0.016], 0.005, 0.004, 12)), 0.0009, { closed: true });
  A.keyline(0.0024);
  return A.build();
}

/** the brother's satchel (part 'satchel', pinned at his hip; packing it is gd-b's chorus) */
function satchel(seed: number): PartBuild {
  const A = new PartArt('satchel', RES_BODY, seed);
  const bag = blob([[-0.02, 0.58], [0.075, 0.58], [0.085, 0.5], [0.07, 0.45], [-0.01, 0.45], [-0.03, 0.5]], 6);
  const strap = blob([[-0.06, 0.8], [-0.045, 0.81], [0.06, 0.585], [0.045, 0.578]], 4);
  A.outline(hullSmooth([...bag, ...strap]));
  A.region(strap, flat(0.3, 1.0));
  A.region(bag, ball([0.03, 0.515], 0.06, 0.05, 0.22, 0, 0.6));
  A.wash(bag, C.leather, 0.5);
  A.wash(strap, C.leather, 0.5);
  const flap = blob([[-0.025, 0.58], [0.078, 0.58], [0.07, 0.53], [0.025, 0.515], [-0.02, 0.53]], 5);
  A.region(flap, ball([0.025, 0.55], 0.06, 0.04, 0.32, 0, 0.6));
  A.stroke(flap, 0.002, { closed: true });
  A.dot([0.025, 0.522], 0.004);
  A.stroke(strap, 0.0018, { closed: true });
  A.keyline(0.0038);
  return A.build();
}

/** a lectern for today's bosses (part 'lectern', standing in front of the figure): a slanted desk on a turned column */
function lectern(seed: number): PartBuild {
  const A = new PartArt('lectern', RES_BODY, seed);
  const outline: Pt[] = [
    [0.03, 0.0], [0.25, 0.0], [0.235, 0.035], [0.21, 0.05], [0.2, 0.09], [0.162, 0.1], [0.156, 0.3], [0.165, 0.33], [0.156, 0.36], [0.152, 0.54],
    [0.17, 0.56], [0.258, 0.605], [0.252, 0.64], [0.03, 0.598], [0.034, 0.572], [0.108, 0.56], [0.104, 0.54], [0.1, 0.36], [0.091, 0.33], [0.1, 0.3],
    [0.094, 0.1], [0.06, 0.09], [0.05, 0.05], [0.025, 0.035],
  ];
  A.outline(outline);
  const top: Pt[] = [[0.03, 0.598], [0.252, 0.64], [0.258, 0.605], [0.034, 0.572]];
  const edge: Pt[] = [[0.034, 0.572], [0.258, 0.605], [0.17, 0.56], [0.108, 0.56]];
  const col: Pt[] = [[0.104, 0.56], [0.152, 0.56], [0.156, 0.3], [0.165, 0.33], [0.156, 0.36], [0.162, 0.1], [0.094, 0.1], [0.1, 0.3], [0.091, 0.33], [0.1, 0.36]];
  const foot: Pt[] = [[0.03, 0.0], [0.25, 0.0], [0.235, 0.035], [0.21, 0.05], [0.2, 0.09], [0.06, 0.09], [0.05, 0.05], [0.025, 0.035]];
  A.region(col, cyl([0.128, 0.56], [0.128, 0.1], 0.03, 0.2));
  A.region(foot, { tone: (x, y) => 0.3 + 0.3 * (1 - y / 0.09), ph: (x, y) => [y, x] });
  A.region(edge, flat(0.55, 0.15));
  A.region(top, { tone: (x) => 0.22 + 0.2 * (x - 0.03) / 0.22, ph: (x, y) => [y - x * 0.19, x] });
  for (const p of [col, foot, edge, top]) {
    A.wash(p, GD.oak, 0.5);
    A.stroke(p, 0.0018, { closed: true, swell: 0.6 });
  }
  // the turned column's rings, the foot's mouldings, a cloth hanging from the desk with an azurite fringe
  for (const y of [0.3, 0.33, 0.36, 0.52]) A.stroke(curve([[0.098, y], [0.128, y - 0.004], [0.158, y]], 4), 0.0014, { taper: 0.1 });
  const cloth: Pt[] = [[0.06, 0.578], [0.2, 0.594], [0.19, 0.46], [0.07, 0.45]];
  A.region(cloth, drape({ xL: 0.06, xR: 0.2, yTop: 0.59, yBot: 0.45, folds: 3, base: 0.15, depth: 0.4 }));
  A.wash(cloth, GD.azurite, 0.72);
  A.stroke(cloth, 0.0018, { closed: true });
  for (let i = 0; i < 16; i++) A.stroke(curve([[0.07 + i * 0.0078, 0.452 - i * 0.0006], [0.071 + i * 0.0078, 0.44 - i * 0.0006]], 2), 0.0012, { taper: 0.3 });
  A.keyline(0.0036);
  return A.build();
}

// ================================================================ the roles

/** build a role's art (cached by gd-figures.ts per role+variant) */
export function buildRole(role: Role, variant = 0): RoleArt {
  const v = variant;
  const seed = ROLES.indexOf(role) * 17 + v * 5 + 3;
  const mk = (stature: number, parts: Partial<Record<PartName, PartBuild>>): RoleArt => ({ role, variant, stature, joints: J0, parts });
  const arms = (s: Omit<ArmOpts, 'far' | 'hand' | 'prop'>, handN: Hand, handF: Hand, propN: ArmOpts['prop'] = 'none', propF: ArmOpts['prop'] = 'none') => ({
    armN: upperArm({ ...s, hand: handN }, J0.shN, J0.elN),
    foreN: forearm({ ...s, hand: handN, prop: propN }, J0.elN, J0.handN),
    armF: upperArm({ ...s, hand: handF, far: true }, J0.shF, J0.elF),
    foreF: forearm({ ...s, hand: handF, prop: propF, far: true }, J0.elF, J0.handF),
  });
  switch (role) {
    case 'brother': {
      // a young journeyman alchemist: vermilion doublet, paned breeches, flat cap, a belt pouch
      const parts: RoleArt['parts'] = {
        body: body({ kind: 'doublet', main: C.vermilion, mainA: 0.82, second: C.vermLight, secondA: 0.68, belt: true, seed }),
        head: head({ hat: 'cap', beard: 'none', hair: 'curly', age: 'young', hatWash: '#4A3A30', hairWash: C.hair, seed }),
        ...arms({ sleeve: 'fitted', wash: C.vermilion, washA: 0.8, seed }, 'open', 'open'),
      };
      if (v === 1) parts.satchel = satchel(seed);
      return mk(1.0, parts);
    }
    case 'sister': {
      // verdigris bodice and skirt, white apron, linen coif
      return mk(0.95, {
        body: body({ kind: 'dress', main: C.verdigris, mainA: 0.8, second: C.verdigris, secondA: 0.68, apron: true, seed }),
        head: head({ hat: 'coif', beard: 'none', hair: 'tied', age: 'young', female: true, hatWash: C.white, seed }),
        ...arms({ sleeve: 'puffed', wash: C.verdigris, washA: 0.78, seed }, 'open', 'open'),
      });
    }
    case 'king': {
      // the King: no one real. Ink robe, ermine facing, crown and sceptre in gold leaf
      return mk(1.02, {
        body: body({ kind: 'kingrobe', main: C.madder, mainA: 0.6, second: C.madder, secondA: 0.45, trim: 'ermine', seed }),
        head: head({ hat: 'crown', beard: 'short', hair: 'short', age: 'mid', seed }),
        ...arms({ sleeve: 'gown', wash: C.madder, washA: 0.6, seed }, 'hold', 'open', 'sceptre'),
      });
    }
    case 'washer': {
      // the washing-woman: kerchief, rolled sleeves, ochre skirt, her baby pinned at her breast
      const s = 0.94;
      return mk(s, {
        body: body({ kind: 'dress', main: C.ochre, mainA: 0.62, second: C.umber, secondA: 0.45, apron: true, seed }),
        head: head({ hat: 'kerchief', beard: 'none', hair: 'tied', age: 'mid', female: true, hatWash: C.verdLight, seed }),
        ...arms({ sleeve: 'rolled', wash: C.ochre, washA: 0.62, seed }, 'open', 'open'),
        baby: baby(seed, [0.035, 0.7]),
      });
    }
    case 'townsman': {
      const hats: Hat[] = ['brimmed', 'cap', 'hood', 'none'];
      const washes = [C.verdigris, C.ochre, C.umber, C.azLight];
      return mk(0.98 + 0.03 * h1(v), {
        body: body({ kind: 'doublet', main: washes[v % 4], mainA: 0.62, second: C.grey, secondA: 0.45, apron: v % 2 === 1, belt: v % 2 === 0, width: 1 + 0.12 * (v % 3) - 0.06, seed }),
        head: head({ hat: hats[v % 4], beard: v % 3 === 0 ? 'short' : v % 3 === 1 ? 'stubble' : 'none', hair: v % 2 ? 'short' : 'curly', age: v % 4 === 2 ? 'old' : 'mid', hatWash: C.umber, seed }),
        ...arms({ sleeve: v % 2 ? 'rolled' : 'fitted', wash: washes[v % 4], washA: 0.62, seed }, 'open', v === 2 ? 'hold' : 'open', 'none', v === 2 ? 'stick' : 'none'),
      });
    }
    case 'townswoman': {
      const washes = [C.vermLight, C.azLight, C.ochre, C.verdLight];
      return mk(0.93 + 0.03 * h1(v + 2), {
        body: body({ kind: 'dress', main: washes[v % 4], mainA: 0.66, second: washes[(v + 1) % 4], secondA: 0.55, apron: v % 2 === 0, seed }),
        head: head({ hat: v % 2 ? 'kerchief' : 'coif', beard: 'none', hair: 'tied', age: v === 3 ? 'old' : 'mid', female: true, hatWash: C.white, seed }),
        ...arms({ sleeve: 'puffed', wash: washes[v % 4], washA: 0.66, seed }, v === 1 ? 'hold' : 'open', 'open', v === 1 ? 'basket' : 'none'),
      });
    }
    case 'child': {
      const girl = v % 2 === 1;
      const parts = girl
        ? {
          body: body({ kind: 'dress', main: C.vermLight, mainA: 0.62, second: C.ochre, secondA: 0.5, apron: true, seed }),
          head: head({ hat: 'coif', beard: 'none', hair: 'tied', age: 'child', female: true, hatWash: C.white, seed }),
          ...arms({ sleeve: 'puffed', wash: C.vermLight, washA: 0.62, seed }, 'open', 'open'),
        }
        : {
          body: body({ kind: 'doublet', main: C.azLight, mainA: 0.66, second: C.grey, belt: false, seed }),
          head: head({ hat: 'none', beard: 'none', hair: 'curly', age: 'child', seed }),
          ...arms({ sleeve: 'fitted', wash: C.azLight, washA: 0.66, seed }, 'open', 'open'),
        };
      return mk(0.62, parts);
    }
    case 'elder': {
      // the town's elders: long gowns with fur facings, tall hats or skull caps, beards, staffs
      const hats: Hat[] = ['tall', 'skull', 'brimmed', 'tall', 'hood'];
      const beards: Beard[] = ['long', 'forked', 'short', 'long', 'short'];
      const washes = [C.umber, C.verdigris, C.vermilion, C.ochre, C.azLight];
      return mk(0.97 + 0.02 * h1(v * 3), {
        body: body({ kind: 'gown', main: washes[v % 5], mainA: 0.6, second: washes[v % 5], secondA: 0.5, trim: 'fur', width: 1.05 + 0.1 * h1(v + 9), seed }),
        head: head({ hat: hats[v % 5], beard: beards[v % 5], hair: 'short', age: 'old', hatWash: '#3E3026', seed }),
        ...arms({ sleeve: 'gown', wash: washes[v % 5], washA: 0.6, seed }, v % 2 ? 'hold' : 'open', 'open', v % 2 ? 'staff' : 'none'),
      });
    }
    case 'alchemist': {
      // rival alchemists, shabbier with each variant (human, never animals), each with his crucible
      return mk(0.96 - 0.02 * v, {
        // (sweep 8) each in his own deep pigment, darker than the town's roofs and the page (they were all pale tan or grey:
        // low-contrast on cream in the row, lost on the rivals' busy plate)
        body: body({ kind: 'gown', main: ALCHEMIST_GOWN[v % 4], mainA: 0.72, patched: v >= 1, seed }),
        head: head({ hat: v % 2 ? 'brimmed' : 'hood', beard: v === 0 ? 'short' : v === 1 ? 'stubble' : 'long', hair: 'long', age: v > 1 ? 'old' : 'mid', hatWash: '#5A4A3A', seed }),
        ...arms({ sleeve: 'gown', wash: ALCHEMIST_GOWN[v % 4], washA: 0.72, seed }, 'hold', 'open', 'crucible'),
      });
    }
    case 'boss': {
      // today's AI bosses (no one real): a modern lecturer on a stage, anonymous: a square academic cap with a
      // tassel, a long open black gown with wide sleeves and azurite facings over a suit and tie, a slide clicker
      return mk(0.99 + 0.02 * h1(v * 7), {
        body: body({ kind: 'gown', main: '#2A2A36', mainA: 0.62, second: '#2A2A36', secondA: 0.6, trim: 'none', suit: true, seed }),
        head: head({ hat: 'mortar', beard: 'none', hair: 'short', age: v % 2 ? 'mid' : 'young', hatWash: '#24324A', smile: 0.6, seed }),
        ...arms({ sleeve: 'gown', wash: '#2A2A36', washA: 0.62, dark: 0.5, seed }, 'hold', v % 2 ? 'point' : 'open', 'clicker'),
        lectern: lectern(seed),
      });
    }
    case 'mother': {
      // the mother: an engineer herself, a slide rule and her list of questions (sung by the sister: verdigris)
      return mk(0.94, {
        body: body({ kind: 'dress', main: C.verdigris, mainA: 0.74, second: C.azLight, secondA: 0.5, hem: 0.16, seed }),
        head: head({ hat: 'bun', beard: 'none', hair: 'tied', age: 'mid', female: true, hairWash: C.hair, seed }),
        // (sweep 8) open hands: 'hold' with the slide rule and the list read as a stump at the end of a pale strip; the page
        // says who she is ("A mother, and an engineer herself") and her list stands beside her
        ...arms({ sleeve: 'shirt', wash: C.verdigris, washA: 0.7, seed }, 'open', 'open'),
      });
    }
    case 'engineer': {
      // the breezy engineer: shirt sleeves, waistcoat, a smile and a wave (azurite: the second chapter)
      return mk(1.0, {
        body: body({ kind: 'modern', main: C.azurite, mainA: 0.78, second: C.grey, secondA: 0.55, seed }),
        head: head({ hat: 'none', beard: 'none', hair: 'short', age: 'young', smile: 1, seed }),
        ...arms({ sleeve: 'rolled', wash: C.white, washA: 0.0, seed }, 'wave', 'open', 'none', 'pen'),
      });
    }
  }
}
