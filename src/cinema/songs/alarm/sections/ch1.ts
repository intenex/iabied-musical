import { armsAt, type ArmMix } from '../../../heroes/al-people.ts';
import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { REEL } from '../look.ts';
import { SHARED } from '../copy.ts';
import { clamp01, seg, smooth } from '../../../kit/anim.ts';
import { minJerk, hold, curve } from '../../../kit/motion.ts';
import { chorusTimes, type ChorusTimes } from './b-time.ts';
import { buildChorus, shootSlides, AL_HUNG, SLIDES_TALL, type Chorus } from './b-chorus.ts';
import { CROONER, BAROMETER, ARCH, ROOM, WINDOW } from './b-parlour.ts';
import { GAUGE_LAB, labSetup, labUpdate } from './b-lab.ts';
import { contactCheck, boxOf } from '../../../kit/contact.ts';

/**
 * CH1 (41.69 → 71.15; builder B): the crooner's sound short, in his parlour, amber tint. The chorus's device:
 * THE GAUGE (his barometer: red THE READING, black SAID ALOUD, the ALARM knob) and THE FIRE (a wisp at the
 * window behind him, a lick of flame at the sill). He never turns around. Shots (chosen from sub.frameT):
 *   est      41.69 → (no, no)    "I don't want to be alarmist": the parlour, medium wide, a slow push in; him
 *                                eyes closed, smiling, megaphone; the barometer at his left, the window at his back
 *   no1      44.66 → 45.85       "(no, no)": the quartet pops up behind the spindled rail in the archway
 *   knob     45.85 → 48.11       "Wouldn't want to make a scene": he reaches back for ALARM without looking and
 *                                turns it down; the black hand settles on TEENY on "scene"
 *   no2      48.11 → 49.05       "(no, no)": the quartet again, closer
 *   slides   49.05 → 57.40       the lantern: "Just a teeny chance the AI kills us, dears" (the irony slide; a
 *                                dissolving view brings in KILLS US ALL on "kills"), "Say ten percent" (the ad
 *                                slide, pushed in on "Say"), "or twenty, or between" (who says what, pushed in on
 *                                "twenty", held into "I don't want…")
 *   mcu      57.40 → 59.86       "…to be alarmist" + "(no, no)": his medium close-up, the archway soft behind
 *                                him where the quartet pops up
 *   gauge    59.86 → 63.10       "Wouldn't want to sound absurd": the barometer close; the red needle creeps on
 *                                its own to WORRYING on "absurd"; the black hand stays on TEENY
 *   whisper  63.10 → 68.00       "So I'll whisper that the house is on fire": the megaphone turned the wrong way
 *                                round on "whisper"; the camera eases back past his shoulder to the window:
 *                                smoke curls, a lick of flame at the sill on "fire"
 *   calm     68.00 → 71.15       "In the calmest little words": the tiny-type card (SHARED.calm), held to the cut;
 *                                the cue dot before the reel change
 * Words: copy.ts › B_CH1 and SHARED (estimates, calm, gauge). Hits: b-time.ts (keyed to words).
 */

// ---------------------------------------------------------------- tweakables
/** the film look (al-film FilmStock.look): amber interiors; the slides and the card a paler dye */
const TINT_SET = 0.85;
const TINT_SLIDE = 0.35;
const TINT_CARD = 0.5;
/** (sweep 10, critic round 3, the lay viewer's note) the tiny-type card "(the house is on fire)": at the card's own size the
 *  words are about 215 px wide in a 1920 frame, a joke on a monitor and a blank card for three seconds on a phone. The
 *  camera now eases in on the type from the cut to "words" + `end` s, to `to` times the size (`toP` in 9:16): one slow
 *  move, even in log-zoom and eased at both ends, so the joke starts tiny and can be read by the last word. 1 = held as
 *  before (the old 3% drift) */
