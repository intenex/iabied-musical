import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createHomeWorld } from './world.ts';
import { HOME_RESOURCE_CUT, homeShot } from './camera.ts';
import { settledFamilyPerformanceTime } from './family-performance-model.ts';

const aspects = [691.421875 / 416.8828125, 356 / 296.6640625];
const object = (root: THREE.Object3D, name: string) => {
  const result = root.getObjectByName(name); assert.ok(result, name); return result;
};
function view(time: number, aspect: number) {
  const shot = homeShot(2, time), result = new THREE.PerspectiveCamera(shot.lens, aspect, .1, 100);
  result.position.set(...shot.eye); result.lookAt(...shot.target); result.updateMatrixWorld(); return result;
}
function projectedGeometry(root: THREE.Object3D, camera: THREE.PerspectiveCamera) {
  const bounds = new THREE.Box3();
  root.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    const positions = child.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) bounds.expandByPoint(new THREE.Vector3().fromBufferAttribute(positions, i).applyMatrix4(child.matrixWorld).project(camera));
  });
  return bounds;
}

test('resource insert frames the actual complete inlet, continuous pipe and pump at desktop and phone, including the held selection', () => {
  const world = createHomeWorld();
  world.update({ chapter: 2, time: 4, settle: 1, stopRequested: false }); world.group.updateMatrixWorld(true);
  for (const time of [HOME_RESOURCE_CUT, 2.6, settledFamilyPerformanceTime(2), 30, 1000]) for (const aspect of aspects) {
    const camera = view(time, aspect);
    for (const name of ['river-water-intake', 'continuous-river-to-machine-feed', 'operating-river-pump']) {
      const bounds = projectedGeometry(object(world.group, name), camera), size = bounds.getSize(new THREE.Vector3());
      assert.ok(bounds.min.x > -.9 && bounds.max.x < .9 && bounds.min.y > -.9 && bounds.max.y < .9 && bounds.min.z > -1 && bounds.max.z < 1, `${name}: complete geometry survives ${aspect} crop at ${time}`);
      assert.ok(size.x > .16 && size.y > .2, 'each causal object occupies a substantial delivered-frame dimension');
    }
    const feed = projectedGeometry(object(world.group, 'continuous-river-to-machine-feed'), camera).getSize(new THREE.Vector3());
    assert.ok(feed.y > 1, 'the resource connection occupies over half the delivered frame height');
    // The contact, not just the projected centre, must remain visible through
    // the built room. A high camera alone does not prove clearance over a sill.
    for (const point of [[1.4, .32, -8.7], [.98, 1.42, -6.83], [1.7, 2.52, -6.9], [1.5, 0, -6.7]]) {
      const target = new THREE.Vector3(...point as [number, number, number]);
      const ray = new THREE.Raycaster(camera.position, target.clone().sub(camera.position).normalize(), 0, camera.position.distanceTo(target));
      assert.equal(ray.intersectObject(object(world.group, 'handmade-kitchen'), true).length, 0, 'room/sill cannot hide a causal landmark');
    }
  }
});

test('whole visible scene leaves real wet water, the intake, pump and dry branch unobstructed', () => {
  const world = createHomeWorld();
  world.update({ chapter: 2, time: 4, settle: 1, stopRequested: false }); world.group.updateMatrixWorld(true);
  const visible: THREE.Object3D[] = [];
  world.group.traverseVisible(child => { if (child instanceof THREE.Mesh) visible.push(child); });
  const water = object(world.group, 'living-upstream-water') as THREE.Mesh;
  const bed = object(world.group, 'exposed-downstream-riverbed') as THREE.Mesh;
  const stones = object(world.group, 'stones-emerging-from-the-drained-channel');
  const middle = (mesh: THREE.Mesh, section: number) => {
    const positions = mesh.geometry.getAttribute('position');
    return new THREE.Vector3().fromBufferAttribute(positions, section * 2)
      .add(new THREE.Vector3().fromBufferAttribute(positions, section * 2 + 1)).multiplyScalar(.5).applyMatrix4(mesh.matrixWorld);
  };
  const witnesses = [
    ...[72, 80, 84, 88].map(section => ({ point: middle(water, section), receiver: water })),
    ...[36, 43, 50].map(section => ({ point: middle(bed, section), receiver: bed })),
    { point: new THREE.Vector3(.86, .27, -8.1), receiver: object(world.group, 'river-water-intake') },
    { point: new THREE.Vector3(.98, 1.42, -6.6), receiver: object(world.group, 'operating-river-pump') },
  ];
  for (const aspect of aspects) {
    const camera = view(30, aspect);
    for (const { point, receiver } of witnesses) {
      const projected = point.clone().project(camera);
      assert.ok(Math.abs(projected.x) < .9 && Math.abs(projected.y) < .9, 'each actual causal surface survives the delivered crop');
      const ray = new THREE.Raycaster(camera.position, point.clone().sub(camera.position).normalize());
      const first = ray.intersectObjects(visible, false)[0];
      assert.ok(first, 'the witness hits an actual surface');
      let owner: THREE.Object3D | null = first.object;
      while (owner && owner !== receiver) {
        // Exposed stones belong to the depleted channel's intended surface.
        if (receiver === bed && owner === stones) break;
        owner = owner.parent;
      }
      assert.ok(owner === receiver || (receiver === bed && owner === stones), `gantry, crane, helpful arm or unrelated rack cannot hide ${receiver.name} (first=${first.object.name}, parent=${first.object.parent?.name})`);
    }
    assert.ok(middle(water, 72).project(camera).distanceTo(middle(water, 88).project(camera)) > .35, 'a substantial living upstream run remains visible');
    assert.ok(middle(bed, 36).project(camera).distanceTo(middle(bed, 50).project(camera)) > .3, 'a substantial exposed downstream branch remains visible');
  }
});

