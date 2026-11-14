import * as THREE from 'three';
import { sphere, ellipsoid, cone, chain, box, xform, smin, smax, type SDF } from '../../heroes/pieces-sculpt.ts';
import { Tagged, meshSparse, bakeAO, bakeSkin } from '../../heroes/qz-puppets-mesh.ts';
import { BI, DIMS, FACE, LID, NBONES, bindJoints, hipHeight, type BodyDims, type CharId, type V3 } from './rig.ts';
import { buildHand, buildNails, HAND_WRIST } from './hands.ts';
import { LOCKS, CLOTH, JUNE_SWEEP, clothBones, type ClothSpec } from './follow.ts';
import { FACE_PIECES, facePiece, frontZ, headExact, headSculpt, faceAnchors, neckField, type FaceAnchors, type FaceCtx } from './sculpt-face.ts';
import { buildStrands } from './hair.ts';
import { GROOMS, HAIRLINE, JUNE_HAIR, ADA_HAIR, adaPuffs } from './hair-groom.ts';

export { faceAnchors, frontZ, type FaceAnchors };

/** the hair's skin weights' softness between its locks (bakeSkin: the falloff of each lock's primitives, m): at 0.0045 the faces
 *  between Felix's quiff and the cap flipped as the quiff swung, a thin crack onto his scalp (01 92.19) */
const HAIR_SKIN = { soft: 0.009 };

/**
 * DESIGNER TOY · THE SCULPTS. Pure (runs in Web Workers via worker.ts; no DOM).
 *
 * Each piece is a list of signed-distance primitives blended with smooth unions, meshed once
 * (block-sparse surface nets, every vertex projected onto the surface, normals from the field
 * gradient), with ambient occlusion baked per vertex from the field (a crevice darkens like the
 * seam between vinyl parts). Skinned pieces bake 4 bone weights from the per-bone primitive
 * distances (rig.ts BONES; the bind pose is rig.ts BIND). Separate pieces per material, like a real
 * vinyl toy: they meet in crisp seams instead of painted edges.
 *
 * The face's pieces (head, neck, lids, lash, brow) are sculpted and meshed in sculpt-face.ts (FACE_PIECES, facePiece);
 * buildPiece hands them over.
 *
 * PIECES (PIECES[id]; spaces: rig.ts header)
 *   head                 skin: skull, cheeks, chin, nose, ears, the top of the neck   (head space, rigid)
 *   hair                 sculpted shell + knot / quiff / puffs                         (head space, rigid)
 *   neck                 skin                                                          (figure space, rigid on the neck bone)
 *   top                  the inner shirt / sweater                                     (figure space, skinned)
 *   outer                cardigan / overshirt / bathrobe / skirt                       (figure space, skinned)
 *   legs                 trousers / pyjama legs / leggings                             (figure space, skinned)
 *   arms                 bare forearms (Felix)                                         (figure space, skinned)
 *   trim                 buttons, the robe's belt, a collar                            (figure space, skinned)
 *   shoe, sole           the left shoe (the right is mirrored)                         (foot space, rigid)
 *   lidU, lidD, lash     the left eye's lids                                           (eye space; mirrored)
 *   brow                 the left brow                                                 (brow space; mirrored)
 *   glasses, lens        Okafor's reading glasses on their cord                        (figure space, rigid on the chest)
 *   pack                 Ada's backpack                                                (figure space, rigid on the chest)
 *   hand                 one right hand for everyone, five fingers, skinned to hands.ts HAND_BONES (hand space; the left is mirrored)
 */

export interface GeoData {
  attrs: Record<string, { array: Float32Array | Uint16Array; itemSize: number }>;
  index: Uint32Array | Uint16Array;
  ms: number;
}

const BIG: [V3, V3] = [
  [-3, -3, -3],
  [3, 3, 3],
];
const sdf = (f: (x: number, y: number, z: number) => number, bb: [V3, V3] = BIG): SDF => Object.assign(f, { bb });
const M4 = () => new THREE.Matrix4();
const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const nrm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const addv = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const subv = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mirX = (p: V3): V3 => [-p[0], p[1], p[2]];
const g3 = (r: V3, o: number): V3 => [r[0] + o, r[1] + o, r[2] + o];

// ====================================================================== hair (head space)
const HAIR_OFF = 0.0105;
/** azimuth round the head, 0 = straight ahead */
const az = (x: number, z: number) => Math.atan2(x, z + 0.02);

/**
 * JUNE_FRINGE: where across her forehead (azimuth, rad; − her right) the sweep's drop toward her right temple begins and is
 * whole: from the middle it hid the near brow (critic r12: "the fringe hides or clips June's near brow", 01 41.05 and 16 33.76
 * portrait); begun past the brow's middle, the brow's head shows and its tail tucks under the lock
 */
const JUNE_FRINGE = { from: -0.3, to: -0.8 };
/**
 * JUNE_TEMPLE: the hairline's height at the temples (head units) and the azimuths (rad from the front) over which it comes down to
 * it: at 0.15 from 0.8-1.25 the hair stopped short of the ear, bare skin between the shell and the ear (critic r15, 01 my-job,
 * 16 counting-her portrait); the fringe's drop whole by -0.8 (at -0.95 it met the temple's rise in a drip-shaped dip)
 */
const JUNE_TEMPLE = { y: 0.128, from: 0.75, to: 1.15 };

function hairJune(): Tagged {
  const F = FACE.june;
  const base = headExact('june');
  const C = F.cranium.c;
  // everything pulled up and back into a loose knot on the crown
  const B = nrm([0, 0.95, -0.32]);
  const E1: V3 = [1, 0, 0];
  const E2: V3 = [B[1] * E1[2] - B[2] * E1[1], B[2] * E1[0] - B[0] * E1[2], B[0] * E1[1] - B[1] * E1[0]];
  const bunC = addv(C, B, 0.168);
  const T = new Tagged([-0.2, -0.05, -0.22], [0.2, 0.46, 0.2], 0.03);
  // the cap: the head grown outward above a designed hairline: a side part on her left, the front
  // sweeping across to her right in one big soft lock (it frames the face; no bare dome), the rest
  // drawn back over the ears into the knot
  const PART = 0.042;
  const cap = sdf(
    (x, y, z) => {
      const px = x - C[0], py = y - C[1], pz = z - C[2];
      const th = az(x, z);
      const at = Math.abs(th);
      // the hairline: high at the part, lower toward her right temple where the sweep comes down
      // (JUNE_FRINGE: the drop starts past the near brow's middle, so the brow acts below the fringe instead of under it)
      const sweepDrop = 0.05 * ss(JUNE_FRINGE.from, JUNE_FRINGE.to, th) * (1 - ss(-0.75, -1.2, th));
      const front = 0.236 - 0.05 * ss(0.05, 0.75, at) - sweepDrop + 0.008 * Math.exp(-(((x - PART) / 0.01) ** 2));
      // pulled back: the temples come down to the top of the ear, the hair wraps just over it (the ear is
      // at azimuth ~1.52, y 0.09–0.14), then drops behind it and covers the back of the head to the nape
      const hl =
        front +
        (JUNE_TEMPLE.y - front) * ss(JUNE_TEMPLE.from, JUNE_TEMPLE.to, at) +
        0.014 * Math.exp(-(((at - 1.52) / 0.2) ** 2)) +
        (0.065 - JUNE_TEMPLE.y) * ss(1.72, 2.1, at) +
        (0.012 - 0.065) * ss(2.15, 2.8, at);
      const mask = hl - y;
      const a = px * E1[0] + py * E1[1] + pz * E1[2];
      const b = px * E2[0] + py * E2[1] + pz * E2[2];
      const phi = Math.atan2(a, b);
      const ax = px * B[0] + py * B[1] + pz * B[2];
      const pole = ss(0.07, 0.13, ax);
      const groove = Math.pow(0.5 + 0.5 * Math.cos(phi * 11 + 0.4), 2) * 0.003 * (1 - pole);
      // the sweep: extra volume across the front from the part to her right temple, rolling at its edge
      const sweep = 0.01 * ss(PART + 0.01, PART - 0.03, x) * ss(-0.135, -0.05, x) * ss(0.02, 0.09, z) * Math.exp(-(((y - hl - 0.03) / 0.035) ** 2));
      const partG = 0.004 * Math.exp(-(((x - PART) / 0.0045) ** 2)) * ss(0.0, 0.08, z) * ss(0.2, 0.26, y);
      const edge = 0.3 + 0.7 * ss(0.0, 0.02, y - hl);
      const thick = (HAIR_OFF + 0.003 * ss(0.14, 0.26, y) + sweep) * edge - (groove + partG) * edge;
      return smax(base(x, y, z) - thick, mask, 0.004);
    },
    [
      [-0.17, -0.02, -0.17],
      [0.17, 0.33, 0.17],
    ],
  );
  T.add(cap, 0, 0, 0);
  // the knot: a fat twisted torus on the crown, its twist grooved, a dome in the middle
  const mBun = M4().makeTranslation(...bunC).multiply(M4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...B))));
  const bun = sdf(
    (x, y, z) => {
      const R = 0.04, r = 0.034;
      const q = Math.hypot(x, z) - R;
      const ang = Math.atan2(z, x);
      const tube = Math.atan2(y, q);
      const groove = Math.pow(0.5 + 0.5 * Math.cos(3 * ang + 2 * tube), 3) * 0.0045;
      return Math.hypot(q, y * 1.1) - r + groove;
    },
    [
      [-0.08, -0.045, -0.08],
      [0.08, 0.045, 0.08],
    ],
  );
  // (the knot and its loops on their own bones, follow.ts LOCKS: they lag and settle after the head's moves)
  T.add(xform(bun, mBun), 1, 0.014, 0);
  T.add(xform(sphere([0, 0.016, 0], 0.034), mBun), 1, 0.012, 0);
  // two loose loops slipping out of the knot (it is late)
  T.add(xform(chain([[0.04, -0.006, 0.03], [0.068, -0.004, 0.044], [0.082, -0.016, 0.018], [0.062, -0.022, -0.01]], [0.013, 0.0135, 0.012, 0.01], 0.008), mBun), 2, 0.012, 0);
  T.add(xform(chain([[-0.045, -0.004, -0.03], [-0.072, 0.006, -0.046], [-0.086, 0.004, -0.03]], [0.012, 0.01, 0.0065], 0.006), mBun), 3, 0.01, 0);
  // (the sweep across her forehead on its own bone, follow.ts JUNE_SWEEP: a tag in the skinning only, its distance scaled so the
  // weight blends into the cap over a few cm)
  // (the field evaluated once first, so the tag weights it without joining it: as the cuffs' rolls, tubeF)
  T.eval(0, 1, 0);
  const sw = ellipsoid(JUNE_SWEEP.c, JUNE_SWEEP.r);
  tag(T, sdf((x, y, z) => sw(x, y, z) * JUNE_SWEEP.soft, sw.bb), 4, 0);
  return T;
}

/**
 * FELIX_QUIFF: how much of the quiff's volume stays in the hair's cap (`cap`, 0-1) and how much the quiff's own lock grows to carry
 * the rest (`grow`, its radii + this): the lock swings on its bone (follow.ts LOCKS), so the tuft that drags and rebounds is the
 * whole visible quiff, not a lock buried in the cap's bulge (critic r12: "Felix's hair a helmet through a two-frame head drop")
 */
const FELIX_QUIFF = { cap: 0.65, grow: 0.003 };

function hairFelix(): Tagged {
  const base = headExact('felix');
  const T = new Tagged([-0.2, -0.05, -0.2], [0.2, 0.4, 0.22], 0.03);
  // short at the sides, a side part on his left, the top swept up and over to his right into a quiff
  const cap = sdf(
    (x, y, z) => {
      const th = az(x, z);
      const at = Math.abs(th);
      const hl = 0.1 + 0.118 * Math.cos(th) + 0.02 * Math.cos(2 * th) + 0.05 * Math.exp(-(((at - 1.6) / 0.3) ** 2)) + 0.03 * Math.exp(-(((at - 0.62) / 0.2) ** 2));
      const mask = hl - y;
      const sweep = x + 0.3 * (z - 0.1);
      const g = Math.pow(0.5 + 0.5 * Math.cos(sweep * 120), 2) * 0.004 * ss(0.15, 0.22, y) * ss(0.006, 0.03, y - hl);
      const part = 0.005 * Math.exp(-(((x - 0.05) / 0.0045) ** 2)) * ss(-0.02, 0.08, z) * ss(0.2, 0.25, y);
      // (most of the quiff's volume is its lock's, below, so the whole tuft swings with it: FELIX_QUIFF.cap of it stays in the cap)
      const quiff = 0.02 * FELIX_QUIFF.cap * ss(0.22, 0.3, y) * ss(-0.02, 0.13, z) * (1 - ss(0.025, 0.075, x));
      const vol = 0.006 + 0.009 * ss(0.15, 0.27, y) + quiff;
      const edge = 0.3 + 0.7 * ss(0.0, 0.025, y - hl) + 0.7 * ss(0.05, 0.11, z) * ss(0.19, 0.23, y);
      return smax(base(x, y, z) - (vol - g - part) * Math.min(1, edge), mask, 0.005);
    },
    [
      [-0.17, -0.02, -0.17],
      [0.17, 0.34, 0.18],
    ],
  );
  T.add(cap, 0, 0, 0);
  // the quiff: one big smooth lock rising off the part and rolling over to his right
  T.add(
    chain(
      [
        [0.052, 0.258, 0.096],
        [0.014, 0.28, 0.102],
        [-0.034, 0.286, 0.084],
        [-0.078, 0.27, 0.044],
      ],
      [0.014, 0.02, 0.019, 0.011].map((r) => r + FELIX_QUIFF.grow),
      0.012,
    ),
    // (on its own bone, follow.ts LOCKS: it lags and settles after the head's moves)
    1,
    0.04,
    0,
  );
  // sideburns
  // (r3:face: on the narrower head; was x 0.128 to 0.124, y 0.135 to 0.098)
  for (const s of [1, -1]) T.add(cone([0.112 * s, 0.15, 0.036], [0.108 * s, 0.118, 0.048], 0.007, 0.004), 0, 0.008, 0);
  return T;
}

function hairOkafor(): Tagged {
  const base = headExact('okafor');
  const T = new Tagged([-0.2, -0.05, -0.2], [0.2, 0.36, 0.2], 0.02);
  // close-cropped grey, a high receding hairline, the crown thinned to a soft bald patch
  const cap = sdf(
    (x, y, z) => {
      const th = az(x, z);
      const at = Math.abs(th);
      // receded front, a deep M at the temples, down to mid-ear at the sides, low at the nape
      const k1 = ss(0.0, 0.75, at), k2 = ss(0.75, 1.6, at), k3 = ss(1.6, 3.0, at);
      const hl = 0.262 + (0.235 - 0.262) * k1 + (0.085 - 0.235) * k2 + (0.03 - 0.085) * k3;
      const crown = Math.hypot(x / 0.085, (z - 0.01) / 0.1);
      const bald = (1 - crown) * 0.03 * ss(0.2, 0.25, y) - (1 - ss(0.2, 0.25, y)) * 0.05; // > 0 on the bald top
      const mask = Math.max(hl - y, bald);
      const thick = 0.0045 * (0.4 + 0.6 * ss(0.0, 0.02, y - hl));
      return smax(base(x, y, z) - thick, mask, 0.004);
    },
    [
      [-0.16, -0.02, -0.16],
      [0.16, 0.31, 0.16],
    ],
  );
  T.add(cap, 0, 0, 0);
  return T;
}

function hairAda(): Tagged {
  const F = FACE.ada;
  const base = headExact('ada');
  const T = new Tagged([-0.22, -0.05, -0.2], [0.22, 0.42, 0.2], 0.03);
  // (r3:cast: the shell's puffs where the strands' are, hair-groom.ts adaPuffs; the toy's sat at [±0.088, 0.268, -0.03], r 0.054)
  const puff: V3[] = adaPuffs().map((P) => P.c);
  const cap = sdf(
    (x, y, z) => {
      const th = az(x, z);
      const at = Math.abs(th);
      const hl = 0.098 + 0.112 * Math.cos(th) + 0.018 * Math.cos(2 * th) + 0.05 * Math.exp(-(((at - 1.62) / 0.3) ** 2));
      const mask = hl - y;
      // the centre part and the hair drawn up to each puff: grooves converging on the puffs
      const part = 0.003 * Math.exp(-((x / 0.004) ** 2)) * ss(0.18, 0.24, y);
      const s = x >= 0 ? 0 : 1;
      const dx = x - puff[s][0], dy = y - puff[s][1], dz = z - puff[s][2];
      const ang = Math.atan2(dz, Math.hypot(dx, dy) * Math.sign(dx || 1));
      const groove = Math.pow(0.5 + 0.5 * Math.cos(ang * 16), 2) * 0.0022;
      const edge = 0.35 + 0.65 * ss(0.0, 0.02, y - hl);
      return smax(base(x, y, z) - (0.0075 - groove - part) * edge, mask, 0.004);
    },
    [
      [-0.17, -0.02, -0.17],
      [0.17, 0.33, 0.17],
    ],
  );
  T.add(cap, 0, 0, 0);
  // the puffs: soft round clouds with a few big lobes, tied with a band
  for (const p of puff) {
    const s = Math.sign(p[0]);
    T.add(
      sdf(
        (x, y, z) => {
          const dx = x - p[0], dy = y - p[1], dz = z - p[2];
          const r = Math.hypot(dx, dy, dz);
          const lobes = 0.0045 * Math.sin(Math.atan2(dz, dx) * 5) * Math.sin(Math.acos(Math.max(-1, Math.min(1, dy / (r || 1)))) * 3);
          return r - ADA_HAIR.puff.r + lobes;
        },
        [
          [p[0] - 0.07, p[1] - 0.07, p[2] - 0.07],
          [p[0] + 0.07, p[1] + 0.07, p[2] + 0.07],
        ],
      ),
      0,
      0.02,
      0,
    );
    void s;
  }
  void F;
  return T;
}

const HAIR: Record<CharId, () => Tagged> = { june: hairJune, felix: hairFelix, okafor: hairOkafor, ada: hairAda };

