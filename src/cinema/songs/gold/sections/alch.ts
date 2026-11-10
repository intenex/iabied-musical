import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { bookGrade } from '../../../heroes/gd-book.ts';
import { BOOK } from '../look.ts';
import { getBridge, gradeBridge, MORNING_MAX, TURN_CH2_DUR, TURN_STAGE_DUR, TURN_WISHES_DUR, type Bridge } from './d-bridge.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg } from '../../../kit/anim.ts';
import { aim, key, cut, camAt, type CamKey } from './d-cam.ts';
import { STAGE } from './alch-stage.ts';
import { applyShotLight } from './d-light.ts';

/**
 * ALCH · 123.1–147.5 · THE NEW ALCHEMISTS (builder D). Storyboard: docs/storyboard-15.md › ALCH. Brief:
 * docs/book/15-lead-into-gold.md (Ch. 11's folk-theory passage, the three slogans and their rebuttals, the closing:
 * "high-minded philosophical ideals, not engineering designs"). The book turns to its second chapter, five hundred
 * years later, printed in the same engraving and coloured in azurite; the morning grows in the window.
 *
 * Shots (the bridge's book: d-bridge.ts; cuts by the FRAME's time, moves on sub.t):
 *   A0 TURN      123.10  the last spread of chapter one; the leaf turns over on the bar line
 *   A1 OPENING   "Five hundred years later, the alchemists aren't making gold."  CHAP. II and its title, PLATE XVI's lab
 *                of computers facing it, the morning growing across the paper
 *   A2 MINDS     "They're making minds."  push to the GOLD crucible's flap; it swings open on "minds": A MIND
 *   S0 TURN      the leaf turns to the keynote; the pop-up theatre rises as the spread opens
 *   S1 LISTEN    "Listen to how they talk."  the keynote stage, low: audience, THE KEYNOTE, three bosses, the dial
 *   S2–S4        the three slogans, each on its boss; HOW SAFE IT LOOKS turns a step on each; each slogan's slip drops
 *                onto its pin
 *   S5 FIX       "We'll get the AI to fix the AI for you!"  the dial reaches SO CLOSE; across to the EMBLEM: the
 *                automaton drafting a smaller one scribbles on "fix"; the reader writes the verdict
 *   W0 TURN      the stage's leaf lifts (the pop-ups fold); the slips slip off and float
 *   W1 BLUEPRINT "Those aren't blueprints."  A BLUEPRINT (left) beside the wishing well
 *   W2 WISHES    "Those are wishes."  low on the well: the slips drop in one by one; the reader's note beneath
 * Words: copy.ts › D_ALCH. Word times: d-time.ts. Edit map: ../EDIT.md (D · ALCH + ROCKET).
 */

// ---------------------------------------------------------------- tweakables (cm of page across the short side; deg; s)
const APERTURE = 0.14;
/** A0 the spread (size, elevation) */
const A0_SIZE = 40;
const A0_ELEV = 64;
/** A1/A2 (16:9): the push toward the flap starts this long before "They're", lands at "minds" + this */
const A2_PUSH_LEAD = 1.4;
const A2_LAND = 0.15;
const A2_SIZE = 14;
/** S1 the stage wide, low (elevation), and how high above the page it aims (lift) */
const STAGE_ELEV = 30;
const STAGE_LIFT = 7.0;
const STAGE_SIZE = 28;
/** S2–S4 on each boss */
const BOSS_SIZE = 23;
const BOSS_ELEV = 21;
const BOSS_LIFT = 7.4;
/** the slogan framings aim this far in front of the bosses (page cm) so the stage floor under their feet carries the scroll */
const BOSS_FRONT = -1.6;
/** how far toward the speaking boss the slogan framing leans (fraction of his x) */
const BOSS_LEAN = 0.45;
/**
 * S5 the emblem framing, and when the camera leaves the stage for it (after "AI"). 16:9 (sweep 7, pass 12): the whole
 * emblem as an emblem book sets it, the motto THE AI SHALL FIX THE AI over the picture over the reader's note, all
 * above the lyric (it was framed on the picture, y -2.4 size 22: the motto was off the top and the roundel cut by
 * the frame's edge). 9:16 (EMBLEM_P) already held all three.
 */
