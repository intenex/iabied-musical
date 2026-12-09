import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, clamp01, hit } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { studioEnv } from '../../../heroes/ic-studio.ts';
import { SweetenerPacket, GrainStream } from '../../../heroes/ic-props.ts';
import { KnowCare, strokeP, KC } from '../../../heroes/ic-knowcare.ts';
import { Tower, scoopReady } from '../../../heroes/ic-scoop.ts';
import { ShelfTag, tagReady, swing } from '../../../heroes/ic-tag.ts';
import { IC } from '../palette.ts';
import { Rig } from './v2-set.ts';
import { Kitchen, KITCHEN } from './pre-kitchen.ts';
import { preTimes, type PreTimes } from './v2-time.ts';
import { slate } from './v2-hud.ts';
import { SHARED, PRE, PROPS } from '../copy.ts';
import { layFilmLook } from '../look.ts';

/**
 * PRE-CHORUS · 70.35–77.94 · "Read the label" (builder C).
 * Storyboard: docs/storyboard-05.md (PRE-CHORUS). Book: Ch. 4 (Klurl: "They
 * would know, but would they care?"; "a human who knows that sucralose isn't
 * what sweet tastes evolved for, but who likes the sweet taste nevertheless").
 * Words: copy.ts PRE / PROPS. Times: v2-time.ts (preTimes).
 *
 * A warm kitchen counter, macro, in window light (pre-kitchen.ts).
 *   P1  70.35–74.22  a two-shot: the sweetener packet's fine print left of centre, the whole KNOW/CARE
 *                    clipboard on the right. KNOW ticks on "know"; focus racks to the packet; a highlighter swipes
 *                    EVOLVED TO FIND: ENERGY on "sweet" and THIS PACKET: 0 kcal on "for";
 *                    on "(We just don't care!)" the packet tears ("just"), tips over the iced
 *                    coffee and pours; CARE crosses on "care"
 *                                     "We know it's not what sweet was for / (We just don't care!)"
 *   P2  74.22–77.94  two cones lean together in a little stand under a heart balloon; its
 *                    tag reads EVOLVED FOR: BABIES; the same clipboard: KNOW ticks on "know";
 *                    on "care" CARE crosses and the tag flips over (STILL: IN LOVE); they keep leaning
 *                                     "We know it's not what love was for / (We just don't care!)"
 * The card's strokes are the SAME device builder D uses for Mink (heroes/ic-knowcare.ts).
 *
 * The polish pass (mv-05, 2026-10-23): P1's pull back for the pour is a cut on "(We" (it was a fast move),
 * the two cones' push is one slow move, and the camera has no handheld wobble.
 */

// ---------------------------------------------------------------- tweakables
/** P2 cuts this long before its line's first word */
const CUT_LEAD = 0.12;
/** the KNOW tick starts this long before "know"; the CARE cross starts this long before "care" */
const KNOW_LEAD = 0.04;
const CARE_LEAD = 0.18;
/** the highlighter swipes take this long; they start this long before their word */
const HL_DUR = 0.32;
const HL_LEAD = 0.02;
/** the packet tears from "just" over TEAR_DUR, lifts and tips over the glass by "care" */
const TEAR_DUR = 0.3;
/** the pour starts this long after "care" and runs to the cut */
const POUR_LAG = -0.05;
/** P2: the heart pops on "love"; the tag flips over on the second "care" over FLIP_DUR */
const FLIP_DUR = 0.4;
/** P1's two-shot (packet left of centre, the whole card on the right): a slow creep from `from` to `to`;
 *  9:16 keeps `keep` of the landscape frame's width so both still fit */
