import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { VOICES } from '../look.ts';
import { ShHall, hallCam, gradeExposure, HALL, rackAt, railAt } from '../../../heroes/sh-hall.ts';
import { Trails, lightWrite, Ghost, walkPath } from '../../../heroes/sh-trails.ts';
import { nightHour, runClock } from '../night.ts';

/** WORK IN PROGRESS (builder A): a test bed for the hall and the trails; the real intro replaces this. */
interface State {
  hall: ShHall;
  trails: Trails;
  rails: Trails;
  word: Trails;
  ghost: Ghost;
}
const ST = new WeakMap<SectionCtx, State>();

const section: CinemaSection = {
  async setup(ctx) {
    const hall = await ShHall.create(ctx.cin);
    ctx.group.add(hall.group);
    // test trails: lights streaming down the main aisle's rack fronts
    const trails = new Trails({ count: 64, segments: 64, samples: 256 });
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1;
      const y = 0.4 + (i % 10) * 0.2;
      const sp = 3 + (i % 5);
      trails.add((t, out) => out.set(side * 1.98, y, -5 - ((t * sp + i * 7) % 100)) && 1, { t0: 0, t1: 46, dashHz: i % 3 === 0 ? 100 : 0 });
    }
    trails.build();
    ctx.group.add(trails.mesh);
    // a GLSL family: lights running along the LED rails of the near racks
    const rails = new Trails({
      count: 2000,
      segments: 32,
      glsl: /* glsl */ `
        vec4 trailPath(float id, float seed, float s, vec4 A, vec4 B){
          float u = fract(s * A.w + seed);
          return vec4(mix(A.xyz, B.xyz, u), 1.0);
        }`,
    });
    let n = 0;
    for (let row = 0; row < 4; row++)
      for (let j = 0; j < 25 && n < 2000; j++)
        for (let sv = 0; sv < 10 && n < 2000; sv += 2) {
          const r = rackAt(1, row, 0, j);
          const rl = railAt(r, sv);
          rails.setData(n++, [rl.a.x, rl.a.y, rl.a.z, 0.8 + (n % 7) * 0.2], [rl.b.x, rl.b.y, rl.b.z, 0], { seed: (n * 0.618) % 1, width: 0.006 });
        }
    rails.build();
    ctx.group.add(rails.mesh);
    const w = lightWrite('BEGIN.', { origin: new THREE.Vector3(0, 2.4, -16), height: 0.6, t0: 32, t1: 36, align: 'center' });
    const word = new Trails({ count: 16, segments: 160, samples: 512 });
    for (const p of w.paths) word.add(p.fn, { t0: p.t0, t1: p.t1, keep: true, width: 0.02, head: 1 });
    word.build();
    ctx.group.add(word.mesh);
    const ghost = new Ghost({ carry: 'mug' });
    ctx.group.add(ghost.group);
    ST.set(ctx, { hall, trails, rails, word, ghost });
  },
  update(ctx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const t = sub.t;
    const cin = ctx.cin;
    const shotName = sub.frameT < 10 ? 'aisle' : sub.frameT < 20 ? 'glass' : sub.frameT < 30 ? 'crane' : 'tripod';
    hallCam(cin, shotName as never);
    const run = t > 31.14 ? 1 : 0;
    st.hall.update(cin, {
      t,
      field: { standby: 1 - run, run, wave: { center: HALL.slots.tripod, radius: (t - 31.14) * 40 } },
      banks: t < 5 ? 1 : 0.0,
      stars: { hour: nightHour(ctx.clock, t) + 3, open: true },
      tripod: { shutter: run, timer: runClock(ctx.clock, t) },
      dawn: 0,
    });
    st.trails.update(t, { exposure: 2.5, open: 31.14 }, cin.pxH);
    st.rails.update(t, { exposure: 0.6 }, cin.pxH);
    st.word.update(t, {}, cin.pxH);
    st.ghost.update(t, { at: walkPath(HALL.slots.exitPath, 2, 9) });
    gradeExposure(cin);
  },
  lyrics: () => ({ ...VOICES }),
};
export default section;
