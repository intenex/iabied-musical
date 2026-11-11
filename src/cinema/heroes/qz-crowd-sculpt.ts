import * as THREE from 'three';
import { sphere, ellipsoid, cone, chain, box, torus, cylinder, xform, smin, smax, type SDF, type V3 } from './pieces-sculpt.ts';
import { Tagged, meshSparse, bakeAO, bakeRegions } from './qz-puppets-mesh.ts';

/**
 * THE STUDIO AUDIENCE'S SCULPTS (internal to heroes/qz-crowd.ts; No. 09, sweep 9). Pure: runs in Web Workers
 * (qz-crowd-worker.ts), so no DOM here.
 *
 * The same medium as the hostess and the skeptic (heroes/qz-puppets-sculpt.ts): every piece is a list of SDF
 * primitives in FIGURE SPACE, meshed by the puppets' mesher, with the regions painted crisp by its region bake.
 * A seated member of the audience: metres, the row's floor at y = 0, facing +Z (toward the stage once placed),
 * +X = the figure's own LEFT. About a 1.70 m adult at scale 1, the head a puppet's (a touch large).
 *
 * Regions (the crowd material's 8 slots; the colours are per person, heroes/qz-crowd.ts):
 *   0 skin · 1 cloth (jacket, dress, trousers, sleeve, the trilby) · 2 second cloth (shirt, cuff) · 3 hair (and the
 *   brows) · 4 lips · 5 accent (tie, pearls, pocket square; on a head: glasses, a hat band, the pillbox, a headband)
 *   6 dark paint (irises, the lash line, the open mouth, shoes, buttons) · 7 eye whites and teeth
 *
 * Pieces (PIECES):
 *   body:suit, body:dress   the seated body from the shoes to the neck, the upper arms bent to the elbows (rigid)
 *   head:<name>             the head (face, painted eyes, brows and lips, ears) with its hair, hat or glasses (rigid on
 *                           NECK_PIVOT)
 *   fore                    the RIGHT forearm, cuff and hand, held for a clap, palm toward the midline (rigid on ELBOW;
 *                           the left is its mirror). The hand: a palm, four fingers in three segments, a thumb
 */

export type CrowdPiece = string;
export interface GeoData {
  attrs: Record<string, { array: Float32Array | Uint16Array; itemSize: number }>;
  index: Uint32Array | Uint16Array;
  ms: number;
}

const R = { skin: 0, cloth: 1, cloth2: 2, hair: 3, lips: 4, accent: 5, dark: 6, white: 7 } as const;
const BIG: [V3, V3] = [
  [-3, -3, -3],
  [3, 3, 3],
];
const sdf = (f: (x: number, y: number, z: number) => number, bb: [V3, V3] = BIG): SDF => Object.assign(f, { bb });
const M4 = () => new THREE.Matrix4();
const placed = (f: SDF, at: V3, rot?: THREE.Euler) => xform(f, M4().makeTranslation(...at).multiply(M4().makeRotationFromEuler(rot ?? new THREE.Euler())));
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** the head's centre (figure space), the neck's pivot for the head's turns, the elbow's pivot for the clap (right side) */
export const HEAD_C: V3 = [0, 1.16, -0.055];
export const NECK_PIVOT: V3 = [0, 1.05, -0.08];
/** the clap pose (right side; the left mirrors x): the elbow and the wrist; the hands' palms meet at the midline */
export const ELBOW: V3 = [-0.19, 0.67, 0.0];
export const WRIST: V3 = [-0.02, 0.8, 0.15];

// ---------------------------------------------------------------- the heads
/** a face's shape (1 = the average) and its expression */
interface FaceP {
  /** face width, jaw width, chin, nose size and length, brow ridge, eye size, lip width */
  w: number;
  jaw: number;
  chin: number;
  nose: number;
  noseLen: number;
  brow: number;
  eye: number;
  lipW: number;
  /** the mouth: corners up 0..1, open 0..1 (a delighted open smile), teeth showing in it */
  smile: number;
  open: number;
  teeth: boolean;
  /** brows raised (m) and age (soft jowls) */
  browUp: number;
  age: number;
}
const FP = (o: Partial<FaceP>): FaceP => ({ w: 1, jaw: 1, chin: 1, nose: 1, noseLen: 1, brow: 0.6, eye: 1, lipW: 1, smile: 0.6, open: 0, teeth: false, browUp: 0.002, age: 0, ...o });

