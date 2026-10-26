import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Batch only immutable siblings: their parent's complete moving frame survives. */
export function consolidateStaticWorldChildren(parent: THREE.Group, animated: ReadonlySet<THREE.Mesh>, retired: Set<THREE.BufferGeometry>) {
  const buckets = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>();
  for (const child of parent.children) {
    if (!(child instanceof THREE.Mesh) || child instanceof THREE.InstancedMesh || child instanceof THREE.SkinnedMesh || child.children.length > 0 || Array.isArray(child.material) || animated.has(child)) continue;
    // Transparent contacts need individual sorting. Custom shadow/render hooks
    // likewise belong to their original object rather than a combined draw.
    if (child.material.transparent || child.customDepthMaterial || child.customDistanceMaterial
      || child.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || child.onAfterRender !== THREE.Object3D.prototype.onAfterRender
      || child.onBeforeShadow !== THREE.Object3D.prototype.onBeforeShadow || child.onAfterShadow !== THREE.Object3D.prototype.onAfterShadow) continue;
    const geometry = child.geometry as THREE.BufferGeometry;
    if (geometry.drawRange.start !== 0 || geometry.drawRange.count !== Infinity || Object.keys(geometry.morphAttributes).length) continue;
    const attributes = Object.entries(geometry.attributes).sort(([a], [b]) => a.localeCompare(b));
    if (attributes.some(([, attribute]) => 'isInterleavedBufferAttribute' in attribute)) continue;
    if (child.matrixAutoUpdate) child.updateMatrix();
    // A reflected object changes front-face winding in the renderer. Keep that
    // object separate rather than silently baking a different culling rule.
    if (child.matrix.determinant() <= 0) continue;
    const layout = attributes.map(([name, attribute]) => `${name}:${attribute.itemSize}:${attribute.normalized}:${attribute.array.constructor.name}`).join(',');
    const key = [child.material.uuid, !!geometry.index, layout, child.castShadow, child.receiveShadow, child.renderOrder, child.visible, child.frustumCulled, child.layers.mask].join('|');
    const bucket = buckets.get(key) ?? [];
    bucket.push(child); buckets.set(key, bucket);
  }
  for (const sources of buckets.values()) {
    if (sources.length < 2) continue;
    const transformed: THREE.BufferGeometry[] = [];
    let geometry: THREE.BufferGeometry | null = null;
    try {
      for (const source of sources) {
        // applyMatrix4 preserves UVs and colours while transforming positions,
        // inverse-transpose normals, and tangents into this one parent frame.
        transformed.push(source.geometry.clone().applyMatrix4(source.matrix));
      }
      geometry = mergeGeometries(transformed, false);
    } finally { transformed.forEach(piece => piece.dispose()); }
    if (!geometry) continue;
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    const first = sources[0], combined = new THREE.Mesh(geometry, first.material);
    combined.name = 'static-world-material-batch';
    combined.castShadow = first.castShadow; combined.receiveShadow = first.receiveShadow;
    combined.renderOrder = first.renderOrder; combined.visible = first.visible;
    combined.frustumCulled = first.frustumCulled; combined.layers.mask = first.layers.mask;
    parent.add(combined);
    for (const source of sources) { parent.remove(source); retired.add(source.geometry); }
  }
}
