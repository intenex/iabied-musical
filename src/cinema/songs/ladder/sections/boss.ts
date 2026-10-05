import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { CLIMB } from '../look.ts';
import { SHARED } from '../copy.ts';
import { Figure, Bubble, Badge, climbAt } from '../../../heroes/ld-figures.ts';
import { Ladder } from '../../../heroes/ld-ladder.ts';
import { NIGHT } from '../../../heroes/ld-neon.ts';
import { StandinNight } from './c-standin.ts';

/**
 * BOSS (builder C) · 68.66–87.89 · LOOK-DEV PASS 1: the climbers on B's ladder
 * with A's neon kit (a stand-in night until ld-night lands). The real shot
 * list follows docs/storyboard-17.md › BOSS.
 */

let figs: Figure[] = [];
let ladders: Ladder[] = [];
let night: StandinNight;
let bubble: Bubble;
let badge: Badge;
const XS = [-11, 0, 11];

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    night = new StandinNight();
    ctx.group.add(night.group);
    ladders = XS.map((x, i) => {
      const l = new Ladder({ env: ctx.cin.envMap, seed: i + 3 });
      l.group.position.set(x, 4, i === 1 ? 0 : -3);
      ctx.group.add(l.group);
      return l;
    });
    figs = [
      new Figure({ role: 'boss', name: 'AI CO.', ladder: ladders[0], seed: 1 }),
      new Figure({ role: 'boss', name: 'AI CORP.', ladder: ladders[1], seed: 2 }),
      new Figure({ role: 'boss', name: 'AI LAB', ladder: ladders[2], seed: 3 }),
    ];
    for (const f of figs) ctx.group.add(f.group);
    bubble = new Bubble({ kind: 'thought', text: SHARED.boss.bubble, id: 'ladder/boss/bubble', w: 2.4, h: 1.2, tail: [-0.5, -1.0], arrow: [1.2, 0] });
    ctx.group.add(bubble.group);
    badge = new Badge({ front: { big: '80%', small: 'SURE I CAN TAME IT' }, back: { big: '1 IN 5', small: 'IT KILLS EVERYONE' }, id: 'ladder/boss/badge', radius: 0.36, env: ctx.cin.envMap });
    ctx.group.add(badge.group);
    NIGHT.hook(ctx.group);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    for (const l of ladders) l.update(cin, t, { frameT: ft, rungs: 4, payout: 3, top: 3 });
    const steps = [69.0, 69.9, 70.8, 71.7, 72.6, 73.5];
    const c = climbAt(ft, steps, { from: 1, settle: 99 });
    figs[0].update(cin, t, { ft, pose: c.pose, ladder: ladders[0], rung: Math.min(c.rung, 2) });
    const bossPoses = ['stop', 'climbL', 'climbR', 'lookL', 'pointR', 'shrug'] as const;
    figs[1].update(cin, t, { ft, pose: bossPoses[Math.floor((ft - 68.66) / 1.2) % bossPoses.length], ladder: ladders[1], rung: 2 });
    figs[2].update(cin, t, { ft, pose: 'stop', ladder: ladders[2], rung: 2 });
    bubble.update(cin, ft, { pos: figs[1].slot('headTop').add(new THREE.Vector3(0, 1.0, 0.9)) });
    badge.group.position.copy(figs[1].slot('chest')).add(new THREE.Vector3(0, 0, 0.45));
    badge.update(cin, t, { ft, spin: { t0: 72, dur: 1.2 } });
    const tgt = figs[1].slot('chest').add(new THREE.Vector3(0, 0.6, 0));
    const pos = new THREE.Vector3(-1.5, tgt.y - 0.2, 8.5);
    cin.shot(pos, tgt, { fov: cin.portrait ? 60 : 38, focus: pos.distanceTo(tgt), aperture: 0.025 });
    night.update(cin, t, { frameT: ft, cloudBase: 16 });
    cin.grade.bloom = 0.5;
    cin.grade.exposure = 1;
  },
  lyrics: () => ({ ...CLIMB, place: 'low' }),
};
export default section;
