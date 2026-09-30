import type { CinemaSection } from '../../../song.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { HUD, mono } from '../../../hud.ts';

/** STUB (chorus): replaced by its builder. See docs/storyboard-01.md. */
const atmo = new Atmosphere();

const section: CinemaSection = {
  setup(ctx) {
    ctx.group.add(atmo.mesh);
  },
  update(ctx, sub) {
    atmo.update(sub.t);
    ctx.cin.shot({ x: 0, y: 0, z: 6 }, { x: 0, y: 0, z: 0 }, { fov: 35 });
  },
  hud(ctx) {
    const c = ctx.cin.hud;
    mono(c, 18, 500);
    c.fillStyle = HUD.dim;
    c.fillText(`${ctx.id.toUpperCase()} · stub`, 60, 80);
  },
};
export default section;
