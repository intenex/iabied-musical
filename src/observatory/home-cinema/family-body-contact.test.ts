import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createHomeFamily } from './family.ts';

type Family = ReturnType<typeof createHomeFamily>;
type Frame = Parameters<Family['update']>[0];
type Mesh = THREE.Mesh<THREE.BufferGeometry>;

// This suite checks the actual factory's geometry and transforms. It neither
// paints textures nor renders pixels; visual acceptance belongs to the browser.
function makeFamily() {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement(tag: string) {
      assert.equal(tag, 'canvas');
      return { width: 0, height: 0, getContext: () => null };
    },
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

function pose(family: Family, chapter: number, elapsed: number, extra: Partial<Frame> = {}) {
  family.update({ chapter, elapsed, time: elapsed, settle: 1, motion: true, stopRequested: false, requestElapsed: 0, ...extra });
  family.group.updateMatrixWorld(true);
}

function named(root: THREE.Object3D, name: string) {
  const object = root.getObjectByName(name);
  assert.ok(object, `Missing physical fixture: ${name}`);
  return object;
}

function meshNamed(root: THREE.Object3D, name: string): Mesh {
  const object = named(root, name);
  assert.ok(object instanceof THREE.Mesh, `${name} must retain its mesh`);
  return object as Mesh;
}

function nearPoint(actual: THREE.Vector3, expected: THREE.Vector3, message: string, tolerance = 2e-6) {
  assert.ok(actual.distanceTo(expected) < tolerance, `${message}: error ${actual.distanceTo(expected)}`);
}

function nearMatrix(actual: THREE.Matrix4, expected: THREE.Matrix4, message: string, tolerance = 2e-8) {
  const error = Math.max(...actual.elements.map((value, index) => Math.abs(value - expected.elements[index])));
  assert.ok(error < tolerance, `${message}: matrix error ${error}`);
}

// Read the custom sleeve's real end ring through its UVs, excluding the seam
// duplicate. No animation-model or arm-solver helper supplies this position.
function sleeveEnd(sleeve: Mesh, end: 0 | 1) {
  const positions = sleeve.geometry.getAttribute('position'), uv = sleeve.geometry.getAttribute('uv');
  const center = new THREE.Vector3();
  let count = 0;
  for (let index = 0; index < positions.count; index++) {
    if (Math.abs(uv.getY(index) - end) > 1e-7 || uv.getX(index) >= 1 - 1e-7) continue;
    center.x += positions.getX(index); center.y += positions.getY(index); center.z += positions.getZ(index); count++;
  }
  assert.ok(count >= 8, `${sleeve.name} must have a closed endpoint ring`);
  return center.divideScalar(count).applyMatrix4(sleeve.matrixWorld);
}

function sleeveRootRing(sleeve: Mesh) {
  const positions = sleeve.geometry.getAttribute('position'), uv = sleeve.geometry.getAttribute('uv');
  const ring: THREE.Vector3[] = [];
  for (let index = 0; index < positions.count; index++) {
    if (Math.abs(uv.getY(index)) > 1e-7 || uv.getX(index) >= 1 - 1e-7) continue;
    ring.push(new THREE.Vector3().fromBufferAttribute(positions, index).applyMatrix4(sleeve.matrixWorld));
  }
  assert.ok(ring.length >= 8);
  return ring;
}

// Signed distance to the actual, currently deformed torso triangles. An odd
// number of unique forward intersections means the point is inside its closed
// cloth volume. This does not use named shoulder anchors or the skinning field.
function clothClearance(torso: Mesh, worldPoint: THREE.Vector3) {
  const point = torso.worldToLocal(worldPoint.clone()), positions = torso.geometry.getAttribute('position'), index = torso.geometry.index;
  assert.ok(index, 'The torso retains its closed triangulated cloth volume');
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), closest = new THREE.Vector3(), hit = new THREE.Vector3();
  const triangle = new THREE.Triangle(), ray = new THREE.Ray(point, new THREE.Vector3(.731, .413, .544).normalize());
  const distances: number[] = [];
  let nearest = Infinity;
  for (let offset = 0; offset < index.count; offset += 3) {
    a.fromBufferAttribute(positions, index.getX(offset));
    b.fromBufferAttribute(positions, index.getX(offset + 1));
    c.fromBufferAttribute(positions, index.getX(offset + 2));
    triangle.set(a, b, c);
    // Lathe poles contain coincident vertices; their zero-area triangles have
    // no surface and cannot participate in distance or intersection tests.
    if (triangle.getArea() < 1e-12) continue;
    triangle.closestPointToPoint(point, closest);
    nearest = Math.min(nearest, point.distanceTo(closest));
    if (ray.intersectTriangle(a, b, c, false, hit)) distances.push(point.distanceTo(hit));
  }
  assert.ok(Number.isFinite(nearest));
  distances.sort((first, second) => first - second);
  const crossings = distances.filter((distance, offset) => offset === 0 || distance - distances[offset - 1] > 1e-6).length;
  return nearest * (crossings % 2 === 1 ? 1 : -1);
}