/**
 * STRANDS_ON: June's and Felix's hair as strands (hair.ts, their grooms in hair-groom.ts) over a dark cap; `&toyhair=shell`
 * plays the sculpted shells above instead (which stay the hair's volume for the face's baked occlusion either way)
 */
export const STRANDS_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('toyhair') !== 'shell';
/**
 * HAIR_CAP_GEO: the cap under the strands, so no skin shows between them and the hair casts its shadow: the head grown by
 * `thick` (head units) above the groom's hairline drawn back by `inset` (the strands' roots cover its edge), and for June
 * the knot's core, `knot` of the knot's radii, on the knot's bone
 */
// (r3:cast: Okafor's crop lies close: a thin cap)
// (r3:hair3: June's and Felix's drawn back under the roots: the baby hairs, hair-groom.ts HAIRLINE_FUZZ, make the edge)
const HAIR_CAP_GEO = { thick: { june: 0.0032, felix: 0.0038, okafor: 0.0016, ada: 0.003 } as Partial<Record<CharId, number>>, inset: { june: 0.006, felix: 0.005, okafor: 0.0012, ada: 0.003 } as Partial<Record<CharId, number>>, knot: 0.74 };
function hairCap(id: CharId): Tagged {
  const base = headExact(id);
  const hl = HAIRLINE[id]!;
  const th0 = HAIR_CAP_GEO.thick[id] ?? 0.003;
  const T = new Tagged([-0.2, -0.05, -0.22], [0.2, 0.46, 0.2], 0.03);
  T.add(
    sdf(
      (x, y, z) => {
        const over = y - hl(az(x, z)) - (HAIR_CAP_GEO.inset[id] ?? 0.004);
        // (a full edge, not a feathered lip: thinner than the mesh's cells, the lip broke into steps where it met the skin)
        return smax(base(x, y, z) - th0 * (0.6 + 0.4 * ss(0, 0.012, over)), -over, 0.003);
      },
      [
        [-0.17, -0.02, -0.17],
        [0.17, 0.34, 0.17],
      ],
    ),
    0,
    0,
    0,
  );
  if (id === 'june') {
    const B = nrm([0, 0.95, -0.32]);
    const bunC = addv(FACE.june.cranium.c, B, JUNE_HAIR.knot.at);
    const mBun = M4().makeTranslation(...bunC).multiply(M4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...B))));
    const r = JUNE_HAIR.knot.r.map((v) => v * HAIR_CAP_GEO.knot) as V3;
    T.add(xform(ellipsoid([0, 0, 0], r), mBun), 1, 0.012, 0);
  }
  // (r3:cast: Ada's puffs' cores, so no light comes through the strands' cloud)
  if (id === 'ada') for (const P of adaPuffs()) T.add(ellipsoid(P.c, [P.r * ADA_HAIR.puff.core, P.r * ADA_HAIR.puff.core, P.r * ADA_HAIR.puff.core]), 0, 0.01, 0);
  return T;
}

/** Ada's hair bands round the puffs (head space) */
function adaBands(): Tagged {
  const T = new Tagged([-0.2, 0.15, -0.15], [0.2, 0.36, 0.1], 0.01);
  // (r3:cast: a ring round each puff's foot on the new head, on the puff's own axis (hair-groom.ts adaPuffs); the toy's sat at
  // [±0.07, 0.245, -0.024], Euler (0.1, 0, ∓0.75), ring radius 0.03, tube 0.0075)
  for (const P of adaPuffs()) {
    const c = addv(P.foot, P.d, 0.009);
    const m = M4().makeTranslation(...c).multiply(M4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...P.d))));
    T.add(xform(sdf((x, y, z) => Math.hypot(Math.hypot(x, z) - 0.027, y) - 0.0065, [[-0.05, -0.02, -0.05], [0.05, 0.02, 0.05]]), m), 0, 0, 0);
  }
  return T;
}

// ====================================================================== bodies (figure space, bind pose)
const BODY_BB: [V3, V3] = [
  [-0.36, -0.02, -0.3],
  [0.36, 1.05, 0.42],
];

interface Skinned {
  T: Tagged;
  f: SDF;
  /** per-vertex knit attribute (mask, phase) */
  knit?: (x: number, y: number, z: number) => [number, number];
  cell: number;
  ao?: SDF;
  /**
   * meshed as separate closed parts in one geometry (SLEEVE), each with its own field and weights; `f` is their union. The
   * sleeves' part has `top`, the body's Tagged: round the top of the upper arm the two are weighted alike (bakeSkinArm)
   */
  parts?: { T: Tagged; f: SDF; ao?: SDF; top?: { T: Tagged; J: ReturnType<typeof bindJoints>; cuff?: [number, number] } }[];
  /** for parts: what else occludes this piece (the layer over it) */
  occ?: SDF;
  /** for parts: the bind joints (where along the arm a point is: SLEEVE) */
  J?: ReturnType<typeof bindJoints>;
  /** for parts: an under-layer's layer over it (its body's and its sleeves' Tagged), whose weights it takes (UNDER) */
  over?: { body: Tagged; tube: Tagged };
  /** the panels that follow through (follow.ts CLOTH) on this garment's body, their bones from `base` (clothWeights) */
  cloth?: { specs: ClothSpec[]; base: number; list: ReturnType<typeof clothBones> };
}

/**
 * CLOTH WEIGHTS: a garment's body weighted to its follow-through panels (follow.ts CLOTH): each panel takes a share of the
 * vertex's weight on each of its source bones (`src`, default the hips), from 0 at its y0 to its w at y1, in its sector round
 * the body (feathered; where two meet they share), each source's share on that source's twin. A twin at rest is its source
 * exactly, so with no lag the garment is as before. The panels' bones come after the body's (`base` = NBONES), in
 * follow.ts clothBones' order
 */
/** a piece's follow-through panels (follow.ts CLOTH), their bones after the body's */
const clothOf = (id: CharId, piece: string) => {
  const specs = CLOTH[id];
  return specs?.some((c) => c.pieces.includes(piece)) ? { specs, base: NBONES, list: clothBones(id) } : undefined;
};

function clothWeights(g: THREE.BufferGeometry, cloth: { specs: ClothSpec[]; base: number; list: ReturnType<typeof clothBones> }) {
  const P = g.getAttribute('position');
  const SI = g.getAttribute('skinIndex') as THREE.BufferAttribute;
  const SW = g.getAttribute('skinWeight') as THREE.BufferAttribute;
  const si = SI.array as Uint16Array;
  const sw = SW.array as Float32Array;
  const TAU = Math.PI * 2;
  const wrap = (a: number) => ((a % TAU) + TAU) % TAU;
  const acc = new Map<number, number>();
  for (let v = 0; v < P.count; v++) {
    const x = P.getX(v), y = P.getY(v), z = P.getZ(v);
    const a = Math.atan2(x, z);
    const ws = cloth.specs.map((c) => {
      const wy = c.w * ss(0, 1, (c.y0 - y) / (c.y0 - c.y1));
      if (wy <= 0) return 0;
      const span = wrap(c.a1 - c.a0) || TAU, u = wrap(a - c.a0);
      const inside = u <= span ? Math.min(u, span - u) : -Math.min(u - span, TAU - u);
      return wy * ss(-c.feather / 2, c.feather / 2, inside);
    });
    const tot = ws.reduce((n, w) => n + w, 0);
    if (tot <= 1e-4) continue;
    // (only the sources' shares pass to the panels (the hips' by default): a twin at rest is its source exactly, so with no
    // lag nothing moves; the thighs' shares stay theirs, so a seated lap bends with the thighs as before)
    const share = Math.min(1, tot) / tot;
    acc.clear();
    for (let q = 0; q < 4; q++) acc.set(si[v * 4 + q], (acc.get(si[v * 4 + q]) ?? 0) + sw[v * 4 + q]);
    let any = false;
    cloth.list.forEach((cb, i) => {
      const b = BI[cb.src];
      const wb0 = acc.get(b) ?? 0;
      if (wb0 <= 0) return;
      // (of the source's weight as it was before any panel took from it)
      let w0 = 0;
      for (let q = 0; q < 4; q++) if (si[v * 4 + q] === b) w0 += sw[v * 4 + q];
      const g = Math.min(wb0, w0 * ws[cb.panel] * share);
      if (g <= 0) return;
      acc.set(b, wb0 - g);
      acc.set(cloth.base + i, (acc.get(cloth.base + i) ?? 0) + g);
      any = true;
    });
    if (!any) continue;
    const best4 = [...acc].filter((e) => e[1] > 1e-6).sort((p, q) => q[1] - p[1]).slice(0, 4);
    const sum = best4.reduce((n, e) => n + e[1], 0) || 1;
    for (let q = 0; q < 4; q++) {
      si[v * 4 + q] = best4[q]?.[0] ?? 0;
      sw[v * 4 + q] = (best4[q]?.[1] ?? 0) / sum;
    }
  }
  SI.needsUpdate = true;
  SW.needsUpdate = true;
}

/**
 * the hair's bulk on a shift lock (follow.ts HAIR_MASS, LockSpec.shift): of each vertex's weight on the hair itself (bone 0),
 * `w` × smoothstep(lo, hi, its height over the scalp) passes to bone `b`, so the hairline stays and the bulk shears; a shift
 * of up to `max` stays under the hair's thickness wherever it moves toward the scalp (the ramp's weight × max < the height)
 */
function massWeights(g: THREE.BufferGeometry, scalp: SDF, b: number, sh: { lo: number; hi: number; w: number }) {
  const P = g.getAttribute('position');
  const SI = g.getAttribute('skinIndex') as THREE.BufferAttribute;
  const SW = g.getAttribute('skinWeight') as THREE.BufferAttribute;
  const si = SI.array as Uint16Array;
  const sw = SW.array as Float32Array;
  for (let v = 0; v < P.count; v++) {
    let q0 = -1;
    for (let q = 0; q < 4; q++) if (si[v * 4 + q] === 0 && sw[v * 4 + q] > 0) q0 = q;
    if (q0 < 0) continue;
    const k = sh.w * ss(sh.lo, sh.hi, scalp(P.getX(v), P.getY(v), P.getZ(v)));
    if (k <= 1e-4) continue;
    const give = sw[v * 4 + q0] * k;
    // (into a slot of its own: an empty one, else the smallest that isn't bone 0's)
    let slot = -1;
    for (let q = 0; q < 4; q++) if (si[v * 4 + q] === b) slot = q;
    if (slot < 0) for (let q = 0; q < 4; q++) if (q !== q0 && sw[v * 4 + q] <= 0) slot = q;
    if (slot < 0) {
      let mn = 2;
      for (let q = 0; q < 4; q++) if (q !== q0 && sw[v * 4 + q] < mn) (mn = sw[v * 4 + q]), (slot = q);
      sw[v * 4 + q0] += sw[v * 4 + slot];
      sw[v * 4 + slot] = 0;
    }
    sw[v * 4 + q0] -= give;
    si[v * 4 + slot] = b;
    sw[v * 4 + slot] += give;
  }
  SI.needsUpdate = true;
  SW.needsUpdate = true;
}

/** a primitive added to T's skinning but not to its own field evaluation order (for post-composed pieces) */
function tag(T: Tagged, f: SDF, bone: number, k: number) {
  T.S.prims.push({ f, bone, k, sub: false, bb: f.bb! });
  T.tags.push(0);
  T.bias.push(0);
}

/** the torso grown by `off` (skinned to hips / spine / chest / clavicles / upper arms) */
function addTorso(T: Tagged, d: BodyDims, J: ReturnType<typeof bindJoints>, off: number) {
  const hy = hipHeight(d);
  T.add(ellipsoid([0, hy + 0.012, -0.006], g3(d.pelvis, off)), BI.hips, 0, 0);
  T.add(ellipsoid([0, hy + d.spine + 0.004, -0.006], g3(d.waist, off)), BI.spine, 0.07, 0);
  if (d.belly > 0) T.add(ellipsoid([0, hy + d.spine - 0.004, d.waist[2] * 0.35], [d.waist[0] * 0.86 + off, 0.072 + off, d.waist[2] * 0.6 + d.belly + off]), BI.spine, 0.06, 0);
  T.add(ellipsoid([0, hy + d.chest + 0.006, -0.006], g3(d.chestR, off)), BI.chest, 0.07, 0);
  const sy = hy + d.shoulderY + 0.006;
  // (a person's shoulders slope from the neck's base down to the joint, rig.ts BodyDims.trap; the toy's are a level bar)
  if (d.trap) {
    const tr = d.trap;
    for (const s of [1, -1]) T.add(cone([tr.in[0] * s, hy + tr.in[1], -0.016], [(d.shoulderX - tr.out[0]) * s, hy + tr.out[1], -0.014], tr.in[2] + off, tr.out[2] + off), BI.chest, 0.05, 0);
  } else T.add(cone([-(d.shoulderX - 0.036), sy, -0.014], [d.shoulderX - 0.036, sy, -0.014], 0.046 + off, 0.046 + off), BI.chest, 0.05, 0);
  for (const s of ['L', 'R'] as const) {
    const cl = J[s === 'L' ? 'clavL' : 'clavR'];
    const sh = J[s === 'L' ? 'upperL' : 'upperR'];
    T.add(sphere(addv(cl, subv(sh, cl), 0.6), 0.03 + off), s === 'L' ? BI.clavL : BI.clavR, 0.04, 0);
    T.add(sphere(sh, d.shoulderR + off), s === 'L' ? BI.upperL : BI.upperR, 0.05, 0);
  }
}

/** a sleeve (or bare arm) along the bind arm: shoulder → elbow → `endF` of the way down the forearm */
/**
 * SLEEVE_TOP (r3): a person's sleeve lies on the shoulder and only then falls loose: its radius at the shoulder joint is the
 * shoulder's own (`rs`, the body's shoulder ball grown by the garment), widening to the sleeve's r0 by `u` down the upper arm.
 * A sleeve r0 wide from the joint (the toy's) is a ball on the shoulder 2 cm higher than the shoulder itself: square, padded
 * shoulders level with the collar
 */
const SLEEVE_TOP = { u: 0.34 };
function addSleeve(T: Tagged, J: ReturnType<typeof bindJoints>, side: 'L' | 'R', r0: number, r1: number, r2: number, endF: number, startF = 0, rs?: number) {
  const sh = J[side === 'L' ? 'upperL' : 'upperR'];
  const el = J[side === 'L' ? 'foreL' : 'foreR'];
  const wr = J[side === 'L' ? 'handL' : 'handR'];
  const end: V3 = addv(el, subv(wr, el), endF);
  const dir = nrm(subv(wr, el));
  if (startF <= 0 && rs !== undefined) {
    const mid = addv(sh, subv(el, sh), SLEEVE_TOP.u);
    T.add(cone(sh, mid, rs, r0), side === 'L' ? BI.upperL : BI.upperR, 0.03, 0);
    T.add(cone(mid, el, r0, r1), side === 'L' ? BI.upperL : BI.upperR, 0.012, 0);
  } else if (startF <= 0) T.add(cone(sh, el, r0, r1), side === 'L' ? BI.upperL : BI.upperR, 0.03, 0);
  const start: V3 = startF > 0 ? addv(el, subv(wr, el), startF) : el;
  T.add(cone(start, end, startF > 0 ? r1 + (r2 - r1) * startF : r1, r2), side === 'L' ? BI.foreL : BI.foreR, 0.02, 0);
  return { el, end, dir };
}

/**
 * FELIX'S AND JUNE'S SLEEVES ARE TUBES OF THEIR OWN. In the bind pose the arms hang against the body, each upper arm sunk into the
 * torso (5 cm at the shoulder, still 0.4 cm at the elbow), so a garment meshed as one field had no sleeve along the inside of
 * the arm: only the torso's side there, joined to the sleeve's outside in a crease, its vertices weighted up to 0.9 to the
 * spine, the hips and a thigh. Posed away from the body (hands on hips, a reach across the table), that inside of the sleeve
 * stayed with the trunk and tore open, and the arm came out through it: Felix's forearm and T-shirt through his overshirt's
 * sleeve in 06 at 1.0 s and 08 at 13.6 s, and 18~enforce at 0.8 s. So his overshirt and his T-shirt are each meshed in
 * two closed parts (`parted`):
 *   the sleeves: each a whole tube from the shoulder joint to its cuff (the roll and the hollow as before), weighted as the
 *     body is under the stub and to the arm's own bones (the upper arm and the forearm) from SLEEVE.own below it
 *     (bakeSkinArm);
 *   the body: the garment without its sleeves, keeping a stub of each blended into the shoulder as before (SLEEVE.over
 *     outside the tube down to SLEEVE.flat of the upper arm: the shoulder's line as it was), narrowing to SLEEVE.under
 *     inside the tube by SLEEVE.end, so the tube comes out of it in a shallow crossing round the upper arm: a set-in seam.
 * SLEEVE.near: how far from the arm's bones a point counts as on the arm.
 * Each part of the T-shirt lies inside the matching part of the overshirt in every pose. June's cardigan and her top are
 * built the same way, and Okafor's robe and pyjama top (his skirt narrower where his hands hang: OK_HANDS).
 */
const SLEEVE = { flat: 0.12, end: 0.35, over: 0.0005, under: 0.0015, own: 0.2, near: 0.08 };
/** Felix's rolled cuffs: where the sleeve ends down the forearm (`end`, 0 the elbow, 1 the wrist), the opening's gap round the
 *  forearm there (FORE, m), the hollow's depth (m), and the stretch of the forearm over which the sleeve becomes the forearm's
 *  alone (CUFF). At 0.32 the cuff stood 4 cm from the elbow, inside the reach of the upper sleeve's inner wall once the elbow
 *  bent past 80°: the wall cut the cuff's top lip away and the forearm came out of the sleeve through a ragged hole (01
 *  92.8-93.9, the glass; critic r5, r6).
 *  `roll`: the roll's ring radius over the opening's, its thickness (m) and where its middle sits along the arm from the
 *  sleeve's end (m). The roll's inner edge stands 0.5 mm OUTSIDE the opening, so
 *  the roll's own round edge is the lip and the hollow never cuts it (cut by it, the lip came out ragged and fuzzy at the
 *  wrist, critic r8). `cutR`: the tube's round cap past the roll's middle is cut away within this of it (the roll is the end) */