type Hair = 'part' | 'short' | 'bald' | 'crop' | 'bouffant' | 'bob' | 'long' | 'curls';
interface HeadDef {
  face: FaceP;
  hair: Hair;
  hat?: 'trilby' | 'pillbox';
  glasses?: 'round' | 'cateye';
  headband?: boolean;
}
/** the heads of the house: many ages, hair and hats, every one a different face (heroes/qz-crowd.ts casts them) */
export const HEADS: Record<string, HeadDef> = {
  /** a woman in a 1960s bouffant, a broad delighted smile */
  bouffant: { face: FP({ w: 0.95, jaw: 0.84, chin: 0.9, nose: 0.82, noseLen: 0.9, brow: 0.3, eye: 1.08, lipW: 1.05, smile: 0.9, browUp: 0.003 }), hair: 'bouffant' },
  /** a man, short hair with a side part */
  part: { face: FP({ w: 1.04, jaw: 1.1, chin: 1.08, nose: 1.05, brow: 1.0, smile: 0.55 }), hair: 'part' },
  /** an older man, bald on top, horn-rimmed glasses, laughing */
  bald: { face: FP({ w: 1.07, jaw: 1.05, chin: 1.0, nose: 1.18, noseLen: 1.08, brow: 1.1, smile: 0.8, open: 0.75, teeth: true, age: 1, browUp: 0.004 }), hair: 'bald', glasses: 'round' },
  /** a woman in a pillbox hat over a turned-under bob, an "ooh" */
  pillbox: { face: FP({ w: 0.94, jaw: 0.85, nose: 0.86, eye: 1.05, lipW: 0.9, smile: 0.35, open: 0.7, browUp: 0.005 }), hair: 'bob', hat: 'pillbox' },
  /** a man in a trilby */
  trilby: { face: FP({ w: 1.02, jaw: 1.12, chin: 1.1, nose: 1.12, noseLen: 1.05, brow: 1.1, smile: 0.5 }), hair: 'short', hat: 'trilby' },
  /** a young woman, long straight hair and a headband, a big open smile */
  long: { face: FP({ w: 0.93, jaw: 0.82, chin: 0.88, nose: 0.8, noseLen: 0.88, brow: 0.25, eye: 1.1, lipW: 1.0, smile: 1.0, open: 0.55, teeth: true }), hair: 'long', headband: true },
  /** an older woman, set curls and cat-eye glasses */
  curls: { face: FP({ w: 1.0, jaw: 0.92, chin: 0.95, nose: 0.95, brow: 0.4, smile: 0.7, age: 0.8 }), hair: 'curls', glasses: 'cateye' },
  /** a young man, close-cropped hair */
  crop: { face: FP({ w: 1.0, jaw: 1.02, chin: 1.0, nose: 1.08, noseLen: 0.95, brow: 0.8, eye: 1.02, smile: 0.75, open: 0.4, teeth: true }), hair: 'crop' },
};

/** C + (dx, dy, dz) */
const at = (dx: number, dy: number, dz: number): V3 => [HEAD_C[0] + dx, HEAD_C[1] + dy, HEAD_C[2] + dz];
/** the cranium alone (exact): hair grows from it */
function skull(F: FaceP): SDF {
  const wc = 0.6 + 0.4 * F.w;
  const a = ellipsoid(at(0, 0.018, -0.012), [0.079 * wc, 0.093, 0.093]);
  const b = sphere(at(0, 0.004, -0.036), 0.073);
  const c = ellipsoid(at(0, 0.045, 0.024), [0.064 * F.w, 0.05, 0.061]);
  return sdf((x, y, z) => smin(smin(a(x, y, z), b(x, y, z), 0.02), c(x, y, z), 0.025), [at(-0.12, -0.12, -0.14), at(0.12, 0.13, 0.12)]);
}
/** the face's keep-out (hair never grows over it) */
const faceZone = (F: FaceP) => ellipsoid(at(0, -0.022, 0.07), [0.058 * F.w, 0.078, 0.06]);

/** a 2D polygon's signed distance (negative inside) */
function poly2(pts: [number, number][]) {
  return (x: number, y: number) => {
    let d = Infinity;
    let s = 1;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[j];
      const [bx, by] = pts[i];
      const ex = bx - ax, ey = by - ay;
      const wx = x - ax, wy = y - ay;
      const h = clamp01((wx * ex + wy * ey) / (ex * ex + ey * ey));
      const dx = wx - ex * h, dy = wy - ey * h;
      d = Math.min(d, dx * dx + dy * dy);
      const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * Math.sqrt(d);
  };
}
/** distance to a 2D polyline */
function line2(pts: [number, number][]) {
  return (x: number, y: number) => {
    let d = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      const ex = bx - ax, ey = by - ay;
      const h = clamp01(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey));
      d = Math.min(d, Math.hypot(x - ax - ex * h, y - ay - ey * h));
    }
    return d;
  };
}
/** an ellipse's signed distance (approximate, negative inside) */
const ell2 = (cx: number, cy: number, rx: number, ry: number) => (x: number, y: number) => (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry);

