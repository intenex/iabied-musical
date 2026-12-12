import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { spokenLook } from '../look.ts';
import { SHARED } from '../copy.ts';
import { A_INTRO } from '../copy.ts';
import { Night, levelShot, ROW } from '../../../heroes/ld-night.ts';
import { Transformer, ldSurface } from '../../../heroes/ld-neon.ts';
import { Ladder, ladderShot } from '../../../heroes/ld-ladder.ts';
import { CompanySign, EnamelPlate, WorkLamp, lampOn, signShopReady } from '../../../heroes/ld-signs.ts';
import { Figure, climbAt } from '../../../heroes/ld-figures.ts';
import { clamp01, seg, smooth, easeInOutCubic, hit, hash } from '../../../kit/anim.ts';
import { introTimes, checkClimber, type IntroTimes } from './a-time.ts';
import { ease, mj, dip, kickAt } from './cam.ts';

/**
 * INTRO (0 → ≈31.57; builder A). THE NARRATOR, spoken, over a drone and a stomp. One colossal neon sign at night:
 * a row of AI companies' sign towers on the rainy rooftops (ld-night 'row'), each with its company's sign at its
 * foot (tower i wears SHARED.companies[i]: D's CompanySign) and a ladder of neon rungs (B's Ladder) rising into
 * black cloud. The hero ladder is tower 3 (x = −8): AI CORP.'s, the same company whose boss speaks at 68.78.
 *   S1  0 → STOMP (6.80)          THE ROOF BEFORE THE BREAKER: a low level lens on the wet roof at tower 3's foot;
 *                                 the only lights are the electrician's caged work lamp by the transformer (WORK_LAMP,
 *                                 on the house circuit), the transformer's red pilot lamp (A_INTRO.transformer) and
 *                                 AI CORP.'s electrodes glowing dull orange as its tubes warm (WARM), under a dim lit
 *                                 lid (LID, LID_LIGHT); slow push
 *   S2  STOMP → "Picture" − GLIDE_LEAD    THE BREAKER: every company sign strikes with its own stutter, a cascade out
 *                                 from tower 3 (CASCADE); the wet roof explodes with reflections; the ladders' dark
 *                                 glass rungs rise into cloud; the camera kicks on the stomp
 *   S3  "Picture" → "Every"(2)    "Picture every AI company on a ladder in the dark.": a level glide along the row
 *                                 to AI CORP.'s sign, which fills the frame on "company"; on "ladder" the camera
 *                                 tilts UP tower 3's ladder of dark glass rungs; "dark." nothing above but cloud
 *   S4  "Every"(2) → "And"        "Every rung up, a smarter AI.": rungs 1–4 strike upward one per beat, the blue
 *                                 SMARTER AI tags on "smarter"; "Every rung, more money.": the camera slides left
 *                                 to the PAYOUT column and the gold `$` crests light on "more" (rung i has i)
 *   S5  "And" → "First"           "And the top rung blows up the ladder, and everybody on Earth.": the crane up
 *                                 past dark rungs into the cloud; on "blows" a work lamp clicks on over the enamel
 *                                 DANGER plate (D's EnamelPlate, SHARED.danger); on "and" its rider plate
 *                                 (WHERE IS THE TOP RUNG? NOBODY KNOWS.); held ≥ 2.5 s
 *   S6  "First" → 31.57           "First rung: ten billion dollars.": cut (never a tilt down) to rung 1 at eye
 *                                 level; rung 1 strikes on "rung:", the PAYOUT sign `$10,000,000,000` on "ten",
 *                                 TOP RUNG? and its sputtering `??` on "billion", the `$` crest on "dollars.";
 *                                 the climber (C's Figure, AI CORP.) lights on "dollars." and steps onto rung 1 in
 *                                 the drum fill. Hook 1 inherits: rung 1, PAYOUT 1, TOP RUNG? 1, tag 1, `$` 1 lit.
 * Words: SHARED (companies, rungs, plates, danger) via A_INTRO (copy.ts). Times: a-time.ts › introTimes.
 * The camera rule: every target is level with the lens or above it (levelShot); cuts, never tilts down.
 */

