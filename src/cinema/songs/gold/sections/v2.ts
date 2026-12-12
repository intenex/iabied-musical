import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { BOOK } from '../look.ts';
import { GdBook, GdPage, bookGrade } from '../../../heroes/gd-book.ts';
import { GdFigure, bandLook, preloadRoles } from '../../../heroes/gd-figures.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import { burin, type P } from '../../../heroes/gd-print.ts';
import { GD_V2 } from '../copy.ts';
import { v2Times, type V2T } from './c-time.ts';
import { drawCouncil, drawScales, drawPrinciples, tableFront, pullFace, chamberWall, LAYOUT } from './c-art.ts';
import { Chest, Balance, PrinciplesCard, BALANCE } from './c-props.ts';

/**
 * V2 (71.44–97.22), builder C: THE ELDERS AND THE BURDEN OF PROOF (docs/storyboard-15.md › V2). Three spreads:
 *   council    the sister begs the elders (they rise behind their council table) to lock the potions away (the
 *              chest's padlock snaps on "lock") and to stop every alchemist: the town's alchemists fold flat one by
 *              one, the brother last (on "you included"); a reader's note maps it to today. The brother
 *              springs back up: "The elders never agree" — a pull-tab turns the elders' heads every which way.
 *   scales     a page turn on "And think of the cost": the cost of stopping (a ledger) in one pan of a balance; the
 *              whole town rises in the other on "cost", and on "wrong!" the town's side drops.
 *   principles a page turn: a card THE PRINCIPLES OF ALCHEMY "which prove that it CANNOT be done" — blank. He
 *              points: "Name the reason that says I can't!" On "won't" it turns round: "which prove that it CAN be
 *              done" — blank too. The note: whoever risks the town must show how it works.
 * Every word on screen: copy.ts › GD_V2. Word times: c-time.ts. Pages: c-art.ts. Props: c-props.ts. Edit map:
 * EDIT.md › C · V2.
 */

// ---------------------------------------------------------------- tweakables (cm, s, rad)
/** the page turns (start, duration): into v2 (mid-turn as the section opens), to the scales, to the principles */
const TURN_IN = { at: 71.2, dur: 0.75 };
/**
 * the first turn's landing (sweep 10 round 3, critic #5; as ch1's and v1's TURN_THIN): the landing leaf, dark on the
 * face turned from the flame, lit up in one frame as it lay down (71.90-71.93: the alchemists on the left page went
 * from black silhouettes to full colour between two frames). Over the turn's last half second the candle shines
 * `through` the leaf and its shadows lift to `shadow`, eased in over `ramp` s and out over `ramp` s after the landing
 */
const TURN_IN_THIN = { through: 0.8, shadow: 0.25, ramp: 0.25 };
const TURN_SCALES = { at: 79.5, dur: 0.75 };
const TURN_PRIN = { at: 84.33, dur: 0.66 };
/**
 * the curl of the leaves turned to the scales and to the principles (sweep 7, defect 19): they carry the council's
 * standing folds and chest, and the folded balance, so they turn as stiff card, like the other pop-up leaves
 * (`PACK_LEAF_CURL`, `ROAD_LEAF_CURL`, `POPUP_LEAF_CURL`). With the usual curl (1) the scales' leaf lagged over the
 * right page past upright and swept through the rising balance's left pan (79.87-80.13)
 */
const V2_LEAF_CURL = 0;
/** the elders rise one after another from "elders" */
const ELDERS_STAGGER = 0.11;
/**
 * the elders slide straight up out of hairline slits behind their table (a pull-tab mechanism), over `up` s, and back
 * down as the chamber folds back over their slits, from `downLead` s before it (`downStagger` apart), over `down` s
 * (all under before the table, folding back toward the wall, reaches them). Lying flat (heads toward the reader)
 * they lay across the flat table and the table rose through them; rising, their heads swept up through the standing
 * table (72.1-72.9). `slit`: the cut's ink and how much wider than a figure it is (cm)
 */
const ELDERS_SLIDE = { up: 0.55, downLead: 0.15, downStagger: 0.02, down: 0.28, ink: 0.04, extra: 0.35 };
/** the elders' heads on the pull-tab: first set (on "elders"), second set (on "thing") */
const HEADS_A = [0.85, -0.75, 0.6, -0.9, 0.55];
const HEADS_B = [-0.7, 0.8, -0.85, 0.65, -0.6];
/**
 * which elders swivel round on their folds on "agree"; and the one who turns away on "never". Every elder is printed on
 * both sides, so a turned elder still reads as a person facing the other way (a blank back read as a white ghost)
 */
const ELDERS_TURN = [1, 3];
const ELDER_BACK = 2;
/** the elders' paper lets the candle through (0..1): mid-turn, the face turned away from the candle glows warm with
 *  the print showing, instead of flashing a black silhouette */
const ELDER_THROUGH = 0.45;
/** the chest stands up (a pop-up box) this long after the leaf into the council lands, over this long (s) */
const CHEST_RISE = [-0.05, 0.5];
/** `?chest=0` on the studio URL: the chest as before (seen from 2% of its rise, in the wide's last two frames) */
const CHEST_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('chest') === '0';
/** pop-ups fold flat before their page turns over them, and rise after a leaf lands (s) */
const FOLD_BEFORE = 0.3;
const RISE_AFTER = 0.05;
/** the card shots: how much of the frame height the PRINCIPLES card fills (16:9) */
const CARD_FILL = 0.84;
/** the 16:9 card shot's centre this far left of the card (page units): the brother's pointing hand in frame, the sister
 *  out of it (at 2.2 she stood sliced in half by the right edge, her face at the edge, 87.3-90.8) */
