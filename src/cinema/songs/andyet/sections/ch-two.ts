import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { HAND_POSES, cardBox, flipMotion, jumpMotion, mixPose, slamMotion, type CardPose } from '../../../heroes/cards.ts';
import { GT, SQ, seatDir, seatPos, squarePos, type GodId } from '../../../heroes/godtable.ts';
import { contactCheck, planeBox } from '../../../kit/contact.ts';
import { clamp01, easeInOutCubic, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { HUD, mono } from '../../../hud.ts';
import { CHORUS } from '../copy.ts';
import { CH12_LYRIC_W, ChorusRig, SCALE, dieOn, inkAt, type CardKey } from './ch-rig.ts';
import { times2, type T2 } from './ch-times.ts';

/**
 * CHORUS 2 · 113.20–124.00 · "AND YET, again" (builder C). Half length; it
 * runs straight into the dark bridge.
 *
 * Shots (hits keyed to the sung words):
 *   A  smallpox 113.20  "AND YET!": the stamp slams the smallpox-god's card
 *                       (I INFECT 'EM AND THEY DIE) in front of its mask; it
 *                       flips: ERADICATED · 1980
 *   B  recap    113.95  "No claws, no shell, no poison": chorus 1's three
 *                       cards flip again, one per word (fast whip along the row)
 *   C  whale    115.93  "AND YET!": the whale-god's NOT THE BIGGEST BRAIN is
 *                       stamped and flips: IT'S THE WIRING (verse 2's answer)
 *   D  board    116.60  "Tamed the fire, built the farms, and they ain't done
 *                       yet": straight down on the board; fire, fields and
 *                       city light sweep across it on their words
 *   E  moon     121.12  "Walked on the moon…": the Moon card and the Saturn V
 *   F  gutter   123.44  "AND YET!": the stamp lands on NOW and every candle
 *                       gutters at once; near-dark by 124.0 (the bridge is cold)
 * Book: Ch. 1 (the smallpox-god, "Your end will come quickly"; the whale-god,
 * "It's not all about size"), and the history as it actually happened.
 * Words: copy.ts CARDS (smallpox, whale + ch1's), CHORUS.
 */

// ---------------------------------------------------------------- tuning
const CUT_LEAD = 0.08;
const FLIP_LEAD = 0.08;
/** where each slam prints AND YET (front uv): the die lands there, high enough to clear the wax seal (v 0.02–0.22) */
const INK_UV: Record<'smallpox' | 'whale', [number, number]> = { smallpox: [0.5, 0.4], whale: [0.5, 0.4] };
/** a stamped card pops over this long after its slam */
const FLIP_AFTER = 0.17;
/** slams: chorus 2 is fast, the stamp is already high when the shot opens */
const SLAM = { hover: 0.42, rise: 0.48, wind: 0.08, drop: 0.07, hold: 0.12, lift: 0.9 };
/** the god-card shots' portrait fov (before cam()'s ×1.45): tight enough that the rim's nameplates stay out of frame */
const PORTRAIT_TIGHT_FOV = 26;
/** how far from the table centre the god cards lie (beyond the track, on the brass ring) */
const GOD_CARD_R = 2.55;
/** 9:16 recap: the glide along the three cards from "claws" to "poison" eases on a sine, round at its peak (mv-cam-c,
 *  window 4: the cubic's speed came to a point mid-glide, 89 px/f in the narrow frame) */
const RECAP_GLIDE_EASE = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * u);
/** the recap row cuts in this long before "claws" (the smallpox card gets the time before it) */
const RECAP_LEAD = 0.14;
/** the last slam: a heavier, slower press, then the candles gutter over GUTTER_DUR */
const LAST = { hover: 0.3, rise: 0.55, wind: 0.25, drop: 0.09, hold: 2, lift: 0.9 };
const GUTTER_DUR = 0.42;
const KICK = 0.035;
const SHAKE = 0.014;
const GRADE = { exposure: 1.06, bloom: 0.42, halation: 0.32, vignette: 0.42, lift: [0.004, 0.003, 0.002] as [number, number, number], gain: [1.04, 1.0, 0.94] as [number, number, number], saturation: 1.05, contrast: 1.08 };

