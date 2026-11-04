import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { CLIMB } from '../look.ts';
import { BOSS } from '../copy.ts';
import { Bubble, Badge, standOn, type PoseName } from '../../../heroes/ld-figures.ts';
import { Night, levelShot } from '../../../heroes/ld-night.ts';
import { EnamelPlate, lampOn, signShopReady } from '../../../heroes/ld-signs.ts';
import { sputter, strike, NeonSign, neonFrame } from '../../../heroes/ld-neon.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg } from '../../../kit/anim.ts';
import { bossTimes, type BossTimes } from './c-time.ts';
import { buildRow, rungTimes, rungAt, offsetFrom, checkClimber, type RowTower } from './c-row.ts';

/**
 * BOSS (builder C) · 68.66–87.89 · "Boss says, 'If I stop, somebody else climbs higher / Better me up top than a
 * worse one, a liar / I'm eighty percent sure I can tame the blast / So it's my duty to get there first, fast' /
 * Flip his eighty: one in five, we're all through / And real AI bosses say that number out loud. It's true."
 * (docs/storyboard-17.md › BOSS; book: Ch. 12, the ladder, the 80% executive, the one-in-five executives (n. 17)
 * and the footnote's "least bad project"). Every boss on every tower is a neon figure sign in a tie and lapels.
 *
 *  S1a  start–somebody   THE BOSS (AI CORP.) on rung 1 of his tower, climbing; he halts on "stop," (medium, level)
 *  S1b  somebody–Better  wide on three towers: his rivals on both sides climb past him to rung 3 ("climbs higher")
 *                        while he looks left, then right
 *  S2   Better–I'm       THE BOSS and his bubble big, the right rival on the next tower, the others beyond: BETTER ME
 *                        THAN HIM lights over every boss at once (each bubble turned to the camera); on "worse" THE BOSS's
 *                        arrow strikes and lands on the rival (who re-strikes), the rival's lands on him; on "liar" a
 *                        red LIAR? tag beside each: each is the other's "worse one, a liar" (everyone thinks it)
 *  S3   I'm–So           close on THE BOSS: his round badge strikes gold on "eighty": 80% SURE I CAN TAME IT
 *  S4   So–Flip          double-time: he scrambles rung 1 → 4 ("duty", "get", "first"), his PAYOUT plates striking
 *                        under him; on "fast" he's above both rivals (he got there first); the camera cranes with him
 *  S5   Flip–And         close on the badge: it spins on its mount on "Flip" and comes round red; fully lit on "five,":
 *                        1 IN 5: IT KILLS EVERYONE
 *  S6   And–end          low on the roof, looking up the row: red "1 IN 5" speech bubbles light over the other bosses
 *                        on "bosses"; the enamel caption SAID OUT LOUD BY REAL AI COMPANY BOSSES clicks on in front
 *
 * Words: copy.ts › BOSS. Word times: c-time.ts (bossTimes). Shots, constants and recipes: EDIT.md › C.
 */

// ---------------------------------------------------------------- tweakables
/** the skyline behind the boss's row (ld-night `skyline`, as the intro's): the far blocks in the lit lid were flat grey
 *  boxes (S1's wide most of all); with it they fade up into the lid, windows lit in irregular rows, tanks and masts on
 *  their roofs, slow red obstruction lights (sweep 7). Every shot, so the city never changes across a cut */
const SKYLINE = 1;
/** the row's towers: THE BOSS's, the rivals beside him, and the far ones (A's row: x = −56 + 16·i) */
const T_BOSS = 3;
const T_LEFT = 2;
const T_RIGHT = 4;
const T_FAR = [5, 6];
/** the rungs everyone starts on (THE BOSS climbs to RUNG_TOP by "fast"; rivals to RIVAL_TOP by "higher") */
const BOSS_FIRST = 1;
const RIVAL_FIRST = 1;
const RIVAL_TOP = 3;
const FAR_RUNGS = [2, 3];
/** the half-beat of the double-time scramble (s) */
const HALF_BEAT = 0.39;
/** every climber in this section rises to each new rung over CLIMB_GLIDE s, landing on its word ("duty", "get",
 *  "first"; the rivals' "somebody"/"climbs", "else"/"higher"), his poses still flicking on the half beats. Round 3
 *  (review-c 79.27, "get"): the figure jumped a whole rung in one frame, its badge and glass with it (a 104 px shift
 *  in 9:16). 0 = the old one-frame step */
