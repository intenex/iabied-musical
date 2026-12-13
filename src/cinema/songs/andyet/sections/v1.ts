import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import type { SubFrame } from '../../../cinema.ts';
import { frameMarks, HUD } from '../../../hud.ts';
import { seg, smooth, easeInOutCubic, easeOutBack, easeOutExpo, hit, lerp, shake, spring } from '../../../kit/anim.ts';
import { getGodTable, attachGodTable, GT, SEAT_ANGLE, maskRest, type GodTable, type GodId, type MaskPose } from '../../../heroes/godtable.ts';
import { cardsReady, ObjectionCard, Hand, HAND_POSES, mixPoseDigits, nudgePose, slapMotion, CARDS_LIGHT, type CardFront, type CardBack, type HandPose } from '../../../heroes/cards.ts';
import { lowPassHand, tipSurfaceLocal } from '../../../heroes/cards-hand.ts';
import { knock, minJerk, move, reach, stagger } from '../../../kit/motion.ts';
import { boundsBox, contactCheck, handForPoint, planeBox, type Box } from '../../../kit/contact.ts';
import { v1Times, type V1Times } from './v1-time.ts';
import { buildCast, poseCast, spotOf, candleClear, frameSpan, treeFrame, treeLight, GODS6, type Cast } from './v1-stage.ts';
import { TruckGhost, Lens } from './v1-props.ts';
import { MoonMist, MOONMIST } from '../../../heroes/ay-moonmist.ts';
import { chip, ringCallout, footnote } from './v1-hud.ts';
import { V1 } from '../copy.ts';

/**
 * VERSE 1 · 35.60–56.86 · "Every god has a weapon" (storyboard-02 VERSE 1).
 * Book: Ch. 1's opening parable (the gods' game; each god's creature has a
 * built-in weapon; the hominid-god's has none, only a brain).
 *
 * Shots (each cut lands CUT_LEAD before its line's first word):
 *   A  "Tiger-god got claws, redwood-god got height": under each god's mask
 *      as it lights; the bronze tiger's claws spring out on "claws"; the
 *      redwood shoots up 3× on "height" and the camera rises with it.
 *   B  "Scorpion-god got poison, and he's itching for a fight": the
 *      obsidian scorpion coils and strikes on "poison" (venom drop glints),
 *      jabs again on "fight".
 *   C  "Whale-god got a brain the size of a pickup truck": the brain lights
 *      inside the lapis whale on "brain"; a blueprint pickup truck balloons
 *      out of its head on "size… pickup", then deflates to the real brain on
 *      "truck": "(really ≈ 8 kg · 6× yours)".
 *   D  "Bacteria-god been winning since the world was muck": the colony
 *      creeps off its dish across the table like frost: PLAYING FOR 3.5
 *      BILLION YEARS.
 *   E  "Then they look at my apes: no armor, no fangs, no stings": from the
 *      ape's square, every mask turns to look down at us; then the gods' brass
 *      lens swings over the tiny ape.
 *   F  "Skinny little primates, don't got any of the things": the inventory
 *      card (C's ObjectionCard) slides in beside the ape; SIZE SMALL, CLAWS 0,
 *      SHELL 0, POISON 0 land on "little", "got", "any", "things".
 *   G  "Smallpox-god laughing, 'I infect 'em and they die'": the smallpox mask
 *      laughs over its pulsing lantern-virion; footnote: artistic license.
 *   H  "…and they die" / "I said 'For now.' The trick's the brain behind
 *      their eyes.": the ape piece sags; the ape-god's gold-ringed hand (C's)
 *      taps its head on "now"; on "brain" the brain lights up inside as
 *      engraved wiring.
 *
 * Words: copy.ts (V1). Edit map: ../EDIT.md.
 * Word times: v1-time.ts. Staging (where pieces stand): v1-stage.ts.
 */

// ---------------------------------------------------------------- tuning (seconds unless noted)
/** each cut lands this long before its line's first word */
const CUT_LEAD = 0.1;
/** a mask lights over this long from its god's name */
const MASK_IN = 0.22;
/** shot A: the cut from the tiger to the redwood lands this long before "redwood-god" */
const WHIP_LEAD = 0.08;
/** claws spring out over this long from "claws" (a small lead so they are out on the word) */
const CLAW_LEAD = 0.06;
const CLAW_DUR = 0.18;
/** the redwood shot: camera distance (m) from the tree before and after it grows */
const RW_D0 = 1.45;
const RW_D1 = 2.15;
/** the redwood shot looks across the tree at this sideways angle (fraction of the distance) so its god's mask stands clear of the crown */
const RW_SWING = 0.42;
/** the redwood grows over this long from "height" (spring overshoot) */
const GROW_DUR = 0.34;
/**
 * the moon mist behind the redwood (sweep 10, lift 2; heroes/ay-moonmist.ts holds its colour, height and break-up): low mist
 * out in the hall, lit by the moon from behind, so the tree doesn't stand in a black void and its cold rim light has a source.
 * `amount` = how bright in the redwood's shot (0 = none; `?mist=0` on the URL shows the film without it). `side` = where its
 * brightest part sits: radians round the hall to the side of straight behind the tree as the camera sees it (+ = camera
 * right, the side the rim light comes from). It is fixed for the whole shot: nothing in it moves.
 * `clear` / `clearTall` (16:9 / 9:16) = [from, to], heights in the frame from its top (0..1): the mist is absent below `from`
 * and whole above `to`, so nothing new is lit behind the lyric line (it sits between 0.74 and 0.88 in this shot).
 * `height` / `heightTall` = how fast it thins upward (m to fall to about a third): the tall frame looks further up the hall.
 * THE TIGER'S PART of the shot (sweep 10, round 3: 35.6 to the cut to the redwood; the small gold tiger and its god's mask
 * stood in an empty black frame): the same bank, straight behind the tiger and its god as the camera looks out from the
 * table, so the mask and the hall's columns stand against a dim moonlit haze. `tiger` = how bright there (lower than the
 * redwood's: the candle-lit piece and the mask must stay the brightest things; 0 = none, and `?tmist=0` on the URL shows
 * the film without it), `tigerSide` = as `side`, `tigerHeight` / `tigerHeightTall` = as `height` (this camera looks up at
 * the mask, so the bank must reach higher). It stands still for the whole part: its place comes from the tiger's square.
 */
const MIST = { amount: 2.6, side: 0.32, clear: [0.7, 0.46] as const, clearTall: [0.7, 0.46] as const, height: 4.2, heightTall: 8, tiger: 1.3, tigerSide: 0.22, tigerHeight: 6.5, tigerHeightTall: 9 };
const TIGER_MIST_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('tmist') !== '0';

/**
 * ROW CLEARANCE (sweep 10 round 6, critic4 defect 4). In the god shots the gold piece stood at the read-along row's own
 * height (0.86 of the frame; two rows from 0.80 in 9:16), so the row lay across the piece and its podium. The podium's
 * foot now sits above the row and the row lies on the bare lacquer under it. `?rowclear=0` shows the before.
 *  - `wide`, `wideP`: the foot's height in the god wides, 0 top .. 1 bottom (were 0.86, 0.82)
 *  - `tree`, `treeP`: the redwood's foot (were 0.9, 0.88)
 *  - `drop`, `dropP`: how much lower the closes aim, in metres (the piece rises in the frame; 0 = the old closes)
 */
