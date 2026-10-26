import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createHomeWorld } from './world.ts';
import { consolidateStaticWorldChildren } from './world-batching.ts';

type BatchWitness = { parent: THREE.Object3D; combined: THREE.Mesh; sources: THREE.Mesh[] };

// Observe the actual original meshes when construction retires them. Keeping
// these references is test-only: production keeps only the combined buffers.
function observeWorldBatches() {
  const batches = new Map<THREE.Mesh, BatchWitness>();
  const disposed = new Set<THREE.BufferGeometry>();
  const originalRemove = THREE.Object3D.prototype.remove;
  const originalDispose = THREE.BufferGeometry.prototype.dispose;
  THREE.Object3D.prototype.remove = function<T extends THREE.Object3D>(this: T, ...objects: THREE.Object3D[]): T {
    const combined = this.children.findLast(child => child.name === 'static-world-material-batch');
    for (const source of objects) {
      if (combined instanceof THREE.Mesh && source instanceof THREE.Mesh) {
        const witness: BatchWitness = batches.get(combined) ?? { parent: this, combined, sources: [] };
        witness.sources.push(source); batches.set(combined, witness);
      }
    }
    originalRemove.apply(this, objects);
    return this;
  };
  THREE.BufferGeometry.prototype.dispose = function() { disposed.add(this); originalDispose.call(this); };
  try { return { world: createHomeWorld(), batches: [...batches.values()], disposed }; }
  finally {
    THREE.Object3D.prototype.remove = originalRemove;
    THREE.BufferGeometry.prototype.dispose = originalDispose;
  }
}

const flags = (mesh: THREE.Mesh) => [mesh.visible, mesh.castShadow, mesh.receiveShadow, mesh.renderOrder, mesh.frustumCulled, mesh.layers.mask];
const v = new THREE.Vector3(), expected = new THREE.Vector3(), actual = new THREE.Vector3();
function near(a: THREE.Vector3, b: THREE.Vector3, tolerance: number, label: string) {
  assert.ok(a.distanceTo(b) <= tolerance, `${label}: ${a.toArray()} != ${b.toArray()}`);
}

test('actual world batches preserve every source triangle, material and animated world-space surface', () => {
  const { world, batches } = observeWorldBatches();
  assert.ok(batches.length > 60, 'exercise the assembled world, kitchen and logistics');
  const samples = [
    { chapter: 0, time: 0, settle: 1 },
    { chapter: 0, time: 7.3, settle: 1 },
    { chapter: 1, time: 3.1, settle: .18 },
    { chapter: 1, time: 8.7, settle: .56 },
    { chapter: 1, time: 13.4, settle: 1 },
    { chapter: 2, time: 2.7, settle: .12 },
    { chapter: 2, time: 9.2, settle: .47 },
    { chapter: 2, time: 17.1, settle: 1 },
    { chapter: 3, time: 4.8, settle: .24 },
    { chapter: 3, time: 15.3, settle: .67 },
    { chapter: 3, time: 23.2, settle: 1 },
    { chapter: 4, time: 6.1, settle: .08 },
    { chapter: 4, time: 19.7, settle: .52 },
    { chapter: 4, time: 31.6, settle: 1 },
  ];
  for (const frame of samples) {
    world.update({ ...frame, stopRequested: frame.time > 15 });
    world.group.updateMatrixWorld(true);
    for (const { parent, combined, sources } of batches) {
      assert.equal(combined.parent, parent, 'the exact moving parent remains intact');
      let vertexOffset = 0, indexOffset = 0;
      const batchPosition = combined.geometry.getAttribute('position');
      const batchNormal = combined.geometry.getAttribute('normal');
      const batchNormalMatrix = new THREE.Matrix3().getNormalMatrix(combined.matrixWorld);
      for (const source of sources) {
        assert.equal(source.parent, null);
        assert.equal(combined.material, source.material, 'retain the actual material, including later property updates');
        assert.deepEqual(flags(combined), flags(source), 'visibility, shadow, ordering and layer semantics');
        if (source.matrixAutoUpdate) source.updateMatrix();
        const worldMatrix = new THREE.Matrix4().multiplyMatrices(parent.matrixWorld, source.matrix);
        const sourceNormalMatrix = new THREE.Matrix3().getNormalMatrix(worldMatrix);
        const sourcePosition = source.geometry.getAttribute('position');
        const sourceNormal = source.geometry.getAttribute('normal');
        for (let i = 0; i < sourcePosition.count; i++) {
          expected.fromBufferAttribute(sourcePosition, i).applyMatrix4(worldMatrix);
          actual.fromBufferAttribute(batchPosition, vertexOffset + i).applyMatrix4(combined.matrixWorld);
          near(expected, actual, 6e-6, `chapter ${frame.chapter}, time ${frame.time}, vertex`);
          if (sourceNormal && batchNormal) {
            expected.fromBufferAttribute(sourceNormal, i).applyNormalMatrix(sourceNormalMatrix);
            actual.fromBufferAttribute(batchNormal, vertexOffset + i).applyNormalMatrix(batchNormalMatrix);
            near(expected, actual, 2e-6, 'surface normal and front-face orientation');
          }
          v.fromBufferAttribute(batchPosition, vertexOffset + i);
          assert.ok(combined.geometry.boundingBox!.containsPoint(v), 'local culling box contains every surface');
          assert.ok(combined.geometry.boundingSphere!.distanceToPoint(v) <= 1e-6, 'local culling sphere contains every surface');
        }
        for (const name of Object.keys(source.geometry.attributes).filter(name => name !== 'position' && name !== 'normal')) {
          const sourceAttribute = source.geometry.getAttribute(name), batchAttribute = combined.geometry.getAttribute(name);
          assert.ok(batchAttribute, `preserve ${name}`);
          assert.equal(batchAttribute.itemSize, sourceAttribute.itemSize);
          assert.equal(batchAttribute.normalized, sourceAttribute.normalized);
          for (let i = 0; i < sourceAttribute.count * sourceAttribute.itemSize; i++) {
            assert.equal(batchAttribute.array[vertexOffset * sourceAttribute.itemSize + i], sourceAttribute.array[i], `unchanged ${name}`);
          }
        }
        const sourceIndex = source.geometry.index, batchIndex = combined.geometry.index;
        if (sourceIndex) {
          assert.ok(batchIndex);
          for (let i = 0; i < sourceIndex.count; i++) assert.equal(batchIndex.getX(indexOffset + i), vertexOffset + sourceIndex.getX(i), 'exact triangle winding and topology');
          indexOffset += sourceIndex.count;
        } else assert.equal(batchIndex, null);
        vertexOffset += sourcePosition.count;
      }
      assert.equal(batchPosition.count, vertexOffset, 'no added or omitted source vertices');
      assert.equal(combined.geometry.index?.count ?? 0, indexOffset, 'no added or omitted source triangles');
    }
  }
});