const CALM_GROW = { to: 1.8, toP: 1.8, end: 0.2 };
/** where the barometer's hands rest at the top of the chorus (fractions: TEENY 0.25, WORRYING 0.5) */
const RED_START = 0.38;
const BLACK_START = 0.38;
/** the knob: he starts reaching this long before "make" and lets go this long after "scene" */
const REACH_LEAD = 0.85;
const REACH_HOLD = 0.8;
/** (r2) the hand lets go over this long (s; r1 0.35: the arm dropped away in a fling), and the paths' bow through their
 *  middles (world m): reaching in, out from the wall (never up across the dial); letting go, down and out to his side */
const REACH_RELEASE = 0.6;
const REACH_ARC = { in: new THREE.Vector3(0.04, -0.03, 0.12), out: new THREE.Vector3(0.03, -0.07, 0.05) };
/** how far his shoulders turn (rad, + toward his left) and his body leans (+ toward his left) into the reach */
const REACH_TWIST = 0.36;
const REACH_SWAY = 0.05;
/** the establishing shot's push in toward him (m) */
const EST_PUSH = 1.0;
/** the opening iris: it starts opening this long before his first word and is open this long after */
// (sweep 10, critic round 3 #7: the iris "snaps from black to full in three frames") it began before the section's first
// frame, on a curve that is fastest at its start, so only its tail was ever on screen. Now it begins about where the
// section does (his first word less IRIS_LEAD) and opens on an eased curve: the frame is clear about 0.45 s later
const IRIS_LEAD = 0.33;
const IRIS_OPEN = 0.3;
/** the iris's first size (0..1 of open): from 0 it lingered four frames as a pinhole with a cross of glare in it */
const IRIS_R0 = 0.1;
/** the soft "Hollywood" diffusion on his close-ups (al-film halation; its default is 0.6) */
const HALATION_CLOSE = 0.5;
/** (r3) his medium close-up on "alarmist" (mcu): less diffusion than the other close-ups and the knob shot's short key
 *  on his face (review-a: at 57.4–58.9 the bright window's haze washed his face out, so the mouth barely read) */
const MCU_HALATION = 0.42;
/**
 * the knob shot: the camera three-quarter from his left at eye level and a touch above (16:9 / 9:16), where it
 * aims between his face (0) and the dial (1), how far it eases toward the dial and pushes in as he turns ALARM,
 * and when that lands (s after "scene"); the lens's aperture (his face in focus, the dial still legible)
 */
/** (sweep 8) the lamp by the lens in his close shots (b-parlour `lights.obie`, candela-ish): the key's shadow under his nose
 *  met his lip and read as a toothbrush moustache */
const OBIE: Partial<Record<string, number>> = { knob: 1.5, mcu: 1.5, whisper: 1.3 };
/** (sweep 8) where he stands for the knob shot (a cut's cheat, from his CROONER mark): further along the room from the barometer
 *  and nearer the wall, so his arm reaches out to his side, seen whole. From the mark it ran straight at the wall, away
 *  from the lens, and the camera saw his upper arm end-on: a ball on his shoulder. `yaw`: he turns a little to the dial */
/** where his elbow points on the reach (world): out and low, so the forearm runs on to the wrist and the hand continues it. With the
 *  rest pose's pole (behind him) the forearm came forward at the lens, and the cuff's end showed as a white ball */