const ROW_CLEAR_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('rowclear') !== '0';
const ROW_CLEAR = ROW_CLEAR_ON
  ? { wide: 0.79, wideP: 0.775, tree: 0.79, treeP: 0.775, drop: 0.06, dropP: 0.085 }
  : { wide: 0.86, wideP: 0.82, tree: 0.9, treeP: 0.88, drop: 0, dropP: 0 };
/** shot B: the close frame slides this far (m) toward the scorpion's head so the chelae are in */
const SCORPION_SHIFT = 0.06;
/** the scorpion coils this long before "poison" and snaps on it */
const STRIKE_LEAD = 0.28;
/**
 * shot C, the whale and its truck (sweep 10 round 8, critic8 defect 8): round 6's ROW_CLEAR stopped one shot short of it,
 * so the row lay across the whale's podium and "truck", the punchline, on the hologram's white wheel glow. The god wide
 * now stands the podium's foot above the row (ROW_CLEAR.wide), and the close and the pull-back to the truck aim lower by
 * `close` / `wide` metres (`...P` in 9:16; 0 = the old aim), so podium and wheels stand above the row. Keep `close` and
 * `wide` near each other: their difference is extra tilt in the fast pull-back (9:16 at 0.09 / 0 whipped at 143 px a
 * frame where it had 130, and the push before it gained a three-frame whip; 0.06 / 0.06 moves as before). `shade` is the
 * soft graduated shade under the row during 16:9's pull-back, where the wheels' reflections lie (from/to = fractions of
 * the frame's height, k = the black at the foot; k 0 = none). `?truckrow=0` shows the before.
 */
const TRUCK_ROW_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('truckrow') !== '0';
const TRUCK_ROW = { close: 0.155, closeP: 0.06, wide: 0.15, wideP: 0.06, shade: { from: 0.74, to: 0.86, k: 0.6 } };
/**
 * shot C, 9:16: the push from the whale god's wide to its close (sweep 10 round 8, second builder). TRUCK_ROW's lower aim gave the
 * push more zoom, and its peak went from about 91 to 103 px a frame (three frames over a cut's speed). The push now starts
 * `leadP` s sooner and lands `tailP` s later, the same easing: the peak is back under 91. `?whalepush=0` shows the before.
 */
const WHALE_PUSH_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('whalepush') !== '0';
const WHALE_PUSH = { leadP: 0.1, tailP: 0.05 };
/** shot C: the truck balloons from "size" to "pickup"; it deflates over TRUCK_OUT from "truck" */
const TRUCK_OUT = 0.3;
/** shot C holds this long into the bacteria line (so the correction can be read), then cuts to D */
const C_HOLD = 0.5;
/** the correction stays on screen this long after "truck" (into shot D) */
const CORRECTION_HOLD = 1.35;
/** the truck's length in metres at full balloon (the whale piece is ~0.37 m) */
const TRUCK_LEN = 0.95;
/** shot E: the masks swing from the board to the ape over LOOK_DUR, starting LOOK_LEAD before "look" */
const LOOK_LEAD = 0.1;
const LOOK_DUR = 0.45;
/** shot E1, the over-the-shoulder: the camera this far behind the ape (outward), to its side and above the tile (m) */
const OTS_BACK = 0.17;
const OTS_SIDE = 0.06;
const OTS_Y = 0.1;
/** shot E: the POV on the masks lasts until this long before "apes"; the lens swings in over LENS_IN */
const POV_END_LEAD = 0.06;
/**
 * round 9, second run (critic9 defect 3): shot E1, the over-the-shoulder (46.34 to the lens's cut before "apes"): "Then they
 * look at my apes: / no armor..." lay across the legs of the see-through gold ape it is about. A block beside it would jump
 * at the cut, so a soft graduated shade lies under the row for this shot only, as the truck line and the redwood taunts
 * have: none at `from`, `k` black by `to` (fractions of the frame's height; `P` = 9:16), held to the foot.
 * `?apeshade=0` shows the before.
 */
const APE_SHADE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('apeshade') !== '0';
const APE_SHADE = { from: 0.6, to: 0.84, k: 0.62, fromP: 0.66, toP: 0.84, kP: 0.62 };
const LENS_IN = 0.35;
/** the lens: radius in metres (the ape piece is ~0.23 m tall) and its distance in front of the ape toward the camera */
const LENS_SIZE = 0.15;
const LENS_GAP = 0.14;
/** shot F: the inventory card lands this long after "skinny" */
const CARD_LAND_AFTER = 0.12;
/** shot G: the pull from the laughing mask down to its virion starts G_TILT_LEAD before "infect" and lands G_TILT_LAND
 *  after it (s), on a min-jerk ease. mv-cam-c (window 4, the user's calm-over-busy rule): was 0.35 on a cubic ease (its
 *  peak 3x the mean), a 0.45 s whip-tilt (341 px/f 16:9, 457 9:16) that read as a jolt; the creep toward the mask also
 *  jumped to its end in one frame as the tilt began */
const G_TILT_LEAD = 0.6;
const G_TILT_LAND = 0.1;
/** shot H starts this long before "die" (the ape sags on the word) */
const SAG_LEAD = 0.25;
/** the tap: the hand arrives over TAP_IN before "now", touches on the word, leaves over TAP_OUT */
const TAP_IN = 0.42;
const TAP_OUT = 0.5;
/**
 * the tap on the crown (kit/motion.ts knock): the index hovers TAP.from above it, rises TAP.lift with the wrist
 * cocking TAP.cock (radians), strikes on "now" (the knuckles give, the other fingers trail), rebounds and settles
 * TAP.rest above it before the hand leaves (metres); TAP.reach: the hand swings in over this long before the rise
 */
const TAP = { from: 0.025, lift: 0.035, cock: 0.08, force: 0.6, rest: 0.015, reach: 0.4, strike: 0.14, hang: 0.02, liftDur: 0.26, recoil: 0.2 };
/** the crown: this far above the skull's centre (the piece's 'brain' anchor; piece units); also the skull's probe box half-size.
 *  (sweep 7: at 0.03 the pad stopped ~3 mm over the skull, a near-miss at full size in both aspects; 0.021 knocks the crown) */
const CROWN = 0.021;
/**
 * the hand's light in shot H (heroes/cards-light.ts CARDS_LIGHT; the gold-ringed hand and the cards): the film's default
 * key comes from the far side of the table, so this camera saw the ape-god's hand as an unlit navy silhouette (sweep 7).
 * In H the key comes from the camera's side, high and a little to the side (KEY: units of -out, up, side), as warm as the
 * intro's 'bag' tap, with the blue rim behind it (RIM); every other shot, and the pre-chorus, keeps the rig as it was
 * (releaseHandKey).
 */
