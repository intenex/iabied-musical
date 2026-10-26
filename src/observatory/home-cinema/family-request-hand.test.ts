import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createHomeRequestHand } from './family.ts';

test('one retained hand extends continuously and its final fingertip lands on the tablet target', () => {
  const parent = new THREE.Group(), skin = new THREE.MeshStandardMaterial(), nail = new THREE.MeshStandardMaterial();
  const hand = createHomeRequestHand(parent, skin, nail);
  const index = hand.group.getObjectByName('Index finger') as THREE.Mesh<THREE.TubeGeometry>;
  const positions = index.geometry.attributes.position as THREE.BufferAttribute;
  const array = positions.array;
  const geometry = index.geometry, normals = geometry.attributes.normal;
  const originalMeshes: THREE.Mesh[] = [], originalGeometry: THREE.BufferGeometry[] = [], originalMaterials: (THREE.Material | THREE.Material[])[] = [];
  hand.group.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    originalMeshes.push(object); originalGeometry.push(object.geometry); originalMaterials.push(object.material);
  });
  const count = originalMeshes.length;
  const ringCenter = () => {
    const result = new THREE.Vector3();
    const radialSegments = geometry.parameters.radialSegments;
    const offset = geometry.parameters.tubularSegments * (radialSegments + 1);
    for (let i = 0; i < radialSegments; i++) result.add(new THREE.Vector3().fromBufferAttribute(positions, offset + i));
    return result.divideScalar(radialSegments);
  };
  const start = ringCenter();
  let previous = new Float32Array(array);
  for (let step = 0; step <= 1000; step++) {
    hand.point(step / 1000);
    assert.equal(index.geometry, geometry);
    assert.equal(index.geometry.attributes.position, positions);
    assert.equal(positions.array, array);
    assert.equal(index.geometry.attributes.normal, normals);
    assert.ok(Array.from(array).every(Number.isFinite));
    let biggestChange = 0;
    for (let i = 0; i < array.length; i++) biggestChange = Math.max(biggestChange, Math.abs(array[i] - previous[i]));
    assert.ok(biggestChange < .0001);
    previous = new Float32Array(array);
  }
  assert.ok(ringCenter().z > start.z + .05);
  assert.ok(ringCenter().distanceTo(hand.pointTip) < 1e-7);
  // The former rest/point visibility threshold no longer changes the object,
  // geometry, materials, topology or fingertip position discontinuously.
  hand.point(.989999);
  const before = ringCenter();
  hand.point(.990001);
  assert.ok(ringCenter().distanceTo(before) < .000001);
  hand.point(1);
  let meshIndex = 0;
  hand.group.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    assert.equal(object, originalMeshes[meshIndex]);
    assert.equal(object.geometry, originalGeometry[meshIndex]);
    assert.equal(object.material, originalMaterials[meshIndex]);
    assert.equal(object.visible, true);
    meshIndex++;
  });
  assert.equal(meshIndex, count);

  const tablet = new THREE.Matrix4().compose(new THREE.Vector3(-.55, 1.237, 1.06), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.10, 0, 0)), new THREE.Vector3(1, 1, 1));
  const target = new THREE.Vector3(.17, .0355, .075).applyMatrix4(tablet);
  const orientation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, .18).normalize());
  hand.group.position.copy(target).sub(hand.pointTip.clone().applyQuaternion(orientation));
  hand.group.quaternion.copy(orientation);
  parent.updateMatrixWorld(true);
  assert.ok(ringCenter().applyMatrix4(hand.group.matrixWorld).distanceTo(target) < 1e-7);

  // The factory and articulation borrow both materials; only this test owns
  // their disposal. Runtime scene disposal continues to own retained meshes.
  const geometries = new Set(originalGeometry);
  for (const retained of geometries) retained.dispose();
  skin.dispose(); nail.dispose();
});
