import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { AFTER_LINE, BOOK } from '../look.ts';
import { SHARED } from '../copy.ts';
import { GdBook, bookGrade, type GdPage } from '../../../heroes/gd-book.ts';
import { GdFigure, bandLook, preloadRoles } from '../../../heroes/gd-figures.ts';
import { GdCrucible } from '../../../heroes/gd-crucible.ts';
import { clamp01, seg, smooth } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { v1Times, findLine, V1_LINES, introTimes, type V1Times } from './a-time.ts';
import { TownPlate, townFolk, townNote, townShade, TOWN_FLAP } from './a-town.ts';
import { view, lerpCam, introEndCam, type Cam } from './intro.ts';
import { WS, drawRoom, paintRoom, drawWallDecree, drawFurnaceWall, paintFurnaceWall } from './v1-art.ts';

/**
 * V1 (18.09 → 45.64; builder A). The brother at his furnace, then the sister's answer:
 *   W0  18.09 → 18.95  the town's pop-ups fold flat as its leaf turns (TURN_W) to the workshop spread
 *   W1  18.82          "Heat the lead with calamine…": the furnace fires; on "brassy" the dial turns to BRASSY
 *   W2  22.10          "Boil it down with sulfur…": the shelf of jars (SULPHUR, AGED URINE); on "yellow" → A YELLOW SHEEN
 *   W3  25.14          "The King will give a fortune…": the decree pinned on his wall, its purse of gold
 *   W4  28.34          "I'm close! I'm so close!": CLOSE!, and PROTONS still 82; a reader's note: the colour changes,
 *                      the atom doesn't (SHARED.protons.note)
 *   W5  31.94 / 33.28  "And if you fail?" the sister stands up in the doorway; "I won't fail!"
 *   T0  34.12          "If you fail, he'll hang you…": the leaf turns back (TURN_T) to the town, its people standing
 *   T1  38.88          "Me, and the washing-woman, and her baby, and you!": the flap lifts on the people of the town,
 *                      standing up as she names them; a reader's hand writes who she is and the neighbours (SHARED.town)
 *   T2  43.7 → 45.64   the whole town (ch1's rivals rise from here)
 * gd-b's GdCrucible prints the furnace, the HOW GOLD IT LOOKS dial and the PROTONS window on the right page.
 * Words: A_V1, SHARED (copy.ts). Art: v1-art.ts, a-town.ts. Times: a-time.ts › v1Times.
 */

// ---------------------------------------------------------------- tweakables
/** the turn into the workshop starts on v1's downbeat; the turn back to the town this long before "If" (34.12) */
const TURN_W = { dur: 0.82 };
const TURN_T = { lead: 0.0, dur: 0.86 };
/**
 * the two leaf turns' light (sweep 10 round 3, critic #5; as ch1's TURN_THIN): a leaf standing between the candle and
 * the spread shadows the whole far page and is itself dark on the face turned from the flame, and both clear in one
 * frame as it lands (18.83-18.87: the furnace page and the workshop went from dim to lit between two frames) or drop
 * in one frame as it lifts (9:16, 34.20-34.23). While a leaf turns the candle shines `through` it and the candle's
 * shadows lift to `shadow`, eased over `ramp` s: in before the turn back to the town starts, in over the first turn's
 * last half second (its start belongs to the intro), out after each landing
 */
const TURN_THIN = { through: 0.8, shadow: 0.25, ramp: 0.25 };
/** as the page closes over them the workshop's figures fold flat (the sister as her leaf lifts, the brother as it lands) */
const FOLD_FIGS = { sister: -0.02, brother: 0.38, dur: 0.3 };
/** the town's folds and people fold flat as the leaf lifts (s) */
const FOLD_DOWN = 0.36;
/** the dial: a hand turns it on its words (s after the word starts, duration) */
/** (sweep 8) each turn lands just after its word starts (a hit on the word: it started on the word and arrived after it) */
/**
 * THE FURNACE LIGHTS ITS WALL (sweep 8, lens "simplistic"): the fire comes up on "Heat" and throws a warm, breathing light
 * across the bricks, the brother and the dial's lower rim; off as the leaf lifts. Page cm off the fire's mouth (`z`). More
 * glow: `intensity`; a smaller pool: `decay` up
 */
