import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { AFTER_LINE, BOOK, moveAt } from '../look.ts';
import { GdBook, bookGrade, type GdPage } from '../../../heroes/gd-book.ts';
import { GdFigure, POSES } from '../../../heroes/gd-figures.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import { pathCm, rectPts, outline, burin, type P } from '../../../heroes/gd-print.ts';
import { minJerk } from '../../../kit/motion.ts';
import { CH1 } from '../copy.ts';
import { TownPlate, townShade } from './a-town.ts';
import { FIRE_LIGHT } from './v1.ts';
import { chorusTimes, deathTimes, beatAt, findLine, LINES, type ChorusTimes } from './b-time.ts';
import { pageShot, mixShot, type Shot } from './b-cam.ts';
import { buildDream, type Dream } from './b-dream.ts';
import { buildPack, schedulePack, PACK, PACK_LEAF_CURL, type Pack } from './b-pack.ts';
import { buildDance, scheduleDeath1, turnTime, turnShot, TURN_DUR, DEATH1_WALKERS, type Dance } from './b-dance.ts';

/**
 * CH1 · 45.64–58.95 · "If I don't go, then someone will!" (builder B; docs/storyboard-15.md › CH1). The brother's
 * case for going, in three spreads of the book, each leaf turning on a line's downbeat:
 *
 *   R  RIVALS  45.64 → ≈51.7   "If I don't go, then someone will! / Somebody worse, with half my skill!"   gd-a's town
 *              plate: the brother singing in the foreground meadow; rival alchemists (gd-c, shabbier each one) rise
 *              up off the page in the town's lanes and square, one on each of "someone", "will", "Somebody", "worse",
 *              "half"; the camera pulls back from him to the whole town; the reader's note on "skill":
 *              "☞ Today: "If we don't build it, someone worse will.""
 *   D  DREAM   ≈51.7 → ≈55.0   "With the gold we'll feed the hungry, we'll cure every ill"   an emblem (b-dream.ts):
 *              a hand from the clouds pours a horn of plenty over the town; its washes bloom in, bread on "feed",
 *              physic on "cure"; the note on "ill": "☞ Today: "AI will cure every disease.""
 *   P  PACK    ≈55.0 → 58.95   "I have to go first! I have to go still!"   the brother, satchel on, rises off the
 *              left page, fist up on "I", pointing out of town on the second "I"; his furnace's dial creeps on past
 *              CLOSE! (PROTONS stays at 82); on the last downbeat the leaf starts to turn to the woodcut (death1)
 *
 * Words: copy.ts › CH1. Times: b-time.ts (chorusTimes). Spreads: a-town.ts (gd-a), b-dream.ts, b-pack.ts,
 * b-dance.ts. Edit map: EDIT.md › B.
 */

// ---------------------------------------------------------------- tweakables (page cm, s, rad)
/** the rivals: town spot, variant (0 neat … 3 the shabbiest), the word they rise on, a turn toward the candle */
/**
 * `at` (spread cm, the feet's fold line) overrides `spot`: a rival lies flat with its head toward the page's head
 * (turned by `turn`) until its word, so the 4.4 cm it lies across must be clear of every standing fold's base, the
 * gutter's curve and the other rivals. At lane1, lane2, lane3 and squareL they lay under house1, across the gutter
 * and under house3, and rose up through the houses (sweep 7): these fold lines clear every base by 0.75 cm or more.
 */
