import * as THREE from 'three';
import { seg, clamp01 } from '../kit/anim.ts';
import { minJerk } from '../kit/motion.ts';
import type { GdBook, GdPage, Scale } from './gd-book.ts';
import { woodPiece, deathHead, deathTorso, deathArm, deathLeg, hourglass, person, personPaint, walkerBox, DEATH_PINS, DEATH_HAND, type WalkerSpec } from './gd-b-woodcut.ts';
import { GD } from '../songs/gold/palette.ts';

/**
 * DEATH AND HIS PROCESSION (No. 15 "Lead Into Gold", builder B; docs/storyboard-15.md › the choruses). The
 * dance-of-death figure: the period's allegorical skeleton, cut as a WOODCUT (bold black cuts, cruder than the
 * book's engravings), printed on the book's paper, cut out with scissors round the drawing and jointed with
 * knotted thread at the neck, shoulders and hips, so he dances the way a paper figure does (each part turning
 * on its pin). He wears the victor's laurel and holds up an hourglass, its sand nearly run out. The procession
 * is the movable that goes with him: woodcut walkers (the racing alchemists with their crucibles, the brother,
 * the town) sliding along a slot cut in the page, one place at a time, into one grave. Whoever runs, Death wins.
 * Never a corpse, never gore: they step down into the earth and are gone.
 *
 * UNITS AND FRAMES: gd-book's (centimetres; page-local +x right, +y up the page, +z out of the paper).
 *
 *   import { GdDeath, GdProcession } from '../../../heroes/gd-death.ts';
 *   const death = await GdDeath.create({ book, page, x, y, facing: -1 });   (mounted on the page at his feet)
 *   death.dance(T.no, T.death + 1.2, { step: beat });        the dance-of-death step between those times
 *   death.pose(t0, { armN: 2.4, head: 0.2 }, 0.4);           ease to a pose from t0 (the hourglass held high)
 *   update(ctx, sub) → death.update(sub.t)
 *
 *   GdDeath.create(o) → Promise<GdDeath>   o: { book; page?, x?, y? (page cm: between his feet); scale? (default 1);
 *                          prop?: 'hourglass' (default) | 'none'; facing?: 1 (faces +x, default) | -1 }
 *   death.group            page.mount(x, y) (or a free group without a page); ≈ 7.6 cm tall (gd-figures' man), lying
 *                          on the page; the head, both arms (the near one with the hourglass) and both legs turn on
 *                          thread pins
 *   death.pose(t0, p, dur = 0.35)   ease the pins to p from t0: { armN, armF, legN, legF, head, lean, bob } (rad;
 *                          arms: 0 hanging, + swings forward and up; legs: + forward; head: + nods toward the way
 *                          he faces; lean: the whole figure about his feet; bob: cm up). Missing fields hold.
 *   death.dance(t0, t1, o?)   between t0 and t1 the dance step overrides the pose: o.step (s per step, default 0.8),
 *                          o.amp (0..1.5, default 1); his arms fling opposite his legs, the skull rocks, he bobs
 *   death.update(t) ;  death.anchor(name) → THREE.Vector3 (group-local cm): 'head' | 'mouth' | 'hand' | 'feet' | 'top'
 *
 *   const proc = await GdProcession.create({ book, page, ground, entry, grave, walkers, spacing?, start? })
 *                          ground: the page y of the slot (the walkers' feet); entry: the page x where they come in
 *                          (cut away left of it); grave: the page x where they step down into the earth; walkers:
 *                          WalkerSpec[] from the front of the line ({ kind: 'alchemist' (variant 0–3: shabbier) |
 *                          'brother' | 'washer' | 'sister' | 'woman' | 'man' | 'child' | 'elder', pose?: 'run' |
 *                          'chain' }); spacing (cm, default 3.3); start: places between the front walker and the
 *                          grave at the start (default 1); depth (cm they sink, default 7); floor: the page y below
 *                          which they are cut away (the bottom of the grave's pit; default just under the slot)
 *   proc.step(t0, dur = 0.6)    the whole line moves up one place (the front walker steps down into the grave)
 *   proc.march(t0, t1, places)  a steady walk of `places` places between t0 and t1
 *   proc.update(t) ;  proc.at(i, t) → THREE.Vector2 (page cm) the i-th walker's feet ; proc.group (on the page)
 *
 * Drawings: heroes/gd-b-woodcut.ts. Colours: GD (palette.ts). Paper, ink, light: gd-book. Owner: builder B (gd-b).
 */

