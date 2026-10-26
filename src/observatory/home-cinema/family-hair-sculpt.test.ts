import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { familyBunSculpt, familyHairSculpt } from './family-hair-sculpt.ts';
import { createHomeFamily } from './family.ts';

type Triangle = { vertices: [THREE.Vector3, THREE.Vector3, THREE.Vector3]; box: THREE.Box3 };
type TriangleTree = { box: THREE.Box3; triangles?: Triangle[]; left?: TriangleTree; right?: TriangleTree };

function physicalTriangles(meshes: THREE.Mesh[], inverse: THREE.Matrix4) {
  const triangles: Triangle[] = [];
  for (const mesh of meshes) {
    const positions = mesh.geometry.attributes.position, index = mesh.geometry.index;
    const transform = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
    for (let offset = 0; offset < (index?.count ?? positions.count); offset += 3) {
      const vertices = [0, 1, 2].map(corner => new THREE.Vector3().fromBufferAttribute(positions, index ? index.getX(offset + corner) : offset + corner).applyMatrix4(transform)) as Triangle['vertices'];
      if (new THREE.Triangle(...vertices).getArea() < 1e-10) continue;
      triangles.push({ vertices, box: new THREE.Box3().setFromPoints(vertices) });
    }
  }
  return triangles;
}

function triangleTree(triangles: Triangle[]): TriangleTree {
  const box = new THREE.Box3(); triangles.forEach(triangle => box.union(triangle.box));
  if (triangles.length <= 16) return { box, triangles };
  const size = box.getSize(new THREE.Vector3()), axis = size.x > size.y && size.x > size.z ? 'x' : size.y > size.z ? 'y' : 'z';
  triangles.sort((a, b) => a.box.min[axis] + a.box.max[axis] - b.box.min[axis] - b.box.max[axis]);
  const middle = Math.floor(triangles.length / 2);
  return { box, left: triangleTree(triangles.slice(0, middle)), right: triangleTree(triangles.slice(middle)) };
}

// Exact two-sided edge/triangle intersections, queried in both directions.
// Vertex envelopes alone miss a scalp edge cutting the moving cheek or lips.
function firstCrossing(source: Triangle[], target: TriangleTree) {
  const ray = new THREE.Ray(), direction = new THREE.Vector3(), hit = new THREE.Vector3();
  for (const triangle of source) {
    const visit = (node: TriangleTree): number[] | undefined => {
      if (!triangle.box.intersectsBox(node.box)) return;
      if (!node.triangles) return visit(node.left!) ?? visit(node.right!);
      for (const other of node.triangles) {
        if (!triangle.box.intersectsBox(other.box)) continue;
        for (let edge = 0; edge < 3; edge++) {
          const a = triangle.vertices[edge], b = triangle.vertices[(edge + 1) % 3];
          direction.subVectors(b, a); const length = direction.length();
          if (length < 1e-10) continue;
          ray.set(a, direction.divideScalar(length));
          if (ray.intersectTriangle(...other.vertices, false, hit) && hit.distanceTo(a) > 1e-7 && hit.distanceTo(a) < length - 1e-7) return hit.toArray();
        }
      }
    };
    const crossing = visit(target);
    if (crossing) return crossing;
  }
}

test('the hairstyles retain their crown envelopes with a bounded soft child forelock', () => {
  // The crown keeps the retained Wave114 envelope. The child forelock receives
  // a deliberate frontal allowance; actual skin and partner triangles below
  // determine visibility and collision, rather than this broad resource bound.
  for (const { child, min, max } of [
    { child: false, min: [-.28235, -.13825, -.26588], max: [.29345, .38531, .21490] },
    { child: true, min: [-.28012, -.11868, -.26592], max: [.29276, .37708, .244] },
  ]) {
    const geometry = familyHairSculpt(child), positions = geometry.attributes.position;
    try {
      assert.ok(positions.count <= 6500, 'the native silhouette has no strand-mesh expansion');
      for (let index = 0; index < positions.count; index++) {
        const point = [positions.getX(index), positions.getY(index), positions.getZ(index)];
        for (let axis = 0; axis < 3; axis++) assert.ok(Number.isFinite(point[axis]) && point[axis] >= min[axis] && point[axis] <= max[axis], `${child ? 'child' : 'parent'} hair remains in its bounded silhouette`);
        if (point[2] > .12 && Math.abs(point[0]) < .16) assert.ok(point[1] > .10, 'the low forelock stays above the eye region; actual moving brows are tested separately');
      }
    } finally { geometry.dispose(); }
  }
  const bun = familyBunSculpt();
  try {
    bun.computeBoundingBox();
    assert.ok(bun.boundingBox!.min.y > .258 && bun.boundingBox!.max.y < .426, 'the lower gathered bun fits inside the former bun height');
    assert.ok(bun.boundingBox!.min.z > -.266, 'the knot remains within the existing back-of-head clearance');
  } finally { bun.dispose(); }
});

