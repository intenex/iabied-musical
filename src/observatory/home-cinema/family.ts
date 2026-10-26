import * as THREE from 'three';
import { createHomeContactMaterial } from './world-materials.ts';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { familyDrawingTexture, familyEyeTexture, familyMaterials } from './family-materials.ts';
import { familyPerformance, type BodyPerformance, type FacePerformance, type FamilyPerformanceFrame } from './family-performance-model.ts';

type FamilyFrame = FamilyPerformanceFrame & { time: number };
type Materials = ReturnType<typeof familyMaterials>;
type Point = [number, number, number];
const V = (p: Point) => new THREE.Vector3(...p);
const lerp = THREE.MathUtils.lerp;
const smooth = (v: number) => { const t = THREE.MathUtils.clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const up = new THREE.Vector3(0, 1, 0);
const forward = new THREE.Vector3(0, 0, 1);
const garmentProfiles = {
  child: [[0, .86], [.15, .87], [.205, .94], [.218, 1.12], [.212, 1.32], [.23, 1.44], [.188, 1.52], [.085, 1.56], [0, 1.56]],
  parent: [[0, .82], [.265, .84], [.305, .98], [.29, 1.19], [.31, 1.47], [.325, 1.63], [.27, 1.72], [.115, 1.78], [0, 1.78]],
};

function clothDepth(child: boolean, x: number, y: number, z: number) {
  const front = Math.max(0, z / (child ? .23 : .325));
  const waistFold = .016 * (Math.sin(y * 35 + x * 7) + .38 * Math.sin(y * 57 - x * 11)) * Math.exp(-(((y - (child ? 1.07 : 1.13)) / .16) ** 2));
  const hangingFold = .008 * Math.cos(Math.atan2(x, z) * 8 + y * 2) * Math.exp(-(((y - (child ? 1.26 : 1.37)) / .26) ** 2));
  const shoulderDrape = .007 * Math.sin(Math.atan2(x, z) * 6 + y * 4) * Math.exp(-(((y - (child ? 1.40 : 1.60)) / .16) ** 2));
  return z * .69 + .025 * Math.sin((y - .9) * 3) + (waistFold + hangingFold + shoulderDrape) * front;
}

function clothFront(child: boolean, x: number, y: number) {
  const profile = child ? garmentProfiles.child : garmentProfiles.parent;
  for (let i = 0; i < profile.length - 2; i++) {
    const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
    if (y < y0 || y > y1) continue;
    const radius = lerp(r0, r1, (y - y0) / (y1 - y0));
    return clothDepth(child, x, y, Math.sqrt(Math.max(0, radius * radius - x * x)));
  }
  return 0;
}

function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, name: string, p: Point = [0, 0, 0]) {
  const result = new THREE.Mesh(geometry, material);
  result.name = name;
  result.position.set(...p);
  result.castShadow = true;
  result.receiveShadow = true;
  parent.add(result);
  return result;
}

function box(parent: THREE.Object3D, size: Point, material: THREE.Material, name: string, p: Point, radius = .025) {
  return mesh(parent, new RoundedBoxGeometry(...size, 3, Math.min(radius, Math.min(...size) * .48)), material, name, p);
}

// Factory-specific materials also key the shared primitive. A new scene never
// reuses geometry that a previous mounted scene has already disposed.
const spheres = new WeakMap<THREE.Material, THREE.SphereGeometry>();
const foldedSleeveMaterials = new WeakMap<THREE.Material, THREE.MeshPhysicalMaterial>();
function ellipsoid(parent: THREE.Object3D, size: Point, material: THREE.Material, name: string, p: Point) {
  let sphere = spheres.get(material);
  if (!sphere) { sphere = new THREE.SphereGeometry(1, 24, 16); spheres.set(material, sphere); }
  const result = mesh(parent, sphere, material, name, p);
  result.scale.set(...size);
  return result;
}

function tube(parent: THREE.Object3D, points: Point[], radius: number, material: THREE.Material, name: string, segments = 20) {
  const curve = new THREE.CatmullRomCurve3(points.map(V));
  return mesh(parent, new THREE.TubeGeometry(curve, segments, radius, 8, false), material, name);
}

/** A rounded fingertip closes within the retained tube's final rings. */
function roundedFinger(geometry: THREE.TubeGeometry) {
  const { path, tubularSegments, radialSegments } = geometry.parameters;
  const positions = geometry.attributes.position;
  for (let ring = 0; ring <= tubularSegments; ring++) {
    const t = ring / tubularSegments, center = path.getPointAt(t);
    const taper = (1 - .17 * smooth(t)) * (1 - smooth((t - .72) / .28));
    for (let side = 0; side <= radialSegments; side++) {
      const index = ring * (radialSegments + 1) + side;
      positions.setXYZ(index, center.x + (positions.getX(index) - center.x) * taper, center.y + (positions.getY(index) - center.y) * taper, center.z + (positions.getZ(index) - center.z) * taper);
    }
  }
  geometry.computeVertexNormals();
}

function rod(parent: THREE.Object3D, from: Point, to: Point, radius: number, material: THREE.Material, name: string, radiusEnd = radius) {
  const a = V(from), b = V(to), direction = b.clone().sub(a);
  const result = mesh(parent, new THREE.CylinderGeometry(radiusEnd, radius, direction.length(), 12, 1), material, name);
  result.position.copy(a.add(b).multiplyScalar(.5));
  result.quaternion.setFromUnitVectors(up, direction.normalize());
  return result;
}

/** Broad, shaped cloth volumes, with a flattened back and an asymmetric hem. */
function torso(parent: THREE.Object3D, child: boolean, material: THREE.Material) {
  const profile = child ? garmentProfiles.child : garmentProfiles.parent;
  // Extra height rings shape the actual fabric folds. Merely painting a bump
  // onto the former eight straight spans left an inflated, rigid silhouette.
  const shapedProfile: THREE.Vector2[] = [];
  for (let i = 0; i < profile.length - 1; i++) for (let step = 0; step < 4; step++) {
    const t = step / 4;
    shapedProfile.push(new THREE.Vector2(lerp(profile[i][0], profile[i + 1][0], t), lerp(profile[i][1], profile[i + 1][1], t)));
  }
  shapedProfile.push(new THREE.Vector2(...profile[profile.length - 1] as [number, number]));
  const geometry = new THREE.LatheGeometry(shapedProfile, 64);
  const positions = geometry.attributes.position, uv = geometry.attributes.uv;
  const bottom = child ? .86 : .82, height = child ? .70 : .96;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    positions.setXYZ(i, x * (1 + .023 * Math.sin(y * 14 + z * 5)), y + .01 * Math.sin(x * 9) * Math.max(0, 1.1 - y), clothDepth(child, x, y, z));
    // Lathe's default V follows profile indices, which stretches yarn at the
    // chest and compresses it at the shoulders. Use garment height instead.
    uv.setY(i, (y - bottom) / height);
  }
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material, child ? 'Child · knitted sea-glass sweater' : 'Parent · shaped ochre cardigan');
}

/** A folded knit binding, with a flat face and a softly rolled seam return. */
function clothBand(parent: THREE.Object3D, points: Point[], halfWidth: number, depth: number, material: THREE.Material, name: string, surfaceFit = false) {
  const curve = new THREE.CatmullRomCurve3(points.map(V));
  const segments = 32, sides = 12, positions: number[] = [], uv: number[] = [], indices: number[] = [];
  for (let row = 0; row <= segments; row++) {
    const t = row / segments, center = curve.getPoint(t), tangent = curve.getTangent(t);
    if (surfaceFit) center.z = clothFront(false, center.x, center.y) + depth * .65;
    const width = new THREE.Vector3(tangent.y, -tangent.x, 0).normalize();
    for (let side = 0; side <= sides; side++) {
      const angle = side / sides * Math.PI * 2;
      const across = Math.cos(angle), thickness = Math.sin(angle);
      // Three lengthwise ribs are part of this existing band, not separate
      // applied tubes. They remain rounded at the edges as the chest bends.
      const ridge = .0008 * Math.cos(across * Math.PI * 3) * Math.max(0, thickness);
      positions.push(center.x + width.x * across * halfWidth, center.y + width.y * across * halfWidth, center.z + thickness * depth + ridge);
      uv.push((across + 1) * .075, t);
      const n = row * (sides + 1) + side;
      if (row < segments && side < sides) indices.push(n, n + sides + 1, n + 1, n + 1, n + sides + 1, n + sides + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(indices); geometry.computeVertexNormals();
  return mesh(parent, geometry, material, name);
}

/** Ribbing runs along a real broad neck/hem binding rather than a round cord. */
function ribBand(parent: THREE.Object3D, radius: number, thickness: number, height: number, depth: number, material: THREE.Material, name: string, p: Point, ribs: number) {
  const profile = [[-.65, -.5], [.45, -.5], [.95, -.32], [1, .20], [.65, .48], [-.55, .5], [-.9, .31], [-.92, -.27], [-.65, -.5]];
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(radius + r * thickness, y * height)), ribs * 2);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i), angle = Math.atan2(x, z);
    const rib = 1 + .009 * Math.cos(angle * ribs);
    positions.setXYZ(i, x * rib, positions.getY(i), z * rib * depth);
  }
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material, name, p);
}

