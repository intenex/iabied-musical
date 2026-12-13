import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { seg, clamp01, hit } from '../../../kit/anim.ts';
import { minJerk, springStep } from '../../../kit/motion.ts';
import { VERSE, VERSE_DARK, SPACE, gangOnSlip, SHADOW_MAP, setShadowMap } from '../look.ts';
import { SHARED, V2 } from '../copy.ts';
import { FT } from '../palette.ts';
import { FtPage, deskGrade, FT_CAM, slam, warpZ, type Stamp } from '../../../heroes/ft-page.ts';
import { FtGap } from '../../../heroes/ft-gap.ts';
import { CH1_LEFT_BASE } from './ch1.ts';
import { v2Times, type V2Times } from './v2-time.ts';
import { frame, blend, apply, push, type View } from './v2-cam.ts';
import { CARD, cardFront, cardBack, lostArt, type ReportWords } from './v2-art.ts';
import { ProbeCard, cardStamp, buildStampTool, HINGE_GAP } from './v2-card.ts';
import { patchArt, DESIGNS, PATCH_R } from './v2-patch.ts';
import { probeSketches, VIKING_DISH, type ProbeKey } from './v2-sketch.ts';
import { SpaceSet, SPACE_WOOD } from './v2-space.ts';
import { printMargin, printCaption } from './br-hud.ts';
import { LineHome, PaperDish } from './v2-cord.ts';
import { UnderstoodMeter } from './v2-meter.ts';
import { buildTangle, type Tangle } from './v2-grown.ts';

/**
 * VERSE 2 · 56.6–82.2 · THE PROBES (builder C).
 * Storyboard: docs/storyboard-13.md › V2. Brief: docs/book/13-first-try.md. Book: Ch. 10, SPACE PROBES: once
 * launched, a probe is out of reach ("you can't just run out and fix it"); four lost to tiny mistakes despite the
 * best teams, even the antenna meant to fix things from Earth; and probes are crafted, not grown.
 *
 * The device: four archive cards hinged on THE GAP. Each front (left, BEFORE: the mission on the ground) carries
 * its embroidered mission patch and a blue GROUND TESTS PASSED; at launch the card flips over the line and lands
 * face down on the right (AFTER), showing its typed failure report. Nothing that crosses comes back.
 *
 * Shots (chosen by the FRAME's time):
 *   S1 SPACE    → "Mars"       out in space: the red line hanging in the dark, Earth left of it; a probe crosses it
 *                              on "launched" and is gone; a chrome wrench tumbles past on the right ("Nobody's up
 *                              there with a wrench!")
 *   S2 OBSERVER → "Climate"    the page: the Observer patch close; the card flips over the line on "eight"; the red
 *                              price stamp on "million"; the valve sketch leaks on "leaky little valve"; RUPTURE on "boom"
 *   S3 CLIMATE  → "Polar"      patch; flip on "pounds"; the red and blue paths; BURNED UP? / SKIPPED OFF?
 *   S4 POLAR    → "Viking"     patch; flip on "legs"; it shakes, thinks LANDED!, ENGINE OFF in midair, falls on "ground"
 *   S5 VIKING   → "Crafted"    patch; flip on "got": the twine pulls taut from Earth across the line (LINE HOME); the
 *                              battery update rides up it; the paper antenna turns away on "turned … round"; the gang's
 *                              "There goes the line home!": the twine slips off and falls slack
 *   S6 CRAFTED  → "And"        the whole page: the UNDERSTOOD meter lands on the left and swings to 100%; a blue
 *                              UNDERSTOOD: 100% stamp on each card in turn
 *   S7 FELL     → "AI"         four wooden stamps come down at once on "fell": LOST, with each probe's date
 *   S8 GROWN    → end          a tangle of blue light grows over the AFTER side ("grown"); the meter swings to 0; the
 *                              red UNDERSTOOD: 0.000% stamp on "knows"
 * Words: copy.ts V2 (+ SHARED.probes, SHARED.tries). Word times: v2-time.ts. Edit map: ../EDIT.md (C · V2).
 */

// ---------------------------------------------------------------- tweakables (page cm; seconds)
/** the card rows' centres (page y): Observer, Climate, Polar, Viking */
export const ROWS = [5.3, -1.2, -7.7, -14.2];
export const KEYS: ProbeKey[] = ['observer', 'climate', 'polar', 'viking'];
/** each card flips over the line on this word (+ FLIP_LEAD s) */
export const flipT = (T: V2Times) => [T.eight, T.pounds, T.legs, T.got].map((t) => t + FLIP_LEAD);
const FLIP_LEAD = 0.0;
/** the red price stamp on each back lands on this word */
export const priceT = (T: V2Times) => [T.million, T.not, T.shaky, T.battery + 0.1];
/** stamps on each back: centre (card cm from the hinge, y down), size, tilt. Each has its own place under the typed
 *  report (BACK in v2-art.ts ends by y 3.65), so none prints over a word: the price and UNDERSTOOD on one row, LOST on
 *  its own row below them (sweep 8, the user: "a lot of the wording overlaps itself with later stamps": LOST lay across
 *  the typed cause) */
export const PRICE = { x: 1.95, y: 4.28, w: 3.0, h: 1.02, rot: -0.03 };
/** S6: the blue UNDERSTOOD stamp on each back, one per word */
export const UNDERSTOOD = { x: 5.1, y: 4.28, w: 3.0, h: 1.02, rot: 0.02 };
export const understoodT = (T: V2Times) => [T.best, T.had, T.knew, T.bolt6];
/** S7: the red LOST stamp on each back, its date beside the word, its ends in line with the row above; all four on "fell" */
export const LOST = { x: 3.525, y: 5.48, w: 6.15, h: 1.2, rot: -0.012, hover: 26 };
/** the front's blue stamp (already there: the mission passed its tests on the ground) */
const TESTS = { x: 9.85, y: 3.9, w: 4.6, h: 1.7, rot: -0.05 };
/** the patch thread colours of each card's merrowed edge */
export const EDGE = [FT.threadGold, FT.threadOrange, FT.threadWhite, FT.threadNavy];
/** S1: the wrench's size (× ft-gap's 15 cm wrench, in space metres) and its drift, entering on "Nobody's". Its place is
 *  set in the frame (sx, sy: −1..1 across the frame's half-width and half-height; d: metres in front of the lens), so
 *  it sits right of the line, above the lyrics and clear of the caption in both aspects */