const H_LIGHT = { key: [0.55, 0.85, 0.35] as const, rim: [0.7, 0.45, -0.35] as const };
/** the rig's key and rim directions as they were before shot H turned them (other shots and the pre-chorus keep them) */
let heldKey: { key: THREE.Vector3; rim: THREE.Vector3 } | null = null;
/**
 * round 9 (the purity audit, out/review/mv10/critic9/purity.md): the cards' rig (CARDS_LIGHT) is one module-wide set of
 * uniforms. v1 and the pre-chorus set only its time and flare, so their cards were lit by whatever the last frame drawn
 * before had left there (the intro's hand key in a straight run; the module's default rig in a chunk that starts here),
 * and H's turned key was held in a module variable (`heldKey`). With this on, v1 and the pre-chorus put the whole rig
 * back to its default (`CARDS_LIGHT.reset()`) at the top of every update and shot H sets its key and rim from there:
 * every frame is a pure function of film time, the look a fresh chunk always had. `?cardpure=0` shows the before.
 */
export const CARD_PURE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('cardpure') !== '0';
/** put back the card rig's key and rim directions that shot H turned (v1's other shots, and pre.ts at its start) */
export function releaseHandKey() {
  if (!heldKey) return;
  CARDS_LIGHT.set({ keyDir: heldKey.key, rimDir: heldKey.rim });
  heldKey = null;
}
/** shot H ends this close to the ape's head (m) so the wiring reads */
const BRAIN_CLOSE = 0.14;
/** the brain lights over this long from "brain" */
const BRAIN_IN = 0.3;
/** how bright the brain gets (0..1): the wiring glimpsed through the skull; at 1 the crown lit as a pale cap (sweep 8) */
const BRAIN_PEAK = 0.7;
/** the whale's and the bacteria's chips: their scale (13 px × this) and the gap between the whale's two rows (× the scale). Sweep 8: at 1.3-1.5 the gag's correction was too small on a phone */
const CHIP_K = { l: 1.75, p: 2.05 };
const CHIP_GAP = 24;
/** the rim light on the piece whose god is talking (0..1) */
const TALK_GLOW = 0.2;
/** card and hand sizes on the table (metres per card unit) */
const CARD_SCALE = 0.3;
const HAND_SCALE = 0.19;
/** the grade */
const GRADE = { bloom: 0.42, bloomRadius: 0.85, halation: 0.32, vignette: 0.45, grain: 0.06, contrast: 1.07 };

/**
 * the smallpox footnote ("* artistic license: ...") types on this long after the line "Smallpox-god laughing..." starts
 * (round 3 second builder: it started 0.2 s after "laughing", finished typing across the cut at ~54.0 and was gone by
 * 54.6, too fast to read: critic3 defect 11). Now it is whole by ~52.4 and holds about two seconds.
 */
const FOOTNOTE_AFTER = 0.35;
/**
 * 9:16's footnote (sweep 10 round 8, critic8 defect 12: it was about a millimetre tall on a phone): `k` = its size
 * (x 11.5 px at 1920 tall; it wraps inside the margins, two rows at this size), `y` = its first row's height as a
 * fraction of the frame's height. `?footsize=0` shows the before (1.45, 0.7).
 */
const FOOT_BIG_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('footsize') !== '0';
const FOOTNOTE_P = FOOT_BIG_ON ? { k: 2.4, y: 0.715 } : { k: 1.45, y: 0.7 };
/**
 * 16:9 tiger wide (35.6 to the push on "claws"): where the tiger-god's face sits (fraction of the frame from the top; the
 * lens solves the field of view to hold the piece's base at 0.86). At 0.2 the mask's brow and ears were cut by the frame's
 * top (critic3 defect 14). 0.2 = the old picture.
 */
const TIGER_MASK_Y = 0.3;
type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const out = (g: GodId | 'ape') => {
  const a = SEAT_ANGLE[g];
  return V(Math.sin(a), 0, Math.cos(a));
};
const sideOf = (g: GodId | 'ape') => {
  const a = SEAT_ANGLE[g];
  return V(Math.cos(a), 0, -Math.sin(a));
};

interface World {
  gt: GodTable;
  cast: Cast;
  truck: TruckGhost;
  lens: Lens;
  card: ObjectionCard;
  hand: Hand;
  mist: MoonMist;
}
let W: World;
let T: V1Times;

function shotAt(t: number): Shot {
  const L = T.line;
  if (t < L[1] - CUT_LEAD) return 'A';
  if (t < L[2] - CUT_LEAD) return 'B';
  if (t < L[3] + C_HOLD) return 'C';
  if (t < L[4] - CUT_LEAD) return 'D';
  if (t < L[5] - CUT_LEAD) return 'E';
  if (t < L[6] - CUT_LEAD) return 'F';
  if (t < T.die - SAG_LEAD) return 'G';
  return 'H';
}

/** when each god's line (and its mask) starts */
function godName(g: GodId) {
  return { tiger: T.tiger, redwood: T.redwood, scorpion: T.scorpion, whale: T.whale, bacteria: T.bacteria, smallpox: T.smallpox }[g];
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
}
const mixCam = (a: Cam, b: Cam, u: number): Cam => ({
  pos: a.pos.clone().lerp(b.pos, u),
  tgt: a.tgt.clone().lerp(b.tgt, u),
  fov: lerp(a.fov, b.fov, u),
  ap: lerp(a.ap, b.ap, u),
  focus: a.focus !== undefined && b.focus !== undefined ? lerp(a.focus, b.focus, u) : undefined,
});
/**
 * Under a god's mask: the camera low in front of the piece looking up, the
 * piece in the lower third, the lit mask looming above (out of focus).
 * d = distance from the piece (m), lift = how far the aim rises above it,
 * swing = sideways offset toward the animal's head (fraction of d).
 */
function underMask(g: GodId, P: boolean, d: number, lift: number, swing = 0.35, fov?: number, headShift = 0): Cam {
  const sp = spotOf(g);
  const s = sp.pos;
  const o = out(g);
  const sd = sideOf(g);
  // headShift slides the frame toward the animal's head (its local +X), metres
  const head = V(Math.cos(sp.yaw), 0, -Math.sin(sp.yaw));
  const c = s.clone().setY(0.11).addScaledVector(head, headShift);
  const pos = c.clone().addScaledVector(o, -d).addScaledVector(sd, -d * swing).setY(0.1 + d * 0.12);
  const tgt = c.clone().addScaledVector(o, 0.25).setY(0.11 + lift);
  return { pos, tgt, fov: fov ?? (P ? 58 : 44), ap: 0.006, focus: pos.distanceTo(c) };
}
/**
 * A god and its piece in one frame: the piece's base at screen height `yb`
 * (0 top .. 1 bottom), the mask's face at `ym`; the lens solves pitch and
 * field of view. d = distance in front of the piece, h = camera height.
 */