const TWO = { from: new THREE.Vector3(0.05, 0.1, 0.42), to: new THREE.Vector3(0.04, 0.095, 0.37), look: new THREE.Vector3(0.035, 0.07, -0.005), fov: 34 };
const TWO_P = { from: new THREE.Vector3(0.045, 0.11, 0.46), to: new THREE.Vector3(0.04, 0.105, 0.42), look: new THREE.Vector3(0.04, 0.09, -0.005), keep: 0.68 };
/** P2's cones: a framing from ~20° to the left (the cones in front, the card behind them on the right), so the cut
 *  from P1's front-on wide reads as a cut; it was the same table from the same place, a jump cut (review-c). One slow
 *  push from `from` to `to`. 16:9 is level and wide enough for the heart over the cones (a closer, lower try cut it off
 *  at the frame's top) with the card's CARE row above the lyric line; 9:16 keeps `keep` of a `fov` landscape frame */
const CONES = { from: new THREE.Vector3(-0.165, 0.113, 0.45), to: new THREE.Vector3(-0.15, 0.115, 0.42), look: new THREE.Vector3(0.0, 0.122, -0.02), fov: 32 };
const CONES_P = { from: new THREE.Vector3(-0.11, 0.1, 0.45), to: new THREE.Vector3(-0.095, 0.1, 0.42), look: new THREE.Vector3(0.04, 0.13, -0.02), fov: 32, keep: 0.66 };
/** focus racks from the card (KNOW) to the packet's fine print this long before "sweet" */
const RACK_LEAD = 0.25;
/** P1: the cut to the pour's framing lands this long before "(We" (the packet lifts on "just") */
const POUR_CUT_LEAD = 0.08;
/** the clipboard's size on the counter (m) */
const CARD_SCALE = 0.13;
/** cone scale (builder A's scoop radius 1 → metres) */
const CONE_SCALE = 0.033;
/** turn the mint cone so its chocolate chips sit at the back */
const CONE2_YAW = 2.4;
/** the clipboard's contact with the counter: its foot's offset in z from the board's centre, half-width as a share of
 *  the board's, and depth (m) (the dark itself is KITCHEN.counter.contact in pre-kitchen.ts) */
const CARD_FOOT = { dz: 0.026, rx: 0.56, rz: 0.028 };
/**
 * THE KITCHEN'S FIRST SECOND SETTLES (sweep 10 round 6, second builder; `&cutease=0` shows the before): the cut in
 * from the dark showroom was a jump of about 100 of 255. The showroom's lights come up toward it (`I_RISE` in v2.ts)
 * and the kitchen starts under-exposed and opens up, quick first, then slow (no fade: the set is there, lit, from the
 * first frame).
 *   from   x the section's exposure on the first frame (16:9), fromP (9:16: the showroom's tall frame is darker)
 *   dur    seconds to full exposure
 */
const CUT_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('cutease');
const P1_SETTLE = { on: CUT_Q !== '0', from: 0.6, fromP: 0.52, dur: 1.0 };
if (CUT_Q && CUT_Q !== '0' && CUT_Q !== '1')
  for (const kv of CUT_Q.split(',')) {
    const [k, v] = kv.split(':');
    if (k === 'from') P1_SETTLE.from = Number(v);
    else if (k === 'fromP') P1_SETTLE.fromP = Number(v);
    else if (k === 'dur') P1_SETTLE.dur = Number(v);
  }
/** grade */
const GRADE = { exposure: 0.92, bloom: 0.14, bloomRadius: 0.6, halation: 0.1, vignette: 0.5, grain: 0.045, contrast: 1.12, saturation: 1.08 };

// ---------------------------------------------------------------- layout (metres; counter top y = 0, camera looks at -z)
const P_PACKET = new THREE.Vector3(-0.035, 0.0, 0.02);
const P_GLASS = new THREE.Vector3(-0.15, 0, -0.05);
const P_CARD = new THREE.Vector3(0.085, 0.0, -0.03);
/** P2's clipboard stands further right than P1's: the tag and the mint cone hung over OUR CHECKLIST's first letters and KNOW's box */
const P_CARD2_X = 0.122;
const P_CONES = new THREE.Vector3(-0.04, 0.0, -0.01);

