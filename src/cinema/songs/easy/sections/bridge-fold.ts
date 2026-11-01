import * as THREE from 'three';
import { BOOK, type LeafPose } from '../../../heroes/popup.ts';
import { clamp01, smooth } from '../../../kit/anim.ts';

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
 * While a leaf turns, its pieces also stay inside the leaf's outline as the
 * camera sees it (viewBeta): as the page lifts they fold down onto it, and
 * they lie flat by the moment the page turns edge-on to the lens, so nothing
 * on its front shows past its free edge once its back is to the camera (turn
 * 2 at 153.0: two mountain peaks stood above the lifting leaf's edge).
 *
 * Tweak here:
 * - FOLD_CLEAR: the gap kept between a piece's top edge and the facing page.
 * - VIEW_CLEAR: how far inside the lifting leaf's outline a piece's top edge stays.
 */

/** gap (world units, the page is 2.6 deep) kept between a folding piece's top edge and the facing page */
export const FOLD_CLEAR = 0.05;
/** world units: a lifting leaf's pieces keep their top edge this far inside the leaf's outline as the camera sees it */
export const VIEW_CLEAR = 0.03;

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

const vC = new THREE.Vector3();
const vE = new THREE.Vector3();
const vH = new THREE.Vector3();
const vn = new THREE.Vector3();
const vX = new THREE.Vector3(1, 0, 0);
/** is the piece's top edge (hinge (x, s), height h, phi) inside the lifting leaf's outline seen from cam, by VIEW_CLEAR? */
function inView(ground: LeafPose, cam: THREE.Vector3, x: number, s: number, h: number, phi: number) {
  // the plane through the camera and the leaf's free edge (a line along x): the leaf's outline ends there
  ground.frame(x, BOOK.D, vE);
  ground.frame(x, 0, vH);
  vC.copy(vE).sub(cam);
  vn.copy(vX).cross(vC).normalize();
  const m = Math.sign(vn.dot(vH.sub(cam))) || 1;
  ground.frame(x, s, P, T, N);
  tip.copy(P).addScaledVector(T, -Math.cos(phi) * h).addScaledVector(N, Math.sin(phi) * h);
  return m * vn.dot(tip.sub(cam)) >= VIEW_CLEAR;
}

/**
 * The least phi (at least phiTry) that keeps a piece on a lifting leaf inside the leaf's outline from the camera,
 * at both ends and the middle of its hinge. Lying flat (PI) is always inside: every piece is shorter than its page.
 */
export function viewPhi(ground: LeafPose, cam: THREE.Vector3, p: FoldPiece, phiTry: number) {
  const ok = (phi: number) => [p.xc - p.w / 2, p.xc, p.xc + p.w / 2].every((x) => inView(ground, cam, x, p.s, p.h, phi));
  if (ok(phiTry)) return phiTry;
  let lo = phiTry;
  let hi = Math.PI;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** a leaf is turning (lifted off the near side, not yet on the far stack): its pieces keep inside its outline */
export const lifting = (ground: LeafPose) => ground.a0 > 0.01 && ground.a0 < BOOK.BETA - 0.01;

/**
 * The most a lifting leaf's pieces stand (beta, PI/2 upright): they fold down steadily as the leaf lifts and lie flat
 * when it turns edge-on to the camera (its angle reaches the camera's angle seen from the spine), so a tall piece
 * never has to drop in the last few frames before the edge (turn 3's city did, 160.8-160.9).
 */
export function liftCap(ground: LeafPose, cam: THREE.Vector3) {
  const aEdge = Math.atan2(cam.y - ground.hinge.y, cam.z - ground.hinge.z);
  if (aEdge <= 0.01) return 0;
  return (Math.PI / 2) * (1 - smooth(clamp01(ground.a0 / aEdge)));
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
 * (with cam, while its leaf turns) kept inside the leaf's outline from the
 * camera, and never steeper than an overlapping piece behind it.
 */
export function foldLeans(ground: LeafPose, face: LeafPose | undefined, pieces: FoldPiece[], want: number[], cam?: THREE.Vector3): number[] {
  const beta = want.map((b) => Math.min(b, Math.PI / 2 + 0.2));
  if (face)
    pieces.forEach((p, i) => {
      const lo = minPhi(ground, face, p.xc, p.s, p.w, p.h, Math.PI - beta[i]);
      beta[i] = Math.max(0, Math.min(beta[i], Math.PI - lo));
    });
  if (cam && lifting(ground)) {
    const cap = liftCap(ground, cam);
    pieces.forEach((p, i) => {
      beta[i] = Math.min(beta[i], cap);
      beta[i] = Math.max(0, Math.min(beta[i], Math.PI - viewPhi(ground, cam, p, Math.PI - beta[i])));
    });
  }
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

/** a lying piece rests on its page's printed face: the hinge line sits inside the board (half its thickness, plus air) */
export const REST = BOOK.TH / 2 + 0.003;
/**
 * The lift (along the page normal) for a piece at lean beta: 0.002 standing (the hinge hidden in the page), rising
 * to rest on the face as it lies down, plus the dip of a straight card under a page that curls toward its face mid-turn.
 */
export function restLift(ground: LeafPose, beta: number, h: number) {
  const flat = 1 - smooth(clamp01(beta / 0.35));
  const k = Math.max(0, ground.k0) + Math.abs(ground.k1) * 0.5;
  return 0.002 + flat * (REST + 0.5 * k * h * h);
}

/** the most a lifting leaf's instanced group (trees, barley...) may stand (0 flat .. 1 upright), from its envelope piece */
export function viewUp(ground: LeafPose, cam: THREE.Vector3 | undefined, env: FoldPiece) {
  if (!cam || !lifting(ground)) return 1;
  const cap = liftCap(ground, cam);
  return Math.max(0, Math.min(cap, Math.PI - viewPhi(ground, cam, env, Math.PI - cap)) / (Math.PI / 2));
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
