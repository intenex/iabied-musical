import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { HOME_MANUFACTURE_CUT, HOME_MANUFACTURE_SHOT, HOME_RESOURCE_CUT, HOME_RESOURCE_SHOT, HOME_SHOTS, homeManufactureReveal, homeShot, type HomeShotRequest } from './camera.ts';
import { createHomeFamily } from './family.ts';
import { settledFamilyPerformanceTime } from './family-performance-model.ts';

const numbers = (value: unknown): number[] => typeof value === 'number' ? [value]
  : Array.isArray(value) ? value.flatMap(numbers)
    : value && typeof value === 'object' ? Object.values(value).flatMap(numbers) : [];
const distance = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((value, index) => value - b[index]));

test('camera inputs resolve to finite independent poses without mutating authored shots', () => {
  for (const bad of [NaN, Infinity, -Infinity, -100]) {
    assert.ok(numbers(homeShot(bad, bad)).every(Number.isFinite));
    assert.deepEqual(homeShot(0, bad), homeShot(0, 0));
  }
  assert.deepEqual(homeShot(100, 0), homeShot(4, 0));
  const frame = homeShot(0, 0); frame.eye[0] = 999; frame.focus[0] = 999;
  assert.equal(homeShot(0, 0).eye[0], HOME_SHOTS[0].eye[0]);
  assert.equal(homeShot(0, 0).focus[0], HOME_SHOTS[0].focus[0]);
});

test('camera phrases are continuous except the one authored resource insert, and settle', () => {
  for (let chapter = 0; chapter < 5; chapter++) {
    let previous = numbers(homeShot(chapter, 0));
    for (let step = 1; step <= 600; step++) {
      const current = homeShot(chapter, step / 100), values = numbers(current);
      assert.ok(values.every(Number.isFinite));
      assert.ok(current.lens >= 30 && current.lens <= 40);
      if (chapter === 2 && step / 100 === HOME_RESOURCE_CUT) {
        assert.deepEqual(current.eye, HOME_RESOURCE_SHOT.eye, 'the only cut lands directly on the held causal subject');
      } else assert.ok(Math.max(...values.map((value, index) => Math.abs(value - previous[index]))) < .025, `no camera snap in chapter ${chapter} at ${step / 100}`);
      previous = values;
    }
    assert.deepEqual(homeShot(chapter, 5.2), homeShot(chapter, 1000));
    const first = homeShot(chapter, 0), held = homeShot(chapter, 5.2);
    assert.ok(distance(first.eye, held.eye) > .15 || Math.abs(first.lens - held.lens) >= 1.5, 'a camera phrase has a readable finite progression');
  }
});

test('camera attention follows drawing, usefulness, recognition, physical contact and absence', () => {
  assert.deepEqual(homeShot(0, 1.65), homeShot(0, 0), 'the first drawing stroke completes before the approach');
  assert.ok(homeShot(0, 4.8).lens < homeShot(0, 0).lens - 2);
  assert.ok(homeShot(1, 2.1).eye[2] > homeShot(1, 0).eye[2] + .25, 'usefulness gets an actual outside reveal');
  assert.ok(homeShot(1, 2.1).focus[2] < -1);
  assert.deepEqual(homeShot(1, 4.2).eye, homeShot(1, 2.1).eye, 'the reveal stops while attention returns to the people');
  assert.ok(homeShot(1, 4.2).focus[2] > .5);
  assert.deepEqual(homeShot(2, 1.4).eye, homeShot(2, 0).eye, 'recognition leads the protective camera approach');
  assert.ok(homeShot(2, 4.8).target[2] < -7, 'recognition now holds the actual exterior resource event');
  assert.deepEqual(homeShot(3, .65), homeShot(3, 0));
  assert.equal(homeShot(3, 1.85).focus[2], homeShot(3, 0).focus[2], 'the physical tap retains camera attention through contact');
  assert.ok(homeShot(3, 3.4).focus[1] > homeShot(3, 1.85).focus[1] + .4);
  assert.ok(homeShot(4, 3.8).target[2] > homeShot(4, 0).target[2]);
  assert.ok(homeShot(4, 3.8).focus[1] < 1.3, 'the empty places leave the drawing as the foreground subject');
});

