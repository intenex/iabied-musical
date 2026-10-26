import * as THREE from 'three';

/** Same indexed Float32 accumulation and normalization as Three, without
 * allocating vectors or dispatching attribute accessors for each triangle. */
export function updateDeformedNormals(geometry: THREE.BufferGeometry) {
  const position = geometry.attributes.position, index = geometry.index;
  let normal = geometry.attributes.normal;
  if (!(position instanceof THREE.BufferAttribute) || position.itemSize !== 3 || position.normalized || !(position.array instanceof Float32Array) || !index || index.itemSize !== 1 || index.normalized || (normal && (!(normal instanceof THREE.BufferAttribute) || normal.itemSize !== 3 || normal.normalized || !(normal.array instanceof Float32Array)))) {
    geometry.computeVertexNormals(); return;
  }
  if (!normal || normal.count !== position.count) {
    normal = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    geometry.setAttribute('normal', normal);
  }
  const positions = position.array, normals = normal.array as Float32Array, indices = index.array;
  normals.fill(0);
  for (let offset = 0; offset < index.count; offset += 3) {
    const a = indices[offset] * 3, b = indices[offset + 1] * 3, c = indices[offset + 2] * 3;
    const cbx = positions[c] - positions[b], cby = positions[c + 1] - positions[b + 1], cbz = positions[c + 2] - positions[b + 2];
    const abx = positions[a] - positions[b], aby = positions[a + 1] - positions[b + 1], abz = positions[a + 2] - positions[b + 2];
    const x = cby * abz - cbz * aby, y = cbz * abx - cbx * abz, z = cbx * aby - cby * abx;
    // Read all three before writing, including repeated indices at closed tips.
    const ax = normals[a] + x, ay = normals[a + 1] + y, az = normals[a + 2] + z;
    const bx = normals[b] + x, by = normals[b + 1] + y, bz = normals[b + 2] + z;
    const cx = normals[c] + x, cy = normals[c + 1] + y, cz = normals[c + 2] + z;
    normals[a] = ax; normals[a + 1] = ay; normals[a + 2] = az;
    normals[b] = bx; normals[b + 1] = by; normals[b + 2] = bz;
    normals[c] = cx; normals[c + 1] = cy; normals[c + 2] = cz;
  }
  for (let offset = 0; offset < normals.length; offset += 3) {
    const x = normals[offset], y = normals[offset + 1], z = normals[offset + 2];
    const inverseLength = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    normals[offset] = x * inverseLength; normals[offset + 1] = y * inverseLength; normals[offset + 2] = z * inverseLength;
  }
  normal.needsUpdate = true;
}