const FELIX_CUFF = { end: 0.4, gap: 0.0015, depth: 0.02, rigid: [0.14, 0.24] as [number, number], roll: { r: 0.0095, thick: 0.009, at: -0.006 }, cutR: 0.08 };
/**
 * JUNE_CUFF: June's cardigan sleeve gathers into a ribbed cuff that closes on her wrist. The sleeve runs loose (wristR +
 * `loose`) to `gather` down the forearm (0 the elbow, 1 the wrist), narrows over the next stretch into the rib band, and the
 * band (`ringBand`: a round-lipped knit ring, `len` long) ends `end` down the forearm, its bore the hand's wrist ball
 * (HAND_WRIST.r) plus `gap`, its wall `rib` thick; `ribs` ribs round it (the knit's phase). The bore runs `len` deep, flat-backed.
 * Was a straight round-capped tube 2 cm wider than the wrist, out past it (1.08), its cap hollowed 9 mm wider than the
 * wrist: a thick hollow ring with a small hand floating inside it and no wrist (critic r8: 16 at 32.51-33.68 portrait)
 */
// (r3: loose 0.014 -> 0.021 and gather 0.5 -> 0.72: the sleeve stays full down the forearm and bunches over the cuff, in
// `folds` soft rings of depth `fold` between `foldU` down the forearm, as the reference's; it tapered to the wrist from the elbow)
const JUNE_CUFF = { loose: 0.021, gather: 0.72, end: 1.0, len: 0.026, gap: 0.0035, rib: 0.0075, ribs: 30, fold: 0.0022, folds: 3, foldU: [0.3, 0.86] as const };
/**
 * a knit ring round an axis: the band between radii rIn and rOut from `len` back from `end` (along -dir) to `end`, both its
 * ends fully rounded (a 2D rounded box in (radius, along), exact): its lip is the ring's own round edge, never a carve
 */
function ringBand(end: V3, dir: V3, rIn: number, rOut: number, len: number): SDF {
  const hw = (rOut - rIn) / 2, hl = len / 2, rc = (rIn + rOut) / 2;
  const c = addv(end, dir, -hl);
  const R = rOut + 0.002;
  return sdf(
    (x, y, z) => {
      const px = x - c[0], py = y - c[1], pz = z - c[2];
      const s = px * dir[0] + py * dir[1] + pz * dir[2];
      const rho = Math.hypot(px - dir[0] * s, py - dir[1] * s, pz - dir[2] * s);
      // (a capsule swept round the axis: the wall's mid-radius rc, its half-thickness hw the lip's radius)
      return Math.hypot(rho - rc, Math.max(Math.abs(s) - hl + hw, 0)) - hw;
    },
    [
      [c[0] - R - hl, c[1] - R - hl, c[2] - R - hl],
      [c[0] + R + hl, c[1] + R + hl, c[2] + R + hl],
    ],
  );
}
/**
 * AO_FAR: the margin of the sleeves' and the bare forearms' Tagged, at least the occlusion bake's farthest tap (12.5 times
 * its reach: 7.5 cm on the garments). Out where no primitive's box reaches, the sculpt's field is only the distance to the
 * nearest box, far short of the true one, and the bake's far taps read it as cloth: round dark blots on Felix's rolled cuffs
 * and his bare forearms (01 at 30 s, 08 at 6 s). Within its primitives' boxes grown by it the field is exact; their shapes
 * and weights are unchanged
 */
const AO_FAR = 0.08;

/** how far down the nearer upper arm a point is (0 at the shoulder joint, 1 at the elbow) and how far from it (m) */
function armU(p: V3, J: ReturnType<typeof bindJoints>) {
  let u = 1;
  let best = 1e9;
  for (const s of ['L', 'R'] as const) {
    const sh = J[s === 'L' ? 'upperL' : 'upperR'];
    const ab = subv(J[s === 'L' ? 'foreL' : 'foreR'], sh);
    const ap = subv(p, sh);
    const t = (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2);
    const dd = Math.hypot(...subv(p, addv(sh, ab, Math.max(0, Math.min(1, t)))));
    if (dd < best) {
      best = dd;
      u = t;
    }
  }
  return { u, d: best };
}

/** the body's stub of a sleeve made by addSleeve(r0, r1, ...): the top of the upper arm (SLEEVE), on the upper arm, blended in */
function addStub(T: Tagged, J: ReturnType<typeof bindJoints>, side: 'L' | 'R', r0: number, r1: number, rs?: number) {
  const sh = J[side === 'L' ? 'upperL' : 'upperR'];
  const el = J[side === 'L' ? 'foreL' : 'foreR'];
  const at = (u: number) => addv(sh, subv(el, sh), u);
  // (a person's sleeve: the shoulder's radius at the joint, the sleeve's by SLEEVE_TOP.u)
  const r = (u: number) => (rs === undefined ? r0 + (r1 - r0) * u : u < SLEEVE_TOP.u ? rs + ((r0 - rs) * u) / SLEEVE_TOP.u : r0 + ((r1 - r0) * (u - SLEEVE_TOP.u)) / (1 - SLEEVE_TOP.u));
  const bone = side === 'L' ? BI.upperL : BI.upperR;
  T.add(cone(sh, at(SLEEVE.flat), r(0) + SLEEVE.over, r(SLEEVE.flat) + SLEEVE.over), bone, 0.03, 0);
  T.add(cone(at(SLEEVE.flat), at(SLEEVE.end), r(SLEEVE.flat) + SLEEVE.over, r(SLEEVE.end) - SLEEVE.under), bone, 0.004, 0);
}

/**
 * THE TUBE'S TOP FOLLOWS THE SHOULDER. The body's shoulder stands 6-12 mm proud of the tube round the top of the upper arm
 * (its blend into the shoulder and the chest), and met it in a 10 degree crease across the arm: a lighter cap with an edge,
 * more CG than seam, that no shading blend took out (01 at 30 s, seated). So the tube takes the body's shape there,
 * CAP.inset inside it on the arm's outer side, blended into its own cone over CAP.k: the shoulder runs on into the sleeve,
 * the tube coming out from under it at a glancing angle
 */
const CAP = { inset: 0.0008, r: 0.075, u: 0.45, medial: 0.01, k: 0.02 };

/** a garment meshed in two closed parts (SLEEVE): the body (on T) and the sleeves (on Ts) */
function parted(T: Tagged, body: SDF, Ts: Tagged, tubes: SDF, cell: number, J: ReturnType<typeof bindJoints>, o: { knit?: Skinned['knit']; bodyAO?: SDF; cuff?: [number, number] } = {}): Skinned {
  // the arm's outer side: within CAP.r of the upper arm down to CAP.u, at most CAP.medial inward of its own axis (from a plane
  // through the shoulder joint, the side of the shirt under the arm came into the tube and showed the T-shirt as the arm
  // moved, 18~enforce at 0.5-0.9 s)
  const arms = (['L', 'R'] as const).map((s) => {
    const sh = J[s === 'L' ? 'upperL' : 'upperR'];
    const el = J[s === 'L' ? 'foreL' : 'foreR'];
    return { sh, ab: subv(el, sh), out: nrm([sh[0], 0, 0]) };
  });
  const capOf = (x: number, y: number, z: number) => {
    let c = 1e9;
    for (const a of arms) {
      const ap: V3 = [x - a.sh[0], y - a.sh[1], z - a.sh[2]];
      const l2 = a.ab[0] ** 2 + a.ab[1] ** 2 + a.ab[2] ** 2;
      const t = Math.max(0, Math.min(CAP.u, (ap[0] * a.ab[0] + ap[1] * a.ab[1] + ap[2] * a.ab[2]) / l2));
      const rx = ap[0] - a.ab[0] * t, ry = ap[1] - a.ab[1] * t, rz = ap[2] - a.ab[2] * t;
      const lateral = rx * a.out[0] + ry * a.out[1] + rz * a.out[2];
      c = Math.min(c, Math.max(Math.hypot(rx, ry, rz) - CAP.r, -(lateral + CAP.medial)));
    }
    return c;
  };
  // (the body's own primitives, not its finished field: the collar, the pocket and the hem are nowhere near, and the
  // finished field there made the sleeves' bake 50 times slower)
  const shoulder = T.eval;
  const sleeves = sdf((x, y, z) => {
    const t = tubes(x, y, z);
    const c = capOf(x, y, z);
    if (c > CAP.k) return t;
    return smin(t, Math.max(shoulder(x, y, z) + CAP.inset, c), CAP.k);
  }, BODY_BB);
  const f = sdf((x, y, z) => Math.min(body(x, y, z), sleeves(x, y, z)), BODY_BB);
  return { T, f, cell, J, knit: o.knit, parts: [{ T, f: body, ao: o.bodyAO }, { T: Ts, f: sleeves, top: { T, J, cuff: o.cuff } }] };
}

/**
 * a tube's weights: the body's under the stub (to SLEEVE.end down the upper arm), blending to its own (the arm's bones) over
 * SLEEVE.own below it. Weighted by its own shape there, rigid on the upper arm under a stub weighted to the chest and the
 * collarbone too, the tube's top came out through the shoulder's line as the arm rose (05 at 42 s) and through the back of the
 * stub as it swung (08 at 13.6 s): patches of another shade across the top of the arm. Weighted alike, the two keep their
 * half millimetre in every pose, and the tube comes out from under the stub where the stub ends
 */
/** si/sw (in place) ← (1 − t)·(si, sw) + t·(oi, ow), the four largest kept */
function mixWeights(si: Uint16Array, sw: Float32Array, oi: Uint16Array, ow: Float32Array, v: number, t: number, acc: Map<number, number>) {
  acc.clear();
  for (let q = 0; q < 4; q++) {
    acc.set(si[v * 4 + q], (acc.get(si[v * 4 + q]) ?? 0) + sw[v * 4 + q] * (1 - t));
    acc.set(oi[v * 4 + q], (acc.get(oi[v * 4 + q]) ?? 0) + ow[v * 4 + q] * t);
  }
  const best4 = [...acc].sort((x, y) => y[1] - x[1]).slice(0, 4);
  const tot = best4.reduce((n, x) => n + x[1], 0) || 1;
  for (let q = 0; q < 4; q++) {
    si[v * 4 + q] = best4[q]?.[0] ?? 0;
    sw[v * 4 + q] = (best4[q]?.[1] ?? 0) / tot;
  }
}

/**
 * UNDER-LAYERS take the weights of the layer over them, everywhere, sampled UNDER.lift out along their normals (about the
 * gap between them): weighted by their own shape, Felix's T-shirt bent otherwise than his overshirt at the shoulder and showed
 * through the back of it as he held the door, 10 at 31.3-33.4 s (port, three-quarters behind; round the top of the arm only,
 * 4.9 -> 3.5 cm, the collarbone's and the chest's weights round it still its own)
 */
const UNDER = { lift: 0.012 };

/** how far down the nearer forearm a point is (0 at the elbow joint, 1 at the wrist) and which side's */
function foreU(p: V3, J: ReturnType<typeof bindJoints>) {
  let u = 0, side: 'L' | 'R' = 'L', best = 1e9;
  for (const s of ['L', 'R'] as const) {
    const el = J[s === 'L' ? 'foreL' : 'foreR'];
    const ab = subv(J[s === 'L' ? 'handL' : 'handR'], el);
    const ap = subv(p, el);
    const t = (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2);
    const dd = Math.hypot(...subv(p, addv(el, ab, Math.max(0, Math.min(1, t)))));
    if (dd < best) {
      best = dd;
      u = t;
      side = s;
    }
  }
  return { u, side };
}

/**
 * CUFF: a sleeve that ends on the forearm (Felix's rolled overshirt) is the forearm's alone from `cuff[0]` down it (blending
 * from the tube's own weights over to `cuff[1]`), roll, hollow and all, so it and the bare forearm in it move as one. Weighted
 * in part to the upper arm, the hollow inside the cuff swung across the forearm as the elbow bent and cut it off in a jagged
 * edge inside the cuff (01 at 93.3 s, Felix's left arm; critic r2)
 */
function cuffRigid(g: THREE.BufferGeometry, J: ReturnType<typeof bindJoints>, cuff: [number, number]) {
  const P = g.getAttribute('position');
  const SI = g.getAttribute('skinIndex') as THREE.BufferAttribute;
  const SW = g.getAttribute('skinWeight') as THREE.BufferAttribute;
  const si = SI.array as Uint16Array;
  const sw = SW.array as Float32Array;
  const oi = new Uint16Array(P.count * 4);
  const ow = new Float32Array(P.count * 4);
  const acc = new Map<number, number>();
  for (let v = 0; v < P.count; v++) {
    const f = foreU([P.getX(v), P.getY(v), P.getZ(v)], J);
    const t = ss(cuff[0], cuff[1], f.u);
    if (t <= 0) continue;
    oi[v * 4] = f.side === 'L' ? BI.foreL : BI.foreR;
    ow[v * 4] = 1;
    mixWeights(si, sw, oi, ow, v, t, acc);
  }
  SI.needsUpdate = true;
  SW.needsUpdate = true;
}

/**
 * ELBOW: a rolled sleeve (Felix's) bends round the elbow as one piece of cloth: within `blend` (figure m) of the elbow along
 * the arm its weights go smoothly from the upper arm to the forearm. Weighted by its own two cones (a 1.4 cm blend), the
 * sleeve's upper-arm half stayed rigid past the elbow as it bent: at 90° the forearm came out through the inside of the bend,
 * a ragged oval hole in the sleeve above the cuff (01 92.8-93.9, Felix's glass arm, land and port; critic r5, r6)
 */
const ELBOW = { blend: 0.05 };
function elbowBlend(g: THREE.BufferGeometry, J: ReturnType<typeof bindJoints>) {
  const P = g.getAttribute('position');
  const SI = g.getAttribute('skinIndex') as THREE.BufferAttribute;
  const SW = g.getAttribute('skinWeight') as THREE.BufferAttribute;
  const si = SI.array as Uint16Array;
  const sw = SW.array as Float32Array;
  const oi = new Uint16Array(P.count * 4);
  const ow = new Float32Array(P.count * 4);
  const acc = new Map<number, number>();
  for (let v = 0; v < P.count; v++) {
    const p: V3 = [P.getX(v), P.getY(v), P.getZ(v)];
    const a = armU(p, J);
    // (the nearer arm; only the sleeve round the elbow: from the upper arm's lower half down)
    if (a.u < 0.5 || a.d > SLEEVE.near) continue;
    const s0 = Math.abs(p[0] - J.upperL[0]) < Math.abs(p[0] - J.upperR[0]) ? 'L' : 'R';
    const el = J[s0 === 'L' ? 'foreL' : 'foreR'], wr = J[s0 === 'L' ? 'handL' : 'handR'], sh = J[s0 === 'L' ? 'upperL' : 'upperR'];
    const dir = nrm(addv(nrm(subv(el, sh)), nrm(subv(wr, el))));
    const s = (p[0] - el[0]) * dir[0] + (p[1] - el[1]) * dir[1] + (p[2] - el[2]) * dir[2];
    if (Math.abs(s) >= ELBOW.blend) continue;
    const wf = ss(-ELBOW.blend, ELBOW.blend, s);
    oi[v * 4] = s0 === 'L' ? BI.upperL : BI.upperR;
    ow[v * 4] = 1 - wf;
    oi[v * 4 + 1] = s0 === 'L' ? BI.foreL : BI.foreR;
    ow[v * 4 + 1] = wf;
    oi[v * 4 + 2] = 0;
    ow[v * 4 + 2] = 0;
    oi[v * 4 + 3] = 0;
    ow[v * 4 + 3] = 0;
    // (fully at the elbow, fading out to the tube's own weights at the blend's ends)
    mixWeights(si, sw, oi, ow, v, 1 - ss(0.6, 1, Math.abs(s) / ELBOW.blend), acc);
  }
  SI.needsUpdate = true;
  SW.needsUpdate = true;
}

function bakeSkinArm(g: THREE.BufferGeometry, body: Tagged, tube: Tagged, J: ReturnType<typeof bindJoints>, nBones: number, soft: number, cuff?: [number, number]) {
  bakeSkin(g, tube, nBones, soft);
  const ti = (g.getAttribute('skinIndex').array as Uint16Array).slice();
  const tw = (g.getAttribute('skinWeight').array as Float32Array).slice();
  bakeSkin(g, body, nBones, soft);
  const P = g.getAttribute('position');
  const SI = g.getAttribute('skinIndex') as THREE.BufferAttribute;
  const SW = g.getAttribute('skinWeight') as THREE.BufferAttribute;
  const si = SI.array as Uint16Array;
  const sw = SW.array as Float32Array;
  const acc = new Map<number, number>();
  for (let v = 0; v < P.count; v++) {
    // the tube's own share
    const t = ss(SLEEVE.end, SLEEVE.end + SLEEVE.own, armU([P.getX(v), P.getY(v), P.getZ(v)], J).u);
    if (t > 0) mixWeights(si, sw, ti, tw, v, t, acc);
  }
  SI.needsUpdate = true;
  SW.needsUpdate = true;
  if (cuff) {
    elbowBlend(g, J);
    cuffRigid(g, J, cuff);
  }
}

/** a leg along the bind leg: hip → knee → `endF` of the way down the shin */
function addLeg(T: Tagged, J: ReturnType<typeof bindJoints>, side: 'L' | 'R', r0: number, r1: number, r2: number, endF = 1, k = 0.035) {
  const hip = J[side === 'L' ? 'thighL' : 'thighR'];
  const knee = J[side === 'L' ? 'shinL' : 'shinR'];
  const ank = J[side === 'L' ? 'footL' : 'footR'];
  const end = addv(knee, subv(ank, knee), endF);
  T.add(cone(hip, knee, r0, r1), side === 'L' ? BI.thighL : BI.thighR, k, 0);
  T.add(cone(knee, end, r1, r2), side === 'L' ? BI.shinL : BI.shinR, 0.025, 0);
  return { knee, end, dir: nrm(subv(ank, knee)) };
}

function post(T: Tagged, f: (d: number, x: number, y: number, z: number) => number): SDF {
  const e = T.eval;
  return sdf((x, y, z) => f(e(x, y, z), x, y, z), BODY_BB);
}

