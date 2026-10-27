import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createFamilyAttention, createFamilyGaze, sampleFamilyAttention } from './family-gaze.ts';
import { createFamilyFaceRig } from './family-face-rig.ts';
import { familyMaterials } from './family-materials.ts';
import { familyPerformance } from './family-performance-model.ts';
import { createHomeFamily } from './family.ts';
import { homeShot } from './camera.ts';

const frame = (chapter: number, elapsed: number, stopRequested = false, requestElapsed = 0) => ({ chapter, elapsed, time: elapsed, settle: 1, motion: true, stopRequested, requestElapsed });
function withCanvas<T>(factory: () => T) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  try { return factory(); }
  finally { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); }
}
function dispose(root: THREE.Object3D) {
  const geometry = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    geometry.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    }
  });
  geometry.forEach(value => value.dispose()); materials.forEach(value => value.dispose()); textures.forEach(value => value.dispose());
}

test('both actual painted pupil radial axes meet one physical target from their distinct current globe centers', t => {
  for (const child of [false, true]) {
    const face = new THREE.Group(); face.position.set(.6, 1.9, -.2); face.rotation.set(.19, -.71, .08); face.scale.setScalar(1.13);
    const rig = withCanvas(() => createFamilyFaceRig(face, child, familyMaterials())); t.after(() => dispose(face));
    const controller = createFamilyGaze(face, rig.eyes, rig.sculpt);
    const pose = familyPerformance(frame(0, 3.22))[child ? 'child' : 'parent']; rig.pose(pose); face.updateMatrixWorld(true);
    const target = face.localToWorld(new THREE.Vector3(0, .03, 3));
    controller.look(target, pose); face.updateMatrixWorld(true);
    const axes: THREE.Vector3[] = [];
    for (const eye of rig.eyes) {
      const center = face.localToWorld(eye.center.clone());
      const actualCenter = eye.sphere.localToWorld(eye.center.clone().sub(eye.group.position));
      assert.ok(actualCenter.distanceTo(center) < 1e-12, 'rotation leaves the actual retained sphere at its fitted center');
      const offset = eye.center.clone().sub(eye.group.position);
      const pupil = eye.sphere.localToWorld(new THREE.Vector3(0, 0, Math.sqrt(eye.radius ** 2 - offset.x ** 2 - offset.y ** 2)));
      const optical = pupil.sub(actualCenter).normalize();
      const ray = new THREE.Ray(center, optical);
      assert.ok(ray.distanceToPoint(target) < 1e-10, 'independently reconstructed optical ray reaches the shared current target');
      const abstractForward = new THREE.Vector3(0, 0, 1).applyQuaternion(eye.sphere.getWorldQuaternion(new THREE.Quaternion()));
      assert.ok(new THREE.Ray(center, abstractForward).distanceToPoint(target) > .1, 'the fitted sphere forward axis cannot stand in for the eccentric painted pupil');
      assert.deepEqual(eye.gaze.offset.toArray(), [0, 0]);
      axes.push(optical.clone().applyQuaternion(face.getWorldQuaternion(new THREE.Quaternion()).invert()));
    }
    assert.ok(axes[0].x > 0 && axes[1].x < 0, 'near-target convergence requires different left/right rotations');
    assert.ok(axes[0].distanceTo(axes[1]) > .04, 'a single shared offset/orientation cannot substitute for binocular convergence');
  }
});

