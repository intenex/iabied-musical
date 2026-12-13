import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, clamp01, easeOutBack } from '../../../kit/anim.ts';
import { kickDip, kickEnv } from './kick.ts';
import { VOICES, VOICES_ON_PAPER } from '../look.ts';
import { SHARED, V1 } from '../copy.ts';
import { HcOffice, OFFICE, gradeOffice, drawSlate, tubeFlap, tubeThunk } from '../../../heroes/hc-office.ts';
import { PropositionCard, Envelope, Tally, flight, letterReady, printedAt, tallyRoll } from '../../../heroes/hc-letter.ts';
import { HcStamp, InkPrint, slam, inkMotion, STAMP } from '../../../heroes/hc-stamp.ts';
import { Theatre, THEATRE, curtainCurve } from '../../../heroes/hc-theatre.ts';
import { Broadside, CastCard } from './intro-title.ts';
import { Team, Carriage, Harness, MotorCar, Signpost, paintStreet, streetCloth, STREET, MINI } from './v1-stage.ts';
import { drawPowerStation, GluePot, TimelineCard } from './v1-props.ts';
import { v1Times, type V1Times } from './v1-time.ts';
import { INTRO_REST, INTRO_E_END } from './intro.ts';
import { VERDICT_FIELD, smallVignette } from './v2-letter.ts';
import { slamShutter } from './slam-shutter.ts';
import { easeIO } from '../../../kit/motion.ts';

/**
 * VERSE 1 · v1's first word − 0.12 (≈16.74) → v2's downbeat (≈30.9) · Proposition No. 1:
 * IT WILL NEED US (builder A). Storyboard: docs/storyboard-07.md (VERSE 1). Book: Ch. 5,
 * IT WON'T NEED US (it needs humans to run the power plants: true for now, but it "will prefer a
 * world in which machines run the power plants") and WE WON'T BE USEFUL TO IT (we fed horses until
 * motorcars replaced carriages; "when we developed technological substitutes for horses, we
 * stopped keeping horses"); the glue factory (the trade section).
 *
 * Shots (chosen by frame time):
 *   A  start → "It'll"    letter No. 1 thunks out of the tube onto the pile; the card slides out:
 *                         PROPOSITION No. 1 · IT WILL NEED US with an engraved power-house. The chorus's line
 *                         PRINTS on the card word by word as it's sung; on "power plants" a pencilled
 *                         footnote: (true, for now)        "Oh, surely it will need us, for we run the power plants!"
 *   B  "It'll" → B_END    the Theatre of Proofs: the curtain rises on a cobbled street at dusk; two draft
 *                         horses pull the carriage on; on "Not a chance" they toss their heads. On "motorcar"
 *                         the Model T putters on (wheels turning, exhaust puffing) and parks; on "horse" the
 *                         team is unhitched (the carriage's shafts drop) and plods off under PASTURE →
 *                         "It'll need you like the carriage needed horses! Not a chance!"
 *                         "When the motorcar arrived, the horse was sent to pasture, …"
 *   C  B_END → "And"      on "glue": a slow push-in on a stoneware pot labelled GLUE    "… or the glue"
 *   D  "And" → end        back on the blotter: the timeline card slides in, NEEDED → SUBSTITUTE FOUND → NOT
 *                         NEEDED; on "robots" its heading and pictures flip (HORSES → PEOPLE, the motorcar →
 *                         its robots in Cherenkov blue, pasture → not kept). On "keeping" the stamp drops
 *                         onto card No. 1: SEE: HORSES; the tally rolls to 1
 *                         "And once it's built its robots, it needn't bother keeping you!"
 * Words: copy.ts V1 (+ SHARED). Word times: v1-time.ts. Miniatures: v1-stage.ts. Props: v1-props.ts.
 * Edit map: ../EDIT.md (INTRO + V1).
 */

// ---------------------------------------------------------------- tweakables
/** A: letter No. 1 leaves the tube this long before "Oh"; its card slides out after it lands */
const SHOT_LEAD = 0.3;
const SLIDE_DELAY = 0.08;
const SLIDE_DUR = 0.45;
/** A: where the envelope lands and the card comes to rest (landscape / portrait), on top of the intro's pile. Sweep 7
 *  (defect 37): z 0.10 / 0.085 (were 0.0 / 0.04, then 0.035 / 0.06): the 0.16 m deep letter's back edge must clear the
 *  tray's front wall (world z ~ -0.03 under it) where it LANDS, the skid's start ~2.9 cm further back up its track (16:9
 *  16.933 at 0.035: its back strip and seal showed inside the tray behind the wall) */
const ENV1_REST = { l: { pos: new THREE.Vector3(0.45, 0.0068, 0.1), yaw: -0.14 }, p: { pos: new THREE.Vector3(0.38, 0.0068, 0.085), yaw: -0.1 } };
/** (sweep 9, 9:16: x 0.36 to 0.395, and A's push with it: the card landed over the end of the broadside's footnote, the
 *  definition of "cope", while it was still being read) */
