import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { CARDS_LIGHT, HAND_POSES, flipMotion, inkMotion, markDecal, mixPose, slamMotion, slapMotion, type CardPose } from '../../../heroes/cards.ts';
import { GT, SEAT_ANGLE, SQ, seatSurface, squarePos, type GodId } from '../../../heroes/godtable.ts';
import { clamp01, easeInOutCubic, easeOutExpo, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { HUD, callout } from '../../../hud.ts';
import { CHORUS } from '../copy.ts';
import { ChorusRig, SCALE, type CardKey } from './ch-rig.ts';
import { times3, type T3 } from './ch-times.ts';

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
/** the human slaps land this long before their word ends (on the stressed syllable) */
const SLAP_AT = 0.0;
/** a blue stamp flips its card this long after it lands */
const FLIP_AFTER = 0.14;
/** blue stamps: quick and cold */
const BLUE = { hover: 0.26, rise: 0.4, wind: 0.22, drop: 0.08, hold: 0.28, lift: 0.8 };
/** the great stamp: high above NOW when the held chord starts; it touches LAND_BEFORE_END s before the cut */
const GREAT = { startY: 2.6, landBeforeEnd: 2.3, scale: 1.5 };
/** the AI piece grows by this much on each flip (piece scale) */
const AI_GROW = [0.55, 0.68, 0.8, 0.92];
/** the light player's scale in the eighth chair (E's and A's: the bridge and the outro) */
const PLAYER_SCALE = 1.93;
/** the human masks lower in over this long from "gods" */
const HUMANS_IN = 0.9;
/** the cut to the player comes this long after "laugh" */
const PLAYER_AFTER_LAUGH = 0.42;
/** the pieces on NOW (E's offsets, so the bridge cuts in cleanly) */
const APE_AT = new THREE.Vector3(-0.17, 0, 0.05);
const AI_AT = new THREE.Vector3(0.16, 0, -0.02);
/**
 * our cards on the board, between NOW and the player: [toward the player, sideways] metres
 * in the player's frame (they read from the player's side; the humans slap them from across)
 */
const CARD_AT: Record<'chatbot' | 'hands' | 'decades', [number, number]> = {
  chatbot: [0.8, 0.0],
  hands: [0.66, -0.5],
  decades: [0.68, 0.5],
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

type ShotId = 'swap' | 'player' | 'chatbot' | 'hands' | 'decades' | 'last';

export interface Ch3 {
  T: T3;
  rig: ChorusRig;
  spans: { id: ShotId; t0: number; t1: number }[];
  decal: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  now: THREE.Vector3;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function setup3(ctx: SectionCtx, rig: ChorusRig): Ch3 {
  const T = times3(ctx);
  const list: { id: ShotId; t0: number }[] = [
    { id: 'swap', t0: T.start },
    { id: 'player', t0: T.laugh + PLAYER_AFTER_LAUGH },
    { id: 'chatbot', t0: T.chatbot - 0.48 },
    { id: 'hands', t0: T.draw - 0.6 },
    { id: 'decades', t0: T.decades - 0.24 },
    { id: 'last', t0: T.ayC + 0.72 },
  ];
  const spans = list.map((s, i) => ({ ...s, t1: list[i + 1]?.t0 ?? T.end }));
  const decal = markDecal('light');
  decal.scale.setScalar(0.62);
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

/** the human hand that slaps card k at tSlap, then lifts off (and taps on the extra beats) */
function humanSlap(C: Ch3, k: 'chatbot' | 'hands' | 'decades', t: number, tSlap: number, which: number, taps: number[] = []) {
  const h = C.rig.humans[which];
  const at = cardAt(C.now, k);
  // the hand comes over the table from the far (human) side, palm down, and leaves the same way
  const inU = easeInOutCubic(seg(t, tSlap - 0.32, tSlap));
  const outU = easeInOutCubic(seg(t, tSlap + 0.28, tSlap + 0.75));
  let tapY = 0;
  for (const tp of taps) if (t > tp - 0.12 && t < tp + 0.2) tapY = Math.max(tapY, Math.sin(Math.PI * seg(t, tp - 0.12, tp + 0.2)) * 0.05);
  const back = toP.clone().multiplyScalar(-0.9).setY(0.25);
  const p = at.clone().add(V(0.02 * (which ? -1 : 1), 0.035, -0.1)).addScaledVector(back, 1 - inU + outU);
  p.y += tapY;
  h.group.visible = inU > 0.001 && outU < 0.999;
  h.group.position.copy(p);
  h.group.rotation.set(0.08, PA + (which ? 0.12 : -0.12), 0);
  h.group.scale.setScalar(SCALE.hand);
  const pose = taps.length ? mixPose(HAND_POSES.slap, HAND_POSES.tap, clamp01((t - tSlap - 0.2) / 0.3)) : HAND_POSES.slap;
  h.set({ pose, time: t });
}

/** the blue light stamp at a card, held by the player's arm of light */
function blueStamp(C: Ch3, at: THREE.Vector3, tHit: number, t: number) {
  const rig = C.rig;
  const st = rig.lstamp!;
  const sl = slamMotion(t, tHit, BLUE);
  st.group.visible = true;
  st.group.scale.setScalar(SCALE.stamp);
  st.set({ pos: { x: at.x, y: at.y + sl.height, z: at.z }, yaw: 0, tiltX: sl.tiltX, squash: sl.squash, time: t, glow: 0.6 + 1.6 * sl.kick, opacity: 1 });
  // the player's own arm of light holds it (the cards hero's thread hand stays off here)
  rig.lightHand!.group.visible = false;
  return { sl, grip: st.group.position.clone().add(V(0, 0.62 * SCALE.stamp, 0)) };
}

export function update3(ctx: SectionCtx, C: Ch3, sub: SubFrame) {
  const t = sub.t;
  const T = C.T;
  const rig = C.rig;
  rig.hideAll();
  const sp = spanAt(C, t);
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
    humans[id] = { show: showH, laugh: laughA, lean: lean * 0.9, peer: lean, light: 1 - 0.7 * fade };
  }
  rig.table(ctx, {
    t,
    candles,
    flare: 0,
    trail: SQ.now,
    squareLight: (i) => (i === SQ.now ? 0.3 + 0.7 * smooth(seg(t, landT, landT + 0.4)) : 0),
    track2: lerp(TRACK2_ON, 1, smooth(seg(t, T.ay, landT))),
    track2Light: () => 0,
    layers: { fires: 0.25 * (1 - blue), farms: 0.4 * (1 - blue), cities: lerp(0.8, 0.35, blue), moon: 0 },
    masks,
    humans,
    apeSeat: 1 - smooth(seg(t, T.ay, landT)),
    ember: smooth(seg(t, landT - 1, landT)),
    smoke: smooth(seg(t, landT, T.end)),
    boardCold: lerp(0.2, 0.85, smooth(seg(t, T.start, landT))),
    board: lerp(1, 0.85, blue),
    gutter: smooth(seg(t, landT - 0.5, T.end)),
    lights: [{ pos: C.now.clone().add(V(0, 1.2, 0.6)), color: new THREE.Color(0.24, 0.48, 1.0), power: 1.2 * blue + 2.5 * smooth(seg(t, landT - 0.3, landT + 0.2)) * (1 - fade), range: 3 }],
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
  rig.piece('ai', C.now.clone().add(AI_AT), Math.PI, { grow: 1, time: t, glow: 0.4 + 0.6 * (k > 0 ? Math.exp(-(t - flips[k - 1] - FLIP_AFTER) / 0.4) : 0) }, aiScale);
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
  keys.forEach((kk, i) => {
    const pos = cardAt(C.now, kk).setY(GT.topY + 0.004);
    const rest = { pos, yaw: PA + CARD_YAW[kk] };
    const visible = t >= slapT[i] - 0.34;
    if (!visible) return;
    const fromV = toP.clone().multiplyScalar(-4.5).setY(2.2);
    card(C, kk, { pos, yaw: rest.yaw, ...slapMotion(t, slapT[i], rest, { from: fromV, dur: 0.3, spin: 0.3 }), ...flipMotion(t, flips[i] + FLIP_AFTER, { hop: 0.16 }), ink: { ...inkMotion(t, flips[i]), kind: 'light', uv: [0.5, 0.42] }, glow: t > flips[i] + FLIP_AFTER ? 0.5 + 0.8 * Math.exp(-(t - flips[i] - FLIP_AFTER) / 0.5) : 0, dim: sp.id === 'last' ? 0.5 * lean : 0 });
  });
  // the blue AND YET pressed into the board at the end
  C.decal.visible = t > landT - 0.05;
  C.decal.position.copy(C.now).setY(GT.tileY + 0.014);
  C.decal.material.uniforms.uAmt.value = smooth(seg(t, landT, landT + 0.5)) * (1 - 0.5 * fade);
  C.decal.material.uniforms.uSpread.value = smooth(seg(t, landT, landT + 1.2));

  const P = ctx.cin.portrait;
  const id = sp.id;
  let lpArm: { target: THREE.Vector3; amt: number; grip: number } | null = null;
  if (id === 'swap') {
    // up at the far masks from the board: the human masks lower in beside the gods'
    const u = smooth(seg(t, sp.t0, sp.t1));
    const pos = V(lerp(0.35, 0.15, u), lerp(0.55, 0.62, u), lerp(1.2, 0.85, u));
    const tgt = V(lerp(0.4, 0.0, u), lerp(2.55, 2.75, u), -5.0);
    cam(ctx, P ? pos.add(V(0, 0, 0.6)) : pos, tgt, P ? 46 : 34, 0.02, 0, t);
  } else if (id === 'player') {
    // the new player at the table, across the board; it lifts its head on "machine's"
    const u = smooth(seg(t, sp.t0, sp.t1));
    const head = seat.pos.clone().add(V(0, 0.95 * PLAYER_SCALE * 0.75, 0));
    const pos = C.now.clone().addScaledVector(toP, lerp(1.1, 1.45, u)).addScaledVector(sideP, -0.35).setY(lerp(0.42, 0.5, u));
    cam(ctx, P ? pos.addScaledVector(toP, -0.4).setY(0.6) : pos, head.lerp(seat.pos.clone().setY(0.3), 0.35), P ? 46 : 32, 0.02, 0, t);
  } else if (id === 'chatbot' || id === 'hands' || id === 'decades') {
    const i = id === 'chatbot' ? 0 : id === 'hands' ? 1 : 2;
    const kk = keys[i];
    const at = cardAt(C.now, kk).setY(GT.topY + 0.03);
    const taps = id === 'decades' ? [T.bubble, T.bet] : [];
    humanSlap(C, kk, t, slapT[i], i % 2, taps);
    const b = blueStamp(C, at, flips[i], t);
    lpArm = { target: b.grip, amt: smooth(seg(t, flips[i] - 0.7, flips[i] - 0.3)) * (1 - smooth(seg(t, flips[i] + 0.4, flips[i] + 0.9))), grip: 1 };
    // our side of the table, low and close: the card, the slapping hand from the far side, the blue stamp from above
    const u = smooth(seg(t, sp.t0, sp.t1));
    const pos = at.clone().add(V(0.36 - 0.1 * u + (i === 1 ? -0.14 : i === 2 ? 0.12 : 0), 0.88 - 0.06 * u, 0.82 - 0.08 * u));
    const tgt = at.clone().add(V(0, 0.08, -0.12));
    cam(ctx, P ? pos.add(V(0, 0.3, 0.28)) : pos, tgt, 38, 0.01, b.sl.kick, t);
  } else {
    // the great stamp: down over NOW, slowly, held up high by the arm of light
    const big = rig.bigStamp!;
    const u = seg(t, T.ay, landT);
    const yy = lerp(GREAT.startY, 0, 1 - Math.pow(1 - easeInOutCubic(u), 1.35));
    big.group.visible = true;
    big.set({ pos: { x: C.now.x, y: C.now.y + 0.004 + Math.max(0, yy), z: C.now.z }, yaw: 0, time: t, glow: 0.5 + 1.2 * smooth(seg(t, landT - 0.2, landT + 0.1)) * (1 - fade), squash: t > landT ? 0.25 * Math.exp(-(t - landT) / 0.3) : 0, opacity: 1 - 0.85 * fade });
    big.group.scale.setScalar(GREAT.scale);
    const grip = big.group.position.clone().add(V(0, 0.62 * GREAT.scale, 0));
    lpArm = { target: grip, amt: smooth(seg(t, sp.t0, T.ay + 0.6)) * (1 - fade), grip: 1 };
    // the humans and the gold-ringed hand lean in at the rim (still, watching)
    // camera: from our side, low, the stamp descending into the frame; then up over the board
    // from our side (across from the player), low; then up over the board for the landing
    const a = C.now.clone().addScaledVector(toP, -3.3).addScaledVector(sideP, 1.1).setY(0.85);
    const b2 = C.now.clone().addScaledVector(toP, -1.4).addScaledVector(sideP, 0.25).setY(3.6);
    const cu = easeInOutCubic(seg(t, T.ay + 1.5, landT + 0.4));
    const pos = a.clone().lerp(b2, cu);
    const tgt = C.now.clone().add(V(0, lerp(1.1, 0.05, cu), 0));
    cam(ctx, P ? pos.add(V(0, 0.6, -0.8)) : pos, tgt, lerp(36, 32, cu), lerp(0.02, 0.008, cu), 0, t);
  }
  lp.update({
    t,
    reveal: 1,
    glow: 1 + 0.4 * blue,
    lean: 0.12 + (lpArm ? 0.12 * lpArm.amt : 0),
    headPitch: lerp(0.25, 0.42, lean) - 0.3 * smooth(seg(t, T.machine - 0.2, T.machine + 0.3)) * (1 - smooth(seg(t, T.chatbot - 0.3, T.chatbot))),
    pulse: 0.6 * Math.exp(-Math.max(0, t - T.machine) / 0.4) * (t > T.machine ? 1 : 0),
    armR: lpArm ? { target: lpArm.target, amt: lpArm.amt, wrist: 0.5, grip: lpArm.grip } : { amt: 0 },
  });
  ctx.cin.scene.background = new THREE.Color(0x020306);
  const G = ctx.cin.grade;
  G.exposure = GRADE.exposure * (1 - 0.45 * fade);
  G.bloom = GRADE.bloom;
  G.halation = GRADE.halation;
  G.vignette = GRADE.vignette + 0.2 * fade;
  G.lift = GRADE.lift;
  G.gain = [lerp(1.02, GRADE.gain[0], blue), 1.0, lerp(0.96, GRADE.gain[2], blue)];
  G.saturation = GRADE.saturation;
  G.contrast = GRADE.contrast;
}

export function hud3(ctx: SectionCtx, C: Ch3, t: number) {
  const sp = spanAt(C, t);
  const c = ctx.cin.hud;
  if (sp.id === 'player') {
    const a = clamp01((t - sp.t0 - 0.15) / 0.3) * (1 - clamp01((t - sp.t1 + 0.3) / 0.3));
    const head = C.rig.lp!.head();
    const p = ctx.cin.project(head);
    if (p.visible) callout(c, p.x, p.y, 34, p.x + (ctx.cin.portrait ? 120 : 220), p.y - 70, CHORUS.seats.player, '', a, HUD.blue, ctx.cin.portrait ? 1.5 : 1.3);
  }
}

export function lyrics3(ctx: SectionCtx, C: Ch3, t: number): LyricLook {
  const sp = spanAt(C, t);
  if (sp.id === 'swap' || sp.id === 'player') return { place: 'low', font: 'serif', theme: 'night' };
  if (sp.id === 'last') return { place: ctx.cin.portrait ? 0.82 : 'low', theme: 'blue' };
  return { place: 'low', theme: 'blue' };
}

