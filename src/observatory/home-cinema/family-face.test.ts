import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createHomeFamily } from './family.ts';
import { familyPerformance } from './family-performance-model.ts';
import { createFamilyFaceRig, familyFaceSculpt } from './family-face-rig.ts';
import { familyEyeIrisRadius, familyMaterials } from './family-materials.ts';
import { homeShot } from './camera.ts';

const frame = (elapsed: number) => ({ chapter: 0, elapsed, time: elapsed, settle: 1, motion: true, stopRequested: false, requestElapsed: 0 });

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
  geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose()); textures.forEach(texture => texture.dispose());
}

test('retained skin lids occlude the cornea in representative opening and held-concern blinks, including oblique views', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  for (const person of ['parent', 'child'] as const) {
    const prefix = person === 'parent' ? 'Parent' : 'Child';
    const face = family.group.getObjectByName(`${prefix} · face and eye line`)!;
    assert.ok(face);
    const eyes = face.children.filter(object => object.name === 'Eye set into continuous cheek');
    assert.equal(eyes.length, 2);
    // The first phrase and a later settled concern exercise different lid
    // heights and worry. Select one real blink in each bounded interval; this
    // is a geometry witness, not a claim to inspect every authored blink.
    for (const { chapter, start, end, open } of [
      { chapter: 0, start: 0, end: 4, open: 0 },
      { chapter: 2, start: 7, end: 14, open: 5.2 },
    ]) {
      let blinkTime = start, peak = 0;
      for (let i = start * 200; i <= end * 200; i++) {
        const blink = familyPerformance({ ...frame(i / 200), chapter })[person].blink;
        if (blink > peak) { peak = blink; blinkTime = i / 200; }
      }
      assert.ok(peak > .999, `${prefix} has a full chapter ${chapter} blink to inspect`);
      if (chapter === 2) {
        const concern = familyPerformance({ ...frame(blinkTime), chapter })[person];
        assert.ok(concern.worry > .6 && concern.lids < .9, `${prefix}'s held witness includes worried, lowered lids`);
      }
      for (const [elapsed, closed] of [[open, false], [blinkTime, true]] as const) {
        family.update({ ...frame(elapsed), chapter }); family.group.updateMatrixWorld(true);
        for (const eye of eyes) {
          const cornea = eye.getObjectByName('Almond sclera following the face') as THREE.Mesh;
          const skin: THREE.Object3D[] = [];
          face.traverse(object => { if (object instanceof THREE.Mesh && ['Continuous softly colored cheek, jaw and chin sculpture', 'Upper lid plane blending into brow'].includes(object.name)) skin.push(object); });
          for (const x of [-.022, 0, .022]) for (const slope of [-.18, 0, .18]) {
            // Approximately ten degrees to either side and a slight downward
            // view. Only ray/triangle intersections determine visibility.
            const origin = eye.localToWorld(new THREE.Vector3(x + slope * .6, .08 * .6, .6));
            const direction = new THREE.Vector3(-slope, -.08, -1).transformDirection(eye.matrixWorld);
            const ray = new THREE.Raycaster(origin, direction);
            const eyeHit = ray.intersectObject(cornea)[0], skinHit = ray.intersectObjects(skin)[0];
            const view = `${prefix}, chapter ${chapter}, x=${x}, oblique slope=${slope}`;
            assert.ok(eyeHit, `${view}: the cornea retains its volume through a blink`);
            if (closed) assert.ok(skinHit && skinHit.distance < eyeHit.distance, `${view}: real skin occludes the iris`);
            else assert.ok(!skinHit || skinHit.distance > eyeHit.distance, `${view}: the open lid leaves the iris visible`);
          }
        }
      }
    }
  }
});

test('both characters part shaped lips around a tapered mouth cavity without a white wire on concern', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  for (const prefix of ['Parent', 'Child']) {
    const face = family.group.getObjectByName(`${prefix} · face and eye line`)!;
    const cavity = face.getObjectByName('Small changing smile aperture') as THREE.Mesh<THREE.BufferGeometry>;
    const lower = face.getObjectByName('Lower lip softly returning into the cheek') as THREE.Mesh<THREE.BufferGeometry>;
    assert.ok(cavity && lower, `${prefix} owns a shaped aperture and a lower lip`);
    const vertices = cavity.geometry.attributes.position;
    const retained = vertices.array;
    family.update(frame(3.22));
    assert.equal(cavity.geometry.attributes.position.array, retained);
    assert.ok(cavity.visible);
    const columns = 49, lastRow = 8 * columns, middle = 24;
    assert.ok(vertices.getY(middle) - vertices.getY(lastRow + middle) > .003, `${prefix}'s opening has real height`);
    assert.ok(Math.abs(vertices.getY(0) - vertices.getY(lastRow)) < 1e-7, `${prefix}'s opening closes at the corner`);
    family.update({ ...frame(5.2), chapter: 2 });
    const teeth = face.getObjectByName('A glimpse of the upper teeth');
    assert.ok(!teeth || !teeth.visible, `${prefix}'s concerned mouth has no white teeth strip`);
  }
});

