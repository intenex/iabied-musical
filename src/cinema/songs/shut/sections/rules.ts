import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { RALLY } from '../look.ts';
import { SHARED, C_RULES } from '../copy.ts';
import { seg, smooth, easeOutBack, hit } from '../../../kit/anim.ts';
import { INK, DOWN, CLEAR, CARD_GRADE, cardsEye, type Layer, type Picture } from '../../../heroes/sd-cards.ts';
import { countTimes, unwatchedAt, type CountTimes } from '../../../heroes/sd-map.ts';
import { rulesTimes, type RulesTimes } from './c-time.ts';
import { CWorld } from './c-world.ts';
import { boardArc } from './b-cam.ts';
import { NORTH_U, FAR_U, stands, racksPic, garagePic, verdictPic, pagePic, regionFov, portraitView, seatWordFn, type Stands } from './c-pics.ts';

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
 *   R2 count   → "Nine" − 0.1             the board three-quarter from the field (COUNT_ARC): THE RULES and
 *                                        the count, on "count" (the lyric says the rule)
 *   R3 garage  → "Illegal" − 0.05         the south stand's platform on the north end and the board over it: a
 *                                        garage, door up, eight finned datacenter chips on a shelf each tagged FINE;
 *                                        the ninth slides in on "Nine"; 8 TOP AI CHIPS (2024'S BEST) on "chips"; a
 *                                        red ring snaps round the shelf on "unwatched?"
 *   R4 silence → "A" − 0.1                the band stops dead: the north end flips NINE, UNWATCHED: / ILLEGAL on
 *                                        "Illegal"; the board: NOBODY KNOWS THE FATAL NUMBER, SO THE LINE IS SET LOW
 *                                        on "flat"; the camera holds almost still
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
/**
 * R2: THE RULES and the count three-quarter from the field's north-east, the home angle of every board shot in the
 * film (b-cam `boardArc`): where on the face the camera aims (board metres, y up from the face's foot), the lens, and
 * the arc per aspect (yaw degrees off square-on, the swing toward it, distance and push in m, how far below the aim),
 * one slow dolly in from "count" to "Nine"; the whole face and its clock in frame, the north stand under its foot
 * (the lyric sits there). Sweep 7's ninth pass: from the crane over the north end it read square-on, a flat insert
 */
const COUNT_ARC = {
  land: { y: 4.6, fov: 36, arc: { yaw: 22, swing: 2.5, dist: 52, push: 2, below: 5 } },
  port: { y: 6.6, fov: 32, arc: { yaw: 18, swing: 2, dist: 104, push: 3, below: 8 } },
};
/** R3–R4 (16:9): the south platform on the north end, aimed this high (m); its lens is fitted to the picture
 *  (regionFov) at FIT_MARGIN and a push only ever eases from PUSH_FROM × that fit to the fit, so it never cuts a word */
const NORTH_SHOT = { tgtY: 21.2 };
const FIT_MARGIN = 1.06;
const PUSH_FROM = 1.05;
/** R3: the ninth chip's slide (s from "Nine") and the ring's snap (s from "unwatched") */
const NINE_DUR = 0.5;
const RING_DUR = 0.22;
/** R5: the page typed in from "recipe" to "Don't" − TYPE_TAIL; the stamp lands on "publish" */
const TYPE_TAIL = 0.1;
/** R3–R4 the garage and the silence: the lyric's place (a fraction of the height), under the north end in 16:9 and low
 *  over the pitch in 9:16, where the count's line already sits (round 3: 9:16 hung it 'high', over the board's plates) */
const NORTH_LYRIC = { land: 0.955, port: 0.86 };
/** R1 and R5 the money shots: the lyric's place. 16:9 hangs it 'high' in the sky over the east stand; 9:16 sets it low
 *  over the pitch, where R2–R4 already hold it (sweep 7, eleventh pass: 'high' laid the three-line lyric over the
 *  stand's top rows, the balcony band where 9:16 letters RECIPE, and the line jumped top → bottom at the R1 → R2 and
 *  R4 → R5 cuts; now the section holds one place in 9:16 from "Put" to "that.") */
const MONEY_LYRIC = { land: 'high' as const, port: 0.86 };
/** board cues: after their words (s) */
const CUE = { counted: 0.1, eight: 0.12, why: 0.08 };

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
// 9:16 letters every word in seat space (wordLayers) and the pictures carry none
let PORTRAIT = false;
const garageAt = (t: number) => {
  const nine = Math.round(easeOutBack(seg(t, T.nine, T.nine + NINE_DUR), 1.2) * 12) / 12;
  const ring = Math.round(seg(t, T.unwatched, T.unwatched + RING_DUR) * 8) / 8;
  return cached(`garage/${nine}/${ring}`, () => garagePic(W.cards, ST.NORTH, { nine, ring }, PORTRAIT ? null : { fine: C_RULES.fine, garage: C_RULES.garage }, 'shut/rules/garage'));
};
const pageAt = (t: number) => {
  const typed = Math.round(seg(t, T.recipe, T.dont - TYPE_TAIL) * 18) / 18;
  const stamp = t >= T.publish;
  return cached(`page/${typed}/${stamp}`, () => pagePic(W.cards, ST.FAR, { typed, stamp }, PORTRAIT ? null : { recipe: C_RULES.recipe, stamp: C_RULES.stamp, splits: C_RULES.splits, title: [C_RULES.recipeP, C_RULES.smarterP] }, 'shut/rules/page'));
};
/** 9:16's words, lettered in seat space band by band (built in setup) */
let WORDS: Layer[] = [];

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
  // 9:16: A's portrait camera in the opposite stand's balcony aisle, the stand's slice framed whole (a-cams › framed)
  if (P && id !== 'count') {
    const which = id === 'garage' || id === 'silence' ? 'north' : 'far';
    // (the garage and the silence are one framing and one push: a restart at "Illegal" popped the lens)
    const t0 = id === 'racks' ? T.start : id === 'garage' || id === 'silence' ? T.nine - 0.1 : T.a - 0.1;
    const t1 = id === 'racks' ? T.count : id === 'garage' || id === 'silence' ? T.illegal : T.end;
    const v = portraitView(which, smooth(seg(t, t0, t1)));
    return { p: v.pos, tg: v.target, fov: v.fov, ap: v.aperture, near: v.near };
  }
  /** a dolly toward tg by `push` m at progress u; the lens refitted at the camera's actual place, never tighter than the fit */
  const dolly = (eye: THREE.Vector3, tg: THREE.Vector3, u: number) => {
    const p = eye.clone().lerp(tg, (MONEY.push / eye.distanceTo(tg)) * u);
    return { p, tg, fov: regionFov(W.cards, ST.FAR, p, 16 / 9, FIT_MARGIN, tg), ap: 0, near: 0.5 };
  };
  switch (id) {
    case 'racks': {
      const { eye, tg } = money();
      return dolly(eye, tg, smooth(seg(t, T.start, T.count)));
    }
    case 'count': {
      const B = P ? COUNT_ARC.port : COUNT_ARC.land;
      const a = boardArc(W.board, { x: 0, y: B.y }, B.arc, smooth(seg(t, T.count, T.nine)));
      return { p: a.pos, tg: a.target, fov: B.fov, ap: 0, near: 0.5 };
    }
    case 'garage':
    case 'silence': {
      // a push from a little wide to the exact fit by "Illegal", then held still through the silence (one camera:
      // the silence's own push restarted 40% wide at the cut and popped the lens, the polish pass)
      const u = smooth(seg(t, T.nine, T.illegal));
      const tg = V(0, NORTH_SHOT.tgtY, northZ);
      const fit = regionFov(W.cards, ST.NORTH, south, 16 / 9, FIT_MARGIN, tg);
      return { p: south, tg, fov: fit * (PUSH_FROM + (1 - PUSH_FROM) * u), ap: 0, near: 0.5 };
    }
    case 'recipe': {
      const { eye, tg } = money();
      return dolly(eye, tg, smooth(seg(t, T.a, T.end)));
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
    // (9:16: the page's SMARTER AI line goes under the stamp when it lands)
    ...WORDS.map((L) => (L.seed === 911 && ft >= T.publish ? { ...L, fn: () => CLEAR } : L)),
  ];
  return { base: DOWN, layers, lights: { level: 1 } };
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = rulesTimes(ctx);
    ST = stands(ctx.cin.portrait);
    CT = countTimes(ctx.clock);
    W = await CWorld.create(ctx, 'rules');
    PORTRAIT = ctx.cin.portrait;
    VERDICT = PORTRAIT ? verdictPic(W.cards, ST.NORTH, null, null, 'shut/rules/verdict') : verdictPic(W.cards, ST.NORTH, C_RULES.nineHead, C_RULES.illegal, 'shut/rules/verdict');
    // 16:9 draws its words in the pictures (FINE with the garage: c-pics › garagePic)
    WORDS = [];
    if (PORTRAIT) {
      // the words in seat space, band by band (2 = the balcony, 1 = the lower tier's back, 0 = its front)
      const N = ST.NORTH;
      const F = ST.FAR;
      const w = (t0: number, R: typeof N, band: number, text: string, ink: number, bg?: number): Layer => ({ t0, region: R, fn: seatWordFn(W.cards, R, band, text, ink, { bg }), flip: { kind: 'cut', jitter: 0.03 }, clean: true });
      const ws = (t0: number, R: typeof N, band: number, text: string, ink: number): Layer => ({ t0, region: R, fn: seatWordFn(W.cards, R, band, text, ink, { splits: C_RULES.splits }), flip: { kind: 'cut', jitter: 0.03 }, clean: true });
      WORDS = [
        ...WORDS,
        // R3: the garage's sign, and 8 = FINE under the shelf (sweep 9: the bottom band stood empty, and the line between
        // fine and illegal was only on the board)
        w(T.top + 0.2, N, 2, C_RULES.garageP, INK.white),
        w(T.top + 0.2, N, 0, C_RULES.fine, INK.green),
        // R4: NINE, / UNWATCHED: / ILLEGAL, one per band, in one flip
        { ...w(T.illegal, N, 2, C_RULES.nineP, INK.black), tight: true },
        { ...w(T.illegal, N, 1, C_RULES.unwatchedP, INK.black), tight: true },
        { ...w(T.illegal, N, 0, C_RULES.illegal, INK.white), tight: true },
        // R5: the page's title; the stamp's two lines on "publish", white on the solid red stamp (spaced round the
        // aisles: C_RULES.splits)
        ws(T.a + 0.25, F, 2, C_RULES.recipeP, INK.black),
        { ...ws(T.recipe + 0.3, F, 1, C_RULES.smarterP, INK.black), seed: 911 },
        ws(T.publish, F, 1, C_RULES.stampP[0], INK.white),
        ws(T.publish, F, 0, C_RULES.stampP[1], INK.white),
      ];
    }
    // the board: chorus 1's count up; the rules' captions
    const B = W.board;
    B.set('head', C_RULES.head, { tone: 'yellow' }).set('line1', null).set('line2', null).set('cap', null).set('next', null);
    B.set('nameL', SHARED.count.watched).set('nameR', SHARED.count.unwatched);
    B.count((t) => unwatchedAt(t, CT), T.start, T.end, 'numR');
    B.count((t) => SHARED.count.steps[0] - unwatchedAt(t, CT), T.start, T.end, 'numL');
    B.drop('line1', C_RULES.counted, T.count + CUE.counted);
    B.drop('line2', C_RULES.eight, T.chips2 + CUE.eight);
    B.drop('line1', C_RULES.whyLow, T.flat + CUE.why);
  },
  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const P = cin.portrait;
    const id = shotAt(ft);
    const c = camera(id, t, P);
    // (no handheld shake on "publish" or "Illegal": the stamp's flip and its flash carry the hit; the lens holds)
    const pos = c.p.clone();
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
    if (id === 'racks' || id === 'recipe') return { ...RALLY, place: P ? MONEY_LYRIC.port : MONEY_LYRIC.land };
    // the count (R2): on the north stand under the board's foot, as v1's board questions (16:9 0.9: at 'low' the next
    // line's read-ahead lifted the two sung lines over the board's foot for R2's last 0.3 s)
    if (id === 'count') return { ...RALLY, place: P ? 0.86 : 0.9 };
    return { ...RALLY, place: P ? NORTH_LYRIC.port : NORTH_LYRIC.land };
  },
};
export default section;
