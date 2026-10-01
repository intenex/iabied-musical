import type { CinemaSection } from '../../../song.ts';

/** STUB (bridge): replaced by its section builder. See docs/storyboard-04.md. */
const section: CinemaSection = {
  setup() {},
  update(ctx) {
    ctx.cin.shot({ x: 0, y: 1.6, z: 6 }, { x: 0, y: 1, z: 0 }, { fov: 40 });
  },
};
export default section;
