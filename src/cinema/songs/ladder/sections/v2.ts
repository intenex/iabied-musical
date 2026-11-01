import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { CLIMB } from '../look.ts';
import { V2, BOSS } from '../copy.ts';
import { Figure, type PoseName } from '../../../heroes/ld-figures.ts';
import { Night, levelShot } from '../../../heroes/ld-night.ts';
import { NeonSign, ldSurface, neonFrame, strike, unstrike } from '../../../heroes/ld-neon.ts';
import { EnamelPlate, NeonFlag, NixieRow, SignMount, CompanySign, spin, lampOn, signShopReady, FLAGS } from '../../../heroes/ld-signs.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg } from '../../../kit/anim.ts';
import { v2Times, type V2Times } from './c-time.ts';
import { buildRow, rungTimes, rungAt, offsetFrom, checkClimber, type RowTower } from './c-row.ts';
import { stencilText, arrowSign } from './c-signs.ts';

/**
 * V2 (builder C) · 112.83–124.80 · "World leaders climbing, 'national security' / 'If we don't, they will, can't
 * let them get ahead of me' / No scientist alive can name the fatal rung / Is it two-fifty-seven thousand AI chips?
 * Nobody can do that sum" (docs/storyboard-17.md › V2; book: Ch. 12, public decision-makers face the same
 * incentives, another rung may be vital for national security; nobody can do the calculation, "exactly 257,000
 * GPUs" is its made-up example; Ch. 13: nothing magic about 100,000, nobody knows 99,999 is okay).
 *
 *  W1  start–national   low along the row at the towers' feet: on "World" each company sign turns on its mount and
 *                       comes round as a stylized fictional flag, one tower after another; on "leaders" each climber
 *                       sign switches to a leader (a sash and a medal); on "climbing," they climb
 *  W2  national–No      frontal between the two flag towers (3 and 4): NATIONAL SECURITY strikes in stencilled neon
 *                       across the gap on "national"; THEY WILL! arrow signs strike pointing at each other (mirror
 *                       images) on "they" / "will,"; on "get" and "me" both leaders step up together
 *  W3  No–Is            on the set roof: the scientist (lab coat, round glasses) beside the FATAL RUNG CALCULATOR,
 *                       its Nixies dark between the enamel plates DANGER ABOVE … AI CHIPS?; he shrugs on "fatal"
 *  W4  Is–end           close on the calculator: the Nixies roll and show 257,000 on "two-fifty-seven" (a question:
 *                       the plates make it DANGER ABOVE 257,000 AI CHIPS?); they can't hold it: 100,000 on "Nobody",
 *                       99,999, 8 on "can", and the ? cathode in every tube on "do" (held through "that sum")
 *
 * Words: copy.ts › V2 (and BOSS.towers for the companies). Word times: c-time.ts (v2Times). EDIT.md › C.
 */

// ---------------------------------------------------------------- tweakables
/** the towers (A's row): the two flag towers of W2 and the others along the row */
const T_A = 3;
const T_B = 4;
const T_OTHERS = [2, 5];
/** each tower's flag (FLAGS index: designs with a strong emblem, chevron, ring, diamond, two rings): towers 2, 3, 4, 5 */
const FLAG_OF: Record<number, number> = { 2: 7, 3: 1, 4: 2, 5: 10 };
/** the rung every leader stands on at the start, and the two lockstep steps of W2 */
const FIRST_RUNG = 1;
/** the turn of the foot signs: duration (s), how far ahead of "World" tower 3's starts, and the stagger from tower to tower (s) */
const TURN = { dur: 0.5, lead: 0.1, stagger: 0.16 };
/** the climber → leader switch: the climber's tubes go out, the leader's strike this much later (s) */
const SWAP_GAP = 0.06;
/** W1 (round 3, 2026-10-25): the leader steps up a rung on "climbing," as a neon pose switch (one frame: the film's
 *  animated-sign language), so the lens must be all but still then. Through the old push-and-crane (≈40 px a frame at
 *  that instant) the switch read as the whole frame jumping a rung (review-a, 113.63). W1 is now ONE slow level push
 *  (min-jerk from `lead` s after "World" to `land` s before "national") on a frame that holds all three beats: the foot
 *  sign turning into the flag ("World"), the climber switching to a leader ("leaders") and his step onto the rung above
 *  ("climbing,"). The lens and its aim sit `aimK` of the way from the flag's centre up to his chest on that rung,
 *  `dist0` → `dist1` m in front of the sign, `side` m off the tower's centre (the aim `aimSide` of that); `p…` for 9:16,
 *  framed higher so his raised arm stays under the lyric */