const CLIMB_GLIDE = 0.3;
/** THE BOSS's pose switches in the scramble (on "duty", "get", "first", each half beat after, and "fast") cross over
 *  POSE_EASE s (min-jerk, a third of it before the word): the frame he leaves fades as the next strikes, two quick
 *  in-between frames at 30 fps instead of a one-frame snap. Round 3 (cam-b: "the poses still flick on the half
 *  beats"). 0 = the old snap */
const POSE_EASE = 0.1;
/** the badge: radius (m), how far in front of the chest it hangs (m) and how far below the chest slot, its spin on "Flip" (s) */
const BADGE_R = 0.42;
// (sweep 7: BADGE_OUT was 0.34, less than the radius, so as it spun on "Flip" its back edge swept 8 cm through his tie
//  and collar; now it clears his chest by BADGE_CLEAR all the way round)
const BADGE_CLEAR = 0.08;
const BADGE_OUT = BADGE_R + BADGE_CLEAR;
const BADGE_DROP = 0.24;
const FLIP_DUR = 0.45;
/** the back starts sputtering this long after "Flip" (as it comes round), fully lit on "five," */
const BACK_SPUTTER = 0.22;
/** the back's strike starts this long before "five," so it is full on the word */
const BACK_LEAD = 0.32;
/** the thought bubbles: size (m) and their centre above the boss's head (figure frame, m) */
const BUBBLE = { w: 3.0, h: 1.5, up: 1.25, out: 1.25 };
/** S2's two near bubbles (THE BOSS's and the right rival's) point their arrows at each other; arrow length (m) */
const ARROW_LEN = 1.7;
/** THE BOSS's own arrow reaches further across the gap toward the rival (m) */
const ARROW_NEAR = 12;
/** how far short of the rival's head THE BOSS's arrow stops (m, in the bubble's plane) */
const ARROW_SHORT = 0.9;
/** the LIAR? tags on "liar": size (m) and their offset from each one's head (figure frame: x toward the other, y, z) */
const LIAR = { w: 1.15, h: 0.5, off: new THREE.Vector3(1.05, 0.15, 0.6) };
/** the speech bubbles (S6) */
const SPEECH = { w: 2.3, h: 1.05, up: 1.0, out: 1.25 };
/** the caption plate (S6): size (m), bolted to the front of the right rival's cage under his feet (ladder-local x, y, z) */
const CAPTION = { w: 2.7, h: 0.95, at: new THREE.Vector3(0, 2.15, 1.12) };
/** rungs lit above a climber's feet (his fists reach rung i + 2 on B's 1 m pitch) */
const REACH = 2;
/** the grade: wide and medium shots, and the close-ups on the badge */
const GRADE = { exposure: 1.0, bloom: 0.5, closeExposure: 0.78, closeBloom: 0.26 };
/** S1's pull back (the calm pass): 16:9 starts `lead` s before "stop," (on "Boss") and lands `land` s before
 *  "Better", one 3 s pull (sweep 7: from 0.5 s before "stop," it peaked at 31 px a frame). 9:16 can't pull back to
 *  three towers, so it holds tight on him through "stop," and CUTS on "somebody" to `pswing` m out to his left, aimed
 *  `paim` m down the row (him near in the frame's left third, the right rival beyond), and eases back `pdrift` m
 *  along its line to "Better" (sweep 7: one 2.4 s swing out there peaked at 55 px a frame, over the calm line) */
const S1_PULL = { lead: 1.1, land: 0.05, pswing: 6.5, paim: 8, pdrift: 0.9 };
/** S1's 16:9 end wide (sweep 7: from 27 m out at chest height the three towers were small lights in a flat frontal
 *  row): the pull lands low, `y` m over the roof and `dist` m out on a wider `fov`, looking up at `look` m over his
 *  chest, so the wet roof mirrors the three signs below and the towers rise into the lit lid */
const S1_WIDE = { y: 1.4, dist: 23, fov: 50, look: 3.2 };
/** the cloud lid over the boss's row, lit from below by the city (ld-night `cloudLit`, as v1 F1, hook 2's tops and the
 *  bridge): the towers' lattices read black against a low glowing ceiling and S1's wide of three towers is no longer
 *  small lights under black (sweep 7); one value for the whole section, so the sky never changes across its cuts */