// ---------------------------------------------------------------- tweakables
/** PAYOUT numerals above this rung are hidden until they strike (rungs past 4 are our arithmetic: B's ladder) */
const PAYOUT_GLASS = 4;
/** S4: a rung's PAYOUT strikes this long before its `$` crest */
const PAYOUT_LEAD = 0.05;
/** the hero tower (row index) */
const HERO = 3;
/** the transformer at tower 3's foot (tower-local: right of the sign, on the dunnage) */
const TRANSFORMER_AT = new THREE.Vector3(1.55, 0.42, 0.95);
/** the pilot lamp clicks on (s) */
const PILOT_ON = 0.35;
/** AI CORP.'s electrodes warm from WARM.t0 to the strike (0..1 ramp) */
const WARM = { t0: 1.4, peak: 0.85 };
/** S1: the low push at the tower's foot (tower-local camera positions, lens height). 9:16 (`p…`, round 3): the narrow
 *  frame must hold the whole AI CORP. sign (≈4.3 m wide with its arrow, x −2.0 … 2.3) as it strikes on the stomp:
 *  from 4 m it showed only "ORP" (review-a, 6.8–8.0), so the portrait push runs from ≈9 m to ≈7.7 m in front of it,
 *  aimed at its centre; the pilot lamp and the transformer's DANGER label sit under its right end */
const OPEN = { from: new THREE.Vector3(4.9, 0.72, 5.8), to: new THREE.Vector3(3.7, 0.72, 4.1), lookY: 1.05, fov: 38, exposure: 1.55, pfrom: new THREE.Vector3(0.55, 0.72, 9.7), pto: new THREE.Vector3(0.35, 0.72, 8.3), plook: new THREE.Vector3(0.17, 1.75, 0.6), pfov: 62 };
/** S1 holds this long past the stomp: AI CORP. strikes in front of the low lens before the cut to the wide (s) */
const OPEN_HOLD = 0.72;
/** S2: the company signs strike in a cascade out from the hero (s per tower away): the wide catches the far ones */
const CASCADE = 0.17;
/** S2: the wide of the row (world) and its push */
const WIDE = { pos: new THREE.Vector3(14, 0.95, 9.5), push: 1.6, target: new THREE.Vector3(-6, 3.4, -6.5), fov: 42, exposure: 1.35, ppos: new THREE.Vector3(9.5, 1.0, 7.5), ptarget: new THREE.Vector3(-10, 6.0, -6.5), pfov: 70 };
/** S3: the glide starts this long before "Picture" (the cut out of the wide) */
const GLIDE_LEAD = 0.3;
/** S3: glide from x0 (world) to the hero; distance to the sign at "company"; the tilt's top (ladder-local y) */
const GLIDE = { x0: -2, z0: 6, y: 2.0, signDist: 4.2, tiltTop: 12.0, fov: 46, pfov: 66 };
/** S3, the calm pass (2026-10-23): the glide is one min-jerk move from the cut to `settle` s after "company"; the
 *  tilt up the ladder starts `tiltLead` s before "ladder" and lands `tiltLand` s before "Every" (the cut), so it
 *  takes ≈2.8 s instead of 1.5; the lens backs off `back` m and rises `rise` m as it tilts, so the angle is smaller;
 *  `lookAhead` (m) is how far down the row the lens looks while it glides */
const GLIDE_CALM = { settle: 0.56, lookAhead: 6 };
/**
 * S3b, the image of the song (sweep 8): "on a ladder in the dark". A CUT `cut` s before "ladder" (the old tilt up the
 * ladder peaked at 42 px a frame and landed on a flat brown lid with the ladder running up it like a road) to a low
 * lens on the wet roof: AI CORP.'s tower near, the row beyond it, every ladder climbing into a lit lid of rolling cloud
 * (`CLOUD3B`, `LID.s3b`, `FINE`), an unlit climber black against it on each ladder (`UP_THERE`). One slow push and tilt.
 * Lens and aim in tower 3's ladder-local metres (`p…` = 9:16); `push` m along the view, `tilt` m the aim rises.
 */
const LADDER_SHOT = { cut: 0.12, pos: [-8.6, -1.9, 15.5], aim: [15.5, 9.2, -4], fov: 58, ppos: [-3.2, -2.0, 13.5], paim: [1.0, 10.2, 0], pfov: 70, push: 0.9, tilt: 0.7 };
const CLOUD3B = 16.5;
const FINE = 1;
/** cloud base (world y) per shot */
const CLOUD = { s1: 13.5, s2: 13.5, s3: 13.0, s4: 13.0, s5: 17.4, s6: 10.5 };
/** the city's sodium glow on the cloud's underside per shot (the towers' silhouettes read against it) */
const GLOW = { s1: 3.0, s2: 3.4, s3: 4.0, s4: 1.6, s5: 3.6, s6: 3.0 };
/** S3's tilt up the ladder lands under the cloud lid lit from below (ld-night `cloudLit`, as v1 F1 and the bridge's
 *  slide): the ladder's unlit lattice climbs black into a glowing ceiling and its top is lost in it (sweep 7: at the
 *  night's default the end of the tilt was dark steel on near-black) */
