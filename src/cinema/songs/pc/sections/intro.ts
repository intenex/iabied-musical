import type { CinemaSection } from '../../../song.ts';
import { ROOM as ROOM_LOOK } from '../look.ts';
import { PcRoom } from '../../../heroes/pc-room.ts';
import { drawChain, CRT_INK } from '../../../heroes/pc-sparks.ts';

/** WORK IN PROGRESS (builder A): the room test stage; the intro's shots land here next. */
let room: PcRoom;
const section: CinemaSection = {
  async setup(ctx) {
    room = await PcRoom.create(ctx.cin);
    ctx.group.add(room.group);
  },
  prepare(_ctx, t) {
    room.crt.draw((c, w, h) => {
      c.fillStyle = '#000';
      c.fillRect(0, 0, w, h);
      drawChain(c, { x: w / 2, y: h / 2, r: h * 0.45, gen: (t % 8) * 1.6, ink: CRT_INK });
    });
  },
  update(ctx, sub) {
    room.update(sub.t, { ai: { slide: Math.min(1, sub.t / 10) }, reactor: { lamps: [1, 0, 0, 0] } });
    const shots = ['wide', 'hall', 'crt', 'rods', 'cursesBoth', 'estop', 'gauges', 'chart'];
    const f = room.framing(shots[Math.floor(sub.frameT / 4) % shots.length], ctx.cin.camera.aspect);
    ctx.cin.shot(f.pos, f.target, { fov: f.fov });
  },
  lyrics: () => ({ ...ROOM_LOOK }),
};
export default section;