const WRENCH = {
  scale: 0.064,
  l: { from: { sx: 1.35, sy: 0.6, d: 2.0 }, to: { sx: 0.52, sy: 0.22, d: 2.5 } },
  p: { from: { sx: 1.5, sy: 0.45, d: 3.0 }, to: { sx: 0.32, sy: 0.12, d: 3.7 } },
  spin: new THREE.Vector3(0.7, 0.2, 0.95),
};
/** S1: the camera (space metres): from a wide on Earth and the line, drifting right after the probe */
const S1_CAM = {
  l: { pos0: new THREE.Vector3(-2.5, 0.6, 8.5), pos1: new THREE.Vector3(1.2, 0.3, 7.6), tgt0: new THREE.Vector3(-6, -3.5, -30), tgt1: new THREE.Vector3(3.5, -1.5, -30), fov: 36 },
  p: { pos0: new THREE.Vector3(-3.0, 0.6, 9.5), pos1: new THREE.Vector3(0.8, 0.4, 8.4), tgt0: new THREE.Vector3(-5, -2.5, -30), tgt1: new THREE.Vector3(1.6, -1.0, -30), fov: 56 },
};
/** S1: the lens (space metres): the line and Earth fall soft when the wrench is in focus */
const S1_APERTURE = 0.016;
/** S5: Earth drawn on the BEFORE side of Viking's row (under the card until it flips: y within ROWS[3] ± (3.15 − r)),
 *  the pin at its centre. The twine runs from it over Viking's card back to the antenna: y sets where it crosses the
 *  typed report. (Sweep 9: at -14.72 it ran along OVERWROTE THE ANTENNA'S, and once the antenna had turned it lay flat
 *  along IT HAD WORKED FOR 6 YEARS. Now Earth's pin is level with the antenna's feed, DISH_REST aiming the dish down
 *  at it, so the twine lies flat in the gap between CAUSE's first two rows (Viking's card-y 2.15: the rows' caps are
 *  1.755-2.04 and 2.255-2.54, BACK in v2-art.ts), and LINE_SLIP lets it go as the antenna swings away. Crop 71.6 and
 *  72.4 after any change to the report, the card's row or the dish) */
export const EARTH = { x: -7.2, y: -13.3, r: 1.85 };
/** S5: the twine slips off the feed as the antenna swings away: from `after` s past "turned" until `end` s past the
 *  gang's "goes", its end left where the feed was (the dish turns out of it, it isn't dragged round; sweep 9: it held
 *  taut until "round", dragged flat along IT HAD WORKED FOR 6 YEARS while the report was read). v2-pages.ts draws the
 *  same state */
export const LINE_SLIP = { after: 0, end: 0.4 };
/** the twine's slack (0 taut … 1 slipped off and lying on Earth's side) at t */
export const lineSlack = (T: V2Times, t: number) => seg(t, T.turned + LINE_SLIP.after, T.goes + LINE_SLIP.end);
/** S5: the BATTERY UPDATE tag's ride from Earth (0) to the antenna (1) between "battery" and "turned": the share of the
 *  ride's time is raised to `pow`, so it runs the page slowly and crosses the card's typed report fast (sweep 9: at
 *  an even pace it lay over MISSION and CAUSE for half a second) */
export const UPDATE_PACE = { pow: 1.8 };
export const updateRide = (T: V2Times, t: number) => Math.pow(seg(t, T.battery, T.turned - 0.05), UPDATE_PACE.pow);
/** S5: the paper antenna turns away from Earth by this much (rad) on "turned … antenna" */
export const DISH_TURN = 2.5;
/** S5: the antenna's aim before it turns (rad from level, + = its feed down toward Earth): its feed 2.67 cm from the
 *  pin (v2-cord.ts dishCanvas) sits 2.67 sin(DISH_REST) below the pin, level with Earth's pin */
export const DISH_REST = 0.15;
/** S6: the pen draws one bolt below the meter, every size on it, on "Crafted … bolt" (page cm: the bolt's axis centre) */
const BOLT = { x: -6.6, y: -10.75, size: 0.4 };
/** S6–S8: the meter stands on the BEFORE side, its face to the reader; it drops in this long before "Crafted" lands */
export const METER = { x: -7.0, y: -3.6, drop: 0.32 };
/** the meter's reading: up to 100 this long after "Crafted", down to 0 from "grown" (it swings, overshoots, settles) */
const METER_UP = 0.1;
/** S8: the tangle's mound over the AFTER side (page cm), grown from "grown" to "Nobody" + GROW_TAIL */
export const TANGLE = { x0: 0.6, x1: 13.8, y0: -17.6, y1: 8.2, h: 5.2 };
export const GROW_TAIL = 0.5;
/** how much extra bloom the grade takes as the tangle glows */
const TANGLE_BLOOM = 0.22;
/** how far the lamp dims so the tangle's blue light reads */
const TANGLE_DIM = 0.78;
/** how high its head starts and ends (cm): above the frame, so it doesn't appear and vanish in mid-air */
const ZERO_HOVER = 24;
/**
 * S8: a typed caption that says what "grown" means (sweep 10 round 8, critic 8's list 1 row 2): the line turns on the
 * word and nothing on screen said it until the bridge. In the bridge caption's hand (`printCaption`, br-hud.ts): it
 * comes in `in` s after "grown" over `fade`, and goes `out` s before the section's end. 16:9 (`l`) on the dark desk
 * left of the pad, clear of the meter; 9:16 (`p`) across the top, above the counters. Frame fractions; `lines` caps
 * the rows. Words: `V2.grownNote` in copy.ts. `on` false = no caption (`&grownnote=0`).
 */
const GROWN_NOTE = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('grownnote') === '0'),
  in: 0.05,
  fade: 0.3,
  out: 0.35,
  l: { x: 0.136, y: 0.22, w: 0.205, lines: 5 },
  p: { x: 0.5, y: 0.075, w: 0.9, lines: 3 },
};
/** S6-S8, 16:9: the lamp's pool on the walnut all round the pad (x the page's DESK_APRON level; ft-page.ts `deskPoolL`),
 *  so the pad no longer stands as an island between black sides (critic 8's AAA gap 3). Before: `&poolwide=0` */