const LID = { s1: 1.7, s2: 1.7, s3: 2.2, s3b: 2.0, s5: 1.6, s6: 2.0 };
/** the lit lid's light on the roof, the tower, the transformer and the enamel per shot (ld-night `lidLight`, sweep 7;
 *  0 = none): the film opened on 7.5 s of near-black silhouettes (S1), and unlit white enamel read as black slabs (S5's
 *  DANGER plate and its rider before "blows", S3's and S6's plates). With it they read as paint and enamel at night
 *  under a glowing overcast; S5's lamp clicking on "blows" is still the reveal (several times brighter). S4 stays dark
 *  (the rungs strike out of the night) */
const LID_LIGHT = { s1: 0.5, s2: 0.5, s3: 0.5, s4: 0, s5: 0.75, s6: 0.5 };
/**
 * S4 UNDER ITS NEIGHBOURS' NIGHT (sweep 10, round 6b; 13.6-21.2, both aspects). S4 was the one intro shot under a lid
 * at 1 with no lid light and half the city's glow: three quarters of the frame was black round one blue rung box, the
 * cans flat slabs, between S3b's lit lid and S5's. It now stands under the same overcast as the shots either side of
 * it (S3b's lid, S1-S3's lid light, S5's glow): `lid` (ld-night `cloudLit`: the wet cans take the lid as a sheen with their seams, rivets and runs, the unlit
 * glass numerals catch it, the lattice stands against a blue-black sky), `lidLight` (the lid's light on paint and
 * steel) and `glow` (the city's sodium low on the horizon and in the far windows). The rungs still strike out of the
 * dark: a struck tube is hundreds of times the lid. `&s4night=0` = S4 as it was (`LID` 1, `LID_LIGHT.s4`, `GLOW.s4`);
 * QA: `&s4night=<lid>,<lidLight>,<glow>` tries other values without an edit.
 */
const S4_NIGHT = { lid: 2.0, lidLight: 0.5, glow: 3.6 };
function s4Night(): { lid: number; lidLight: number; glow: number } {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('s4night') : null;
  if (q === '0') return { lid: 1, lidLight: LID_LIGHT.s4, glow: GLOW.s4 };
  const v = q ? q.split(',').map(Number) : [];
  return v.length === 3 && v.every((x) => isFinite(x)) ? { lid: v[0], lidLight: v[1], glow: v[2] } : S4_NIGHT;
}
/** S1's key light (sweep 7): the electrician's caged work lamp (ld-signs WorkLamp) on a galvanised conduit post beside
 *  the transformer, on the house circuit, so it burns before the breaker throws: a low sodium key raking down across
 *  the transformer's stencilled face, its conduit, the puddle and the right end of AI CORP.'s can. `at` = the bulb
 *  (tower-local), the arm runs `+x` to the post; 9:16 `pat` (sweep 10, round 4): INSIDE the narrow frame, under the
 *  arrow's tip and to the right of the transformer, so the phone's opening has its key in the picture as 16:9 does
 *  (it stood just off the frame's right edge, `patOff`, and the phone opened on a near-black frame with one red dot;
 *  at `at` the bulb is cut in half by the edge as the push ends). `&lampin=0` puts it back off the frame. `scale` the
 *  lamp's size; `power` its light. Lit through the intro and pinned (it never drops out of the night's light set when
 *  the signs strike) */
const WORK_LAMP = { at: new THREE.Vector3(2.45, 1.1, 1.45), pat: new THREE.Vector3(2.0, 0.92, 1.45), patOff: new THREE.Vector3(3.3, 1.1, 1.9), scale: 1.2, power: 1.3 };
const lampInFrame = () => !(typeof location !== 'undefined' && location.search.includes('lampin=0'));
/** the skyline behind the row (ld-night `skyline`, sweep 7 #23): the far blocks right of the tower in S1 and behind
 *  the row in S2/S3 were flat grey boxes (the parts of them standing in the low cloud). With it on they fade upward
 *  into a thinner cloud, their windows lit in irregular rows and glowing through it, water tanks, bulkheads and masts
 *  on their roofs, red obstruction lights breathing slowly; 0 = the night's default */
