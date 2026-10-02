import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { AnatomyFigure, PaperPiece, SignalMap, amate, cnv, tex, paperMat } from '../../../heroes/ps-signals.ts';
import { earth, MAP_W, MAP_H } from '../../../heroes/planet.ts';
import { PS } from '../palette.ts';
import { SIGNALS } from '../copy.ts';

/**
 * THE LOOKOUT'S DIAGRAM STAGE (builder E; br1's skull shots and all of br2).
 * Her answer is drawn the codex way and stands in a real space at night: an
 * amate page (a codex sheet with cochineal register lines) as the backdrop,
 * the anatomy figure (heroes/ps-signals.ts AnatomyFigure) on its reed seat in
 * front of it, a floor of night amate, and to the figure's right (+x) the
 * world as a dark codex map lying on the floor (the signal chain crosses it).
 *
 * World (metres, y up): the figure's feet at the origin, facing +x; the page
 * at z = STAGE.pageZ behind it; the map's west edge at x = STAGE.map.x0.
 * Lights: KEY (a warm spot from front-left: the lit circle on the page), RIM
 * (cool moon from behind-right), FILL (faint hemisphere). Sections aim them.
 */

export const STAGE = {
  /** the page behind the figure */
  page: { x: 0.1, y: 1.3, z: -0.55, w: 4.2, h: 2.6 },
  /** the world map on the floor: centre and width (height = w / 2); west edge x0 */
  map: { centre: new THREE.Vector3(5.3, 0.002, 0.5), w: 6 },
  /** the key spot's home (the anatomy shots) */
  key: { pos: new THREE.Vector3(1.6, 2.4, 2.6), tgt: new THREE.Vector3(0, 0.8, 0) },
};

export class DiagramStage {
  readonly group = new THREE.Group();
  readonly fig: AnatomyFigure;
  readonly page: PaperPiece;
  readonly map: SignalMap;
  readonly key: THREE.SpotLight;
  readonly rim: THREE.DirectionalLight;
  readonly fill: THREE.HemisphereLight;
  constructor(readonly cin: Cinema) {
    cin.renderer.shadowMap.enabled = true;
    cin.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.fig = new AnatomyFigure(cin, { words: { skull: SIGNALS.skull } });
    this.group.add(this.fig.root);
    // the floor: night amate, tiled
    const [cv, c] = cnv(2048, 2048);
    amate(c, 2048, 2048, { tone: 'night', seed: 9 });
    const t = tex(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 6);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), paperMat(cin, { map: t, rough: 0.95 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);
    // the page
    const P = STAGE.page;
    this.page = new PaperPiece(cin, {
      rect: [P.w, P.h],
      thick: 0.003,
      px: 480,
      seed: 21,
      draw: (c, u) => {
        // codex register lines in cochineal (the guide lines a painter divides a page with)
        c.strokeStyle = 'rgba(184,50,42,0.55)';
        c.lineWidth = u.s(0.008);
        for (const y of [-1.0, 0.2, 1.05]) {
          c.beginPath();
          c.moveTo(u.x(-P.w / 2), u.y(y));
          c.lineTo(u.x(P.w / 2), u.y(y));
          c.stroke();
        }
      },
    });
    this.page.root.position.set(P.x, P.y, P.z);
    this.group.add(this.page.root);
    // the map
    const E = earth();
    this.map = new SignalMap(cin, { w: STAGE.map.w, centre: STAGE.map.centre, earth: E, mapW: MAP_W, mapH: MAP_H, px: 4096 });
    this.group.add(this.map.mesh);
    // lights
    this.key = new THREE.SpotLight(0xffb070, 22, 14, 0.36, 0.75, 1.6);
    this.key.position.copy(STAGE.key.pos);
    this.key.target.position.copy(STAGE.key.tgt);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.camera.near = 0.3;
    this.group.add(this.key, this.key.target);
    this.rim = new THREE.DirectionalLight(0x6f8fd8, 0.9);
    this.rim.position.set(2.5, 2.5, -1.5);
    this.group.add(this.rim);
    this.fill = new THREE.HemisphereLight(0x1a2240, 0x0a0806, 0.25);
    this.group.add(this.fill);
    void PS;
  }
  /** aim the key spot (call per sub-frame) */
  aimKey(pos: THREE.Vector3, tgt: THREE.Vector3, intensity: number, angle = 0.36, penumbra = 0.75) {
    this.key.position.copy(pos);
    this.key.target.position.copy(tgt);
    this.key.intensity = intensity;
    this.key.angle = angle;
    this.key.penumbra = penumbra;
    this.key.target.updateMatrixWorld();
  }
}
