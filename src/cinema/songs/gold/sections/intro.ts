import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { BOOK, AFTER_LINE } from '../look.ts';
import { SHARED } from '../copy.ts';
import { GdBook, bookGrade, contactShadow, CANDLE_SHADE, type GdPage } from '../../../heroes/gd-book.ts';
import { GdFigure, preloadRoles } from '../../../heroes/gd-figures.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { minJerk, curveV3 } from '../../../kit/motion.ts';
import { introTimes, type IntroTimes } from './a-time.ts';
import { TownPlate, townFolk, townNote, townShade, TOWN_NOTE } from './a-town.ts';
import { drawTitlePage, paintTitlePage, TITLE_KING, TITLE_PLATE, drawTextPage, drawGatePlate, paintGatePlate, GATE_PLATE, drawBroadside, paintBroadside, BROADSIDE, RULE_BOX, SEAL_AT, WaxSeal, drawPurse, paintPurse, cutPurse, paintMarbled, drawMarbledVeins } from './intro-art.ts';

/**
 * INTRO (0 → 18.09; builder A). The sister tells it (spoken, the book's own letterpress on a slip):
 *   S0  0 → 1.26      the closed book on the desk by the candle; its cover swings open (COVER)
 *   S1  1.26 → 4.2    "Long ago, a King made a promise." the engraved title page; the King, printed flat atop its arch,
 *                     rises off the page on "King" and holds out his hand on "promise"
 *   S2  4.2 → 5.1     a page turn (TURN1) to the decree spread: the parable in type (left), the town gate (right)
 *   S3  5.1 → 7.98    "Whoever turns lead into gold gets a fortune." the broadside pasted on the gate: BY THE KING, the prize
 *   S4  7.98 → 9.9    "But the King hates frauds." down to the rule (red); the King's seal drops on "frauds"
 *   S5  9.9 → 12.4    "Whoever tries and fails, he hangs," on the rule clause
 *   S6  12.4 → 13.7   "…and their" pulling back to the whole broadside, its woodcut border of the town's people
 *   S7  13.7 → 14.6   a page turn (TURN2) on "whole hometown" to the town: its buildings and its people stand up
 *   S8  14.6 → 18.09  "…with them." the whole town; a reader's note writes itself under the plate
 *                     (SHARED.decree.note); a glide to the brother's workshop (v1 picks up from introEndCam)
 * Words: SHARED.book / SHARED.decree, A_INTRO (copy.ts). Art: intro-art.ts. Times: a-time.ts › introTimes.
 */

// ---------------------------------------------------------------- tweakables
/** the establishing shot holds still until this time (s), then moves in to the opening book */
const DESK_HOLD = 0.5;
/** the cover swings open over [COVER.t0, COVER.t1] (s) */
const COVER = { t0: 0.28, t1: 1.22 };
/** page turns: TURN1 starts this long before "Whoever" (4.56), TURN2 this long before "whole" (14.28); durations (s) */
const TURN1 = { lead: 0.34, dur: 0.86 };
const TURN2 = { lead: 0.62, dur: 0.92 };
/**
 * the curl of TURN2's leaf (sweep 7, pass 11): it carries the decree's pasted broadside (12.4 x 16.4 cm, with its seal)
 * on its face and the town's left-page folds on its back, so it turns as stiff card like the film's other pop-up leaves
 * (`POPUP_LEAF_CURL` in d-bridge.ts). With the usual curl (1) the flat broadside stood off the curling leaf and its edge
 * and seal showed through the leaf's back as a pink streak (9:16 14.30-14.37), and the town's flat gate fold on the back
 * crossed the leaf (14.30-14.50)
 */
const TURN2_CURL = 0;
/** the cut to the wide spread, this long after "promise" ends (s) */
const CUT1 = 0.12;
/** the King rises on "King" (lead before the word, duration), offers his purse on "promise", and folds flat before the turn */
const KING = { lead: 0.2, rise: 0.75, offer: 0.45, lowerLead: 0.42, lower: 0.34 };
/** the seal lands this long after "frauds" starts (the camera holds still: no kick) */
const SEAL = { after: 0.08 };
/** the town's folds stand up around the turn's landing: delay, duration, stagger per fold (s); folk: the free-standing
 *  people's lag behind the folds (s; a figure in front of a fold rises with it, TOWN_FOLK › fold in a-town.ts) */