const RIVALS: { spot: string; at?: [number, number]; variant: number; word: keyof ChorusTimes; facing: 1 | -1; turn: number }[] = [
  // (sweep 9) 1.2 cm further up the lane: with the lanes shot aimed up the plate (R_B) its feet were at the frame's foot
  { spot: 'lane1', at: [-3.6, -1.8], variant: 0, word: 'someone', facing: -1, turn: -0.4 },
  // (these two stand on the gutter's curve: `levelLean` stands them plumb)
  { spot: 'lane2', at: [1.8, 0.1], variant: 1, word: 'will', facing: -1, turn: -0.6 },
  { spot: 'lane3', at: [1.9, 3.0], variant: 1, word: 'somebody', facing: 1, turn: -0.4 },
  { spot: 'squareL', at: [4.2, -0.3], variant: 2, word: 'worse', facing: 1, turn: -0.4 },
  { spot: 'square', variant: 3, word: 'half', facing: 1, turn: -0.45 },
];
/**
 * a figure standing on its fold stands square to the page, so on the gutter's curve it tips toward the gutter with the
 * paper (the rivals at lane2 and lane3, 1.8 cm out, tipped 20-40 degrees, as if falling across the roofs, 46-50.5; sweep
 * 8's hand-set leans had lane3's sign wrong and doubled it). `levelLean` measures the page's slope across the figure's
 * feet and returns the lean (rad, + forward, the doll about its feet) that stands it plumb: the slope's share in the
 * figure's own plane (its turn and facing). Every rival rises into it; `LEVEL` of it (1 = plumb)
 */
const LEVEL = 1;
function levelLean(page: GdPage, x: number, y: number, turn: number, facing: 1 | -1) {
  const a = page.point(x - 0.25, y, 0), b = page.point(x + 0.25, y, 0);
  // the page's rise along its own +x, in world terms (the right page's x runs away from the gutter, the left's toward it)
  const slope = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
  // the normal tips toward the page's -x by `slope`: its forward share for a figure facing `facing` turned by `turn`
  return LEVEL * slope * Math.cos(turn) * facing;
}
/**
 * (sweep 9) the rivals slide straight up out of hairline slits in the plate on their words (a pull-tab mechanism, as the
 * elders do in v2), over `up` s, plumb: lying flat on the plate until their word, seen from the low lanes shot, they read
 * as bodies fallen across the roofs (46-50.5, critic #4). `ink`: the slit's cut; `extra`: how much wider than a figure
 */
const RIVAL_SLIDE = { up: 0.55, ink: 0.035, extra: 0.3 };
/** the rivals' height on the town plate (cm; the town's own folk are 2.7) */
const RIVAL_H = 5.0;
/** the brother in the foreground by the road (left page cm), his height and turn toward the candle */
const BROTHER_AT: [number, number] = [6.0, -9.2];
const BROTHER_H = 6.2;
/**
 * his gestures on the chorus's first words ("If": he points; "Somebody": a fist): each starts `lead` s before its word
 * (the point just after the cut to him) and swings over `dur` s, settling with a little overshoot (at 0.4 s the point
 * crossed in about 0.1 s and smeared a frame at 45.77)
 */
const GESTURE = { lead: 0.1, dur: 0.7 };
/** page turns: rivals → dream just before "With", dream → pack just before "I" */
const TURN1_LEAD = 0.15;
const TURN2_LEAD = 0.3;
const TURN_D = 0.62;
/** the town folds flat from `from` s before turn 1 to `to` s after it starts: the right page's folds ride the lifting
 *  leaf, and still standing as it bent they crossed its curl (probe 51.93-52.13, sweep 7; was -0.15 .. +0.34). A
 *  stiff leaf instead (curl 0) landed with a brighter jump (centre 1.5 -> 2.5 flashes a second) */
const TOWN_FOLD = { from: 0.4, to: 0.05 };
/** lying flat as the leaf lands on them, the rivals and the brother are pressed into the paper (GdFigure sink, `depth` cm, wholly under the paper,
 *  from `at` of the turn over `dur` s, once flat): their layer stack stood 3 mm off the page and a corner poked up
 *  through the landing leaf (52.33-52.4) */