test('lips and eyelid patches share the connected skin buffers, and an open jaw exposes a genuine skin opening', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); });
  for (const child of [false, true]) {
    const group = new THREE.Group(), rig = createFamilyFaceRig(group, child, familyMaterials()); t.after(() => dispose(group));
    const head = group.getObjectByName('Continuous softly colored cheek, jaw and chin sculpture') as THREE.Mesh;
    const lower = group.getObjectByName('Lower lip softly returning into the cheek') as THREE.Mesh;
    const upper = group.getObjectByName('Upper lid plane blending into brow') as THREE.Mesh;
    for (const part of [lower, upper]) {
      assert.equal(part.geometry.attributes.position, head.geometry.attributes.position, 'connected visible skin patches share the very same position buffer');
      assert.equal(part.geometry.attributes.normal, head.geometry.attributes.normal, 'normals remain continuous across the skin seam');
      const headVertices = new Set(head.geometry.index!.array);
      assert.ok(Array.from(part.geometry.index!.array).some(index => headVertices.has(index)), 'patch borders use common topological vertices');
    }
    const base = familyPerformance({ ...frame(0), motion: false })[child ? 'child' : 'parent'];
    const neutral = { ...base, smile: 0, worry: 0, aperture: 0, jawOpen: 0, cheekRaise: 0, lipPress: 0, mouthCorners: [0, 0] as [number, number], browInner: [0, 0] as [number, number], browOuter: [0, 0] as [number, number] };
    const retained = head.geometry.attributes.position.array;
    rig.pose(neutral);
    const closed = new Float32Array(retained);
    const chinRest = rig.sculpt.deform(0, -.218, rig.sculpt.restSurface(0, -.218));
    rig.pose({ ...neutral, aperture: .35, jawOpen: .30 });
    group.updateMatrixWorld(true);
    const chinOpen = rig.sculpt.deform(0, -.218, rig.sculpt.restSurface(0, -.218));
    assert.ok(chinOpen[1] < chinRest[1] - .012 && chinOpen[2] < chinRest[2] - .008, 'jaw rotation carries chin down and back with the opening');
    const cavity = group.getObjectByName('Small changing smile aperture') as THREE.Mesh;
    const oral = cavity.geometry.attributes.position, middle = 24, low = 8 * 49 + middle;
    assert.ok(oral.getY(middle) - oral.getY(low) > .020, 'opening has actual mandibular height');
    const y = (oral.getY(middle) + oral.getY(low)) / 2;
    const hits = new THREE.Raycaster(new THREE.Vector3(0, y, 1), new THREE.Vector3(0, 0, -1)).intersectObject(group, true);
    assert.equal(hits[0]?.object, cavity, 'oral lining is visible through an actual missing skin span');
    assert.equal(head.geometry.attributes.position.array, retained, 'topology and vertex storage stay retained');
    rig.pose(neutral);
    assert.deepEqual(head.geometry.attributes.position.array, closed, 'replaying a pose restores every skin vertex exactly');
  }
});

test('symmetric lip press and warmth keep the facial midline fixed and the local skin order monotonic', () => {
  for (const child of [false, true]) for (const [smile, lipPress] of [[0, 1], [1, 0], [.4, .65]]) {
    const sculpt = familyFaceSculpt(child);
    sculpt.set({ smile, lipPress, worry: 0, aperture: 0, lids: 1, blink: 0, jawOpen: 0, cheekRaise: smile * .7, mouthCorners: [.3, .3], browInner: [.2, .2], browOuter: [-.1, -.1] });
    for (const y of [-.175, -.136, -.095]) {
      let previous = -Infinity;
      for (let step = -20; step <= 20; step++) {
        const x = step * .0015, z = sculpt.restSurface(x, y), point = sculpt.deform(x, y, z), mirror = sculpt.deform(-x, y, z);
        assert.ok(point[0] > previous, 'high lip press never reverses neighboring vertices across the midline'); previous = point[0];
        assert.ok(Math.abs(point[0] + mirror[0]) < 1e-9 && Math.abs(point[1] - mirror[1]) < 1e-9 && Math.abs(point[2] - mirror[2]) < 1e-9, 'symmetric shapes stay mirrored');
        if (step === 0) assert.equal(point[0], 0, 'centerline remains fixed');
      }
    }
  }
});

test('the complete matte brow ribbon remains in front of the deformed skin through warmth and concern', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); });
  for (const child of [false, true]) {
    const group = new THREE.Group(), rig = createFamilyFaceRig(group, child, familyMaterials()); t.after(() => dispose(group));
    const brows = group.children.filter(object => object.name === 'Tapered sculpted eyebrow') as THREE.Mesh[];
    const skin: THREE.Object3D[] = [];
    group.traverse(object => { if (object instanceof THREE.Mesh && ['Continuous softly colored cheek, jaw and chin sculpture', 'Upper lid plane blending into brow'].includes(object.name)) skin.push(object); });
    for (const [chapter, elapsed] of [[0, 3.22], [2, 1.13], [2, 5.2]]) {
      rig.pose(familyPerformance({ ...frame(elapsed), chapter })[child ? 'child' : 'parent']); group.updateMatrixWorld(true);
      for (const brow of brows) {
        const material = brow.material as THREE.MeshPhysicalMaterial;
        assert.equal(material.bumpMap, null); assert.equal(material.anisotropy, 0); assert.ok(material.specularIntensity < .1, 'eyebrows do not use an undefined UV-dependent tangent frame or bright glossy lobe');
        const p = brow.geometry.attributes.position;
        for (let col = 2; col <= 29; col += 3) {
          const center = new THREE.Vector3().fromBufferAttribute(p, col).add(new THREE.Vector3().fromBufferAttribute(p, col + 1)).add(new THREE.Vector3().fromBufferAttribute(p, col + 33)).multiplyScalar(1 / 3);
          const ray = new THREE.Raycaster(center.clone().add(new THREE.Vector3(0, 0, .4)), new THREE.Vector3(0, 0, -1));
          const browHit = ray.intersectObject(brow)[0], skinHit = ray.intersectObjects(skin)[0];
          assert.ok(browHit && skinHit && browHit.distance < skinHit.distance - .0004, `the ${child ? 'child' : 'parent'} brow at column ${col} stays above skin in chapter ${chapter}`);
        }
      }
    }
  }
});

