import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { ROOM } from '../look.ts';
import { PcRoom } from '../../../heroes/pc-room.ts';

/** WORK IN PROGRESS (builder E): a test stage on A's room. */
interface St {
  room: PcRoom;
}
const ST = new WeakMap<SectionCtx, St>();

const section: CinemaSection = {
  async setup(ctx) {
    const room = await PcRoom.create(ctx.cin);
    ctx.group.add(room.group);
    ST.set(ctx, { room });
  },
  update(ctx, sub) {
    const st = ST.get(ctx)!;
    const t = sub.t;
    const ft = sub.frameT;
    st.room.update(t, {
      lights: 0.15,
      emergency: 1,
      reactor: { lamps: [1, 1, 1, 1], extra: 1 },
      ai: { slide: 1, power: ft > 199 ? 1 : 0, lamps: ft > 201 ? [1, 0, 0, 0] : 0, worse: ft > 201 ? [1, 0, 0, 0] : 0, extra: ft > 199 ? 1 : 0 },
      specimen: ft > 224 ? 1 : 0,
    });
    const names = ['wide', 'curses', 'cursesBoth', 'crt', 'chart', 'specimen', 'off', 'levers'];
    const i = Math.min(names.length - 1, Math.floor((ft - 190.8) / 5.5));
    const f = st.room.framing(names[i], ctx.cin.W / ctx.cin.H);
    ctx.cin.shot(f.pos, f.target, { fov: f.fov, aperture: 0.004 });
  },
  lyrics: () => ({ ...ROOM }),
};
export default section;
