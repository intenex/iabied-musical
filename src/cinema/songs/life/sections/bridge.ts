import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { LIFE } from '../look.ts';
import { SHARED } from '../copy.ts';
import { WL } from '../palette.ts';
import { WlLabel, titleBoard, LABEL } from '../../../heroes/wl-label.ts';

/** WORK IN PROGRESS (builder D): a test bench for the museum labels until the bridge is built. */
let lab: WlLabel;
let board: WlLabel;
const section: CinemaSection = {
  async setup(ctx) {
    const { cin, group } = ctx;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ color: WL.limewash, roughness: 0.95, envMap: cin.envMap, envMapIntensity: 0.08 }));
    wall.position.set(0, 1.5, 0);
    wall.receiveShadow = true;
    group.add(wall);
    const sun = new THREE.DirectionalLight(new THREE.Color(WL.dawn), 3.2);
    sun.position.set(-4, 2.2, 3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -3;
    sun.shadow.camera.right = 3;
    sun.shadow.camera.top = 3;
    sun.shadow.camera.bottom = -3;
    group.add(sun, sun.target);
    group.add(new THREE.HemisphereLight(new THREE.Color(WL.skylight), new THREE.Color(WL.oak), 0.6));
    lab = await WlLabel.create(cin, { label: SHARED.panels.fall.label, id: 'life/test/label' });
    lab.set({ pos: new THREE.Vector3(-0.35, LABEL.sill - lab.h / 2, 0) });
    group.add(lab.group);
    board = await titleBoard(cin);
    board.set({ pos: new THREE.Vector3(0.75, 1.3, 0) });
    group.add(board.group);
  },
  update(ctx, sub) {
    const { cin } = ctx;
    cin.renderer.shadowMap.enabled = true;
    cin.scene.background = new THREE.Color(WL.predawn);
    const portrait = cin.portrait;
    const f = sub.frameT < 193 ? lab.frameOn({ fov: 30, aspect: cin.aspect, fill: 0.86 }) : board.frameOn({ fov: 30, aspect: cin.aspect, fill: 0.86, offset: [0.25, 0.05] });
    cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: 0.004 });
    cin.grade.vignette = 0.2;
    void portrait;
  },
  lyrics: () => ({ ...LIFE }),
};
export default section;