// A face now has real orbital and oral orifices, so a single parity ray can
// leave an opening and misclassify an outside point. Sum oriented solid angles
// over every actual skin patch instead. The winding witness is checked against
// known inside/outside probes in each pose; minimum distance additionally uses
// the actual exposed corneal and oral-lining triangles, never imaginary caps.
function faceClearanceWitness(face: THREE.Object3D) {
  const skinNames = new Set(['Continuous softly colored cheek, jaw and chin sculpture', 'Upper lid plane blending into brow', 'Lower lip softly returning into the cheek', 'Upper lip softly returning into the philtrum']);
  const liningNames = new Set(['Almond sclera following the face', 'Small changing smile aperture', 'A glimpse of the upper teeth']);
  const inverse = face.matrixWorld.clone().invert(), transform = new THREE.Matrix4();
  const triangles: { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; skin: boolean }[] = [];
  face.traverse(object => {
    if (!(object instanceof THREE.Mesh) || !object.visible || (!skinNames.has(object.name) && !liningNames.has(object.name))) return;
    const positions = object.geometry.attributes.position, index = object.geometry.index;
    assert.ok(index);
    transform.multiplyMatrices(inverse, object.matrixWorld);
    for (let offset = 0; offset < index.count; offset += 3) {
      const a = new THREE.Vector3().fromBufferAttribute(positions, index.getX(offset)).applyMatrix4(transform);
      const b = new THREE.Vector3().fromBufferAttribute(positions, index.getX(offset + 1)).applyMatrix4(transform);
      const c = new THREE.Vector3().fromBufferAttribute(positions, index.getX(offset + 2)).applyMatrix4(transform);
      if (new THREE.Triangle(a, b, c).getArea() > 1e-12) triangles.push({ a, b, c, skin: skinNames.has(object.name) });
    }
  });
  const triangle = new THREE.Triangle(), closest = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), cross = new THREE.Vector3();
  const local = (point: THREE.Vector3) => {
    let nearest = Infinity, angle = 0;
    for (const surface of triangles) {
      triangle.set(surface.a, surface.b, surface.c).closestPointToPoint(point, closest);
      nearest = Math.min(nearest, point.distanceTo(closest));
      if (!surface.skin) continue;
      a.copy(surface.a).sub(point); b.copy(surface.b).sub(point); c.copy(surface.c).sub(point);
      const la = a.length(), lb = b.length(), lc = c.length();
      angle += 2 * Math.atan2(a.dot(cross.crossVectors(b, c)), la * lb * lc + a.dot(b) * lc + b.dot(c) * la + c.dot(a) * lb);
    }
    const winding = Math.abs(angle / (4 * Math.PI));
    assert.ok(Number.isFinite(nearest) && Number.isFinite(winding));
    return { winding, clearance: nearest * (winding > .5 ? 1 : -1) };
  };
  assert.ok(local(new THREE.Vector3()).winding > .85, 'the facial origin is solidly inside its actual skin shell');
  for (const point of [[-.55, 0, 0], [.55, 0, 0], [0, 0, -.55], [0, 0, .55], [0, -.55, 0]]) {
    assert.ok(local(new THREE.Vector3(...point as [number, number, number])).winding < .10, 'a known exterior probe remains outside the open facial shell');
  }
  return (worldPoint: THREE.Vector3) => local(worldPoint.clone().applyMatrix4(inverse)).clearance;
}

function tubeTip(tube: Mesh) {
  assert.ok(tube.geometry instanceof THREE.TubeGeometry);
  const { radialSegments, tubularSegments } = tube.geometry.parameters;
  const positions = tube.geometry.getAttribute('position'), center = new THREE.Vector3();
  for (let side = 0; side < radialSegments; side++) {
    const index = tubularSegments * (radialSegments + 1) + side;
    center.x += positions.getX(index); center.y += positions.getY(index); center.z += positions.getZ(index);
  }
  return center.divideScalar(radialSegments).applyMatrix4(tube.matrixWorld);
}

function pencilTip(pencil: THREE.Object3D) {
  const graphite = meshNamed(pencil, 'Graphite point at paper'), positions = graphite.geometry.getAttribute('position');
  let apexY = -Infinity;
  for (let index = 0; index < positions.count; index++) apexY = Math.max(apexY, positions.getY(index));
  const apex = new THREE.Vector3();
  let count = 0;
  for (let index = 0; index < positions.count; index++) {
    if (Math.abs(positions.getY(index) - apexY) > 1e-7) continue;
    apex.x += positions.getX(index); apex.y += positions.getY(index); apex.z += positions.getZ(index); count++;
  }
  return apex.divideScalar(count).applyMatrix4(graphite.matrixWorld);
}

