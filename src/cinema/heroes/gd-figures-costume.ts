import { GD } from '../songs/gold/palette.ts';
import {
  PartArt, RES_BODY, RES_HEAD, blob, curve, ellipse, cyl, ball, drape, flat, h1, tr,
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
      top = [[0.05, 0.958], [0.064, 0.972], [0.052, 0.99], [0.02, 1.004], [-0.025, 1.002], [-0.058, 0.985], [-0.058, 0.955], [-0.048, 0.912], [-0.03, 0.876]];
      hatPts = blob([[0.064, 0.972], [0.05, 0.992], [0.015, 1.006], [-0.03, 1.003], [-0.06, 0.985], [-0.058, 0.957], [-0.02, 0.96], [0.03, 0.962]]);
      hatField = cyl([-0.06, 0.975], [0.065, 0.975], 0.02, 0.3, { ring: 0.2 });
      break;
    case 'coif': // a linen coif framing the face, tied under the chin
    case 'kerchief':
      top = [[0.044, 0.968], [0.03, 0.992], [-0.006, 1.002], [-0.042, 0.988], [-0.058, 0.952], [-0.056, 0.905], [-0.04, 0.87], [-0.025, 0.85]];
      hatPts = blob([[0.044, 0.968], [0.03, 0.992], [-0.006, 1.002], [-0.042, 0.988], [-0.058, 0.952], [-0.056, 0.905], [-0.04, 0.87], [-0.012, 0.88], [-0.012, 0.93], [0.012, 0.958], [0.04, 0.958]], 8);
      hatField = ball([-0.01, 0.95], 0.055, 0.06, 0.04, 0, 0.55);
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
    case 'mortar': // an academic cap: the board tipped toward us, a tassel
      top = [[0.05, 0.962], [0.07, 0.99], [0.05, 1.012], [-0.04, 1.02], [-0.07, 0.998], [-0.05, 0.955], [-0.046, 0.905], [-0.03, 0.876]];
      hatPts = [[0.07, 0.99], [0.05, 1.012], [-0.04, 1.02], [-0.07, 0.998], [-0.045, 0.983], [-0.04, 0.962], [0.045, 0.965], [0.05, 0.982]];
      hatField = flat(0.62, 0.15);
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
  A.region(face, ball([0.004, 0.925], 0.054, 0.07, old ? 0.08 : 0.02, 1, 0.55));
  // the hair (bare-headed or under a brim)
  const hairPts: Pt[] =
    o.hair === 'bald' ? []
      : o.hair === 'long' ? blob([[0.04, 0.975], [0.028, 0.99], [-0.005, 0.998], [-0.04, 0.985], [-0.058, 0.945], [-0.062, 0.88], [-0.05, 0.845], [-0.028, 0.87], [-0.026, 0.92], [-0.004, 0.955], [0.03, 0.962]], 8)
        : o.hair === 'tied' ? blob([[0.042, 0.97], [0.028, 0.988], [-0.005, 0.995], [-0.045, 0.99], [-0.075, 0.975], [-0.072, 0.945], [-0.05, 0.93], [-0.03, 0.915], [-0.02, 0.945], [0.01, 0.962]], 8)
          : blob([[0.044, 0.966], [0.03, 0.988], [-0.005, 0.996], [-0.04, 0.983], [-0.054, 0.945], [-0.048, 0.905], [-0.03, 0.9], [-0.026, 0.935], [-0.004, 0.955], [0.03, 0.958]], 8);
  if (hairPts.length && o.hat !== 'coif' && o.hat !== 'kerchief' && o.hat !== 'hood') {
    // hair: lines that flow from the crown, a little curl
    A.region(hairPts, {
      tone: (x, y) => 0.42 + 0.25 * Math.max(0, -(x + 0.01) * 8) + 0.1 * Math.sin(x * 300 + y * 200),
      ph: (x, y) => {
        const a = Math.atan2(y - 0.94, x - 0.0);
        const r = Math.hypot(x, y - 0.94);
        return [a * 0.03 + (o.hair === 'curly' ? 0.004 * Math.sin(r * 400) : 0), r * 0.8];
      },
    });
    A.wash(hairPts, o.hairWash ?? C.hair, 0.35);
    // locks: a few long strokes
    for (let i = 0; i < 9; i++) {
      const a0 = 0.25 + i * 0.28;
      const r0 = 0.03 + 0.02 * h1(o.seed + i);
      const p0: Pt = [Math.cos(a0) * 0.012, 0.975 + Math.sin(a0) * 0.012];
      const p1: Pt = [Math.cos(a0) * (r0 + 0.02) * 1.1, 0.94 + Math.sin(a0) * (r0 + 0.02)];
      const pm: Pt = [(p0[0] + p1[0]) / 2 + (o.hair === 'curly' ? 0.008 * Math.sin(i * 2.3) : 0.003), (p0[1] + p1[1]) / 2];
      if (p1[0] > 0.035 && p1[1] < 0.96) continue;
      A.stroke(curve([p0, pm, p1], 6), 0.0016, { swell: 0.3, taper: 0.4 });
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
      if (hw) A.wash(hatPts, hw, o.hat === 'coif' || o.hat === 'kerchief' ? 0.18 : 0.55);
      A.stroke(hatPts, 0.0024, { closed: true, swell: 0.9 });
    }
    if (o.hat === 'cap') A.stroke(curve([[-0.058, 0.957], [-0.01, 0.962], [0.05, 0.96]], 6), 0.0022, { taper: 0.2 });
    if (o.hat === 'tall' || o.hat === 'brimmed') A.stroke(curve([[-0.062, 0.976], [0.0, 0.968], [0.06, 0.975]], 6), 0.0026, { taper: 0.15 });
    if (o.hat === 'mortar') {
      A.stroke(curve([[0.0, 1.0], [-0.012, 0.985], [-0.02, 0.955], [-0.016, 0.94]], 6), 0.0016, { taper: 0.3 }); // tassel cord
      A.ink(ellipse([-0.016, 0.936], 0.004, 0.008, 12));
      A.stroke(curve([[0.045, 0.965], [0.0, 0.958], [-0.04, 0.962]], 5), 0.002, { taper: 0.1 });
    }
    if (o.hat === 'coif' || o.hat === 'kerchief') {
      // the coif's folds, and its tie under the chin
      for (let i = 0; i < 4; i++) A.stroke(curve([[-0.05 + i * 0.012, 0.985 - i * 0.004], [-0.045 + i * 0.012, 0.94], [-0.035 + i * 0.008, 0.89]], 6), 0.0012, { taper: 0.4, swell: 0.3 });
      A.stroke(curve([[0.03, 0.872], [0.012, 0.858], [-0.012, 0.86]], 5), 0.0016, { taper: 0.3 });
    }
  }
  // face washes: a light flesh tint, a blush on the cheek
  A.wash(face, C.flesh, child ? 0.32 : 0.26, { pool: 0.25 });
  A.wash(ellipse([0.03, 0.91], 0.012, 0.009, 20), '#E07A62', fem || child ? 0.2 : 0.1, { pool: 0.1 });
  // --- the features (three-quarter, facing +x)
  const eyeY = 0.932;
  // brow
  A.stroke(curve([[0.018, eyeY + 0.013], [0.032, eyeY + 0.017], [0.046, eyeY + 0.013]], 6), old ? 0.0024 : 0.002, { taper: 0.35, swell: 0.4 });
  // upper lid and lash line, lower lid, iris
  A.stroke(curve([[0.022, eyeY + 0.001], [0.031, eyeY + 0.006], [0.041, eyeY + 0.002]], 6), 0.0021, { taper: 0.25, swell: 0.3 });
  A.stroke(curve([[0.025, eyeY - 0.003], [0.033, eyeY - 0.0045], [0.039, eyeY - 0.002]], 5), 0.0009, { taper: 0.4 });
  A.ink(ellipse([0.0335, eyeY + 0.0005], 0.0034, 0.0038, 14));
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
  A.keyline(0.0026);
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
    A.keyline(0.0032);
    return A.build();
  }
  // ---- long garments: gown (elders, alchemists, bosses), the King's robe, a woman's dress
  const dress = o.kind === 'dress';
  const king = o.kind === 'kingrobe';
  const hem = o.hem ?? (dress ? 0.03 : 0.04);
  const flare = dress ? 0.13 : king ? 0.15 : 0.11;
  const waistY = dress ? 0.6 : 0.58;
  const outline = blob([
    [X(0.02), 0.862], [X(0.045), 0.83], [X(dress ? 0.07 : 0.08), 0.765], [X(dress ? 0.074 : 0.084), 0.69], [X(dress ? 0.05 : 0.07), waistY],
    [X(flare * 0.75), 0.4], [X(flare), hem + 0.03], [X(flare * 1.02), hem],
    [0.11, hem * 0.4], [0.105, 0.0], [0.02, 0.0], [-0.05, 0.0], [-0.07, hem * 0.4],
    [X(-flare * 1.08), hem], [X(-flare * 1.04), hem + 0.04], [X(-flare * 0.78), 0.4], [X(dress ? -0.056 : -0.07), waistY], [X(dress ? -0.068 : -0.078), 0.7],
    [X(-0.08), 0.785], [X(-0.058), 0.825], [X(-0.022), 0.858],
  ], 5);
  A.outline(outline);
  const torso = blob([[X(0.022), 0.86], [X(0.045), 0.83], [X(0.075), 0.765], [X(0.08), 0.69], [X(0.06), waistY], [X(-0.062), waistY], [X(-0.075), 0.7], [X(-0.08), 0.785], [X(-0.058), 0.825], [X(-0.022), 0.856]], 6);
  const skirt = blob([[X(dress ? 0.05 : 0.07), waistY + 0.005], [X(flare * 0.75), 0.4], [X(flare), hem + 0.03], [X(flare * 1.02), hem], [X(-flare * 1.08), hem], [X(-flare * 1.04), hem + 0.04], [X(-flare * 0.78), 0.4], [X(dress ? -0.056 : -0.07), waistY + 0.005]], 6);
  // shoes peeping from under the hem
  const shoeN = blob([[0.03, hem + 0.004], [0.11, 0.02], [0.108, 0.0], [0.018, 0.0]], 6);
  const shoeF = blob([[-0.04, hem + 0.004], [0.02, 0.012], [0.018, 0.0], [-0.06, 0.0], [-0.066, 0.02]], 6);
  A.region(shoeF, flat(0.88, 0.0));
  A.region(shoeN, flat(0.75, 0.0));
  A.stroke(shoeN, 0.002, { closed: true });
  A.stroke(shoeF, 0.002, { closed: true });
  A.region(skirt, drape({ xL: X(-flare * 1.06), xR: X(flare), yTop: waistY, yBot: hem, folds: dress ? 7 : king ? 8 : 6, base: dress ? 0.12 : 0.2, depth: 0.6, fan: dress ? 0.9 : 0.6, seed: o.seed }));
  A.wash(skirt, o.second ?? o.main, o.secondA ?? (o.mainA ?? 0.55) * 0.85);
  A.region(torso, cyl([0.0, 0.84], [0.0, waistY], X(0.08), dress ? 0.1 : 0.16, { ring: 0.4 }));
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
  if (dress) {
    // bodice lacing, a white apron, a falling collar
    for (let i = 0; i < 6; i++) {
      const y = 0.79 - i * 0.03;
      A.stroke([[X(0.045), y], [X(0.062), y - 0.015]], 0.0012, { taper: 0.2 });
      A.stroke([[X(0.062), y], [X(0.045), y - 0.015]], 0.0012, { taper: 0.2 });
    }
    A.stroke(curve([[X(0.07), waistY + 0.002], [X(0.0), waistY - 0.008], [X(-0.058), waistY + 0.002]], 5), 0.0035, { taper: 0.05 });
    if (o.apron) {
      const ap = blob([[X(0.06), waistY - 0.004], [X(0.1), 0.35], [X(0.105), 0.1], [X(0.03), 0.085], [X(-0.02), 0.2], [X(-0.01), waistY - 0.006]], 6);
      A.region(ap, drape({ xL: X(-0.02), xR: X(0.105), yTop: waistY, yBot: 0.085, folds: 3, base: 0.04, depth: 0.35, fan: 0.4, seed: o.seed + 3 }));
      A.wash(ap, C.white, 0.0);
      A.stroke(ap, 0.0022, { closed: true });
      for (let i = 0; i < 3; i++) A.stroke(curve([[X(0.01 + i * 0.03), waistY - 0.02], [X(0.015 + i * 0.035), 0.3], [X(0.02 + i * 0.04), 0.1]], 6), 0.0014, { taper: 0.4 });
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
  A.keyline(0.0032);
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
  prop?: 'sliderule' | 'list' | 'crucible' | 'staff' | 'sceptre' | 'stick' | 'basket' | 'pen' | 'none';
  seed: number;
}

/** the upper arm: from the shoulder pin to the elbow (rest pose: hanging) */
function upperArm(o: ArmOpts, sh: Pt, el: Pt): PartBuild {
  const A = new PartArt(o.far ? 'armF' : 'armN', RES_BODY, o.seed);
  const wide = o.sleeve === 'wide' || o.sleeve === 'gown';
  const puff = o.sleeve === 'puffed';
  const r0 = wide ? 0.04 : puff ? 0.042 : 0.034, r1 = wide ? 0.045 : puff ? 0.026 : 0.028;
  const dx = el[0] - sh[0];
  const outline = blob([
    [sh[0] - r0 * 0.9, sh[1] + 0.012], [sh[0], sh[1] + r0 * 0.75], [sh[0] + r0 * 0.95, sh[1] + 0.008],
    [sh[0] + dx * 0.5 + r0 * (puff ? 1.05 : 0.95), sh[1] - 0.07], [el[0] + r1, el[1] + 0.012], [el[0] + r1 * 0.8, el[1] - 0.018], [el[0], el[1] - r1 * 0.95],
    [el[0] - r1 * 0.85, el[1] - 0.016], [el[0] - r1, el[1] + 0.014], [sh[0] + dx * 0.5 - r0 * 0.9, sh[1] - 0.07],
  ], 6);
  A.outline(outline);
  A.region(outline, cyl(sh, el, (r0 + r1) * 0.5, o.far ? 0.3 : 0.1, { ring: 0.6 }));
  A.wash(outline, o.wash, o.washA ?? 0.6);
  if (puff) for (let i = 0; i < 4; i++) A.stroke(curve([[sh[0] - 0.03 + i * 0.02, sh[1] + 0.01], [sh[0] - 0.026 + i * 0.019, sh[1] - 0.05], [sh[0] - 0.015 + i * 0.012, sh[1] - 0.1]], 6), 0.0016, { taper: 0.3 });
  else for (let i = 0; i < 3; i++) A.stroke(curve([[sh[0] + 0.02 - i * 0.012, sh[1] - 0.04 - i * 0.03], [sh[0] + 0.0 - i * 0.01, sh[1] - 0.045 - i * 0.03], [sh[0] - 0.02 - i * 0.008, sh[1] - 0.043 - i * 0.03]], 5), 0.0013, { taper: 0.4 });
  // a shoulder roll on doublets
  if (o.sleeve === 'fitted') A.stroke(curve([[sh[0] - 0.03, sh[1] - 0.012], [sh[0], sh[1] - 0.022], [sh[0] + 0.032, sh[1] - 0.01]], 5), 0.0024, { taper: 0.1 });
  A.keyline(0.003);
  return A.build();
}

/** the forearm and hand: from the elbow pin down (rest pose: hanging, thumb forward) */
function forearm(o: ArmOpts, el: Pt, hand: Pt): PartBuild {
  const A = new PartArt(o.far ? 'foreF' : 'foreN', RES_BODY, o.seed + 1);
  const wide = o.sleeve === 'wide' || o.sleeve === 'gown';
  const wr: Pt = [hand[0] - 0.002, hand[1] + 0.06]; // wrist
  const rE = wide ? 0.045 : 0.027, rW = wide ? 0.06 : 0.02;
  const bare = o.sleeve === 'rolled';
  // sleeve
  const sleeveEnd = bare ? el[1] - 0.05 : wr[1];
  const sleeve = wide
    ? blob([[el[0] - rE, el[1] + 0.014], [el[0], el[1] + rE * 0.7], [el[0] + rE * 0.95, el[1] + 0.01], [wr[0] + rW * 0.9, wr[1] + 0.03], [wr[0] + rW * 1.05, wr[1] - 0.01], [wr[0] + 0.01, wr[1] - 0.004], [wr[0] - rW * 1.1, wr[1] - 0.012], [wr[0] - rW * 0.9, wr[1] + 0.04]], 6)
    : blob([[el[0] - rE, el[1] + 0.014], [el[0], el[1] + rE * 0.8], [el[0] + rE, el[1] + 0.01], [wr[0] + rW * 1.25, sleeveEnd + 0.004], [wr[0] - rW * 1.2, sleeveEnd + 0.002]], 6);
  // the bare forearm (rolled sleeves) and the wrist
  const arm = blob([[el[0] - rE * 0.8, el[1] - 0.03], [el[0] + rE * 0.85, el[1] - 0.03], [wr[0] + 0.017, wr[1] + 0.004], [wr[0] - 0.017, wr[1] + 0.004]], 6);
  // the hand, by kind (rest pose: hanging, palm to the body, thumb toward +x)
  const hx = hand[0], hy = hand[1];
  let handPts: Pt[] = [];
  const fingers: Pt[][] = [];
  switch (o.hand) {
    case 'fist':
    case 'hold':
      handPts = blob([[hx - 0.017, hy + 0.06], [hx + 0.018, hy + 0.058], [hx + 0.024, hy + 0.03], [hx + 0.02, hy + 0.004], [hx - 0.004, hy - 0.004], [hx - 0.02, hy + 0.012], [hx - 0.022, hy + 0.04]], 6);
      for (let i = 0; i < 3; i++) fingers.push(curve([[hx - 0.012 + i * 0.002, hy + 0.035 - i * 0.012], [hx + 0.006, hy + 0.033 - i * 0.012], [hx + 0.014, hy + 0.028 - i * 0.011]], 4));
      fingers.push(curve([[hx + 0.016, hy + 0.05], [hx + 0.022, hy + 0.034], [hx + 0.016, hy + 0.024]], 4)); // thumb
      break;
    case 'point':
      handPts = blob([[hx - 0.017, hy + 0.06], [hx + 0.018, hy + 0.058], [hx + 0.02, hy + 0.03], [hx + 0.012, hy + 0.0], [hx + 0.01, hy - 0.035], [hx + 0.002, hy - 0.036], [hx - 0.002, hy + 0.006], [hx - 0.018, hy + 0.014], [hx - 0.022, hy + 0.04]], 6);
      fingers.push(curve([[hx + 0.004, hy + 0.01], [hx + 0.006, hy - 0.012], [hx + 0.006, hy - 0.03]], 4));
      for (let i = 0; i < 2; i++) fingers.push(curve([[hx - 0.014, hy + 0.03 - i * 0.012], [hx - 0.004, hy + 0.028 - i * 0.012]], 3));
      break;
    case 'wave':
    case 'open':
    default:
      handPts = blob([[hx - 0.017, hy + 0.06], [hx + 0.019, hy + 0.058], [hx + 0.028, hy + 0.035], [hx + 0.022, hy + 0.03], [hx + 0.014, hy + 0.0], [hx + 0.008, hy - 0.02], [hx - 0.004, hy - 0.024], [hx - 0.012, hy - 0.01], [hx - 0.02, hy + 0.02], [hx - 0.021, hy + 0.045]], 6);
      for (let i = 0; i < 3; i++) fingers.push(curve([[hx - 0.012 + i * 0.008, hy + 0.02], [hx - 0.01 + i * 0.008, hy + 0.0], [hx - 0.008 + i * 0.007, hy - 0.016]], 4));
      fingers.push(curve([[hx + 0.016, hy + 0.05], [hx + 0.026, hy + 0.036], [hx + 0.02, hy + 0.032]], 4));
      break;
  }
  const noHand = o.hand === 'none';
  const parts = noHand ? [sleeve] : [sleeve, handPts];
  // outline: the union of sleeve, (bare arm) and hand, approximated by a hull of their control shapes
  const all = [...sleeve, ...(bare ? arm : []), ...(noHand ? [] : handPts)];
  const outline = hullSmooth(all);
  A.outline(outline);
  if (bare) {
    A.region(arm, { ...cyl(el, wr, 0.02, 0.02, { ring: 0.3 }), stip: 1 });
    A.wash(arm, C.flesh, 0.26, { pool: 0.25 });
  }
  A.region(sleeve, cyl(el, wr, (rE + rW) * 0.5, o.far ? 0.3 : 0.12, { ring: 0.5 }));
  A.wash(sleeve, o.wash, o.washA ?? 0.6);
  if (!noHand) {
    A.region(handPts, { ...ball([hx, hy + 0.025], 0.022, 0.04, 0.03, 1, 0.55) });
    A.wash(handPts, C.flesh, 0.26, { pool: 0.25 });
    for (const f of fingers) A.stroke(f, 0.0012, { taper: 0.35 });
    A.stroke(handPts, 0.0018, { closed: true, swell: 0.7 });
  }
  // the cuff: a white linen band at the wrist
  if (!bare && !wide) {
    const cuff = blob([[wr[0] - rW * 1.25, wr[1] + 0.008], [wr[0] + rW * 1.3, wr[1] + 0.01], [wr[0] + rW * 1.3, wr[1] - 0.004], [wr[0] - rW * 1.25, wr[1] - 0.006]], 4);
    A.region(cuff, flat(0.06, 0.2));
    A.stroke(cuff, 0.0016, { closed: true });
  }
  if (bare) A.stroke(curve([[el[0] - rE, el[1] - 0.048], [el[0], el[1] - 0.055], [el[0] + rE, el[1] - 0.05]], 5), 0.0022, { taper: 0.1 });
  A.stroke(sleeve, 0.002, { closed: true, swell: 0.8 });
  for (let i = 0; i < 2; i++) A.stroke(curve([[el[0] + 0.014 - i * 0.008, el[1] - 0.03 - i * 0.04], [el[0] - 0.002 - i * 0.006, el[1] - 0.034 - i * 0.04], [el[0] - 0.016, el[1] - 0.03 - i * 0.04]], 4), 0.0012, { taper: 0.4 });
  // props in the hand
  drawProp(A, o.prop ?? 'none', hand);
  void parts;
  A.keyline(0.003);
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
  const wrap = blob([[x - 0.055, y + 0.01], [x - 0.03, y + 0.035], [x + 0.02, y + 0.03], [x + 0.05, y + 0.012], [x + 0.045, y - 0.012], [x - 0.02, y - 0.03], [x - 0.06, y - 0.015]], 6);
  const face = ellipse([x + 0.034, y + 0.012], 0.017, 0.016, 24);
  A.outline(hullSmooth([...wrap, ...face]));
  A.region(wrap, drape({ xL: x - 0.06, xR: x + 0.05, yTop: y + 0.035, yBot: y - 0.03, folds: 3, base: 0.05, depth: 0.4 }));
  A.wash(wrap, C.white, 0.0);
  for (let i = 0; i < 4; i++) A.stroke(curve([[x - 0.05 + i * 0.022, y + 0.02], [x - 0.04 + i * 0.022, y], [x - 0.045 + i * 0.022, y - 0.02]], 5), 0.0012, { taper: 0.3 });
  A.region(face, ball([x + 0.034, y + 0.012], 0.017, 0.016, 0.0, 1, 0.5));
  A.wash(face, C.flesh, 0.3);
  A.stroke(ellipse([x + 0.034, y + 0.012], 0.017, 0.016, 24), 0.0014, { closed: true });
  A.stroke(curve([[x + 0.03, y + 0.016], [x + 0.034, y + 0.018], [x + 0.038, y + 0.016]], 3), 0.0009, { taper: 0.3 }); // sleeping eye
  A.stroke(curve([[x + 0.042, y + 0.017], [x + 0.045, y + 0.018], [x + 0.047, y + 0.016]], 3), 0.0009, { taper: 0.3 });
  A.stroke(curve([[x + 0.036, y + 0.005], [x + 0.04, y + 0.004]], 2), 0.0009, { taper: 0.3 });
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
  A.keyline(0.0028);
  return A.build();
}

/** a lectern for today's bosses (part 'lectern', standing in front of the figure) */
function lectern(seed: number): PartBuild {
  const A = new PartArt('lectern', RES_BODY, seed);
  const top = blob([[-0.02, 0.6], [0.16, 0.66], [0.17, 0.63], [-0.01, 0.57]], 3);
  const post = [[0.05, 0.6], [0.09, 0.6], [0.1, 0.08], [0.04, 0.08]] as Pt[];
  const foot = [[-0.02, 0.08], [0.16, 0.08], [0.17, 0.0], [-0.03, 0.0]] as Pt[];
  A.outline(hullSmooth([...top, ...post, ...foot]));
  A.region(post, cyl([0.07, 0.6], [0.07, 0.08], 0.03, 0.2));
  A.region(foot, flat(0.4, 0.0));
  A.region(top, flat(0.25, -0.33));
  for (const p of [top, post, foot]) {
    A.wash(p, GD.azurite, 0.45);
    A.stroke(p, 0.0022, { closed: true });
  }
  A.keyline(0.0028);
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
        body: body({ kind: 'doublet', main: C.vermilion, mainA: 0.66, second: C.vermLight, secondA: 0.5, belt: true, seed }),
        head: head({ hat: 'cap', beard: 'none', hair: 'curly', age: 'young', hatWash: '#4A3A30', hairWash: C.hair, seed }),
        ...arms({ sleeve: 'fitted', wash: C.vermilion, washA: 0.62, seed }, 'open', 'open'),
      };
      if (v === 1) parts.satchel = satchel(seed);
      return mk(1.0, parts);
    }
    case 'sister': {
      // verdigris bodice and skirt, white apron, linen coif
      return mk(0.95, {
        body: body({ kind: 'dress', main: C.verdigris, mainA: 0.62, second: C.verdigris, secondA: 0.5, apron: true, seed }),
        head: head({ hat: 'coif', beard: 'none', hair: 'tied', age: 'young', female: true, hatWash: C.white, seed }),
        ...arms({ sleeve: 'puffed', wash: C.verdigris, washA: 0.6, seed }, 'open', 'open'),
      });
    }
    case 'king': {
      // the King: no one real. Ink robe, ermine facing, crown and sceptre in gold leaf
      return mk(1.02, {
        body: body({ kind: 'kingrobe', main: '#B9A68A', mainA: 0.25, second: '#B9A68A', secondA: 0.2, trim: 'ermine', seed }),
        head: head({ hat: 'crown', beard: 'short', hair: 'short', age: 'mid', seed }),
        ...arms({ sleeve: 'gown', wash: '#B9A68A', washA: 0.25, seed }, 'hold', 'open', 'sceptre'),
      });
    }
    case 'washer': {
      // the washing-woman: kerchief, rolled sleeves, ochre skirt, her baby pinned at her breast
      const s = 0.94;
      return mk(s, {
        body: body({ kind: 'dress', main: C.ochre, mainA: 0.38, second: C.ochre, secondA: 0.45, apron: true, seed }),
        head: head({ hat: 'kerchief', beard: 'none', hair: 'tied', age: 'mid', female: true, hatWash: C.verdLight, seed }),
        ...arms({ sleeve: 'rolled', wash: C.ochre, washA: 0.4, seed }, 'open', 'open'),
        baby: baby(seed, [0.03, 0.66]),
      });
    }
    case 'townsman': {
      const hats: Hat[] = ['brimmed', 'cap', 'hood', 'none'];
      const washes = [C.verdigris, C.ochre, C.umber, C.azLight];
      return mk(0.98 + 0.03 * h1(v), {
        body: body({ kind: 'doublet', main: washes[v % 4], mainA: 0.42, second: C.grey, secondA: 0.3, apron: v % 2 === 1, belt: v % 2 === 0, width: 1 + 0.12 * (v % 3) - 0.06, seed }),
        head: head({ hat: hats[v % 4], beard: v % 3 === 0 ? 'short' : v % 3 === 1 ? 'stubble' : 'none', hair: v % 2 ? 'short' : 'curly', age: v % 4 === 2 ? 'old' : 'mid', hatWash: C.umber, seed }),
        ...arms({ sleeve: v % 2 ? 'rolled' : 'fitted', wash: washes[v % 4], washA: 0.42, seed }, 'open', v === 2 ? 'hold' : 'open', 'none', v === 2 ? 'stick' : 'none'),
      });
    }
    case 'townswoman': {
      const washes = [C.vermLight, C.azLight, C.ochre, C.verdLight];
      return mk(0.93 + 0.03 * h1(v + 2), {
        body: body({ kind: 'dress', main: washes[v % 4], mainA: 0.45, second: washes[(v + 1) % 4], secondA: 0.38, apron: v % 2 === 0, seed }),
        head: head({ hat: v % 2 ? 'kerchief' : 'coif', beard: 'none', hair: 'tied', age: v === 3 ? 'old' : 'mid', female: true, hatWash: C.white, seed }),
        ...arms({ sleeve: 'puffed', wash: washes[v % 4], washA: 0.45, seed }, v === 1 ? 'hold' : 'open', 'open', v === 1 ? 'basket' : 'none'),
      });
    }
    case 'child': {
      const girl = v % 2 === 1;
      const parts = girl
        ? {
          body: body({ kind: 'dress', main: C.vermLight, mainA: 0.4, second: C.ochre, secondA: 0.35, apron: true, seed }),
          head: head({ hat: 'coif', beard: 'none', hair: 'tied', age: 'child', female: true, hatWash: C.white, seed }),
          ...arms({ sleeve: 'puffed', wash: C.vermLight, washA: 0.4, seed }, 'open', 'open'),
        }
        : {
          body: body({ kind: 'doublet', main: C.azLight, mainA: 0.45, second: C.grey, belt: false, seed }),
          head: head({ hat: 'none', beard: 'none', hair: 'curly', age: 'child', seed }),
          ...arms({ sleeve: 'fitted', wash: C.azLight, washA: 0.45, seed }, 'open', 'open'),
        };
      return mk(0.62, parts);
    }
    case 'elder': {
      // the town's elders: long gowns with fur facings, tall hats or skull caps, beards, staffs
      const hats: Hat[] = ['tall', 'skull', 'brimmed', 'tall', 'hood'];
      const beards: Beard[] = ['long', 'forked', 'short', 'long', 'short'];
      const washes = [C.umber, C.verdigris, C.vermilion, C.ochre, C.azLight];
      return mk(0.97 + 0.02 * h1(v * 3), {
        body: body({ kind: 'gown', main: washes[v % 5], mainA: 0.32, second: washes[v % 5], secondA: 0.28, trim: 'fur', width: 1.05 + 0.1 * h1(v + 9), seed }),
        head: head({ hat: hats[v % 5], beard: beards[v % 5], hair: 'short', age: 'old', hatWash: '#3E3026', seed }),
        ...arms({ sleeve: 'gown', wash: washes[v % 5], washA: 0.32, seed }, v % 2 ? 'hold' : 'open', 'open', v % 2 ? 'staff' : 'none'),
      });
    }
    case 'alchemist': {
      // rival alchemists, shabbier with each variant (human, never animals), each with his crucible
      return mk(0.96 - 0.02 * v, {
        body: body({ kind: 'gown', main: v > 1 ? C.grey : C.umber, mainA: 0.3, patched: v >= 1, seed }),
        head: head({ hat: v % 2 ? 'brimmed' : 'hood', beard: v === 0 ? 'short' : v === 1 ? 'stubble' : 'long', hair: 'long', age: v > 1 ? 'old' : 'mid', hatWash: '#5A4A3A', seed }),
        ...arms({ sleeve: 'gown', wash: v > 1 ? C.grey : C.umber, washA: 0.3, seed }, 'hold', 'open', 'crucible'),
      });
    }
    case 'boss': {
      // today's AI bosses: anonymous figures in academic gowns and caps (no one real), azurite, at a lectern
      return mk(0.99 + 0.02 * h1(v * 7), {
        body: body({ kind: 'gown', main: C.azurite, mainA: 0.5, second: C.azurite, secondA: 0.4, trim: 'none', seed }),
        head: head({ hat: 'mortar', beard: 'none', hair: 'short', age: v % 2 ? 'mid' : 'young', hatWash: '#24324A', smile: 0.6, seed }),
        ...arms({ sleeve: 'gown', wash: C.azurite, washA: 0.5, seed }, v % 2 ? 'point' : 'open', 'open'),
        lectern: lectern(seed),
      });
    }
    case 'mother': {
      // the mother: an engineer herself, a slide rule and her list of questions (sung by the sister: verdigris)
      return mk(0.94, {
        body: body({ kind: 'dress', main: C.verdigris, mainA: 0.5, second: C.azLight, secondA: 0.3, hem: 0.16, seed }),
        head: head({ hat: 'bun', beard: 'none', hair: 'tied', age: 'mid', female: true, hairWash: C.hair, seed }),
        ...arms({ sleeve: 'shirt', wash: C.verdigris, washA: 0.45, seed }, 'hold', 'hold', 'sliderule', 'list'),
      });
    }
    case 'engineer': {
      // the breezy engineer: shirt sleeves, waistcoat, a smile and a wave (azurite: the second chapter)
      return mk(1.0, {
        body: body({ kind: 'modern', main: C.azurite, mainA: 0.5, second: C.grey, secondA: 0.35, seed }),
        head: head({ hat: 'none', beard: 'none', hair: 'short', age: 'young', smile: 1, seed }),
        ...arms({ sleeve: 'rolled', wash: C.white, washA: 0.0, seed }, 'wave', 'open', 'none', 'pen'),
      });
    }
  }
}