/** an open tube end with a flat back: a capped cylinder from `depth` inside the end to well past it (iq's sdCappedCylinder) */
function cappedAt(end: V3, dir: V3, r: number, depth: number): SDF {
  const a = addv(end, dir, -depth), b = addv(end, dir, 0.05);
  const ba = subv(b, a);
  const baba = ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2;
  const R = r + 0.05;
  return sdf(
    (x, y, z) => {
      const pa = [x - a[0], y - a[1], z - a[2]];
      const paba = pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2];
      const X = Math.hypot(pa[0] * baba - ba[0] * paba, pa[1] * baba - ba[1] * paba, pa[2] * baba - ba[2] * paba) - r * baba;
      const Y = Math.abs(paba - baba * 0.5) - baba * 0.5;
      const x2 = X * X, y2 = Y * Y * baba;
      const dd = Math.max(X, Y) < 0 ? -Math.min(x2, y2) : (X > 0 ? x2 : 0) + (Y > 0 ? y2 : 0);
      return (Math.sign(dd) * Math.sqrt(Math.abs(dd))) / baba;
    },
    [
      [Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.min(a[2], b[2]) - R],
      [Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, Math.max(a[2], b[2]) + R],
    ],
  );
}

/** an open tube end: hollow a cone into the garment at a sleeve/trouser end */
function hollowAt(end: V3, dir: V3, r: number, depth = 0.035) {
  return cone(addv(end, dir, -depth), addv(end, dir, 0.03), r, r * 1.05);
}

/**
 * June's collar roll behind the neck, for its occlusion only: the roll lifted off the back by ROLL_AO.lift (m) where it lies
 * on it. Its undercut there darkened the knit below it into two dark lobes from behind (06 at 7.5 s, 13 at 3.2 s); softer
 * blends flattened the roll (toy-cast). The roll's own shape and shading stay as they are
 */
const ROLL_AO = { lift: 0.012 };
/**
 * June's collar roll where it passes the sides of her neck: how far its surface stands outside the neck's skin there (m).
 * At 0.06 m from the axis it sank a centimetre into the neck, and the cut drew a jagged, stepped edge where the collar met
 * the neck in the close-ups (critic r8: 01 at 39.8, 16 at 33). `side` beside the neck, `back` round behind it
 */
const ROLL_NECK = { side: 0.004, back: 0.004 };
/**
 * NECK_HOLE: June's cardigan opened round her neck: what of its grown torso lies within `gap` of the neck (a column round the
 * neck's axis, from `down` below the neck's joint up) is carved away, softly (k). The torso's shoulder bar (addTorso) runs
 * through the neck's base and, grown 1.7 cm, wrapped the bottom 3 cm of the neck's sides and back in a sheath; the front's
 * opening cut only its front, so from in front its edges crossed the neck's sides: "the neck steps inward with a hard ledge on
 * both sides at the cardigan collar, like two cylinders" (critic r12, 01-june-my-job and 16-june-counting-her in 9:16). The
 * roll (the collar) lies outside it, as before
 */
const NECK_HOLE = { gap: 0.006, down: -0.03, k: 0.006 };
/**
 * DRAPE: June's cardigan hangs from the widest point of her seat instead of hugging under it. Below `top` (m above the hip
 * joint) its back is her section at that height carried down, `k` of the way (1 a straight curtain), over the back from z
 * `back[0]` (none) to `back[1]` (all; figure m, the body's middle at 0: from 2 cm in front of it, the hip stood out into her
 * hanging hands, 14 at 16.3, the QA's skin-through; faded out across her sides instead, the hem cracked where the fade began). Hugging the buttocks' underside, the back hem curved in
 * 5 cm under them: a round bustle from behind, its flat underside showing as a hard grey crescent under it (critic r8: 14's
 * establish, 0.1-2.5 s), and a stepped ledge where the rib met it
 */
const DRAPE = { top: 0.02, k: 0.9, back: [0.0, -0.08] as [number, number] };

/**
 * OK_HANDS: Okafor's robe's skirt is narrower across where his hands hang, standing, so they hang beside it: drawn in
 * `squeeze` times toward the middle between `full` (from the hip joint, in the hips' frame, up and down), easing back to
 * its full width by `top` above (the hips under the belt) and `bottom` below (measured over 10: his wrists at x
 * 0.142-0.149 from the middle, y -0.027..0.012, the palms toward the thighs, the cuffs over the wrists; the skirt's side
 * 0.165 out). The skirt is skinned to the hips and the thighs, which the bind pose holds 40 deg forward and he stands on at
 * `thigh` (the standing thigh's direction, 10 deg forward), so each point is turned to where it stands by its thigh's share
 * of its weight (the bind's softmin of the distances to the robe's thigh and to its pelvis and waist, `soft`). Turned by
 * the whole thigh's turn, the robe's front under the belt (the pelvis's) was drawn in too: a shelf across the front above
 * the belt, and a flat panel below it. With its sleeves merged into the skirt the robe's skirt was weighted to the forearms
 * there and moved off his hands, but tore open at the side under the arm (the plaid of his pyjamas between the sleeve and
 * the belt, 10's front singles); with its sleeves as tubes, the skirt at its full width buried his hands
 */
const OK_HANDS = { squeeze: 1.32, top: 0.025, full: [-0.05, -0.125] as [number, number], bottom: -0.24, thigh: [0.005, -0.986, 0.167] as V3, soft: 0.014 };
/** how many times the skirt is drawn in toward the middle at a point of the bind pose (OK_HANDS) */
function okSqueeze(J: ReturnType<typeof bindJoints>, d: BodyDims, hy: number) {
  const pelvis = ellipsoid([0, hy + 0.012, -0.006], g3(d.pelvis, 0.02));
  const waist = ellipsoid([0, hy + d.spine + 0.004, -0.006], g3(d.waist, 0.02));
  const legs = [1, -1].map((s) => {
    const hip = J[s > 0 ? 'thighL' : 'thighR'];
    const knee = J[s > 0 ? 'shinL' : 'shinR'];
    const bindDir = nrm(subv(knee, hip));
    const standDir = nrm([OK_HANDS.thigh[0] * s, OK_HANDS.thigh[1], OK_HANDS.thigh[2]]);
    const axis = nrm([bindDir[1] * standDir[2] - bindDir[2] * standDir[1], bindDir[2] * standDir[0] - bindDir[0] * standDir[2], bindDir[0] * standDir[1] - bindDir[1] * standDir[0]]);
    const ang = Math.acos(Math.max(-1, Math.min(1, standDir[0] * bindDir[0] + standDir[1] * bindDir[1] + standDir[2] * bindDir[2])));
    return { hip, axis, ang, thigh: cone(hip, knee, d.thighR + 0.05, d.kneeR + 0.05 + OK_SKIRT.knee) };
  });
  const { top, full, bottom, squeeze, soft } = OK_HANDS;
  return (x: number, y: number, z: number) => {
    const L = legs[x >= 0 ? 0 : 1];
    // (the thigh's share of the weight here, and the point turned by it: Rodrigues, the y only)
    const w = 1 / (1 + Math.exp((L.thigh(x, y, z) - Math.min(pelvis(x, y, z), waist(x, y, z))) / soft));
    const th = L.ang * w, c = Math.cos(th), sn = Math.sin(th);
    const vx = x - L.hip[0], vy = y - L.hip[1], vz = z - L.hip[2];
    const a = L.axis, ad = a[0] * vx + a[1] * vy + a[2] * vz;
    const qy = L.hip[1] + vy * c + (a[2] * vx - a[0] * vz) * sn + a[1] * ad * (1 - c) - hy;
    const b = ss(bottom, full[1], qy) * (1 - ss(full[0], top, qy));
    return 1 + (squeeze - 1) * b;
  };
}

/**
 * OK_SKIRT: below his hands the robe falls a little fuller toward the hem, in soft folds: the skirt's radius round each leg
 * grows by `knee` at the knee and `hem` at its hem, and `n` folds round each leg, `a` deep, come in from `from` down the
 * leg (m from the hip joint, along the thigh) to full by `full`
 */
/**
 * OK_CINCH: the belt draws his robe in round the waist, `depth` at its height `y` (from the hip joint, the belt's), falling
 * off over `w` above and below, so the robe gathers into the tie (lying on his belly's lower slope, the robe stood out over
 * it like a shelf, with points at the sides beside the sleeves); and gathers into it across the front in shallow folds,
 * `ga` deep, `gn` round the waist, over `gw` above and below, faded out toward the sides by `front` (the facing's cosine)
 */
const OK_CINCH = { depth: 0.008, y: 0.05, w: 0.035, ga: 0.0022, gn: 16, gw: 0.045, front: [0.35, 0.75] as [number, number] };
/**
 * OK_WRAP: Okafor's robe's front crosses over `cross` above the hip joint (on his lower chest), its V and shawl collar above
 * that. Open down to the belt, the V split his belly's front in two, and the belt's draw under it rounded each half off:
 * two mounds either side of the V that read as a bust in every portrait single (10 at 1.8-30 s)
 */
const OK_WRAP = { cross: 0.15 };
/**
 * OK_FRONT: his robe and his pyjama top are built on `belly` of his belly, so the robe falls nearly flat from his chest
 * to the belt, as terry does over a man's front. On his full belly, just over the belt, the robe stood out in two rounded
 * mounds either side of its V (with the belt's draw under them, a bust in every portrait single, 10 at 1.8-30 s); drawn
 * back above the belt only, it left a lip over the tie
 */
const OK_FRONT = { belly: 0.4, sides: 1.07, band: [0.055, 0.09, 0.11, 0.18] as [number, number, number, number] };
/**
 * how many times the robe (and the top under it, alike) is drawn in toward the middle at a height: OK_FRONT's `sides` over
 * its `band` (from the hip joint), from just over the belt's top edge, so at the tie and under the sleeves it is as before
 * (drawn in at the belt itself, the sleeve's crossing came out at the tie's end as a dark tick); his waist's blend stood out
 * there in two rounded lobes over the belt
 */
const okSides = (hy: number, y: number) => {
  const [a, b, c, e] = OK_FRONT.band;
  const yy = y - hy;
  return 1 + (OK_FRONT.sides - 1) * ss(a, b, yy) * (1 - ss(c, e, yy));
};
const OK_SKIRT = { knee: 0.008, hem: 0.024, a: 0.0028, n: 7, from: 0.15, full: 0.27 };
function okFolds(J: ReturnType<typeof bindJoints>): SDF {
  const legs = (['L', 'R'] as const).map((s) => {
    const hip = J[s === 'L' ? 'thighL' : 'thighR'];
    const u = nrm(subv(J[s === 'L' ? 'shinL' : 'shinR'], hip));
    const e1: V3 = [1, 0, 0];
    const e2: V3 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
    return { hip, u, e2: nrm(e2), sx: s === 'L' ? 1 : -1 };
  });
  return (x: number, y: number, z: number) => {
    const L = legs[x >= 0 ? 0 : 1];
    const px = x - L.hip[0], py = y - L.hip[1], pz = z - L.hip[2];
    const t = px * L.u[0] + py * L.u[1] + pz * L.u[2];
    const k = ss(OK_SKIRT.from, OK_SKIRT.full, t);
    if (k <= 0) return 0;
    const rx = px - L.u[0] * t, ry = py - L.u[1] * t, rz = pz - L.u[2] * t;
    const th = Math.atan2(rx * L.e2[0] + ry * L.e2[1] + rz * L.e2[2], rx * L.sx);
    return OK_SKIRT.a * Math.cos(th * OK_SKIRT.n) * k;
  };
}

/** Okafor's pyjama collar round the base of his neck: how far below and above the neck joint it runs, and its thickness (m) */
const COLLAR_OK = { down: 0.045, up: -0.012, thick: 0.008 };

// ---------------------------------------------------------------- the inner layer (tee, pyjama top, sweater)
/**
 * TEE_RIB: June's and Felix's T-shirt necklines finished with a rolled rib, a tube of radius `r` (figure units) round the edge
 * where the neck hole cuts the shirt, blended `k`: the cut edge alone read as a neck plugged into a dark tube with two horns at
 * its sides in the close-ups (01 41.05, June's my-job close). Felix's thicker: at 3.8 mm, near the mesh's 3.2 mm cell, the tube
 * came out ragged ("Felix's T-shirt neckline looks chewed", critic r12, 06 16.88); his bare cut was ragged too
 */
/**
 * TEE_NECK_X: the neck hole's width (its x scaled by this: under 1 wider): June's tee rose to a point either side of her neck where
 * its edge went up under the cardigan's collar ("two small spikes at June's tee neckline", critic r13, 01-june-my-job portrait);
 * wider (0.68), its sides go under the cardigan's fronts still curving down
 */
// (Felix's 0.7: his crew neck rose to a horn either side of his neck where it met the overshirt's collar, critic r17, 06 16.38)
const TEE_NECK_X: Partial<Record<CharId, number>> = { june: 0.68, felix: 0.7 };
// (r3: June's 0.0048 -> 0.006: on her scoop neck the thinner roll came out ragged against her skin, as Felix's had)
const TEE_RIB: Partial<Record<CharId, { r: number; k: number }>> = { june: { r: 0.006, k: 0.0032 }, felix: { r: 0.0062, k: 0.0035 } };
/**
 * TEE_TUCK: Felix's T-shirt sits `in` (figure m) further in under his open overshirt's fronts, from `edge` inside the opening's
 * edge (the overshirt's openW) and fully `feather` past it, on his front (z > 0): as his torso twisted, the tee pushed out through
 * the fronts' edges in 0.3-0.9 cm patches (01 15.9-101.0, 19; the QA's cloth-through), its part in the opening unchanged
 */
const TEE_TUCK = { in: 0.0028, edge: 0.004, feather: 0.012 };
/**
 * FRONTS (r3): how June's cardigan and Felix's overshirt hang open, and the bands along their edges.
 *   open       the opening's half-width at the hem and at the collar, and the heights above the hip joint between which it
 *              widens: the fronts fall nearly straight from beside the neck (the toy's opened in a V to the shoulders)
 *   hole       the neckline round the neck's axis (z -0.018): its half-width across, its reach behind the axis and in front
 *              of it, and how far under the neck's joint it starts (m). Wider than the neck: the collar lies on the slope of
 *              the shoulders, the neck rises free of it
 *   edge       how far the garment comes in toward the body at the fronts' edges (`drop`, eased out over `w` from the edge):
 *              standing its full offset off the tee there, the cardigan's cut edge showed as a wall 3 cm thick, a pale smooth
 *              strip down each front seen from the side (01 at 57), the shirt's as a bright strip 2 cm wide (01 at 53)
 *   band       the band along the opening's edge: its width and how far it stands proud of the garment (June's ribbed front
 *              band, Felix's placket), `k` the step's blend
 *   collar     the same band round the neckline: its width, how proud, its lower edge's height above the hip joint at the
 *              nape (`back`), and (Felix) the stand, a low ring up the neck from the neckline's edge (its top's height above
 *              the hip joint at the nape, 2 cm lower at the front; its thickness), and `point`: each front's collar leaf, from the neckline down the
 *              front's edge to a point `y` above the hip joint, its lower edge rising from the point toward the shoulder at
 *              `slope` (dy/dx)
 */
/** PERSON_CELL (r3): the mesh cell of June's and Felix's tees, cardigan and overshirt (sculpt units; the toys' 0.0032) */
const PERSON_CELL = 0.0027;
const FRONTS = {
  june: { edge: { drop: 0.007, w: 0.03 }, open: [0.04, 0.052, 0.1, 0.27] as const, hole: { x: 0.064, back: 0.05, front: 0.06, down: 0.05 }, band: { w: 0.026, t: 0.0045, k: 0.005 }, collar: { w: 0.026, t: 0.0075, back: 0.25, stand: 0, standT: 0, point: null as null | { y: number; slope: number } } },
  felix: { edge: { drop: 0.004, w: 0.02 }, open: [0.036, 0.054, 0.12, 0.27] as const, hole: { x: 0.068, back: 0.05, front: 0.062, down: 0.05 }, band: { w: 0.017, t: 0.0026, k: 0.004 }, collar: { w: 0.024, t: 0.0045, back: 0.244, stand: 0.33, standT: 0.0055, point: { y: 0.228, slope: 1.9 } as null | { y: number; slope: number } } },
};
type Fronts = (typeof FRONTS)['june' | 'felix'];
/** a front's opening half-width at a height (FRONTS.open) */
const openAt = (F: Fronts, hy: number, y: number) => F.open[0] + (F.open[1] - F.open[0]) * ss(hy + F.open[2], hy + F.open[3], y);
/**
 * a garment's opening (FRONTS): `O` is negative inside what is cut away (the strip between the fronts and the neckline),
 * growing with the distance from its edge over the garment; `neck` the same for the neckline alone, `az` 0 at the nape to 1
 * at the front ends of the neckline
 */
function frontsOf(F: Fronts, d: BodyDims, hy: number) {
  const H = F.hole;
  const y0 = hy + d.neck - H.down;
  /** the neckline's distance across (no foot: as if it ran on down) */
  const neckH = (x: number, z: number) => {
    const dz = z + 0.018;
    const rz = dz < 0 ? H.back : H.front;
    return (Math.hypot(x / H.x, dz / rz) - 1) * Math.min(H.x, rz);
  };
  const neck = (x: number, y: number, z: number) => Math.max(neckH(x, z), y0 - y);
  const front = (x: number, y: number, z: number) => Math.max(Math.abs(x) - openAt(F, hy, y), 0.02 - z);
  const O = (x: number, y: number, z: number) => Math.min(front(x, y, z), neck(x, y, z));
  const az = (x: number, z: number) => ss(-0.5, 0.75, (z + 0.018) / (Math.hypot(x, z + 0.018) || 1));
  return { O, neck, neckH, front, az, y0 };
}
/**
 * the garment `r` with its bands (FRONTS): raised `band.t` within `band.w` of the fronts' edges, and `collar.t` within the
 * collar's width of the neckline (wider toward its front ends: the points), then the opening cut out of it
 */