const EMBLEM_SIZE = 24.8;
const EMBLEM_Y = -0.1;
const EMBLEM_P = { y: -2.4, size: 17 };
const EMBLEM_AFTER = 0.55;
/** W1/W2 */
const WISH_SIZE = 32;
const WELL_SIZE = 19;
const WELL_ELEV = 30;

/**
 * A1/A2 the opening's light (sweep 7, pass 13, lens B): the morning comes in as a shaft of daylight through the leaded
 * window, its panes falling across CHAP. II, while the candle still warms the lab's plate; the room's fill (the window's
 * cool fill and the ambient, which the morning lifts x3 and x3.8) is held to `fill` of the rig's, so the page keeps
 * its shadows and the daylight reads as light, not as a paler page (it read as a pale, flat page filling the frame,
 * 123.4-127.6). The grade gains `contrast`, the lens's falloff `vignette` and the exposure x`expo`, eased in over
 * `in` s as the leaf to CHAP. II lands; the fill is held down as the morning grows (from "Five"); both give way to the
 * full morning in the held wide of the turn to the keynote, from the cut to the wide (CUTS.wide before the turn) to
 * `out` s after the turn starts (the leaf lands at TURN_STAGE_DUR), so the turning leaf's own light carries the change
 * and the crane down to the keynote runs under its unchanged light (pass 13 had it over the turn and the whole crane:
 * the stage brightened as the camera came down, 129.6-130.4). Raise `fill` toward 1 and `contrast`/`vignette` toward 0
 * for the flatter look
 */
const OPENING_LIGHT = { fill: 0.2, contrast: 0.14, vignette: 0.35, expo: 0.95, in: 0.6, out: TURN_STAGE_DUR + 0.3 };

/**
 * 16:9's lyric over A1/A2 ("Five hundred years later…", "They're making minds."; sweep 7, critic #6): the spoken
 * slip sits low and right (`x`, `place`), on the opening page's foot under the tail-piece as the push begins and
 * beside the GOLD flap as it lands, so it never covers PLATE XVI's caption ("Their furnaces…") or the furnace; it
 * was centred low, over the caption. Held from the section's start to the cut to the stage's spread (one place for
 * both lines, so the hand-off never jumps). 9:16 keeps its place on the opening page's blank foot
 */
const A1_LYRIC = { x: 0.66, place: 0.92 };
/** 16:9's "Those aren't blueprints. Those are wishes." over the desk at the frame's top: in the wide (`x1`, left of the
 *  well's roof) and, from the cut on the second "Those", in the well's shot (`x2`, over the blueprint's head) */
const WELL_LYRIC = { place: 0.065, x1: 0.4, x2: 0.32 };

interface St {
  B: Bridge;
  keys: CamKey[];
}
const ST = new WeakMap<SectionCtx, St>();

/** alch's camera keys (rocket.ts continues from them so the move into rocket four runs across the cut) */
/**
 * THE CUTS (polish pass: cut between framings, never whip; slow moves only): in after a leaf has landed (s after the
 * turn starts), to the wide spread this long before a leaf turns, and this long before the word a cut lands on
 */
const CUTS = { landed: 1.15, wide: 0.22, word: 0.1 };
/** the crane down to the keynote (s); each boss's framing arrives this long after his slogan starts, over this long */
const S1_MOVE = 1.5;
const BOSS_MOVE = [0.35, 1.0];