const V2_POOL_L = 0.6;
/** S8: the red 0.000% stamp (page cm) on "knows" */
export const ZERO = { x: -7.0, y: -7.9, w: 9.6, h: 1.9, rot: -0.04 };
/** S2–S5's patch close: a low raking macro on the embroidery (the lens's tilt off straight down, drifting tilt →
 *  tilt2; dy = page cm the framing moves up the card) with a shallow focus on the patch, so the next card's patch,
 *  nearer the lens under the lyric band, falls soft (aperture page cm; more samples so the blur is smooth) */
const PATCH_CAM = { tilt: 0.98, tilt2: 0.92, dy: 0.6, aperture: 0.5, apertureP: 0.26, samples: 48, fx: -9.85, fz: 0.15 };
// (9:16 sees the TRIES counter far up the page: a smaller aperture, or its blur shows as stepped copies)
// (fx, fz: the focus point, page cm: the patch's centre on the card's front, a little above the paper)
/** S2–S5 cuts: out to the wide this long before the flip, back in on the report this long after it (the flip takes
 *  0.77 s), and every held framing creeps in by `creep` of its distance; Viking's cut back for the gang's line lands
 *  `home` s before "round" */
const ROW_CUT = { wide: 0.18, back: 0.85, creep: 0.05, home: 0.06 };
/** a patch close shorter than this (s) is dropped and its row opens on the wide (critic 3, sweep 10: Viking's close
 *  lasted 8 frames, 69.97-70.23, "Viking" to just before "got", then cut wide on the same patch: a jump).
 *  Before frame: `&cuts=0` */
const PATCH_MIN = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cuts') === '0' ? 0 : 0.4;
/** row i's patch close runs from its line's start to here: the cut out wide, or the line's start when it is dropped */
function patchEnd(T: St['T'], i: number) {
  const a0 = [T.l2, T.l3, T.l4, T.l5][i] - 0.06;
  const cut = flipT(T)[i] - ROW_CUT.wide;
  return cut - a0 < PATCH_MIN ? a0 : cut;
}
/** S8's cut back out to the whole page lands this long before "knows"; its held framings creep by `creep` */
const END_CUT = { all: 0.3, creep: 0.04 };
/** S8's last framing (the whole page on "knows"), 16:9: the share of the frame kept for the read-along (`low`) and the
 *  page width framed. (Sweep 10 round 3, critic 3's defect 8: at low 0.2 the card's top edge cut the bolt drawing's
 *  dimension and the red Earth pin, scraps of both poking out above it.) `on` false = the old framing (`&s8frame=0`) */
const S8_ALL_L = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('s8frame') === '0'),
  low: 0.3,
  w: 29.5,
  /** the close beside the meter before it (from "AI is grown"): its read-along share (it was the section's 0.26) */
  lowClose: 0.36,
};
/**
 * S6-S8, 16:9: the read-along card gets a clean place (sweep 10 round 4, critic 4's defect 4). From "Crafted by the
 * best" to "a single bolt" (74.5-81.3) the card lay on the page's lower drawings: the red Earth pin half under its top
 * edge, the bolt drawing's lower half under it with EARTH / (THE SECOND CHANCE) poking out below, the LINE HOME tag
 * touching it. Each framing now keeps more of the frame for the card (`low` = the share of the frame's height), so the
 * page's lower drawings sit above it and the card lies on the page's foot and the desk:
 *   - `near`: S6's opening framing (its `low`, the page y it centres on, the page cm it frames top to bottom)
 *   - `wide`, `push`: S6's whole page and S7's push (their `low`)
 *   - `all`, `close`: S8's whole page and its low close beside the meter (they replace S8_ALL_L's `low` / `lowClose`)
 * `on` false = the framings before (`&v2card=0`). 9:16 never reads it (its card lies on the walnut under the pad).
 */
const END_CARD_L = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('v2card') === '0'),
  near: { low: 0.37, y: -4.0, h: 22 },
  wide: 0.34,
  push: 0.34,
  all: 0.34,
  close: 0.46,
};
/** S1: the camera's turn after the probe starts this long into the shot and ends on "wrench" (one slow move) */
const S1_PAN_DELAY = 0.2;
/** portrait: the camera rides the twine with the update from "battery" + [0] (or the cut in on the report, if later)
 *  to the cut back on "round" (one slow move) */
const VIKING_RIDE = [0.15];
/** portrait: the row shots aim this far up the page (cm) so the card sits mid-frame */
const PORTRAIT_AIM = 3.2;

interface St {
  T: V2Times;
  space: SpaceSet;
  page: FtPage;
  gap: FtGap;
  cards: ProbeCard[];
  impacts: ((t: number) => number)[];
  dish: PaperDish;
  line: LineHome;
  meter: UnderstoodMeter;
  tangle: Tangle;
  tools: THREE.Group[];
  zero: Stamp;
}
const ST = new WeakMap<SectionCtx, St>();

type ShotId = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'S7' | 'S8';
function shotAt(T: V2Times, ft: number): { s: ShotId; a: number; b: number } {
  const cuts: [ShotId, number][] = [
    ['S1', T.l1 - 0.2],
    ['S2', T.l2 - 0.06],
    ['S3', T.l3 - 0.06],
    ['S4', T.l4 - 0.06],
    ['S5', T.l5 - 0.06],
    ['S6', T.l6 - 0.06],
    ['S7', T.g2 - 0.04],
    ['S8', T.l7 - 0.06],
  ];
  let i = 0;
  while (i + 1 < cuts.length && ft >= cuts[i + 1][1]) i++;
  return { s: cuts[i][0], a: cuts[i][1], b: cuts[i + 1]?.[1] ?? T.end };
}

function report(k: ProbeKey, i: number): ReportWords {
  const p = SHARED.probes[k];
  // (a translated cause carries its own label before a full-width colon, 推定原因：…: the second branch; English never has one)
  const m = p.cause.match(/^((?:PROBABLE )?CAUSE:|[^:：]{1,12}?：)\s*(.*)$/);
  return {
    head: V2.report.head,
    no: V2.report.no(i),
    mission: V2.report.mission,
    name: p.name,
    year: p.year,
    causePre: m ? m[1] : V2.report.cause,
    cause: m ? m[2] : p.cause,
    status: V2.report.status[k],
    costLabel: V2.report.cost,
    cost: p.cost,
  };
}