const CARD_SHIFT = 4.0;
/**
 * 9:16 'name' shot ("Why are you so sure I'll fail?", 85.05-87.34): the brother alone and whole, from his front-left
 * and a little above, the principles card just past the frame's right edge (a medium from the front always cut the
 * card at the right edge, "THE PRINCI", and holding it whole made a twin of the card two-shot cut to on "Name"). The
 * frame's centre sits `x` cm toward the gutter from his feet (he leans that way on the page's curve) and `up` cm over
 * the page; the lens is `dist` cm off at `az` deg round (- = toward the gutter) and `el` deg up, and creeps in by
 * `creep` of that over the shot; `fov` vertical deg. More `az` toward 0 or a wider `fov` brings the card's edge in
 */
const NAME_P = { x: -2.3, up: 6.4, az: -20, el: 20, dist: 12, fov: 42, creep: 0.04 };
/** the principles card stands up `at` s after the leaf starts to turn, over `dur` s (16:9 l, 9:16 p): in 9:16 it is
 *  up before the cut to that close on the brother (rising, its top swept through the close's top-right corner) */
const CARD_RISE = { l: { at: 0.45, dur: 0.6 }, p: { at: 0.25, dur: 0.45 } };
/** the card's half turn (s); it lands on "won't" */
const CARD_TURN = 0.7;
const CARD_TURN_SHADOW = 0.35;
/** how long a figure takes to fold flat ("stop every alchemist") */
const FOLD_DOWN = 0.42;
/**
 * the lyric word on which the reader's note under the row starts writing itself (16:9 `l`, 9:16 `p`); it is written
 * by "trying" + 0.35 s. 9:16 starts on "Stop", the row shot's first word (sweep 7): its note is written large over the
 * frame's lower third, which on "every" stood bare for the shot's first 0.4 s (74.74-75.14)
 */
const ROW_NOTE_FROM = { l: 'every', p: 'stop' } as const;
/**
 * 9:16's scales shot (sweep 10 round 6, critic 4 #7): the tall frame held the brother's arm at its left edge and half
 * the sister at its right through "And think of the cost if you're wrong!" (80.3-83.5), and she is the one singing.
 * The portrait lens aims `dx` cm further right on her page and stands `back` times as far off: the balance and the
 * sister are whole, the brother is out of frame (at dx 1.8, back 1.1 his hand still showed at the left edge for the
 * shot's first half second; further right the cost's pan meets the left edge). `?scalesp=0` shows the before
 */
const SCALES_P = { dx: 2.3, back: 1.13 };
/**
 * 9:16's heads shot (77.6-79.2; sweep 10 round 8, critic 8 defect 10): the lens stands at page `y`, `up` cm over it, and
 * aims `tgt` cm above the page at the elders. It aimed at 4.6 from y -8.5: the plate's caption lay large across the
 * frame's foot and ran off its right edge ("The Elders of the Towne in Cou"). Aimed higher from a little nearer, the
 * frame's foot is the pull-tab and the caption is under it; the elders stand a little larger, the wall and its shield
 * whole over them, the room's dark between the wall and the scroll. `&headsp=0`: as before
 */
const HEADS_P = typeof location !== 'undefined' && new URLSearchParams(location.search).get('headsp') === '0' ? { y: -8.5, up: 13, tgt: 4.6 } : { y: -7, up: 13, tgt: 8.8 };
const SCALES_P_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('scalesp') === '0';
/** the heads shot creeps in by this fraction of the distance; the scales shot settles in over this long (s) */
const HEADS_CREEP = 0.05;
const SCALES_SETTLE = 1.6;
/** the sister shot's slow rise up and back to the note at her feet (s after "name") */
const SISTER_UP = [0.25, 2.15];
/** ...and its high framing sits this far right of the note's centre (cm): the brother falls out of frame cleanly */
const SISTER_HIGH_X = 1.8;
/** (sweep 8) her rise's high look: where the lens stands (`y`, `up`, `d`, `dx` left of the note's middle) and where it
 *  aims (`aim` cm up the page from the note, `lift` off it). 16:9 stands back and aims up so the card's title is below the
 *  scroll (it was printed over "THE PRINCIPLES") and both notes are whole (the left one was cut by the frame) */
const SISTER_HIGH = { l: { dx: -3.2, y: -16, up: 24, d: 15, aim: 4.6, lift: 3.6 }, p: { dx: 0, y: -16, up: 23, d: 15, aim: 3.6, lift: 4.8 } };
/**
 * 9:16 two-shots on the principles card: the singer and the card together (the brother on "Why are you so sure I'll
 * fail? Name the reason…", the sister on "Why are you so sure you won't?…"), square to the card and held. The frame
 * spans from `*Margin` cm past the card's far edge to `*Back` cm past the singer's feet (his back, hat brim and arm;
 * the brother's raised arm and hat need more room than the sister's: at 1.7 his back was cut on 'boast'); the lens
 * sits `az` cm toward the singer's side of the frame's centre (the brother's shot from the left, the sister's from the
 * right, so the cut between them never jumps along one line)
 */
const P_TWO = { broBack: 3.0, broMargin: 0.4, sisBack: 1.7, sisMargin: 0.7, azCard: -1.2, azSwivel: 2.2 };
/** 16:9: the council's and the row's scrolls run the frame's width, so a line is one row and a hand-off (two lines
 *  stacked while the old one rises away) stays inside the frame's top */
const ROW_SCROLL_W = 0.8;
/** the camera's thin-lens aperture */
const APERTURE = 0.035;
/** a standing figure's height on these pages (cm) */
const FIG_H = 7.6;
/**
 * the row shot's light (sweep 7, critic #7: 74.7-77.6 read dim and flat, the falling alchemists low-contrast tan on
 * cream): as ch2's `MAP_LIGHT`, the cool window fill and the room's ambient drop to `fill` of the rig's for this
 * set-up, so the candle low at the left rakes across the page and the standing cut-outs throw long shadows toward the
 * gutter as they fall; `expo` the shot's exposure (the left page sits nearest the candle: under 1 keeps its print
 * from burning out; it was 0.86 with the full fill, which only dimmed the flat light), the grade's contrast gains
 * `contrast` and the lens's falloff `vignette`. It cuts in and out with the shot. Flatter: `fill` toward 1,
 * `contrast`/`vignette` toward 0
 */