function face(T: Tagged, F: FaceP) {
  const S = R.skin;
  const w = F.w;
  // ---- the skull: cranium, the back of the head, a smooth forehead
  T.add(skull(F), 0, 0.01, S);
  // ---- the face: an egg, two cheek apples (lifted by the smile), the sides of the jaw, a chin
  T.add(ellipsoid(at(0, -0.022, 0.02), [0.064 * w, 0.082, 0.068]), 0, 0.025, S);
  T.add(ellipsoid(at(0, 0.019, 0.066), [0.052 * w, 0.009, 0.011 + 0.005 * F.brow]), 0, 0.012, S); // the brow ridge (stronger on the men)
  for (const s of [1, -1]) {
    T.add(sphere(at(s * 0.036 * w, -0.017 + 0.005 * F.smile, 0.058), 0.02 + 0.002 * F.smile), 0, 0.03, S); // a cheek apple
    T.add(cone(at(s * 0.056 * w * (0.7 + 0.3 * F.jaw), -0.015, -0.01), at(s * 0.03 * F.jaw, -0.073, 0.042), 0.015, 0.013), 0, 0.035, S); // the side of the jaw
    if (F.age > 0) T.add(sphere(at(s * 0.043 * F.jaw, -0.068, 0.036), 0.013 * F.age), 0, 0.02, S); // soft jowls with age
  }
  T.add(ellipsoid(at(0, -0.083, 0.057), [0.014 + 0.006 * F.chin, 0.015, 0.016]), 0, 0.018, S); // the chin
  T.add(ellipsoid(at(0, -0.085, 0.028), [0.03 * F.jaw, 0.014, 0.025]), 0, 0.025, S); // under the chin
  T.add(ellipsoid(at(0, -0.048, 0.071), [0.025 * F.lipW, 0.017, 0.016]), 0, 0.016, S); // round the mouth
  // ---- the eyes: a socket and a carved eyeball under it (the paint below makes it an eye)
  for (const s of [1, -1]) {
    const ex = s * 0.03 * w;
    T.sub(ellipsoid(at(ex, 0.004, 0.072), [0.0165 * F.eye, 0.0105 * F.eye, 0.012]), 0.006);
    T.add(ellipsoid(at(ex, 0.003, 0.0615), [0.0138 * F.eye, 0.0098 * F.eye, 0.0112]), 0, 0.004, S); // the eyeball
    T.add(ellipsoid(at(ex + s * 0.001, -0.0075, 0.069), [0.012, 0.0026, 0.0042]), 0, 0.004, S); // the lower lid
  }
  // ---- the nose: a bridge, a round tip, the wings, the nostrils
  const nl = F.noseLen;
  const ns = F.nose;
  T.add(cone(at(0, 0.012, 0.078), at(0, -0.021, 0.089 + 0.009 * nl), 0.0055 * ns, 0.0075 * ns), 0, 0.009, S);
  T.add(sphere(at(0, -0.026, 0.091 + 0.009 * nl), 0.0085 * ns), 0, 0.007, S);
  for (const s of [1, -1]) {
    T.add(sphere(at(s * 0.0088 * ns, -0.031, 0.081 + 0.004 * nl), 0.0064 * ns), 0, 0.006, S);
    T.sub(ellipsoid(at(s * 0.0052 * ns, -0.0335, 0.087 + 0.006 * nl), [0.0024, 0.0013, 0.0028]), 0.0016);
  }
  // ---- the ears
  const wc = 0.6 + 0.4 * w;
  for (const s of [1, -1]) {
    T.add(placed(ellipsoid([0, 0, 0], [0.0105, 0.026, 0.0165]), at(s * 0.08 * wc, -0.006, -0.012), new THREE.Euler(0, s * 0.3, s * 0.05)), 0, 0.006, S);
    T.sub(sphere(at(s * 0.087 * wc, -0.007, -0.008), 0.0082), 0.004);
  }
  T.add(cone(at(0, -0.16, -0.028), at(0, -0.075, -0.02), 0.038, 0.04), 0, 0.02, S); // the neck stub (inside the body's neck)

  // ---- the paint: eyes (a lash line round the white, the white, the iris), brows, lips
  const zf = HEAD_C[2] + 0.05;
  const front = (z: number) => zf - z;
  for (const s of [1, -1]) {
    const ex = HEAD_C[0] + s * 0.03 * w;
    const ey = HEAD_C[1] + 0.003;
    const rx = 0.0118 * F.eye;
    const ry = 0.006 * F.eye;
    // the almond: its outer corner lifted a touch
    const almond = (dx: number, dy: number, grow: number, up: number) => {
      const u = (dx * s) / rx;
      const lift = 0.0012 * Math.max(0, u);
      return ell2(0, up, rx + grow, ry + grow)(dx, dy - lift);
    };
    T.paint(R.dark, (x, y, z) => Math.max(almond(x - ex, y - ey, 0.0012, 0.0006), front(z)), R.skin); // the lash line, heavier on top
    T.paint(R.white, (x, y, z) => Math.max(almond(x - ex, y - ey, 0, 0), front(z)), R.dark); // the white
    T.paint(R.dark, (x, y, z) => Math.max(Math.hypot(x - ex, y - ey - 0.0005) - 0.0054 * F.eye, front(z)), R.white); // the iris
    // the brow: a tapered arc over the eye, in the hair's colour
    const bx0 = ex - s * 0.014, bx1 = ex + s * 0.003, bx2 = ex + s * 0.017;
    const by = HEAD_C[1] + 0.0195 + F.browUp;
    const brow = line2([
      [bx0, by - 0.001],
      [bx1, by + 0.0035],
      [bx2, by + 0.0005],
    ]);
    T.paint(R.hair, (x, y, z) => Math.max(brow(x, y) - (0.0024 - 0.0008 * clamp01((x - bx0) * s / 0.03)), front(z)), R.skin);
  }
  // the lips: an upper and a lower lip whose corners rise with the smile; an open smile shows the mouth and teeth
  const my = HEAD_C[1] - 0.049;
  const hw = 0.0185 * F.lipW * (1 + 0.08 * F.smile);
  const bend = (x: number) => 0.0065 * F.smile * (x / hw) ** 2;
  const zl = HEAD_C[2] + 0.065;
  const oh = 0.0075 * F.open;
  const mouth = (x: number, y: number) => ell2(0, -0.0006 - oh * 0.15, hw * 0.78, 0.0018 + oh * 0.55)(x, y - my - bend(x) * 0.8);
  const lips = (x: number, y: number) => {
    const yy = y - my - bend(x);
    const up = ell2(0, 0.0025 + oh * 0.5, hw, 0.0045 + oh * 0.4)(x, yy);
    const lo = ell2(0, -0.003 - oh * 0.6, hw * 0.92, 0.0052 + oh * 0.4)(x, yy);
    return F.open > 0 ? Math.min(up, lo, mouth(x, y) - 0.001) : Math.min(up, lo);
  };
  T.paint(R.lips, (x, y, z) => Math.max(lips(x, y), zl - z), R.skin);
  if (F.open > 0) {
    T.paint(R.dark, (x, y, z) => Math.max(mouth(x, y), zl - z), R.lips);
    if (F.teeth) T.paint(R.white, (x, y, z) => Math.max(mouth(x, y), (my + bend(x) * 0.8 + 0.0008 - oh * 0.2) - y, zl - z), R.dark);
  } else {
    T.paint(R.dark, (x, y, z) => Math.max(Math.abs(y - my - bend(x)) - 0.00075, Math.abs(x) - hw * 0.9, zl - z), R.lips); // the line between the lips
  }
}

