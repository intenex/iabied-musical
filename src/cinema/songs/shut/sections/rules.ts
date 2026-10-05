import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { RALLY } from '../look.ts';
import { SHARED, C_RULES } from '../copy.ts';
import { seg, smooth, easeInOutCubic, easeOutBack, hit, shake } from '../../../kit/anim.ts';
import { INK, DOWN, CARD_GRADE, cardsEye, type Layer, type Picture } from '../../../heroes/sd-cards.ts';
import { countTimes, unwatchedAt, type CountTimes } from '../../../heroes/sd-map.ts';
import { rulesTimes, type RulesTimes } from './c-time.ts';
import { CWorld } from './c-world.ts';
import { NORTH_U, FAR_U, stands, racksPic, garagePic, verdictPic, pagePic, regionFov, type Stands } from './c-pics.ts';

/**
 * RULES · ≈79.94–92.22 · EVERY RACK COUNTED; NINE IN YOUR GARAGE; DON'T PUBLISH (builder C). Storyboard:
 * docs/storyboard-18.md › RULES. Brief: docs/book/18-shut-it-down.md (Ch. 13: every chip that could train or run a
 * smarter AI gathered where watchers from several treaty powers count it; the line set low at eight of 2024's top
 * chips, nine unwatched illegal, because nobody knows the fatal number; publishing more efficient and powerful AI
 * techniques made illegal). The chips are counted and watched, never smashed.
 * Shots (chosen on the frame time, moving on sub.t):
 *   R1 racks   start → "count" − 0.02     the money shot from the west stand: the east stand draws a datacenter, a
 *                                        row of server racks in chip blue on "chips"; watchers from many nations
 *                                        (seal colours) walk in round them on "watchers"; from "rival" they number
 *                                        the racks one by one
 *   R2 count   → "Nine" − 0.1             the board from a crane over the north end of the field: EVERY RACK
 *                                        COUNTED BY WATCHERS FROM RIVAL NATIONS on "count"
 *   R3 garage  → "Illegal" − 0.05         the south stand's platform on the north end and the board over it: a
 *                                        garage, door up, eight finned datacenter chips on a shelf each tagged FINE;
 *                                        the ninth slides in on "Nine"; 8 TOP AI CHIPS (2024'S BEST) on "chips"; a
 *                                        red ring snaps round the shelf on "unwatched?"
 *   R4 silence → "A" − 0.1                the band stops dead: the north end flips NINE, UNWATCHED: / ILLEGAL on
 *                                        "Illegal"; the board's caption in red; NOBODY KNOWS THE FATAL NUMBER, SO THE
 *                                        LINE IS SET LOW on "flat"; the camera holds almost still
 *   R5 recipe  → end                     the money shot: the east stand draws a journal page, RECIPE: A SMARTER AI,
 *                                        typed in row by row; on "publish" a red stamp slams down across it in one
 *                                        flip: DO NOT PUBLISH
 * Words: copy.ts › C_RULES (the facts SHARED.rules). Times: c-time.ts › rulesTimes. Edit map: ../EDIT.md › C.
 */

// ---------------------------------------------------------------- tweakables
/** R1 / R5: the money shot from the west stand's platform (lift m, fov deg) and its slow push (m) */
const MONEY = { lift: 4.5, aimY: 6, fov: 21, pfov: 42, push: 6 };
/** R1: the racks flip in from the centre on "chips" (s); the watchers walk in over (s from "watchers"); the racks
 *  are numbered from "rival" to "rack" + RACK_TAIL */
const RACK_IN = 0.45;
const WATCH_DUR = 0.9;
const RACK_TAIL = 0.15;
/** R2: the crane over the north end of the field, on the board (world, deg) */
const CRANE = { pos: new THREE.Vector3(6, 31, -74), ppos: new THREE.Vector3(3, 30, -66), aimY: 2.6, paimY: 4.6, fov: 15.5, pfov: 27, push: 3 };
/** R3–R4: the south platform on the north end and the board (fov deg, aim height), the push into the silence */
/** R3–R4: the south platform on the north end (its lens fitted to the picture: regionFov), aimed this high (m) */
const NORTH_SHOT = { tgtY: 22.5 };
/** R3: the ninth chip's slide (s from "Nine") and the ring's snap (s from "unwatched") */
const NINE_DUR = 0.5;
const RING_DUR = 0.22;
/** R5: the page typed in from "recipe" to "Don't" − TYPE_TAIL; the stamp lands on "publish" */
const TYPE_TAIL = 0.1;
/** board cues: after their words (s) */
const CUE = { racks: 0.1, eight: 0.12, nine: 0.0, why: 0.08 };