const LIE_PRESS = { at: 0.45, dur: 0.12, depth: 0.8 };
/** the leaf is thin paper (gd-book update's `through`): around each of the two turns (eased in and out over `ramp` s)
 *  the candle shines through its far face and the shadows lift to `shadow` of full (mv-flash, photosensitivity: the
 *  wide for turn 1 sits between two cuts 0.9 s apart, and the leaf's dark face and landing shadow on top of them made
 *  3.5 flashes a second in the frame's centre, 51.7-52.7) */
const TURN_THIN = { through: 0.8, shadow: 0.25, ramp: 0.25 };
/**
 * THE TWO TURNS' LEAF IS NEVER BRIGHTER THAN ITS PAGE (sweep 10 round 8, critic 8 defect 1). Lit through (TURN_THIN),
 * the leaf had no light cap: its blank back burned out to a white blade with no paper tone (52.03-52.17, 55.27-55.40)
 * and its printed face washed out as it came down (52.23-52.37, 55.50-55.63); in 9:16 the cut at 52.07 landed on the
 * white blade and the whole frame stepped by up to 19 of 255 from one frame to the next. Now both turns pass gd-book's
 * `cap: true` (the face the candle falls on: LEAF_CAP, CAP_LAND) and `thruCap: LEAF_THRU_CAP` (the light through the
 * far face, held to this many times the candle light the open page sends back: 1.7 matches the page, 2.2 glows a
 * little, 0.9 is grey). `&leafcap=0`: uncapped, as before; `&thrucap=<n>`: try a level
 */
// (round 8, second run) 1.3, was 1.7: at 1.7 the blank back still stepped the 9:16 frame +7.2 near 52.07 and the edge-on
// frame -7.3 at 52.20 (the limit is 6); at 1.3 the steps are 6.0-6.3 and the leaf is a shade under its page, still warm
// cream (the landings at 52.60 and 55.83 are cuts). `&thrucap=1.7`: the before
const LEAF_THRU_CAP = Number((typeof location !== 'undefined' && new URLSearchParams(location.search).get('thrucap')) || 1.3);
/** the turns' shutter (a fraction of a frame; the film's is 0.5): see `shutter()` in the section */
const LEAF_BLUR = { shutter: Number((typeof location !== 'undefined' && new URLSearchParams(location.search).get('leafblurq')) || 1.0) };
const LEAF_BLUR_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('leafblur') === '0';
/** the turns' sub-frames per frame at the full shutter (the film's is 8): see `samples()` in the section */
const LEAF_SPP = Number((typeof location !== 'undefined' && new URLSearchParams(location.search).get('leafsppq')) || 32);
const LEAF_SPP_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('leafspp') === '0';
const LEAF_CAPPED = typeof location === 'undefined' || new URLSearchParams(location.search).get('leafcap') !== '0';
/** the candle's shadow strength over the rivals' town */
const TOWN_SHADOW = townShade(0.62);
/** the dream's washes bloom over this long from "feed" and "cure" */
const BLOOM = 0.9;
/** the camera (page cm; w = cm across the frame's width, wP in 9:16) */
/** R1: low on the brother; R2: a truck across the town's lanes (spread X → page cm in the shot code) */
// (sweep 8) 9:16 `xP` stands left of him: the plate's key and its banner were cut by the frame's left edge ("he Brothers Worke-shop", "HE TOWNE")
const R_A = { x: BROTHER_AT[0] - 0.6, xP: BROTHER_AT[0] - 1.8, y: BROTHER_AT[1] + 1.6, w: 15, wP: 10, tilt: 1.0, lift: 3.2 };
/**
 * (sweep 8) a slow drift, not a 12 cm truck: every rival stays in frame as each rises (a blurred smear of roofs before).
 * (sweep 9, critic #4) aimed `y` (9:16 `yP`) cm up the plate: at 1.4 16:9's frame foot cut the brother to a hat and
 * shoulders (49.5) and 9:16's cut the plate's key at its left edge ("Worke-shop", "womans Yard", 47.3); now he and the
 * key are below the frame, the lanes and their rivals fill it
 */