test('taking the river exposes the retained bed through actual water recession and a stopped request cannot restore it', () => {
  const world = createHomeWorld(), water = object(world.group, 'receding-downstream-water') as THREE.Mesh;
  const positions = water.geometry.getAttribute('position') as THREE.BufferAttribute;
  const width = (index: number) => new THREE.Vector3().fromBufferAttribute(positions, index * 2).distanceTo(new THREE.Vector3().fromBufferAttribute(positions, index * 2 + 1));
  world.update({ chapter: 1, time: 8, settle: 1, stopRequested: false });
  const before = [0, 24, 48, 72, 96].map(width), fullHeight = positions.getY(0);
  world.update({ chapter: 2, time: 8, settle: 1, stopRequested: false });
  for (const [i, section] of [0, 24, 48, 72, 96].entries()) assert.ok(width(section) < before[i] * .17, 'water leaves the banks rather than merely becoming brown');
  assert.ok(positions.getY(0) < fullHeight - .03, 'water level falls beneath the exposed bed');
  const consumed = Array.from(positions.array), version = positions.version;
  world.update({ chapter: 3, time: 8, settle: 1, stopRequested: true });
  assert.deepEqual(Array.from(positions.array), consumed, 'the resource consequence persists after the human request');
  assert.equal(positions.version, version, 'a held surface does not dirty its buffer each redraw');
  world.update({ chapter: 0, time: 0, settle: 1, stopRequested: false });
  assert.equal(width(0), before[0], 'replay restores the original living river');
});

test('the camera arrives before visible water recession, and pause/resume plus arbitrary water seeks retain actual buffers', () => {
  const world = createHomeWorld(), water = object(world.group, 'receding-downstream-water') as THREE.Mesh;
  const positions = water.geometry.getAttribute('position') as THREE.BufferAttribute;
  const sample = (resourceElapsed: number, time = 120, stopRequested = false, chapter = 2) => {
    world.update({ chapter, time, settle: 1, stopRequested, resourceElapsed });
    return { values: Array.from(positions.array), version: positions.version,
      width: new THREE.Vector3().fromBufferAttribute(positions, 80).distanceTo(new THREE.Vector3().fromBufferAttribute(positions, 81)), height: positions.getY(80) };
  };
  const living = sample(0), arrival = sample(HOME_RESOURCE_CUT), beginning = sample(1.9);
  assert.deepEqual(arrival.values, living.values, 'the first exterior frame still contains the complete living water');
  assert.deepEqual(beginning.values, living.values, 'the cut has a visible wet hold before the taking begins');
  const midway = sample(3.2);
  assert.ok(midway.width < living.width * .7 && midway.width > living.width * .35, 'intermediate frame shows a substantial retreat, not an instant material switch');
  assert.ok(midway.height < living.height - .04 && midway.height > .05, 'the physical level visibly falls inside the banks');
  assert.deepEqual(sample(3.2).values, midway.values); assert.equal(sample(3.2).version, midway.version, 'paused redraw does not move or dirty the surface');
  assert.deepEqual(sample(3.2, 300, true).values, midway.values, 'global machine time and a human request cannot change the authored water instant');
  const continued = sample(3.6, 300.4, true, 3);
  assert.ok(continued.width < midway.width && continued.height < midway.height, 'an early natural request continues the recession rather than forcing it complete');
  const drained = sample(4.5), held = sample(5.2);
  assert.deepEqual(held.values, drained.values, 'motion-off held selection retains the completed resource consequence');
  assert.ok(held.height < .04, 'the retained silt floor occludes the final water');
  assert.deepEqual(sample(3.2).values, midway.values, 'seeking back reconstructs the exact intermediate vertex buffer');
  assert.deepEqual(sample(1.7).values, living.values, 'replay/seek restores actual wet geometry');
});