const CARD_AT = { l: new THREE.Vector3(0.42, 0.0098, 0.155), p: new THREE.Vector3(0.395, 0.0098, 0.2) };
const CARD_YAW = { l: 0.06, p: 0.03 };
/** A: each word presses into the card over PRESS s from its sung onset; the pencil note writes on over NOTE_DUR from "power" */
const PRESS = 0.12;
const NOTE_DUR = 0.6;
/** A: camera: from the intro's last frame (`INTRO_E_END`, so the cut doesn't jump), pushing in on the card
 *  (landscape / portrait) */
const A_CAM = { l: [INTRO_E_END.l.cam, new THREE.Vector3(0.425, 0.3, 0.36)], p: [INTRO_E_END.p.cam, new THREE.Vector3(0.395, 0.4, 0.42)] };
const A_TGT = { l: [INTRO_E_END.l.tgt, new THREE.Vector3(0.42, 0.0, 0.15)], p: [INTRO_E_END.p.tgt, new THREE.Vector3(0.395, 0.0, 0.2)] };
const A_FOV = { l: [INTRO_E_END.l.fov, 38], p: [INTRO_E_END.p.fov, 54] };
/** A: the push lands this long before "It'll" */
const A_PUSH_END = 0.35;
/** B (9:16): each pan between the held framings takes this long (s) */
const PAN_P = 1.4;
/** B (9:16): the pan to the pasture sign starts PAN_LEAD before "horse" and lands PAN_TAIL before the cut to the glue */
const PAN_LEAD = 0.4;
const PAN_TAIL = 0.08;
/** B (9:16), round 4: the motorcar arrives IN the frame. The second framing used to aim between the car and the team, and
 *  the pan to the pasture began before it landed: on a phone the car was a wheel and a strip of bonnet at the left edge
 *  behind the carriage. Now the camera turns left to meet the car (`at`: the stage x it lands on: the car whole, the
 *  carriage, the horse's quarters), starting `lead` s before "motorcar" and taking `dur` s, then follows the horse right
 *  to the sign (`pasture`: the stage x it ends on, `back`: starts this long before "horse"). Both pans sine-eased, peaks
 *  under 25 px a frame. `?carpan=0` shows the old pans */
const CAR_PAN_P = { at: -0.14, lead: 0.88, dur: 1.47, pasture: 0.15, back: 0.7 };
const CAR_PAN_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('carpan') !== '0';
const A_APERTURE = 0.0018;
/** B: the curtain rises this long before "It'll"; the theatre's front shot (fill of the frame) and its slow push */
const CURTAIN_LEAD = 0.25;
const B_FILL = { l: 0.98, p: 1.75 };
/** B (portrait): the camera pans across the stage with the action (stage x it aims at, follow amount) */
const B_FOLLOW_P = 0.85;
const B_PUSH = 0.06;
const B_APERTURE = 0.0025;
/** B: the theatre's hidden stage key (B's hero; 1 = full) */
const STAGE_KEY = 0.55;
/** B: the candle footlights (B's hero; 1 = full): lower, so the horses' blond manes and feathering keep their texture */
const FOOTLIGHTS = 0.6;
/** B, C (round 8, the critic's AAA 2: the gas lamps lit nothing and team, carriage and car shared one even front
 *  light): a low warm spot from the footlights' trough, aimed up and back, so the horses, the carriage and the car
 *  throw soft shadows up the painted street as footlights do on a toy stage's backcloth (theatre-local m: from,
 *  aim, power, cone, softness). `?footshadow=0` shows the before */
const FOOT_SHADOW = { from: [0.04, 0.012, 0.06], aim: [0.0, 0.16, -0.32], power: 0.12, angle: 0.62, penumbra: 0.9, color: '#ffc27a' } as const;
const FOOT_SHADOW_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('footshadow') !== '0';
let FOOT_SPOT: THREE.SpotLight | null = null;
/** B: the stage shot's grade (calmer bloom: the candles bloom, the horses don't) */
const GRADE_STAGE = { exposure: 0.9, bloom: 0.2, halation: 0.16 };
/** B: the team walks on from offstage left (stage x) and stops on "horses"; stage z of the road */
const TEAM_FROM = -0.52;
const TEAM_STOP = 0.14;
const ROAD_Z = 0.006;
/** B, C: the wing flats slid out for the street (the team is wider than the gap between two flats) */
const WINGS_OUT: [number, number][] = [
  [-1, 1],
  [-1, 2],
  [1, 1],
];
/** B: the carriage's splinter bar this far behind the tails' tips (stage m; the traces span it) */
const HITCH_GAP = 0.01;
/** B: walking speed (clip seconds per stage metre; the walk cycle's stride at miniature scale) */
const WALK_RATE = 9.5;
/** B: the team walks on at a steady pace and halts over its last TEAM_HALT s (round 3, the critic's row 6: a quadratic
 *  ease-out over the whole walk on left it creeping for most of a second, legs still stepping, as if on the spot) */