const LID = 1.8;
/** the camera's aim keys on the boss's ladder plus this (m): where his chest sits on average between poses */
const CAM_X_OFF = 0;
/** S6: the right rival's chest above his rung (m), for the camera's aim (his figure's chest moves with his poses) */
const RIVAL_CHEST_Y = 1.25;
/** S5's lyric in 16:9: its anchor (fraction of the frame's height; 'low' is 0.86) and width (fraction; default 0.72) */
const S5_LYRIC = { place: 0.9, width: 0.82 };
/** S3's lyric in 16:9 (the badge's close, "I'm eighty percent sure…"): its anchor. Sweep 7 (mv7-17p): at 'low' (0.86)
 *  the plate's top cut across the badge's outer ring at 76-77 s, the hero hidden by its own line; at 0.9 the ring
 *  still touched it at the push's end (77.5); 0.92 keeps the ring clear and the plate ~54 px off the frame's foot */
const S3_LYRIC = { place: 0.92 };
/** S3 -> S4's hand-off ("...tame the blast" -> "So it's my duty...", 77.4-77.9), both aspects. Sweep 7 (mv7-17q): the
 *  next line arrived 0.4 s early as more rows (16:9 two, 9:16 four) and the taller plate covered the bottom of the
 *  badge's ring in S3's last 0.4 s; now S3's look sets the kit's `clearFirst`, so the newer line swaps in place on the
 *  plate (16:9 one row, 9:16 two), and S2's line is gone at S3's cut instead of fading over the badge. S4 keeps
 *  `clearFirst` for `hold` s after its cut, past the older line's usual window and the plate's settle (~0.5 s), so that
 *  line can't come back over the crane; S4's own hand-off to S5 ("Flip...") is the usual one */
const S3_SWAP = { hold: 0.7 };
/** S5's 16:9 framing: the push in (m) and the aim's height over the badge's centre (m). Sweep 7: at 0.2 / +0.06 the
 *  push grew the badge until the two-row read-ahead's plate touched EVERYONE's bottom at 84.2; now the badge sits
 *  higher and nearer its own size, EVERYONE well clear of the plate; in 9:16 (`paimY`, was +0.06) the badge rises
 *  above the four-row read-ahead */
const S5_FRAME = { push: 0.1, aimY: -0.03, paimY: -0.1 };
/** lens: aperture per shot */
const AP = { close: 0.014, mid: 0.022, wide: 0.01 };

let T: BossTimes;
let night: Night;
let row: RowTower[] = [];
let boss: RowTower;
let thoughts: Bubble[] = [];
let speeches: Bubble[] = [];
let badge: Badge;
let caption: EnamelPlate;
let liars: { sign: NeonSign; ids: number[] }[] = [];

/** THE BOSS's (time, rung) history and his pose at ft */
function bossHist(): [number, number][] {
  return [
    [-1e9, BOSS_FIRST - 1],
    [T.says, BOSS_FIRST],
    [T.duty, BOSS_FIRST + 1],
    [T.get, BOSS_FIRST + 2],
    [T.first, BOSS_FIRST + 3],
  ];
}
/** a history's rung at t, gliding (min-jerk, CLIMB_GLIDE s) into each new rung so it lands on the step's time */
function rungGlide(hist: [number, number][], t: number): number {
  let r = hist.length ? hist[0][1] : 0;
  for (let i = 1; i < hist.length; i++) r += (hist[i][1] - hist[i - 1][1]) * (CLIMB_GLIDE > 0 ? minJerk(seg(t, hist[i][0] - CLIMB_GLIDE, hist[i][0])) : t >= hist[i][0] ? 1 : 0);
  return r;
}
/** the scramble's eased switch at ft: the pose being left, the one striking and how far it has struck (POSE_EASE) */
function bossFade(ft: number): { from: PoseName; to: PoseName; k: number } | undefined {
  if (POSE_EASE <= 0) return undefined;
  const sw = [T.duty, T.get, T.first].flatMap((s) => [s, s + HALF_BEAT]).concat(T.fast);
  for (const s of sw) {
    const a = s - POSE_EASE / 3;
    if (ft >= a && ft < a + POSE_EASE) return { from: bossPose(s - 1e-4), to: bossPose(s + 1e-4), k: minJerk(seg(ft, a, a + POSE_EASE)) };
  }
  return undefined;
}
function bossPose(ft: number): PoseName {
  if (ft < T.says) return 'climbL';
  if (ft < T.stop) return 'climbR';
  if (ft < T.somebody) return 'stop';
  if (ft < T.else) return 'lookL';
  if (ft < T.better) return 'lookR';
  if (ft < T.duty) return 'stop';
  if (ft < T.fast) {
    // double time: a pose every half beat, a rung every other
    const steps = [T.duty, T.get, T.first];
    let k = 0;
    for (let i = 0; i < steps.length; i++) if (ft >= steps[i]) k = i;
    const half = ft >= steps[k] + HALF_BEAT ? 1 : 0;
    return half ? 'climbR' : 'climbL';
  }
  if (ft >= T.loud && ft < T.true) return 'lookR';
  return 'stop';
}
/** a rival's history: climbs from RIVAL_FIRST to RIVAL_TOP on its word times */
function rivalHist(side: 'L' | 'R'): [number, number][] {
  const steps = side === 'L' ? [T.somebody, T.climbs] : [T.else, T.higher];
  return [[-1e9, RIVAL_FIRST], ...steps.map((t, k) => [t, RIVAL_FIRST + k + 1] as [number, number])];
}
function rivalPose(ft: number, side: 'L' | 'R'): PoseName {
  const steps = side === 'L' ? [T.somebody, T.climbs] : [T.else, T.higher];
  if (ft < steps[0]) return 'stop';
  const k = ft >= steps[1] ? 1 : 0;
  if (ft >= steps[1] + 0.55) return ft >= T.bosses && ft < T.true ? (side === 'L' ? 'lookR' : 'lookL') : 'stop';
  return (k === 0) === (side === 'L') ? 'climbL' : 'climbR';
}