const POPUP = { delay: -0.25, dur: 0.75, stagger: 0.08, folk: 0.3 };
/** the reader's note under the town writes itself after the line, while the camera holds on it (start after
 *  "them", duration); the camera reaches it NOTE.move s before it starts and leaves NOTE.hold s after it ends */
const NOTE = { after: 0.2, dur: 1.1, move: 0.45, hold: 0.15 };
/**
 * THE CAMERA (polish pass, the user's rule: hold still within a shot or make one slow, eased move; cut between
 * framings, never whip). The establishing shot breathes in; a cut on "Long" to the title page, on "King" to the
 * King; the turns are watched in the wide; one slow glide down the broadside from the prize to the rule; the town,
 * then a cut to the reader's note, held until v1's downbeat.
 *   pushes: the fraction of the way to the target a shot creeps in over its length (0 = still)
 *   cuts: s before the word they land on
 */
/** 9:16: the decree's three cards (0..1 of the frame's height): the first `top`, above the page, gone `gone` s after its
 *  last word (the page's running head rises under it as the camera glides down); the second at the `foot`, on the gate's
 *  planks; the third on the `planks` a little higher, clear of the plate's caption when the camera has pulled back. Each
 *  change of place comes `before` s ahead of the next card's first word. `&slip2=0`: all at 0.9, as before */
const DECREE_SLIP_P = { top: 0.05, foot: 0.9, planks: 0.83, before: 0.42, gone: 0.3 };
const DECREE_SLIP_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('slip2') === '0';
/** 16:9: the first card's place in the title page's close shot (0..1 of the frame; `&slip1=0`: at the foot, as before) */
const TITLE_SLIP = { place: 0.5, x: 0.86, width: 0.24 };
const TITLE_SLIP_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('slip1') === '0';
const CAM = { townCutP: 0.05, deskPush: 0.06, titlePush: 0.08, kingPush: 0.05, titleCut: 0.06, kingCut: 0.12, notePush: 0.05, ruleHoldUntil: 0.3, fullBack: 1.4, noteCut: 0.02 };
/** the lyric slip's size (the director: ~0.7 of the default) */
const SLIP_SCALE = 0.7;

// ---------------------------------------------------------------- state
let book: GdBook;
let town: TownPlate;
let king: GdFigure;
let seal: WaxSeal;
let folk: ReturnType<typeof townFolk>;
let purse: THREE.Mesh;
let T: IntroTimes;
const P: Record<string, THREE.Vector3> = {};

/** a camera looking at `target` from `dist` cm, `elev` degrees above the desk, `azim` degrees round from the reader */
export function view(target: THREE.Vector3, dist: number, elev: number, azim: number) {
  const e = (elev * Math.PI) / 180, a = (azim * Math.PI) / 180;
  return target.clone().add(new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(dist));
}
export interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap?: number;
}
export const lerpCam = (a: Cam, b: Cam, u: number): Cam => ({ pos: a.pos.clone().lerp(b.pos, u), tgt: a.tgt.clone().lerp(b.tgt, u), fov: a.fov + (b.fov - a.fov) * u, ap: (a.ap ?? 0.05) + ((b.ap ?? 0.05) - (a.ap ?? 0.05)) * u });