test('extreme targets retain the fitted globe and UV resources while the actual painted pupil stays within its readable aperture bound', t => {
  const face = new THREE.Group(), rig = withCanvas(() => createFamilyFaceRig(face, true, familyMaterials())); t.after(() => dispose(face));
  const controller = createFamilyGaze(face, rig.eyes, rig.sculpt), pose = familyPerformance(frame(2, 5.2)).child;
  rig.pose(pose); face.updateMatrixWorld(true);
  const identities = rig.eyes.map(eye => ({ eye, geometry: eye.sphere.geometry, position: eye.sphere.geometry.getAttribute('position'), uv: eye.sphere.geometry.getAttribute('uv'), texture: eye.gaze }));
  let limited = false;
  const targets = [new THREE.Vector3(-3, 4, .1), new THREE.Vector3(3, -2, .1), new THREE.Vector3(0, 2, -3), new THREE.Vector3(.02, .03, 3)];
  for (const x of [-3, -1, 0, 1, 3]) for (const y of [-.2, 0, .2]) for (const z of [-3, -.4]) targets.push(new THREE.Vector3(x, y, z));
  for (const target of targets) {
    controller.look(target, pose); face.updateMatrixWorld(true);
    for (const { eye, geometry, position, uv, texture } of identities) {
      assert.equal(eye.sphere.geometry, geometry); assert.equal(geometry.getAttribute('position'), position); assert.equal(geometry.getAttribute('uv'), uv); assert.equal(eye.gaze, texture);
      const offset = eye.center.clone().sub(eye.group.position), neutralZ = Math.sqrt(eye.radius ** 2 - offset.x ** 2 - offset.y ** 2);
      // UV=(.5,.5) is the actual painted pupil center on the front sphere.
      // Reconstruct it through the rendered sphere transform, not diagnostics.
      const pupil = eye.group.worldToLocal(eye.sphere.localToWorld(new THREE.Vector3(0, 0, neutralZ)));
      const cheek = pose.cheekRaise * .006, lower = Math.max(.004, (rig.sculpt.bottom * pose.lids - cheek * .35) * .85), upper = Math.max(.006, (rig.sculpt.top * pose.lids - cheek) * .85);
      assert.ok(Math.hypot(pupil.x / (rig.sculpt.eyeWidth * .80), pupil.y / (pupil.y < 0 ? lower : upper)) <= 1 + 1e-9);
      assert.ok(pupil.toArray().every(Number.isFinite));
      assert.ok(pupil.z > 0, 'a target behind the actor cannot put the painted front pupil on the rear hemisphere');
      const worldCenter = eye.sphere.localToWorld(offset.clone());
      assert.ok(worldCenter.distanceTo(face.localToWorld(eye.center.clone())) < 1e-12);
      const radial = eye.sphere.localToWorld(new THREE.Vector3(0, 0, neutralZ)).sub(worldCenter).normalize();
      const desired = target.clone().sub(worldCenter).normalize();
      const actualResidual = Math.acos(THREE.MathUtils.clamp(radial.dot(desired), -1, 1));
      const reported = controller.states.find(state => state.eye === eye)!.residual;
      assert.ok(Math.abs(actualResidual - reported) < 1e-7, 'the reported limit residual measures the visible painted pupil ray');
    }
    limited ||= controller.states.some(state => state.residual > .1);
  }
  assert.ok(limited, 'unreachable gaze retains an explicit optical residual instead of being reported as exact eye contact');
});

test('attention targets and head participation retain canonical chapter joins and arbitrary late-click handoff', () => {
  const a = createFamilyAttention(), b = createFamilyAttention();
  for (const child of [false, true]) {
    for (const [before, end, after] of [[0, 8, 1], [1, 8, 2], [2, 10, 3]]) {
      sampleFamilyAttention(frame(before, end), 0, child, a); sampleFamilyAttention(frame(after, 0), 0, child, b);
      assert.deepEqual(a, b, `${before}→${after} retains the same target and head contribution`);
    }
    for (const elapsed of [1.85, 6.9, 10.8, 22.4, 47.97, 49.47, 53.3]) {
      sampleFamilyAttention(frame(3, elapsed), 0, child, a);
      sampleFamilyAttention(frame(3, elapsed, true), 0, child, b); assert.deepEqual(a, b);
      sampleFamilyAttention(frame(3, elapsed + 1e-6, true, 1e-6), 1e-6, child, b);
      assert.ok(Math.max(...Object.keys(a).map(key => Math.abs(a[key as keyof typeof a] - b[key as keyof typeof b]))) < 1e-5);
    }
    for (const elapsed of [46.9, 61.8, 109.1, 124]) {
      sampleFamilyAttention(frame(3, elapsed - 1e-6), 0, child, a); sampleFamilyAttention(frame(3, elapsed + 1e-6), 0, child, b);
      assert.ok(Math.max(...Object.keys(a).map(key => Math.abs(a[key as keyof typeof a] - b[key as keyof typeof b]))) < 1e-5, 'quiet thought entry and exit preserve the basal target');
    }
  }
});