test('settled human chapter offsets select the final camera and cannot replay an approach on resume', () => {
  // The renderer must use elapsed + its retained familyPerformanceOffset for
  // both camera and family. This verifies the camera side of that contract;
  // it does not exercise the renderer's actual selection lifecycle.
  for (let chapter = 0; chapter < 4; chapter++) {
    const offset = settledFamilyPerformanceTime(chapter), selected = homeShot(chapter, offset);
    assert.deepEqual(homeShot(chapter, offset + .001), selected);
    assert.deepEqual(homeShot(chapter, offset + 10), selected);
    assert.notDeepEqual(homeShot(chapter, 0), selected);
  }
});

function makeFamily() {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  try { return createHomeFamily(); }
  finally { if (old) Object.defineProperty(globalThis, 'document', old); else Reflect.deleteProperty(globalThis, 'document'); }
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

function camera(chapter: number, elapsed: number, aspect: number, request?: HomeShotRequest) {
  const shot = homeShot(chapter, elapsed, request), result = new THREE.PerspectiveCamera(shot.lens, aspect, .1, 100);
  result.position.set(...shot.eye); result.lookAt(...shot.target); result.updateMatrixWorld();
  return result;
}

const ASPECTS = [691.421875 / 416.8828125, 356 / 296.6640625];

function faceBounds(face: THREE.Object3D, view: THREE.PerspectiveCamera) {
  const bounds = new THREE.Box3();
  face.traverse(object => {
    if (!(object instanceof THREE.Mesh) || !object.visible) return;
    const points = object.geometry.attributes.position;
    for (let i = 0; i < points.count; i++) bounds.expandByPoint(object.localToWorld(new THREE.Vector3().fromBufferAttribute(points, i)).project(view));
  });
  return bounds;
}

test('narrative landmarks stay framed during their beats at both delivered aspect ratios', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  const picture = [new THREE.Vector3(-.01, 1.22, 1.55), new THREE.Vector3(.20, 1.22, 1.60),
    // The finite second heart mark at 6.6–7.4s stays on this upper paper zone.
    ...[.314, .364].flatMap(x => [1.621, 1.666].map(z => new THREE.Vector3(x, 1.213, z)))];
  for (let chapter = 0; chapter < 4; chapter++) for (const elapsed of [0, 1.3, 2.6, 4.8, 12]) for (const requested of (chapter === 3 ? [false, true] : [false])) {
    // Chapter two now cuts to the actual resource event; the following
    // chapter owns the family/request reaction. Test that insert below.
    if (chapter === 2 && elapsed >= HOME_RESOURCE_CUT) continue;
    family.update({ chapter, elapsed, time: elapsed, settle: 1, motion: true, stopRequested: requested, requestElapsed: requested ? Math.min(4, elapsed) : 0 });
    family.group.updateMatrixWorld(true);
    // The complete drawing remains the subject throughout opening/usefulness.
    // Recognition may leave the paper after the room has been established.
    const landmarks: { name: string; point: THREE.Vector3 }[] = chapter < 2 || elapsed <= 1.4
      ? picture.map((point, index) => ({ name: `drawing family/heart ${index}`, point })) : [];
    for (const person of ['Parent', 'Child']) {
      const face = family.group.getObjectByName(`${person} · face and eye line`)!;
      const facePoints: readonly (readonly [number, number, number])[] = [[-.11, .03, .23], [.11, .03, .23], [0, -.25, .15],
        person === 'Parent' ? [-.063, .425, -.138] : [0, .30, .10]];
      for (const point of facePoints) {
        landmarks.push({ name: `${person} face silhouette`, point: face.localToWorld(new THREE.Vector3(...point)) });
      }
    }
    if (chapter === 1 || chapter === 3 || (chapter === 2 && elapsed <= 1.4)) landmarks.push({ name: 'tablet tap target', point: family.group.getObjectByName('Stop request square · physical tap target')!.getWorldPosition(new THREE.Vector3()) });
    if (chapter >= 2) landmarks.push({ name: 'receiving palm', point: family.group.getObjectByName('Parent · protective right hand')!.getObjectByName('Sculpted palm')!.getWorldPosition(new THREE.Vector3()) });
    for (const aspect of [691.421875 / 416.8828125, 356 / 296.6640625]) {
      const view = camera(chapter, elapsed, aspect);
      for (const { name, point } of landmarks) {
        const projected = point.clone().project(view);
        assert.ok(Math.abs(projected.x) < .98 && Math.abs(projected.y) < .98 && projected.z > -1 && projected.z < 1,
          `${name} remains framed: chapter ${chapter}, t=${elapsed}, aspect=${aspect}, x=${projected.x}, y=${projected.y}`);
      }
    }
  }
});