/** the shot list as camera poses (16:9 or 9:16) */
function cams(portrait: boolean) {
  const pf = portrait ? 1.5 : 1;
  // in 16:9 the broadside sits left of centre so the spoken slip can sit on the page margin to its right
  const off = (v: THREE.Vector3) => v.clone().add(new THREE.Vector3(portrait ? 0 : 3.6, 0, 0));
  return {
    // 9:16 can't hold the candle and the book side by side: it frames the closed book in the candle's pool
    desk: portrait ? { pos: view(P.bookClosed, 74, 30, 4), tgt: P.bookClosed, fov: 40, ap: 0.05 } : { pos: view(P.deskTgt, 100, 22, 2), tgt: P.deskTgt, fov: 34, ap: 0.05 },
    cover: { pos: view(P.titleMid, portrait ? 66 : 50, 52, 6), tgt: P.titleMid, fov: 34, ap: 0.08 },
    title: { pos: view(P.titleMid, portrait ? 58 : 42, 64, 2), tgt: P.titleMid, fov: 36, ap: 0.05 },
    // (sweep 8) 9:16 closer (22): the title's big letters, cut by the frame and half under the slip, are below the frame now
    king: { pos: view(P.titleKing, portrait ? 15.8 : 16, 30, 6), tgt: P.titleKing, fov: 34, ap: 0.05 },
    turn1: { pos: view(P.spread, portrait ? 96 : 70, 62, 0), tgt: P.spread, fov: 34, ap: 0.05 },
    head: { pos: view(P.bsHead, portrait ? 34 : 30, 68, 0), tgt: off(P.bsHead), fov: 30 * pf, ap: 0.04 },
    headEnd: { pos: view(P.bsPrize, portrait ? 32 : 28, 70, 0), tgt: off(P.bsPrize), fov: 30 * pf, ap: 0.04 },
    rule: { pos: view(P.bsRule, portrait ? 28 : 25, 66, -2), tgt: off(P.bsRule), fov: 30 * pf, ap: 0.04 },
    ruleEnd: { pos: view(P.bsRule, portrait ? 26 : 22, 64, -4), tgt: off(P.bsRule), fov: 30 * pf, ap: 0.05 },
    full: { pos: view(P.bsFull, portrait ? 46 : 40, 66, 0), tgt: off(P.bsFull), fov: 34 * pf, ap: 0.04 },
    turn2: { pos: view(P.spread, portrait ? 100 : 74, 60, 0), tgt: P.spread, fov: 34, ap: 0.05 },
    town: portrait ? { pos: view(P.townR, 58, 56, 0), tgt: P.townR, fov: 40, ap: 0.05 } : { pos: view(P.townMid, 66, 56, 0), tgt: P.townMid, fov: 34, ap: 0.05 },
    // (9:16: far enough back that the whole note, 18.8 cm, is in the frame's width)
    note: { pos: view(P.noteTgt, portrait ? 62 : 30, portrait ? 66 : 62, portrait ? 0 : -4), tgt: P.noteTgt.clone().add(new THREE.Vector3(portrait ? 0 : 3.0, 0, -2.6)), fov: 34, ap: 0.04 },
    // the last move: a slow push from the note toward the brother's workshop (v1 cuts to the spread on its downbeat)
    workshop: { pos: view(P.workshop, portrait ? 44 : 40, 46, -6), tgt: P.workshop, fov: 34, ap: 0.06 },
  } satisfies Record<string, Cam>;
}

/** the intro's last camera (v1 opens from it) */
export function introEndCam(portrait: boolean) {
  return cams(portrait).workshop;
}

/** cam moved toward its target by fraction k (k < 0 backs off) */
const pushIn = (c: Cam, k: number): Cam => ({ ...c, pos: c.tgt.clone().add(c.pos.clone().sub(c.tgt).multiplyScalar(1 - k)) });

