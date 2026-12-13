import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { CARDS_LIGHT, CARD, FORECAST_LENS, HAND_POSES, cardBox, dealMotion, flipMotion, inkMotion, markDecal, mixPose, nudgePose, slamMotion, type CardPose, type DealState } from '../../../heroes/cards.ts';
import { tipSurfaceLocal } from '../../../heroes/cards-hand.ts';
import { GT, SEAT_ANGLE, SQ, seatSurface, squarePos, type GodId } from '../../../heroes/godtable.ts';
import { clamp01, easeInOutCubic, easeOutExpo, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { easeIO, knocks, minJerk } from '../../../kit/motion.ts';
import { boundsBox, contactCheck, handBasis, handForPoint, planeBox, slabSpheres } from '../../../kit/contact.ts';
import { HUD } from '../../../hud.ts';
import { CHORUS } from '../copy.ts';
import { HUMAN_CARVED } from './table-masks.ts';
import { ChorusRig, SCALE, type CardKey } from './ch-rig.ts';
import { times3, type T3 } from './ch-times.ts';
import { RuledLight, tethers } from '../../../heroes/ay-aimove.ts';

/**
 * CHORUS 3 · 154.04–173.85 · "The seat swap" (builder C). Cold, not a victory lap.
 *
 * Shots (hits keyed to the sung words):
 *   A  swap     154.04  "Now we're the gods who laugh": the seat swap: human
 *                       masks lower in beside every god's mask (we take the gods'
 *                       seats); gods and humans laugh together on "laugh"
 *   A2 player   155.54  "…and the comeback's the machine's": the new player of
 *                       light at the table (the eighth chair, as in the bridge and
 *                       the outro), lifting its head on "machine's"
 *   B  chatbot  156.70  "It's just a chatbot." And yet: a human hand slaps IT'S
 *                       JUST A CHATBOT on the board; on "And" the blue light stamp
 *                       flips it (WON'T STAY DUMB FOREVER) and the AI piece grows
 *   C  hands    158.40  "It can't even draw hands." And yet: CAN'T EVEN DRAW
 *                       HANDS flips to a perfect five-fingered hand
 *   D  decades  160.14  "It's decades away, it's a bubble, it's a bet." And yet:
 *                       the hand taps on "bubble", "bet"; the card flips to the
 *                       shrinking forecasts (Ch. 12: 2015 / 2020 / 2025)
 *   E  last     163.40  "AND YET!" (held ~10 s): the great blue stamp descends
 *                       slowly over NOW, held by the player's arm of light; the
 *                       masks and the humans lean in; it presses AND YET into the
 *                       board in blue around the small ape piece; the gold drains
 * Book: Ch. 1 (generative art's hands, "AIs won't stay dumb forever"); Ch. 12
 * (the forecasts shrinking). The "and yet" changes hands: the underdog is now
 * the machine. Words: copy.ts CARDS (chatbot, hands, decades), CHORUS.
 */

// ---------------------------------------------------------------- tuning
const CUT_LEAD = 0.08;
/**
 * the read-along (round 3, review-c). LYRIC_W_L: 16:9 max width, one value through the whole chorus so no line re-wraps
 * at a cut. At the kit's 0.72 two lines left a word alone on a row: "...the comeback's the / machine's" and
 * '..."IT'S A BET." AND / YET'; at 0.66 (measured with the kit's fonts) they break "...and the comeback's / the
 * machine's" and '"IT'S DECADES AWAY, IT'S A BUBBLE, IT'S A BET." / AND YET', and the chatbot and hands lines stay on
 * one row. 9:16 keeps the kit's width (no widows there).
 * LEAD_LOOK / CHOIR_LOOK: each voice keeps one look through every shot of the chorus. The lead's line ("Now we're the
 * gods who laugh...") is still leaving when the cards shot cuts in, and the choir's chatbot line arrives just before
 * it: before, at that cut (156.70) the lead's line jumped from serif to the choir's blue caps and lingered in them,
 * and the chatbot line jumped from serif to caps.
 */
const LYRIC_W_L = 0.66;
/**
 * the swap -> chatbot read-along hand-off ("...the comeback's the machine's" -> '"It's just a chatbot." And yet'): the
 * kit's `clearFirst` stays on past the cut into the cards shot until this word (a key of times3), so both sides of
 * the cut agree. Before (kit3 check, 2026-11-03) it stopped at the cut: the chatbot line, still faint at 156.68, was
 * fully drawn at 156.72 (a pop on the cut) and the lead's line held to 157.07 instead of going at 156.92. By this
 * word the lead's line is gone and the chatbot line fully drawn either way, so switching it off changes nothing.
 */
const CARDS_CLEAR_TO = 'chatbot' as const;
/**
 * the three quotes over our cards, 156.73-163.0, 16:9 (sweep 10 round 8, critic8 defect 5): the block's top row
 * ("IT'S DECADES AWAY,") stood on the middle white card's foot. `l` = the block's height in 16:9 (a fraction of the
 * frame's height; 'low' is 0.86): a little lower, clear of the card above and of the ring of number tiles below (the
 * room is small: 0.9 puts the last row on the tiles). `?cardsrow=0` shows the before.
 * Tried and dropped: clearFirst for the whole shot (each quote alone): the next quote then comes in late, still blurred
 * while its first word is sung (158.5, 160.2). A finished quote still rises dimmed across the cards' feet as it leaves;
 * the cure for that is the cards half a card further up the board (CARD_AT), with the hands and the stamps checked.
 */
const CARDS_ROW_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('cardsrow') !== '0';
const CARDS_ROW = { l: 0.885 };
/** 9:16's cards shot: the choir's lines sit this high on the dark board under the cards (low, they lay across the near tiles and their numbers) */
const CARDS_LYRIC_P = 0.715;
const LEAD_LOOK = { font: 'serif', theme: 'night' } as const;
const CHOIR_LOOK = { font: 'display', theme: 'blue' } as const;
/** the human slaps land this long before their word ends (on the stressed syllable) */
const SLAP_AT = 0.0;
/**
 * the deal (heroes/cards.ts dealMotion): a human hand swings each card in by its edge (thumb on
 * the face) and pitches it: it lets go FLIGHT s before the slap, the card slides forward off the
 * fingers, drops and slaps down on its word. CARRY: the swing in (s); DIST/HEIGHT: where it starts
 * (m back toward the human side / up); DROP/BACK: the card's height when let go and how far it
 * travels forward in the air (m); STAY/LEAVE: the hand lingers, then withdraws (s)
 */
const DEAL = { carry: 0.46, dist: 0.7, height: 0.6, flight: 0.24, drop: 0.3, back: 0.36, stay: 0.1, leave: 0.55 };
/**
 * which human hand deals each card and from where: hand 0 is a right hand, 1 a left (mirrored); side =
 * how far the approach swings off the straight line from the human side (sideP units; + is screen
 * right), so the arm comes in diagonally beside the pieces on NOW instead of over them. The humans
 * face the camera, so their right hand is on screen left.
 */
const DEALER: Record<'chatbot' | 'hands' | 'decades', { hand: number; side: number }> = {
  // (chatbot: from the far left, holding the card by its long edge, so the arm stays clear of the pieces on NOW)
  chatbot: { hand: 0, side: -2.0 },
  hands: { hand: 0, side: -0.85 },
  decades: { hand: 1, side: 0.85 },
};
/** the "decades" hand stays after its slap and taps the card on "bubble" and "bet": tap height (m), where on the card (card units toward the hand) */
const TAP = { lift: 0.045, at: 0.3, fingers: 0.55, /** the hand turns palm-down over the card on an arc this high (m) */ arc: 0.07 };
/** a blue stamp flips its card this long after it lands */
const FLIP_AFTER = 0.14;
/** blue stamps: quick and cold */
const BLUE = { hover: 0.26, rise: 0.4, wind: 0.22, drop: 0.08, hold: 0.12, lift: 0.36 };
/** the blue stamp is on screen from BLUE_IN before its hit to BLUE_OUT after */
const BLUE_IN = 0.6;
const BLUE_OUT = 0.62;
/**
 * the blue stamp hangs from four ruled tethers out of the AI piece (sweep 8: it was held by a ghostly mitten of light
 * threads, but this player has no hands: "no claws, no shell, no body, just a brain"; the great stamp hangs the same way):
 * they shoot out `dur` s from the stamp's arrival and draw back `back` s as it leaves; the points round its handle are
 * `hs` (m at stamp scale 1) apart; it fades `fade` s at each end instead of popping
 */
const BLUE_TETHER = { dur: 0.16, back: 0.22, hs: 0.07, width: 1.6, fade: 0.1 };
/** the great stamp: high above NOW when the held chord starts; it touches LAND_BEFORE_END s before the cut */
const GREAT = { startY: 2.6, landBeforeEnd: 2.3, scale: 1.8, liftAfter: 0.35, liftDur: 0.9, /** the camera frames this point, this far in front of NOW (our side) */ ahead: 0.6, /** the stamp (and the blue AND YET it presses) lands this much further toward us than the framed point, so its block comes down in front of the AI's cube instead of over it (sweep 7: at 0.6 the descending block swallowed the cube, 165-171 s) */ clear: 0.25, /** and this far to the side away from the cube (screen right; m) */ side: 0.15, /** 9:16's low camera looks across the board, so the descending block still crossed the cube at 0.15 (168.3-168.8): portrait lands it further right */ sideP: 0.3 };
/** the push-in on the forecasts card starts this long after the third "And" (so its back can be read) */
const FORECAST_AFTER = 0.3;
/**
 * the forecasts push-in: distance (m, landscape / portrait), elevation (rad), how far the aim sits
 * toward the camera (lifts the card clear of the lyric), push time; then the rows land one by one
 * (s after the shot starts) and each new bar shrinks from the previous bar's length over SHRINK s
 */
// (glow: the card's resting light-glow, low so its ink stays dark and the labels read)
// (push: mv-cam-c, window 4: was 0.8 s on a cubic ease, 142 px/f at its peak, which smeared the cards; then 1.1 s on a
// min-jerk ease from the three-card wide, still a whip: 72 px/f (16:9), 92 (9:16). Sweep 7: the shot CUTS to the card,
// square to it from `cut` x its distance, and settles in over `push` s, so the rows land on a calm frame)
const FC = { glow: 0.06, d: 0.72, dP: 0.55, elev: 1.12, lift: 0.04, liftP: 0.05, cut: 1.25, push: 1.6, rowAt: [0.5, 1.15], shrink: 0.5 };
/** the great stamp's tethers are drawn this long before its shot starts (it never hangs unheld on screen) */
const TETHER_LEAD = 0.35;
/** the great stamp's shot starts this long after the held "AND" (it is already descending) */
const LAST_AFTER = 0.75;
/** the AI piece grows by this much on each flip (piece scale) */
const AI_GROW = [0.55, 0.68, 0.8, 0.92];
/** the light player's scale in the eighth chair (E's and A's: the bridge and the outro) */
const PLAYER_SCALE = 1.93;
/** the human masks lower in over this long from "gods" */
const HUMANS_IN = 0.9;
/**
 * the swap shot (sweep 7: it was a low camera looking up into black at one or two masks, the weakest chorus frame).
 * Now, from behind NOW, low over the board, looking across the candlelit table at the whale's and the scorpion's seats:
 * the warm rim of candles, the gods' pieces on the board, the gods' masks above, and the human masks lowering in
 * between them; a slow push. az: the direction looked along (rad round the table; π = between the whale and the
 * scorpion); back/push: the camera's distance behind the table's centre at the start / end (m); y: its height; aimD,
 * aimY: the aim point out across the table (m) at the start / end; fov: vertical (deg; cam() widens 9:16 by 1.45);
 * aimX: 9:16 leans its narrow frame toward the whale's pair (m sideways). On "laugh" the candles flare (LAUGH_FLARE);
 * the new porcelain masks catch a little more fill while they arrive (SWAP_FILL); the candles light the throne backs
 * (THRONE_GLOW).
 */
export const SWAP_ROW_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('turnrow') !== '0';
/** 16:9: the swap's lens with the carved human masks (round 4), wide enough to hold all three whole (at 49 the outer two were cut by the frame's sides) */
const SWAP_FOV_WHOLE = 54;
/** round 8 (critic8 defect 2): at 54 the right-hand mask was still cut by the frame's edge once all three were down (155.0-155.57);
 *  a little wider and aimed a hair away from it (m sideways at the aim point; negative = the picture moves left) holds the three whole with room each side. `?turnrow=0` shows the before. */
const SWAP_WHOLE_R8 = { fov: 58, aimX: -0.2 };
const SWAP_CAM = {
  az: Math.PI,
  l: { back: 1.7, push: 1.35, y: [0.46, 0.5], aimD: 6.0, aimY: [2.25, 2.4], fov: HUMAN_CARVED ? (SWAP_ROW_ON ? SWAP_WHOLE_R8.fov : SWAP_FOV_WHOLE) : 49, aimX: HUMAN_CARVED && SWAP_ROW_ON ? SWAP_WHOLE_R8.aimX : 0 },
  p: { back: 1.95, push: 1.6, y: [0.42, 0.46], aimD: 6.0, aimY: [2.05, 2.2], fov: 41, aimX: 0.9 },
};
/**
 * 16:9, the player shot (155.57-156.73, "and the comeback's the machine's"). Sweep 10 round 4, critic4 defect 1: the turn
 * of the song lay across the figure of light's glowing torso, the unsung "the machine's" grey-gold on blue-white wire.
 * The seated figure reaches the frame's foot from any stand here (the table between is seen edge on), so the line goes
 * to the black OVER its head (lyrics3: 'high' in this shot) and the frame makes room for it: the camera stands `back` m
 * further and `y` m high (9:16's own stand), lens `fov`, and looks `rise` m above the old aim, which sets the head a
 * third of the way down. 9:16 keeps its block on the table under the figure.
 */
const PLAYER_FRAME_L = { fov: 34, rise: 0.28, back: 0.4, y: 0.62 };
/**
 * round 9, second run (critic9 defect 2): 9:16's player shot (155.57-156.73, "and the comeback's the machine's"). The AI's
 * nameplate, seen from inside the table, flipped up into its standing place card (ChorusRig.finish) right in front of the
 * figure's lap, dead centre: a plain brown board with its reflection, its dark type unreadable in the cold light. In this
 * shot the figure is the AI, so its plate is left out (flat plate and card). `?plateoff=0` shows the before.
 */
const PLATE_OFF_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('plateoff') !== '0';
/**
 * the swap shot (154.04-155.57), the song's turn, "Now we're the gods who laugh, / and the comeback's the machine's"
 * (sweep 10 round 8, critic8 defect 2): at the kit's 'low' the block's second row, not yet sung and grey, lay over the
 * candle flames and the AI cube's glow. The block now stands on the dark band between the gods' robes, over the candle
 * line: its last row at this fraction of the frame's height (16:9 / 9:16). `?turnrow=0` shows the before.
 */
export const SWAP_LYRIC = { l: 0.685, p: 0.655 };
const LAUGH_FLARE = 0.45;
/** the human masks' porcelain fill through the swap (godtable humans[].light; 1 elsewhere) */
const SWAP_FILL = 1.35;
/** the swap: the candle clusters at the whale's and the scorpion's places throw a wide warm glow up the carved throne
 *  backs behind them (the table's own cluster lights reach only the rim), so the dark band under the masks has form */
const THRONE_GLOW = { power: 0.65, range: 2.3 };
/** the cut to the player comes this long after "laugh" */
const PLAYER_AFTER_LAUGH = 0.42;
/** the pieces on NOW (E's offsets, so the bridge cuts in cleanly) */
const APE_AT = new THREE.Vector3(-0.17, 0, 0.05);
const AI_AT = new THREE.Vector3(0.16, 0, -0.02);
/**
 * our cards on the board, between NOW and the player: [toward the player, sideways] metres
 * in the player's frame (they read from the player's side; the humans slap them from across)
 */
const CARDS_UP_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('cardsup') !== '0';
/**
 * (sweep 10 round 8, second builder, critic8 defect 5's rest) each finished quote rises dimmed over the next one and crossed the
 * cards' white feet: the cards sit this much further up the board, toward NOW (metres), so the rising quote passes under them.
 * The hands, the blue stamps and the forecasts shot follow `cardAt`. `?cardsup=0` shows the before.
 */
const CARDS_UP = { chatbot: 0.14, hands: 0.1, decades: 0.1 };
const CARD_AT: Record<'chatbot' | 'hands' | 'decades', [number, number]> = {
  chatbot: [0.8 - (CARDS_UP_ON ? CARDS_UP.chatbot : 0), 0.0],
  hands: [0.66 - (CARDS_UP_ON ? CARDS_UP.hands : 0), -0.5],
  decades: [0.68 - (CARDS_UP_ON ? CARDS_UP.decades : 0), 0.5],
};
const CARD_YAW = { chatbot: 0.04, hands: 0.16, decades: -0.14 };
const PA = SEAT_ANGLE.new;
const toP = new THREE.Vector3(Math.sin(PA), 0, Math.cos(PA));
const sideP = new THREE.Vector3(Math.cos(PA), 0, -Math.sin(PA));
const cardAt = (now: THREE.Vector3, k: 'chatbot' | 'hands' | 'decades') => now.clone().addScaledVector(toP, CARD_AT[k][0]).addScaledVector(sideP, CARD_AT[k][1]);
const KICK = 0.02;
/** the bright second spiral (the AI piece's track beyond NOW) */
const TRACK2_ON = 0.6;
/** where our side's hands rest at the far rim (x, z; the gold-ringed hand is the third) */
const OUR_HANDS: [number, number, number][] = [
  [-0.38, -2.95, 0.2],
  [0.34, -2.98, -0.15],
  [0.92, -2.82, -0.35],
];
/** the drain: the key turns blue and the candles die across the chorus */
const DRAIN = { blueBy: 9.5, candlesTo: 0.18 };
const GRADE = { exposure: 1.0, bloom: 0.45, halation: 0.25, vignette: 0.5, lift: [0.002, 0.003, 0.006] as [number, number, number], gain: [0.94, 0.98, 1.06] as [number, number, number], saturation: 0.9, contrast: 1.1 };

type ShotId = 'swap' | 'player' | 'cards' | 'forecast' | 'last';

export interface Ch3 {
  T: T3;
  rig: ChorusRig;
  spans: { id: ShotId; t0: number; t1: number }[];
  decal: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  now: THREE.Vector3;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** the AI's ruled light: in 'last' the great stamp hangs from four tethers from the player's brain (no arm; docs/progress/02-and-yet-r2.md item 10) */
let ruled: RuledLight | null = null;
/** the blue stamp in play this sub-frame: its handle and its beat (set by blueStamp, drawn with the ruled light) */
let blueHold: { grip: THREE.Vector3; t0: number; release: number } | null = null;

export function setup3(ctx: SectionCtx, rig: ChorusRig): Ch3 {
  const T = times3(ctx);
  const list: { id: ShotId; t0: number }[] = [
    { id: 'swap', t0: T.start },
    { id: 'player', t0: T.laugh + PLAYER_AFTER_LAUGH },
    { id: 'cards', t0: T.chatbot - 0.48 },
    { id: 'forecast', t0: T.ayC + FORECAST_AFTER },
    { id: 'last', t0: T.ay + LAST_AFTER },
  ];
  const spans = list.map((s, i) => ({ ...s, t1: list[i + 1]?.t0 ?? T.end }));
  const decal = markDecal('light');
  decal.scale.setScalar(0.47);
  ctx.group.add(decal);
  return { T, rig, spans, decal, now: squarePos(SQ.now).setY(GT.tileY) };
}

function spanAt(C: Ch3, t: number) {
  let s = C.spans[0];
  for (const x of C.spans) if (t >= x.t0) s = x;
  return s;
}

function cam(ctx: SectionCtx, pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, aperture: number, kick = 0, t = 0) {
  const p = pos.clone();
  p.y -= kick * KICK;
  if (kick > 0.01) p.add(shake(t * 1.7, 0.008 * kick, 7));
  ctx.cin.shot(p, tgt, { fov: ctx.cin.portrait ? fov * 1.45 : fov, aperture, focus: p.distanceTo(tgt) });
}

function card(C: Ch3, k: CardKey, extra: Partial<CardPose>) {
  const c = C.rig.cards.get(k);
  if (!c) return;
  c.group.visible = true;
  c.set({ offset: { x: 0, y: 0, z: 0 }, flip: 0, lift: 0, tiltX: 0, tiltZ: 0, bend: 0, scale: 1, glow: 0, dim: 0, ink: { amount: 0 }, inkBack: { amount: 0 }, ...extra });
}

/** the human side: where the hands come from (across the board from the player) */
const HUMAN_SIDE = toP.clone().negate();

/** the deal of card k (slap at tSlap; `which` hand; `stay` keeps the hand for the taps): one motion for the card and the hand */
function dealOf(C: Ch3, k: 'chatbot' | 'hands' | 'decades', t: number, tSlap: number, stay = DEAL.stay): DealState {
  const pos = cardAt(C.now, k).setY(GT.tileY + 0.006);
  return dealMotion(t, {
    rest: { pos, yaw: PA + CARD_YAW[k] },
    tLand: tSlap,
    from: HUMAN_SIDE.clone().addScaledVector(sideP, DEALER[k].side),
    cardScale: SCALE.card,
    handScale: SCALE.hand,
    groupScaled: true,
    mirror: DEALER[k].hand === 1,
    carry: DEAL.carry,
    dist: DEAL.dist,
    height: DEAL.height,
    flight: DEAL.flight,
    dropH: DEAL.drop,
    back: DEAL.back,
    stay,
    leave: DEAL.leave,
  });
}

/**
 * the human hand that deals card k (the card's pose comes from the same dealOf, so the card sits in
 * the grip until the fingers open), and on the extra beats taps the card with its index (knocks)
 */
function humanSlap(C: Ch3, k: 'chatbot' | 'hands' | 'decades', t: number, d: DealState, taps: number[] = []) {
  const which = DEALER[k].hand;
  const h = C.rig.humans[which];
  h.group.scale.setScalar(SCALE.hand);
  let pos = d.hand.pos;
  let quat = d.hand.quat;
  let pose = d.pose;
  if (taps.length) {
    // after the slap the hand turns palm-down over the card and taps it with the index on each beat
    const kn = knocks(t, taps, [{ lift: TAP.lift, force: 0.5, strike: 0.14, hang: 0.02, liftDur: 0.26, recoil: 0.2 }, { lift: TAP.lift * 1.15, force: 0.7, strike: 0.14, hang: 0.02, liftDur: 0.26, recoil: 0.2 }]);
    const tIn = d.tRel + DEAL.flight + DEAL.stay;
    const w = easeIO(seg(t, tIn, taps[0] - 0.36), 1.8, 2.4) * (1 - easeIO(seg(t, taps[taps.length - 1] + 0.1, taps[taps.length - 1] + 0.42), 2, 2));
    if (w > 0) {
      const cardC = cardAt(C.now, k).setY(GT.tileY + 0.006 + CARD.t * SCALE.card);
      const contact = cardC.clone().addScaledVector(HUMAN_SIDE, TAP.at * CARD.h * SCALE.card).addScaledVector(sideP, -0.04 * Math.sign(DEALER[k].side));
      // fingers point across the card along the deal (the arm stays out beside the pieces), angled down;
      // the wrist cocks with the knock
      const along = HUMAN_SIDE.clone().addScaledVector(sideP, DEALER[k].side).normalize().negate();
      const fingers = along.clone().setY(-0.62 - kn.wrist * 0.8);
      const qT = handBasis(fingers, V(0, 1, 0).addScaledVector(along, 0.35));
      const tapPose = nudgePose(mixPose(HAND_POSES.tap, HAND_POSES.point, TAP.fingers), [0.1 * kn.squash, kn.trail[1], kn.trail[2], kn.trail[3], 0]);
      const down = V(0, -1, 0).applyQuaternion(qT.clone().invert());
      const pT = handForPoint(qT, tipSurfaceLocal(tapPose, 0, down, which === 1), contact.clone().add(V(0, kn.h, 0)), SCALE.hand);
      // it turns over on an arc (up and over), so the turning hand never sweeps the table
      pos = pos.clone().lerp(pT, w).add(V(0, TAP.arc * Math.sin(Math.PI * w), 0));
      quat = quat.clone().slerp(qT, w);
      pose = mixPose(pose, tapPose, w);
    }
  }
  h.group.position.copy(pos);
  h.group.quaternion.copy(quat);
  h.set({ pose, time: t });
  h.group.visible = d.handVisible;
  const card = C.rig.cards.get(k);
  if (card && d.handVisible) {
    contactCheck(`ch3/${k}`, t, () => h.spheres(), () => [cardBox(card), planeBox(GT.topY)], { allow: d.allow });
    // neither the arm nor the card it carries may pass through the pieces on NOW
    const pieces = () => (['ape', 'ai'] as const).flatMap((p) => (C.rig.pieces.get(p)?.group.visible ? [boundsBox(C.rig.pieces.get(p)!.group, p, 0.1)] : []));
    contactCheck(`ch3/${k}-pieces`, t, () => [...h.spheres(2), ...slabSpheres(cardBox(card), 8, 'card')], pieces);
  }
}

/** the blue light stamp at a card, hanging from the AI piece's tethers (BLUE_TETHER) */
function blueStamp(C: Ch3, at: THREE.Vector3, tHit: number, t: number) {
  const rig = C.rig;
  const st = rig.lstamp!;
  const sl = slamMotion(t, tHit, BLUE);
  // it arrives just for its beat and leaves (rising out of frame) after
  const onScreen = t > tHit - BLUE_IN && t < tHit + BLUE_OUT;
  st.group.scale.setScalar(SCALE.stamp);
  // yaw PA: the arm of threads leaves to the side, the AND YET on the block faces the player's side (the camera)
  const enter = 1 - smooth(seg(t, tHit - BLUE_IN, tHit - BLUE_IN + 0.25));
  // ... and it rises away the same way it came, fading, as its tethers draw it back
  const leave = smooth(seg(t, tHit + BLUE_OUT - 0.25, tHit + BLUE_OUT));
  const fade = onScreen ? seg(t, tHit - BLUE_IN, tHit - BLUE_IN + BLUE_TETHER.fade) * (1 - seg(t, tHit + BLUE_OUT - BLUE_TETHER.fade, tHit + BLUE_OUT)) : 0;
  st.set({ pos: { x: at.x, y: at.y + sl.height + 0.5 * (enter + leave), z: at.z }, yaw: PA, tiltX: sl.tiltX, squash: sl.squash, time: t, glow: 0.6 + 1.6 * sl.kick, opacity: fade });
  const grip = st.group.position.clone().add(V(0, 0.62 * SCALE.stamp, 0));
  blueHold = onScreen ? { grip, t0: tHit - BLUE_IN, release: tHit + BLUE_OUT - BLUE_TETHER.back } : null;
  return { sl, grip };
}

export function update3(ctx: SectionCtx, C: Ch3, sub: SubFrame) {
  const t = sub.t;
  const T = C.T;
  const rig = C.rig;
  rig.hideAll();
  // the shot (and everything that switches with it) from the output frame's time: no double-exposed cut frames
  const sp = spanAt(C, sub.frameT);
  const blue = smooth(seg(t, T.start, T.start + DRAIN.blueBy));
  const landT = T.end - GREAT.landBeforeEnd;
  const fade = smooth(seg(t, landT + 0.6, T.end));
  const candles = lerp(1, 0.55, blue) * lerp(1, DRAIN.candlesTo / 0.55, smooth(seg(t, T.ay, landT))) * (1 - fade);
  const laughA = t >= T.laugh ? Math.exp(-(t - T.laugh) / 1.6) * clamp01((t - T.laugh) / 0.1) : 0;
  const lean = smooth(seg(t, T.ay, landT));
  const masks: Partial<Record<GodId, { light?: number; laugh?: number; lean?: number; peer?: number }>> = {};
  const humans: Partial<Record<GodId, { show?: number; laugh?: number; lean?: number; peer?: number; light?: number }>> = {};
  const showH = smooth(seg(t, T.gods - 0.1, T.gods - 0.1 + HUMANS_IN));
  for (const id of ['tiger', 'redwood', 'scorpion', 'whale', 'bacteria', 'smallpox'] as GodId[]) {
    masks[id] = { light: lerp(0.8, 0.45, blue) * (1 - fade), laugh: laughA, lean: lean * 0.8, peer: lean };
    humans[id] = { show: showH, laugh: laughA, lean: lean * 0.9, peer: lean, light: (sp.id === 'swap' ? SWAP_FILL : 1) - 0.7 * fade };
  }
  rig.table(ctx, {
    t,
    candles,
    flare: LAUGH_FLARE * laughA,
    trail: SQ.now,
    squareLight: (i) => (i === SQ.now ? 0.3 + 0.7 * smooth(seg(t, landT, landT + 0.4)) : 0),
    track2: lerp(TRACK2_ON, 1, smooth(seg(t, T.ay, landT))) * (sp.id === 'last' || sp.id === 'swap' || sp.id === 'player' ? 1 : 0),
    track2Light: () => 0,
    layers: { fires: 0.25 * (1 - blue), farms: 0.4 * (1 - blue), cities: lerp(0.8, 0.35, blue), moon: 0 },
    masks,
    humans,
    // the eighth chair the player sits in (as in the bridge and the outro)
    newChair: 1,
    newChairGlow: 0.6,
    apeSeat: 1 - smooth(seg(t, T.ay, landT)),
    ember: smooth(seg(t, landT - 1, landT)),
    smoke: smooth(seg(t, landT, T.end)),
    boardCold: lerp(0.2, 0.85, smooth(seg(t, T.start, landT))),
    board: lerp(1, 0.85, blue),
    gutter: smooth(seg(t, landT - 0.5, T.end)),
    lights: [
      { pos: C.now.clone().add(V(0, 1.2, 0.6)), color: new THREE.Color(0.24, 0.48, 1.0), power: 0.8 * blue + 1.0 * smooth(seg(t, landT - 0.3, landT + 0.2)) * (1 - fade), range: 3 },
      ...(sp.id === 'swap' ? (['whale', 'scorpion'] as GodId[]).map((g) => ({ pos: V(Math.sin(SEAT_ANGLE[g]) * 2.95, 0.5, Math.cos(SEAT_ANGLE[g]) * 2.95), color: new THREE.Color(1.0, 0.6, 0.28), power: THRONE_GLOW.power * candles * (1 + LAUGH_FLARE * laughA), range: THRONE_GLOW.range })) : []),
    ],
    moonShaft: 0.3,
  });
  CARDS_LIGHT.set({ blue });
  // the pieces on NOW: the small ape and the AI piece, which grows on every flip
  const flips = [T.ayA, T.ayB, T.ayC];
  let k = 0;
  for (const f of flips) if (t >= f + FLIP_AFTER) k++;
  const gT = k > 0 ? easeOutExpo(seg(t, flips[k - 1] + FLIP_AFTER, flips[k - 1] + FLIP_AFTER + 0.4)) : 1;
  const aiScale = k > 0 ? lerp(AI_GROW[k - 1], AI_GROW[k], gT) : AI_GROW[0];
  rig.piece('ape', C.now.clone().add(APE_AT), Math.PI * 0.85, { evolve: 1, time: t, glow: 0.1 }, 0.55);
  rig.piece('ai', C.now.clone().add(AI_AT), Math.PI, { grow: 1, time: t, glow: 0.15 + 0.5 * (k > 0 ? Math.exp(-(t - flips[k - 1] - FLIP_AFTER) / 0.4) : 0) }, aiScale);
  // the new player in the eighth chair (as in the bridge and the outro)
  const lp = rig.lp!;
  const seat = seatSurface('new');
  lp.group.visible = true;
  lp.group.position.copy(seat.pos);
  lp.group.rotation.y = seat.yaw;
  lp.group.scale.setScalar(PLAYER_SCALE);
  // our cards
  const keys: ('chatbot' | 'hands' | 'decades')[] = ['chatbot', 'hands', 'decades'];
  const slapT = [T.chatbot + SLAP_AT, T.hands + SLAP_AT, T.decades + SLAP_AT];
  const deals: DealState[] = [];
  keys.forEach((kk, i) => {
    const d = dealOf(C, kk, t, slapT[i], kk === 'decades' ? T.bet + 0.12 - slapT[i] : DEAL.stay);
    deals.push(d);
    if (!d.cardVisible) return;
    const fcP = kk === 'decades' ? forecastPose(C, t) : {};
    const fl = flipMotion(t, flips[i] + FLIP_AFTER, { hop: 0.16 });
    // the deal places the card (in the hand, in flight, the slap and its skid); the flip takes over its bend once it starts
    card(C, kk, { ...fcP, ...d.card, ...fl, bend: t > flips[i] + FLIP_AFTER ? fl.bend : d.card.bend, ink: { ...inkMotion(t, flips[i]), kind: 'light', uv: [0.5, 0.42] }, glow: t > flips[i] + FLIP_AFTER ? (kk === 'decades' ? FC.glow : 0.5) + 0.8 * Math.exp(-(t - flips[i] - FLIP_AFTER) / 0.5) : 0, dim: sp.id === 'last' ? 0.5 * lean : 0 });
  });
  // the blue AND YET pressed into the board at the end
  C.decal.visible = t > landT - 0.05;
  // L: the point the 'last' camera frames (unchanged); LS: where the great stamp lands and presses AND YET
  const L = C.now.clone().addScaledVector(toP, -GREAT.ahead);
  const LS = L.clone().addScaledVector(toP, -GREAT.clear).addScaledVector(sideP, -(ctx.cin.portrait ? GREAT.sideP : GREAT.side));
  C.decal.position.copy(LS).setY(GT.tileY + 0.014);
  C.decal.rotation.y = PA + Math.PI;
  C.decal.material.uniforms.uAmt.value = smooth(seg(t, landT, landT + 0.5)) * (1 - 0.75 * fade);
  C.decal.material.uniforms.uSpread.value = smooth(seg(t, landT, landT + 1.2));

  const P = ctx.cin.portrait;
  const id = sp.id;
  let lpArm: { target: THREE.Vector3; amt: number; grip: number } | null = null;
  if (id === 'swap') {
    // from behind NOW, low, across the candlelit table: the human masks lower in between the gods' masks (SWAP_CAM)
    const u = easeIO(seg(t, sp.t0, sp.t1));
    const S = P ? SWAP_CAM.p : SWAP_CAM.l;
    const fw = V(Math.sin(SWAP_CAM.az), 0, Math.cos(SWAP_CAM.az));
    const sd = V(fw.z, 0, -fw.x);
    const pos = fw.clone().multiplyScalar(-lerp(S.back, S.push, u)).setY(lerp(S.y[0], S.y[1], u));
    const tgt = fw.clone().multiplyScalar(S.aimD).addScaledVector(sd, S.aimX).setY(lerp(S.aimY[0], S.aimY[1], u));
    cam(ctx, pos, tgt, S.fov, 0.012, 0, t);
  } else if (id === 'player') {
    // the new player at the table, across the board; it lifts its head on "machine's"
    const u = smooth(seg(t, sp.t0, sp.t1));
    const head = seat.pos.clone().add(V(0, 0.95 * PLAYER_SCALE * 0.75, 0));
    const pos = C.now.clone().addScaledVector(toP, lerp(1.1, 1.45, u)).addScaledVector(sideP, -0.35).setY(lerp(0.42, 0.5, u));
    const aim = head.lerp(seat.pos.clone().setY(0.3), 0.35);
    if (!P) aim.y += PLAYER_FRAME_L.rise;
    cam(ctx, P ? pos.addScaledVector(toP, -0.4).setY(0.6) : pos.addScaledVector(toP, -PLAYER_FRAME_L.back).setY(PLAYER_FRAME_L.y), aim, P ? 46 : PLAYER_FRAME_L.fov, 0.02, 0, t);
  } else if (id === 'cards' || id === 'forecast') {
    // one shot over our three cards, from the player's side, high: each is slapped down by a human
    // hand from across the table and flipped by the blue light stamp; the flipped backs stay in view
    // (which card is in play switches between beats; in portrait that is a cut, so it switches on the frame's time)
    const ft = sub.frameT;
    const active = ft < (flips[0] + slapT[1]) / 2 ? 0 : ft < (flips[1] + slapT[2]) / 2 ? 1 : 2;
    const kk = keys[active];
    const at = cardAt(C.now, kk).setY(GT.topY + 0.03);
    humanSlap(C, kk, t, deals[active], active === 2 ? [T.bubble, T.bet] : []);
    blueStamp(C, at, flips[active], t);
    // the frame drifts toward the card being played (sideways along the spread)
    const sx = (k: number) => CARD_AT[keys[k]][1];
    // landscape holds all three cards (a slow push, no pan: a pan would smear the flips);
    // portrait is too narrow for three, so it CUTS to the card being played, between beats
    const fx = P ? sx(active) * 0.85 : 0;
    // (the cards sit mid-frame, NOW and the AI piece at the top, the lyric over empty board below)
    const dolly = smooth(seg(t, sp.t0, slapT[2] + 1.2));
    const pos = C.now.clone().addScaledVector(toP, lerp(1.56, 1.42, dolly)).addScaledVector(sideP, fx).setY(GT.topY + lerp(1.02, 0.94, dolly));
    const tgt = C.now.clone().addScaledVector(toP, 0.68).addScaledVector(sideP, fx * 0.9).setY(GT.topY + 0.02);
    // then the forecasts card: a cut, square to it, and a slow settle in until it fills ~60% of the frame height
    if (id === 'forecast') {
      const push = minJerk(seg(t, sp.t0, sp.t0 + FC.push));
      const dc = cardAt(C.now, 'decades');
      const cy = PA + CARD_YAW.decades;
      const dirZ = V(Math.sin(cy), 0, Math.cos(cy));
      const d = (P ? FC.dP : FC.d) * lerp(FC.cut, 1, push);
      const tgt2 = dc.clone().addScaledVector(dirZ, P ? FC.liftP : FC.lift).setY(GT.tileY);
      const pos2 = tgt2.clone().addScaledVector(dirZ, d * Math.cos(FC.elev)).setY(GT.tileY + d * Math.sin(FC.elev));
      cam(ctx, pos2, tgt2, 36, 0.004, 0, t);
    } else cam(ctx, pos, tgt, P ? 46 : 44, 0.004, 0, t);
  } else {
    // the great stamp: down over NOW, slowly, held up high by the arm of light
    const big = rig.bigStamp!;
    const u = seg(t, T.ay, landT);
    const yy = lerp(GREAT.startY, 0, 1 - Math.pow(1 - easeInOutCubic(u), 1.35));
    big.group.visible = true;
    // after the press it lifts off and fades, leaving the blue AND YET on the board
    const off = smooth(seg(t, landT + GREAT.liftAfter, landT + GREAT.liftAfter + GREAT.liftDur));
    big.set({ pos: { x: LS.x, y: GT.tileY + 0.004 + Math.max(0, yy) + 0.5 * off, z: LS.z }, yaw: PA + Math.PI, time: t, glow: 0.4 + 0.5 * smooth(seg(t, landT - 0.2, landT + 0.1)) * (1 - off), squash: t > landT ? 0.25 * Math.exp(-(t - landT) / 0.3) : 0, opacity: 1 - off });
    big.group.scale.setScalar(GREAT.scale);
    const grip = big.group.position.clone().add(V(0, 0.62 * GREAT.scale, 0));
    lpArm = { target: grip, amt: smooth(seg(t, sp.t0, T.ay + 0.6)) * (1 - fade), grip: 1 };
    // the humans and the gold-ringed hand lean in at the rim (still, watching)
    // camera: from our side, low, the stamp descending into the frame; then up over the board
    // from our side (across from the player), low, looking up at the great stamp over the
    // board with the masks around it; then a crane up to straight down for the landing
    const a = C.now.clone().addScaledVector(toP, -2.6).addScaledVector(sideP, 0.9).setY(0.55);
    const b2 = L.clone().addScaledVector(toP, -0.45).addScaledVector(sideP, 0.08).setY(3.0);
    const cu = easeInOutCubic(seg(t, T.ay + 2.2, landT - 0.2));
    const pos = a.clone().lerp(b2, cu);
    const lookUp = L.clone().setY(Math.max(0.4, yy * 0.75 + 0.3));
    const tgt = lookUp.lerp(L.clone().addScaledVector(toP, 0.25).setY(0.0), cu);
    cam(ctx, P ? pos.addScaledVector(toP, -0.6).setY(pos.y + 0.5) : pos, tgt, lerp(40, 34, cu), lerp(0.012, 0.005, cu), 0, t);
  }
  lp.update({
    t,
    reveal: 1,
    glow: 1 + 0.4 * blue,
    lean: 0.12 + (lpArm ? 0.05 * lpArm.amt : 0),
    headPitch: lerp(0.25, 0.42, lean) - 0.3 * smooth(seg(t, T.machine - 0.2, T.machine + 0.3)) * (1 - smooth(seg(t, T.chatbot - 0.3, T.chatbot))),
    pulse: 0.6 * Math.exp(-Math.max(0, t - T.machine) / 0.4) * (t > T.machine ? 1 : 0),
    armR: { amt: 0 },
  });
  // the great stamp hangs from four ruled tethers from the player's brain (it has no hands; heroes/ay-aimove.ts)
  if (!ruled) {
    ruled = new RuledLight(ctx.cin.lensUniforms);
    (lp.group.parent ?? ctx.group).add(ruled.group);
  }
  ruled.begin();
  if (blueHold && (sp.id === 'cards' || sp.id === 'forecast')) {
    const hs = BLUE_TETHER.hs * SCALE.stamp;
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => blueHold!.grip.clone().add(V(x * hs, 0, z * hs)));
    const from = rig.pieces.get('ai')!.anchor('brain');
    tethers(ruled, from, pts, { t, t0: blueHold.t0, dur: BLUE_TETHER.dur, release: blueHold.release, back: BLUE_TETHER.back, width: BLUE_TETHER.width });
  }
  blueHold = null;
  if (lpArm) {
    const hs = 0.07 * GREAT.scale; // the four tether points round the stamp's handle
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => lpArm!.target.clone().add(V(x * hs, 0, z * hs)));
    // (they start TETHER_LEAD before the shot, so the stamp is already held when 'last' cuts in)
    tethers(ruled, lp.head(), pts, { t, t0: sp.t0 - TETHER_LEAD, dur: 0.35, release: landT + GREAT.liftAfter, back: 0.5, width: 2.0, alpha: 1 - fade });
  }
  ruled.end();
  // (9:16's player shot: the AI's nameplate left out, PLATE_OFF)
  rig.finish(ctx, PLATE_OFF_ON && P && id === 'player' ? { hide: ['new'] } : {});
  ctx.cin.scene.background = new THREE.Color(0x020306);
  const G = ctx.cin.grade;
  G.exposure = GRADE.exposure * (1 - 0.7 * fade);
  G.bloom = GRADE.bloom;
  G.halation = GRADE.halation;
  G.vignette = GRADE.vignette + 0.2 * fade;
  G.lift = GRADE.lift;
  G.gain = [lerp(1.02, GRADE.gain[0], blue), 1.0, lerp(0.96, GRADE.gain[2], blue)];
  G.saturation = GRADE.saturation;
  G.contrast = GRADE.contrast;
}

