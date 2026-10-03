import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { VOICES } from '../look.ts';
import { ShHall, hallCam, gradeExposure, HALL, type HallCamName } from '../../../heroes/sh-hall.ts';

/** WORK IN PROGRESS (builder A): a look-dev bed for the hall; the real intro replaces this. */
interface State {
  hall: ShHall;
}
const ST = new WeakMap<SectionCtx, State>();
const VIEWS: [number, HallCamName, boolean][] = [
  [0, 'aisle', false],
  [6, 'crane', false],
  [12, 'aisle', true],
  [18, 'crane', true],
  [24, 'glass', true],
  [30, 'floor', true],
  [36, 'tripod', true],
  [42, 'skylight', true],
];
const section: CinemaSection = {
  async setup(ctx) {
    const hall = await ShHall.create(ctx.cin);
    ctx.group.add(hall.group);
    ST.set(ctx, { hall });
  },
  update(ctx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const t = sub.t;
    const cin = ctx.cin;
    let v = VIEWS[0];
    for (const x of VIEWS) if (sub.frameT >= x[0]) v = x;
    hallCam(cin, v[1]);
    const run = v[2] ? 1 : 0;
    st.hall.update(cin, {
      t,
      field: { standby: 1 - run, run },
      banks: run ? 0 : 1,
      stars: { hour: 4, open: true },
      tripod: { shutter: run, timer: '04:00:00' },
      streams: { level: run, open: 0 },
    });
    gradeExposure(cin);
  },
  lyrics: () => ({ ...VOICES }),
};
export default section;
void HALL;