export function alchKeys(B: Bridge, P: boolean): CamKey[] {
  const { book, T, turns } = B;
  const k: CamKey[] = [];
  const spread = (elev: number, size = A0_SIZE) => aim(book, 1, -11, 0.5, P ? size * 0.75 : size, P, { elev, ap: APERTURE * 0.6 });
  // A0 the spread, watching the leaf turn
  k.push(key(T.alchStart - 1, 0, spread(A0_ELEV)));
  if (P) {
    // A1 the opening page, then a cut to the flap on "They're"
    k.push(cut(turns.ch2 + CUTS.landed, aim(book, 1, 0, 4.5, 20, P, { elev: 66, az: -3, ap: APERTURE }), 0.012));
    // (sweep 8) aimed higher up the plate: its caption, cut by the frame on three sides, is below the frame and it stands back so ALL THE BOOKS and ALL THE TALK are whole (it was size 13 at y -0.6)
    k.push(key(T.theyre, 0, aim(book, -1, 0.45, 3.0, 15.4, P, { elev: 60, az: 4, ap: APERTURE * 0.8 }), 0.02));
  } else {
    // one slow push from the spread (once the leaf has landed) in to the flap, which opens on "minds"
    const a0 = turns.ch2 + TURN_CH2_DUR + 0.05;
    k.push(key(T.minds + A2_LAND, T.minds + A2_LAND - a0, aim(book, -1, 0, -0.8, A2_SIZE, P, { elev: 58, az: 5, ap: APERTURE * 0.8 }), 0.015));
  }
  // S0 the turn to the stage: a cut to the spread
  k.push(cut(turns.stage - CUTS.wide, spread(58)));
  // S1 down to the keynote, low
  // (a slow crane down once the leaf has landed)
  k.push(key(turns.stage + TURN_STAGE_DUR + S1_MOVE, S1_MOVE, aim(book, 1, 0, 1.5, P ? 20 : STAGE_SIZE, P, { elev: STAGE_ELEV, lift: STAGE_LIFT, ap: APERTURE }), 0.01));
  // S2–S4 each boss in turn (and the dial above)
  // each slogan: the speaker a little off centre, the whole dial above the three bosses, the scroll on the floor below
  const bossAt = (x: number) => aim(book, 1, x * BOSS_LEAN, BOSS_FRONT, P ? 14.5 : BOSS_SIZE, P, { elev: BOSS_ELEV, lift: BOSS_LIFT, az: -x * 1.0, ap: APERTURE });
  k.push(key(T.s1 + BOSS_MOVE[0], BOSS_MOVE[1], bossAt(STAGE.bosses[0][0]), 0.008));
  k.push(key(T.s2 + BOSS_MOVE[0], BOSS_MOVE[1], bossAt(STAGE.bosses[1][0]), 0.008));
  k.push(key(T.s3 + BOSS_MOVE[0], BOSS_MOVE[1], bossAt(STAGE.bosses[2][0]), 0.008));
  // S5 the dial at SO CLOSE (the stage again), then across to the emblem
  // (sweep 8) aimed a little higher: the dial and its slips, the bosses' heads under the frame (they stuck up out of the scroll)
  k.push(cut(T.s4 - CUTS.word, aim(book, 1, 0, 4.5, P ? 15 : 18, P, { elev: 24, lift: P ? 11.5 : 13.0, ap: APERTURE }), 0.008));
  k.push(cut(T.ai + EMBLEM_AFTER, aim(book, -1, 0, P ? EMBLEM_P.y : EMBLEM_Y, P ? EMBLEM_P.size : EMBLEM_SIZE, P, { elev: 62, az: 4, ap: APERTURE }), 0.012));
  // W0 the turn: a cut to the spread
  k.push(cut(turns.wishes - CUTS.wide, aim(book, 1, -11, 0, P ? 30 : WISH_SIZE + 4, P, { elev: 52, ap: APERTURE * 0.6 })));
  // W1 the blueprint beside the well
  if (P) k.push(cut(turns.wishes + TURN_WISHES_DUR + 0.05, aim(book, -1, 0, 0.5, 19, P, { elev: 60, ap: APERTURE * 0.8 }), 0.01));
  else k.push(key(T.blueprints, 0.6, aim(book, 1, -11, -0.5, WISH_SIZE, P, { elev: 50, ap: APERTURE * 0.6 }), 0.01));
  // W2 low on the well as the slips drop in
  k.push(cut(T.those2 - CUTS.word, aim(book, 1, 0.4, -2.5, P ? 16 : WELL_SIZE, P, { elev: WELL_ELEV, lift: 3.2, ap: APERTURE }), 0.01));
  // into the turn to rocket four (the rocket section takes the camera at the cut)
  k.push(cut(turns.rocket - CUTS.wide, spread(56)));
  return k;
}

/** the AI bosses' slogans: the brother's voice in azurite ink (the second chapter's colour) */
const BLUE: LyricLook = { ...BOOK, voices: { ...BOOK.voices, lead: { font: 'serif', theme: 'bandBlue' } } };