/** a hair cap: the skull grown by `o`, cut at a hairline (front height yf, the sideburns down to ys, the nape yn; relative to C) */
function cap(F: FaceP, o: number, yf: number, ys: number, yn: number) {
  const sk = skull(F);
  return sdf((x, y, z) => {
    const rz = z - HEAD_C[2];
    const ry = y - HEAD_C[1];
    const frontness = clamp01((rz + 0.03) / 0.09);
    const side = clamp01((Math.abs(x) - 0.035) / 0.04);
    const fl = yf - 0.022 * side * side; // the temples recede a little
    const sl = ys + (fl - ys) * clamp01((rz - 0.0) / 0.05); // the sideburns in front of the ears
    const yh = yn + (sl - yn) * frontness;
    return smax(sk(x, y, z) - o, (yh - ry) * 0.8, 0.004);
  }, [at(-0.13, -0.2, -0.15), at(0.13, 0.15, 0.14)]);
}

function hair(T: Tagged, D: HeadDef) {
  const F = D.face;
  const H = R.hair;
  const keep = faceZone(F);
  const notFace = (f: SDF): SDF => sdf((x, y, z) => smax(f(x, y, z), -keep(x, y, z), 0.008), f.bb);
  switch (D.hair) {
    case 'part': {
      T.add(cap(F, 0.008, 0.062, 0.0, -0.06), 0, 0.006, H);
      T.add(ellipsoid(at(-0.012, 0.088, 0.04), [0.052, 0.022, 0.036]), 0, 0.02, H); // a little height at the front
      T.sub(ellipsoid(at(0.032, 0.1, 0.0), [0.0028, 0.012, 0.055]), 0.002); // the side part
      break;
    }
    case 'short':
      T.add(cap(F, 0.007, 0.062, -0.005, -0.06), 0, 0.006, H);
      break;
    case 'bald': {
      // the fringe round the sides and back, the crown bare
      const c = cap(F, 0.0075, 0.03, 0.0, -0.055);
      T.add(sdf((x, y, z) => smax(c(x, y, z), y - HEAD_C[1] - 0.04 - 0.02 * clamp01(-(z - HEAD_C[2]) / 0.08), 0.006), c.bb), 0, 0.005, H);
      break;
    }
    case 'crop':
      T.add(cap(F, 0.006, 0.066, 0.004, -0.058), 0, 0.005, H);
      break;
    case 'bouffant': {
      T.add(cap(F, 0.01, 0.058, -0.02, -0.07), 0, 0.006, H);
      T.add(notFace(ellipsoid(at(0, 0.072, -0.025), [0.1, 0.082, 0.104])), 0, 0.03, H); // the dome
      for (const s of [1, -1]) {
        T.add(notFace(ellipsoid(at(s * 0.072, -0.02, -0.025), [0.032, 0.06, 0.062])), 0, 0.03, H); // the smooth sides, over the ear tops
        T.add(notFace(ellipsoid(at(s * 0.088, -0.068, -0.03), [0.03, 0.017, 0.048])), 0, 0.02, H); // the flip at the ends
      }
      T.add(ellipsoid(at(0, -0.04, -0.075), [0.075, 0.06, 0.035]), 0, 0.03, H); // the back
      break;
    }
    case 'bob': {
      T.add(cap(F, 0.009, 0.058, -0.03, -0.07), 0, 0.006, H);
      for (const s of [1, -1]) T.add(notFace(ellipsoid(at(s * 0.068, -0.035, -0.01), [0.03, 0.052, 0.066])), 0, 0.028, H); // turned under at the jaw
      T.add(ellipsoid(at(0, -0.045, -0.07), [0.075, 0.05, 0.04]), 0, 0.03, H);
      break;
    }
    case 'long': {
      const c = cap(F, 0.008, 0.06, -0.03, -0.07);
      T.add(c, 0, 0.006, H);
      T.sub(ellipsoid(at(0, 0.1, 0.03), [0.0025, 0.01, 0.045]), 0.002); // the centre part
      for (const s of [1, -1]) T.add(notFace(box(at(s * 0.068, -0.09, -0.04), [0.022, 0.1, 0.05], 0.02)), 0, 0.03, H); // falling past the ears to the shoulders
      T.add(box(at(0, -0.085, -0.08), [0.075, 0.1, 0.025], 0.02), 0, 0.03, H); // down the back
      break;
    }
    case 'curls': {
      T.add(cap(F, 0.006, 0.055, -0.015, -0.055), 0, 0.006, H);
      // tight set curls over the cap (a golden-angle scatter over the upper head)
      const sk = skull(F);
      const ga = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < 64; i++) {
        const v = 1 - (i + 0.5) / 64;
        const yy = 0.15 + 0.85 * v; // the upper part of a unit sphere
        const r = Math.sqrt(1 - yy * yy);
        const th = i * ga;
        const dir: V3 = [Math.sin(th) * r, yy, Math.cos(th) * r];
        // the hairline: never the forehead
        if (dir[2] > 0.55 && dir[1] < 0.75) continue;
        // walk out from the centre to the skull's surface
        const c0 = at(0, 0.015, -0.015);
        let tt = 0.2;
        for (let k = 0; k < 16; k++) tt -= sk(c0[0] + dir[0] * tt, c0[1] + dir[1] * tt, c0[2] + dir[2] * tt);
        T.add(sphere([c0[0] + dir[0] * (tt + 0.004), c0[1] + dir[1] * (tt + 0.004), c0[2] + dir[2] * (tt + 0.004)], 0.0125), 0, 0.006, H);
      }
      break;
    }
  }
  // ---- hats, a headband
  if (D.hat === 'trilby') {
    const crown = sdf((x, y, z) => {
      const e = ellipsoid(at(0, 0.098, -0.012), [0.086, 0.06, 0.096])(x, y, z);
      return smax(smax(e, y - HEAD_C[1] - 0.135, 0.012), HEAD_C[1] + 0.06 - y, 0.004);
    }, [at(-0.1, 0.05, -0.12), at(0.1, 0.15, 0.1)]);
    T.add(crown, 0, 0.004, R.cloth);
    T.sub(ellipsoid(at(0, 0.142, -0.02), [0.012, 0.02, 0.06]), 0.01); // the crease down the crown
    for (const s of [1, -1]) T.sub(ellipsoid(at(s * 0.045, 0.13, 0.065), [0.014, 0.022, 0.016]), 0.008); // the pinch at the front
    T.add(placed(cylinder([0, 0, 0], 0.142, 0.0035, 0.003), at(0, 0.062, -0.012), new THREE.Euler(0.1, 0, 0)), 0, 0.006, R.cloth); // the brim, dipped at the front
    T.add(sdf((x, y, z) => smax(crown(x, y, z) - 0.0022, Math.abs(y - HEAD_C[1] - 0.073) - 0.0085, 0.002), crown.bb), 0, 0.002, R.accent); // the band
  }
  if (D.hat === 'pillbox') {
    T.add(placed(cylinder([0, 0, 0], 0.052, 0.024, 0.008), at(0, 0.106, -0.022), new THREE.Euler(-0.32, 0, 0)), 0, 0.006, R.accent);
  }
  if (D.headband) {
    const sk = skull(F);
    T.add(sdf((x, y, z) => smax(Math.abs(sk(x, y, z) - 0.0135) - 0.0035, Math.abs(z - HEAD_C[2] - 0.012 + 0.25 * (y - HEAD_C[1] - 0.06)) - 0.007, 0.002), [at(-0.11, -0.02, -0.06), at(0.11, 0.13, 0.08)]), 0, 0.002, R.accent);
  }
  if (D.glasses) {
    const cat = D.glasses === 'cateye';
    for (const s of [1, -1]) {
      const ex = s * 0.03 * F.w;
      const rim = placed(torus([0, 0, 0], 0.0158, 0.0024), at(ex, 0.003, 0.084), new THREE.Euler(Math.PI / 2, s * 0.12, 0));
      T.add(rim, 0, 0.0015, R.accent);
      if (cat) T.add(cone(at(ex + s * 0.012, 0.014, 0.082), at(ex + s * 0.022, 0.02, 0.078), 0.003, 0.0022), 0, 0.003, R.accent); // the swept-up tip
      T.add(cone(at(ex + s * 0.0158, 0.006, 0.081), at(s * 0.076 * (0.6 + 0.4 * F.w), 0.008, -0.004), 0.0018, 0.0016), 0, 0.002, R.accent); // the arm back to the ear
    }
    T.add(cone(at(-0.0145 * F.w, 0.007, 0.086), at(0.0145 * F.w, 0.007, 0.086), 0.0022, 0.0022), 0, 0.002, R.accent); // the bridge
  }
}

