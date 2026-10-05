import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { CLIMB } from '../look.ts';
import { BOSS } from '../copy.ts';
import { Bubble, Badge, type PoseName } from '../../../heroes/ld-figures.ts';
import { Night, levelShot } from '../../../heroes/ld-night.ts';
import { EnamelPlate, lampOn, signShopReady } from '../../../heroes/ld-signs.ts';
import { sputter } from '../../../heroes/ld-neon.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg } from '../../../kit/anim.ts';
import { bossTimes, type BossTimes } from './c-time.ts';
import { buildRow, rungTimes, rungAt, offsetFrom, type RowTower } from './c-row.ts';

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
 *  S2   Better–I'm       along the row: BETTER ME THAN HIM lights over every boss at once; on "worse" each bubble's
 *                        arrow strikes, pointing at a neighbour (everyone thinks it)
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
/** the badge: radius (m), how far in front of the chest it hangs (m) and how far below the chest slot, its spin on "Flip" (s) */
const BADGE_R = 0.42;
const BADGE_OUT = 0.34;
const BADGE_DROP = 0.24;
const FLIP_DUR = 0.9;
/** the back starts sputtering this long after "Flip" (as it comes round), fully lit on "five," */
const BACK_SPUTTER = 0.35;
/** the thought bubbles: size (m) and their centre above the boss's head (figure frame, m) */
const BUBBLE = { w: 3.0, h: 1.5, up: 1.25, out: 1.25 };
/** the speech bubbles (S6) */
const SPEECH = { w: 2.3, h: 1.05, up: 1.0, out: 1.25 };
/** the caption plate (S6): size (m), bolted to the front of the right rival's cage under his feet (ladder-local x, y, z) */
const CAPTION = { w: 2.7, h: 0.95, at: new THREE.Vector3(0, 2.15, 1.12) };
/** rungs lit above a climber's feet (his fists reach rung i + 2 on B's 1 m pitch) */
const REACH = 2;
/** the grade: wide and medium shots, and the close-ups on the badge */
const GRADE = { exposure: 1.0, bloom: 0.5, closeExposure: 0.78, closeBloom: 0.26 };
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
    // S2: a thought bubble over every boss, each arrow pointing at a neighbour (left ones right, right ones left)
    thoughts = row.map((r, k) => {
      const dir = r.i <= T_BOSS ? 1 : -1;
      const b = new Bubble({ kind: 'thought', text: BOSS.bubble, id: `ladder/boss/bubble-${k}`, w: BUBBLE.w, h: BUBBLE.h, tail: [-0.35 * dir, -BUBBLE.h * 0.95], arrow: [1.5 * dir, -0.25], seed: 40 + k });
      ctx.group.add(b.group);
      return b;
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
      const pose: PoseName = k === 1 ? bossPose(ft) : k === 0 ? rivalPose(ft, 'L') : k === 2 ? rivalPose(ft, 'R') : 'stop';
      // in the scramble (S4) his other climbing frame stays on the ladder as unlit glass, like a real animated sign's
      const scramble = k === 1 && shot === 'S4';
      r.fig.update(cin, t, { ft, pose, ladder: r.ladder, rung, glass: scramble ? 1 : 0, glassPoses: ['climbL', 'climbR'] });
      const rt = rungTimes(hist, 14, REACH);
      const pt = rungTimes(hist);
      r.ladder.update(cin, t, { frameT: ft, rungs: rt, payout: pt.map((x) => x + 0.12), top: pt.map((x) => x + 0.2) });
      r.sign?.update(t, { on: -1e9, level: 1, cin });
    });

    // ---- S2: the thought bubbles over every boss at once; their arrows on "worse"
    row.forEach((r, k) => {
      const on = ft >= T.better - 0.05 && ft < T.im;
      thoughts[k].update(cin, ft, {
        pos: offsetFrom(r.fig, 'headTop', { x: 0, y: BUBBLE.up + BUBBLE.h / 2, z: BUBBLE.out }),
        quat: r.fig.group.quaternion,
        level: on ? 1 : 0,
        strikeAt: T.better + k * 0.03,
        arrowStrike: T.worse,
      });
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
    const back = ft < T.flip + BACK_SPUTTER ? 0 : ft < T.five ? sputter(ft, 77, 0.6) : 1;
    badge.update(cin, t, { ft, front: ft >= T.eighty ? 1 : 0, frontStrike: T.eighty, back, backStrike: ft >= T.five ? T.five : undefined, spin: { t0: T.flip, dur: FLIP_DUR } });

    // ---- the caption plate (S6): its work lamp clicks on at "bosses"
    caption.group.visible = shot === 'S6';
    caption.update(t, { lamp: lampOn(ft, T.bosses + 0.25), level: 1 });

    // ---- the camera (shots picked on frameT; motion on t)
    const portrait = cin.portrait;
    const bossChest = boss.fig.slot('chest');
    const bx = bossChest.x;
    const face = boss.ladder.rungFrame(0).pos.z;
    let pos!: THREE.Vector3;
    let tgt!: THREE.Vector3;
    let fov = 40;
    let ap = AP.mid;
    const chestY = boss.ladder.rungFrame(BOSS_FIRST).pos.y + 1.25;
    switch (shot) {
      case 'S1a':
      case 'S1b': {
        // one shot: medium on THE BOSS, then (from "stop") it eases back to the three towers as his rivals pass him
        const u = minJerk(seg(t, T.stop, T.higher + 0.35));
        const p0 = new THREE.Vector3(bx - 0.9, chestY - 0.15, face + (portrait ? 7.4 : 5.6));
        const t0 = new THREE.Vector3(bx - 0.25, chestY + 0.25, face);
        // (9:16 can't hold three towers 16 m apart: it eases back and right to him and the right-hand rival)
        const p1 = portrait ? new THREE.Vector3(bx + 8, chestY + 1.2, face + 24) : new THREE.Vector3(bx, chestY + 0.9, face + 27);
        const t1 = portrait ? new THREE.Vector3(bx + 8, chestY + 2.6, face) : new THREE.Vector3(bx, chestY + 2.4, face);
        pos = p0.lerp(p1, u);
        tgt = t0.lerp(t1, u);
        fov = portrait ? 56 + u * 12 : 38 + u * 6;
        ap = AP.mid * (1 - u) + AP.wide * u;
        break;
      }
      case 'S2': {
        // along the row from his left: his bubble near, the others receding, a slow truck
        const u = minJerk(seg(t, T.better, T.im));
        pos = portrait ? new THREE.Vector3(bx - 2.6 + u * 0.4, chestY - 0.3, face + 11) : new THREE.Vector3(bx - 5.4 + u * 0.7, chestY - 0.2, face + 6.6);
        tgt = portrait ? new THREE.Vector3(bx + 2.6, chestY + 2.8, face - 1) : new THREE.Vector3(bx + 9, chestY + 2.9, face - 1);
        fov = portrait ? 64 : 46;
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
        pos = new THREE.Vector3(b.x + 0.3 - u * 0.15, b.y - 0.3, b.z + (portrait ? 2.8 : 2.2) - u * 0.2);
        tgt = new THREE.Vector3(b.x + 0.04, b.y + 0.06, b.z);
        fov = portrait ? 46 : 32;
        ap = AP.close;
        break;
      }
      case 'S6': {
        // along the row from the right rival's right (S2's mirror: what they think, then what they say): his red
        // "1 IN 5" near, the caption plate under his feet, THE BOSS's red badge and the far bubbles beyond
        const u = minJerk(seg(t, T.and, T.end));
        const r = row[2].fig.slot('chest');
        pos = portrait ? new THREE.Vector3(r.x + 2.6 - u * 0.4, r.y - 0.4, face + 12.5 + u * 0.4) : new THREE.Vector3(r.x + 4.6 - u * 0.5, r.y - 0.2, face + 9.6 + u * 0.4);
        tgt = portrait ? new THREE.Vector3(r.x - 1.6, r.y + 1.3, face - 1) : new THREE.Vector3(r.x - 6, r.y + 1.1, face - 1);
        fov = portrait ? 64 : 48;
        ap = AP.wide;
        break;
      }
    }
    levelShot(cin, pos, tgt, { fov, focus: pos.distanceTo(tgt), aperture: ap });
    night.update(cin, t, { frameT: ft, cloudBase: boss.ladder.rungFrame(8).pos.y });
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
    if (s === 'S3' || s === 'S5') return { ...CLIMB, place: 'low' };
    return { ...CLIMB, place: 'high' };
  },
};
export default section;
