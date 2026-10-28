import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createHomeWorld } from './world.ts';
import { homeManufacture, MANUFACTURE_CAP_SEATED, MANUFACTURE_CAP_UNDER_HEAD, MANUFACTURE_CONTACT, MANUFACTURE_CYCLE } from './world-manufacture.ts';
import { homeManufactureReveal, homeShot, HOME_MANUFACTURE_CUT, HOME_MANUFACTURE_SHOT } from './camera.ts';

const aspects = [691.421875 / 416.8828125, 356 / 296.6640625];
const object = (root: THREE.Object3D, name: string) => { const result = root.getObjectByName(name); assert.ok(result, name); return result; };
const near = (a: number, b: number, message: string) => assert.ok(Math.abs(a - b) < 1e-7, `${message}: ${a} / ${b}`);
function camera(aspect: number) {
  const shot = homeShot(3, 30, { stopRequested: true, requestElapsed: 20 }), result = new THREE.PerspectiveCamera(shot.lens, aspect, .1, 100);
  result.position.set(...shot.eye); result.lookAt(...shot.target); result.updateMatrixWorld(); return result;
}
function bounds(root: THREE.Object3D, view: THREE.PerspectiveCamera) {
  const result = new THREE.Box3();
  root.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    const positions = child.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) result.expandByPoint(new THREE.Vector3().fromBufferAttribute(positions, i).applyMatrix4(child.matrixWorld).project(view));
  });
  return result;
}

test('the consequence cut uses retained request response after contact and a complete human reaction', () => {
  for (const start of [0, 12, 24, 70]) {
    const earliest = Math.max(start + HOME_MANUFACTURE_CUT, 1.85 + HOME_MANUFACTURE_CUT);
    for (const elapsed of [start, earliest - .001, earliest]) {
      const request = { stopRequested: true, requestElapsed: elapsed - start };
      assert.equal(homeManufactureReveal(3, elapsed, request), elapsed === earliest ? 1 : 0);
      if (elapsed === earliest) assert.deepEqual(homeShot(3, elapsed, request), HOME_MANUFACTURE_SHOT);
    }
    assert.deepEqual(homeShot(3, earliest + 12, { stopRequested: true, requestElapsed: earliest + 12 - start }), HOME_MANUFACTURE_SHOT, 'the insert holds rather than orbiting or replaying');
  }
  assert.equal(homeManufactureReveal(3, 30, { stopRequested: true, requestElapsed: NaN }), 0);
  assert.equal(homeManufactureReveal(2, 30, { stopRequested: true, requestElapsed: 30 }), 0);
});

test('the natural tour follows its physical gesture into manufacture while explicit late requests retain their own response clock', () => {
  const scripted = { stopRequested: false, requestElapsed: 0, scriptedRequest: true };
  for (const elapsed of [0, .65, 1.3, 1.85, 2.95]) assert.deepEqual(homeShot(3, elapsed, scripted), homeShot(3, elapsed), 'the natural cut cannot skip the actual parent gesture');
  assert.equal(homeManufactureReveal(3, 1.85 + HOME_MANUFACTURE_CUT - .001, scripted), 0);
  assert.deepEqual(homeShot(3, 1.85 + HOME_MANUFACTURE_CUT, scripted), HOME_MANUFACTURE_SHOT);
  assert.deepEqual(homeShot(3, 30, scripted), HOME_MANUFACTURE_SHOT);
  const explicit = { stopRequested: true, requestElapsed: 0, scriptedRequest: true };
  assert.deepEqual(homeShot(3, 30, explicit), homeShot(3, 30), 'an explicit late request receives the human request composition rather than an inherited finished macro');
  assert.equal(homeManufactureReveal(3, 30, explicit), 0);
  assert.deepEqual(homeShot(3, 30, { ...explicit, requestElapsed: 3.8 }), homeShot(3, 30, { stopRequested: true, requestElapsed: 3.8 }), 'the explicit reaction uses its own retained clock');
  assert.equal(homeManufactureReveal(3, 30, { ...explicit, requestElapsed: HOME_MANUFACTURE_CUT }), 1);
});