test('retired geometry is disposed only when no surviving mesh owns it', () => {
  const { world, batches, disposed } = observeWorldBatches();
  const retained = new Set<THREE.BufferGeometry>();
  world.group.traverse(object => { if (object instanceof THREE.Mesh) retained.add(object.geometry); });
  for (const geometry of retained) assert.equal(disposed.has(geometry), false, 'a retained shared cylinder/sphere/batch stays live');
  for (const { sources } of batches) for (const source of sources) {
    assert.equal(disposed.has(source.geometry), !retained.has(source.geometry), 'release only unreferenced original buffers');
  }
});

test('batch eligibility preserves moving references, nested pivots, transparency and draw semantics', () => {
  const parent = new THREE.Group(), pivot = new THREE.Group();
  const geometry = new THREE.BoxGeometry(), material = new THREE.MeshStandardMaterial();
  const mesh = () => { const item = new THREE.Mesh(geometry, material); parent.add(item); return item; };
  const a = mesh(), b = mesh();
  a.position.set(2, 3, 4); b.rotation.set(.4, .2, .8); b.scale.set(2, 3, .5);
  const animated = mesh();
  const reflected = mesh(); reflected.scale.x = -1;
  const shadow = mesh(); shadow.castShadow = true;
  const hidden = mesh(); hidden.visible = false;
  const layered = mesh(); layered.layers.set(2);
  const partial = mesh(); partial.geometry = geometry.clone(); partial.geometry.setDrawRange(0, 3);
  const custom = mesh(); custom.onBeforeRender = () => {};
  const beforeShadow = mesh(); beforeShadow.onBeforeShadow = () => {};
  const afterShadow = mesh(); afterShadow.onAfterShadow = () => {};
  const contact = mesh(); contact.material = material.clone(); contact.material.transparent = true;
  const nested = mesh(); nested.add(pivot);
  const instanced = new THREE.InstancedMesh(geometry, material, 2); parent.add(instanced);
  const retired = new Set<THREE.BufferGeometry>();
  consolidateStaticWorldChildren(parent, new Set([animated]), retired);
  assert.equal(a.parent, null); assert.equal(b.parent, null);
  for (const item of [animated, reflected, shadow, hidden, layered, partial, custom, beforeShadow, afterShadow, contact, nested, instanced]) assert.equal(item.parent, parent);
  assert.equal(pivot.parent, nested);
  const batch = parent.children.find(child => child.name === 'static-world-material-batch') as THREE.Mesh;
  assert.equal(batch.geometry.getAttribute('position').count, geometry.getAttribute('position').count * 2);
  assert.equal(batch.material, material);
  assert.ok(retired.has(geometry));
});
