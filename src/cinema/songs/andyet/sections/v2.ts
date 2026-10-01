import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, spring, hit, shake, lerp, clamp01 } from '../../../kit/anim.ts';
import { loadFonts } from '../../../../motion/fonts.ts';
import { buildWorld, type World } from './v2-world.ts';
import { buildBalance, type Balance } from './v2-balance.ts';
import { buildRiver, type River } from './v2-river.ts';
import { HUD, callout } from '../../../hud.ts';
import { SHARED, V2 } from '../copy.ts';

/**
 * VERSE 2 · "HOW? PREDICT AND STEER" (89.26–113.20). The gods' table turns
 * into a bright teaching board and the ape-god explains the trick. Book:
 * Ch. 1, "the history of our species as it actually happened" (beavers are
 * born knowing dams; we learn them), intelligence as PREDICTING and
 * STEERING (the yellow light, the drive to the airport, the one-in-a-zillion
 * nerve patterns), and generality ("That is our special power").
 *
 *  balance   It ain't the size, it's the wiring, it's the way that it's made
 *            in through the human brain's wiring (C's push lands here) and out:
 *            a brass balance; the whale brain (≈ 8 kg) drops on "size" and wins
 *            the weighing; the plate flips SIZE → DESIGN on "wiring"; the wiring
 *            blazes and the beam swings to the human brain on "made"
 *
 * Words on screen: copy.ts (V2). Edit map: ../EDIT.md (Verse 2 rows).
 */

// ---------------------------------------------------------------- tuning
/** fallback word times (s), used only if a lyric word can't be found in the timing */
const FB = {
  size: 90.54, wiring: 91.16, made: 92.32,
  beaver: 92.76, dam: 93.44, genes: 94.06, wrote: 94.4, trade: 94.84,
  human: 95.34, sees: 95.66, dam2: 95.98, figures: 96.32, done: 97.44,
  now: 97.9, damming: 98.22, rivers: 98.84, catching: 99.48, sun: 100.0,
  two: 100.46, game: 101.44, predict: 101.92, steer: 102.48,
  predict2: 102.86, yellow: 103.66, appear: 104.86,
  steer2: 105.2, road: 105.9, airport: 106.58, nerve: 107.18, hand: 107.82,
  zillion: 108.14, wrong: 108.46, twitches: 108.76, pick: 109.28, right: 109.62, one: 109.96, understand: 110.1,
  thats: 110.98, special: 111.56, power: 112.28,
  /** first word of chorus 2 ("AND"): the verse holds the screen until just before it */
  ch2: 113.32,
};
/** each cut leads its line's first word by (s) */
const CUT_LEAD = 0.06;
/** balance: the push through the brain lasts this long from the section start */
const BAL_PUSH = 1.0;
/** balance: the whale brain lands this long before "size" (so the thud is on the word) */
const WHALE_LEAD = 0.02;
/** balance: the plate starts flipping this long after "wiring" */
const PLATE_LAG = 0.0;
/** balance: the beam starts its swing to the human this long before "made" */
const MADE_LEAD = 0.1;
/** the base grade for the bright board */
const GRADE = { exposure: 0.74, bloom: 0.14, halation: 0.1, vignette: 0.45, contrast: 1.15, grain: 0.045, saturation: 1.0, gamma: 0.92 };
/** where each set stands on the table */
const AT = {
  balance: new THREE.Vector3(-3.4, 0, 2.6),
  river: new THREE.Vector3(1.2, 0, 1.6),
};
/** river: the stick leaves the beaver's arms this long before "dam" */
const STICK_FLIGHT = 0.36;
/** river: each stamp falls for this long and lands on its word ("trade", "done") */
const STAMP_FALL = 0.12;

