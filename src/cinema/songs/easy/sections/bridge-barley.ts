import * as THREE from 'three';
import { Boxes, Card, InstCards, type BoxDef, type InstCardDef, type Leaf, type LeafPose, type PopupU } from '../../../heroes/popup.ts';
import { clamp01, easeOutBack, hash, seg, smooth } from '../../../kit/anim.ts';
import { barleyAtlas, hillsArt, skylineArt, type Tower } from './bridge-art.ts';
import { lockKick, rise, type PieceDef } from './bridge-shore.ts';
import type { BT } from './bridge-time.ts';
import { foldLeans, forwardOpen, foldBow, viewUp, restLift, type FoldPiece } from './bridge-fold.ts';

/**
 * PAGE 3 · 10,000 YEARS AGO · "we planted the barley".
 * A golden page: ploughed furrows. On "planted" the barley pops up row by
 * row, leaning; on "barley" the field stands and a mud-brick village (box
 * pop-ups, flat roofs, doorways) springs up behind it. Then, word by word of
 * "And the world was never the same", the village grows into a town, an old
 * city, a modern skyline (layered flats rising behind, box towers), and the
 * windows light: in seconds.
 */

/** envelopes of the instanced groups (the furthest row from the spine, the tallest piece) for the turning leaf's outline */
const TOWERS_ENV: FoldPiece = { xc: 0, s: 0.7, w: 3.6, h: 0.85 };
const VILLAGE_ENV: FoldPiece = { xc: 0, s: 1.02, w: 2.9, h: 0.21 };
const FIELD_ENV: FoldPiece = { xc: 0, s: 1.82, w: 4.0, h: 0.12 };

export class Barley {
  readonly group = new THREE.Group();
  hills: PieceDef;
  city: (PieceDef & { cue: number })[] = [];
  village: Boxes;
  towers: Boxes;
  field: InstCards;
  /** tallest point of the city (page normal height), for the next page's comparison */
  readonly cityH = 1.62;
  constructor(readonly U: PopupU, readonly T: BT) {
    const h = hillsArt(4.1, 0.5, 2, '#a89a55');
    this.hills = { tex: h, w: 4.1, h: 0.5, xc: 0, s: 0.2, d0: 0 };
    this.hills.card = new Card(U, { w: 4.1, h: 0.5, ink: h.ink, wash: h.wash, phase: h.phase, freq: 62, trans: 0.32, seg: [16, 6], back: 'print' });
    this.group.add(this.hills.card.mesh);
    // the skyline grows on the words: town (world), old city (never), modern towers (same)
    const towersModern: Tower[] = [];
    for (let i = 0; i < 26; i++) {
      const x = 0.12 + i * 0.15 + (hash(i * 3.1) - 0.5) * 0.05;
      const hh = 0.55 + Math.pow(hash(i * 7.7), 1.6) * 1.05;
      const roofs: Tower['roof'][] = ['flat', 'flat', 'mast', 'step', 'spire', 'flat'];
      towersModern.push({ x, w: 0.1 + hash(i * 5.3) * 0.08, h: i === 13 ? 1.62 : hh, roof: i === 13 ? 'mast' : roofs[Math.floor(hash(i * 9.1) * roofs.length)] });
    }
    const towersOld: Tower[] = [];
    for (let i = 0; i < 22; i++) {
      const x = 0.15 + i * 0.17 + (hash(i * 13.1) - 0.5) * 0.06;
      const roofs: Tower['roof'][] = ['dome', 'gable', 'spire', 'gable', 'flat', 'dome'];
      towersOld.push({ x, w: 0.12 + hash(i * 2.9) * 0.1, h: 0.4 + Math.pow(hash(i * 4.3), 1.4) * 0.65, roof: roofs[Math.floor(hash(i * 6.7) * roofs.length)] });
    }
    const towersTown: Tower[] = [];
    for (let i = 0; i < 26; i++) {
      const x = 0.1 + i * 0.145 + (hash(i * 21.1) - 0.5) * 0.04;
      towersTown.push({ x, w: 0.1 + hash(i * 8.9) * 0.06, h: 0.22 + hash(i * 3.7) * 0.32, roof: hash(i * 1.9) > 0.3 ? 'gable' : 'flat' });
    }
    const sm = skylineArt(4.0, 1.66, towersModern, '#b8b8b4', 0.75, 1);
    const so = skylineArt(3.9, 1.1, towersOld, '#c6b394', 0.45, 2);
    const st = skylineArt(3.8, 0.58, towersTown, '#c9a173', 0.3, 3);
    this.city = [
      { tex: sm, w: 4.0, h: 1.66, xc: 0, s: 0.3, d0: 0, cue: T.same3 - 0.05 },
      { tex: so, w: 3.9, h: 1.1, xc: 0.05, s: 0.42, d0: 0, cue: T.never3 - 0.05 },
      { tex: st, w: 3.8, h: 0.58, xc: -0.05, s: 0.54, d0: 0, cue: T.world3 - 0.05 },
    ];
    for (const p of this.city) {
      p.card = new Card(U, { w: p.w, h: p.h, ink: p.tex.ink, wash: p.tex.wash, phase: p.tex.phase, freq: 70, trans: 0.3, seg: [16, 8], back: 'print' });
      p.card.u.uBow.value = 0.4;
      this.group.add(p.card.mesh);
    }
    // the first village: mud-brick houses, flat roofs, doorways
    const vdefs: BoxDef[] = [];
    // a packed cluster of houses (like the first towns: wall to wall, entered from the roofs)
    for (let gx = 0; gx < 13; gx++)
      for (let gs = 0; gs < 3; gs++) {
        const i = gx * 3 + gs;
        if (hash(i * 7.7) < 0.22) continue;
        const x = -1.35 + gx * 0.215 + (hash(i * 3.7 + 1) - 0.5) * 0.05;
        const s = 0.8 + gs * 0.105 + (hash(i * 5.9 + 2) - 0.5) * 0.02;
        const d = Math.abs(x) * 0.12 + gs * 0.05 + hash(i) * 0.06;
        vdefs.push({ x, s, w: 0.15 + hash(i * 2.2) * 0.05, d: 0.085 + hash(i * 4.4) * 0.015, h: 0.11 + hash(i * 6.6) * 0.07 + (gs === 0 ? 0.03 : 0), t0: T.barley + 0.02 + d, dur: 0.3, style: 0, seed: i });
      }
    this.village = new Boxes(U, vdefs);
    this.group.add(this.village.mesh);
    // modern towers between the skyline and the village (on "same")
    const tdefs: BoxDef[] = [];
    for (let i = 0; i < 9; i++) {
      const x = -1.6 + i * 0.4 + (hash(i * 9.3) - 0.5) * 0.15;
      tdefs.push({ x, s: 0.66 + hash(i * 3.1) * 0.04, w: 0.1 + hash(i * 1.3) * 0.06, d: 0.08, h: 0.35 + hash(i * 7.1) * 0.5, t0: T.never3 + 0.25 + i * 0.05, dur: 0.32, style: 1, seed: i + 50 });
    }
    this.towers = new Boxes(U, tdefs);
    this.group.add(this.towers.mesh);
    // the barley: rows planted front to back
    const ba = barleyAtlas();
    const fdefs: InstCardDef[] = [];
    const rows = 18;
    for (let r = 0; r < rows; r++) {
      const s = 1.8 - r * 0.036;
      for (let i = 0; i < 150; i++) {
        const x = -2.0 + (i + 0.5) * (4.0 / 150) + (hash(r * 131 + i) - 0.5) * 0.02;
        const hgt = 0.085 + 0.035 * hash(r * 17 + i * 3.3);
        fdefs.push({ x, s: s + (hash(i * 7 + r) - 0.5) * 0.015, w: hgt / 8 * 1.0, h: hgt, yaw: (hash(i * 3 + r * 9) - 0.5) * 0.35, cell: Math.floor(hash(r * 7.1 + i * 1.3) * 4), t0: T.planted + r * 0.05 + hash(i * 1.1 + r) * 0.05, dur: 0.26, cross: false, tint: hash(r * 3.3 + i) });
      }
    }
    this.field = new InstCards(U, fdefs, ba, { freq: 220, trans: 0.5 });
    this.field.u.uTintA.value.set(1.0, 0.95, 0.85);
    this.field.u.uTintB.value.set(1.05, 1.0, 0.8);
    this.group.add(this.field.mesh);
  }

