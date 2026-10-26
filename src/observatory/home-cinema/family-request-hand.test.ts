import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createHomeFamily, createHomeRequestHand } from './family.ts';

type Family = ReturnType<typeof createHomeFamily>;
type Mesh = THREE.Mesh<THREE.BufferGeometry>;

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

function namedMesh(root: THREE.Object3D, name: string): Mesh {
  const value = root.getObjectByName(name); assert.ok(value instanceof THREE.Mesh, name); return value as Mesh;
}

function pose(family: Family, chapter: number, elapsed: number) {
  family.update({ chapter, elapsed, time: elapsed, settle: 1, motion: true, stopRequested: chapter === 3, requestElapsed: 0 });
  family.group.updateMatrixWorld(true);
}

// The witnesses below inspect actual indexed triangles. Cuff/palm names and
// mathematical pad anchors cannot certify these added wrist/thenar surfaces.
function volumeWitness(surface: Mesh) {
  const positions = surface.geometry.attributes.position, indices = surface.geometry.index!;
  const triangles: THREE.Triangle[] = [];
  for (let offset = 0; offset < indices.count; offset += 3) {
    const triangle = new THREE.Triangle(...[0, 1, 2].map(side => new THREE.Vector3().fromBufferAttribute(positions, indices.getX(offset + side))) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]);
    if (triangle.getArea() > 1e-12) triangles.push(triangle);
  }
  const inverse = surface.matrixWorld.clone().invert(), point = new THREE.Vector3(), hit = new THREE.Vector3();
  const ray = new THREE.Ray(point, new THREE.Vector3(.731, .413, .544).normalize());
  const bounds = new THREE.Box3().setFromBufferAttribute(positions as THREE.BufferAttribute);
  return (worldPoint: THREE.Vector3) => {
    point.copy(worldPoint).applyMatrix4(inverse);
    if (!bounds.containsPoint(point)) return false;
    const distances: number[] = [];
    for (const triangle of triangles) if (ray.intersectTriangle(triangle.a, triangle.b, triangle.c, false, hit)) distances.push(point.distanceTo(hit));
    distances.sort((a, b) => a - b);
    return distances.filter((distance, index) => index === 0 || distance - distances[index - 1] > 1e-6).length % 2 === 1;
  };
}

function surfaceSamples(surface: Mesh) {
  const positions = surface.geometry.attributes.position, indices = surface.geometry.index!;
  const points = Array.from(new Set(indices.array), index => new THREE.Vector3().fromBufferAttribute(positions, index).applyMatrix4(surface.matrixWorld));
  for (let offset = 0; offset < indices.count; offset += 3) {
    const center = new THREE.Vector3();
    for (let side = 0; side < 3; side++) center.add(new THREE.Vector3().fromBufferAttribute(positions, indices.getX(offset + side)));
    points.push(center.divideScalar(3).applyMatrix4(surface.matrixWorld));
  }
  return points;
}

function renderedMeshes(root: THREE.Object3D) {
  for (let ancestor = root.parent; ancestor; ancestor = ancestor.parent) if (!ancestor.visible) return [];
  const meshes: Mesh[] = [];
  root.traverseVisible(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    if (materials.some(material => material.visible)) meshes.push(object as Mesh);
  });
  return meshes;
}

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
  for (let step = 999; step >= 0; step--) {
    hand.point(step / 1000);
    assert.equal(index.geometry.attributes.position, positions);
    assert.equal(index.geometry.attributes.normal, normals);
    for (let i = 0; i < array.length; i++) assert.ok(Math.abs(array[i] - previous[i]) < .0001);
    previous = new Float32Array(array);
  }
  assert.ok(ringCenter().distanceTo(start) < 1e-7, 'rewinding restores the same physical rest fingertip');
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