const KNOB_POLE = new THREE.Vector3(0.55, -0.75, 0.35);
const KNOB_STAND = { pos: new THREE.Vector3(0.1, 0, -1.2), yaw: 0.18 };
const KNOB_CAM = new THREE.Vector3(1.02, 1.76, -0.1);
const KNOB_CAM_P = new THREE.Vector3(1.0, 1.76, 0.75);
const KNOB_AIM = 0.42;
const KNOB_AIM_P = 0.36;
const KNOB_LEAN = 0.1;
const KNOB_PUSH = 0.12;
const KNOB_LEAN_LAND = 0.3;
const KNOB_APERTURE = 0.0025;
/** the knob shot's own key: high three-quarter on his far side (short lighting, so the face models), and its intensity */
const KNOB_KEY = new THREE.Vector3(-0.9, 2.4, 0.35); // (sweep 8) lower: from high up the nose's shadow and the lip made a dark block under his nose
const KNOB_KEY_I = 10;
/** his hand on ALARM: the fingers' and palm's directions (world) and how far in front of the knob's rim the pinch sits (m) */
const KNOB_FING = new THREE.Vector3(0.9, -0.35, -0.2);
const KNOB_PALM = new THREE.Vector3(0.1, 0.15, -1);
const KNOB_PINCH_OUT = 0.028;
/** the red needle's creep to WORRYING: starts this long before "absurd", lands this long after */
const CREEP_LEAD = 1.4;
const CREEP_LAND = 0.35;
/** the sill fire: the wisp's smoke from the top; the lick of flame on "fire" */
const WISP = 0.18;
const LICK = 0.85;
/** the megaphone: held at his chest (0 hip … 1 at his lips); raised on the first line only */
const MEGA_REST = 0.3;
/** (mv7) the megaphone's level while he reaches for ALARM: lowered to his hip, the bell forward. At MEGA_REST his
 *  shoulders' turn into the reach swung the cone across his belly, its narrow end and his hand lost in his waist in
 *  the 9:16 knob shot (record A5) */
const REACH_MEGA = 0.04;
/** "whisper" (r2): the megaphone rises to his lips over `lift` s, then turns round over `turn` s, the bell arriving on
 *  the word (r1 did both at once in 0.45 s and swapped the megaphone's two poses halfway: a white blur over his face).
 *  (mv7 w7) The turn swings it out to his right, beside his face (al-people MEGA_PATH), in 0.9 s (r2: 0.45 s at his lips,
 *  the cone across his chin). After "fire" it turns back the same way from `back` s after the word, and is lowered
 *  to his hip from `down` s after it over `drop` s, once the spin is done: r2 lowered it still turned round and
 *  turned it back at his hip, the hand flipping over on the way down */
const WHISPER = { lift: 0.4, turn: 0.9, back: 0.1, down: 0.75, drop: 0.5 };
/** (sweep 9) the whisper is an aside: as the megaphone turns round he turns his head (`turn`, rad, − = to his right)
 *  and shoulders (`twist`) toward the window, so the turned cone points across the frame and his face shows beside
 *  its bell in three-quarter. Square on, the bell at his lips covered his whole face for 4 s (critic 16 #1: "a head
 *  with an elephant's trunk"). Eased with the turn and back with the turn back (`WHISPER.turn`, `back`) */
const WHISPER_ASIDE = { turn: -0.72, twist: -0.24 };
/** (r3c) where the whisper's pan back ends on the back wall (x, m; 16:9 / 9:16): in 9:16 r3 panned to -0.3 and
 *  left him half out of the narrow frame's right edge; now he stays whole at its right third, the window's lick of
 *  flame at the left */
const WHISPER_PAN_X = { land: -0.4, port: -0.05 };
/** his head's resting nod (rad, + down): a crooner's easy, slightly lowered head (the words' own performance rides on it) */
const CROONER_NOD = 0.04;
const MEGA_UP = 0.55;
/** the quartet's spacing behind the rail (m) */
const QUARTET_SPREAD = 0.3;
/** the lantern's brightness on the screen */
const GAIN = 1.0;
/** how much of the frame's height the projected slide fills (16:9; the 9:16 frame is b-chorus.ts SLIDES_TALL) */
const SLIDE_FILL = 0.84;
/** the slide carrier's push (s) */
const PUSH = 0.32;
/** the dissolving view on "kills" (s) */
const DISSOLVE = 0.22;
/** the camera on the barometer: distance at the start and end of the creep */
const GAUGE_D0 = 0.62;
const GAUGE_D1 = 0.5;