// ---------------------------------------------------------------- the bodies
function legs(T: Tagged, dress: boolean) {
  for (const s of [1, -1]) {
    const x = dress ? 0.085 : 0.105;
    T.add(ellipsoid([s * x, 0.038, 0.47], dress ? [0.034, 0.03, 0.078] : [0.044, 0.036, 0.09]), 0, 0.012, R.dark); // the shoe
    T.add(cone([s * x, 0.07, 0.42], [s * x, 0.49, 0.37], dress ? 0.033 : 0.045, dress ? 0.041 : 0.054), 0, 0.02, dress ? R.skin : R.cloth); // the shin (stocking or trouser leg)
    T.add(sphere([s * x, 0.505, 0.37], dress ? 0.05 : 0.06), 0, 0.03, R.cloth); // the knee
    T.add(cone([s * x, 0.51, 0.37], [s * 0.095, 0.53, -0.04], dress ? 0.055 : 0.062, dress ? 0.08 : 0.085), 0, 0.03, R.cloth); // the thigh
  }
  if (dress) {
    T.add(ellipsoid([0, 0.52, 0.16], [0.13, 0.045, 0.21]), 0, 0.04, R.cloth); // the skirt across the lap
    T.add(ellipsoid([0, 0.45, 0.395], [0.145, 0.075, 0.03]), 0, 0.04, R.cloth); // falling over the knees to the hem
  }
}