test('the broad wrist foundation is a closed outward skin volume that joins the palm and thumb', t => {
  const parent = new THREE.Group(), skin = new THREE.MeshStandardMaterial(), nail = new THREE.MeshStandardMaterial();
  const hand = createHomeRequestHand(parent, skin, nail); parent.updateMatrixWorld(true);
  t.after(() => dispose(parent));
  const wrist = namedMesh(hand.group, 'Wrist into palm'), palm = namedMesh(hand.group, 'Sculpted palm');
  const positions = wrist.geometry.attributes.position, indices = wrist.geometry.index!;
  const vertices = new Map<string, number>(), welded: number[] = [], edges = new Map<string, number>();
  for (let index = 0; index < positions.count; index++) {
    const key = [positions.getX(index), positions.getY(index), positions.getZ(index)].map(value => Math.round(value * 1e7)).join(',');
    if (!vertices.has(key)) vertices.set(key, vertices.size);
    welded.push(vertices.get(key)!);
  }
  let signedVolume = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), cross = new THREE.Vector3();
  for (let offset = 0; offset < indices.count; offset += 3) {
    const ids = [0, 1, 2].map(side => indices.getX(offset + side));
    a.fromBufferAttribute(positions, ids[0]); b.fromBufferAttribute(positions, ids[1]); c.fromBufferAttribute(positions, ids[2]);
    if (new THREE.Triangle(a, b, c).getArea() < 1e-12) continue;
    signedVolume += a.dot(cross.crossVectors(b, c)) / 6;
    for (let side = 0; side < 3; side++) {
      const edge = [welded[ids[side]], welded[ids[(side + 1) % 3]]].sort((a, b) => a - b).join(',');
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    }
  }
  assert.ok(signedVolume > 0, 'the new closed skin faces outward');
  assert.ok([...edges.values()].every(count => count === 2), 'every nondegenerate wrist edge has two incident faces, including both closed ends');
  const inWrist = volumeWitness(wrist), inPalm = volumeWitness(palm);
  for (const z of [-.03, 0, .025, .05, .075, .10]) assert.ok(inWrist(new THREE.Vector3(0, 0, z)), 'a continuous solid bridge connects the cuff to the finger roots');
  assert.ok(inWrist(new THREE.Vector3(.055, 0, 0)) && inWrist(new THREE.Vector3(0, .05, 0)), 'the cuff is backed by broad real skin, not the former narrow flat wrist');
  for (const name of ['Index finger', 'Middle finger', 'Ring finger', 'Little finger', 'Thumb · separate opposing digit']) {
    const digit = namedMesh(hand.group, name), positions = digit.geometry.attributes.position;
    const radialSegments = (digit.geometry as THREE.TubeGeometry).parameters.radialSegments;
    const center = new THREE.Vector3();
    for (let side = 0; side < radialSegments; side++) center.add(new THREE.Vector3().fromBufferAttribute(positions, side));
    center.divideScalar(radialSegments).applyMatrix4(digit.matrixWorld);
    assert.ok(inWrist(center) || inPalm(center), `${name} starts inside joined palm/wrist skin`);
  }
});

test('the actual request-hand surface clears the tablet glass through extension and rewind', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  const hand = family.group.getObjectByName('Parent · resting left hand')!, tablet = family.group.getObjectByName('Family tablet · request interface')!;
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), origin = new THREE.Vector3();
  for (const elapsed of [0, .7, 1.2, 1.5, 1.65, 1.85, 2.6, 5.8, 1.65, 1.5, 1.2, .7, 0]) {
    pose(family, 3, elapsed);
    // Three.Raycaster intentionally ignores visibility. Supply only meshes
    // whose complete ancestor chain is rendered, including the real enclosure.
    const tabletSurfaces = renderedMeshes(tablet);
    assert.ok(tabletSurfaces.includes(namedMesh(tablet, 'Recessed tablet glass')));
    assert.ok(tabletSurfaces.includes(namedMesh(tablet, 'Rounded aluminum tablet enclosure')));
    assert.ok(!tabletSurfaces.includes(namedMesh(tablet, 'Stop request square · physical tap target')));
    for (const object of renderedMeshes(hand)) {
      for (const point of surfaceSamples(object)) {
        origin.set(point.x, 2, point.z); ray.set(origin, down);
        const glass = ray.intersectObjects(tabletSurfaces, false)[0];
        if (!glass || glass.point.y < 1.22) continue;
        assert.ok(point.y >= glass.point.y, `${object.name} clears actual rendered tablet triangles at t=${elapsed}: ${point.y - glass.point.y}`);
      }
    }
  }
});

test('the extended index pad physically meets visible glass inside the stop footprint through held taps and rewind', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  const hand = family.group.getObjectByName('Parent · resting left hand')!;
  const index = namedMesh(hand, 'Index finger');
  const tablet = family.group.getObjectByName('Family tablet · request interface')!;
  const glass = namedMesh(tablet, 'Recessed tablet glass');
  const stop = namedMesh(family.group, 'Stop request square · physical tap target');
  stop.geometry.computeBoundingBox();
  const footprint = stop.geometry.boundingBox!, inFootprint = new THREE.Vector3(), inverseStop = new THREE.Matrix4();
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), origin = new THREE.Vector3();
  for (const elapsed of [1.5, 1.65, 1.7, 1.75, 1.8, 1.835, 1.84, 1.85, 2.37, 10, 60, 10, 2.37, 1.85, 1.835, 1.8, 1.75, 1.65]) {
    pose(family, 3, elapsed);
    const surfaces = renderedMeshes(tablet);
    assert.ok(surfaces.includes(glass) && !surfaces.includes(stop), 'the witness uses visible glass and excludes the hidden raised graphic');
    inverseStop.copy(stop.matrixWorld).invert();
    let closestPadGap = Infinity;
    for (const point of surfaceSamples(index)) {
      // The hidden square supplies only its X/Z footprint. All surface hits
      // and distances below come from the actually rendered glass triangles.
      inFootprint.copy(point).applyMatrix4(inverseStop);
      if (inFootprint.x < footprint.min.x || inFootprint.x > footprint.max.x || inFootprint.z < footprint.min.z || inFootprint.z > footprint.max.z) continue;
      origin.set(point.x, 2, point.z); ray.set(origin, down);
      const target = ray.intersectObject(glass, false)[0];
      if (!target) continue;
      const gap = point.y - target.point.y;
      assert.ok(gap >= 0, `the actual distal pad does not enter visible glass at t=${elapsed}: ${gap}`);
      closestPadGap = Math.min(closestPadGap, gap);
    }
    if (elapsed >= 1.835) assert.ok(closestPadGap <= .001, `the actual indexed pad meets visible glass within1mm at t=${elapsed}: ${closestPadGap}`);
  }
});

