import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import * as THREE from 'three';
import { createHomeFamily } from './family.ts';
import { homeShot } from './camera.ts';
import { familyPerformance } from './family-performance-model.ts';
import { familyFaceSculpt } from './family-face-rig.ts';

type Family = ReturnType<typeof createHomeFamily>;
type Frame = Parameters<Family['update']>[0];
type Mesh = THREE.Mesh<THREE.BufferGeometry>;
function makeFamily() {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  try { return createHomeFamily(); } finally { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); }
}
function dispose(family: Family) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  family.group.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return; geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material); for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    }
  });
  geometries.forEach(value => value.dispose()); materials.forEach(value => value.dispose()); textures.forEach(value => value.dispose());
}
const frame = (chapter: number, elapsed: number, extra: Partial<Frame> = {}): Frame => ({ chapter, elapsed, time: elapsed, settle: 1, motion: true, stopRequested: false, requestElapsed: 0, ...extra });
// Include anticipation, the complete mutual hold, and both different return
// arcs; a safe peak alone does not prove that the crown or hands travel safely.
const seeingArcFrames: readonly (readonly [number, number, number])[] = [
  ...[6.10, 6.25, 6.55, 6.95, 7.10, 7.30, 7.75, 7.95, 8.30, 8.50, 8.55, 8.75, 9.30, 10].map(time => [2, time, 0] as const),
  ...[4.40, 4.60, 4.95, 5.35, 5.70, 6.25, 6.60, 7.05, 7.35, 7.55, 7.70, 7.80, 8.35, 9.30].map(response => [3, 42.8 + response, response] as const),
];
function pose(family: Family, chapter: number, elapsed: number, extra: Partial<Frame> = {}) { family.update(frame(chapter, elapsed, extra)); family.group.updateMatrixWorld(true); }
function named(root: THREE.Object3D, name: string) { const result = root.getObjectByName(name); assert.ok(result, name); return result; }
function mesh(root: THREE.Object3D, name: string): Mesh { const result = named(root, name); assert.ok(result instanceof THREE.Mesh); return result as Mesh; }
function tubeTip(tube: Mesh) {
  assert.ok(tube.geometry instanceof THREE.TubeGeometry);
  const { radialSegments, tubularSegments } = tube.geometry.parameters, positions = tube.geometry.attributes.position, point = new THREE.Vector3();
  for (let side = 0; side < radialSegments; side++) point.add(new THREE.Vector3().fromBufferAttribute(positions, tubularSegments * (radialSegments + 1) + side));
  return point.divideScalar(radialSegments).applyMatrix4(tube.matrixWorld);
}
function pencilTip(pencil: THREE.Object3D) {
  const graphite = mesh(pencil, 'Graphite point at paper'), positions = graphite.geometry.attributes.position;
  let high = -Infinity; for (let i = 0; i < positions.count; i++) high = Math.max(high, positions.getY(i));
  const point = new THREE.Vector3(); let count = 0;
  for (let i = 0; i < positions.count; i++) if (Math.abs(positions.getY(i) - high) < 1e-7) { point.add(new THREE.Vector3().fromBufferAttribute(positions, i)); count++; }
  return point.divideScalar(count).applyMatrix4(graphite.matrixWorld);
}
function clothClearance(cloth: Mesh, world: THREE.Vector3) {
  const point = cloth.worldToLocal(world.clone()), positions = cloth.geometry.attributes.position, index = cloth.geometry.index!;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3(), closest = new THREE.Vector3(), triangle = new THREE.Triangle();
  const ray = new THREE.Ray(point, new THREE.Vector3(.731, .413, .544).normalize()), intersections: number[] = [];
  let nearest = Infinity;
  for (let offset = 0; offset < index.count; offset += 3) {
    a.fromBufferAttribute(positions, index.getX(offset)); b.fromBufferAttribute(positions, index.getX(offset + 1)); c.fromBufferAttribute(positions, index.getX(offset + 2)); triangle.set(a, b, c);
    if (triangle.getArea() < 1e-12) continue;
    triangle.closestPointToPoint(point, closest); nearest = Math.min(nearest, point.distanceTo(closest));
    if (ray.intersectTriangle(a, b, c, false, hit)) intersections.push(point.distanceTo(hit));
  }
  intersections.sort((a, b) => a - b);
  const crossings = intersections.filter((value, i) => i === 0 || value - intersections[i - 1] > 1e-6).length;
  assert.ok(Number.isFinite(nearest)); return nearest * (crossings % 2 ? 1 : -1);
}

