import * as THREE from 'three';
import { BOOK, Card, InstCards, type AnimU, type InstCardDef, type Leaf, type LeafPose, type PopupU } from '../../../heroes/popup.ts';
import { clamp01, hash, seg } from '../../../kit/anim.ts';
import { fernAtlas, mountainsArt, treeAtlas } from './bridge-art.ts';
import { lockKick, rise, type PieceDef } from './bridge-shore.ts';
import type { BT } from './bridge-time.ts';
import { foldLeans, forwardOpen, foldBow, viewUp, restLift, type FoldPiece } from './bridge-fold.ts';

/**
 * PAGE 2 · 470,000,000 YEARS AGO · "the stone turned to forest".
 * A bare grey continent: peaks, crags, outcrops, cracked rock. On "forest"
 * a wave of green runs across the land from left to right: moss first (the
 * ink of the page itself turns green behind the front), then ferns pop up,
 * then the first forests (archaeopteris, tree ferns, lycopsid poles). On
 * "never the same" the forest thickens.
 */

/** the trees' envelope (the furthest row from the spine, the tallest tree) for the turning leaf's outline */
const TREES_ENV: FoldPiece = { xc: 0, s: 1.86, w: 3.9, h: 0.44 };

export const ROCK = new THREE.Color(0.42, 0.42, 0.41);
export const MOSS = new THREE.Color(0.24, 0.44, 0.16);

export class Forest {
  readonly group = new THREE.Group();
  pieces: PieceDef[] = [];
  trees: InstCards;
  ferns: InstCards;
  /** green wave: world x of the front over time */
  x0 = -2.7;
  x1 = 2.7;
  tA: number;
  tB: number;
  constructor(readonly U: PopupU, readonly T: BT) {
    // the wave of green starts on "forest" and crosses the land in ~1.4 s
    this.tA = T.forest - 0.06;
    this.tB = T.forest + 1.35;
    const m1 = mountainsArt(4.1, 1.15, 3, [
      { x: 0.5, hh: 0.62, s: 1.4 },
      { x: 1.3, hh: 1.05, s: 1.15 },
      { x: 2.15, hh: 0.8, s: 1.3 },
      { x: 2.9, hh: 1.1, s: 1.05 },
      { x: 3.65, hh: 0.7, s: 1.5 },
    ], 0.52);
    const m2 = mountainsArt(3.9, 0.62, 7, [
      { x: 0.6, hh: 0.42, s: 0.9 },
      { x: 1.6, hh: 0.56, s: 0.8 },
      { x: 2.5, hh: 0.4, s: 1.0 },
      { x: 3.3, hh: 0.52, s: 0.85 },
    ], 0.9);
    const m3 = mountainsArt(1.6, 0.4, 11, [
      { x: 0.4, hh: 0.3, s: 1.2 },
      { x: 1.0, hh: 0.38, s: 1.0 },
    ], 1.0);
    const m4 = mountainsArt(1.5, 0.36, 13, [
      { x: 0.5, hh: 0.34, s: 1.1 },
      { x: 1.1, hh: 0.24, s: 1.3 },
    ], 1.0);
    this.pieces = [
      { tex: m1, w: 4.1, h: 1.15, xc: 0, s: 0.24, d0: 0.0 },
      { tex: m2, w: 3.9, h: 0.62, xc: 0.05, s: 0.72, d0: 0.08 },
      { tex: m3, w: 1.6, h: 0.4, xc: -1.15, s: 1.2, d0: 0.16 },
      { tex: m4, w: 1.5, h: 0.36, xc: 1.2, s: 1.46, d0: 0.22 },
    ];
    for (const p of this.pieces) {
      p.card = new Card(U, { w: p.w, h: p.h, ink: p.tex.ink, wash: p.tex.wash, phase: p.tex.phase, freq: 86, trans: 0.32, seg: [16, 6], back: 'print' });
      p.card.u.uBow.value = 0.5;
      this.mossify(p.card.au);
      this.group.add(p.card.mesh);
    }
    // the first forests: a wave of pop-up trees, then a second wave that thickens them
    const ta = treeAtlas();
    const defs: InstCardDef[] = [];
    const frontT = (x: number) => this.tA + 0.18 + ((x - this.x0) / (this.x1 - this.x0)) * (this.tB - this.tA);
    const occupied = (x: number, s: number) =>
      this.pieces.some((p) => Math.abs(s - p.s) < 0.05 && Math.abs(x - p.xc) < p.w / 2);
    let k = 0;
    for (let i = 0; i < 520 && defs.length < 230; i++) {
      const x = -1.95 + hash(i * 1.73 + 4) * 3.9;
      const s = 0.36 + Math.pow(hash(i * 2.31 + 9), 0.8) * 1.5;
      if (occupied(x, s)) continue;
      const second = k % 3 === 2;
      const hgt = (0.2 + 0.24 * hash(i * 5.1)) * (s < 0.8 ? 0.85 : 1);
      defs.push({
        x,
        s,
        w: hgt * (0.45 + 0.1 * hash(i * 7.7)),
        h: hgt,
        yaw: (hash(i * 3.9) - 0.5) * 0.5,
        cell: Math.floor(hash(i * 11.3) * 8),
        t0: second ? T.never2 - 0.4 + hash(i * 13.1) * 1.2 : frontT(x) + 0.03 + hash(i * 9.1) * 0.1,
        dur: 0.32,
        cross: true,
        tint: hash(i * 17.3),
      });
      k++;
    }
    this.trees = new InstCards(U, defs, ta, { freq: 150, trans: 0.4 });
    this.trees.u.uTintA.value.set(0.92, 1.0, 0.9);
    this.trees.u.uTintB.value.set(1.05, 0.98, 0.85);
    this.group.add(this.trees.mesh);
    const fa = fernAtlas();
    const fdefs: InstCardDef[] = [];
    for (let i = 0; i < 360; i++) {
      const x = -2.0 + hash(i * 2.9 + 1) * 4.0;
      const s = 0.3 + hash(i * 4.7 + 2) * 1.62;
      if (occupied(x, s)) continue;
      const hgt = 0.05 + 0.06 * hash(i * 6.1);
      fdefs.push({ x, s, w: hgt * 1.3, h: hgt, yaw: (hash(i * 8.3) - 0.5) * 2.0, cell: Math.floor(hash(i * 12.7) * 4), t0: frontT(x) - 0.06 + hash(i) * 0.1, dur: 0.22, cross: false, tint: hash(i * 3.3) });
    }
    this.ferns = new InstCards(U, fdefs, fa, { freq: 200, trans: 0.4 });
    this.group.add(this.ferns.mesh);
  }

