import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { LIFE } from '../look.ts';
import { SHARED } from '../copy.ts';
import { WL } from '../palette.ts';
import { WlLabel, titleBoard, LABEL } from '../../../heroes/wl-label.ts';
import { borderPlan, drawPlan, BORDER_AT } from '../../../heroes/wl-border.ts';
import { figure, drawPlan2D } from '../../../heroes/wl-figures.ts';

/** WORK IN PROGRESS (builder D): a test bench for the museum labels and the borders until the bridge is built. */
let lab: WlLabel;
let board: WlLabel;
let strip: THREE.Mesh;
const STRIP = { x0: 0, x1: 1.6, ppm: 3200 };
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
    // a stretch of the hanging (0.50 m tall): the lower border with the dog and lion and the sheep, the upper with callbacks
    const W = Math.round((STRIP.x1 - STRIP.x0) * STRIP.ppm);
    const H = Math.round(0.5 * STRIP.ppm);
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d')!;
    c.fillStyle = WL.linen;
    c.fillRect(0, 0, W, H);
    const view = { x0: STRIP.x0, y1: 0.5, ppm: STRIP.ppm };
    drawPlan(c, borderPlan({ band: 'lower', x0: STRIP.x0, x1: STRIP.x1, y0: 0, h: 0.08, specials: [{ motif: BORDER_AT.fall[0], x: 0.35 }, { motif: BORDER_AT.life[0], x: 1.15 }] }), view);
    drawPlan(c, borderPlan({ band: 'upper', x0: STRIP.x0, x1: STRIP.x1, y0: 0.42, h: 0.08, specials: BORDER_AT.callbacks.map((m, i) => ({ motif: m, x: 0.12 + i * 0.27 })) }), view);
    for (let i = 0; i < 5; i++) drawPlan2D(c, figure({ role: 'citizen', pose: 'walk', phase: i / 5, id: `t.${i}`, seed: i }), { pxPerM: STRIP.ppm, origin: [(0.25 + i * 0.28) * STRIP.ppm, (0.5 - 0.1) * STRIP.ppm] });
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    strip = new THREE.Mesh(new THREE.PlaneGeometry(STRIP.x1 - STRIP.x0, 0.5), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, envMap: cin.envMap, envMapIntensity: 0.08 }));
    strip.position.set(-2.5, 1.55, 0.01);
    group.add(strip);
  },
  update(ctx, sub) {
    const { cin } = ctx;
    cin.renderer.shadowMap.enabled = true;
    cin.scene.background = new THREE.Color(WL.predawn);
    const t = sub.frameT;
    if (t < 196) {
      // the border strip: the lower border's left half, then its right half, then the upper
      const k = t < 192 ? 0 : t < 193.5 ? 1 : t < 194.5 ? 2 : 3;
      const tx = [-2.5 - 0.4, -2.5 + 0.35, -2.5 - 0.35, -2.5][k];
      const ty = [1.33, 1.33, 1.75, 1.55][k];
      const d = [0.55, 0.55, 0.55, 1.5][k];
      cin.shot(new THREE.Vector3(tx, ty, d), new THREE.Vector3(tx, ty, 0), { fov: 30, focus: d, aperture: 0.002 });
    } else {
      const f = t < 198 ? lab.frameOn({ fov: 30, aspect: cin.aspect, fill: 0.86 }) : board.frameOn({ fov: 30, aspect: cin.aspect, fill: 0.86, offset: [0.25, 0.05] });
      cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: 0.004 });
    }
    cin.grade.vignette = 0.2;
  },
  lyrics: () => ({ ...LIFE }),
};
export default section;