const section: CinemaSection = {
  async setup(ctx) {
    const B = await getBridge(ctx);
    B.attach(ctx);
    ST.set(ctx, { B, keys: alchKeys(B, ctx.cin.portrait) });
  },
  prepare(ctx, t) {
    ST.get(ctx)?.B.prepare(t);
  },
  update(ctx, sub) {
    const st = ST.get(ctx)!;
    const { B } = st;
    B.attach(ctx);
    B.update(sub.t);
    // the opening's light: the fill held down while the morning's shaft grows (OPENING_LIGHT)
    const openOut = 1 - minJerk(seg(sub.t, B.turns.stage - CUTS.wide, B.turns.stage + OPENING_LIGHT.out));
    const landed = B.turns.ch2 + TURN_CH2_DUR;
    const openK = minJerk(seg(sub.t, landed - OPENING_LIGHT.in * 0.5, landed + OPENING_LIGHT.in * 0.5)) * openOut;
    const fillK = 1 - (1 - OPENING_LIGHT.fill) * (B.morning(sub.t) / MORNING_MAX) * openOut;
    B.book.light.window.intensity *= fillK;
    B.book.light.ambient.intensity *= fillK;
    const p = camAt(st.keys, sub.t, sub.frameT);
    ctx.cin.shot(p.pos, p.target, { fov: p.fov, aperture: p.ap });
    ctx.cin.scene.background = new THREE.Color(0x070504);
    bookGrade(ctx.cin.grade);
    gradeBridge(ctx.cin.grade);
    ctx.cin.grade.exposure *= 1 + (OPENING_LIGHT.expo - 1) * openK;
    ctx.cin.grade.contrast += OPENING_LIGHT.contrast * openK;
    ctx.cin.grade.vignette += OPENING_LIGHT.vignette * openK;
    applyShotLight(B, ctx.cin.grade, sub.frameT);
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...BOOK };
    const { T, stage, turns } = st.B;
    if (!P && t < turns.stage - CUTS.wide) return { ...BOOK, place: A1_LYRIC.place, x: A1_LYRIC.x, align: 'center' as const };
    // the slogans: the banderole beside the boss who speaks
    const s = [T.s1, T.s2, T.s3, T.s4];
    const ends = [T.tooEnd, T.wishEnd, T.obeyEnd, T.youEnd];
    // (each slogan wears the azurite look from just before it until the next line arrives, so it never turns red as it leaves)
    const until = [T.s2 - 0.45, T.s3 - 0.45, T.s4 - 0.45, T.those - 0.45];
    for (let i = 0; i < 4; i++) {
      if (t >= s[i] - 0.5 && t < Math.max(ends[i] + 0.5, until[i])) {
        if (i === 3 && t > T.ai + EMBLEM_AFTER) return { ...BLUE, place: P ? 0.83 : 0.86 } as LyricLook;
        const who = [0, 1, 2, 1][i];
        const m = ctx.cin.project(stage.bosses[who].world('mouth'));
        return { ...BLUE, place: P ? 0.88 : 0.9, x: P ? 0.5 : Math.min(0.66, Math.max(0.34, m.x / ctx.cin.W)), align: 'center' };
      }
    }
    // (sweep 8) W1: under the book's foot (low it lay over the blueprint's scale and notes)
    // (sweep 9, critic #10) 16:9 at the frame's top, over the desk (WELL_LYRIC): at its foot it lay across the well's note,
    // "Nobody knows how to put a wish inside an AI", in both the wide and the well (144.5-147)
    if (t >= T.those - 0.5 && t < T.those2 - CUTS.word) return P ? { ...BOOK, place: 0.925 } : { ...BOOK, place: WELL_LYRIC.place, x: WELL_LYRIC.x1, align: 'center' as const };
    if (!P && t >= T.those2 - CUTS.word) return { ...BOOK, place: WELL_LYRIC.place, x: WELL_LYRIC.x2, align: 'center' as const };
    // (sweep 8) "Listen to how they talk", 16:9: on the left page's blank foot (centred, the plate's caption stuck out on both sides of the slip, 129.3-131)
    return P ? { ...BOOK, place: 0.86 } : { ...BOOK, place: 0.92, x: 0.3, align: 'center' as const };
  },
};
export default section;