const W1_CALM = { lead: 0.1, land: 0.05, aimK: 0.55, dist0: 10.6, dist1: 9.5, side: -1.0, aimSide: 0.7, fov: 44, paimK: 0.8, pdist0: 8.9, pdist1: 8.1, pside: 0.2, pfov: 64 };
/** W2's lyric width in 16:9 (fraction of the frame): narrow enough to sit between the two leaders' towers (9:16 puts
 *  it high in the black above the sign instead) */
const W2_LYRIC_W = { land: 0.4 };
/** W2 in 9:16 (sweep 7): from 36 m out the two flag towers stood tiny at the edges of a tall black frame. Now low on
 *  the set roof and nearer (`y`, `d` m in front of the towers' line, rising `rise` m and pushing `push` m as the
 *  leaders climb), a wide lens looking up: the two leaders' towers rise either side and lean in overhead, NATIONAL
 *  SECURITY and the THEY WILL! arrows between them, the wet roof's reflections below. `lid`: the cloud lid over the
 *  towers lit from below (ld-night `cloudLit`), both aspects */
const W2_P = { y: 1.5, d: 22.5, rise: 0.8, push: 1.0, aimY: 8.6, aimRise: 0.6, fov: 74, lid: 3.0 };
/** the shutter during that move (a shorter one keeps the plates from smearing) */
const W1_SHUTTER = 0.45;
/** the foot sign mount: spindle height (m), the flag's width (m) */
const MOUNT_H = 2.3;
const FLAG_W = 2.6;
/** NATIONAL SECURITY: the box it's fitted to, centred between the flag towers (m: centre y, width, height) */
const SECURITY = { y: 13.2, w: 9.5, h: 3.4 };
/** THEY WILL! arrows: size (m) and centre height; the gap between their tips (m) */
const ARROW = { w: 6.4, h: 1.9, y: 10.0, gap: 0.5 };
/** the calculator on the set roof: its centre (world x, z: in the dark gap between the flag towers' plates), the cabinet (m) and the Nixie row */
const CALC = { x: -1.4, z: 2.2, w: 3.6, h: 1.1, d: 0.7, nixieH: 0.44 };
/** 9:16 stacks it (title, DANGER ABOVE, the Nixies, AI CHIPS?): a narrower cabinet */
const CALC_STACK = { x: -1.4, z: 2.2, w: 1.75, h: 1.0, d: 0.7, nixieH: 0.44 };
/** the scientist beside it (m from the cabinet's right edge, and in front) */
const SCI = { side: 0.6, front: 0.3 };
/** the leaders' pennants: width (m) and the pole's foot over the right shoulder (figure frame, m) */
const PENNANT = { w: 0.95, at: new THREE.Vector3(0.36, 0.48, 0.06) };
/** the Nixies: after "Nobody" the digits it can't hold come this fast (s after the words) */
const TRY_99999 = 0.27;
/** the Nixie row's tubes (257,000 needs six: the comma is a cathode beside the 7) */
const NIXIES = 6;
/** the calculator title's light on the roof and the plates (NIGHT power) */
const TITLE_LIGHT = 0.7;
/** the title's height above the plates (m: clear of their work lamps) */
const TITLE_UP = 0.55;
/** lens */
const AP = { wide: 0.01, mid: 0.018, close: 0.02 };
const GRADE = { exposure: 1.0, bloom: 0.5, closeExposure: 0.85, closeBloom: 0.34 };