const R_B0 = { X: -2.6, y: 4.6, yP: 4.4, w: 29, wP: 15.5, tilt: 0.84, lift: 1.6 };
const R_B1 = { X: 1.8, y: 4.6, yP: 4.4, w: 27.5, wP: 14.5, tilt: 0.84, lift: 1.6 };
/** R3: back down to the brother at the plate's foot, the reader's note written in the margin under him */
const R_C = { x: -0.6, y: -8.6, w: 25, wP: 15.5, tilt: 0.66, lift: 1.0 };
/** 9:16: R3 holds the note, the plate's key and the brother whole (sweep 8: at x -4.8, 15.5 wide, the key's second column was cut by the frame, "4 The Bro") */
const R_CP = { x: -1.0, y: -8.2, w: 25, wP: 21, tilt: 0.66, lift: 0.6 };
/** the reader's note on the rivals (left page cm, top-left), in its blank cartouche */
const NOTE_R = { x: -10.2, y: -8.2, w: 10.6, h: 2.9 };
// (sweep 8) stands back enough to keep the plate's title whole over the roundel; it was cut in half by the frame's top
const D_A = { x: -4.2, y: 3.6, xP: 0, yP: 0.4, w: 41, wP: 21.5, tilt: 0.28 };
const D_B = { x: -3.6, y: 3.6, xP: 0, yP: 0.0, w: 37.5, wP: 20, tilt: 0.3 };
/** the pack shot: his furnace and dial with the brother standing beside them (right page) */
const P_A = { x: 1.8, y: 1.6, w: 27, wP: 17, tilt: 0.6, lift: 1.4 };
const P_B = { x: 2.4, y: 1.9, w: 24, wP: 15.5, tilt: 0.64, lift: 1.6 };
/**
 * THE CAMERA'S CUTS (polish pass: hold, or one slow move; cut, never whip): to the rivals' lanes this long before
 * "someone", down to the brother and the note before "half", to the wide spread this long before each leaf turns,
 * and in to the next plate this long after it lands (s). `creep`: how far a held shot creeps in over its length.
 */
const CUT = { r2: 0.25, r3: 0.15, wide: 0.22, after: 0.06 };
const CREEP = 0.04;
/**
 * (sweep 10 round 9, critic 9 B1) 9:16, the dream: its line "With the gold we'll feed the hungry, we'll cure every ill"
 * rides at the frame's top (`DREAM_TOP_P`, of the frame's height), in the page's head margin above WHAT THE GOLD WOULD
 * BUY; at the foot (0.88) it lay for its whole life on the reader's note in the foot margin, `Today: "AI will cure
 * every disease."` (only the pointing fist showed). `&dreamtop=0`: at the foot, as before
 */
const DREAM_TOP_P = 0.07;
/**
 * (sweep 10 round 9, critic 9 defect 1) THE NOTES STAND WHOLE BEFORE THEIR CUTS: the rivals' note writes from "worse" to
 * `rivals` s after "half" (whole about 0.8 s before the cut to the wide; it was whole 0.4 s), the dream's from
 * `dream[0]` s after "hungry" to `dream[1]` s after "cure" (whole about 0.8 s before the cut; it finished on the cut).
 * `&notewhole=0`: as before
 */
/** (sweep 10 round 9, critic 9 defect 4) 16:9, the dream's line low at the left: its centre `DREAM_X` of the frame's width
 *  (0.21 cut the ribbon's left end with the frame's edge). `&dreamx=0`: 0.21 */
const DREAM_X = 0.235;
const DREAM_X_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('dreamx') !== '0';
const NOTE_WHOLE = { rivals: 0.2, dream: [-0.1, 0.15] };
const NOTE_WHOLE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('notewhole') !== '0';
const DREAM_TOP_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('dreamtop') !== '0';
const FOV = 24;
const APERTURE = 0.03;
const EXPOSURE = 1.0;