function suit(T: Tagged) {
  legs(T, false);
  T.add(ellipsoid([0, 0.54, -0.08], [0.18, 0.09, 0.14]), 0, 0.04, R.cloth); // the seat
  T.add(ellipsoid([0, 0.67, -0.1], [0.16, 0.12, 0.105]), 0, 0.05, R.cloth); // the waist
  T.add(ellipsoid([0, 0.81, -0.105], [0.175, 0.15, 0.11]), 0, 0.05, R.cloth); // the chest
  T.add(cone([-0.17, 0.912, -0.11], [0.17, 0.912, -0.11], 0.058, 0.058), 0, 0.06, R.cloth); // the shoulders
  for (const s of [1, -1]) {
    T.add(sphere([s * 0.175, 0.905, -0.11], 0.06), 0, 0.03, R.cloth); // the shoulder
    T.add(cone([s * 0.182, 0.9, -0.105], [ELBOW[0] * -s, ELBOW[1], ELBOW[2]], 0.054, 0.047), 0, 0.03, R.cloth); // the upper arm
    T.add(sphere([ELBOW[0] * -s, ELBOW[1], ELBOW[2]], 0.047), 0, 0.02, R.cloth); // the elbow
  }
  T.add(cone([0, 0.9, -0.1], [0, 1.1, -0.08], 0.043, 0.041), 0, 0.02, R.skin); // the neck
  T.add(torus([0, 0.975, -0.094], 0.046, 0.012), 0, 0.01, R.cloth2); // the shirt collar
  for (const y of [0.735, 0.665]) T.add(sphere([0, y, 0.0], 0.0075), 0, 0.003, R.dark); // the jacket's buttons
  // the shirt in the jacket's V, the tie down it, a pocket square
  const vee = poly2([
    [-0.052, 0.99],
    [0.052, 0.99],
    [0, 0.765],
  ]);
  T.paint(R.cloth2, (x, y, z) => Math.max(vee(x, y), -0.075 - z), R.cloth);
  T.paint(R.accent, (x, y, z) => Math.max(Math.abs(x) - 0.011 - 0.007 * clamp01((0.95 - y) / 0.15), y - 0.968, -0.075 - z), R.cloth2);
  T.add(ellipsoid([0, 0.955, -0.045], [0.011, 0.01, 0.008]), 0, 0.004, R.accent); // the knot
  const sq = poly2([
    [0.075, 0.855],
    [0.125, 0.855],
    [0.105, 0.885],
  ]);
  T.paint(R.accent, (x, y, z) => Math.max(sq(x, y), -0.03 - z), R.cloth);
}