test('body acting leaves the pelvis and feet planted while actual sleeve wrists retain their contacts', t => {
  const family = makeFamily(); t.after(() => disposeFamily(family));
  pose(family, 0, 0);
  const roots = [named(family.group, 'Parent · seated body'), named(family.group, 'Child · seated body')];
  const planted: THREE.Object3D[] = [];
  for (const root of roots) root.traverse(object => {
    if (['Weight-bearing seated thigh', 'Tapered trouser leg', 'Wool sock', 'Soft felt slipper', 'Slipper sole'].includes(object.name)) planted.push(object);
  });
  assert.equal(planted.length, 20);
  const plantedMatrices = planted.map(object => object.matrixWorld.clone());
  const rootMatrices = roots.map(object => object.matrixWorld.clone());
  const sleeves = ['Parent · left sleeve', 'Parent · right sleeve', 'Child · left sleeve', 'Child · right sleeve'].map(name => meshNamed(family.group, name));
  const parentUpper = named(roots[0], 'Parent · neck and head attachments'), childUpper = named(roots[1], 'Child · neck and head attachments');
  const shoulders = [
    { upper: parentUpper, local: new THREE.Vector3(-.16, 1.60, .045) },
    { upper: parentUpper, local: new THREE.Vector3(.16, 1.60, .04) },
    { upper: childUpper, local: new THREE.Vector3(-.125, 1.40, .02) },
    { upper: childUpper, local: new THREE.Vector3(.125, 1.40, .02) },
  ];
  const startingShoulders = shoulders.map(({ upper, local }) => local.clone().applyMatrix4(upper.matrixWorld));
  const shoulderTravel = [0, 0, 0, 0];
  const hands = [named(family.group, 'Parent · resting left hand'), named(family.group, 'Parent · protective right hand'), named(family.group, 'Child · left hand')];
  const drawingHand = named(family.group, 'Child · pencil grip, thumb against index'), releasedHand = named(family.group, 'Child · seeking parent hand');
  for (let chapter = 0; chapter < 4; chapter++) for (const elapsed of [0, .7, 1.65, 1.85, 2.1, 2.6, 3.3, 5.8, 14]) {
    pose(family, chapter, elapsed, { stopRequested: chapter === 3, requestElapsed: Math.max(0, elapsed - 2) });
    roots.forEach((root, index) => nearMatrix(root.matrixWorld, rootMatrices[index], `${root.name} remains at its chair`));
    planted.forEach((object, index) => nearMatrix(object.matrixWorld, plantedMatrices[index], `${object.name} stays planted in chapter ${chapter}`));
    const wrists = [...hands, drawingHand.visible && drawingHand.parent?.visible ? drawingHand : releasedHand];
    sleeves.forEach((sleeve, index) => {
      const actualShoulder = sleeveEnd(sleeve, 0);
      nearPoint(actualShoulder, shoulders[index].local.clone().applyMatrix4(shoulders[index].upper.matrixWorld), `${sleeve.name} starts at its transformed shoulder`);
      nearPoint(sleeveEnd(sleeve, 1), wrists[index].getWorldPosition(new THREE.Vector3()), `${sleeve.name} ends at its real wrist`);
      shoulderTravel[index] = Math.max(shoulderTravel[index], actualShoulder.distanceTo(startingShoulders[index]));
    });
  }
  assert.ok(shoulderTravel[0] > .06 && shoulderTravel[2] > .10, 'Both upper bodies perform a substantial weight transfer above planted hips');
});

test('every open sleeve root is physically buried inside the deformed garment, with the former exposed placement rejected', t => {
  const family = makeFamily(); t.after(() => disposeFamily(family));
  const fixtures = [
    { who: 'Parent', side: 'left', torsoName: 'Parent · shaped ochre cardigan', oldCenter: new THREE.Vector3(-.285, 1.655, .045) },
    { who: 'Parent', side: 'right', torsoName: 'Parent · shaped ochre cardigan', oldCenter: new THREE.Vector3(.285, 1.655, .04) },
    { who: 'Child', side: 'left', torsoName: 'Child · knitted sea-glass sweater', oldCenter: new THREE.Vector3(-.19, 1.448, .02) },
    { who: 'Child', side: 'right', torsoName: 'Child · knitted sea-glass sweater', oldCenter: new THREE.Vector3(.19, 1.448, .02) },
  ].map(({ who, side, torsoName, oldCenter }) => ({
    sleeve: meshNamed(family.group, `${who} · ${side} sleeve`),
    torso: meshNamed(family.group, torsoName),
    upper: named(family.group, `${who} · neck and head attachments`), oldCenter,
  }));
  pose(family, 0, 0);
  for (const { sleeve, torso, upper, oldCenter } of fixtures) {
    const center = sleeveEnd(sleeve, 0), formerCenter = oldCenter.clone().applyMatrix4(upper.matrixWorld);
    // Counterfactual negative control: move this real opening's cross-section
    // to its former outer-edge center. The physical gate must reject it.
    const formerOpening = sleeveRootRing(sleeve).map(point => point.sub(center).add(formerCenter));
    assert.ok(formerOpening.some(point => clothClearance(torso, point) < -.01), `${sleeve.name} former exposed opening must fail the volume gate`);
  }
  for (let chapter = 0; chapter < 4; chapter++) for (const elapsed of [0, .7, 1.49, 1.85, 2.1, 2.45, 2.6, 3.3, 3.9, 5.8, 8]) {
    pose(family, chapter, elapsed, { stopRequested: chapter === 3, requestElapsed: Math.max(0, elapsed - 2) });
    for (const { sleeve, torso } of fixtures) {
      const ring = sleeveRootRing(sleeve);
      const midpoints = ring.map((point, index) => point.clone().add(ring[(index + 1) % ring.length]).multiplyScalar(.5));
      for (const point of [...ring, ...midpoints, sleeveEnd(sleeve, 0)]) {
        const clearance = clothClearance(torso, point);
        assert.ok(clearance >= .001, `${sleeve.name} opening must be at least 1mm inside actual torso triangles in chapter ${chapter}, t=${elapsed}; clearance=${clearance}`);
      }
    }
  }
});