interface St {
  T: ChorusTimes;
  book: GdBook;
  town: TownPlate;
  rivals: GdFigure[];
  brother: GdFigure;
  dream: Dream;
  pack: Pack;
  dance: Dance;
  turn1: number;
  turn2: number;
  turn3: number;
  fire: THREE.PointLight;
}
const ST = new WeakMap<SectionCtx, St>();

const section: CinemaSection = {
  async setup(ctx) {
    const T = chorusTimes(ctx, 'ch1');
    const book = await GdBook.create(ctx.cin, { at: 0.42 });
    ctx.group.add(book.group);
    // ---- R: the town, its rivals and the brother
    const town = TownPlate.build(book, 'rivals');
    const rivals = RIVALS.map((r) => {
      const f = new GdFigure({ role: 'alchemist', variant: r.variant, height: RIVAL_H, facing: r.facing, raised: 1 });
      const sp = r.at ? (() => { const a = TownPlate.at(r.at![0]); return { page: a.side < 0 ? town.left : town.right, x: a.x, y: r.at![1] }; })() : town.spot(r.spot);
      sp.page.mount(sp.x, sp.y).add(f.group);
      f.group.rotation.z = r.turn;
      book.adopt(f.group);
      const tw = T[r.word];
      const level = levelLean(sp.page, sp.x, sp.y, r.turn, r.facing);
      // under the plate until its word, then up through its slit, plumb (RIVAL_SLIDE)
      const under = f.size.h + 0.3;
      f.pose(-1e9, { lean: level }, 0.001);
      f.sink(-1e9, 0.001, under).sink(tw - 0.08, RIVAL_SLIDE.up, -under);
      const hw = (f.size.w + RIVAL_SLIDE.extra) / 2, ct = Math.cos(r.turn), stn = Math.sin(r.turn);
      const slit: P[] = [];
      for (let i = 0; i <= 8; i++) {
        const u = -hw + (2 * hw * i) / 8, v = -0.012 * Math.sin((Math.PI * i) / 8);
        slit.push([sp.x + u * ct - v * stn, sp.y + u * stn + v * ct]);
      }
      sp.page.draw((c, S) => burin(c, S, slit, RIVAL_SLIDE.ink, { taper: 0.1 }));
      const p = POSES[r.variant >= 2 ? 'shrug' : 'boast'];
      f.pose(tw + 0.25, { ...p, lean: (p.lean ?? 0) + level }, 0.45, 'spring');
      return f;
    });
    const brother = new GdFigure({ role: 'brother', variant: 0, height: BROTHER_H, facing: 1 });
    town.left.mount(BROTHER_AT[0], BROTHER_AT[1]).add(brother.group);
    brother.group.rotation.z = -0.45;
    book.adopt(brother.group);
    brother.sing(T.if - 0.2, T.skillEnd);
    brother.say([...(findLine(ctx, 'ch1', LINES.C1)?.words ?? []), ...(findLine(ctx, 'ch1', LINES.C2)?.words ?? [])]);
    brother.pose(T.if - GESTURE.lead, 'point', GESTURE.dur, 'spring');
    brother.pose(T.somebody - GESTURE.lead, 'fist', GESTURE.dur, 'spring');
    // the reader writes in a blank cartouche the engraver left in the meadow: the note was written over the printed
    // windmill and bushes (50-51.9, the wording over the picture; sweep 8)
    const NB = NOTE_R;
    const box = rectPts(NB.x - 0.2, NB.y - NB.h, NB.x + NB.w + 0.2, NB.y + 0.1);
    town.left.draw((c, S) => {
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fill(pathCm(S, box));
      c.restore();
      outline(c, S, box, 0.03);
      outline(c, S, rectPts(NB.x - 0.08, NB.y - NB.h + 0.12, NB.x + NB.w + 0.08, NB.y - 0.02), 0.012);
    });
    town.left.paint((c, S) => {
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = '#000';
      c.fill(pathCm(S, box));
      c.restore();
    });
    town.left.note(CH1.noteRivals, NB, { t0: T.worse - 0.1, t1: T.half + (NOTE_WHOLE_ON ? NOTE_WHOLE.rivals : 0.5), size: 0.78, lines: 2 });
    // ---- D: the dream
    const dream = buildDream(book, 'dream');
    // (16:9: on the facing page by the gutter; 9:16, where the frame is the emblem's page: in its foot margin)
    const dw = NOTE_WHOLE_ON ? { t0: T.hungry + NOTE_WHOLE.dream[0], t1: T.cure + NOTE_WHOLE.dream[1] } : { t0: T.cure - 0.1, t1: T.ill + 0.2 };
    if (ctx.cin.portrait) dream.right.note(CH1.noteDream, { x: -9.4, y: -12.0, w: 18.8, h: 2.6 }, { ...dw, size: 0.8, lines: 2, align: 'center' });
    else dream.left.note(CH1.noteDream, { x: 2.4, y: 5.0, w: 8.0, h: 4.6 }, { ...dw, size: 0.8, lines: 3 });
    // ---- P: the brother packed, his furnace; and the woodcut the leaf turns to at the end
    const pack = await buildPack(book, 'pack');
    schedulePack(pack, T);
    pack.brother.say(findLine(ctx, 'ch1', LINES.C4)?.words ?? []);
    const dance = await buildDance(book, 'dance', { walkers: DEATH1_WALKERS, start: 0 });
    const DT = deathTimes(ctx, 'death1');
    scheduleDeath1(dance, DT, beatAt(ctx, DT.there1));
    const turn1 = T.with - TURN1_LEAD, turn2 = T.i - TURN2_LEAD, turn3 = turnTime(ctx);
    book.schedule([
      { t: -1e9, show: 'rivals' },
      { t: turn1, show: 'dream', dur: TURN_D },
      { t: turn2, show: 'pack', dur: TURN_D },
      { t: turn3, show: 'dance', dur: TURN_DUR, curl: PACK_LEAF_CURL },
    ]);
    for (const f of [...rivals, brother]) f.lower(turn1 - 0.15, TURN_D * 0.7).sink(turn1 + TURN_D * LIE_PRESS.at, LIE_PRESS.dur, LIE_PRESS.depth);
    const fire = new THREE.PointLight(FIRE_LIGHT.color, 0, 0, FIRE_LIGHT.decay);
    book.group.add(fire);
    ST.set(ctx, { T, book, town, rivals, brother, dream, pack, dance, turn1, turn2, turn3, fire });
  },
  prepare(ctx, t) {
    const st = ST.get(ctx);
    if (st && t > st.turn2 - 0.2) st.pack.rig.prepare(t);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { T, book } = st;
    const t = sub.t;
    const { cin } = ctx;
    const R = TURN_THIN.ramp, around = (a: number) => smooth(seg(t, a - R, a)) * (1 - smooth(seg(t, a + TURN_D, a + TURN_D + R)));
    const thin = Math.max(around(st.turn1), around(st.turn2));
    book.update(t, { through: TURN_THIN.through * thin, cap: LEAF_CAPPED, thruCap: LEAF_CAPPED ? LEAF_THRU_CAP : 0 });
    // (sweep 8) the town's shadows soft (TOWN_SHADOW): at full strength the standing folds' long shadows lay as black smears across the roofs
    // (sweep 10 round 4) the level at rest changes under the first turn's own shade (gd-book TURN_SHADE), mid-turn
    const shade = t < st.turn1 + TURN_D * 0.5 ? TOWN_SHADOW : 1;
    book.light.candle.shadow.intensity = book.shade(t, shade);
    // a pop-up book folds flat as its leaf turns: the town's folds and figures go down before the leaf lands on them
    const fold = 1 - minJerk(seg(t, st.turn1 - TOWN_FOLD.from, st.turn1 + TOWN_FOLD.to));
    st.town.update(t, { raise: fold });
    for (const f of st.rivals) f.update(t);
    st.brother.update(t);
    st.dream.update(t, { feed: minJerk(seg(t, T.feed - 0.1, T.feed - 0.1 + BLOOM)), cure: minJerk(seg(t, T.cure - 0.1, T.cure - 0.1 + BLOOM)) });
    st.pack.rig.update(t);
    // the pack's furnace lights its wall too (v1.ts › FIRE_LIGHT), while its spread is open
    {
      const m = st.pack.rig.at('fire');
      const on = t > st.turn2 + TURN_D * 0.6 && t < st.turn3 ? 1 : 0;
      st.fire.intensity = FIRE_LIGHT.intensity * on * (1 + 0.1 * Math.sin(t * 11.3) + 0.06 * Math.sin(t * 26.9 + 1.1));
      st.fire.position.copy(st.pack.right.point(m.x, m.y, FIRE_LIGHT.z));
    }
    st.pack.brother.update(t);
    st.dance.death.update(t);
    st.dance.proc.update(t);
    // ---- camera
    const P = cin.portrait;
    const aspect = cin.W / cin.H;
    const shot = (page: typeof st.town.left, s: { x: number; y: number; xP?: number; yP?: number; w: number; wP: number; tilt: number; lift?: number }) =>
      pageShot(page, P ? s.xP ?? s.x : s.x, P ? s.yP ?? s.y : s.y, { w: P ? s.wP : s.w, tilt: s.tilt, fov: FOV, aspect, lift: s.lift });
    const townShot = (s: typeof R_B0) => {
      const at = TownPlate.at(s.X);
      return shot(at.side < 0 ? st.town.left : st.town.right, { ...s, x: at.x });
    };
    const spread = turnShot(book, P);
    const ft = sub.frameT;
    const k = (a: number, b: number) => minJerk(seg(t, a, b));
    const creep = (a: Shot, u: number): Shot => ({ ...a, pos: a.target.clone().add(a.pos.clone().sub(a.target).multiplyScalar(1 - CREEP * u)) });
    const tR2 = T.someone - CUT.r2, tR3 = T.half - CUT.r3;
    const tW1 = st.turn1 - CUT.wide, tD = st.turn1 + TURN_D + CUT.after;
    const tW2 = st.turn2 - CUT.wide, tP = st.turn2 + TURN_D + CUT.after;
    const tW3 = st.turn3 - CUT.wide;
    let s: Shot;
    // R1 low on the brother; R2 a cut to the lanes, one slow truck across them as the rivals rise; R3 a cut down to
    // the brother and the reader's note; the wide spread for each turn; the dream and the pack held, creeping in
    if (ft < tR2) s = creep(shot(st.town.left, R_A), k(T.if - 0.3, tR2));
    else if (ft < tR3) s = mixShot(townShot(R_B0), townShot(R_B1), k(tR2, tR3));
    else if (ft < tW1) s = creep(shot(st.town.left, P ? R_CP : R_C), k(tR3, tW1));
    else if (ft < tD) s = spread;
    else if (ft < tW2) s = mixShot(shot(st.dream.right, D_A), shot(st.dream.right, D_B), k(tD, tW2));
    else if (ft < tP) s = spread;
    else if (ft < tW3) s = mixShot(shot(st.pack.right, P_A), shot(st.pack.right, P_B), k(tP, tW3));
    else s = spread;
    // a deeper focus where a note must read across the frame (the rivals' margin, the dream's facing page)
    const deep = Math.max(minJerk(seg(t, T.half - 0.2, T.skill)) * (t < st.turn1 + TURN_D ? 1 : 0), t > st.turn1 && t < st.turn2 ? 1 : 0);
    cin.shot(s.pos, s.target, { fov: s.fov, focus: s.focus, aperture: APERTURE * (1 - 0.7 * deep) });
    cin.grade.exposure = EXPOSURE;
    bookGrade(cin.grade);
    cin.scene.background = new THREE.Color('#0b0806');
  },
  // a short shutter while leaves turn and the camera travels between spreads
  shutter: (ctx, t) => {
    const st = ST.get(ctx);
    if (!st) return 0.5;
    const near = (a: number) => t > a - 0.3 && t < a + TURN_D + 0.1;
    // (sweep 10 round 8, fourth stretch) inside each of the two turns the shutter opens from 0.25 to LEAF_BLUR.shutter
    // (eased over TURN_THIN.ramp either side, as the leaf's light): the leaf's brightest and edge-on moments spread
    // over more film time, so no frame-to-frame step passes the flash limit. `&leafblur=0`: 0.25, as landed
    if (!LEAF_BLUR_OFF && (near(st.turn1) || near(st.turn2))) {
      const R = TURN_THIN.ramp, around = (a: number) => smooth(seg(t, a - R, a)) * (1 - smooth(seg(t, a + TURN_D, a + TURN_D + R)));
      return 0.25 + (LEAF_BLUR.shutter - 0.25) * Math.max(around(st.turn1), around(st.turn2));
    }
    return near(st.turn1) || near(st.turn2) || t > st.turn3 - 0.3 ? 0.25 : 0.5;
  },
  // (sweep 10 round 8, fifth stretch) the sub-frames follow the shutter: 8 at its 0.25, LEAF_SPP at LEAF_BLUR's full
  // frame (eased as the shutter), so the leaf's smear reads as one continuous blur, not 5-6 stepped ghosts.
  // `&leafspp=0`: 8 throughout, as landed
  samples: (ctx, t) => {
    const st = ST.get(ctx);
    if (!st || LEAF_SPP_OFF || LEAF_BLUR_OFF) return 8;
    const R = TURN_THIN.ramp, around = (a: number) => smooth(seg(t, a - R, a)) * (1 - smooth(seg(t, a + TURN_D, a + TURN_D + R)));
    const near = (a: number) => t > a - 0.3 && t < a + TURN_D + 0.1;
    if (!near(st.turn1) && !near(st.turn2)) return 8;
    return Math.round(8 + (LEAF_SPP - 8) * Math.max(around(st.turn1), around(st.turn2)));
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...BOOK };
    // R: the banderole beside the singing brother, then over the sky of the town; D: over the emblem's motto;
    // P: over the pack spread's head
    // (each placement changes the moment the line before has been sung, before the next line's first word, so a
    // scroll never moves while its words are being sung)
    const T = st.T;
    if (t < T.willEnd + AFTER_LINE) return { ...BOOK, place: P ? 0.1 : 0.1, x: P ? 0.5 : 0.64 };
    // (a hair after each line's last word, look.ts `AFTER_LINE`: on the word's last instant the line drew its last
    // frames in the next place, 51.73 "Somebody worse…" at the bottom left, 55.07 "With the gold…" at the top; sweep 10
    // round 3, critic #4)
    const mv = moveAt(t, T.skillEnd + AFTER_LINE, T.illEnd + AFTER_LINE);
    if (t < T.skillEnd + AFTER_LINE) return { ...BOOK, place: P ? 0.12 : 'high', ...mv };
    // the dream: low on the left, over the empty foot of the left page (the motto and the emblem stay clear)
    if (t < T.illEnd + AFTER_LINE) return { ...BOOK, place: P ? (DREAM_TOP_ON ? DREAM_TOP_P : 0.88) : 'low', x: P ? 0.5 : DREAM_X_ON ? DREAM_X : 0.21, width: P ? undefined : 0.36, ...mv };
    // (sweep 8) the pack: 16:9 over the page's head, not over A YELLOW SHEEN at the dial's top
    return { ...BOOK, place: P ? 0.1 : 0.085, ...mv };
  },
};
export default section;