function godFrame(g: GodId, d: number, h: number, swing: number, yb = 0.84, ym = 0.2, aperture = 0.007): Cam {
  const s = spotOf(g).pos;
  const o = out(g);
  const sd = sideOf(g);
  const pos = s.clone().addScaledVector(o, -d).addScaledVector(sd, -d * swing).setY(h);
  return frameSpan(pos, s.clone().setY(0.0), maskRest(g).pos, yb, ym, aperture, s.clone().setY(0.12));
}
function poseCamera(ctx: SectionCtx, sub: SubFrame, s: Shot) {
  const t = sub.t;
  // cuts inside a shot (the whip to the redwood, the end of the ape's POV) switch on the output frame's time
  const ft = sub.frameT;
  const P = ctx.cin.portrait;
  let cam: Cam;
  let kick = 0;
  let roll = 0;
  if (s === 'A') {
    // tiger: wide under the mask → push to the paws by "claws"; cut to the redwood; rise with its growth
    const tw = godFrame('tiger', P ? 1.1 : 0.95, 0.16, 0.1, P ? ROW_CLEAR.wideP : ROW_CLEAR.wide, P ? 0.24 : TIGER_MASK_Y);
    const tc = underMask('tiger', P, 0.6, 0.05 - (P ? ROW_CLEAR.dropP : ROW_CLEAR.drop), 0.55, P ? 46 : 32);
    // the redwood: the whole tree from the centre side, its candles small at its foot; it grows
    // into the empty frame above it and the camera rises and pulls back to land the silhouette
    // the frame follows the tree's own growth (the same spring), so its top never leaves the frame
    const gE = Math.min(1.08, spring(t, T.height - 0.03, 0.55 / GROW_DUR, 0.45));
    const whip = T.redwood - WHIP_LEAD;
    if (ft < whip) {
      cam = mixCam(tw, tc, easeInOutCubic(seg(t, T.tiger + 0.15, T.claws - 0.02)));
      kick = hit(t, T.claws, 0.12);
    } else {
      const creep = easeInOutCubic(seg(t, whip, T.height));
      const gc = Math.min(1, gE);
      const d = lerp(RW_D0, RW_D0 - 0.1, creep) + (RW_D1 - RW_D0 + 0.1) * gc;
      cam = treeFrame(gE, d, lerp(0.14, 0.18, gc), RW_SWING, P ? ROW_CLEAR.treeP : ROW_CLEAR.tree, lerp(P ? 0.44 : 0.42, P ? 0.08 : 0.07, gc));
      kick = hit(t, T.height, 0.15) * 0.6;
    }
  } else if (s === 'B') {
    const w = godFrame('scorpion', P ? 1.1 : 0.95, 0.16, -0.1, P ? ROW_CLEAR.wideP : ROW_CLEAR.wide, P ? 0.24 : 0.2);
    const c = underMask('scorpion', P, 0.62, 0.07 - (P ? ROW_CLEAR.dropP : ROW_CLEAR.drop), -0.6, P ? 46 : 32, SCORPION_SHIFT);
    cam = mixCam(w, c, easeInOutCubic(seg(t, T.scorpion + 0.15, T.poison - STRIKE_LEAD)));
    cam.pos.add(V(0, 0, 0).addScaledVector(sideOf('scorpion'), -0.12 * seg(t, T.poison, T.fight + 0.3)));
    kick = hit(t, T.poison, 0.12) + 0.7 * hit(t, T.fight, 0.1);
  } else if (s === 'C') {
    const tr = TRUCK_ROW_ON ? { foot: P ? ROW_CLEAR.wideP : ROW_CLEAR.wide, close: P ? TRUCK_ROW.closeP : TRUCK_ROW.close, wide: P ? TRUCK_ROW.wideP : TRUCK_ROW.wide } : { foot: P ? 0.82 : 0.86, close: 0, wide: 0 };
    const w = godFrame('whale', P ? 1.1 : 0.95, 0.17, 0.1, tr.foot, P ? 0.24 : 0.2);
    const c = underMask('whale', P, 0.95, 0.22 - tr.close, 0.25, P ? 54 : 40);
    const wide = underMask('whale', P, 1.6, 0.35 - tr.wide, 0.1, P ? 62 : 50);
    const wp = P && TRUCK_ROW_ON && WHALE_PUSH_ON ? WHALE_PUSH : { leadP: 0, tailP: 0 };
    if (t < T.pickup - 0.3) cam = mixCam(w, c, easeInOutCubic(seg(t, T.whale + 0.1 - wp.leadP, T.brainW + wp.tailP)));
    else cam = mixCam(c, wide, easeInOutCubic(seg(t, T.pickup - 0.3, T.truck)));
    kick = hit(t, T.pickup, 0.15) * 0.6;
  } else if (s === 'D') {
    // low across the table: the frost creeps toward the lens
    const sp = spotOf('bacteria').pos;
    const o = out('bacteria');
    const sd = sideOf('bacteria');
    const a = { pos: sp.clone().addScaledVector(o, -0.62).addScaledVector(sd, 0.38).setY(0.07), tgt: sp.clone().setY(0.09).addScaledVector(o, 0.05), fov: P ? 54 : 40, ap: 0.006 };
    const b = { pos: sp.clone().addScaledVector(o, -0.78).addScaledVector(sd, 0.5).setY(0.2), tgt: sp.clone().setY(0.1).addScaledVector(o, 0.1), fov: P ? 58 : 44, ap: 0.006 };
    cam = mixCam(a, b, easeInOutCubic(seg(t, T.bacteria, T.muck + 0.3)));
  } else if (s === 'E') {
    const ape = spotOf('ape').pos;
    if (ft < T.apes - POV_END_LEAD) {
      // over the tiny ape's shoulder, from just behind and below it: its silhouette in the
      // near foreground, the gods' masks looming above and tilting down at it on "look"
      const o = out('ape');
      const sd = sideOf('ape');
      const head = W.cast.pieces.ape.anchor('head');
      const pos = ape.clone().addScaledVector(o, P ? OTS_BACK * 1.35 : OTS_BACK).addScaledVector(sd, P ? 0.05 : OTS_SIDE).setY(OTS_Y);
      const mw = maskRest('whale').pos;
      const ms = maskRest('scorpion').pos;
      const masksAt = mw.clone().lerp(ms, P ? 0.35 : 0.5).add(V(0, -0.35, 0));
      const u = easeInOutCubic(seg(t, T.line[4] - CUT_LEAD, T.apes));
      // aim between the ape's head and the masks: both in frame, the masks large above it
      const tgt = head.clone().lerp(masksAt, P ? 0.7 : 0.62).add(V(0, -0.15 * u, 0));
      cam = { pos: pos.clone().add(V(0, 0.01 * u, 0)), tgt, fov: lerp(P ? 74 : 56, P ? 70 : 52, u), ap: 0.0022, focus: pos.distanceTo(masksAt) * 0.8 };
      roll = (P ? 0 : -0.04) * u;
    } else {
      // down on the tiny ape under the lens
      const o = out('ape');
      const sd = sideOf('ape');
      const c = ape.clone().setY(0.12);
      const u = easeOutExpo(seg(t, T.apes - POV_END_LEAD, T.apes + 0.6));
      const a = { pos: c.clone().addScaledVector(o, -0.9).addScaledVector(sd, 0.35).setY(0.75), tgt: c.clone(), fov: P ? 52 : 38, ap: 0.006 };
      const b = { pos: c.clone().addScaledVector(o, -0.62).addScaledVector(sd, 0.22).setY(0.58), tgt: c.clone().setY(0.11), fov: P ? 50 : 36, ap: 0.006 };
      cam = mixCam(a, b, u);
      kick = 0.35 * (hit(t, T.checks[0], 0.08) + hit(t, T.checks[1], 0.08) + hit(t, T.checks[2], 0.08));
    }
  } else if (s === 'F') {
    // steeply down on the card and the ape, from the ape's left
    const ape = spotOf('ape').pos;
    const o = out('ape');
    const sd = sideOf('ape');
    const c = ape.clone().addScaledVector(o, -0.12).addScaledVector(sd, -0.1).setY(0.04);
    const u = easeInOutCubic(seg(t, T.line[5] - CUT_LEAD, T.line[6]));
    const a = { pos: c.clone().addScaledVector(sd, -0.62).addScaledVector(o, -0.12).setY(0.92), tgt: c.clone(), fov: P ? 56 : 40, ap: 0.004 };
    const b = { pos: c.clone().addScaledVector(sd, -0.5).addScaledVector(o, -0.1).setY(0.78), tgt: c.clone(), fov: P ? 54 : 38, ap: 0.004 };
    cam = mixCam(a, b, u);
    kick = 0.25 * (T.rows.map((r) => hit(t, r, 0.08)).reduce((x, y) => x + y, 0) + 2 * hit(t, T.skinny + CARD_LAND_AFTER, 0.1));
  } else if (s === 'G') {
    // up at the laughing mask, then tilt down to its pulsing virion on "infect"
    const m = maskRest('smallpox');
    const flat = m.fwd.clone().setY(0).normalize();
    const mk = { pos: m.pos.clone().addScaledVector(flat, P ? 3.4 : 2.9).setY(m.pos.y - 0.7), tgt: m.pos.clone().add(V(0, -0.1, 0)), fov: P ? 40 : 30, ap: 0.02 };
    const mk2 = { ...mk, pos: mk.pos.clone().lerp(mk.tgt, 0.12) };
    const c = godFrame('smallpox', P ? 0.95 : 0.8, 0.15, -0.06, P ? ROW_CLEAR.wideP : ROW_CLEAR.wide, P ? 0.3 : 0.26);
    const tilt = minJerk(seg(t, T.infect - G_TILT_LEAD, T.infect + G_TILT_LAND));
    // the slow creep toward the mask carries on under the tilt, so the tilt starts from where the creep is
    cam = mixCam(mixCam(mk, mk2, seg(t, T.line[6] - CUT_LEAD, T.infect)), c, tilt);
    kick = 0.5 * hit(t, T.infect, 0.12) + 0.4 * (t > T.laughing ? Math.abs(Math.sin((t - T.laughing) * 18)) * hit(t, T.laughing, 0.5) : 0);
    roll = 0.02 * Math.sin((t - T.laughing) * 9) * seg(t, T.laughing, T.laughing + 0.3);
  } else {
    // H: close on the ape; it sags, the hand taps, the brain lights; push into the head
    const ape = spotOf('ape').pos;
    const o = out('ape');
    const sd = sideOf('ape');
    const head = W.cast.pieces.ape.anchor('head');
    const c = ape.clone().setY(0.1);
    const a = { pos: c.clone().addScaledVector(o, -0.55).addScaledVector(sd, 0.3).setY(0.2), tgt: c.clone().setY(0.11), fov: P ? 50 : 36, ap: 0.005 };
    const b = { pos: c.clone().addScaledVector(o, -0.5).addScaledVector(sd, 0.26).setY(0.3), tgt: c.clone().setY(0.16), fov: P ? 52 : 38, ap: 0.005 };
    const cl = { pos: head.clone().addScaledVector(o, -BRAIN_CLOSE).addScaledVector(sd, BRAIN_CLOSE * 0.4).setY(head.y + BRAIN_CLOSE * 0.12), tgt: head.clone().add(V(0, 0.004, 0)), fov: P ? 42 : 30, ap: 0.0012 };
    if (t < T.now + 0.3) cam = mixCam(a, b, easeInOutCubic(seg(t, T.forW - TAP_IN, T.now)));
    else cam = mixCam(b, cl, easeInOutCubic(seg(t, T.now + 0.3, T.brain + 0.6)));
    kick = 0.6 * hit(t, T.now, 0.1);
  }
  const P0 = cam.pos.clone().add(shake(t, 0.002 + 0.012 * kick, 11));
  ctx.cin.shot(P0, cam.tgt, { fov: cam.fov, aperture: cam.ap, focus: cam.focus, roll });
  // the redwood's own raking key and rim while it's on screen (v1-stage.ts TREE_LIGHT)
  const tree = s === 'A' && sub.frameT >= T.redwood - WHIP_LEAD;
  treeLight(W.cast, cam.pos, tree ? 1 : 0);
  // the moon mist behind the tree (MIST): on with the cut, the same all through the shot
  if (s === 'A' && !tree && TIGER_MIST_ON) {
    // the tiger's part (MIST.tiger): straight out from the table through the tiger's square, the same for every frame
    const tp = spotOf('tiger').pos;
    W.mist.set(MIST.tiger, Math.atan2(tp.x, tp.z) - MIST.tigerSide, P ? MIST.clearTall : MIST.clear, P ? MIST.tigerHeightTall : MIST.tigerHeight);
  } else W.mist.set(tree ? MIST.amount : 0, behindAz(cam.pos, spotOf('redwood').pos) - MIST.side, P ? MIST.clearTall : MIST.clear, P ? MIST.heightTall : MIST.height);
}