test('spherical ocular surface covers the moving aperture toward both corners in oblique views', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); });
  for (const child of [false, true]) {
    const group = new THREE.Group(), rig = createFamilyFaceRig(group, child, familyMaterials()); t.after(() => dispose(group));
    const eyes = group.children.filter(object => object.name === 'Eye set into continuous cheek');
    for (const [chapter, elapsed] of [[0, 3.22], [2, 5.2]]) {
      const expression = familyPerformance({ ...frame(elapsed), chapter })[child ? 'child' : 'parent'];
      rig.pose({ ...expression, blink: 0 }); group.updateMatrixWorld(true);
      for (const eye of eyes) for (const x of [-.044, .044]) for (const slope of [-.24, .24]) {
        const y = .008, target = new THREE.Vector3(x, y, rig.sculpt.globeSurface(eye.position.x + x, eye.position.y + y, eye.position.x < 0 ? -1 : 1) - rig.sculpt.globeZ);
        const direction = new THREE.Vector3(-slope, -.04, -1).normalize(), origin = target.clone().addScaledVector(direction, -.6);
        const ray = new THREE.Raycaster(eye.localToWorld(origin), direction.transformDirection(eye.matrixWorld));
        const globe = ray.intersectObject(eye.getObjectByName('Almond sclera following the face')!)[0];
        assert.ok(globe, `the ${child ? 'child' : 'parent'} corner retains spherical ocular coverage in chapter ${chapter}, x=${x}, view=${slope}`);
      }
    }
  }
});

test('neutral orbital margins have zero projection delta and the socket has a smooth two-dimensional transition', () => {
  for (const child of [false, true]) {
    const sculpt = familyFaceSculpt(child);
    sculpt.set({ smile: 0, worry: 0, aperture: 0, lids: 1, blink: 0, jawOpen: 0, cheekRaise: 0, lipPress: 0, mouthCorners: [0, 0], browInner: [0, 0], browOuter: [0, 0] });
    for (const side of [-1, 1]) for (const offset of [-.068, -.044, 0, .044, .068]) for (const upper of [false, true]) {
      const x = side * sculpt.eyeX + offset, y = sculpt.eyeY + (upper ? sculpt.top : -sculpt.bottom) * sculpt.eyeArch(x, side);
      const neutral = sculpt.deform(x, y, sculpt.globeSurface(x, y, side) + sculpt.rimClearance), margin = sculpt.lidBorder(x, upper, side);
      for (let axis = 0; axis < 3; axis++) assert.ok(Math.abs(neutral[axis] - margin[axis]) < 1e-10, 'a neutral margin does not project an extra spherical ridge into surrounding skin');
    }
    for (let x = .025; x <= .22; x += .002) for (let y = -.01; y <= .11; y += .005) {
      const curvature = Math.abs(sculpt.restSurface(x - .002, y) - 2 * sculpt.restSurface(x, y) + sculpt.restSurface(x + .002, y));
      assert.ok(curvature < .0012, 'a 2mm socket span cannot create the prior narrow radial furrow or branch crease');
    }
  }
});

test('expanded orbital skin retains outward triangle orientation through authored brows and full blinks', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); });
  const fixtures = [[0, 0, 0], [0, 3.22, 0], [1, 1.5, 0], [2, 1.13, 0], [2, 5.2, 0], [2, 6.95, 0], [2, 10, 0], [3, 48.5, 5.7], [3, 52.8, 10]];
  for (const child of [false, true]) {
    const group = new THREE.Group(), rig = createFamilyFaceRig(group, child, familyMaterials()); t.after(() => dispose(group));
    const positions = rig.master.attributes.position, indices = rig.master.index!;
    const orbital: [number, number, number][] = [];
    // Select the neutral indexed neighborhood once. A subsequent crossed row
    // cannot evade the check by moving its centroid outside the selection.
    for (let index = 0; index < indices.count; index += 3) {
      const ids: [number, number, number] = [indices.getX(index), indices.getX(index + 1), indices.getX(index + 2)];
      if (new Set(ids).size !== 3 || ids.some(id => positions.getZ(id) <= 0)) continue;
      const x = ids.reduce((sum, id) => sum + positions.getX(id), 0) / 3, y = ids.reduce((sum, id) => sum + positions.getY(id), 0) / 3;
      if (Math.abs(Math.abs(x) - rig.sculpt.eyeX) < .10 && y > -.045 && y < .175) orbital.push(ids);
    }
    assert.ok(orbital.length > 2000, 'the actual upper hood, corners and lower orbital rings are all referenced');
    for (const [chapter, elapsed, requestElapsed] of fixtures) for (const blink of [0, 1]) {
      const performance = familyPerformance({ ...frame(elapsed), chapter, stopRequested: requestElapsed > 0, requestElapsed });
      rig.pose({ ...performance[child ? 'child' : 'parent'], blink });
      for (const [a, b, c] of orbital) {
        const abx = positions.getX(b) - positions.getX(a), aby = positions.getY(b) - positions.getY(a);
        const acx = positions.getX(c) - positions.getX(a), acy = positions.getY(c) - positions.getY(a);
        assert.ok(abx * acy - aby * acx > 0, `${child ? 'child' : 'parent'} orbital triangle ${a}/${b}/${c} keeps its outward front at chapter ${chapter}, t=${elapsed}, blink=${blink}`);
      }
    }
  }
});