let T: V2Times;
let night: Night;
let row: RowTower[] = [];
let leaders: Figure[] = [];
let mounts: { m: SignMount; t0: number }[] = [];
let flags: NeonFlag[] = [];
let security: NeonSign;
let securityIds: number[][] = [];
let arrows: ReturnType<typeof arrowSign>[] = [];
let scientist: Figure;
let nixie: NixieRow;
let plateL: EnamelPlate;
let plateR: EnamelPlate;
let title: NeonSign;
let titleIds: number[] = [];
let calc: THREE.Group;
let L: typeof CALC;
let readY = 1.3;
let calcTop = 2.4;
let pennants: NeonFlag[] = [];

type ShotId = 'W1' | 'W2' | 'W3' | 'W4';
function shotAt(ft: number): ShotId {
  if (ft < T.national) return 'W1';
  if (ft < T.no) return 'W2';
  if (ft < T.is) return 'W3';
  return 'W4';
}

/** a leader's (time, rung) history: on rung FIRST_RUNG, a step on "climbing," and lockstep steps on "get" and "me" */
function leaderHist(k: number): [number, number][] {
  return [
    [-1e9, FIRST_RUNG],
    [T.climbing + k * 0.05, FIRST_RUNG + 1],
    [T.get, FIRST_RUNG + 2],
    [T.me, FIRST_RUNG + 3],
  ];
}
function leaderPose(ft: number, k: number): PoseName {
  const steps = [T.climbing + k * 0.05, T.get, T.me];
  let last = -1;
  for (let i = 0; i < steps.length; i++) if (ft >= steps[i]) last = i;
  if (last < 0) return 'stop';
  if (ft >= steps[last] + 0.5) return 'stop';
  return last % 2 === 0 ? 'climbL' : 'climbR';
}