test('request camera waits for physical contact and starts continuously for early, late and paused requests', () => {
  for (const elapsed of [0, .65, 1.3, 1.85, 2.95]) {
    assert.deepEqual(homeShot(3, elapsed, { stopRequested: true, requestElapsed: 100 }), homeShot(3, elapsed), 'contact and a full response second precede the close shot');
  }
  for (const startedAt of [0, 12, 24, 70]) {
    assert.deepEqual(homeShot(3, startedAt, { stopRequested: true, requestElapsed: 0 }), homeShot(3, startedAt), 'a click does not jump the camera');
    let previous = numbers(homeShot(3, startedAt, { stopRequested: true, requestElapsed: 0 }));
    let previousVelocity = previous.map(() => 0);
    for (let step = 1; step <= 800; step++) {
      const requestElapsed = step / 100, values = numbers(homeShot(3, startedAt + requestElapsed, { stopRequested: true, requestElapsed }));
      const velocity = values.map((value, index) => value - previous[index]);
      const cut = homeManufactureReveal(3, startedAt + requestElapsed, { stopRequested: true, requestElapsed }) !== homeManufactureReveal(3, startedAt + requestElapsed - .01, { stopRequested: true, requestElapsed: requestElapsed - .01 });
      if (cut) {
        assert.deepEqual(values, numbers(HOME_MANUFACTURE_SHOT), 'the sole response cut lands directly on the actual manufacturing line');
        previous = values; previousVelocity = velocity.map(() => 0); continue;
      }
      assert.ok(Math.max(...velocity.map(Math.abs)) < .025, `bounded camera speed at request ${startedAt}+${requestElapsed}`);
      assert.ok(Math.max(...velocity.map((value, index) => Math.abs(value - previousVelocity[index]))) < .001, 'no speed jerk at the response hold or approach boundaries');
      previous = values; previousVelocity = velocity;
    }
  }
  const paused = homeShot(3, 5.8, { stopRequested: true, requestElapsed: 0 });
  assert.deepEqual(homeShot(3, 5.8, { stopRequested: true, requestElapsed: 0 }), paused);
  assert.deepEqual(homeShot(3, 70, { stopRequested: true, requestElapsed: NaN }), homeShot(3, 70));
  assert.deepEqual(homeShot(3, 70, { stopRequested: true, requestElapsed: -1 }), homeShot(3, 70));
  assert.deepEqual(homeShot(2, 70, { stopRequested: true, requestElapsed: 20 }), homeShot(2, 70));
  assert.deepEqual(homeShot(3, 20, { stopRequested: true, requestElapsed: 10 }), homeShot(3, 1000, { stopRequested: true, requestElapsed: 1000 }), 'the reaction settles rather than orbiting forever');
});

