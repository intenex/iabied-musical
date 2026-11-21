import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, shake, hit, clamp01, easeOutBack } from '../../../kit/anim.ts';
import { VOICES } from '../look.ts';
import { SHARED, INTRO } from '../copy.ts';
import { HcOffice, OFFICE, gradeOffice, drawSlate, tubeThunk, damePose, DAME_POSES } from '../../../heroes/hc-office.ts';
import { Envelope, Tally, flight, letterReady, LETTER } from '../../../heroes/hc-letter.ts';
import { HcStamp } from '../../../heroes/hc-stamp.ts';
import { Theatre } from '../../../heroes/hc-theatre.ts';
import { Broadside, CastCard, Match } from './intro-title.ts';
import { introTimes, type IntroTimes, LINES_INTRO } from './intro-time.ts';
import { lineTalk, merge, type Talk } from './speech.ts';
import { dameAct } from './dame-act.ts';
import { move, follow, easeIO, minJerk, springKick } from '../../../kit/motion.ts';
import { tubeExit, exitFlaps } from './v2-letter.ts';

/**
 * INTRO · 0 → v1's first word − 0.12 (≈16.74) · "Ladies and gentlemen! … The
 * hopes! And the copes!" (builder A). Storyboard: docs/storyboard-07.md (INTRO).
 * Book: Ch. 5, second half: the authors have heard "more than a hundred
 * different hopes and copes" for why a superintelligence would keep us around.
 *
 * Shots (chosen by frame time):
 *   A1  0 → A_CUT        black; the far door glows blue out of focus. A match flares (MATCH_STRIKE, the
 *                        flourish's first chord); its light finds the banker's lamp; on the downbeat
 *                        (LAMP_CLICK) the pull chain tugs and the lamp clicks on, flooding the macro
 *   A2  A_CUT → "The"    hard cut on the staccato hit: the Office of Hopes & Copes, wide. The theatre's
 *                        footlights pop on (FOOT_ON). On "Ladies" a limelight snaps on the wall and HER
 *                        shadow sweeps in (a grande dame, towering feathered hat); on "gentlemen" her arm is
 *                        flung out like a music-hall MC; her place card slides along the desk edge:
 *                        DRAMATIS PERSONAE · THE DEBUNKER · she answers every letter   "Ladies and gentlemen!"
 *   C   "The" → C_END    low across the blotter: the tube thunks on "The", the first envelope shoots out and
 *                        skids to a stop, TO THE SUPERINTELLIGENT MACHINE · c/o THE FUTURE, from HUMANITY.
 *                        On "machine" focus racks to the blue door (THE MACHINE in gold leaf), back on
 *                        "surely"; on "keep us all around" four more letters thunk into the tray, one a word
 *                        "The reasons a superintelligent machine would surely keep us all around!"
 *   D   C_END → "The"    the camera cranes up off the letters and looks down at the blank broadside
 *   E   "The" → end      the title prints: No. 07 / THE OFFICE OF on "The", HOPES letter by letter on
 *                        "hopes", & COPES* on "copes", then the dictionary footnote (*cope (n.) a comforting
 *                        reason we tell ourselves when the truth is hard to swallow). On "And" the chorus's
 *                        place card slides in (THE CHORUS · humanity, hoping); the brass tally slides in
 *                        last: HOPES & COPES RECEIVED 000 · GRANTED 0          "The hopes!" "And the copes!"
 * Words: copy.ts INTRO / SHARED (cast, address, door). Word times: intro-time.ts. Props: intro-title.ts.
 * Edit map: ../EDIT.md (INTRO + V1).
 */

// ---------------------------------------------------------------- tweakables
/** A1: the match strikes on the flourish's first chord, the lamp clicks on the second downbeat (s, from the
 *  take's onsets: public/timing/hopes-and-copes.json; the orchestra has no words to key to) */
