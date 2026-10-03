import type { CinemaSection } from '../../../song.ts';
import { WHISPER } from '../look.ts';
import { Darkroom } from '../../../heroes/sh-darkroom.ts';
import { seg } from '../../../kit/anim.ts';

/** WORK IN PROGRESS (builder E): darkroom look-dev; the real bridge replaces this. */
let dr: Darkroom;
const section: CinemaSection = {
  setup(ctx) {
    dr = new Darkroom(ctx.cin.envMap);
    ctx.group.add(dr.group);
  },
  update(ctx, sub) {
    const t = sub.t;
    const ft = sub.frameT;
    const k = Math.floor((ft - 178) / 3) % 7;
    const names = ['wide', 'tray', 'trayMacro', 'line', 'timer', 'enlarger', 'safelight'] as const;
    const name = names[Math.max(0, k)];
    const u = seg(ft, 178, 199);
    dr.update(t, {
      develop: u,
      slide: name === 'line' ? 1 : 1,
      lift: name === 'line' ? 1 : 0,
      clip: name === 'line' ? 1 : 0,
      rock: 0.6,
    });
    const f = dr.framing(name, ctx.cin.portrait);
    ctx.cin.shot(f.pos, f.target, { fov: f.fov, aperture: 0.004 });
    const g = ctx.cin.grade;
    g.grain = 0.08;
    g.halation = 0.5;
    g.exposure = 1.0;
  },
  lyrics: () => ({ ...WHISPER }),
};
export default section;