export const FIRE_LIGHT = { color: 0xff8238, intensity: 44, decay: 1.8, z: 1.6, in: 0.9 };
const DIAL = { brassy: [-0.34, 0.5], yellow: [-0.34, 0.5], close: [-0.22, 0.36], soClose: [0.0, 0.7] } as const;
/**
 * the flap lifts this long before "Me", over this long, to this opening (0.5: its foot upright, its top curled back
 * a little). It is all the way up before the sister starts to rise, so every head comes up in front of it.
 */
const FLAP = { lead: 0.8, dur: 0.75, open: 0.5 };
/**
 * the people under the flap: each rises this long before their word, over `rise`; each name writes over `name`.
 * `feetIn`: their fold lines sit this far in from the flap's front edge (cm), so lying flat (heads toward the hinge)
 * they fit wholly under the flap, and rising they swing up in front of the standing flap with 2.5-3 mm to spare
 * (the closest head, 40.3 s; checked against the flap's curl). `press`: lying flat their jointed layers close up to
 * this share of their depth, under the flap's hinge height (a-town › TOWN_FLAP.z). Move a fold line back (smaller
 * feetIn) or make the people taller and their heads graze the flap: re-check. `nameDrop`: a name's box starts this far
 * under the fold line (clear of the foot-tab, above a-town › TOWN_NOTE).
 */
const PEOPLE = { lead: 0.3, rise: 0.55, name: 0.7, feetIn: 0.35, press: 0.4, nameDrop: 0.32 };
/**
 * the flap's back (the people's street) stands facing the reader, the candle grazing it from far left: it read a cool
 * grey card, and its underside a black slab as it swung up. It glows warm with the light bouncing off the lit page in
 * front of it, up to FLAP_GLOW (gd paper uGdGlow), eased in with the lift (FLAP_GLOW_IN: of the way up it's whole)
 */
const FLAP_GLOW = 0.18;
const FLAP_GLOW_IN = 0.35;
/** the right-hand people (facing the sister) turn their cards this far toward the candle (rad; it stands far left):
 * turned away from it they stood unlit, dark cut-outs (39.6-45.6) */
const PEOPLE_TURN = { left: -0.25, right: -0.15 };
/**
 * the reader's note by the PROTONS window ("The colour changes. The atom doesn't."): it writes over `dur` s from the
 * first "close" and stays whole to the cut ("And if you fail?"), at `size` in a box `h` cm tall. (sweep 9, critic #5:
 * it started on "feel" at 0.5 and was still writing a frame before the cut, so the film's key line never stood whole)
 * `up` (cm) raises it toward the card's foot (sweep 10 round 8, critic 8 defect 5: its second row sat in the dark at the
 * frame's foot in 16:9's "I'm close!" shot, 29-31.6; at 1.2 it crowds the card). `&noteup=0`: as before
 */
const NOTE_UP = 0.8;
const NOTE_UP_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('noteup') : null;
const PNOTE = { dur: 1.3, size: 0.64, h: 2.0, up: NOTE_UP_Q === null ? NOTE_UP : Number(NOTE_UP_Q) };
const SLIP_SCALE = 0.7;
/**
 * THE CAMERA (polish pass: hold, or one slow move; cut between details, never whip). Cuts land this long before
 * their word (s): the dial on "brassy", the jars on "Boil", the dial again on "yellow", the decree on "The King",
 * the dial and PROTONS on "I'm close!", the two singers on "And if you fail?". `creep`: how far a held close shot
 * creeps in over its length (fraction of the distance). PEOPLE_GLIDE: the glide down from the town to the people
 * under the flap starts this long before "Me" (s), after the leaf has landed.
 */
const CUT = { dial: 0.3, shelf: 0.05, yellow: 0.3, decree: 0.1, both: 0.15, pair: 0.3, wont: 0.15 };
const CREEP = 0.04;
/** 16:9: the first line's scroll sits this high (0..1 of the frame) over the dark desk while the camera glides to the furnace (the plate's caption and his feet are at the foot) */
const LINE1_PLACE = 0.09;
/** 16:9, "I won't fail!" in the wide of both singers: the brother's scroll is centred over his cap, its foot this far
 * (0..1 of the frame) above the cap's top (beside his mouth, clamped in from the frame's middle, it sat over his head) */
const BAND_OVER_CAP = 0.035;
/** 9:16: the scroll's place (of the frame's height) over his close on "I won't fail!": more than 0.03 from the town's
 *  scroll after it (0.1), so the kit hands the two lines on as a move, each on its own scroll */