const MATCH_STRIKE = 0.3;
const LAMP_CLICK = 2.17;
/** A1 → A2: hard cut on the staccato hit after the click */
const A_CUT = 2.49;
/** A2: the theatre's footlights pop on, on the second staccato hit */
const FOOT_ON = 2.68;
/** A1: the macro by the lamp (world, m): camera, target, lens */
const A1_CAM = new THREE.Vector3(0.27, 0.17, 0.5);
const A1_TGT = new THREE.Vector3(0.08, 0.3, -0.2);
const A1_FOV = { l: 30, p: 48 };
const A1_APERTURE = 0.0035;
/** A1: the match's path: struck low in front of the lamp, then lifted toward the chain */
const MATCH_FROM = new THREE.Vector3(0.14, 0.08, 0.05);
const MATCH_TO = new THREE.Vector3(0.13, 0.19, -0.08);
/** A1: the match is shaken out this long after the click */
const MATCH_OUT = 0.25;
/** A2: the wide (world): camera start → end (a slow push toward the wall), target, lens */
const A2_CAM = { l: [new THREE.Vector3(0.1, 0.85, 1.75), new THREE.Vector3(0.05, 0.86, 1.5)], p: [new THREE.Vector3(-0.22, 0.92, 2.3), new THREE.Vector3(-0.25, 0.94, 2.05)] };
const A2_TGT = { l: new THREE.Vector3(-0.38, 0.72, -1.9), p: new THREE.Vector3(-0.42, 0.78, -1.9) };
const A2_FOV = { l: 42, p: 60 };
const A2_APERTURE = 0.004;
/** B: the limelight snaps on this long before "Ladies"; her shadow sweeps from → to (wall x, m) arriving on "gentlemen" */
const LIME_LEAD = 0.12;
/** B: her shadow sweeps in from (wall x, m; landscape / portrait: the 9:16 frame is narrower, so she starts in it) */
const DAME_FROM = { l: -2.6, p: -1.75 };
const DAME_TO = { l: -1.15, p: -0.8 };
/** B: she is pushed off this long before "Ladies" and lands this long after "gentlemen" (a long soft landing) */
const DAME_PUSH = 0.08;
const DAME_LAND = 0.12;
/** B: the MC's fling on "gentlemen": starts FLING.lead before it, lands FLING.after past it, with a small draw-back
 *  (antic), an overshoot (over) and a settle (s); the forearm trails the upper arm (trail × the lag, rad) */
const FLING = { lead: 0.2, after: 0.12, antic: 0.07, over: 0.09, settle: 0.5, trail: -0.9 };
/** B: after the line her arm comes halfway down over [gentlemenEnd + SETTLE[0], + SETTLE[1]] */
const SETTLE = [0.55, 1.5] as const;
/** B: her playbill drops down the wall into the limelight beside her from "gentlemen" + CARD_LAG, over
 *  CARD_SLIDE s (a poster-sized cast card: scale × the little card, on the wall left of her shadow) */
const CARD_LAG = 0.2;
const CARD_SLIDE = 0.5;
const DEB_CARD_AT = { l: new THREE.Vector3(-1.85, 0.62, -1.885), p: new THREE.Vector3(-1.22, 0.42, -1.885) };
const DEB_CARD_SCALE = { l: 5.6, p: 4.6 };
/** C: the low view across the blotter (world): camera, target, lens; the envelope's resting place */
const C_CAM = { l: new THREE.Vector3(0.32, 0.16, 0.66), p: new THREE.Vector3(0.4, 0.2, 0.78) };
const C_TGT = { l: new THREE.Vector3(0.5, 0.03, -0.4), p: new THREE.Vector3(0.48, 0.1, -0.4) };
const C_FOV = { l: 46, p: 62 };
const C_APERTURE = 0.0032;
const ENV_REST = { pos: new THREE.Vector3(0.47, 0.0055, 0.17), yaw: -0.25 };
/** C: the first letter leaves the tube this long after "The" */
const SHOT_LAG = 0.0;
/** C: focus racks to the door over RACK s starting on "machine", and back from "surely" */
const RACK = 0.35;
/** C: the four follow-up letters (one per word of "keep us all around") land in the tray */
const TRAY_WORDS = ['keep', 'us', 'all', 'around'] as const;
/** C: how the four lie in the tray (letter i of 4, from the middle): `step` (m) to the right and `yaw` (rad) more each,
 *  `y` (m) higher each; sweep 7 (defect 37): with the tray's TRAY.w (hc-office) the loosest of them keeps ~7 mm off its
 *  side walls (they were 8 mm and 0.05 rad apart, and the 235 mm letters wider than the old 224 mm inside) */
