import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { CLIMB } from '../look.ts';
import { Ladder, boom, framings } from '../../../heroes/ld-ladder.ts';
import { hookTimes, type HookTimes } from './b-time.ts';
import { StandinNight } from './b-standin.ts';
import { NIGHT } from '../../../heroes/ld-neon.ts';

/**
 * HOOK 1 (31.57–56.52, builder B): one company's ladder, rungs 2–4. WORK IN PROGRESS (v0: the ladder hero's
 * first look). Shots and constants are listed in EDIT.md › B.
 */

let T: HookTimes;
let ladder: Ladder;
let night: StandinNight;

const section: CinemaSection = {
  setup(ctx: SectionCtx) {
    T = hookTimes(ctx, 'hook1');
    night = new StandinNight(ctx.cin.envMap);
    ladder = new Ladder({ env: ctx.cin.envMap, seed: 1 });
    night.ladderFrame.add(ladder.group);
    ctx.group.add(night.group);
    NIGHT.hook(ctx.group);
  },
  update(ctx, sub) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const rungs = [-1e9, ...T.climb];
    const payout = [-1e9, T.fifty, T.twoFifty, T.trillion];
    const top = [-1e9, T.climb[0], T.climb[1], T.climb[2]];
    const B = boom(ft, T.boom, T.nobody2);
    const lit = ladder.topLit({ rungs }, ft);
    const inDark = ft >= T.dark0 && ft < T.every[0];
    const shot = inDark
      ? framings.dark(ladder, 5, cin.portrait, (t - T.dark0) / (T.every[0] - T.dark0))
      : framings.climb(ladder, Math.max(1, Math.min(5, lit)), cin.portrait, (t % 3) / 3);
    cin.shot(shot.pos, shot.target, { fov: shot.fov, focus: shot.focus, aperture: 0.03 });
    ladder.update(cin, t, { frameT: ft, rungs, payout, top, boom: B, keep: 4, x5: [T.every[0], T.every[1], T.every[2]] });
    night.update(cin, t, { cloudBase: 4 + ladder.rungY(lit + 2.5), blackout: B, camera: shot.pos });
    cin.grade.exposure = 1.0;
    cin.grade.bloom = 0.55;
    cin.grade.bloomRadius = 0.85;
    cin.grade.halation = 0.35;
    void THREE;
  },
  lyrics: () => ({ ...CLIMB, place: 'high' }),
};
export default section;
