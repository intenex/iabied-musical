import * as THREE from 'three';

type HairlineKey = readonly [angle: number, edge: number];
type FlowPoint = readonly [height: number, angle: number];
type Lock = { path: readonly FlowPoint[]; width: number; height: number; pigment: number };

const smooth = (value: number) => { const t = THREE.MathUtils.clamp(value, 0, 1); return t * t * (3 - 2 * t); };
const mix = THREE.MathUtils.lerp;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

// Each edge is drawn as a small number of rounded changes in direction. The
// parent has a high side part and a broad sweep; the child's fringe falls in
// one rounded, off-center lock. Neither repeats a radial zigzag on the forehead.
const parentHairline: readonly HairlineKey[] = [
  [-Math.PI, 2.05], [-2.5, 2.04], [-1.9, 1.93], [-1.42, 1.74], [-1.04, 1.43],
  [-.68, 1.23], [-.30, 1.12], [.10, 1.015], [.40, .98], [.61, 1.10],
  [.93, 1.39], [1.33, 1.76], [1.90, 1.99], [2.55, 2.08], [Math.PI, 2.05],
];
const childHairline: readonly HairlineKey[] = [
  [-Math.PI, 2.01], [-2.50, 2.04], [-1.93, 1.95], [-1.46, 1.76], [-1.04, 1.45],
  [-.68, 1.20], [-.43, 1.235], [-.08, 1.25], [.18, 1.16], [.49, 1.045],
  [.78, 1.28], [1.12, 1.57], [1.50, 1.83], [2.10, 2.01], [Math.PI, 2.01],
];

// The part is an intentional route across the crown. Broad adjoining locks
// share its direction, rather than turning every meridian into a shiny rib.
const parentLocks: readonly Lock[] = [
  { path: [[.10, .20], [.34, -.06], [.65, -.50], [.97, -1.18]], width: .15, height: .012, pigment: .11 },
  { path: [[.12, .48], [.39, .11], [.69, -.19], [.99, -.69]], width: .14, height: .013, pigment: .13 },
  { path: [[.15, .75], [.42, .41], [.73, .17], [.99, -.16]], width: .12, height: .010, pigment: .08 },
  { path: [[.17, 1.12], [.44, 1.02], [.75, .89], [.99, .72]], width: .15, height: .011, pigment: .09 },
  { path: [[.25, 1.75], [.51, 1.65], [.76, 1.53], [.99, 1.40]], width: .18, height: .008, pigment: .04 },
  { path: [[.25, -2.20], [.51, -2.09], [.76, -1.97], [.99, -1.83]], width: .20, height: .007, pigment: .04 },
];
const childLocks: readonly Lock[] = [
  { path: [[.12, .05], [.34, -.22], [.67, -.63], [.98, -1.13]], width: .17, height: .012, pigment: .10 },
  { path: [[.10, .40], [.37, .10], [.70, -.14], [.99, -.40]], width: .16, height: .014, pigment: .14 },
  { path: [[.15, .78], [.42, .52], [.73, .29], [.99, .11]], width: .12, height: .010, pigment: .08 },
  { path: [[.16, 1.30], [.44, 1.20], [.76, 1.08], [.99, .91]], width: .17, height: .008, pigment: .05 },
  { path: [[.23, 1.98], [.50, 1.95], [.78, 1.81], [.99, 1.68]], width: .21, height: .007, pigment: .04 },
  { path: [[.21, -2.11], [.46, -2.03], [.74, -1.94], [.99, -1.80]], width: .23, height: .007, pigment: .04 },
];

function hairline(child: boolean, angle: number) {
  const keys = child ? childHairline : parentHairline;
  for (let i = 1; i < keys.length; i++) if (angle <= keys[i][0]) {
    const [a, y] = keys[i - 1], [b, z] = keys[i];
    return mix(y, z, smooth((angle - a) / (b - a)));
  }
  return keys[keys.length - 1][1];
}

function flowAt(lock: Lock, height: number) {
  const path = lock.path;
  for (let i = 1; i < path.length; i++) if (height <= path[i][0]) {
    const [a, x] = path[i - 1], [b, y] = path[i];
    return mix(x, y, smooth((height - a) / (b - a)));
  }
  return path[path.length - 1][1];
}

