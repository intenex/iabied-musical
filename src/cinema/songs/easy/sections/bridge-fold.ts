import * as THREE from 'three';
import { BOOK, type LeafPose } from '../../../heroes/popup.ts';

/**
 * How the pop-ups fold when a page turns, the way a real pop-up book works.
 *
 * Every standing piece is hinged on its own page (the "ground" leaf). When the
 * page swings up toward the page facing it (or the facing page swings down
 * onto it), the piece folds FORWARD, away from the spine, and lies flat on its
 * page before the two pages meet; when a spread opens it rises back up as the
 * facing page lifts off it. A piece folds at least as far as the facing page
 * forces it (its top edge always keeps FOLD_CLEAR inside the facing page), and
 * a piece never stands steeper than the pieces behind it, so the layers stay
 * parallel and never cut through each other.
 *
 * Angles: phi as in Card.onPage: 0 = lying toward the spine, PI/2 = upright,
 * PI = lying forward. "beta" below is the lean above the page on the forward
 * side (PI - phi): 0 = flat, PI/2 = upright.
 *
 * Tweak here:
 * - FOLD_CLEAR: the gap kept between a piece's top edge and the facing page.
 */

/** gap (world units, the page is 2.6 deep) kept between a folding piece's top edge and the facing page */
export const FOLD_CLEAR = 0.05;

const P = new THREE.Vector3();
const T = new THREE.Vector3();
const N = new THREE.Vector3();
const Pf = new THREE.Vector3();
const Tf = new THREE.Vector3();
const Nf = new THREE.Vector3();
const G = new THREE.Vector3();
const tip = new THREE.Vector3();

/** the least phi (most upright allowed is PI - this) that keeps a piece's top edge clear of the facing page, at one point of the hinge */
function minPhiAt(ground: LeafPose, face: LeafPose, x: number, s: number, h: number, phiTry: number): number {
  ground.frame(x, s, P, T, N);
  let sf = Math.hypot(P.y - ground.hinge.y, P.z - ground.hinge.z);
  let out = -Infinity;
  // twice: sample the facing page where the top edge is (it may be bent mid-turn)
  for (let pass = 0; pass < 2; pass++) {
    face.frame(x, Math.min(Math.max(sf, 0.05), BOOK.D), Pf, Tf, Nf);
    // the facing page's printed side (its back) looks into the spread
    G.copy(Nf).negate();
    const d0 = P.clone().sub(Pf).dot(G);
    const A = -T.dot(G);
    const Bc = N.dot(G);
    const R = Math.hypot(A, Bc) || 1;
    const c = (FOLD_CLEAR - d0) / (h * R);
    if (c <= -1) out = -Infinity;
    else if (c >= 1) out = Math.PI;
    else {
      let psi = Math.atan2(Bc, A);
      if (psi < 0) psi += Math.PI * 2;
      out = psi - Math.acos(c);
    }
    const phi = Math.max(phiTry, out);
    tip.copy(P).addScaledVector(T, -Math.cos(phi) * h).addScaledVector(N, Math.sin(phi) * h);
    sf = Math.hypot(tip.y - ground.hinge.y, tip.z - ground.hinge.z);
  }
  return out;
}

/** the least phi for a piece of width w centred at xc (checked at both ends and the middle, the page twists mid-turn) */
export function minPhi(ground: LeafPose, face: LeafPose, xc: number, s: number, w: number, h: number, phiTry: number) {
  let m = -Infinity;
  for (const x of [xc - w / 2, xc, xc + w / 2]) m = Math.max(m, minPhiAt(ground, face, x, s, h, phiTry));
  return m;
}

export interface FoldPiece {
  xc: number;
  s: number;
  w: number;
  h: number;
}

/**
 * The forward leans (beta) for a spread's pieces: each piece's designed lean
 * (its rise, PI/2 upright), lowered so its top edge clears the facing page,
 * and never steeper than an overlapping piece behind it.
 */
export function foldLeans(ground: LeafPose, face: LeafPose | undefined, pieces: FoldPiece[], want: number[]): number[] {
  const beta = want.map((b) => Math.min(b, Math.PI / 2 + 0.2));
  if (face)
    pieces.forEach((p, i) => {
      const lo = minPhi(ground, face, p.xc, p.s, p.w, p.h, Math.PI - beta[i]);
      beta[i] = Math.max(0, Math.min(beta[i], Math.PI - lo));
    });
  const order = pieces.map((_, i) => i).sort((a, b) => pieces[a].s - pieces[b].s);
  for (let k = 0; k < order.length; k++) {
    const i = order[k];
    for (let j = 0; j < k; j++) {
      const b = order[j];
      if (pieces[b].s < pieces[i].s && Math.abs(pieces[b].xc - pieces[i].xc) < (pieces[b].w + pieces[i].w) / 2) beta[i] = Math.min(beta[i], beta[b]);
    }
  }
  return beta;
}

/**
 * uOpen for a shader-folded group (trees, ferns, barley, boxes): f is how
 * upright the group stands (1 upright, 0 flat); below 1 it leans forward,
 * like the cards (the shader's phi = PI/2 * uOpen once a piece has risen).
 */
export function forwardOpen(f: number, tl = 1) {
  return tl * (2 - Math.max(0, Math.min(1, f)));
}

const bowBase = new WeakMap<object, number>();
/**
 * A card's bow (its curve across, set in the section's constructor) fades as
 * it folds: a piece lying forward would otherwise bulge down through its own page.
 */
export function foldBow(u: { uBow: { value: number } }, beta: number) {
  if (!bowBase.has(u)) bowBase.set(u, u.uBow.value);
  u.uBow.value = bowBase.get(u)! * Math.max(0, Math.sin(beta));
}
