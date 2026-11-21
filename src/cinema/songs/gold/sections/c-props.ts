import * as THREE from 'three';
import { clamp01, seg } from '../../../kit/anim.ts';
import { minJerk, springStep, wobble } from '../../../kit/motion.ts';
import { GdBook, GdPage, INKC, LIGHT, contactShadow, type Scale } from '../../../heroes/gd-book.ts';
import { setType, burin, hatch, pathCm, rectPts, ruleOrn, fleuron } from '../../../heroes/gd-print.ts';
import { GdFigure, type Role } from '../../../heroes/gd-figures.ts';
import { GD } from '../palette.ts';
import { GD_V2 } from '../copy.ts';

/** a straight engraved line needs points along it (burin tapers each END to nothing) */
const sub = (a: [number, number], b: [number, number], n = 16): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as [number, number]);


/**
 * V2's props (builder C): the reagent chest and its padlock, the balance with its two pans, and the card of the
 * PRINCIPLES OF ALCHEMY. Each is modelled in a STANDING frame (x right, y up, z toward the reader, cm) and mounted
 * on a page through a wrapper that stands it up off the paper (page-local: x right, y up the page, z out of it).
 * The 3D parts are drawn as copperplate engravings on the book's paper (book.engrave); their words are printed on
 * pieces of the book's paper (book.piece) and live in copy.ts › GD_V2.
 */

/** chest timing and size (cm, s) */
export const CHEST = { w: 5.4, h: 2.5, d: 2.8, lidR: 1.4, snap: 0.16 };
/** the balance (cm): post height, beam half-length, cord length, pan radius; tilt (rad, + = the cost side down) */
export const BALANCE = { post: 12.6, half: 7.2, cord: 5.8, panR: 3.0, tiltCost: 0.16, tiltTown: -0.3 };

/** stand a standing-frame group up on a page mount */
function standUp(g: THREE.Object3D) {
  const w = new THREE.Group();
  w.rotation.x = Math.PI / 2;
  w.add(g);
  return w;
}

function lathe(profile: [number, number][], seg = 48) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}