function dress(T: Tagged) {
  legs(T, true);
  T.add(ellipsoid([0, 0.535, -0.08], [0.18, 0.09, 0.14]), 0, 0.04, R.cloth); // the hips
  T.add(ellipsoid([0, 0.67, -0.1], [0.13, 0.11, 0.095]), 0, 0.05, R.cloth); // the waist
  T.add(ellipsoid([0, 0.8, -0.1], [0.155, 0.14, 0.105]), 0, 0.05, R.cloth); // the bodice
  T.add(cone([-0.152, 0.902, -0.105], [0.152, 0.902, -0.105], 0.05, 0.05), 0, 0.05, R.cloth); // the shoulders
  for (const s of [1, -1]) {
    T.add(cone([s * 0.162, 0.893, -0.105], [ELBOW[0] * -s, ELBOW[1], ELBOW[2]], 0.047, 0.042), 0, 0.03, R.cloth); // the upper arm
    T.add(sphere([ELBOW[0] * -s, ELBOW[1], ELBOW[2]], 0.043), 0, 0.02, R.cloth); // the elbow
  }
  T.add(cone([0, 0.88, -0.1], [0, 1.1, -0.08], 0.037, 0.035), 0, 0.02, R.skin); // the neck
  // the round neckline, and a string of pearls on it
  T.paint(R.skin, (x, y, z) => Math.max(Math.hypot(x / 0.08, (y - 0.985) / 0.075) - 1, -0.085 - z), R.cloth);
  for (let i = -7; i <= 7; i++) {
    const th = (i / 7) * 1.45;
    T.add(sphere([0.066 * Math.sin(th), 0.948 - 0.042 * Math.cos(th), -0.1 + 0.068 * Math.cos(th)], 0.0068), 0, 0.002, R.accent);
  }
}