// ---------------------------------------------------------------- state
let T: RulesTimes;
let CT: CountTimes;
let W: CWorld;
let VERDICT: Picture;
/** the stands' regions for this aspect (9:16 draws on the middle of each stand) */
let ST: Stands;
const cache = new Map<string, Picture>();
function cached(key: string, make: () => Picture) {
  let p = cache.get(key);
  if (!p) {
    p = make();
    cache.set(key, p);
  }
  return p;
}

type Shot = 'racks' | 'count' | 'garage' | 'silence' | 'recipe';
function shotAt(ft: number): Shot {
  if (ft < T.count - 0.02) return 'racks';
  if (ft < T.nine - 0.1) return 'count';
  if (ft < T.illegal - 0.05) return 'garage';
  if (ft < T.a - 0.1) return 'silence';
  return 'recipe';
}

/** the pictures as a function of frame time (quantised so a picture only changes on a step) */
const racksAt = (t: number) => {
  const w = Math.round(smooth(seg(t, T.watchers, T.watchers + WATCH_DUR)) * 7) / 7;
  // the counting's progress, quantised to twelfths (racksPic numbers as many of its racks as that reaches)
  const counted = t < T.rival ? 0 : Math.max(0.001, Math.floor(seg(t, T.rival, T.rack + RACK_TAIL) * 12) / 12);
  return cached(`racks/${w}/${counted}`, () => racksPic(W.cards, ST.FAR, { watchers: w, counted }, 'shut/rules/racks'));
};
const garageAt = (t: number) => {
  const nine = Math.round(easeOutBack(seg(t, T.nine, T.nine + NINE_DUR), 1.2) * 12) / 12;
  const ring = Math.round(seg(t, T.unwatched, T.unwatched + RING_DUR) * 8) / 8;
  return cached(`garage/${nine}/${ring}`, () => garagePic(W.cards, ST.NORTH, { nine, ring }, { fine: C_RULES.fine, garage: C_RULES.garage }, 'shut/rules/garage'));
};
const pageAt = (t: number) => {
  const typed = Math.round(seg(t, T.recipe, T.dont - TYPE_TAIL) * 18) / 18;
  const stamp = t >= T.publish;
  return cached(`page/${typed}/${stamp}`, () => pagePic(W.cards, ST.FAR, { typed, stamp }, { recipe: C_RULES.recipe, stamp: C_RULES.stamp }, 'shut/rules/page'));
};

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Cam = { p: THREE.Vector3; tg: THREE.Vector3; fov: number; ap: number; near?: number };

function camera(id: Shot, t: number, P: boolean): Cam {
  const south = cardsEye(NORTH_U.uc);
  const northZ = W.board.world(0, 0, 0).z + 12;
  const money = () => {
    const eye = cardsEye(FAR_U.uc).add(V(0, MONEY.lift, 0));
    const tg = W.cards.regionCentre(ST.FAR).add(V(0, MONEY.aimY, 0));
    return { eye, tg };
  };
  switch (id) {
    case 'racks': {
      const { eye, tg } = money();
      const u = smooth(seg(t, T.start, T.count));
      return { p: eye.clone().lerp(tg, (MONEY.push / eye.distanceTo(tg)) * u), tg, fov: regionFov(W.cards, ST.FAR, eye, P ? 9 / 16 : 16 / 9, P ? 1.06 : 1.04, tg), ap: 0, near: 0.5 };
    }
    case 'count': {
      const u = smooth(seg(t, T.count, T.nine));
      const p0 = P ? CRANE.ppos : CRANE.pos;
      const tg = W.board.world(0, P ? CRANE.paimY : CRANE.aimY, 0);
      return { p: p0.clone().lerp(tg, (CRANE.push / p0.distanceTo(tg)) * u), tg, fov: P ? CRANE.pfov : CRANE.fov, ap: 0, near: 0.5 };
    }
    case 'garage': {
      const u = smooth(seg(t, T.nine, T.illegal));
      const tg = V(0, NORTH_SHOT.tgtY + 0.5 * u, northZ);
      return { p: south, tg, fov: regionFov(W.cards, ST.NORTH, south, P ? 9 / 16 : 16 / 9, P ? 1.13 : 1.05, tg) * (1 - 0.03 * u), ap: 0, near: 0.5 };
    }
    case 'silence': {
      // held all but still in the silence: the slowest push
      const u = easeInOutCubic(seg(t, T.illegal - 0.05, T.a));
      const pf = regionFov(W.cards, ST.NORTH, south, P ? 9 / 16 : 16 / 9, P ? 1.13 : 1.05, V(0, NORTH_SHOT.tgtY + 0.5, northZ));
      const f0 = pf * 0.97;
      const f1 = pf * 0.93;
      return { p: south, tg: V(0, NORTH_SHOT.tgtY + 0.5 + 1.5 * u, northZ), fov: f0 + (f1 - f0) * u, ap: 0, near: 0.5 };
    }
    case 'recipe': {
      const { eye, tg } = money();
      const u = smooth(seg(t, T.a, T.end));
      return { p: eye.clone().lerp(tg, (MONEY.push / eye.distanceTo(tg)) * u), tg, fov: regionFov(W.cards, ST.FAR, eye, P ? 9 / 16 : 16 / 9, P ? 1.06 : 1.04, tg), ap: 0, near: 0.5 };
    }
  }
}