  update(t: number, o: number, leaf: Leaf, sub: { flat: number; face?: LeafPose; cam?: THREE.Vector3 }) {
    const vis = o > 0.002;
    this.group.visible = vis;
    if (!vis) return;
    const T = this.T;
    const pose = leaf.pose;
    // the hills and the skyline fold forward as one stack and lie flat before the facing page reaches them (bridge-fold.ts)
    const stack = [this.hills, ...this.city];
    const want = [(Math.PI / 2) * rise(o, 0) + sub.flat, ...this.city.map(() => (Math.PI / 2) * rise(o, 0.1) + lockKick(t, T.same3, 0.03) + sub.flat)];
    const beta = foldLeans(pose, sub.face, stack, want, sub.cam);
    this.hills.card!.onPage(pose, this.hills.xc, this.hills.s, Math.PI - beta[0], restLift(pose, beta[0], this.hills.h));
    this.city.forEach((p, i) => {
      // the city rises out of slits in the page (a slide pop-up), with a springy overshoot
      const cue = seg(t, p.cue, p.cue + 0.38);
      const up = Math.min(1.06, easeOutBack(cue, 1.8));
      p.card!.onPage(pose, p.xc, p.s, Math.PI - beta[i + 1], restLift(pose, beta[i + 1], p.h) - (1 - up) * p.h);
      foldBow(p.card!.u as never, beta[i + 1]);
      p.card!.mesh.visible = cue > 0;
    });
    // the village, the towers and the barley lean forward with the skyline, never steeper than it
    // (while the leaf turns, inside its outline from the camera: the towers' and the village's envelopes)
    const layers = Math.min(Math.min(...beta) / (Math.PI / 2), viewUp(pose, sub.cam, TOWERS_ENV), viewUp(pose, sub.cam, VILLAGE_ENV));
    const f = Math.min(clamp01((o - 0.3) / 0.6), layers);
    for (const b of [this.village, this.towers]) {
      pose.apply(b.lu);
      b.u.uOpen.value = forwardOpen(f);
      b.u.uRest.value = restLift(pose, (Math.PI / 2) * f, TOWERS_ENV.h) - 0.002;
    }
    this.towers.u.uWinAmt.value = 1.6 * smooth(seg(t, T.same3, T.same3 + 0.4));
    pose.apply(this.field.lu);
    // planted: rows rise leaning; on "barley" they stand up straight (and sway)
    const ff = Math.min(f, viewUp(pose, sub.cam, FIELD_ENV));
    this.field.u.uRest.value = restLift(pose, (Math.PI / 2) * ff, FIELD_ENV.h) - 0.002;
    this.field.u.uOpen.value = forwardOpen(ff, 0.5 + 0.5 * smooth(seg(t, T.barley - 0.05, T.barley + 0.45)));
    this.field.u.uSway.value = 1.0 + 1.5 * Math.exp(-Math.max(0, t - T.barley) / 0.8) * (t > T.barley ? 1 : 0);
  }
}