/** S2's camera (both aspects), shared by the shot and the bubbles' yaw (they turn to face it, like signs angled to the street) */
function s2Cam(bx: number, face: number, bubbleY: number, portrait: boolean, u: number) {
  return portrait
    ? { pos: new THREE.Vector3(bx - 6.4 + u * 0.4, bubbleY - 1.0, face + 7.2), tgt: new THREE.Vector3(bx + 10.5, bubbleY - 0.4, face - 4), fov: 76 }
    : { pos: new THREE.Vector3(bx - 2.3 + u * 0.4, bubbleY - 1.1, face + 8.4), tgt: new THREE.Vector3(bx + 7.0, bubbleY - 0.5, face - 3), fov: 46 };
}
/** a yaw (about world y) that turns a sign at p to face the point c */
const yawTo = (p: THREE.Vector3, c: THREE.Vector3) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(c.x - p.x, c.z - p.z));

type ShotId = 'S1a' | 'S1b' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6';
function shotAt(ft: number): ShotId {
  if (ft < T.somebody) return 'S1a';
  if (ft < T.better) return 'S1b';
  if (ft < T.im) return 'S2';
  if (ft < T.so) return 'S3';
  if (ft < T.flip) return 'S4';
  if (ft < T.and) return 'S5';
  return 'S6';
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = bossTimes(ctx);
    await signShopReady();
    night = await Night.create(ctx.cin, { layout: 'row', seed: 3 });
    ctx.group.add(night.group);
    const spec = (i: number, seed: number, light = 1) => ({ i, role: 'boss' as const, name: BOSS.towers[i], sign: BOSS.towers[i], signSub: BOSS.towerSubs[i], seed, light });
    row = buildRow(ctx.cin, night, [spec(T_LEFT, 21), spec(T_BOSS, 23), spec(T_RIGHT, 25), ...T_FAR.map((i, k) => spec(i, 27 + k * 2, 0.6))]);
    boss = row[1];
    for (const r of row) ctx.group.add(r.fig.group);
    // S2: a thought bubble over every boss at once. THE BOSS's and the right rival's point their arrows at each
    // other (each is the other's "worse one"); the far ones point at a neighbour along the row
    const H = boss.fig.H;
    const bubbleAt = (r: RowTower, rung: number) => {
      const f = standOn(r.ladder, rung);
      return f.pos.clone().add(new THREE.Vector3(0, H + BUBBLE.up + BUBBLE.h / 2, BUBBLE.out).applyQuaternion(f.quat));
    };
    const headAt = (r: RowTower, rung: number) => standOn(r.ladder, rung).pos.add(new THREE.Vector3(0, H * 0.93, 0));
    const face0 = boss.ladder.rungFrame(0).pos.z;
    const bossBubble = bubbleAt(boss, BOSS_FIRST);
    const camMid = s2Cam(bossBubble.x, face0, bossBubble.y, ctx.cin.portrait, 0.5).pos;
    // an arrow drawn in a bubble's plane whose tip lands, as the S2 camera sees it, on `to` (shortened a little;
    // never longer than `max`)
    const arrowTo = (from: THREE.Vector3, to: THREE.Vector3, max: number): [number, number] => {
      const q = yawTo(from, camMid);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
      const nrm = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      const ray = to.clone().sub(camMid);
      const k = from.clone().sub(camMid).dot(nrm) / ray.dot(nrm);
      const hit = camMid.clone().addScaledVector(ray, k);
      const d = hit.sub(from);
      const v = new THREE.Vector2(d.dot(right), d.y);
      const L = Math.min(max, Math.max(0.5, v.length() - BUBBLE.w / 2 - ARROW_SHORT));
      v.normalize().multiplyScalar(L);
      return [v.x, v.y];
    };
    thoughts = row.map((r, k) => {
      const dir = r.i <= T_BOSS ? 1 : -1;
      let arrow: [number, number] = [1.5 * dir, -0.25];
      if (r === boss) arrow = arrowTo(bossBubble, headAt(row[2], RIVAL_TOP), ARROW_NEAR);
      if (r === row[2]) arrow = arrowTo(bubbleAt(row[2], RIVAL_TOP), headAt(boss, BOSS_FIRST), ARROW_LEN);
      const b = new Bubble({ kind: 'thought', text: BOSS.bubble, id: `ladder/boss/bubble-${k}`, w: BUBBLE.w, h: BUBBLE.h, tail: [-0.35 * dir, -BUBBLE.h * 0.95], arrow, seed: 40 + k });
      ctx.group.add(b.group);
      return b;
    });
    // the LIAR? tags (red: the unknown; his suspicion), beside the rival and beside THE BOSS
    liars = [0, 1].map((k) => {
      const sign = new NeonSign({ minPx: 1.2 });
      const fr = neonFrame({ x: 0, y: 0, z: -0.04 });
      const hw = LIAR.w / 2;
      const hh = LIAR.h / 2;
      const r = 0.08;
      const pts: [number, number][] = [];
      for (const [cx, cy, a0] of [[hw - r, hh - r, 0], [-hw + r, hh - r, 90], [-hw + r, -hh + r, 180], [hw - r, -hh + r, 270]] as const)
        for (let a = 0; a <= 90; a += 15) pts.push([cx + r * Math.cos(((a0 + a) * Math.PI) / 180), cy + r * Math.sin(((a0 + a) * Math.PI) / 180)]);
      const ids = [sign.tube2(fr, pts, { gas: 'danger', closed: true, mount: 0.04, radius: 0.008, seed: 50 + k })];
      const T2 = sign.text(BOSS.liar, { id: `ladder/boss/liar-${k}`, frame: fr, box: { w: LIAR.w * 0.86, h: LIAR.h * 0.78 }, gas: 'danger', mount: 0.04, maxLines: 1, padding: 0.02, seed: 60 + k });
      ids.push(...T2.tubes);
      sign.light(ids, { p0: { x: -hw * 0.6, y: 0, z: 0.1 }, p1: { x: hw * 0.6, y: 0, z: 0.1 }, power: 0.9 });
      sign.build();
      ctx.group.add(sign.group);
      return { sign, ids };
    });
    // S6: the attributed "1 IN 5" over the other bosses (red: danger)
    speeches = [row[0], row[2], row[3]].map((r, k) => {
      const b = new Bubble({ kind: 'speech', text: BOSS.quote, id: `ladder/boss/quote-${k}`, w: SPEECH.w, h: SPEECH.h, tail: [0.15, -SPEECH.h * 0.95], gas: 'danger', seed: 60 + k });
      ctx.group.add(b.group);
      return b;
    });
    badge = new Badge({ front: BOSS.badgeFront, back: BOSS.badgeBack, id: 'ladder/boss/badge', radius: BADGE_R, env: ctx.cin.envMap });
    ctx.group.add(badge.group);
    caption = await EnamelPlate.create({ id: 'ladder/boss/caption', style: 'caption', lines: [BOSS.caption], width: CAPTION.w, height: CAPTION.h, maxLines: 2, seed: 17, wear: 0.45 });
    caption.group.position.copy(row[2].ladder.local(CAPTION.at.x, CAPTION.at.y, CAPTION.at.z));
    ctx.group.add(caption.group);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const shot = shotAt(ft);

    // ---- the towers: figures, rungs, plates, company signs
    const hists: [number, number][][] = [rivalHist('L'), bossHist(), rivalHist('R'), ...FAR_RUNGS.map((r) => [[-1e9, r]] as [number, number][])];
    row.forEach((r, k) => {
      const hist = hists[k];
      const rung = rungAt(hist, ft);
      // THE BOSS's scramble switches ease (POSE_EASE): the pose striking, and the one he leaves fading
      const fade = k === 1 && shot === 'S4' ? bossFade(ft) : undefined;
      const pose: PoseName = fade ? fade.to : k === 1 ? bossPose(ft) : k === 0 ? rivalPose(ft, 'L') : k === 2 ? rivalPose(ft, 'R') : 'stop';
      // in the scramble (S4) his other climbing frame stays on the ladder as unlit glass, like a real animated sign's
      const scramble = k === 1 && shot === 'S4';
      // the right rival re-strikes as THE BOSS's arrow lands on him ("worse")
      const accused = k === 2 && shot === 'S2' && ft >= T.worse ? strike(ft, T.worse + 0.05, 91) : 1;
      // the figure rises into each rung (CLIMB_GLIDE) instead of jumping a rung in one frame; the poses stay on ft
      r.fig.update(cin, t, { ft, pose, ladder: r.ladder, rung: rungGlide(hist, t), glass: scramble ? 1 : 0, glassPoses: ['climbL', 'climbR'], level: accused, fade });
      checkClimber(`boss/${r.i}`, t, r.fig, r.ladder, rung);
      const rt = rungTimes(hist, 14, REACH);
      const pt = rungTimes(hist);
      r.ladder.update(cin, t, { frameT: ft, rungs: rt, payout: pt.map((x) => x + 0.12), top: pt.map((x) => x + 0.2) });
      r.sign?.update(t, { on: -1e9, level: 1, cin });
    });

    // ---- S2: the thought bubbles over every boss at once (turned to face the camera); their arrows on "worse";
    //      on "liar" a LIAR? tag beside the rival THE BOSS points at, and beside THE BOSS (the rival's)
    const face = boss.ladder.rungFrame(0).pos.z;
    const s2 = shot === 'S2';
    const bubbleY0 = offsetFrom(boss.fig, 'headTop', { x: 0, y: BUBBLE.up + BUBBLE.h / 2, z: BUBBLE.out });
    const camS2 = s2Cam(boss.fig.group.position.x, face, bubbleY0.y, cin.portrait, 0.5).pos;
    row.forEach((r, k) => {
      const p = offsetFrom(r.fig, 'headTop', { x: 0, y: BUBBLE.up + BUBBLE.h / 2, z: BUBBLE.out });
      thoughts[k].update(cin, ft, {
        pos: p,
        quat: yawTo(p, camS2),
        level: s2 && ft >= T.better - 0.05 ? 1 : 0,
        strikeAt: T.better + k * 0.03,
        arrowStrike: T.worse,
      });
    });
    [row[2], boss].forEach((r, k) => {
      const side = r === boss ? 1 : -1;
      const p = offsetFrom(r.fig, 'head', { x: LIAR.off.x * side, y: LIAR.off.y, z: LIAR.off.z });
      const L = liars[k];
      L.sign.group.position.copy(p);
      L.sign.group.quaternion.copy(yawTo(p, camS2));
      L.sign.group.visible = s2 && ft >= T.liar - 0.02;
      L.sign.set(L.ids, strike(ft, T.liar + k * 0.12, 70 + k));
      L.sign.update(cin);
    });
    // ---- S6: "1 IN 5" over the other bosses on "bosses"
    [row[0], row[2], row[3]].forEach((r, k) => {
      speeches[k].update(cin, ft, {
        pos: offsetFrom(r.fig, 'headTop', { x: 0, y: SPEECH.up + SPEECH.h / 2, z: SPEECH.out }),
        quat: r.fig.group.quaternion,
        level: ft >= T.bosses ? 1 : 0,
        strikeAt: T.bosses + k * 0.18,
      });
    });

    // ---- THE BADGE on his chest: gold on "eighty", spins on "Flip", red and full on "five,"
    badge.group.position.copy(offsetFrom(boss.fig, 'chest', { x: 0, y: -BADGE_DROP, z: BADGE_OUT }));
    badge.group.quaternion.copy(boss.fig.group.quaternion);
    // the badge is on his chest from "I'm" (S3) on: dark glass until it strikes on "eighty"
    badge.group.visible = ft >= T.im;
    // the back sputters as it comes round, then strikes so it's fully lit by "five," (its stutter ends before it)
    const backOn = T.five - BACK_LEAD;
    const back = ft < T.flip + BACK_SPUTTER ? 0 : ft < backOn ? sputter(ft, 77, 0.6) : 1;
    badge.update(cin, t, { ft, front: ft >= T.eighty ? 1 : 0, frontStrike: T.eighty, back, backStrike: ft >= backOn ? backOn : undefined, spin: { t0: T.flip, dur: FLIP_DUR } });

    // ---- the caption plate (S6): its work lamp clicks on at "bosses"
    caption.group.visible = shot === 'S6';
    caption.update(t, { lamp: lampOn(ft, T.bosses + 0.25), level: 1 });

    // ---- the camera (shots picked on frameT; motion on t)
    const portrait = cin.portrait;
    const bossChest = boss.fig.slot('chest');
    // the camera keys on his LADDER, never on his figure: a neon figure changes pose by switching tubes, so its
    // chest jumps a few cm on every switch and a camera tied to it jumped with it (one-frame pops on "says",
    // "stop" and every half beat of the scramble; the calm pass, 2026-10-23)
    const bx = boss.ladder.rungFrame(BOSS_FIRST).pos.x + CAM_X_OFF;
    let pos!: THREE.Vector3;
    let tgt!: THREE.Vector3;
    let fov = 40;
    let ap = AP.mid;
    const chestY = boss.ladder.rungFrame(BOSS_FIRST).pos.y + 1.25;
    switch (shot) {
      case 'S1a':
      case 'S1b': {
        // one shot: medium on THE BOSS, then (from "stop") it eases back to the three towers as his rivals pass him
        const u = minJerk(seg(t, T.stop - S1_PULL.lead, T.better - S1_PULL.land));
        // 16:9 opens with him at the right third and his lit rung-1 PAYOUT whole at the left; 9:16 is tight on
        // him, the plates outside the frame
        const p0 = portrait ? new THREE.Vector3(bx, chestY - 0.35, face + 4.5) : new THREE.Vector3(bx - 3.0, chestY - 0.35, face + 7.6);
        const t0 = portrait ? new THREE.Vector3(bx, chestY - 0.25, face) : new THREE.Vector3(bx - 3.0, chestY - 0.25, face);
        // (9:16 can't hold three towers 16 m apart side by side: it swings out to his left and looks along the
        // row, THE BOSS near at the left, the right-hand rival beyond him climbing past)
        const roofY = night.tower(T_BOSS).roofY;
        const p1 = portrait ? new THREE.Vector3(bx - S1_PULL.pswing, chestY + 0.6, face + 6.5) : new THREE.Vector3(bx, roofY + S1_WIDE.y, face + S1_WIDE.dist);
        const t1 = portrait ? new THREE.Vector3(bx + S1_PULL.paim, chestY + 2.4, face - 2.4) : new THREE.Vector3(bx, chestY + S1_WIDE.look, face);
        void bossChest;
        if (portrait) {
          // 9:16: held on him to "somebody", then the cut along the row and a slow ease back to "Better"
          const v = shot === 'S1b' ? minJerk(seg(t, T.somebody, T.better - S1_PULL.land)) : 0;
          const back = p1.clone().sub(t1).normalize();
          pos = shot === 'S1a' ? p0 : p1.clone().addScaledVector(back, -S1_PULL.pdrift * (1 - v));
          tgt = shot === 'S1a' ? t0 : t1;
          fov = shot === 'S1a' ? 56 : 66;
          ap = shot === 'S1a' ? AP.mid : AP.wide;
          break;
        }
        pos = p0.lerp(p1, u);
        tgt = t0.lerp(t1, u);
        fov = 38 + u * (S1_WIDE.fov - 38);
        ap = AP.mid * (1 - u) + AP.wide * u;
        break;
      }
      case 'S2': {
        // THE BOSS and his bubble big at the left; the right rival on the next tower at the right, where the
        // arrow lands; the others beyond; a slow truck
        const u = minJerk(seg(t, T.better, T.im));
        const c = s2Cam(bx, face, bubbleY0.y, portrait, u);
        pos = c.pos;
        tgt = c.tgt;
        fov = c.fov;
        ap = AP.wide;
        break;
      }
      case 'S3': {
        // close on the badge and his head
        const u = minJerk(seg(t, T.im, T.so));
        const b = badge.group.position;
        pos = new THREE.Vector3(b.x - 0.45 + u * 0.15, b.y - 0.32, b.z + (portrait ? 3.4 : 2.7) - u * 0.25);
        tgt = new THREE.Vector3(b.x - 0.05, b.y + 0.14, b.z);
        fov = portrait ? 50 : 34;
        ap = AP.close;
        break;
      }
      case 'S4': {
        // crane with him as he scrambles up; his PAYOUT plates at the left of frame
        const y0 = boss.ladder.rungFrame(BOSS_FIRST).pos.y;
        const y1 = boss.ladder.rungFrame(BOSS_FIRST + 3).pos.y;
        const u = minJerk(seg(t, T.so + 0.2, T.fast + 0.4));
        const y = y0 + (y1 - y0) * u + 1.0;
        pos = new THREE.Vector3(bx - (portrait ? 1.3 : 2.6), y - 0.4, face + (portrait ? 10.5 : 7.8));
        tgt = new THREE.Vector3(bx - (portrait ? 0.7 : 1.6), y + 0.35, face);
        fov = portrait ? 58 : 44;
        break;
      }
      case 'S5': {
        // close on the badge as it turns
        const u = minJerk(seg(t, T.flip, T.and));
        const b = badge.group.position;
        pos = new THREE.Vector3(b.x + 0.3 - u * 0.15, b.y - 0.3, b.z + (portrait ? 2.8 : 2.2) - u * S5_FRAME.push);
        tgt = new THREE.Vector3(b.x + 0.04, b.y + (portrait ? S5_FRAME.paimY : S5_FRAME.aimY), b.z);
        fov = portrait ? 46 : 32;
        ap = AP.close;
        break;
      }
      case 'S6': {
        // along the row from the right rival's right (S2's mirror: what they think, then what they say): his red
        // "1 IN 5" near, the caption plate under his feet, THE BOSS's red badge and the far bubbles beyond
        const u = minJerk(seg(t, T.and, T.end));
        // (keyed on his ladder, not his figure's chest: see bx above)
        const r = row[2].ladder.rungFrame(RIVAL_TOP).pos.clone().add(new THREE.Vector3(CAM_X_OFF, RIVAL_CHEST_Y, 0));
        pos = portrait ? new THREE.Vector3(r.x + 1.8 - u * 0.3, r.y - 0.8, face + 9.4 + u * 0.3) : new THREE.Vector3(r.x + 4.6 - u * 0.5, r.y - 0.2, face + 9.6 + u * 0.4);
        tgt = portrait ? new THREE.Vector3(r.x - 0.8, r.y + 1.0, face - 1) : new THREE.Vector3(r.x - 6, r.y + 1.1, face - 1);
        fov = portrait ? 64 : 48;
        ap = AP.wide;
        break;
      }
    }
    levelShot(cin, pos, tgt, { fov, focus: pos.distanceTo(tgt), aperture: ap });
    night.update(cin, t, { frameT: ft, cloudBase: boss.ladder.rungFrame(8).pos.y, cloudLit: LID, skyline: SKYLINE });
    // close-ups sit right in the tubes' glow: less bloom and a touch less exposure keep the badge's words crisp
    const close = shot === 'S3' || shot === 'S5';
    cin.grade.exposure = close ? GRADE.closeExposure : GRADE.exposure;
    cin.grade.bloom = close ? GRADE.closeBloom : GRADE.bloom;
    cin.grade.bloomRadius = 0.8;
    cin.grade.halation = close ? 0.18 : 0.3;
  },

  // the rap sits high in the black over the wide shots, low under the badge in the close-ups, and to the side
  // of the near boss along the row (S2, S6)
  lyrics: (ctx, t) => {
    const s = T ? shotAt(t) : 'S1a';
    if (s === 'S2') return { ...CLIMB, place: 'low', x: 0.62, width: 0.62 };
    if (s === 'S6') return { ...CLIMB, place: 'high', x: 0.36, width: 0.58 };
    // (S5, 16:9: a little lower and wider, so the next line's pre-roll is one row and never climbs over EVERYONE
    //  on the badge in the shot's last moments)
    if (s === 'S5' && !ctx.cin.portrait) return { ...CLIMB, place: S5_LYRIC.place, width: S5_LYRIC.width };
    if (s === 'S3') return { ...CLIMB, place: ctx.cin.portrait ? 'low' : S3_LYRIC.place, clearFirst: true };
    if (s === 'S4' && t < T.so + S3_SWAP.hold) return { ...CLIMB, place: 'high', clearFirst: true };
    if (s === 'S5') return { ...CLIMB, place: 'low' };
    return { ...CLIMB, place: 'high' };
  },
};
export default section;