test('the upper garment physically follows the same shoulder girdle through the drawing and protective poses', t => {
  const family = makeFamily(); t.after(() => disposeFamily(family));
  pose(family, 0, 0);
  const fixtures = [
    { torso: meshNamed(family.group, 'Parent · shaped ochre cardigan'), upper: named(family.group, 'Parent · neck and head attachments'), shoulderHeight: 1.60 },
    { torso: meshNamed(family.group, 'Child · knitted sea-glass sweater'), upper: named(family.group, 'Child · neck and head attachments'), shoulderHeight: 1.40 },
  ].map(({ torso, upper, shoulderHeight }) => {
    const positions = torso.geometry.getAttribute('position'), inverse = upper.matrixWorld.clone().invert();
    const vertices: { index: number; local: THREE.Vector3 }[] = [];
    for (let index = 0; index < positions.count; index++) {
      const local = new THREE.Vector3().fromBufferAttribute(positions, index).applyMatrix4(torso.matrixWorld).applyMatrix4(inverse);
      if (local.y >= shoulderHeight) vertices.push({ index, local });
    }
    assert.ok(vertices.length >= 64, 'The physical shoulder and neckline rings are included');
    return { torso, upper, vertices };
  });
  for (const [chapter, elapsed] of [[0, 2.4], [0, 3.9], [1, 2.4], [2, 1.5], [2, 3.4], [3, 2.1], [3, 5.8]]) {
    pose(family, chapter, elapsed);
    for (const { torso, upper, vertices } of fixtures) {
      const positions = torso.geometry.getAttribute('position');
      for (const { index, local } of vertices) nearPoint(
        new THREE.Vector3().fromBufferAttribute(positions, index).applyMatrix4(torso.matrixWorld),
        local.clone().applyMatrix4(upper.matrixWorld),
        `${torso.name} shoulder cloth remains attached to the moving neck`,
      );
    }
  }
});

