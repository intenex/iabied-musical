import * as THREE from 'three';
import { Piece } from '../../../heroes/pieces.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { meshSDF, smin, ellipsoid, sphere, cone } from './v2-sdf.ts';
import { brassMat, ivoryMat } from './v2-world.ts';
import { medallionTextures, type DomainIcon } from './v2-paper.ts';
import { V2 } from '../copy.ts';

/**
 * Shot 9 of verse 2: THAT'S THE SPECIAL POWER. Book, Ch. 1: "A mouse's brain
 * can learn how to navigate a maze. But we can … learn pathways through
 * chemistry … figure out physics … We can even put mice into mazes and study
 * how they learn. A human brain can learn to navigate wider-ranging paths
 * through a larger cross-section of reality than any other animal. That is
 * our special power." (and "generality": predicting and steering across a
 * broader array of domains).
 *
 * The whole board from above. At the rim, the animals each own one lit skill
 * (the beaver: DAMS, the bee: HIVES, the mouse: ONE MAZE). At the centre the
 * human piece throws a beam to medallion after medallion (chemistry, physics,
 * medicine, rockets, mice in a maze, power, farming, driving) until the whole
 * ring is lit. Engraved on the board: PREDICT + STEER, and under it, ACROSS
 * MORE OF THE WORLD THAN ANY OTHER ANIMAL.
 */

/** the human's ring of medallions: radius, and each medallion's radius (big enough that labels read on a phone) */
export const RING_R = 1.76;
const MED_R = 0.41;
/** the animals' single-skill medallions */
const ANIMAL_MED_R = 0.36;

export interface PowerPose {
  t: number;
  /** 9:16 layout (the animals stand above the ring instead of beside it) */
  portrait?: boolean;
  /** how many of the human's medallions are lit (0..N, fractional = the next one igniting) */
  lit: number;
  /** caption lines printing on 0..1 */
  cap1: number;
  cap2: number;
  /** the human piece's glow 0..1 */
  glow: number;
  /** a flash through every lit medallion on "POWER" 0..1 */
  flash: number;
}
export interface PowerSet {
  root: THREE.Group;
  pose(p: PowerPose): void;
  count: number;
  medAt(i: number): THREE.Vector3;
  animalsAt: THREE.Vector3[];
}

function beeGeometry() {
  return meshSDF(
    (x, y, z) => {
      let d = ellipsoid(x, y, z, -0.06, 0.07, 0, 0.085, 0.06, 0.06); // abdomen
      d = smin(d, sphere(x, y, z, 0.03, 0.08, 0, 0.042), 0.02); // thorax
      d = smin(d, sphere(x, y, z, 0.085, 0.075, 0, 0.032), 0.012); // head
      d = Math.min(d, cone(x, y, z, -0.14, 0.07, 0, -0.165, 0.065, 0, 0.012, 0.002)); // sting
      for (const s of [-1, 1]) {
        d = Math.min(d, cone(x, y, z, 0.03, 0.05, 0.02 * s, 0.05, 0.0, 0.05 * s, 0.006, 0.004)); // legs
        d = Math.min(d, cone(x, y, z, -0.01, 0.05, 0.02 * s, -0.03, 0.0, 0.055 * s, 0.006, 0.004));
        d = Math.min(d, cone(x, y, z, 0.1, 0.095, 0.012 * s, 0.13, 0.135, 0.03 * s, 0.004, 0.003)); // antennae
      }
      return d;
    },
    { x: -0.19, y: -0.01, z: -0.08 },
    { x: 0.15, y: 0.16, z: 0.08 },
    90,
  );
}
function mouseGeometry() {
  return meshSDF(
    (x, y, z) => {
      let d = ellipsoid(x, y, z, -0.02, 0.05, 0, 0.08, 0.05, 0.05);
      d = smin(d, ellipsoid(x, y, z, 0.07, 0.055, 0, 0.05, 0.035, 0.034), 0.03);
      d = smin(d, sphere(x, y, z, 0.115, 0.052, 0, 0.012), 0.015);
      for (const s of [-1, 1]) d = smin(d, ellipsoid(x, y, z, 0.05, 0.095, 0.03 * s, 0.012, 0.025, 0.022), 0.008);
      d = Math.min(d, cone(x, y, z, -0.09, 0.03, 0, -0.17, 0.012, 0.04, 0.008, 0.004));
      d = Math.min(d, cone(x, y, z, -0.17, 0.012, 0.04, -0.24, 0.01, 0.0, 0.004, 0.0025));
      return d;
    },
    { x: -0.26, y: -0.01, z: -0.07 },
    { x: 0.15, y: 0.13, z: 0.08 },
    90,
  );
}