type ShotId = 'smallpox' | 'recap' | 'whale' | 'board' | 'moon' | 'gutter';

/** the recap row (chorus 1's cards), laid in front of the ape-god's seat */
const ROW_Z = 2.6;
const ROW_X = [-0.4, 0, 0.4];
const ROW: CardKey[] = ['tiger', 'shell', 'poison'];

export interface Ch2 {
  T: T2;
  rig: ChorusRig;
  spans: { id: ShotId; t0: number; t1: number }[];
  /** where the god cards lie (in front of their masks) */
  at: Record<'smallpox' | 'whale' | 'redwood', { pos: THREE.Vector3; yaw: number }>;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function godSpot(id: GodId, r = GOD_CARD_R) {
  const d = seatDir(id);
  // the card reads from the board's centre side (its god looms beyond it): yaw = seat angle + π.
  // It lies just above the track tiles' height so no tile can cover it.
  return { pos: seatPos(id, r).setY(GT.tileY + 0.006), yaw: Math.atan2(d.x, d.z) + Math.PI };
}

export function setup2(ctx: SectionCtx, rig: ChorusRig): Ch2 {
  const T = times2(ctx);
  const list: { id: ShotId; t0: number }[] = [
    { id: 'smallpox', t0: T.start },
    { id: 'recap', t0: T.claws - RECAP_LEAD },
    { id: 'whale', t0: T.ay2 - CUT_LEAD },
    { id: 'board', t0: T.tamed - CUT_LEAD },
    { id: 'moon', t0: T.walked - CUT_LEAD },
    { id: 'gutter', t0: T.ay3 - CUT_LEAD - 0.12 },
  ];
  const spans = list.map((s, i) => ({ ...s, t1: list[i + 1]?.t0 ?? T.end + 2 }));
  return { T, rig, spans, at: { smallpox: godSpot('smallpox'), whale: godSpot('whale'), redwood: godSpot('redwood') } };
}

function spanAt(C: Ch2, t: number) {
  let s = C.spans[0];
  for (const x of C.spans) if (t >= x.t0) s = x;
  return s;
}

function cam(ctx: SectionCtx, pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, aperture: number, kick = 0, shk = 0, t = 0) {
  const p = pos.clone();
  p.y -= kick * KICK;
  if (shk > 0) p.add(shake(t * 1.7, SHAKE * shk, 5));
  ctx.cin.shot(p, tgt, { fov: ctx.cin.portrait ? fov * 1.45 : fov, aperture, focus: p.distanceTo(tgt) });
}

function card(C: Ch2, k: CardKey, pos: THREE.Vector3Like, yaw: number, extra: Partial<CardPose> = {}) {
  const c = C.rig.cards.get(k);
  if (!c) return;
  c.group.visible = true;
  c.set({ pos, offset: { x: 0, y: 0, z: 0 }, yaw, flip: 0, lift: 0, tiltX: 0, tiltZ: 0, bend: 0, scale: 1, glow: 0, dim: 0, ink: { amount: 0 }, inkBack: { amount: 0 }, ...extra });
}

function stampAt(C: Ch2, at: THREE.Vector3, sl: ReturnType<typeof slamMotion>, t: number, yaw = 0) {
  const st = C.rig.stamp;
  st.group.visible = true;
  st.group.scale.setScalar(SCALE.stamp);
  st.set({ pos: { x: at.x, y: at.y + sl.height, z: at.z }, yaw, tiltX: sl.tiltX, tiltZ: -sl.tiltX * 0.6, squash: sl.squash, inked: sl.inked, time: t, glow: 0.15 * sl.kick });
  C.rig.apeHand.set({ pose: mixPose(HAND_POSES.grip, HAND_POSES.fist, 0.2 * sl.squash), time: t });
  // QA (render/qa-contact.ts): the hand on the stamp never sinks into a card or the table (the die may meet a card; the hand may not)
  contactCheck('ch2/stamp-hand', t, () => C.rig.apeHand.spheres(), () => [...[...C.rig.cards.entries()].filter(([, c]) => c.group.visible).map(([k, c]) => cardBox(c, k)), planeBox(GT.topY)]);
}

function flareAt(T: T2, t: number) {
  let f = 0;
  for (const a of [T.ay1, T.ay2]) if (t >= a) f = Math.max(f, Math.exp(-(t - a) / 0.3));
  if (t >= T.ay3) f = Math.max(f, Math.exp(-(t - T.ay3) / 0.08));
  return f;
}

export function update2(ctx: SectionCtx, C: Ch2, sub: SubFrame) {
  const t = sub.t;
  const T = C.T;
  const rig = C.rig;
  rig.hideAll();
  // the shot (and everything that switches with it) from the output frame's time: no double-exposed cut frames
  const sp = spanAt(C, sub.frameT);
  const flare = flareAt(T, t);
  const gutter = smooth(seg(t, T.ay3 + 0.02, T.ay3 + GUTTER_DUR));
  // the board relights fast: fire across the held "Tamed", fields on "farms", cities on "done"
  const fires = smooth(seg(t, T.tamed, T.fire));
  const farms = smooth(seg(t, T.farms - 0.05, T.farms + 0.45));
  const cities = smooth(seg(t, T.done - 0.05, T.done + 0.5));
  const moonL = smooth(seg(t, T.walked - 0.2, T.moon + 0.3));
  rig.table(ctx, {
    t,
    candles: 1 - 0.95 * gutter,
    gutter,
    flare: flare * (1 - gutter),
    board: 1 - 0.75 * gutter,
    trail: SQ.now,
    squareLight: (i) => (i === SQ.now ? 0.6 * (1 - gutter) : 0),
    layers: { fires: fires * (1 - gutter), farms: farms * (1 - gutter), cities: cities * (1 - gutter), moon: moonL * (1 - gutter) },
    masks: masksAt(T, t, gutter),
    apeSeat: 1 - gutter,
    moonShaft: 0.5 * (1 - 0.8 * gutter),
  });
  // the ape piece on NOW (it got there in chorus 1)
  const now = squarePos(SQ.now).setY(GT.tileY);
  rig.piece('ape', now.clone().add(V(-0.12, 0, 0.05)), Math.PI, { evolve: 1, time: t, glow: 0.3 * flare }, 0.5);
  // the god cards
  const sm = C.at.smallpox;
  const wh = C.at.whale;
  card(C, 'smallpox', sm.pos, sm.yaw, { ...flipMotion(t, T.ay1 + FLIP_AFTER, { hop: 0.12 }), ink: { ...inkAt(t, T.ay1), uv: INK_UV.smallpox, rot: 0.1 } });
  card(C, 'whale', wh.pos, wh.yaw, { ...flipMotion(t, T.ay2 + FLIP_AFTER, { hop: 0.12 }), ink: { ...inkAt(t, T.ay2), uv: INK_UV.whale, rot: -0.1 } });
  ROW.forEach((k, i) => {
    const word = [T.claws, T.shell, T.poison][i];
    card(C, k, V(ROW_X[i], GT.tileY + 0.004, ROW_Z), [0.06, -0.03, 0.05][i], { ...flipMotion(t, word - FLIP_LEAD, { hop: 0.14, dur: 0.26 }), ...jumpMotion(t, T.ay2, 0.3) });
  });
  const P = ctx.cin.portrait;
  const id = sp.id;
  if (id === 'smallpox' || id === 'whale') {
    const spot = id === 'smallpox' ? sm : wh;
    const tHit = id === 'smallpox' ? T.ay1 : T.ay2;
    const sl = slamMotion(t, tHit, SLAM);
    stampAt(C, dieOn(rig.cards.get(id)!, ...INK_UV[id]), sl, t, spot.yaw + Math.PI);
    // from the table centre side, looking out at the card with its god's mask above
    const d = spot.pos.clone().setY(0).normalize();
    const side = V(d.z, 0, -d.x);
    const u = smooth(seg(t, sp.t0, sp.t1));
    // the card low in frame, its god's mask looming above it
    // steeply over the card (it reads from the board's centre side): the god's taunt, the stamp
    // coming down from the top of frame, the answer on the back
    // (portrait is framed steeper and tighter so the god's nameplate on the rim stays out of shot)
    const pos = P
      ? spot.pos.clone().addScaledVector(d, -0.36 + 0.03 * u).addScaledVector(side, 0.06).setY(0.9 - 0.04 * u)
      : spot.pos.clone().addScaledVector(d, -0.42 + 0.04 * u).addScaledVector(side, 0.08).setY(0.86 - 0.05 * u);
    const tgt = spot.pos.clone().addScaledVector(d, P ? -0.06 : -0.08).setY(0.0);
    cam(ctx, pos, tgt, P ? PORTRAIT_TIGHT_FOV : 36, 0.004, sl.kick, sl.shake, t);
  } else if (id === 'recap') {
    const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
    if (P) {
      const xs = lerp(ROW_X[0], ROW_X[2], RECAP_GLIDE_EASE(seg(t, T.claws - 0.1, T.poison + 0.1)));
      cam(ctx, V(xs, 0.95, ROW_Z + 0.62), V(xs, 0, ROW_Z - 0.03), 34, 0.008, 0, 0, t);
    } else cam(ctx, V(lerp(0.08, -0.08, u), lerp(1.0, 0.92, u), ROW_Z + lerp(0.78, 0.7, u)), V(0, 0, ROW_Z - 0.04), 34, 0.008, 0, 0, t);
  } else if (id === 'board') {
    const u = seg(t, sp.t0, sp.t1);
    const h = lerp(5.6, 4.4, smooth(u));
    const az = lerp(-0.25, 0.35, u);
    cam(ctx, V(Math.sin(az) * 1.4, P ? h + 2.4 : h, Math.cos(az) * 1.4 + 0.6), V(0, 0, 0.2), P ? 44 : 46, 0.006, 0, 0, t);
  } else if (id === 'moon') {
    const rd = C.at.redwood;
    const d = rd.pos.clone().setY(0).normalize();
    const side = V(d.z, 0, -d.x);
    card(C, 'redwood', rd.pos, rd.yaw, { ...flipMotion(t, T.moon - FLIP_LEAD, { hop: 0.1, dur: 0.26 }), inkBack: { amount: t >= T.blood ? Math.min(1, (t - T.blood) / 0.06) : 0, kind: 'boot', uv: [0.66, 0.36], rot: 0.25, size: 0.5, spread: 1 } });
    // the god-card framing again: TOUCH THE SKY? 300 FT flips to THE MOON on "moon"; a Saturn V
    // beyond the card lifts off on "rocket" and climbs out of the top of frame; the bootprint on "blood"
    // (framed steep so the redwood-god's nameplate on the rim stays out of shot; the rocket stands
    // beside the card and lifts off out of the top of frame)
    const lift = smooth(seg(t, T.moon + 0.2, T.blood + 0.4));
    const sv = rd.pos.clone().addScaledVector(d, -0.04).addScaledVector(side, -0.22);
    rig.piece('saturn', sv.setY(GT.topY), Math.atan2(d.x, d.z) + Math.PI, { time: t, rise: lift * 0.5 }, SCALE.piece);
    const u = smooth(seg(t, sp.t0, sp.t1));
    const sideK = P ? -0.035 : -0.08;
    const pos = rd.pos.clone().addScaledVector(d, -0.38 + 0.03 * u).addScaledVector(side, sideK).setY(0.8 - 0.04 * u);
    const tgt = rd.pos.clone().addScaledVector(d, -0.04).addScaledVector(side, sideK).setY(0.04);
    cam(ctx, pos, tgt, P ? PORTRAIT_TIGHT_FOV : 38, 0.004, 0, 0, t);
  } else {
    // the last AND YET: down on NOW; the candles gutter, the frame falls dark
    const target = now.clone().add(V(0.14, 0.004, 0.02));
    const sl = slamMotion(t, T.ay3, LAST);
    stampAt(C, target, sl, t, 0);
    const u = smooth(seg(t, sp.t0, T.ay3 + 0.4));
    cam(ctx, V(0.55, lerp(1.1, 0.95, u), 1.25), now.clone().add(V(0.05, 0.12, 0)), 38, 0.012, sl.kick, sl.shake * (1 - gutter), t);
  }
  rig.finish(ctx);
  ctx.cin.scene.background = new THREE.Color(0x020203);
  const G = ctx.cin.grade;
  G.exposure = GRADE.exposure * (1 + 0.18 * flare) * (1 - 0.72 * gutter);
  G.bloom = GRADE.bloom + 0.25 * flare;
  G.halation = GRADE.halation;
  G.vignette = GRADE.vignette + 0.25 * gutter;
  G.lift = GRADE.lift;
  G.gain = GRADE.gain;
  G.saturation = GRADE.saturation * (1 - 0.4 * gutter);
  G.contrast = GRADE.contrast;
}

function masksAt(T: T2, t: number, gutter: number) {
  const out: Partial<Record<GodId, { light?: number; recoil?: number; lean?: number }>> = {};
  for (const id of ['tiger', 'redwood', 'scorpion', 'whale', 'bacteria', 'smallpox'] as GodId[]) {
    const hitT = id === 'smallpox' ? T.ay1 : id === 'whale' ? T.ay2 : 99999;
    const rec = t >= hitT ? Math.exp(-(t - hitT) / 1.2) * clamp01((t - hitT) / 0.08) : 0;
    out[id] = { light: (0.8 + 0.2 * rec) * (1 - gutter), recoil: rec };
  }
  return out;
}

export function hud2(ctx: SectionCtx, C: Ch2, t: number) {
  const sp = spanAt(C, t);
  if (sp.id !== 'board') return;
  const c = ctx.cin.hud;
  const a = clamp01((t - sp.t0) / 0.25) * (1 - clamp01((t - sp.t1 + 0.2) / 0.2));
  const T = C.T;
  const x = ctx.cin.W - 64;
  const y = ctx.cin.portrait ? 170 : 110;
  c.save();
  c.globalAlpha = a;
  c.textAlign = 'right';
  mono(c, 13, 500);
  c.fillStyle = HUD.dim;
  c.fillText(CHORUS.clock.title, x, y);
  const marks = [T.tamed, T.farms, T.done];
  CHORUS.clock.steps.slice(0, 3).forEach((s, k) => {
    c.fillStyle = t >= marks[k] ? HUD.blue : HUD.faint;
    c.fillText(s, x, y + 26 + k * 20);
  });
  c.restore();
}

export function lyrics2(ctx: SectionCtx, C: Ch2, t: number): LyricLook {
  const sp = spanAt(C, t);
  const pulse = ctx.clock.audio.kickP(t, 0.12);
  // (one width through the whole chorus: no line re-wraps at a cut; see CH12_LYRIC_W in ch-rig.ts)
  const width = ctx.cin.portrait ? CH12_LYRIC_W.portrait : CH12_LYRIC_W.landscape;
  if (sp.id === 'board') return { place: ctx.cin.portrait ? 0.8 : 'low', pulse, width };
  return { place: 'low', pulse, width };
}