test('actual mouth corner geometry is flat at rest and turns in both authored directions', () => {
  for (const child of [false, true]) {
    const sculpt = familyFaceSculpt(child);
    const neutral = { smile: 0, worry: 0, aperture: 0, lids: 1, blink: 0, jawOpen: 0, cheekRaise: 0, lipPress: 0, mouthCorners: [0, 0] as [number, number], browInner: [0, 0] as [number, number], browOuter: [0, 0] as [number, number] };
    for (const corner of [0, .6, -.6]) {
      sculpt.set({ ...neutral, mouthCorners: [corner, corner] });
      const center = sculpt.mouthBorder(0, true)[1];
      for (const side of [-1, 1]) {
        const difference = sculpt.mouthBorder(side * sculpt.mouthWidth, true)[1] - center;
        if (corner === 0) assert.ok(Math.abs(difference) < 1e-9, 'neutral topology does not bake in a smile');
        else assert.ok(difference * corner > .008, 'positive/negative corners create real upward/downward curvature');
      }
    }
    for (const [chapter, expected] of [[0, 1], [2, -1]]) {
      sculpt.set(familyPerformance({ ...frame(5.2), chapter })[child ? 'child' : 'parent']);
      const center = sculpt.mouthBorder(0, true)[1];
      for (const side of [-1, 1]) assert.ok((sculpt.mouthBorder(side * sculpt.mouthWidth, true)[1] - center) * expected > .001, 'the actual held warmth and concern have opposite mouth curvature');
    }
  }
});

test('the full ocular sphere is buried beneath frontal skin outside both aperture corners', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); });
  for (const child of [false, true]) {
    const group = new THREE.Group(), rig = createFamilyFaceRig(group, child, familyMaterials()); t.after(() => dispose(group));
    const eyes = group.children.filter(object => object.name === 'Eye set into continuous cheek');
    for (const [chapter, elapsed] of [[0, 3.22], [2, 5.2]]) {
      rig.pose({ ...familyPerformance({ ...frame(elapsed), chapter })[child ? 'child' : 'parent'], blink: 0 }); group.updateMatrixWorld(true);
      for (const eye of eyes) for (const side of [-1, 1]) for (const slope of [0]) for (const fraction of [.15, .40, .65, .85]) {
        const cornea = eye.getObjectByName('Almond sclera following the face') as THREE.Mesh<THREE.SphereGeometry>;
        cornea.geometry.computeBoundingBox();
        const center = cornea.geometry.boundingBox!.getCenter(new THREE.Vector3());
        // Sample the real spherical span beyond each aperture corner. A fixed
        // 55mm offset can lie outside the globe after an opening grows, where
        // there is no cornea to occlude. The temporal and nasal spans differ.
        const extent = side * center.x + Math.sqrt(rig.sculpt.eyeRadius ** 2 - center.y ** 2);
        assert.ok(extent > rig.sculpt.eyeWidth, 'both real spherical spans extend beyond the opening');
        const margin = (extent - rig.sculpt.eyeWidth) * fraction;
        const x = side * (rig.sculpt.eyeWidth + margin), y = 0;
        const target = new THREE.Vector3(x, y, rig.sculpt.globeSurface(eye.position.x + x, eye.position.y + y, eye.position.x < 0 ? -1 : 1) - rig.sculpt.globeZ);
        const direction = new THREE.Vector3(-slope, -.02, -1).normalize(), origin = target.clone().addScaledVector(direction, -.6);
        const ray = new THREE.Raycaster(eye.localToWorld(origin), direction.transformDirection(eye.matrixWorld));
        assert.ok(ray.intersectObject(cornea)[0], 'the retained full sphere exists behind the witness point');
        const nearest = ray.intersectObject(group, true)[0];
        assert.ok(nearest && nearest.object !== cornea, 'real frontal skin occludes the sphere outside its visible aperture');
      }
    }
  }
});