const TEAM_HALT = 0.45;
/** the walk on's fraction at u (0..1): a steady pace, then a linear slow-down over the last `h` of it */
function arrive(u: number, h: number) {
  const hh = Math.min(0.9, Math.max(0.01, h));
  const v = 1 / (1 - hh / 2);
  const u0 = 1 - hh;
  if (u <= u0) return v * u;
  const s = Math.min(1, (u - u0) / hh);
  return v * u0 + v * (hh / 2) * (1 - (1 - s) * (1 - s));
}
/** B: the head toss on "Not a chance" (seconds either side) */
const TOSS_DUR = 0.55;
/** B: the motorcar putters on from offstage left on "motorcar" and parks here (stage x), taking CAR_DUR s */
const CAR_FROM = -0.6;
const CAR_PARK = -0.2;
const CAR_DUR = 1.0;
const CAR_Z = -0.11;
/** B: on "horse" the team is unhitched and walks off right; the shafts drop over DROP_DUR */
const TEAM_EXIT = 0.62;
const DROP_DUR = 0.35;
/** B: the traces come off and loop up on the hips over this long from "horse" (s) */
const UNHITCH_DUR = 0.3;
/** B: the signpost springs up on "pasture" (stage x, z) */
const SIGN_AT = new THREE.Vector3(0.21, 0, -0.07);
/** B → C: the cut to the glue pot lands this long before "or" */
const C_LEAD = 0.12;
/** C: the glue pot's push-in starts this fraction of the way back from C_CAM's end */
const C_PUSH = 0.35;
/** C: the pot (world), camera start → end (a slow push), lens */
const GLUE_AT = OFFICE.slots.glue.clone();
const C_CAM = { l: [new THREE.Vector3(0.14, 0.075, 0.46), new THREE.Vector3(0.08, 0.06, 0.34)], p: [new THREE.Vector3(0.1, 0.09, 0.5), new THREE.Vector3(0.05, 0.07, 0.37)] };
const C_TGT = new THREE.Vector3(-0.05, 0.03, 0.2);
/** C: the way the pot's one label faces (radians from +z toward +x): at the lens of C_CAM, per aspect (round 8) */
const GLUE_FACE = { l: 0.72, p: 0.52 };
const C_FOV = { l: 30, p: 46 };
const C_APERTURE = 0.004;
/** D1: the timeline card slides in from the right on "And" and rests here (landscape / portrait: in 9:16 it's
 *  the vertical layout, its foot clear of the paper so the read-along sits on the dark desk below it) */
/* (9:16, round 9, the critic's defect 2: at (0.12, 0.1) the card lay on the broadside, which runs 9 cm on below the card's
   foot: verse 1's punchline, "And once it's built its robots, / it needn't bother keeping you!", sat white on cream, the
   weakest row to read on a phone, 27.2-29.7. The card now lies `TL_LEFT_P` to the left of the broadside and a little
   nearer, on the dark desk in front of the toy theatre's corner, clear of its base: the row has the dark under it, as
   16:9's has the blotter, and the broadside's edge shows only at the frame's right margin. `?cardleft=0` shows the before) */
const TL_LEFT_P = new THREE.Vector3(0.047, 0.0088, 0.13);
const TL_LEFT_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('cardleft') !== '0';
const TL_AT = { l: new THREE.Vector3(0.19, 0.0088, 0.17), p: TL_LEFT_ON ? TL_LEFT_P : new THREE.Vector3(0.12, 0.0088, 0.1) };
const TL_SLIDE = 0.5;
/** D1: it settles from this far up (m), this far right (m) and this much turned (rad) over TL_SLIDE from "And" */
const TL_DROP = { lift: 0.012, slide: 0.012, yaw: 0.03 };
/** D1: the card fills this much of the frame, its centre this far above frame centre (fraction of the frame
 *  height: leaves a clear band for the read-along), the camera's tilt off vertical (rad), lens, and a slow push */
const D1_FILL = { l: 0.8, p: 0.88 };
const D1_RAISE = { l: 0.06, p: 0.07 };
const D1_TILT = 0.28;
const D1_FOV = { l: 34, p: 50 };
const D1_PUSH = 0.06;
/** D1 → D2: cut to card No. 1 this long before "keeping" (the stamp is already falling into frame) */
const D2_LEAD = 0.2;
/** D2: card No. 1 for the stamp: the camera looks at the print spot from this distance and elevation (rad), lens */
/* (9:16, sweep 8: pulled back and centred on the card, or the verdict in its clear field left the hope and the line cut by the frame) */
const D2_DIST = { l: 0.25, p: 0.42 };
/** D2: the view centred this far right of the verdict (m) */
const D2_SHIFT = { l: 0, p: 0.047 };
const D2_ELEV = { l: 1.0, p: 1.08 };
const D2_FOV = { l: 40, p: 52 };
/** D2: the print sits this far above frame centre (fraction of the frame height) */
const D2_RAISE = { l: 0.04, p: 0.1 };
/** D: on "robots" the heading flips, then the three tiles, this far apart */
const FLIP_LEAD = 0.05;
const FLIP_STAGGER = 0.09;
const FLIP_DUR = 0.4;
/** D: the verdict print on card No. 1 (card-face metres from its centre, rotation) and its size */
/* (sweep 8: at (-0.012, -0.027), 1.45x it printed SEE: HORSES across the power house, the sung line and the pencil note; now the
   card's vignette is a small engraving, as on cards 2 and 3, and the verdict lands in the clear field under it) */
