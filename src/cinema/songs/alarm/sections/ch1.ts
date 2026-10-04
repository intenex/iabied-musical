import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { REEL } from '../look.ts';
import { AlGauge } from '../../../heroes/al-gauge.ts';
import { AlFire } from '../../../heroes/al-fire.ts';

/** WORK IN PROGRESS (builder B): a bench test of THE GAUGE and THE FIRE while the parlour is built. */
let gauge: AlGauge;
let fire: AlFire;
let row: Awaited<ReturnType<typeof AlGauge.row>>;
const section: CinemaSection = {
  async setup(ctx) {
    const { cin, group } = ctx;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.MeshStandardMaterial({ color: '#77736C', roughness: 0.9, envMap: cin.envMap, envMapIntensity: 0.05 }));
    wall.position.set(0, 1.5, 0);
    group.add(wall);
    gauge = await AlGauge.create(cin, { face: 'parlour', mode: 'film' });
    gauge.group.position.set(-0.35, 1.6, 0.0);
    group.add(gauge.group);
    gauge.set('red', 0, 'TEENY').set('black', 0, 'WORRYING');
    gauge.knob(45.2, 46.9, 'TEENY');
    gauge.ease('red', 59, 61.5, 'WORRYING', { over: 0.03 });
    gauge.tremble('red', 0, 200, 0.004);
    row = await AlGauge.row(cin, { mode: 'film', height: 0.32, gap: 0.06 });
    row.group.position.set(0.0, 0.55, 0.05);
    group.add(row.group);
    row.settle(42, 0.15);
    fire = AlFire.create(cin, { mode: 'film', region: { kind: 'line', a: [-0.35, 0, 0], b: [0.35, 0, 0], h: 0.45 }, ceiling: 1.2 });
    fire.group.position.set(0.6, 1.2, 0.15);
    fire.level([{ t: 41, v: 0 }, { t: 44, v: 0.6 }, { t: 50, v: 1 }]);
    group.add(fire.group);
    const key = new THREE.SpotLight('#ffffff', 40, 12, 0.6, 0.5, 1.5);
    key.position.set(-1.5, 3, 3);
    key.target.position.set(-0.2, 1.4, 0);
    group.add(key, key.target);
    group.add(new THREE.AmbientLight('#ffffff', 0.25));
  },
  update(ctx, sub) {
    const { cin } = ctx;
    gauge.update(sub.t);
    row.update(sub.t);
    fire.update(sub.t);
    const k = Math.floor(sub.frameT) % 3;
    const close = k === 0;
    if (k === 2) cin.shot({ x: 0.6, y: 1.45, z: 1.6 }, { x: 0.6, y: 1.4, z: 0 }, { fov: 35, aperture: 0.002 });
    else if (close) cin.shot({ x: -0.35, y: 1.6, z: 0.75 }, { x: -0.35, y: 1.57, z: 0 }, { fov: 30, aperture: 0.002 });
    else cin.shot({ x: 0.1, y: 1.1, z: 2.6 }, { x: 0.1, y: 1.0, z: 0 }, { fov: 40, aperture: 0.004 });
    cin.scene.background = new THREE.Color('#111');
  },
  lyrics: () => ({ ...REEL }),
};
export default section;