/** a paper label printed with fitted type (front only) */
function label(book: GdBook, w: number, h: number, text: string, o: { caps?: boolean; italic?: boolean; red?: boolean; id: string; border?: boolean }) {
  const p = book.piece(w, h, {
    px: 160,
    draw: (c, S) => {
      setType(c, S, text, { x: -w / 2 + 0.12, y: h / 2 - 0.08, w: w - 0.24, h: h - 0.16 }, { caps: o.caps, italic: o.italic, id: o.id, ink: o.red ? INKC.red : INKC.black, weight: o.caps ? 640 : 460, lines: 2 });
      if (o.border) {
        c.lineWidth = S.s(0.025);
        c.strokeRect(S.x(-w / 2 + 0.05), S.y(h / 2 - 0.05), S.s(w - 0.1), S.s(h - 0.1));
      }
    },
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), p.front);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// ================================================================ the chest

export class Chest {
  readonly group = new THREE.Group();
  private lock = new THREE.Group();
  private shackle = new THREE.Group();
  private tLock = Infinity;
  /** a pop-up box: it folds flat as a parallelogram (front and back hinge on their bottom edges, the lid slides
   *  back over the page), standing up with its page and folding down before its leaf turns (sweep 7: it stood on
   *  the turning leaf and blinked out mid-turn, 79.9) */
  private collapse = new THREE.Group();
  private shadow: THREE.Mesh;
  private ups: { t0: number; dur: number; to: number }[] = [];
  constructor(book: GdBook, page: GdPage, x: number, y: number, yaw = 0) {
    const mount = page.mount(x, y, 0);
    const root = new THREE.Group();
    root.rotation.z = yaw;
    mount.add(root);
    this.shadow = contactShadow(CHEST.w + 0.6, CHEST.d + 0.6, false, 0.42);
    root.add(this.shadow);
    this.collapse.matrixAutoUpdate = false;
    this.collapse.add(this.group);
    root.add(standUp(this.collapse));
    const { w, h, d, lidR } = CHEST;
    const wood = new THREE.Group(), iron = new THREE.Group();
    this.group.add(wood, iron);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 1, 1, 1));
    body.position.y = h / 2;
    wood.add(body);
    // the domed lid (a half-cylinder along x)
    const lidGeo = new THREE.CylinderGeometry(lidR * 0.98, lidR * 0.98, w, 40, 1, false, -Math.PI / 2, Math.PI);
    lidGeo.rotateZ(Math.PI / 2);
    lidGeo.scale(1, 0.62, d / (2 * lidR));
    const lid = new THREE.Mesh(lidGeo);
    lid.position.y = h;
    wood.add(lid);
    // iron straps round body and lid, corner plates, feet
    for (const sx of [-w * 0.41, w * 0.41]) {
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, h + 0.04, d + 0.06));
      s1.position.set(sx, h / 2, 0);
      iron.add(s1);
      const sg = new THREE.CylinderGeometry(lidR + 0.03, lidR + 0.03, 0.34, 40, 1, true, -Math.PI / 2, Math.PI);
      sg.rotateZ(Math.PI / 2);
      sg.scale(1, 0.62, (d + 0.06) / (2 * lidR));
      const s2 = new THREE.Mesh(sg);
      s2.position.set(sx, h, 0);
      iron.add(s2);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.5));
      f.position.set(sx * (w / 2 - 0.3), -0.09, sz * (d / 2 - 0.3));
      iron.add(f);
    }
    // the hasp hanging from the lid over the front, and the staple it closes over
    const hasp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.0, 0.06));
    hasp.position.set(0, h - 0.25, d / 2 + 0.05);
    iron.add(hasp);
    const staple = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.04, 8, 20, Math.PI));
    staple.position.set(0, h - 0.62, d / 2 + 0.1);
    staple.rotation.x = Math.PI / 2;
    iron.add(staple);
    // the padlock: a heart-shaped body hanging on the staple, its shackle through it
    this.lock.position.set(0, h - 0.62, d / 2 + 0.16);
    iron.add(this.lock);
    const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.22, 24));
    lb.rotation.x = Math.PI / 2;
    lb.scale.set(1, 1, 1.1);
    lb.position.set(0, -0.62, 0);
    this.lock.add(lb);
    const key = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.02));
    key.position.set(0, -0.68, 0.12);
    this.lock.add(key);
    this.lock.add(this.shackle);
    const sh = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 10, 24, Math.PI));
    sh.position.y = -0.26;
    this.shackle.add(sh);
    for (const sx of [-0.24, 0.24]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.3, 8));
      leg.position.set(sx, -0.4, 0);
      this.shackle.add(leg);
    }
    book.engrave(wood, { lines: 'axis', axis: new THREE.Vector3(0, 1, 0), freq: [11, 40], wash: GD.oak, washK: 0.55, keyline: 0.025 });
    book.engrave(iron, { lines: 'axis', axis: new THREE.Vector3(1, 0, 0), freq: [22, 30], darken: 0.38, spec: 0.8, keyline: 0.02 });
    book.adopt(this.group);
    // the pasted label on the front
    const lab = label(book, 1.6, 0.92, GD_V2.council.chest, { caps: true, id: 'gold/v2/chest', border: true });
    lab.position.set(-1.12, h * 0.45, d / 2 + 0.012);
    lab.rotation.z = 0.025;
    this.group.add(lab);
    book.adopt(lab);
  }
  /** the padlock snaps shut at t */
  snapAt(t: number) {
    this.tLock = t;
    return this;
  }
  /** stands up off the page from t0 / folds flat from t0 (as the balance's rise / fold) */
  rise(t0: number, dur = 0.5) {
    this.ups.push({ t0, dur, to: 1 });
    this.ups.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  fold(t0: number, dur = 0.3) {
    this.ups.push({ t0, dur, to: 0 });
    this.ups.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  private upAt(t: number) {
    let v = this.ups.length && this.ups[0].to === 1 ? 0 : 1;
    for (const k of this.ups) {
      if (t <= k.t0) break;
      v = v + (k.to - v) * minJerk(seg(t, k.t0, k.t0 + k.dur));
    }
    return v;
  }
  /** show = false: not drawn at all (a shot it must not appear in part-way through its rise) */
  update(t: number, show = true) {
    // the parallelogram fold: height y -> y cos(psi), pushed back (away from the reader) by y sin(psi)
    const up = this.upAt(t);
    const psi = (Math.PI / 2) * (1 - up);
    this.collapse.matrix.set(1, 0, 0, 0, 0, Math.max(0.004, Math.cos(psi)), 0, 0, 0, -Math.sin(psi), 1, 0, 0, 0, 0, 1);
    this.collapse.matrixWorldNeedsUpdate = true;
    this.collapse.visible = show && up > 0.02;
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.42 * up;
    this.shadow.visible = show && up > 0.02;
    const u = seg(t, this.tLock - CHEST.snap, this.tLock);
    const closed = minJerk(u);
    // open: the lock hangs askew off the staple, its shackle raised and swung out; shut: square, a jolt
    this.lock.rotation.z = (1 - closed) * 0.55 + 0.12 * wobble(t, this.tLock, 6, 0.12);
    this.lock.rotation.y = (1 - closed) * 0.5;
    this.shackle.position.y = (1 - closed) * 0.28;
    this.shackle.rotation.y = (1 - closed) * 1.2;
    this.group.position.y = -0.03 * Math.max(0, wobble(t, this.tLock, 9, 0.06));
  }
  /** a world point (for the camera's target) */
  world(out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, false);
    return out.set(0, CHEST.h * 0.6, 0).applyMatrix4(this.group.matrixWorld);
  }
}