test('the depleted branch is a broad concave channel whose two raised irregular banks join the upstream banks exactly', () => {
  const world = createHomeWorld();
  const upstream = object(world.group, 'upstream-concave-bank-profile').children[0] as THREE.Mesh;
  const downstream = object(world.group, 'downstream-concave-bank-profile').children[0] as THREE.Mesh;
  const up = upstream.geometry.getAttribute('position'), down = downstream.geometry.getAttribute('position');
  const columns = 18;
  for (let column = 0; column < columns; column++) {
    assert.ok(new THREE.Vector3().fromBufferAttribute(up, 96 * columns + column).distanceTo(new THREE.Vector3().fromBufferAttribute(down, column)) < 1e-6, 'both banks and their former waterline join through the inlet');
  }
  for (const row of [24, 36, 42, 48, 60]) {
    const left = new THREE.Vector3().fromBufferAttribute(down, row * columns + 3), right = new THREE.Vector3().fromBufferAttribute(down, row * columns + 14);
    const floor = new THREE.Vector3().fromBufferAttribute(down, row * columns + 8);
    assert.ok(left.y - floor.y > .23 && right.y - floor.y > .23, 'two real banks rise substantially above the concave silt floor');
    assert.ok(left.distanceTo(right) > 1.2, 'the empty channel is broad enough to read as landscape rather than a hose');
  }
  for (const mesh of [upstream, downstream]) {
    const positions = mesh.geometry.getAttribute('position'), index = mesh.geometry.index!;
    for (let i = 0; i < index.count; i += 3) {
      const a = new THREE.Vector3().fromBufferAttribute(positions, index.getX(i)), b = new THREE.Vector3().fromBufferAttribute(positions, index.getX(i + 1)), c = new THREE.Vector3().fromBufferAttribute(positions, index.getX(i + 2));
      assert.ok(b.sub(a).cross(c.sub(a)).y > 0, 'wide-bank triangles never fold underneath themselves at the meanders');
    }
  }
});

test('every rotated stone stays beneath full wet water with cover and emerges above the dry silt', () => {
  const world = createHomeWorld(), stones = object(world.group, 'stones-emerging-from-the-drained-channel') as THREE.InstancedMesh;
  const water = object(world.group, 'receding-downstream-water') as THREE.Mesh, bed = object(world.group, 'exposed-downstream-riverbed') as THREE.Mesh;
  world.update({ chapter: 2, time: 120, settle: 1, stopRequested: false, resourceElapsed: HOME_RESOURCE_CUT }); world.group.updateMatrixWorld(true);
  const wetPositions = water.geometry.getAttribute('position'), stonePositions = stones.geometry.getAttribute('position');
  const wetPlane = new THREE.Vector3().fromBufferAttribute(wetPositions, 0).applyMatrix4(water.matrixWorld).y;
  const dryFloor = new THREE.Vector3().fromBufferAttribute(bed.geometry.getAttribute('position'), 0).applyMatrix4(bed.matrixWorld).y;
  const instance = new THREE.Matrix4(), worldMatrix = new THREE.Matrix4(), vertex = new THREE.Vector3();
  for (let i = 0; i < stones.count; i++) {
    stones.getMatrixAt(i, instance); worldMatrix.multiplyMatrices(stones.matrixWorld, instance);
    let peak = -Infinity;
    for (let j = 0; j < stonePositions.count; j++) {
      vertex.fromBufferAttribute(stonePositions, j).applyMatrix4(worldMatrix);
      assert.ok(vertex.y <= wetPlane - .02 + 1e-7, `stone ${i}, transformed vertex ${j}: full water covers the complete rotated geometry`);
      peak = Math.max(peak, vertex.y);
    }
    assert.ok(peak >= dryFloor + .04, `stone ${i} retains at least 4 cm of exposed height after depletion`);
  }
  world.update({ chapter: 2, time: 120, settle: 1, stopRequested: false, resourceElapsed: 4.5 });
  assert.ok(water.geometry.getAttribute('position').getY(0) < dryFloor, 'the final water is below the silt rather than hiding the emerging stones');
});

test('pump and manufactured cargo keep advancing after the request on the retained world clock', () => {
  const world = createHomeWorld(), pump = object(world.group, 'continuing-pump-impeller'), cargo = object(world.group, 'continuing-machine-cargo-0');
  const sample = (time: number, stopRequested: boolean) => {
    world.update({ chapter: 3, time, settle: 1, stopRequested }); world.group.updateMatrixWorld(true);
    return { pump: pump.matrixWorld.toArray(), cargo: cargo.matrixWorld.toArray() };
  };
  assert.deepEqual(sample(12, true), sample(12, false), 'the request does not change machine state at the same world instant');
  const before = sample(12, true), after = sample(12.4, true);
  assert.notDeepEqual(after.pump, before.pump, 'the impeller continues to draw water');
  // This is now an indexed assembly line: it must hold still while the tool
  // seats the casting. Sample its actual transport interval, separately from
  // the impeller's continuous motion, rather than require unsafe belt travel
  // through the lowered press.
  assert.notDeepEqual(sample(11.4, true).cargo, sample(11.0, true).cargo, 'manufactured parts continue to index between physical press operations');
});