const WONT_PLACE_P = 0.145;
const PEOPLE_GLIDE = 3.6;
/**
 * THE ROOM REACHES THE TWO-SHOT (sweep 10 round 6; critic 4, AAA 2): "And if you fail?" / "I won't fail!" is the one
 * low shot that looks across the desk's dark side, away from the candle: the top third of 16:9 and the top half of
 * 9:16 were pure black. `room`: the far wall's level in these shots, as a multiple of gd-book's ROOM.wall (the wall's
 * glow mirrored in the oiled oak beyond the book: a soft warm horizon, brightest at the frame's top); `roomP` is
 * 9:16's (its two close shots see more of the desk and the wall's foot). `?pairroom=0` shows the before. Brighter: raise
 * them (at 10 the desk reads as a lit olive floor, not a mirror; 2.5 is barely there).
 */
const PAIR_ROOM = { room: 4, roomP: 3 };
/**
 * (sweep 10 round 9, critic 9 defect 2) 9:16: "I'm close! I'm so close! I can feel it in my bones!" in two rows, its
 * scroll's ends inside the frame (`CLOSE_ROWS_P`, the line's width of the frame's): at the kit's 0.86 it took one row
 * the phone's full width, the ribbon's ends off both edges. From the moment the line before ("...makes it gold") has
 * been sung (look.ts `AFTER_LINE`). `&closerows=0`: one row, as before
 */
const CLOSE_ROWS_P = 0.62;
const CLOSE_ROWS_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('closerows') !== '0';
/** `&bones=0`: the scroll changes place on the cut to the two-shot, inside "bones!" (as before round 8) */
const BONES_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('bones') === '0';
const PAIR_ROOM_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('pairroom') === '0';
/** the workshop's grade on top of bookGrade (the close shots sit in the candle's pool) */
const WORKSHOP_GRADE = { exposure: 0.9, contrast: 1.06, bloom: 0.5 };

// ---------------------------------------------------------------- state
let book: GdBook;
let town: TownPlate;
let folk: ReturnType<typeof townFolk>;
let rig: GdCrucible;
let fireLight: THREE.PointLight;
let brother: GdFigure;
let sister: GdFigure;
let row: { f: GdFigure; t: number }[] = [];
let V: V1Times;
let v1Start = 18.09;
let workshopL: GdPage;
let workshopR: GdPage;
const P: Record<string, THREE.Vector3> = {};

function cams(portrait: boolean) {
  const pf = portrait ? 1.45 : 1;
  return {
    start: introEndCam(portrait),
    spread: portrait ? { pos: view(P.wsR, 60, 64, 0), tgt: P.wsR, fov: 40, ap: 0.05 } : { pos: view(P.spread, 72, 62, 0), tgt: P.spread, fov: 34, ap: 0.05 },
    furnace: portrait ? { pos: view(P.furnaceP, 40, 46, -6), tgt: P.furnaceP, fov: 40, ap: 0.05 } : { pos: view(P.furnace, 38, 34, -6), tgt: P.furnace, fov: 34, ap: 0.05 },
    dial: { pos: view(P.dial, portrait ? 24 : 21, 58, -6), tgt: P.dial, fov: 34 * pf, ap: 0.04 },
    shelf: { pos: view(P.shelf, portrait ? 22 : 19, 40, 6), tgt: P.shelf, fov: 34 * pf, ap: 0.04 },
    decree: { pos: view(P.decree, portrait ? 21 : 17, 46, -4), tgt: P.decree, fov: 34 * pf, ap: 0.04 },
    protons: { pos: view(P.protons, portrait ? 34 : 30, 56, -8), tgt: P.protons, fov: 34 * pf, ap: 0.04 },
    both: { pos: view(P.both, portrait ? 46 : 36, 62, -4), tgt: P.both, fov: portrait ? 40 : 34, ap: 0.03 },
    // 9:16 can't hold both singers large: it cuts between them (sisterP, brotherP)
    // (sweep 8) 16:9 stands back and aims a little right: the plate's caption and the reader's note on his page ran off the frame ("The Brother at his")
    pair: portrait ? { pos: view(P.pair, 66, 20, 0), tgt: P.pair, fov: 36, ap: 0.06 } : { pos: view(P.pair.clone().add(new THREE.Vector3(2.6, -0.6, 0)), 39, 23, 0), tgt: P.pair.clone().add(new THREE.Vector3(2.6, -0.6, 0)), fov: 36, ap: 0.06 },
    sisterP: { pos: view(P.sister, 26, 22, 8), tgt: P.sister, fov: 40, ap: 0.05 },
    brotherP: { pos: view(P.brother, 26, 22, -8), tgt: P.brother, fov: 40, ap: 0.05 },
    town: portrait ? { pos: view(P.townR, 58, 58, 0), tgt: P.townR, fov: 40, ap: 0.05 } : { pos: view(P.townMid, 66, 56, 0), tgt: P.townMid, fov: 34, ap: 0.05 },
    townPush: portrait ? { pos: view(P.townR, 50, 50, 2), tgt: P.townR, fov: 40, ap: 0.05 } : { pos: view(P.townMid, 56, 50, 2), tgt: P.townMid, fov: 34, ap: 0.05 },
    people: { pos: view(P.people, portrait ? 34 : 28, 24, 0), tgt: P.people, fov: 34 * (portrait ? 1.3 : 1), ap: 0.05 },
    end: portrait ? { pos: view(P.townR, 56, 44, 0), tgt: P.townR, fov: 40, ap: 0.05 } : { pos: view(P.townEnd, 64, 46, 0), tgt: P.townEnd, fov: 34, ap: 0.05 },
  } satisfies Record<string, Cam>;
}

