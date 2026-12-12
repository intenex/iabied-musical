import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { HAND_POSES, cardBox, flipMotion, hoverMotion, jumpMotion, mixPose, slamMotion, type CardPose } from '../../../heroes/cards.ts';
import { GT, SQ, TRACK, maskRest, squarePos, squareTangent, type GodId } from '../../../heroes/godtable.ts';
import { contactCheck, planeBox } from '../../../kit/contact.ts';
import { clamp01, easeInOutCubic, easeOutExpo, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { HUD, mono } from '../../../hud.ts';
import { CHORUS, TABLE } from '../copy.ts';
import { CH12_LYRIC_W, ChorusRig, SCALE, dieOn, inkAt, onTable, pile, type CardKey } from './ch-rig.ts';
import { times1, type T1 } from './ch-times.ts';

/**
 * CHORUS 1 · 68.80–89.26 · "AND YET" (builder C)
 *
 * Shots (each starts CUT_LEAD before its word; hits key to the sung words):
 *   A  windup   68.80  the gold-ringed hand lifts the brass AND YET stamp over
 *                      the gods' card pile (out of B's pre-chorus)
 *   B  slam1    69.80  "AND YET!": the stamp slams the pile's top card; every
 *                      candle flares, the cards jump, the camera kicks
 *   C  row      70.34  "No claws, no shell, no poison": three objection cards
 *                      in a row flip on their words: TOOLS / HOUSES / MEDICINE
 *   D  slam2    72.40  "AND YET!": the stamp slams the scorpion's NO COMEBACK
 *                      card; it flips: the comeback is the stamp itself
 *   E  run      73.20  "Tamed the fire, built the farms, and they ain't done
 *                      yet": the ape piece runs evolution's clock (the spiral
 *                      track); fire builds across the held "Tamed", fields on
 *                      "farms", iron and city lights on "done"; the years
 *                      readout shrinks: 1,000,000 → 12,000 → 3,000
 *   F  moon     77.68  "Walked on the moon with no rocket in their blood": a
 *                      Saturn V rises taller than the redwood; the redwood's
 *                      300 FT card flips to THE MOON · 384,400 KM · 1969 on
 *                      "moon"; a bootprint lands on "blood"
 *   G  slam3    80.02  "AND YET!": the ape piece lands on NOW, the bacteria
 *                      card (RECORD: UNBEATEN) is stamped and flips, the masks recoil
 *   H  echo     80.76  "(And yet, and yet)": two small echo stamps
 *   I  tail     82.74  the board blazes; a slow push into the ape piece's head,
 *                      its brain lit as wiring (verse 2 starts on the wiring)
 * Book: Ch. 1, "the history of our species as it actually happened" (fire,
 * farms, iron, the Moon) and the gods' objections, each answered "And yet."
 * Words: copy.ts CARDS (cards), CHORUS (HUD), TABLE (squares).
 */

// ---------------------------------------------------------------- tuning
/** every shot cuts this long before its first word */
const CUT_LEAD = 0.08;
/**
 * the run -> Moon read-along hand-off ("...ain't done yet" -> "Walked on the moon..."): from the word RUN_CLEAR.from to
 * RUN_CLEAR.to the incoming line waits for the outgoing one to rise clear and then draws in place (the kit's
 * `clearFirst`), so the two never cross. Before (round 3, review-c 77.3-77.7) the Moon line arrived blurred under the
 * rising "Tamed" line over the run's smeared board, and neither read. Both words are times in ch-times.ts (times1).
 */
const RUN_CLEAR = { from: 'done', to: 'moon' } as const;
/** the clock's small labels (its title, the steps, EACH STEP FASTER): type size and the steps' row height (13 px was too small on a phone) */
const CLOCK_LABEL = { px: 18, row: 25 };
/** 9:16's Moon shot: the line sits this high (fraction of the frame), on the dark board above the near tile (white on the pale tile read at 2:1) */
const MOON_LYRIC_P = 0.655;
/**
 * 16:9's Moon shot (77.6-79.6, round 3 second builder): a soft graduated shade over the frame's foot, the way a
 * cinematographer lays a grad filter on a hot foreground, from `from` (none) down to `to` (`k` black) and held to the
 * bottom. The read-along lies low over the lit board there, and while the lens is still on the board (to ~79.0) "IN
 * THEIR BLOOD", not yet sung and grey, sat on the brightest, most smeared ground of the film (critic3 defects 2 and 9).
 * Constant for the whole shot (it cuts in and out with it, nothing animates). k 0 = the old picture.
 */
const MOON_FOOT = { from: 0.5, to: 0.8, k: 0.55 };
/** a card starts flipping this long before its word (so it's face-over on the word) */
const FLIP_LEAD = 0.1;
/** the scorpion card pops over this long after the second slam */
const SLAM2_FLIP_AFTER = 0.32;
/** the bacteria card flips this long after the third slam */
const SLAM3_FLIP_AFTER = 0.32;
/** slam heights (metres above the card) and times (s): `drop` long enough to read the fall, `hold` long enough to read the die pressed flat */
const SLAM = { hover: 0.22, rise: 0.4, wind: 0.32, drop: 0.1, hold: 0.2, lift: 0.9 };
/**
 * slam 2 in 16:9 (71.9-73.1; sweep 10 round 8, second builder, critic8 defect 9): "NO CLAWS, NO SHELL, NO POISON, AND YET!" lay across the
 * gold ape's legs at the frame's foot. The camera rises `camUp` m and backs off `back` m (as 9:16's does), aim `aimUp` m higher: the
 * ape stands smaller, above the row, which now crosses its podium's dark base. (aimUp 0.05 / camUp 0.06 was tried: no visible change.) `?slamrow=0` shows the before.
 */
const SLAM_ROW_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('slamrow') !== '0';
const SLAM_ROW = { aimUp: 0, camUp: 0.3, back: 0.3 };
/** the first slam (the opener, close): the stamp hovers low over the pile so the wind-up stays in frame */
const SLAM1 = { hover: 0.1, rise: 0.2, wind: 0.34, drop: 0.1, hold: 0.24, lift: 0.9 };
/**
 * where slam 1 (and slam 3, on the same mark) prints AND YET on the bacteria card, and slam 2 on the scorpion
 * card (front uv). The die is as wide as a card, so v stays high enough that it clears the wax seal (v 0.02–0.22).
 */
const BAC_INK: [number, number] = [0.5, 0.44];
const SCORP_INK: [number, number] = [0.5, 0.44];
/** where the second echo prints on the back of MEDICINE (back uv) */
const ECHO2_AT: [number, number] = [0.78, 0.86];
/** where the first echo stamp hits the flipped bacteria card (front-side uv, i.e. mirrored on its back): the top corner, clear of the cascade */
const ECHO1_AT: [number, number] = [0.2, 0.9];
/** echo stamps: smaller, quicker */
const ECHO = { hover: 0.14, rise: 0.22, wind: 0.18, drop: 0.07, hold: 0.16, lift: 0.5, size: 0.42 };
/**
 * slam 1 jolts the pile. The stamped bacteria card is pinned under the die, and the redwood card lies half
 * under it, so the redwood bounces on its free side only: `lift` (card units) keeps its covered half below
 * the bacteria card's underside (STACK_STEP minus a card's thickness is 0.023), `roll` (radians) raises the
 * free edge.
 */
const PILE_JOLT = { lift: 0.016, roll: 0.06 };
/** the Moon card slides out from under the bacteria card just before it flips (it can't flip while pinned): card units, seconds */
const MOON_SLIDE = { dist: 0.42, dur: 0.24 };
/** camera kick on a slam (metres) and handheld shake */
const KICK = 0.035;
const SHAKE = 0.014;
/** the run: how long before "farms" / "done" / "yet" the piece leaves for the next mark */
const RUN = { toFire: 0.55, toFarms: 0.32, toIron: 0.42, moonDur: 0.62 };
/**
 * the run starts from the square the ape piece already stands on (the intro's MOVE 1 left it one square on, at
 * 1,600,000; the pile is laid round it there). It used to start from square 0, so on "Tamed" the piece jumped back a
 * square toward the lens and turned in one frame (a double exposure at 73.33). RUN_TURN: the fraction of the first leg
 * over which it turns from its pile pose to face along the track
 */
const RUN_TURN = 0.35;
/** slam3's close insert holds on the flipped RECORD: BEATEN card until this long after the first echo "yet", then cuts to the wide (the masks' recoil) */
const RECOIL_AFTER_ECHO1 = 0.25;
/** the echo shot (the second echo stamp) cuts in this long before the second "yet" */
const ECHO_LEAD = 0.34;
/** slam3's insert: distance from the card (m) and how far the aim sits toward the camera (lifts the card in frame, clear of the lyric) */
const INSERT = { d: 0.66, dP: 0.52, elev: 1.12, lift: 0.075, liftP: 0.04 };
/** the bootprint macro cuts in this long before "blood" */
const BOOT_LEAD = 0.1;
/**
 * the bootprint macro on the Moon card (sweep 10 round 3: off). It held only 79.60-79.83, seven frames between the Moon
 * shot and the slam3 insert: a stutter in which the card couldn't be read, and the Moon line lay over the card's own
 * "THE MOON". Off, the Moon shot holds to the slam3 cut. true brings the insert back (it cuts in BOOT_LEAD before "blood").
 */
const BOOT_INSERT = false;
/** the Saturn V lifts off over this long from "rocket" (B's rise 0..1) */
const LIFTOFF = 1.0;
/** where the Moon shot's tilt aims (the Moon lowers over the table centre, A's layers.moon) */
const MOON_AIM = new THREE.Vector3(0, 1.9, 0);
/** the push-in at the end lands on the ape's brain this long before the cut */
const TAIL_SETTLE = 0.9;
/** the ape becomes the modern human (a seam of light climbs it from the feet, heroes/pieces-human.ts): from
 *  this long after "done" (it lands on IRON) until this long before it lands on the Moon square ("yet" + RUN.moonDur) */
const HUMAN_SWAP_T = { afterDone: 0.04, beforeMoon: 0.02 };
/** the ape piece's size on NOW (the bridge's, so it cuts in cleanly) */
const APE_NOW_SCALE = 0.55;
/** on its last step onto NOW the (now modern) human turns to face the ape-god's seat: its yaw there (radians).
 *  The recoil wide and the tail push both look from that side, so the face reads */
const NOW_FACE = 0.75;
/** ch1 grade: gospel warmth */
const GRADE = { exposure: 1.06, bloom: 0.42, halation: 0.32, vignette: 0.42, lift: [0.004, 0.003, 0.002] as [number, number, number], gain: [1.04, 1.0, 0.94] as [number, number, number], saturation: 1.05, contrast: 1.08 };

type ShotId = 'windup' | 'slam1' | 'row' | 'slam2' | 'run' | 'moon' | 'boot' | 'slam3' | 'recoil' | 'echo' | 'tail';

/** where the three row cards lie (in front of the pile, toward the ape-god's edge) */
const ROW_Z = 2.6;
const ROW_X = [-0.4, 0, 0.4];
const ROW: CardKey[] = ['tiger', 'shell', 'poison'];
/** the row's card height (just above the track tiles' height, like B's pile, so nothing on the board covers them) */
const ROW_Y = GT.tileY + 0.004;

export interface Ch1 {
  T: T1;
  rig: ChorusRig;
  pile: ReturnType<typeof pile>;
  spans: { id: ShotId; t0: number; t1: number }[];
  /** the track square the ape piece stands on when the run starts (its pile spot) */
  i0: number;
}

export function setup1(ctx: SectionCtx, rig: ChorusRig): Ch1 {
  const T = times1(ctx);
  const S = (id: ShotId, t0: number) => ({ id, t0 });
  const list = [
    S('windup', T.start),
    S('slam1', T.ay1 - 0.6),
    S('row', Math.min(T.claws - 0.3, T.ay1 + 0.54)),
    S('slam2', T.ay2 - 0.52),
    S('run', T.tamed - CUT_LEAD),
    S('moon', T.walked - CUT_LEAD),
    ...(BOOT_INSERT ? [S('boot', T.blood - BOOT_LEAD)] : []),
    S('slam3', T.ay3 - CUT_LEAD - 0.1),
    S('recoil', T.echo1 + RECOIL_AFTER_ECHO1),
    S('echo', T.echo2 - ECHO_LEAD),
    S('tail', T.echo2 + 0.48),
  ];
  const spans = list.map((s, i) => ({ ...s, t1: list[i + 1]?.t0 ?? T.end }));
  const P = pile();
  // the square the pile's ape stands on (the nearest track square to it)
  let i0 = 0;
  TRACK.forEach((s, k) => {
    if (s.p.distanceToSquared(P.ape.pos.clone().setY(s.p.y)) < TRACK[i0].p.distanceToSquared(P.ape.pos.clone().setY(TRACK[i0].p.y))) i0 = k;
  });
  return { T, rig, pile: P, spans, i0: Math.min(i0, SQ.fire - 1) };
}

function spanAt(C: Ch1, t: number) {
  let s = C.spans[0];
  for (const x of C.spans) if (t >= x.t0) s = x;
  return s;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** the ape piece's index along the track at time t (fractional), from its start square i0, and its evolve/holding */
function runAt(T: T1, t: number, i0: number) {
  const fire = SQ.fire;
  const farms = SQ.farms;
  const iron = SQ.iron;
  const moon = SQ.moon;
  let i = i0;
  if (t < T.tamed) i = i0;
  else if (t < T.tamed + RUN.toFire) i = lerp(i0, fire, easeInOutCubic(seg(t, T.tamed, T.tamed + RUN.toFire)));
  else if (t < T.farms - RUN.toFarms) i = fire;
  else if (t < T.farms) i = lerp(fire, farms, easeInOutCubic(seg(t, T.farms - RUN.toFarms, T.farms)));
  else if (t < T.done - RUN.toIron) i = farms;
  else if (t < T.done) i = lerp(farms, iron, easeInOutCubic(seg(t, T.done - RUN.toIron, T.done)));
  else if (t < T.yet) i = iron;
  else if (t < T.yet + RUN.moonDur) i = lerp(iron, moon, easeInOutCubic(seg(t, T.yet, T.yet + RUN.moonDur)));
  else if (t < T.ay3 - 0.25) i = moon;
  else i = lerp(moon, SQ.now, easeInOutCubic(seg(t, T.ay3 - 0.25, T.ay3)));
  const evolve = clamp01(0.08 + 0.92 * ((i - i0) / (moon - i0)));
  const holding: 'none' | 'torch' | 'tools' = i < fire - 0.5 ? 'none' : i < farms - 0.3 ? 'torch' : i < moon ? 'tools' : 'none';
  return { i, evolve, holding };
}

/** a hop as the piece moves between squares */
function hopY(i: number) {
  const f = i - Math.floor(i);
  return Math.sin(Math.PI * f) * 0.05;
}

/** years before today at track index i (log-interpolated) */
function yearsAt(i: number) {
  const k = Math.max(0, Math.min(TRACK.length - 2, Math.floor(i)));
  const a = TRACK[k].years;
  const b = TRACK[Math.min(TRACK.length - 2, k + 1)].years;
  const f = i - k;
  return Math.exp(Math.log(Math.max(1, a)) * (1 - f) + Math.log(Math.max(1, b)) * f);
}

function cam(ctx: SectionCtx, pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, aperture: number, kick = 0, shk = 0, t = 0) {
  const p = pos.clone();
  p.y -= kick * KICK;
  if (shk > 0) p.add(shake(t * 1.7, SHAKE * shk, 3));
  ctx.cin.shot(p, tgt, { fov: ctx.cin.portrait ? fov * 1.45 : fov, aperture, focus: p.distanceTo(tgt) });
}

/** pose a card at rest on the table with optional motion merged in */
function card(C: Ch1, k: CardKey, pos: THREE.Vector3Like, yaw: number, extra: Partial<CardPose> = {}) {
  const c = C.rig.cards.get(k);
  if (!c) return;
  c.group.visible = true;
  c.set({ pos, offset: { x: 0, y: 0, z: 0 }, yaw, flip: 0, lift: 0, tiltX: 0, tiltZ: 0, bend: 0, scale: 1, glow: 0, dim: 0, ink: { amount: 0 }, inkBack: { amount: 0 }, ...extra });
}

function pileCard(C: Ch1, k: 'tiger' | 'scorpion' | 'redwood' | 'bacteria') {
  const s = C.pile.slots.find((x) => x.god === k) ?? C.pile.slots[0];
  // B's rest pose exactly (B lays the cards on the track tiles, stepping up per card)
  return { pos: s.pos.clone(), yaw: s.yaw };
}

/** place the brass stamp (with its hand) over a world point, from a slam motion */
function stampAt(C: Ch1, at: THREE.Vector3, sl: ReturnType<typeof slamMotion>, t: number, size = 1, yaw = 0) {
  const st = C.rig.stamp;
  st.group.visible = true;
  st.group.scale.setScalar(SCALE.stamp * size);
  st.set({ pos: { x: at.x, y: at.y + sl.height, z: at.z }, yaw, tiltX: sl.tiltX, tiltZ: -sl.tiltX * 0.6, squash: sl.squash, inked: sl.inked, time: t, glow: 0.15 * sl.kick });
  C.rig.apeHand.set({ pose: mixPose(HAND_POSES.grip, HAND_POSES.fist, 0.2 * sl.squash), time: t });
  // QA (render/qa-contact.ts): the hand on the stamp never sinks into a card or the table (the die may meet a card; the hand may not)
  contactCheck('ch1/stamp-hand', t, () => C.rig.apeHand.spheres(), () => [...[...C.rig.cards.entries()].filter(([, c]) => c.group.visible).map(([k, c]) => cardBox(c, k)), planeBox(GT.topY)]);
}

/** the masks' reaction (recoil on the third AND YET; a lean on the run) */
function masks(T: T1, t: number) {
  const out: Partial<Record<GodId, { light?: number; lean?: number; recoil?: number; peer?: number; shake?: number }>> = {};
  // they rear back on the third AND YET and stay back through the echo (seen in the wide), then settle
  const rec = t >= T.ay3 ? clamp01((t - T.ay3) / 0.08) * (t < T.echo2 ? 1 : Math.exp(-(t - T.echo2) / 1.4)) : 0;
  const lean = smooth(seg(t, T.tamed, T.walked)) * (1 - rec);
  for (const id of ['tiger', 'redwood', 'scorpion', 'whale', 'bacteria', 'smallpox'] as GodId[]) out[id] = { light: 0.75 + 0.25 * rec, lean: lean * 0.6, recoil: rec, peer: lean * 0.4, shake: rec * 0.5 };
  return out;
}

/** every candle flares on each AND YET */
function flareAt(T: T1, t: number) {
  let f = 0;
  for (const a of [T.ay1, T.ay2, T.ay3]) if (t >= a) f = Math.max(f, Math.exp(-(t - a) / 0.32));
  for (const a of [T.echo1, T.echo2]) if (t >= a) f = Math.max(f, 0.35 * Math.exp(-(t - a) / 0.2));
  return f;
}

/**
 * 9:16's time-lapse whirl (sweep 10 round 8, critic8 defect 11): as the orbit widens the lens passes over the table's
 * candle ring, and at 75.57-75.67 the candles under it filled the frame's foot on alternate frames: a strobe. For the
 * whirl in 9:16 the table's candles within `near` metres of the lens are not drawn (the ones under and beside it; the
 * ones across the table and the hall's stay). `?whirl=0` shows the before.
 */
const WHIRL_CLEAR_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('whirl') !== '0';
const WHIRL_CLEAR = { near: 1.9 };
/** the whirl's camera: it follows the piece up the spiral from outside and above (9:16 from further out and higher) */
function runCam(P: boolean, pP: THREE.Vector3, tan: THREE.Vector3, sp: { t0: number; t1: number }, t: number) {
  const out = pP.clone().setY(0).normalize();
  const u = seg(t, sp.t0, sp.t1);
  const d = lerp(0.62, 1.15, smooth(u));
  const h = lerp(0.32, 0.8, smooth(u));
  const pos = pP.clone().addScaledVector(out, d * 0.85).addScaledVector(tan, -d * 0.55).setY(h);
  const tgt = pP.clone().addScaledVector(tan, 0.25).setY(0.05);
  if (P) pos.addScaledVector(out, 0.5).setY(h + 0.4);
  return { pos, tgt };
}
export function update1(ctx: SectionCtx, C: Ch1, sub: SubFrame) {
  const t = sub.t;
  const T = C.T;
  const rig = C.rig;
  rig.hideAll();
  // the shot (and everything that switches with it) from the output frame's time: no double-exposed cut frames
  const sp = spanAt(C, sub.frameT);
  const run = runAt(T, t, C.i0);
  const flare = flareAt(T, t);
  const fires = smooth(seg(t, T.tamed, T.fire + 0.1));
  const farms = smooth(seg(t, T.farms - 0.05, T.farms + 0.6));
  const cities = smooth(seg(t, T.done - 0.05, T.done + 0.7));
  const moonL = smooth(seg(t, T.walked - 0.3, T.moon + 0.4));
  const blaze = smooth(seg(t, T.echo2 + 0.4, T.echo2 + 2.5));
  // the ape piece on the track (placed before the table: 9:16's whirl leaves out the candles under its lens, WHIRL_CLEAR)
  const pP = squarePos(run.i).setY(GT.tileY + hopY(run.i));
  const tan = squareTangent(run.i);
  const whirlAt = ctx.cin.portrait && WHIRL_CLEAR_ON && sp.id === 'run' ? runCam(true, pP, tan, sp, t).pos : null;
  rig.table(ctx, {
    t,
    candleVisible: whirlAt ? (c) => c.kind === 'hall' || c.pos.distanceTo(whirlAt) > WHIRL_CLEAR.near : undefined,
    candles: 1 + 0.25 * blaze,
    flare,
    trail: run.i,
    squareLight: (i) => (Math.abs(i - run.i) < 0.6 ? 1 : 0) + (i === SQ.now ? smooth(seg(t, T.ay3 - 0.1, T.ay3 + 0.3)) : 0),
    layers: { fires, farms, cities: Math.max(cities, blaze), moon: moonL * (1 - 0.6 * blaze) },
    masks: masks(T, t),
    apeSeat: 1,
  });
  const yawRun = Math.atan2(tan.x, tan.z) - Math.PI / 2;
  const turn = smooth(seg(run.i, SQ.moon, SQ.now));
  const dYaw = Math.atan2(Math.sin(NOW_FACE - yawRun), Math.cos(NOW_FACE - yawRun));
  // (it turns from its pile pose to face along the track over the first RUN_TURN of the first leg)
  const dPile = Math.atan2(Math.sin(C.pile.ape.yaw - yawRun), Math.cos(C.pile.ape.yaw - yawRun));
  const apeYaw = yawRun + dYaw * turn + dPile * (1 - smooth(seg(run.i, C.i0, C.i0 + RUN_TURN * (SQ.fire - C.i0))));
  const brain = smooth(seg(t, T.echo2 + 1.5, T.end - TAIL_SETTLE));
  const sw = seg(t, T.done + HUMAN_SWAP_T.afterDone, T.yet + RUN.moonDur - HUMAN_SWAP_T.beforeMoon);
  const human = lerp(sw, smooth(sw), 0.5);
  // the piece grows as it evolves (B's 0.38 at the rim → E's 0.55 on NOW)
  rig.piece('ape', run.i <= C.i0 ? C.pile.ape.pos : pP, apeYaw, { evolve: run.evolve, human, holding: run.holding, time: t, glow: 0.4 * flare, brain }, lerp(C.pile.ape.scale, APE_NOW_SCALE, smooth(run.evolve)));
  // the pile (B's cards), the row and the cards that answer later
  const tiger = pileCard(C, 'tiger');
  const scorp = pileCard(C, 'scorpion');
  const red = pileCard(C, 'redwood');
  const bac = pileCard(C, 'bacteria');
  const j1 = (k: number) => jumpMotion(t, T.ay1, k);
  // slam 1 ink on the bacteria card (top of the pile)
  const bacFlip = flipMotion(t, T.ay3 + SLAM3_FLIP_AFTER, { hop: 0.12 });
  const scFlip = flipMotion(t, T.ay2 + SLAM2_FLIP_AFTER, { hop: 0.12 });
  const rowStarted = t >= C.spans.find((s) => s.id === 'row')!.t0;
  // (pinned under the die on slam 1, so no jump then)
  card(C, 'bacteria', bac.pos, bac.yaw, { ...jumpMotion(t, T.ay2, 0.3), ...bacFlip, ink: { ...inkAt(t, T.ay1), uv: BAC_INK, rot: -0.12, size: 0.9 }, inkBack: { amount: 0 } });
  // the first echo "(And yet" stamps the flipped card's corner in slam3's insert
  if (t >= T.echo1 - ECHO.wind - ECHO.drop - 0.2 && sp.id === 'slam3') {
    const c = rig.cards.get('bacteria')!;
    stampAt(C, dieOn(c, ...ECHO1_AT), slamMotion(t, T.echo1, ECHO), t, ECHO.size / 0.86);
  }
  rig.cards.get('bacteria')!.set({ inkBack: { ...inkAt(t, T.echo1), uv: [1 - ECHO1_AT[0], ECHO1_AT[1]], rot: 0.25, size: ECHO.size * 0.8 } });
  card(C, 'scorpion', scorp.pos, scorp.yaw, { ...j1(0.5), ...scFlip, ink: { ...inkAt(t, T.ay2), uv: SCORP_INK, rot: 0.08 } });
  // the redwood card is the Moon card (shot F): it keeps its place in the pile until it slides out from under the bacteria card to flip
  const redFlip = flipMotion(t, T.moon - FLIP_LEAD, { hop: 0.1 });
  // the side of the redwood card the bacteria card covers, in the card's own width axis (+1: its +x half)
  const covered = Math.sign((bac.pos.x - red.pos.x) * Math.cos(red.yaw) - (bac.pos.z - red.pos.z) * Math.sin(red.yaw)) || 1;
  const a1 = t - T.ay1;
  const jolt = a1 < 0 ? 0 : Math.max(0, Math.sin(Math.min(Math.PI, a1 * 14))) * Math.exp(-a1 * 3);
  const away = V(red.pos.x - bac.pos.x, 0, red.pos.z - bac.pos.z).normalize().multiplyScalar(MOON_SLIDE.dist * easeInOutCubic(seg(t, T.moon - FLIP_LEAD - MOON_SLIDE.dur, T.moon - FLIP_LEAD)));
  card(C, 'redwood', red.pos, red.yaw, { lift: PILE_JOLT.lift * jolt, tiltZ: -covered * PILE_JOLT.roll * jolt, offset: away, ...redFlip, inkBack: { amount: t >= T.blood ? Math.min(1, (t - T.blood) / 0.06) : 0, kind: 'boot', uv: [0.66, 0.36], rot: 0.25, size: 0.5, spread: 1 } });
  // the row: the tiger card (moved out of the pile by the first slam), the shell and poison cards
  ROW.forEach((k, i) => {
    if (!rowStarted && k !== 'tiger') return;
    const word = [T.claws, T.shell, T.poison][i];
    const at = rowStarted ? V(ROW_X[i], ROW_Y, ROW_Z) : k === 'tiger' ? tiger.pos : V(ROW_X[i], ROW_Y, ROW_Z);
    const yaw = rowStarted ? [0.06, -0.03, 0.05][i] : k === 'tiger' ? tiger.yaw : 0;
    const echoT = i === 2 ? T.echo2 : 99999;
    card(C, k, at, yaw, {
      ...flipMotion(t, word - FLIP_LEAD, { hop: 0.14 }),
      ...jumpMotion(t, T.ay2, 0.4),
      inkBack: { ...inkAt(t, echoT), uv: ECHO2_AT, rot: -0.3, size: ECHO.size },
    });
  });

  // ------------------------------------------------------------ shots
  const id = sp.id;
  const P = ctx.cin.portrait;
  if (id === 'windup' || id === 'slam1') {
    const target = dieOn(rig.cards.get('bacteria')!, ...BAC_INK);
    const sl = slamMotion(t, T.ay1, SLAM1);
    stampAt(C, target, sl, t);
    const u = smooth(seg(t, T.start, T.ay1));
    const pos = target.clone().add(V(lerp(0.46, 0.38, u), lerp(0.6, 0.5, u), lerp(1.15, 1.0, u)));
    const tgt = target.clone().add(V(0.02, lerp(0.22, 0.12, u), 0));
    // a small aperture: the ape piece sits close in front, and big defocus with few samples ghosts
    cam(ctx, P ? pos.add(V(0, 0.25, 0.45)) : pos, tgt, 38, 0.004, sl.kick, sl.shake, t);
  } else if (id === 'row') {
    const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
    if (P) {
      // portrait: the frame follows the card being flipped (its half-step between cards is a cut, so it is picked on
      // the frame's time: on the sub-frame's time the 9:16 cut frame at 71.633 held both framings)
      const cx = T.claws, cs = T.shell, cp = T.poison;
      const ft = sub.frameT;
      const xk = ft < (cx + cs) / 2 ? ROW_X[0] : ft < (cs + cp) / 2 ? ROW_X[1] : ROW_X[2];
      const xs = lerp(ROW_X[0], ROW_X[2], easeInOutCubic(seg(t, cx - 0.1, cp + 0.1)));
      const x = lerp(xs, xk, 0.5);
      cam(ctx, V(x, 0.95, ROW_Z + 0.62), V(x, 0, ROW_Z - 0.03), 34, 0.008, 0, 0, t);
    } else cam(ctx, V(lerp(-0.08, 0.08, u), lerp(1.0, 0.92, u), ROW_Z + lerp(0.78, 0.7, u)), V(0, 0, ROW_Z - 0.04), 34, 0.008, 0, 0, t);
  } else if (id === 'slam2') {
    const target = dieOn(rig.cards.get('scorpion')!, ...SCORP_INK);
    const sl = slamMotion(t, T.ay2, SLAM);
    stampAt(C, target, sl, t);
    const pos = target.clone().add(V(-0.55, 0.62, 0.72));
    const sr = !P && SLAM_ROW_ON ? SLAM_ROW : { aimUp: 0, camUp: 0, back: 0 };
    cam(ctx, P ? pos.add(V(0, 0.3, 0.3)) : pos.add(V(0, sr.camUp, sr.back)), target.clone().add(V(0.03, 0.06 + sr.aimUp, 0)), 36, 0.01, sl.kick, sl.shake, t);
  } else if (id === 'run') {
    // follow the piece up the spiral from outside and above (runCam)
    const rc = runCam(P, pP, tan, sp, t);
    cam(ctx, rc.pos, rc.tgt, 40, 0.01, 0, 0, t);
  } else if (id === 'moon' || id === 'boot') {
    // the redwood card in front, the redwood and a Saturn V behind it; the rocket lifts toward the Moon
    const base = red.pos.clone();
    const inward = base.clone().setY(0).normalize().multiplyScalar(-1);
    const side = V(inward.z, 0, -inward.x);
    const rw = base.clone().addScaledVector(inward, 0.34).addScaledVector(side, -0.14);
    const sv = base.clone().addScaledVector(inward, 0.36).addScaledVector(side, 0.16);
    const rise = easeOutExpo(seg(t, T.walked - 0.05, T.walked + 0.5));
    const face = Math.atan2(-inward.x, -inward.z);
    rig.piece('redwood', rw.setY(GT.topY), face, { time: t }, SCALE.piece);
    const lift = smooth(seg(t, T.rocket, T.rocket + LIFTOFF));
    // (it stands on the 1,700 tile, so on the tile's top, not the board's: at GT.topY its base sank 16 mm into the tile and the
    // tile's printed 1,700 cut through it; sweep 7's collision probe)
    rig.piece('saturn', sv.setY(GT.tileY - (1 - rise) * 0.62 * SCALE.piece), face, { time: t, rise: lift }, SCALE.piece);
    if (id === 'moon') {
      const u = smooth(seg(t, sp.t0, sp.t1));
      const up = smooth(seg(t, T.rocket - 0.1, T.rocket + LIFTOFF));
      const pos = base.clone().addScaledVector(inward, -0.7).addScaledVector(side, 0.1).setY(lerp(0.3, 0.36, u));
      // the tilt follows the rocket up toward the Moon hanging over the table's centre
      const tgt = base.clone().addScaledVector(inward, 0.15).setY(0.08).lerp(MOON_AIM, up * 0.75);
      cam(ctx, P ? pos.addScaledVector(inward, -0.25).setY(pos.y + 0.12) : pos, tgt, P ? 44 : 46, 0.01, 0, 0, t);
    } else {
      // macro straight down on the Moon card: the bootprint lands on "blood"
      const c = rig.cards.get('redwood')!;
      // (after the flip the back is up: front u 0.34 sits where back u 0.66, the print, is)
      const fp = c.facePoint(0.34, 0.38);
      const u = smooth(seg(t, sp.t0, sp.t1));
      cam(ctx, fp.clone().add(V(0.02, lerp(0.42, 0.36, u), 0.12)), fp, 34, 0.004, 0, 0, t);
    }
  } else if (id === 'slam3') {
    // the close insert: the stamp slams RECORD: UNBEATEN, lifts, and the card flips to RECORD: BEATEN
    // (fire → farms → iron → Moon, each step faster); framed from the card's reading side
    const target = dieOn(rig.cards.get('bacteria')!, ...BAC_INK);
    const sl = slamMotion(t, T.ay3, SLAM);
    stampAt(C, target, sl, t);
    const dirZ = V(Math.sin(bac.yaw), 0, Math.cos(bac.yaw));
    const d = P ? INSERT.dP : INSERT.d;
    const u = smooth(seg(t, sp.t0, sp.t1));
    const aim = bac.pos.clone().addScaledVector(dirZ, P ? INSERT.liftP : INSERT.lift);
    const pos = aim.clone().addScaledVector(dirZ, d * Math.cos(INSERT.elev) * (1 - 0.05 * u)).setY(bac.pos.y + d * Math.sin(INSERT.elev) * (1 - 0.05 * u));
    cam(ctx, pos, aim, 34, 0.003, sl.kick, sl.shake, t);
  } else if (id === 'recoil') {
    // the wide over the ape-god's shoulder: the ape piece stands on NOW, the masks reared back
    const sl = slamMotion(t, T.ay3, SLAM);
    const u = smooth(seg(t, sp.t0, sp.t1));
    const pos = V(0.6, lerp(1.3, 1.4, u), lerp(3.9, 3.78, u));
    cam(ctx, P ? V(0.45, 2.1, 5.6) : pos, V(0, lerp(0.6, 0.7, u), -0.4), 44, 0.008, 0, sl.shake * 0.3, t);
  } else if (id === 'echo') {
    // a small echo stamp taps the back of MEDICINE on the second "yet" (the first lands in slam3's insert)
    const k = 2;
    const tt = T.echo2;
    const at = dieOn(rig.cards.get(ROW[k])!, 1 - ECHO2_AT[0], ECHO2_AT[1]);
    const sl = slamMotion(t, tt, ECHO);
    stampAt(C, at, sl, t, ECHO.size / 0.86);
    const pos = V(lerp(-0.2, 0.25, smooth(seg(t, sp.t0, sp.t1))), 0.95, ROW_Z + 0.85);
    cam(ctx, P ? pos.add(V(0, 0.4, 0.3)) : pos, V(0, 0, ROW_Z - 0.08), 38, 0.01, sl.kick * 0.4, sl.shake * 0.5, t);
  } else {
    // the tail: the board blazes; push into the ape's head at NOW
    const head = rig.pieces.get('ape')!.anchor('brain');
    const u = easeInOutCubic(seg(t, sp.t0, T.end - TAIL_SETTLE));
    const far = V(0.3, 2.6, 3.6);
    const near = head.clone().add(V(0.05, 0.03, 0.14));
    const pos = far.clone().lerp(near, u);
    const tgt = V(0, 0.05, 0).lerp(head, smooth(seg(u, 0, 0.7)));
    cam(ctx, pos, tgt, lerp(40, 30, u), lerp(0.01, 0.004, u), 0, 0, t);
  }
  rig.finish(ctx);
  ctx.cin.scene.background = new THREE.Color(0x020203);
  const G = ctx.cin.grade;
  G.exposure = GRADE.exposure * (1 + 0.18 * flare);
  G.bloom = GRADE.bloom + 0.25 * flare;
  G.halation = GRADE.halation;
  G.vignette = GRADE.vignette;
  G.lift = GRADE.lift;
  G.gain = GRADE.gain;
  G.saturation = GRADE.saturation;
  G.contrast = GRADE.contrast;
}

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

export function hud1(ctx: SectionCtx, C: Ch1, t: number) {
  const T = C.T;
  const c = ctx.cin.hud;
  const sp = spanAt(C, t);
  if (sp.id === 'moon' && !ctx.cin.portrait && MOON_FOOT.k > 0) {
    const H = ctx.cin.H;
    const g = c.createLinearGradient(0, H * MOON_FOOT.from, 0, H * MOON_FOOT.to);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${MOON_FOOT.k})`);
    c.save();
    c.fillStyle = g;
    c.fillRect(0, H * MOON_FOOT.from, ctx.cin.W, H * (1 - MOON_FOOT.from));
    c.restore();
  }
  // evolution's clock readout during the run (top right, clear of the lyrics)
  if (sp.id === 'run' || (sp.id === 'moon' && t < T.moon + 0.5)) {
    const run = runAt(T, t, C.i0);
    const a = clamp01((t - sp.t0) / 0.25);
    const x = ctx.cin.W - 64;
    const y = ctx.cin.portrait ? 170 : 110;
    c.save();
    c.globalAlpha = a;
    c.textAlign = 'right';
    mono(c, CLOCK_LABEL.px, 500);
    c.fillStyle = HUD.dim;
    c.fillText(CHORUS.clock.title, x, y);
    const moonNow = run.i >= SQ.moon - 0.02;
    const yrs = moonNow ? CHORUS.clock.moonYear : CHORUS.clock.ago(fmt(niceYears(yearsAt(run.i))));
    c.font = `800 ${ctx.cin.portrait ? 54 : 46}px "Big Shoulders Display"`;
    c.fillStyle = HUD.bone;
    c.fillText(yrs, x, y + 52);
    // the step names, each lighting as the piece reaches it
    const marks = [SQ.fire, SQ.farms, SQ.iron, SQ.moon];
    mono(c, CLOCK_LABEL.px, 500);
    CHORUS.clock.steps.forEach((s, k) => {
      const on = run.i >= marks[k] - 0.05;
      c.fillStyle = on ? HUD.blue : HUD.faint;
      c.fillText(s, x, y + 86 + k * CLOCK_LABEL.row);
    });
    if (run.i > SQ.farms) {
      c.fillStyle = HUD.dim;
      c.fillText(CHORUS.clock.faster, x, y + 86 + 4 * CLOCK_LABEL.row + 8);
    }
    c.restore();
  }
}

/** round the readout like a clock face (two significant figures) */
function niceYears(y: number) {
  if (y < 100) return y;
  const p = Math.pow(10, Math.floor(Math.log10(y)) - 1);
  return Math.round(y / p) * p;
}

export function lyrics1(ctx: SectionCtx, C: Ch1, t: number): LyricLook {
  const sp = spanAt(C, t);
  const pulse = ctx.clock.audio.kickP(t, 0.12);
  const width = ctx.cin.portrait ? CH12_LYRIC_W.portrait : CH12_LYRIC_W.landscape;
  // (and from the second AND YET: "Tamed..." arrives while "...AND YET!" is still up, and its blurred arrival lay across "NO CLAWS" for a few frames, 72.9-73.1)
  const clearFirst = (t >= C.T[RUN_CLEAR.from] && t < C.T[RUN_CLEAR.to]) || (t >= C.T.ay2 && t < C.T.fire);
  if (sp.id === 'row') return { place: ctx.cin.portrait ? 0.78 : 'low', pulse, width };
  if (sp.id === 'tail') return { place: 'low', pulse: pulse * 0.6, width };
  if (sp.id === 'moon' && ctx.cin.portrait) return { place: MOON_LYRIC_P, pulse, width, clearFirst };
  return { place: 'low', pulse, width, clearFirst };
}