// A tilted cheek can sit below fingers on the opposite shoulder without
// approaching them. Measure actual triangles rather than a global Y bound.
// Oriented skin winding rejects penetration despite the real eye/mouth holes;
// exposed corneal/oral triangles still contribute to minimum surface distance.
function faceClearanceWitness(face: THREE.Object3D) {
  const skinNames = new Set(['Continuous softly colored cheek, jaw and chin sculpture', 'Upper lid plane blending into brow', 'Lower lip softly returning into the cheek', 'Upper lip softly returning into the philtrum']);
  const liningNames = new Set(['Almond sclera following the face', 'Small changing smile aperture', 'A glimpse of the upper teeth']);
  const inverse = face.matrixWorld.clone().invert(), transform = new THREE.Matrix4();
  const surfaces: { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; skin: boolean }[] = [];
  face.traverse(object => {
    if (!(object instanceof THREE.Mesh) || !object.visible || (!skinNames.has(object.name) && !liningNames.has(object.name))) return;
    const positions = object.geometry.attributes.position, index = object.geometry.index!;
    transform.multiplyMatrices(inverse, object.matrixWorld);
    for (let offset = 0; offset < index.count; offset += 3) {
      const a = new THREE.Vector3().fromBufferAttribute(positions, index.getX(offset)).applyMatrix4(transform);
      const b = new THREE.Vector3().fromBufferAttribute(positions, index.getX(offset + 1)).applyMatrix4(transform);
      const c = new THREE.Vector3().fromBufferAttribute(positions, index.getX(offset + 2)).applyMatrix4(transform);
      if (new THREE.Triangle(a, b, c).getArea() > 1e-12) surfaces.push({ a, b, c, skin: skinNames.has(object.name) });
    }
  });
  const triangle = new THREE.Triangle(), closest = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), cross = new THREE.Vector3();
  const local = (point: THREE.Vector3) => {
    let distance = Infinity, angle = 0;
    for (const surface of surfaces) {
      triangle.set(surface.a, surface.b, surface.c).closestPointToPoint(point, closest);
      distance = Math.min(distance, point.distanceTo(closest));
      if (!surface.skin) continue;
      a.copy(surface.a).sub(point); b.copy(surface.b).sub(point); c.copy(surface.c).sub(point);
      const la = a.length(), lb = b.length(), lc = c.length();
      angle += 2 * Math.atan2(a.dot(cross.crossVectors(b, c)), la * lb * lc + a.dot(b) * lc + b.dot(c) * la + c.dot(a) * lb);
    }
    const winding = Math.abs(angle / (4 * Math.PI));
    assert.ok(Number.isFinite(distance) && Number.isFinite(winding));
    return { winding, clearance: distance * (winding > .5 ? 1 : -1) };
  };
  assert.ok(local(new THREE.Vector3()).winding > .85, 'the facial origin remains inside its actual skin shell');
  for (const point of [[-.55, 0, 0], [.55, 0, 0], [0, 0, -.55], [0, 0, .55], [0, -.55, 0]]) {
    assert.ok(local(new THREE.Vector3(...point as [number, number, number])).winding < .10, 'independent exterior probes calibrate the open-skin winding');
  }
  const scale = new THREE.Vector3(); face.getWorldScale(scale);
  // Minimum scale is conservative if a later character acquires nonuniform scale.
  const worldScale = Math.min(Math.abs(scale.x), Math.abs(scale.y), Math.abs(scale.z));
  return (point: THREE.Vector3) => local(point.clone().applyMatrix4(inverse)).clearance * worldScale;
}

