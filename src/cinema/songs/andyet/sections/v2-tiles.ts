import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { brassMat, ivoryMat } from './v2-world.ts';
import { tileTexture, tileBackTexture, canvasTex } from './v2-paper.ts';
import { V2 } from '../copy.ts';

/**
 * Shot 5 of verse 2: TWO MOVES ("Two moves, that's the game: predict and
 * steer"). Book, Ch. 1: "intelligence is about two fundamental types of work:
 * the work of predicting the world, and the work of steering it." Two heavy
 * ivory game tiles rise off the board on "Two", hang turning, and slam down
 * face up, PREDICT on "predict", STEER on "steer", each with its plain-words
 * definition. Printed on the board above them: INTELLIGENCE = … + …
 */

export interface TilesPose {
  t: number;
  /** each tile: 0 resting face down → rising → hovering → 1 landed face up; slam impulse for the dust ring */
  tiles: { lift: number; land: number; spin: number; dust: number }[];
  /** the header prints on 0..1 */
  header: number;
  portrait: boolean;
}
export interface Tiles {
  root: THREE.Group;
  pose(p: TilesPose): void;
  /** local positions of the two tiles at rest (landscape / portrait) */
  rest(i: number, portrait: boolean): THREE.Vector3;
  header: Text3D;
}

const TW = 0.44, TH = 0.055, TD = 0.31;

/**
 * The "?" backs' turn (sweep 10 round 10, critic9 defect 4; `?tipglint=0` shows the before). The tiles turn over fast on
 * the rise (about 25 degrees a frame near its start), and their half-metal backs mirror the room: at one angle they caught
 * a bright patch for one frame (16:9 100.567, mean luma 158 -> 166 -> 148), at the next a dark one (9:16 100.600, 178 ->
 * 161 -> 166). While a tile turns, its back's metalness eases down by `metal` and its roughness up by `rough`, on a hump
 * 4·lift·(1 - lift) (0 at rest, full halfway up the rise, 0 again from the hover on), so the backs read as lit paper and
 * brass, not a mirror, only during the turn. The rest, the hover and the slam are untouched.
 */
const TIP_GLINT = { metal: 0.9, rough: 0.35 };
const TIP_GLINT_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('tipglint') !== '0';