const SKYLINE = 1;
/** S6: the climber's dark cut-out appears this long before he strikes on "dollars." (it stood in front of rung 1's tag) */
const CLIMBER_LEAD = 0.1;
/** S3 ("on a ladder in the dark"): someone already up there, an unlit figure on the hero ladder at this rung, black against
 *  the lit lid (sweep 8: the tilt climbed an empty ladder) */
const UP_THERE = { rungs: [5, 7, 4, 5, 6, 3, 7, 5], prung: 8, light: 0, level: 0.2 };
/** S5: the dark rungs above show their electrodes' embers on the way up (B's ladder `standby` 0..1) */
const S5_STANDBY = 0.55;
/** the embers from the breaker on (sweep 7): when AI CORP.'s breaker throws on the stomp, the hero ladder's dark rungs
 *  warm to `level` over `warm` s and stay through S2-S4, so S3's tilt climbs a faint ladder of paired embers into the
 *  lid ("a ladder in the dark": it was black steel between two black slabs) and S4's rungs strike out of them */
const EMBERS = { level: 0.55, warm: 0.9 };
/** S6 keeps S5's embers on the dark rungs (sweep 7: they went out on the cut, so "First rung:" opened on near-black
 *  for the 0.4 s before rung 1 struck and the ladder above it was gone); and its lid lit (ld-night `cloudLit`) */
const S6_STANDBY = 0.55;
/** S4: the frontal crane on the ladder (ladder-local camera z, y from → to), then the slide left to the PAYOUT column */
const RUNGS = { z: 4.6, y0: 1.4, y1: 3.1, slideX: -2.9, pslideX: -1.9, slideZ: 5.8, fov: 42, pfov: 62 };
/** S4, the calm pass: the slide left to the PAYOUT column starts `lead` s before the second "Every" and lands `land`
 *  s after "money" (one min-jerk move of ≈2.5 s; was 1.7 s) */
const RUNGS_CALM = { lead: 0.6, land: 0.7 };
/** S4: the `$` crests light one after another upward from "more" (s apart) */
const DOLLAR_STEP = 0.11;
/** S4: the SMARTER AI tags light one after another upward from "smarter" (s apart) */
const TAG_STEP = 0.08;
/** S5: the crane from the ladder up to the DANGER plate arrives by "blows" (it starts at "And") */
const CRANE = { dist: 5.2, pdist: 6.6, push: 0.45, fov: 38, pfov: 52, drop: 0.62, pdrop: 0.15 };
/** S5, the calm pass: the cut lands `rise` m below the plate's framing, `side` m right of it and `back` m further
 *  out, and the crane eases up onto it (min-jerk) from the cut to `land` s after "blows": a short, slow rise past the
 *  last dark rungs instead of a 9 m whip */
const CRANE_CALM = { rise: 2.2, side: 0.9, back: 0.9, land: 0.75 };
/** S5: the rider plate's lamp clicks this long after the second "and" */
const RIDER_LAG = 0.0;
/** S6: the climber's step onto rung 1 (the drum fill beat), and the push in. 9:16 ends on rung 1 and TOP RUNG? (x
 *  `pxTop`, `pdist` m out, `py` high) */
const S6 = { x: -1.35, y: 1.3, py: 1.9, dist: 7.9, pdist: 7.6, pxTop: 1.3, push: 0.5, fov: 40, pfov: 58 };
/**
 * S6 9:16 (sweep 2026-10-30 #17): it opens on rung 1 AND the whole PAYOUT plate (ladder-local x, height, distance:
 * high enough that AI CORP.'s sign stays under the frame), so rung 1 strikes in frame on "rung:" and $10,000,000,000
 * sputters on whole on "ten"; then ONE eased move (pan, crane and push together) from `after` s past "billion" to the
 * drum fill, landing on rung 1 and TOP RUNG? as the climber steps on. (It opened on the dark plate alone, so "First
 * rung:" sat on near-black for 1.6 s and rung 1 struck off the right edge, and it panned away while the number lit.)
 * Sweep 8: that move peaked at 47 px a frame; it is a CUT now. Sweep 9 (critic #1): the cut was on "billion", so the
 * number was whole for two frames and gone for "billion dollars." (a hop between two framings of one subject). The
 * cut is now `cutLag` s after "dollars." ends, on the drum fill's first hit: the lit $10,000,000,000 holds through the
 * whole line, and in 9:16 TOP RUNG? strikes on the cut (16:9 keeps it on "billion").
 */
