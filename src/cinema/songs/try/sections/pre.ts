import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { VOICES } from '../look.ts';
import { PRE } from '../copy.ts';
import { FtPage, deskGrade, FT_CAM, warpZ, type Stamp } from '../../../heroes/ft-page.ts';
import { FtGap, buildWrench } from '../../../heroes/ft-gap.ts';
import { preTimes, v1Times, introTimes, type PreTimes } from './a-time.ts';
import { region, blend, handheld, apply, type View } from './a-cam.ts';
import { aTries } from './a-tries.ts';
import { slipDraw, checklistDraw, rackStrokes, tubeStrokes, tickStrokes, glowMaterial, glowSprite } from './a-art.ts';

/**
 * PRE-CHORUS · 23.3–35.7 · "Before, the AI's small and weak…" (builder A).
 * Storyboard: docs/storyboard-13.md › PRE. Brief: docs/book/13-first-try.md. Book: Ch. 10, the opening and
 * "the gap": before, the AI can't escape, improve itself or invent new technology, so we can test it and fix it;
 * after, it's smarter than us and every fix has to already work. Ideas can only be tested before the gap.
 * The AI is a grown mind in a datacenter: a glow, never a robot.
 *
 * Shots (chosen by the FRAME's time):
 *   S1  → "After"     LEFT: a datacenter rack drawn in pen, a small blue glow inside on "AI's"; test tubes, the
 *                     wrench; WEAK · CONTAINED · FIXABLE stamped on "weak"
 *   S2  → "Every"     the whole lower page: on the right, the same glow, vast, from "After"; SMARTER THAN US ·
 *                     CAN'T BE CORRECTED on "smarter"; the hand reaches across the line with the wrench on "too
 *                     late", lets go (the wrench slips into the glow and is gone), and comes back empty by "ways"
 *   S3  → "Only"      LEFT: checklists land one per beat, every box ticked; PASSED on "before"; then the camera
 *                     pans right on "side": the right side is blank, and the slip lands
 *   S4  → end         a hard push into the right counter: TRY 1 OF 1, a jolt on "counts"
 * Words: copy.ts PRE. Word times: a-time.ts. Art: a-art.ts. Camera: a-cam.ts. Edit map: ../EDIT.md (A · PRE).
 */

// ---------------------------------------------------------------- tweakables (page cm; seconds)
const RACK = { x: -13.0, y: -10.4, w: 5.0, h: 8.4 };
const RACK_LABEL = { x: -10.5, y: -1.1, size: 0.34 };
const SMALL_GLOW = { x: -10.5, y: -6.2, size: 3.6, gain: 2.2 };
const BEFORE_STAMP = { x: -4.4, y: -2.6, w: 7.4, h: 1.25, rot: -0.04 };
const TUBES = [
  { x: -5.6, y: -10.6, h: 2.6 },
  { x: -4.4, y: -10.6, h: 2.3 },
  { x: -3.2, y: -10.6, h: 2.7 },
];
const WRENCH = { x: -4.4, y: -6.0, rot: 0.35 };
/** how far the lamp dims for each glow */
const DIM_SMALL = 0.3;
/** the glows' light on the paper */
const SMALL_LIGHT = 6;
const BIG_LIGHT = 30;
const DIM_BIG = 0.82;
const BIG_GLOW = { x: 7.6, y: -7.0, size: 30, gain: 0.2, layers: 5, rise: 1.2 };
const AFTER_STAMP = { x: 7.3, y: -1.2, w: 12.4, h: 1.6, rot: 0.015 };
/** the reach (page-local cm): from off the bottom-left into the glow */
const REACH = { from: new THREE.Vector3(-36, -6, 4.6), to: new THREE.Vector3(-7, -6, 4.2) };
/** S2: the profile across the line, low, from the reader's side (page cm) */
const S2_CAM = { l: { pos: [-4, -30, 14], tgt: [4, -6, 2.4], fov: 32 }, p: { pos: [-3, -40, 20], tgt: [3.5, -6, 3.0], fov: 46 } };
/** checklists: centres and tilts; they land on P3's words in order */
const CHECKS = [
  { x: -7.6, y: -5.6, rot: 0.06 },
  { x: -7.0, y: -6.2, rot: -0.05 },
  { x: -7.9, y: -6.6, rot: 0.03 },
  { x: -7.2, y: -7.0, rot: -0.02 },
];
const CHECK_W = 8.2;
const CHECK_H = 6.4;
const SLIP = { x: 7.2, y: -6.0, w: 12.2, h: 2.4, rot: -0.01 };

