import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { CLIMB } from '../look.ts';
import { SHARED } from '../copy.ts';
import { EnamelPlate, CompanySign, NeonFlag, SignMount, spin, NixieRow, ChaserBorder, RegisterSign, lampOn, signShopReady } from '../../../heroes/ld-signs.ts';
import { NIGHT, ldSurface } from '../../../heroes/ld-neon.ts';

/** LOOK-DEV (builder D, temporary): the sign shop on a bench while the loop is built (docs/storyboard-17.md). */
let reg: RegisterSign, plate: EnamelPlate, sign: CompanySign, f1: NeonFlag, f2: NeonFlag, mount: SignMount, nx: NixieRow, chaser: ChaserBorder;
const section: CinemaSection = {
  async setup(ctx) {
    const env = ctx.cin.envMap;
    await signShopReady();
    plate = await EnamelPlate.create({ id: 'ladder/lookdev/danger', style: 'danger', head: SHARED.danger.head, lines: SHARED.danger.lines, redLines: [1], width: 1.3, height: 0.9, env, seed: 3 });
    plate.group.position.set(-2.2, 1.6, 0);
    sign = new CompanySign({ name: SHARED.companies[1].name, sub: SHARED.companies[1].sub, cap: 0.42, seed: 2, env });
    sign.group.position.set(0.3, 0.2, 0);
    f1 = new NeonFlag({ design: 0, width: 1.0, env });
    f2 = new NeonFlag({ design: 1, width: 1.0, env });
    mount = new SignMount({ height: 0.8, env });
    mount.setFaces(f1.group, f2.group);
    f1.group.position.y = 0.4;
    f2.group.position.y = 0.4;
    mount.group.position.set(2.6, 1.5, 0);
    nx = await NixieRow.create({ count: 7, tubeHeight: 0.4, env });
    nx.group.position.set(0.3, 1.75, 0);
    chaser = new ChaserBorder({ width: 1.5, height: 0.5, spacing: 0.07 });
    chaser.group.position.set(-2.2, 0.55, 0);
    reg = new RegisterSign({ size: 0.9 });
    reg.group.position.set(4.5, 1.6, 0);
    ctx.group.add(reg.group);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), ldSurface({ color: '#0c0d11', rough: 0.3, wet: 1 }));
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), ldSurface({ color: '#3a2a24', rough: 0.7, wet: 0.3, grit: 8 }));
    wall.position.set(0, 3, -0.35);
    ctx.group.add(wall);
    NIGHT.hook(ctx.group);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.4;
    ctx.group.add(plate.group, sign.group, mount.group, nx.group, chaser.group, floor);
  },
  update(ctx, sub) {
    const t = sub.frameT;
    ctx.cin.scene.background = new THREE.Color('#04050A');
    plate.update(t, { lamp: lampOn(t, 125.2) });
    sign.update(t, { on: 125.0, cin: ctx.cin });
    f1.update(t, { cin: ctx.cin });
    f2.update(t, { cin: ctx.cin });
    mount.update(sub.t, [spin(129.0, 0.9)]);
    nx.update(t, { show: SHARED.nixie.tries[0], roll: { t0: 125.0, dur: 0.6 } });
    chaser.update(t);
    reg.update(t, { ring: [129.3], cin: ctx.cin });
    // look-dev views: 125 plate, 126 sign, 127 flags, 128 nixie, else the bench
    const v = Math.floor(t) - 125;
    const views: [number[], number[], number][] = [
      [[-2.0, 1.75, 1.9], [-2.2, 1.6, 0], 40],
      [[0.6, 0.6, 2.8], [0.3, 0.45, 0], 40],
      [[2.5, 1.9, 2.0], [2.6, 1.9, 0], 40],
      [[0.5, 1.9, 1.2], [0.3, 1.85, 0], 40],
      [[4.5, 1.2, 3.2], [4.5, 1.1, 0], 40],
    ];
    const vw = views[v] ?? [[0, 1.4, 6.2], [0, 1.1, 0], 40];
    ctx.cin.shot(new THREE.Vector3(...vw[0]), new THREE.Vector3(...vw[1]), { fov: vw[2], aperture: 0.004 });
    ctx.cin.grade.bloom = 0.5;
  },
  lyrics: () => ({ ...CLIMB, place: 'low' }),
};
export default section;
