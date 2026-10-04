import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { BOOK } from '../look.ts';
import { GdCrucible } from '../../../heroes/gd-crucible.ts';
import { GdDeath } from '../../../heroes/gd-death.ts';
import { paperPart, lightForPage } from '../../../heroes/gd-b-standin.ts';
import { mkCanvas } from '../../../heroes/gd-b-art.ts';

/** WORK IN PROGRESS (builder B): a test bed for the crucible and Death on a stand-in page. */
let rig: GdCrucible;
let death: GdDeath;
let page: THREE.Group;

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    page = new THREE.Group();
    ctx.group.add(page);
    const [ci] = mkCanvas(4, 4);
    const sh = new THREE.Shape();
    sh.moveTo(-22, -15);
    sh.lineTo(22, -15);
    sh.lineTo(22, 15);
    sh.lineTo(-22, 15);
    const leaf = paperPart(sh, { rect: [-22, -15, 44, 30], front: { ink: ci }, thick: 0.1 });
    leaf.mesh.position.z = -0.1;
    page.add(leaf.mesh);
    rig = await GdCrucible.create();
    rig.group.position.set(-10, 0, 0);
    page.add(rig.group);
    death = await GdDeath.create();
    death.group.position.set(10, -4, 0);
    death.group.scale.setScalar(1.6);
    page.add(death.group);
    const t0 = 45.6;
    rig.dial.set(-1e9, 0).turn(t0 + 1, t0 + 2.2, 1).turn(t0 + 4, t0 + 5, 2).turn(t0 + 7, t0 + 8, 3).creep(t0 + 9, t0 + 12, 4);
    death.dance(t0, t0 + 13, { step: 0.8 });
  },
  update(ctx, sub) {
    const t = sub.t;
    rig.update(t);
    death.update(t);
    lightForPage(page);
    ctx.cin.scene.background = new THREE.Color('#1a120b');
    ctx.cin.shot(new THREE.Vector3(0, 0, 70), new THREE.Vector3(0, 0, 0), { fov: 30, aperture: 0 });
    ctx.cin.grade.exposure = 1.1;
    ctx.cin.grade.bloom = 0.05;
  },
  lyrics: () => ({ ...BOOK }),
};
export default section;