/** cam moved toward its target by fraction k */
const creepIn = (c: Cam, k: number): Cam => ({ ...c, pos: c.tgt.clone().add(c.pos.clone().sub(c.tgt).multiplyScalar(1 - k)) });

function shotAt(ctx: SectionCtx, sub: SubFrame): Cam {
  const C = cams(ctx.cin.portrait);
  const ft = sub.frameT, t = sub.t;
  const seg = (a: number, b: number) => minJerk(clamp01((t - a) / (b - a)));
  /** a held close shot from a to b, creeping in */
  const held = (c: Cam, a: number, b: number) => creepIn(c, CREEP * seg(a, b));
  const back = V.ifYou - TURN_T.lead;
  // a hard cut on v1's downbeat from the intro's note to the spread, where the leaf turns
  if (ft < v1Start + TURN_W.dur) return C.spread;
  // one slow glide down to the brother at his furnace
  const tDial = V.brassy - CUT.dial;
  if (ft < tDial) return lerpCam(C.spread, C.furnace, seg(v1Start + TURN_W.dur - 0.1, tDial - 0.1));
  // cuts between the details, each held: the dial (BRASSY), the jars, the dial (A YELLOW SHEEN), the decree
  const tShelf = V.boil - CUT.shelf, tYellow = V.yellow - CUT.yellow, tDecree = V.theKing - CUT.decree, tBoth = V.imClose - CUT.both;
  if (ft < tShelf) return held(C.dial, tDial, tShelf);
  if (ft < tYellow) return held(C.shelf, tShelf, tYellow);
  if (ft < tDecree) return held(C.dial, tYellow, tDecree);
  if (ft < tBoth) return held(C.decree, tDecree, tBoth);
  // "I'm close!": the dial at CLOSE! and the PROTONS window together, both legible; the note lands under PROTONS
  const tPair = V.ifYouFail - CUT.pair;
  if (ft < tPair) return held(C.both, tBoth, tPair);
  if (ctx.cin.portrait) {
    // 9:16 can't hold both singers large: a cut to her, then to him on "I won't fail!"
    const tWont = V.wont - CUT.wont;
    if (ft < tWont) return held(C.sisterP, tPair, tWont);
    if (ft < back) return held(C.brotherP, tWont, back);
  } else if (ft < back) return held(C.pair, tPair, back);
  // a hard cut to the town's wide on "If", where the leaf turns back
  if (ft < back + TURN_T.dur) return C.town;
  // one slow glide from the town down to the people as the flap lifts
  if (ft < V.youEnd + 0.1) return lerpCam(C.town, C.people, seg(Math.max(back + TURN_T.dur, V.me - PEOPLE_GLIDE), V.me + 0.05));
  return lerpCam(C.people, C.end, seg(V.youEnd + 0.1, ctx.clock.T(ctx.clock.sec('ch1').bar)));
}