test('partner attention remains on the raised face for the complete whole-body seeing holds', () => {
  const attention = createFamilyAttention();
  for (const child of [false, true]) {
    for (let time = 6.30; time <= 7.95; time += .025) {
      sampleFamilyAttention(frame(2, time), 0, child, attention);
      assert.equal(attention.partner, 1); assert.equal(attention.support, 0);
    }
    for (const clickAt of [1.85, 5.18, 44.3, 120.6]) for (let response = 4.65; response <= 6.25; response += .025) {
      sampleFamilyAttention(frame(3, clickAt + response, true, response), response, child, attention);
      assert.equal(attention.partner, 1); assert.equal(attention.support, 0);
    }
  }
  for (const [chapter, time, response] of [[2, 5.5, 0], [2, 8.75, 0], [3, 24 + 3.8, 3.8], [3, 24 + 7.05, 7.05]]) {
    sampleFamilyAttention(frame(chapter, time, chapter === 3, response), response, true, attention);
    assert.equal(attention.partner, 0); assert.equal(attention.support, 1, 'the child chooses the supported chest target after seeing the adult');
  }
});

test('the full globe orientation crosses its aperture limit continuously, including its calibrated optical torsion', t => {
  const face = new THREE.Group(), rig = withCanvas(() => createFamilyFaceRig(face, true, familyMaterials())); t.after(() => dispose(face));
  const controller = createFamilyGaze(face, rig.eyes, rig.sculpt), pose = familyPerformance(frame(0, 3.22)).child;
  rig.pose(pose); face.updateMatrixWorld(true);
  const target = new THREE.Vector3(), previous = rig.eyes.map(() => new THREE.Quaternion());
  let maximum = 0, limited = false, free = false;
  for (let step = 0; step <= 2000; step++) {
    controller.look(target.set(-.8 + step * .0008, .045, 1.6), pose);
    for (let i = 0; i < rig.eyes.length; i++) {
      if (step) maximum = Math.max(maximum, previous[i].angleTo(rig.eyes[i].globe.quaternion));
      previous[i].copy(rig.eyes[i].globe.quaternion);
      limited ||= controller.states[i].residual > .01; free ||= controller.states[i].residual < 1e-7;
    }
  }
  assert.ok(limited && free, 'the actual target path crosses both sides of the aperture constraint');
  assert.ok(maximum < .002, `no orientation jump at the moving limit: maximum step ${maximum}`);
});

test('actual painted pupil samples remain visible through the real face at the asking and receiving poses', t => {
  const family = withCanvas(createHomeFamily); t.after(() => dispose(family.group));
  for (const fixture of [frame(0, 3.22), frame(2, 1.5), frame(2, 6.8), frame(2, 10), frame(3, 18, true, 5.7), frame(3, 34, true, 10)]) {
    family.update(fixture); family.group.updateMatrixWorld(true);
    // Late-pose optical quality remains covered from the original family
    // camera even though the new causal insert excludes the family by design.
    const camera = fixture.chapter === 2 && fixture.elapsed >= 1.7
      ? new THREE.Vector3(-.22, 2.20, 2.88) : new THREE.Vector3(...homeShot(fixture.chapter, fixture.elapsed).eye);
    for (const who of ['Parent', 'Child']) {
      const face = family.group.getObjectByName(`${who} · face and eye line`)!;
      const eyes = face.children.filter(object => object.name === 'Eye set into continuous cheek');
      const skin: THREE.Object3D[] = [];
      face.traverse(object => { if (object instanceof THREE.Mesh && ['Continuous softly colored cheek, jaw and chin sculpture', 'Upper lid plane blending into brow'].includes(object.name)) skin.push(object); });
      let visibleEyes = 0, bestSamples = 0;
      for (const eye of eyes) {
        const sphere = eye.getObjectByName('Almond sclera following the face') as THREE.Mesh<THREE.SphereGeometry>;
        sphere.geometry.computeBoundingBox(); const center = sphere.geometry.boundingBox!.getCenter(new THREE.Vector3());
        const radius = sphere.geometry.parameters.radius, pupilRadius = (who === 'Child' ? .193 * 33 : .200 * 31) / 256;
        let visible = 0;
        for (let sample = 0; sample < 9; sample++) {
          const angle = sample / 8 * Math.PI * 2, x = sample ? Math.cos(angle) * pupilRadius * .5 : 0, y = sample ? Math.sin(angle) * pupilRadius * .5 : 0;
          const point = sphere.localToWorld(new THREE.Vector3(x, y, Math.sqrt(radius ** 2 - (x - center.x) ** 2 - (y - center.y) ** 2)));
          const ray = new THREE.Raycaster(camera, point.clone().sub(camera).normalize());
          const ocular = ray.intersectObject(sphere)[0], lid = ray.intersectObjects(skin)[0];
          if (ocular && ocular.point.distanceTo(point) < .001 && (!lid || lid.distance >= ocular.distance)) visible++;
        }
        if (visible > 0) visibleEyes++; bestSamples = Math.max(bestSamples, visible);
      }
      t.diagnostic(`${who} chapter ${fixture.chapter}, time ${fixture.elapsed}, response ${fixture.requestElapsed}: ${visibleEyes}/2 painted pupils visible, best ${bestSamples}/9 central black-pupil samples`);
      assert.ok(visibleEyes >= 1 && bestSamples >= 5, `${who}'s visible eye retains most central pupil samples at the finite inspected pose`);
    }
  }
});