type Shot = 'P1' | 'P2';
interface World {
  kitchen: Kitchen;
  rig: Rig;
  packet: SweetenerPacket;
  hl: THREE.Mesh[];
  grains: GrainStream;
  card1: KnowCare;
  card2: KnowCare;
  cones: Tower[];
  tag: ShelfTag;
  ribbon: THREE.Mesh;
}
let W: World;
let T: PreTimes;

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const shotAt = (t: number): Shot => (t < T.we2 - CUT_LEAD ? 'P1' : 'P2');
const shotStart = (s: Shot) => (s === 'P1' ? T.t0 : T.we2 - CUT_LEAD);
const shotEnd = (s: Shot) => (s === 'P1' ? T.we2 - CUT_LEAD : T.t1);
function fovFor(ctx: SectionCtx, fov: number, keep = 0.72) {
  if (!ctx.cin.portrait) return fov;
  const h = 2 * Math.atan(Math.tan((fov * Math.PI) / 360) * (16 / 9) * keep);
  return (2 * Math.atan(Math.tan(h / 2) / (9 / 16)) * 180) / Math.PI;
}

// ---------------------------------------------------------------- the packet's choreography
const SW = SweetenerPacket.SIZE;
/** where the packet is: standing (fine print to the lens), then lifted and tipped over the glass */
function packetPose(t: number) {
  const stand = P_PACKET.clone().add(V3(0, SW.h / 2 + 0.001, 0));
  const lift = smooth(seg(t, T.just1 + 0.05, T.care - 0.02));
  const over = P_GLASS.clone().add(V3(0.03, 0.175, 0.01));
  const pos = stand.clone().lerp(over, lift);
  pos.y += Math.sin(lift * Math.PI) * 0.03;
  // standing: back to the lens (yaw PI), leaning back a hair; tipped: the torn top points down into the glass
  const rot = new THREE.Euler(-0.12 * (1 - lift), Math.PI, (-Math.PI * 0.62) * lift, 'YXZ');
  // a little shake as it pours
  const pour = t > T.care + POUR_LAG;
  if (pour) rot.z += 0.04 * Math.sin(t * 22);
  return { pos, rot, lift };
}

// ---------------------------------------------------------------- cameras
function camera(ctx: SectionCtx, s: Shot, t: number, ft: number) {
  const cin = ctx.cin;
  const P = cin.portrait;
  const a = shotStart(s);
  const b = shotEnd(s);
  const u = clamp01((t - a) / (b - a));
  let pos: THREE.Vector3;
  let tgt: THREE.Vector3;
  let fov = 28;
  let ap = 0.0016;
  let focus: number | undefined;
  if (s === 'P1') {
    // a two-shot that holds the whole KNOW/CARE card in frame (it's the line's point, and Mink's verse
    // repeats it): the packet left of centre, the card on the right. Focus sits on the card for the tick
    // on "know", racks to the packet's fine print for the highlighter on "sweet" / "for" while the camera
    // creeps in (both stay in frame); a cut on "(We" to the wider framing for the pour (a slow creep)
    const cutW = T.care1We - POUR_CUT_LEAD;
    const creep = minJerk(seg(t, T.t0, cutW));
    const rack = smooth(seg(t, T.sweet - RACK_LEAD, T.sweet - RACK_LEAD + 0.3));
    const out = ft < cutW ? 0 : 1;
    const p0 = P ? TWO_P.from : TWO.from;
    const p1 = P ? TWO_P.to : TWO.to;
    const p2 = P ? V3(-0.02, 0.14, 0.52) : V3(-0.03, 0.14, 0.5);
    pos = out ? p2.clone().add(V3(0.01, 0, -0.03).multiplyScalar(minJerk(seg(t, cutW, b)))) : p0.clone().lerp(p1, creep);
    const t0 = P ? TWO_P.look : TWO.look;
    const t2 = P ? V3(-0.03, 0.11, -0.03) : V3(-0.04, 0.105, -0.03);
    tgt = t0.clone().lerp(t2, out);
    fov = P ? fovFor(ctx, lerp(30, 32, out), lerp(TWO_P.keep, 0.82, out)) : lerp(TWO.fov, 32, out);
    ap = lerp(0.0011, 0.0013, out);
    const cardF = P_CARD.clone().add(V3(0, 0.1, 0));
    const packF = P_PACKET.clone().add(V3(0, 0.03, 0));
    focus = lerp(pos.distanceTo(cardF), pos.distanceTo(packF), rack);
    if (out > 0.5) focus = pos.distanceTo(V3(-0.05, 0.08, -0.03));
  } else {
    // the two cones, closer and lower, from the left: a slow push in; the heart pops above them on "love"; the card
    // behind them at the right
    const e = minJerk(u);
    const C = P ? CONES_P : CONES;
    pos = C.from.clone().lerp(C.to, e);
    tgt = C.look.clone();
    fov = P ? fovFor(ctx, CONES_P.fov, CONES_P.keep) : CONES.fov;
    ap = 0.0013;
    focus = pos.distanceTo(P_CONES.clone().add(V3(0, 0.12, 0)));
  }
  cin.shot(pos, tgt, { fov, aperture: ap, focus: focus ?? pos.distanceTo(tgt) });
}

