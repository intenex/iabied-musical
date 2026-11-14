import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import type { Lab } from './index.ts';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ToyCharacter, VISEMES, type BodyPose } from '../look/toy/character.ts';
import { standPose, sitPose } from '../look/toy/poses.ts';
import { SEATS, TABLE, CAMERAS } from '../look/toy/set-layout.ts';
import { vinyl } from '../look/toy/materials.ts';
import type { CharId } from '../look/toy/rig.ts';

/**
 * THE TOY CAST LAB: the Designer Toy characters (src/cinema/look/toy/) on their own, for look-dev
 * of the production cast (the book scenes render through look.ts; this is for the sculpts).
 *
 *   npx tsx render/frames.ts --lab look-toy --video easy-3d --at 0,1,2,3 --out <dir>
 *
 *   t = 0..3     all four standing: front, three-quarter, profile, back
 *   t = 4..7     head close-ups (June, Felix, Okafor, Ada), front
 *   t = 8..11    the same, three-quarter
 *   t = 12       June and Felix seated at the table, from the master wide (set-layout CAMERAS.wide)
 *   t = 13       the same, closer on the table and hands
 *   t = 14..17   a full-body three-quarter of each, mouth open (A)
 *   t = 20..23   June and Felix alone, full body: front, three-quarter, profile, back (the bodies' and garments' forms)
 *   t = 24..27   the same four views from the waist up
 *   t = 28, 29   June, Felix seated at the table, each from a near three-quarter
 * &samples=N (default 4)
 */

const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const SAMPLES = q.has('samples') ? Number(q.get('samples')) : 4;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const IDS: CharId[] = ['june', 'felix', 'okafor', 'ada'];

let cast: Record<CharId, ToyCharacter>;
let table: THREE.Group;

function stage(cin: Cinema) {
  const env = (() => {
    const pm = new THREE.PMREMGenerator(cin.renderer);
    const t = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    return t;
  })();
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), vinyl({ color: 0x8a7a6a, rough: 0.8, coat: 0, sheen: 0, env, envI: 0.3 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), vinyl({ color: 0x4a5a6a, rough: 0.9, coat: 0, sheen: 0, env, envI: 0.3 }));
  wall.position.set(0, 2.5, -2.3);
  wall.receiveShadow = true;
  g.add(wall);
  // the table and two chairs at the layout's spots
  table = new THREE.Group();
  const wood = vinyl({ color: 0xc9a27a, rough: 0.5, coat: 0.3, env, envI: 0.3 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(TABLE.w, TABLE.thick, TABLE.d), wood);
  top.position.set(0, TABLE.top - TABLE.thick / 2, 0);
  top.castShadow = top.receiveShadow = true;
  table.add(top);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, TABLE.top - TABLE.thick, 16), wood);
      leg.position.set(sx * (TABLE.w / 2 - 0.07), (TABLE.top - TABLE.thick) / 2, sz * (TABLE.d / 2 - 0.07));
      leg.castShadow = true;
      table.add(leg);
    }
  const chairM = vinyl({ color: 0xd3a24a, rough: 0.55, coat: 0.25, env, envI: 0.3 });
  for (const s of Object.values(SEATS)) {
    const ch = new THREE.Group();
    ch.position.set(s.chair.x, 0, s.chair.z);
    ch.rotation.y = s.chair.yaw;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.035, 0.42), chairM);
    seat.position.set(0, 0.4 - 0.0175, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.2, 0.03), chairM);
    back.position.set(0, 0.72, -0.21);
    for (const m of [seat, back]) {
      m.castShadow = m.receiveShadow = true;
      ch.add(m);
    }
    table.add(ch);
  }
  g.add(table);
  const key = new THREE.SpotLight(0xffd2a0, 30, 12, 0.6, 0.6, 2);
  key.position.set(1.5, 3.2, 3.0);
  key.target.position.set(0, 0.9, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  g.add(key, key.target);
  const fill = new THREE.DirectionalLight(0x9fb4ff, 0.8);
  fill.position.set(-3, 2, 2);
  g.add(fill);
  const rim = new THREE.DirectionalLight(0xffe0c0, 1.4);
  rim.position.set(-1, 3, -3);
  g.add(rim);
  g.add(new THREE.HemisphereLight(0x8090b0, 0x3a2a20, 0.5));
  return { g, env };
}

function camOrbit(target: THREE.Vector3, az: number, el: number, d: number, fov: number) {
  const pos = target.clone().add(V(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d));
  return { pos, target, fov };
}