function withBands(F: Fronts, fr: ReturnType<typeof frontsOf>, r: number, x: number, y: number, z: number, hemY: number, hy: number) {
  const of = fr.front(x, y, z), on = fr.neck(x, y, z);
  // (the fronts lie in toward the body at their edges, FRONTS.edge: the cut edge is then the cloth's own thickness)
  if (z > 0.02 && of < F.edge.w) r += F.edge.drop * (1 - ss(0, F.edge.w, Math.max(of, 0)));
  // (the front band, down to the hem; none behind the body's middle)
  if (of < F.band.w + 0.01 && z > 0) r = smin(r, Math.max(r - F.band.t, of - F.band.w, hemY - 0.01 - y), F.band.k);
  // (the collar: within its width of the neckline, and each leaf down the front to its point)
  // (down the back only to `collar.back`: the neckline's distance is level, and the back falls straight under the nape)
  const yb = hy + F.collar.back + (fr.y0 - hy - F.collar.back) * fr.az(x, z);
  let cd = Math.max(on - F.collar.w, yb - y);
  const P = F.collar.point;
  if (P && z > 0) {
    const ax = Math.abs(x), xo = openAt(F, hy, hy + P.y);
    cd = Math.min(cd, Math.max(-(y - hy - P.y - (ax - xo) * P.slope) / Math.hypot(1, P.slope), -of));
  }
  if (cd < 0.012) r = smin(r, Math.max(r - F.collar.t, cd), F.band.k);
  return r;
}

/**
 * TEE_NECK (r3): a person's neckline, an ellipsoid cut out of the tee: its centre's height above the hip joint and its z, its
 * radii. June's a scoop: wide to the slope of her shoulders and down onto her chest, her skin under it (BUST). Felix's a crew
 * neck: a ring round the base of his neck, no wider than the neck plus a finger. (The toy's necklines were a sphere round a
 * neck that filled it: on the slender necks they stood off as a dark well round a peg)
 */
const TEE_NECK: Partial<Record<CharId, { y: number; z: number; r: V3 }>> = {
  june: { y: 0.33, z: 0.02, r: [0.07, 0.085, 0.075] },
  felix: { y: 0.322, z: -0.004, r: [0.07, 0.052, 0.058] },
};
/**
 * a person's neckline cut (TEE_NECK): negative inside what is cut out of the tee, about the distance to its edge; null
 * without one. The tee also stands TEE_NECK_GAP clear of the neck piece itself (sculpt-face.ts neckField, whatever its
 * shape): the neck's column runs straight down in front of the slope of the upper chest, and on a thicker foot (NECK_THICK)
 * it came out through Felix's crew neck just under the collar, a line of skin across the tee (01 at 16.7, 26.5-27.8). So a
 * crew neck's collar dips at the front to where the chest stands proud of the neck
 */
const TEE_NECK_GAP = 0.0028;
function teeCut(id: CharId, hy: number) {
  const TN = TEE_NECK[id];
  if (!TN) return null;
  const k = Math.min(TN.r[0], TN.r[1], TN.r[2]);
  const nf = neckField(id).eval;
  return (x: number, y: number, z: number) => Math.min((Math.hypot(x / TN.r[0], (y - hy - TN.y) / TN.r[1], (z - TN.z) / TN.r[2]) - 1) * k, nf(x, y, z) - TEE_NECK_GAP);
}
/**
 * BUST (r3): June's skin under her scoop neck: her torso `in` inside the tee's own surface (so it never shows through it),
 * from `bottom` above the hip joint up (k the cut's blend), weighted as the tee is (the cardigan's weights, UNDER). The neck
 * piece's column goes down into it between the shoulders' slopes (the root, below)
 */
const BUST = { in: 0.001, bottom: 0.2, k: 0.004, cell: 0.0028, aoReach: 0.004, aoStr: 0.5, root: { up: 0.016, in: 0.0003, k: 0.022, w: [-0.004, 0.012] as const, near: [0.016, 0.004] as const, normal: 0.008 }, felix: { r: 0.024, bottom: 0.245, in: 0.004, k: 0.014, near: [0.009, 0.003] as const }, under: { tee: 0.002, ring: 0.003 } };
/**
 * THE NECK'S ROOT (BUST.root): the neck piece's own column (sculpt-face.ts neckField, whatever its shape) `in` inside its
 * surface, up to `up` over the neck's joint, blended into the shoulders and the chest over `k`: a fillet the neck comes out
 * of at a glancing angle, where it stood in the chest as a peg in a socket. Its top is weighted to the neck's bone (from `w`
 * over the joint, within `near` of the column) and its occlusion opened there as the neck's own is, so it stays one skin
 * with the neck as the head tilts. Felix has the root alone (BUST.felix: within `r` of his neck, from `bottom` above the hip
 * joint, `in` under his tee's own surface, a tighter fillet `k`): the skin between his neck and his crew neck's collar (wider
 * or shallower, it came out through the tee under the collar as a brown oval, 01 at 84). It is the piece 'bust', drawn as a
 * second 'neck' mesh (character.ts): skin for the QA by that name, and no shadow map, as the neck (taking the head's shadow
 * where the neck above it takes none, the join showed as a ring across the throat under a high key)
 */
function bustPiece(id: CharId): Skinned {
  const d = DIMS[id];
  const J = bindJoints(id);
  const hy = hipHeight(d);
  const T = new Tagged(BODY_BB[0], BODY_BB[1], 0.03);
  const only = id === 'felix' ? BUST.felix : null;
  addTorso(T, d, J, -(only ? only.in : BUST.in));
  // (the column as the neck piece has it, up to `up` over the joint, then a round cap inside the neck: a flat cut there left
  // the fillet a ridge round the throat where the shoulders stand close under it)
  const nf = neckField(id).eval;
  const yt = J.neck[1] + BUST.root.up;
  const edge = (dz: number) => {
    let a = 0, b = 0.12;
    for (let i = 0; i < 30; i++) {
      const m = (a + b) / 2;
      if (nf(0, yt, -0.02 + dz * m) + BUST.root.in < 0) a = m;
      else b = m;
    }
    return -0.02 + dz * a;
  };
  const zf = edge(1), zb = edge(-1), zt = (zf + zb) / 2, rt = (zf - zb) / 2;
  T.add(sdf((x, y, z) => (y > yt ? Math.hypot(x, y - yt, z - zt) - rt : nf(x, y, z) + BUST.root.in), [[-0.1, J.neck[1] - 0.06, -0.12], [0.1, yt + rt + 0.004, 0.1]]), BI.neck, only ? only.k : BUST.root.k, 0);
  const e = T.eval;
  // (BUST.under: outside the neckline it keeps `tee` under the tee's own surface, and inside it `ring` in from the neckline's
  // edge, whatever the neck's foot and the fillet do: on a thicker neck (sculpt-face.ts NECK_THICK) the fillet came out
  // through Felix's tee under the collar, a brown line across the yellow, 01 at 16.7)
  const Tt = new Tagged(BODY_BB[0], BODY_BB[1], 0.03);
  addTorso(Tt, d, J, 0.0015);
  const tee = Tt.eval, cut = teeCut(id, hy);
  const f = sdf((x, y, z) => {
    let r = smax(e(x, y, z), hy + (only ? only.bottom : BUST.bottom) - y, BUST.k);
    if (only) r = smax(r, Math.hypot(x, z - zt) - rt - only.r, BUST.k);
    if (cut) r = smax(r, Math.min(tee(x, y, z) + BUST.under.tee, cut(x, y, z) + BUST.under.ring), 0.002);
    return r;
  }, BODY_BB);
  return { T, f, cell: BUST.cell, J, parts: [{ T, f }] };
}
/** the bust's mesh: weighted as the tee over it (the outer layer's weights, UNDER), its root on the neck's bone, the neck's mark */
function bustGeo(id: CharId) {
  const S = bustPiece(id);
  const O = outerPiece(id);
  if (O.parts) S.over = { body: O.parts[0].T, tube: O.parts[1].T };
  const g = meshSkinned(S, BUST.aoReach, BUST.aoStr);
  g.deleteAttribute('part');
  const J = bindJoints(id), R = BUST.root;
  const y0 = J.neck[1] - 0.03, y1 = J.head[1] - 0.004;
  const nf = neckField(id).eval;
  const P = g.getAttribute('position');
  const AO = g.getAttribute('ao') as THREE.BufferAttribute;
  const si = g.getAttribute('skinIndex').array as Uint16Array, sw = g.getAttribute('skinWeight').array as Float32Array;
  const oi = new Uint16Array(P.count * 4), ow = new Float32Array(P.count * 4);
  const acc = new Map<number, number>();
  for (let v = 0; v < P.count; v++) {
    const y = P.getY(v);
    const az = -0.022 + (0.004 * (y - y0)) / (y1 - y0);
    // (Felix's only within the collar's ring: under the collar the root stays the tee's)
    const near = id === 'felix' ? BUST.felix.near : R.near;
    const t = ss(J.neck[1] + R.w[0], J.neck[1] + R.w[1], y) * ss(near[0], near[1], nf(P.getX(v), y, P.getZ(v)));
    if (t <= 0) continue;
    oi[v * 4] = BI.neck;
    ow[v * 4] = 1;
    mixWeights(si, sw, oi, ow, v, t, acc);
    AO.setX(v, AO.getX(v) + (1 - AO.getX(v)) * t);
  }
  // (and its normals turn into the neck's own where it comes out of the neck, over R.normal of its height off the neck's
  // surface: under a high key the neck's upright side takes none of the lamp and the root's first tilt took a tenth of it, a
  // line of light across the throat where the two cross, 16 at 33.7, 19 at 51)
  const N = g.getAttribute('normal') as THREE.BufferAttribute;
  const h = 0.0005;
  for (let v = 0; v < P.count; v++) {
    const x = P.getX(v), y = P.getY(v), z = P.getZ(v);
    if (y < J.neck[1] - 0.04) continue;
    const d0 = nf(x, y, z);
    if (d0 > R.normal) continue;
    let gx = nf(x + h, y, z) - nf(x - h, y, z), gy = nf(x, y + h, z) - nf(x, y - h, z), gz = nf(x, y, z + h) - nf(x, y, z - h);
    const gl = Math.hypot(gx, gy, gz) || 1;
    gx /= gl; gy /= gl; gz /= gl;
    const tb = 1 - ss(0, R.normal, d0);
    const nx = N.getX(v) * (1 - tb) + gx * tb, ny = N.getY(v) * (1 - tb) + gy * tb, nz = N.getZ(v) * (1 - tb) + gz * tb;
    const nl = Math.hypot(nx, ny, nz) || 1;
    N.setXYZ(v, nx / nl, ny / nl, nz / nl);
  }
  // (the neck's mark, materials.ts NECK_ROUND: one skin with the neck's column)
  g.setAttribute('toyShade', new THREE.BufferAttribute(new Float32Array(P.count).fill(2), 1));
  return g;
}

function topPiece(id: CharId): Skinned {
  const d = DIMS[id];
  const J = bindJoints(id);
  const hy = hipHeight(d);
  const T = new Tagged(BODY_BB[0], BODY_BB[1], 0.02);
  // (Okafor's on the robe's belly: OK_FRONT)
  addTorso(T, id === 'okafor' ? { ...d, belly: d.belly * OK_FRONT.belly } : d, J, 0.0015);
  const cuffs: { end: V3; dir: V3 }[] = [];
  // (Felix's, June's and Okafor's sleeves as tubes of their own, as the sleeves over them: SLEEVE)
  const Ts = id !== 'ada' ? new Tagged(BODY_BB[0], BODY_BB[1], AO_FAR) : null;
  if (id === 'ada') for (const s of ['L', 'R'] as const) cuffs.push(addSleeve(T, J, s, d.upperR + 0.008, d.upperR + 0.004, d.wristR + 0.008, 0.97));
  else
    for (const s of ['L', 'R'] as const) {
      // (a person's: on the shoulder at the joint, SLEEVE_TOP)
      const rs = d.trap ? d.shoulderR + 0.003 : undefined;
      if (Ts) addStub(T, J, s, d.upperR + 0.006, d.upperR + 0.004, rs);
      addSleeve(Ts ?? T, J, s, d.upperR + 0.006, d.upperR + 0.004, d.upperR + 0.002, 0.12, 0, rs);
    }
  const neckY = hy + d.neck + 0.022;
  const neckR = d.neckR + (id === 'june' ? 0.012 : 0.006);
  const TN = teeCut(id, hy);
  const hollows = cuffs.map((c) => hollowAt(c.end, c.dir, d.wristR + 0.002));
  const vNeck = id === 'okafor';
  const band = vNeck ? cone([0, hy + d.neck - COLLAR_OK.down, -0.022], [0, hy + d.neck + COLLAR_OK.up, -0.021], d.neckR + COLLAR_OK.thick + 0.002, d.neckR + COLLAR_OK.thick) : null;
  const collar = band ? (x: number, y: number, z: number) => Math.max(band(x, y, z), -(Math.hypot(x, z + 0.022) - d.neckR - 0.0015)) : null;
  // (Okafor's drawn in above his belt as his robe is: okSides)
  const e = T.eval;
  const f = sdf((x, y, z) => {
    const q = id === 'okafor' ? okSides(hy, y) : 1;
    const dd = q > 1 ? e(x * q, y, z) / q : e(x, y, z);
    // (a person's neckline: TEE_NECK)
    const cut = TN ? TN(x, y, z) : Math.hypot(x * (TEE_NECK_X[id] ?? 1), (y - neckY) * 1.15, (z - 0.01) * 1.2) - neckR;
    let r = smax(dd, -cut, 0.008);
    // (the neckline's rolled rib: a tube round the edge, where the cut's surface meets the shirt's: TEE_RIB)
    const rib = TEE_RIB[id];
    if (rib && y > hy + d.chest) r = smin(r, Math.hypot(cut, dd) - rib.r, rib.k);
    if (vNeck) r = smax(r, -(Math.abs(x) - 0.004 - 0.12 * Math.max(0, y - (hy + d.chest + 0.05)) + (0.03 - z) * 10), 0.004);
    for (const h of hollows) r = smax(r, -h(x, y, z), 0.003);
    // (Okafor's pyjama collar: a band up round the base of his neck, so between the robe's lapels his neck goes into his
    // shirt instead of running bare down into his chest)
    if (collar) r = smin(r, collar(x, y, z), 0.006);
    // (Felix's tee in under the overshirt's fronts: TEE_TUCK, the opening as outerPiece cuts it)
    if (id === 'felix' && z > 0) {
      const openW = openAt(FRONTS.felix, hy, y);
      r += TEE_TUCK.in * ss(openW - TEE_TUCK.edge, openW - TEE_TUCK.edge + TEE_TUCK.feather, Math.abs(x)) * ss(0, 0.03, z);
    }
    // the hem, just below the waist
    return smax(r, hy - 0.035 - y, 0.006);
  }, BODY_BB);
  // (r3: a person's garments meshed finer, PERSON_CELL: their necklines, bands and collars are in every close)
  return Ts ? parted(T, f, Ts, Ts.eval, d.trap ? PERSON_CELL : 0.0032, J) : { T, f, cell: 0.0032 };
}

// ---------------------------------------------------------------- the outer layer
/**
 * FELIX_SHIRT (r3): his overshirt's details. `tail`: the shirt-tail hem's height from the hip joint in the middle and at the
 * sides. `pocket`: the patch pocket on his left: its middle's height above the hip joint, its half-width and half-height, its
 * gap from the placket, the hem across its top (half-height), how proud it stands (t, the step's blend k) and its corners'
 * radius. `yoke`: the seam across the back: its height above the hip
 * joint, its half-width and depth (m)
 */
