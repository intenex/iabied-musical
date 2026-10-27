import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { familySurfaceX } from './family-surface-geometry.ts';
import { createFamilyFaceRig, familyFaceSculpt } from './family-face-rig.ts';
import { familyMaterials } from './family-materials.ts';

const smooth = (value: number) => { const t = Math.max(0, Math.min(1, value)); return t * t * (3 - 2 * t); };
const compression = (y: number) => Math.max(smooth((y - .15) / .07), smooth((-y - .17) / .07));
const oldX = (x: number, radius: number, width: number, central: number) => x * (1 + (width / radius - 1) * Math.max(smooth((Math.abs(x) - .186) / .09), central));

test('each facial row stays ordered within its authored perimeter, including the former folded jaw', () => {
  for (const child of [false, true]) {
    const sculpt = familyFaceSculpt(child);
    for (let row = 0; row <= 600; row++) {
      const y = -sculpt.lower + (sculpt.ry + sculpt.lower) * row / 600, width = sculpt.width(y);
      const perimeter = oldX(sculpt.rx, sculpt.rx, width, compression(y));
      let previous = -Infinity;
      for (let column = 0; column <= 400; column++) {
        const logicalX = (column / 400 * 2 - 1) * sculpt.rx;
        const x = familySurfaceX(logicalX, sculpt.rx, width, compression(y));
        assert.ok(x >= previous - 1e-14, `${child ? 'child' : 'adult'} y=${y} column=${column} cannot reverse its row`);
        assert.ok(Math.abs(x) <= perimeter + 1e-14, 'the side cannot escape its existing perimeter');
        previous = x;
      }
      for (const side of [-1, 1]) assert.ok(Math.abs(familySurfaceX(side * sculpt.rx, sculpt.rx, width, compression(y)) - side * perimeter) < 1e-14, 'the existing perimeter stays fixed');
    }
    // Central mouth, orbit and brow coordinates keep their exact old mapping.
    for (const y of [-.155, -.136, -.115, -.089, -.060, -.036, .030, .077, .101, .131]) {
      const limit = y < -.08 ? sculpt.mouthWidth + .018 : sculpt.eyeX + sculpt.eyeWidth;
      for (let column = -20; column <= 20; column++) {
        const logicalX = limit * column / 20;
        const oldX = logicalX * (1 + (sculpt.width(y) / sculpt.rx - 1) * compression(y));
        assert.ok(Math.abs(familySurfaceX(logicalX, sculpt.rx, sculpt.width(y), compression(y)) - oldX) < 1e-14, 'feature coordinates are unchanged');
      }
    }
  }
});

test('actual retained cheek and jaw triangles have outward winding and shared continuous normals', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  try {
    for (const child of [false, true]) {
      const group = new THREE.Group(), rig = createFamilyFaceRig(group, child, familyMaterials());
      const head = group.getObjectByName('Continuous softly colored cheek, jaw and chin sculpture') as THREE.Mesh;
      const p = head.geometry.attributes.position, index = head.geometry.index!;
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();
      let frontCount = 0;
      for (let offset = 0; offset < index.count; offset += 3) {
        a.fromBufferAttribute(p, index.getX(offset)); b.fromBufferAttribute(p, index.getX(offset + 1)); c.fromBufferAttribute(p, index.getX(offset + 2));
        if (Math.min(a.z, b.z, c.z) < -1e-6) continue;
        frontCount++;
        assert.ok(ab.subVectors(b, a).cross(ac.subVectors(c, a)).z >= -1e-9, 'front skin cannot contain a backfacing folded triangle');
      }
      assert.ok(frontCount > 12000, 'inspect the real indexed face body, including the jaw return');
      for (const name of ['Lower lip softly returning into the cheek', 'Upper lip softly returning into the philtrum', 'Upper lid plane blending into brow']) {
        for (const part of group.children.filter(object => object.name === name) as THREE.Mesh[]) {
          assert.equal(part.geometry.attributes.normal, rig.master.attributes.normal);
          assert.equal(part.geometry.attributes.position, rig.master.attributes.position);
        }
      }
      const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
      group.traverse(object => { if (object instanceof THREE.Mesh) { resources.add(object.geometry); for (const material of Array.isArray(object.material) ? object.material : [object.material]) { resources.add(material); Object.values(material).forEach(value => { if (value instanceof THREE.Texture) resources.add(value); }); } } });
      rig.master.dispose(); resources.forEach(resource => resource.dispose());
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document');
  }
});