test('actual face, ears, hair and bun vertices survive the family establishment and early/late stop responses', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  const samples = [0, .65, 1.1, 1.85, 2.6, 3.4, 3.8, 4.8, 5.7, 8, 12, 20];
  const frames = [
    ...samples.filter(elapsed => elapsed < HOME_RESOURCE_CUT).map(elapsed => ({ chapter: 2, elapsed, stopRequested: false, requestElapsed: 0 })),
    ...[0, 12, 24, 70].flatMap(start => samples.map(requestElapsed => ({ chapter: 3, elapsed: start + requestElapsed, stopRequested: true, requestElapsed })))
      .filter(frame => !homeManufactureReveal(frame.chapter, frame.elapsed, frame)),
  ];
  for (const frame of frames) {
    family.update({ ...frame, time: frame.elapsed, settle: 1, motion: true }); family.group.updateMatrixWorld(true);
    for (const aspect of ASPECTS) {
      const view = camera(frame.chapter, frame.elapsed, aspect, frame);
      for (const person of ['Parent', 'Child']) {
        const box = faceBounds(family.group.getObjectByName(`${person} · face and eye line`)!, view);
        assert.ok(box.min.x > -.98 && box.max.x < .98 && box.min.y > -.98 && box.max.y < .98 && box.min.z > -1 && box.max.z < 1,
          `complete ${person} silhouette: chapter ${frame.chapter}, t=${frame.elapsed}, response=${frame.requestElapsed}, aspect=${aspect}, bounds=${box.min.toArray()} / ${box.max.toArray()}`);
      }
      if (frame.chapter === 3 && frame.requestElapsed <= 1.1) {
        for (const name of ['Stop request square · physical tap target', 'Parent · resting left hand', 'Parent · protective right hand']) {
          const object = family.group.getObjectByName(name)!;
          const point = object.getWorldPosition(new THREE.Vector3()).project(view);
          assert.ok(Math.abs(point.x) < .98 && Math.abs(point.y) < .98, `${name} stays visible before the reaction approaches`);
        }
      }
    }
  }
});

test('the held exterior insert intentionally excludes every actual late family face vertex', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  for (const elapsed of [5.2, 6.8, 10]) {
    family.update({ chapter: 2, elapsed, time: elapsed, settle: 1, motion: true, stopRequested: false, requestElapsed: 0 });
    family.group.updateMatrixWorld(true);
    for (const aspect of ASPECTS) {
      const view = camera(2, elapsed, aspect);
      for (const who of ['Parent', 'Child']) {
        let inspected = 0;
        family.group.getObjectByName(`${who} · face and eye line`)!.traverse(child => {
          if (!(child instanceof THREE.Mesh)) return;
          const positions = child.geometry.getAttribute('position');
          for (let i = 0; i < positions.count; i++) {
            const point = new THREE.Vector3().fromBufferAttribute(positions, i).applyMatrix4(child.matrixWorld).project(view);
            assert.ok(Math.abs(point.x) > 1 || Math.abs(point.y) > 1 || point.z < -1 || point.z > 1, 'late ocular witnesses require their preserved family-camera fixture, not the exterior camera');
            inspected++;
          }
        });
        assert.ok(inspected > 60_000, 'inspect the complete retained face, ocular and hair geometry');
      }
    }
  }
});

test('reaction faces gain substantial projected area over the Wave124 held views with focus at their depth', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  for (const chapter of [3]) {
    const request = { stopRequested: chapter === 3, requestElapsed: 3.8 }, elapsed = 24;
    family.update({ chapter, elapsed, time: elapsed, settle: 1, motion: true, ...request }); family.group.updateMatrixWorld(true);
    const before = chapter === 2
      ? { eye: [.24, 2.43, 3.91], target: [-.14, 1.65, .66], lens: 31.8 }
      : { eye: [.24, 2.43, 3.99], target: [-.14, 1.65, .73], lens: 31.8 };
    for (const aspect of ASPECTS) {
      const old = new THREE.PerspectiveCamera(before.lens, aspect, .1, 100);
      old.position.set(...before.eye as [number, number, number]); old.lookAt(...before.target as [number, number, number]); old.updateMatrixWorld();
      const current = camera(chapter, elapsed, aspect, request), shot = homeShot(chapter, elapsed, request);
      for (const person of ['Parent', 'Child']) {
        const face = family.group.getObjectByName(`${person} · face and eye line`)!;
        const prior = faceBounds(face, old).getSize(new THREE.Vector3()), now = faceBounds(face, current).getSize(new THREE.Vector3());
        assert.ok(now.x * now.y / (prior.x * prior.y) > 1.65, `${person} reaction gains at least 65% projected head area over Wave124`);
        assert.ok(now.y > .85, 'each head occupies at least 42.5% of delivered frame height');
        const facialPlane = face.localToWorld(new THREE.Vector3(0, .03, .23));
        const depth = (point: THREE.Vector3) => -point.clone().applyMatrix4(current.matrixWorldInverse).z;
        assert.ok(Math.abs(depth(new THREE.Vector3(...shot.focus)) - depth(facialPlane)) < .25, 'focus lies at the actual facial depth, not the discarded tablet or arbitrary background');
      }
    }
  }
});