const S6_P_WAS = { x: -2.4, y: 3.4, d: 10.5, cutLag: 0.05 };
/** Round 8 (critic 8 #3): rung 1 and then the film's first climber stood on the frame's right edge (the rung's post
 *  and his shoulder a few pixels in). The lens stands 0.6 m further back and aims 0.1 m right, so the rung and the
 *  climber stand a hand in from the edge with the whole $10,000,000,000 row beside them; 0.3 m higher, so AI CORP.'s
 *  sign still stays under the frame. `?pframe=0` = `S6_P_WAS` */
const PFRAME_ON = !(typeof location !== 'undefined' && location.search.includes('pframe=0'));
const S6_P = PFRAME_ON ? { x: -2.3, y: 3.7, d: 11.1, cutLag: 0.05 } : S6_P_WAS;
/** 9:16 S6's cut, from the words (sweep 9) */
const s6Cut = () => T.dollarsEnd + S6_P.cutLag;
/** the breaker's flash on the stomp (grade.flash): 0.12 lifted the whole dark frame to grey for two frames (it read
 *  as a glitch); the sign striking is the light now, the flash only a breath of it */
const STOMP_FLASH = 0.035;
/** the DANGER plates' size (m) */
const PLATE = { w: 1.55, h: 1.06, riderH: 0.5, gap: 0.42 };

// ---------------------------------------------------------------- state
let night: Night;
const ladders: Ladder[] = [];
const signs: CompanySign[] = [];
let transformer: Transformer;
let danger: EnamelPlate;
let rider: EnamelPlate;
let climber: Figure;
const upThere: Figure[] = [];
let workLamp: WorkLamp;
/** the work lamp and its post (origin = the bulb; placed per aspect in update, the post reaching down to the roof) */
const lampRig = new THREE.Group();
let lampPost: THREE.Mesh;
let lampFoot: THREE.Mesh;
/** the post's top above the bulb (m) */
let postTop = 0;
let T: IntroTimes;

/** which shot is on screen at the frame's time */
function shotAt(ft: number) {
  if (ft < T.stomp + OPEN_HOLD) return 1;
  if (ft < T.picture - GLIDE_LEAD) return 2;
  if (ft < T.every2 - 0.12) return 3;
  if (ft < T.and4 - 0.05) return 4;
  if (ft < T.first - 0.06) return 5;
  return 6;
}

const W = (o: THREE.Object3D, x = 0, y = 0, z = 0) => o.localToWorld(new THREE.Vector3(x, y, z));