const PRINT_AT = new THREE.Vector2(VERDICT_FIELD.x, VERDICT_FIELD.y);
const PRINT_ROT = 0.05;
const PRINT_SCALE = 0.95;
/** D → E: cut to the tally this long after the slam; it rolls to 1 TALLY_LAG after the slam */
const E_CUT = 0.64;
const TALLY_LAG = 0.72;
/** E: the tally insert (0.37 s, to the section's end) holds still this fraction of the way in to the wheels (the camera
 *  pass, 2026-10-26: a 0.6 s push in it was cut at full speed, 10 px a frame in 9:16) */
const E_IN = 0.08;
/** D: the slam's timing: a short hold on the paper and a quick lift, so the print shows clear before the cut */
const SLAM_O = { hold: 0.14, lift: 0.22 };
/** E: the tally insert: camera (relative to the tally), lens */
const E_CAM = { l: new THREE.Vector3(0.05, 0.13, 0.17), p: new THREE.Vector3(0.0, 0.2, 0.3) };
const E_FOV = { l: 32, p: 50 };
const D_APERTURE = 0.0014;
/** the desk shots' exposure (the lamp's pool is hot on paper) */
/* (sweep 8: little bloom or halation on the lamp-lit paper: their veil washed its black print to tan) */
const GRADE_DESK = { exposure: 0.8, bloom: 0.14, halation: 0.1 };
/** D1, the timeline card full frame in the lamp's pool: the bloom's and halation's veil off the hot paper is what washed its black
 *  print to tan on cream (sweep 8) */
const GRADE_D1 = { l: { exposure: 0.72, bloom: 0.08, halation: 0.06 }, p: { exposure: 0.64, bloom: 0.08, halation: 0.06 } };
/** the camera's dip on the slam on "keeping" (m at its bottom, kick.ts; the camera pass, 2026-10-26: was a 6 mm
 * shake plus a 4 mm drop at full on the impact's frame, the probe's POP at 29.9) */
const SLAM_DIP = 0.004;

// ---------------------------------------------------------------- state
interface State {
  office: HcOffice;
  theatre: Theatre | null;
  team: Team;
  carriage: Carriage;
  harness: Harness;
  car: MotorCar;
  sign: Signpost;
  env: Envelope;
  card: PropositionCard;
  sheet: Broadside;
  oldEnv: Envelope;
  /** the intro's four letters, still in the tray */
  trayEnvs: Envelope[];
  choCard: CastCard;
  tally: Tally;
  timeline: TimelineCard;
  glue: GluePot;
  stamp: HcStamp;
  print: InkPrint;
  T: V1Times;
}
const ST = new WeakMap<SectionCtx, State>();

