import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { CLIMB } from '../look.ts';
import { LD } from '../palette.ts';
import { SHARED } from '../copy.ts';
import { Figure, Bubble, Badge, climbAt } from '../../../heroes/ld-figures.ts';
import { NeonSign } from '../../../heroes/ld-figures-neon.ts';

/**
 * BOSS (builder C) · 68.66–87.89 · LOOK-DEV PASS 0: the climbers hero on a
 * stand-in ladder (B's ld-ladder replaces it). The real shot list follows
 * docs/storyboard-17.md › BOSS.
 */

const LADDER = { spacing: 2.0, width: 1.4, rungRadius: 0.016 };
const standinLadder = (x: number) => ({
  ...LADDER,
  rungFrame: (i: number) => ({ pos: new THREE.Vector3(x, i * LADDER.spacing, 0), quat: new THREE.Quaternion() }),
});

let figs: Figure[] = [];
let ladders: ReturnType<typeof standinLadder>[] = [];
let rungSign: NeonSign;
let rungIds: number[] = [];
let bubble: Bubble;
let badge: Badge;

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    ctx.cin.scene.background = new THREE.Color(LD.night);
    ladders = [-3.2, 0, 3.2].map(standinLadder);
    rungSign = new NeonSign({ haloRadius: 0.05 });
    for (const L of ladders) {
      const x = L.rungFrame(0).pos.x;
      for (const s of [-1, 1]) rungIds.push(rungSign.tube([[x + (s * LADDER.width) / 2, -1], [x + (s * LADDER.width) / 2, 9]], { gas: 'rung', radius: 0.02 }));
      for (let i = 0; i < 5; i++) rungIds.push(rungSign.tube([[x - LADDER.width / 2, i * 2], [x + LADDER.width / 2, i * 2]], { gas: 'rung', radius: LADDER.rungRadius }));
    }
    rungSign.build();
    ctx.group.add(rungSign.group);
    figs = [
      new Figure({ role: 'climber', name: 'AI CO.', ladder: ladders[0], seed: 1 }),
      new Figure({ role: 'boss', name: 'AI CORP.', ladder: ladders[1], seed: 2 }),
      new Figure({ role: 'scientist', ladder: ladders[2], seed: 3 }),
    ];
    for (const f of figs) ctx.group.add(f.group);
    bubble = new Bubble({ kind: 'thought', text: SHARED.boss.bubble, id: 'ladder/boss/bubble', w: 2.0, h: 1.0, tail: [-0.5, -0.9], arrow: [1.0, 0] });
    ctx.group.add(bubble.group);
    badge = new Badge({ front: { big: '80%', small: 'SURE I CAN TAME IT' }, back: { big: '1 IN 5', small: 'IT KILLS EVERYONE' }, id: 'ladder/boss/badge', radius: 0.42, env: ctx.cin.envMap });
    ctx.group.add(badge.group);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    rungSign.set(rungIds, 1);
    rungSign.update(cin, ft, { gain: 0.35 });
    const steps = [69.0, 69.9, 70.8, 71.7, 72.6, 73.5];
    const c = climbAt(ft, steps, { from: 1, settle: 99 });
    figs[0].update(cin, t, { ft, pose: c.pose, ladder: ladders[0], rung: Math.min(c.rung, 2) });
    const bossPoses = ['stop', 'lookL', 'lookR', 'pointR', 'climbL', 'climbR'] as const;
    figs[1].update(cin, t, { ft, pose: bossPoses[Math.floor((ft - 68.66) / 1.2) % bossPoses.length], ladder: ladders[1], rung: 1 });
    const sciPoses = ['shrug', 'stand', 'downL', 'stop'] as const;
    figs[2].update(cin, t, { ft, pose: sciPoses[Math.floor((ft - 68.66) / 1.5) % sciPoses.length], ladder: ladders[2], rung: 1 });
    bubble.update(cin, ft, { pos: figs[1].slot('headTop').add(new THREE.Vector3(0.6, 1.3, 0.2)) });
    badge.group.position.copy(figs[1].slot('chest')).add(new THREE.Vector3(0, 0, 0.5));
    badge.update(cin, t, { ft, spin: { t0: 72, dur: 1.2 } });
    const focus = 9;
    cin.shot(new THREE.Vector3(0, 3.6, focus), new THREE.Vector3(0, 3.4, 0), { fov: cin.portrait ? 62 : 40, focus, aperture: 0.02 });
    cin.grade.bloom = 0.3;
    cin.grade.exposure = 1;
  },
  lyrics: () => ({ ...CLIMB, place: 'low' }),
};
export default section;
