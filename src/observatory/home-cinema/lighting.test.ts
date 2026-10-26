import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createHomeFamily } from './family.ts';
import { settledFamilyPerformanceTime } from './family-performance-model.ts';
import { createHomeTabletLight, homeLightingCue } from './lighting.ts';

test('the finite tablet cue precedes shelter, then holds without a late pulse or replay', () => {
  const cue = (chapter: number, elapsed: number) => homeLightingCue({ chapter, elapsed });
  for (const chapter of [0, 1, 4]) for (const elapsed of [0, .42, 1.15, 4.8, 1000]) {
    assert.equal(cue(chapter, elapsed).tabletRadiance, 0);
    assert.equal(cue(chapter, elapsed).screenEmission, 0);
  }
  assert.deepEqual(cue(2, 0), cue(1, 1000), 'intrusion begins in the same light as the useful-system beat');
  assert.ok(cue(2, .42).tabletRadiance > cue(2, 3).tabletRadiance * 1.5, 'first notice leads before faces and contact take priority');
  assert.deepEqual(cue(2, 3), cue(3, 0), 'the request starts in the held reaction light');
  for (const chapter of [2, 3]) {
    const held = cue(chapter, settledFamilyPerformanceTime(chapter));
    assert.deepEqual(cue(chapter, 1000), held);
    assert.deepEqual(cue(chapter, settledFamilyPerformanceTime(chapter) + .001), held, 'resuming a selected held pose does not replay first notice');
  }
  const first = cue(2, .6);
  cue(4, 100); cue(3, 9); cue(0, 0);
  assert.deepEqual(cue(2, .6), first, 'arbitrary seeks do not retain lighting history');
  let previous = cue(2, 0);
  for (let i = 1; i <= 600; i++) {
    const current = cue(2, i / 100);
    for (const [key, value] of Object.entries(current)) {
      assert.ok(Number.isFinite(value) && value >= 0);
      assert.ok(Math.abs(value - previous[key as keyof typeof previous]) < .45, 'no single-frame flash in the recognition envelope');
    }
    assert.ok(current.tabletRadiance <= 12 && current.screenEmission <= .66);
    previous = current;
  }
  for (const bad of [NaN, Infinity, -Infinity, -100]) assert.deepEqual(cue(2, bad), cue(2, 0));
});

function makeFamily() {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  try { return createHomeFamily(); }
  finally { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); }
}

function dispose(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    }
  });
  geometries.forEach(value => value.dispose()); materials.forEach(value => value.dispose()); textures.forEach(value => value.dispose());
}

test('one retained no-shadow emitter follows the real glass surface and upward normal through every chapter', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  const scene = new THREE.Scene(), carrier = new THREE.Group();
  carrier.position.set(.12, -.08, .24); carrier.rotation.set(.08, -.13, .04); carrier.scale.setScalar(1.15);
  scene.add(carrier); carrier.add(family.group);
  const glass = family.group.getObjectByName('Recessed tablet glass') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  const geometry = glass.geometry, material = glass.material;
  const transform = { position: glass.position.toArray(), quaternion: glass.quaternion.toArray(), scale: glass.scale.toArray() };
  const tablet = createHomeTabletLight(family.group), light = tablet.light;
  scene.add(light);
  const expectedPosition = new THREE.Vector3(), expectedNormal = new THREE.Vector3(), actualNormal = new THREE.Vector3();
  const samples = [[0, 0], [1, 4], [2, 0], [2, .42], [2, 1.15], [2, 4.8], [2, 10], [3, 0], [3, 1.85], [3, 12], [4, 5]];
  for (const [chapter, elapsed] of samples) {
    family.update({ chapter, elapsed, time: elapsed, settle: 1, motion: true, stopRequested: chapter === 3, requestElapsed: chapter === 3 ? elapsed : 0 });
    const cue = homeLightingCue({ chapter, elapsed }); tablet.update(cue);
    expectedPosition.set(0, .0035, 0).applyMatrix4(glass.matrixWorld);
    expectedNormal.set(0, 1, 0).transformDirection(glass.matrixWorld);
    actualNormal.set(0, 0, -1).applyQuaternion(light.quaternion);
    assert.ok(light.position.distanceTo(expectedPosition) < 1e-12, 'emitter is attached to the current physical glass, not a fixed world guess');
    assert.ok(actualNormal.dot(expectedNormal) > 1 - 1e-12, 'front of the rectangle shines out of the screen toward the receiving hand and lower face');
    assert.ok(Math.abs(light.width - .537 * 1.15) < 1e-12 && Math.abs(light.height - .325 * 1.15) < 1e-12, 'emitter retains actual glass dimensions and world scale');
    assert.equal(light.parent, scene); assert.equal(light.visible, true); assert.equal(light.castShadow, false);
    assert.equal(light.intensity, cue.tabletRadiance); assert.equal(material.emissiveIntensity, cue.screenEmission);
    assert.equal(glass.geometry, geometry); assert.equal(glass.material, material);
    assert.deepEqual({ position: glass.position.toArray(), quaternion: glass.quaternion.toArray(), scale: glass.scale.toArray() }, transform);
    assert.equal(scene.children.filter(object => object instanceof THREE.RectAreaLight).length, 1, 'no light or mesh is allocated during update');
    assert.equal(light.children.length, 0);
  }
  assert.equal(light.intensity, 0, 'the empty-table beat clears the tablet source');
});