function shotAt(ctx: SectionCtx, sub: SubFrame): Cam {
  const C = cams(ctx.cin.portrait);
  const ft = sub.frameT, t = sub.t;
  const seg = (a: number, b: number) => minJerk(clamp01((t - a) / (b - a)));
  const turn1 = T.whoever - TURN1.lead, land1 = turn1 + TURN1.dur;
  const turn2 = T.whole - TURN2.lead, land2 = turn2 + TURN2.dur;
  const v1 = ctx.clock.T(ctx.clock.sec('v1').bar);
  const n0 = T.themEnd + NOTE.after;
  // S0 the candle and the closed book while the cover swings open, breathing in
  const tTitle = T.long - CAM.titleCut;
  if (ft < tTitle) return pushIn(C.desk, CAM.deskPush * seg(0, tTitle));
  // S1 a cut to the title page on "Long", creeping in; a cut to the King on "King", who rises and offers his purse
  const tKing = T.king - CAM.kingCut;
  if (ft < tKing) return lerpCam(pushIn(C.title, -CAM.titlePush), C.title, seg(tTitle, tKing));
  if (ft < T.promiseEnd + CUT1) return pushIn(C.king, CAM.kingPush * seg(tKing, T.promiseEnd + CUT1));
  // S2 a cut to the wide spread; the leaf turns in it
  if (ft < land1) return C.turn1;
  // S3–S4 a cut to the broadside's head as the leaf lands, then one slow glide down it: the prize, then the rule as
  // the King's seal drops on "frauds"
  if (ft < T.hangs - CAM.ruleHoldUntil) {
    const keys = [
      { t: land1, cam: C.head },
      { t: T.but - 1.0, cam: C.headEnd },
      { t: T.frauds - 0.15, cam: C.rule },
    ];
    const pos = curveV3(t, keys.map((k) => ({ t: k.t, p: k.cam.pos })));
    const tgt = curveV3(t, keys.map((k) => ({ t: k.t, p: k.cam.tgt })));
    return { pos, tgt, fov: C.rule.fov, ap: C.rule.ap };
  }
  // S5–S6 the rule clause held, then a slow pull back to the whole broadside and its border of the town's people
  if (ft < turn2) return lerpCam(C.rule, C.full, seg(T.hangs - CAM.ruleHoldUntil, T.hangs - CAM.ruleHoldUntil + CAM.fullBack));
  // S7 a cut to the wide spread for the turn to the town, held while the town stands up
  if (ft < n0 - CAM.noteCut) return ctx.cin.portrait && ft >= land2 + CAM.townCutP ? C.town : C.turn2;
  // S8 a cut to the reader's note as it writes itself, held (creeping in) until v1's downbeat
  return pushIn(C.note, CAM.notePush * seg(n0 - CAM.noteCut, v1));
}

