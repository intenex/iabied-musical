import { armsAt, type ArmMix } from '../../../heroes/al-people.ts';
import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { REEL } from '../look.ts';
import { SHARED, B_CH2 } from '../copy.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import { minJerk, hold, curve } from '../../../kit/motion.ts';
import { AlFire } from '../../../heroes/al-fire.ts';
import { chorusTimes, type ChorusTimes } from './b-time.ts';
import { buildChorus, shootSlides, AL_HUNG, SLIDES_TALL, type Chorus } from './b-chorus.ts';
import { CROONER, BAROMETER, ARCH, ROOM, WINDOW } from './b-parlour.ts';
import { contactCheck, boxOf } from '../../../kit/contact.ts';

/**
 * CH2 (86.87 → 116.35; builder B): the parlour again, later in the fire: the lace curtains alight behind him,
 * the wallpaper blistering round the window, smoke rolling along the ceiling, the rose tint creeping in. The
 * red needle climbs to ALARMING. No frame repeats ch1. Shots (chosen from sub.frameT):
 *   low      86.87 → (no, no)    "I don't want to be alarmist": a low angle past the barometer (foreground), him
 *                                beyond, the lace burning at his back, smoke along the ceiling
 *   no1      89.66 → 90.79       "(no, no)": the quartet seen through drifting smoke
 *   knob     90.79 → 93.21       "Wouldn't want to make a scene": high over the barometer: the black hand had
 *                                crept up in the heat; he turns ALARM and it settles back on TEENY on "scene"
 *   no2      93.21 → 94.14       "(no, no)": the quartet through thicker smoke, lower and closer
 *   silo     94.14 → 98.18       "Just a teeny chance the AI kills us, dears": the wide frontal, his calm
 *                                silhouette against the burning window; the fire flares on "kills"
 *   slides   98.18 → 103.60      the sober slides: "Say ten percent" (FOR SCALE: a rocket that carries people
 *                                blows up about 1 time in 100), pushed on to WOULD YOU BOARD ONE AT 10 IN 100? (ten
 *                                rockets, one a starburst) as "between" lands, held into "I don't want…"
 *   no3      103.60 → 105.16     "(no, no)": the quartet through the thickest smoke, from the right and low
 *   gauge    105.16 → 108.26     "Wouldn't want to sound absurd": the barometer from below, firelight in its glass;
 *                                the red needle climbs to ALARMING on "absurd"
 *   whisper  108.26 → 113.14     "So I'll whisper that the house is on fire": his close-up, the megaphone turned
 *                                round on "whisper"; the camera pulls back as the fire climbs the curtains and
 *                                catches the pelmet on "fire"
 *   calm     113.14 → 116.35     "In the calmest little words": the tiny card again, and the camera pushes into its
 *                                tiny type to find, tinier still, his apology (B_CH2.calmFoot); the cue dot before REEL 3
 * Words: copy.ts › B_CH2 and SHARED (estimates.scale/board, calm). Hits: b-time.ts (keyed to words).
 */

// ---------------------------------------------------------------- tweakables
/** the dye bath: amber, crossing to rose as the fire grows (tintMix from → to over the chorus) */
const ROSE_FROM = 0.25;
const ROSE_TO = 0.75;
const TINT_SLIDE = 0.35;
/** the hands at the top of ch2: the red where ch1 left it (WORRYING), the black crept up in the heat */
const RED_START = 0.5;
const BLACK_CREPT = 0.42;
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
/**
 * the knob shot (r2): r1 looked down from high over the barometer, and his reaching arm crossed just under the lens as
 * a dark, defocused blob. Now the camera stands three-quarter from his left, a little LOWER than ch1's (eye level),
 * the burning window behind him: his face, his hand on ALARM and the crept-up black hand in one frame. Its position
 * (16:9 / 9:16), the aim between his face (0) and the dial (1), the ease toward the dial and the push as he turns
 * it, when that lands (s after "scene"), the aperture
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
const KNOB_CAM = new THREE.Vector3(1.12, 1.6, -0.08);
const KNOB_CAM_P = new THREE.Vector3(1.05, 1.62, 0.8);
const KNOB_AIM = 0.45;
const KNOB_AIM_P = 0.38;
const KNOB_LEAN = 0.08;
const KNOB_PUSH = 0.1;
const KNOB_LEAN_LAND = 0.3;
const KNOB_APERTURE = 0.0025;
/** his hand on ALARM (as ch1, tuned against the contact probe): the fingers' and palm's directions (world) and how far
 *  in front of the knob's rim the pinch sits (m). r1's fingers pointed into the wall */