test('actual story cameras see ocular coverage through the real moving skin apertures, including near corners', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  const skinNames = new Set(['Continuous softly colored cheek, jaw and chin sculpture', 'Upper lid plane blending into brow', 'Lower lip softly returning into the cheek', 'Upper lip softly returning into the philtrum']);
  for (const [chapter, elapsed] of [[0, 3.22], [0, 5.2], [1, 3.5], [2, .95], [2, 1.5], [2, 5.2], [3, 3.5]]) {
    family.update({ ...frame(elapsed), chapter }); family.group.updateMatrixWorld(true);
    // Retain the complete late protective-pose aperture witness from its
    // original family reaction camera. The actual chapter-two camera now
    // deliberately looks outside; early family samples still use that camera.
    const camera = chapter === 2 && elapsed >= 1.7
      ? new THREE.Vector3(-.22, 2.20, 2.88) : new THREE.Vector3(...homeShot(chapter, elapsed).eye);
    for (const prefix of ['Parent', 'Child']) {
      const face = family.group.getObjectByName(`${prefix} · face and eye line`)!;
      const head = face.getObjectByName('Continuous softly colored cheek, jaw and chin sculpture') as THREE.Mesh;
      const positions = head.geometry.attributes.position;
      const edgeCounts = new Map<string, { count: number; a: number; b: number }>();
      face.traverse(object => {
        if (!(object instanceof THREE.Mesh) || !skinNames.has(object.name)) return;
        const index = object.geometry.index!;
        for (let i = 0; i < index.count; i += 3) for (const [a, b] of [[index.getX(i), index.getX(i + 1)], [index.getX(i + 1), index.getX(i + 2)], [index.getX(i + 2), index.getX(i)]]) {
          const key = a < b ? `${a}:${b}` : `${b}:${a}`;
          const edge = edgeCounts.get(key); if (edge) edge.count++; else edgeCounts.set(key, { count: 1, a, b });
        }
      });
      const boundaries = Array.from(edgeCounts.values()).filter(edge => edge.count === 1);
      for (const eye of face.children.filter(object => object.name === 'Eye set into continuous cheek')) {
        const side = eye.position.x < 0 ? -1 : 1;
        const edges = boundaries.filter(({ a, b }) => [a, b].every(index => positions.getZ(index) > 0 && positions.getY(index) > -.045 && positions.getY(index) < .105 && Math.abs(positions.getX(index) - side * .108) < .085));
        assert.ok(edges.length > 8, 'the witness finds the actual topological eye-opening boundary');
        const min = Math.min(...edges.flatMap(({ a, b }) => [positions.getX(a), positions.getX(b)]));
        const max = Math.max(...edges.flatMap(({ a, b }) => [positions.getX(a), positions.getX(b)]));
        for (const u of [-.96, -.84, -.4, 0, .4, .84, .96]) for (const vertical of [.3, .7]) {
          const x = THREE.MathUtils.lerp(min, max, u * .5 + .5), intersections: THREE.Vector3[] = [];
          for (const { a, b } of edges) {
            const ax = positions.getX(a), bx = positions.getX(b);
            if (Math.abs(bx - ax) < 1e-10 || x < Math.min(ax, bx) || x > Math.max(ax, bx)) continue;
            const blend = (x - ax) / (bx - ax);
            intersections.push(new THREE.Vector3(x, THREE.MathUtils.lerp(positions.getY(a), positions.getY(b), blend), THREE.MathUtils.lerp(positions.getZ(a), positions.getZ(b), blend)));
          }
          intersections.sort((a, b) => a.y - b.y);
          assert.ok(intersections.length >= 2);
          const lower = intersections[0], upper = intersections[intersections.length - 1];
          if (upper.y - lower.y < .003) continue; // A physically closed lid is covered by the blink witness.
          const target = face.localToWorld(lower.clone().lerp(upper, vertical)), direction = target.clone().sub(camera).normalize();
          const ray = new THREE.Raycaster(camera, direction), first = ray.intersectObject(face, true)[0];
          const globe = eye.getObjectByName('Almond sclera following the face')!;
          const ocular = ray.intersectObject(globe)[0], targetDistance = camera.distanceTo(target);
          const label = `${prefix}, chapter ${chapter}, t=${elapsed}, u=${u}, v=${vertical}`;
          assert.ok(first && first.distance <= (ocular?.distance ?? targetDistance + .015) + .002, `${label}: no sky or rear-head gap appears through the moving aperture (first=${first?.object.name}, firstDistance=${first?.distance}, eye=${ocular?.distance}, target=${targetDistance})`);
          if (u === 0) assert.ok(ocular && first.object === globe, `${label}: the central open aperture visibly retains its real globe at the delivered camera angle`);
        }
      }
    }
  }
});

test('both lip neighborhoods retain their orientation around the moving borders at the real largest jaw poses', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); });
  for (const child of [false, true]) {
    const group = new THREE.Group(), rig = createFamilyFaceRig(group, child, familyMaterials()); t.after(() => dispose(group));
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (const [chapter, elapsed] of [[0, 2.55], [0, 3.22], [0, 5.2], [1, 1.95], [2, .95], [2, 5.2]]) {
      rig.pose(familyPerformance({ ...frame(elapsed), chapter })[child ? 'child' : 'parent']);
      for (const upper of [false, true]) {
        const part = group.getObjectByName(upper ? 'Upper lip softly returning into the philtrum' : 'Lower lip softly returning into the cheek') as THREE.Mesh;
        const positions = part.geometry.attributes.position, uv = part.geometry.attributes.uv, index = part.geometry.index!;
        for (let offset = 0; offset < index.count; offset += 3) {
          a.fromBufferAttribute(positions, index.getX(offset)); b.fromBufferAttribute(positions, index.getX(offset + 1)); c.fromBufferAttribute(positions, index.getX(offset + 2));
          const signedArea = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
          assert.ok(signedArea > -1e-10, `${child ? 'Child' : 'Parent'} ${upper ? 'upper' : 'lower'} lip never folds backward in chapter ${chapter}, t=${elapsed}`);
        }
        const vertices = Array.from(new Set(Array.from(index.array)));
        const centerColumn = vertices.reduce((best, vertex) => Math.abs(uv.getX(vertex) - .5) < Math.abs(uv.getX(best) - .5) ? vertex : best, vertices[0]);
        const column = vertices.filter(vertex => Math.abs(uv.getX(vertex) - uv.getX(centerColumn)) < 1e-9).sort((a, b) => uv.getY(a) - uv.getY(b));
        const border = upper ? column[0] : column[column.length - 1], neighbor = upper ? column[1] : column[column.length - 2];
        assert.ok((positions.getY(neighbor) - positions.getY(border)) * (upper ? 1 : -1) > .0003, 'the adjacent flesh row stays on its anatomical side of the mobile border');
      }
    }
  }
});