/** the forecasts card's rows and bars: 2015's bar at full length; 2020 lands and its bar shrinks from there; then 2025 */
function forecastPose(C: Ch3, t: number) {
  const sp0 = C.spans.find((x) => x.id === 'forecast')!.t0;
  const r1 = sp0 + FC.rowAt[0];
  const r2 = sp0 + FC.rowAt[1];
  const L = FORECAST_LENS;
  const s1 = smooth(seg(t, r1 + 0.08, r1 + 0.08 + FC.shrink));
  const s2 = smooth(seg(t, r2 + 0.08, r2 + 0.08 + FC.shrink));
  const b1 = t < r1 ? 0 : lerp(L[0], L[1], s1);
  const b2 = t < r2 ? 0 : lerp(L[1], L[2], s2);
  const moving = (t > r1 && t < r1 + 0.1 + FC.shrink) || (t > r2 && t < r2 + 0.1 + FC.shrink) ? 1 : 0;
  return { rows: 1 + seg(t, r1, r1 + 0.15) + seg(t, r2, r2 + 0.15), bars: [L[0], b1, b2] as [number, number, number], barEdge: moving };
}

export function hud3(ctx: SectionCtx, C: Ch3, t: number) {
  const sp = spanAt(C, t);
  const c = ctx.cin.hud;
  if (sp.id === 'forecast') {
    // the source of the forecasts, small, top right
    const a = clamp01((t - sp.t0 - FC.push) / 0.3) * (1 - clamp01((t - sp.t1 + 0.25) / 0.25));
    c.save();
    c.globalAlpha = a;
    c.textAlign = 'right';
    c.font = `500 ${ctx.cin.portrait ? 18 : 15}px "Martian Mono"`;
    c.fillStyle = HUD.dim;
    c.fillText(CHORUS.forecastSrc, ctx.cin.W - 64, ctx.cin.portrait ? 150 : 96);
    c.restore();
  }
}