test('body motion preserves real pencil-to-paper contact and the put-down handoff', t => {
  const family = makeFamily(); t.after(() => disposeFamily(family));
  const held = named(family.group, 'Held pencil · tip is drawing frame origin'), rested = named(family.group, 'Pencil set down beside the family drawing');
  const paper = meshNamed(family.group, 'Child’s drawing · the enduring hero object');
  const gripHand = named(family.group, 'Child · pencil grip, thumb against index'), releasedHand = named(family.group, 'Child · seeking parent hand');
  const ray = new THREE.Raycaster();
  for (const chapter of [0, 1]) for (const elapsed of [0, .7, 1.65, 1.85, 2.4, 3.3, 5.8]) {
    pose(family, chapter, elapsed);
    const point = pencilTip(held);
    ray.set(new THREE.Vector3(point.x, 3, point.z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(paper, false)[0];
    assert.ok(hit, `The physical graphite point stays over the paper in chapter ${chapter}`);
    const gap = point.y - hit.point.y;
    assert.ok(gap >= 0 && gap < .0015, `The graphite point contacts the actual paper triangles: gap ${gap}`);
  }
  pose(family, 2, 2.1 - 1e-6);
  const beforeWrist = gripHand.matrixWorld.clone(), beforePencil = held.matrixWorld.clone();
  pose(family, 2, 2.1);
  nearMatrix(held.matrixWorld, rested.matrixWorld, 'Held and rested pencil frames coincide at the handoff');
  nearMatrix(held.matrixWorld, beforePencil, 'The physical pencil has no handoff jump', 2e-6);
  nearMatrix(releasedHand.matrixWorld, beforeWrist, 'The released hand starts at the actual grip', 2e-6);
  assert.equal(held.visible, false);
  assert.equal(rested.visible, true);
  assert.equal(releasedHand.visible, true);
});

test('the authored index-tip center retains the tablet target while the body settles', t => {
  const family = makeFamily(); t.after(() => disposeFamily(family));
  const requestHand = named(family.group, 'Parent · resting left hand'), index = meshNamed(requestHand, 'Index finger');
  const tablet = named(family.group, 'Family tablet · request interface'), icon = meshNamed(tablet, 'Stop request square · physical tap target');
  icon.geometry.computeBoundingBox();
  assert.ok(icon.geometry.boundingBox);
  const top = icon.position.y + icon.geometry.boundingBox.max.y;
  const shoulders: THREE.Vector3[] = [];
  for (const elapsed of [1.85, 2.1, 2.6, 3.3, 5.8, 14]) {
    pose(family, 3, elapsed, { stopRequested: true, requestElapsed: Math.max(0, elapsed - 2) });
    const point = tablet.worldToLocal(tubeTip(index));
    assert.ok(Math.abs(point.x - icon.position.x) < 2e-6 && Math.abs(point.z - icon.position.z) < 2e-6, 'The real index end ring stays over the stop square');
    assert.ok(Math.abs(point.y - top - .0093) < .001, `The index end-ring center retains its authored stop-square reference offset: ${point.y - top}`);
    shoulders.push(named(family.group, 'Parent · left shoulder anchor').getWorldPosition(new THREE.Vector3()));
  }
  assert.ok(shoulders.some(point => point.distanceTo(shoulders[0]) > .001), 'This contact is tested during real shoulder movement');
});

test('the protective palms remain on the receiving person as both chests lean and settle', t => {
  const family = makeFamily(); t.after(() => disposeFamily(family));
  const contacts = [
    { hand: named(family.group, 'Parent · protective right hand'), receiver: named(family.group, 'Child · protective palm contact') },
    { hand: named(family.group, 'Child · left hand'), receiver: named(family.group, 'Parent · child palm contact') },
  ];
  for (const [chapter, elapsed] of [[2, 3.3], [2, 3.8], [2, 5.8], [3, 0], [3, 1.85], [3, 2.6], [3, 5.8]]) {
    pose(family, chapter, elapsed, { stopRequested: chapter === 3, requestElapsed: Math.max(0, elapsed - 2) });
    for (const { hand, receiver } of contacts) {
      const palm = meshNamed(hand, 'Sculpted palm'), surface = receiver.getWorldPosition(new THREE.Vector3());
      // The palm is a transformed unit sphere. The receiving surface must be
      // on its real lower skin, not merely near an independently placed wrist.
      const inPalm = palm.worldToLocal(surface.clone());
      assert.ok(inPalm.y < -.8 && Math.abs(inPalm.length() - 1) < .08, `${hand.name} actual palm skin contacts ${receiver.name}: ${inPalm.toArray()}`);
      const pad = new THREE.Vector3(0, -.023, .075).applyMatrix4(hand.matrixWorld);
      nearPoint(pad, surface, `${hand.name} remains locked to its receiving chest`);
    }
  }
});

test('the seeking hand seats a real palm heel and four fingers without stretching the receiving sleeve', t => {
  const family = makeFamily(); t.after(() => disposeFamily(family));
  const hand = named(family.group, 'Child · left hand'), palm = meshNamed(hand, 'Sculpted palm');
  const cardigan = meshNamed(family.group, 'Parent · shaped ochre cardigan'), sleeve = meshNamed(family.group, 'Child · left sleeve');
  const point = new THREE.Vector3();
  for (const [chapter, elapsed, requestElapsed] of [[2, 3.3, 0], [2, 5.8, 0], [2, 6.8, 0], [2, 8.4, 0], [2, 13, 0], [3, 1.85, 0], [3, 48.5, 5.7], [3, 52.8, 10], [3, 238.7, 37.4]]) {
    pose(family, chapter, elapsed, { stopRequested: requestElapsed > 0, requestElapsed });
    let heelGap = Infinity;
    const palmSkin = palm.geometry.attributes.position;
    for (let vertex = 0; vertex < palmSkin.count; vertex++) {
      point.fromBufferAttribute(palmSkin, vertex);
      // The palm's actual proximal underside, away from the named central pad.
      if (point.z > -.20 || point.z < -.75 || point.y > -.60) continue;
      const clearance = clothClearance(cardigan, point.applyMatrix4(palm.matrixWorld));
      assert.ok(clearance <= .001, `Real palm heel does not enter cardigan at chapter=${chapter}, t=${elapsed}: ${clearance}`);
      heelGap = Math.min(heelGap, -clearance);
    }
    assert.ok(heelGap < .012, `A real palm heel surface lies within 12mm of fabric at chapter=${chapter}, t=${elapsed}: ${heelGap}`);
    for (const name of ['Index finger', 'Middle finger', 'Ring finger', 'Little finger']) {
      const finger = meshNamed(hand, name), skin = finger.geometry.attributes.position;
      let nearest = Infinity;
      for (let vertex = 0; vertex < skin.count; vertex += 8) {
        point.fromBufferAttribute(skin, vertex).applyMatrix4(finger.matrixWorld);
        const clearance = clothClearance(cardigan, point);
        assert.ok(clearance <= 0, `${name} skin clears actual cardigan at chapter=${chapter}, t=${elapsed}`);
        nearest = Math.min(nearest, -clearance);
      }
      assert.ok(nearest < .025, `${name} follows the cardigan contour within 25mm rather than hovering as an isolated hook: ${nearest}`);
    }
    const positions = sleeve.geometry.attributes.position, uv = sleeve.geometry.attributes.uv, elbow = new THREE.Vector3(); let count = 0;
    for (let vertex = 0; vertex < positions.count; vertex++) if (Math.abs(uv.getY(vertex) - .5) < 1e-7 && uv.getX(vertex) < 1 - 1e-7) {
      elbow.add(point.fromBufferAttribute(positions, vertex)); count++;
    }
    assert.ok(count >= 8); elbow.divideScalar(count).applyMatrix4(sleeve.matrixWorld);
    const shoulder = sleeveEnd(sleeve, 0), wrist = sleeveEnd(sleeve, 1);
    assert.ok(Math.abs(shoulder.distanceTo(elbow) - .35) < .003, 'the actual receiving upper sleeve retains its 35cm span');
    assert.ok(Math.abs(elbow.distanceTo(wrist) - .34) < .003, 'the actual receiving forearm retains its 34cm span instead of stretching across the gap');
    assert.ok(elbow.y < (shoulder.y + wrist.y) * .5, 'the physical elbow folds below the shoulder-to-wrist chord');
  }
});

test('the chosen rest lowers the actual temple toward the parent cloth and folds the supporting elbow', t => {
  const family = makeFamily(); t.after(() => disposeFamily(family));
  const childFace = named(family.group, 'Child · face and eye line'), parentFace = named(family.group, 'Parent · face and eye line');
  const skin = meshNamed(childFace, 'Continuous softly colored cheek, jaw and chin sculpture');
  const cardigan = meshNamed(family.group, 'Parent · shaped ochre cardigan'), sleeve = meshNamed(family.group, 'Parent · right sleeve');
  const reference = new THREE.Vector3(-.23, .06, .06), point = new THREE.Vector3();
  function temple() {
    const positions = skin.geometry.attributes.position, surface = new THREE.Vector3(); let nearest = Infinity;
    for (let vertex = 0; vertex < positions.count; vertex++) {
      point.fromBufferAttribute(positions, vertex);
      const distance = point.distanceToSquared(reference);
      if (distance < nearest) { nearest = distance; surface.copy(point); }
    }
    return surface.applyMatrix4(skin.matrixWorld);
  }
  function checkRest(chapter: number, looking: number, resting: number, requestStarted = 0) {
    pose(family, chapter, looking, { stopRequested: requestStarted > 0, requestElapsed: requestStarted > 0 ? looking - requestStarted : 0 });
    const up = temple(), beforeGap = -clothClearance(cardigan, up);
    pose(family, chapter, resting, { stopRequested: requestStarted > 0, requestElapsed: requestStarted > 0 ? resting - requestStarted : 0 });
    const down = temple(), afterGap = -clothClearance(cardigan, down);
    assert.ok(down.y < up.y - .03, 'the rest belongs to a visibly lower ribcage/head silhouette after the look-up');
    assert.ok(afterGap < beforeGap - .08 && afterGap < .20, 'actual temple skin approaches the actual upper cardigan, not just a named head anchor');
    assert.ok(afterGap >= 0, 'the temple does not penetrate the parent cloth');

    const positions = sleeve.geometry.attributes.position, uv = sleeve.geometry.attributes.uv, elbow = new THREE.Vector3(); let count = 0;
    for (let vertex = 0; vertex < positions.count; vertex++) if (Math.abs(uv.getY(vertex) - .5) < 1e-7 && uv.getX(vertex) < 1 - 1e-7) {
      elbow.add(point.fromBufferAttribute(positions, vertex)); count++;
    }
    assert.ok(count >= 8); elbow.divideScalar(count).applyMatrix4(sleeve.matrixWorld);
    const shoulder = sleeveEnd(sleeve, 0), wrist = sleeveEnd(sleeve, 1);
    assert.ok(Math.abs(elbow.x - shoulder.x) < .32, 'the upper arm bends beside the torso instead of reaching half a meter sideways');
    // The nearer upper-back receiver is lower than the former far shoulder.
    // A fixed 200mm drop below that moving wrist rejected a natural 105-degree
    // bend. Inspect the real joint and both physical limb spans instead.
    const jointAngle = THREE.MathUtils.radToDeg(shoulder.clone().sub(elbow).angleTo(wrist.clone().sub(elbow)));
    assert.ok(jointAngle > 75 && jointAngle < 135, `the actual support joint remains visibly bent: ${jointAngle} degrees`);
    assert.ok(elbow.y < shoulder.y - .30, 'the real supporting elbow falls beside the torso');
    assert.ok(shoulder.distanceTo(elbow) < .46 && elbow.distanceTo(wrist) < .43, 'neither limb segment grows to preserve a distant shoulder contact');
    assert.ok(shoulder.distanceTo(wrist) < 1.05, 'body convergence shortens the actual protective sleeve span');

  }
  checkRest(2, 6.95, 10);
  checkRest(3, 48.5, 52.8, 42.8);
});

test('all referenced child forehead and head vertices clear the parent through the settle and late quiet response', t => {
  const family = makeFamily(); t.after(() => disposeFamily(family));
  const parentFace = named(family.group, 'Parent · face and eye line'), childFace = named(family.group, 'Child · face and eye line');
  const childSkin = meshNamed(childFace, 'Continuous softly colored cheek, jaw and chin sculpture'), positions = childSkin.geometry.attributes.position;
  const referenced = new Set<number>(Array.from(childSkin.geometry.index!.array));
  const point = new THREE.Vector3(), local = new THREE.Vector3(), inverse = new THREE.Matrix4(), transform = new THREE.Matrix4();
  const directions: THREE.Vector3[] = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) directions.push(new THREE.Vector3(x, y, z).normalize());
  const surfaceNames = new Set(['Continuous softly colored cheek, jaw and chin sculpture', 'Upper lid plane blending into brow', 'Lower lip softly returning into the cheek', 'Upper lip softly returning into the philtrum', 'Almond sclera following the face', 'Small changing smile aperture', 'A glimpse of the upper teeth']);
  const poses = [[2, 5.2, 0], [2, 6.95, 0], [2, 8.4, 0], [2, 9.3, 0], [2, 10, 0], [2, 22.2, 0], [3, 5.8, 0], [3, 48.5, 5.7], [3, 49.4, 6.6], [3, 50.3, 7.5], [3, 52.8, 10], [3, 60, 17.2], [3, 64.7, 21.9], [3, 65.5, 22.7], [3, 66.3, 23.5], [3, 92.8, 50], [3, 238, 36.7], [3, 238.7, 37.4], [3, 239.4, 38.1],
    // Lead, overlap and follow-through of each of the four quiet thoughts,
    // with independently phased global-clock breathing still active.
    ...[16.1, 17.2, 18.1, 29.8, 30.9, 31.8, 46, 47.1, 48, 60.9, 62, 62.9].map(response => [3, 42.8 + response, response])];
  for (const [chapter, elapsed, requestElapsed] of poses) {
    pose(family, chapter, elapsed, { stopRequested: requestElapsed > 0, requestElapsed });
    const parentClearance = faceClearanceWitness(parentFace);
    inverse.copy(parentFace.matrixWorld).invert();
    const support = directions.map(() => -Infinity);
    parentFace.traverse(object => {
      if (!(object instanceof THREE.Mesh) || !object.visible || !surfaceNames.has(object.name)) return;
      transform.multiplyMatrices(inverse, object.matrixWorld);
      const parentPositions = object.geometry.attributes.position;
      for (let vertex = 0; vertex < parentPositions.count; vertex++) {
        local.fromBufferAttribute(parentPositions, vertex).applyMatrix4(transform);
        directions.forEach((direction, index) => { support[index] = Math.max(support[index], local.dot(direction)); });
      }
    });
    // Each support plane contains every actual parent triangle, so a point
    // beyond it by 10mm is provably clear. Every remaining referenced child
    // vertex uses calibrated winding and exact triangle distance: no stride,
    // anatomical-X filter or assumed ellipsoid can omit the upper forehead.
    for (const vertex of referenced) {
      point.fromBufferAttribute(positions, vertex).applyMatrix4(childSkin.matrixWorld);
      local.copy(point).applyMatrix4(inverse);
      if (directions.some((direction, index) => local.dot(direction) - support[index] > .010)) continue;
      const gap = parentClearance(point);
      assert.ok(gap < -.008, `head clearance at chapter=${chapter}, t=${elapsed}, request=${requestElapsed}, child vertex=${vertex}, signed gap=${gap}`);
    }
  }
});

test('all body, face and sleeve geometry stays finite and retains its resources across the complete story', t => {
  const family = makeFamily(); t.after(() => disposeFamily(family));
  const objects: THREE.Object3D[] = [], meshes: Mesh[] = [];
  family.group.traverse(object => { objects.push(object); if (object instanceof THREE.Mesh) meshes.push(object as Mesh); });
  const resources = meshes.map(mesh => ({
    mesh, geometry: mesh.geometry, material: mesh.material, index: mesh.geometry.index,
    indexArray: mesh.geometry.index?.array,
    attributes: Object.entries(mesh.geometry.attributes).map(([name, attribute]) => {
      assert.ok(attribute instanceof THREE.BufferAttribute, `${mesh.name} retains a directly inspectable buffer`);
      return { name, attribute, array: attribute.array };
    }),
  }));
  const people = named(family.group, 'Family · present through chapter 3, absent in chapter 4');
  for (let chapter = 0; chapter < 5; chapter++) for (const requested of [false, true]) for (const elapsed of [0, .7, 1.65, 1.85, 2.1, 3.3, 5.8, 14]) {
    pose(family, chapter, elapsed, { stopRequested: requested, requestElapsed: Math.max(0, elapsed - 2) });
    const currentObjects: THREE.Object3D[] = [];
    family.group.traverse(object => currentObjects.push(object));
    assert.equal(currentObjects.length, objects.length);
    currentObjects.forEach((object, index) => { assert.equal(object, objects[index]); assert.ok(object.matrixWorld.elements.every(Number.isFinite)); });
    for (const retained of resources) {
      assert.equal(retained.mesh.geometry, retained.geometry);
      assert.equal(retained.mesh.material, retained.material);
      assert.equal(retained.geometry.index, retained.index);
      assert.equal(retained.geometry.index?.array, retained.indexArray);
      assert.equal(Object.keys(retained.geometry.attributes).length, retained.attributes.length);
      for (const { name, attribute, array } of retained.attributes) {
        assert.equal(retained.geometry.getAttribute(name), attribute);
        assert.equal(attribute.array, array);
        for (const number of array) if (!Number.isFinite(number)) assert.fail(`${retained.mesh.name} has nonfinite ${name}`);
      }
    }
    assert.equal(people.visible, chapter < 4);
  }
});

test('pausing and resuming the same physical pose preserves every world matrix and vertex-buffer version', t => {
  const family = makeFamily(); t.after(() => disposeFamily(family));
  // Independent fixtures for the meaningful poses selected by the five-shot
  // renderer. Chapter four is the absence cut, covered by the complete story.
  for (const [chapter, elapsed] of [[0, 5.2], [1, 4.5], [2, 5.2], [3, 5.8]]) {
    pose(family, chapter, elapsed);
    const objects: { object: THREE.Object3D; matrix: THREE.Matrix4 }[] = [];
    const buffers: { attribute: THREE.BufferAttribute; version: number }[] = [];
    family.group.traverse(object => {
      objects.push({ object, matrix: object.matrixWorld.clone() });
      if (!(object instanceof THREE.Mesh)) return;
      for (const attribute of Object.values(object.geometry.attributes)) {
        assert.ok(attribute instanceof THREE.BufferAttribute);
        buffers.push({ attribute, version: attribute.version });
      }
    });
    for (const motion of [false, false, true]) {
      pose(family, chapter, elapsed, { motion });
      for (const { object, matrix } of objects) nearMatrix(object.matrixWorld, matrix, `${object.name} holds the same pose on a motion toggle`);
      for (const { attribute, version } of buffers) assert.equal(attribute.version, version, 'An unchanged paused pose does not rewrite a vertex buffer');
    }
  }
});

test('the protective hand clears the face and receiving chest on its approach and both palms meet real cloth after arrival', t => {
  const family = makeFamily(); t.after(() => disposeFamily(family));
  const protectiveHand = named(family.group, 'Parent · protective right hand');
  const protectivePalm = meshNamed(protectiveHand, 'Sculpted palm');
  const childCloth = meshNamed(family.group, 'Child · knitted sea-glass sweater');
  const childUpper = named(family.group, 'Child · neck and head attachments');
  const childReceiver = named(family.group, 'Child · protective palm contact');
  const childFace = named(family.group, 'Child · face and eye line');
  // A high route can clear the sweater while still brushing the mouth/chin.
  // Inspect the complete actual face surface throughout the earlier invitation
  // and crossing, independently of authored wrist or shoulder coordinates.
  for (const elapsed of [1.68, 1.82, 1.90, 2.04, 2.24, 2.44, 2.64]) {
    pose(family, 2, elapsed);
    const faceClearance = faceClearanceWitness(childFace);
    const positions = protectivePalm.geometry.attributes.position;
    for (let index = 0; index < positions.count; index += 13) {
      const point = new THREE.Vector3().fromBufferAttribute(positions, index).applyMatrix4(protectivePalm.matrixWorld);
      const clearance = faceClearance(point);
      assert.ok(clearance < -.025, `The approaching palm stays at least 25mm clear of actual child face triangles at t=${elapsed}; signed clearance=${clearance}`);
    }
    for (const name of ['Index finger', 'Middle finger', 'Ring finger', 'Little finger']) {
      const clearance = faceClearance(tubeTip(meshNamed(protectiveHand, name)));
      assert.ok(clearance < -.025, `The approaching ${name} stays at least 25mm clear of actual child face triangles at t=${elapsed}; signed clearance=${clearance}`);
    }
  }
  // Sample the real palm surface and rounded finger endpoints. The causal
  // pre-contact window was the visible chest sweep in the former trajectory.
  for (const elapsed of [2.04, 2.24, 2.44, 2.64]) {
    pose(family, 2, elapsed);
    const positions = protectivePalm.geometry.attributes.position;
    for (let index = 0; index < positions.count; index += 13) {
      const point = new THREE.Vector3().fromBufferAttribute(positions, index).applyMatrix4(protectivePalm.matrixWorld);
      const clearance = clothClearance(childCloth, point);
      assert.ok(clearance < -.009, `The approaching palm stays clear of actual child cloth at t=${elapsed}; signed clearance=${clearance}`);
    }
    for (const name of ['Index finger', 'Middle finger', 'Ring finger', 'Little finger']) {
      const clearance = clothClearance(childCloth, tubeTip(meshNamed(protectiveHand, name)));
      assert.ok(clearance < -.009, `The rounded ${name} clears the child's chest at t=${elapsed}; signed clearance=${clearance}`);
    }
    // Once the palm crosses into the child's lateral corridor, its physical
    // pad has already gone behind and above the receiving shoulder.
    if (elapsed >= 2.24) {
      const pad = childUpper.worldToLocal(new THREE.Vector3(0, -.023, .075).applyMatrix4(protectiveHand.matrixWorld));
      const receiver = childUpper.worldToLocal(childReceiver.getWorldPosition(new THREE.Vector3()));
      assert.ok(pad.y > receiver.y + .055 && pad.z < receiver.z - .045, `The actual lower palm passes above and behind the receiving shoulder at t=${elapsed}: ${pad.clone().sub(receiver).toArray()}`);
    }
  }
  const contacts = [
    { hand: protectiveHand, receiver: childReceiver, cloth: childCloth, clearance: .018 },
    { hand: named(family.group, 'Child · left hand'), receiver: named(family.group, 'Parent · child palm contact'), cloth: meshNamed(family.group, 'Parent · shaped ochre cardigan'), clearance: .012 },
  ];
  for (const [chapter, elapsed] of [[2, 3.3], [2, 3.8], [2, 4.2], [2, 5.8], [3, 0], [3, 1.85], [3, 2.6], [3, 5.8]]) {
    pose(family, chapter, elapsed, { stopRequested: chapter === 3, requestElapsed: Math.max(0, elapsed - 2) });
    for (const { hand, receiver, cloth, clearance } of contacts) {
      const surface = receiver.getWorldPosition(new THREE.Vector3());
      assert.ok(Math.abs(clothClearance(cloth, surface)) < 2e-6, `${receiver.name} lies on the actual deformed cloth triangles in chapter ${chapter}, t=${elapsed}`);
      const palm = meshNamed(hand, 'Sculpted palm');
      assert.ok(clothClearance(cloth, palm.getWorldPosition(new THREE.Vector3())) < -clearance, `${hand.name} keeps its real palm outside the receiving garment`);
      for (const name of ['Index finger', 'Middle finger', 'Ring finger', 'Little finger']) {
        const tipClearance = clothClearance(cloth, tubeTip(meshNamed(hand, name)));
        assert.ok(tipClearance < -.002, `${hand.name} ${name} remains more than 2mm outside actual receiving cloth in chapter ${chapter}, t=${elapsed}; signed clearance=${tipClearance}`);
      }
    }
  }
});