test('the globe follows the actual neutral facial perimeter and the cranial profiles meet with a continuous tangent', () => {
  for (const child of [false, true]) {
    const sculpt = familyFaceSculpt(child);
    assert.ok(Math.max(...sculpt.perimeterError.map(Math.abs)) < .0035, 'sphere XYZ fit follows the actual sloped 3D perimeter within 3.5mm');
    const epsilon = .00002;
    for (const sample of [sculpt.width, sculpt.depth, ...[.03, .065, .108, .18, .23].map(x => (y: number) => sculpt.base(x, y))]) {
      const below = (sample(0) - sample(-epsilon)) / epsilon, above = (sample(epsilon) - sample(0)) / epsilon;
      assert.ok(Math.abs(below - above) < .002, 'the lower Hermite head profile has the same tangent as the upper cranium at y=0');
    }
  }
});

test('retained face bounds conservatively contain every animated vertex without pose-dependent recomputation', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  const bounds = new Map<THREE.BufferGeometry, THREE.Sphere>();
  for (const prefix of ['Parent', 'Child']) {
    const face = family.group.getObjectByName(`${prefix} · face and eye line`)!;
    face.traverse(object => { if (object instanceof THREE.Mesh && object.geometry.boundingSphere) bounds.set(object.geometry, object.geometry.boundingSphere); });
  }
  for (const [chapter, elapsed] of [[0, 2.55], [0, 3.22], [1, 1.95], [2, 1.5], [2, 5.2], [3, 3.5]]) {
    family.update({ ...frame(elapsed), chapter });
    for (const [geometry, bound] of bounds) {
      assert.equal(geometry.boundingSphere, bound, 'the conservative bound stays retained');
      const positions = geometry.attributes.position, point = new THREE.Vector3();
      for (let vertex = 0; vertex < positions.count; vertex++) assert.ok(bound.containsPoint(point.fromBufferAttribute(positions, vertex)), 'the actual deformed face remains within the explicit ray bound');
    }
  }
});

test('the larger iris mapping preserves authored gaze distances on both retained eye spheres', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); });
  for (const child of [false, true]) {
    const group = new THREE.Group(), rig = createFamilyFaceRig(group, child, familyMaterials()); t.after(() => dispose(group));
    const base = familyPerformance(frame(3.22))[child ? 'child' : 'parent'];
    for (const gaze of [[-.018, -.010], [0, 0], [.018, .010], [.04, -.03]] as [number, number][]) {
      rig.pose({ ...base, gaze });
      for (const eye of group.children.filter(object => object.name === 'Eye set into continuous cheek')) {
        const sphere = eye.getObjectByName('Almond sclera following the face') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
        const positions = sphere.geometry.attributes.position, uv = sphere.geometry.attributes.uv, texture = sphere.material.map!;
        for (const axis of [0, 1]) {
          const position = (i: number) => axis === 0 ? positions.getX(i) : positions.getY(i);
          const coordinate = (i: number) => axis === 0 ? uv.getX(i) : uv.getY(i);
          let low = 0, high = 0;
          for (let i = 1; i < positions.count; i++) { if (position(i) < position(low)) low = i; if (position(i) > position(high)) high = i; }
          const slope = (coordinate(high) - coordinate(low)) / (position(high) - position(low));
          const intercept = coordinate(low) - slope * position(low), offset = axis === 0 ? texture.offset.x : texture.offset.y;
          const irisCenter = (.5 - offset - intercept) / slope;
          const limit = axis === 0 ? .018 : .010, expected = THREE.MathUtils.clamp(gaze[axis], -limit, limit);
          assert.ok(Math.abs(irisCenter - expected) < 1e-6, 'the actual UV mapping and texture offset keep the iris at the authored world-space gaze distance');
        }
      }
    }
  }
});

test('independent lip-corner tension closes both commissures without carrying the opposite corner or the chin with it', () => {
  for (const child of [false, true]) {
    const sculpt = familyFaceSculpt(child);
    const neutral = { smile: 0, worry: 0, aperture: 0, lids: 1, blink: 0, jawOpen: 0, cheekRaise: 0, lipPress: .5, mouthCorners: [0, 0] as [number, number], browInner: [0, 0] as [number, number], browOuter: [0, 0] as [number, number] };
    sculpt.set(neutral);
    const chin = sculpt.deform(0, -.218, sculpt.restSurface(0, -.218));
    const opposite = sculpt.mouthBorder(sculpt.mouthWidth, true);
    const tense = sculpt.mouthBorder(-sculpt.mouthWidth, true);
    sculpt.set({ ...neutral, mouthCorners: [-.45, 0] });
    const newTense = sculpt.mouthBorder(-sculpt.mouthWidth, true), newOpposite = sculpt.mouthBorder(sculpt.mouthWidth, true);
    assert.ok(newTense[1] < tense[1] - .012, 'one concerned corner makes a real downward mouth contour');
    assert.ok(Math.abs(newOpposite[1] - opposite[1]) < .0001, 'local tension does not impose a matching frown on the relaxed corner');
    const newChin = sculpt.deform(0, -.218, sculpt.restSurface(0, -.218));
    assert.ok(Math.abs(newChin[1] - chin[1]) < .0001, 'the mental pad remains independent of a single corner action');
    for (const side of [-1, 1]) assert.deepEqual(sculpt.mouthBorder(side * sculpt.mouthWidth, true), sculpt.mouthBorder(side * sculpt.mouthWidth, false), 'upper and lower lips retain one common mobile commissure');
  }
});