/** the meter's reading at t */
export function meterValue(T: V2Times, t: number) {
  const up = springStep(t, T.l6 + METER_UP, 3.2, 0.42);
  const down = springStep(t, T.grown, 1.6, 0.5);
  const v = 100 * up * (1 - down);
  // the needle's tremor (a live instrument)
  return v + 0.4 * Math.sin(t * 23) * up * (1 - down);
}

const section: CinemaSection = {
  async setup(ctx) {
    const T = v2Times(ctx);
    const { cin } = ctx;
    const space = await SpaceSet.create(cin);
    space.wrench.scale.setScalar(WRENCH.scale);
    ctx.group.add(space.group);
    // the page: the lamp dims a little as the tangle's light takes over
    const tangleOn = (t: number) => seg(t, T.grown - 0.1, T.nobody);
    // (16:9: the lamp's pool on the walnut round the pad from S6's wide on: V2_POOL_L)
    const page = await FtPage.create(cin, { dim: (t) => 1 - TANGLE_DIM * tangleOn(t), deskPoolL: (t) => (t >= T.l6 - 0.06 ? V2_POOL_L : 0) });
    page.writeHeader(-20, -10);
    const gap = await FtGap.create(cin);
    gap.placeOn(page);
    v2Counters(ctx, gap, T);
    ctx.group.add(page.group);

    // Earth (under Viking's card until it flips), the 0.000% stamp
    const { zero } = v2PageMarks(page, T);

    const cards: ProbeCard[] = [];
    const impacts: ((t: number) => number)[] = [];
    const fl = flipT(T);
    KEYS.forEach((k, i) => {
      const p = SHARED.probes[k];
      const art = patchArt(DESIGNS[k]({ name: p.name, year: p.year }), { edge: EDGE[i], seed: i + 1 });
      const bp = cardBackParts(k, i, T);
      const front = cardFront({ seed: i + 7, print: V2.front.print, no: V2.report.no(i), id: `try/v2/front${i + 1}` });
      const card = new ProbeCard({ front, back: bp.back, patch: art, sketches: bp.sketches, seed: i + 1, envMap: cin.envMap });
      card.group.position.set(0, ROWS[i], 0.012);
      card.flipAt(fl[i]);
      page.sheet.add(card.group);
      card.stampFront(cardStamp(V2.front.tests, TESTS.w, TESTS.h, '#2348A8', 40 + i), { ...TESTS, t: -1e9 });
      for (const st of bp.stamps) impacts.push(card.stampBack(st.cv, st).impact);
      cards.push(card);
    });

    // Viking's paper antenna on its brass pin, and the line home
    const vk = cards[3];
    const dish = new PaperDish(cin.envMap);
    dish.group.position.set(-(HINGE_GAP + VIKING_DISH.x), CARD.h / 2 - VIKING_DISH.y, -0.012);
    dish.group.rotation.y = Math.PI;
    vk.pivot.add(dish.group);
    vk.mount(dish.group, VIKING_DISH.x); // it rides the card's bend in the flip (the bent card went through it)
    const line = new LineHome({ pin: new THREE.Vector2(EARTH.x, EARTH.y), line: [V2.viking.line, V2.viking.lineSub], update: [V2.viking.update], envMap: cin.envMap, idBase: 'try/v2/line' });
    page.sheet.add(line.group);

    // S6–S8: the meter, the stamps' tools, the tangle, the 0.000% stamp
    const meter = new UnderstoodMeter({ ...V2.meter, envMap: cin.envMap, id: 'try/v2/meter' });
    page.sheet.add(meter.group);
    const tools = cards.map(() => {
      const tl = buildStampTool(LOST.w, LOST.h);
      page.sheet.add(tl);
      return tl;
    });
    const tangle = buildTangle(cin, TANGLE);
    page.sheet.add(tangle.group);
    ST.set(ctx, { T, space, page, gap, cards, impacts, dish, line, meter, tangle, tools, zero });
  },

  prepare(ctx, t) {
    const s = ST.get(ctx);
    if (!s) return;
    for (const c of s.cards) c.prepare(t);
  },

  update(ctx, sub: SubFrame) {
    const s = ST.get(ctx)!;
    const { cin } = ctx;
    const { T, page } = s;
    const t = sub.t;
    const sh = shotAt(T, sub.frameT);
    setShadowMap(cin, SHADOW_MAP.v2);
    s.space.group.visible = sh.s === 'S1';
    page.group.visible = sh.s !== 'S1';
    if (sh.s === 'S1') {
      spaceShot(ctx, s, t, sh.a);
      return;
    }
    cin.camera.near = FT_CAM.near;
    cin.camera.far = FT_CAM.far;
    cin.scene.background = new THREE.Color(0x020203);
    page.update(t);
    s.gap.update(t);
    for (const c of s.cards) c.update(t);
    poseViking(s, t);
    poseEnd(s, t);
    let v: View;
    let ap = 0.09;
    let focus: number | undefined;
    // (the polish pass, 2026-10-23: no handheld and no kicks; each framing holds or makes one slow move, cuts between)
    if (sh.s === 'S2' || sh.s === 'S3' || sh.s === 'S4' || sh.s === 'S5') {
      v = rowCam(ctx, s, t, sub.frameT, ['S2', 'S3', 'S4', 'S5'].indexOf(sh.s));
      if (patchAt(s, sub.frameT)) {
        ap = cin.portrait ? PATCH_CAM.apertureP : PATCH_CAM.aperture;
        focus = v.pos.distanceTo(page.point(PATCH_CAM.fx, ROWS[['S2', 'S3', 'S4', 'S5'].indexOf(sh.s)], PATCH_CAM.fz));
      }
    }
    else {
      v = endCam(ctx, s, t, sub.frameT, sh.s);
      ap = 0.06;
    }
    apply(cin, v, { aperture: ap, focus });
    deskGrade(cin.grade, 1);
    // the tangle cools the grade
    const cool = seg(t, T.grown, T.nobody);
    cin.grade.gain = [cin.grade.gain[0] - 0.08 * cool, cin.grade.gain[1], cin.grade.gain[2] + 0.1 * cool];
    // and blooms: the tangle's light spills
    cin.grade.bloom += TANGLE_BLOOM * cool;
    // the four LOST stamps: a red flash on the slam
    if (sh.s === 'S7') {
      cin.grade.flash = 0.18 * hit(t, T.fell, 0.12);
      cin.grade.flashColor = [1, 0.25, 0.2];
    }
  },

  // the space shot is a woodcut print (SPACE_WOOD): its paper margin
  hud(ctx, t) {
    const s = ST.get(ctx);
    if (s && SPACE_WOOD.on && shotAt(s.T, t).s === 'S1') printMargin(ctx.cin, 1, SPACE_WOOD.margin);
    if (s && GROWN_NOTE.on && t > s.T.grown) {
      const { T } = s, G = GROWN_NOTE, P = ctx.cin.portrait ? G.p : G.l;
      const a = smooth01(seg(t, T.grown + G.in, T.grown + G.in + G.fade)) * (1 - smooth01(seg(t, T.end - G.out - 0.2, T.end - G.out)));
      printCaption(ctx.cin, V2.grownNote, { id: 'try/v2/grown-note', a, x: P.x, y: P.y, w: P.w, lines: P.lines });
    }
  },

  lyrics: (ctx, t) => {
    const s = ST.get(ctx);
    const sh = s ? shotAt(s.T, t).s : 'S1';
    // light type where the band lies on the dark desk: space, Viking's row (row 4 is the foot of the page), and in
    // 9:16 the wide over the flip for rows 3 and 4
    // (the narrator on its slip, VERSE / VERSE_DARK, except out in space, where it's light type over the stars)
    if (sh === 'S1') return { ...(SPACE_WOOD.on ? VERSE : SPACE), place: 'low', scale: ctx.cin.portrait ? 1.3 : 1.15 };
    // (the gang's two shouts print on the same slip, so each hand-off swaps in place: GANG_SLIP in look.ts)
    const dark = !!s && darkBand(s, t, ctx.cin.portrait);
    return { ...gangOnSlip(dark ? VERSE_DARK : VERSE), place: 'low', scale: ctx.cin.portrait ? 1.3 : 1.15 };
  },

  // flips and slams move fast: a shorter shutter there
  samples: (ctx, t) => {
    const s = ST.get(ctx);
    return s && patchAt(s, t) ? PATCH_CAM.samples : 8;
  },
  shutter: (ctx, t) => {
    const s = ST.get(ctx);
    if (!s) return 0.4;
    const fl = flipT(s.T);
    const ride = ctx.cin.portrait && t > s.T.battery && t < s.T.turned + 0.3;
    const near = fl.some((f) => t > f - 0.15 && t < f + 0.5) || Math.abs(t - s.T.fell) < 0.25 || ride;
    return near ? 0.22 : 0.4;
  },
};
export default section;