const ROW_LIGHT = { fill: 0.2, expo: 0.92, contrast: 0.1, vignette: 0.4 };
/**
 * 9:16 row shot (74.74-77.62): the lens `pos` = [x, up, toward] over the left page's foot (y -16: up cm over it,
 * toward cm nearer the reader) and the aim `tgt` = [x, y, up] on the page, at the shot's start (`from`: the whole
 * standing row, heads under the scroll), when the folds end (`to`) and 0.6 of the way to `you` (the push toward the
 * brother on "you included"); `fov` vertical deg. Sweep 7: aimed down the page (tgt y -5.2 -> -6.6, up 3.4 -> 1.0) the
 * frame's lower 40% was the page's bare foot under the note (G3's margin); now the aim sits higher and further up the
 * page, so the note (written large, `LAYOUT.council.noteSetP`) and the page's foot fill the lower frame and the
 * council's chamber stands in the top. Aim `up` higher or `y` further up the page: the page sits lower in the frame
 */
const ROW_P = {
  from: { pos: [-0.6, 13.5, 13], tgt: [-0.2, -3.0, 3.6] },
  to: { pos: [0.6, 14.0, 9.5], tgt: [0.8, -2.4, 1.4] },
  you: { pos: [3.4, 13.0, 5.5], tgt: [3.8, -2.4, 1.4] },
  fov: 58,
} as const;
/**
 * 16:9 row shot (74.74-77.62), the same moves as `ROW_P` (lens `pos` [x, up, toward] over the left page's foot, aim
 * `tgt` [x, y, up]). Sweep 9 (critic #1): the eye tilted down the page and pushed in toward the brother while he and
 * the alchemist beside him still stood, so their heads rose under the scroll on "you included" (75.7-77.0). Now the
 * eye sits higher and keeps its aim up the page, a wider lens, and the push on "you" is short: every standing head
 * stays under the scroll by a head or more, and the note (written as they fall) is whole in the frame's lower fifth.
 * Heads higher in the frame: aim `tgt` lower (its up) or push `you` nearer (its toward smaller)
 */
const ROW_L = {
  from: { pos: [-0.2, 11.0, 9.0], tgt: [0.0, -5.0, 3.4] },
  to: { pos: [0.6, 12.6, 8.0], tgt: [0.8, -5.0, 3.0] },
  you: { pos: [2.4, 12.0, 6.8], tgt: [3.2, -5.0, 3.2] },
  fov: 44,
} as const;
/** every figure turns a little toward the candle (low at the reader's left) so its print catches the light */
const TO_CANDLE = -0.32;

let book: GdBook;
let T: V2T;
let L1: GdPage, R1: GdPage, L2: GdPage, R2: GdPage, L3: GdPage, R3: GdPage;
const figs: GdFigure[] = [];
let sister1: GdFigure, brother1: GdFigure, brother3: GdFigure, sister3: GdFigure;
let chest: Chest;
let balance: Balance;
let card: PrinciplesCard;
let pull: { set(u: number): void };
let table: { set(r: number): void };
let wall: { set(r: number): void };

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** a world point over a page: page-local (x, y) on the paper, lifted `up` cm and moved `toward` cm to the reader */
const over = (p: GdPage, x: number, y: number, up: number, toward = 0) => p.point(x, Math.max(-16, Math.min(16, y)), 0).add(V(0, up, toward));

interface Shot {
  id: 'wide' | 'council' | 'row' | 'heads' | 'scales' | 'name' | 'card' | 'swivel' | 'sister';
  t0: number;
  t1: number;
}
/**
 * the shot list (polish pass): every page turn is watched in a still wide of the whole spread, from the moment the
 * pop-ups start folding until the leaf has landed (TURN_WIDE_AFTER), then a cut in; nothing whips
 */
const TURN_WIDE_AFTER = 0.06;
function shots(): Shot[] {
  const inEnd = TURN_IN.at + TURN_IN.dur + TURN_WIDE_AFTER;
  const sEnd = TURN_SCALES.at + TURN_SCALES.dur + TURN_WIDE_AFTER;
  const pEnd = TURN_PRIN.at + TURN_PRIN.dur + TURN_WIDE_AFTER;
  return [
    { id: 'wide', t0: T.start, t1: inEnd },
    { id: 'council', t0: inEnd, t1: T.stop - 0.06 },
    { id: 'row', t0: T.stop - 0.06, t1: T.eThe - 0.08 },
    { id: 'heads', t0: T.eThe - 0.08, t1: TURN_SCALES.at - FOLD_BEFORE },
    { id: 'wide', t0: TURN_SCALES.at - FOLD_BEFORE, t1: sEnd },
    { id: 'scales', t0: sEnd, t1: TURN_PRIN.at - FOLD_BEFORE },
    { id: 'wide', t0: TURN_PRIN.at - FOLD_BEFORE, t1: pEnd },
    { id: 'name', t0: pEnd, t1: T.name - 0.12 },
    { id: 'card', t0: T.name - 0.12, t1: T.cWhy - 0.3 },
    { id: 'swivel', t0: T.cWhy - 0.3, t1: T.cName - 0.12 },
    { id: 'sister', t0: T.cName - 0.12, t1: T.end + 1 },
  ];
}
function shotAt(t: number) {
  const S = shots();
  return S.find((s) => t < s.t1) ?? S[S.length - 1];
}

/**
 * the singer's banderole in the band of the frame above the figures' heads (never over a plate's key detail), on
 * the side the singer faces, starting near the singer's mouth horizontally
 */