// ---------------------------------------------------------------- the forearm and hand (right; the left mirrors)
/** the hand's frame at the wrist: the palm faces +x (the midline), the fingers point up and forward, the thumb on the upper edge */
const HAND = { at: [-0.0135, 0.8, 0.15] as V3, fingers: new THREE.Vector3(0, 0.6, 0.8), thumbSide: new THREE.Vector3(0, 0.8, -0.6) };
function fore(T: Tagged) {
  const E = new THREE.Vector3(...ELBOW);
  const W = new THREE.Vector3(...WRIST);
  const along = (k: number): V3 => E.clone().lerp(W, k).toArray() as V3;
  T.add(sphere(ELBOW, 0.043), 0, 0.01, R.cloth); // inside the elbow
  T.add(cone(ELBOW, along(0.8), 0.044, 0.036), 0, 0.01, R.cloth); // the sleeve
  T.add(cone(along(0.78), along(0.9), 0.035, 0.032), 0, 0.006, R.cloth2); // the cuff
  T.add(cone(along(0.86), WRIST, 0.024, 0.017), 0, 0.008, R.skin); // the wrist
  // the hand, in its own frame: x the palm's normal, y along the fingers, z toward the thumb
  const m = M4().makeBasis(new THREE.Vector3(1, 0, 0), HAND.fingers.clone().normalize(), HAND.thumbSide.clone().normalize()).setPosition(...HAND.at);
  const L = (f: SDF) => xform(f, m);
  T.add(L(box([0, 0.046, 0], [0.0125, 0.046, 0.039], 0.011)), 0, 0.008, R.skin); // the palm
  T.add(L(ellipsoid([0.002, 0.03, 0.024], [0.01, 0.03, 0.018])), 0, 0.01, R.skin); // the ball of the thumb
  const KN = [
    { z: 0.027, len: 0.068, r: 0.0092 },
    { z: 0.009, len: 0.076, r: 0.009 },
    { z: -0.009, len: 0.071, r: 0.0085 },
    { z: -0.026, len: 0.056, r: 0.0076 },
  ];
  KN.forEach((k, i) => {
    const spread = (1.5 - i) * 0.04; // the fingers fan a little
    const y0 = 0.086;
    const pts: V3[] = [0, 0.45, 0.75, 1].map((u) => [-0.0015 * u * u, y0 + k.len * u, k.z * (1 + spread * u)] as V3);
    pts[3][1] -= k.r * 0.7;
    T.add(L(chain(pts, [k.r, k.r * 0.93, k.r * 0.85, k.r * 0.78], 0.003)), 0, 0.004, R.skin);
  });
  T.add(L(chain([[0, 0.016, 0.03], [0, 0.048, 0.047], [0, 0.073, 0.052], [0, 0.093, 0.053]], [0.0125, 0.0102, 0.0092, 0.0084], 0.004)), 0, 0.006, R.skin); // the thumb
}

// ---------------------------------------------------------------- build
export const PIECES = ['body:suit', 'body:dress', 'fore', ...Object.keys(HEADS).map((h) => `head:${h}`)];
/** mesh cell sizes (m): the faces finest (a front-row face in outro E1 is about 50 px tall at 1080: 3 mm is a pixel) */
export const CELL = { body: 0.0075, head: 0.0032, fore: 0.0022 };
/** this module's URL (it changes when the sculpts are edited): the page-wide geometry cache keys on it */
export const SCULPT_KEY = import.meta.url;

function tagged(min: V3, max: V3, bin = 0.012, margin = 0) {
  const T = new Tagged(min, max, margin);
  (T.S as unknown as { binS: number }).binS = bin;
  return T;
}
function toData(g: THREE.BufferGeometry, ms: number): GeoData {
  const attrs: GeoData['attrs'] = {};
  for (const [name, a] of Object.entries(g.attributes)) attrs[name] = { array: a.array as Float32Array, itemSize: a.itemSize };
  return { attrs, index: g.getIndex()!.array as Uint32Array, ms };
}

/** build one piece (pure; runs in a worker) */
export function buildCrowdPiece(piece: string): GeoData {
  const t0 = performance.now();
  if (piece.startsWith('head:')) {
    const D = HEADS[piece.slice(5)];
    if (!D) throw new Error(`unknown crowd head ${piece}`);
    const T = tagged(at(-0.17, -0.24, -0.18), at(0.17, 0.2, 0.17), 0.012, 0.012);
    face(T, D.face);
    hair(T, D);
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.head);
    bakeAO(g, T.eval, 0.0016, 0.18, 0.45);
    bakeRegions(g, T, 0.004);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'fore') {
    const T = tagged([-0.25, 0.6, -0.06], [0.04, 0.95, 0.3], 0.012, 0.004);
    fore(T);
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.fore);
    bakeAO(g, T.eval, 0.002, 0.22, 0.4);
    bakeRegions(g, T, 0.004);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'body:suit' || piece === 'body:dress') {
    const T = tagged([-0.3, -0.01, -0.27], [0.3, 1.13, 0.6], 0.03, 0.01);
    if (piece === 'body:suit') suit(T);
    else dress(T);
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.body);
    bakeAO(g, T.eval, 0.004, 0.3, 0.3);
    bakeRegions(g, T, 0.008);
    return toData(g, performance.now() - t0);
  }
  throw new Error(`unknown crowd piece ${piece}`);
}