let K: Chorus;
let T: ChorusTimes;
type ShotId = 'est' | 'no1' | 'knob' | 'no2' | 'slides' | 'mcu' | 'no3' | 'gauge' | 'whisper' | 'calm';
let SHOTS: { id: ShotId; t0: number; t1: number }[] = [];

function shotAt(ft: number) {
  for (const s of SHOTS) if (ft < s.t1) return s;
  return SHOTS[SHOTS.length - 1];
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    if (GAUGE_LAB) return labSetup(ctx);
    T = chorusTimes(ctx, 'ch1');
    K = await buildChorus(ctx, T, 'ch1');
    const end = T.wordsEnd + 0.3;
    SHOTS = [
      { id: 'est', t0: 41.0, t1: T.no1 - 0.12 },
      { id: 'no1', t0: T.no1 - 0.12, t1: T.wouldnt + 0.15 },
      { id: 'knob', t0: T.wouldnt + 0.15, t1: T.no2 - 0.15 },
      { id: 'no2', t0: T.no2 - 0.15, t1: T.just - 0.1 },
      { id: 'slides', t0: T.just - 0.1, t1: T.alarmist2 - 0.25 },
      { id: 'mcu', t0: T.alarmist2 - 0.25, t1: T.no3 - 0.12 },
      { id: 'no3', t0: T.no3 - 0.12, t1: T.wouldnt2 + 0.1 },
      { id: 'gauge', t0: T.wouldnt2 + 0.1, t1: T.so - 0.4 },
      { id: 'whisper', t0: T.so - 0.4, t1: T.in - 0.12 },
      { id: 'calm', t0: T.in - 0.12, t1: end + 5 },
    ];
    // ---- THE GAUGE: the hands at the top; ALARM turned down on "make a scene"; the red creeps on "absurd"
    const g = K.P.gauge;
    g.set('red', -1, RED_START).set('black', -1, BLACK_START);
    g.knob(T.make - 0.1, T.scene + 0.05, 'TEENY', { lag: 0.06, over: 0.04 });
    g.ease('red', T.absurd - CREEP_LEAD, T.absurd + CREEP_LAND, 'WORRYING', { over: 0.025, settle: 0.6 });
    g.tremble('red', -1, 999, 0.0035);
    // ---- THE FIRE: a wisp of smoke at the window from the top, more on "whisper"; a lick of flame on "fire"
    K.P.sill.level([
      { t: 40, v: 0 },
      { t: T.house, v: 0 },
      { t: T.fire - 0.15, v: 0.06 },
      { t: T.fire + 0.25, v: LICK, d: 0 },
      { t: T.fire + 1.6, v: LICK * 0.8 },
      { t: T.in, v: LICK * 1.1 },
    ]);
    K.P.sill.smoke([
      { t: 40, v: WISP },
      { t: T.whisper, v: WISP * 2 },
      { t: T.house, v: 0.55 },
      { t: T.fire, v: 0.9 },
      { t: T.in, v: 1 },
    ]);
    K.P.lace.level([{ t: 0, v: 0 }]);
    K.P.lace.smoke([{ t: 0, v: 0 }]);
  },

  prepare(ctx) {
    if (GAUGE_LAB) return;
    K.card.set(ctx.cin, SHARED.calm);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    if (GAUGE_LAB) return labUpdate(ctx, sub);
    const cin = ctx.cin;
    const t = sub.t;
    const shot = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color(0x050404);
    K.P.update(t);
    knobLight(false);
    K.card.mesh.visible = false;
    // ---- the crooner: arms keyed to words; the megaphone; the reach for ALARM
    const g = K.P.gauge;
    const reach = hold(t, T.make - REACH_LEAD, T.make, T.sceneEnd + REACH_HOLD - REACH_RELEASE, T.sceneEnd + REACH_HOLD);
    const grip = g.knobGrip(t);
    const ka = g.knobAngle(t);
    // the pinch sits on the knob's front rim: the fingers lie along the wall (pointing right and down), the palm
    // toward it, so the curled fingers stay in front of the case (qa-contact: ch1/crooner-hand-vs-barometer)
    const fing = KNOB_FING.clone().normalize();
    const palm = KNOB_PALM.clone().normalize();
    void ka;
    const pinchAt = grip.pos.clone().addScaledVector(grip.normal, KNOB_PINCH_OUT);
    const arc = t < T.make ? REACH_ARC.in : REACH_ARC.out;
    const ikL = reach > 0.001 ? K.crooner.wristFor('L', 'pinch', pinchAt, fing, palm).addScaledVector(arc, Math.sin(Math.PI * reach) / reach) : undefined;
    // "whisper": up to his lips first, then turned round (the bell arrives at his lips on the word); after "fire"
    // turned back the same way, then lowered (see WHISPER; megaRev runs linearly, MEGA_PATH eases each phase)
    const lift = hold(t, T.whisper - WHISPER.turn - WHISPER.lift, T.whisper - WHISPER.turn, T.fireEnd + WHISPER.down, T.fireEnd + WHISPER.down + WHISPER.drop);
    const megaRev = hold(t, T.whisper - WHISPER.turn, T.whisper, T.fireEnd + WHISPER.back, T.fireEnd + WHISPER.back + WHISPER.turn, (u) => u);
    const aside = hold(t, T.whisper - WHISPER.turn, T.whisper, T.fireEnd + WHISPER.back, T.fireEnd + WHISPER.back + WHISPER.turn);
    const mega = Math.max(MEGA_REST + (REACH_MEGA - MEGA_REST) * reach, hold(t, T.i1 - 0.4, T.i1, T.alarmist1End, T.alarmist1End + 0.5) * MEGA_UP, lift);
    K.crooner.update(t, {
      pos: shot.id === 'knob' ? KNOB_STAND.pos : CROONER,
      yaw: shot.id === 'knob' ? KNOB_STAND.yaw : 0,
      arms: K.crooner && armsFor(t),
      ik: ikL ? { L: ikL, wL: reach, fingL: fing, palmL: palm, poleL: KNOB_POLE } : undefined,
      mega,
      megaRev,
      // (r2: no metronome bob on the beat; the head performs the words itself, al-people › PERFORM)
      nod: CROONER_NOD,
      sub,
      // his shoulders turn into the reach (r2: 0.18 → REACH_TWIST) so the arm reaches forward of the shoulder, not out
      // sideways like a lever with the armhole open
      twist: reach * REACH_TWIST + aside * WHISPER_ASIDE.twist,
      turn: aside * WHISPER_ASIDE.turn,
      sway: reach * REACH_SWAY,
    });
    // his fingers pinch ALARM's rim: never through the barometer's case
    if (reach > 0.05)
      contactCheck('ch1/crooner-hand-vs-barometer', t, () => K.crooner.spheres().map((q) => ({ c: q.c, r: q.r, part: q.name })), () => [
        boxOf(g.group, { x: g.size.w * 0.5, y: g.size.h * 0.55, z: g.size.d }, 'barometer case', { x: 0, y: -g.size.h * 0.2, z: g.size.d / 2 }),
      ]);
    // ---- the quartet behind the rail in the archway
    const pop = K.quartet.popAt(t, [
      [T.no1 - 0.25, T.no1End + 0.1],
      [T.no2 - 0.25, T.no2End + 0.1],
      [T.no3 - 0.25, T.no3End + 0.1],
    ]);
    K.quartet.update(t, { pos: V(ARCH.x, ARCH.hallFloor, ROOM.wallZ - 0.42), yaw: 0, pop, spread: QUARTET_SPREAD, lookAt: V(0, 1.6, 2), sub });
    // ---- slides off unless on
    for (const s of Object.values(K.slides)) s.projected.visible = false;
    // ---- the shot
    let tint: 'amber' | 'none' = 'amber';
    let tintAmt = TINT_SET;
    switch (shot.id) {
      case 'est': {
        // the parlour, then in toward him through the first line (the iris opens on him)
        const u = minJerk(seg(t, shot.t0, shot.t1 + 0.4));
        const p = cin.portrait ? V(0.2, 1.5, 2.6 - EST_PUSH * 0.8 * u) : V(0.4, 1.5, 3.3 - EST_PUSH * u);
        const tg = (cin.portrait ? V(0.18, 1.45, -1.2) : V(-0.1, 1.4, -1.25)).lerp(V(CROONER.x, 1.5, CROONER.z), 0.5 * u);
        cin.shot(p, tg, { fov: cin.portrait ? 44 : 36, aperture: 0.012, focus: p.distanceTo(V(CROONER.x, 1.5, CROONER.z)) });
        break;
      }
      case 'no1':
      case 'no2':
      case 'no3': {
        // three angles on the archway: square on, closer from the right, low from the left
        const k = shot.id === 'no1' ? 0 : shot.id === 'no2' ? 1 : 2;
        const c = V(ARCH.x, k === 2 ? 1.5 : 1.42, ROOM.wallZ - 0.3);
        const p = [V(ARCH.x + 0.1, 1.42, ROOM.wallZ + 2.4), V(ARCH.x + 0.75, 1.35, ROOM.wallZ + 1.6), V(ARCH.x - 0.35, 1.0, ROOM.wallZ + 1.9)][k];
        if (cin.portrait) p.z += 0.5;
        const u = seg(t, shot.t0, shot.t1);
        p.x += [0.06, -0.08, 0.05][k] * u;
        cin.shot(p, c, { fov: cin.portrait ? 46 : 36, aperture: 0.01 });
        break;
      }
      case 'knob': {
        // his face three-quarter from his left (screen right), at eye level and a touch above, the barometer at his
        // shoulder and his hand on ALARM; a short key from high on his far side models the face, the back light
        // rims him; focus on his face, the dial just inside the depth of field so TEENY on "scene" reads
        const u = minJerk(seg(t, shot.t0, T.scene + KNOB_LEAN_LAND));
        const head = V(KNOB_STAND.pos.x, 1.62, KNOB_STAND.pos.z);
        const dial = BAROMETER.clone().add(V(0, 0.02, 0.08));
        const tg = head.clone().lerp(dial, (cin.portrait ? KNOB_AIM_P : KNOB_AIM) + KNOB_LEAN * u).add(V(0, -0.05, 0));
        const p = (cin.portrait ? KNOB_CAM_P : KNOB_CAM).clone().add(V(-0.05 * u, 0, -KNOB_PUSH * u));
        cin.shot(p, tg, { fov: cin.portrait ? 46 : 32, aperture: KNOB_APERTURE, focus: p.distanceTo(head) });
        knobLight(true);
        break;
      }
      case 'slides': {
        tint = 'none';
        tintAmt = TINT_SLIDE;
        const S = K.slides;
        const tAd = T.say - 0.12;
        const tEst = T.twenty - 0.1;
        // which slide is in the gate, and the carrier's push to the next
        if (t < tAd) {
          const dv = smooth(seg(t, T.kills - DISSOLVE * 0.6, T.kills + DISSOLVE * 0.4));
          S.ironyA.projected.visible = true;
          S.ironyB.projected.visible = dv > 0;
          setAdd(S.ironyA.projected, true);
          setAdd(S.ironyB.projected, true);
          S.ironyA.project({ gain: GAIN * (1 - dv), push: seg(t, tAd - PUSH, tAd), next: S.ad, flicker: 0.02 });
          S.ironyB.project({ gain: GAIN * dv, push: seg(t, tAd - PUSH, tAd), next: S.ad, flicker: 0.02 });
        } else if (t < tEst) {
          S.ad.projected.visible = true;
          setAdd(S.ad.projected, false);
          S.ad.project({ gain: GAIN, push: seg(t, tEst - PUSH, tEst), next: S.estimates, flicker: 0.02 });
        } else {
          S.estimates.projected.visible = true;
          setAdd(S.estimates.projected, false);
          S.estimates.project({ gain: GAIN, push: 0, next: null, flicker: 0.02 });
        }
        shootSlides(cin, { push: seg(t, shot.t0, shot.t1), fill: SLIDE_FILL });
        break;
      }
      case 'mcu': {
        // his medium close-up from the right, the window soft behind him
        const u = minJerk(seg(t, shot.t0, shot.t1));
        const head = V(CROONER.x, 1.6, CROONER.z);
        const p = head.clone().add(cin.portrait ? V(0.25, 0.02, 1.45 - 0.08 * u) : V(0.6, 0.02, 1.6 - 0.1 * u));
        const tg = head.clone().add(cin.portrait ? V(-0.05, -0.12, 0) : V(-0.38, -0.1, 0));
        cin.shot(p, tg, { fov: cin.portrait ? 40 : 30, aperture: 0.018, focus: p.distanceTo(head) });
        knobLight(true);
        break;
      }
      case 'gauge': {
        const u = minJerk(seg(t, shot.t0, shot.t1));
        const dial = BAROMETER.clone().add(V(0, 0.06, 0.08));
        const d = GAUGE_D0 + (GAUGE_D1 - GAUGE_D0) * u;
        const p = dial.clone().add(V(-0.06, 0.01, d * (cin.portrait ? 1.35 : 1)));
        const tg = dial.clone().add(V(0, cin.portrait ? -0.05 : -0.03, 0));
        cin.shot(p, tg, { fov: cin.portrait ? 40 : 34, aperture: 0.003 });
        break;
      }
      case 'whisper': {
        // from his medium close-up, ease back and round past his shoulder to the window behind him
        const u = curve(t, [
          { t: shot.t0, v: 0 },
          { t: T.whisper + 0.4, v: 0.04 },
          { t: T.fire - 0.35, v: 0.88 },
          { t: shot.t1, v: 1, d: 0 },
        ]);
        const head = V(CROONER.x, 1.62, CROONER.z);
        const sill = V(WINDOW.x + 0.1, WINDOW.sill + 0.28, ROOM.wallZ);
        const p0 = cin.portrait ? V(0.1, 1.6, CROONER.z + 1.3) : V(0.2, 1.6, CROONER.z + 1.4);
        const p1 = cin.portrait ? V(0.45, 1.55, CROONER.z + 2.3) : V(0.75, 1.55, CROONER.z + 2.4);
        const p = p0.clone().lerp(p1, u);
        const t0 = cin.portrait ? V(CROONER.x, 1.55, CROONER.z) : V(CROONER.x - 0.1, 1.52, CROONER.z);
        const t1 = V(cin.portrait ? WHISPER_PAN_X.port : WHISPER_PAN_X.land, 1.3, ROOM.wallZ);
        const tg = t0.clone().lerp(t1, smooth(u));
        const focus = p.distanceTo(head) + (p.distanceTo(sill) - p.distanceTo(head)) * smooth(seg(u, 0.35, 0.9));
        cin.shot(p, tg, { fov: cin.portrait ? 44 : 33, aperture: 0.014, focus });
        break;
      }
      case 'calm': {
        tint = 'amber';
        tintAmt = TINT_CARD;
        K.card.mesh.visible = true;
        const zTo = cin.portrait ? CALM_GROW.toP : CALM_GROW.to;
        K.card.shoot(cin, { zoom: zTo > 1 ? Math.exp(Math.log(zTo) * minJerk(seg(t, shot.t0, T.words + CALM_GROW.end))) : 1 + 0.03 * seg(t, shot.t0, shot.t1 - 5) });
        break;
      }
    }
    K.P.lights.obie.position.copy(cin.camera.position).add(V(0, 0.08, 0));
    K.P.lights.obie.intensity = OBIE[shot.id] ?? 0;
    K.film.look(cin, sub, {
      tint,
      tintAmt,
      cut: shot.t0,
      cueAt: T.reelChange,
      // the sound short opens with an iris on him (the period's transition back from the newsreel)
      iris: irisAt(t),
      hair: shot.id === 'gauge' ? 0.4 : 0,
      // the lantern's slides want little bloom; his close-ups the period's soft diffusion
      halation: shot.id === 'slides' ? 0.25 : shot.id === 'mcu' ? MCU_HALATION : shot.id === 'whisper' ? HALATION_CLOSE : undefined,
      // (round 7) the slides in 9:16: the lamp's hot spot down, so the tall frame keeps its pole and its hem
      hotspot: shot.id === 'slides' && cin.portrait ? (AL_HUNG ? SLIDES_TALL : SLIDES_TALL.before).hotspot : undefined,
    });
  },

  hud() {},

  lyrics(ctx, t) {
    if (GAUGE_LAB) return { ...REEL, place: 0.95 };
    // one place for the sing-along through the chorus (a line never jumps when the shot cuts under it), except
    // in the knob shot: it sits bottom left in 16:9, clear of the dial and of his hand on ALARM. The move lands on
    // the cut into the knob, under the new picture (it used to land as "Wouldn't want to make a scene" arrived, and
    // the card slid left inside the quartet's shot while "(no, no)" was sung: mv-sweep-5)
    const P = ctx.cin.portrait;
    const knob = SHOTS.find((x) => x.id === 'knob');
    if (!P && knob && t >= knob.t0 && t < knob.t1) return { ...REEL, place: 0.9, x: 0.28 };
    return { ...REEL, place: P ? 0.86 : 0.88 };
  },
};