test('the indexed line is stationary through tool contact and clear before transport; exact-time sampling is stable', () => {
  for (const cycle of [0, 3, 50]) {
    let prior = homeManufacture(cycle * MANUFACTURE_CYCLE);
    for (let step = 1; step <= 3600; step++) {
      const now = cycle * MANUFACTURE_CYCLE + step / 1000, state = homeManufacture(now);
      if (state.headY < 1.79) for (let i = 0; i < state.slots.length; i++) near(state.slots[i].x, prior.slots[i].x, 'no carriage passes through a lowered tool');
      if (step < 3600) for (let i = 0; i < state.slots.length; i++) assert.ok(Math.abs(state.slots[i].x - prior.slots[i].x) < .003, 'transport stays continuous within the line');
      prior = state;
    }
    const at = cycle * MANUFACTURE_CYCLE + MANUFACTURE_CONTACT;
    const closed = homeManufacture(at);
    near(closed.headY + MANUFACTURE_CAP_UNDER_HEAD, MANUFACTURE_CAP_SEATED, 'the carried casting seats exactly on the receiving carriage');
    assert.equal(closed.carriedCapVisible, false);
    const current = closed.slots.find(slot => Math.abs(slot.x) < 1e-7); assert.ok(current?.finished);
    assert.deepEqual(homeManufacture(at), closed, 'paused resampling does not advance any part');
    assert.deepEqual(homeManufacture(at + 1), homeManufacture(at + 1), 'out-of-order seeks are pure');
    const before = homeManufacture(at - 1e-5);
    assert.equal(before.carriedCapVisible, true);
    assert.equal(before.slots.find(slot => Math.abs(slot.x) < 1e-7)?.finished, false);
    near(before.headY + MANUFACTURE_CAP_UNDER_HEAD, MANUFACTURE_CAP_SEATED, 'transfer has no visible part jump');
  }
});

test('actual retained geometry transfers from tool to carriage at the same world transform without a visible swap', () => {
  const world = createHomeWorld();
  const sample = (time: number, requested: boolean) => { world.update({ chapter: 3, time, settle: 1, stopRequested: requested }); world.group.updateMatrixWorld(true); };
  for (const cycle of [0, 3, 50]) {
    const at = cycle * MANUFACTURE_CYCLE + MANUFACTURE_CONTACT;
    sample(at - 1e-5, true);
    const carried = object(world.group, 'pump-housing-in-tool-contact'), before = carried.matrixWorld.clone();
    assert.equal(carried.visible, true);
    sample(at, true);
    const target = homeManufacture(at).slots.findIndex(slot => Math.abs(slot.x) < 1e-7);
    const seated = object(world.group, `assembled-pump-housing-${target}`);
    assert.equal(carried.visible, false); assert.equal(seated.visible, true);
    const beforeMeshes: THREE.Mesh[] = [], afterMeshes: THREE.Mesh[] = [];
    carried.traverse(item => { if (item instanceof THREE.Mesh) beforeMeshes.push(item); });
    seated.traverse(item => { if (item instanceof THREE.Mesh) afterMeshes.push(item); });
    assert.equal(beforeMeshes.length, afterMeshes.length);
    for (let i = 0; i < beforeMeshes.length; i++) {
      assert.equal(beforeMeshes[i].material, afterMeshes[i].material, 'casting retains its actual finishes');
      const from = beforeMeshes[i].geometry.getAttribute('position'), to = afterMeshes[i].geometry.getAttribute('position');
      assert.equal(from.count, to.count);
      const original = new THREE.Matrix4().multiplyMatrices(before, beforeMeshes[i].matrix);
      for (let vertex = 0; vertex < from.count; vertex++) {
        const a = new THREE.Vector3().fromBufferAttribute(from, vertex).applyMatrix4(original);
        const b = new THREE.Vector3().fromBufferAttribute(to, vertex).applyMatrix4(afterMeshes[i].matrixWorld);
        assert.ok(a.distanceTo(b) < 1e-7, 'every transferred casting vertex retains its real contact position');
      }
    }
    const matrices = [carried, seated, object(world.group, 'assembly-press-moving-tool')].map(item => item.matrixWorld.toArray());
    sample(at, false);
    assert.deepEqual([carried, seated, object(world.group, 'assembly-press-moving-tool')].map(item => item.matrixWorld.toArray()), matrices, 'human stop never resets the factory phase');
  }
});

test('each fresh casting starts behind its physical feed shutter and enters continuously before the next stroke', () => {
  const world = createHomeWorld();
  world.update({ chapter: 3, time: 2.95, settle: 1, stopRequested: true }); world.group.updateMatrixWorld(true);
  const carried = object(world.group, 'pump-housing-in-tool-contact'); assert.equal(carried.visible, true);
  const visible: THREE.Object3D[] = []; world.group.traverseVisible(child => { if (child instanceof THREE.Mesh) visible.push(child); });
  for (const aspect of aspects) for (const p of [[0, .325, .364], [-.34, .52, .25], [.34, .52, .25], [0, .055, .29]]) {
    const view = camera(aspect), target = carried.localToWorld(new THREE.Vector3(...p as [number, number, number]));
    const ray = new THREE.Raycaster(view.position, target.clone().sub(view.position).normalize());
    const first = ray.intersectObjects(visible, false)[0]; assert.ok(first);
    let owner: THREE.Object3D | null = first.object;
    while (owner && owner !== carried) owner = owner.parent;
    assert.equal(owner, null, 'a newly supplied casting cannot pop into the exposed shot before the physical shutter opens');
  }
  for (let step = 1; step <= 600; step++) {
    const before = homeManufacture(2.95 + (step - 1) / 1000), after = homeManufacture(2.95 + step / 1000);
    assert.ok(Math.abs(after.capFeedZ - before.capFeedZ) < .004, 'the supplied part travels continuously into its tool');
  }
  const beforeLoop = homeManufacture(MANUFACTURE_CYCLE - 1e-8), afterLoop = homeManufacture(MANUFACTURE_CYCLE);
  near(beforeLoop.capFeedZ, afterLoop.capFeedZ, 'the casting retains its loaded position through the cycle seam');
  near(beforeLoop.jawOpen, afterLoop.jawOpen, 'jaws close before the next indexed advance');
  near(beforeLoop.feedGateOpen, afterLoop.feedGateOpen, 'the feed shutter physically closes before the next cycle');
});