function camera(ctx: SectionCtx, sub: SubFrame, shot: number) {
  const cin = ctx.cin;
  const P = cin.portrait;
  const t = sub.t;
  const tw = night.tower(HERO);
  const lad = ladders[HERO];
  if (shot === 1) {
    const u = easeInOutCubic(seg(t, 0, T.stomp));
    const pl = (P ? OPEN.pfrom : OPEN.from).clone().lerp(P ? OPEN.pto : OPEN.to, u);
    // the breaker: a jolt as the stomp lands and the sign strikes
    pl.add(dip(kickAt(t, T.stomp, 0.2), 0.035));
    const pos = W(tw.group, pl.x, pl.y, pl.z);
    const tgt = P ? W(tw.group, OPEN.plook.x, OPEN.plook.y, OPEN.plook.z) : W(tw.group, TRANSFORMER_AT.x - 0.2, OPEN.lookY, TRANSFORMER_AT.z);
    levelShot(cin, pos, tgt, { fov: P ? OPEN.pfov : OPEN.fov, aperture: 0.012 });
    return;
  }
  if (shot === 2) {
    const u = easeInOutCubic(seg(t, T.stomp + OPEN_HOLD, T.picture));
    const pos = (P ? WIDE.ppos : WIDE.pos).clone().add(new THREE.Vector3(-WIDE.push * u * 0.6, 0.25 * u, -WIDE.push * u));
    levelShot(cin, pos, P ? WIDE.ptarget : WIDE.target, { fov: P ? WIDE.pfov : WIDE.fov, aperture: 0.03 });
    return;
  }
  if (shot === 3 && sub.frameT >= T.ladder - LADDER_SHOT.cut) {
    // S3b: one slow push and tilt, from the cut to the next cut
    const u = ease(t, T.ladder - LADDER_SHOT.cut, T.every2);
    const p0 = W(lad.group, ...((P ? LADDER_SHOT.ppos : LADDER_SHOT.pos) as [number, number, number]));
    const a0 = W(lad.group, ...((P ? LADDER_SHOT.paim : LADDER_SHOT.aim) as [number, number, number]));
    const pos = p0.clone().addScaledVector(a0.clone().sub(p0).normalize(), LADDER_SHOT.push * u);
    levelShot(cin, pos, a0.add(new THREE.Vector3(0, LADDER_SHOT.tilt * u, 0)), { fov: P ? LADDER_SHOT.pfov : LADDER_SHOT.fov, aperture: 0.01, focus: pos.distanceTo(W(lad.group, 0, 6, 0)) });
    return;
  }
  if (shot === 3) {
    const sign = signs[HERO];
    const sc = W(tw.footFrame, 0, sign.height * 0.5, 0);
    const front = sc.clone().add(new THREE.Vector3(0, GLIDE.y - sc.y, GLIDE.signDist + (P ? 2.4 : 0)));
    const g = ease(t, T.picture - GLIDE_LEAD, T.company + GLIDE_CALM.settle);
    const start = new THREE.Vector3(GLIDE.x0, GLIDE.y, GLIDE.z0);
    const pos = start.clone().lerp(front, g);
    // look along the row toward the hero while gliding
    const along = new THREE.Vector3(sc.x - GLIDE_CALM.lookAhead * (1 - g), Math.max(GLIDE.y, sc.y), sc.z);
    levelShot(cin, pos, along, { fov: P ? GLIDE.pfov : GLIDE.fov, aperture: 0.02, focus: pos.distanceTo(sc) });
    return;
  }
  if (shot === 4) {
    const climb = smooth(seg(t, T.every2, T.every3 + 0.4));
    const slide = ease(t, T.every3 - RUNGS_CALM.lead, T.money + RUNGS_CALM.land);
    const ly = RUNGS.y0 + (RUNGS.y1 - RUNGS.y0) * climb;
    const sx = P ? RUNGS.pslideX : RUNGS.slideX;
    const pos = W(lad.group, sx * slide * 0.85, ly, RUNGS.z + (RUNGS.slideZ - RUNGS.z) * slide + (P ? 5 : 0));
    const tgt = W(lad.group, sx * slide, ly + 0.9, 0);
    const kick = kickAt(t, T.stomp2, 0.16);
    pos.add(dip(kick, 0.03));
    levelShot(cin, pos, tgt, { fov: P ? RUNGS.pfov : RUNGS.fov, aperture: 0.02 });
    return;
  }
  if (shot === 5) {
    const pc = W(tw.dangerFrame, 0, -(PLATE.riderH + PLATE.gap) / 2, 0);
    const d = P ? CRANE.pdist : CRANE.dist;
    // one slow crane up onto the plate's framing (the calm pass: it starts near, rises CRANE_CALM.rise, lands
    // after "blows"), then the slow push
    const rise = ease(t, T.and4 - 0.05, T.blows + CRANE_CALM.land);
    const push = mj(seg(t, T.blows, T.first));
    // ends level with the rider plate, the DANGER plate above it: both clear of the low lyric
    const endY = pc.y - (P ? CRANE.pdrop : CRANE.drop);
    const y = endY - CRANE_CALM.rise * (1 - rise);
    const x = pc.x + 0.35 + CRANE_CALM.side * (1 - rise);
    const pos = new THREE.Vector3(x, y, pc.z + d + CRANE_CALM.back * (1 - rise) - CRANE.push * push);
    // looking up at the dark plate all the way (the camera rule: up or level), so the lamp's click is a reveal
    const tgt = new THREE.Vector3(pc.x + 0.2 * (1 - rise), Math.max(y, y + (pc.y + 0.25 - y) * (1 - rise)), pc.z);
    levelShot(cin, pos, tgt, { fov: P ? CRANE.pfov : CRANE.fov, aperture: 0.015, focus: pos.distanceTo(pc) });
    return;
  }
  // S6: rung 1 at eye level, PAYOUT and TOP RUNG? either side (portrait: opens on rung 1 and PAYOUT, then one move to
  // rung 1 and TOP RUNG? for the climber's step)
  const u = smooth(seg(t, T.first, T.hook1));
  const pan = sub.frameT >= s6Cut() ? 1 : 0;
  const x = P ? S6_P.x + (S6.pxTop - S6_P.x) * pan : S6.x;
  const d = (P ? S6_P.d + (S6.pdist - S6_P.d) * pan : S6.dist) - S6.push * u;
  const y = P ? S6_P.y + (S6.py - S6_P.y) * pan : S6.y;
  const pos = W(lad.group, x, y, d);
  const tgt = W(lad.group, x, y + 0.25, 0);
  levelShot(cin, pos, tgt, { fov: P ? S6.pfov : S6.fov, aperture: 0.02, focus: d });
  void ladderShot;
}