// ================================================================ the balance

/** the balance's round contact shadow on the page at full stand (fades as it folds) */
const BALANCE_SHADOW = 0.4;
/**
 * the balance stands up and folds down as a weighted brass thing would (sweep 7, defect 19's neighbours: folding it
 * rigidly sank the pans' bowls, the foot and the standing town through the page, 84.1-84.33). It rocks on its foot's
 * rim (the rim's lowest point stays on the paper, FOOT_R its radius); the pans hang plumb from their hooks whatever
 * the stand's angle, and while a hook is too low for its pan to hang free the bowl rests on the page (PAN_REST cm
 * above it) with its cords drawn up (at least PAN_CORD_MIN of them). Only in the first / last PLUMB_IN of the rise
 * (0..1) does it ease back to the old rigid fold, where it is hidden flat (a few frames: no pop in or out)
 */
const FOOT_R = 2.6;
const PAN_REST = 0.03;
const PAN_CORD_MIN = 0.6;
const PLUMB_IN = 0.1;

export class Balance {
  readonly group = new THREE.Group();
  private beam = new THREE.Group();
  private panL = new THREE.Group();
  private panR = new THREE.Group();
  readonly town: GdFigure[] = [];
  private stand: THREE.Group;
  private shadow: THREE.Mesh;
  private ups: { t0: number; dur: number; to: number }[] = [];
  /** per pan (cost, town): the bowl and its load, the cords, the tag on the cords */
  private hangs: THREE.Group[] = [];
  private cords: THREE.Group[] = [];
  private tags: THREE.Object3D[] = [];
  private keys: { t0: number; dur: number; to: number; slam?: boolean }[] = [];
  tTown = Infinity;
  constructor(book: GdBook, page: GdPage, x: number, y: number) {
    const mount = page.mount(x, y, 0);
    this.shadow = contactShadow(6.2, 6.2, true, BALANCE_SHADOW);
    mount.add(this.shadow);
    this.stand = standUp(this.group);
    mount.add(this.stand);
    const B = BALANCE;
    const brass = new THREE.Group();
    this.group.add(brass);
    // foot and column, turned
    const foot = new THREE.Mesh(lathe([[0, 0], [FOOT_R, 0], [FOOT_R, 0.25], [2.2, 0.4], [1.2, 0.55], [0.8, 0.9], [0.5, 1.1], [0, 1.1]]));
    brass.add(foot);
    const col = new THREE.Mesh(lathe([[0, 1.0], [0.42, 1.0], [0.3, 1.6], [0.26, 6], [0.38, 6.4], [0.24, 6.8], [0.22, B.post - 0.8], [0.4, B.post - 0.5], [0.3, B.post - 0.2], [0, B.post - 0.2]], 32));
    brass.add(col);
    // the pointer above the pivot
    const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.6, 12));
    tongue.position.y = 0.9;
    this.beam.add(tongue);
    // the beam: thick at the pivot, tapering to each end, with a knop at each end
    this.beam.position.y = B.post;
    brass.add(this.beam);
    const beamGeo = lathe([[0, -B.half], [0.12, -B.half], [0.15, -B.half + 0.6], [0.3, -0.6], [0.42, 0], [0.3, 0.6], [0.15, B.half - 0.6], [0.12, B.half], [0, B.half]], 16);
    beamGeo.rotateZ(Math.PI / 2);
    this.beam.add(new THREE.Mesh(beamGeo));
    for (const sx of [-1, 1]) {
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12));
      k.position.x = sx * B.half;
      this.beam.add(k);
    }
    const piv = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14));
    this.beam.add(piv);
    // the pans, each on three cords from its hook (they hang plumb whatever the beam does)
    const cordMat = new THREE.Group();
    for (const [pan, sx] of [[this.panL, -1], [this.panR, 1]] as [THREE.Group, number][]) {
      brass.add(pan);
      // the bowl and what is in it hang below the hook (`hang`); the cords run from the hook to the rim (`cords`)
      const hang = new THREE.Group(), cords = new THREE.Group();
      pan.add(hang, cords);
      this.hangs.push(hang);
      this.cords.push(cords);
      const bowl = new THREE.Mesh(lathe([[0, -B.cord - 0.75], [B.panR * 0.7, -B.cord - 0.72], [B.panR, -B.cord - 0.1], [B.panR + 0.08, -B.cord], [B.panR - 0.06, -B.cord - 0.02], [B.panR * 0.68, -B.cord - 0.62], [0, -B.cord - 0.65]], 48));
      hang.add(bowl);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
        const end = new THREE.Vector3(Math.cos(a) * (B.panR - 0.05), -B.cord, Math.sin(a) * (B.panR - 0.05));
        const len = end.length();
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 6));
        cord.position.copy(end).multiplyScalar(0.5);
        cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().normalize());
        cordMat.add(cord);
        cords.add(cord);
      }
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 8, 16));
      pan.add(hook);
      void sx;
    }
    book.engrave(brass, { lines: 'axis', axis: new THREE.Vector3(0, 1, 0), freq: [14, 36], wash: GD.ochre, washK: 0.45, spec: 0.7, keyline: 0.022 });
    book.adopt(this.group);
    // the ledger in the cost pan: a small bound book, its title pasted on
    const ledger = new THREE.Group();
    const lb = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 1.8));
    ledger.add(lb);
    book.engrave(lb, { lines: 'axis', axis: new THREE.Vector3(0, 1, 0), freq: [30, 30], wash: GD.vermilion, washK: 0.4, keyline: 0.02 });
    const lt = label(book, 1.9, 1.3, GD_V2.scales.panCost, { caps: true, id: 'gold/v2/ledger-cover' });
    lt.rotation.x = -Math.PI / 2;
    lt.position.y = 0.215;
    ledger.add(lt);
    ledger.position.set(0.2, -B.cord - 0.4, 0.2);
    ledger.rotation.y = 0.35;
    this.hangs[0].add(ledger);
    book.adopt(ledger);
    // the tags hung on the cords
    const tagCost = label(book, 3.6, 1.0, GD_V2.scales.panCost, { caps: true, id: 'gold/v2/tag-cost', border: true });
    tagCost.position.set(0, -B.cord * 0.45, 1.4);
    this.panL.add(tagCost);
    this.tags.push(tagCost);
    const tagTown = label(book, 3.6, 1.0, GD_V2.scales.panTown, { caps: true, id: 'gold/v2/tag-town', border: true });
    tagTown.position.set(0, -B.cord * 0.45, 1.4);
    this.panR.add(tagTown);
    this.tags.push(tagTown);
    book.adopt(tagCost);
    book.adopt(tagTown);
    // the whole town, standing in the other pan
    const people: [Role, number, number, number, 1 | -1][] = [
      ['washer', 0, -1.4, -0.4, 1],
      ['townsman', 0, 0.2, -1.5, -1],
      ['child', 0, 0.9, 0.4, -1],
      ['townswoman', 1, 1.8, -0.6, -1],
      ['townsman', 2, -0.6, 1.0, 1],
      ['child', 1, -2.0, 0.9, 1],
      ['townswoman', 0, 2.2, 1.1, -1],
    ];
    for (const [role, v, px, pz, facing] of people) {
      const f = new GdFigure({ role, variant: v, height: 3.4, facing, stand: 'none', raised: 0 });
      // figure frame (page: feet on the pan floor, standing up out of it): the pan is in the standing frame, so
      // turn the figure's page frame back down (−90° about x) to stand on the pan's floor
      const holder = new THREE.Group();
      holder.rotation.x = -Math.PI / 2;
      holder.position.set(px, -B.cord - 0.62, pz);
      holder.add(f.group);
      this.hangs[1].add(holder);
      book.adopt(f.group);
      this.town.push(f);
    }
  }
  /** the beam eases to tilt `to` from t0 over dur (+ = the cost side down); slam: a heavy drop with a ringing settle */
  tilt(t0: number, to: number, dur = 0.6, slam = false) {
    this.keys.push({ t0, dur, to, slam });
    this.keys.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  /** stands up off the page from t0 (a pop-up opening) / folds back down flat from t0 (before its page turns) */
  rise(t0: number, dur = 0.6) {
    this.ups.push({ t0, dur, to: 1 });
    this.ups.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  fold(t0: number, dur = 0.35) {
    this.ups.push({ t0, dur, to: 0 });
    this.ups.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  private upAt(t: number) {
    let v = this.ups.length && this.ups[0].to === 1 ? 0 : 1;
    for (const k of this.ups) {
      if (t <= k.t0) break;
      v = v + (k.to - v) * minJerk(seg(t, k.t0, k.t0 + k.dur));
    }
    return v;
  }
  /** the town rises in its pan from t0 (one after another) */
  townAt(t0: number) {
    this.tTown = t0;
    this.town.forEach((f, i) => f.raise(t0 + i * 0.09, 0.42));
    return this;
  }
  tiltAt(t: number) {
    let v = BALANCE.tiltCost;
    for (const k of this.keys) {
      if (t <= k.t0) break;
      const from = v;
      if (k.slam) {
        v = from + (k.to - from) * springStep(t, k.t0, 2.4, 0.34);
      } else v = from + (k.to - from) * minJerk(seg(t, k.t0, k.t0 + k.dur));
    }
    return v;
  }
  update(t: number) {
    const up = this.upAt(t);
    const phi = (Math.PI / 2) * up;
    // plumb: 0 = the old rigid fold (flat, hidden) .. 1 = rocking on the foot's rim with the pans hanging plumb
    const plumb = minJerk(clamp01(up / PLUMB_IN));
    this.stand.rotation.x = phi;
    this.stand.position.z = FOOT_R * Math.cos(phi) * plumb;
    this.stand.visible = up > 0.01;
    // its shadow on the page only while it stands
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = BALANCE_SHADOW * up;
    this.shadow.visible = up > 0.01;
    const th = this.tiltAt(t);
    this.beam.rotation.z = th;
    const B = BALANCE;
    // the pans hang from the beam's ends; they swing a little as it moves (lagging pendulums)
    const swing = 0.18 * (this.tiltAt(t - 0.12) - th);
    ([[this.panL, -1], [this.panR, 1]] as [THREE.Group, number][]).forEach(([pan, sx], i) => {
      const hy = B.post + Math.sin(th) * B.half * sx;
      pan.position.set(Math.cos(th) * B.half * sx, hy, 0);
      // hung plumb (the stand's turn undone about x), with the beam's swing
      pan.rotation.set((Math.PI / 2 - phi) * plumb, 0, swing);
      // the hook's height over the page; below what the pan needs to hang free, the bowl rests on the paper
      const hookZ = this.stand.position.z + hy * Math.sin(phi);
      const d = Math.min(B.cord - PAN_CORD_MIN, Math.max(0, B.cord + 0.75 + PAN_REST - hookZ)) * plumb;
      this.hangs[i].position.y = d;
      this.cords[i].scale.y = (B.cord - d) / B.cord;
      this.tags[i].position.y = -(B.cord - d) * 0.45;
    });
    // the town lies flat in its pan until it pops up (townAt)
    for (const f of this.town) f.update(t);
  }
  /** world points: 'pivot' | 'cost' (the cost pan) | 'town' (the town pan) */
  world(name: 'pivot' | 'cost' | 'town', out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    const g = name === 'pivot' ? this.beam : name === 'cost' ? this.panL : this.panR;
    return out.set(0, name === 'pivot' ? 0 : -BALANCE.cord + 0.6, 0).applyMatrix4(g.matrixWorld);
  }
}

// ================================================================ the card of principles

/**
 * the card's half turn keeps its light (sweep 8). The candle rakes the card nearly in its plane, so the front lost the
 * candle on the turn's first few degrees (a jump from tan to olive in one frame, 92.0) and the back came round square on
 * to the flame and burned out white (92.4), a dark-then-white flash on the song's joke. Paper is translucent: the face
 * away from the candle glows with `glow` (the paper's share of light passing through), and the face square to it is held
 * to `cap` x its light at rest. Pure function of the card's angle, so it starts and lands without a step.
 */
const CARD_TURN_LIGHT = { glow: 0.13, cap: 1.08 };
export class PrinciplesCard {
  readonly group: THREE.Group;
  private swivel = new THREE.Group();
  private hinge = new THREE.Group();
  private mats!: { f: THREE.MeshStandardMaterial; b: THREE.MeshStandardMaterial; m: THREE.Mesh };
  private book: GdBook;
  private raiseK: { t0: number; dur: number } = { t0: -Infinity, dur: 0.6 };
  private turnK: { t0: number; dur: number } = { t0: Infinity, dur: 0.7 };
  constructor(book: GdBook, page: GdPage, x: number, y: number, readonly w = 8.6, readonly h = 10.4) {
    this.book = book;
    this.group = page.mount(x, y, 0.01);
    this.group.add(this.swivel);
    this.swivel.add(this.hinge);
    const P = GD_V2.principles;
    const face = (subtitle: string, note: string, id: string) => (c: CanvasRenderingContext2D, S: Scale) => {
      const W = w / 2, H = h / 2;
      // a ruled border with a printer's ornament at the head
      c.lineWidth = S.s(0.05);
      c.strokeRect(S.x(-W + 0.35), S.y(H - 0.35), S.s(w - 0.7), S.s(h - 0.7));
      c.lineWidth = S.s(0.015);
      c.strokeRect(S.x(-W + 0.5), S.y(H - 0.5), S.s(w - 1.0), S.s(h - 1.0));
      fleuron(c, S, 0, H - 1.0, 0.5);
      setType(c, S, P.title, { x: -W + 0.9, y: H - 1.45, w: w - 1.8, h: 1.25 }, { caps: true, weight: 700, id: `${id}-title`, lines: 2 });
      ruleOrn(c, S, -W + 1.4, W - 1.4, H - 2.95);
      setType(c, S, subtitle, { x: -W + 0.7, y: H - 3.1, w: w - 1.4, h: 1.0 }, { italic: true, id: `${id}-sub`, lines: 1, weight: 520 });
      // the numbered lines, every one of them empty
      const nums = ['I.', 'II.', 'III.', 'IV.'];
      nums.forEach((n, i) => {
        const yy = H - 5.0 - i * 0.95;
        setType(c, S, n, { x: -W + 0.6, y: yy + 0.55, w: 1.2, h: 0.62 }, { id: `${id}-n${i}`, align: 'right', lines: 1 });
        burin(c, S, sub([-W + 2.0, yy], [W - 1.0, yy]), 0.03, { taper: 0.04 });
      });
      setType(c, S, note, { x: -W + 0.7, y: -H + 1.75, w: w - 1.4, h: 0.85 }, { italic: true, id: `${id}-note`, lines: 1, weight: 520 });
    };
    const p = book.piece(w, h, { px: 120, draw: face(P.front, P.frontNote, 'gold/v2/card-front'), back: face(P.back, P.backNote, 'gold/v2/card-back') });
    const geo = new THREE.PlaneGeometry(w, h);
    geo.translate(0, h / 2, 0);
    const f = new THREE.Mesh(geo, p.front), b = new THREE.Mesh(geo, p.back);
    for (const m of [f, b]) {
      m.castShadow = m.receiveShadow = true;
      this.hinge.add(m);
    }
    this.mats = { f: p.front, b: p.back, m: f };
    const tab = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.7, 0.8), new THREE.MeshStandardMaterial({ color: 0xe6dcc0, roughness: 0.92 }));
    tab.position.set(0, -0.4, 0.004);
    tab.receiveShadow = true;
    this.swivel.add(tab);
    book.adopt(this.group);
    void hatch;
    void pathCm;
    void rectPts;
  }
  /** rises off the page on its fold from t0 */
  raise(t0: number, dur = 0.6) {
    this.raiseK = { t0, dur };
    return this;
  }
  /** swivels half a turn on its fold from t0 (its back, as blank as its front, now faces the reader) */
  turn(t0: number, dur = 0.7) {
    this.turnK = { t0, dur };
    return this;
  }
  update(t: number) {
    const r = minJerk(seg(t, this.raiseK.t0, this.raiseK.t0 + this.raiseK.dur)) + 0.05 * wobble(t, this.raiseK.t0 + this.raiseK.dur * 0.8, 3, 0.16);
    this.hinge.rotation.x = clamp01(r) * Math.PI / 2;
    this.swivel.rotation.z = minJerk(seg(t, this.turnK.t0, this.turnK.t0 + this.turnK.dur)) * Math.PI + 0.04 * wobble(t, this.turnK.t0 + this.turnK.dur, 4, 0.14);
    this.turnLight(t);
  }
  /** CARD_TURN_LIGHT: from the turn's start until it has settled */
  private turnLight(t: number) {
    const { f, b, m } = this.mats;
    const Uf = f.userData.gd, Ub = b.userData.gd;
    const on = t > this.turnK.t0 && t < this.turnK.t0 + this.turnK.dur + 0.9;
    if (!on) {
      Uf.uGdGlow.value = Ub.uGdGlow.value = 0;
      Uf.uGdCapK.value = Ub.uGdCapK.value = 0;
      return;
    }
    const candle = this.book.light.candle.getWorldPosition(new THREE.Vector3());
    m.updateWorldMatrix(true, false);
    const at = new THREE.Vector3(0, this.h * 0.55, 0).applyMatrix4(m.matrixWorld);
    const toC = candle.clone().sub(at);
    const r = toC.length();
    toC.divideScalar(r);
    const n = new THREE.Vector3(0, 0, 1).transformDirection(m.matrixWorld);
    // the front's light at rest: the same swing about the fold, unturned (the swivel's axis is the page's normal)
    const axis = new THREE.Vector3(0, 0, 1).transformDirection(this.swivel.matrixWorld);
    const n0 = n.clone().applyAxisAngle(axis, -this.swivel.rotation.z);
    const rest = Math.max(0.05, Math.abs(n0.dot(toC)));
    const d = n.dot(toC);
    Uf.uGdGlow.value = CARD_TURN_LIGHT.glow * clamp01(1 - Math.max(0, d) / rest);
    Ub.uGdGlow.value = CARD_TURN_LIGHT.glow * clamp01(1 - Math.max(0, -d) / rest);
    // the cap is in units of the open page's light at the same place (PAPER_FRAG_CAP)
    const ref = Math.max(0.05, toC.y);
    const cap = (CARD_TURN_LIGHT.cap * rest) / ref;
    const pageY = at.y - this.h * 0.55;
    // (the shader reads the mesh's own normal, the front's on both faces: for the back, the candle mirrored in the card's plane)
    const mirrored = candle.clone().addScaledVector(n, -2 * n.dot(candle.clone().sub(at)));
    for (const [U, c] of [[Uf, candle], [Ub, mirrored]] as const) {
      U.uGdCap.value = cap;
      U.uGdCapK.value = 1;
      U.uGdCandle.value.copy(c);
      U.uGdPageY.value = pageY;
      U.uGdDecay.value = LIGHT.candleDecay;
    }
  }
  world(out = new THREE.Vector3()) {
    this.hinge.updateWorldMatrix(true, false);
    return out.set(0, this.h * 0.55, 0).applyMatrix4(this.hinge.matrixWorld);
  }
}