/** A curved sleeve keeps fixed topology; only its existing vertex buffer moves. */
function sleeve(parent: THREE.Object3D, material: THREE.Material, radius: number, name: string, cuffMaterial = material) {
  const rings = 36, sides = 20;
  const geometry = new THREE.BufferGeometry();
  const data = new Float32Array((rings + 1) * (sides + 1) * 3);
  const colors = new Float32Array(data.length).fill(1);
  const uv = new Float32Array((rings + 1) * (sides + 1) * 2);
  const indices: number[] = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) {
    const n = i * (sides + 1) + j;
    uv[n * 2] = j / sides; uv[n * 2 + 1] = i / rings;
    if (i < rings && j < sides) indices.push(n, n + 1, n + sides + 1, n + 1, n + sides + 2, n + sides + 1);
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(data, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  let foldedMaterial = foldedSleeveMaterials.get(material);
  if (!foldedMaterial) {
    foldedMaterial = material.clone() as THREE.MeshPhysicalMaterial;
    foldedMaterial.vertexColors = true;
    // Match the torso's yarn size while retaining the sleeve's original UV
    // endpoints, which also identify its contact rings. A whole torso tile
    // around a narrow sleeve put every cable below a pixel. Transform only the
    // sampled maps; two whole cable repeats keep the wrap seam periodic. This
    // uses the same textures and the installed Three uv_vertex varyings.
    foldedMaterial.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        #ifdef USE_MAP
          vMapUv *= vec2(0.4, 0.55);
        #endif
        #ifdef USE_BUMPMAP
          vBumpMapUv *= vec2(0.4, 0.55);
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv *= vec2(0.5, 0.55);
        #endif
      `);
    };
    foldedSleeveMaterials.set(material, foldedMaterial);
  }
  const result = mesh(parent, geometry, foldedMaterial, name);
  // These very small, moving meshes deliberately skip stale bounding spheres.
  result.frustumCulled = false;
  const cuffFrame = new THREE.Group(); cuffFrame.name = `${name} · ribbed cuff frame`; parent.add(cuffFrame);
  const softCuffMaterial = cuffMaterial.clone() as THREE.MeshPhysicalMaterial;
  softCuffMaterial.color.lerp((material as THREE.MeshPhysicalMaterial).color, .55);
  softCuffMaterial.sheenColor.copy(softCuffMaterial.color).lerp(new THREE.Color('#f7ead7'), .42);
  const cuffRadius = radius * .615, cuffLength = radius * .64;
  const cuffProfile = [[.94, -.50], [1, -.43], [1.015, -.20], [.99, .25], [.955, .45], [.90, .49], [.885, .38]];
  const cuff = mesh(cuffFrame, new THREE.LatheGeometry(cuffProfile.map(([r, y]) => new THREE.Vector2(r * cuffRadius, y * cuffLength)), 48), softCuffMaterial, `${name} · shaped rib-knit cuff`);
  cuff.rotation.x = Math.PI / 2;
  const cuffPositions = cuff.geometry.attributes.position;
  for (let i = 0; i < cuffPositions.count; i++) {
    const x = cuffPositions.getX(i), z = cuffPositions.getZ(i), rib = 1 + .022 * Math.cos(Math.atan2(x, z) * 16);
    cuffPositions.setXYZ(i, x * rib, cuffPositions.getY(i), z * rib);
  }
  cuff.geometry.computeVertexNormals();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const center = new THREE.Vector3(), tangent = new THREE.Vector3(), n = new THREE.Vector3(), binormal = new THREE.Vector3(), lastSegment = new THREE.Vector3();
  const joint = new THREE.Vector3(), jointTangent = new THREE.Vector3(), jointCenter = new THREE.Vector3(), jointDirection = new THREE.Vector3();
  const startTangent = new THREE.Vector3(), endTangent = new THREE.Vector3();
  return {
    set(shoulder: THREE.Vector3, elbow: THREE.Vector3, wrist: THREE.Vector3, throughElbow = 0) {
      a.copy(shoulder); b.copy(elbow); c.copy(wrist);
      // A relaxed embrace needs a real low elbow between the fixed shoulder
      // and wrist. Blend the quadratic's control toward an interpolated joint,
      // so its middle ring reaches that elbow rather than only leaning at it.
      // The original rest sleeve and both contact rings remain unchanged.
      b.multiplyScalar(1 + throughElbow).addScaledVector(a, -.5 * throughElbow).addScaledVector(c, -.5 * throughElbow);
      lastSegment.copy(c).sub(b);
      joint.copy(elbow);
      jointTangent.copy(c).sub(a).multiplyScalar(.21);
      startTangent.copy(joint).sub(a).multiplyScalar(.86);
      endTangent.copy(c).sub(joint).multiplyScalar(.86);
      for (let i = 0; i <= rings; i++) {
        const t = i / rings, q = 1 - t;
        center.copy(a).multiplyScalar(q * q).addScaledVector(b, 2 * q * t).addScaledVector(c, t * t);
        tangent.copy(b).sub(a).multiplyScalar(q).addScaledVector(lastSegment, t).multiplyScalar(2);
        if (throughElbow > 0) {
          // Two smooth spans retain a real elbow and a quieter forearm. A
          // single quadratic distributes the bend over the entire arm, making
          // an extended protective sleeve read as one inflated horizontal bar.
          const u = t < .5 ? t * 2 : (t - .5) * 2, u2 = u * u, u3 = u2 * u;
          const from = t < .5 ? a : joint, to = t < .5 ? joint : c;
          const fromTangent = t < .5 ? startTangent : jointTangent, toTangent = t < .5 ? jointTangent : endTangent;
          jointCenter.copy(from).multiplyScalar(2 * u3 - 3 * u2 + 1).addScaledVector(fromTangent, u3 - 2 * u2 + u).addScaledVector(to, -2 * u3 + 3 * u2).addScaledVector(toTangent, u3 - u2);
          jointDirection.copy(from).multiplyScalar(6 * u2 - 6 * u).addScaledVector(fromTangent, 3 * u2 - 4 * u + 1).addScaledVector(to, -6 * u2 + 6 * u).addScaledVector(toTangent, 3 * u2 - 2 * u).multiplyScalar(2);
          center.lerp(jointCenter, throughElbow); tangent.lerp(jointDirection, throughElbow);
        }
        tangent.normalize();
        n.crossVectors(tangent, Math.abs(tangent.y) > .93 ? forward : up).normalize();
        binormal.crossVectors(tangent, n).normalize();
        const taper = lerp(1.06, .60, smooth(t)) - throughElbow * .11 * Math.sin(Math.PI * t) ** 2;
        const clothEase = Math.sin(Math.PI * t) ** 2;
        const wrinkle = 1 + clothEase * .027 * Math.sin(t * 25 + .7) * Math.exp(-(((t - .64) / .25) ** 2));
        for (let j = 0; j <= sides; j++) {
          const angle = j / sides * Math.PI * 2;
          // One broad fold shoulder and its compression valley sit on the
          // upper/front drape. A fixed arbitrary angular phase put the former
          // small folds underneath the drawing arm, hidden from the table view.
          // The drape sector follows this sleeve's local frame as it bends.
          const drapeN = n.y * .90 + n.z * .44, drapeB = binormal.y * .90 + binormal.z * .44;
          const drapeLength = Math.max(.001, Math.hypot(drapeN, drapeB));
          const facing = (Math.cos(angle) * drapeN + Math.sin(angle) * drapeB) / drapeLength;
          const across = (Math.sin(angle) * drapeN - Math.cos(angle) * drapeB) / drapeLength;
          const inside = .12 + .88 * Math.max(0, facing) ** 1.5;
          const foldAt = .54 + .065 * across;
          const valley = Math.exp(-(((t - foldAt - .105) / .044) ** 2));
          const compression = (.22 * Math.exp(-(((t - foldAt) / .078) ** 2)) - .42 * valley + .07 * Math.exp(-(((t - foldAt - .16) / .045) ** 2))) * inside * clothEase * Math.min(1, .09 / radius);
          const r = radius * taper * (wrinkle + compression);
          const index = (i * (sides + 1) + j) * 3;
          data[index] = center.x + n.x * Math.cos(angle) * r + binormal.x * Math.sin(angle) * r * .92;
          data[index + 1] = center.y + n.y * Math.cos(angle) * r + binormal.y * Math.sin(angle) * r * .92;
          data[index + 2] = center.z + n.z * Math.cos(angle) * r + binormal.z * Math.sin(angle) * r * .92;
          // The broad area light cannot cast a tiny yarn-on-yarn contact
          // shadow. This soft local occlusion belongs only to the compressed
          // valley, and stays attached to its actual moving cloth vertices.
          const occlusion = 1 - .18 * valley * inside * clothEase;
          colors[index] = occlusion; colors[index + 1] = occlusion; colors[index + 2] = occlusion;
        }
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
      geometry.computeVertexNormals();
      cuffFrame.position.copy(c);
      cuffFrame.quaternion.setFromUnitVectors(forward, tangent);
    },
  };
}

function hand(parent: THREE.Object3D, material: THREE.Material, shade: THREE.Material, size: number, pose: 'rest' | 'pinch' | 'point' | 'embrace', name: string, articulatePoint = false, articulateEmbrace = false) {
  const group = new THREE.Group(); group.name = name; group.scale.setScalar(size); parent.add(group);
  ellipsoid(group, [.046, .025, .067], material, 'Sculpted palm', [0, 0, .055]);
  ellipsoid(group, [.036, .026, .044], material, 'Wrist into palm', [0, 0, .008]);
  const lengths = [.087, .1, .093, .073];
  let movingIndex: { geometry: THREE.BufferGeometry; positions: THREE.BufferAttribute; base: Float32Array; target: Float32Array; nail: THREE.Mesh; restY: number; restZ: number; endZ: number } | undefined;
  const receivingFingers: { geometry: THREE.BufferGeometry; positions: THREE.BufferAttribute; base: Float32Array; nail: THREE.Mesh; endY: number; endZ: number; side: number }[] = [];
  const pointTip = new THREE.Vector3();
  for (let i = 0; i < 4; i++) {
    const x = -.032 + i * .022;
    const length = lengths[i];
    const extended = pose === 'point' && i === 0;
    const curled = pose === 'pinch' ? .048 : pose === 'embrace' ? .028 : .016;
    const z = .094 - Math.abs(i - 1.4) * .004;
    const endZ = z + (extended ? .123 : length * (pose === 'pinch' ? .46 : .82));
    const endY = extended ? -.006 : -curled;
    const points: Point[] = [[x, .001, z], [x + (i - 1.5) * .002, .006, z + length * .38], [x, -.004 - curled * .3, z + length * .75], [x - .002, endY, endZ]];
    const finger = tube(group, points, i === 3 ? .0095 : .0115, material, ['Index finger', 'Middle finger', 'Ring finger', 'Little finger'][i], 9);
    roundedFinger(finger.geometry as THREE.TubeGeometry);
    const nail = ellipsoid(group, [.0084, .003, .010], shade, 'Tiny matte fingernail', [x, endY + .006, endZ - .009]);
    if (articulateEmbrace) {
      const geometry = finger.geometry as THREE.BufferGeometry, positions = geometry.attributes.position as THREE.BufferAttribute;
      positions.setUsage(THREE.DynamicDrawUsage); finger.frustumCulled = false;
      receivingFingers.push({ geometry, positions, base: new Float32Array(positions.array), nail, endY, endZ, side: i - 1.5 });
    }
    if (i === 0) {
      pointTip.set(x - .002, -.006, z + .123);
      if (articulatePoint) {
        const geometry = finger.geometry as THREE.BufferGeometry;
        const positions = geometry.attributes.position as THREE.BufferAttribute;
        const base = new Float32Array(positions.array);
        const targetPoints: Point[] = [points[0], points[1], points[2], [x - .002, -.006, z + .123]];
        const targetGeometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(targetPoints.map(V)), 9, .0115, 8, false);
        roundedFinger(targetGeometry);
        const target = new Float32Array(targetGeometry.attributes.position.array);
        targetGeometry.dispose();
        positions.setUsage(THREE.DynamicDrawUsage);
        finger.frustumCulled = false;
        movingIndex = { geometry, positions, base, target, nail, restY: endY, restZ: endZ, endZ: z + .123 };
      }
    }
  }
  const thumbEnd: Point = pose === 'pinch' ? [-.022, -.013, .137] : pose === 'embrace' ? [-.055, -.018, .1] : [-.065, -.006, .1];
  tube(group, [[-.031, -.001, .027], [-.06, -.003, .058], [-.065, -.009, .083], thumbEnd], .012, material, 'Thumb · separate opposing digit', 9);
  let previousPoint = 0, previousOpen = 0;
  return { group, pointTip,
    open(amount: number) {
      const t = Number.isFinite(amount) ? THREE.MathUtils.clamp(amount, 0, 1) : 0;
      if (t === previousOpen) return;
      previousOpen = t;
      for (const { geometry, positions, base, nail, endY, endZ, side } of receivingFingers) {
        for (let index = 0; index < positions.count; index++) {
          const x = base[index * 3], y = base[index * 3 + 1], z = base[index * 3 + 2];
          const bend = smooth((z - .094) / (endZ - .094));
          positions.setXYZ(index, x + side * .003 * bend * t, y + .023 * bend * t, z + .006 * bend * t);
        }
        nail.position.set(-.032 + (side + 1.5) * .022 + side * .003 * t, endY + .006 + .023 * t, endZ - .009 + .006 * t);
        positions.needsUpdate = true; geometry.computeVertexNormals();
      }
    },
    point(amount: number) {
      const t = Number.isFinite(amount) ? THREE.MathUtils.clamp(amount, 0, 1) : 0;
      if (!movingIndex || t === previousPoint) return;
      previousPoint = t;
      const { geometry, positions, base, target, nail, restY, restZ, endZ } = movingIndex;
      const data = positions.array as Float32Array;
      for (let i = 0; i < data.length; i++) data[i] = lerp(base[i], target[i], t);
      positions.needsUpdate = true;
      geometry.computeVertexNormals();
      nail.position.y = lerp(restY, -.006, t) + .006;
      nail.position.z = lerp(restZ, endZ, t) - .009;
    },
  };
}

/** One persistent hand, with a fixed-topology index extension for the request. */
export function createHomeRequestHand(parent: THREE.Object3D, material: THREE.Material, shade: THREE.Material) {
  return hand(parent, material, shade, 1, 'rest', 'Parent · resting left hand', true);
}

function placeHand(group: THREE.Group, wrist: THREE.Vector3, direction: Point, roll = 0) {
  group.position.copy(wrist);
  group.quaternion.setFromUnitVectors(forward, V(direction).normalize());
  if (roll) group.rotateZ(roll);
}

function hairCap(parent: THREE.Object3D, child: boolean, material: THREE.Material) {
  const columns = 112, rows = 56;
  const positions: number[] = [], uv: number[] = [], colors: number[] = [], indices: number[] = [];
  const root = new THREE.Color(child ? '#342319' : '#1d1715');
  const lock = new THREE.Color(child ? '#775337' : '#624534');
  const shade = new THREE.Color();
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
    const phi = i / columns * Math.PI * 2;
    const frontFringe = Math.max(0, Math.cos(phi)) ** 4;
    // A high part, long swept forelock and two shorter tips make the hairline
    // an authored shape. A nearly level band across the forehead read as a cap.
    const max = (child ? 1.57 : 1.61) - .48 * Math.cos(phi) + .19 * Math.sin(phi) + .055 * Math.sin(phi * 2)
      + frontFringe * (.19 * Math.sin(phi * 3 - .54) + .09 * Math.cos(phi * 5 + .35));
    const theta = j / rows * max;
    const wrappedPhi = Math.atan2(Math.sin(phi), Math.cos(phi));
    const sweep = (child ? .071 : .063) * Math.sin(theta) ** .6 * Math.exp(-(((wrappedPhi + .66) / .80) ** 2) - ((theta - .57) / .48) ** 2);
    // Broad, curved lock valleys alter the surface normal and the silhouette,
    // rather than relying on strand texture that disappears at homepage size.
    const flow = wrappedPhi + .54 * Math.sin(theta * 1.8) - .21 * theta;
    const lockField = .093 * Math.cos(flow * 4.6 + .58) + .028 * Math.cos(flow * 8.2 + theta * 1.3);
    const front = .22 + .78 * Math.max(0, Math.cos(phi));
    const part = Math.exp(-(((wrappedPhi - .55 + theta * .34) / .075) ** 2)) * Math.exp(-(((theta - .67) / .55) ** 2));
    const relief = lockField * Math.sin(theta) ** .80 * front - .055 * part;
    const ridge = 1 + relief;
    const crown = Math.exp(-((theta / .40) ** 2));
    let x = Math.sin(phi) * Math.sin(theta) * (.285 + sweep) * ridge - .039 * crown;
    let y = Math.cos(theta) * ((child ? .316 : .333) + sweep) * (1 + relief * .72) + .018 + (child ? .038 : .029) * crown;
    let z = Math.cos(phi) * Math.sin(theta) * (.251 + sweep * .85) * ridge - .012 + .006 * crown;
    const edge = smooth((j / rows - .90) / .10);
    const scalpDistance = Math.sqrt((x / (child ? .272 : .276)) ** 2 + (y / (y < 0 ? (child ? .2725 : .2867) : (child ? .293 : .315))) ** 2 + (z / (child ? .234 : .238)) ** 2);
    const edgeReturn = lerp(1, 1.012 / scalpDistance, edge);
    x *= edgeReturn; y *= edgeReturn; z *= edgeReturn;
    positions.push(x, y, z);
    uv.push(i / columns, j / rows);
    // Subtle broad pigment follows those same locks. The highlight comes from
    // their actual form under the room key, with a darker root in the part.
    shade.copy(root).lerp(lock, THREE.MathUtils.clamp(.37 + lockField * 2.6 - part * .28, .07, .70));
    colors.push(shade.r, shade.g, shade.b);
    const n = j * (columns + 1) + i;
    if (j < rows && i < columns) indices.push(n, n + columns + 1, n + 1, n + 1, n + columns + 1, n + columns + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(indices); geometry.computeVertexNormals();
  const sculptedMaterial = material.clone() as THREE.MeshPhysicalMaterial;
  sculptedMaterial.color.set('#ffffff'); sculptedMaterial.vertexColors = true;
  mesh(parent, geometry, sculptedMaterial, child ? 'Child · sculpted cropped hair' : 'Parent · swept sculpted hair');
}

function face(parent: THREE.Object3D, child: boolean, materials: Materials) {
  const group = new THREE.Group(); group.name = child ? 'Child · face and eye line' : 'Parent · face and eye line'; parent.add(group);
  const skin = child ? materials.childSkin : materials.skin;
  const skinShade = child ? materials.childSkinShade : materials.skinShade;
  const hair = child ? materials.childHair : materials.parentHair;
  const hairLight = child ? materials.childHairLight : materials.parentHairLight;
  const lip = child ? materials.childLips : materials.lips;
  const rx = child ? .272 : .276, ry = child ? .293 : .315, rz = child ? .234 : .238;
  const lowerRy = ry * (child ? .93 : .91);
  // The cheek carries the width; the jaw returns underneath it into a small
  // rounded chin. Keeping that change in the head itself avoids a spherical
  // mask with a nose and eyes applied to its front.
  const jawAt = (y: number) => 1 - smooth((-y - .20) / .80) * (child ? .13 : .22);
  const sculpture = (x: number, y: number) => {
    const gaussian = (cx: number, cy: number, wx: number, wy: number) => Math.exp(-(((x - cx) / wx) ** 2) - ((y - cy) / wy) ** 2);
    return .028 * gaussian(0, .005, .031, .086)
      + (child ? .075 : .079) * gaussian(0, -.055, .045, .038)
      + .020 * (gaussian(-.032, -.073, .022, .023) + gaussian(.032, -.073, .022, .023))
      + .010 * gaussian(0, -.083, .015, .025)
      + (child ? .043 : .034) * (gaussian(-.142, -.061, .082, .064) + gaussian(.142, -.061, .082, .064))
      - (child ? .004 : .010) * (gaussian(-.194, -.131, .051, .065) + gaussian(.194, -.131, .051, .065))
      + (child ? .019 : .023) * gaussian(0, -.207, .073, .048)
      + .015 * gaussian(0, -.137, .083, .043)
      - .005 * gaussian(0, -.104, .012, .022)
      - .019 * (gaussian(-.107, .031, .080, .057) + gaussian(.107, .031, .080, .057))
      + .017 * (gaussian(-.105, .096, .081, .040) + gaussian(.105, .096, .081, .040))
      + .007 * (gaussian(-.098, -.018, .075, .023) + gaussian(.098, -.018, .075, .023));
  };
  // Facial details sample the same surface as the head instead of floating on
  // independent spheres. This gives the eyes, cheeks and mouth one silhouette.
  const surfaceZ = (x: number, y: number) => {
    const unitY = y / (y < 0 ? lowerRy : ry), unitX = x / (rx * jawAt(unitY));
    const front = Math.sqrt(Math.max(0, 1 - unitX * unitX - unitY * unitY));
    return front * rz + sculpture(x, y) * front * front;
  };
  const head = new THREE.SphereGeometry(1, 96, 72);
  const positions = head.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(positions.count * 3), skinColor = (skin as THREE.MeshPhysicalMaterial).color;
  const blush = new THREE.Color(child ? '#d68f7e' : '#c98577');
  const noseWarmth = new THREE.Color(child ? '#da967f' : '#ce8a75');
  const browWarmth = new THREE.Color(child ? '#c99585' : '#bb8779');
  const forehead = new THREE.Color(child ? '#e4baa1' : '#dcb098');
  const coolTemple = new THREE.Color(child ? '#c0a59b' : '#b79c97');
  // These are anatomical colour changes, shared by every skin surface. Keeping
  // the same field on the eyelids and lips removes the pasted-on skin patches.
  const skinAt = (x: number, y: number, target: THREE.Color, frontMask?: number) => {
    const front = frontMask ?? Math.max(0, 1 - (x / (rx * jawAt(y / lowerRy))) ** 2 - (y / (y < 0 ? lowerRy : ry)) ** 2);
    const side = x < 0 ? -1 : 1;
    const field = (cx: number, cy: number, wx: number, wy: number) => Math.exp(-(((x - cx) / wx) ** 2) - ((y - cy) / wy) ** 2) * front;
    target.copy(skinColor);
    target.lerp(blush, field(side * .143, -.068, .094, .085) * (child ? .52 : .43));
    target.lerp(noseWarmth, field(0, -.055, .058, .067) * .30);
    target.lerp(browWarmth, field(side * .105, .026, .088, .057) * .19);
    target.lerp(forehead, field(0, .155, .17, .092) * .27 + field(0, -.209, .073, .044) * .10);
    target.lerp(coolTemple, field(side * .225, .015, .068, .145) * .28);
    return target;
  };
  const vertexColor = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const xx = x * rx * jawAt(y), yy = y * (y < 0 ? lowerRy : ry), frontMask = Math.max(0, z) ** 2;
    positions.setXYZ(i, xx, yy, z * rz + sculpture(xx, yy) * frontMask);
    skinAt(xx, yy, vertexColor, frontMask);
    colors.set([vertexColor.r, vertexColor.g, vertexColor.b], i * 3);
  }
  head.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const faceMaterial = (skin as THREE.MeshPhysicalMaterial).clone();
  faceMaterial.color.set('#ffffff'); faceMaterial.vertexColors = true;
  head.computeVertexNormals();
  const cheekBase = new Float32Array(positions.array);
  const cheekWeights = new Float32Array(positions.count);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    cheekWeights[i] = Math.exp(-(((Math.abs(x) - .145) / .070) ** 2) - ((y + .075) / .052) ** 2) * smooth(z / .18);
  }
  positions.setUsage(THREE.DynamicDrawUsage);
  const cheekSculpture = mesh(group, head, faceMaterial, 'Continuous softly colored cheek, jaw and chin sculpture');
  cheekSculpture.frustumCulled = false;
  for (const side of [-1, 1]) {
    ellipsoid(group, [.038, .059, .029], skin, 'Rounded ear helix', [side * .265, -.023, -.009]);
    ellipsoid(group, [.017, .033, .009], skinShade, 'Shallow ear concha', [side * .281, -.021, .012]);
    ellipsoid(group, [.011, .020, .015], skin, 'Ear tragus', [side * .267, -.035, .025]);
  }
  for (const side of [-1, 1]) {
    const nostril = ellipsoid(group, [.0058, .0022, .0012], skinShade, 'Subtle nostril hollow', [side * .027, -.080, surfaceZ(side * .027, -.080) + .0005]);
    nostril.rotation.z = side * .20;
  }
  type LidPart = { geometry: THREE.BufferGeometry; base: Float32Array; influence: Float32Array };
  const eyes: { globe: THREE.Group; gaze: THREE.Texture; lid: THREE.Group; lower: THREE.Group; brow: THREE.Group; parts: LidPart[]; x: number; y: number; z: number; width: number; top: number; bottom: number; lastBlink: number; lastLids: number; lastWorry: number; lastWarmth: number }[] = [];
  for (const side of [-1, 1]) {
    const eyeX = side * .107, eyeY = .029, eyeZ = surfaceZ(eyeX, eyeY), eyeWidth = child ? .078 : .075;
    const top = (child ? .046 : .042) * (!child && side === 1 ? .94 : 1), bottom = child ? .032 : .029;
    const eyeBulge = .019;
    const eye = new THREE.Group(); eye.name = 'Eye set into continuous cheek'; eye.position.set(eyeX, eyeY, eyeZ); group.add(eye);
    const globe = new THREE.Group(); eye.add(globe);
    const eyePoints: number[] = [], eyeUV: number[] = [], eyeColors: number[] = [], eyeIndices: number[] = [], rings = 7, sides = 48;
    const scleraColor = new THREE.Color(), scleraShade = new THREE.Color('#bba896'), cornerWarmth = new THREE.Color('#c79d90');
    for (let ring = 0; ring <= rings; ring++) for (let segment = 0; segment <= sides; segment++) {
      const r = ring / rings, angle = segment / sides * Math.PI * 2;
      const x = Math.cos(angle) * eyeWidth * r;
      const y = Math.sign(Math.sin(angle)) * Math.cos(Math.cos(angle) * Math.PI / 2) * (Math.sin(angle) >= 0 ? top : bottom) * r;
      eyePoints.push(x, y, surfaceZ(eyeX + x, eyeY + y) - eyeZ + .0018 + eyeBulge * (1 - r * r));
      eyeUV.push(.5 + x / .2, .5 + y / .2);
      scleraColor.set('#f3e8db').lerp(scleraShade, Math.max(0, y / top) * .34).lerp(cornerWarmth, Math.abs(x / eyeWidth) ** 4 * .29);
      eyeColors.push(scleraColor.r, scleraColor.g, scleraColor.b);
      const n = ring * (sides + 1) + segment;
      if (ring < rings && segment < sides) eyeIndices.push(n, n + sides + 1, n + 1, n + 1, n + sides + 1, n + sides + 2);
    }
    const eyeGeometry = new THREE.BufferGeometry(); eyeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(eyePoints, 3)); eyeGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(eyeUV, 2)); eyeGeometry.setAttribute('color', new THREE.Float32BufferAttribute(eyeColors, 3)); eyeGeometry.setIndex(eyeIndices); eyeGeometry.computeVertexNormals();
    const gaze = familyEyeTexture(child), eyeMaterial = materials.eye.clone();
    eyeMaterial.color.set('#ffffff'); eyeMaterial.map = gaze; eyeMaterial.vertexColors = true;
    if (!child) {
      // At this shot size several real specular lobes break the parent's small
      // eye into white flecks. Its single broad, painted catchlight carries the
      // wetness while the physical diffuse dome still follows the key light.
      eyeMaterial.specularIntensity = 0; eyeMaterial.clearcoat = 0; eyeMaterial.roughness = .48;
    }
    const sclera = mesh(globe, eyeGeometry, eyeMaterial, 'Almond sclera following the face');
    sclera.castShadow = false; sclera.receiveShadow = false;
    const line = (points: [number, number][], depth = .004): Point[] => points.map(([x, y]) => [x, y, surfaceZ(eyeX + x, eyeY + y) - eyeZ + depth]);
    // Broad feathered lid planes meet the continuous cheek. A narrow rolled
    // edge catches light, while the surrounding surface returns into skin.
    const lidSurface = (holder: THREE.Group, upper: boolean) => {
      const columns = 40, bands = 6, data: number[] = [], uv: number[] = [], colors: number[] = [], indices: number[] = [];
      for (let band = 0; band <= bands; band++) for (let column = 0; column <= columns; column++) {
        const t = column / columns, s = band / bands, arch = Math.sin(Math.PI * t);
        const x = (t * 2 - 1) * (eyeWidth + s * .015);
        const rimY = (upper ? top : -bottom) * arch;
        const y = rimY + (upper ? 1 : -1) * s * (upper ? .023 + .014 * arch : .014 + .011 * arch);
        // One broad hood sits above the cornea. Its outer row returns into
        // the orbit; only the fine inner edge is rolled. The lower shelf is
        // deliberately quiet so the eye never reads as a detached ring.
        const depth = (upper ? .0038 : .0015) * (1 - s) + (upper ? .010 : .004) * Math.sin(s * Math.PI) * arch;
        data.push(x, y, surfaceZ(eyeX + x, eyeY + y) - eyeZ + depth);
        uv.push(t, s);
        skinAt(eyeX + x, eyeY + y, vertexColor);
        colors.push(vertexColor.r, vertexColor.g, vertexColor.b);
        const n = band * (columns + 1) + column;
        if (band < bands && column < columns) {
          if (upper) indices.push(n, n + 1, n + columns + 1, n + 1, n + columns + 2, n + columns + 1);
          else indices.push(n, n + columns + 1, n + 1, n + 1, n + columns + 1, n + columns + 2);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(data, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
      return mesh(holder, geometry, faceMaterial, upper ? 'Upper lid plane blending into brow' : 'Lower lid plane blending into cheek');
    };
    const skinRim = (holder: THREE.Group, points: Point[], radius: number, name: string) => {
      const rim = tube(holder, points, radius, faceMaterial, name, 24);
      const positions = rim.geometry.attributes.position, colors = new Float32Array(positions.count * 3);
      for (let i = 0; i < positions.count; i++) {
        skinAt(eyeX + positions.getX(i), eyeY + positions.getY(i), vertexColor);
        colors.set([vertexColor.r, vertexColor.g, vertexColor.b], i * 3);
      }
      rim.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      return rim;
    };
    const lower = new THREE.Group(); eye.add(lower);
    lidSurface(lower, false);
    skinRim(lower, line([[-eyeWidth, 0], [-eyeWidth * .55, -bottom * .65], [0, -bottom], [eyeWidth * .55, -bottom * .65], [eyeWidth, 0]], .0017), child ? .0015 : .0012, 'Soft lower lid rolled edge');
    const lid = new THREE.Group(); eye.add(lid);
    const parts: LidPart[] = [];
    const retainLid = (part: THREE.Mesh, feathered = false) => {
      const geometry = part.geometry as THREE.BufferGeometry, positions = geometry.attributes.position as THREE.BufferAttribute;
      positions.setUsage(THREE.DynamicDrawUsage);
      const influence = new Float32Array(positions.count);
      for (let i = 0; i < influence.length; i++) influence[i] = feathered ? 1 - geometry.attributes.uv.getY(i) : 1;
      parts.push({ geometry, base: new Float32Array(positions.array), influence });
      part.frustumCulled = false;
    };
    retainLid(lidSurface(lid, true), true);
    retainLid(skinRim(lid, line([[-eyeWidth, 0], [-eyeWidth * .55, top * .65], [0, top], [eyeWidth * .55, top * .65], [eyeWidth, 0]], .0032), child ? .0027 : .0022, 'Sculpted upper lid rolled edge'));
    retainLid(tube(lid, line([[-eyeWidth + .003, .001], [-eyeWidth * .52, top * .68], [0, top - .001], [eyeWidth * .52, top * .68], [eyeWidth - .003, .001]], .0044), child ? .0015 : .0016, hair, 'Fine upper lash', 26));
    // Sub-pixel eyelid tubes must not write jagged little shadows into the eye.
    // The recessed socket, rolled rims and stable colour field carry occlusion.
    eye.traverse(object => { if (object instanceof THREE.Mesh) object.castShadow = false; });
    const browY = child ? .128 : .125;
    const brow = new THREE.Group(); brow.position.set(eyeX, browY, surfaceZ(eyeX, browY)); group.add(brow);
    // A tapered, solid ribbon reads as a designed eyebrow, not another wire.
    const browCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-.048, 0, -.010), new THREE.Vector3(-.023, .014, .003), new THREE.Vector3(.010, .017, .007), new THREE.Vector3(.045, .002, -.010)]);
    const browGeometry = new THREE.TubeGeometry(browCurve, 24, child ? .013 : .016, 10, false), browVertices = browGeometry.attributes.position;
    for (let ring = 0; ring <= 24; ring++) {
      const t = ring / 24, center = browCurve.getPointAt(t), taper = .25 + .75 * Math.sin(Math.PI * t) ** .45;
      for (let v = 0; v <= 10; v++) { const index = ring * 11 + v; browVertices.setXYZ(index, center.x + (browVertices.getX(index) - center.x) * taper, center.y + (browVertices.getY(index) - center.y) * taper * .76, center.z + (browVertices.getZ(index) - center.z) * taper); }
    }
    browGeometry.computeVertexNormals(); const eyebrow = mesh(brow, browGeometry, hair, 'Tapered sculpted eyebrow');
    eyebrow.castShadow = false;
    eyes.push({ globe, gaze, lid, lower, brow, parts, x: eyeX, y: eyeY, z: eyeZ, width: eyeWidth, top, bottom, lastBlink: -1, lastLids: -1, lastWorry: -1, lastWarmth: -1 });
  }
  const smile = new THREE.Group(); group.add(smile);
  const onFace = (points: [number, number][], depth = .004): Point[] => points.map(([x, y]) => [x, y, surfaceZ(x, y) + depth]);
  type MouthPart = 'line' | 'lip' | 'upperLip' | 'cavity' | 'teeth';
  const mouthParts: { geometry: THREE.BufferGeometry; base: Float32Array; kind: MouthPart; mesh: THREE.Mesh }[] = [];
  function expressiveMouth(part: THREE.Mesh, kind: MouthPart) {
    const geometry = part.geometry as THREE.BufferGeometry;
    (geometry.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    part.frustumCulled = false;
    mouthParts.push({ geometry, base: new Float32Array(geometry.attributes.position.array), kind, mesh: part });
  }
  const mouthWidth = child ? .078 : .077;
  const mouthSeam = (x: number) => -.136 + .014 * (x / mouthWidth) ** 2;
  expressiveMouth(tube(smile, onFace([[-mouthWidth, -.122], [-mouthWidth * .51, -.1324], [0, -.136], [mouthWidth * .51, -.1324], [mouthWidth, -.122]], .0019), .0021, materials.mouth, 'Continuous expressive mouth seam', 30), 'line');
  function mouthBand(upper: boolean) {
    const columns = 40, bands = 6, data: number[] = [], colors: number[] = [], uv: number[] = [], indices: number[] = [];
    const lipColor = (lip as THREE.MeshStandardMaterial).color, color = new THREE.Color();
    for (let band = 0; band <= bands; band++) for (let column = 0; column <= columns; column++) {
      const t = column / columns * 2 - 1, s = band / bands, arch = Math.max(0, 1 - t * t) ** .65;
      const x = t * mouthWidth, seam = mouthSeam(x);
      const cupid = upper ? 1 - .32 * Math.exp(-((t / .22) ** 2)) : 1;
      const y = seam + (upper ? 1 : -1) * s * (upper ? .017 : .025) * arch * cupid;
      // The outer edge meets the cheek with zero relief and a flat tangent.
      // A sine arch ended in a steep bevel: under the window key that bevel
      // became a pale shelf across a concerned face.
      const depth = (.0008 * (1 - s) + (upper ? .0075 : .010) * Math.sin(s * Math.PI) ** 2) * arch;
      data.push(x, y, surfaceZ(x, y) + depth);
      uv.push(t * .5 + .5, s);
      skinAt(x, y, color).lerp(lipColor, Math.pow(1 - s, .65) * arch * (upper ? .63 : .76));
      colors.push(color.r, color.g, color.b);
      const n = band * (columns + 1) + column;
      if (band < bands && column < columns) {
        if (upper) indices.push(n, n + 1, n + columns + 1, n + 1, n + columns + 2, n + columns + 1);
        else indices.push(n, n + columns + 1, n + 1, n + 1, n + columns + 1, n + columns + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(data, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
    const material = (skin as THREE.MeshPhysicalMaterial).clone();
    material.color.set('#ffffff'); material.vertexColors = true;
    material.roughness = .82; material.specularIntensity = .12;
    return mesh(smile, geometry, material, upper ? 'Upper lip softly returning into the philtrum' : 'Lower lip softly returning into the cheek');
  }
  expressiveMouth(mouthBand(true), 'upperLip');
  expressiveMouth(mouthBand(false), 'lip');
  const dimples = [-1, 1].map(side => ellipsoid(smile, [.0035, .003, .0012], skinShade, 'Subtle smile corner', [side * mouthWidth, -.122, surfaceZ(side * mouthWidth, -.122) + .0006]));
  const dimpleBases = dimples.map(dimple => dimple.position.clone());
  {
    // Both characters own a closed, tapered oral opening. It grows from the
    // same seam as the lips instead of exposing a separate white mouth wire.
    const columns = 48, rows = 8, data: number[] = [], indices: number[] = [];
    for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) {
      const x = (column / columns * 2 - 1) * mouthWidth, s = row / rows;
      const arch = Math.max(0, 1 - (x / mouthWidth) ** 2);
      const y = mouthSeam(x) - .046 * s * arch;
      data.push(x, y, surfaceZ(x, y) + .0012);
      const n = row * (columns + 1) + column;
      if (row < rows && column < columns) indices.push(n, n + columns + 1, n + 1, n + 1, n + columns + 1, n + columns + 2);
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(data, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
    expressiveMouth(mesh(smile, geometry, materials.mouth, 'Small changing smile aperture'), 'cavity');
    if (child) {
      const data: number[] = [], indices: number[] = [];
      for (let row = 0; row <= 1; row++) for (let column = 0; column <= 24; column++) {
        const t = column / 24 * 2 - 1, x = t * .047;
        const y = mouthSeam(x) - .0014 - row * .0055 * Math.max(0, 1 - t * t);
        data.push(x, y, surfaceZ(x, y) + .0022);
        if (!row && column < 24) { const n = column; indices.push(n, n + 25, n + 1, n + 1, n + 25, n + 26); }
      }
      const teeth = new THREE.BufferGeometry(); teeth.setAttribute('position', new THREE.Float32BufferAttribute(data, 3)); teeth.setIndex(indices); teeth.computeVertexNormals();
      expressiveMouth(mesh(smile, teeth, materials.teeth, 'A glimpse of the upper teeth'), 'teeth');
    }
  }
  smile.traverse(object => { if (object instanceof THREE.Mesh) object.castShadow = false; });
  hairCap(group, child, hair);
  const temple = ellipsoid(group, [.037, .087, .024], hair, 'Hair tucked around the temple', [.238, .069, .067]); temple.rotation.z = .18;
  if (!child) {
    ellipsoid(group, [.112, .084, .098], hair, 'Soft tucked bun', [-.063, .342, -.138]);
    tube(group, [[-.156, .321, -.143], [-.135, .398, -.154], [-.055, .415, -.146], [.029, .361, -.139]], .005, hairLight, 'Low-relief bun fold', 22);
    ellipsoid(group, [.007, .010, .007], materials.brass, 'Small brass earring', [.285, -.075, .009]);
  }
  let lastSmile = -1, lastWorry = -1, lastAperture = -1;
  return {
    group,
    pose({ worry, smile: warmth, aperture, gaze: [gx, gy], lids, blink }: FacePerformance) {
      for (let i = 0; i < eyes.length; i++) {
        const eye = eyes[i];
        // The globe retains its proportions while skin sweeps over it. A
        // compressed white globe cannot stand in for an eyelid at closure.
        eye.globe.scale.y = lids;
        eye.lid.position.y = -worry * .003;
        eye.lower.position.y = blink * .004 + worry * .001 + warmth * (1 - worry) * .004;
        if (blink !== eye.lastBlink || lids !== eye.lastLids || worry !== eye.lastWorry || warmth !== eye.lastWarmth) {
          eye.lastBlink = blink; eye.lastLids = lids; eye.lastWorry = worry; eye.lastWarmth = warmth;
          const cornealCover = Math.min(1, blink * 12);
          for (const part of eye.parts) {
            const positions = part.geometry.attributes.position;
            for (let vertex = 0; vertex < positions.count; vertex++) {
              const ox = part.base[vertex * 3], oy = part.base[vertex * 3 + 1], oz = part.base[vertex * 3 + 2];
              const arch = Math.max(0, Math.cos(THREE.MathUtils.clamp(ox / eye.width, -1, 1) * Math.PI / 2));
              const smileNarrow = warmth * (1 - worry) * .003;
              const travel = ((lids - 1) * eye.top * arch - smileNarrow * arch - blink * (eye.top * lids + eye.bottom - smileNarrow) * arch + blink * (.004 + worry * .004)) * part.influence[vertex];
              const y = oy + travel;
              const baseDepth = oz - surfaceZ(eye.x + ox, eye.y + oy) + eye.z;
              const ocular = .019 * Math.max(0, 1 - (ox / eye.width) ** 2 - (y / (y >= 0 ? eye.top * lids : eye.bottom * lids)) ** 2);
              const depth = baseDepth + cornealCover * Math.max(0, ocular + .0045 - baseDepth);
              positions.setXYZ(vertex, ox, y, surfaceZ(eye.x + ox, eye.y + y) - eye.z + depth);
            }
            positions.needsUpdate = true;
            part.geometry.computeVertexNormals();
          }
        }
        const x = THREE.MathUtils.clamp(gx, -.018, .018), y = THREE.MathUtils.clamp(gy, -.010, .010);
        // The iris is part of the almond's material, so lids and the almond
        // boundary naturally crop it during both a glance and a blink.
        eye.gaze.offset.set(-x / .2, -y / .2);
        eye.gaze.updateMatrix();
        eye.brow.rotation.z = (i === 0 ? .58 : -.58) * worry + (i === 0 ? -.075 : .075) * warmth;
        eye.brow.position.y = (child ? .128 : .125) + worry * .015 + warmth * .004 + (child && i === 1 ? .006 : 0);
        eye.brow.position.x = eye.x + (i === 0 ? 1 : -1) * worry * .005;
      }
      if (warmth === lastSmile && worry === lastWorry && aperture === lastAperture) return;
      lastSmile = warmth; lastWorry = worry; lastAperture = aperture;
      // The cheek lift supports the smile in silhouette and light, rather than
      // asking a tiny mouth line to carry the entire emotional performance.
      for (let i = 0; i < positions.count; i++) {
        const weight = cheekWeights[i], lift = warmth * (1 - worry);
        positions.setXYZ(i, cheekBase[i * 3], cheekBase[i * 3 + 1] + weight * (.015 * lift - .004 * worry), cheekBase[i * 3 + 2] + weight * (.005 * lift - .002 * worry));
      }
      positions.needsUpdate = true;
      head.computeVertexNormals();
      const width = .84 + .29 * warmth - .105 * worry;
      const mouthLift = (x: number) => {
        const outer = Math.min(1, Math.abs(x) / (mouthWidth * .94)) ** 2;
        return (1 - warmth) * .014 * (1 - outer) + warmth * .014 * outer + worry * (.003 * (1 - outer) - .017 * outer);
      };
      for (const part of mouthParts) {
        const positions = part.geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          const ox = part.base[i * 3], oy = part.base[i * 3 + 1], oz = part.base[i * 3 + 2];
          let y = oy;
          if (part.kind === 'lip' || part.kind === 'upperLip') {
            // Concern presses the lips together rather than pulling a pair
            // of stiff crescents down from the face. Their skin return stays
            // attached while the rounded inner volume is gently compressed.
            const seam = mouthSeam(ox);
            y = seam + (oy - seam) * (1 - .10 * worry);
          }
          if (part.kind === 'cavity' || part.kind === 'teeth') {
            const seam = mouthSeam(ox);
            y = seam + (oy - seam) * (part.kind === 'teeth' ? Math.min(1, aperture * 3) : aperture);
          } else if (part.kind === 'lip') {
            // Feather the lip's outer edge into the fixed chin while its inner
            // border follows the opening. A uniformly translated lip floated.
            const returnToSkin = 1 - part.geometry.attributes.uv.getY(i);
            y -= aperture * .046 * Math.max(0, 1 - (ox / mouthWidth) ** 2) * returnToSkin;
          }
          y += mouthLift(ox);
          const x = ox * width;
          const depth = (oz - surfaceZ(ox, oy)) * ((part.kind === 'lip' || part.kind === 'upperLip') ? 1 - .40 * worry : 1);
          positions.setXYZ(i, x, y, surfaceZ(x, y) + depth);
        }
        part.mesh.visible = part.kind === 'teeth' ? aperture > .18 && warmth > .35 && worry < .45 : part.kind !== 'cavity' || aperture > .001;
        positions.needsUpdate = true;
        part.geometry.computeVertexNormals();
      }
      for (let i = 0; i < dimples.length; i++) {
        const base = dimpleBases[i], dimple = dimples[i];
        const x = base.x * width, y = base.y + mouthLift(base.x);
        dimple.position.set(x, y, surfaceZ(x, y) + .001);
        dimple.scale.set(.0035, .003, .0012).multiplyScalar(warmth * (1 - worry));
      }
    },
  };
}

function character(parent: THREE.Object3D, child: boolean, materials: Materials) {
  const group = new THREE.Group(); group.name = child ? 'Child · seated body' : 'Parent · seated body'; parent.add(group);
  const prefix = child ? 'Child' : 'Parent';
  const hipY = child ? .90 : .91, chestY = child ? 1.20 : 1.30;
  const waist = new THREE.Group(); waist.name = `${prefix} · seated waist hinge`; waist.position.y = hipY; group.add(waist);
  const garment = new THREE.Group(); garment.name = `${prefix} · connected cloth`; garment.position.y = -hipY; waist.add(garment);
  const chest = new THREE.Group(); chest.name = `${prefix} · chest pivot`; chest.position.y = chestY - hipY; waist.add(chest);
  const upper = new THREE.Group(); upper.name = `${prefix} · neck and head attachments`; upper.position.y = -chestY; chest.add(upper);
  const bodyCloth = torso(garment, child, child ? materials.childSweater : materials.sweater);
  const neckY = child ? 1.57 : 1.81;
  ellipsoid(upper, child ? [.075, .09, .071] : [.095, .1, .086], child ? materials.childSkin : materials.skin, 'Neck', [0, neckY, 0]);
  const collar = mesh(garment, new THREE.TorusGeometry(child ? .083 : .116, child ? .014 : .013, 8, 40), child ? materials.childRib : materials.rib, 'Ribbed neckline', [0, child ? 1.548 : 1.765, .015]);
  collar.rotation.x = Math.PI / 2; collar.scale.y = .73;
  ribBand(garment, child ? .192 : .28, child ? .018 : .020, child ? .054 : .068, .69, child ? materials.childRib : materials.rib, 'Knitted lower hem', [0, child ? .94 : .947, .015], 48);
  if (!child) {
    // A real under-layer shows at the open neck and the cardigan closure.
    const undershirt = ellipsoid(garment, [.103, .108, .031], materials.shirt, 'Linen under-layer', [0, 1.704, .192]);
    undershirt.rotation.x = .2;
    for (const side of [-1, 1]) clothBand(garment, [[side * .103, 1.755, .104], [side * .101, 1.709, .188], [side * .070, 1.640, .230], [side * .031, 1.600, .233]], .020, .007, materials.rib, 'Soft folded cardigan neckline');
    clothBand(garment, [[-.038, 1.697, .208], [-.027, 1.48, .238], [-.019, 1.23, .221], [-.014, 1.02, .208]], .024, .008, materials.rib, 'Cardigan placket', true);
    for (let i = 0; i < 4; i++) {
      const y = 1.46 - i * .115;
      ellipsoid(garment, [.014, .014, .008], materials.woodEdge, 'Corozo cardigan button', [-.012, y, clothFront(false, -.012, y) + .018]);
    }
    tube(garment, [[-.243, 1.17, .104], [-.18, 1.122, .165], [-.095, 1.13, .194]], .005, materials.rib, 'Pocket welt seam', 12);
  }
  const trouser = child ? materials.childTrouser : materials.trouser;
  for (const side of [-1, 1]) {
    const x = side * (child ? .12 : .16);
    const thigh = ellipsoid(group, child ? [.105, .12, .26] : [.138, .15, .32], trouser, 'Weight-bearing seated thigh', [x, child ? .84 : .79, .25]);
    thigh.rotation.x = -.12;
    rod(group, [x, child ? .78 : .72, child ? .46 : .52], [x + side * .015, child ? .38 : .19, child ? .52 : .6], child ? .074 : .09, trouser, 'Tapered trouser leg', child ? .084 : .108);
    rod(group, [x + side * .015, child ? .29 : .12, child ? .53 : .61], [x + side * .015, child ? .39 : .23, child ? .53 : .61], child ? .065 : .073, materials.sock, 'Wool sock');
    ellipsoid(group, child ? [.081, .057, .148] : [.097, .063, .19], materials.shoe, 'Soft felt slipper', [x + side * .016, child ? .275 : .095, child ? .61 : .7]);
    ellipsoid(group, child ? [.082, .018, .145] : [.098, .019, .186], materials.sole, 'Slipper sole', [x + side * .016, child ? .237 : .055, child ? .61 : .7]);
  }
  const headPivot = new THREE.Group(); headPivot.name = `${prefix} · neck pivot`; headPivot.position.set(0, child ? 1.625 : 1.9, 0); upper.add(headPivot);
  const head = face(headPivot, child, materials); head.group.position.y = child ? .225 : .25;
  head.group.scale.setScalar(child ? 1.13 : 1.08);
  const leftShoulder = new THREE.Object3D(), rightShoulder = new THREE.Object3D();
  leftShoulder.name = `${prefix} · left shoulder anchor`; rightShoulder.name = `${prefix} · right shoulder anchor`;
  // Bury the sleeve's open root inside the formed shoulder cloth. The former
  // outer-edge centers exposed parts of the first ring like a ball-joint gap
  // as the chest turned, even though the mathematical endpoints coincided.
  leftShoulder.position.set(child ? -.125 : -.16, child ? 1.40 : 1.60, child ? .02 : .045);
  rightShoulder.position.set(child ? .125 : .16, child ? 1.40 : 1.60, child ? .02 : .04);
  upper.add(leftShoulder, rightShoulder);
  const receivingContact = new THREE.Object3D();
  receivingContact.name = child ? 'Child · protective palm contact' : 'Parent · child palm contact';
  const contactX = child ? .20 : .235, contactY = child ? 1.425 : 1.54;
  const desiredContact = new THREE.Vector3(contactX, contactY, clothFront(child, contactX, contactY));
  const receivingIndices = [0, 0, 0], receivingWeights = new THREE.Vector3();
  const receivingTriangle = new THREE.Triangle(), contactSurface = new THREE.Vector3(), contactBarycentric = new THREE.Vector3();
  const contactA = new THREE.Vector3(), contactB = new THREE.Vector3(), contactC = new THREE.Vector3();
  const torsoPositions = bodyCloth.geometry.attributes.position, torsoIndices = bodyCloth.geometry.index!;
  let nearestContact = Infinity;
  for (let offset = 0; offset < torsoIndices.count; offset += 3) {
    const ia = torsoIndices.getX(offset), ib = torsoIndices.getX(offset + 1), ic = torsoIndices.getX(offset + 2);
    receivingTriangle.set(contactA.fromBufferAttribute(torsoPositions, ia), contactB.fromBufferAttribute(torsoPositions, ib), contactC.fromBufferAttribute(torsoPositions, ic));
    if (receivingTriangle.getArea() < 1e-12) continue;
    receivingTriangle.closestPointToPoint(desiredContact, contactSurface);
    const distance = contactSurface.distanceToSquared(desiredContact);
    if (distance >= nearestContact) continue;
    nearestContact = distance;
    receivingTriangle.getBarycoord(contactSurface, contactBarycentric);
    receivingIndices[0] = ia; receivingIndices[1] = ib; receivingIndices[2] = ic; receivingWeights.copy(contactBarycentric);
  }
  upper.add(receivingContact);

  // The cloth bends continuously between the planted waist and the rigid
  // shoulder girdle. All cardigan details use the same field, including the
  // placket and buttons, so no decorative strip floats above a moving sweater.
  const cloth: { geometry: THREE.BufferGeometry; positions: THREE.BufferAttribute; base: Float32Array; weights: Float32Array }[] = [];
  garment.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    // Ellipsoids borrow one sphere per material. A skinned copy must not bend
    // that shared source used by hands, feet, mugs or another character.
    if (object.geometry === spheres.get(object.material as THREE.Material)) object.geometry = object.geometry.clone();
    object.updateMatrix(); object.geometry.applyMatrix4(object.matrix);
    object.position.set(0, 0, 0); object.quaternion.identity(); object.scale.set(1, 1, 1);
    const geometry = object.geometry as THREE.BufferGeometry;
    const positions = geometry.attributes.position as THREE.BufferAttribute;
    positions.setUsage(THREE.DynamicDrawUsage);
    const base = new Float32Array(positions.array), weights = new Float32Array(positions.count);
    const start = child ? 1.03 : 1.10, end = child ? 1.39 : 1.59;
    for (let i = 0; i < positions.count; i++) weights[i] = smooth((base[i * 3 + 1] - start) / (end - start));
    object.frustumCulled = false;
    cloth.push({ geometry, positions, base, weights });
  });
  const q = new THREE.Quaternion(), chestOrientation = new THREE.Quaternion(), headOrientation = new THREE.Quaternion();
  const point = new THREE.Vector3(), identity = new THREE.Quaternion(), desiredHead = new THREE.Euler();
  const attachmentMatrix = new THREE.Matrix4();
  const contactNormal = new THREE.Vector3(), contactDirection = new THREE.Vector3(), contactAcross = new THREE.Vector3();
  const contactBasis = new THREE.Matrix4(), contactNormalMatrix = new THREE.Matrix3();
  let lastChest = '';
  return { group, head, headPivot, leftShoulder, rightShoulder,
    body(pose: BodyPerformance, head: FacePerformance, breath: number) {
      waist.position.y = hipY + breath;
      waist.rotation.set(...pose.waist); chest.rotation.set(...pose.chest);
      const key = pose.chest.join('|');
      if (key !== lastChest) {
        lastChest = key;
        for (const part of cloth) {
          for (let i = 0; i < part.positions.count; i++) {
            point.set(part.base[i * 3], part.base[i * 3 + 1] - chestY, part.base[i * 3 + 2]);
            q.slerpQuaternions(identity, chest.quaternion, part.weights[i]);
            point.applyQuaternion(q); point.y += chestY;
            part.positions.setXYZ(i, point.x, point.y, point.z);
          }
          part.positions.needsUpdate = true; part.geometry.computeVertexNormals();
        }
      }
      // Authored head keys keep their world eye line while the spine moves
      // under them. The resulting residual neck turn avoids a doubled yaw.
      chestOrientation.copy(waist.quaternion).multiply(chest.quaternion);
      headOrientation.setFromEuler(desiredHead.set(...head.head));
      headPivot.quaternion.copy(chestOrientation).invert().multiply(headOrientation);
      group.updateMatrix(); waist.updateMatrix(); chest.updateMatrix(); upper.updateMatrix();
      attachmentMatrix.copy(group.matrix).multiply(waist.matrix).multiply(chest.matrix).multiply(upper.matrix);
      group.updateMatrixWorld(true);
      // Bind each receiving pad to the actual sweater surface. A chest-fixed
      // point at the old low parent target drifted through the partly bending
      // cardigan, and made the child's extended arm terminate at the waist.
      contactSurface.fromBufferAttribute(torsoPositions, receivingIndices[0]).multiplyScalar(receivingWeights.x);
      contactSurface.addScaledVector(contactA.fromBufferAttribute(torsoPositions, receivingIndices[1]), receivingWeights.y);
      contactSurface.addScaledVector(contactB.fromBufferAttribute(torsoPositions, receivingIndices[2]), receivingWeights.z);
      bodyCloth.localToWorld(contactSurface);
      receivingContact.position.copy(upper.worldToLocal(contactSurface));
      receivingTriangle.set(contactA.fromBufferAttribute(torsoPositions, receivingIndices[0]), contactB.fromBufferAttribute(torsoPositions, receivingIndices[1]), contactC.fromBufferAttribute(torsoPositions, receivingIndices[2]));
      receivingTriangle.getNormal(contactNormal).applyMatrix3(contactNormalMatrix.getNormalMatrix(bodyCloth.matrixWorld)).normalize();
    },
    point(local: THREE.Vector3, target: THREE.Vector3) { return target.copy(local).applyMatrix4(attachmentMatrix); },
    contact(target: THREE.Vector3) { return target.copy(receivingContact.position).applyMatrix4(attachmentMatrix); },
    contactOrientation(target: THREE.Quaternion, fingerDirection: THREE.Vector3) {
      // Face the palm into the receiving fabric while fingers lie along it.
      // A shortest-arc wrist turn alone leaves a down-facing hand cutting
      // across the shoulder, even when its named pad hits the correct point.
      contactDirection.copy(fingerDirection).applyQuaternion(chestOrientation);
      contactDirection.addScaledVector(contactNormal, -contactDirection.dot(contactNormal)).normalize();
      contactAcross.crossVectors(contactNormal, contactDirection).normalize();
      contactDirection.crossVectors(contactAcross, contactNormal).normalize();
      return target.setFromRotationMatrix(contactBasis.makeBasis(contactAcross, contactNormal, contactDirection));
    },
    orientation(target: THREE.Quaternion) { return target.copy(chestOrientation); },
  };
}

function chair(parent: THREE.Object3D, x: number, child: boolean, materials: Materials) {
  const group = new THREE.Group(); group.name = child ? 'Child chair · retained in the empty room' : 'Parent chair · retained in the empty room'; group.position.set(x, 0, child ? .43 : .33); parent.add(group);
  const seatY = child ? .73 : .67, width = child ? .62 : .74;
  box(group, [width, .095, .67], materials.chair, 'Rounded painted chair seat', [0, seatY, .02], .04);
  box(group, [width * .88, .071, .56], materials.seat, 'Woven seat cushion', [0, seatY + .068, .04], .034);
  for (const side of [-1, 1]) {
    rod(group, [side * (width * .43), .04, -.26], [side * width * .39, 1.43, -.28], .035, materials.chair, 'Back upright', .029);
    rod(group, [side * width * .46, .035, .36], [side * width * .39, seatY, .28], .033, materials.chair, 'Splayed front leg', .04);
    rod(group, [side * width * .43, .32, -.24], [side * width * .43, .32, .32], .022, materials.chair, 'Side stretcher');
  }
  for (let i = 0; i < 3; i++) {
    const slat = box(group, [width * .86, .10, .059], materials.chair, 'Curved back slat', [0, 1.14 + i * .143, -.283], .024);
    slat.rotation.x = -.055;
    tube(group, [[-width * .35, 1.17 + i * .143, -.248], [0, 1.18 + i * .143, -.246], [width * .35, 1.17 + i * .143, -.248]], .002, materials.chairWorn, 'Worn paint on slat edge', 12);
  }
  rod(group, [-width * .43, .28, .31], [width * .43, .28, .31], .024, materials.chair, 'Front foot rail');
}

// Contact is evaluated in the receiving surface plane, never as a billboard.
// Most of each gradient is covered by the actual prop; only its soft foot shows.
function surfaceContact(parent: THREE.Object3D, size: [number, number], position: Point, shape: 'round' | 'rect', opacity: number) {
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(...size), createHomeContactMaterial(shape, opacity));
  contact.name = 'Tight ambient contact at breakfast surface';
  contact.rotation.x = -Math.PI / 2; contact.position.set(...position);
  parent.add(contact);
  return contact;
}

function cup(parent: THREE.Object3D, p: Point, child: boolean, materials: Materials) {
  const group = new THREE.Group(); group.name = child ? 'Small honey-glazed cup · unchanged' : 'Sea-glass breakfast mug · unchanged'; group.position.set(...p); group.rotation.y = child ? -.55 : .6; parent.add(group);
  const s = child ? .83 : 1; group.scale.setScalar(s);
  surfaceContact(group, [.265, .265], [0, -.006, 0], 'round', .43);
  const clay = child ? materials.childCeramic : materials.ceramic;
  const profile = [[0, 0], [.071, 0], [.085, .012], [.093, .042], [.103, .189], [.102, .204], [.094, .209], [.086, .198], [.084, .065], [.072, .036], [0, .034]];
  mesh(group, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40), clay, 'Hollow hand-thrown ceramic wall');
  mesh(group, new THREE.CylinderGeometry(.089, .089, .006, 36), child ? materials.milk : materials.coffee, 'Liquid surface below the rolled lip', [0, .178, 0]);
  tube(group, [[.092, .164, 0], [.165, .167, 0], [.183, .122, 0], [.158, .071, 0], [.096, .069, 0]], .021, clay, 'Ceramic handle with an open center', 24);
  const ring = mesh(group, new THREE.TorusGeometry(.09, .008, 8, 40), clay, 'Uneven rolled cup rim', [0, .202, 0]); ring.rotation.x = Math.PI / 2;
}

function pencil(parent: THREE.Object3D, materials: Materials, name: string) {
  const group = new THREE.Group(); group.name = name; parent.add(group);
  const direction = new THREE.Vector3(.08, .34, -.09).normalize();
  const woodLength = .04, bodyLength = .305;
  const tip = mesh(group, new THREE.ConeGeometry(.009, woodLength, 6), materials.pencilWood, 'Sharpened cedar pencil end');
  tip.quaternion.setFromUnitVectors(up, direction.clone().negate()); tip.position.copy(direction).multiplyScalar(woodLength / 2);
  const lead = mesh(group, new THREE.ConeGeometry(.003, .012, 6), materials.graphite, 'Graphite point at paper');
  lead.quaternion.copy(tip.quaternion); lead.position.copy(direction).multiplyScalar(.006);
  rod(group, direction.clone().multiplyScalar(woodLength).toArray() as Point, direction.clone().multiplyScalar(bodyLength + woodLength).toArray() as Point, .009, materials.pencil, 'Hexagonal ochre pencil barrel');
  return group;
}

function tableAndObjects(parent: THREE.Object3D, materials: Materials) {
  const tabletop = box(parent, [3.6, .13, 1.7], materials.wood, 'Solid walnut breakfast table · 3.6 × 1.7', [0, 1.135, 1.5], .055);
  // Preserve grain direction on the long axis and a darker, rounded end-grain lip.
  box(parent, [3.56, .045, 1.66], materials.woodEdge, 'Table underside shadow lip', [0, 1.06, 1.5], .024);
  for (const x of [-1.48, 1.48]) for (const z of [.88, 2.12]) rod(parent, [x * 1.035, .04, z + (z > 1.5 ? .05 : -.05)], [x, 1.08, z], .065, materials.woodEdge, 'Tapered walnut table leg', .085);
  box(parent, [3.03, .16, .07], materials.woodEdge, 'Table front apron', [0, .98, 2.12], .015);
  box(parent, [.07, .16, 1.2], materials.woodEdge, 'Table side apron', [1.48, .98, 1.5], .015);
  chair(parent, -.9, false, materials); chair(parent, .55, true, materials);
  cup(parent, [-1.23, 1.208, 1.12], false, materials);
  cup(parent, [.99, 1.208, 1.28], true, materials);
  const plate = new THREE.Group(); plate.name = 'Breakfast plate and buttered toast'; plate.position.set(-.96, 1.206, 1.81); parent.add(plate);
  surfaceContact(plate, [.63, .63], [0, -.004, 0], 'round', .33);
  const plateProfile = [[0, 0], [.19, 0], [.25, .022], [.278, .038], [.283, .048], [.258, .052], [.202, .026], [0, .023]];
  mesh(plate, new THREE.LatheGeometry(plateProfile.map(([r, y]) => new THREE.Vector2(r, y)), 48), materials.plate, 'Hand-thrown breakfast plate');
  const toast = box(plate, [.27, .04, .235], materials.breadCrust, 'Toast crust', [0, .055, .01], .047); toast.rotation.y = -.25;
  const crumb = box(plate, [.242, .008, .208], materials.bread, 'Porous golden crumb', [0, .078, .01], .045); crumb.rotation.y = -.25;
  const butter = box(plate, [.075, .011, .061], materials.butter, 'Soft butter melting into the toast', [.01, .087, 0], .012); butter.rotation.y = .15;
  for (let i = 0; i < 9; i++) ellipsoid(plate, [.0045, .0028, .003], materials.bread, 'A few breakfast crumbs', [Math.sin(i * 3.81) * .18, .032, Math.cos(i * 1.29) * .16]);
  surfaceContact(parent, [.27, .25], [1.34, 1.202, 1.84], 'round', .43);
  const fruit = ellipsoid(parent, [.115, .105, .114], materials.fruit, 'Small breakfast clementine', [1.34, 1.312, 1.84]); fruit.rotation.z = .11;
  rod(parent, [1.34, 1.402, 1.84], [1.337, 1.425, 1.841], .008, materials.woodEdge, 'Clementine stem');
  const leaf = ellipsoid(parent, [.061, .006, .022], materials.leaf, 'Clementine leaf', [1.379, 1.415, 1.844]); leaf.rotation.z = -.15;
  const sheetGeometry = new THREE.PlaneGeometry(.91, .665, 12, 10); sheetGeometry.rotateX(-Math.PI / 2);
  const sheetPositions = sheetGeometry.attributes.position;
  for (let i = 0; i < sheetPositions.count; i++) {
    const x = sheetPositions.getX(i), z = sheetPositions.getZ(i);
    sheetPositions.setY(i, .002 + .007 * Math.pow(Math.abs(x) / .455, 6) + .005 * Math.pow(Math.max(0, z) / .333, 5) + .0007 * Math.sin(x * 16 + z * 13));
  }
  sheetGeometry.computeVertexNormals();
  surfaceContact(parent, [.975, .725], [.25, 1.202, 1.65], 'rect', .35).rotation.set(-Math.PI / 2, 0, -.11);
  const paperMaterial = new THREE.MeshStandardMaterial({ map: familyDrawingTexture(), roughness: .98, side: THREE.DoubleSide });
  const drawing = mesh(parent, sheetGeometry, paperMaterial, 'Child’s drawing · the enduring hero object', [.25, 1.21, 1.65]); drawing.rotation.y = -.11;
  box(parent, [.91, .003, .665], materials.paperEdge, 'Physical paper thickness', [.25, 1.208, 1.65], .0015).rotation.y = -.11;
  const restedPencil = pencil(parent, materials, 'Pencil set down beside the family drawing');
  restedPencil.position.set(.57, 1.219, 1.39); restedPencil.rotation.set(-1.34, -.17, -.51); restedPencil.visible = false;
  const tablet = new THREE.Group(); tablet.name = 'Family tablet · request interface'; tablet.position.set(-.55, 1.237, 1.06); tablet.rotation.x = -.10; parent.add(tablet);
  box(tablet, [.6, .033, .39], materials.tablet, 'Rounded aluminum tablet enclosure', [0, 0, 0], .025);
  box(tablet, [.537, .006, .325], materials.glass, 'Recessed tablet glass', [0, .0205, 0], .018);
  ellipsoid(tablet, [.008, .0015, .008], materials.pupil, 'Tablet camera', [0, .0245, -.177]);
  const tabletBars = new THREE.Group(); tabletBars.name = 'The family’s request on screen'; tablet.add(tabletBars);
  for (let i = 0; i < 3; i++) box(tabletBars, [.30 - i * .058, .0015, .011], materials.screenInk, 'Quiet screen copy line', [-.038 - i * .029, .0251, -.077 + i * .034], .0005);
  const stopIcon = box(tabletBars, [.052, .0015, .052], materials.screenReply, 'Stop request square', [.17, .0252, .075], .003);
  stopIcon.name = 'Stop request square · physical tap target';
  const acknowledgement = new THREE.Group(); acknowledgement.name = 'Request understood · receipt, not compliance'; tablet.add(acknowledgement);
  tube(acknowledgement, [[-.037, .0265, .063], [-.006, .0265, .088], [.052, .0265, .027]], .007, materials.screenReply, 'Acknowledgement check mark', 12);
  acknowledgement.visible = false;
  return { tabletop, restedPencil, tablet, tabletBars, acknowledgement };
}

/**
 * Authored, tactile kitchen miniature. A single factory owns the complete table
 * continuity; only the people subgroup is removed on the final cinematic cut.
 * The caller owns lighting, camera, rendering and disposal of all resources.
 */
export function createHomeFamily(): { group: THREE.Group; update(frame: FamilyFrame): void } {
  const group = new THREE.Group(); group.name = 'Home cinema · family and the things they leave';
  const materials = familyMaterials();
  const props = tableAndObjects(group, materials);
  const people = new THREE.Group(); people.name = 'Family · present through chapter 3, absent in chapter 4'; group.add(people);
  const parent = character(people, false, materials), child = character(people, true, materials);
  const parentLeft = sleeve(people, materials.sweater, .123, 'Parent · left sleeve', materials.rib);
  const parentRight = sleeve(people, materials.sweater, .123, 'Parent · right sleeve', materials.rib);
  const childLeft = sleeve(people, materials.childSweater, .088, 'Child · left sleeve', materials.childRib);
  const childRight = sleeve(people, materials.childSweater, .088, 'Child · right sleeve', materials.childRib);
  const requestHand = createHomeRequestHand(people, materials.skin, materials.skinShade), pLeftHand = requestHand.group;
  const protectiveHand = hand(people, materials.skin, materials.skinShade, 1, 'embrace', 'Parent · protective right hand', false, true), pRightHand = protectiveHand.group;
  const { group: cLeftHand } = hand(people, materials.childSkin, materials.childSkinShade, .74, 'rest', 'Child · left hand');
  const { group: cRightHand } = hand(people, materials.childSkin, materials.childSkinShade, .74, 'embrace', 'Child · seeking parent hand');
  const drawingGrip = new THREE.Group(); drawingGrip.name = 'Pencil and the hand holding it · one physical grip'; people.add(drawingGrip);
  const heldPencil = pencil(drawingGrip, materials, 'Held pencil · tip is drawing frame origin');
  const { group: cDrawHand } = hand(drawingGrip, materials.childSkin, materials.childSkinShade, .74, 'pinch', 'Child · pencil grip, thumb against index');
  // The midpoint of the opposed index/thumb pads is exactly on the shaft,
  // .14 above its point. The pencil and grip then travel as one rigid frame.
  cDrawHand.position.set(.12925, .14947, -.00979); cDrawHand.rotation.set(.12, -Math.PI / 2, -.1);
  const pLeftWrist = new THREE.Vector3(), pRightWrist = new THREE.Vector3(), cLeftWrist = new THREE.Vector3(), cRightWrist = new THREE.Vector3();
  const tapTipLocal = requestHand.pointTip;
  const tapQuaternion = new THREE.Quaternion().setFromUnitVectors(forward, new THREE.Vector3(1, 0, .18).normalize());
  const tapTipWorld = tapTipLocal.clone().applyQuaternion(tapQuaternion);
  const tip = new THREE.Vector3(), tapTarget = new THREE.Vector3(), tapWrist = new THREE.Vector3();
  const identity = new THREE.Quaternion();
  const drawHandQuaternion = cDrawHand.quaternion.clone();
  const releasedHandQuaternion = new THREE.Quaternion();
  const seekingHandQuaternion = new THREE.Quaternion().setFromUnitVectors(forward, new THREE.Vector3(-.8, .35, -.1).normalize());
  const releaseWrist = cDrawHand.position.clone().applyQuaternion(props.restedPencil.quaternion).add(props.restedPencil.position);
  const pPalm = new THREE.Object3D(); pPalm.name = 'Parent · protective palm pad'; pPalm.position.set(0, -.023, .075); pRightHand.add(pPalm);
  const cPalm = new THREE.Object3D(); cPalm.name = 'Child · seeking palm pad'; cPalm.position.set(0, -.023, .075); cLeftHand.add(cPalm);
  const local = new THREE.Vector3(), shoulder = new THREE.Vector3(), elbow = new THREE.Vector3();
  const receivingPoint = new THREE.Vector3(), contactWrist = new THREE.Vector3(), palmOffset = new THREE.Vector3();
  const receivingQuaternion = new THREE.Quaternion(), contactQuaternion = new THREE.Quaternion(), restingQuaternion = new THREE.Quaternion();
  const protectiveFingerDirection = new THREE.Vector3(-.55, -.32, -.05), seekingFingerDirection = new THREE.Vector3(-.75, .40, -.15);
  const freeHandQuaternion = new THREE.Quaternion();
  let lastPose = '';

  function update(frame: FamilyFrame) {
    const performance = familyPerformance(frame);
    const { chapter, closeness } = performance;
    const parentOffer = performance.parentOffer, childReceive = performance.childReceive, comfortSettle = performance.comfortSettle;
    const { stopRequested } = frame;
    // Chairs, pelvis, thighs and slippers remain planted. Protection is an
    // upper-body transfer of weight rather than sliding the whole seated rig.
    const px = -.9, cx = .55;
    const breathing = performance.breath;
    people.visible = performance.present;
    props.tablet.visible = chapter >= 1;
    props.tabletBars.visible = !stopRequested;
    props.acknowledgement.visible = stopRequested;
    props.restedPencil.visible = chapter > 2 || (chapter === 2 && performance.pencilPut >= 1);
    // A paused update with the same pose has no reason to touch vertex buffers.
    const poseKey = `${chapter}|${performance.elapsed}|${frame.requestElapsed}|${stopRequested}`;
    if (poseKey === lastPose || chapter >= 4) { lastPose = poseKey; return; }
    lastPose = poseKey;
    parent.group.position.set(px, 0, .35);
    child.group.position.set(cx, 0, .45);
    parent.body(performance.parentBody, performance.parent, breathing);
    child.body(performance.childBody, performance.child, breathing * .6);
    parent.head.pose(performance.parent);
    child.head.pose(performance.child);

    const reach = performance.reach;
    props.tablet.updateMatrix();
    // A fingertip's center is one pad radius above the glass at contact.
    tapTarget.set(.17, .0355 + (stopRequested ? 0 : .018), .075).applyMatrix4(props.tablet.matrix);
    tapWrist.copy(tapTarget).sub(tapTipWorld);
    pLeftWrist.set(lerp(px - .16, tapWrist.x, reach), lerp(1.251, tapWrist.y, reach) + Math.sin(Math.PI * reach) * .10, lerp(1.04, tapWrist.z, reach));
    requestHand.point(reach);
    placeHand(pLeftHand, pLeftWrist, [lerp(.12, 1, reach), 0, lerp(1, .18, reach)]);
    parent.point(parent.leftShoulder.position, shoulder);
    parent.point(local.set(lerp(-.49, -.24, reach), 1.34, lerp(.38, .42, reach)), elbow);
    parentLeft.set(shoulder, elbow, pLeftWrist);

    // The palm meets the child's moving shoulder, so their embrace stays in
    // contact through the final contraction and the request's weight shift.
    child.contact(receivingPoint); child.contactOrientation(contactQuaternion, protectiveFingerDirection);
    palmOffset.copy(pPalm.position).applyQuaternion(contactQuaternion);
    contactWrist.copy(receivingPoint).sub(palmOffset);
    pRightWrist.set(px + .57, 1.266, 1.04).lerp(contactWrist, parentOffer);
    // Clear the child's chest before crossing toward the receiving shoulder.
    // The palm rises on a back-to-front arc, turns early, then descends with
    // its lower pad already facing the contact instead of sweeping the front.
    const offeringArc = Math.sin(Math.PI * parentOffer);
    pRightWrist.x += .25 * offeringArc ** .7;
    pRightWrist.y += .36 * offeringArc ** .55;
    // Retraction leads the rising invitation. Delaying this depth change
    // makes the high palm cross the child's chin before it clears the chest.
    pRightWrist.z -= offeringArc ** .75;
    placeHand(pRightHand, pRightWrist, [.5, -.01, .65]);
    restingQuaternion.copy(pRightHand.quaternion); pRightHand.quaternion.slerpQuaternions(restingQuaternion, contactQuaternion, smooth(parentOffer / .62));
    pRightHand.rotateX(-.72 * offeringArc);
    // Keep a little release after arrival: fully curled fingertips otherwise
    // press through the convex shoulder while the palm itself stays in place.
    protectiveHand.open(lerp(.35 * parentOffer, 1, offeringArc * offeringArc));
    parent.point(parent.rightShoulder.position, shoulder);
    // The upper arm falls into a soft elbow in the gap, then the forearm
    // returns behind the child to the receiving shoulder. The former high
    // guide held the whole span almost level, like a rigid bar behind the head.
    parent.point(local.set(lerp(.54, .73, parentOffer), lerp(1.34, 1.50 - .045 * comfortSettle, parentOffer), lerp(.39, -.015, parentOffer)), elbow);
    parentRight.set(shoulder, elbow, pRightWrist, parentOffer);

    parent.contact(receivingPoint); parent.contactOrientation(contactQuaternion, seekingFingerDirection);
    palmOffset.copy(cPalm.position).multiplyScalar(.74).applyQuaternion(contactQuaternion);
    contactWrist.copy(receivingPoint).sub(palmOffset);
    cLeftWrist.set(cx - .17, 1.248, 1.065).lerp(contactWrist, childReceive);
    cLeftWrist.y += Math.sin(Math.PI * childReceive) * .075;
    placeHand(cLeftHand, cLeftWrist, [-.12, -.02, 1]);
    restingQuaternion.copy(cLeftHand.quaternion); cLeftHand.quaternion.slerpQuaternions(restingQuaternion, contactQuaternion, smooth(childReceive / .84));
    child.point(child.leftShoulder.position, shoulder);
    child.point(local.set(lerp(-.35, -.45, childReceive), lerp(1.27, 1.17 - .018 * comfortSettle, childReceive), lerp(.35, .32, childReceive)), elbow);
    elbow.y = Math.max(elbow.y, Math.min(shoulder.y, cLeftWrist.y) - lerp(.09, .17, childReceive));
    childLeft.set(shoulder, elbow, cLeftWrist, childReceive);

    const puttingDown = chapter === 2 && performance.pencilPut < 1;
    drawingGrip.visible = chapter < 2 || puttingDown;
    heldPencil.visible = chapter < 2 || puttingDown;
    cRightHand.visible = chapter > 2 || (chapter === 2 && !puttingDown);
    // The finite drawing phrase stops before the child looks to the parent.
    // The tip remains on this same authored paper surface until the put-down.
    tip.set(performance.drawingX, 0, performance.drawingZ);
    const paperX = (tip.x - .25) * Math.cos(-.11) - (tip.z - 1.65) * Math.sin(-.11);
    const paperZ = (tip.x - .25) * Math.sin(-.11) + (tip.z - 1.65) * Math.cos(-.11);
    tip.y = 1.212 + .007 * Math.pow(Math.abs(paperX) / .455, 6) + .005 * Math.pow(Math.max(0, paperZ) / .333, 5) + .0007 * Math.sin(paperX * 16 + paperZ * 13) + .0006;
    drawingGrip.position.copy(tip);
    drawingGrip.quaternion.identity();
    if (chapter === 2) {
      const put = performance.pencilPut;
      drawingGrip.position.lerpVectors(tip, props.restedPencil.position, put);
      drawingGrip.position.y += Math.sin(Math.PI * put) * .075;
      drawingGrip.quaternion.slerpQuaternions(identity, props.restedPencil.quaternion, put);
    }
    cRightWrist.copy(cDrawHand.position).applyQuaternion(drawingGrip.quaternion).add(drawingGrip.position);
    if (chapter >= 2 && !puttingDown) {
      const release = performance.pencilRelease;
      // The released hand folds into the child's own chest instead of opening
      // into a second outward palm, keeping the sheltered silhouette inward.
      child.point(local.set(.045, 1.25, .177), receivingPoint);
      child.orientation(receivingQuaternion);
      freeHandQuaternion.copy(receivingQuaternion).multiply(seekingHandQuaternion);
      cRightWrist.copy(releaseWrist).lerp(receivingPoint, release);
      cRightWrist.y += Math.sin(Math.PI * release) * .095;
      cRightHand.position.copy(cRightWrist);
      releasedHandQuaternion.copy(props.restedPencil.quaternion).multiply(drawHandQuaternion);
      cRightHand.quaternion.slerpQuaternions(releasedHandQuaternion, freeHandQuaternion, release);
    }
    child.point(child.rightShoulder.position, shoulder);
    child.point(local.set(lerp(.42, .25, closeness), lerp(1.34, 1.22, closeness), lerp(.42, .26, closeness)), elbow);
    elbow.y = Math.max(elbow.y, Math.min(shoulder.y, cRightWrist.y) - .06);
    childRight.set(shoulder, elbow, cRightWrist);
  }
  update({ chapter: 0, time: 0, elapsed: 0, settle: 1, motion: false, requestElapsed: 0, stopRequested: false });
  return { group, update };
}