test('the forehead UV seam and crown are one continuous surface, without a specular panel edge', () => {
  for (const child of [false, true]) {
    const geometry = familyHairSculpt(child);
    try {
      const position = geometry.attributes.position, normal = geometry.attributes.normal;
      const uv = geometry.attributes.uv;
      const seam = new Map<number, number>();
      for (let index = 0; index < position.count; index++) {
        assert.ok([normal.getX(index), normal.getY(index), normal.getZ(index)].every(Number.isFinite));
        if (uv.getX(index) === 0) seam.set(uv.getY(index), index);
        if (uv.getX(index) !== 1) continue;
        const first = seam.get(uv.getY(index))!;
        for (const attribute of [position, normal]) {
          assert.equal(attribute.getX(first), attribute.getX(index));
          assert.equal(attribute.getY(first), attribute.getY(index));
          assert.equal(attribute.getZ(first), attribute.getZ(index));
        }
      }
      for (let index = 1; index < position.count && uv.getY(index) === 0; index++) {
        assert.equal(position.getX(index), position.getX(0));
        assert.equal(position.getY(index), position.getY(0));
        assert.equal(position.getZ(index), position.getZ(0));
      }
    } finally { geometry.dispose(); }
  }
});

test('the child forelock stays visible over its skin and the crown clears actual parent cheek and lip triangles', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => null }) } });
  let family: ReturnType<typeof createHomeFamily>;
  try { family = createHomeFamily(); }
  finally { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); }
  t.after(() => {
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
    family.group.traverse(object => { if (object instanceof THREE.Mesh) { geometries.add(object.geometry); for (const material of Array.isArray(object.material) ? object.material : [object.material]) { materials.add(material); Object.values(material).forEach(value => { if (value instanceof THREE.Texture) textures.add(value); }); } } });
    geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose()); textures.forEach(texture => texture.dispose());
  });
  const parent = family.group.getObjectByName('Parent · face and eye line')!;
  const child = family.group.getObjectByName('Child · face and eye line')!;
  const hair = family.group.getObjectByName('Child · sculpted cropped hair') as THREE.Mesh;
  family.update({ chapter: 0, elapsed: 0, time: 0, settle: 1, motion: true, stopRequested: false, requestElapsed: 0 }); family.group.updateMatrixWorld(true);
  for (const [x, y, expected] of [[-.025, .13, hair.name], [.09, .14, 'Continuous softly colored cheek, jaw and chin sculpture']] as const) {
    const origin = child.localToWorld(new THREE.Vector3(x, y, 1));
    const direction = new THREE.Vector3(0, 0, -1).transformDirection(child.matrixWorld);
    const hit = new THREE.Raycaster(origin, direction).intersectObject(child, true)[0];
    assert.equal(hit?.object.name, expected, 'the low asymmetric lock is visible above the real skin while the high part exposes forehead');
  }
  const surfaces = new Set(['Continuous softly colored cheek, jaw and chin sculpture', 'Upper lid plane blending into brow', 'Lower lip softly returning into the cheek', 'Upper lip softly returning into the philtrum', 'Almond sclera following the face', 'Small changing smile aperture', 'A glimpse of the upper teeth']);
  const contactPoses = [[2, 8.4, 0], [2, 9.3, 0], [3, 0, 0], [3, 65.5, 22.7], [3, 92.8, 50], [3, 238.7, 37.4],
    // The inward tuck and overlapping quiet glances can cross between the
    // settled fixtures, even when every original late rest stays clear.
    ...[8.25, 8.5, 8.75, 16.1, 16.57, 17.35, 28.7, 29.42, 47.25, 47.97, 62.15, 62.87].map(response => [3, 42.8 + response, response])];
  for (const [chapter, elapsed, requestElapsed] of contactPoses) {
    family.update({ chapter, elapsed, time: elapsed, settle: 1, motion: true, stopRequested: requestElapsed > 0, requestElapsed }); family.group.updateMatrixWorld(true);
    for (const eyebrow of child.children.filter(object => object.name === 'Tapered sculpted eyebrow') as THREE.Mesh[]) {
      const positions = eyebrow.geometry.attributes.position;
      for (let index = 0; index < positions.count; index++) for (const slope of [-.35, 0, .35]) {
        const point = new THREE.Vector3().fromBufferAttribute(positions, index);
        const origin = child.localToWorld(point.clone().add(new THREE.Vector3(slope * .5, .04, .5)));
        const end = child.localToWorld(point), direction = end.clone().sub(origin), length = direction.length();
        const hits = new THREE.Raycaster(origin, direction.normalize(), 0, length - 1e-5).intersectObject(hair);
        assert.equal(hits.length, 0, `the broad forelock leaves every moving brow vertex visible at chapter ${chapter}, t=${elapsed}, slope=${slope}`);
      }
    }
    const meshes: THREE.Mesh[] = [];
    parent.traverseVisible(object => { if (object instanceof THREE.Mesh && surfaces.has(object.name)) meshes.push(object); });
    const inverse = parent.matrixWorld.clone().invert();
    const childTriangles = physicalTriangles([hair], inverse), parentTriangles = physicalTriangles(meshes, inverse);
    for (const [source, target] of [[childTriangles, parentTriangles], [parentTriangles, childTriangles]]) {
      const crossing = firstCrossing(source, triangleTree(target));
      assert.equal(crossing, undefined, `hair clears moving skin at chapter ${chapter}, t=${elapsed}, request=${requestElapsed}; crossing=${crossing}`);
    }
  }
});