const TRAY_PILE = { step: 0.004, yaw: 0.03, y: 0.0014 };
/** C: their flight from the tube: the half tumble and the tilts (smaller, `tilt`) are done by the last `level` of it,
 *  high over the tray, and they drop straight in from `drop` m, square, with no skid and a small settle, so no letter's
 *  edge crosses a wall (they came in at a slant, still tumbling, the dipping edge through the right wall's top mid-air,
 *  and skidded 2 cm toward it: an edge on the front wall at 9.333; hc-letter flight) */
const TRAY_FLIGHT = { dur: 0.3, skid: 0, spin: 0.5, arc: 0.08, drop: 0.1, level: 0.4, tilt: 0.5, settle: 0.03 };
/** C: where tray letter i of 4 comes to rest (TRAY_PILE); v1 keeps them there (INTRO_REST.tray, sweep 7: v1's tray was
 *  empty, the four letters gone over the cut with nothing on screen taking them out) */
function trayRest(i: number) {
  return { pos: OFFICE.slots.tray.clone().add(new THREE.Vector3((i - 1.5) * TRAY_PILE.step, 0.009 + i * TRAY_PILE.y, (i % 2) * 0.01 - 0.005)), yaw: -0.12 + (i - 1.5) * TRAY_PILE.yaw };
}
/** the tray letters' seeds (v1 builds the same four envelopes) */
const TRAY_SEED = 20;
/** C: the low view drifts this far right (m) across the shot, eased in and out */
const C_DRIFT = 0.05;
/** C → D: the cut to the overhead view comes this long after "around" ends (the broadside lands on "The") */
const D_LAG = 0.15;
/** E, 16:9: "The hopes!" hangs this high (fraction of the frame), over the dark desk and the tray's front (round 3, the
 *  critic's row 8: at 0.9 it straddled the broadside's edge and the leather, its shade a grey smudge on the paper, and the
 *  envelope fills the frame's lower right); from HOPES_X_LEAD s before "And" the lines sit low again (it has gone by then) */
const HOPES_P = 0.09;
const HOPES_X_LEAD = 0.3;
/** E: the broadside's place on the blotter (sweep 8, the user's note: at (0.235, 0.085) its top right corner came to rest
 *  2.5 cm under the tray's front left corner; it now keeps ~2.5 cm clear of the tray's front wall, the letter's 1 cm clear
 *  of its right edge) and the camera above it (start → end: a slow pull back) */
const SHEET_AT = new THREE.Vector3(0.205, 0.0048, 0.13);
/** D: the broadside floats down onto the blotter from this high, landing this long before "The" */
const SHEET_DROP = 0.32;
const SHEET_LAND = 0.12;
const SHEET_YAW = -0.05;
/* (16:9, sweep 8: the pull back's end is high enough for the chorus's card and the whole tally: their ends were cut by the frame) */
const E_CAM = { l: [new THREE.Vector3(0.29, 0.4, 0.35), new THREE.Vector3(0.345, 0.6, 0.52)], p: [new THREE.Vector3(0.25, 0.5, 0.38), new THREE.Vector3(0.25, 0.6, 0.5)] };
const E_TGT = { l: new THREE.Vector3(0.27, 0.0, 0.12), p: new THREE.Vector3(0.245, 0.0, 0.12) };
/** E: the pull back drifts the aim this far right (landscape) / down (portrait) to take in the tally */
const E_TGT_DRIFT = { l: new THREE.Vector3(0.075, 0, 0.04), p: new THREE.Vector3(0.02, 0, 0.06) };
const E_FOV = { l: 40, p: 56 };
const E_APERTURE = 0.0016;
/** E's last frame (the pull back's end, `T.end`): v1 A opens on exactly this framing, so the cut into verse 1 is one
 *  continuous move (it jumped ~10 cm along the desk when the pull back gained its drift; mv-sweep-5) */