const KNOB_FING = new THREE.Vector3(0.9, -0.35, -0.2);
const KNOB_PALM = new THREE.Vector3(0.1, 0.15, -1);
const KNOB_PINCH_OUT = 0.028;
/** the red needle's climb to ALARMING (s before / after "absurd") */
const CLIMB_LEAD = 1.0;
const CLIMB_LAND = 0.3;
/** the lace fire: level and front (0..1 up the curtains) at the top, at the flare on "kills", at "fire" */
const LACE_LEVEL = [0.45, 0.8, 1.15];
const LACE_FRONT = [0.42, 0.6, 0.78];
/** the megaphone: at his chest (0 hip … 1 lips) */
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
/** his head's resting nod (rad, + down): a crooner's easy, slightly lowered head (the words' own performance rides on it) */
const CROONER_NOD = 0.04;
/** the haze in front of the archway at each (no, no) */
const HAZE = [0.8, 0.9, 1.0];
/** the haze's grey: lit smoke reads light against the dark hall */
const HAZE_GREY = '#A29E96';
/** the quartet's spacing; the lantern's gain; the slide fill (16:9; the 9:16 frame is b-chorus.ts SLIDES_TALL) and carrier push (s) */
const QUARTET_SPREAD = 0.3;
const GAIN = 1.0;
const SLIDE_FILL = 0.84;
const PUSH = 0.32;
/** the opening iris: it starts opening this long before his first word and is open this long after */
// (sweep 10, critic round 3 #7: the iris "snaps from black to full in three frames") it began before the section's first
// frame, on a curve that is fastest at its start, so only its tail was ever on screen. Now it begins about where the
// section does (his first word less IRIS_LEAD) and opens on an eased curve: the frame is clear about 0.45 s later
const IRIS_LEAD = 0.33;
const IRIS_OPEN = 0.3;
/** the iris's first size (0..1 of open): from 0 it lingered four frames as a pinhole with a cross of glare in it */
const IRIS_R0 = 0.1;
/** the soft "Hollywood" diffusion on his close-up (al-film halation; its default is 0.6) */
const HALATION_CLOSE = 0.5;
/** the tiny card's push into its tiny type: zoom at the end (the apology fills the frame's middle). (r3) The push runs
 *  from the cut to "words" + CALM_PUSH_END, even in log-zoom and eased at both ends, so ×7.5 reads as one steady move
 *  (r2 accelerated into it over 1.7 s from "calmest": 39 px a frame, 55 in 9:16); in 9:16 it stops where "(the house
 *  is on fire)" still fits the narrow frame (r2's 5.2 cut it off at both sides) */
const CALM_ZOOM = 7.5;
const CALM_ZOOM_PORTRAIT = 3.4;
const CALM_PUSH_END = 0.35;