/** the dance step: the swing takes this fraction of each step (the rest is a hold), the arms and skull follow the
 *  legs this long later (s), and he hops this high through each swing (cm) */
const DANCE = { move: 0.5, lag: 0.05, hop: 0.12 };
/** a procession's step: how high a walker lifts (cm) and rocks (rad) over each place moved; how far out of phase its neighbours are (of a place) */
const STEP_HOP = { h: 0.26, rock: 0.085, phase: 0.14 };

type Pose = { armN: number; armF: number; legN: number; legF: number; head: number; lean: number; bob: number };
const REST: Pose = { armN: 0.3, armF: -0.25, legN: 0.18, legF: -0.14, head: 0, lean: 0.03, bob: 0 };

function knot(book: GdBook) {
  const m = new THREE.Mesh(new THREE.TorusKnotGeometry(0.075, 0.03, 32, 6, 2, 3), new THREE.MeshStandardMaterial({ color: 0xcfc1a0, roughness: 0.85 }));
  m.castShadow = true;
  book.adopt(m, 0.02);
  return m;
}

export class GdDeath {
  /** on the page at his feet (page.mount), or a free group */
  readonly group: THREE.Group;
  /** facing and scale */
  private flip = new THREE.Group();
  /** the whole figure about his feet (lean, bob) */
  private body = new THREE.Group();
  readonly parts: { head: THREE.Group; armN: THREE.Group; armF: THREE.Group; legN: THREE.Group; legF: THREE.Group; glass: THREE.Group };
  private poses: { t0: number; p: Partial<Pose>; dur: number }[] = [];
  private dances: { t0: number; t1: number; step: number; amp: number }[] = [];