const smooth01 = (x: number) => x * x * (3 - 2 * x);

// ---------------------------------------------------------------- the page's parts (also rebuilt by v2-pages.ts › v2PageArt)
/** the left counter keeps ticking every beat, counted from ch1's downbeat (as ch1 and ch2 do) */
export function v2Counters(ctx: SectionCtx, gap: FtGap, T: V2Times) {
  const m = ctx.clock.map;
  const b0 = Math.ceil(m.timeToBeat(ctx.clock.range('ch1')[0]));
  const bs = Math.ceil(m.timeToBeat(T.start - 0.5)), be = Math.floor(m.timeToBeat(T.end + 0.3));
  gap.left.click(T.start - 1, CH1_LEFT_BASE + (bs - 1 - b0) + 1);
  for (let b = bs; b <= be; b++) gap.left.click(m.beatToTime(b), CH1_LEFT_BASE + (b - b0) + 1);
}

/** the page's own marks: Earth in pen on Viking's row (BEFORE), the red 0.000% stamp */
export function v2PageMarks(page: FtPage, T: V2Times) {
  const circ = (r: number, n = 64) => Array.from({ length: n + 1 }, (_, i) => [EARTH.x + Math.cos((i / n) * 6.283) * r, EARTH.y + Math.sin((i / n) * 6.283) * r] as [number, number]);
  const blob = (cx: number, cy: number, rx: number, ry: number, sd: number) => Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * 6.283;
    const w = 1 + 0.22 * Math.sin(a * 3 + sd) + 0.12 * Math.sin(a * 5 + sd * 2);
    return [EARTH.x + cx + Math.cos(a) * rx * w, EARTH.y + cy + Math.sin(a) * ry * w] as [number, number];
  });
  page.ink([circ(EARTH.r), blob(-0.55, 0.45, 0.6, 0.75, 1), blob(0.6, -0.35, 0.55, 0.65, 3), blob(0.25, 0.95, 0.3, 0.22, 5)], { t0: -20, t1: -19, weight: 0.045, color: 'blue' });
  page.ink(V2.viking.earth, { x: EARTH.x, y: EARTH.y - EARTH.r - 0.75, size: 0.42, align: 'center', t0: -20, t1: -19, color: 'blue' });
  v2Bolt(page, T);
  const zero = page.stamp(V2.stamp.grown, { ...ZERO, t: T.knows, tool: true, seed: 77, hover: ZERO_HOVER });
  page.skip(3); // a cut slip's and label's slots: the marks after them keep their layering and jitter
  return { zero };
}

/** S6: the pen's drawing of one bolt (side view, threads, centre line, three dimensions, a note), drawn over the line
 *  "Crafted by the best we had, we knew them to the bolt" */