/**
 * where round the hall (atan2(x, z) from the table's centre) the mist's wall stands straight behind `subject` as a camera
 * at `from` sees it. (The redwood's camera moves on a line through the tree, so this stays the same for the whole shot.)
 */
function behindAz(from: THREE.Vector3, subject: THREE.Vector3) {
  const l = Math.hypot(subject.x - from.x, subject.z - from.z) || 1;
  const dx = (subject.x - from.x) / l;
  const dz = (subject.z - from.z) / l;
  const b = subject.x * dx + subject.z * dz;
  const c = subject.x * subject.x + subject.z * subject.z - MOONMIST.radius * MOONMIST.radius;
  const k = -b + Math.sqrt(Math.max(0, b * b - c));
  return Math.atan2(subject.x + dx * k, subject.z + dz * k);
}

// ---------------------------------------------------------------- the masks
function masks(t: number, s: Shot): Partial<Record<GodId, MaskPose>> {
  const m: Partial<Record<GodId, MaskPose>> = {};
  const ape = spotOf('ape').pos;
  for (const g of GODS6) {
    const on = smooth(seg(t, godName(g) - 0.05, godName(g) - 0.05 + MASK_IN));
    const pose: MaskPose = { light: 0.15 + 0.85 * on };
    // the speaking god leans in while its line plays
    const speaking = seg(t, godName(g), godName(g) + 0.3) * (1 - seg(t, godName(g) + 2.2, godName(g) + 2.6));
    pose.lean = 0.35 * speaking;
    // all eyes on the ape from "look": the masks gaze at the board's centre, then swing to the ape
    const look = smooth(seg(t, T.look - LOOK_LEAD, T.look - LOOK_LEAD + LOOK_DUR));
    if (t > T.line[4] - CUT_LEAD - 0.1) {
      pose.turnTo = ape.clone().setY(0.1);
      pose.turn = look;
      pose.lean = Math.max(pose.lean ?? 0, 0.55 * look);
      pose.peer = 0.7 * look * (1 - seg(t, T.line[6], T.line[6] + 0.5));
      pose.light = Math.max(pose.light ?? 0, 0.6 + 0.4 * look);
      pose.glow = 0.3 + 1.7 * look;
    }
    m[g] = pose;
  }
  // the smallpox god laughs
  const lg = seg(t, T.laughing - 0.05, T.laughing + 0.15) * (1 - seg(t, T.die + 0.4, T.die + 0.9));
  m.smallpox = { ...m.smallpox, laugh: lg, shake: lg * 0.6 };
  return m;
}