function bandAbove(cin: SectionCtx['cin'], f: GdFigure, o: { place?: number; width?: number; side?: 'front' | 'back' } = {}) {
  const b = bandLook(cin, f, { side: o.side, maxWidth: o.width ?? (cin.portrait ? 0.74 : 0.5), gap: 40 });
  return { ...b, place: o.place ?? (cin.portrait ? 0.17 : 0.21) };
}

/**
 * a still lens square to the page that holds two points in a portrait frame's width: the left point xl (cm across the
 * page) standing dl cm nearer the lens than the card, the right point xr standing dr cm nearer. Returns the frame's
 * centre cx and the lens's distance d from the card's plane.
 */
function twoShot(cin: SectionCtx['cin'], vfov: number, xl: number, dl: number, xr: number, dr: number) {
  const k = Math.tan(THREE.MathUtils.degToRad(vfov / 2)) * cin.aspect;
  const d = (xr - xl + k * (dl + dr)) / (2 * k);
  return { cx: xl + k * (d - dl), d };
}

/** 9:16's two-shot of the card and the sister (P_TWO), held: the swivel shot, and where her rise starts */
function swivelP(ctx: SectionCtx) {
  const KP = LAYOUT.principles;
  const cardH = 10.4, cardW = 8.6, vfov = 58;
  const f = twoShot(ctx.cin, vfov, KP.card[0] - cardW / 2 - P_TWO.sisMargin, 0, KP.sister[0] + P_TWO.sisBack, KP.card[1] - KP.sister[1]);
  return { pos: over(R3, f.cx + P_TWO.azSwivel, KP.card[1], cardH * 0.52, f.d), tgt: over(R3, f.cx, KP.card[1], cardH * 0.5 + 0.5), fov: vfov };
}

function sung(f: GdFigure, words: { t0: number; t1: number }[], lines: ({ t0: number; t1: number } | undefined)[]) {
  f.say(words);
  for (const l of lines) if (l) f.sing(l.t0, l.t1);
}

