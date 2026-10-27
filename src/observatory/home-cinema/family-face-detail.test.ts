import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { familyLidDetail } from './family-face-detail.ts';
import { createFamilyFaceRig } from './family-face-rig.ts';
import { familyMaterials } from './family-materials.ts';
import { familyPerformance } from './family-performance-model.ts';

test('the lid roll joins the existing aperture and outer skin without a step or corner bead', () => {
  for (const upper of [false, true]) {
    const outer = upper ? .012 : .010;
    assert.equal(familyLidDetail(0, upper, 1).lift, 0, 'the real globe-contact boundary cannot be displaced');
    assert.equal(familyLidDetail(outer, upper, 1).lift, 0, 'the roll returns to the retained outer skin');
    assert.equal(familyLidDetail(outer / 2, upper, 0).lift, 0, 'both canthi taper to their original continuous vertex');
    const step = .00001;
    assert.ok(familyLidDetail(step, upper, 1).lift / step < .003, 'inner attachment has a smooth tangent');
    assert.ok(familyLidDetail(outer - step, upper, 1).lift / step < .003, 'outer attachment has a smooth tangent');
    for (let d = 0; d <= .04; d += .0001) {
      const detail = familyLidDetail(d, upper, 1);
      assert.ok(detail.lift >= 0 && detail.lift <= .0022, 'relief remains outside the aperture and below 2.2mm');
      assert.ok(detail.contact + detail.crease <= 1 && detail.warmth <= 1, 'pigment never extrapolates into invalid vertex colors');
    }
  }
});

test('the continuous lip patches retain authored lip response and one common normal field', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  try {
    const materials = familyMaterials();
    for (const child of [false, true]) {
      const group = new THREE.Group(), rig = createFamilyFaceRig(group, child, materials);
      const expected = child ? materials.childLips : materials.lips;
      for (const name of ['Lower lip softly returning into the cheek', 'Upper lip softly returning into the philtrum']) {
        const part = group.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
        assert.equal(part.material.roughness, expected.roughness);
        assert.equal(part.material.specularIntensity, expected.specularIntensity);
        assert.equal(part.material.ior, expected.ior);
        assert.equal(part.geometry.attributes.normal, rig.master.attributes.normal);
        assert.equal(part.geometry.attributes.position, rig.master.attributes.position);
        assert.equal(part.material.clearcoat, 0, 'the restored lip response adds no plastic clearcoat');
      }
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});

test('upper hood occlusion retains the actual animated boundary and face coordinates through globe rotation and seeking', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  try {
    for (const child of [false, true]) {
      const group = new THREE.Group(), rig = createFamilyFaceRig(group, child, familyMaterials());
      group.position.set(.3, .8, -.2); group.rotation.set(.2, -.4, .1);
      const retained = rig.eyes.map(eye => eye.sphere.material.userData.homeLidOcclusion.points as THREE.Vector2[]);
      for (const elapsed of [0, 2.55, 9.7, 13.3, 2.55]) {
        const pose = familyPerformance({ chapter: elapsed > 4 ? 3 : 0, elapsed, settle: 1, motion: true, stopRequested: elapsed > 4, requestElapsed: elapsed > 4 ? elapsed - 4 : 0 })[child ? 'child' : 'parent'];
        rig.pose(pose);
        for (const [index, eye] of rig.eyes.entries()) {
          const occlusion = eye.sphere.material.userData.homeLidOcclusion;
          assert.equal(occlusion.points, retained[index], 'seeking updates the retained uniform storage without replacing a shader reference');
          for (let n = 0; n < 9; n++) {
            const p = rig.sculpt.lidBorder((index ? 1 : -1) * rig.sculpt.eyeX + (n / 8 * 2 - 1) * rig.sculpt.eyeWidth, true, index ? 1 : -1);
            assert.ok(occlusion.points[n].distanceTo(new THREE.Vector2(p[0], p[1])) < 1e-10, 'occlusion follows the real animated lid through both open and worried poses');
            if (n) assert.ok(occlusion.points[n].x > occlusion.points[n - 1].x, 'piecewise hood samples retain their anatomical order');
          }
          eye.globe.rotation.set(.13, -.17, .04); group.updateMatrixWorld(true);
          Reflect.apply(eye.sphere.onBeforeRender, eye.sphere, []);
          const local = new THREE.Vector3(.02, -.01, .13);
          const expected = group.worldToLocal(eye.sphere.localToWorld(local.clone()));
          assert.ok(local.applyMatrix4(occlusion.eyeToFace).distanceTo(expected) < 1e-10, 'the occlusion frame includes gaze rotation and actual sphere translation');
          const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>' } as Parameters<typeof eye.sphere.material.onBeforeCompile>[0];
          Reflect.apply(eye.sphere.material.onBeforeCompile, eye.sphere.material, [shader]);
          assert.equal(shader.uniforms.familyUpperLid.value, retained[index], 'compile after a seek binds current retained positions');
          assert.equal(shader.uniforms.familyEyeToFace.value, occlusion.eyeToFace);
          assert.equal(shader.uniforms.familyEyeSide.value, index ? 1 : -1);
          assert.equal(eye.sphere.material.customProgramCacheKey(), 'home-family-upper-lid-occlusion-v1');
        }
      }
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});


test('a full blink physically buries the broader iris through lateral and downward authored UV gazes', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  try {
    for (const child of [false, true]) {
      const group = new THREE.Group(), rig = createFamilyFaceRig(group, child, familyMaterials());
      const skin: THREE.Object3D[] = [];
      group.traverse(object => { if (object instanceof THREE.Mesh && ['Continuous softly colored cheek, jaw and chin sculpture', 'Upper lid plane blending into brow'].includes(object.name)) skin.push(object); });
      const base = familyPerformance({ chapter: 2, elapsed: 5.2, settle: 1, motion: true, stopRequested: false, requestElapsed: 0 })[child ? 'child' : 'parent'];
      for (const gaze of [[-.018, -.010], [.018, .010]] as [number, number][]) {
        rig.pose({ ...base, blink: 1, gaze }); group.updateMatrixWorld(true);
        for (const eye of rig.eyes) for (const slope of [-.25, 0, .25]) for (let sample = 0; sample < 9; sample++) {
          const angle = (sample - 1) / 8 * Math.PI * 2;
          const x = gaze[0] + (sample ? Math.cos(angle) * eye.irisRadius * .85 : 0);
          const y = gaze[1] + (sample ? Math.sin(angle) * eye.irisRadius * .85 : 0);
          const side = eye.group.position.x < 0 ? -1 : 1;
          const target = eye.group.localToWorld(new THREE.Vector3(x, y, rig.sculpt.globeSurface(eye.group.position.x + x, eye.group.position.y + y, side) - rig.sculpt.globeZ));
          const direction = new THREE.Vector3(-slope, -.08, -1).normalize();
          const ray = new THREE.Raycaster(target.clone().addScaledVector(direction, -.6), direction);
          const ocular = ray.intersectObject(eye.sphere)[0], lid = ray.intersectObjects(skin)[0];
          assert.ok(ocular && lid && lid.distance < ocular.distance, 'real closed skin occludes the broader painted iris, including its far rim');
        }
      }
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});
