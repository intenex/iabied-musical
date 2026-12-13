import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, easeInOutCubic, path } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { VOICES } from '../look.ts';
import { OUTRO } from '../copy.ts';
import { gradeStudio, STUDIO } from '../../../heroes/qz-studio.ts';
import { QBeam } from '../../../heroes/qz-rig.ts';
import { HouseBack } from './outro-house.ts';
import { Booth, voiceLevel, BOOTH } from './outro-booth.ts';
import { armsAt } from '../../../heroes/qz-puppets.ts';
import { RuleCard } from './intro-rule.ts';
import { EStage } from './ch2-stage.ts';
import { DarkStudio, SECRET } from './outro-plinths.ts';
import { Crowd } from '../../../heroes/qz-crowd.ts';
import { outroTimes, type OutroTimes } from './outro-time.ts';
import { crtOff, squeezeCamera, restoreCamera, gradeCrt, drawCrt } from './outro-tv.ts';

/**
 * OUTRO · 170.4–191.6 · "IMAGINE THE ONES WE DON'T" (builder E). Storyboard:
 * docs/storyboard-09.md › OUTRO. The announcer signs off: the spoken voice is a
 * man's, the voice from the top of the show (the user, sweep 8), so no one on
 * screen says it: she stands silent with her mouth shut (EStage lines: null) and
 * the first shot is his empty booth. The chill: every trick tonight was one WE
 * already know (the book's own rule for the round), and the real attack would
 * come from the ones we don't ("The true adversary will hit us harder, in areas
 * where we understand reality less"). Next week's contestant is all of humanity.
 * Then the TV switches off.
 *
 * Shots (keyed to the spoken words in outro-time.ts):
 *   A  t0 → "every"       THE BOOTH: the announcer's mic and VU meter, no one in the chair; through the window, over
 *                         the dark house, the lights fall away to one spot on the hostess, tiny and silent
 *                         (outro-booth.ts)           "And remember, folks:"
 *   B  → "Imagine"        THE TRACK along the five plaques in the dark, each lighting in turn on a word (every,
 *                         trick, tonight, that, humans), ending on the hostess holding up the intro's rule card
 *                         (A's RuleCard: TONIGHT'S RULE: ONLY TRICKS HUMANS ALREADY UNDERSTAND)
 *                                                    "every trick tonight is one that humans already know."
 *   C  → "next"           PAST THE EDGE OF THE SET: a whip-pan off the stage into the unlit studio, then a slow
 *                         push into rows of dust-sheeted plinths tagged ?, under one bare bulb, fading into the
 *                         dark (outro-plinths.ts)
 *                                                    "Imagine the ones we don't!"
 *   D1 → "is"             THE EMPTY PODIUM in its spot; the score goes blank on "contestant"
 *   D2 → the buzzer       the nameplate riffles from MR. SOBERSKEPTIC to HUMANITY, landing on "humanity"
 *                                                    "Join us next week, when our contestant is all of humanity!"
 *   E  → the laughter     THE CONTESTANT: from the back of the house, the audience lit as if THEY are the
 *                         contestant, clapping; APPLAUSE flashing; YES still on; the podium reads HUMANITY
 *   F  → end              THE SWITCH-OFF: the picture on a tube, squeezed to a phosphor line, a dot, black
 *                         (outro-tv.ts). No credits.
 * Words: copy.ts OUTRO (the plinth tags, HUMANITY), SHARED.rule (A's card), SHARED.plaques (the row).
 * Edit map: ../EDIT.md (E block).
 */

// ---------------------------------------------------------------- tweakables
/** each shot starts this long before its word (s) */
const LEAD = { b: 0.25, c: 0.15, d1: 0.1, d2: 0.25, e: 0.05 };
/** where the hostess stands for her sign-off (stage-local): just behind the rail, by plaques 4–5 */
const MARK = new THREE.Vector3(1.75, 0, 2.05);
/** A: the house lights fall away between the section's start and "And" (+ this) (s) */
const LIGHTS_DROP = 0.25;
/** 16:9 B, the track along the plaques to her with the rule card (172.8-176.7; sweep 10 r8, critic row 5): with the house
 *  down the frame was half to two-thirds black, she small and dim behind the plaques and the left half empty. The back,
 *  spill, up and mid banks and the bulbs keep this much more (added to their drop), so the curtain's folds, the dead bulbs and the proscenium
 *  catch a little light and the black has a set in it; the follow spot on her is unchanged. `&qzoutb=0` on the studio
 *  URL shows the old dark. */
