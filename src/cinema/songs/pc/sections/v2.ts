import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { ROOM } from '../look.ts';
import { PC } from '../palette.ts';
import { PcCore } from '../../../heroes/pc-core.ts';

/**
 * VERSE 2 · 115.7–145.3 · THE CORE (builder C). WORK IN PROGRESS: a test stage for heroes/pc-core.ts.
 */

const S = 0.01; // the core model in metres
interface St {
  core: PcCore;
}
const ST = new WeakMap<SectionCtx, St>();

const section: CinemaSection = {
  async setup(ctx) {
    const core = await PcCore.create(ctx.cin);
    core.group.scale.setScalar(S);
    ctx.group.add(core.group);
    // stand-in room: an enamel wall and floor, fluorescent overheads
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshStandardMaterial({ color: PC.enamelShadow, roughness: 0.7 }));
    wall.position.set(0, 3, -2.2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), new THREE.MeshStandardMaterial({ color: '#2a2e2c', roughness: 0.8 }));
    floor.rotation.x = -Math.PI / 2;
    ctx.group.add(wall, floor);
    ctx.group.add(new THREE.HemisphereLight('#dfe8ef', '#2a2c28', 0.6));
    const key = new THREE.DirectionalLight('#eef4f8', 2.2);
    key.position.set(1.5, 4, 3);
    ctx.group.add(key, key.target);
    const rim = new THREE.DirectionalLight('#cfe0ff', 1.0);
    rim.position.set(-3, 2.5, -2);
    ctx.group.add(rim, rim.target);
    ST.set(ctx, { core });
  },
  update(ctx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const t = sub.t;
    const [a] = ctx.clock.range('v2');
    const u = t - a;
    const rods = 0.5 + 0.5 * Math.sin(u * 0.5);
    st.core.pose(t, { power: 1.2, rods, water: 1 - Math.max(0, Math.min(1, (u - 4) / 8)), boil: 0.6, xenon: 0 });
    const v = st.core.view(ctx.cin.portrait ? 'case' : 'face', ctx.cin.aspect);
    const p = v.pos.multiplyScalar(S), q = v.target.multiplyScalar(S);
    ctx.cin.shot(p, q, { fov: v.fov });
    ctx.cin.scene.background = new THREE.Color(PC.night);
  },
  lyrics: () => ({ ...ROOM }),
};
export default section;