test('all added wrist, thumb and finger surfaces stay outside real receiving cloth', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  const pairs = [['Parent · protective right hand', 'Child · knitted sea-glass sweater'], ['Child · left hand', 'Parent · shaped ochre cardigan']];
  for (const [chapter, elapsed] of [[2, 2.04], [2, 2.24], [2, 2.44], [2, 2.64], [2, 3.3], [2, 5.8], [3, 1.85], [3, 5.8]]) {
    pose(family, chapter, elapsed);
    for (const [handName, clothName] of pairs) {
      const hand = family.group.getObjectByName(handName)!;
      const isInsideCloth = volumeWitness(namedMesh(family.group, clothName));
      hand.traverse(object => {
        if (!(object instanceof THREE.Mesh) || object.name === 'Sculpted palm' || object.name === 'Tiny matte fingernail') return;
        for (const point of surfaceSamples(object as Mesh)) assert.ok(!isInsideCloth(point), `${handName} ${object.name} actual surface remains outside ${clothName} at chapter=${chapter}, t=${elapsed}`);
      });
    }
  }
});

test('the protective wrist closes behind the actual cuff mouth as its forearm turns', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  const hand = family.group.getObjectByName('Parent · protective right hand')!;
  const wrist = namedMesh(hand, 'Wrist into palm');
  const cuffFrame = family.group.getObjectByName('Parent · right sleeve · ribbed cuff frame')!;
  const cuff = namedMesh(cuffFrame, 'Parent · right sleeve · shaped rib-knit cuff');
  const positions = wrist.geometry.attributes.position, normals = wrist.geometry.attributes.normal;
  const originalPositions = positions.array, originalNormals = normals.array;
  const proximal = new THREE.Vector3(), point = new THREE.Vector3();
  let narrowestMouthRadius = Infinity;
  const cuffPositions = cuff.geometry.attributes.position;
  for (let index = 0; index < cuffPositions.count; index++) {
    // Cuff geometry is a lathe around Y, rotated into this frame's Z axis.
    narrowestMouthRadius = Math.min(narrowestMouthRadius, Math.hypot(cuffPositions.getX(index), cuffPositions.getZ(index)));
  }
  assert.ok(narrowestMouthRadius > .039 && narrowestMouthRadius < .045, 'actual protective cuff triangles gather into the fitted43mm wrist mouth');
  for (const [chapter, elapsed] of [[0, 5.2], [2, 2.04], [2, 2.64], [2, 3.3], [2, 5.8], [3, 5.8], [3, 238.7], [2, 3.3], [0, 5.2]]) {
    pose(family, chapter, elapsed);
    assert.equal(wrist.geometry.attributes.position, positions);
    assert.equal(positions.array, originalPositions); assert.equal(normals.array, originalNormals);
    proximal.fromBufferAttribute(positions, 0).applyMatrix4(wrist.matrixWorld); cuffFrame.worldToLocal(proximal);
    assert.ok(proximal.z < -.02, 'the closed proximal skin pole is buried at least20mm behind the cuff frame, never exposed at its opening');
    assert.ok(Math.hypot(proximal.x, proximal.y) < narrowestMouthRadius * .55, 'the proximal skin end stays safely within the real cuff radius');
    for (let side = 1; side <= 16; side++) {
      point.fromBufferAttribute(positions, side).applyMatrix4(wrist.matrixWorld); cuffFrame.worldToLocal(point);
      assert.ok(point.distanceTo(proximal) < 1e-7, 'every retained proximal ring vertex closes to the same buried pole');
    }
  }
  pose(family, 2, 2.64);
  const directPositions = new Float32Array(positions.array), directNormals = new Float32Array(normals.array);
  pose(family, 2, 2.64 - 1e-9); pose(family, 2, 2.64);
  assert.deepEqual(positions.array, directPositions, 'nearby timestamp replay restores byte-identical wrist positions');
  assert.deepEqual(normals.array, directNormals, 'nearby timestamp replay restores byte-identical wrist normals');
});
