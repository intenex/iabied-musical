import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { updateDeformedNormals } from './deformed-normals.ts';
import { createHomeFamily } from './family.ts';

function bytes(array: ArrayBufferView) {
  return new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
}

function matchesThree(geometry: THREE.BufferGeometry, label: string) {
  const reference = geometry.clone();
  reference.computeVertexNormals();
  const position = geometry.attributes.position, positions = new Uint8Array(bytes(position.array));
  const normal = geometry.attributes.normal;
  updateDeformedNormals(geometry);
  assert.deepEqual(bytes(geometry.attributes.normal.array), bytes(reference.attributes.normal.array), `${label}: exact normal bytes`);
  assert.deepEqual(bytes(position.array), positions, `${label}: positions remain unchanged`);
  if (normal && normal.count === position.count) assert.equal(geometry.attributes.normal, normal, `${label}: retain the normal buffer`);
  reference.dispose();
}

test('retained normal calculation matches Three through cancellation, closed tips, zero area, and Uint32 indices', () => {
  const positions = new Float32Array(289 * 3);
  for (let i = 0; i < positions.length; i++) positions[i] = Math.sin(i * 12.9898) * (i % 7 === 0 ? 1e-4 : 1);
  positions.set([-0, 0, -0, 0, 0, 0], 0);
  const indices: number[] = [0, 0, 1, 0, 1, 1];
  for (let i = 0; i < 800; i++) {
    const a = i % 289, b = (i * 17 + 3) % 289, c = (i * 43 + 7) % 289;
    indices.push(a, b, c);
    if (i % 3 === 0) indices.push(a, c, b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
  matchesThree(geometry, 'first allocation');
  positions[123] += .0123;
  matchesThree(geometry, 'retained update');
  geometry.dispose();
});

test('other supported Three layouts retain its normal behavior', () => {
  const interleaved = new THREE.BufferGeometry();
  interleaved.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Float32Array([0, 0, 0, 9, 1, 0, 0, 9, 0, 1, 0, 9]), 4), 3, 0));
  interleaved.setIndex([0, 1, 2]);
  matchesThree(interleaved, 'interleaved');
  const nonIndexed = new THREE.PlaneGeometry(1, 1).toNonIndexed();
  matchesThree(nonIndexed, 'non indexed');
  const doublePrecision = new THREE.BufferGeometry();
  doublePrecision.setAttribute('position', new THREE.BufferAttribute(new Float64Array([0, 0, 0, 1, 0, .1, 0, 1, 0]), 3));
  doublePrecision.setIndex([0, 1, 2]);
  matchesThree(doublePrecision, 'double precision');
  for (const geometry of [interleaved, nonIndexed, doublePrecision]) geometry.dispose();
});

test('real moving family geometries keep exact Three normals through requests, holds, and replay', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  let family: ReturnType<typeof createHomeFamily>;
  try { family = createHomeFamily(); }
  finally { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); }
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  family.group.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    }
  });
  t.after(() => { geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose()); textures.forEach(texture => texture.dispose()); });
  let checked = 0;
  for (const [chapter, elapsed, requestElapsed] of [[0, 0, 0], [0, 3.22, 0], [1, 7.5, 0], [2, 12.3, 0], [3, 28.8, 0], [3, 7.5, .08], [3, 7.5, .7], [3, 7.5, 2.4], [1, 5.2, 0], [0, .7, 0], [0, .7, 0]]) {
    family.update({ chapter, elapsed, time: elapsed, requestElapsed, stopRequested: requestElapsed > 0, settle: 1, motion: true });
    for (const geometry of geometries) {
      const position = geometry.attributes.position;
      if (!(position instanceof THREE.BufferAttribute) || position.usage !== THREE.DynamicDrawUsage) continue;
      // Face patches share a master normal buffer. Compare each retained
      // indexed layout independently against Three on the same current pose.
      const candidate = geometry.clone();
      matchesThree(candidate, `chapter ${chapter}, elapsed ${elapsed}, request ${requestElapsed}`);
      candidate.dispose(); checked++;
    }
  }
  assert.ok(checked > 250, 'exercise the real cloth, sleeve, hand, brow, lid, mouth, and skin layouts');
});