interface St {
  T: PreTimes;
  page: FtPage;
  gap: FtGap;
  small: THREE.Mesh;
  big: THREE.Group;
  smallLight: THREE.PointLight;
  bigLight: THREE.PointLight;
  wrench: THREE.Group;
  stamps: Stamp[];
}
const ST = new WeakMap<SectionCtx, St>();

type ShotId = 'S1' | 'S2' | 'S3' | 'S4';
function shotAt(T: PreTimes, ft: number): { s: ShotId; a: number; b: number } {
  const cuts: [ShotId, number][] = [
    ['S1', T.p1 - 0.4],
    ['S2', T.p2 - 0.08],
    ['S3', T.p3 - 0.08],
    ['S4', T.p4 - 0.06],
  ];
  let i = 0;
  while (i + 1 < cuts.length && ft >= cuts[i + 1][1]) i++;
  return { s: cuts[i][0], a: Math.min(cuts[i][1], ft), b: cuts[i + 1]?.[1] ?? T.p4End + 0.3 };
}

/**
 * Everything PRE puts on the page itself (the rack and tubes in pen, the stamps, the checklists and their
 * ticks, the slip), keyed to PRE's words; the glows, the wrench and the reach are 3D, in setup(). Exported so
 * the page can be rebuilt elsewhere (a-pages.ts › aPageArt, the chorus photocopy).
 */
export function prePage(page: FtPage, T: PreTimes) {
  page.writeHeader(-20, -10);
  const stamps: Stamp[] = [];
  // S1: the rack, small and contained
  const rack = rackStrokes(RACK.w, RACK.h).map((s) => s.map(([x, y]) => [x + RACK.x, y + RACK.y] as [number, number]));
  page.ink(rack, { t0: T.p1 - 0.35, t1: T.ais - 0.05, weight: 0.04, liftCost: 0.15 });
  page.ink(PRE.before.rack, { x: RACK_LABEL.x, y: RACK_LABEL.y, size: RACK_LABEL.size, align: 'center', t0: T.ais, t1: T.small + 0.2, weight: 0.04 });
  TUBES.forEach((tb, i) => {
    const st = tubeStrokes(tb.h).map((s) => s.map(([x, y]) => [x + tb.x, y + tb.y] as [number, number]));
    page.ink(st, { t0: T.small + i * 0.12, t1: T.small + 0.35 + i * 0.12, weight: 0.035, color: 'blue' });
  });
  stamps.push(page.stamp(PRE.before.label, { ...BEFORE_STAMP, t: T.weak, tool: true, seed: 5, hover: 6 }));
  // S2: the vast glow's label (the glow itself is 3D)
  stamps.push(page.stamp(PRE.after.label, { ...AFTER_STAMP, t: T.smarter, seed: 9, until: T.p3 - 0.08 }));

  // S3: checklists, every box ticked
  const landT = [T.p3, T.safety, T.test, T.run];
  CHECKS.forEach((c, i) => {
    const card = page.paper(checklistDraw(PRE.checklist.title(i + 1), PRE.checklist.items, `try/pre/check${i + 1}`), { x: c.x, y: c.y, w: CHECK_W, h: CHECK_H, rot: c.rot, t: landT[i], tape: 'none', curl: 0, drop: 0.28, px: 70 });
    // ticks in its four boxes, just after it lands (on top of the card)
    PRE.checklist.items.forEach((_, k) => {
      const bs = CHECK_H * 0.1;
      const u0 = (0.07 - 0.5) * CHECK_W, v0 = (0.5 - (0.3 + k * 0.16 + 0.03 + 0.1)) * CHECK_H;
      const st = tickStrokes(bs * 1.1).map((s) => s.map(([x, y]) => card.at(u0 + x, v0 + y)));
      page.ink(st, { t0: landT[i] + 0.05 + k * 0.05, t1: landT[i] + 0.1 + k * 0.05, z: card.lift + 0.01, color: 'red', weight: 0.06, until: i < 3 ? landT[i + 1] : undefined });
    });
  });
  stamps.push(page.stamp(PRE.checklist.pass, { x: CHECKS[3].x + 1.6, y: CHECKS[3].y - 1.4, w: 3.8, h: 1.5, rot: -0.12, t: T.before, tool: true, seed: 13, hover: 6 }));
  page.paper(slipDraw(PRE.slip, 'try/pre/slip'), { ...SLIP, t: T.side, tape: 'top', curl: 0.02, drop: 0.3 });
  return stamps;
}