const section: CinemaSection = {
  async setup(ctx) {
    V = v1Times(ctx);
    v1Start = ctx.clock.T(ctx.clock.sec('v1').bar);
    const IT = introTimes(ctx);
    preloadRoles(['brother', 'sister', 'washer', 'townsman', 'townswoman']);
    book = await GdBook.create(ctx.cin, { at: 0.04 });
    ctx.group.add(book.group);
    book.group.updateMatrixWorld(true);

    // 1. the town, as the intro left it (its note written, its folds and people standing)
    town = TownPlate.build(book, 'town', { flap: true });
    folk = townFolk(book, town);
    {
      // 9:16 writes it in two lines (a-town › TOWN_NOTE_P): in one it ran past both edges of the people shot
      const tn = townNote(ctx.cin.portrait);
      town.right.note(tn.text, tn.box, { t0: -1e9, t1: -1e9 + 1, size: 0.56, lines: ctx.cin.portrait ? 2 : 1 });
    }
    void IT;

    // 2. the workshop: the room (left), the furnace wall and gd-b's rig (right)
    const ws = book.spread('workshop');
    workshopL = ws.left;
    workshopR = ws.right;
    ws.left.draw((c, S) => {
      drawRoom(c, S);
      drawWallDecree(c, S);
    });
    ws.left.paint((c, S) => paintRoom(c, S));
    ws.left.plate(WS.plateL);
    ws.right.draw((c, S) => drawFurnaceWall(c, S));
    ws.right.paint((c, S) => paintFurnaceWall(c, S));
    ws.right.plate(WS.plateR);
    rig = await GdCrucible.create({ book, page: ws.right, x: WS.rig.x, y: WS.rig.y });
    rig.furnace.fire(V.heat - 0.3, 1.0, 0.9);
    fireLight = new THREE.PointLight(FIRE_LIGHT.color, 0, 0, FIRE_LIGHT.decay);
    book.group.add(fireLight);
    rig.dial.set(-1e9, 0);
    rig.dial.turn(V.brassy + DIAL.brassy[0], V.brassy + DIAL.brassy[0] + DIAL.brassy[1], 1);
    rig.dial.turn(V.yellow + DIAL.yellow[0], V.yellow + DIAL.yellow[0] + DIAL.yellow[1], 2);
    rig.dial.turn(V.close + DIAL.close[0], V.close + DIAL.close[0] + DIAL.close[1], 3);
    // "so close": he nudges it on, and it slips back to CLOSE!
    rig.dial.turn(V.close2 + DIAL.soClose[0], V.close2 + DIAL.soClose[1] * 0.5, 3.22);
    rig.dial.turn(V.close2 + DIAL.soClose[1] * 0.5, V.close2 + DIAL.soClose[1] * 1.2, 3.0);
    // the reader's note under the PROTONS window
    const pw = rig.protons.at('caption');
    ws.right.note(SHARED.protons.note, { x: Math.min(9.0 - 7.6, pw.x - 3.8), y: Math.max(-9.9, Math.min(pw.y - 0.9, -8.6)) + PNOTE.up, w: 7.6, h: PNOTE.h }, { t0: V.close, t1: V.close + PNOTE.dur, size: PNOTE.size, lines: 2, align: 'center' });

    // the brother at his furnace, the sister printed in the doorway until she stands up
    brother = new GdFigure({ role: 'brother', variant: 0, facing: 1, height: WS.brother.h });
    brother.group.rotation.z = WS.brother.turn;
    ws.right.mount(WS.brother.x, WS.brother.y).add(brother.group);
    book.adopt(brother.group);
    const lineWords = (key: keyof typeof V1_LINES) => findLine(ctx, 'v1', V1_LINES[key])?.words ?? [];
    brother.pose(V.heat - 0.25, 'reach', 0.45);
    brother.pose(V.calamine - 0.1, 'present', 0.4, 'spring');
    brother.pose(V.brassy - 0.15, 'point', 0.35, 'spring');
    brother.pose(V.boil - 0.1, 'reach', 0.45);
    brother.pose(V.sulfur - 0.05, 'present', 0.4, 'spring');
    brother.pose(V.yellow - 0.1, 'boast', 0.4, 'spring');
    brother.pose(V.theKing - 0.05, 'think', 0.5);
    brother.pose(V.fortune, 'gesture', 0.5);
    brother.pose(V.close - 0.12, 'fist', 0.3, 'spring');
    brother.pose(V.close2 - 0.1, 'boast', 0.35, 'spring');
    brother.pose(V.feel, 'hips', 0.5);
    brother.pose(V.fail1 + 0.1, 'shrug', 0.4);
    brother.pose(V.wont - 0.1, 'fist', 0.3, 'spring');
    brother.sing(V.heat - 0.1, V.bonesEnd);
    brother.sing(V.wont - 0.05, V.wontEnd);
    brother.say([...lineWords('V1'), ...lineWords('V2'), ...lineWords('V3'), ...lineWords('V4'), ...lineWords('V6')]);
    sister = new GdFigure({ role: 'sister', facing: 1, height: WS.sister.h, raised: 0 });
    sister.group.rotation.z = WS.sister.turn;
    ws.left.mount(WS.sister.x, WS.sister.y).add(sister.group);
    book.adopt(sister.group);
    sister.raise(V.ifYouFail - 0.65, 0.6);
    sister.pose(V.ifYouFail - 0.1, 'plead', 0.45);
    sister.sing(V.ifYouFail - 0.05, V.fail1 + 0.45);
    sister.say(lineWords('V5'));
    sister.lower(V.ifYou - TURN_T.lead + FOLD_FIGS.sister, FOLD_FIGS.dur);
    brother.lower(V.ifYou - TURN_T.lead + FOLD_FIGS.brother, FOLD_FIGS.dur);

    // 3. under the town's flap: the people who'd hang, standing up as she names them
    const F = TOWN_FLAP;
    const fx = (X: number) => X - 11;
    const feetY = F.Y - F.h / 2 + PEOPLE.feetIn;
    const names: { role: 'sister' | 'washer' | 'townswoman' | 'townsman' | 'brother'; v: number; X: number; t: number; label: string | null; lw: number }[] = [
      { role: 'sister', v: 0, X: F.X - 5.4, t: V.me, label: SHARED.town.sister, lw: 3.0 },
      { role: 'washer', v: 0, X: F.X - 2.1, t: V.washer, label: null, lw: 0 },
      { role: 'townswoman', v: 0, X: F.X + 0.9, t: V.washer + 0.55, label: null, lw: 0 },
      { role: 'townsman', v: 1, X: F.X + 3.3, t: V.washer + 0.85, label: null, lw: 0 },
      { role: 'brother', v: 0, X: F.X + 5.9, t: V.you, label: null, lw: 0 },
    ];
    row = names.map((n) => {
      const f = new GdFigure({ role: n.role, variant: n.v, facing: n.X < F.X ? 1 : -1, height: 5.0, raised: 0, press: PEOPLE.press });
      f.group.rotation.z = n.X < F.X ? PEOPLE_TURN.left : PEOPLE_TURN.right;
      town.right.mount(fx(n.X), feetY).add(f.group);
      book.adopt(f.group);
      f.raise(n.t - PEOPLE.lead, PEOPLE.rise);
      // the name under its feet
      if (n.label) town.right.note(n.label, { x: fx(n.X) - n.lw / 2, y: feetY - PEOPLE.nameDrop, w: n.lw, h: 0.56 }, { t0: n.t, t1: n.t + PEOPLE.name, size: 0.42, lines: 1, align: 'center' });
      if (n.role === 'washer') f.pose(-1e9, 'cradle', 0.01);
      return { f, t: n.t };
    });
    // the neighbours' name goes under the two of them
    town.right.note(SHARED.town.neighbours, { x: fx(F.X + 2.1) - 2.2, y: feetY - PEOPLE.nameDrop, w: 4.4, h: 0.56 }, { t0: V.washer + 1.0, t1: V.washer + 1.0 + PEOPLE.name, size: 0.42, lines: 1, align: 'center' });
    row[0].f.pose(V.you - 0.3, 'point', 0.4, 'spring');
    row[0].f.sing(V.me - 0.05, V.youEnd);

    book.schedule([
      { t: -1e9, show: 'town' },
      { t: v1Start, show: 'workshop', dur: TURN_W.dur },
      { t: V.ifYou - TURN_T.lead, show: 'town', dur: TURN_T.dur },
    ]);

    // camera targets (world)
    book.group.updateMatrixWorld(true);
    P.spread = new THREE.Vector3(0, 2.2, -0.5);
    P.furnace = ws.right.point(WS.rig.x - 2.6, WS.rig.y - 2.2, 2.5);
    P.dial = rig.point('dial');
    {
      const d = rig.at('dial'), pr = rig.protons.at('window');
      P.both = ws.right.point(d.x * 0.62 + pr.x * 0.38 - 0.6, (d.y + pr.y) / 2 - 1.5, 0.4);
    }
    P.protons = ws.right.point(rig.protons.at('caption').x - 0.6, rig.protons.at('caption').y - 0.6);
    P.shelf = ws.left.point(-4.8, WS.shelfY + 1.0);
    P.decree = ws.left.point(5.4, 5.6);
    P.pair = ws.left.point(4.0, -6.0, 4.4).lerp(ws.right.point(WS.brother.x, WS.brother.y + 1.5, 4.4), 0.5);
    P.furnaceP = ws.right.point(-4.6, -4.8, 2.6);
    P.townMid = new THREE.Vector3(0, 2.5, 1.5);
    P.townR = town.right.point(-1.0, -1.5, 1.0);
    P.wsR = ws.right.point(-1.0, 0.0, 0.5);
    P.sister = ws.left.point(WS.sister.x + 0.5, WS.sister.y + 4.0, 2.5);
    P.brother = ws.right.point(WS.brother.x + 0.5, WS.brother.y + 4.5, 2.5);
    P.people = town.right.point(fx(F.X), feetY + 1.8, 1.8);
    P.townEnd = new THREE.Vector3(1.5, 2.5, 2.0);
  },

  prepare(_ctx, t) {
    rig.prepare(t);
  },

  update(ctx, sub) {
    const t = sub.t;
    {
      const R = TURN_THIN.ramp, land1 = v1Start + TURN_W.dur, lift2 = V.ifYou - TURN_T.lead, land2 = lift2 + TURN_T.dur;
      const thin = Math.max(
        smooth(seg(t, land1 - 2 * R, land1 - R)) * (1 - smooth(seg(t, land1, land1 + R))),
        smooth(seg(t, lift2 - R, lift2)) * (1 - smooth(seg(t, land2, land2 + R))),
      );
      // (the turn back to the town keeps the leaf's light cap: its leaf lands face-on to the flame)
      // the low two-shot (cut to cut) has the room's glow in the desk beyond the book (PAIR_ROOM)
      const inPair = !PAIR_ROOM_OFF && sub.frameT >= V.ifYouFail - CUT.pair && sub.frameT < lift2;
      book.update(t, { through: TURN_THIN.through * thin, cap: t > lift2 - R, room: inPair ? (ctx.cin.portrait ? PAIR_ROOM.roomP : PAIR_ROOM.room) : 1 });
      // the shadows' strength round each turn is the book's (gd-book TURN_SHADE); at rest the workshop's are full and
      // the town's soft (a-town TOWN_SHADE), each from the middle of its leaf's turn
      const townOn = t < v1Start + TURN_W.dur * 0.5 || t > lift2 + TURN_T.dur * 0.5;
      book.light.candle.shadow.intensity = book.shade(t, townOn ? townShade(1) : 1);
    }
    rig.update(t);
    {
      const m = rig.at('fire');
      const on = minJerk(clamp01((t - (V.heat - 0.3)) / FIRE_LIGHT.in)) * (t < V.ifYou - TURN_T.lead ? 1 : 0);
      fireLight.intensity = FIRE_LIGHT.intensity * on * (1 + 0.1 * Math.sin(t * 11.3) + 0.06 * Math.sin(t * 26.9 + 1.1));
      fireLight.position.copy(workshopR.point(m.x, m.y, FIRE_LIGHT.z));
    }
    brother.update(t);
    sister.update(t);
    // the town's folds and people stand until its leaf lifts, and stand again once it's back
    const lift = 1 - minJerk(clamp01((t - v1Start) / FOLD_DOWN));
    const back = V.ifYou - TURN_T.lead + TURN_T.dur;
    const again = minJerk(clamp01((t - (back - 0.2)) / 0.7));
    const r = t < back - 0.25 ? lift : again;
    const flapUp = minJerk(clamp01((t - (V.me - FLAP.lead)) / FLAP.dur));
    town.update(t, { raise: r, flap: FLAP.open * flapUp, flapGlow: FLAP_GLOW * minJerk(clamp01(flapUp / FLAP_GLOW_IN)) });
    folk.update(t, r);
    for (const p of row) {
      p.f.group.visible = t > V.me - FLAP.lead - 0.05;
      p.f.update(t);
    }
    void workshopL;
    void workshopR;
    const c = shotAt(ctx, sub);
    const pos = c.pos.clone();
    ctx.cin.shot(pos, c.tgt, { fov: c.fov, aperture: c.ap ?? 0.05, focus: pos.distanceTo(c.tgt) });
    ctx.cin.scene.background = new THREE.Color(0x070504);
    bookGrade(ctx.cin.grade);
    // the workshop's close shots look straight into the candle's pool: expose for the plate, keep the blacks
    if (sub.frameT > v1Start && sub.frameT < V.ifYou) {
      const g = ctx.cin.grade;
      g.exposure *= WORKSHOP_GRADE.exposure;
      g.contrast *= WORKSHOP_GRADE.contrast;
      g.bloom *= WORKSHOP_GRADE.bloom;
      g.halation *= WORKSHOP_GRADE.bloom;
    }
  },

  shutter: (_ctx, t) => {
    const a = v1Start, b = V.ifYou - TURN_T.lead;
    return (t > a && t < a + TURN_W.dur) || (t > b && t < b + TURN_T.dur) ? 0.3 : 0.5;
  },

  lyrics: (ctx, t) => {
    const pt = ctx.cin.portrait;
    const band = (f: GdFigure) => ({ ...BOOK, scale: pt ? 0.9 : 0.8, ...bandLook(ctx.cin, f, { maxWidth: pt ? 0.86 : 0.42 }) });
    // 9:16, the brother at the foot of his furnace: the scroll goes up over the wall, clear of the fire
    const tPair = V.ifYouFail - CUT.pair, tWont = V.wont - CUT.wont;
    // (sweep 10 round 8, critic 8 defect 8) the cut to the two-shot falls 0.03 s before "bones!" ends: the scroll keeps
    // the place the line was sung in until the word has ended (look.ts `AFTER_LINE`), so the line leaves at the top and
    // her small scroll starts empty (it was re-set as a small three-row block by her head while it faded, 31.67-31.77)
    const tPairL = BONES_OLD ? tPair : Math.max(tPair, V.bonesEnd + AFTER_LINE);
    if (pt && t < tPairL) return { ...BOOK, scale: 0.9, place: 0.1, ...(CLOSE_ROWS_ON && t > V.goldEnd + AFTER_LINE ? { width: CLOSE_ROWS_P } : {}) };
    // the furnace shot: beside the brother; the dial, shelf and decree close-ups: low, wholly in frame (he's out of
    // shot); "I'm close!" over the dial and PROTONS: high, out of their way
    // (16:9: the first line's scroll sits low from the start, as it will over the dial after the cut on "brassy": it
    // never moves mid-line)
    if (t > V.imClose - CUT.both && t < tPairL) return { ...BOOK, scale: 0.8, place: 0.09 };
    if (t < V.brassy - CUT.dial) return { ...BOOK, scale: 0.8, place: LINE1_PLACE };
    if (t < tPairL) return { ...BOOK, scale: 0.8, place: 0.9 };
    if (t < tWont) return band(sister);
    // 9:16, his close: the scroll above his cap, never on it
    // 16:9, the wide of both: above his cap too (beside his mouth it was clamped in over his head)
    // (to the end of "I won't fail!", never mid-line: changed 0.3 s before "If you fail…" the scroll swelled to the
    // next line's while "fail!" was still sung, and the two lines lay one over the other, 33.83-34.10; critic3 #1, #2)
    // "I won't fail!" has its own scroll (16:9 over his cap; 9:16 WONT_PLACE_P) until its last word has ended
    // (look.ts `AFTER_LINE`); the next line's scroll then comes in at the top. The kit takes a move of the scroll for a change of
    // place only past 0.03 of the frame: 9:16's 0.09 against the town's 0.1 was none, so the scroll swelled for the
    // next line under "fail!", shrank back, and the next line's came in late and see-through (critic3 #2).
    if (t < V.wontEnd + AFTER_LINE) {
      if (pt) return { ...BOOK, scale: 0.9, place: WONT_PLACE_P };
      const top = ctx.cin.project(brother.world('top'));
      return { ...BOOK, scale: 0.8, place: Math.max(0.12, top.y / ctx.cin.H - BAND_OVER_CAP), x: top.x / ctx.cin.W, align: 'center' as const, width: 0.42 };
    }
    // in the town: high over the sky until she stands under the flap, then beside her
    // the town, and the people under the flap: the scroll rides high, over the roofs, never over their faces
    return { ...BOOK, scale: pt ? 0.9 : 0.8, place: 0.1 };
  },
};
export default section;