/** every card in the bowl at frame time ft */
function cardFrame(ft: number) {
  const layers: Layer[] = [
    // R1: the datacenter on the east stand, the watchers, the counting (only changed cards flip)
    { t0: T.chips, region: ST.FAR, picture: (t) => racksAt(t), flip: { kind: 'ripple', at: [0.5, 0.5], dur: RACK_IN }, clean: true },
    // R3: the garage on the north end
    { t0: T.top, region: ST.NORTH, picture: (t) => garageAt(t), flip: { kind: 'wipe', dir: 'right', dur: 0.45 }, clean: true },
    // R4: the verdict in the silence, in one flip
    { t0: T.illegal, region: ST.NORTH, picture: VERDICT, flip: { kind: 'cut', jitter: 0.04 }, clean: true, tight: true },
    // R5: the journal page on the east stand, typed in; the stamp in one flip on "publish"
    { t0: T.a, region: ST.FAR, picture: (t) => pageAt(t), flip: { kind: 'rows', dir: 'down', dur: 0.5 }, clean: true },
  ];
  return { base: DOWN, layers, lights: { level: 1 } };
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = rulesTimes(ctx);
    ST = stands(ctx.cin.portrait);
    CT = countTimes(ctx.clock);
    W = await CWorld.create(ctx, 'rules');
    VERDICT = verdictPic(W.cards, ST.NORTH, C_RULES.nineHead, C_RULES.illegal, 'shut/rules/verdict');
    // the board: chorus 1's count up; the rules' captions
    const B = W.board;
    B.set('head', C_RULES.head, { tone: 'yellow' }).set('line1', null).set('line2', null).set('cap', null).set('next', null);
    B.set('nameL', SHARED.count.watched).set('nameR', SHARED.count.unwatched);
    B.count((t) => unwatchedAt(t, CT), T.start, T.end, 'numR');
    B.count((t) => SHARED.count.steps[0] - unwatchedAt(t, CT), T.start, T.end, 'numL');
    B.drop('line1', C_RULES.racks, T.count + CUE.racks);
    B.drop('line2', C_RULES.eight, T.chips2 + CUE.eight);
    B.drop('cap', C_RULES.nine, T.illegal + CUE.nine, { ink: 'red' });
    B.drop('line1', C_RULES.whyLow, T.flat + CUE.why);
  },
  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const P = cin.portrait;
    const id = shotAt(ft);
    const c = camera(id, t, P);
    let k = 0;
    if (id === 'recipe') k += 0.25 * hit(t, T.publish, 0.12);
    if (id === 'silence') k += 0.05 * hit(t, T.illegal, 0.2);
    const pos = c.p.clone().add(shake(t, k, 9));
    cin.shot(pos, c.tg, { fov: c.fov, focus: pos.distanceTo(c.tg), aperture: c.ap });
    W.update(cin, ctx, sub, {
      stadium: { near: c.near ?? 0.2 },
      cards: cardFrame(ft),
      board: { level: 1 },
    });
    Object.assign(cin.grade, CARD_GRADE);
    // the stamp's hit: a breath of flash under the HUD
    cin.grade.flashUnder = 0.12 * hit(t, T.publish, 0.1);
    cin.grade.flashColor = [1, 0.85, 0.82];
  },
  hud(ctx, t) {
    if (!location.search.includes('cdebug')) return;
    const c = ctx.cin.hud;
    c.fillStyle = '#ffcc00';
    c.font = '600 28px monospace';
    c.fillText(`C rules · ${shotAt(t)} · ${t.toFixed(2)}`, 64, 64);
  },
  lyrics: (ctx, t): LyricLook => {
    const id = T ? shotAt(t) : 'racks';
    const P = ctx.cin.portrait;
    if (id === 'racks' || id === 'recipe') return { ...RALLY, place: 'high' };
    if (id === 'count') return { ...RALLY, place: P ? 0.86 : 'low' };
    return { ...RALLY, place: P ? 0.88 : 0.94 };
  },
};
export default section;
