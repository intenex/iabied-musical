import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { CHORUS } from '../look.ts';
import { Crowd, chorusTimes, chorusState, type ChorusTimes } from '../../../heroes/mn-chorus.ts';

/** CH1 (builder B): WORK IN PROGRESS — the crowd of phones on its own while the hook is built. */
interface State { crowd: Crowd; T: ChorusTimes }
const ST = new WeakMap<SectionCtx, State>();
const section: CinemaSection = {
  async setup(ctx) {
    const crowd = await Crowd.create(ctx.cin, {});
    ctx.group.add(crowd.group);
    ST.set(ctx, { crowd, T: chorusTimes(ctx, 'ch1') });
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const t = sub.t;
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('mnbcam') : null;
    if (dbg === 'win') {
      const ws = st.crowd.windows({ facing: new THREE.Vector3(0, 30, 200), near: new THREE.Vector3(0, 20, 60), max: 8 });
      const f = st.crowd.windowFrame(ws[Number(new URLSearchParams(location.search).get('mnbw') ?? 0)]);
      const pos = f.center.clone().addScaledVector(f.normal, 7).addScaledVector(f.right, 2.5).add(new THREE.Vector3(0, -1.5, 0));
      ctx.cin.shot(pos, f.center, { fov: 30, aperture: 0 });
    } else {
      const v = st.crowd.view((dbg as 'over') ?? 'skyline', ctx.cin.portrait);
      ctx.cin.shot(v.pos, v.target, { fov: v.fov, aperture: 0 });
    }
    const c = chorusState(st.T, t);
    st.crowd.update(ctx.cin, { t, breath: ctx.clock.audio.kickP(t, 0.25), taps: [{ t0: c.ripple.t0, origin: { x: -40, z: 120 } }] });
    ctx.cin.scene.background = new THREE.Color(0, 0, 0);
    ctx.cin.grade.bloom = 0.6;
    ctx.cin.grade.grain = 0.08;
  },
  lyrics: () => ({ ...CHORUS }),
};
export default section;