const section: CinemaSection = {
  async setup(ctx) {
    await signShopReady();
    T = introTimes(ctx);
    night = await Night.create(ctx.cin, { layout: 'row' });
    ctx.group.add(night.group);
    night.towers.forEach((tw, i) => {
      const l = new Ladder({ env: ctx.cin.envMap, seed: i });
      tw.ladderFrame.add(l.group);
      ladders.push(l);
      const c = A_INTRO.companies[i % A_INTRO.companies.length];
      const s = new CompanySign({ name: c.name, sub: 'sub' in c ? c.sub : undefined, seed: i });
      tw.footFrame.add(s.group);
      signs.push(s);
    });
    const hero = night.tower(HERO);
    transformer = await Transformer.create({ label: A_INTRO.transformer, id: 'ladder/intro/transformer' });
    transformer.group.position.copy(TRANSFORMER_AT);
    hero.group.add(transformer.group);
    // the work lamp on its conduit post (WORK_LAMP): the arm turned to run +x to the post, which stands on the roof
    const k = WORK_LAMP.scale;
    workLamp = new WorkLamp({ scale: k, power: WORK_LAMP.power });
    workLamp.pin = true;
    workLamp.group.rotation.y = -Math.PI / 2;
    lampRig.add(workLamp.group);
    const galv = ldSurface({ color: '#5d6166', rough: 0.4, metal: 0.6, wet: 0.5 });
    const px = 0.32 * k + 0.012;
    postTop = 0.13 * k + 0.06;
    lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 1, 10), galv);
    lampPost.position.x = px;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 10), galv);
    cap.position.set(px, postTop + 0.01, 0);
    lampFoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.16), galv);
    lampFoot.position.x = px;
    lampRig.add(lampPost, cap, lampFoot);
    hero.group.add(lampRig);
    danger = await EnamelPlate.create({ id: 'ladder/intro/danger', style: 'danger', head: A_INTRO.danger.head, lines: A_INTRO.danger.lines, width: PLATE.w, height: PLATE.h });
    hero.dangerFrame.add(danger.group);
    rider = await EnamelPlate.create({ id: 'ladder/intro/danger-rider', style: 'notice', lines: A_INTRO.danger.rider, width: PLATE.w, height: PLATE.riderH, maxLines: 1, seed: 7, lampSide: 'bottom' });
    rider.group.position.set(0, -(PLATE.h + PLATE.riderH) / 2 - PLATE.gap, 0);
    hero.dangerFrame.add(rider.group);
    climber = new Figure({ role: 'climber', name: A_INTRO.companies[HERO].name, ladder: ladders[HERO], seed: HERO });
    ctx.group.add(climber.group);
    ladders.forEach((l, i) => {
      const f = new Figure({ role: 'climber', ladder: l, seed: i + 21, poses: ['stop'], light: UP_THERE.light });
      upThere.push(f);
      ctx.group.add(f.group);
    });
  },

  update(ctx, sub) {
    const ft = sub.frameT;
    const shot = shotAt(ft);
    camera(ctx, sub, shot);
    const s3b = shot === 3 && ft >= T.ladder - LADDER_SHOT.cut;
    const cloud = s3b ? CLOUD3B : [0, CLOUD.s1, CLOUD.s2, CLOUD.s3, CLOUD.s4, CLOUD.s5, CLOUD.s6][shot];
    const n4 = s4Night();
    const lid = s3b ? LID.s3b : [1, LID.s1, LID.s2, LID.s3, n4.lid, LID.s5, LID.s6][shot];
    const lidLight = [0, LID_LIGHT.s1, LID_LIGHT.s2, LID_LIGHT.s3, n4.lidLight, LID_LIGHT.s5, LID_LIGHT.s6][shot];
    night.update(ctx.cin, sub.t, { frameT: ft, cloudBase: cloud, glow: [0, GLOW.s1, GLOW.s2, GLOW.s3, n4.glow, GLOW.s5, GLOW.s6][shot], cloudLit: lid, lidLight, skyline: SKYLINE, cloudFine: s3b ? FINE : 0 });
    const la = ctx.cin.portrait ? (lampInFrame() ? WORK_LAMP.pat : WORK_LAMP.patOff) : WORK_LAMP.at;
    lampRig.position.copy(la);
    lampPost.scale.y = la.y + postTop;
    lampPost.position.y = postTop - (la.y + postTop) / 2;
    lampFoot.position.y = 0.006 - la.y;
    workLamp.setLevel(1);
    const off = T.blows; // the premise's rungs go dark while the camera is up at the DANGER plate
    ladders.forEach((l, i) => {
      if (i !== HERO) {
        l.update(ctx.cin, sub.t, { frameT: ft, rungs: 0, payout: 0, top: 0, tags: 0, dollars: 0, payoutGlass: PAYOUT_GLASS, standby: s3b ? EMBERS.level : 0 });
        return;
      }
      const pre = ft < off;
      l.update(ctx.cin, sub.t, {
        frameT: ft,
        standby: shot === 5 ? S5_STANDBY : shot === 6 ? S6_STANDBY : EMBERS.level * smooth(seg(ft, T.stomp, T.stomp + EMBERS.warm)),
        payoutGlass: PAYOUT_GLASS,
        rungs: pre ? T.rungBeats : [T.rung1],
        tags: pre ? [0, 1, 2].map((k) => T.smarter + k * TAG_STEP).concat([T.rungBeats[3]]) : [T.rung1 + 0.1],
        dollars: pre ? [0, 1, 2, 3].map((k) => T.more + k * DOLLAR_STEP) : [T.dollars],
        // "more money": each rung's PAYOUT strikes with its `$`, up the column (the premise's numbers; they go dark at
        // "blows" with the rungs, and rung 1 strikes again in S6). Sweep 8: S4 showed unlit digits and a few dollar signs
        payout: pre ? [0, 1, 2, 3].map((k) => T.more + k * DOLLAR_STEP - PAYOUT_LEAD) : [T.ten],
        // TOP RUNG? on "billion"; 9:16 is on the PAYOUT plate until S6's cut after "dollars.", so it strikes there
        top: pre ? [] : [ctx.cin.portrait ? s6Cut() : T.billion],
      });
    });
    signs.forEach((s, i) => {
      const on = T.stomp + Math.abs(i - HERO) * CASCADE + hash(i * 3.7) * 0.03;
      // the hero's electrodes warm in the dark before the breaker
      const w = i === HERO && ft < on ? WARM.peak * smooth(seg(ft, WARM.t0, on)) : 0;
      s.update(ft, { on, cin: ctx.cin, warm: w });
    });
    const pilot = ft < PILOT_ON ? 0 : ft < PILOT_ON + 0.12 ? (Math.floor((ft - PILOT_ON) * 40) % 2 ? 0.3 : 1) : 1;
    transformer.update({ pilot });
    danger.update(ft, { lamp: lampOn(ft, T.blows), level: 1 });
    rider.update(ft, { lamp: lampOn(ft, T.and4b + RIDER_LAG), level: 1 });
    // the climber: lights on "dollars.", steps onto rung 1 on the drum fill
    const c = climbAt(ft, [T.fill], { from: 0, first: 'L', rest: 'stand', settle: Infinity });
    climber.update(ctx.cin, sub.t, { ft, pose: c.pose, motion: c.motion, ladder: ladders[HERO], rung: c.rung, strikeAt: T.dollars });
    climber.group.visible = shot === 6 && ft >= T.dollars - CLIMBER_LEAD;
    upThere.forEach((f, i) => {
      f.group.visible = s3b;
      if (s3b) f.update(ctx.cin, sub.t, { ft, pose: 'stop', ladder: ladders[i], rung: ctx.cin.portrait && i === HERO ? UP_THERE.prung : UP_THERE.rungs[i], level: UP_THERE.level });
    });
    if (shot === 6) checkClimber('intro/climber', sub.t, climber, ladders[HERO], c.rung);
    // the grade: very dark, deep blacks; the breaker's flash of exposure on the stomp
    const g = ctx.cin.grade;
    g.exposure = shot === 1 ? OPEN.exposure : shot === 2 ? WIDE.exposure : 1.0;
    g.bloom = 0.42;
    g.bloomRadius = 0.85;
    g.halation = 0.3;
    g.vignette = 0.42;
    g.grain = 0.055;
    g.contrast = 1.08;
    g.flash = STOMP_FLASH * hit(ft, T.stomp, 0.09);
    g.flashColor = [1, 0.9, 0.8];
  },

  lyrics(ctx, t) {
    const s = T ? shotAt(t) : 3;
    const look = spokenLook(ctx.cin.portrait); // the spoken intro's enamel plate, capped in 9:16 (look.ts)
    if (s === 5) return { ...look, place: 'low' };
    return { ...look, place: 'high' };
  },
};
export default section;
void clamp01;