/** One retained crown, with broad sculpted locks and a soft scalp return. */
export function familyHairSculpt(child: boolean) {
  const columns = 112, rows = 56;
  const positions: number[] = [], uv: number[] = [], colors: number[] = [], indices: number[] = [];
  const root = new THREE.Color(child ? '#2d1d15' : '#251912');
  const warm = new THREE.Color(child ? '#906244' : '#805b43');
  const shade = new THREE.Color();
  const locks = child ? childLocks : parentLocks;
  for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) {
    const phi = column === columns ? 0 : column / columns * Math.PI * 2;
    const angle = wrap(phi), height = row / rows, theta = height * hairline(child, angle);
    const crown = Math.exp(-((theta / .43) ** 2));
    // A lower asymmetric crown replaces the old tall, pointed central tuft.
    // Its large plane remains legible at the homepage's native head size.
    const sweep = Math.exp(-(((angle + (child ? .43 : .64)) / .75) ** 2) - (((theta - .63) / .54) ** 2)) * smooth(theta / .20);
    let relief = 0, pigment = .16;
    for (const [lockIndex, lock] of locks.entries()) {
      const across = wrap(angle - flowAt(lock, height)) * Math.max(.35, Math.sin(theta));
      const envelope = smooth(height / .20) * (1 - smooth((height - .84) / .16));
      const ridge = Math.exp(-((across / lock.width) ** 2));
      const valley = Math.exp(-((across / (lock.width * .32)) ** 2));
      relief += (ridge - valley * .28) * lock.height * envelope;
      // The first three sweep ribbons carry the light; later side locks stay
      // subordinate instead of brightening the complete crown into one cap.
      pigment += ridge * lock.pigment * envelope * (lockIndex < 3 ? 3.4 : 1.0);
    }
    const partAngle = child ? .56 - height * .12 : .84 - height * .44;
    const part = Math.exp(-((wrap(angle - partAngle) * Math.max(.4, Math.sin(theta)) / .038) ** 2)) * smooth(height / .28) * (1 - smooth((height - .85) / .14));
    relief -= part * .0045;
    // Relief is measured in scene units, not as radial percentage. The broad
    // silhouette retains the prior crown envelope. The child's broad front
    // lock has its own small frontal allowance; real partner surfaces require
    // the separate triangle-crossing checks through the moving poses.
    const radial = 1 + relief / .29;
    let x = Math.sin(phi) * Math.sin(theta) * (.280 + .016 * sweep) * radial - .023 * crown;
    let y = Math.cos(theta) * ((child ? .314 : .327) + .018 * sweep) * (1 + relief / .40) + .018 + .019 * crown;
    let z = Math.cos(phi) * Math.sin(theta) * (.245 + .009 * sweep) * radial - .013;
    // Feather the silhouette into the real scalp for the final tenth. This
    // also gives the fringe a rounded root, without separate applied tubes.
    const edge = smooth((height - .88) / .12);
    const scalp = Math.sqrt((x / (child ? .272 : .276)) ** 2 + (y / (y < 0 ? (child ? .2725 : .2867) : (child ? .293 : .315))) ** 2 + (z / (child ? .234 : .238)) ** 2);
    const returned = mix(1, 1.009 / scalp, edge);
    x *= returned * (child ? .994 : 1); y *= returned; z *= returned;
    // The child's single broad forelock settles just above the real forehead.
    // The former uniform inset buried this lobe under the skin, leaving a
    // nearly straight cap edge in the delivered desktop and phone views.
    const forelock = child ? Math.exp(-(((angle + .08) / .52) ** 2)) * smooth((height - .70) / .18) : 0;
    z *= child ? .96 + .04 * forelock : .985;
    z += .025 * forelock * smooth((height - .78) / .16);
    positions.push(x, y, z);
    uv.push(column / columns, height);
    shade.copy(root).lerp(warm, THREE.MathUtils.clamp(pigment - part * .20 + sweep * .030, .08, .77));
    colors.push(shade.r, shade.g, shade.b);
    const index = row * (columns + 1) + column;
    if (row < rows && column < columns) indices.push(index, index + columns + 1, index + 1, index + 1, index + columns + 1, index + columns + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  // The UV seam is duplicated storage for one physical surface. Share its
  // normals so the front-facing seam cannot read as an applied panel edge.
  const normals = geometry.attributes.normal, normal = new THREE.Vector3(), end = new THREE.Vector3();
  for (let row = 0; row <= rows; row++) {
    const first = row * (columns + 1), last = first + columns;
    normal.fromBufferAttribute(normals, first).add(end.fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, normal.x, normal.y, normal.z); normals.setXYZ(last, normal.x, normal.y, normal.z);
  }
  for (let column = 0; column <= columns; column++) normals.setXYZ(column, 0, 1, 0);
  return geometry;
}

/** A low, flattened twist overlaps the crown instead of sitting on it as a bead. */
export function familyBunSculpt() {
  const geometry = new THREE.SphereGeometry(1, 48, 28), positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index), y = positions.getY(index), z = positions.getZ(index);
    const angle = Math.atan2(z, x), turn = angle + y * .78;
    // Four broad tucked folds are part of the bun itself. Their centers are
    // deliberately uneven, so the outer contour is a gathered cloth-like knot.
    let fold = 0;
    for (const [center, depth, width] of [[-.38, .060, .16], [1.14, .042, .19], [2.49, .048, .18], [-2.18, .035, .20]]) fold += depth * Math.exp(-((wrap(turn - center) / width) ** 2));
    const radius = 1 - fold * (1 - y * y);
    positions.setXYZ(index, -.074 + x * .116 * radius + y * .013, .338 + y * .070 + x * .011, -.153 + z * .087 * radius - y * .010);
  }
  geometry.computeVertexNormals();
  return geometry;
}