test('the tool, receiving carriage and finished matching housing are substantial and unobstructed in desktop and phone crops', () => {
  const world = createHomeWorld();
  for (const phase of [.8, 1.3, MANUFACTURE_CONTACT, 2.9, 3.6 + .8]) {
    world.update({ chapter: 3, time: phase, settle: 1, stopRequested: true }); world.group.updateMatrixWorld(true);
    for (const aspect of aspects) {
      const view = camera(aspect);
      for (const name of ['continuing-hydraulic-assembly-press', 'assembly-press-moving-tool']) {
        const framed = bounds(object(world.group, name), view), size = framed.getSize(new THREE.Vector3());
        assert.ok(framed.min.x > -.96 && framed.max.x < .96 && framed.min.y > -.96 && framed.max.y < .96, `${name}: actual geometry fits ${aspect} at ${phase}: ${framed.min.toArray()} / ${framed.max.toArray()}`);
        assert.ok(size.y > .35, 'working metal occupies more than a tiny distant background detail');
      }
      const state = homeManufacture(phase), index = state.slots.findIndex(slot => Math.abs(slot.x) < 1e-7);
      assert.ok(index >= 0);
      const carriage = object(world.group, `bare-pump-carriage-${index}`), framed = bounds(carriage, view), size = framed.getSize(new THREE.Vector3());
      assert.ok(size.x > .30 && size.y > .05, 'the actual receiving base is large enough to distinguish from the casting');
      const product = object(world.group, `assembled-pump-housing-${index}`), productSize = bounds(product, view).getSize(new THREE.Vector3());
      assert.ok(productSize.x > .25 && productSize.y > .25, 'the actual fins and bearing housing occupy substantial frame area');
      // Test the built room's actual sill and mullion against contact and the
      // front bearing plane, instead of trusting projected centres alone.
      for (const p of [[1.20, 2.415, -3.79], [1.2, 2.74, -3.736]]) {
        const target = new THREE.Vector3(...p as [number, number, number]);
        const ray = new THREE.Raycaster(view.position, target.clone().sub(view.position).normalize(), 0, view.position.distanceTo(target));
        assert.equal(ray.intersectObject(object(world.group, 'handmade-kitchen'), true).length, 0, 'sill and window construction never hide the physical operation');
      }
      if (state.capSeated) {
        const target = product.localToWorld(new THREE.Vector3(0, .325, .364));
        const visible: THREE.Object3D[] = []; world.group.traverseVisible(child => { if (child instanceof THREE.Mesh) visible.push(child); });
        const ray = new THREE.Raycaster(view.position, target.clone().sub(view.position).normalize());
        const first = ray.intersectObjects(visible, false)[0]; assert.ok(first);
        let owner: THREE.Object3D | null = first.object;
        while (owner && owner !== product) owner = owner.parent;
        assert.equal(owner, product, `the actual bearing/casting surface is the first visible scene geometry, not a post, rail or unrelated factory (${first.object.parent?.name})`);
      }
    }
  }
});

test('the real window transom clears the entire raised casting face and every sampled tool height', () => {
  const world = createHomeWorld();
  for (const phase of [.8, 1.05, 1.3, MANUFACTURE_CONTACT - .001]) {
    world.update({ chapter: 3, time: phase, settle: 1, stopRequested: true }); world.group.updateMatrixWorld(true);
    const carried = object(world.group, 'pump-housing-in-tool-contact');
    assert.equal(carried.visible, true);
    for (const aspect of aspects) for (const p of [[0, .325, .364], [-.34, .52, .25], [.34, .52, .25], [-.34, .145, .25], [.34, .145, .25]]) {
      const view = camera(aspect), target = carried.localToWorld(new THREE.Vector3(...p as [number, number, number]));
      const projected = target.clone().project(view);
      assert.ok(Math.abs(projected.x) < .9 && Math.abs(projected.y) < .9, 'every casting-face witness survives the actual phone/desktop crop');
      const ray = new THREE.Raycaster(view.position, target.clone().sub(view.position).normalize(), 0, view.position.distanceTo(target));
      assert.equal(ray.intersectObject(object(world.group, 'deep-painted-window'), true).length, 0, 'no real transom or mullion can cross the bore or front fin corners during the visible tool stroke');
    }
  }
});