type Shot = 'A' | 'B' | 'C' | 'D1' | 'D2' | 'E';
function shotAt(T: V1Times, t: number): Shot {
  if (t < T.itll - 0.15) return 'A';
  if (t < T.or - C_LEAD) return 'B';
  if (t < T.and - 0.08) return 'C';
  if (t < T.keeping - D2_LEAD) return 'D1';
  if (t < T.keeping + E_CUT) return 'D2';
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
      paintStreet(theatre, 0);
      // the floor cloth: the backcloth's road carried down the stage to the curtain line (on the boards, under the team)
      const cloth = streetCloth(cin, { x: SIGN_AT.x, z: THEATRE.STAGE_Z + SIGN_AT.z });
      cloth.position.set(0, THEATRE.FLOOR_Y - 0.003, (STREET.cloth.z0 + STREET.cloth.z1) / 2);
      theatre.root.add(cloth);
      if (FOOT_SHADOW_ON) {
        const L = new THREE.SpotLight(FOOT_SHADOW.color, 0, 1.2, FOOT_SHADOW.angle, FOOT_SHADOW.penumbra, 2);
        L.position.set(FOOT_SHADOW.from[0], THEATRE.FLOOR_Y + FOOT_SHADOW.from[1], FOOT_SHADOW.from[2]);
        L.target.position.set(FOOT_SHADOW.aim[0], THEATRE.FLOOR_Y + FOOT_SHADOW.aim[1], FOOT_SHADOW.aim[2]);
        L.castShadow = true;
        L.shadow.mapSize.set(1024, 1024);
        L.shadow.bias = -0.0006;
        L.shadow.normalBias = 0.002;
        L.shadow.radius = 6;
        L.shadow.camera.near = 0.02;
        L.shadow.camera.far = 1.0;
        theatre.root.add(L, L.target);
        FOOT_SPOT = L;
      }
    } catch (e) {
      console.warn('v1: theatre unavailable', e);
    }
    const team = await Team.create(cin);
    const carriage = await Carriage.create(cin);
    const harness = new Harness(cin);
    const car = await MotorCar.create(cin);
    const sign = new Signpost(cin);
    if (theatre) theatre.stage.add(team.group, carriage.group, harness.group, car.group, sign.group);
    else ctx.group.add(team.group, carriage.group, car.group, sign.group);
    const T = v1Times(ctx);
    const card = new PropositionCard(cin, { number: V1.card.number, hope: V1.card.hope, line: V1.card.line, vignette: smallVignette(drawPowerStation), note: V1.note });
    ctx.group.add(card.group);
    const env = new Envelope(cin, { seed: 31, number: V1.card.number });
    ctx.group.add(env.group);
    // the intro's pile stays on the blotter: the printed broadside, its envelope, the chorus card, the tally
    const sheet = new Broadside(cin);
    const oldEnv = new Envelope(cin, { seed: 11 });
    const choCard = new CastCard(cin, SHARED.cast.chorus, SHARED.cast.chorusSub, 83);
    const tally = new Tally(cin);
    ctx.group.add(sheet.group, oldEnv.group, choCard.group, tally.group);
    // and its four letters in the tray (the same envelopes, where they dropped on "keep us all around")
    const trayEnvs = INTRO_REST.l.tray.map((_, i) => new Envelope(cin, { seed: INTRO_REST.l.traySeed + i }));
    for (const e of trayEnvs) ctx.group.add(e.group);
    const timeline = new TimelineCard(cin, { vertical: cin.portrait });
    ctx.group.add(timeline.group);
    const glue = new GluePot(cin);
    ctx.group.add(glue.group);
    const stamp = await HcStamp.create(cin);
    ctx.group.add(stamp.group);
    const print = new InkPrint(cin, V1.verdict, { w: STAMP.dieL * PRINT_SCALE, h: STAMP.dieW * PRINT_SCALE * 1.12, seed: 17 });
    card.faceAnchor.add(print.mesh);
    print.mesh.position.set(PRINT_AT.x, PRINT_AT.y, 0.0003);
    print.mesh.rotation.z = PRINT_ROT;
    ST.set(ctx, { office, theatre, team, carriage, harness, car, sign, env, card, sheet, oldEnv, trayEnvs, choCard, tally, timeline, glue, stamp, print, T });
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const S = ST.get(ctx)!;
    const T = S.T;
    const cin = ctx.cin;
    const P = cin.portrait;
    const k = P ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);

    // ---- the office
    const tShoot = T.oh - SHOT_LEAD;
    const s1 = slam(t, T.keeping, SLAM_O);
    S.office.set({ t, flap: tubeFlap(t, [tShoot]), jolt: Math.max(tubeThunk(t, [tShoot]) * 0.4, s1.jolt), lampRock: s1.impact * 0.02 }, sub);

    // ---- the intro's pile (where it was left)
    const R = INTRO_REST[k];
    S.sheet.set({ pos: R.sheet, yaw: R.sheetYaw, press: { issue: 1, kicker: 1, H: 1, O: 1, P: 1, E: 1, S: 1, amp: 1, copes: 1, star: 1, foot: 1 } });
    S.oldEnv.set({ pos: R.env.pos, yaw: R.env.yaw });
    S.trayEnvs.forEach((e, i) => e.set({ pos: R.tray[i].pos, yaw: R.tray[i].yaw, open: 0 }));
    // (the chorus card is left out of the later shots: one thing less on the pile)
    S.choCard.set({ pos: R.choCard, quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, P ? 0 : 0.12, 0, 'YXZ')), show: shot === 'A' ? 1 : 0 });
    S.tally.set({ pos: R.tally, yaw: P ? 0 : -0.12, received: tallyRoll(t, [[T.keeping + TALLY_LAG, V1.received]]), granted: 0 });

    // ---- letter No. 1 and its card
    const mouth = S.office.tubeMouth();
    const er = ENV1_REST[k];
    const f = flight(t, tShoot, mouth, er, { dur: 0.36, skid: 0.04 });
    const desk = shot === 'A' || shot === 'D1' || shot === 'D2' || shot === 'E';
    S.env.set({ ...f, show: desk ? f.show : 0 });
    const tLand = tShoot + 0.36 + 0.1;
    const slide = smooth(seg(t, tLand + SLIDE_DELAY, tLand + SLIDE_DELAY + SLIDE_DUR));
    const cardRest = CARD_AT[k];
    const cardPos = er.pos.clone().lerp(cardRest, slide);
    const s1f = s1.flex;
    S.card.set({
      pos: cardPos,
      yaw: lerp(er.yaw, CARD_YAW[k], slide),
      lift: Math.sin(slide * Math.PI) * 0.015 + (1 - slide) * 0.0012,
      printed: printedAt(t, T.line0, PRESS),
      beats: T.line0.length,
      note: smooth(seg(t, T.power, T.power + NOTE_DUR)),
      flex: s1f,
      show: t >= tLand + SLIDE_DELAY - 0.02 && shot !== 'B' && shot !== 'C' ? 1 : 0,
    });
    // the verdict: the stamp drops onto the card's print spot
    S.card.group.updateMatrixWorld(true);
    const stampAt = S.card.faceAnchor.localToWorld(new THREE.Vector3(PRINT_AT.x, PRINT_AT.y, 0));
    const cardYaw = CARD_YAW[k];
    // (sweep 8: it vanished from its place on the desk at the cut into v1 A, 16.74; it waits there until it's used)
    if (shot === 'D2' || shot === 'E') S.stamp.set({ pos: stampAt, yaw: cardYaw - PRINT_ROT + Math.PI / 2, scale: PRINT_SCALE, ...s1 });
    else S.stamp.set({ pos: OFFICE.slots.stampRack, yaw: 0.3, show: 1 });
    S.print.set(inkMotion(t, T.keeping));

    // ---- the timeline card
    // (the polish pass: the card used to slide in from off frame right across the full-frame shot, a smear; now
    // the cut lands on it as it settles onto the desk: a short drop and a hair of slide, eased)
    const tlIn = easeIO(seg(t, T.and - 0.1, T.and - 0.1 + TL_SLIDE), 1.6, 3);
    const tl = TL_AT[k];
    const fl = (i: number) => clamp01((t - (T.robots - FLIP_LEAD + i * FLIP_STAGGER)) / FLIP_DUR);
    S.timeline.set({ pos: { x: lerp(tl.x + TL_DROP.slide, tl.x, tlIn), y: tl.y, z: tl.z }, yaw: TL_DROP.yaw * (1 - tlIn), flip: [fl(0), fl(1), fl(2), fl(3)], lift: TL_DROP.lift * (1 - tlIn), show: shot === 'D1' || shot === 'D2' || shot === 'E' ? 1 : 0 });

    // ---- the glue pot
    S.glue.set({ pos: GLUE_AT, yaw: 0.4, face: GLUE_FACE[k], show: shot === 'C' || shot === 'B' ? 1 : 0 });

    // ---- the theatre and its miniatures (stage-local)
    const th = S.theatre;
    if (th) {
      th.update({ t, curtain: curtainCurve(t, T.itll - CURTAIN_LEAD), footlights: FOOTLIGHTS, glow: 0.35, stageKey: STAGE_KEY });
      if (FOOT_SPOT) FOOT_SPOT.intensity = shot === 'B' || shot === 'C' ? FOOT_SHADOW.power : 0;
      // the street scene's wings: the team comes on and goes off between the front and back flats, the motorcar
      // comes on upstage of them (WINGS_OUT: the flats slid out of their grooves, side -1 left / +1 right, i 0 = front)
      th.showWings((side, i) => !(shot === 'B' || shot === 'C') || !WINGS_OUT.some(([sd, k]) => sd === side && k === i));
    }
    // the team: walks on, stops on "horses", tosses heads on "Not a chance", is unhitched on "horse" and walks off
    const tWalk0 = T.itll - CURTAIN_LEAD + 0.15;
    const inDur = Math.max(0.5, T.horses - tWalk0);
    const uIn = clamp01((t - tWalk0) / inDur);
    const tOff = T.horse + 0.05;
    const uOff = clamp01((t - tOff) / (T.glueEnd + 0.4 - tOff));
    const teamX = lerp(TEAM_FROM, TEAM_STOP, arrive(uIn, TEAM_HALT / inDur)) + (TEAM_EXIT - TEAM_STOP) * uOff;
    // walk-cycle time follows the distance covered (no moonwalking)
    const walk = (Math.abs(teamX - TEAM_FROM) / MINI) * (WALK_RATE * MINI) * 1.0;
    const toss = Math.sin(clamp01((t - T.not + 0.05) / TOSS_DUR) * Math.PI);
    S.team.set({ pos: { x: teamX, y: 0, z: ROAD_Z }, yaw: Math.PI / 2, walk, toss, show: shot === 'B' || shot === 'C' ? 1 : 0 });
    // the carriage: hitched behind the team until "horse", then left standing, shafts down
    const hitchX = Math.min(teamX, TEAM_STOP) + S.team.tailAhead - HITCH_GAP - S.carriage.barAhead;
    S.carriage.set({ pos: { x: hitchX, y: 0, z: ROAD_Z }, yaw: 0, show: shot === 'B' || shot === 'C' ? 1 : 0 });
    // the harness: the traces come off the whiffletrees and are looped up on "horse", then the pole drops on its hinge
    S.harness.set(S.team, S.carriage, { hitched: 1 - smooth(seg(t, tOff, tOff + UNHITCH_DUR)), drop: smooth(seg(t, tOff + 0.1, tOff + 0.1 + DROP_DUR)), show: shot === 'B' || shot === 'C' ? 1 : 0 });
    // the motorcar
    const uCar = easeInOutCubic(seg(t, T.motorcar - 0.1, T.motorcar - 0.1 + CAR_DUR));
    const carX = lerp(CAR_FROM, CAR_PARK, uCar);
    S.car.set({ pos: { x: carX, y: 0, z: CAR_Z }, yaw: 0, roll: carX - CAR_FROM, chug: t > T.motorcar - 0.2 ? 1 : 0, puff: t - (T.motorcar - 0.25), t, show: (shot === 'B' || shot === 'C') && t > T.motorcar - 0.3 ? 1 : 0 });
    // the signpost springs up on "pasture"
    const rise = easeOutBack(seg(t, T.pasture - 0.15, T.pasture + 0.2), 2.2);
    S.sign.set({ pos: SIGN_AT, rise: clamp01(rise) + Math.max(0, rise - 1), sway: Math.sin((t - T.pasture) * 9) * Math.exp(-Math.max(0, t - T.pasture) * 3) * (t > T.pasture ? 1 : 0), show: shot === 'B' || shot === 'C' ? 1 : 0 });

    // ---- camera
    if (shot === 'A') {
      // (the polish pass: one eased push over the whole line, and a gentle creep folded into it; the push used
      // to land in 1 s at ~45 px a frame and then start a linear creep)
      const u = easeInOutCubic(seg(t, T.oh, T.itll - A_PUSH_END));
      const cam = A_CAM[k][0].clone().lerp(A_CAM[k][1], u);
      const tgt = A_TGT[k][0].clone().lerp(A_TGT[k][1], u);
      cam.y -= tubeThunk(t, [tShoot]) * 0.002;
      // the lens and focus carry over from the intro's last frame too (its aperture, focused on the broadside) and
      // settle on the card over the same push
      const focus = lerp(cam.distanceTo(INTRO_REST[k].sheet), cam.distanceTo(cardPos), u);
      cin.shot(cam, tgt, { fov: lerp(A_FOV[k][0], A_FOV[k][1], u), aperture: lerp(INTRO_E_END[k].aperture, A_APERTURE, u), focus });
      gradeOffice(cin, GRADE_DESK);
    } else if (shot === 'B' && th) {
      const fs = th.frontShot({ portrait: P, fill: B_FILL[k], lift: 0.04 });
      const u = seg(t, T.itll - 0.15, T.or - C_LEAD);
      if (P) {
        // portrait: tighter on the action, panning with it (the team coming on, the motorcar, the team going off)
        // (the polish pass: three held framings joined by eased pans, keyed to the words; it used to chase the
        // walking team through clamps, which kinked and popped)
        const fA = TEAM_STOP - 0.04;
        const fB = CAR_PAN_ON ? CAR_PAN_P.at : (CAR_PARK + TEAM_STOP) / 2;
        const fC = CAR_PAN_ON ? CAR_PAN_P.pasture : 0.2;
        // (sine-eased pans peak at 1.6× their average speed, a cubic at 3×: review r2, the pasture pan peaked ~48 px/f)
        const sine = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * u);
        const pan1 = CAR_PAN_ON ? T.motorcar - CAR_PAN_P.lead : T.motorcar;
        const pan1End = pan1 + (CAR_PAN_ON ? CAR_PAN_P.dur : PAN_P);
        // (the pan back never starts before the pan to the car has landed)
        const pan2 = CAR_PAN_ON ? Math.max(pan1End, T.horse - CAR_PAN_P.back) : T.horse - PAN_LEAD;
        const focusX = lerp(lerp(fA, fB, sine(seg(t, pan1, pan1End))), fC, sine(seg(t, pan2, T.or - C_LEAD - PAN_TAIL)));
        void teamX;
        void carX;
        const off = th.stageWorld(new THREE.Vector3(focusX * B_FOLLOW_P, 0, 0)).sub(th.stageWorld(new THREE.Vector3(0, 0, 0)));
        fs.pos.add(off);
        fs.target.add(off);
      }
      const pos = fs.pos.clone().lerp(fs.target, B_PUSH * easeInOutCubic(u));
      cin.shot(pos, fs.target, { fov: fs.fov, aperture: B_APERTURE, focus: fs.focus * 0.98 });
      gradeOffice(cin, GRADE_STAGE);
    } else if (shot === 'B') {
      cin.shot({ x: -0.3, y: 0.2, z: 0.8 }, { x: -0.3, y: 0.15, z: 0 }, { fov: 35 });
      gradeOffice(cin);
    } else if (shot === 'C') {
      // (the polish pass: the push covers C_PUSH of the old distance; it ran at ~40-60 px a frame in 0.6 s)
      const u = easeInOutCubic(seg(t, T.or - C_LEAD, T.and));
      const cam = C_CAM[k][1].clone().lerp(C_CAM[k][0], C_PUSH * (1 - u));
      cin.shot(cam, C_TGT, { fov: C_FOV[k], aperture: C_APERTURE, focus: cam.distanceTo(GLUE_AT) - 0.01 });
      gradeOffice(cin);
    } else if (shot === 'E') {
      // the tally: its wheels roll over to 1 (a hope received, none granted)
      const tp = R.tally;
      const cam = new THREE.Vector3(tp.x, tp.y, tp.z).add(E_CAM[k]);
      const tgt = new THREE.Vector3(tp.x, tp.y + 0.012, tp.z);
      cam.lerp(tgt, E_IN);
      cin.shot(cam, tgt, { fov: E_FOV[k], aperture: 0.0016, focus: cam.distanceTo(tgt) });
      gradeOffice(cin, GRADE_DESK);
    } else if (shot === 'D1') {
      // the timeline card, full frame: NEEDED → SUBSTITUTE FOUND → NOT NEEDED, flipping on "robots"
      const sz = S.timeline.size;
      const fovR = THREE.MathUtils.degToRad(D1_FOV[k]);
      const aspect = P ? 9 / 16 : 16 / 9;
      const dH = sz.h / D1_FILL[k] / 2 / Math.tan(fovR / 2);
      const dW = sz.w / D1_FILL[k] / 2 / (Math.tan(fovR / 2) * aspect);
      const push = 1 + D1_PUSH * (1 - easeInOutCubic(seg(t, T.and, T.keeping)));
      const d = Math.max(dH, dW) * push;
      const tl = TL_AT[k];
      // aim below the card's centre so the card rides high and the read-along has the desk below it
      const tgt = new THREE.Vector3(tl.x, tl.y, tl.z + 2 * d * Math.tan(fovR / 2) * D1_RAISE[k]);
      const cam = tgt.clone().add(new THREE.Vector3(0, Math.cos(D1_TILT) * d, Math.sin(D1_TILT) * d));
      cin.shot(cam, tgt, { fov: D1_FOV[k], aperture: D_APERTURE * 0.6, focus: cam.distanceTo(tl) });
      gradeOffice(cin, GRADE_D1[k]);
    } else {
      // D2: card No. 1, the print spot centred; the stamp drops into frame from the top on "keeping"
      const fovR = THREE.MathUtils.degToRad(D2_FOV[k]);
      const d = D2_DIST[k];
      const el = D2_ELEV[k];
      const tgt = stampAt.clone();
      tgt.x += D2_SHIFT[k];
      tgt.z += 2 * d * Math.tan(fovR / 2) * D2_RAISE[k];
      const cam = stampAt.clone().add(new THREE.Vector3(D2_SHIFT[k], Math.sin(el) * d, Math.cos(el) * d));
      cam.lerp(stampAt, smooth(seg(t, T.keeping, T.keeping + E_CUT)) * 0.06);
      cam.add(kickDip(kickEnv(s1.after), SLAM_DIP));
      cin.shot(cam, tgt, { fov: D2_FOV[k], aperture: D_APERTURE, focus: cam.distanceTo(stampAt) });
      gradeOffice(cin, GRADE_DESK);
      cin.grade.flash = s1.impact * 0.05;
    }
  },

  hud(ctx) {
    drawSlate(ctx.cin, 1);
  },

  shutter: (ctx, t) => {
    const S = ST.get(ctx);
    if (!S) return 0.5;
    // the stamp's drop and lift: a short shutter so they stay one crisp stamp (slam-shutter.ts)
    return slamShutter(t, [S.T.keeping], 0.5);
  },

  samples: (ctx, t) => {
    const S = ST.get(ctx);
    if (!S) return 8;
    const s = shotAt(S.T, t);
    return s === 'C' ? 14 : s === 'B' ? 10 : 10;
  },

  lyrics(ctx, t): LyricLook {
    const S = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!S) return { ...VOICES };
    const s = shotAt(S.T, t);
    // (sweep 8: every line that comes before "And" has gone by it: the last one rose over the timeline card's words, 27.1-27.6)
    const goneBy = S.T.and;
    // A: the chorus's line is printing on the card in the shot: the read-along sits calm beneath it
    // A and D: the night voices carry their own scrim, so they read over paper and desk alike
    if (s === 'A') return { ...VOICES, place: P ? 0.88 : 0.9, mode: 'quiet', goneBy };
    // B: the action is low on the stage; the words ride over the painted sky
    // (the polish pass: 0.15 put the outgoing line of a hand-off on top of the slate, NO. 07 · HOPES & COPES)
    // (sweep 9: the night voices with their own dark scrim: the paper voice's cream scrim lay across the backcloth as a pale
    // smear, and its dark italics sank into the brick and the curtain at the line's ends, 20.3-27.0)
    if (s === 'B') return { ...VOICES, place: P ? 0.3 : 0.21, width: P ? 0.86 : 0.94, goneBy };
    if (s === 'C') return { ...VOICES, place: P ? 0.8 : 0.86, goneBy };
    if (s === 'E') return { ...VOICES, place: P ? 0.86 : 0.88, goneBy };
    // (sweep 8: dark ink: pale words on the pale card and broadside barely read, 27-30)
    // (9:16: the words fall under the card's foot, half on the dark desk: its own scrim reads on both, 27.6-31; dark ink sank into the leather)
    if (s === 'D1') return { ...(P ? VOICES : VOICES_ON_PAPER), place: P ? 0.93 : 0.92, goneBy };
    // (9:16's verdict: the words fall on the dark desk, where the paper voice's scrim was a cream blob)
    return { ...(P ? VOICES : VOICES_ON_PAPER), place: P ? 0.9 : 0.9, goneBy };
  },
};
export default section;