// ---------------------------------------------------------------- the tap (shot H)
/** the knock's rise starts this long before its contact (kit/motion.ts knock defaults: lift 0.24 + hang 0.05 + strike 0.09) */
const KNOCK_RISE = 0.42;
/** a loose open curl as the hand leaves */
const HAND_AWAY: HandPose = { curl: [0.28, 0.34, 0.42, 0.5], thumb: [0.1, 0.15], spread: 0.32 };
/** the hand, index pointing nearly straight down onto the crown from the ape-god's side; its pad h above `head`, cocked back `cock` at the wrist */
function tapFrame(head: THREE.Vector3, o: THREE.Vector3, h: number, cock: number, pose: HandPose) {
  const quat = new THREE.Quaternion()
    .setFromAxisAngle(V(0, 1, 0), Math.atan2(-o.x, -o.z))
    .multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2 - 0.35 - cock));
  const down = V(0, -1, 0).applyQuaternion(quat.clone().invert());
  const pos = handForPoint(quat, tipSurfaceLocal(pose, 0, down), head.clone().add(V(0, h, 0)), HAND_SCALE);
  // the forearm holds still while the hand cocks and whips
  return { pos, quat, pose: { ...pose, wrist: (pose.wrist ?? 0) + cock } };
}
/** the tap: a reach in (the index comes out, the others curl in after), a knock on "now", then away up and back */
function tapHand(head: THREE.Vector3, o: THREE.Vector3, t: number) {
  const t1 = T.now - KNOCK_RISE;
  const t0 = t1 - TAP.reach;
  const away = V(0, 0.3, 0).addScaledVector(o, 0.24);
  const kn = (s: number) => {
    const k = knock(s, T.now, TAP);
    return tapFrame(head, o, k.h, k.wrist, nudgePose(HAND_POSES.tap, [0.1 * k.squash, k.trail[1], k.trail[2], k.trail[3], k.trail[4]]));
  };
  if (t < t1) {
    const to = tapFrame(head, o, TAP.from, 0, HAND_POSES.tap);
    const from = { pos: to.pos.clone().add(away), quat: to.quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.35)) };
    const r = reach(t, from, to, t0, TAP.reach, { lift: 0.03, lead: 0.3 });
    const k = stagger(t, t0, TAP.reach * 0.8, 0.04, [0, 1.2, 2, 2.6, 0.7]);
    return { pos: r.pos, quat: r.quat, pose: mixPoseDigits(HAND_AWAY, HAND_POSES.tap, k) };
  }
  const tW = T.now + 0.12;
  if (t < tW) return kn(t);
  const f = kn(tW);
  const u = move(t, tW, T.now + TAP_OUT, { pIn: 2.2, pOut: 1.5 });
  const pos = f.pos.clone().addScaledVector(away, u);
  const quat = f.quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.35 * u));
  const k = stagger(t, tW, 0.36, 0.05, [0.6, 1.2, 1.8, 2.4, 0]);
  return { pos, quat, pose: mixPoseDigits(f.pose, HAND_AWAY, k) };
}

// ---------------------------------------------------------------- the section
let buildP: Promise<void> | null = null;
async function build(ctx: SectionCtx) {
  const gt = await getGodTable(ctx);
  await cardsReady();
  const cast = buildCast(ctx.group);
  for (const k of Object.keys(cast.pieces)) cast.pieces[k as GodId].setTag(V1.tags[k] ?? null);
  const truck = new TruckGhost();
  const lens = new Lens();
  const inv = V1.inventory;
  const card = new ObjectionCard({ god: 'ape', title: inv.title, lines: [], rows: inv.rows, foot: inv.foot } as CardFront, { art: 'blank', label: '' } as CardBack);
  const hand = new Hand('ape');
  const mist = new MoonMist();
  ctx.group.add(truck.group, lens.group, card.group, hand.group, mist.mesh);
  W = { gt, cast, truck, lens, card, hand, mist };
  // warm-up: pose everything once and compile every program now, so the first rendered
  // frame matches every later one (a first-frame skinning/compile ghost otherwise)
  attachGodTable(gt, ctx);
  poseCast(cast, T.t0);
  ctx.group.updateMatrixWorld(true);
  ctx.cin.renderer.compile(ctx.cin.scene, ctx.cin.camera);
}