export const INTRO_E_END = {
  l: { cam: E_CAM.l[1], tgt: E_TGT.l.clone().add(E_TGT_DRIFT.l), fov: E_FOV.l, aperture: E_APERTURE },
  p: { cam: E_CAM.p[1], tgt: E_TGT.p.clone().add(E_TGT_DRIFT.p), fov: E_FOV.p, aperture: E_APERTURE },
};
/** E: HOPES presses in letter by letter, this far apart (s); each press takes PRESS s */
const LETTER_STAGGER = 0.06;
const PRESS = 0.14;
/** E: the footnote prints this long after "copes" ends (sweep 9: -0.1, right after the asterisk, so it has longer to be read) */
const FOOT_LAG = -0.1;
/** E: the chorus card (on "And") and the tally (TALLY_LAG after "copes" ends) slide in
 *  (sweep 9, 9:16: x 0.15 to 0.175: the pull back's first second cut it to "HE CHORUS" at the frame's left edge) */
const CHO_CARD_AT = { l: new THREE.Vector3(0.015, 0.0052, 0.25), p: new THREE.Vector3(0.175, 0.0052, 0.325) };
/** (sweep 8: the tally stood on the first letter's corner in 16:9, the letter's corner running under its wedge) */
const TALLY_AT = { l: new THREE.Vector3(0.655, 0.0, 0.29), p: new THREE.Vector3(0.34, 0.0, 0.31) };
const TALLY_LAG = 0.25;
/** grade per shot (spread over OFFICE_GRADE) */
const GRADE_A1 = { exposure: 1.15, vignette: 0.55, bloom: 0.45 };
/** A1: exposure before the lamp clicks on (a fraction of GRADE_A1's) */
const A1_DARK = 0.75;
const GRADE_WIDE = { exposure: 1.05 };
/* (sweep 8: little bloom or halation on the lamp-lit paper: their veil washed its black print to tan) */
const GRADE_DESK = { exposure: 0.82, bloom: 0.14, halation: 0.1 };

/** where the intro leaves its pile on the blotter and its four letters in the tray (v1 keeps them there for continuity;
 *  `traySeed` + i are the tray letters' seeds) */
const TRAY_REST = TRAY_WORDS.map((_, i) => trayRest(i));
export const INTRO_REST = {
  l: { sheet: SHEET_AT, sheetYaw: SHEET_YAW, env: ENV_REST, choCard: CHO_CARD_AT.l, tally: TALLY_AT.l, tray: TRAY_REST, traySeed: TRAY_SEED },
  p: { sheet: SHEET_AT, sheetYaw: SHEET_YAW, env: ENV_REST, choCard: CHO_CARD_AT.p, tally: TALLY_AT.p, tray: TRAY_REST, traySeed: TRAY_SEED },
};

// ---------------------------------------------------------------- state
interface State {
  office: HcOffice;
  theatre: Theatre | null;
  match: Match;
  env: Envelope;
  tray: Envelope[];
  sheet: Broadside;
  debCard: CastCard;
  choCard: CastCard;
  tally: Tally;
  stamp: HcStamp;
  T: IntroTimes;
  trayT: number[];
  /** her two lines (speech.ts): "Ladies and gentlemen!" and the reasons line she starts before the cut */
  talk: Talk;
}
const ST = new WeakMap<SectionCtx, State>();

type Shot = 'A1' | 'A2' | 'C' | 'D' | 'E';
function shotAt(T: IntroTimes, t: number): Shot {
  if (t < A_CUT) return 'A1';
  if (t < T.the - 0.12) return 'A2';
  if (t < T.aroundEnd + D_LAG) return 'C';
  if (t < T.the2 - 0.05) return 'D';
  return 'E';
}