function v2Bolt(page: FtPage, T: V2Times) {
  const { x: X, y: Y, size: S } = BOLT;
  const P = (x: number, y: number) => [X + x, Y + y] as [number, number];
  const box = (x0: number, y0: number, x1: number, y1: number) => [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1), P(x0, y0)];
  const W = 0.05;
  // the head and the shank, then the threads and the chamfered tip, then the centre line
  page.ink([box(-3.8, -1.0, -2.4, 1.0), [P(-3.8, 0.5), P(-2.4, 0.5)], [P(-3.8, -0.5), P(-2.4, -0.5)], box(-2.4, -0.5, 3.2, 0.5)], { t0: T.l6 + 0.08, t1: T.best, weight: W });
  const th: [number, number][][] = [];
  for (let x = 0.2; x < 3.0; x += 0.26) th.push([P(x, 0.5), P(x + 0.14, -0.5)]);
  th.push([P(3.0, 0.5), P(3.2, 0.34)], [P(3.0, -0.5), P(3.2, -0.34)], [P(0.2, 0.38), P(3.05, 0.38)], [P(0.2, -0.38), P(3.05, -0.38)]);
  page.ink(th, { t0: T.best, t1: T.had, weight: W * 0.7 });
  const cl: [number, number][][] = [];
  for (let x = -4.3; x < 3.7; x += 0.75) cl.push([P(x, 0), P(Math.min(x + 0.45, 3.7), 0)]);
  page.ink(cl, { t0: T.had, t1: T.had + 0.3, weight: W * 0.5, color: 'blue' });
  // the dimensions: length below, diameter at the tip, head height at the left; arrowheads
  const arrow = (x: number, y: number, dx: number, dy: number) => [P(x + dx * 0.3 - dy * 0.14, y + dy * 0.3 + dx * 0.14), P(x, y), P(x + dx * 0.3 + dy * 0.14, y + dy * 0.3 - dx * 0.14)];
  page.ink(
    [
      [P(-2.4, -1.1), P(-2.4, -1.75)], [P(3.2, -0.6), P(3.2, -1.75)], [P(-2.4, -1.55), P(3.2, -1.55)], arrow(-2.4, -1.55, 1, 0), arrow(3.2, -1.55, -1, 0),
      [P(3.4, 0.5), P(4.3, 0.5)], [P(3.4, -0.5), P(4.3, -0.5)], [P(4.1, 0.5), P(4.1, -0.5)], arrow(4.1, 0.5, 0, -1), arrow(4.1, -0.5, 0, 1),
      [P(-4.0, 1.0), P(-4.9, 1.0)], [P(-4.0, -1.0), P(-4.9, -1.0)], [P(-4.7, 1.0), P(-4.7, -1.0)], arrow(-4.7, 1.0, 0, -1), arrow(-4.7, -1.0, 0, 1),
    ],
    { t0: T.knew - 0.1, t1: T.knew + 0.45, weight: W * 0.7 },
  );
  page.ink(V2.bolt.len, { x: X + 0.4, y: Y - 2.2, size: S, align: 'center', t0: T.knew + 0.35, t1: T.knew + 0.6 });
  page.ink(V2.bolt.dia, { x: X + 4.4, y: Y - 0.2, size: S, align: 'left', t0: T.knew + 0.5, t1: T.knew + 0.75 });
  page.ink(V2.bolt.head, { x: X - 5.0, y: Y - 0.2, size: S, align: 'right', t0: T.knew + 0.6, t1: T.knew + 0.85 });
  // the note above it
  page.ink(V2.bolt.note, { x: X + 0.2, y: Y + 1.35, size: S * 0.75, align: 'center', t0: T.knew + 0.6, t1: T.bolt6 + 0.15 });
}

/** a card's back (the typed report on the ruled index card), the pen's sketches on it, and its three stamps */
export function cardBackParts(k: ProbeKey, i: number, T: V2Times) {
  const p = SHARED.probes[k];
  const ringX = CARD.w - 0.35 - PATCH_R;
  const back = cardBack(report(k, i), { seed: i + 1, id: `try/v2/card${i + 1}`, ring: { x: ringX, y: CARD.h / 2, r: PATCH_R - 0.1 }, threads: [EDGE[i], FT.threadNavy] });
  const stamps = [
    { cv: cardStamp(p.cost, PRICE.w, PRICE.h, '#C4161C', 20 + i), ...PRICE, t: priceT(T)[i] },
    { cv: cardStamp(V2.stamp.understood, UNDERSTOOD.w, UNDERSTOOD.h, '#2348A8', 30 + i), ...UNDERSTOOD, t: understoodT(T)[i] },
    { cv: cardStamp(lostArt(V2.stamp.lost, V2.stamp.dates[k], `try/v2/lost${i + 1}`, LOST.w, LOST.h), LOST.w, LOST.h, '#C4161C', 50 + i), ...LOST, t: T.fell },
  ];
  return { back, sketches: probeSketches(k, T), stamps };
}

// ---------------------------------------------------------------- posing
/** S5: the antenna turns, the twine follows the card over, the update rides up, the twine slips off */
function poseViking(s: St, t: number) {
  const { T, cards, dish, line, page } = s;
  const vk = cards[3];
  const turnU = springStep(t, T.turned, 2.4, 0.55);
  const a = DISH_REST + DISH_TURN * turnU;
  dish.turn(a);
  page.group.updateMatrixWorld(true);
  const slack = lineSlack(T, t);
  // once it slips, the twine's end stays where the feed was before the turn (the dish turns out of it)
  const wfeed = dish.group.localToWorld(dish.feedAt(slack > 0 ? DISH_REST : a));
  const feed = page.sheet.worldToLocal(wfeed);
  const th = vk.theta(t);
  const out = clamp01((th - 0.15) / (Math.PI - 0.3));
  const update = t < T.battery ? -1 : t < T.turned ? updateRide(T, t) : t < T.turned + 0.16 ? 1 + 0.2 * seg(t, T.turned, T.turned + 0.15) : 2;
  // the card's back where the twine crosses it (flat: the twine only lies on it once the card is down)
  const tn = -Math.tan(th);
  const lo = HINGE_GAP * -Math.cos(th);
  const hi = (HINGE_GAP + CARD.w) * -Math.cos(th);
  const over = (x: number, y: number) => (out >= 1 && x >= lo && x <= hi && Math.abs(y - vk.group.position.y) <= CARD.h / 2 + 0.1 ? vk.group.position.z + x * tn : null);
  line.update(t, { feed, out, slack, update, over });
}