/** FELIX_SLEEVE (r3): his overshirt's sleeve over the arm's own radius: below the shoulder, at the elbow, at the roll (m) */
/** NECK_WRAP (r3): the outer garments stand `gap` clear of the neck piece's own surface; Felix's collar stand wraps it, `t` thick */
const NECK_WRAP = { gap: 0.0028, t: 0.0042 };
const FELIX_SLEEVE = [0.017, 0.012, 0.008] as const;
const FELIX_SHIRT = { tail: [-0.056, -0.03] as const, pocket: { y: 0.152, w: 0.027, h: 0.031, gap: 0.006, hem: 0.0045, t: 0.0026, k: 0.0035, round: 0.006 }, yoke: { y: 0.222, w: 0.0028, depth: 0.0014 } };
function outerPiece(id: CharId): Skinned {
  const d = DIMS[id];
  const J = bindJoints(id);
  const hy = hipHeight(d);
  const T = new Tagged(BODY_BB[0], BODY_BB[1], 0.03);
  if (id === 'june') {
    // the oversized cardigan: the torso grown, down over the hips; wide sleeves past the wrists (sweater paws)
    addTorso(T, d, J, 0.017);
    for (const s of ['L', 'R'] as const) addLeg(T, J, s, d.thighR + 0.03, d.thighR + 0.02, d.thighR, 0.12, 0.05);
    // (the sleeves as tubes of their own, SLEEVE: her cardigan tore as Felix's overshirt did, her black top through the inside
    // of her sleeve as she carried the box out in 13 at 2.1-2.4 s, and at the crook of her arm at the box in 01 at 28.5-36.3 s)
    const Ts = new Tagged(BODY_BB[0], BODY_BB[1], AO_FAR);
    // (JUNE_CUFF: loose to `gather`, narrowing into a rib band that closes on the wrist)
    const cuffs: { end: V3; dir: V3; e1: V3; e2: V3; bore: SDF }[] = [];
    const rIn = HAND_WRIST.r * d.hand + JUNE_CUFF.gap, rOut = rIn + JUNE_CUFF.rib;
    for (const s of ['L', 'R'] as const) {
      // (on the shoulder at the joint, loose below it: SLEEVE_TOP, the cardigan's dropped shoulder)
      const rs = d.shoulderR + 0.017 + 0.002;
      addStub(T, J, s, d.upperR + 0.021, d.upperR + 0.016, rs);
      const c = addSleeve(Ts, J, s, d.upperR + 0.021, d.upperR + 0.016, d.wristR + JUNE_CUFF.loose, JUNE_CUFF.gather, 0, rs);
      const fore = s === 'L' ? BI.foreL : BI.foreR;
      const end = addv(c.el, subv(J[s === 'L' ? 'handL' : 'handR'], c.el), JUNE_CUFF.end);
      // (round-capped, the narrowing's cap reaches into the band's bore: carved out by `bore` below)
      Ts.add(cone(c.end, addv(end, c.dir, -JUNE_CUFF.len + JUNE_CUFF.rib / 2), d.wristR + JUNE_CUFF.loose, rOut + 0.001), fore, 0.02, 0);
      Ts.add(ringBand(end, c.dir, rIn, rOut, JUNE_CUFF.len), fore, 0.006, 0);
      const e1 = nrm([c.dir[1], -c.dir[0], 0]);
      const e2: V3 = [c.dir[1] * e1[2] - c.dir[2] * e1[1], c.dir[2] * e1[0] - c.dir[0] * e1[2], c.dir[0] * e1[1] - c.dir[1] * e1[0]];
      // (the bore a hair inside the band's own inner wall, so it never cuts the lip)
      cuffs.push({ end, dir: c.dir, e1, e2, bore: cappedAt(end, c.dir, rIn - 0.0003, JUNE_CUFF.len) });
    }
    const torsoE = T.eval;
    // (DRAPE: the back below the seat's widest point, its section there carried down)
    const torsoF = (x: number, y: number, z: number) => {
      const y0 = hy + DRAPE.top;
      if (y >= y0 || z >= DRAPE.back[0]) return torsoE(x, y, z);
      return torsoE(x, y + (y0 - y) * DRAPE.k * ss(DRAPE.back[0], DRAPE.back[1], z), z);
    };
    const hemY = hy - 0.075;
    // (r3: the fronts fall straight from beside the neck, a flat ribbed band along their edges and on round the neckline,
    // thicker there: the shawl collar's roll lying on the slope of the shoulders: FRONTS. The toy's was a round roll up a V)
    const F = FRONTS.june;
    const fr = frontsOf(F, d, hy);
    const neckF = neckField(id).eval;
    const body = sdf((x, y, z) => {
      let r = torsoF(x, y, z);
      r = withBands(F, fr, r, x, y, z, hemY, hy);
      // (and clear of the neck piece itself, NECK_WRAP.gap: its foot may stand behind the collar at the nape)
      r = smax(r, -Math.min(fr.O(x, y, z), neckF(x, y, z) - NECK_WRAP.gap), 0.007);
      return smax(r, hemY - y, 0.006);
    }, BODY_BB);
    const bodyAO = body;
    const tubeF = Ts.eval;
    // (the bunching over each cuff: JUNE_CUFF.folds soft rings round the forearm, a little askew)
    const foreLen = Math.hypot(...subv(J.handL, J.foreL));
    const bunch = (x: number, y: number, z: number) => {
      let out = 0;
      for (const c of cuffs) {
        const dx = x - c.end[0], dy = y - c.end[1], dz = z - c.end[2];
        const along = dx * c.dir[0] + dy * c.dir[1] + dz * c.dir[2];
        const u = 1 + along / foreLen;
        if (u < JUNE_CUFF.foldU[0] - 0.05 || u > JUNE_CUFF.foldU[1] + 0.05) continue;
        const a = dx * c.e1[0] + dy * c.e1[1] + dz * c.e1[2], b = dx * c.e2[0] + dy * c.e2[1] + dz * c.e2[2];
        if (Math.hypot(a, b) > 0.09) continue;
        const win = ss(JUNE_CUFF.foldU[0], JUNE_CUFF.foldU[0] + 0.12, u) * (1 - ss(JUNE_CUFF.foldU[1] - 0.08, JUNE_CUFF.foldU[1], u));
        const ph = ((u - JUNE_CUFF.foldU[0]) / (JUNE_CUFF.foldU[1] - JUNE_CUFF.foldU[0])) * JUNE_CUFF.folds * Math.PI * 2;
        out += JUNE_CUFF.fold * win * Math.cos(ph + 0.9 * Math.sin(Math.atan2(b, a)));
      }
      return out;
    };
    const sleeves = sdf((x, y, z) => {
      let r = tubeF(x, y, z) + bunch(x, y, z);
      for (const c of cuffs) r = smax(r, -c.bore(x, y, z), 0.002);
      return r;
    }, BODY_BB);
    const knit = (x: number, y: number, z: number): [number, number] => {
      // (the rib band: JUNE_CUFF.ribs ribs round it, its top under the sleeve's blouse)
      for (const c of cuffs) {
        const dx = x - c.end[0], dy = y - c.end[1], dz = z - c.end[2];
        const along = dx * c.dir[0] + dy * c.dir[1] + dz * c.dir[2];
        if (along < -JUNE_CUFF.len - 0.012 || along > 0.01) continue;
        const a = dx * c.e1[0] + dy * c.e1[1] + dz * c.e1[2], b = dx * c.e2[0] + dy * c.e2[1] + dz * c.e2[2];
        if (Math.hypot(a, b) > rOut + 0.012) continue;
        return [ss(-JUNE_CUFF.len - 0.006, -JUNE_CUFF.len + 0.004, along), (Math.atan2(b, a) / (Math.PI * 2)) * JUNE_CUFF.ribs];
      }
      // (the front band and the collar: ribs along them, FRONTS; the hem's rib as before)
      const band = z > 0 ? 1 - ss(F.band.w - 0.004, F.band.w + 0.002, fr.front(x, y, z)) : 0;
      const col = y > fr.y0 ? 1 - ss(F.collar.w - 0.004, F.collar.w + 0.002, fr.neck(x, y, z)) : 0;
      // (the ribs run along the band and on round the collar: their phase is the distance from the opening's edge there, the
      // front's edge in front and the neckline's own round the neck, eased from one to the other over the top of the shoulder
      // where the two agree. The opening's one distance has the neckline's foot in it, level across the front: its
      // contours closed into rings on the band beside the collarbone, a wood-grain eye in the 9:16 close, 01 at 59.4)
      const bc = Math.max(band, col);
      const wf = ss(0, 0.04, z);
      // (and none down the cut edge's own wall, inside the opening: one flat rib there)
      const edge = Math.max(0, (Math.abs(x) - openAt(F, hy, y)) * wf + fr.neckH(x, z) * (1 - wf));
      return [Math.max(1 - ss(hemY + 0.022, hemY + 0.034, y), bc), bc > 0.5 ? edge / 0.0062 : x / 0.0062];
    };
    return parted(T, body, Ts, sleeves, PERSON_CELL, J, { knit, bodyAO });
  }
  if (id === 'felix') {
    // an open overshirt over the T-shirt, sleeves rolled to the forearm, hem just below the waist
    addTorso(T, d, J, 0.012);
    for (const s of ['L', 'R'] as const) addLeg(T, J, s, d.thighR + 0.022, d.thighR + 0.015, d.thighR, 0.08, 0.05);
    // (the sleeves as tubes of their own: SLEEVE)
    const Ts = new Tagged(BODY_BB[0], BODY_BB[1], AO_FAR);
    const cuffs: { el: V3; end: V3; dir: V3 }[] = [];
    for (const s of ['L', 'R'] as const) {
      // (on the shoulder at the joint, loose below it: SLEEVE_TOP)
      const rs = d.shoulderR + 0.012 + 0.002;
      // (r3: a shirt's sleeve, FELIX_SLEEVE: a finger of ease round the arm; the toy's stood 2 cm off it all round)
      const [s0, s1, s2] = FELIX_SLEEVE;
      addStub(T, J, s, d.upperR + s0, d.upperR + s1, rs);
      cuffs.push(addSleeve(Ts, J, s, d.upperR + s0, d.upperR + s1, d.upperR + s2, FELIX_CUFF.end, 0, rs));
    }
    const torsoF = T.eval;
    // (r3: a shirt-tail hem, FELIX_SHIRT.tail: lower in the middle of the front and the back than at the sides)
    const hemAt = (x: number) => hy + FELIX_SHIRT.tail[0] + (FELIX_SHIRT.tail[1] - FELIX_SHIRT.tail[0]) * ss(0.045, 0.115, Math.abs(x));
    const F = FRONTS.felix;
    const fr = frontsOf(F, d, hy);
    // (the opening's radius: the bare forearm's where the sleeve ends, FORE, plus the gap)
    const cuffR = foreRadius(FELIX_CUFF.end) * d.upperR + FELIX_CUFF.gap;
    const rolls = cuffs.map((c) => {
      const m = M4().makeTranslation(...addv(c.end, c.dir, FELIX_CUFF.roll.at)).multiply(M4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...c.dir))));
      return xform(sdf((x, y, z) => Math.hypot(Math.hypot(x, z) - (cuffR + FELIX_CUFF.roll.r), y * 0.7) - FELIX_CUFF.roll.thick, [[-0.08, -0.03, -0.08], [0.08, 0.03, 0.08]]), m);
    });
    // (FELIX_CUFF: the opening hugs the forearm's belly, a shallow hollow behind the roll; down to the elbow, the hollow left
    // a dark ring round a forearm 6 mm inside it, "an oversized ring showing its dark interior", critic r2)
    // (flat-backed: a round-ended hollow ran on another radius past its depth, up to the elbow, where the sleeve is the upper
    // arm's as much as the forearm's, and its wall swung through the forearm as the elbow bent, a jagged edge in the cuff)
    // (the hollow is the bare forearm itself grown by the gap (FORE), from its depth inside the cuff on: a round one cut by
    // the forearm's belly, 1.5 cm inside it, in a stepped band seen past the lip, 01 93.3 portrait)
    const rw = HAND_WRIST.r * d.hand + FORE_WRIST;
    const hollows = cuffs.map((c, i) => {
      const s = i === 0 ? 'L' : 'R';
      const fore = profiled(c.el, J[s === 'L' ? 'handL' : 'handR'], FORE.u, [...FORE.r.map((k) => k * d.upperR), rw]);
      const a = addv(c.end, c.dir, -FELIX_CUFF.depth);
      return sdf((x, y, z) => Math.max(fore(x, y, z) - FELIX_CUFF.gap, -((x - a[0]) * c.dir[0] + (y - a[1]) * c.dir[1] + (z - a[2]) * c.dir[2])), fore.bb);
    });
    // (r3: a real shirt, FRONTS and FELIX_SHIRT: the fronts hang open with a placket along each edge; a collar lying on the
    // slope of the shoulders, its points on the chest, on a low stand up the neck; a patch pocket on his left with a hem
    // across its top; a yoke seam across the back. The toy's collar was a round tube up a V, its end on the pocket)
    const SH = FELIX_SHIRT;
    const py = hy + SH.pocket.y;
    const px = openAt(F, hy, py) + F.band.w + SH.pocket.gap + SH.pocket.w;
    // (a patch on the shirt's own surface, so it lies on the chest's curve: a box stood out of it at one side)
    const patch = (r: number, x: number, y: number, z: number) => {
      if (z < 0 || Math.abs(x - px) > SH.pocket.w + 0.01 || Math.abs(y - py) > SH.pocket.h + 0.01) return r;
      const qx = Math.abs(x - px) - SH.pocket.w + SH.pocket.round, qy = Math.abs(y - py) - SH.pocket.h + SH.pocket.round;
      const d2 = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - SH.pocket.round;
      r = smin(r, Math.max(r - SH.pocket.t, d2), SH.pocket.k);
      // (the hem across its top)
      return smin(r, Math.max(r - SH.pocket.t * 0.8, d2, py + SH.pocket.h - SH.pocket.hem * 2 - y), SH.pocket.k);
    };
    const standTop = hy + F.collar.stand;
    const neckF = neckField(id).eval;
    const body = sdf((x, y, z) => {
      let r = torsoF(x, y, z);
      // (the yoke: a shallow seam across the back and over the shoulders)
      if (z < 0.01) r += SH.yoke.depth * Math.exp(-(((y - hy - SH.yoke.y) / SH.yoke.w) ** 2)) * ss(0.01, -0.02, z);
      const hem = hemAt(x);
      r = withBands(F, fr, r, x, y, z, hem, hy);
      // (the stand: a low ring up the neck from the neckline's edge, behind the fronts' edges)
      const on = fr.neck(x, y, z);
      if (on < 0.02 && y > fr.y0) {
        const top = standTop - 0.02 * fr.az(x, z);
        r = smin(r, Math.max(Math.abs(on - F.collar.standT / 2) - F.collar.standT / 2, y - top, torsoF(x, y, z) - 0.045), 0.004);
      }
      // (and the stand wraps the neck piece itself, NECK_WRAP: a band `t` thick `gap` off the neck's own surface, up to the
      // stand's top, and the shirt cut `gap` clear of the neck: the neck's foot (sculpt-face.ts NECK_THICK) stands a few mm
      // behind the shirt's back at the nape, and came out through it as he looked over his shoulder, a skin-coloured hole
      // by the collar from behind, 06 at 2)
      const dn = neckF(x, y, z) - NECK_WRAP.gap;
      if (dn < NECK_WRAP.t + 0.01 && y > fr.y0 - 0.03) r = smin(r, Math.max(Math.abs(dn - NECK_WRAP.t / 2) - NECK_WRAP.t / 2, y - standTop + 0.02 * fr.az(x, z)), 0.004);
      r = smax(r, -Math.min(fr.O(x, y, z), dn), 0.004);
      r = patch(r, x, y, z);
      return smax(r, hem - y, 0.005);
    }, BODY_BB);
    const tubeF = Ts.eval;
    // (evaluated once now, so the rolls tagged onto it below weight it without joining its field twice)
    tubeF(0, 1, 0);
    // (the tube's round cap past the roll cut away, within FELIX_CUFF.cutR of the roll's middle: left on, it stood 3.4 cm out
    // past the roll as a dome round the forearm, the hollow cut through it at a glancing angle in a ragged edge: "a hole in a
    // balloon", ragged and fuzzy at the wrist, critic r8: 16 at 24 land, 01 at 82-84 port)
    // (each cap: the region cut away, negative inside: past the roll's middle and near it)
    const caps = cuffs.map((c) => {
      const o = addv(c.end, c.dir, FELIX_CUFF.roll.at);
      return (x: number, y: number, z: number) => Math.max(-((x - o[0]) * c.dir[0] + (y - o[1]) * c.dir[1] + (z - o[2]) * c.dir[2]), Math.hypot(x - o[0], y - o[1], z - o[2]) - FELIX_CUFF.cutR);
    });
    const sleeves = sdf((x, y, z) => {
      let r = tubeF(x, y, z);
      for (const cap of caps) r = smax(r, -cap(x, y, z), 0.003);
      for (const roll of rolls) r = smin(r, roll(x, y, z), 0.006);
      for (const h of hollows) r = smax(r, -h(x, y, z), 0.004);
      return r;
    }, BODY_BB);
    rolls.forEach((r, i) => tag(Ts, r, i === 0 ? BI.foreL : BI.foreR, 0.006));
    return parted(T, body, Ts, sleeves, PERSON_CELL, J, { cuff: FELIX_CUFF.rigid });
  }
  if (id === 'okafor') {
    // a thick terry bathrobe, wrapped and belted, to mid-calf; a shawl collar; wide sleeves with turned cuffs
    // (its sleeves are tubes of their own, as Felix's and June's (SLEEVE), and the skirt is narrower where his hands hang
    // (OK_HANDS))
    addTorso(T, { ...d, belly: d.belly * OK_FRONT.belly }, J, 0.02);
    for (const s of ['L', 'R'] as const) addLeg(T, J, s, d.thighR + 0.05, d.kneeR + 0.05 + OK_SKIRT.knee, d.kneeR + 0.05 + OK_SKIRT.hem, 0.5, 0.09);
    const Ts = new Tagged(BODY_BB[0], BODY_BB[1], AO_FAR);
    const cuffs: { end: V3; dir: V3 }[] = [];
    for (const s of ['L', 'R'] as const) {
      addStub(T, J, s, d.upperR + 0.024, d.upperR + 0.024);
      cuffs.push(addSleeve(Ts, J, s, d.upperR + 0.024, d.upperR + 0.024, d.wristR + 0.03, 0.96));
    }
    const torsoF = T.eval;
    const tubeF = Ts.eval;
    const squeeze = okSqueeze(J, d, hy);
    const folds = okFolds(J);
    const vTop = hy + d.shoulderY - 0.01;
    // (the wrap crosses over on his lower chest, OK_WRAP)
    const vBot = hy + OK_WRAP.cross;
    const openW = (y: number) => 0.06 * ss(vBot, vTop, y);
    const opening = (x: number, y: number, z: number) => Math.max(Math.abs(x) - openW(y), 0.02 - z, vBot - y);
    const shawl: SDF[] = [];
    for (const s of [1, -1]) {
      const ys = [0, 0.25, 0.5, 0.75, 1].map((u) => vBot + (vTop - vBot) * u);
      const p: V3[] = ys.map((y) => {
        const x = (openW(y) + 0.008) * s;
        return [x, y, frontZ(torsoF, x, y, 0.4, -0.1) - 0.003];
      });
      // (round the back of the neck outside its skin, as June's roll: its cap came out through the nape)
      p.push([0.064 * s, hy + d.neck, -0.02], [0.052 * s, hy + d.neck + 0.008, -0.066], [0, hy + d.neck + 0.012, -0.088]);
      shawl.push(chain(p, [0.008, 0.012, 0.015, 0.017, 0.019, 0.02, 0.02, 0.02], 0.008));
    }
    const hollows = cuffs.map((c) => hollowAt(c.end, c.dir, d.wristR + 0.016));
    const turned = cuffs.map((c) => cone(addv(c.end, c.dir, -0.03), c.end, d.wristR + 0.034, d.wristR + 0.036));
    const hemY = J.shinL[1] - 0.09;
    const body = sdf((x, y, z) => {
      const q = squeeze(x, y, z) * okSides(hy, y);
      let r = q > 1 ? torsoF(x * q, y, z) / q : torsoF(x, y, z);
      r = smax(r, -opening(x, y, z), 0.006);
      // (softly behind the neck, where it lies on the back: a crack under it opened onto the neck from a high camera)
      const ks = 0.008 + 0.014 * Math.max(0, Math.min(1, (-0.03 - z) / 0.04));
      for (const sh of shawl) r = smin(r, sh(x, y, z), ks);
      r += folds(x, y, z);
      // (drawn in round the waist where the belt ties it, gathered into it in shallow folds: OK_CINCH)
      const near = Math.exp(-(((y - hy - OK_CINCH.y) / OK_CINCH.w) ** 2));
      // (the gathers across the front only: pushed out at the sides they closed the gap under the sleeve the tie ends in)
      const gz = z - 0.02, gl = Math.hypot(x, gz) || 1;
      const gather = Math.exp(-(((y - hy - OK_CINCH.y) / OK_CINCH.gw) ** 2)) * ss(OK_CINCH.front[0], OK_CINCH.front[1], gz / gl);
      r += OK_CINCH.depth * near + OK_CINCH.ga * Math.cos(Math.atan2(x, gz) * OK_CINCH.gn) * gather;
      return smax(r, hemY - y, 0.008);
    }, BODY_BB);
    const sleeves = sdf((x, y, z) => {
      let r = tubeF(x, y, z);
      for (const tc of turned) r = smin(r, tc(x, y, z), 0.004);
      for (const h of hollows) r = smax(r, -h(x, y, z), 0.004);
      return r;
    }, BODY_BB);
    for (const sh of shawl) tag(T, sh, BI.chest, 0.008);
    turned.forEach((tc, i) => tag(Ts, tc, i === 0 ? BI.foreL : BI.foreR, 0.004));
    return parted(T, body, Ts, sleeves, 0.0034, J);
  }
  // Ada: a flared navy skirt from the waist to mid-thigh
  T.add(ellipsoid([0, hy + 0.012, -0.006], g3(d.pelvis, 0.012)), BI.hips, 0, 0);
  for (const s of ['L', 'R'] as const) addLeg(T, J, s, d.thighR + 0.026, d.thighR + 0.034, d.thighR + 0.034, 0.08, 0.06);
  const legsF = T.eval;
  const waistY = hy + 0.05;
  const f = sdf((x, y, z) => {
    let r = legsF(x, y, z);
    r = smax(r, y - waistY, 0.006);
    // pleats: shallow vertical ridges round the skirt
    r += 0.0022 * Math.cos(Math.atan2(x, z) * 16) * ss(waistY - 0.02, waistY - 0.08, y);
    // cut at mid-thigh (along the thighs, so the hem follows them when she sits)
    const kL = J.shinL, kR = J.shinR;
    const hipL = J.thighL;
    const along = (p: V3, a: V3, b: V3) => {
      const ab = subv(b, a);
      const l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
      return ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / l2;
    };
    const u = Math.max(along([x, y, z], hipL, kL), along([x, y, z], J.thighR, kR));
    return smax(r, (u - 0.72) * 0.1, 0.004);
  }, BODY_BB);
  return { T, f, cell: 0.0032 };
}