test('camera evaluated at settled family offsets enlarges eye lines over QA110 initial-camera fixtures', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  // Fixed QA110 paused-camera fixtures, independent of the new authored path.
  const previous = [
    { chapter: 0, eye: [.55, 2.43, 4.22], target: [-.12, 1.67, .65], lens: 37 },
    { chapter: 3, eye: [.42, 2.48, 4.15], target: [-.10, 1.65, .72], lens: 38 },
  ];
  for (const before of previous) {
    const offset = settledFamilyPerformanceTime(before.chapter);
    family.update({ chapter: before.chapter, elapsed: offset, time: offset, settle: 1, motion: false, stopRequested: false, requestElapsed: 0 });
    family.group.updateMatrixWorld(true);
    const aspect = 356 / 296.6640625, old = new THREE.PerspectiveCamera(before.lens, aspect, .1, 100);
    old.position.set(before.eye[0], before.eye[1], before.eye[2]); old.lookAt(before.target[0], before.target[1], before.target[2]); old.updateMatrixWorld();
    const current = camera(before.chapter, offset, aspect);
    for (const person of ['Parent', 'Child']) {
      const face = family.group.getObjectByName(`${person} · face and eye line`)!;
      const a = face.localToWorld(new THREE.Vector3(-.105, .03, .23)), b = face.localToWorld(new THREE.Vector3(.105, .03, .23));
      const span = (view: THREE.PerspectiveCamera) => {
        const left = a.clone().project(view), right = b.clone().project(view);
        return Math.hypot(left.x - right.x, left.y - right.y);
      };
      assert.ok(span(current) / span(old) > 1.15, `${person} eye line is at least 15% larger in chapter ${before.chapter}; this is framing math, not a rendered-detail claim`);
    }
  }
});

test('the ending gives the complete drawing more screen area while retaining both empty chair backs', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  family.update({ chapter: 4, elapsed: 5, time: 5, settle: 1, motion: false, stopRequested: false, requestElapsed: 0 });
  family.group.updateMatrixWorld(true);
  const paper = family.group.getObjectByName('Child’s drawing · the enduring hero object') as THREE.Mesh;
  const bounds = (view: THREE.PerspectiveCamera) => {
    const box = new THREE.Box3(), points = paper.geometry.attributes.position;
    for (let i = 0; i < points.count; i++) box.expandByPoint(paper.localToWorld(new THREE.Vector3().fromBufferAttribute(points, i)).project(view));
    return box;
  };
  for (const aspect of [691.421875 / 416.8828125, 356 / 296.6640625]) {
    // The previous released ending is a fixed comparison, independent of the
    // new path. This is projected area, not an assertion of readable pixels.
    const before = new THREE.PerspectiveCamera(38.5, aspect, .1, 100);
    before.position.set(.45, 2.46, 4.12); before.lookAt(.02, 1.33, .98); before.updateMatrixWorld();
    const oldSize = bounds(before).getSize(new THREE.Vector3());
    for (const elapsed of [3.8, 5, 30]) {
      const view = camera(4, elapsed, aspect), framed = bounds(view), size = framed.getSize(new THREE.Vector3());
      assert.ok(framed.min.x > -.9 && framed.max.x < .9 && framed.min.y > -.9 && framed.max.y < .9, 'all actual curled paper vertices remain inside the frame');
      assert.ok(size.x * size.y > oldSize.x * oldSize.y * 1.2, 'the complete drawing gains at least 20% projected area over the released ending');
      for (const name of ['Parent chair · retained in the empty room', 'Child chair · retained in the empty room']) {
        const chair = family.group.getObjectByName(name)!;
        const slats = chair.children.filter(object => object.name === 'Curved back slat');
        assert.equal(slats.length, 3);
        for (const slat of slats) {
          const point = slat.getWorldPosition(new THREE.Vector3()).project(view);
          assert.ok(Math.abs(point.x) < .9 && Math.abs(point.y) < .9 && point.z > -1 && point.z < 1, 'both empty chair backs remain beside the drawing');
        }
      }
    }
  }
});