const lab: Lab = {
  duration: 30,
  async setup(cin: Cinema) {
    const r = cin.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.VSMShadowMap;
    const { g, env } = stage(cin);
    cin.scene.add(g);
    const list = await Promise.all(IDS.map((id) => ToyCharacter.create(id, env)));
    cast = Object.fromEntries(IDS.map((id, i) => [id, list[i]])) as Record<CharId, ToyCharacter>;
    for (const c of list) cin.scene.add(c.root);
    cin.samples = SAMPLES;
  },
  frame(cin, t) {
    cin.begin();
    const view = Math.round(t);
    cin.frame(t, () => {
      let cam: { pos: THREE.Vector3; target: THREE.Vector3; fov: number };
      const xs = [-0.9, -0.3, 0.3, 0.9];
      table.visible = view === 12 || view === 13 || view === 28 || view === 29;
      if (view >= 20 && view <= 27) {
        // (June and Felix alone, side by side: the bodies' and the garments' forms)
        IDS.forEach((id) => {
          const c = cast[id];
          c.visible = id === 'june' || id === 'felix';
          const x = id === 'june' ? -0.36 : 0.36;
          c.pose(standPose(c, x, 0.6, 0, { look: V(x, 1.3, 4) }));
        });
        const a = [0, 0.7, 1.5708, Math.PI][(view - 20) % 4];
        cam = view < 24 ? camOrbit(V(0, 0.86, 0.6), a, 0.06, 3.5, 30) : camOrbit(V(0, 1.22, 0.6), a, 0.04, 2.3, 28);
      } else if (view === 28 || view === 29) {
        IDS.forEach((id) => (cast[id].visible = id === 'june' || id === 'felix'));
        const j = cast.june, f = cast.felix;
        for (let pass = 0; pass < 2; pass++) {
          j.pose(sitPose(j, SEATS['chair-june'], TABLE, { look: pass ? f.faceWorld() : V(0.7, 1.15, 0.1) }));
          f.pose(sitPose(f, SEATS['chair-felix'], TABLE, { look: pass ? j.faceWorld() : V(-0.7, 1.15, 0.1) }));
        }
        const who = view === 28 ? j : f;
        const h = who.headWorld();
        cam = camOrbit(V(h.x * 0.8, 0.95, h.z), view === 28 ? -0.5 : 0.5, 0.12, 1.9, 30);
      } else if (view <= 3 || view >= 14) {
        IDS.forEach((id, i) => {
          const c = cast[id];
          c.visible = view <= 3 || view - 14 === i;
          const x = view >= 14 ? 0 : xs[i];
          const P: BodyPose = standPose(c, x, 0.6, 0, { look: V(x, 1.3, 4), mouth: view >= 14 ? VISEMES.A : undefined });
          c.pose(P);
        });
        if (view >= 14) cam = camOrbit(V(0, 0.9, 0.6), 0.6, 0.1, 3.0, 34);
        else cam = camOrbit(V(0, 0.85, 0.6), [0, 0.7, 1.5708, Math.PI][view], 0.08, 4.6, 32);
      } else if (view <= 11) {
        const i = (view - 4) % 4;
        IDS.forEach((id, k) => {
          const c = cast[id];
          c.visible = k === i;
          c.pose(standPose(c, 0, 0.6, 0, { look: V(0, 1.4, 4) }));
        });
        const c = cast[IDS[i]];
        const h = c.headWorld();
        cam = camOrbit(h, view >= 8 ? 0.6 : 0, 0.04, 1.15, 26);
      } else {
        IDS.forEach((id) => (cast[id].visible = id === 'june' || id === 'felix'));
        const j = cast.june, f = cast.felix;
        // pose twice so each looks at the other's posed face
        for (let pass = 0; pass < 2; pass++) {
          j.pose(sitPose(j, SEATS['chair-june'], TABLE, { look: pass ? f.faceWorld() : V(0.7, 1.15, 0.1) }));
          f.pose(sitPose(f, SEATS['chair-felix'], TABLE, { look: pass ? j.faceWorld() : V(-0.7, 1.15, 0.1), mouth: VISEMES.smile }));
        }
        const W = CAMERAS.wide[cin.portrait ? 'port' : 'land'];
        cam = view === 12 ? { pos: V(...W.pos), target: V(...W.target), fov: W.fov } : camOrbit(V(0, 0.75, 0.05), 0.25, 0.35, 2.0, 34);
      }
      cin.shot(cam.pos, cam.target, { fov: cam.fov, aperture: 0.002 });
      cin.scene.background = new THREE.Color(0x0c0e12);
      const G = cin.grade;
      G.exposure = 1.0;
      G.bloom = 0.12;
      G.vignette = 0.25;
      G.grain = 0.015;
      G.aberration = 0.1;
    });
  },
};
export default lab;