export function buildTiles(): Tiles {
  const root = new THREE.Group();
  root.name = 'v2-tiles';
  const body = ivoryMat(0xe9e0cb, 0.35);
  const bodyGeo = new RoundedBoxGeometry(TW, TH, TD, 4, 0.014);
  const inlay = brassMat(0.3);
  const faces = [
    tileTexture(V2.tiles.predict.word, V2.tiles.predict.sub, 'predict'),
    tileTexture(V2.tiles.steer.word, V2.tiles.steer.sub, 'steer'),
  ];
  const backTex = tileBackTexture();
  const tiles = faces.map((tex) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(bodyGeo, body);
    b.castShadow = true;
    b.receiveShadow = true;
    g.add(b);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(TW - 0.024, TD - 0.024).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, emissive: new THREE.Color(0.45, 0.6, 1.0), emissiveIntensity: 0 }));
    face.position.y = TH / 2 + 0.0006;
    g.add(face);
    const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.4, metalness: 0.5 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(TW - 0.03, TD - 0.03).rotateX(Math.PI / 2), backMat);
    back.position.y = -TH / 2 - 0.0006;
    g.add(back);
    // a brass band round the edge
    const band = new THREE.Mesh(new RoundedBoxGeometry(TW + 0.004, TH * 0.3, TD + 0.004, 3, 0.006), inlay);
    g.add(band);
    root.add(g);
    return { g, face, backMat };
  });
  // the printed header and the plus between the tiles
  const header = text3d(V2.tiles.header, { font: 'display', size: 0.11, color: 0x18140f, lit: true, letterSpacing: 0.04 });
  header.rotation.x = -Math.PI / 2;
  root.add(header);
  const plus = text3d('+', { font: 'display', size: 0.16, color: 0x18140f, lit: true });
  plus.rotation.x = -Math.PI / 2;
  root.add(plus);
  // dust: a ring of soft motes kicked out at each slam (instanced quads facing up)
  const NDU = 90;
  const dustTex = canvasTex(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,248,235,0.9)');
    g.addColorStop(1, 'rgba(255,248,235,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const dust = [0, 1].map(() => {
    const dustMat = new THREE.MeshBasicMaterial({ map: dustTex, transparent: true, depthWrite: false, opacity: 0.6 });
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dustMat, NDU);
    root.add(m);
    return m;
  });
  // the ink ring pressed into the paper around a landed tile
  const ringTex = canvasTex(256, 256, (c) => {
    c.strokeStyle = 'rgba(24,20,15,0.5)';
    c.lineWidth = 3;
    c.setLineDash([10, 8]);
    c.strokeRect(10, 10, 236, 236);
  });
  const rings = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, opacity: 0 }));
    m.position.y = 0.001;
    root.add(m);
    return m;
  });

  const rest = (i: number, portrait: boolean) => (portrait ? new THREE.Vector3(0, TH / 2, i === 0 ? -0.2 : 0.2) : new THREE.Vector3(i === 0 ? -0.285 : 0.285, TH / 2, 0));
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pose = (p: TilesPose) => {
    const P = p.portrait;
    header.position.set(0, 0.001, P ? -0.48 : -0.3);
    (header as any).fillOpacity = p.header;
    plus.position.set(0, 0.001, 0);
    plus.visible = !P;
    (plus as any).fillOpacity = p.header;
    tiles.forEach((T, i) => {
      const s = p.tiles[i];
      const r = rest(i, P);
      // rise from the board, hover turning, slam down face up
      const hoverY = 0.2 + 0.025 * Math.sin(p.t * 2.2 + i * 1.7);
      const air = s.lift * (1 - s.land);
      const y = r.y + air * hoverY;
      T.g.position.set(r.x * (1 + 0.25 * air), y, r.z + air * 0.08);
      // face down at rest (π), turning in the air, face up when landed (2π ≡ 0)
      const flip = Math.PI * (1 + s.lift * 0.85 + s.land * 0.15);
      T.g.rotation.set(flip, s.spin, 0.12 * air * Math.sin(p.t * 1.3 + i));
      T.face.material.emissiveIntensity = 0.5 * s.dust;
      if (TIP_GLINT_ON) {
        // the back is a mirror only at rest and in the hover; while it turns over on the rise it is matte (TIP_GLINT)
        const turn = 4 * s.lift * (1 - s.lift);
        T.backMat.metalness = 0.5 * (1 - TIP_GLINT.metal * turn);
        T.backMat.roughness = 0.4 + TIP_GLINT.rough * turn;
      }
      // dust ring
      const d = s.dust;
      const dm = dust[i];
      dm.visible = d > 0.01 && s.land >= 1;
      for (let k = 0; k < NDU; k++) {
        const a = (k / NDU) * Math.PI * 2 + i;
        const rr = (0.2 + 0.25 * (1 - d)) * (0.85 + 0.3 * Math.sin(k * 7.1));
        const sc = 0.03 + 0.05 * (1 - d);
        q.identity();
        m4.compose(new THREE.Vector3(r.x + Math.cos(a) * rr * 1.2, 0.006 + 0.02 * (1 - d) * Math.abs(Math.sin(k * 3.3)), r.z + Math.sin(a) * rr), q, new THREE.Vector3(sc, 1, sc));
        dm.setMatrixAt(k, m4);
      }
      dm.instanceMatrix.needsUpdate = true;
      (dm.material as THREE.MeshBasicMaterial).opacity = 0.55 * d;
      const ring = rings[i];
      ring.position.x = r.x;
      ring.position.z = r.z;
      ring.scale.set(TW + 0.04 + 0.05 * d, 1, TD + 0.04 + 0.05 * d);
      (ring.material as THREE.MeshBasicMaterial).opacity = s.land >= 1 ? 0.8 : 0;
    });
  };
  return { root, pose, rest, header };
}
