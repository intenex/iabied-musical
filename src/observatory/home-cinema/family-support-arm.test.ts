import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createHomeFamily } from './family.ts';

type Family = ReturnType<typeof createHomeFamily>;
type Frame = Parameters<Family['update']>[0];

function makeFamily() {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } });
  try { return createHomeFamily(); }
  finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  }
}

function disposeFamily(family: Family) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  family.group.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    }
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  textures.forEach(texture => texture.dispose());
}

// These are averages of the actual rendered sleeve rings, excluding their
// duplicate seam vertex. No authored joint or arm-solver value is consulted.
function ringCenters(sleeve: THREE.Mesh<THREE.BufferGeometry>) {
  const positions = sleeve.geometry.attributes.position, uv = sleeve.geometry.attributes.uv;
  const rings = new Map<number, { center: THREE.Vector3; count: number }>();
  for (let index = 0; index < positions.count; index++) {
    if (uv.getX(index) >= 1 - 1e-7) continue;
    const key = uv.getY(index);
    let ring = rings.get(key);
    if (!ring) { ring = { center: new THREE.Vector3(), count: 0 }; rings.set(key, ring); }
    ring.center.x += positions.getX(index); ring.center.y += positions.getY(index); ring.center.z += positions.getZ(index); ring.count++;
  }
  return [...rings].sort(([a], [b]) => a - b).map(([t, ring]) => {
    assert.ok(ring.count >= 8, 'Every physical sleeve ring retains its full cross-section');
    return { t, center: ring.center.divideScalar(ring.count).applyMatrix4(sleeve.matrixWorld) };
  });
}

test('the actual supporting sleeve keeps credible upper and forearm lengths throughout invitation, reassurance and return', t => {
  const family = makeFamily(); t.after(() => disposeFamily(family));
  const object = family.group.getObjectByName('Parent · right sleeve');
  assert.ok(object instanceof THREE.Mesh);
  const sleeve = object as THREE.Mesh<THREE.BufferGeometry>;
  const frames: Frame[] = [];
  const add = (chapter: number, elapsed: number, requestElapsed = 0, stopRequested = false) => frames.push({
    chapter, elapsed, time: elapsed, settle: 1, motion: true, stopRequested, requestElapsed,
  });
  // Include the pre-invitation recoil, which reaches farther than the later
  // supported look-up. Then sample the complete invitation and first return.
  for (const chapter of [0, 1]) for (const elapsed of [0, .7, 1.12, 1.4, 2.1, 3.3, 5.8, 14]) add(chapter, elapsed);
  for (let index = 0; index <= 150; index++) add(2, index * .08);
  for (const elapsed of [14, 22.2, 29.8, 46, 62.9, 80]) add(2, elapsed);
  for (const elapsed of [0, 1.12, 1.85, 2.6, 5.8, 14, 42.8]) add(3, elapsed);
  // The request clock and story clock are deliberately independent, as they
  // are when the visitor waits before pressing the tablet's stop square.
  for (let index = 0; index <= 260; index++) add(3, 42.8 + index * .25, index * .25, true);
  add(3, 238, 36.7, true); add(3, 239.4, 38.1, true);

  let minimumUpper = Infinity, maximumUpper = 0, minimumFore = Infinity, maximumFore = 0;
  for (const frame of frames) {
    family.update(frame); family.group.updateMatrixWorld(true);
    const rings = ringCenters(sleeve), shoulder = rings[0].center, wrist = rings.at(-1)!.center;
    const elbow = rings.find(ring => Math.abs(ring.t - .5) < 1e-7)!.center;
    const upper = shoulder.distanceTo(elbow), fore = elbow.distanceTo(wrist), reach = shoulder.distanceTo(wrist);
    const label = `chapter=${frame.chapter}, t=${frame.elapsed}, request=${frame.requestElapsed}`;
    // Yarn folds move the ring centroid by under 3mm. They cannot account for
    // a changing limb length or the former metre-long forearm behind the head.
    assert.ok(Math.abs(upper - .45) < .003, `Upper arm stays within its physical length at ${label}: ${upper}`);
    assert.ok(Math.abs(fore - .42) < .003, `Forearm stays within its physical length at ${label}: ${fore}`);
    assert.ok(reach < .87, `The hand never demands a reach beyond both limb lengths at ${label}: ${reach}`);
    let curve = 0;
    for (let index = 1; index < rings.length; index++) curve += rings[index - 1].center.distanceTo(rings[index].center);
    assert.ok(curve < .885, `The actual curved sleeve keeps its overall length at ${label}: ${curve}`);
    minimumUpper = Math.min(minimumUpper, upper); maximumUpper = Math.max(maximumUpper, upper);
    minimumFore = Math.min(minimumFore, fore); maximumFore = Math.max(maximumFore, fore);
  }
  assert.ok(maximumUpper - minimumUpper < .003, 'The upper sleeve cannot lengthen to preserve an old wrist path');
  assert.ok(maximumFore - minimumFore < .003, 'The forearm cannot grow as the child unfolds');
});