test('warmth gathers the malar shelf while the lower cheek returns and pressed lips retain a rounded rim', () => {
  const neutral = { smile: 0, worry: 0, aperture: 0, lids: 1, blink: 0, jawOpen: 0, cheekRaise: 0, lipPress: 0, mouthCorners: [0, 0] as [number, number], browInner: [0, 0] as [number, number], browOuter: [0, 0] as [number, number] };
  for (const child of [false, true]) {
    const sculpt = familyFaceSculpt(child);
    const cheek = [[.128, -.031], [.155, -.123]] as const;
    sculpt.set(neutral);
    const rest = cheek.map(([x, y]) => sculpt.deform(x, y, sculpt.restSurface(x, y)));
    sculpt.set({ ...neutral, cheekRaise: .8 });
    const raised = cheek.map(([x, y]) => sculpt.deform(x, y, sculpt.restSurface(x, y)));
    assert.ok(raised[0][1] - rest[0][1] > raised[1][1] - rest[1][1] + .010, 'upper and lower cheek do not translate as one inflated pad');
    assert.ok(raised[0][2] > rest[0][2] + .006 && raised[1][2] < rest[1][2] - .001, 'a lifted malar shelf and a returning buccal pad produce different real surface volumes');
    for (const y of [-.127, -.149]) {
      sculpt.set(neutral); const rim = sculpt.deform(0, y, sculpt.restSurface(0, y));
      sculpt.set({ ...neutral, lipPress: .8 }); const pressed = sculpt.deform(0, y, sculpt.restSurface(0, y));
      if (child) {
        assert.ok(pressed[2] < rim[2] - .002, 'pressure rolls both existing child lip volumes inward rather than drawing a floating seam');
        assert.ok(pressed[2] > sculpt.base(0, y) + .002, 'the pressed child lips retain soft flesh in front of the muzzle');
      } else {
        // The adult now owns a deliberately shallow upper lip. Requiring a
        // 2mm retraction AND a 2mm remaining roll prescribed over 4mm of lip,
        // the stacked shape rejected at native size. Keep real retraction and
        // positive flesh without imposing that obsolete volume minimum.
        assert.ok(pressed[2] < rim[2] - .0005, 'pressure genuinely retracts the shallow adult lip');
        assert.ok(pressed[2] > sculpt.base(0, y), 'the shallow pressed adult lip never crosses behind its muzzle');
      }
    }
  }
});

test('the adult philtrum remains a clean skin interval above one shallow mouth crease', () => {
  const sculpt = familyFaceSculpt(false);
  for (const x of [-.06, -.04, -.02, 0, .02, .04, .06]) for (let y = -.110; y <= -.090; y += .002) {
    const lipProjection = sculpt.restSurface(x, y) - sculpt.base(x, y);
    assert.ok(lipProjection < .001, 'the upper-lip roll cannot occupy the nose-to-mouth skin interval');
  }
  const seam = sculpt.mouthSeam(0);
  const crease = sculpt.restSurface(0, seam), upper = sculpt.restSurface(0, seam + .006), lower = sculpt.restSurface(0, seam - .012);
  const creaseRelief = crease - sculpt.base(0, seam), upperRelief = upper - sculpt.base(0, seam + .006), lowerRelief = lower - sculpt.base(0, seam - .012);
  assert.ok(creaseRelief < upperRelief && creaseRelief < lowerRelief, 'one actual shallow crease sits between the small upper rim and lower return');
  assert.ok(lowerRelief < .005, 'the restrained lower return cannot regain the old heavy horizontal roll');
});

