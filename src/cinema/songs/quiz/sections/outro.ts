import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { VOICES } from '../look.ts';
import { gradeStudio } from '../../../heroes/qz-studio.ts';
import { EStage } from './ch2-stage.ts';
import { DarkStudio } from './outro-plinths.ts';

/** WORK IN PROGRESS (builder E): outro look-dev on builder A's studio. */
let S: EStage;
let dark: DarkStudio;
const section: CinemaSection = {
  async setup(ctx) {
    S = await EStage.create(ctx, { lines: 'outro' });
    ctx.group.add(S.group);
    dark = await DarkStudio.create(ctx.cin, { rows: 6, cols: 5 });
    dark.group.position.set(10.5, -1, 3.5);
    ctx.group.add(dark.group);
  },
  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    S.pose(t, sub.frameT, {});
    dark.update(t, { light: 1, reveal: 1 });
    cin.shot({ x: 8.6, y: 0.6, z: 6.5 }, { x: 13.5, y: -0.3, z: 1.0 }, { fov: 38, aperture: 0.03 });
    S.light(t, { lights: { foh: 0.1, down: 0.1, mid: 0.1, up: 0.1, back: 0.1, work: 0.3 } });
    gradeStudio(cin);
    void THREE;
  },
  lyrics: () => ({ ...VOICES, place: 'low' }),
};
export default section;