/** the projected slides: additive while two dissolve into each other */
function setAdd(m: THREE.Mesh, add: boolean) {
  const mat = m.material as THREE.ShaderMaterial;
  const want = add ? THREE.AdditiveBlending : THREE.NormalBlending;
  if (mat.blending !== want) {
    mat.blending = want;
    mat.transparent = add;
    mat.depthWrite = !add;
    mat.needsUpdate = true;
  }
  m.renderOrder = add ? 3 : 0;
}

/** the room key's own pose (from the parlour), restored on every shot but the knob */
let roomKey: { pos: THREE.Vector3; tgt: THREE.Vector3; i: number } | null = null;
/** the knob shot's light: the key moves to a high three-quarter on his far side and softens */
function knobLight(on: boolean) {
  const key = K.P.lights.key;
  roomKey ??= { pos: key.position.clone(), tgt: key.target.position.clone(), i: key.intensity };
  if (!on) {
    key.position.copy(roomKey.pos);
    key.target.position.copy(roomKey.tgt);
    key.intensity = roomKey.i;
  } else {
    key.position.copy(KNOB_KEY);
    key.target.position.set(CROONER.x, 1.58, CROONER.z);
    key.intensity = KNOB_KEY_I;
  }
  key.target.updateMatrixWorld();
}

/** the iris opening on his first word: closed until IRIS_LEAD before it, open IRIS_OPEN after */
function irisAt(t: number) {
  const u = seg(t, T.i1 - IRIS_LEAD, T.i1 + IRIS_OPEN);
  if (u >= 1) return null;
  return { x: 0.5, y: 0.42, r: 1.25 * (IRIS_R0 + (1 - IRIS_R0) * u * u * (3 - 2 * u)), soft: 0.05 };
}

/** his arms through ch1, keyed to words */
/** (sweep 8) his arms between the lines, each change an eased move keyed on its word (r1 switched poses in one frame) */
function armsFor(t: number) {
  return armsAt(t, ARM_KEYS());
}
const ARM_KEYS = (): [number, ArmMix][] => [[0, { rest: 1 }], [T.i1, { sing: 0.8, rest: 0.2 }], [T.wouldnt, { rest: 1 }], [T.sceneEnd + 0.4, { sing: 0.7, rest: 0.3 }], [T.i2, { heart: 0.7, rest: 0.3 }], [T.so, { sing: 0.6, rest: 0.4 }]];

export default section;
