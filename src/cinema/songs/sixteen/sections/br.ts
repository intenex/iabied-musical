import type { CinemaSection } from '../../../song.ts';
import { WHISPER } from '../look.ts';
import { Darkroom, type DarkroomParams, type DarkroomShot } from '../../../heroes/sh-darkroom.ts';

/** WORK IN PROGRESS (builder E): darkroom look-dev; the real bridge replaces this. */
let dr: Darkroom;
const TESTS: [DarkroomShot, DarkroomParams][] = [
  ['wide', { develop: 0.5 }], ['wide', { develop: 0.5 }],
  ['tray', { slide: 0.45, develop: 0 }],
  ['trayMacro', { develop: 0.14 }],
  ['trayMacro', { develop: 0.45 }],
  ['trayMacro', { develop: 1 }],
  ['tray', { lift: 0.6, develop: 1 }],
  ['line', { clip: 1, develop: 1 }],
  ['line', { clip: 1, develop: 1, roomLight: 1, safelight: 0.3 }],
  ['safelight', { develop: 0.6 }],
  ['timer', {}],
];
const section: CinemaSection = {
  setup(ctx) {
    dr = new Darkroom(ctx.cin);
    ctx.group.add(dr.group);
  },
  update(ctx, sub) {
    const k = Math.max(0, Math.min(TESTS.length - 1, Math.floor(sub.frameT - 178)));
    const [name, p] = TESTS[k];
    dr.update(sub.t, { rock: 0.6, ...p });
    const f = dr.framing(name, ctx.cin.portrait);
    ctx.cin.shot(f.pos, f.target, { fov: f.fov, aperture: 0.003 });
    const g = ctx.cin.grade;
    g.grain = 0.08;
    g.halation = 0.5;
  },
  lyrics: () => ({ ...WHISPER }),
};
export default section;