  private constructor(book: GdBook, page: GdPage | undefined, x: number, y: number, prop: 'hourglass' | 'none') {
    this.group = page ? page.mount(x, y, 0.012) : new THREE.Group();
    this.group.add(this.flip);
    this.flip.add(this.body);
    const pinned = (draw: (c: CanvasRenderingContext2D, S: Scale) => void, box: [number, number, number, number], at: [number, number], z: number) => {
      const g = new THREE.Group();
      g.position.set(at[0], at[1], z);
      g.add(woodPiece(book, box, draw).group);
      this.body.add(g);
      const k = knot(book);
      k.position.set(0, 0, 0.04);
      g.add(k);
      return g;
    };
    const legF = pinned((c, S) => deathLeg(c, S), [-0.6, -3.8, 1.1, 0.25], DEATH_PINS.hipF, 0);
    const armF = pinned((c, S) => deathArm(c, S, -1), [-1.0, -3.2, 0.7, 0.25], DEATH_PINS.shoulderF, 0.022);
    const torso = new THREE.Group();
    torso.position.z = 0.044;
    torso.add(woodPiece(book, [-1.0, 3.15, 1.15, 6.25], (c, S) => deathTorso(c, S)).group);
    this.body.add(torso);
    const legN = pinned((c, S) => deathLeg(c, S), [-0.6, -3.8, 1.1, 0.25], DEATH_PINS.hipN, 0.066);
    const head = new THREE.Group();
    head.position.set(DEATH_PINS.neck[0], DEATH_PINS.neck[1], 0.088);
    const hp = woodPiece(book, [-1.55, 5.95, 0.85, 7.8], (c, S) => deathHead(c, S), {
      paint: (c, S) => {
        // the laurel, hand-coloured green
        c.save();
        c.globalAlpha = 0.6;
        c.fillStyle = GD.verdigris;
        c.beginPath();
        c.ellipse(S.x(0.1), S.y(7.18), S.s(0.85), S.s(0.22), 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      },
    });
    hp.group.position.set(-DEATH_PINS.neck[0], -DEATH_PINS.neck[1], 0);
    head.add(hp.group);
    const hk = knot(book);
    hk.position.z = 0.04;
    head.add(hk);
    this.body.add(head);
    const armN = pinned((c, S) => deathArm(c, S, 1), [-0.7, -3.2, 1.0, 0.25], DEATH_PINS.shoulderN, 0.11);
    // the hourglass hangs from his near hand on its own pin and stays upright as the arm swings
    const glass = new THREE.Group();
    glass.position.set(DEATH_HAND[0], DEATH_HAND[1], 0.03);
    if (prop === 'hourglass') {
      glass.add(woodPiece(book, [-0.42, -1.1, 0.42, 0.15], (c, S) => hourglass(c, S)).group);
      const gk = knot(book);
      gk.position.z = 0.03;
      glass.add(gk);
    }
    armN.add(glass);
    this.parts = { head, armN, armF, legN, legF, glass };
    book.adopt(this.group, 0.02);
  }

  static async create(o: { book: GdBook; page?: GdPage; x?: number; y?: number; scale?: number; prop?: 'hourglass' | 'none'; facing?: 1 | -1 }) {
    const d = new GdDeath(o.book, o.page, o.x ?? 0, o.y ?? 0, o.prop ?? 'hourglass');
    d.flip.scale.set((o.scale ?? 1) * (o.facing ?? 1), o.scale ?? 1, o.scale ?? 1);
    d.update(0);
    return d;
  }

  pose(t0: number, p: Partial<Pose>, dur = 0.35) {
    this.poses.push({ t0, p, dur });
    this.poses.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  dance(t0: number, t1: number, o: { step?: number; amp?: number } = {}) {
    this.dances.push({ t0, t1, step: o.step ?? 0.8, amp: o.amp ?? 1 });
    return this;
  }

  private poseAt(t: number): Pose {
    const cur: Pose = { ...REST };
    for (const k of this.poses) {
      if (t < k.t0) break;
      const u = minJerk(seg(t, k.t0, k.t0 + k.dur));
      for (const key of Object.keys(k.p) as (keyof Pose)[]) cur[key] = cur[key] + ((k.p[key] as number) - cur[key]) * u;
    }
    for (const d of this.dances) {
      if (t < d.t0 - 0.35 || t > d.t1 + 0.35) continue;
      const w = Math.min(seg(t, d.t0 - 0.35, d.t0), 1 - seg(t, d.t1, d.t1 + 0.35)) * d.amp;
      // a paper puppet's dance: on each step a smooth swing (DANCE.move of the step), then a hold; he hops a little
      // through each swing and lands; the arms and the skull follow the legs a moment later (DANCE.lag)
      const x = (t - d.t0) / d.step;
      const sw = (lag: number) => {
        const xl = x - lag / d.step;
        const n = Math.floor(xl);
        const snap = minJerk(Math.min(1, (xl - n) / DANCE.move));
        return { s: Math.sin((n + snap) * Math.PI + Math.PI / 2), snap };
      };
      const L = sw(0), A = sw(DANCE.lag), H = sw(DANCE.lag * 1.6);
      cur.legN += w * 0.42 * L.s;
      cur.legF -= w * 0.42 * L.s;
      cur.armN += w * (0.7 - 0.45 * A.s);
      cur.armF += w * (0.35 + 0.6 * A.s);
      cur.head += w * 0.16 * H.s;
      cur.bob += w * DANCE.hop * Math.sin(Math.PI * L.snap);
      cur.lean += w * (0.05 + 0.05 * A.s);
    }
    return cur;
  }

  update(t: number) {
    const p = this.poseAt(t);
    this.parts.armN.rotation.z = p.armN;
    this.parts.armF.rotation.z = p.armF;
    this.parts.legN.rotation.z = p.legN;
    this.parts.legF.rotation.z = p.legF;
    this.parts.head.rotation.z = -p.head;
    // the hourglass hangs straight from his hand whatever the arm does
    this.parts.glass.rotation.z = -p.armN + p.lean;
    this.body.position.y = p.bob;
    this.body.rotation.z = -p.lean;
  }

  anchor(name: string) {
    const sx = this.flip.scale.x;
    if (name === 'head') return new THREE.Vector3(0.1 * sx, 6.95, 0.12);
    if (name === 'mouth') return new THREE.Vector3(0.1 * sx, 6.3, 0.12);
    if (name === 'top') return new THREE.Vector3(0.1 * sx, 7.7, 0.12);
    if (name === 'hand') {
      this.flip.updateMatrixWorld(true);
      const w = this.parts.armN.localToWorld(new THREE.Vector3(DEATH_HAND[0], DEATH_HAND[1], 0));
      return this.group.worldToLocal(w);
    }
    return new THREE.Vector3(0, 0, 0);
  }
}

// ---------------------------------------------------------------- the procession
/** a walker is hidden once its box (plus this, cm: its rock and pitch) is wholly past the plate's edge or the earth */
const WALKER_CUT_MARGIN = 0.6;
/** a march's speed ramps up and down over this fraction of it at each end */
const MARCH_EASE = 0.15;
/** progress 0..1 with a trapezoid speed profile (ramps of a at each end) and its speed (per unit u) */
function trap(u: number, a: number) {
  const x = clamp01(u), v = 1 / (1 - a);
  if (x < a) return (v * x * x) / (2 * a);
  if (x > 1 - a) return 1 - (v * (1 - x) * (1 - x)) / (2 * a);
  return v * (x - a / 2);
}
function trapV(u: number, a: number) {
  const x = clamp01(u), v = 1 / (1 - a);
  return x < a ? (v * x) / a : x > 1 - a ? (v * (1 - x)) / a : v;
}

export class GdProcession {
  readonly group: THREE.Group;
  /** each walker's group, spec and box (figure cm: [x0, y0, x1, y1]) */
  private walkers: { g: THREE.Group; spec: WalkerSpec; box: [number, number, number, number] }[] = [];
  private steps: { t0: number; dur: number; n: number; march: boolean }[] = [];
  private page?: GdPage;
  private o: { ground: number; entry: number; grave: number; spacing: number; start: number; depth: number; floor: number };
  private planes = [new THREE.Plane(), new THREE.Plane()];

  private constructor(page: GdPage | undefined, o: GdProcession['o']) {
    this.page = page;
    this.o = o;
    this.group = page ? page.mount(0, o.ground, 0.02) : new THREE.Group();
  }

  static async create(o: { book: GdBook; page?: GdPage; ground: number; entry: number; grave: number; walkers: WalkerSpec[]; spacing?: number; start?: number; depth?: number; floor?: number }) {
    o.book.cin.renderer.localClippingEnabled = true;
    const p = new GdProcession(o.page, { ground: o.ground, entry: o.entry, grave: o.grave, spacing: o.spacing ?? 3.3, start: o.start ?? 1, depth: o.depth ?? 7, floor: o.floor ?? o.ground - 0.05 });
    o.walkers.forEach((spec, i) => {
      const s = { ...spec, seed: spec.seed ?? i * 7 + 3 };
      const box = walkerBox(s);
      const wp = woodPiece(o.book, box, (c, S) => person(c, S, s), { paint: (c, S) => personPaint(c, S, s), px: 100 });
      const g = new THREE.Group();
      g.add(wp.group);
      g.position.z = 0.01 + (i % 2) * 0.012;
      p.group.add(g);
      for (const m of [wp.front.material as THREE.Material, wp.back.material as THREE.Material]) {
        m.clippingPlanes = p.planes;
        m.clipShadows = true;
      }
      p.walkers.push({ g, spec: s, box });
    });
    o.book.adopt(p.group, 0.02);
    p.update(0);
    return p;
  }

  step(t0: number, dur = 0.6) {
    this.steps.push({ t0, dur, n: 1, march: false });
    this.steps.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  march(t0: number, t1: number, places: number) {
    this.steps.push({ t0, dur: t1 - t0, n: places, march: true });
    this.steps.sort((a, b) => a.t0 - b.t0);
    return this;
  }

  /** how many places the line has moved up by t (fractional while moving), and its speed (places/s) */
  private adv(t: number) {
    let a = 0, v = 0;
    for (const s of this.steps) {
      if (t < s.t0) break;
      const u = seg(t, s.t0, s.t0 + s.dur);
      // a march sets off and draws up gently (a trapezoid of speed, MARCH_EASE at each end); a step is one smooth move
      a += s.n * (s.march ? trap(u, MARCH_EASE) : minJerk(u));
      if (u > 0 && u < 1) v += s.march ? (s.n / s.dur) * trapV(u, MARCH_EASE) : (s.n / s.dur) * 30 * u * u * (1 - u) * (1 - u);
    }
    return { a, v };
  }

  at(i: number, t: number) {
    const { a } = this.adv(t);
    const O = this.o;
    const places = i + O.start - a;
    let x = O.grave - places * O.spacing;
    let y = O.ground;
    if (x > O.grave) {
      // stepping down into the grave: a little further forward, then down into the earth
      const d = x - O.grave;
      x = O.grave + Math.min(d, O.spacing * 0.25) + Math.max(0, d - O.spacing * 0.25) * 0.15;
      y = O.ground - (d / O.spacing) * O.depth * 1.15;
    }
    return new THREE.Vector2(x, y);
  }

  update(t: number) {
    const { v, a } = this.adv(t);
    this.walkers.forEach((w, i) => {
      const p = this.at(i, t);
      w.g.position.x = p.x;
      // (sweep 8) a paper walker steps, not slides: each place moved is a hop and a rock from foot to foot, each walker a
      // little out of phase with the next (STEP_HOP); the strip used to push them along, a rock on their tabs only
      const env = Math.min(1, v * 1.5);
      const ph = a + STEP_HOP.phase * (i % 3);
      w.g.position.y = p.y - this.o.ground + STEP_HOP.h * env * Math.abs(Math.sin(Math.PI * ph));
      // at the grave they pitch forward
      const rock = env * STEP_HOP.rock * Math.sin(2 * Math.PI * ph);
      w.g.rotation.z = rock - (p.x > this.o.grave ? 0.18 * clamp01((p.x - this.o.grave) / 1.2) : 0);
      // a walker still queued wholly left of the plate's edge, or wholly down in the earth, is cut away entirely:
      // hide it (the clipping hid it already; hidden, it no longer lies flat under the gutter's curve for the probe)
      w.g.visible = p.x + w.box[2] + WALKER_CUT_MARGIN > this.o.entry && p.y + w.box[3] + WALKER_CUT_MARGIN > this.o.floor;
    });
    // the earth and the plate's edge cut them: keep what is above the slot and right of the entry
    if (this.page) {
      const pg = this.page;
      const a = pg.point(this.o.entry, this.o.ground), b = pg.point(this.o.entry + 1, this.o.ground), up = pg.point(this.o.entry, this.o.ground + 1);
      const ny = up.clone().sub(a).normalize(), nx = b.clone().sub(a).normalize();
      this.planes[0].setFromNormalAndCoplanarPoint(ny, pg.point(this.o.grave, this.o.floor));
      this.planes[1].setFromNormalAndCoplanarPoint(nx, a);
    } else {
      this.planes[0].set(new THREE.Vector3(0, 1, 0), 1e6);
      this.planes[1].set(new THREE.Vector3(1, 0, 0), 1e6);
    }
  }
}
