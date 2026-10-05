import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { RALLY } from '../look.ts';
import { SHARED } from '../copy.ts';
import { SD } from '../palette.ts';
import { Scoreboard } from '../../../heroes/sd-board.ts';
import { seg, smooth } from '../../../kit/anim.ts';

/** WORK IN PROGRESS (builder C): a look-dev harness for the scoreboard; the real pre1 replaces it. */
let board: Scoreboard;
const section: CinemaSection = {
  async setup(ctx) {
    board = new Scoreboard({ id: 'shut/pre1', env: ctx.cin.envMap });
    await board.ready();
    ctx.group.add(board.group);
    board
      .set('head', SHARED.it.tonight, { tone: 'yellow' })
      .set('line1', SHARED.it.race)
      .set('line2', `${SHARED.it.versus} · ${SHARED.it.everyone}`)
      .set('nameL', SHARED.count.watched)
      .set('nameR', SHARED.count.unwatched)
      .set('numL', '0')
      .set('numR', '24')
      .drop('cap', SHARED.count.map, 42.0)
      .hang('numR', '12', 43.0)
      .slide('line2', SHARED.pre.notEasy, 45.0)
      .clock(46.5, { turns: 3 });
    const amb = new THREE.HemisphereLight('#3a4a70', '#0a0a0a', 0.25);
    ctx.group.add(amb);
  },
  update(ctx, sub) {
    const cin = ctx.cin;
    cin.scene.background = new THREE.Color(SD.night);
    board.update(sub.t, { floods: 1, windows: [1, 1] });
    const ft = sub.frameT;
    let v = board.view('face', cin.portrait, 28);
    if (ft >= 42.5 && ft < 44.5) v = board.view('numR', cin.portrait, 28);
    else if (ft >= 46.0 && ft < 48) v = board.view('clock', cin.portrait, 28);
    else if (ft >= 48) {
      // three-quarter view
      const p = board.world(-22, 4, 30);
      v = { pos: p, target: board.world(0, 8, 0), fov: 40 };
    }
    cin.shot(v.pos, v.target, { fov: v.fov, aperture: 0.0 });
    cin.grade.exposure = 1.0;
    void seg;
    void smooth;
  },
  lyrics: () => ({ ...RALLY }),
};
export default section;