// ---------------------------------------------------------------- timing
interface Times {
  start: number;
  end: number;
  w: Record<keyof typeof FB, number>;
  cut: { river: number; tiles: number; town: number; routes: number; hand: number; power: number };
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
function timesFor(ctx: SectionCtx): Times {
  const c = ctx.clock;
  const sec = c.sec(ctx.id);
  const L = c.linesIn(ctx.id);
  const Lc2 = c.linesIn('ch2');
  /** a word's onset, found by its line's opening words and its own text (nth occurrence) */
  const word = (lineStart: string, text: string, fb: number, nth = 0, lines = L) => {
    const l = lines.find((x) => norm(x.text).startsWith(lineStart));
    if (!l) return fb;
    const hits = l.words.filter((w) => norm(w.text) === text);
    return hits[nth]?.t0 ?? fb;
  };
  const w = {
    size: word('itaint', 'size', FB.size),
    wiring: word('itaint', 'wiring', FB.wiring),
    made: word('itaint', 'made', FB.made),
    beaver: word('beaver', 'beaver', FB.beaver),
    dam: word('beaver', 'dam', FB.dam),
    genes: word('beaver', 'genes', FB.genes),
    wrote: word('beaver', 'wrote', FB.wrote),
    trade: word('beaver', 'trade', FB.trade),
    human: word('human', 'human', FB.human),
    sees: word('human', 'sees', FB.sees),
    dam2: word('human', 'dam', FB.dam2),
    figures: word('human', 'figures', FB.figures),
    done: word('human', 'done', FB.done),
    now: word('nowweredamming', 'now', FB.now),
    damming: word('nowweredamming', 'damming', FB.damming),
    rivers: word('nowweredamming', 'rivers', FB.rivers),
    catching: word('nowweredamming', 'catching', FB.catching),
    sun: word('nowweredamming', 'sun', FB.sun),
    two: word('twomoves', 'two', FB.two),
    game: word('twomoves', 'game', FB.game),
    predict: word('twomoves', 'predict', FB.predict),
    steer: word('twomoves', 'steer', FB.steer),
    predict2: word('predictknow', 'predict', FB.predict2),
    yellow: word('predictknow', 'yellow', FB.yellow),
    appear: word('predictknow', 'appear', FB.appear),
    steer2: word('steerfind', 'steer', FB.steer2),
    road: word('steerfind', 'road', FB.road),
    airport: word('steerfind', 'airport', FB.airport),
    nerve: word('steerfind', 'nerve', FB.nerve),
    hand: word('steerfind', 'hand', FB.hand),
    zillion: word('zillion', 'zillion', FB.zillion),
    wrong: word('zillion', 'wrong', FB.wrong),
    twitches: word('zillion', 'twitches', FB.twitches),
    pick: word('zillion', 'pick', FB.pick),
    right: word('zillion', 'right', FB.right),
    one: word('zillion', 'one', FB.one),
    understand: word('zillion', 'understand', FB.understand),
    thats: word('thatsthespecial', 'thats', FB.thats),
    special: word('thatsthespecial', 'special', FB.special),
    power: word('thatsthespecial', 'power', FB.power),
    ch2: Lc2[0]?.words[0]?.t0 ?? FB.ch2,
  };
  return {
    start: c.T(sec.bar),
    end: w.ch2 - 0.12,
    w,
    cut: {
      river: w.beaver - CUT_LEAD,
      tiles: w.two - CUT_LEAD,
      town: w.predict2 - CUT_LEAD,
      routes: w.steer2 - CUT_LEAD,
      hand: w.nerve - CUT_LEAD,
      power: w.understand + 0.32,
    },
  };
}
type Shot = 'balance' | 'river' | 'tiles' | 'town' | 'routes' | 'hand' | 'power';
function shotAt(T: Times, t: number): Shot {
  const c = T.cut;
  if (t < c.river) return 'balance';
  if (t < c.tiles) return 'river';
  if (t < c.town) return 'tiles';
  if (t < c.routes) return 'town';
  if (t < c.hand) return 'routes';
  if (t < c.power) return 'hand';
  return 'power';
}

// ---------------------------------------------------------------- the sets
interface Sets {
  world: World;
  balance: Balance;
  river: River;
}
let S: Sets | null = null;
let TT: Times | null = null;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** camera keys: Catmull-Rom through positions and targets, time-mapped per segment */
interface Key {
  t: number;
  p: THREE.Vector3;
  q: THREE.Vector3;
  fov: number;
}
function keyCam(keys: Key[], t: number) {
  const n = keys.length;
  let i = 0;
  while (i < n - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1];
  const u = clamp01((t - a.t) / Math.max(1e-4, b.t - a.t));
  const p0 = keys[Math.max(0, i - 1)], p3 = keys[Math.min(n - 1, i + 2)];
  const cr = (v0: THREE.Vector3, v1: THREE.Vector3, v2: THREE.Vector3, v3: THREE.Vector3) => {
    const u2 = u * u, u3 = u2 * u;
    return new THREE.Vector3(
      0.5 * (2 * v1.x + (-v0.x + v2.x) * u + (2 * v0.x - 5 * v1.x + 4 * v2.x - v3.x) * u2 + (-v0.x + 3 * v1.x - 3 * v2.x + v3.x) * u3),
      0.5 * (2 * v1.y + (-v0.y + v2.y) * u + (2 * v0.y - 5 * v1.y + 4 * v2.y - v3.y) * u2 + (-v0.y + 3 * v1.y - 3 * v2.y + v3.y) * u3),
      0.5 * (2 * v1.z + (-v0.z + v2.z) * u + (2 * v0.z - 5 * v1.z + 4 * v2.z - v3.z) * u2 + (-v0.z + 3 * v1.z - 3 * v2.z + v3.z) * u3),
    );
  };
  return { p: cr(p0.p, a.p, b.p, p3.p), q: cr(p0.q, a.q, b.q, p3.q), fov: lerp(a.fov, b.fov, smooth(u)) };
}

// ---------------------------------------------------------------- shot: balance
function poseBalance(ctx: SectionCtx, T: Times, t: number, k: number, n: number) {
  const B = S!.balance;
  const w = T.w;
  const P = ctx.cin.portrait;
  const land = w.size - WHALE_LEAD;
  const fall = 0.42;
  const dropU = seg(t, land - fall, land);
  const whaleDrop = t < land - fall ? 0 : dropU * dropU; // gravity
  const squash = hit(t, land, 0.07) * (t >= land ? 1 : 0);
  // beam: human side down at first; the whale thuds it down; "made" swings it to the human
  const tipW = 0.2;
  const b1 = (tt: number) => (tt < land ? -0.1 : lerp(-0.1, tipW, spring(tt, land, 2.2, 0.32)));
  const madeT = w.made - MADE_LEAD;
  const beam = t < madeT ? b1(t) : lerp(b1(madeT), -0.22, spring(t, madeT, 2.4, 0.3));
  const flip = easeInOutCubic(seg(t, w.wiring + PLATE_LAG, w.wiring + PLATE_LAG + 0.38));
  const lit = 0.25 + 0.75 * smooth(seg(t, w.wiring - 0.05, w.wiring + 0.3)) + 0.6 * hit(t, w.made, 0.35);
  B.root.position.copy(AT.balance);
  B.pose({ t, beam, whaleDrop, squash, flip, lit });
  // camera: through the brain (continuing chorus 1's push) and out, round to the front
  const H = B.humanCenter.clone().add(AT.balance);
  const O = AT.balance;
  const t0 = T.start;
  const dir = V(0.42, 0.3, 1).normalize();
  const keys: Key[] = [
    { t: t0, p: H.clone().addScaledVector(dir, 0.3), q: H.clone(), fov: 38 },
    { t: t0 + 0.35, p: H.clone().addScaledVector(dir, 0.33), q: H.clone(), fov: 38 },
    { t: t0 + BAL_PUSH, p: H.clone().addScaledVector(dir, 0.62), q: H.clone().add(V(-0.06, -0.01, 0)), fov: 37 },
    { t: land + 0.15, p: O.clone().add(V(0.42, 0.82, 1.75)), q: O.clone().add(V(0.0, 0.56, 0)), fov: 33 },
    { t: w.made, p: O.clone().add(V(0.22, 0.8, 2.15)), q: O.clone().add(V(0.0, 0.58, 0)), fov: 32 },
    { t: T.cut.river + 0.2, p: O.clone().add(V(0.16, 0.78, 2.05)), q: O.clone().add(V(0.0, 0.58, 0)), fov: 32 },
  ];
  const cam = keyCam(keys, t);
  const sh = shake(t * 9, 0.006 * (hit(t, land, 0.18) + hit(t, w.made, 0.18)), 3);
  cam.p.add(sh);
  const fov = P ? cam.fov * 1.55 : cam.fov;
  const inside = t < t0 + BAL_PUSH * 0.4;
  // focus: the fibres, then the human brain, the whale as it lands, the whole balance from "wiring"
  const dH = cam.p.distanceTo(H);
  const dW = cam.p.distanceTo(B.whaleCenter.clone().add(AT.balance));
  const dC = cam.p.distanceTo(O.clone().add(V(0.1, 0.62, 0)));
  let focus = dH - 0.1;
  focus = lerp(focus, dW, smooth(seg(t, land - 0.25, land)));
  focus = lerp(focus, dC, smooth(seg(t, w.wiring, w.wiring + 0.4)));
  ctx.cin.shot(cam.p, cam.q, { fov, focus, aperture: inside ? 0.006 : 0.012 });
  S!.world.aimKey(O.clone().add(V(0, 0.4, 0)), 1.4, k, n);
  ctx.cin.grade.exposure = GRADE.exposure * (0.75 + 0.25 * smooth(seg(t, t0, t0 + BAL_PUSH * 0.7)));
}

// ---------------------------------------------------------------- shot: the river (beaver, human, works)
type RiverPhase = 'beaver' | 'human' | 'works';
function riverPhase(T: Times, t: number): RiverPhase {
  if (t < T.w.human - CUT_LEAD) return 'beaver';
  if (t < T.w.now - CUT_LEAD) return 'human';
  return 'works';
}
function riverState(T: Times, t: number) {
  const w = T.w;
  const stampP = (at: number) => (t < at - STAMP_FALL ? 0 : t < at ? smooth(seg(t, at - STAMP_FALL, at)) * 0.9 : 1);
  return {
    t,
    stick: seg(t, w.dam - STICK_FLIGHT, w.dam),
    nod: hit(t, w.dam - 0.3, 0.25) * (t > w.dam - 0.3 ? 1 : 0) + smooth(seg(t, w.dam - 0.5, w.dam - 0.3)) * (t < w.dam - 0.3 ? 1 : 0),
    helix: easeOutExpo(seg(t, w.dam + 0.05, w.genes)),
    genes: seg(t, w.genes, w.wrote + 0.1),
    tape: easeInOutCubic(seg(t, w.wrote - 0.05, w.trade - 0.1)),
    stamp: stampP(w.trade),
    sees: easeInOutCubic(seg(t, w.sees, w.dam2)),
    card: Math.max(0, Math.min(1.08, spring(t, w.dam2 - 0.12, 2.6, 0.45))),
    sketch: seg(t, w.figures - 0.1, w.done - 0.05),
    learned: stampP(w.done),
    dam: Math.max(0, spring(t, w.damming - 0.12, 2.0, 0.42)),
    water: easeInOutCubic(seg(t, w.rivers - 0.15, w.rivers + 0.55)),
    plant: easeOutExpo(seg(t, w.rivers, w.catching + 0.15)),
    panels: seg(t, w.catching - 0.05, w.sun),
    sun: smooth(seg(t, w.sun - 0.1, w.sun + 0.05)) * (0.55 + 0.45 * hit(t, w.sun, 0.35)),
    power: smooth(seg(t, w.sun, w.sun + 0.35)),
  };
}
function poseRiver(ctx: SectionCtx, T: Times, t: number, k: number, n: number) {
  const R = S!.river;
  const w = T.w;
  const P = ctx.cin.portrait;
  const ph = riverPhase(T, t);
  const st = riverState(T, t);
  R.root.position.copy(AT.river);
  R.pose({ ...st, near: true, works: ph === 'works' || t > w.now - 0.3 });
  const O = AT.river;
  const L = (x: number, y: number, z: number) => O.clone().add(V(x, y, z));
  // beaver → human is one eased pan (Catmull-Rom keys); the works are a separate crane
  const kHumanEnd: Key = { t: w.done, p: L(0.38, 0.37, 1.38), q: L(0.3, 0.32, 0.3), fov: 33 };
  const keys: Key[] = [
    { t: T.cut.river, p: L(0.16, 0.12, 0.72), q: L(-0.06, 0.1, 0.2), fov: 30 },
    { t: w.dam + 0.15, p: L(0.12, 0.15, 0.78), q: L(-0.06, 0.13, 0.2), fov: 30 },
    { t: w.wrote + 0.05, p: L(0.12, 0.39, 1.26), q: L(0.1, 0.35, 0.24), fov: 32 },
    { t: w.trade + 0.25, p: L(0.13, 0.4, 1.2), q: L(0.11, 0.36, 0.24), fov: 32 },
    { t: w.human + 0.4, p: L(0.34, 0.36, 1.5), q: L(0.3, 0.31, 0.3), fov: 33 },
    kHumanEnd,
    { ...kHumanEnd, t: w.now },
  ];
  let cam = keyCam(keys, t);
  if (ph === 'works') {
    // crane: up and back from the human to the whole works (quadratic Bézier, eased)
    const u = easeInOutCubic(seg(t, w.now - CUT_LEAD, w.sun + 0.35));
    const A = kHumanEnd.p, Bp = L(2.2, 1.3, 2.3), Cp = L(4.1, 1.05, 1.0);
    const Aq = kHumanEnd.q, Bq = L(1.4, 0.25, 0.1), Cq = L(2.15, 0.22, 0.0);
    const bez = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => a.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(c, u * u);
    cam = { p: bez(A, Bp, Cp), q: bez(Aq, Bq, Cq), fov: lerp(33, 36, u) };
  }
  cam.p.add(shake(t * 8, 0.004 * (hit(t, w.dam, 0.15) + hit(t, w.trade, 0.15) + hit(t, w.done, 0.15) + 2 * hit(t, w.damming, 0.2)), 5));
  const fov = P ? cam.fov * 1.5 : cam.fov;
  const focusOn = ph === 'beaver' ? (t < w.genes ? L(-0.1, 0.12, 0.25) : L(0.05, 0.3, 0.25)) : ph === 'human' ? L(0.3, 0.3, 0.32) : L(1.2, 0.25, 0);
  ctx.cin.shot(cam.p, cam.q, { fov, focus: cam.p.distanceTo(focusOn), aperture: ph === 'works' ? 0.01 : 0.005 });
  if (ph === 'works') S!.world.aimKey(L(1.5, 0.2, 0), 2.4, k, n);
  else S!.world.aimKey(L(0.2, 0.2, 0.2), 0.9, k, n);
}

// ---------------------------------------------------------------- pose dispatcher
function pose(ctx: SectionCtx, t: number, k: number, n: number) {
  const T = TT!;
  const s = shotAt(T, t);
  const W = S!.world;
  ctx.cin.scene.background = new THREE.Color(0x0b0806);
  const g = ctx.cin.grade;
  g.exposure = GRADE.exposure;
  g.bloom = GRADE.bloom;
  g.halation = GRADE.halation;
  g.vignette = GRADE.vignette;
  g.contrast = GRADE.contrast;
  g.grain = GRADE.grain;
  g.saturation = GRADE.saturation;
  g.gamma = [GRADE.gamma, GRADE.gamma, GRADE.gamma];
  g.bloomRadius = 0.7;
  S!.balance.root.visible = s === 'balance';
  S!.river.root.visible = s === 'river';
  W.root.visible = true;
  if (s === 'balance') poseBalance(ctx, T, t, k, n);
  else if (s === 'river') poseRiver(ctx, T, t, k, n);
  else {
    // not built yet: a wide of the table
    ctx.cin.shot(V(0, 6, 9), V(0, 0, 0), { fov: 40, aperture: 0 });
    W.aimKey(V(0, 0, 0), 7, k, n);
  }
}

// ---------------------------------------------------------------- HUD
/** a callout chip in ink for the bright board (tracks a world point) */
function inkCallout(ctx: SectionCtx, world: THREE.Vector3, dx: number, dy: number, label: string, sub: string, a: number, k = 1.5) {
  if (a <= 0.01) return;
  const p = ctx.cin.project(world);
  if (!p.visible) return;
  callout(ctx.cin.hud, p.x, p.y, 10 * k, p.x + dx, p.y + dy, label, sub, a, '#1F3F99', k);
}
function hudDraw(ctx: SectionCtx, t: number) {
  const c = ctx.cin.hud;
  const T = TT!;
  const s = shotAt(T, t);
  if (s === 'river') {
    const w = T.w;
    const R = S!.river;
    const O = AT.river;
    const ph = riverPhase(T, t);
    const P = ctx.cin.portrait;
    if (ph === 'beaver') inkCallout(ctx, R.at.helixTop.clone().add(O).add(V(0, -0.12, 0)), P ? -150 : -220, -40, V2.beaver.genes, '', smooth(seg(t, w.genes, w.genes + 0.2)) * (1 - seg(t, T.w.human - 0.3, T.w.human - 0.1)));
    if (ph === 'works') {
      const a1 = smooth(seg(t, w.damming + 0.2, w.damming + 0.45));
      inkCallout(ctx, R.at.bigDam.clone().add(O), P ? -140 : -200, -90, V2.works.dam, '', a1);
      inkCallout(ctx, R.at.plant.clone().add(O), P ? 60 : 140, 70, V2.works.plant, '', smooth(seg(t, w.rivers + 0.3, w.rivers + 0.55)));
      inkCallout(ctx, R.at.solar.clone().add(O), P ? -60 : -160, -110, V2.works.solar, '', smooth(seg(t, w.catching + 0.2, w.catching + 0.45)));
      const ca = smooth(seg(t, w.sun - 0.1, w.sun + 0.15));
      if (ca > 0.01) {
        c.save();
        c.globalAlpha = ca;
        c.font = '600 22px "Martian Mono"';
        c.textAlign = 'center';
        c.fillStyle = '#18140F';
        c.fillText(V2.works.caption, ctx.cin.W / 2, P ? ctx.cin.H * 0.2 : 150);
        c.restore();
      }
    }
  }
  const a = smooth(seg(t, T.start, T.start + 0.5));
  // over the dark hall (low shots) the slate is bone; over the board (top-down shots), ink
  const dark = s === 'balance' || s === 'river' || s === 'tiles';
  c.save();
  c.globalAlpha = a;
  c.fillStyle = dark ? 'rgba(236,230,216,0.7)' : 'rgba(24,20,15,0.72)';
  c.font = '500 15px "Martian Mono"';
  c.fillText(SHARED.slate.toUpperCase(), 64, 72);
  c.fillStyle = dark ? 'rgba(111,160,255,0.9)' : 'rgba(31,63,153,0.85)';
  c.fillText(V2.chapter, 64, 96);
  c.restore();
}

const section: CinemaSection = {
  async setup(ctx) {
    const t0 = performance.now();
    await loadFonts();
    const world = buildWorld(ctx.cin.renderer, ctx.cin.lensUniforms);
    ctx.group.add(world.root);
    const balance = buildBalance(ctx.cin.lensUniforms);
    ctx.group.add(balance.root);
    const river = buildRiver();
    ctx.group.add(river.root);
    S = { world, balance, river };
    TT = timesFor(ctx);
    console.warn(`[v2] setup ${(performance.now() - t0).toFixed(0)} ms`);
  },
  update(ctx, sub) {
    if (!S || !TT) return;
    pose(ctx, sub.t, sub.k, sub.n);
  },
  hud(ctx, t) {
    if (!S || !TT) return;
    hudDraw(ctx, t);
  },
  samples(_ctx, t) {
    if (!TT) return 10;
    const s = shotAt(TT, t);
    return s === 'balance' && t < TT.start + BAL_PUSH ? 16 : 12;
  },
  shutter(_ctx, t) {
    if (!TT) return 0.5;
    const s = shotAt(TT, t);
    // the crane to the works is a long fast move: a shorter shutter keeps it from smearing
    if (s === 'river' && riverPhase(TT, t) === 'works') return 0.3;
    return 0.5;
  },
  lyrics(ctx, t) {
    const P = ctx.cin.portrait;
    if (!TT) return { theme: 'paper' };
    if (t < TT.start + BAL_PUSH * 0.6) return { theme: 'night', place: P ? 0.84 : 'low' };
    return { theme: 'paper', place: P ? 0.86 : 'low' };
  },
};
export default section;