const section: CinemaSection = {
  async setup(ctx) {
    T = introTimes(ctx);
    preloadRoles(['king']);
    book = await GdBook.create(ctx.cin, { at: 0.04, cover: true });
    ctx.group.add(book.group);
    book.group.updateMatrixWorld(true);

    // 1. the title (the inside of the front cover faces the engraved title page)
    const title = book.spread('title');
    const MB = { x0: -10.4, y0: -15.4, x1: 10.0, y1: 15.4 };
    title.left.paint((c, S) => paintMarbled(c, S, MB, 3));
    title.left.draw((c, S) => drawMarbledVeins(c, S, MB, 3));
    title.right.draw((c, S) => drawTitlePage(c, S));
    title.right.paint((c, S) => paintTitlePage(c, S));
    title.right.plate(TITLE_PLATE);
    king = new GdFigure({ role: 'king', height: TITLE_KING.h, facing: 1, raised: 0 });
    title.right.mount(TITLE_KING.x, TITLE_KING.y).add(king.group);
    book.adopt(king.group);
    king.raise(T.king - KING.lead, KING.rise);
    king.pose(T.promise - 0.1, 'present', KING.offer, 'spring');
    king.lower(T.whoever - TURN1.lead - KING.lowerLead, KING.lower);
    // the fortune he promises: a purse of gold hanging from his hand (a paper cut-out, gold leaf at its mouth)
    {
      const pz = book.piece(1.0, 1.3, { px: 260, draw: drawPurse, paint: paintPurse, cut: cutPurse, seed: 9 });
      const g = new THREE.PlaneGeometry(1.0, 1.3);
      purse = new THREE.Mesh(g, pz.front);
      purse.add(new THREE.Mesh(g, pz.back));
      purse.rotation.x = Math.PI / 2;
      purse.castShadow = true;
      king.group.add(purse);
    }

    // 2. the decree: the parable in type (left), the town gate with the broadside pasted on it (right)
    const decree = book.spread('decree');
    decree.left.draw((c, S) => drawTextPage(c, S));
    const gate = decree.right;
    gate.draw((c, S) => drawGatePlate(c, S));
    gate.paint((c, S) => paintGatePlate(c, S));
    gate.plate(GATE_PLATE);
    const bs = book.piece(BROADSIDE.w, BROADSIDE.h, { px: 150, draw: drawBroadside, paint: paintBroadside, seed: 4 });
    {
      const g = new THREE.PlaneGeometry(BROADSIDE.w, BROADSIDE.h, 40, 50);
      const pos = g.getAttribute('position') as THREE.BufferAttribute;
      // pasted at its head and middle: a little cockle, the lower corners lifting off the stone
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        const lx = Math.abs(x) / (BROADSIDE.w / 2), ly = (BROADSIDE.h / 2 - y) / BROADSIDE.h;
        const corner = Math.pow(Math.max(0, lx - 0.6) / 0.4, 2) * Math.pow(Math.max(0, ly - 0.75) / 0.25, 2);
        pos.setZ(i, 0.015 * Math.sin(x * 1.3 + y * 0.7) * Math.sin(y * 0.9) + 0.45 * corner);
      }
      g.computeVertexNormals();
      const m = gate.mount(BROADSIDE.x, BROADSIDE.y, 0.03);
      const f = new THREE.Mesh(g, bs.front);
      const b = new THREE.Mesh(g, bs.back);
      // it lies on the stone: no self-shadow (the low candle makes acne of its cockle); the contact shadow does it
      f.receiveShadow = true;
      // its contact shadow lies under it (between the stone and the paper's lowest cockle)
      m.add(f, b, contactShadow(BROADSIDE.w * 0.86, BROADSIDE.h * 0.88, false, 0.32, -0.026));
      seal = new WaxSeal(ctx.cin.envMap);
      seal.group.position.set(SEAL_AT[0], SEAL_AT[1], 0.02);
      seal.group.rotation.z = 0.25;
      m.add(seal.group);
    }
    // 3. the town (its folds and its people rise as the leaf lands); a reader's note under the plate
    town = TownPlate.build(book, 'town', { flap: true });
    folk = townFolk(book, town);
    {
      // 9:16 writes it in two lines (a-town › TOWN_NOTE_P), so v1's people shot holds it whole
      const tn = townNote(ctx.cin.portrait);
      town.right.note(tn.text, tn.box, { t0: T.themEnd + NOTE.after, t1: T.themEnd + NOTE.after + NOTE.dur, size: 0.56, lines: ctx.cin.portrait ? 2 : 1 });
    }

    book.schedule([
      { t: -1e9, show: 'title' },
      { t: T.whoever - TURN1.lead, show: 'decree', dur: TURN1.dur },
      { t: T.whole - TURN2.lead, show: 'town', dur: TURN2.dur, curl: TURN2_CURL },
    ]);

    // camera targets (world)
    book.group.updateMatrixWorld(true);
    const R = (x: number, y: number, z = 0) => title.right.point(x, y, z);
    // the establishing shot holds the candle in its brass chamberstick at the left of the closed book
    P.deskTgt = new THREE.Vector3(-24, 12, 6);
    P.bookClosed = new THREE.Vector3(10, 4, 1);
    P.titleMid = R(0, 0.5);
    P.titleKing = R(0, 11.0, 2.2);
    P.spread = new THREE.Vector3(0, 2.2, -0.5);
    const bsy = BROADSIDE.y;
    P.bsHead = R(0, bsy + 4.6);
    P.bsPrize = R(0, bsy + 2.6);
    P.bsRule = R(RULE_BOX.x + RULE_BOX.w / 2, bsy + RULE_BOX.y - RULE_BOX.h / 2 - 0.3);
    P.bsFull = R(0, bsy);
    P.noteTgt = R(0.0, TOWN_NOTE.y - 0.65);
    P.townMid = new THREE.Vector3(0, 2.5, 1.5);
    P.townR = town.right.point(-1.0, -1.5, 1.0);
    P.workshop = town.point('workshop', 0.5);
  },

  update(ctx, sub) {
    const t = sub.t;
    // the cover's swing: slow off the block, quick as it falls past upright
    const cu = clamp01((t - COVER.t0) / (COVER.t1 - COVER.t0));
    const coverK = cu < 0.5 ? 2 * cu * cu : 1 - Math.pow(-2 * cu + 2, 2.4) / 2;
    book.update(t, { cover: coverK });
    // the town's shadows are soft while it stands (a-town TOWN_SHADE), from the middle of its leaf's turn
    book.light.candle.shadow.intensity = book.shade(t, t > T.whole - TURN2.lead + TURN2.dur * 0.5 ? townShade(CANDLE_SHADE) : CANDLE_SHADE);
    king.update(t);
    if (purse) {
      const hnd = king.anchor('handN');
      purse.position.set(hnd.x + 0.05, hnd.y - 0.06, hnd.z - 0.62);
      // (sweep 8) it swells into his hand, not a pop in one frame, and stays to the cut (it blinked out four frames before it, 3.8)
      purse.visible = t > T.promise - 0.15 && t < T.promiseEnd + CUT1;
      purse.scale.setScalar(0.25 + 0.75 * minJerk(clamp01((t - (T.promise - 0.15)) / 0.3)));
    }
    // the town's folds and people stand as the leaf lands
    const landed = T.whole - TURN2.lead + TURN2.dur;
    const order = ['gate', 'church', 'house2', 'house1', 'house3', 'cottage', 'workshop', 'house4'];
    const foldUp = (name: string) => minJerk(clamp01((t - (landed + POPUP.delay + Math.max(0, order.indexOf(name)) * POPUP.stagger)) / POPUP.dur));
    town.update(t, { raise: foldUp, flap: 0 });
    // a figure standing in front of a fold rises with it (TOWN_FOLK's fold: lying flat its head is under that card);
    // the square's people and the lane's child, clear of every fold, follow on their own stagger
    folk.update(t, (i, fold) => (fold ? foldUp(fold) : minJerk(clamp01((t - (landed + POPUP.delay + POPUP.folk + i * POPUP.stagger * 0.7)) / POPUP.dur))));
    const kick = seal.update(t, T.frauds + SEAL.after);
    // the camera
    const c = shotAt(ctx, sub);
    void kick;
    const pos = c.pos.clone();
    ctx.cin.shot(pos, c.tgt, { fov: c.fov, aperture: c.ap ?? 0.05, focus: pos.distanceTo(c.tgt) });
    ctx.cin.scene.background = new THREE.Color(0x070504);
    bookGrade(ctx.cin.grade);
    // the first moments come out of the dark
    ctx.cin.grade.exposure *= 0.78 + 0.22 * minJerk(clamp01(t / 0.6));
  },

  // the turns are fast: a shorter shutter keeps the leaf from smearing
  shutter: (_ctx, t) => {
    const a = T.whoever - TURN1.lead, b = T.whole - TURN2.lead;
    return (t > a && t < a + TURN1.dur) || (t > b && t < b + TURN2.dur) ? 0.3 : 0.5;
  },

  lyrics: (ctx, t) => {
    const pt = ctx.cin.portrait;
    // the spoken slip sits clear of the plates: on the desk below the book in the wide shots; beside the broadside
    // in its close shots (16:9: on the page margin to its right), below it in 9:16
    // (sweep 10 round 4) 16:9, the title page's close: on the dark desk right of the page (at the foot it lay over the
    // plinths' LEAD and GOLD and the imprint, 1.2-2.57); it goes to the foot on the cut to the King
    if (!pt && !TITLE_SLIP_OLD && t < T.king - CAM.kingCut) return { ...BOOK, scale: SLIP_SCALE, ...TITLE_SLIP };
    if (t < T.whoever - TURN1.lead) return { ...BOOK, scale: SLIP_SCALE, place: 0.9 };
    // (sweep 10 round 4) 9:16: the first card of the decree in the dark above the page while the camera looks at the
    // broadside's head (at the foot it covered the bottom row of portraits, 5.1-7.0); the third on the gate's planks a
    // little higher than the second (its lower edge cut the plate's caption as the camera pulled back, 12-13.67)
    if (t < T.whole - TURN2.lead && pt) {
      if (DECREE_SLIP_OLD) return { ...BOOK, scale: SLIP_SCALE * 1.05, place: 0.9 };
      const D = DECREE_SLIP_P;
      const place = t < Math.max(T.fortuneEnd + AFTER_LINE, T.but - D.before) ? D.top : t < Math.max(T.fraudsEnd + AFTER_LINE, T.whoever2 - D.before) ? D.foot : D.planks;
      return { ...BOOK, scale: SLIP_SCALE * 1.05, place, goneBy: T.fortuneEnd + D.gone };
    }
    if (t < T.whole - TURN2.lead) return { ...BOOK, scale: SLIP_SCALE, place: 0.5, x: 0.8, width: 0.34 };
    // the town: on the desk below the book (16:9), above the page in 9:16
    return pt ? { ...BOOK, scale: SLIP_SCALE * 1.05, place: 0.08 } : { ...BOOK, scale: SLIP_SCALE, place: 0.93 };
  },
};
export default section;