const section: CinemaSection = {
  async setup(ctx) {
    await letterReady();
    const cin = ctx.cin;
    const office = await HcOffice.create(cin);
    ctx.group.add(office.group);
    let theatre: Theatre | null = null;
    try {
      theatre = await Theatre.create({ env: cin.envMap });
      theatre.root.position.copy(OFFICE.theatre.pos);
      theatre.root.scale.setScalar(OFFICE.theatre.scale);
      ctx.group.add(theatre.root);
    } catch (e) {
      console.warn('intro: theatre unavailable', e);
    }
    const match = new Match(cin);
    ctx.group.add(match.group);
    const env = new Envelope(cin, { seed: 11 });
    ctx.group.add(env.group);
    const tray: Envelope[] = [];
    for (let i = 0; i < TRAY_WORDS.length; i++) {
      const e = new Envelope(cin, { seed: TRAY_SEED + i });
      tray.push(e);
      ctx.group.add(e.group);
    }
    const sheet = new Broadside(cin);
    ctx.group.add(sheet.group);
    // her playbill hangs in the limelight's hot centre: a darker stock so its small line holds
    const debCard = new CastCard(cin, SHARED.cast.debunker, INTRO.debunkerSub, 81, '#CDBF9F');
    const choCard = new CastCard(cin, SHARED.cast.chorus, SHARED.cast.chorusSub, 83);
    ctx.group.add(debCard.group, choCard.group);
    const tally = new Tally(cin);
    ctx.group.add(tally.group);
    const stamp = await HcStamp.create(cin);
    ctx.group.add(stamp.group);
    const T = introTimes(ctx);
    const trayT = TRAY_WORDS.map((w) => T[w]);
    const talk = merge([lineTalk(ctx, 'intro', LINES_INTRO[0]), lineTalk(ctx, 'intro', LINES_INTRO[1])]);
    ST.set(ctx, { office, theatre, match, env, tray, sheet, debCard, choCard, tally, stamp, T, trayT, talk });
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const S = ST.get(ctx)!;
    const T = S.T;
    const cin = ctx.cin;
    const P = cin.portrait;
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);

    // ---- the lamp, the door, her shadow
    const lampOn = t < LAMP_CLICK ? 0 : 1 - Math.exp(-(t - LAMP_CLICK) / 0.035);
    const chain = t >= LAMP_CLICK - 0.12 ? Math.sin(clamp01((t - LAMP_CLICK + 0.12) / 0.3) * Math.PI) : 0;
    const limeOn = smooth(seg(t, T.ladies - LIME_LEAD, T.ladies - LIME_LEAD + 0.06));
    // her slide along the wall: pushed off on "Ladies", a long soft landing on "gentlemen"
    const dameX = (s: number) => lerp(DAME_FROM[P ? 'p' : 'l'], DAME_TO[P ? 'p' : 'l'], easeIO(seg(s, T.ladies - DAME_PUSH, T.gentlemen + DAME_LAND), 1.7, 2.6));
    // the MC's arm: a small draw back, the fling on "gentlemen", an overshoot and a settle; the forearm trails it
    const fling = (s: number) => move(s, T.gentlemen - FLING.lead, T.gentlemen + FLING.after, { antic: FLING.antic, anticDur: 0.16, over: FLING.over, settle: FLING.settle });
    const settle = minJerk(seg(t, T.gentlemenEnd + SETTLE[0], T.gentlemenEnd + SETTLE[1]));
    const base = (s: number) => {
      const f = fling(s);
      const p = damePose(damePose(DAME_POSES.idle, DAME_POSES.mc, f), DAME_POSES.idle, minJerk(seg(s, T.gentlemenEnd + SETTLE[0], T.gentlemenEnd + SETTLE[1])) * 0.5);
      p.arm = lerp(lerp(DAME_POSES.idle.arm, DAME_POSES.mc.arm, f), DAME_POSES.idle.arm, settle * 0.5);
      return p;
    };
    const elbowLag = follow(t, fling, { freq: 2.2, zeta: 0.4, window: 1.2, hz: 240 }) - fling(t);
    const pose = dameAct(t, { talk: S.talk, base: (s) => ({ ...base(s), elbow: elbowLag * FLING.trail }), x: dameX, amount: limeOn });
    // the limelight fades as the camera leaves the wall (her shadow stays in the room, unseen)
    const lime = limeOn * (1 - smooth(seg(t, T.the - 0.2, T.the + 0.6)));
    const shots = [T.the + SHOT_LAG, ...S.trayT.map((x) => x - 0.32)];
    S.office.set(
      {
        t,
        lamp: lampOn,
        chain,
        door: 1,
        dust: shot === 'A1' ? 0.6 : 1,
        limelight: lime,
        dame: { x: dameX(t), pose, time: t },
        flap: exitFlaps(t, shots),
        jolt: tubeThunk(t, shots) * 0.4,
      },
      sub,
    );
    // A1 is a macro of the lamp: the theatre's gilt would only streak the frame's edge
    if (S.theatre) S.theatre.root.visible = shot !== 'A1';
    S.theatre?.update({ t, curtain: 0, footlights: smooth(seg(t, FOOT_ON - 0.02, FOOT_ON + 0.08)) * (0.85 + 0.15 * smooth(seg(t, A_CUT, A_CUT + 0.05))), glow: 0.4, stageKey: 0 });

    // ---- the match (A1 only)
    const strike = t - MATCH_STRIKE;
    const out = t - (LAMP_CLICK + MATCH_OUT);
    const camPos = new THREE.Vector3();
    cin.camera.getWorldPosition(camPos);
    const mu = smooth(seg(t, MATCH_STRIKE + 0.15, LAMP_CLICK - 0.2));
    const mpos = MATCH_FROM.clone().lerp(MATCH_TO, mu).add(shake(t, 0.004, 7));
    S.match.set({
      pos: mpos,
      tilt: 0.25 - mu * 0.2,
      amt: strike < 0 ? 0 : clamp01(strike / 0.12) * (out > 0 ? Math.exp(-out / 0.06) : 1),
      flare: strike < 0 ? 0 : Math.exp(-strike / 0.09),
      t,
      camPos: P ? A1_CAM.clone().add(new THREE.Vector3(0.04, 0.03, 0.12)) : A1_CAM,
      show: shot === 'A1' && strike > -0.02 ? 1 : 0,
    });

    // ---- the stamp waits upright on the desk, the place cards
    S.stamp.set({ pos: OFFICE.slots.stampRack, yaw: 0.3, show: 1 });
    const cardIn = easeOutBack(seg(t, T.gentlemen + CARD_LAG, T.gentlemen + CARD_LAG + CARD_SLIDE), 1.4);
    const dAt = P ? DEB_CARD_AT.p : DEB_CARD_AT.l;
    // flat on the wall, swinging a little as it lands
    const swing = Math.sin(Math.max(0, t - T.gentlemen - CARD_LAG - CARD_SLIDE) * 7) * Math.exp(-Math.max(0, t - T.gentlemen - CARD_LAG - CARD_SLIDE) * 3) * 0.05 * (cardIn > 0.99 ? 1 : 0);
    const qWall = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, swing - 0.03));
    S.debCard.set({ pos: { x: dAt.x, y: lerp(dAt.y + 1.6, dAt.y, cardIn), z: dAt.z }, quat: qWall, scale: P ? DEB_CARD_SCALE.p : DEB_CARD_SCALE.l, show: shot === 'A2' && cardIn > 0 ? 1 : 0 });

    // ---- the letters: the first one to the blotter, then four into the tray
    const mouth = S.office.tubeMouth();
    // each leaves the bore rolled and springs open past the mouth (sweep 7: they came out flat, wider than the tube)
    const f0 = tubeExit(S.env, t, T.the + SHOT_LAG, mouth, flight(t, T.the + SHOT_LAG, mouth, ENV_REST, { dur: 0.45, skid: 0.06 }));
    S.env.set({ ...f0, open: 0, show: shot === 'C' || shot === 'D' || shot === 'E' ? 1 : 0 });
    S.tray.forEach((e, i) => {
      const rest = TRAY_REST[i];
      const f = tubeExit(e, t, S.trayT[i] - 0.32, mouth, flight(t, S.trayT[i] - 0.32, mouth, rest, TRAY_FLIGHT));
      e.set({ ...f, open: 0, show: f.show * (shot === 'A1' ? 0 : 1) });
    });

    // ---- the broadside: each element presses in on its word
    const pr = (t0: number) => clamp01((t - t0) / PRESS);
    const press: Record<string, number> = {
      issue: pr(T.the2 - 0.05),
      kicker: pr(T.the2 + 0.08),
      H: pr(T.hopes),
      O: pr(T.hopes + LETTER_STAGGER),
      P: pr(T.hopes + LETTER_STAGGER * 2),
      E: pr(T.hopes + LETTER_STAGGER * 3),
      S: pr(T.hopes + LETTER_STAGGER * 4),
      amp: pr(T.copes - 0.06),
      copes: pr(T.copes),
      star: pr(T.copesEnd - 0.25),
      foot: clamp01((t - T.copesEnd - FOOT_LAG) / 0.3),
    };
    // the sheet floats down onto the blotter as the camera cranes up (a leaf of paper settling, side to side)
    const land = T.the2 - SHEET_LAND;
    const fall = clamp01((land - t) / 0.9);
    const sway = Math.sin(fall * 7.0) * fall;
    S.sheet.set({
      pos: { x: SHEET_AT.x + sway * 0.05, y: SHEET_AT.y + SHEET_DROP * fall * fall, z: SHEET_AT.z - fall * 0.04 },
      yaw: SHEET_YAW + sway * 0.25,
      tiltX: Math.cos(fall * 7.0) * 0.25 * fall,
      tiltZ: sway * 0.3,
      press,
      show: shot === 'D' || shot === 'E' ? 1 : 0,
    });
    // the chorus card and the tally slide in
    const choIn = easeOutBack(seg(t, T.and - 0.05, T.and + 0.4), 1.1);
    const cAt = P ? CHO_CARD_AT.p : CHO_CARD_AT.l;
    const qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, P ? 0 : 0.12, 0, 'YXZ'));
    // (sweep 9, 9:16: both slide in from the side, on their own rows; from below they rose through the read-along's row)
    S.choCard.set({ pos: P ? { x: lerp(cAt.x - 0.25, cAt.x, choIn), y: cAt.y, z: cAt.z } : { x: lerp(cAt.x - 0.3, cAt.x, choIn), y: cAt.y, z: cAt.z }, quat: qFlat, show: shot === 'E' && choIn > 0 ? 1 : 0 });
    const tIn = easeOutBack(seg(t, T.copesEnd + TALLY_LAG, T.copesEnd + TALLY_LAG + 0.45), 1.3);
    const tAt = P ? TALLY_AT.p : TALLY_AT.l;
    S.tally.set({ pos: P ? { x: lerp(tAt.x + 0.2, tAt.x, tIn), y: tAt.y, z: tAt.z } : { x: lerp(tAt.x + 0.25, tAt.x, tIn), y: tAt.y, z: tAt.z }, yaw: P ? 0 : -0.12, received: 0, granted: 0, show: shot === 'E' ? tIn : 0 });

    // ---- camera
    const k = P ? 'p' : 'l';
    if (shot === 'A1') {
      const cam = P ? A1_CAM.clone().add(new THREE.Vector3(0.04, 0.03, 0.12)) : A1_CAM.clone();
      // the click: a small jolt of light and lens
      const kick = hit(t, LAMP_CLICK, 0.08) * 0.003;
      cam.y += kick;
      const focus = mpos.distanceTo(cam);
      const tgt = A1_TGT.clone().lerp(mpos, 0.35);
      cin.shot(cam, tgt, { fov: A1_FOV[k], aperture: A1_APERTURE, focus: lerp(focus, cam.distanceTo(A1_TGT), smooth(seg(t, LAMP_CLICK, LAMP_CLICK + 0.3))) });
      gradeOffice(cin, GRADE_A1);
      // the click floods the macro: before it the frame lives on the match alone
      cin.grade.exposure = GRADE_A1.exposure * lerp(A1_DARK, 1, lampOn);
      // the filament's first flare
      cin.grade.bloom = GRADE_A1.bloom + hit(t, LAMP_CLICK, 0.18) * 0.5;
    } else if (shot === 'A2') {
      const u = easeInOutCubic(seg(t, A_CUT, T.the));
      const cam = A2_CAM[k][0].clone().lerp(A2_CAM[k][1], u);
      // the shadow's arrival: a little push and a jolt on "gentlemen"
      cam.z -= springKick(t, T.gentlemen - 0.05, 1.6, 0.7) * 0.012;
      cin.shot(cam, A2_TGT[k], { fov: A2_FOV[k], aperture: A2_APERTURE, focus: cam.distanceTo(new THREE.Vector3(-0.2, 0.6, OFFICE.wallZ)) * 0.75 });
      gradeOffice(cin, GRADE_WIDE);
    } else if (shot === 'C') {
      const cam = C_CAM[k].clone();
      cam.x += easeInOutCubic(seg(t, T.the, T.aroundEnd + D_LAG)) * C_DRIFT;
      const thunk = tubeThunk(t, shots);
      cam.y += thunk * 0.0015;
      const envD = cam.distanceTo(ENV_REST.pos);
      const doorD = cam.distanceTo(S.office.doorCentre());
      const trayD = cam.distanceTo(OFFICE.slots.tray);
      const toDoor = smooth(seg(t, T.machine - 0.05, T.machine - 0.05 + RACK)) * (1 - smooth(seg(t, T.surely, T.surely + RACK)));
      const toTray = smooth(seg(t, T.keep - 0.45, T.keep - 0.15));
      const focus = lerp(lerp(envD, doorD, toDoor), trayD, toTray);
      cin.shot(cam, C_TGT[k], { fov: C_FOV[k], aperture: C_APERTURE, focus });
      gradeOffice(cin, GRADE_DESK);
    } else {
      const a = T.aroundEnd + D_LAG;
      const b = T.the2;
      // (the polish pass: D opens on E's overhead framing with a cut and the broadside floats down into the still
      // frame; it used to crane up off the blotter in 1.5 s, and popped 5 cm at the C → D seam)
      const u = 1;
      void a;
      void b;
      const e0 = E_CAM[k][0];
      const e1 = E_CAM[k][1];
      const pull = smooth(seg(t, T.and - 0.3, T.end));
      const eCam = e0.clone().lerp(e1, pull);
      const cam = C_CAM[k].clone().lerp(eCam, u);
      const tgt = C_TGT[k].clone().lerp(E_TGT[k].clone().addScaledVector(E_TGT_DRIFT[k], pull), u);
      cin.shot(cam, tgt, { fov: lerp(C_FOV[k], E_FOV[k], u), aperture: lerp(C_APERTURE, E_APERTURE, u), focus: cam.distanceTo(SHEET_AT) });
      gradeOffice(cin, GRADE_DESK);
    }
  },

  hud(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    drawSlate(ctx.cin, smooth(seg(t, A_CUT, A_CUT + 0.6)));
  },

  shutter: (ctx, t) => {
    const S = ST.get(ctx);
    if (!S) return 0.5;
    const s = shotAt(S.T, t);
    return s === 'D' ? 0.25 : s === 'C' ? 0.35 : 0.5;
  },

  samples: (ctx, t) => {
    const S = ST.get(ctx);
    if (!S) return 8;
    const s = shotAt(S.T, t);
    return s === 'A1' || s === 'C' ? 12 : 10;
  },

  lyrics(ctx, t): LyricLook {
    const S = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!S) return { ...VOICES };
    const s = shotAt(S.T, t);
    // D/E: the words print on the broadside too, but the read-along stays full size (phone legibility)
    // (sweep 9, 9:16: 0.86 to 0.92, on the desk's dark front: the chorus's card slides in on "And" on the row above it,
    // and sat on the line's row at 0.86 while the pull back began)
    if (s === 'E' && !P && t < S.T.and - HOPES_X_LEAD) return { ...VOICES, place: HOPES_P };
    if (s === 'E' || s === 'D') return { ...VOICES, place: P ? 0.92 : 0.9 };
    if (s === 'C') return { ...VOICES, place: P ? 0.84 : 0.9, width: P ? 0.86 : 0.94 };
    // A2: the top of the frame is the dark wall (the theatre's header sits low)
    return { ...VOICES, place: P ? 0.14 : 0.16 };
  },
};
export default section;
void LETTER;