function snapshot(root: THREE.Group) {
  root.updateMatrixWorld(true);
  const values: number[] = [];
  const people = root.getObjectByName('Family · present through chapter 3, absent in chapter 4')!;
  people.traverse(object => {
    let ancestor: THREE.Object3D | null = object;
    while (ancestor) { if (!ancestor.visible) return; ancestor = ancestor.parent; }
    values.push(...object.matrixWorld.elements);
    if (object instanceof THREE.Mesh) for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      const map = (material as THREE.MeshPhysicalMaterial).map;
      if (map && object.name === 'Almond sclera following the face') values.push(...map.offset.toArray());
    }
  });
  return values;
}

test('the actual head and ocular transforms reconstruct at chapter joins, pauses and out-of-order seeks', t => {
  const family = withCanvas(createHomeFamily); t.after(() => dispose(family.group));
  for (const [chapter, end] of [[0, 8], [1, 8], [2, 10]]) {
    family.update(frame(chapter, end)); const before = snapshot(family.group);
    family.update(frame(chapter + 1, 0)); const after = snapshot(family.group);
    assert.equal(before.length, after.length);
    assert.ok(Math.max(...before.map((value, i) => Math.abs(value - after[i]))) < 1e-9, `complete actual transform continuity at chapter ${chapter + 1}`);
  }
  for (const fixture of [frame(0, 3.22), frame(1, 6.1), frame(2, 6.8), frame(3, 53.3, true, 5.7)]) {
    family.update(fixture); const first = snapshot(family.group);
    family.update({ ...fixture, motion: false }); assert.deepEqual(snapshot(family.group), first);
    family.update(frame(0, 6.5)); family.update(frame(2, 9.3)); family.update(fixture);
    const replay = snapshot(family.group);
    assert.deepEqual(replay, first, 'current-clock visible head and eye transforms do not depend on prior solver history');
  }
});

test('invalid clocks and chapter values use the same canonical pose as the performance model after a distinct valid pose', t => {
  const family = withCanvas(createHomeFamily); t.after(() => dispose(family.group));
  const actual = createFamilyAttention(), expected = createFamilyAttention();
  for (const bad of [
    frame(1, Infinity), frame(1, NaN), frame(1, -3), frame(NaN, .8), frame(Infinity, .8), frame(-3, .8), frame(1.9, .8), frame(7, .8),
  ]) {
    const performance = familyPerformance(bad), canonical = { ...bad, chapter: performance.chapter, elapsed: performance.elapsed };
    for (const child of [false, true]) {
      sampleFamilyAttention(canonical, 0, child, expected); sampleFamilyAttention(bad, 0, child, actual);
      assert.deepEqual(actual, expected, 'attention follows the exact input normalization of the authoring model');
    }
    family.update(canonical); const reference = snapshot(family.group);
    family.update(frame(2, 2.31)); family.update(bad); const reconstructed = snapshot(family.group);
    family.group.traverse(object => assert.ok(object.matrixWorld.elements.every(Number.isFinite), `${object.name} retains a finite transform`));
    assert.deepEqual(reconstructed, reference, 'the prior valid pose cannot hide the invalid-clock gaze regression behind the pose cache');
  }
  for (const response of [NaN, Infinity, -3]) {
    sampleFamilyAttention(frame(3, 49.47, true), 0, false, expected);
    sampleFamilyAttention(frame(3, 49.47, true), response, false, actual);
    assert.deepEqual(actual, expected);
  }
});