// ---------------------------------------------------------------- lights
function light(sub: SubFrame) {
  W.rig.set({
    sub,
    // the window: a big warm soft key from the back left; a butter bounce; a pink practical rim at the right
    key: { pos: V3(-0.9, 0.55, 0.15), target: V3(0, 0.06, 0), color: 0xffe8cc, power: 4.2, angle: 0.3, penumbra: 0.9, soft: 0.18 },
    top: { pos: V3(0.25, 1.1, 0.9), target: V3(0, 0.05, 0), color: 0xffe0c0, power: 1.0, angle: 0.3, penumbra: 0.8 },
    rimA: { pos: V3(0.75, 0.3, -0.6), target: V3(0, 0.08, 0), color: new THREE.Color(IC.pink), power: 3.2, angle: 0.4, penumbra: 0.7 },
    rimB: { pos: V3(-0.5, 0.2, -0.7), target: V3(-0.05, 0.08, 0), color: 0xfff2d8, power: 2.4, angle: 0.4, penumbra: 0.7 },
    fill: 0.08,
    fillSky: 0xfff0e0,
    fillGround: 0x5a3a28,
  });
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  samples: 8,

  async setup(ctx) {
    layFilmLook(ctx.cin);
    T = preTimes(ctx);
    const env = studioEnv(ctx.cin.renderer, 'warm');
    const kitchen = new Kitchen(env, ctx.cin.lensUniforms, ctx.cin.renderer);
    ctx.group.add(kitchen.group);
    kitchen.coffee.group.position.copy(P_GLASS);
    kitchen.stand.position.copy(P_CONES);
    const rig = new Rig(ctx.cin.renderer, 2048);
    ctx.group.add(rig.group);
    // the packet and its highlighter stripes (on the back panel, which faces the lens)
    const packet = new SweetenerPacket({ env, text: PROPS.packet, color: IC.pink, renderer: ctx.cin.renderer });
    ctx.group.add(packet.group);
    // a highlighter multiplies the paper under it (the ink stays dark)
    const hlM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.0, 0.7), transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor });
    const hl = [0.6, 0.5].map((v) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(SW.w * 0.8, SW.h * 0.085), hlM.clone());
      // the back faces local -z; v is the line's height from the bottom (packet canvas layout, ic-props.ts)
      m.position.set(0, (v - 0.5) * SW.h, -0.0058);
      m.rotation.y = Math.PI;
      m.userData.v = v;
      packet.group.add(m);
      return m;
    });
    const grains = new GrainStream({ count: 1600, color: 0xfffaf0, size: 0.0019 });
    ctx.group.add(grains.points);
    // the clipboards (the same KNOW/CARE device, two printings)
    const card1 = new KnowCare({ env, text: PRE.card1 });
    const card2 = new KnowCare({ env, text: PRE.card2 });
    for (const c of [card1, card2]) {
      c.group.scale.setScalar(CARD_SCALE);
      c.group.position.copy(P_CARD).add(V3(0, (KC.h / 2) * CARD_SCALE * Math.cos(0.22), -0.02));
      c.group.rotation.set(-0.22, -0.18, 0);
      ctx.group.add(c.group);
    }
    card2.group.position.x = P_CARD2_X;
    // the two cones in their stand, the heart balloon, its ribbon and the tag
    await scoopReady();
    const cones = [
      new Tower({ flavours: ['strawberry'], cone: true, cherry: false, seed: 3, drips: 1, env }),
      new Tower({ flavours: ['mint'], cone: true, cherry: false, seed: 7, drips: 1, env }),
    ];
    for (const c of cones) ctx.group.add(c.group);
    await tagReady();
    const tag = new ShelfTag({ front: PRE.coneTag, back: PRE.coneTagBack, paper: 'cream', hang: 'string', stringLen: 0.35, env });
    ctx.group.add(tag.group);
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 1, 6), new THREE.MeshStandardMaterial({ color: new THREE.Color(IC.pinkDeep), roughness: 0.5, envMap: env, envMapIntensity: 0.2 }));
    ctx.group.add(ribbon);
    await Promise.all([kitchen.ready, packet.ready, card1.ready, card2.ready]);
    W = { kitchen, rig, packet, hl, grains, card1, card2, cones, tag, ribbon };
  },

  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color(0x2a1c16);
    Object.assign(cin.grade, GRADE);
    if (KITCHEN.on) cin.grade.exposure = GRADE.exposure * KITCHEN.exposure;
    if (P1_SETTLE.on) {
      // quick first, then slow: 1 - (1 - u)^2
      const u = seg(t, T.t0, T.t0 + P1_SETTLE.dur);
      cin.grade.exposure *= lerp(cin.portrait ? P1_SETTLE.fromP : P1_SETTLE.from, 1, 1 - (1 - u) * (1 - u));
    }
    W.kitchen.update(t);
    const p1 = s === 'P1';
    // ---- P1: the packet, the highlighter, the pour, card 1
    W.packet.group.visible = p1;
    W.kitchen.coffee.group.visible = p1;
    W.card1.group.visible = p1;
    W.grains.points.visible = p1;
    const pp = packetPose(t);
    W.packet.group.position.copy(pp.pos);
    W.packet.group.rotation.copy(pp.rot);
    W.packet.pose({ tear: seg(t, T.just1, T.just1 + TEAR_DUR), t });
    const hlAt = [T.sweet - HL_LEAD, T.for_ - HL_LEAD];
    W.hl.forEach((m, i) => {
      const k = smooth(seg(t, hlAt[i], hlAt[i] + HL_DUR));
      m.scale.x = Math.max(0.001, k);
      m.position.x = (SW.w * 0.4) * (1 - k);
      m.visible = k > 0.001 && pp.lift < 0.3;
    });
    const pourOn = t > T.care + POUR_LAG;
    W.kitchen.coffee.pose({ t, level: 0.78, splash: pourOn ? smooth(seg(t, T.care + 0.1, T.care + 0.3)) : 0 });
    W.packet.group.updateMatrixWorld(true);
    const spout = W.packet.spout();
    W.grains.pose({ t, t0: T.care + POUR_LAG, from: spout, floor: P_GLASS.y + 0.016 + 0.078, rate: pourOn ? 1 : 0, spread: 0.002, pxH: cin.pxH, fov: cin.lens.fov });
    W.card1.pose({ t, know: strokeP(t, T.know - KNOW_LEAD), care: strokeP(t, T.care - CARE_LEAD, KC.crossDur), strokes: { knowAt: T.know - KNOW_LEAD, knowDur: KC.tickDur, careAt: T.care - CARE_LEAD, careDur: KC.crossDur } });
    // ---- P2: the cones, the heart, the tag, card 2
    W.card2.group.visible = !p1;
    W.cones.forEach((c) => (c.group.visible = !p1));
    W.kitchen.stand.visible = !p1;
    W.kitchen.heart.group.visible = !p1;
    W.tag.group.visible = !p1;
    W.ribbon.visible = !p1;
    if (!p1) {
      const lean = 0.1 + 0.05 * smooth(seg(t, T.love - 0.1, T.love + 0.5)) + 0.01 * Math.sin(t * 1.7);
      W.cones.forEach((c, i) => {
        const side = i === 0 ? -1 : 1;
        c.group.position.copy(P_CONES).add(V3(side * 0.035, 0.07 + 2.6 * CONE_SCALE * 0.34, 0));
        c.group.scale.setScalar(CONE_SCALE);
        c.group.rotation.set(0, side * 0.3 + (i === 1 ? CONE2_YAW : 0), -side * lean);
        c.pose(t, { lands: [-100], dripAfter: 0, dripDur: 1 });
      });
      const hp = P_CONES.clone().add(V3(0, 0.205, 0.0));
      W.kitchen.heart.pose({ t, pop: seg(t, T.love - 0.05, T.love + 0.5) + (t > T.love + 0.5 ? 1 : 0), pos: hp });
      // the ribbon from the heart's knot down to the tag's string
      const knot = hp.clone().add(V3(0, -0.048, 0));
      const tagTop = P_CONES.clone().add(V3(0, 0.152, 0.06));
      W.ribbon.position.copy(knot).lerp(tagTop, 0.5);
      W.ribbon.scale.y = knot.distanceTo(tagTop);
      W.ribbon.lookAt(tagTop);
      W.ribbon.rotateX(Math.PI / 2);
      W.ribbon.visible = !p1 && t > T.love - 0.05;
      W.tag.pose({
        pos: tagTop,
        scale: 0.075,
        swing: swing(t, T.care2, { amp: 0.15, freq: 1.4, damp: 0.2 }) * 0.6 + 0.03 * Math.sin(t * 1.3),
        flip: smooth(seg(t, T.care2 - 0.05, T.care2 - 0.05 + FLIP_DUR)),
        glow: hit(t, T.love, 0.4),
        time: t,
      });
      W.card2.pose({ t, know: strokeP(t, T.know2 - KNOW_LEAD), care: strokeP(t, T.care2 - CARE_LEAD, KC.crossDur), strokes: { knowAt: T.know2 - KNOW_LEAD, knowDur: KC.tickDur, careAt: T.care2 - CARE_LEAD, careDur: KC.crossDur } });
    }
    // each standing prop's soft dark on the counter (the packet's goes as it lifts)
    const cardFoot = (x: number) => ({ x, z: P_CARD.z - 0.02 + CARD_FOOT.dz, rx: KC.w * CARD_SCALE * CARD_FOOT.rx, rz: CARD_FOOT.rz, a: 1 });
    W.kitchen.contacts(
      p1
        ? [{ x: P_GLASS.x, z: P_GLASS.z, rx: 0.058, rz: 0.052, a: 1 }, { x: P_PACKET.x, z: P_PACKET.z + 0.006, rx: SW.w * 0.62, rz: 0.02, a: 0.9 * (1 - pp.lift) }, cardFoot(P_CARD.x)]
        : [{ x: P_CONES.x, z: P_CONES.z, rx: 0.1, rz: 0.05, a: 0.9 }, cardFoot(P_CARD2_X)],
    );
    light(sub);
    camera(ctx, s, t, sub.frameT);
  },

  hud(ctx, t) {
    const c = ctx.cin.hud;
    slate(c, ctx.cin.portrait, SHARED.slate, PRE.chapter);
    void t;
  },

  lyrics(ctx): LyricLook {
    const P = ctx.cin.portrait;
    return { theme: 'paper', place: P ? 0.86 : 'low', scale: P ? 0.95 : 1, width: P ? 0.88 : 0.8 };
  },
};
export default section;