/** S6–S8: the meter lands and reads, the stamp tools, the tangle */
function poseEnd(s: St, t: number) {
  const { T, meter, tools, cards, tangle } = s;
  // the meter drops onto the page on "Crafted"
  const dt = t - (T.l6 - METER.drop * 0.5);
  meter.group.visible = dt > -METER.drop;
  const fall = dt < 0 ? 1 - Math.pow(1 - clamp01(-dt / METER.drop), 2) : 0;
  const bounce = dt > 0 ? Math.exp(-dt / 0.07) * Math.abs(Math.sin(dt * 32)) * 0.35 : 0;
  meter.group.position.set(METER.x, METER.y, warpZ(METER.x, METER.y) + fall * 9 + bounce);
  meter.group.rotation.set(fall * 0.25, 0, 0.05 - fall * 0.2);
  meter.set(meterValue(T, t));
  // four stamps come down together on "fell"
  cards.forEach((c, i) => {
    const tl = tools[i];
    const sl = slam(t, T.fell, { hover: LOST.hover, hold: 0.14, lift: 0.3 });
    tl.visible = sl.show > 0;
    if (!tl.visible) return;
    const p = c.backPoint(LOST.x, LOST.y, 0, Math.PI - c.rest).add(c.group.position);
    tl.position.set(p.x, p.y, p.z + 0.01 + sl.height - 0.05 * sl.squash);
    tl.rotation.set(0.2 * clamp01(sl.height / LOST.hover), 0, LOST.rot);
  });
  // the tangle grows from "grown" to past "Nobody"
  const grow = minJerk(seg(t, T.grown - 0.05, T.nobody + GROW_TAIL));
  tangle.update(t, grow, seg(t, T.grown - 0.05, T.grown + 0.4));
}

// ---------------------------------------------------------------- cameras
/** the patch closes (S2–S5 before the cut out wide) */
function patchAt(s: St, ft: number) {
  const sh = shotAt(s.T, ft).s;
  const i = ['S2', 'S3', 'S4', 'S5'].indexOf(sh);
  return i >= 0 && ft < patchEnd(s.T, i);
}
/** the row shots whose lyric band lies on the dark desk below the page (see the lyrics hook) */
function darkBand(s: St, ft: number, portrait: boolean) {
  const { T } = s;
  const sh = shotAt(T, ft).s;
  const i = ['S2', 'S3', 'S4', 'S5'].indexOf(sh);
  if (i < 0) return false;
  const f = flipT(T)[i];
  if (i === 3 && ft >= patchEnd(T, i)) return true;
  return portrait && i >= 2 && ft >= patchEnd(T, i) && ft < f + ROW_CUT.back;
}

/** S2–S5: close on the patch (left, drifting slowly); a cut out wide as the card goes over the line (held while it
 *  flips and settles); a cut in on the report (right). Viking: after the report, the twine; a cut back on "round" for
 *  the gang's "There goes the line home!" (portrait rides the twine with the update). Cuts are chosen on the frame time. */
function rowCam(ctx: SectionCtx, s: St, t: number, ft: number, i: number): View {
  const { cin } = ctx;
  const { page, T } = s;
  const y = ROWS[i];
  const f = flipT(T)[i];
  const P = cin.portrait;
  const o = { fovL: 32, fovP: 48, low: 0.3 };
  // portrait: aim a little up the page so the card sits mid-frame above the lyrics, not at the top
  const py = P ? PORTRAIT_AIM : 0;
  const a0 = [T.l2, T.l3, T.l4, T.l5][i] - 0.06;
  const PC = PATCH_CAM;
  const patch = frame(page, cin, -9.0, y + py + PC.dy, P ? 9 : 14.5, 7.2, { ...o, tilt: PC.tilt, yaw: 0.1 });
  const patch2 = frame(page, cin, -8.4, y + py + PC.dy, P ? 8.6 : 14, 7, { ...o, tilt: PC.tilt2, yaw: 0.06 });
  // seen from the right, so the card's face rises toward us as it goes over (head-on it would be edge-on)
  const wide = frame(page, cin, 0.5, y + 0.6 + py, P ? 22 : 30, 11, { ...o, tilt: 0.72, yaw: 0.4 });
  const cutWide = f - ROW_CUT.wide, cutBack = f + ROW_CUT.back;
  // (a patch shot too short for a drift just holds)
  if (ft < patchEnd(T, i)) return cutWide - a0 < 0.6 ? push(patch2, t, a0, cutWide, ROW_CUT.creep) : blend(patch, patch2, t, a0, cutWide);
  // (a dropped close: the wide holds from the line's start and its creep starts at the old cut, so later frames are the same)
  if (ft < cutBack) return push(wide, t, cutWide, cutBack, ROW_CUT.creep);
  if (i === 3) {
    // Viking: landscape: both halves (Earth, the line, the antenna). Portrait: Earth and the tag, then pan with the
    // update to the antenna (one slow move, motivated by the update riding the twine)
    const back = P ? frame(page, cin, -3.0, y + py, 15, 8, { ...o, tilt: 0.5 }) : frame(page, cin, -0.5, y + 0.3, 27.5, 8, { ...o, tilt: 0.5 });
    const home = frame(page, cin, P ? 1.0 : -1.2, y - 0.3 + py, P ? 24 : 30, 9.5, { ...o, tilt: 0.55 });
    if (ft >= T.round - ROW_CUT.home) return push(home, t, T.round - ROW_CUT.home, T.l6, ROW_CUT.creep);
    if (P) return blend(back, frame(page, cin, 6.8, y + py, 15, 8, { ...o, tilt: 0.5 }), t, Math.max(cutBack, T.battery + VIKING_RIDE[0]), T.round - ROW_CUT.home);
    return push(back, t, cutBack, T.round, ROW_CUT.creep);
  }
  const back = frame(page, cin, 6.9, y + py, P ? 13.8 : 15.5, 7.2, { ...o, tilt: 0.45, yaw: -0.05 });
  return push(back, t, cutBack, [T.l3, T.l4, T.l5][i] ?? cutBack + 2, ROW_CUT.creep);
}

/** S6–S8: the whole page; the meter; then a cut down low beside the meter as the tangle grows, and a cut back out to
 *  see it all on "knows" */