const section: CinemaSection = {
  async setup(ctx) {
    T = v2Times(ctx);
    figs.length = 0;
    preloadRoles(['sister', 'brother', ['elder', 0], ['elder', 1], ['elder', 2], ['elder', 3], ['elder', 4], ['alchemist', 0], ['alchemist', 1], ['alchemist', 2], ['alchemist', 3]]);
    book = await GdBook.create(ctx.cin, { at: 0.46 });
    ctx.group.add(book.group);
    // ---- the spreads
    book.spread('c-prev');
    const s1 = book.spread('c-council');
    const s2 = book.spread('c-scales');
    const s3 = book.spread('c-principles');
    [L1, R1, L2, R2, L3, R3] = [s1.left, s1.right, s2.left, s2.right, s3.left, s3.right];
    drawCouncil(book, L1, R1);
    drawScales(L2, R2);
    drawPrinciples(L3, R3);
    book.schedule([
      { t: 0, show: 'c-prev' },
      { t: TURN_IN.at, show: 'c-council', dur: TURN_IN.dur },
      { t: TURN_SCALES.at, show: 'c-scales', dur: TURN_SCALES.dur, curl: V2_LEAF_CURL },
      { t: TURN_PRIN.at, show: 'c-principles', dur: TURN_PRIN.dur, curl: V2_LEAF_CURL },
    ]);
    const add = (f: GdFigure, p: GdPage, x: number, y: number, yaw = 0) => {
      const m = p.mount(x, y);
      const turn = new THREE.Group();
      turn.rotation.z = yaw;
      turn.add(f.group);
      m.add(turn);
      book.adopt(f.group);
      figs.push(f);
      return f;
    };
    const K = LAYOUT.council;
    // ---- council: the sister pleads, the elders rise behind their table, the chest is locked
    const landIn = TURN_IN.at + TURN_IN.dur + RISE_AFTER;
    const foldS = TURN_SCALES.at - FOLD_BEFORE;
    sister1 = add(new GdFigure({ role: 'sister', height: FIG_H, facing: 1, raised: 0 }), R1, K.sister[0], K.sister[1], TO_CANDLE);
    sister1.raise(TURN_IN.at + 0.2, 0.5).lower(foldS, FOLD_BEFORE);
    sister1.pose(T.go - 0.2, 'plead', 0.5).pose(T.lock - 0.15, 'point', 0.3, 'spring').pose(T.tight + 0.3, 'plead', 0.5);
    sung(sister1, T.sisterWords, [T.lines.S, T.lines.Y]);
    K.eldersX.forEach((x, i) => {
      // printed on both sides: turned round, an elder shows himself facing the other way
      const e = add(new GdFigure({ role: 'elder', variant: i, height: FIG_H, facing: i % 2 ? -1 : 1, raised: 0, through: ELDER_THROUGH, stand: 'none' }), R1, x, K.eldersY, TO_CANDLE * 0.6 + (i - 2) * 0.04);
      const under = e.size.h + 0.3;
      e.setRaised(1).sink(-1e9, 0.001, under).sink(T.elders - 0.1 + i * ELDERS_STAGGER, ELDERS_SLIDE.up, -under);
      e.sink(foldS - ELDERS_SLIDE.downLead + ELDERS_SLIDE.downStagger * i, ELDERS_SLIDE.down, under);
      // the slit at his feet, turned with him
      const yaw = TO_CANDLE * 0.6 + (i - 2) * 0.04, hw = (e.size.w + ELDERS_SLIDE.extra) / 2;
      const pts: P[] = [];
      for (let k = 0; k <= 8; k++) {
        const u = -hw + (2 * hw * k) / 8, v = -0.012 * Math.sin((Math.PI * k) / 8);
        pts.push([x + u * Math.cos(yaw) - v * Math.sin(yaw), K.eldersY + u * Math.sin(yaw) + v * Math.cos(yaw)]);
      }
      R1.draw((c, S) => burin(c, S, pts, ELDERS_SLIDE.ink, { taper: 0.1 }));
      // the pull-tab turns their heads every which way; they never agree
      e.pose(T.eElders, { head: HEADS_A[i], lean: HEADS_A[i] * 0.12 }, 0.35, 'spring');
      e.pose(T.thing, { head: HEADS_B[i], lean: HEADS_B[i] * 0.12, armN: 0.4 + 0.3 * (i % 2) }, 0.3, 'spring');
      if (ELDERS_TURN.includes(i)) e.turn(T.agree + 0.05 * i, 0.4);
      if (i === ELDER_BACK) e.turn(T.never - 0.12, 0.45);
    });
    const cw = chamberWall(K.wallW, K.wallH);
    wall = book.fold(R1, { x: 0, y: K.wallY, w: K.wallW, h: K.wallH, draw: cw.draw, paint: cw.paint, px: 60 });
    const tf = tableFront(K.tableW, K.tableH);
    table = book.fold(R1, { x: 0, y: K.tableY, w: K.tableW, h: K.tableH, draw: tf.draw, paint: tf.paint, px: 70 });
    // the chest is a pop-up box: up with the chamber as the leaf lands, flat again before its leaf turns
    chest = new Chest(book, R1, K.chest[0], K.chest[1], -0.12).snapAt(T.lock + 0.05).rise(TURN_IN.at + TURN_IN.dur + CHEST_RISE[0], CHEST_RISE[1]).fold(foldS, FOLD_BEFORE);
    const pf = pullFace(K.pull.len, K.pull.w);
    pull = book.pullTab(R1, { x: K.pull.x, y: K.pull.y, w: K.pull.w, len: K.pull.len, dir: [1, 0], travel: K.pull.travel, draw: pf.draw, paint: pf.paint });
    // ---- the row of the town's alchemists (left page); the brother is last, nearest the gutter
    const foldTimes = [T.stop, T.every, T.alchemist, T.trying, T.included];
    const row: GdFigure[] = [];
    K.rowX.forEach((x, i) => {
      const isBro = i === K.rowX.length - 1;
      // they stand up as the leaf lands, one after another, and fall flat on the sister's words
      const f = add(new GdFigure({ role: isBro ? 'brother' : 'alchemist', variant: isBro ? 0 : i, height: FIG_H, facing: 1, raised: 0 }), L1, x, K.rowY, TO_CANDLE);
      f.raise(landIn + 0.08 * i, 0.5).lower(foldTimes[i] + 0.02, FOLD_DOWN);
      row.push(f);
    });
    brother1 = row[row.length - 1];
    // he won't stay down
    brother1.raise(T.eThe - 0.05, 0.45).lower(foldS, FOLD_BEFORE);
    // his arms come in before he folds flat (lying in 'present', a hand stood off the page into the landing leaf, 80.0)
    brother1.pose(T.eThe, 'shrug', 0.35, 'spring').pose(T.agree, 'present', 0.35).pose(foldS - 0.15, 'rest', 0.3);
    sung(brother1, T.brotherWords, [T.lines.E]);
    const noteSet = ctx.cin.portrait ? K.noteSetP : { size: 0.62, lines: 2 };
    L1.note(GD_V2.council.note, ctx.cin.portrait ? K.noteP : K.note, { t0: T[ROW_NOTE_FROM[ctx.cin.portrait ? 'p' : 'l']], t1: T.trying + 0.35, ...noteSet });
    // ---- scales
    const KS = LAYOUT.scales;
    const landS = TURN_SCALES.at + TURN_SCALES.dur + RISE_AFTER;
    const foldP = TURN_PRIN.at - FOLD_BEFORE;
    balance = new Balance(book, R2, KS.balance[0], KS.balance[1]).rise(TURN_SCALES.at + 0.25, 0.6).fold(foldP, FOLD_BEFORE);
    balance.townAt(T.wCost - 0.1).tilt(T.wrong - 0.04, BALANCE.tiltTown, 0.5, true);
    const brother2 = add(new GdFigure({ role: 'brother', height: FIG_H, facing: 1, raised: 0 }), L2, KS.brother[0], KS.brother[1], TO_CANDLE);
    brother2.raise(landS, 0.5).lower(foldP, FOLD_BEFORE);
    brother2.pose(TURN_SCALES.at + 0.3, 'present', 0.4).pose(T.wrong + 0.05, 'recoil', 0.35, 'spring').pose(T.lost, 'rest', 0.8);
    sung(brother2, T.brotherWords, [T.lines.E]);
    const sister2 = add(new GdFigure({ role: 'sister', height: FIG_H, facing: -1, raised: 0 }), R2, KS.sister[0], KS.sister[1], TO_CANDLE);
    sister2.raise(TURN_SCALES.at + 0.3, 0.5).lower(foldP, FOLD_BEFORE);
    sister2.pose(T.wAnd - 0.1, 'present', 0.4).pose(T.wrong - 0.1, 'stop', 0.25, 'spring').pose(T.wThink, 'plead', 0.5);
    sung(sister2, T.sisterWords, [T.lines.W]);
    // ---- principles
    const KP = LAYOUT.principles;
    // the card turns round as she sings "won't" (it lands on the word), then holds still to be read
    const rise = ctx.cin.portrait ? CARD_RISE.p : CARD_RISE.l;
    card = new PrinciplesCard(book, R3, KP.card[0], KP.card[1]).raise(TURN_PRIN.at + rise.at, rise.dur).turn(T.wont - CARD_TURN, CARD_TURN);
    brother3 = add(new GdFigure({ role: 'brother', height: FIG_H, facing: 1, raised: 0 }), R3, KP.brother[0], KP.brother[1], TO_CANDLE);
    brother3.raise(TURN_PRIN.at + 0.3, 0.5);
    brother3.pose(T.nWhy, 'hips', 0.4).pose(T.name - 0.1, 'point', 0.3, 'spring').pose(T.cant, 'boast', 0.3, 'spring').pose(T.wont, 'recoil', 0.4);
    sung(brother3, T.brotherWords, [T.lines.N]);
    sister3 = add(new GdFigure({ role: 'sister', height: FIG_H, facing: -1, raised: 0 }), R3, KP.sister[0], KP.sister[1], TO_CANDLE);
    sister3.raise(TURN_PRIN.at + 0.4, 0.5);
    sister3.pose(T.cWhy - 0.2, 'gesture', 0.4).pose(T.wont - CARD_TURN - 0.1, 'reach', 0.4, 'spring').pose(T.cCant, 'point', 0.3, 'spring').pose(T.can, 'present', 0.5);
    sung(sister3, T.sisterWords, [T.lines.C]);
    // (9:16 stacks the two notes under the card, in the x range every two-shot holds: at the brother's feet the recipes
    // note was cut by the frame's edge through 88-96; sweep 8)
    R3.note(GD_V2.principles.noteRecipes, ctx.cin.portrait ? KP.noteRecipesP : KP.noteRecipes, { t0: T.fail + 0.25, t1: T.name + 0.1, size: ctx.cin.portrait ? 0.62 : 0.72, lines: 3 });
    R3.note(GD_V2.principles.noteBurden, ctx.cin.portrait ? KP.noteBurdenP : KP.noteBurden, { t0: T.cName + 0.3, t1: T.cName + 1.6, size: ctx.cin.portrait ? 0.82 : 0.95, lines: 2 });
  },

  update(ctx, sub) {
    const t = sub.t;
    {
      const R = TURN_IN_THIN.ramp, land = TURN_IN.at + TURN_IN.dur;
      const thin = smooth(seg(t, land - 2 * R, land - R)) * (1 - smooth(seg(t, land, land + R)));
      book.update(t, { through: TURN_IN_THIN.through * thin });
    }
    // the row's set-up: the room's fill held down so the candle rakes (ROW_LIGHT)
    if (shotAt(sub.frameT).id === 'row') {
      book.light.window.intensity *= ROW_LIGHT.fill;
      book.light.ambient.intensity *= ROW_LIGHT.fill;
    }
    for (const f of figs) f.update(t);
    // (sweep 10 round 3, critic #12) the chest is first seen on the cut into the council, already rising: it showed from
    // 2% of its rise, two frames before the cut (71.97, 72.00), a grey ghost on the page in the wide
    chest.update(t, CHEST_OLD || sub.frameT >= TURN_IN.at + TURN_IN.dur + TURN_WIDE_AFTER);
    balance.update(t);
    card.update(t);
    // (sweep 8) the card's shadow sweeps across the sister in two frames as it passes square to the candle, a flicker on her dress
    // (92.2-92.3): held soft through the turn
    // (sweep 10 round 4) round every leaf turn the book's own shade (gd-book TURN_SHADE) stands in for this level: the
    // line above set it for the first turn only and this one overwrote it (71.90: the right page lit in one frame)
    book.light.candle.shadow.intensity = book.shade(t, 1 - (1 - CARD_TURN_SHADOW) * Math.sin(Math.PI * seg(t, T.wont - CARD_TURN, T.wont)));
    // the chamber rises with the page as it lands, then the table, then the elders one by one
    const foldS = 1 - minJerk(seg(t, TURN_SCALES.at - FOLD_BEFORE, TURN_SCALES.at));
    wall.set(minJerk(seg(t, TURN_IN.at + TURN_IN.dur - 0.2, TURN_IN.at + TURN_IN.dur + 0.5)) * foldS);
    table.set(minJerk(seg(t, T.elders - 0.3, T.elders + 0.3)) * foldS);
    // the pull-tab: drawn out while the heads turn, pushed back on "thing"
    pull.set(minJerk(seg(t, T.eElders - 0.15, T.never + 0.05)) - 0.85 * minJerk(seg(t, T.thing - 0.12, T.thing + 0.18)));
    const shot = shotAt(sub.frameT);
    const u = (a: number, b: number) => minJerk(seg(t, a, b));
    const P = ctx.cin.portrait;
    let pos: THREE.Vector3, tgt: THREE.Vector3, fov = P ? 50 : 34, focus: THREE.Vector3 | null = null;
    switch (shot.id) {
      case 'wide': {
        // the whole spread from above, still, while the pop-ups fold and the leaf turns
        const f = book.framing('spread', P);
        pos = f.pos;
        tgt = f.target;
        fov = f.fov;
        break;
      }
      case 'council': {
        // low at the right page's foot: the sister in front, the elders rising behind their table, the chest
        const k = u(shot.t0, shot.t1);
        pos = over(R1, -2.4, -16, P ? 10.5 : 8.8, P ? 13 : 11).lerp(over(R1, -1.2, -16, P ? 10 : 8.2, P ? 11 : 8.4), k);
        tgt = over(R1, -1.0, 0.5, P ? 3.0 : 3.6).lerp(over(R1, -0.2, 1.5, P ? 3.2 : 3.8), k);
        focus = over(R1, -2.5, -2, 3.5);
        fov = P ? 56 : 38;
        break;
      }
      case 'row': {
        // the left page: the row folds flat one by one, revealing the reader's note behind
        const k = u(shot.t0, shot.t1);
        // …then, on "you included", a push toward the brother as he folds
        const kYou = u(T.you - 0.3, shot.t1);
        // a low eye: figures folded flat read as flat, the note in the near foreground reads too. 9:16 (ROW_P) aims
        // higher so the note and the page's foot fill the lower frame; 16:9 (ROW_L) keeps every standing head under the scroll
        const R = P ? ROW_P : ROW_L;
        const at = (q: readonly number[]) => over(L1, q[0], -16, q[1], q[2]);
        const on = (q: readonly number[]) => over(L1, q[0], q[1], q[2]);
        pos = at(R.from.pos).lerp(at(R.to.pos), k).lerp(at(R.you.pos), kYou * 0.6);
        tgt = on(R.from.tgt).lerp(on(R.to.tgt), k).lerp(on(R.you.tgt), kYou * 0.6);
        focus = over(L1, 0.5, -7.0, 1.0);
        fov = R.fov;
        break;
      }
      case 'heads': {
        // a cut in on the five elders (the brother sings off): their heads whip about on the pull-tab, one turns
        // his blank back, two swivel away on "agree"; the camera holds, creeping in
        const k = u(shot.t0, shot.t1);
        const b = over(R1, -1.6, P ? HEADS_P.y : -8.5, P ? HEADS_P.up : 10.5, P ? 6 : 3.0);
        tgt = over(R1, -1.2, 4.6, P ? HEADS_P.tgt : 4.4);
        pos = tgt.clone().add(b.sub(tgt).multiplyScalar(1 - HEADS_CREEP * k));
        focus = over(R1, -1.0, 6.0, 4.5);
        fov = P ? 56 : 38;
        break;
      }
      case 'scales': {
        // the page lands; the balance with its two pans; on "Think of all…" in to the town's pan
        // (the town's pan is aimed at where it hangs after the slam, a fixed point: never its live swing)
        const kIn = u(shot.t0, shot.t0 + SCALES_SETTLE);
        const kTown = u(T.wThink - 0.2, shot.t1 - 0.05);
        const sp = P && !SCALES_P_OFF ? SCALES_P : { dx: 0, back: 1 };
        const wide = over(R2, -4.5 + sp.dx, -16, (P ? 19 : 15) * sp.back, (P ? 25 : 20) * sp.back);
        const mid = over(R2, -2.0 + sp.dx, -16, (P ? 16 : 12.5) * sp.back, (P ? 21 : 17) * sp.back);
        balance.update(T.wThink);
        const town = balance.world('town', new THREE.Vector3());
        balance.update(t);
        const close = town.clone().add(V(-3.0, P ? 3.0 : 2.6, P ? 15 : 12.5));
        pos = wide.lerp(mid, kIn).lerp(close, kTown * 0.85);
        tgt = over(R2, -1.0 + sp.dx, 0.5, 6.4).lerp(town.clone().add(V(0, 0.8, 0)), kTown);
        focus = tgt;
        fov = P ? 58 : 40;
        break;
      }
      case 'name': {
        // 16:9: the page lands; a medium on the brother (hands on hips, then demanding), the card rising behind him,
        // the sister beyond; the reader's note writes itself at his feet after "fail?". 9:16: the close of NAME_P
        const k = u(shot.t0 + 0.4, shot.t1);
        const KP = LAYOUT.principles;
        if (P) {
          // 9:16: the brother alone and whole, from his front-left and a little above, the card behind the lens's
          // right edge (NAME_P); a slow creep in
          tgt = over(R3, KP.brother[0] + NAME_P.x, KP.brother[1], NAME_P.up);
          const a = THREE.MathUtils.degToRad(NAME_P.az), e = THREE.MathUtils.degToRad(NAME_P.el);
          pos = tgt.clone().add(V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(NAME_P.dist * (1 - NAME_P.creep * k)));
          fov = NAME_P.fov;
          break;
        }
        pos = over(R3, KP.brother[0] - 3.0, KP.brother[1], 8.0, 17.5).lerp(over(R3, KP.brother[0] - 2.6, KP.brother[1], 8.0, 16.8), k);
        tgt = over(R3, KP.brother[0] + 3.6, KP.brother[1] - 0.6, 5.0);
        focus = over(R3, KP.brother[0], KP.brother[1], 3.5);
        fov = 40;
        break;
      }
      case 'card': {
        // close on the card, square to it, held almost still so it reads: its title, its four empty lines,
        // "(The Authour hath found none.)"; the brother's pointing hand comes in from the left
        const KP = LAYOUT.principles;
        const cardH = 10.4, cardW = 8.6;
        const vfov = P ? 58 : 30;
        const tanH = Math.tan(THREE.MathUtils.degToRad(vfov / 2));
        const k = u(shot.t0, shot.t1);
        if (P) {
          // 9:16: the brother and the card together (P_TWO)
          const f = twoShot(ctx.cin, vfov, KP.brother[0] - P_TWO.broBack, KP.card[1] - KP.brother[1], KP.card[0] + cardW / 2 + P_TWO.broMargin, 0);
          pos = over(R3, f.cx + P_TWO.azCard, KP.card[1], cardH * 0.56, f.d * (1.03 - 0.03 * k));
          tgt = over(R3, f.cx, KP.card[1], cardH * 0.5 + 0.6);
          focus = over(R3, KP.card[0], KP.card[1], cardH * 0.5);
          fov = vfov;
          break;
        }
        // 16:9: the card fills CARD_FILL of the height, the brother's pointing hand at its left
        const d = cardH / CARD_FILL / (2 * tanH);
        const cx = KP.card[0] - CARD_SHIFT;
        pos = over(R3, cx, KP.card[1], cardH * 0.56, d * (1.05 - 0.05 * k));
        tgt = over(R3, cx, KP.card[1], cardH * 0.5 + 1.4);
        focus = over(R3, KP.card[0], KP.card[1], cardH * 0.5);
        fov = vfov;
        break;
      }
      case 'swivel': {
        // from the right, a little closer and held still: the card swings round on "won't" — big in frame — and
        // its back reads: "which prove that it CAN be done", "(Nor any of these neither.)"
        const KP = LAYOUT.principles;
        const cardH = 10.4;
        const vfov = P ? 58 : 30;
        const tanH = Math.tan(THREE.MathUtils.degToRad(vfov / 2));
        if (P) {
          // 9:16: the card and the sister together (P_TWO)
          const w = swivelP(ctx);
          pos = w.pos;
          tgt = w.tgt;
          focus = over(R3, KP.card[0], KP.card[1], cardH * 0.5);
          fov = w.fov;
          break;
        }
        const d = cardH / Math.min(0.93, CARD_FILL + 0.08) / (2 * tanH);
        pos = over(R3, KP.card[0] + 5.0, KP.card[1], cardH * 0.52, d * 0.97);
        tgt = over(R3, KP.card[0] + 1.4, KP.card[1], cardH * 0.5 + 0.9);
        focus = over(R3, KP.card[0], KP.card[1], cardH * 0.5);
        fov = vfov;
        break;
      }
      default: {
        // the sister close, singer and scroll together (from her right, the card out of frame); then up and back to
        // a high look down on the note at her feet as it writes itself, she standing whole above it
        const KP = LAYOUT.principles;
        const k = u(T.cName + SISTER_UP[0], T.cName + SISTER_UP[1]);
        const nb = P ? KP.noteBurdenP : KP.noteBurden;
        const noteC: [number, number] = [nb.x + nb.w / 2, nb.y - nb.h / 2];
        const hx = noteC[0] + 0.6 + (P ? 0 : SISTER_HIGH_X);
        const H = P ? SISTER_HIGH.p : SISTER_HIGH.l;
        if (P) {
          // (sweep 9, critic #15) 9:16 starts on the card two-shot it cuts from (the whole card and the sister) and rises
          // from there: a cut in to her close showed half the card, "IPLES / EMY / AN be done", on "You can't name the one"
          const w = swivelP(ctx);
          pos = w.pos.clone().lerp(over(R3, hx + H.dx, H.y, H.up, H.d), k);
          tgt = w.tgt.clone().lerp(over(R3, hx + H.dx, noteC[1] + H.aim, H.lift), k);
          focus = over(R3, KP.sister[0], KP.sister[1], 4).lerp(over(R3, noteC[0], noteC[1], 0), k);
          fov = w.fov + (56 - w.fov) * k;
          break;
        }
        pos = over(R3, KP.sister[0] + 2.2, KP.sister[1], 7.6, 15).lerp(over(R3, hx + H.dx, H.y, H.up, H.d), k);
        tgt = over(R3, KP.sister[0] - 1.0, KP.sister[1], 5.2).lerp(over(R3, hx + H.dx, noteC[1] + H.aim, H.lift), k);
        focus = over(R3, KP.sister[0], KP.sister[1], 4).lerp(over(R3, noteC[0], noteC[1], 0), k);
        fov = 38;
        break;
      }
    }
    const ap = shot.id === 'card' || shot.id === 'swivel' ? APERTURE * 0.3 : shot.id === 'name' || shot.id === 'sister' || shot.id === 'row' ? APERTURE * 0.5 : APERTURE;
    ctx.cin.shot(pos, tgt, { fov, aperture: ap, focus: focus ? pos.distanceTo(focus) : pos.distanceTo(tgt) });
    ctx.cin.scene.background = new THREE.Color(0x070504);
    bookGrade(ctx.cin.grade);
    // the row's set-up (ROW_LIGHT): the left page sits nearest the candle (a touch less exposure keeps its print from
    // burning out); more contrast and falloff with the fill held down
    if (shot.id === 'row') {
      const g = ctx.cin.grade;
      g.exposure *= ROW_LIGHT.expo;
      g.contrast += ROW_LIGHT.contrast;
      g.vignette += ROW_LIGHT.vignette;
    }
  },

  lyrics: (ctx: SectionCtx, t: number) => {
    const s = shotAt(t);
    const P = ctx.cin.portrait;
    switch (s.id) {
      case 'wide':
        return { ...BOOK, place: P ? 0.12 : 0.12, x: 0.5, width: P ? 0.86 : 0.6 };
      case 'council':
        return P ? { ...BOOK, ...bandAbove(ctx.cin, sister1) } : { ...BOOK, place: 0.21, x: 0.5, align: 'center' as const, width: ROW_SCROLL_W };
      case 'row':
        // (sweep 8) 16:9: over the row's heads, not across them
        return { ...BOOK, place: P ? 0.17 : 0.125, x: 0.5, width: P ? 0.86 : ROW_SCROLL_W };
      case 'heads':
        // over the elders' heads (the brother sings off). (sweep 8) 16:9 keeps the row's scroll width: at 0.6 the older line,
        // still leaving as the shot cuts in (77.62-77.79), re-wrapped to two rows and rose off the frame's top, cut in half
        return { ...BOOK, place: P ? 0.13 : 0.15, x: 0.5, width: P ? 0.86 : ROW_SCROLL_W };
      case 'scales':
        // (sweep 8) 16:9 the row's width: at 0.6 the older line, leaving as "And think" comes in (80.5-80.7), re-wrapped to two rows and rose off the frame's top
        return { ...BOOK, place: P ? 0.15 : 0.19, x: 0.5, width: P ? 0.86 : ROW_SCROLL_W };
      case 'name':
        // 9:16: high and centred, where the card two-shot after it keeps it (the close on the brother has no room
        // beside him); 16:9: in the band above, beside the brother
        if (P) return { ...BOOK, place: 0.14, x: 0.5, width: 0.86 };
        return { ...BOOK, ...bandAbove(ctx.cin, brother3, { width: 0.46, place: 0.18 }) };
      case 'card':
      case 'swivel':
        // over the card's head, never over its words
        return { ...BOOK, place: P ? 0.14 : 0.16, x: 0.5, width: P ? 0.86 : 0.56 };
      default:
        // the sister's close and her rise to the note: the same high centred place as the card shots before it (her
        // line began over the card), so the scroll never moves mid-line
        // (sweep 8) 16:9: from the cut to her, right of centre: the card and the page's head pass left of it in her rise
        return { ...BOOK, place: P ? 0.14 : 0.16, x: P ? 0.5 : 0.71, width: P ? 0.86 : 0.52 };
    }
  },
};
export default section;