const B_SET_L = { back: 0.3, spill: 0.35, up: 0.4, mid: 0.25, bulbs: 0.3, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzoutb') !== '0' };
/** D1 and D2, the empty podium of "Join us next week, when our contestant is all of humanity!" (179.1-184.1; sweep 10 r9,
 *  critic9's lift): the film's last thought was sung to a podium alone in black. Outro B's recipe: the back, spill, up and
 *  mid banks and the bulbs keep this much more, so the curtain's folds, the proscenium and the dead bulbs read in the dark
 *  behind it; the podium's own spot and the read-along unchanged. Both aspects. `&qzoutd=0` shows the old dark. */
const D_SET = { back: 0.7, spill: 0.7, up: 0.9, mid: 0.6, bulbs: 0.5, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzoutd') !== '0' };
/** 9:16 A: how far (m, world x) the booth shot's aim sits right of its old point, so the lit ANNOUNCER sign is whole */
const A_AIM_P = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzann') !== '0' ? 0.7 : 0;
/** A: the desk lamp in the booth (the studio's `special`, stage-local): warm, over the mic and the meter */
const A_LAMP = { pos: new THREE.Vector3(0.1, BOOTH.desk.y + 1.3, BOOTH.mic.z + 0.25), target: new THREE.Vector3(0.28, BOOTH.desk.y, BOOTH.mic.z + 0.1), color: '#FFD9A8', power: 2.6, angle: 0.95 };
/** B: the five plaques light on these words (outro-time.ts keys), each over PLAQUE_ON s */
const PLAQUE_WORDS: (keyof OutroTimes)[] = ['every', 'trick', 'tonight', 'that', 'humans'];
const PLAQUE_ON = 0.22;
/** B: the cut from the rail to her mid-shot with the card comes this long before "humans" (s); that framing (world) */
const B_CARD_CUT = 0.1;
const B_CARD = {
  l: { pos: new THREE.Vector3(1.05, 1.55, 4.75), tgt: new THREE.Vector3(1.8, 1.5, 2.1), fov: 34 },
  p: { pos: new THREE.Vector3(1.15, 1.55, 5.6), tgt: new THREE.Vector3(1.8, 1.45, 2.1), fov: 50 },
};
/** B (16:9): the read-along's band, high and left of her (x, width as fractions of the frame), clear of her head now
 *  that the track is nearer and on a longer lens (CAM.b) */
const B_LYRIC = { x: 0.31, w: 0.44 };
/** 9:16 B: the sign-off's second row lay on the gold rail of the truss; the block sits this much higher (the frame's
 *  centre y of the block, in place of 'high'; sweep 10 r3 critic item 12) */
const B_LYRIC_P = 0.12;
/** A (the booth, "And remember, folks:"): the read-along on the dark of the house through the window, left of the mic */
const A_LYRIC = { l: { place: 0.3, x: 0.5 }, p: { place: 0.9, x: 0.5 } };
/** A's line whole on the booth's first frame (sweep 10 round 10): the cut now falls WHY_CUT (ch2-time.ts) before "And",
 *  under the kit's two frames, so `wholeByFirst` draws "And remember, folks:" whole at once on the cut instead of
 *  fading it in under "And" (171.02-171.3 on main). `&qzawhole=0` shows main's arrival */
const A_WHOLE = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzawhole') !== '0';
/** B (down the rail): the lens's aperture and the frame's samples (nearer on the longer lens, plaque 1 in the foreground
 *  blurred into stepped copies at 0.028 and 8 samples) */
const B_DOF = { aperture: 0.016, samples: 12 };
/** B: she lifts the rule card this long before "humans" (s) */
const CARD_LEAD = 0.35;
/** C: the plinths come up out of the dark over this long from "Imagine" (s); the whip-pan off the stage takes C_PAN s,
 *  then the camera pushes down and in (CAM.c p1 → p2, looking t1 → t2) to the nearest `?` tags until D1 */
const PLINTH_REVEAL = 1.4;
// (polish pass: no whip. The 0.7 s whip-pan off the set ran at 135 px/frame; C now cuts straight to the storeroom on
// "Imagine" and pushes slowly in. C_PAN 0 keeps the whip's code path off)
const C_PAN = 0;
/** C: the whip's way-point, out in front of the podium (stage-local), and its shutter and samples (a whip ghosts in steps
 *  under a long shutter, so the shutter is short and the samples doubled while it moves) */
const C_VIA = new THREE.Vector3(5.2, 0.85, 4.9);
const C_VIA_P = new THREE.Vector3(5.2, 0.9, 5.4);
const C_WHIP = { shutter: 0.14, samples: 16 };
/** C's grade: less bloom and halation than the film's (0.24, 0.18), so the sheets' lit tops don't smear into an orange haze
 *  over the rows (the bulb still blooms) */
const C_GRADE = { bloom: 0.12, halation: 0.06 };
/** C: the cold spill from the set across the storeroom (the studio's `special`): it fills the bulb's shadows */
const WORK_LIGHT = { power: 3.0, color: '#BFD0E6', angle: 0.9, pos: new THREE.Vector3(9.6, 7.0, 3.0), target: new THREE.Vector3(13.5, -1.0, -6.0) };
/** D: a hard spot on the empty podium from high in front: a visible pool on the black deck round it (stage-local) */
const PODIUM_SPOT = { pos: new THREE.Vector3(4.4, 8.5, 6.0), target: new THREE.Vector3(3.5, 0.55, 1.4), color: '#FFE6BE', power: 16, angle: 0.105 };
/** D: the podium spot's haze density (A's QBeam; the studio's own beams use 0.016 × haze) */
const PODIUM_BEAM_DENS = 0.03;
/** E1: the contestant's light turned on the audience (stage-local): from the podium out over the house */
const AUDIENCE_SPOT = { pos: new THREE.Vector3(3.6, 5.2, 1.0), target: new THREE.Vector3(0.4, 0.4, 10.8), color: '#FFE2B0', power: 5.0, angle: 0.55 };
/** E1 → E2: the reverse on the audience lasts this long after the buzzer (s); then the wide from the back of the house */
const E1_LEN = 2.0;
/**
 * E1: the house face on is heroes/qz-crowd.ts's carved, painted puppets (sweep 9: the everyday Audience, made to be seen
 * from behind, read as faceless egg heads on busts). They look toward `look` (house coordinates: the podium and the
 * lens), and clap from the buzzer (`clapLag` after it, each person a little later; CLAP in qz-crowd.ts sets the rate and size)
 */
const E1_CROWD = { look: new THREE.Vector3(3.0, 1.5, 0.6), clapLag: 0.04 };
/**
 * E1, the audience (sweep 10 r11, critic10 row 4; both aspects): the rows sat evenly lit under the contestant's
 * light, and in 9:16 the top third was black. Now the warm light comes off the stage behind the lens as real spill
 * does, falling off with distance (`spill`: a spot with the inverse-square fall-off, stage-local, `power` in candela,
 * `angle` its cone, `penumbra`), so the front rows glow and the back ones fall away; the contestant's light stays as a
 * low `fill` (a share of AUDIENCE_SPOT) so no row goes black. `lens`: focus nearer and a smaller aperture, so the TV
 * camera in the foreground is sharp as well as the house. The house above the booth (9:16's top third): HOUSE_RIG in
 * outro-house.ts. `&qzaud=0` on the studio URL shows the old light, lens and wall.
 */
const E1_HOUSE = {
  spill: { pos: new THREE.Vector3(0.8, 2.0, 2.8), target: new THREE.Vector3(0.4, -0.4, 8.8), color: '#FFD3A0', power: 125, angle: 1.0, penumbra: 0.6 },
  fill: 0.25,
  lens: { aperture: 0.008, focus: 8.6 },
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzaud') !== '0',
};
/**
 * the dark studio's placement: the house floor off stage right and upstage, past the stage's edge (x 8.2), beyond
 * the end of A's house wall (x 11.5 from z −2 forward) and clear of the set's back wall (x < 10.5 at z −6.65)
 */
const DARK_AT = new THREE.Vector3(11.5, STUDIO.floorY, -6.0);
/** E: the APPLAUSE sign flashes at this rate (Hz) */
const APPLAUSE_HZ = 2.6;
/** F: the switch is thrown this long after the laughter starts (s) */
const OFF_LAG = 0.35;
/** 9:16: the sign-off is the film's last argument ("every trick tonight is one that humans already know", "Join us
 *  next week, when our contestant is all of humanity!"), and a phone shows it small: the hostess's italic (`lead`) is set
 *  this much larger than the verses' read-along from "And remember" to the end (review-c No. 09 item 3: ~12 px x-height
 *  at 720x1280 before). 16:9 keeps the film's size. */
const PHONE_SIGNOFF_SCALE = 1.32;
/** the sign-off's read-along wears the announcer's look (the same display caps as the top of the show), not the hostess's
 *  gold italic: the score files these lines under `lead`, but the voice in the take is the announcer's (sweep 8) */
const ANNOUNCER_VOICES = { ...VOICES.voices, lead: { ...VOICES.voices!.spoken } };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** cameras (stage-local = house at rise 0; 16:9 / 9:16) */
const CAM = {
  // A: in the booth, one slow push past the mic; the aim stays on the far-off stage
  a: { p0: V(0.26, 5.29, 20.5), p1: V(0.25, 5.26, 20.34), t0: V(1.5, 0.6, 2.05), fov: 32 },
  // (9:16 A, sweep 10 r9, critic9 defect 6: the booth's lit ANNOUNCER sign was cut by the right edge, "ANNOUNCE"; the aim
  // sits A_AIM_P m further right, so the sign is whole. `&qzann=0` on the studio URL shows the old aim)
  aP: { p0: V(0.3, 5.22, 20.3), p1: V(0.29, 5.2, 20.14), t0: V(1.1 + A_AIM_P, 0.4, 2.05), fov: 38 },
  // (B looks down the rail from its left end, all five plaques receding to her at her mark, and drifts slowly in: the
  // track along the rail 1.5 m from the plaques ran at 96 px/frame, polish pass; t0 → t1 is the aim's drift)
  b: { p0: V(-3.7, 0.95, 4.35), p1: V(-3.35, 1.0, 4.1), t0: V(-0.85, 0.8, 2.3), t1: V(1.1, 1.1, 2.3), fov: 31 },
  bP: { p0: V(-4.6, 1.0, 3.7), p1: V(-4.3, 1.05, 3.5), t0: V(1.5, 0.95, 2.45), t1: V(1.7, 1.12, 2.35), fov: 46 },
  c: { p0: V(1.2, 1.15, 3.6), p1: V(10.3, 0.9, -2.4), t1: V(15.6, -0.6, -12.5), p2: V(13.55, -0.02, -3.35), t2: V(14.2, -0.42, -6.8), fov: 40 },
  cP: { p0: V(1.2, 1.2, 4.2), p1: V(10.3, 0.95, -2.2), t1: V(15.0, -0.6, -12.5), p2: V(13.7, 0.05, -2.75), t2: V(14.15, -0.4, -6.8), fov: 52 },
  d1: { p0: V(2.15, 1.75, 5.6), p1: V(2.35, 1.7, 4.9), fov: 30 },
  d1P: { p0: V(2.15, 1.75, 6.3), p1: V(2.35, 1.7, 5.6), fov: 46 },
  e1: { p0: V(4.9, 1.55, 0.2), p1: V(4.7, 1.5, 0.6), t0: V(0.6, 0.9, 11.0), fov: 38 },
  e1P: { p0: V(4.9, 1.55, 0.0), p1: V(4.7, 1.5, 0.4), t0: V(1.0, 1.0, 11.0), fov: 58 },
  // (E: high enough that the row in front of the lens stays under the frame: one huge head stood in the middle of the stage)
  e: { p0: V(0.6, 3.3, 15.8), p1: V(0.6, 3.2, 15.0), t0: V(1.4, 2.0, 0.6), fov: 34 },
  eP: { p0: V(0.6, 3.5, 17.2), p1: V(0.6, 3.4, 16.4), t0: V(1.6, 2.6, 0.6), fov: 56 },
};

type Shot = 'a' | 'b' | 'c' | 'd1' | 'd2' | 'e1' | 'e' | 'f';

let S: EStage;
let T: OutroTimes;
let dark: DarkStudio;
let card: RuleCard;
/** the podium spot's visible cone in the haze (A's QBeam) */
let podiumBeam: QBeam;
/** E1: the back of the house over the audience's heads (outro-house.ts) */
let houseBack: HouseBack;
/** A: the announcer's booth (outro-booth.ts) */
let booth: Booth;
/** E1: the house face on (heroes/qz-crowd.ts) */
let crowd: Crowd;
/** E1: the stage's warm spill on the house (E1_HOUSE.spill; only E1 shows it, so no other shot's lights change) */
let e1Spill: THREE.SpotLight;

/** frame time t is inside outro C's whip-pan */
function inWhip(t: number) {
  if (!T) return false;
  const a = T.imagine - LEAD.c;
  return t >= a - 0.02 && t <= a + C_PAN;
}

function starts(): [Shot, number][] {
  return [
    ['a', -Infinity],
    ['b', T.every - LEAD.b],
    ['c', T.imagine - LEAD.c],
    ['d1', T.next - LEAD.d1],
    ['d2', T.is - LEAD.d2],
    ['e1', T.buzzer - LEAD.e],
    ['e', T.buzzer + E1_LEN],
    ['f', T.laugh],
  ];
}
function shotAt(t: number): { s: Shot; a: number; b: number } {
  const L = starts();
  let i = 0;
  for (let k = 0; k < L.length; k++) if (t >= L[k][1]) i = k;
  const a = i === 0 ? T.t0 : L[i][1];
  const b = i + 1 < L.length ? L[i + 1][1] : T.end;
  return { s: L[i][0], a, b };
}

/** shoot sub-frame time t; the SHOT is chosen by the frame's time ft, so a cut never blends two shots in one frame */
function shoot(ctx: SectionCtx, t: number, ft: number): Shot {
  const P = ctx.cin.portrait;
  const { s, a, b } = shotAt(ft);
  const u = seg(t, a, b);
  const e = easeInOutCubic(u);
  let pos: THREE.Vector3;
  let tgt: THREE.Vector3;
  let fov = 34;
  let focus: number | undefined;
  let aperture = 0.02;
  if (s === 'a') {
    const c = P ? CAM.aP : CAM.a;
    pos = new THREE.Vector3().lerpVectors(c.p0, c.p1, minJerk(u));
    tgt = c.t0!.clone();
    fov = c.fov;
    focus = pos.distanceTo(booth.micPoint);
    aperture = 0.0022;
  } else if (s === 'b' && ft >= T.humans - B_CARD_CUT) {
    // on "humans" a cut to her at mid-shot with the rule card legible (review round 2: down the rail she and the card
    // were tiny at the far end on the payoff)
    const c = P ? B_CARD.p : B_CARD.l;
    const u2 = smooth(seg(t, T.humans - B_CARD_CUT, b));
    pos = c.pos.clone().lerp(c.tgt, 0.06 * u2);
    tgt = c.tgt.clone();
    fov = c.fov;
    aperture = 0.02;
    focus = pos.distanceTo(card.centre());
  } else if (s === 'b') {
    const c = P ? CAM.bP : CAM.b;
    pos = new THREE.Vector3().lerpVectors(c.p0, c.p1, minJerk(u));
    tgt = new THREE.Vector3().lerpVectors(c.t0!, c.t1!, minJerk(u));
    // focus: along the plaques as they light, then racked to her card as it rises
    const cardC = card.centre();
    const k = smooth(seg(t, T.humans - 0.1, T.already + 0.15));
    focus = lerp(pos.distanceTo(V(0, 0.64, 2.85)), pos.distanceTo(cardC), k);
    fov = c.fov;
    aperture = B_DOF.aperture;
  } else if (s === 'c') {
    const c = P ? CAM.cP : CAM.c;
    // a cut on "Imagine" to the dark storeroom (CAM.c p1, looking t1), then the slow push down and in to the nearest
    // tags, the rows running off into the dark behind them
    const kp = minJerk(seg(t, a, b));
    pos = c.p1.clone().lerp(c.p2, kp);
    tgt = c.t1.clone().lerp(c.t2, kp);
    // focus on the first row's tags along the line of sight
    const dir = tgt.clone().sub(pos).normalize();
    focus = Math.min(30, Math.abs((DARK_AT.z + 0.45 - pos.z) / Math.min(-0.05, dir.z)));
    fov = c.fov;
    aperture = 0.018;
  } else if (s === 'd1') {
    const c = P ? CAM.d1P : CAM.d1;
    pos = new THREE.Vector3().lerpVectors(c.p0, c.p1, e);
    tgt = S.podium.anchor('nameplate').add(V(-0.1, -0.05, 0));
    fov = c.fov;
  } else if (s === 'd2') {
    const np = S.podium.anchor('nameplate');
    const yaw = STUDIO.slots.podiumYaw;
    const n = V(Math.sin(yaw), 0, Math.cos(yaw));
    pos = np.clone().addScaledVector(n, lerp(P ? 1.6 : 1.25, P ? 1.4 : 1.05, e)).add(V(-0.12, 0.08, 0));
    tgt = np;
    fov = P ? 40 : 30;
    aperture = 0.012;
  } else if (s === 'e1') {
    const c = P ? CAM.e1P : CAM.e1;
    pos = new THREE.Vector3().lerpVectors(c.p0, c.p1, e);
    tgt = c.t0.clone();
    fov = c.fov;
    aperture = 0.015;
    if (E1_HOUSE.on) {
      aperture = E1_HOUSE.lens.aperture;
      focus = E1_HOUSE.lens.focus;
    }
  } else {
    const c = P ? CAM.eP : CAM.e;
    const ue = seg(t, T.buzzer + E1_LEN, T.end);
    pos = new THREE.Vector3().lerpVectors(c.p0, c.p1, easeInOutCubic(ue));
    tgt = c.t0.clone();
    fov = c.fov;
    aperture = 0.008;
  }
  ctx.cin.shot(pos, tgt, { fov, aperture, focus });
  return s;
}

const section: CinemaSection = {
  async setup(ctx) {
    S = await EStage.create(ctx, { lines: null }); // the voice is the announcer's, off screen: she never lip-syncs it
    ctx.group.add(S.group);
    T = outroTimes(ctx);
    dark = await DarkStudio.create(ctx.cin, { rows: 8, cols: 5, pitch: 2.2 });
    dark.group.position.copy(DARK_AT);
    ctx.group.add(dark.group);
    card = await RuleCard.create(S.studio.env);
    S.studio.stage.add(card.group);
    podiumBeam = new QBeam(11, PODIUM_SPOT.angle);
    ctx.group.add(podiumBeam.mesh);
    houseBack = await HouseBack.create(S.studio.env, { rig: E1_HOUSE.on });
    S.studio.stage.add(houseBack.group);
    booth = await Booth.create(S.studio.env);
    S.studio.stage.add(booth.group);
    const A = STUDIO.slots.audience;
    crowd = await Crowd.create({ rows: A.rows, xs: A.xs, env: S.studio.env });
    S.studio.house.add(crowd.group);
    const sp = E1_HOUSE.spill;
    e1Spill = new THREE.SpotLight(sp.color, 0, 0, sp.angle, sp.penumbra, 2);
    e1Spill.position.copy(sp.pos);
    e1Spill.target.position.copy(sp.target);
    e1Spill.visible = false;
    S.studio.stage.add(e1Spill, e1Spill.target);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    restoreCamera(cin);
    // the plaques light in turn on their words (dark before)
    const litAt = PLAQUE_WORDS.map((w) => T[w] as number);
    const lit = (k: number) => smooth(seg(t, litAt[k] - 0.04, litAt[k] + PLAQUE_ON));
    // the hostess: quiet, to us; the rule card up beside her face from "humans" to "Join"
    const arms = (u: number) => armsAt(u, [
      [T.t0 - 1, 'rest'],
      [T.humans - CARD_LEAD, 'cardUp'],
      [T.join + 0.3, 'rest'],
      [T.buzzer + 0.4, 'wave'],
    ]);
    const cardOn = t > T.humans - CARD_LEAD - 0.1 && t < T.join + 0.6;
    // the empty podium: the score goes blank on "contestant", the name riffles to HUMANITY on "humanity"
    const { s: shot } = shotAt(sub.frameT);
    const camGuess = shot === 'e' ? V(0.6, 3.2, 15) : shot === 'e1' ? V(4.8, 1.5, 0.4) : V(2, 1.4, 4);
    S.pose(t, sub.frameT, {
      row: { lit, glow: 1, header: smooth(seg(t, T.already, T.know + 0.3)) * 0.9 + 0.1, chase: 0, lamps: 1 },
      hostess: { pos: MARK, yaw: -0.12, arms, card: 0, look: camGuess, lookAmt: 0.5, smile: 0.25 },
      skeptic: null,
      // D2's close on the nameplate and E1's lens by the podium hide the (unlit) answer lamp: near the lens, out of focus and
      // in the podium's or the audience's spot it bloomed into a white slab (183.0-184.1, both aspects; 184.1-186.1)
      podium: { score: t >= T.contestant ? null : 0, renameAt: { text: OUTRO.contestant, t: T.humanity }, lights: 0.4, answerLamp: shot !== 'd2' && shot !== 'e1' },
    });
    card.update(S.hostess.grip('L'), cardOn, camGuess, 1, 0.08);
    const s = shoot(ctx, t, sub.frameT);
    dark.update(t, { light: s === 'c' ? 1 : 0, reveal: smooth(seg(t, T.imagine - 0.2, T.imagine + PLINTH_REVEAL)), lamp: smooth(seg(t, T.imagine - 0.25, T.imagine + 0.15)) * (1 - smooth(seg(t, T.next, T.next + 0.3))) });
    // the light: the house falls away to one follow spot; the spot moves to the podium for D; the audience
    // takes the contestant's light at "all"
    // the house lights drop for the sign-off and come back up for the applause
    const drop = Math.max(1 - smooth(seg(t, T.t0, T.and + LIGHTS_DROP)), 0.75 * smooth(seg(t, T.buzzer, T.buzzer + 0.6)));
    const onPodium = smooth(seg(t, T.next - 0.3, T.next + 0.4));
    const followTarget = MARK.clone().setY(1.2).lerp(STUDIO.slots.podium.clone().setY(1.0), onPodium);
    const audience = smooth(seg(t, T.all - 0.1, T.humanity + 0.3));
    const applause = t >= T.buzzer ? (Math.floor((t - T.buzzer) * APPLAUSE_HZ * 2) % 2 === 0 ? 1 : 0.15) : 0;
    const wl = smooth(seg(t, T.imagine - 0.3, T.imagine + 0.5)) * (1 - smooth(seg(t, T.next, T.next + 0.4)));
    // (C is off the set: the stage's banks are out, so their haze beams don't hang as warm smears over the storeroom
    // (sweep 7); only the bulb and the cold spill light it)
    const onSet = shot === 'c' ? 0 : 1;
    const bSet = shot === 'b' && !ctx.cin.portrait && B_SET_L.on ? 1 : 0;
    // (the set kept in the dark: outro B in 16:9 (B_SET_L), the empty podium's D1 and D2 in both aspects (D_SET))
    const dSet = (shot === 'd1' || shot === 'd2') && D_SET.on ? 1 : 0;
    const keep = (k: 'mid' | 'up' | 'back' | 'spill' | 'bulbs') => B_SET_L[k] * bSet + D_SET[k] * dSet;
    S.light(t, {
      lights: {
        foh: onSet * (0.7 * drop + 0.25 * audience),
        down: onSet * 0.7 * drop,
        mid: onSet * (0.6 * drop + keep('mid')),
        up: onSet * (0.6 * drop + keep('up')),
        back: onSet * (0.5 * drop + 0.15 + keep('back')),
        follow: onSet,
        spill: onSet * (0.4 * drop + keep('spill')),
        work: 0,
      },
      follow: { target: followTarget, radius: lerp(0.95, 1.1, onPodium) },
      // one extra spot: the cold work light on the plinths (C), then the contestant's light on the audience (E)
      special:
        shot === 'a'
          ? { pos: A_LAMP.pos, target: A_LAMP.target, color: A_LAMP.color, power: A_LAMP.power, angle: A_LAMP.angle }
          : t < T.next + 0.3
          ? { pos: WORK_LIGHT.pos, target: WORK_LIGHT.target, color: WORK_LIGHT.color, power: WORK_LIGHT.power * wl * (SECRET.on ? SECRET.spill : 1), angle: WORK_LIGHT.angle }
          : t < T.all
            ? { pos: PODIUM_SPOT.pos, target: PODIUM_SPOT.target, color: PODIUM_SPOT.color, power: PODIUM_SPOT.power * smooth(seg(t, T.next + 0.3, T.next + 0.6)), angle: PODIUM_SPOT.angle }
            : { pos: AUDIENCE_SPOT.pos, target: AUDIENCE_SPOT.target, color: AUDIENCE_SPOT.color, power: AUDIENCE_SPOT.power * audience * (shot === 'e1' && E1_HOUSE.on ? E1_HOUSE.fill : 1), angle: AUDIENCE_SPOT.angle },
      singers: { lit: 0.08 * drop, punch: 0, sway: 0.3 },
      bulbs: 0.25 + 0.5 * audience + keep('bulbs'),
      chase: 0.2,
      haze: 1.15,
      tower: 0.15,
      signs: { yes: 1, applause, oooh: 0, onAir: 1 },
      audience: { house: 0.15 + 0.85 * audience, clap: t >= T.buzzer ? 1 : 0, hands: 0, rim: 1 },
    });
    // the podium spot's cone in the haze, so the empty podium sits in a visible shaft of light
    const pk = t >= T.next + 0.3 && t < T.all + 0.4 ? smooth(seg(t, T.next + 0.3, T.next + 0.6)) * (1 - smooth(seg(t, T.all, T.all + 0.4))) : 0;
    podiumBeam.pose({ pos: PODIUM_SPOT.pos, target: PODIUM_SPOT.target, color: new THREE.Color(PODIUM_SPOT.color), power: PODIUM_SPOT.power * pk, outer: PODIUM_SPOT.angle, inner: PODIUM_SPOT.angle * 0.5 }, PODIUM_BEAM_DENS, 0, -7);
    // the house's back wall: only E1 looks out over the audience at it (E's camera stands in front of it)
    houseBack.group.visible = shot === 'e1';
    // E1 turns round onto the house: the carved crowd in the seats, the silhouette people hidden
    crowd.group.visible = shot === 'e1';
    // (E1_HOUSE: the stage's spill on the house, E1 only)
    e1Spill.visible = shot === 'e1' && E1_HOUSE.on;
    e1Spill.intensity = E1_HOUSE.spill.power * audience;
    S.studio.audiencePeople(shot !== 'e1');
    if (shot === 'e1') crowd.update(t, { clapFrom: T.buzzer + E1_CROWD.clapLag, look: E1_CROWD.look });
    booth.group.visible = shot === 'a';
    // the needle moves only while the voice speaks (the envelope also carries the band's tail before "And")
    booth.update(voiceLevel(ctx.clock.audio.env, t) * smooth(seg(t, T.and - 0.04, T.and + 0.04)) * (1 - smooth(seg(t, T.folksEnd, T.folksEnd + 0.1))), cin.portrait);
    gradeStudio(cin, { exposure: 1.0, bloom: shot === 'c' ? C_GRADE.bloom : undefined });
    if (shot === 'c') cin.grade.halation = C_GRADE.halation;
    // the switch-off
    const tv = crtOff(t, T.laugh + OFF_LAG);
    squeezeCamera(cin, tv);
    gradeCrt(cin, tv);
  },
  hud(ctx, t) {
    const cin = ctx.cin;
    restoreCamera(cin);
    drawCrt(cin, crtOff(t, T.laugh + OFF_LAG));
  },
  shutter: (ctx, t) => (inWhip(t) ? C_WHIP.shutter : 0.4),
  samples: (ctx, t) => (inWhip(t) ? C_WHIP.samples : shotAt(t).s === 'c' ? 12 : shotAt(t).s === 'b' ? B_DOF.samples : 8),
  lyrics(ctx, t): LyricLook {
    const { s } = shotAt(t);
    // engraved type (the plaques in the foreground of B and D1) never sits under the read-along
    const place: LyricLook['place'] = s === 'b' || s === 'd1' || s === 'c' ? 'high' : 'low';
    // (A: off her dress, A_LYRIC)
    if (s === 'a' && !ctx.cin.portrait) return { voices: ANNOUNCER_VOICES, ...A_LYRIC.l, ...(A_WHOLE ? { wholeByFirst: true } : {}) };
    // (16:9 B: the band sits left of her, clear of her beehive at the right, B_LYRIC)
    if (!ctx.cin.portrait) return { voices: ANNOUNCER_VOICES, place, ...(s === 'b' ? { x: B_LYRIC.x, width: B_LYRIC.w } : {}) };
    return { voices: { ...ANNOUNCER_VOICES, lead: { ...ANNOUNCER_VOICES.lead, scale: PHONE_SIGNOFF_SCALE * (VOICES.voices!.spoken?.scale ?? 1) } }, place: s === 'b' ? B_LYRIC_P : place, ...(s === 'a' ? { ...A_LYRIC.p, ...(A_WHOLE ? { wholeByFirst: true } : {}) } : {}) };
  },
};
export default section;