  /** set a material's recolouring front to the green wave */
  mossify(au: AnimU) {
    au.uAnimA.value.copy(ROCK);
    au.uAnimB.value.copy(MOSS);
    au.uAnimO.value.set(this.x0 - 0.4, 0, 0);
    au.uAnimS.value.set(1, 0, 0);
    au.uAnimSoft.value = 0.16;
    au.uAnimNoise.value = 0.45;
    au.uAnimGlow.value.setRGB(0.35, 0.75, 0.25);
  }

  frontR(t: number) {
    return (this.x1 - this.x0 + 0.8) * seg(t, this.tA, this.tB);
  }

  update(t: number, o: number, leaf: Leaf, sub: { flat: number; face?: LeafPose; cam?: THREE.Vector3 }) {
    const vis = o > 0.002;
    this.group.visible = vis;
    const R = this.frontR(t);
    leaf.au.uAnimR.value = R;
    // the front glows only while it moves
    const g = Math.sin(Math.PI * seg(t, this.tA, this.tB + 0.3));
    leaf.au.uAnimGlow.value.setRGB(0.34, 0.85, 0.16).multiplyScalar(g);
    if (!vis) return;
    const pose: LeafPose = leaf.pose;
    // each piece folds forward and lies flat before the facing page reaches it (bridge-fold.ts)
    const want = this.pieces.map((p) => {
      const r = rise(o, p.d0);
      return (Math.PI / 2) * r + lockKick(t, this.T.same2, 0.05) * r + sub.flat;
    });
    const beta = foldLeans(pose, sub.face, this.pieces, want, sub.cam);
    this.pieces.forEach((p, i) => {
      p.card!.onPage(pose, p.xc, p.s, Math.PI - beta[i], restLift(pose, beta[i], p.h));
      foldBow(p.card!.u as never, beta[i]);
      p.card!.au.uAnimR.value = R;
      p.card!.au.uAnimGlow.value.setRGB(0.34, 0.85, 0.16).multiplyScalar(g);
    });
    // the trees and ferns lean forward with the layers, never steeper than the flattest,
    // and (while the leaf turns) inside its outline from the camera: TREES_ENV is the tallest tree furthest out
    const layers = Math.min(Math.min(...beta) / (Math.PI / 2), viewUp(pose, sub.cam, TREES_ENV));
    for (const ic of [this.trees, this.ferns]) {
      leaf.pose.apply(ic.lu);
      const f = Math.min(clamp01((o - 0.25) / 0.6), layers);
      ic.u.uOpen.value = forwardOpen(f);
      ic.u.uRest.value = restLift(pose, (Math.PI / 2) * f, TREES_ENV.h) - 0.002;
    }
  }
}

void BOOK;