/** what the Nixies show at ft */
function nixieShow(ft: number): { show: string; roll?: { t0: number; dur: number } } {
  const tries = V2.tries;
  if (ft < T.two57 - 0.35) return { show: '' };
  if (ft < T.nobody) return { show: tries[0], roll: { t0: T.two57 - 0.35, dur: 0.35 } };
  if (ft < T.nobody + TRY_99999) return { show: tries[1] };
  if (ft < T.can) return { show: tries[2] };
  if (ft < T.do) return { show: tries[3] };
  // the ? cathode lights in every tube: the answer is a question
  return { show: tries[4].repeat(NIXIES) };
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = v2Times(ctx);
    const { cin } = ctx;
    await signShopReady();
    night = await Night.create(cin, { layout: 'row', seed: 5 });
    ctx.group.add(night.group);
    const towers = [T_OTHERS[0], T_A, T_B, T_OTHERS[1]];
    // the climbers (company names on their chests) and, on "leaders", the same signs as leaders
    row = buildRow(cin, night, towers.map((i, k) => ({ i, role: 'climber' as const, name: BOSS.towers[i], seed: 70 + k * 3, poses: ['stop', 'climbL', 'climbR'] as PoseName[] })));
    leaders = row.map((r, k) => {
      const f = new Figure({ role: 'leader', ladder: r.ladder, seed: 90 + k * 3, poses: ['stop', 'climbL', 'climbR'] });
      ctx.group.add(f.group);
      return f;
    });
    for (const r of row) ctx.group.add(r.fig.group);
    // the foot signs: each company's sign on a rotating mount, its back a flag
    row.forEach((r, k) => {
      const m = new SignMount({ height: MOUNT_H, width: 4.2, env: cin.envMap });
      const front = new THREE.Group();
      const sign = new CompanySign({ name: BOSS.towers[r.i], sub: BOSS.towerSubs[r.i], seed: 70 + k * 3, shape: 'box', env: cin.envMap });
      sign.group.position.y = MOUNT_H / 2 - sign.height / 2;
      front.add(sign.group);
      const flag = new NeonFlag({ design: FLAG_OF[r.i] % FLAGS.length, width: FLAG_W, seed: 80 + k, env: cin.envMap });
      const back = new THREE.Group();
      flag.group.position.y = MOUNT_H / 2;
      back.add(flag.group);
      m.setFaces(front, back);
      r.tower.footFrame.add(m.group);
      r.sign = sign;
      flags.push(flag);
      // the turn cascades away from the camera (W1 looks along the row from tower 3's left: 3, then 4, then 5)
      mounts.push({ m, t0: T.world - TURN.lead + Math.max(0, r.i - T_A) * TURN.stagger });
    });
    // NATIONAL SECURITY across the gap between the flag towers, high in the dark
    const a = night.tower(T_A).base;
    const b = night.tower(T_B).base;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    security = new NeonSign({ minPx: 1.2 });
    const words = V2.security.split(' ');
    const S = stencilText(security, words, { id: 'ladder/v2/security', cx: 0, cy: 0, w: SECURITY.w, h: SECURITY.h, gas: 'white' });
    securityIds = S.ids;
    security.light(S.ids.flat(), { p0: { x: -SECURITY.w / 2, y: 0, z: 0.3 }, p1: { x: SECURITY.w / 2, y: 0, z: 0.3 }, power: 3 });
    security.build();
    security.group.position.set(mid.x, mid.y + SECURITY.y, mid.z + 0.4);
    ctx.group.add(security.group);
    // THEY WILL! ↔ THEY WILL!: tower A's points right at B, tower B's points left at A
    for (const dir of [1, -1] as const) {
      const s = arrowSign({ id: `ladder/v2/theywill-${dir > 0 ? 'a' : 'b'}`, text: V2.theyWill, w: ARROW.w, h: ARROW.h, dir, gas: 'white', seed: dir > 0 ? 3 : 4 });
      s.sign.group.position.set(mid.x - dir * (ARROW.w / 2 + ARROW.gap / 2), mid.y + ARROW.y, mid.z + 0.6);
      ctx.group.add(s.sign.group);
      arrows.push(s);
    }
    // THE FATAL RUNG CALCULATOR on the set roof: a steel cabinet with the Nixie row on it, the enamel plates that
    // make its reading a question (DANGER ABOVE [Nixies] AI CHIPS?), its neon title on a raceway; the scientist
    // beside it. 16:9 reads it left to right; 9:16 stacks it top to bottom (title, DANGER ABOVE, Nixies, AI CHIPS?)
    const stack = cin.portrait;
    L = stack ? CALC_STACK : CALC;
    calc = new THREE.Group();
    calc.position.set(L.x, 0, L.z);
    ctx.group.add(calc);
    const steel = ldSurface({ color: '#15171c', rough: 0.4, wet: 0.5, grit: 5 });
    const cab = new THREE.Mesh(new THREE.BoxGeometry(L.w, L.h, L.d), steel);
    cab.position.set(0, L.h / 2, 0);
    calc.add(cab);
    nixie = await NixieRow.create({ count: NIXIES, tubeHeight: L.nixieH, env: cin.envMap, seed: 4 });
    nixie.group.position.set(0, L.h, L.d * 0.15);
    calc.add(nixie.group);
    const [dangerHead, ...aboveRest] = V2.plateBefore.split(' ');
    const plateW = stack ? L.w * 0.86 : (L.w - nixie.width) / 2 - 0.1;
    const plateH = stack ? L.nixieH * 1.3 : L.nixieH * 1.25;
    plateL = await EnamelPlate.create({ id: 'ladder/v2/plate-before', style: 'danger', head: dangerHead, lines: [aboveRest.join(' ')], width: plateW, height: plateH, seed: 31, wear: 0.4, maxLines: 1, lamp: !stack, lampPower: 1.2 });
    // (stacked, the lower plate's lamp hangs under it, clear of the Nixies)
    plateR = await EnamelPlate.create({ id: 'ladder/v2/plate-after', style: 'notice', lines: [V2.plateAfter], width: plateW, height: plateH * (stack ? 0.85 : 1), seed: 33, wear: 0.4, maxLines: 1, lamp: true, lampPower: 1.2, lampSide: stack ? 'bottom' : undefined });
    let top: number;
    if (stack) {
      // DANGER ABOVE on a bracket over the Nixies; AI CHIPS? on the cabinet's face under them
      plateL.group.position.set(0, L.h + L.nixieH + 0.1 + plateH / 2, L.d * 0.15);
      plateR.group.position.set(0, L.h - 0.1 - (plateH * 0.85) / 2, L.d / 2 + 0.01);
      top = L.h + L.nixieH + 0.1 + plateH;
    } else {
      plateL.group.position.set(-(nixie.width / 2 + 0.05 + plateW / 2), L.h + L.nixieH * 0.6, L.d / 2 + 0.01);
      plateR.group.position.set(nixie.width / 2 + 0.05 + plateW / 2, L.h + L.nixieH * 0.6, L.d / 2 + 0.01);
      top = L.h + plateH;
    }
    calc.add(plateL.group, plateR.group);
    title = new NeonSign({ minPx: 1.2 });
    const titleY = top + TITLE_UP;
    const tf = neonFrame({ x: 0, y: titleY, z: L.d * 0.2 });
    const TT = title.text(V2.calcTitle, { id: 'ladder/v2/calc-title', frame: tf, box: { w: L.w * (stack ? 0.95 : 0.8), h: stack ? 0.62 : 0.34 }, gas: 'nixie', maxLines: stack ? 2 : 1, mount: 0.06 });
    titleIds = TT.tubes;
    title.raceway({ frame: neonFrame({ x: 0, y: titleY - (stack ? 0.31 : TT.cap * 0.4), z: L.d * 0.2 - 0.06 }), w: L.w * (stack ? 0.9 : 0.84), h: 0.08, depth: 0.08 });
    title.light(titleIds, { p0: { x: -L.w * 0.4, y: titleY, z: 0.5 }, p1: { x: L.w * 0.4, y: titleY, z: 0.5 }, power: TITLE_LIGHT });
    title.build();
    calc.add(title.group);
    // two posts hold the title's raceway (and, stacked, the DANGER plate's bracket)
    for (const x of [-L.w * 0.38, L.w * 0.38]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, titleY - L.h, 0.05), steel);
      post.position.set(x, L.h + (titleY - L.h) / 2, L.d * 0.2 - 0.12);
      calc.add(post);
    }
    readY = stack ? L.h + L.nixieH * 0.5 : L.h + L.nixieH * 0.6;
    calcTop = titleY + (stack ? 0.31 : 0.2);
    // pennants: each leader carries his nation's flag on a short pole over his shoulder
    pennants = row.map((r, k) => {
      const f = new NeonFlag({ design: FLAG_OF[r.i] % FLAGS.length, width: PENNANT.w, seed: 120 + k, light: 0.35, env: cin.envMap });
      ctx.group.add(f.group);
      return f;
    });
    scientist = new Figure({ role: 'scientist', seed: 101, poses: ['stand', 'shrug', 'pointL'] });
    ctx.group.add(scientist.group);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const shot = shotAt(ft);
    const portrait = cin.portrait;

    // ---- the towers: the climbers, then the leaders (the same signs, re-lettered), their rungs and plates
    row.forEach((r, k) => {
      const hist = leaderHist(k);
      const rung = rungAt(hist, ft);
      const pose = leaderPose(ft, k);
      const swapAt = T.leaders + k * 0.04;
      r.fig.update(cin, t, { ft, pose, ladder: r.ladder, rung, level: unstrike(ft, swapAt, 5 + k) });
      r.fig.group.visible = ft < swapAt + 0.25;
      leaders[k].update(cin, t, { ft, pose, ladder: r.ladder, rung, level: strike(ft, swapAt + SWAP_GAP, 9 + k) });
      checkClimber(`v2/${r.i}`, t, ft < swapAt ? r.fig : leaders[k], r.ladder, rung);
      leaders[k].group.visible = ft >= swapAt;
      // the pennant on its pole over his right shoulder, struck with him
      const pf = pennants[k];
      pf.group.visible = leaders[k].group.visible;
      pf.group.position.copy(offsetFrom(leaders[k], 'shoulderR', { x: PENNANT.at.x + PENNANT.w / 2, y: PENNANT.at.y, z: PENNANT.at.z }));
      pf.group.quaternion.copy(leaders[k].group.quaternion);
      pf.update(t, { level: strike(ft, swapAt + SWAP_GAP + 0.1, 13 + k), cin });
      const rt = rungTimes(hist, 14, 2);
      const pt = rungTimes(hist);
      r.ladder.update(cin, t, { frameT: ft, rungs: rt, payout: pt.map((x) => x + 0.12), top: pt.map((x) => x + 0.2) });
      mounts[k].m.update(t, [spin(mounts[k].t0, TURN.dur, 0.5, 0.12)]);
      r.sign?.update(t, { on: -1e9, level: 1, cin });
      flags[k].update(t, { level: 1, cin });
    });

    // ---- NATIONAL SECURITY (W2): strikes word by word on "national" and "security"
    security.group.visible = shot === 'W2';
    security.set(securityIds[0], strike(ft, T.national, 21));
    security.set(securityIds[1] ?? [], strike(ft, T.security, 23));
    security.update(cin);
    // ---- THEY WILL! ↔ THEY WILL!
    arrows.forEach((s, k) => {
      s.sign.group.visible = shot === 'W2';
      const t0 = k === 0 ? T.they : T.will;
      const lv = strike(ft, t0, 31 + k);
      s.sign.set(s.ring, lv);
      s.sign.set(s.words, lv);
      s.sign.update(cin);
    });

    // ---- the calculator and the scientist (W3, W4)
    const onRoof = shot === 'W3' || shot === 'W4';
    calc.visible = onRoof;
    const ns = nixieShow(ft);
    nixie.update(ft, { show: ns.show, roll: ns.roll, level: ft >= T.two57 - 0.35 ? 1 : 0 });
    plateL.update(t, { lamp: lampOn(ft, T.no + 0.15), level: 1 });
    plateR.update(t, { lamp: lampOn(ft, T.no + 0.22), level: 1 });
    title.set(titleIds, strike(ft, T.no, 41));
    title.update(cin);
    const sciPose: PoseName = ft >= T.nobody ? 'shrug' : ft >= T.two57 ? 'pointL' : ft >= T.fatal ? 'shrug' : 'stand';
    scientist.group.visible = onRoof;
    scientist.update(cin, t, { ft, pose: sciPose, at: { pos: new THREE.Vector3(L.x + L.w / 2 + SCI.side, 0, L.z + SCI.front) }, strikeAt: T.no - 0.1 });

    // ---- the camera
    const A = row[1].ladder.rungFrame(0).pos;
    const B = row[2].ladder.rungFrame(0).pos;
    const mid = A.clone().add(B).multiplyScalar(0.5);
    let pos!: THREE.Vector3;
    let tgt!: THREE.Vector3;
    let fov = 45;
    let ap = AP.mid;
    let close = false;
    let lid = 1;
    switch (shot) {
      case 'W1': {
        // on tower 3, level: the foot sign turning into the flag on "World", the climber sign above it becoming a leader
        // on "leaders", and his step up a rung on "climbing,", all inside one slow push (see W1_CALM)
        const n = row[1].tower.footFrame.getWorldPosition(new THREE.Vector3());
        const signY = n.y + MOUNT_H / 2;
        const chest = row[1].ladder.rungFrame(FIRST_RUNG + 1).pos.y + 1.2;
        const u = minJerk(seg(t, T.world + W1_CALM.lead, T.national - W1_CALM.land));
        const C = W1_CALM;
        const y = signY + (chest - signY) * (portrait ? C.paimK : C.aimK);
        const side = portrait ? C.pside : C.side;
        const dist = portrait ? C.pdist0 + (C.pdist1 - C.pdist0) * u : C.dist0 + (C.dist1 - C.dist0) * u;
        pos = new THREE.Vector3(n.x + side, y, n.z + dist);
        tgt = new THREE.Vector3(n.x + side * C.aimSide, y + 0.02, n.z);
        fov = portrait ? C.pfov : C.fov;
        ap = 0.022;
        break;
      }
      case 'W2': {
        // frontal between the flag towers, easing up as the leaders climb in lockstep
        const u = minJerk(seg(t, T.national, T.no));
        if (portrait) {
          pos = new THREE.Vector3(mid.x, W2_P.y + u * W2_P.rise, mid.z + W2_P.d - u * W2_P.push);
          tgt = new THREE.Vector3(mid.x, W2_P.aimY + u * W2_P.aimRise, mid.z);
          fov = W2_P.fov;
        } else {
          pos = new THREE.Vector3(mid.x, 6.4 + u * 1.8, mid.z + 21 - u);
          tgt = new THREE.Vector3(mid.x, 9.8 + u * 0.8, mid.z);
          fov = 50;
        }
        lid = W2_P.lid;
        ap = AP.wide;
        break;
      }
      case 'W3': {
        // the scientist and the calculator, the flag towers rising behind into the cloud (soft: the calculator holds focus)
        const u = minJerk(seg(t, T.no, T.is));
        const cx = L.x + (L.w / 2 + SCI.side) / 2;
        pos = new THREE.Vector3(cx + (portrait ? 0.1 : 0.4) - u * 0.25, 1.55, L.z + (portrait ? 6.0 : 6.6) - u * 0.4);
        tgt = new THREE.Vector3(cx, 1.62, L.z);
        fov = portrait ? 62 : 46;
        ap = 0.03;
        break;
      }
      case 'W4': {
        // close on the reading: 16:9 the whole line left to right with the scientist's head and shoulders at the
        // right; 9:16 the stack large and central, the lyric under it
        const u = minJerk(seg(t, T.is, T.end));
        if (portrait) {
          const cy = (calcTop - 1.0) / 2;
          pos = new THREE.Vector3(L.x + 0.08 - u * 0.05, cy - 0.02, L.z + 4.6 - u * 0.25);
          tgt = new THREE.Vector3(L.x, cy, L.z);
          fov = 50;
        } else {
          pos = new THREE.Vector3(L.x + 0.45 - u * 0.1, readY - 0.05, L.z + 4.2 - u * 0.25);
          tgt = new THREE.Vector3(L.x + 0.5, readY + 0.18, L.z);
          fov = 42;
        }
        ap = 0.032;
        close = true;
        break;
      }
    }
    levelShot(cin, pos, tgt, { fov, focus: pos.distanceTo(tgt), aperture: ap });
    night.update(cin, t, { frameT: ft, cloudBase: A.y + 14, cloudLit: lid });
    cin.grade.exposure = close ? GRADE.closeExposure : GRADE.exposure;
    cin.grade.bloom = close ? GRADE.closeBloom : GRADE.bloom;
    cin.grade.bloomRadius = 0.8;
    cin.grade.halation = 0.3;
  },

  shutter: (ctx, t) => (T && t >= T.world + W1_CALM.lead && t < T.national - W1_CALM.land ? W1_SHUTTER : 0.5),

  // the rap high in the black over the towers and the roof; low under the arrows in W2
  lyrics: (ctx, t) => {
    // after the cut to the loop, V4's last words leave from the top, where the loop's line hangs,
    // so they rise out of its way instead of hanging over the loop's first shot (the 124.8 seam)
    if (T && t >= T.end) return { ...CLIMB, place: 'high' };
    const s = T ? shotAt(t) : 'W1';
    // (low and narrow, between the two leaders' towers: wider, it covered them stepping up on "get" and "me"; high, it
    //  sits on NATIONAL SECURITY as the camera cranes)
    // (9:16: high in the black over NATIONAL SECURITY, full width: between the towers it wrapped to four rows)
    if (s === 'W2') return ctx.cin.portrait ? { ...CLIMB, place: 'high' } : { ...CLIMB, place: 'low', width: W2_LYRIC_W.land };
    if (s === 'W4') return { ...CLIMB, place: 'low', width: 0.66 };
    // (16:9: to the left of the tower, clear of the leader's head)
    if (s === 'W1') return ctx.cin.portrait ? { ...CLIMB, place: 'high' } : { ...CLIMB, place: 'high', x: 0.25, width: 0.4 };
    return { ...CLIMB, place: 'high' };
  },
};
export default section;