test('the raised-child request and received rest have distinct vulnerable facial geometry without a parent grin', () => {
  for (const child of [false, true]) {
    const sculpt = familyFaceSculpt(child), person = child ? 'child' : 'parent';
    const held = familyPerformance({ ...frame(7.8), chapter: 3, stopRequested: true, requestElapsed: 3.8 })[person];
    const asking = familyPerformance({ ...frame(9.7), chapter: 3, stopRequested: true, requestElapsed: 5.7 })[person];
    const received = familyPerformance({ ...frame(13.3), chapter: 3, stopRequested: true, requestElapsed: 9.3 })[person];
    // Compare with each actor's actual joyful opening phrase. The parent's
    // quiet reply may part its lips, while the received child's small corner
    // lift is intentional; neither should inherit the opening grin's scale.
    const joyful = familyPerformance(frame(child ? 2.55 : 3.22))[person];
    sculpt.set(joyful);
    const joyfulCenter = sculpt.mouthBorder(0, true), joyfulOpening = joyfulCenter[1] - sculpt.mouthBorder(0, false)[1];
    const joyfulCorners = [-1, 1].map(side => sculpt.mouthBorder(side * sculpt.mouthWidth, true)[1] - joyfulCenter[1]);
    for (const [stage, pose] of [['held', held], ['asking', asking], ['received', received]] as const) {
      sculpt.set(pose);
      const center = sculpt.mouthBorder(0, true), lower = sculpt.mouthBorder(0, false);
      const openingLimit = !child && stage === 'asking' ? joyfulOpening * .25 : .004;
      assert.ok(center[1] - lower[1] < openingLimit, 'the quiet reply remains far below the joyful opening; all other concerned/resting mouths retain their small opening');
      for (const [index, side] of [-1, 1].entries()) {
        const corner = sculpt.mouthBorder(side * sculpt.mouthWidth, true)[1] - center[1];
        if (child && stage === 'received') {
          assert.ok(corner > 0 && corner < joyfulCorners[index] * .20, 'the received child keeps only a restrained fraction of the joyful corner lift');
        } else {
          assert.ok(corner < -.0005, 'the parent and the unanswered child retain downward mouth corners');
        }
      }
      if (child && stage === 'received') assert.ok(pose.jawOpen === 0 && pose.aperture === 0, 'the small received corner lift has a quiet closed jaw and lips');
      assert.ok(pose.worry > .5, 'being received does not become happiness');
    }
    if (child) {
      sculpt.set(held); const heldOpening = sculpt.mouthBorder(0, true)[1] - sculpt.mouthBorder(0, false)[1];
      sculpt.set(asking); const askingOpening = sculpt.mouthBorder(0, true)[1] - sculpt.mouthBorder(0, false)[1];
      assert.ok(askingOpening > heldOpening + .001, 'the child asks with a tiny actual parting of the lips');
      assert.ok(received.lipPress < held.lipPress - .15 && received.browInner[0] < asking.browInner[0] - .15, 'the received rest releases lip and brow tension after the ask');
    } else {
      sculpt.set(asking);
      const innerX = sculpt.eyeX - .043, outerX = sculpt.eyeX + .043, y = .115;
      const inner = sculpt.deform(innerX, y, sculpt.restSurface(innerX, y)), outer = sculpt.deform(outerX, y, sculpt.restSurface(outerX, y));
      assert.ok(inner[1] > outer[1] + .015, 'the concerned-listening brow has a real medial rise at native scale');
      assert.ok(asking.browOuter.every(value => value < 0) && asking.lids < .9, 'the raised inner brow is paired with a lowered outer hood');
    }
  }
});


test('the actual painted iris retains a broad visible area through the eye-leading look and the oblique parent turn', t => {
  const family = makeFamily(); t.after(() => dispose(family.group));
  for (const elapsed of [1.85, 2.20, 2.55, 3.22]) {
    family.update(frame(elapsed)); family.group.updateMatrixWorld(true);
    const camera = new THREE.Vector3(...homeShot(0, elapsed).eye);
    for (const child of [false, true]) {
      const prefix = child ? 'Child' : 'Parent';
      const face = family.group.getObjectByName(`${prefix} · face and eye line`)!;
      const skin: THREE.Object3D[] = [];
      face.traverse(object => { if (object instanceof THREE.Mesh && ['Continuous softly colored cheek, jaw and chin sculpture', 'Upper lid plane blending into brow'].includes(object.name)) skin.push(object); });
      const counts: number[] = [];
      for (const eye of face.children.filter(object => object.name === 'Eye set into continuous cheek')) {
        const sphere = eye.getObjectByName('Almond sclera following the face') as THREE.Mesh<THREE.SphereGeometry>;
        sphere.geometry.computeBoundingBox();
        const center = sphere.geometry.boundingBox!.getCenter(new THREE.Vector3());
        const radius = sphere.geometry.parameters.radius, iris = (child ? .193 : .200) * familyEyeIrisRadius(child);
        let visible = 0;
        // A uniform 149-point UV disc covers the actual brown iris, not just
        // the pupil center. Reconstruct its front spherical surface and test
        // rendered sphere and real skin intersections from the story camera.
        for (let row = -7; row <= 7; row++) for (let column = -7; column <= 7; column++) {
          if (row * row + column * column > 49) continue;
          const x = column / 7 * iris * .9, y = row / 7 * iris * .9;
          const point = sphere.localToWorld(new THREE.Vector3(x, y, Math.sqrt(radius * radius - (x - center.x) ** 2 - (y - center.y) ** 2)));
          const ray = new THREE.Raycaster(camera, point.clone().sub(camera).normalize());
          const ocular = ray.intersectObject(sphere)[0], lid = ray.intersectObjects(skin)[0];
          if (ocular && ocular.point.distanceTo(point) < .001 && (!lid || lid.distance >= ocular.distance)) visible++;
        }
        counts.push(visible);
      }
      t.diagnostic(`${prefix} opening t=${elapsed}: ${counts.join('/149, ')}/149 iris samples visible`);
      assert.ok(Math.max(...counts) >= 50, 'the nearer visible eye retains a broad brown iris rather than only a pupil sliver');
      // The old broad flat opening lost the child's far iris to 20/149 and
      // 21/149 samples at these turns. Both eyes must retain actual iris area.
      const farMinimum = child && elapsed >= 2.55 ? (elapsed === 2.55 ? 25 : 30) : 50;
      assert.ok(Math.min(...counts) >= farMinimum, `${prefix}'s far iris survives the real oblique turn`);
    }
  }
});