// ---------------------------------------------------------------- legs (trousers / pyjamas / leggings)
/** WAISTBAND (r3): June's trousers' and Felix's jeans' waistband: its height, how proud it stands, the step's blend (m) */
const WAISTBAND = { h: 0.022, t: 0.0045, k: 0.004 };
/**
 * WAIST_SINK (r3:cast, the director's ask): Felix's jeans' front sinks `in` under his tee from its hem up (topPiece: hy - 0.035;
 * eased from `from` to `to` about the hem, over the front half only, `z`): as he leaned, the jeans' front and its proud
 * waistband came through the tee at the belly, a navy knob on the mustard (08 at 2). Absent: none
 */
const WAIST_SINK: Partial<Record<CharId, { in: number; from: number; to: number; z: [number, number] }>> = { felix: { in: 0.013, from: -0.006, to: 0.012, z: [0.0, 0.04] } };
function legsPiece(id: CharId): Skinned {
  const d = DIMS[id];
  const J = bindJoints(id);
  const hy = hipHeight(d);
  // (its margin AO_FAR, as the sleeves': at 0.02 the occlusion bake's far taps read the field outside the shin's box as cloth,
  // a hard-edged, stair-stepped dark rectangle on June's shin as she sits and a patch at the other knee, 01 at 37.37, critic r14)
  const T = new Tagged(BODY_BB[0], BODY_BB[1], AO_FAR);
  const off = id === 'ada' ? 0.002 : id === 'okafor' ? 0.012 : 0.006;
  T.add(ellipsoid([0, hy + 0.012, -0.006], g3(d.pelvis, off)), BI.hips, 0, 0);
  T.add(ellipsoid([0, hy + d.spine * 0.6, -0.006], g3(d.waist, off * 0.6)), BI.spine, 0.05, 0);
  const ends: { end: V3; dir: V3 }[] = [];
  const hem = id === 'ada' ? d.ankleR + 0.003 : id === 'okafor' ? d.ankleR + 0.014 : d.ankleR + 0.008;
  for (const s of ['L', 'R'] as const) ends.push(addLeg(T, J, s, d.thighR + off, d.kneeR + off, hem, 0.94, 0.04));
  const legsF = T.eval;
  const hollows = ends.map((e) => hollowAt(e.end, e.dir, hem - 0.006, 0.03));
  // (r3: a person's trousers have a waistband, WAISTBAND: the top `h` of them stands `t` proud, so the tee goes into it at a
  // clean edge; the toy's top was a bare cut the tee's surface crossed in a ragged line)
  const wb = d.trap ? WAISTBAND : null;
  const topY = hy + d.spine * 0.75;
  const sink = WAIST_SINK[id], hemTee = hy - 0.035;
  const f = sdf((x, y, z) => {
    let r = legsF(x, y, z);
    for (const h of hollows) r = smax(r, -h(x, y, z), 0.003);
    if (wb && y > topY - wb.h - 0.01) r = smin(r, Math.max(r - wb.t, topY - wb.h - y), wb.k);
    if (sink) r += sink.in * ss(hemTee + sink.from, hemTee + sink.to, y) * ss(sink.z[0], sink.z[1], z);
    return smax(r, y - topY, 0.006);
  }, BODY_BB);
  return { T, f, cell: 0.0034 };
}

/**
 * FORE: Felix's bare forearm, one smooth profile along the bind forearm: its radius × upperR at each station `u` (0 the elbow
 * joint, 1 the wrist joint), a muscle belly below the elbow and a taper into a narrow wrist, eased between stations (Hermite,
 * flat at the ends). It ends in a ball at the wrist joint, the hand's own wrist ball (hands.ts HAND_WRIST, × the hand's scale)
 * and FORE_WRIST more: the two turn about the same point, so the hand meets the forearm the same in every pose (an untapered
 * cone that ran 4% past the wrist met the hand's stub end-on: a seam ring and "a paw on a stump", critic r2). It starts at the
 * elbow joint, a ball that stays put inside the sleeve however the elbow bends (from 0.2 down the forearm, its start showed in
 * the cuff as the elbow bent). (round cones joined end to end left a dark jagged crack at each join)
 */
const FORE = { u: [0, 0.28, 0.62, 1], r: [0.86, 0.97, 0.76] };
/** how much bigger the forearm's wrist ball is than the hand's (sculpt units): the hand comes out of it at a glancing angle, never z-fighting it */
const FORE_WRIST = 0.0003;
/** the bare forearm's radius over upperR at u down it (FORE's stations, linear between them: the cuff's opening) */
function foreRadius(u: number) {
  const U = FORE.u, Rr = FORE.r;
  for (let i = 0; i < Rr.length - 1; i++) if (u <= U[i + 1]) return Rr[i] + ((Rr[i + 1] - Rr[i]) * (u - U[i])) / (U[i + 1] - U[i]);
  return Rr[Rr.length - 1];
}

/** a round limb along a → b whose radius follows a profile (stations u ascending 0..1, radii), ball-ended: an SDF exact at the
 *  ends and close to exact along it while its slope stays gentle */
function profiled(a: V3, b: V3, us: number[], rs: number[]): SDF {
  const ab = subv(b, a);
  const L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
  const n = us.length;
  // Hermite tangents (Catmull-Rom), flat at the ends
  const m = us.map((u, i) => (i === 0 || i === n - 1 ? 0 : (rs[i + 1] - rs[i - 1]) / (us[i + 1] - us[i - 1])));
  const rad = (u: number) => {
    let i = 0;
    while (i < n - 2 && u > us[i + 1]) i++;
    const h = us[i + 1] - us[i], t = Math.max(0, Math.min(1, (u - us[i]) / h));
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * rs[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * rs[i + 1] + (t3 - t2) * h * m[i + 1];
  };
  const R = Math.max(...rs);
  return sdf(
    (x, y, z) => {
      const t = Math.max(0, Math.min(1, ((x - a[0]) * ab[0] + (y - a[1]) * ab[1] + (z - a[2]) * ab[2]) / L2));
      return Math.hypot(x - a[0] - ab[0] * t, y - a[1] - ab[1] * t, z - a[2] - ab[2] * t) - rad(t);
    },
    [
      [Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.min(a[2], b[2]) - R],
      [Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, Math.max(a[2], b[2]) + R],
    ],
  );
}

/** Felix's bare forearms below the rolled sleeves (FORE) */
function armsPiece(id: CharId): Skinned {
  const d = DIMS[id];
  const J = bindJoints(id);
  const T = new Tagged(BODY_BB[0], BODY_BB[1], AO_FAR);
  const rw = HAND_WRIST.r * d.hand + FORE_WRIST;
  for (const s of ['L', 'R'] as const) {
    const el = J[s === 'L' ? 'foreL' : 'foreR'];
    const wr = J[s === 'L' ? 'handL' : 'handR'];
    T.add(profiled(el, wr, FORE.u, [...FORE.r.map((k) => k * d.upperR), rw]), s === 'L' ? BI.foreL : BI.foreR, 0, 0);
  }
  return { T, f: T.eval, cell: 0.0024 };
}

/**
 * Okafor's BELT lies on his robe: a soft tie `gap` to `gap + th` out from the surface of the robe's body, `h` tall, its
 * edges rounded by `round`. At the sides it goes under his sleeves (tubes of their own, hanging over it), flat (`flat`
 * thick) and `sink` into the robe within `under` of where the forearm hangs standing (`elbow` to `wrist`, in the hips'
 * frame, measured over 10), from its full thickness `fade` further out: at full thickness, where the hanging sleeve presses
 * into the robe, the tie's edge came out through the sleeve as a nub, or crossed it at its end in a dark tick; lying flat
 * on the robe it flickered against it
 */
const BELT = { gap: 0.0015, th: 0.009, h: 0.02, round: 0.0045, flat: 0.0012, sink: 0.002, under: 0.064, fade: 0.025, elbow: [0.148, 0.1, -0.025] as V3, wrist: [0.144, -0.018, 0.03] as V3 };

/** buttons, the robe's belt, Ada's collar */
function trimPiece(id: CharId): Skinned {
  const d = DIMS[id];
  const J = bindJoints(id);
  const hy = hipHeight(d);
  const T = new Tagged(BODY_BB[0], BODY_BB[1], 0.01);
  if (id === 'june' || id === 'felix') {
    const outer = outerPiece(id).f;
    const ys = id === 'june' ? [hy + 0.04, hy + 0.1, hy + 0.16] : [hy + 0.02, hy + 0.08, hy + 0.14, hy + 0.2];
    for (const y of ys) {
      // on the wearer's right front edge (the open front's edge)
      // (on the band / the placket: FRONTS)
      const xEdge = -(openAt(FRONTS[id], hy, y) + FRONTS[id].band.w / 2);
      const z = frontZ(outer, xEdge, y, 0.4, -0.1);
      const b = id === 'june' ? sdf((x, yy, zz) => Math.hypot(x - xEdge, yy - y, (zz - z) * 1.8) - 0.0072, [[xEdge - 0.01, y - 0.01, z - 0.01], [xEdge + 0.01, y + 0.01, z + 0.01]]) : sdf((x, yy, zz) => Math.hypot(x - xEdge, yy - y, (zz - z) * 2.5) - 0.0045, [[xEdge - 0.008, y - 0.008, z - 0.008], [xEdge + 0.008, y + 0.008, z + 0.008]]);
      T.add(b, y > hy + d.spine + 0.04 ? BI.chest : BI.spine, 0, 0);
    }
  } else if (id === 'okafor') {
    // the belt round the waist, a knot at his left hip, two ends hanging
    // (it lies on the robe's body (BELT), under its sleeves: a fixed hoop stood off the robe at the sides with daylight
    // under it, 10's portrait singles)
    const O = outerPiece(id);
    const outer = O.parts ? O.parts[0].f : O.f;
    const by = hy + OK_CINCH.y;
    const hang = [1, -1].map((s) => cone([BELT.elbow[0] * s, hy + BELT.elbow[1], BELT.elbow[2]], [BELT.wrist[0] * s, hy + BELT.wrist[1], BELT.wrist[2]], 0, 0));
    const belt = sdf(
      (x, y, z) => {
        // (flat under the hanging sleeve)
        const k = 1 - ss(BELT.under, BELT.under + BELT.fade, hang[x >= 0 ? 0 : 1](x, y, z));
        const th = BELT.th + (BELT.flat - BELT.th) * k, gap = BELT.gap * (1 - k) - BELT.sink * k, round = Math.min(BELT.round, th / 2);
        const a = Math.abs(outer(x, y, z) - gap - th / 2) - th / 2 + round;
        const b = Math.abs(y - by) - BELT.h / 2 + round;
        return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - round;
      },
      [
        [-0.2, by - 0.02, -0.2],
        [0.2, by + 0.02, 0.24],
      ],
    );
    T.add(belt, BI.hips, 0, 0);
    const kz = frontZ(outer, 0.05, by, 0.4, -0.1);
    T.add(sphere([0.05, by, kz + 0.004], 0.014), BI.hips, 0.006, 0);
    T.add(chain([[0.048, by - 0.006, kz + 0.006], [0.056, by - 0.06, kz + 0.01], [0.06, by - 0.12, kz + 0.012]], [0.009, 0.008, 0.008], 0.004), BI.hips, 0.004, 0);
    T.add(chain([[0.054, by - 0.004, kz + 0.006], [0.074, by - 0.05, kz + 0.006], [0.084, by - 0.095, kz + 0.004]], [0.009, 0.008, 0.008], 0.004), BI.hips, 0.004, 0);
  } else {
    // Ada's white rounded collar
    const top = topPiece(id).f;
    for (const s of [1, -1]) {
      const c: V3 = [0.03 * s, hy + d.neck - 0.012, 0];
      c[2] = frontZ(top, c[0], c[1], 0.4, -0.1) + 0.001;
      T.add(sdf((x, y, z) => Math.max(Math.hypot((x - c[0]) / 1.2, y - c[1]) - 0.028, Math.abs(z - c[2]) - 0.003), [[c[0] - 0.04, c[1] - 0.04, c[2] - 0.01], [c[0] + 0.04, c[1] + 0.04, c[2] + 0.01]]), BI.chest, 0.004, 0);
    }
  }
  void J;
  return { T, f: T.eval, cell: id === 'okafor' ? 0.0026 : 0.0016 };
}

// ---------------------------------------------------------------- shoes (foot space: origin at the ankle, +Z to the toes)
function shoeField(id: CharId, part: 'upper' | 'sole'): Tagged {
  const d = DIMS[id];
  const a = d.ankle;
  const L = d.foot;
  const T = new Tagged([-0.08, -0.1, -0.08], [0.08, 0.06, 0.16], 0.01);
  if (id === 'okafor') {
    // felt slippers: low and soft, a rounded toe, a folded heel
    if (part === 'upper') T.add(chain([[0, -a * 0.55, -0.014], [0, -a * 0.68, 0.035], [0, -a * 0.74, L - 0.035]], [0.027, 0.03, 0.026], 0.012), 0, 0, 0);
    else T.add(box([0, -a + 0.006, L * 0.38 - 0.012], [0.03, 0.006, L * 0.52], 0.006), 0, 0, 0);
    return T;
  }
  const w = id === 'ada' ? 0.88 : 1;
  if (part === 'upper') {
    // a soft sneaker: a rounded upper and an ankle collar the trouser hem tucks over
    T.add(chain([[0, -a * 0.35, -0.014], [0, -a * 0.6, 0.032], [0, -a * 0.72, L - 0.034]], [0.029 * w, 0.031 * w, 0.026 * w], 0.012), 0, 0, 0);
    T.add(cone([0, -a * 0.2, -0.008], [0, 0.004, -0.004], 0.026 * w, 0.024 * w), 0, 0.01, 0);
  } else {
    T.add(box([0, -a + 0.0075, L * 0.38 - 0.012], [0.032 * w, 0.0075, L * 0.54], 0.007), 0, 0, 0);
  }
  return T;
}

// ---------------------------------------------------------------- extras (figure space, rigid on the chest)
function glassesField(id: CharId, part: 'frame' | 'lens'): Tagged {
  const d = DIMS[id];
  const hy = hipHeight(d);
  const T = new Tagged([-0.15, hy, -0.15], [0.15, hy + 0.45, 0.2], 0.01);
  const outer = outerPiece(id).f;
  const gy = hy + d.chest + 0.012;
  const z0 = frontZ(outer, 0, gy, 0.4, -0.1);
  // the glasses hang folded on the cord at the robe's V: two rounded lens rims side by side, tilted
  const m = M4().makeTranslation(0, gy, z0 + 0.012).multiply(M4().makeRotationX(-0.25));
  const rim = (cx: number) =>
    sdf((x, y, z) => {
      const q = Math.hypot(Math.max(Math.abs(x - cx) - 0.008, 0), Math.max(Math.abs(y) - 0.004, 0)) - 0.011;
      return part === 'frame' ? Math.hypot(Math.abs(q) - 0.0012 + 0.0012, Math.max(Math.abs(z) - 0.0015, 0)) - 0.0017 : Math.max(q, Math.abs(z) - 0.0008);
    }, [[cx - 0.03, -0.025, -0.01], [cx + 0.03, 0.025, 0.01]]);
  T.add(xform(rim(0.022), m), BI.chest, 0, 0);
  T.add(xform(rim(-0.022), m), BI.chest, 0.001, 0);
  if (part === 'frame') {
    T.add(xform(cone([-0.006, 0.006, 0], [0.006, 0.006, 0], 0.0018, 0.0018), m), BI.chest, 0.002, 0);
    // the cord: from each temple tip up round the back of the neck
    for (const s of [1, -1]) {
      const p0: V3 = [0.044 * s, gy + 0.008, z0 + 0.006];
      T.add(chain([p0, [0.07 * s, hy + d.chest + 0.07, frontZ(outer, 0.07 * s, hy + d.chest + 0.07, 0.4, -0.1) + 0.002], [0.062 * s, hy + d.neck - 0.002, -0.004], [0.03 * s, hy + d.neck + 0.002, -0.05], [0, hy + d.neck + 0.002, -0.058]], [0.0014, 0.0014, 0.0014, 0.0014, 0.0014], 0.001), BI.chest, 0.001, 0);
    }
  }
  return T;
}

function packField(id: CharId): Tagged {
  const d = DIMS[id];
  const J = bindJoints(id);
  const hy = hipHeight(d);
  const T = new Tagged([-0.2, hy - 0.05, -0.3], [0.2, hy + 0.4, 0.16], 0.01);
  const top = topPiece(id).f;
  const bz = -(d.chestR[2] + 0.052);
  const by = hy + d.chest - 0.02;
  // the pack: a soft rounded box, a front pocket, a top loop
  T.add(box([0, by, bz], [0.072, 0.088, 0.04], 0.032), BI.chest, 0, 0);
  T.add(box([0, by - 0.035, bz - 0.04], [0.054, 0.042, 0.016], 0.016), BI.chest, 0.008, 0);
  T.add(sdf((x, y, z) => Math.hypot(Math.hypot(x, y - (by + 0.092)) - 0.016, z - bz) - 0.004, [[-0.03, by + 0.06, bz - 0.01], [0.03, by + 0.12, bz + 0.01]]), BI.chest, 0.003, 0);
  // straps: from the pack's top, over each shoulder, down the front to under the arms
  for (const s of [1, -1]) {
    const pts: V3[] = [];
    const ys = [hy + d.shoulderY + 0.02, hy + d.shoulderY - 0.02, hy + d.chest, hy + d.chest - 0.06];
    pts.push([0.045 * s, by + 0.06, bz + 0.02], [0.06 * s, hy + d.shoulderY + 0.035, -0.02]);
    for (const y of ys.slice(1)) {
      const x = 0.062 * s + (y < hy + d.chest ? 0.012 * s : 0);
      pts.push([x, y, frontZ(top, x, y, 0.4, -0.1) + 0.004]);
    }
    T.add(chain(pts, pts.map(() => 0.007), 0.004), BI.chest, 0.004, 0);
  }
  void J;
  return T;
}

// (the hand: hands.ts, the five-finger hand, meshed by buildHand)

// ====================================================================== meshing
function toGeoData(g: THREE.BufferGeometry, ms: number): GeoData {
  const attrs: GeoData['attrs'] = {};
  for (const name of Object.keys(g.attributes)) {
    const a = g.getAttribute(name) as THREE.BufferAttribute;
    attrs[name] = { array: a.array as Float32Array | Uint16Array, itemSize: a.itemSize };
  }
  const idx = g.getIndex()!.array as Uint32Array | Uint16Array;
  return { attrs, index: idx, ms };
}

/**
 * SMALL HOLLOWS' OCCLUSION, by rays (the ear's bowl, the hand). bakeAO's five taps along the normal count a hollow's depth
 * again at every tap, so anything deeper than reach * 2.3 / strength (2.3 mm on the head) sits at its floor: the ear's 7 mm
 * bowl baked 0.25 all over, a flat dark disc in shadow (17 at 36 s, Felix's left ear), where the open sky over it is ~0.7.
 * HOLLOW_AO casts `rays` cosine-spread rays out to `far` and counts what each meets, nearer hits more; the occlusion is
 * 1 - str * (1 - seen), never under `floor`.
 */
const HOLLOW_AO = { rays: 24, far: 0.03, steps: 24, hit: 0.0003, start: 0.0008, soft: 1, str: 1, floor: 0.3 };
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
function hollowSeen(px: number, py: number, pz: number, nx: number, ny: number, nz: number, f: SDF, far = HOLLOW_AO.far, rays = HOLLOW_AO.rays) {
  const { steps, hit, start } = HOLLOW_AO;
  // a frame round the normal
  const ax = Math.abs(nx) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  let tx = ny * ax[2] - nz * ax[1], ty = nz * ax[0] - nx * ax[2], tz = nx * ax[1] - ny * ax[0];
  const tl = Math.hypot(tx, ty, tz) || 1;
  tx /= tl; ty /= tl; tz /= tl;
  const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
  let seen = 0;
  for (let i = 0; i < rays; i++) {
    // cosine-weighted (a disc's even spread lifted onto the hemisphere)
    const r = Math.sqrt((i + 0.5) / rays), a = i * GOLDEN;
    const u = r * Math.cos(a), v = r * Math.sin(a), w = Math.sqrt(Math.max(0, 1 - r * r));
    const dx = tx * u + bx * v + nx * w, dy = ty * u + by * v + ny * w, dz = tz * u + bz * v + nz * w;
    let t = start, met = far;
    for (let k = 0; k < steps && t < far; k++) {
      const d = f(px + dx * t, py + dy * t, pz + dz * t);
      if (d < hit) { met = t; break; }
      t += Math.max(d, 0.0006);
    }
    seen += met >= far ? 1 : (met / far) ** HOLLOW_AO.soft;
  }
  return seen / rays;
}
const hollowAO = (seen: number) => Math.max(HOLLOW_AO.floor, 1 - HOLLOW_AO.str * (1 - seen));

function meshRigid(T: Tagged | SDF, cell: number, aoReach: number, aoStr: number, aoField?: SDF, bb?: [V3, V3]) {
  const f = T instanceof Tagged ? T.eval : T;
  const box = bb ?? (T instanceof Tagged ? ([T.S.min, T.S.max] as [V3, V3]) : BIG);
  const g = meshSparse(f, box[0], box[1], cell);
  bakeAO(g, aoField ?? f, aoReach, aoStr, 0.25);
  return g;
}

/**
 * a parted garment's occlusion: each part darkened by the other parts (and `occ`) only where it lies outside them, and
 * along the arm only round its top, where the tube and the stub move as one (SLEEVE.end); further down, the arm and the
 * body's side beside it go their own ways (the arm hangs at the side or reaches out), so there each counts only itself and
 * `occ` (that contact baked in, the sleeve's back and the shirt's side under the arm showed dark smudges as the arm moved
 * away: 08 at 13.6 s)
 */
/**
 * UNDERARM_AO: below the shoulder by `top` (m, figure) the garment's body keeps its OWN occlusion, faded in over `fade` below it,
 * not the union's with the sleeves: the arm hanging in the bind pose baked a dark band down the body's side, and a raised arm
 * showed it as a dark mottled patch under the arm (critic r13, 14 at 0.95, June's kettle arm)
 */
const UNDERARM_AO = { top: 0.015, fade: 0.035 };
function bakePartAO(g: THREE.BufferGeometry, own: SDF, others: SDF, occ: SDF | undefined, reach: number, str: number, floor: number, J: ReturnType<typeof bindJoints>, body = false) {
  bakeAO(g, sdf((x, y, z) => Math.min(own(x, y, z), others(x, y, z), occ ? occ(x, y, z) : 1e9)), reach, str, floor);
  const A = (g.getAttribute('ao').array as Float32Array).slice();
  bakeAO(g, occ ? sdf((x, y, z) => Math.min(own(x, y, z), occ(x, y, z))) : own, reach, str, floor);
  const B = g.getAttribute('ao').array as Float32Array;
  const P = g.getAttribute('position');
  for (let v = 0; v < P.count; v++) {
    const p: V3 = [P.getX(v), P.getY(v), P.getZ(v)];
    const a = armU(p, J);
    const near = 1 - ss(SLEEVE.near * 0.8, SLEEVE.near, a.d);
    const down = ss(SLEEVE.end, SLEEVE.end + SLEEVE.own, a.u);
    // (round the top of the arm the union's, under the other part or not, as the one-piece garment was: a tube's back sunk in
    // the shirt's back in the bind pose, lit there as open cloth, showed lighter than the stub round it as the arm swung, 08
    // at 13.6 s; down the arm each part's own)
    let k = Math.max(near * (1 - down), ss(-0.006, -0.001, others(...p)) * (1 - near * down));
    // (the garment's body below the armpit: its own occlusion, UNDERARM_AO)
    if (body) k *= ss(J.upperL[1] - UNDERARM_AO.top - UNDERARM_AO.fade, J.upperL[1] - UNDERARM_AO.top, p[1]);
    B[v] += (A[v] - B[v]) * k;
  }
}

/** one geometry from several with the same attributes */
function mergeGeo(gs: THREE.BufferGeometry[]) {
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(gs[0].attributes)) {
    const a0 = gs[0].getAttribute(name) as THREE.BufferAttribute;
    const arr = new (a0.array.constructor as Float32ArrayConstructor)(gs.reduce((n, g) => n + g.getAttribute(name).array.length, 0));
    let o = 0;
    for (const g of gs) {
      arr.set(g.getAttribute(name).array as Float32Array, o);
      o += g.getAttribute(name).array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, a0.itemSize));
  }
  const idx = new Uint32Array(gs.reduce((n, g) => n + g.getIndex()!.count, 0));
  let o = 0;
  let base = 0;
  for (const g of gs) {
    const I = g.getIndex()!.array;
    for (let i = 0; i < I.length; i++) idx[o + i] = I[i] + base;
    o += I.length;
    base += g.getAttribute('position').count;
  }
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** bake with the vertices lifted UNDER.lift out along their normals, then put them back */
function underBake(g: THREE.BufferGeometry, bake: () => void) {
  const P = g.getAttribute('position') as THREE.BufferAttribute;
  const N = g.getAttribute('normal') as THREE.BufferAttribute;
  const keep = (P.array as Float32Array).slice();
  for (let v = 0; v < P.count; v++) P.setXYZ(v, P.getX(v) + N.getX(v) * UNDER.lift, P.getY(v) + N.getY(v) * UNDER.lift, P.getZ(v) + N.getZ(v) * UNDER.lift);
  bake();
  (P.array as Float32Array).set(keep);
}