let K: Chorus;
let T: ChorusTimes;
let haze: AlFire;
type ShotId = 'low' | 'no1' | 'knob' | 'no2' | 'silo' | 'slides' | 'no3' | 'gauge' | 'whisper' | 'calm';
let SHOTS: { id: ShotId; t0: number; t1: number }[] = [];
const shotAt = (ft: number) => SHOTS.find((s) => ft < s.t1) ?? SHOTS[SHOTS.length - 1];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = chorusTimes(ctx, 'ch2');
    K = await buildChorus(ctx, T, 'ch2');
    const tRocket = T.say - 0.12;
    const tBoard = T.between + 0.15;
    SHOTS = [
      { id: 'low', t0: 86.0, t1: T.no1 - 0.12 },
      { id: 'no1', t0: T.no1 - 0.12, t1: T.wouldnt + 0.15 },
      { id: 'knob', t0: T.wouldnt + 0.15, t1: T.no2 - 0.15 },
      { id: 'no2', t0: T.no2 - 0.15, t1: T.just - 0.1 },
      { id: 'silo', t0: T.just - 0.1, t1: tRocket },
      { id: 'slides', t0: tRocket, t1: T.alarmist2End + 0.02 },
      { id: 'no3', t0: T.alarmist2End + 0.02, t1: T.wouldnt2 + 0.1 },
      { id: 'gauge', t0: T.wouldnt2 + 0.1, t1: T.so - 0.4 },
      { id: 'whisper', t0: T.so - 0.4, t1: T.in - 0.12 },
      { id: 'calm', t0: T.in - 0.12, t1: T.reelChange + 5 },
    ];
    void tBoard;
    // ---- THE GAUGE: red at WORRYING (ch1), the black crept up in the heat; ALARM down to TEENY; red to ALARMING
    const g = K.P.gauge;
    g.set('red', -1, RED_START).set('black', -1, BLACK_CREPT);
    g.knob(T.make - 0.1, T.scene + 0.05, 'TEENY', { lag: 0.06, over: 0.04 });
    g.ease('red', T.absurd - CLIMB_LEAD, T.absurd + CLIMB_LAND, 'ALARMING', { over: 0.03, settle: 0.5 });
    g.tremble('red', -1, 999, 0.006);
    // ---- THE FIRE: the lace alight and climbing; a flare on "kills"; the pelmet on "fire"
    K.P.lace.level([
      { t: 86, v: LACE_LEVEL[0] },
      { t: T.kills - 0.1, v: LACE_LEVEL[0] * 1.15 },
      { t: T.kills + 0.15, v: LACE_LEVEL[1], d: 0 },
      { t: T.kills + 1.4, v: LACE_LEVEL[1] * 0.85 },
      { t: T.fire - 0.1, v: LACE_LEVEL[1] },
      { t: T.fire + 0.25, v: LACE_LEVEL[2], d: 0 },
      { t: T.wordsEnd + 1, v: LACE_LEVEL[2] },
    ]);
    K.P.lace.front([
      { t: 86, v: LACE_FRONT[0] },
      { t: T.kills + 0.3, v: LACE_FRONT[1] },
      { t: T.fire + 0.4, v: LACE_FRONT[2] },
      { t: T.wordsEnd + 1, v: 1 },
    ]);
    K.P.lace.smoke([{ t: 86, v: 0.75 }, { t: T.fire, v: 1 }]);
    K.P.sill.level([{ t: 86, v: 0.55 }, { t: T.fire, v: 0.75 }]);
    K.P.sill.smoke([{ t: 86, v: 0.5 }]);
    // ---- the haze drifting in front of the archway (the quartet sings through it)
    haze = AlFire.create(ctx.cin, { mode: 'film', region: { kind: 'box', w: 1.5, d: 0.5, h: 0.5 }, ceiling: 0.35, light: false, puffs: 60, embers: 0, seed: 31, smokeColor: HAZE_GREY });
    haze.group.position.set(ARCH.x + 0.1, 1.05, ROOM.wallZ + 0.45);
    haze.level([{ t: 0, v: 0 }]);
    haze.smoke([{ t: 86, v: HAZE[0] }, { t: T.no2, v: HAZE[1] }, { t: T.no3, v: HAZE[2] }]);
    ctx.group.add(haze.group);
  },

  prepare(ctx) {
    K.card.set(ctx.cin, SHARED.calm, B_CH2.calmFoot);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const cin = ctx.cin;
    const t = sub.t;
    const shot = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color(0x050404);
    K.P.update(t);
    haze.update(t);
    K.card.mesh.visible = false;
    // ---- the room's light: the arc key a little lower as the fire takes over; the fire rims him
    const glow = K.P.lace.glowAt(t);
    const L = K.P.lights;
    // in the silhouette the room's own lights fall away: the fire behind him is the light
    const silo = shot.id === 'silo';
    L.key.intensity = silo ? 6 : 55;
    L.fill.intensity = silo ? 0.12 : 0.55;
    L.back.intensity = silo ? 4 : 14 + 12 * glow;
    // ---- the crooner: the same calm performance (he never turns round)
    const g = K.P.gauge;
    const reach = hold(t, T.make - REACH_LEAD, T.make, T.sceneEnd + REACH_HOLD - REACH_RELEASE, T.sceneEnd + REACH_HOLD);
    const grip = g.knobGrip(t);
    // the pinch on the knob's front rim, the fingers along the wall (as ch1; qa-contact: ch2/crooner-hand-vs-barometer)
    const fing = KNOB_FING.clone().normalize();
    const palm = KNOB_PALM.clone().normalize();
    const pinchAt = grip.pos.clone().addScaledVector(grip.normal, KNOB_PINCH_OUT);
    const arc = t < T.make ? REACH_ARC.in : REACH_ARC.out;
    const ikL = reach > 0.001 ? K.crooner.wristFor('L', 'pinch', pinchAt, fing, palm).addScaledVector(arc, Math.sin(Math.PI * reach) / reach) : undefined;
    // "whisper": up to his lips first, then turned round (the bell arrives at his lips on the word); after "fire"
    // turned back the same way, then lowered (see WHISPER; megaRev runs linearly, MEGA_PATH eases each phase)
    const lift = hold(t, T.whisper - WHISPER.turn - WHISPER.lift, T.whisper - WHISPER.turn, T.fireEnd + WHISPER.down, T.fireEnd + WHISPER.down + WHISPER.drop);
    const megaRev = hold(t, T.whisper - WHISPER.turn, T.whisper, T.fireEnd + WHISPER.back, T.fireEnd + WHISPER.back + WHISPER.turn, (u) => u);
    const aside = hold(t, T.whisper - WHISPER.turn, T.whisper, T.fireEnd + WHISPER.back, T.fireEnd + WHISPER.back + WHISPER.turn);
    const mega = Math.max(MEGA_REST + (REACH_MEGA - MEGA_REST) * reach, lift, hold(t, T.just - 0.4, T.just, T.dearsEnd, T.dearsEnd + 0.4) * 0.6);
    K.crooner.update(t, {
      pos: shot.id === 'knob' ? KNOB_STAND.pos : CROONER,
      yaw: shot.id === 'knob' ? KNOB_STAND.yaw : 0,
      arms: armsFor(t),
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
    if (reach > 0.05)
      contactCheck('ch2/crooner-hand-vs-barometer', t, () => K.crooner.spheres().map((q) => ({ c: q.c, r: q.r, part: q.name })), () => [
        boxOf(g.group, { x: g.size.w * 0.5, y: g.size.h * 0.55, z: g.size.d }, 'barometer case', { x: 0, y: -g.size.h * 0.2, z: g.size.d / 2 }),
      ]);
    const pop = K.quartet.popAt(t, [
      [T.no1 - 0.25, T.no1End + 0.1],
      [T.no2 - 0.25, T.no2End + 0.1],
      [T.no3 - 0.25, T.no3End + 0.1],
    ]);
    K.quartet.update(t, { pos: V(ARCH.x, ARCH.hallFloor, ROOM.wallZ - 0.42), yaw: 0, pop, spread: QUARTET_SPREAD, lookAt: V(0, 1.6, 2), sub });
    for (const s of Object.values(K.slides)) s.projected.visible = false;
    // ---- the shot
    const rose = ROSE_FROM + (ROSE_TO - ROSE_FROM) * smooth(seg(t, 86.9, T.wordsEnd));
    let tintAmt = 0.85;
    let tintTo: 'rose' | undefined = 'rose';
    let tintMix = rose;
    let halation: number | undefined = shot.id === 'whisper' ? HALATION_CLOSE : undefined;
    switch (shot.id) {
      case 'low': {
        // low and to the right, past the barometer (near, frame right) up at him; the burning lace at his back
        const u = minJerk(seg(t, shot.t0, shot.t1));
        const p = cin.portrait ? V(0.95, 0.8, 0.55 - 0.1 * u) : V(1.3, 0.75, 0.45 - 0.12 * u);
        const tg = cin.portrait ? V(0.05, 1.55, -1.45) : V(-0.15, 1.55, -1.5);
        cin.shot(p, tg, { fov: cin.portrait ? 52 : 42, aperture: 0.01, focus: p.distanceTo(V(CROONER.x, 1.5, CROONER.z)) });
        break;
      }
      case 'no1':
      case 'no2':
      case 'no3': {
        const k = shot.id === 'no1' ? 0 : shot.id === 'no2' ? 1 : 2;
        const c = V(ARCH.x, 1.45, ROOM.wallZ - 0.3);
        const p = [V(ARCH.x + 0.55, 1.55, ROOM.wallZ + 2.2), V(ARCH.x - 0.1, 1.2, ROOM.wallZ + 1.45), V(ARCH.x + 0.9, 1.1, ROOM.wallZ + 1.9)][k];
        if (cin.portrait) p.z += 0.5;
        p.x += [-0.06, 0.05, -0.05][k] * seg(t, shot.t0, shot.t1);
        cin.shot(p, c, { fov: cin.portrait ? 46 : 36, aperture: 0.01 });
        break;
      }
      case 'knob': {
        // three-quarter from his left at eye level, the burning window behind him: his face, his hand on ALARM and the
        // black hand that crept up in the heat, turned back down to TEENY on "scene" (see KNOB_CAM)
        const u = minJerk(seg(t, shot.t0, T.scene + KNOB_LEAN_LAND));
        const head = V(KNOB_STAND.pos.x, 1.62, KNOB_STAND.pos.z);
        const dial = BAROMETER.clone().add(V(0, 0.02, 0.08));
        const tg = head.clone().lerp(dial, (cin.portrait ? KNOB_AIM_P : KNOB_AIM) + KNOB_LEAN * u).add(V(0, -0.05, 0));
        const p = (cin.portrait ? KNOB_CAM_P : KNOB_CAM).clone().add(V(-0.05 * u, 0, -KNOB_PUSH * u));
        cin.shot(p, tg, { fov: cin.portrait ? 46 : 34, aperture: KNOB_APERTURE, focus: p.distanceTo(head) });
        break;
      }
      case 'silo': {
        // wide and low, square on: his calm silhouette against the burning window
        const u = minJerk(seg(t, shot.t0, shot.t1));
        const p = cin.portrait ? V(CROONER.x - 0.15, 1.15, 1.9 - 0.25 * u) : V(CROONER.x - 0.3, 1.1, 2.3 - 0.3 * u);
        const tg = V(WINDOW.x * 0.45 + CROONER.x * 0.55, 1.62, ROOM.wallZ);
        cin.shot(p, tg, { fov: cin.portrait ? 50 : 40, aperture: 0.012, focus: p.distanceTo(V(CROONER.x, 1.5, CROONER.z)) });
        break;
      }
      case 'slides': {
        tintTo = undefined;
        tintAmt = TINT_SLIDE;
        tintMix = 0;
        halation = 0.25;
        const S = K.slides;
        const tBoard = T.between + 0.15;
        if (t < tBoard) {
          S.rocket.projected.visible = true;
          S.rocket.project({ gain: GAIN, push: seg(t, tBoard - PUSH, tBoard), next: S.board, flicker: 0.025 });
        } else {
          S.board.projected.visible = true;
          S.board.project({ gain: GAIN, push: 0, next: null, flicker: 0.025 });
        }
        shootSlides(cin, { push: seg(t, shot.t0, shot.t1), fill: SLIDE_FILL });
        break;
      }
      case 'gauge': {
        // from below and to the left: firelight in the glass; a slow push as the red climbs
        const u = minJerk(seg(t, shot.t0, shot.t1));
        const dial = BAROMETER.clone().add(V(0, 0.06, 0.08));
        const d = 0.62 - 0.14 * u;
        const p = dial.clone().add(cin.portrait ? V(0.1, -0.16, d * 1.3) : V(0.2, -0.14, d));
        cin.shot(p, dial.clone().add(V(0.0, -0.02, 0)), { fov: cin.portrait ? 42 : 34, aperture: 0.003 });
        break;
      }
      case 'whisper': {
        // his close-up, the fire behind; on "house" the camera pulls back and up as it climbs the curtains
        const u = curve(t, [
          { t: shot.t0, v: 0 },
          { t: T.house - 0.2, v: 0.04 },
          { t: T.fire + 0.6, v: 1, d: 0 },
        ]);
        const head = V(CROONER.x, 1.6, CROONER.z);
        const p0 = head.clone().add(cin.portrait ? V(-0.1, 0.0, 1.1) : V(-0.2, 0.0, 1.15));
        const p1 = cin.portrait ? V(CROONER.x - 0.3, 1.75, 2.2) : V(CROONER.x - 0.45, 1.8, 2.5);
        const p = p0.clone().lerp(p1, u);
        const tg = head.clone().add(V(-0.1, -0.05, 0)).lerp(V(WINDOW.x * 0.5 + CROONER.x * 0.5, 1.75, ROOM.wallZ), smooth(u));
        cin.shot(p, tg, { fov: cin.portrait ? 44 : 34, aperture: 0.014, focus: p.distanceTo(head) });
        break;
      }
      case 'calm': {
        tintAmt = 0.5;
        tintMix = rose;
        K.card.mesh.visible = true;
        // push into the tiny type until the apology under it fills the middle of the frame
        const zEnd = cin.portrait ? CALM_ZOOM_PORTRAIT : CALM_ZOOM;
        const z = Math.exp(Math.log(zEnd) * minJerk(seg(t, shot.t0, T.words + CALM_PUSH_END)));
        K.card.shoot(cin, { zoom: z, cx: 0.5, cy: 0.5 + (cin.portrait ? 0.02 : 0.036) * smooth(seg(z, 1.5, zEnd)) });
        break;
      }
    }
    K.P.lights.obie.position.copy(cin.camera.position).add(V(0, 0.08, 0));
    K.P.lights.obie.intensity = OBIE[shot.id] ?? 0;
    K.film.look(cin, sub, {
      tint: 'amber',
      tintAmt,
      tintTo,
      tintMix,
      cut: shot.t0,
      cueAt: T.reelChange,
      // the sound short opens with an iris on him (the period's transition back from the newsreel)
      iris: irisAt(t),
      halation,
      // (round 7) the slides in 9:16: the lamp's hot spot down, so the tall frame keeps its pole and its hem
      hotspot: shot.id === 'slides' && cin.portrait ? (AL_HUNG ? SLIDES_TALL : SLIDES_TALL.before).hotspot : undefined,
    });
  },

  hud() {},

  lyrics(ctx) {
    // one place for the sing-along through the chorus, so a line never jumps when the shot cuts under it (the
    // high knob shot keeps the dial in the upper frame, clear of it)
    return { ...REEL, place: ctx.cin.portrait ? 0.86 : 0.88 };
  },
};

/** the iris opening on his first word: closed until IRIS_LEAD before it, open IRIS_OPEN after */
function irisAt(t: number) {
  const u = seg(t, T.i1 - IRIS_LEAD, T.i1 + IRIS_OPEN);
  if (u >= 1) return null;
  return { x: 0.5, y: 0.42, r: 1.25 * (IRIS_R0 + (1 - IRIS_R0) * u * u * (3 - 2 * u)), soft: 0.05 };
}

/** his arms through ch2, keyed to words */
/** (sweep 8) his arms between the lines, each change an eased move keyed on its word (r1 switched poses in one frame) */
function armsFor(t: number) {
  return armsAt(t, ARM_KEYS());
}
const ARM_KEYS = (): [number, ArmMix][] => [[0, { rest: 1 }], [T.i1, { sing: 0.8, rest: 0.2 }], [T.wouldnt, { rest: 1 }], [T.sceneEnd + 0.4, { sing: 0.6, heart: 0.2, rest: 0.2 }], [T.say, { heart: 0.6, rest: 0.4 }], [T.so, { sing: 0.6, rest: 0.4 }]];

export default section;