function endCam(ctx: SectionCtx, s: St, t: number, ft: number, shot: ShotId): View {
  const { cin } = ctx;
  const { page, T } = s;
  const P = cin.portrait;
  const o = { fovL: 34, fovP: 52, low: 0.26 };
  // (16:9: END_CARD_L keeps more of the frame for the card in every framing)
  const E = !P && END_CARD_L.on ? END_CARD_L : null;
  const wide = frame(page, cin, 0, -4.8, P ? 27 : 31, 27, { ...o, tilt: P ? 0.3 : 0.5 });
  if (shot === 'S6') {
    const near = E
      ? frame(page, cin, -2.5, E.near.y, 24, E.near.h, { ...o, tilt: 0.62, yaw: 0.08, low: E.near.low })
      : frame(page, cin, -2.5, -2.5, P ? 24 : 24, 19, { ...o, tilt: P ? 0.45 : 0.62, yaw: 0.08 });
    const wideS6 = frame(page, cin, 0, -4.6, P ? 26.5 : 28.5, 26, { ...o, tilt: P ? 0.3 : 0.52, low: E ? E.wide : 0.2 });
    return blend(near, wideS6, t, T.l6, T.bolt6 + 0.2);
  }
  const push2 = frame(page, cin, 0, -4.4, P ? 25.5 : 29, 25, { ...o, tilt: P ? 0.32 : 0.52, ...(E ? { low: E.push } : {}) });
  // (S7 carries on from S6's last framing, so the cut between them is no jump)
  if (shot === 'S7') return blend(endCam(ctx, s, T.g2 - 0.05, T.g2 - 0.05, 'S6'), push2, t, T.g2, T.fell + 0.05);
  // S8: a cut down low beside the meter, the tangle growing over the AFTER side behind the line; a cut back out to see
  // it all as the meter reads 0 on "knows"
  const low = frame(page, cin, -2.5, -4.0, P ? 20 : 26, 18, { ...o, tilt: P ? 0.8 : 0.95, yaw: -0.18, z: 1.5, ...(!P && S8_ALL_L.on ? { low: E ? E.close : S8_ALL_L.lowClose } : {}) });
  const allL = !P && S8_ALL_L.on;
  const all = frame(page, cin, -0.5, -4.4, P ? 26.5 : allL ? S8_ALL_L.w : 28.5, 25, { ...o, tilt: P ? 0.32 : 0.55, yaw: -0.04, low: allL ? (E ? E.all : S8_ALL_L.low) : 0.2 });
  const cutAll = T.knows - END_CUT.all;
  if (ft < cutAll) return push(low, t, T.l7 - 0.06, cutAll, END_CUT.creep);
  return push(all, t, cutAll, T.l7End + 0.6, END_CUT.creep);
}

// ---------------------------------------------------------------- S1
/** S1 SPACE: the probe crosses the red line on "launched" and is gone; the wrench tumbles past on the right */
function spaceShot(ctx: SectionCtx, s: St, t: number, a0: number) {
  const { cin } = ctx;
  const { T, space } = s;
  cin.scene.background = new THREE.Color(0x000000);
  cin.camera.near = 0.05;
  cin.camera.far = 600;
  // the probe: near Earth → across the line (u ≈ 0.3) just after "launched" → a speck by "wrench"
  const u = t < T.launched + 0.12 ? 0.3 * minJerk(seg(t, a0 - 0.3, T.launched + 0.12)) : t < T.gone + 0.2 ? 0.3 + 0.3 * seg(t, T.launched + 0.12, T.gone + 0.2) : 0.6 + 0.399 * seg(t, T.gone + 0.2, T.wrench);
  const C = cin.portrait ? S1_CAM.p : S1_CAM.l;
  const k = minJerk(seg(t, a0, T.l2));
  const pos = C.pos0.clone().lerp(C.pos1, k);
  const tgt = C.tgt0.clone().lerp(C.tgt1, minJerk(seg(t, a0 + S1_PAN_DELAY, T.wrench)));
  // the wrench: drifts in from the right edge on "Nobody's", tumbling, receding, to its place in the frame
  const w = 1 - Math.pow(1 - seg(t, T.nobodys - 0.3, T.wrench), 2.2);
  const WP = cin.portrait ? WRENCH.p : WRENCH.l;
  const fwd = tgt.clone().sub(pos).normalize();
  const right = fwd.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
  const up = right.clone().cross(fwd);
  const d = WP.from.d + (WP.to.d - WP.from.d) * w;
  const hh = d * Math.tan(((C.fov / 2) * Math.PI) / 180), hw = hh * cin.aspect;
  const wpos = pos.clone().addScaledVector(fwd, d)
    .addScaledVector(right, (WP.from.sx + (WP.to.sx - WP.from.sx) * w) * hw)
    .addScaledVector(up, (WP.from.sy + (WP.to.sy - WP.from.sy) * w) * hh);
  // it spins in its own plane and rocks its flat face toward the light (so the chrome reads)
  const rot = new THREE.Euler(0.35 + 0.3 * Math.sin(t * WRENCH.spin.x), 0.25 * Math.sin(t * 0.5) + WRENCH.spin.y * t, WRENCH.spin.z * t + 1.1);
  space.update(t, { probe: u, wrench: { pos: wpos, rot, show: t > T.nobodys - 0.4 }, ...(SPACE_WOOD.on ? { local: t - a0, cam: pos } : {}) });
  // focus: the probe and the line far off, then pulled to the wrench as it passes
  const fw = seg(t, T.nobodys - 0.1, T.nobodys + 0.5);
  const focus = (1 - fw) * pos.distanceTo(space.probe.position) + fw * pos.distanceTo(wpos);
  cin.shot(pos, tgt, { fov: C.fov, focus, aperture: SPACE_WOOD.on ? SPACE_WOOD.aperture : S1_APERTURE });
  const G = cin.grade;
  G.exposure = 1;
  G.lift = [0, 0, 0];
  G.gamma = [1, 1, 1];
  G.gain = [1, 1, 1.02];
  G.bloom = 0.22;
  G.bloomRadius = 0.7;
  G.halation = 0.12;
  G.vignette = 0.35;
  G.aberration = 0.35;
  G.grain = 0.045;
  G.contrast = 1.08;
  G.saturation = 1;
  // the woodcut's print grade (the bridge's WOOD_GRADE): no lens bloom, halation or fringe on a print
  if (SPACE_WOOD.on) {
    cin.scene.background = new THREE.Color('#0B0A09');
    Object.assign(G, { exposure: 1, contrast: 1.12, saturation: 0.95, grain: 0.09, vignette: 0.42, bloom: 0.3, halation: 0, aberration: 0 });
    G.lift = [0.004, 0.003, 0.002];
    G.gain = [1.02, 1.0, 0.97];
  }
}