function meshSkinned(S: Skinned, aoReach: number, aoStr: number, nBones = NBONES, soft = 0.014) {
  let g: THREE.BufferGeometry;
  const parts = S.parts;
  if (parts) {
    g = mergeGeo(
      parts.map((p, i) => {
        const gp = meshSparse(p.f, p.T.S.min, p.T.S.max, S.cell);
        const others = sdf((x, y, z) => {
          let d = 1e9;
          for (let j = 0; j < parts.length; j++) if (j !== i) d = Math.min(d, parts[j].f(x, y, z));
          return d;
        });
        bakePartAO(gp, p.ao ?? p.f, others, S.occ, aoReach, aoStr, 0.3, S.J!, i === 0);
        // (the tube and the stub over it weighted alike round the top of the upper arm: bakeSkinArm)
        const weigh = (body: Tagged, tube: Tagged) => (p.top ? bakeSkinArm(gp, body, tube, p.top.J, nBones, soft, p.top.cuff) : bakeSkin(gp, body, nBones, soft));
        // (an under-layer: the layer over it's weights everywhere, sampled UNDER.lift out along its normals)
        if (S.over) underBake(gp, () => weigh(S.over!.body, S.over!.tube));
        else weigh(p.top?.T ?? p.T, p.T);
        // (the body's panels that follow through, follow.ts CLOTH: the sleeves keep their own)
        if (S.cloth && i === 0) clothWeights(gp, S.cloth);
        // (which part each vertex is, for the QA's ID pass: 0 the body, 1 the sleeves; a tube showing through its own stub)
        gp.setAttribute('part', new THREE.BufferAttribute(new Float32Array(gp.getAttribute('position').count).fill(i), 1));
        return gp;
      }),
    );
  } else {
    g = meshSparse(S.f, S.T.S.min, S.T.S.max, S.cell);
    bakeAO(g, S.ao ?? (S.occ ? sdf((x, y, z) => Math.min(S.f(x, y, z), S.occ!(x, y, z))) : S.f), aoReach, aoStr, 0.3);
    bakeSkin(g, S.T, nBones, soft);
    if (S.cloth) clothWeights(g, S.cloth);
  }
  if (S.knit) {
    const P = g.getAttribute('position');
    const K = new Float32Array(P.count * 2);
    for (let i = 0; i < P.count; i++) {
      const [m, ph] = S.knit(P.getX(i), P.getY(i), P.getZ(i));
      K[i * 2] = m;
      K[i * 2 + 1] = ph;
    }
    g.setAttribute('knit', new THREE.BufferAttribute(K, 2));
  }
  return g;
}

// (the face's pieces are sculpt-face.ts FACE_PIECES)
// (the hair: the cap and the strands where a character has a groom (hair-groom.ts GROOMS) and STRANDS_ON, else the sculpted shell)
const facePieces = (id: CharId) => [...FACE_PIECES, ...(STRANDS_ON && GROOMS[id] ? ['cap', 'strands'] : ['hair'])];
export const PIECES: Record<CharId, string[]> = {
  // (r3: her cardigan has no buttons, as the reference's: no 'trim'; 'bust' is the skin at the neck's root, BUST)
  june: [...facePieces('june'), 'top', 'outer', 'bust', 'legs', 'shoe', 'sole'],
  felix: [...facePieces('felix'), 'top', 'outer', 'arms', 'bust', 'legs', 'trim', 'shoe', 'sole'],
  okafor: [...facePieces('okafor'), 'top', 'outer', 'legs', 'trim', 'shoe', 'sole', 'glasses', 'lens'],
  ada: [...facePieces('ada'), 'top', 'outer', 'legs', 'trim', 'shoe', 'sole', 'pack', 'bands'],
};
/** each character's own hand (hands.ts HAND_STYLE: one skeleton, each character's surface) and its nail plates (hands.ts NAILS) */
export const HAND_PIECE = 'hand';
export const NAIL_PIECE = 'nails';

/** what the face's sculpts (sculpt-face.ts) borrow from here */
const FACE_CTX: FaceCtx = {
  meshRigid,
  hair: (id) => HAIR[id]().eval,
  hollow: (px, py, pz, nx, ny, nz, f) => hollowAO(hollowSeen(px, py, pz, nx, ny, nz, f)),
};

/** build one piece (in a worker) */
export function buildPiece(id: CharId, piece: string): GeoData {
  const t0 = performance.now();
  // (the face's pieces: sculpt-face.ts)
  const fg = facePiece(id, piece, FACE_CTX);
  if (fg) return toGeoData(fg, performance.now() - t0);
  let g: THREE.BufferGeometry;
  switch (piece) {
    case 'hair': {
      const T = HAIR[id]();
      const hb = headExact(id);
      const hf = T.eval;
      g = meshRigid(T, 0.002, 0.004, 0.6, sdf((x, y, z) => Math.min(hf(x, y, z), hb(x, y, z))), [T.S.min, T.S.max]);
      // (the locks that follow through, follow.ts LOCKS: weighted by their primitives, bone 0 the head)
      const locks = LOCKS[id];
      if (locks) {
        bakeSkin(g, T, locks.length + 1, HAIR_SKIN.soft);
        locks.forEach((L, i) => L.shift && massWeights(g, hb, i + 1, L.shift));
      }
      break;
    }
    case 'cap': {
      // (the dark cap under the strands: weighted to the lock bones by its primitives, as the shell is)
      const T = hairCap(id);
      const hb = headExact(id);
      const hf = T.eval;
      g = meshRigid(T, 0.002, 0.004, 0.6, sdf((x, y, z) => Math.min(hf(x, y, z), hb(x, y, z))), [T.S.min, T.S.max]);
      const locks = LOCKS[id];
      if (locks) bakeSkin(g, T, locks.length + 1, HAIR_SKIN.soft);
      break;
    }
    case 'strands':
      g = buildStrands(GROOMS[id]!());
      break;
    case 'bands':
      g = meshRigid(adaBands(), 0.0012, 0.002, 0.3);
      break;
    case 'top': {
      const S = topPiece(id);
      const O = outerPiece(id);
      S.occ = O.f;
      // (its sleeves and shoulders bend as the layer over them does: UNDER)
      if (S.parts && O.parts) S.over = { body: O.parts[0].T, tube: O.parts[1].T };
      S.cloth = clothOf(id, 'top');
      g = meshSkinned(S, 0.006, 0.8);
      break;
    }
    case 'outer': {
      const S = outerPiece(id);
      S.cloth = clothOf(id, 'outer');
      g = meshSkinned(S, 0.006, 0.5);
      break;
    }
    case 'legs': {
      const S = legsPiece(id);
      const outer = outerPiece(id).f;
      const self = S.f;
      S.ao = sdf((x, y, z) => Math.min(self(x, y, z), outer(x, y, z)));
      g = meshSkinned(S, 0.006, 0.6);
      break;
    }
    case 'arms':
      g = meshSkinned(armsPiece(id), 0.005, 0.4);
      break;
    case 'bust':
      // (June's skin under her scoop neck and the neck's root, Felix's neck's root: BUST)
      g = bustGeo(id);
      break;
    case 'trim':
      g = meshSkinned(trimPiece(id), 0.003, 0.4);
      break;
    case 'shoe':
      g = meshRigid(shoeField(id, 'upper'), 0.0022, 0.004, 0.5);
      break;
    case 'sole':
      g = meshRigid(shoeField(id, 'sole'), 0.002, 0.003, 0.3);
      break;
    case 'glasses':
      g = meshRigid(glassesField(id, 'frame'), 0.0007, 0.001, 0.2);
      break;
    case 'lens':
      g = meshRigid(glassesField(id, 'lens'), 0.0008, 0.001, 0.1);
      break;
    case 'pack':
      g = meshRigid(packField(id), 0.0026, 0.006, 0.5);
      break;
    case 'hand':
      g = buildHand(id);
      break;
    case 'nails':
      g = buildNails(id);
      break;
    default:
      throw new Error(`unknown piece ${piece}`);
  }
  return toGeoData(g, performance.now() - t0);
}

/** (look-dev tests) the raw fields */
export const _fields = { headExact, headSculpt, HAIR, topPiece, outerPiece, legsPiece };