test('the new finite heart is revealed under the actual graphite point and survives every later chapter', t => {
  const family = makeFamily(); t.after(() => dispose(family));
  const ink = mesh(family.group, 'One new heart · revealed by the actual pencil tip'), paper = mesh(family.group, 'Child’s drawing · the enduring hero object');
  const held = named(family.group, 'Held pencil · tip is drawing frame origin'), positions = ink.geometry.attributes.position, index = ink.geometry.index!;
  const retained = { geometry: ink.geometry, positions, array: positions.array, index }, ray = new THREE.Raycaster();
  pose(family, 0, 6.59); assert.equal(ink.geometry.drawRange.count, 0);
  let previousCount = 0;
  const movingTips: THREE.Vector3[] = [];
  for (const elapsed of [6.6, 6.72, 6.87, 7.0, 7.13, 7.28, 7.4, 8]) {
    pose(family, 0, elapsed); const tip = pencilTip(held); movingTips.push(tip);
    ray.set(new THREE.Vector3(tip.x, 3, tip.z), new THREE.Vector3(0, -1, 0));
    const paperHit = ray.intersectObject(paper)[0]; assert.ok(paperHit);
    assert.ok(tip.y - paperHit.point.y >= 0 && tip.y - paperHit.point.y < .0015, 'graphite stays on actual curled paper triangles');
    const count: number = ink.geometry.drawRange.count; assert.ok(count >= previousCount); previousCount = count;
    if (count > 0) {
      const endpoint = count / 6 * 2;
      const center = new THREE.Vector3().fromBufferAttribute(positions, endpoint).add(new THREE.Vector3().fromBufferAttribute(positions, endpoint + 1)).multiplyScalar(.5).applyMatrix4(ink.matrixWorld);
      assert.ok(Math.hypot(center.x - tip.x, center.z - tip.z) < .0025, 'the latest visible ink ends at the real moving tip');
    }
    assert.equal(ink.geometry, retained.geometry); assert.equal(positions.array, retained.array); assert.equal(ink.geometry.index, retained.index);
  }
  assert.ok(movingTips.some(point => point.distanceTo(movingTips[0]) > .035), 'this is a real hand/pencil action, not opacity on a static mark');
  assert.ok(movingTips[0].distanceTo(movingTips[movingTips.length - 1]) < 1e-6, 'closed mark restores the original grip at the default cut');
  for (let chapter = 1; chapter < 5; chapter++) { pose(family, chapter, 0); assert.equal(ink.geometry.drawRange.count, index.count); }
  for (let vertex = 0; vertex < positions.count; vertex += 12) {
    const point = new THREE.Vector3().fromBufferAttribute(positions, vertex).applyMatrix4(ink.matrixWorld);
    ray.set(new THREE.Vector3(point.x, 3, point.z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(paper)[0]; assert.ok(hit);
    assert.ok(point.y > hit.point.y && point.y - hit.point.y < .001, 'retained ink lies above actual paper instead of being buried inside it');
  }
  pose(family, 0, 0); assert.equal(ink.geometry.drawRange.count, 0, 'replay resets the one authored drawing action');
});

test('late body attention keeps both real palms on cloth, fingertips clear, and the request fingertip on glass', t => {
  const family = makeFamily(); t.after(() => dispose(family));
  const contacts = [
    { hand: named(family.group, 'Parent · protective right hand'), receiver: named(family.group, 'Child · protective palm contact'), cloth: mesh(family.group, 'Child · knitted sea-glass sweater'), palmClearance: .018, face: named(family.group, 'Child · face and eye line') },
    { hand: named(family.group, 'Child · left hand'), receiver: named(family.group, 'Parent · child palm contact'), cloth: mesh(family.group, 'Parent · shaped ochre cardigan'), palmClearance: .012, face: named(family.group, 'Parent · face and eye line') },
  ];
  const tablet = named(family.group, 'Family tablet · request interface'), icon = mesh(tablet, 'Stop request square · physical tap target'), requestIndex = mesh(named(family.group, 'Parent · resting left hand'), 'Index finger');
  icon.geometry.computeBoundingBox(); const iconTop = icon.position.y + icon.geometry.boundingBox!.max.y;
  for (const [chapter, elapsed, requestElapsed] of [[2, 6.35, 0], [2, 6.95, 0], [2, 7.9, 0], [2, 8.4, 0], [2, 9.0, 0], [2, 13.0, 0], [2, 22.2, 0], [3, 6.95, 0], [3, 11.1, 0], [3, 31.7, 0], [3, 44.3, 1.5], [3, 48.5, 5.7], [3, 49.4, 6.6], [3, 50.3, 7.5], [3, 52.8, 10], [3, 60, 17.2], ...seeingArcFrames]) {
    pose(family, chapter, elapsed, { stopRequested: requestElapsed > 0, requestElapsed });
    for (const { hand, receiver, cloth, palmClearance, face } of contacts) {
      const point = receiver.getWorldPosition(new THREE.Vector3()), palm = mesh(hand, 'Sculpted palm'), inPalm = palm.worldToLocal(point.clone());
      assert.ok(inPalm.y < -.8 && Math.abs(inPalm.length() - 1) < .08, 'the cloth pad is on actual palm skin after the late body transfer');
      assert.ok(new THREE.Vector3(0, -.023, .075).applyMatrix4(hand.matrixWorld).distanceTo(point) < 2e-6);
      assert.ok(Math.abs(clothClearance(cloth, point)) < 2e-6, 'receiver is still on real deformed cloth triangles');
      assert.ok(clothClearance(cloth, palm.getWorldPosition(new THREE.Vector3())) < -palmClearance);
      const faceClearance = faceClearanceWitness(face);
      for (const name of ['Index finger', 'Middle finger', 'Ring finger', 'Little finger']) {
        const tip = tubeTip(mesh(hand, name));
        assert.ok(clothClearance(cloth, tip) < -.002, 'late real fingertips remain at least 2mm outside the receiving cloth');
        assert.ok(faceClearance(tip) < -.025, `late ${hand.name} ${name} remains outside actual face triangles by at least 25mm at chapter ${chapter}, t=${elapsed}`);
      }
    }
    if (chapter === 3) {
      const tip = tablet.worldToLocal(tubeTip(requestIndex));
      assert.ok(Math.abs(tip.x - icon.position.x) < 2e-6 && Math.abs(tip.z - icon.position.z) < 2e-6);
      const expectedGap = requestElapsed > 0 ? .0093 : .0273;
      assert.ok(Math.abs(tip.y - iconTop - expectedGap) < .001, 'the index end-ring center retains its authored stop-square reference offset through late attention');
    }
  }
});

function sceneHash(family: Family) {
  const hash = createHash('sha256');
  family.group.traverse(object => {
    hash.update(object.name); hash.update(Buffer.from(new Float64Array(object.matrixWorld.elements).buffer));
    if (!(object instanceof THREE.Mesh)) return;
    for (const attribute of (Object.values(object.geometry.attributes) as THREE.BufferAttribute[])) hash.update(Buffer.from(attribute.array.buffer, attribute.array.byteOffset, attribute.array.byteLength));
    hash.update(String(object.geometry.drawRange.count));
  });
  return hash.digest('hex');
}
test('late pause/resume and a long arbitrary request replay the same physical scene without resource churn', t => {
  const family = makeFamily(); t.after(() => dispose(family));
  const retained: { object: Mesh; geometry: THREE.BufferGeometry; positions: ArrayLike<number> }[] = [];
  family.group.traverse(object => { if (object instanceof THREE.Mesh) retained.push({ object: object as Mesh, geometry: object.geometry, positions: object.geometry.attributes.position.array }); });
  for (const [chapter, elapsed, requestElapsed] of [[0, 7.0, 0], [1, 11.2, 0], [2, 7.9, 0], [2, 38.1, 0], [3, 50.2, 25.7], [3, 89.3, 45.0], ...seeingArcFrames]) {
    const options = { stopRequested: requestElapsed > 0, requestElapsed };
    pose(family, chapter, elapsed, options); const snapshot = sceneHash(family);
    const versions = retained.map(({ object }) => (object.geometry.attributes.position as THREE.BufferAttribute).version);
    for (const motion of [false, false, true]) {
      pose(family, chapter, elapsed, { ...options, motion }); assert.equal(sceneHash(family), snapshot);
      retained.forEach(({ object }, i) => assert.equal((object.geometry.attributes.position as THREE.BufferAttribute).version, versions[i]));
    }
    pose(family, 0, .3); pose(family, chapter, elapsed, options); assert.equal(sceneHash(family), snapshot);
    for (const { object, geometry, positions } of retained) { assert.equal(object.geometry, geometry); assert.equal(object.geometry.attributes.position.array, positions); }
  }
});

test('late upper-body transfers keep every sleeve opening buried in its actual deformed garment', t => {
  const family = makeFamily(); t.after(() => dispose(family));
  const fixtures = [
    { sleeve: mesh(family.group, 'Parent · left sleeve'), cloth: mesh(family.group, 'Parent · shaped ochre cardigan') },
    { sleeve: mesh(family.group, 'Parent · right sleeve'), cloth: mesh(family.group, 'Parent · shaped ochre cardigan') },
    { sleeve: mesh(family.group, 'Child · left sleeve'), cloth: mesh(family.group, 'Child · knitted sea-glass sweater') },
    { sleeve: mesh(family.group, 'Child · right sleeve'), cloth: mesh(family.group, 'Child · knitted sea-glass sweater') },
  ];
  for (const [chapter, elapsed, requestElapsed] of [[0, 6.6, 0], [0, 10.3, 0], [1, 10.6, 0], [2, 6.95, 0], [2, 7.9, 0], [2, 8.4, 0], [3, 11.5, 0], [3, 48.5, 5.7], [3, 49.4, 6.6], [3, 50.3, 7.5], [3, 52.8, 10], ...seeingArcFrames]) {
    pose(family, chapter, elapsed, { stopRequested: requestElapsed > 0, requestElapsed });
    for (const { sleeve, cloth } of fixtures) {
      const positions = sleeve.geometry.attributes.position, uv = sleeve.geometry.attributes.uv;
      for (let vertex = 0; vertex < positions.count; vertex++) {
        if (Math.abs(uv.getY(vertex)) > 1e-7 || uv.getX(vertex) >= 1 - 1e-7) continue;
        const point = new THREE.Vector3().fromBufferAttribute(positions, vertex).applyMatrix4(sleeve.matrixWorld);
        assert.ok(clothClearance(cloth, point) >= .001, 'late motion never exposes a disconnected open shoulder ring');
      }
    }
  }
});

test('moving eye margins remain seated across brow and cheek deformation instead of floating ahead of the globe', () => {
  for (const child of [false, true]) {
    const sculpt = familyFaceSculpt(child);
    for (const [chapter, elapsed, requestElapsed] of [[0, 5.2, 0], [0, 10.3, 0], [2, 5.2, 0], [2, 6.95, 0], [2, 8.4, 0], [3, 48.5, 5.7], [3, 52.8, 10], ...seeingArcFrames]) {
      const performance = familyPerformance(frame(chapter, elapsed, { stopRequested: requestElapsed > 0, requestElapsed }));
      sculpt.set(performance[child ? 'child' : 'parent']);
      for (const side of [-1, 1]) for (const u of [-.96, -.5, 0, .5, .96]) for (const upper of [false, true]) {
        const point = sculpt.lidBorder(side * sculpt.eyeX + u * sculpt.eyeWidth, upper, side);
        const radius = Math.hypot(point[0] - side * sculpt.globeCenterX, point[1] - sculpt.globeCenterY, point[2] - sculpt.globeZ);
        assert.ok(radius <= sculpt.eyeRadius - .0002 && radius >= sculpt.eyeRadius - .00041, 'the deformed flesh margin maintains a small, bounded physical overlap with the retained eyeball');
      }
    }
  }
});

test('late attention and late-response eyes retain coverage from the real story cameras', t => {
  const family = makeFamily(); t.after(() => dispose(family));
  const names = new Set(['Continuous softly colored cheek, jaw and chin sculpture', 'Upper lid plane blending into brow', 'Lower lip softly returning into the cheek', 'Upper lip softly returning into the philtrum']);
  const uncovered: string[] = [];
  for (const [chapter, elapsed, requestElapsed] of [[0, 5.2, 0], [0, 6.85, 0], [0, 7.75, 0], [0, 10.3, 0], [1, 6.2, 0], [2, 5.2, 0], [2, 6.95, 0], [2, 7.9, 0], [2, 8.4, 0], [3, 5.8, 0], [3, 11.1, 0], [3, 48.5, 5.7], [3, 49.4, 6.6], [3, 50.3, 7.5], [3, 52.8, 10], ...seeingArcFrames]) {
    const options = { stopRequested: requestElapsed > 0, requestElapsed };
    pose(family, chapter, elapsed, options);
    const camera = new THREE.Vector3(...homeShot(chapter, elapsed).eye);
    for (const prefix of ['Parent', 'Child']) {
      const face = named(family.group, prefix + ' · face and eye line'), head = mesh(face, 'Continuous softly colored cheek, jaw and chin sculpture'), positions = head.geometry.attributes.position;
      const counts = new Map<string, { count: number; a: number; b: number }>();
      face.traverse(object => {
        if (!(object instanceof THREE.Mesh) || !names.has(object.name)) return;
        const index = object.geometry.index!;
        for (let offset = 0; offset < index.count; offset += 3) for (const [a, b] of [[index.getX(offset), index.getX(offset + 1)], [index.getX(offset + 1), index.getX(offset + 2)], [index.getX(offset + 2), index.getX(offset)]]) {
          const key = a < b ? a + ':' + b : b + ':' + a, edge = counts.get(key);
          if (edge) edge.count++; else counts.set(key, { count: 1, a, b });
        }
      });
      const boundaries = Array.from(counts.values()).filter(edge => edge.count === 1);
      for (const eye of face.children.filter(object => object.name === 'Eye set into continuous cheek')) {
        const side = eye.position.x < 0 ? -1 : 1;
        const edges = boundaries.filter(({ a, b }) => [a, b].every(i => positions.getZ(i) > 0 && positions.getY(i) > -.045 && positions.getY(i) < .13 && Math.abs(positions.getX(i) - side * .108) < .09));
        assert.ok(edges.length > 8);
        const min = Math.min(...edges.flatMap(({ a, b }) => [positions.getX(a), positions.getX(b)])), max = Math.max(...edges.flatMap(({ a, b }) => [positions.getX(a), positions.getX(b)]));
        for (const u of [-.96, -.84, 0, .84, .96]) for (const vertical of [.3, .7]) {
          const x = THREE.MathUtils.lerp(min, max, u * .5 + .5), crossings: THREE.Vector3[] = [];
          for (const { a, b } of edges) {
            const ax = positions.getX(a), bx = positions.getX(b);
            if (Math.abs(bx - ax) < 1e-10 || x < Math.min(ax, bx) || x > Math.max(ax, bx)) continue;
            const weight = (x - ax) / (bx - ax);
            crossings.push(new THREE.Vector3(x, THREE.MathUtils.lerp(positions.getY(a), positions.getY(b), weight), THREE.MathUtils.lerp(positions.getZ(a), positions.getZ(b), weight)));
          }
          crossings.sort((a, b) => a.y - b.y); assert.ok(crossings.length >= 2);
          const lower = crossings[0], upper = crossings[crossings.length - 1]; if (upper.y - lower.y < .003) continue;
          const target = face.localToWorld(lower.clone().lerp(upper, vertical)), ray = new THREE.Raycaster(camera, target.clone().sub(camera).normalize());
          const first = ray.intersectObject(face, true)[0], globe = ray.intersectObject(named(eye, 'Almond sclera following the face'))[0];
          if (!first || first.distance > (globe?.distance ?? camera.distanceTo(target) + .015) + .002) uncovered.push(`${prefix}, chapter ${chapter}, t=${elapsed}, r=${requestElapsed}, u=${u}, v=${vertical}: first=${first?.object.name}, firstDistance=${first?.distance}, eye=${globe?.distance}, target=${camera.distanceTo(target)}`);
        }
      }
    }
  }
  assert.deepEqual(uncovered, [], 'late head/face motion never opens a rear-head or sky gap');
});