const section: CinemaSection = {
  async setup(ctx) {
    const T = preTimes(ctx);
    const V = v1Times(ctx);
    const I = introTimes(ctx);
    // the lamp dims so the AI's blue reads: a little for the small glow, a lot for the vast one
    const dim = (t: number) => 1 - DIM_SMALL * seg(t, T.ais - 0.1, T.ais + 0.3) * (1 - seg(t, T.p2 - 0.1, T.p2)) - DIM_BIG * seg(t, T.p2 - 0.1, T.smarter) * (1 - seg(t, T.p3 - 0.2, T.p3 + 0.4));
    const page = await FtPage.create(ctx.cin, { dim });
    const gap = await FtGap.create(ctx.cin, { hand: true });
    gap.placeOn(page);
    aTries(gap, I, V);
    ctx.group.add(page.group);
    const stamps = prePage(page, T);

    // S1: the rack, small and contained (its ink and stamp: prePage)
    const small = new THREE.Mesh(new THREE.PlaneGeometry(SMALL_GLOW.size, SMALL_GLOW.size), glowMaterial(SMALL_GLOW.gain));
    small.position.set(SMALL_GLOW.x, SMALL_GLOW.y, warpZ(SMALL_GLOW.x, SMALL_GLOW.y) + 0.05);
    small.renderOrder = 8;
    page.sheet.add(small);
    const smallLight = new THREE.PointLight(0x3d7bff, 0, 0, 2);
    smallLight.position.set(SMALL_GLOW.x, SMALL_GLOW.y, 1.2);
    page.sheet.add(smallLight);
    const wrench = buildWrench();
    wrench.scale.setScalar(0.62);
    wrench.position.set(WRENCH.x, WRENCH.y, warpZ(WRENCH.x, WRENCH.y) + 0.2);
    wrench.rotation.z = WRENCH.rot;
    page.sheet.add(wrench);

    // S2: the same glow, vast; the reach
    // the vast glow: camera-facing layers of light standing over the right half (it reads from any angle)
    const big = new THREE.Group();
    for (let k = 0; k < BIG_GLOW.layers; k++) {
      const sp = glowSprite(BIG_GLOW.gain * (1 - k * 0.12));
      const sz = BIG_GLOW.size * (1 - k * 0.15);
      sp.scale.set(sz, sz, 1);
      sp.position.set((k % 2 ? 1 : -1) * k * 0.8, (k % 3) * 0.6, 1 + k * BIG_GLOW.rise);
      big.add(sp);
    }
    big.position.set(BIG_GLOW.x, BIG_GLOW.y, warpZ(BIG_GLOW.x, BIG_GLOW.y));
    page.sheet.add(big);
    const bigLight = new THREE.PointLight(0x3d7bff, 0, 0, 1.6);
    bigLight.position.set(BIG_GLOW.x, BIG_GLOW.y, 9);
    page.sheet.add(bigLight);
    if (gap.hand) {
      page.sheet.add(gap.hand.group);
      gap.hand.plan({ from: REACH.from, to: REACH.to, t0: T.all - 0.35, t1: T.late + 0.3, t2: T.change + 0.35, t3: T.ways + 0.3, prop: 'wrench', release: T.change, lose: true, up: new THREE.Vector3(0, 0, 1) });
    }

    ST.set(ctx, { T, page, gap, small, big, smallLight, bigLight, wrench, stamps });
  },

  update(ctx, sub: SubFrame) {
    const s = ST.get(ctx)!;
    const { cin } = ctx;
    const { T, page } = s;
    const t = sub.t;
    cin.camera.near = FT_CAM.near;
    cin.camera.far = FT_CAM.far;
    cin.scene.background = new THREE.Color(0x020203);
    page.update(t);
    s.gap.update(t);
    // the glows: small inside the rack from "AI's"; vast on the right from "After" until the tests begin
    const breathe = 0.85 + 0.15 * Math.sin(t * 5.2);
    const sk = seg(t, T.ais - 0.1, T.ais + 0.3) * (1 - seg(t, T.p3 + 0.6, T.p3 + 1.2));
    s.small.visible = sk > 0;
    s.small.scale.setScalar(0.8 + 0.2 * sk);
    (s.small.material as THREE.MeshBasicMaterial).opacity = sk * breathe;
    s.smallLight.intensity = SMALL_LIGHT * sk * breathe;
    const bk = minJerk(seg(t, T.p2 - 0.05, T.smarter + 0.3)) * (1 - seg(t, T.p3 - 0.2, T.p3 + 0.4));
    s.big.visible = bk > 0;
    s.big.scale.setScalar(0.3 + 0.7 * bk);
    s.big.children.forEach((m, k) => (((m as THREE.Sprite).material as THREE.SpriteMaterial).opacity = bk * (0.85 + 0.15 * Math.sin(t * 3.1 + k))));
    s.bigLight.intensity = BIG_LIGHT * bk;
    // the page wrench is the one in the hand from the reach on
    s.wrench.visible = t < T.p2 - 0.08;

    const sh = shotAt(T, sub.frameT);
    const kick = ctx.clock.audio.kickP(t) ?? 0;
    const impact = s.stamps.reduce((m, st) => Math.max(m, st.impact(t)), 0);
    let v: View;
    let ap = 0.11;
    if (sh.s === 'S1') {
      const a = region(page, cin, -7.6, -6.6, 13.6, 13.4, { tilt: 0.5, yaw: 0.06, fovL: 32, fovP: 52 });
      const b = region(page, cin, -8.2, -6.8, 11.6, 11.6, { tilt: 0.42, yaw: -0.04, fovL: 32, fovP: 52 });
      v = blend(a, b, t, sh.a, sh.b);
    } else if (sh.s === 'S2') {
      const c = cin.portrait ? S2_CAM.p : S2_CAM.l;
      const drift = minJerk(seg(t, sh.a, sh.b));
      v = { pos: page.point(c.pos[0] - 1.5 + 3 * drift, c.pos[1], c.pos[2]), target: page.point(c.tgt[0], c.tgt[1], c.tgt[2]), fov: c.fov };
    } else if (sh.s === 'S3') {
      const a = region(page, cin, -7.4, -6.4, 13.6, 12.4, { tilt: 0.4, fovL: 32, fovP: 52 });
      const b = region(page, cin, 7.2, -6.2, 13.6, 12.4, { tilt: 0.42, yaw: -0.05, fovL: 32, fovP: 52 });
      v = blend(a, b, t, T.before - 0.1, T.side + 0.1);
    } else {
      // the hard push into the right counter
      const f = page.framing('counterR', cin.portrait);
      const wide = region(page, cin, 7.25, 8.6, 12, 9, { tilt: 0.9, fovL: 32, fovP: 52, z: 1.2, low: 0.28 });
      const u = minJerk(seg(t, sh.a, T.counts));
      v = { pos: wide.pos.clone().lerp(f.pos, u), target: wide.target.clone().lerp(f.target, u), fov: wide.fov + (f.fov - wide.fov) * u };
      v.pos.lerp(v.target, 0.12 * seg(t, T.counts, sh.b));
      ap = 0.05;
    }
    v = handheld(v, t, 0.06 + 0.15 * impact + (sh.s === 'S4' ? 0.25 * Math.exp(-Math.max(0, t - T.counts) / 0.12) * (t > T.counts ? 1 : 0) : 0), kick * 0.6, 5);
    apply(cin, v, { aperture: ap });
    deskGrade(cin.grade, 1);
    // the vast glow cools the grade
    const cool = clamp01(bk);
    cin.grade.gain = [cin.grade.gain[0] - 0.08 * cool, cin.grade.gain[1], cin.grade.gain[2] + 0.1 * cool];
  },

  lyrics: (ctx) => ({ ...VOICES, place: 'low', scale: ctx.cin.portrait ? 1.3 : 1.15 }),
};
export default section;