export function buildPower(): PowerSet {
  const root = new THREE.Group();
  root.name = 'v2-power';
  const D = V2.power.domains;
  const N = D.length;
  const medGeo = new THREE.CylinderGeometry(MED_R, MED_R * 1.04, 0.045, 64);
  const rimMat = brassMat(0.3);
  const meds = D.map((d, i) => {
    const a = (i / N) * Math.PI * 2 + Math.PI / 2 + Math.PI / N;
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * RING_R, 0, Math.sin(a) * RING_R);
    root.add(g);
    const body = new THREE.Mesh(medGeo, rimMat);
    body.position.y = 0.0225;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const tex = medallionTextures(d.icon as DomainIcon, d.label);
    const faceMat = new THREE.MeshStandardMaterial({ map: tex.map, emissiveMap: tex.glow, emissive: new THREE.Color(0.3, 0.55, 1.0), emissiveIntensity: 0, roughness: 0.5 });
    const face = new THREE.Mesh(new THREE.CircleGeometry(MED_R * 0.9, 64).rotateX(-Math.PI / 2), faceMat);
    face.position.y = 0.0456;
    // turn each face so its label reads from the camera side (+z)
    face.rotation.y = 0;
    g.add(face);
    return { g, faceMat, a };
  });
  // the human at the centre (the ape piece at evolve 1: the modern human, heroes/pieces-human.ts)
  const human = new Piece('ape');
  human.group.scale.setScalar(1.25);
  root.add(human.group);
  // beams: arcs from the human's brain to each medallion (additive, drawn on)
  human.update({ evolve: 1 });
  root.updateMatrixWorld(true);
  const head = root.worldToLocal(human.anchor('brain'));
  const beams = meds.map((m) => {
    // the beam lands on the medallion's rim nearest the human, so it never crosses the label
    const end = m.g.position.clone().multiplyScalar(1 - (MED_R * 0.95) / RING_R).add(new THREE.Vector3(0, 0.05, 0));
    const mid = head.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.55, 0));
    const curve = new THREE.QuadraticBezierCurve3(head.clone(), mid, end);
    const geo = new THREE.TubeGeometry(curve, 64, 0.011, 8);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uP: { value: 0 }, uA: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uP, uA; varying vec2 vUv; void main(){ if (vUv.x > uP) discard; float head = exp(-pow((vUv.x - uP) * 14.0, 2.0)); gl_FragColor = vec4(mix(vec3(0.05, 0.16, 0.6), vec3(0.6, 0.8, 1.6), head) * (0.6 + 0.4 * uA), 1.0); }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    root.add(mesh);
    return { mesh, mat };
  });
  // the animals at the far rim, each with its one skill
  const A = V2.power.animals;
  const beaver = new Piece('beaver');
  const bee = new THREE.Mesh(beeGeometry(), new THREE.MeshStandardMaterial({ color: 0xc69a3e, metalness: 0.7, roughness: 0.35 }));
  const mouse = new THREE.Mesh(mouseGeometry(), ivoryMat(0xe6dcc6, 0.4));
  bee.castShadow = mouse.castShadow = true;
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, transparent: true, opacity: 0.55, roughness: 0.2, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), wingMat);
    wing.scale.set(1.2, 0.5, 1);
    wing.rotation.set(-Math.PI / 2 + 0.3 * s, 0, 0.3 * s);
    wing.position.set(0.0, 0.125, 0.05 * s);
    bee.add(wing);
  }
  const animalPos = [new THREE.Vector3(-3.0, 0, -0.35), new THREE.Vector3(2.95, 0, -1.1), new THREE.Vector3(3.0, 0, 0.55)];
  const animalPosP = [new THREE.Vector3(-1.45, 0, -3.35), new THREE.Vector3(0.0, 0, -3.5), new THREE.Vector3(1.45, 0, -3.35)];
  const animalMeds: THREE.Group[] = [];
  const animals: THREE.Object3D[] = [beaver.group, bee, mouse];
  const scales = [1.15, 2.4, 2.3];
  const smallMeds = animals.map((o, i) => {
    o.position.copy(animalPos[i]);
    o.scale.setScalar(scales[i]);
    o.rotation.y = i === 0 ? 0.35 : i === 1 ? Math.PI + 0.5 : Math.PI - 0.35;
    root.add(o);
    const tex = medallionTextures(A[i].icon as DomainIcon, A[i].label, true);
    const mat = new THREE.MeshStandardMaterial({ map: tex.map, color: new THREE.Color(0.2, 0.11, 0.04), emissiveMap: tex.glow, emissive: new THREE.Color(1.0, 0.7, 0.35), emissiveIntensity: 1.8, roughness: 0.5 });
    const g = new THREE.Group();
    g.position.copy(animalPos[i]).add(new THREE.Vector3(0, 0, 0.6));
    const body = new THREE.Mesh(new THREE.CylinderGeometry(ANIMAL_MED_R, ANIMAL_MED_R * 1.04, 0.035, 48), rimMat);
    body.position.y = 0.0175;
    const face = new THREE.Mesh(new THREE.CircleGeometry(ANIMAL_MED_R * 0.9, 48).rotateX(-Math.PI / 2), mat);
    face.position.y = 0.0355;
    g.add(body, face);
    root.add(g);
    animalMeds.push(g);
    return g;
  });
  void smallMeds;
  // the caption engraved on the board, nearest the camera
  const cap1 = text3d(V2.power.cap1, { font: 'display', size: 0.26, color: 0x18140f, lit: false, letterSpacing: 0.03 });
  cap1.rotation.x = -Math.PI / 2;
  cap1.position.set(0, 0.002, 2.48);
  root.add(cap1);
  // (unlit ink: as lit type it washed out to a pale blue on the paper, 2.2:1, and this line is what "special power" means)
  const cap2 = text3d(V2.power.cap2, { font: 'monoMed', size: 0.075, color: 0x16307e, lit: false, letterSpacing: 0.04, maxWidth: 3.6, align: 'center' });
  cap2.rotation.x = -Math.PI / 2;
  cap2.position.set(0, 0.002, 2.78);
  root.add(cap2);

  const capGroup = new THREE.Group();
  root.add(capGroup);
  const pose = (p: PowerPose) => {
    // layout per aspect: the animals beside the ring (16:9) or above it (9:16); the caption narrower in 9:16
    animals.forEach((o, i) => {
      const at = (p.portrait ? animalPosP : animalPos)[i];
      o.position.copy(at);
      animalMeds[i].position.copy(at).add(new THREE.Vector3(0, 0, 0.6));
    });
    cap1.scale.setScalar(p.portrait ? 1.0 : 1);
    cap2.scale.setScalar(p.portrait ? 1.42 : 1.12);
    human.update({ time: p.t, evolve: 1, brain: Math.min(1, p.lit / N + p.glow * 0.3), glow: p.glow });
    beaver.update({ time: p.t, glow: 0 });
    meds.forEach((m, i) => {
      const k = Math.max(0, Math.min(1, p.lit - i));
      // lit: the ivory face turns to deep blue enamel and its engraving glows
      m.faceMat.color.setRGB(1, 1, 1).lerp(new THREE.Color(0.06, 0.09, 0.2), k);
      m.faceMat.emissiveIntensity = 2.2 * k + 2.0 * p.flash * (k > 0.99 ? 1 : 0);
      const b = beams[i];
      b.mat.uniforms.uP.value = Math.min(1, k * 1.4);
      b.mat.uniforms.uA.value = k > 0 ? 1 - 0.45 * Math.max(0, k * 1.4 - 1) / 0.4 : 0;
      b.mesh.visible = k > 0;
    });
    (cap1 as any).fillOpacity = p.cap1;
    (cap2 as any).fillOpacity = p.cap2;
  };
  return { root, pose, count: N, medAt: (i) => meds[i].g.position.clone(), animalsAt: animalPos };
}
export type { Text3D };