export function lyrics3(ctx: SectionCtx, C: Ch3, t: number): LyricLook {
  const sp = spanAt(C, t);
  const width = ctx.cin.portrait ? undefined : LYRIC_W_L;
  const voices = { lead: LEAD_LOOK, choir: CHOIR_LOOK };
  // the bridge's last line is held into the swap: the first line here waits for it to rise clear (in 9:16 both wrap to two lines)
  // (16:9's player shot: the line sits in the black over the figure's head, PLAYER_FRAME_L)
  if (sp.id === 'player' && !ctx.cin.portrait) return { place: 'high', ...LEAD_LOOK, voices, clearFirst: true, width };
  if (sp.id === 'swap' && SWAP_ROW_ON) return { place: ctx.cin.portrait ? SWAP_LYRIC.p : SWAP_LYRIC.l, ...LEAD_LOOK, voices, clearFirst: true, width };
  if (sp.id === 'swap' || sp.id === 'player') return { place: 'low', ...LEAD_LOOK, voices, clearFirst: true, width };
  // (round 8, CARDS_ROW: 16:9's block a little lower, so its top row stands clear of the middle card's foot)
  const cardsPlace = ctx.cin.portrait ? CARDS_LYRIC_P : CARDS_ROW_ON ? CARDS_ROW.l : 'low';
  if (sp.id === 'cards' && t < C.T[CARDS_CLEAR_TO]) return { place: cardsPlace, ...CHOIR_LOOK, voices, clearFirst: true, width };
  if (sp.id === 'cards') return { place: cardsPlace, ...CHOIR_LOOK, voices, width };
  if (sp.id === 'last') return { place: ctx.cin.portrait ? 0.82 : 'low', ...CHOIR_LOOK, voices, width };
  return { place: 'low', ...CHOIR_LOOK, voices, width };
}

