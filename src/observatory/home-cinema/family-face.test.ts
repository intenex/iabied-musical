import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createHomeFamily } from './family.ts';
import { familyPerformance } from './family-performance-model.ts';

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
          const lid = eye.getObjectByName('Upper lid plane blending into brow') as THREE.Mesh;
          for (const x of [-.022, 0, .022]) for (const slope of [-.18, 0, .18]) {
            // Approximately ten degrees to either side and a slight downward
            // view. Only ray/triangle intersections determine visibility.
            const origin = eye.localToWorld(new THREE.Vector3(x + slope * .6, .08 * .6, .6));
            const direction = new THREE.Vector3(-slope, -.08, -1).transformDirection(eye.matrixWorld);
            const ray = new THREE.Raycaster(origin, direction);
            const eyeHit = ray.intersectObject(cornea)[0], skinHit = ray.intersectObject(lid)[0];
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