const section: CinemaSection = {
  // the strike, whip and slap are fast: a shorter shutter in A–C, more samples for the lens refraction in E
  samples: (_ctx, t) => (T && shotAt(t) === 'E' ? 10 : 8),
  shutter: (_ctx, t) => (T && (shotAt(t) === 'A' || shotAt(t) === 'B' || (shotAt(t) === 'C' && t > T.size - 0.1)) ? 0.3 : 0.5),

  // setup stays light (the 30 s setup budget is shared with every other section's heavy
  // work); the table, the pieces and the cards are built on this section's first frame
  setup(ctx) {
    T = v1Times(ctx);
  },

  async prepare(ctx) {
    if (!W) {
      buildP ??= build(ctx);
      await buildP;
    }
  },

  update(ctx, sub) {
    if (!W) return;
    const t = sub.t;
    const cin = ctx.cin;
    // the shot (and everything that switches with it) from the output frame's time: no double-exposed cut frames
    const s = shotAt(sub.frameT);
    attachGodTable(W.gt, ctx);
    if (CARD_PURE_ON) CARDS_LIGHT.reset();
    CARDS_LIGHT.set({ time: t, flare: 0 });
    if (CARD_PURE_ON) {
      if (s === 'H') {
        const o = out('ape');
        const sd = sideOf('ape');
        const dir = (k: readonly [number, number, number]) => o.clone().multiplyScalar(-k[0]).add(V(0, k[1], 0)).addScaledVector(sd, k[2]);
        CARDS_LIGHT.set({ keyDir: dir(H_LIGHT.key), rimDir: dir([-H_LIGHT.rim[0], H_LIGHT.rim[1], H_LIGHT.rim[2]]) });
      }
    } else if (s !== 'H') releaseHandKey();
    else {
      // the hand's key from the camera's side (H_LIGHT); the rig's own directions are held and put back after H
      const u = CARDS_LIGHT.uniforms;
      if (!heldKey) heldKey = { key: u.uKeyDir.value.clone(), rim: u.uRimDir.value.clone() };
      const o = out('ape');
      const sd = sideOf('ape');
      const dir = (k: readonly [number, number, number]) => o.clone().multiplyScalar(-k[0]).add(V(0, k[1], 0)).addScaledVector(sd, k[2]);
      CARDS_LIGHT.set({ keyDir: dir(H_LIGHT.key), rimDir: dir([-H_LIGHT.rim[0], H_LIGHT.rim[1], H_LIGHT.rim[2]]) });
    }
    // ---- pieces
    const clawsK = smooth(seg(t, T.claws - CLAW_LEAD, T.claws - CLAW_LEAD + CLAW_DUR));
    const grow = Math.min(1.08, spring(t, T.height - 0.03, 0.55 / GROW_DUR, 0.45));
    const strike1 = seg(t, T.poison - STRIKE_LEAD, T.poison + 0.12);
    const jab = Math.sin(Math.PI * seg(t, T.fight - 0.3, T.fight + 0.05));
    const strike = strike1 * (1 - 0.65 * jab);
    const brainW = smooth(seg(t, T.brainW - 0.05, T.brainW + 0.3));
    const spread = smooth(seg(t, T.bacteria - 0.1, T.muck + 0.25));
    const laughPulse = [0, 0.27, 0.54, 0.81].reduce((a, d) => a + hit(t, T.laughing + d, 0.12), 0) + 1.4 * hit(t, T.infect, 0.2) + 1.6 * hit(t, T.die, 0.25);
    const sag = smooth(seg(t, T.die - 0.05, T.die + 0.35)) * (1 - spring(t, T.now, 2.2, 0.4));
    const brain = smooth(seg(t, T.brain - 0.04, T.brain - 0.04 + BRAIN_IN));
    const talk = (g: GodId) => seg(t, godName(g), godName(g) + 0.2) * (1 - seg(t, godName(g) + 2.3, godName(g) + 2.6));
    poseCast(W.cast, t, {
      tiger: { claws: clawsK, glow: TALK_GLOW * talk('tiger') },
      redwood: { grow: s === 'A' ? Math.max(0, grow) : 0, glow: TALK_GLOW * talk('redwood') },
      scorpion: { strike, glow: TALK_GLOW * talk('scorpion') },
      whale: { brainGlow: brainW, glow: TALK_GLOW * 0.7 * talk('whale') },
      bacteria: { spread: s === 'D' ? spread : 0.06, glow: TALK_GLOW * talk('bacteria') },
      smallpox: { pulse: Math.min(1, laughPulse), glow: TALK_GLOW * talk('smallpox') },
      ape: { sag: s === 'H' || s === 'G' ? sag : 0, brain: s === 'H' ? brain * BRAIN_PEAK : 0, glow: s === 'E' && t < T.apes ? 0.45 : 0 },
    });
    // the redwood keeps its height into the next shots only if seen growing: it stays grown
    if (s !== 'A' && t > T.height) W.cast.pieces.redwood.update({ time: t, grow: 1 });
    poseCamera(ctx, sub, s);
    W.gt.update({ t, masks: masks(t, s), candles: 0.9, moonShaft: 0.35, dust: 0.7, candleVisible: candleClear(cin) });
    // ---- the truck (shot C)
    W.truck.group.visible = s === 'C' || (s === 'D' && t < T.truckEnd + TRUCK_OUT);
    if (W.truck.group.visible) {
      const head = W.cast.pieces.whale.anchor('brain');
      const balloon = easeOutBack(seg(t, T.size, T.pickup + 0.05), 1.4);
      const deflate = easeInOutCubic(seg(t, T.truck, T.truck + TRUCK_OUT));
      const len = lerp(0.02, TRUCK_LEN, balloon) * (1 - deflate) + 0.03 * deflate;
      const o = out('whale');
      const sd = sideOf('whale');
      // wheels on the table, facing the same way as the whale: beside it in landscape,
      // looming behind it in portrait (the frame is narrow)
      const P = cin.portrait;
      const base = head
        .clone()
        .addScaledVector(sd, (P ? -0.1 : -0.62) * len * (1 - deflate))
        .addScaledVector(o, (P ? 0.55 : 0) * len * (1 - deflate))
        .setY(lerp(head.y, 0.02, balloon * (1 - deflate)));
      W.truck.group.position.copy(base);
      // always side-on to the camera, so it reads as a pickup at a glance
      const view = base.clone().sub(cin.camera.position).setY(0).normalize();
      const right = V(-view.z, 0, view.x);
      W.truck.group.rotation.set(0, Math.atan2(-right.z, right.x), 0);
      W.truck.group.scale.setScalar(Math.max(0.001, len));
      W.truck.set(seg(t, T.size, T.size + 0.12) * (1 - seg(t, T.truck + TRUCK_OUT * 0.6, T.truck + TRUCK_OUT)), 0.5 + 0.5 * Math.sin(t * 40));
    }
    // ---- the lens (shot E): swings in between the camera and the ape, facing the lens of the camera
    W.lens.group.visible = s === 'E' && t > T.apes - 0.4;
    if (W.lens.group.visible) {
      const head = W.cast.pieces.ape.anchor('center');
      const camP = cin.camera.position.clone();
      const toCam = camP.clone().sub(head).normalize();
      const sd = sideOf('ape');
      const u = easeOutBack(seg(t, T.apes - 0.25, T.apes - 0.25 + LENS_IN), 1.2);
      const scan = Math.sin((t - T.apes) * 2.4) * 0.012;
      const home = head.clone().addScaledVector(toCam, LENS_GAP).add(V(0, 0.01, 0)).addScaledVector(sd, scan);
      const from = home.clone().addScaledVector(sd, 0.7).add(V(0, 0.35, 0));
      W.lens.group.position.copy(from.lerp(home, u));
      W.lens.group.scale.setScalar(LENS_SIZE);
      // the glass faces the camera (its axis is local y), the handle trails down and to the right
      W.lens.group.quaternion.setFromUnitVectors(V(0, 1, 0), toCam);
      W.lens.group.rotateY(-0.9 + 0.5 * (1 - u));
    }
    // ---- the inventory card (shot F)
    W.card.group.visible = s === 'F';
    if (s === 'F') {
      const ape = spotOf('ape').pos;
      const o = out('ape');
      const sd = sideOf('ape');
      const rest = { pos: ape.clone().addScaledVector(o, -0.14).addScaledVector(sd, -0.2).setY(0.02), yaw: SEAT_ANGLE.ape - Math.PI / 2 + 0.1 };
      const tl = T.skinny + CARD_LAND_AFTER;
      const rows = T.rows.reduce((n, r) => n + seg(t, r - 0.05, r + 0.12), 0);
      W.card.set({ ...slapMotion(t, tl, rest, { from: { x: -2.4, y: 2.0, z: 1.2 }, dur: 0.24 }), scale: CARD_SCALE, flip: 0, rows, dim: 0 });
    }
    // ---- the hand (shot H): it swings in over the crown, taps it on "now" and leaves, relaxing
    const tR = T.now - (KNOCK_RISE + TAP.reach);
    W.hand.group.visible = s === 'H' && t > tR && t < T.now + TAP_OUT + 0.1;
    if (W.hand.group.visible) {
      // the crown: straight up from the skull's centre (the 'brain' anchor) by the skull's radius. (The 'top'
      // anchor lies along the head bone, so when the ape hunches it sits in front of the face.)
      const apeP = W.cast.pieces.ape;
      const head = apeP.anchor('brain').add(V(0, CROWN * apeP.group.scale.x, 0));
      // (through a low-pass: the reach, the knock and the way out meet with no jump in speed)
      const H = lowPassHand(t, (s2) => tapHand(head, out('ape'), s2));
      W.hand.group.position.copy(H.pos);
      W.hand.group.quaternion.copy(H.quat);
      W.hand.group.scale.setScalar(HAND_SCALE);
      W.hand.set({ pose: H.pose, time: t });
      // QA (render/qa-contact.ts): only the tapping fingertip may meet the ape piece; nothing goes into the table
      // (the piece's bounds are coarse: the index may enter them; only its pad may meet the head itself)
      const ape = apeP.group;
      const hb = (): Box => ({ name: 'head', center: apeP.anchor('brain'), axes: [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], half: V(1, 1, 1).multiplyScalar(CROWN * apeP.group.scale.x) });
      contactCheck('v1/tap', t, () => W.hand.spheres(), () => [boundsBox(ape, 'ape'), hb(), planeBox(GT.tileY)], { allow: [{ box: 'ape', parts: ['index.'], depth: 0.06 }, { box: 'head', parts: ['index.2'], depth: 0.006 }] });
    }
    // ---- grade
    const G = cin.grade;
    Object.assign(G, GRADE);
    G.flash = 0.08 * hit(t, T.now, 0.12) + 0.06 * hit(t, T.claws, 0.1);
    G.flashColor = [1, 0.8, 0.5];
    cin.scene.background = new THREE.Color(0x030305);
  },

  hud(ctx, t) {
    if (!W) return;
    const cin = ctx.cin;
    const P = cin.portrait;
    const s = shotAt(t);
    // shot C, 16:9: the soft shade under the row while the frame pulls back to the truck (TRUCK_ROW.shade)
    if (TRUCK_ROW_ON && s === 'C' && !P) {
      const sh = TRUCK_ROW.shade;
      const k = sh.k * easeInOutCubic(seg(t, T.pickup - 0.3, T.truck));
      if (k > 0.004) {
        const c = cin.hud;
        const g = c.createLinearGradient(0, cin.H * sh.from, 0, cin.H * sh.to);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, `rgba(0,0,0,${k.toFixed(3)})`);
        c.save();
        c.fillStyle = g;
        c.fillRect(0, cin.H * sh.from, cin.W, cin.H * (1 - sh.from));
        c.restore();
      }
    }
    // shot E1 (the over-the-shoulder on the gold ape): the soft shade under the row (APE_SHADE; cuts in and out with the shot)
    if (APE_SHADE_ON && s === 'E' && t < T.apes - POV_END_LEAD) {
      const sh = APE_SHADE;
      const from = P ? sh.fromP : sh.from;
      const c = cin.hud;
      const g = c.createLinearGradient(0, cin.H * from, 0, cin.H * (P ? sh.toP : sh.to));
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${P ? sh.kP : sh.k})`);
      c.save();
      c.fillStyle = g;
      c.fillRect(0, cin.H * from, cin.W, cin.H * (1 - from));
      c.restore();
    }
    frameMarks(cin.hud, cin.W, cin.H, 0.55);
    // shot C: the truck label and the honest correction (held into shot D)
    if ((s === 'C' || s === 'D') && t > T.pickup - 0.1 && t < T.truck + CORRECTION_HOLD) {
      const head = W.cast.pieces.whale.anchor('brain');
      const p = cin.project(head);
      const lx = P ? cin.W * 0.5 : cin.W * 0.68;
      const ly = P ? cin.H * 0.3 : cin.H * 0.26;
      const a1 = seg(t, T.pickup, T.pickup + 0.12) * (1 - seg(t, T.truck + 0.2, T.truck + 0.35));
      if (s === 'C') ringCallout(cin, p.x, p.y, 16, lx, ly, V1.whale.asSung, null, a1, HUD.blue, P ? CHIP_K.p : CHIP_K.l);
      const a2 = seg(t, T.truck + 0.1, T.truck + 0.25) * (1 - seg(t, T.truck + CORRECTION_HOLD - 0.25, T.truck + CORRECTION_HOLD));
      if (s === 'C') ringCallout(cin, p.x, p.y, 9, lx, ly + CHIP_GAP * (P ? CHIP_K.p : CHIP_K.l), V1.whale.correction, null, a2, HUD.bone, P ? CHIP_K.p : CHIP_K.l);
      else chip(cin, lx + 26, ly + CHIP_GAP * (P ? CHIP_K.p : CHIP_K.l), V1.whale.correction, null, a2, HUD.bone, P ? CHIP_K.p : CHIP_K.l);
    }
    // shot D: the bacteria's record
    if (s === 'D') {
      const f = W.cast.pieces.bacteria.anchor('weapon');
      const p = cin.project(f);
      const a = seg(t, T.winning - 0.1, T.winning + 0.15);
      const lx = P ? cin.W * 0.62 : cin.W * 0.27;
      const ly = P ? cin.H * 0.62 : cin.H * 0.6;
      ringCallout(cin, p.x, p.y, 18, lx, ly, V1.bacteria.since, null, a, '#2FE0C8', P ? CHIP_K.p : CHIP_K.l);
    }
    // shot G/H: the footnote on smallpox
    if ((s === 'G' || s === 'H') && t < T.forW) {
      const a = 1 - seg(t, T.forW - 0.3, T.forW);
      footnote(cin, t, P ? 64 : cin.W - 64, P ? cin.H * FOOTNOTE_P.y : cin.H * 0.74, V1.smallpox.footnote, T.line[6] + FOOTNOTE_AFTER, a, P ? FOOTNOTE_P.k : 1.6, P ? 'left' : 'right');
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = shotAt(t);
    // the rap sits low in night serif; in E it keeps the narrower left-of-centre look it had beside the (cut) checklist
    // (round 3 second builder: from the shot's start, not from "apes": the line broke one row before the lens swung in and
    // two after, mid-line at 47.27, critic3 defect 13)
    if (s === 'E') return { theme: 'night', place: P ? 0.86 : 'low', x: P ? 0.5 : 0.4, width: P ? 0.86 : 0.6 };
    return { theme: 'night', place: P ? 0.86 : 'low' };
  },
};
export default section;
