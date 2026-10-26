import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { familyDrawingTexture, familyMaterials } from './family-materials.ts';

type FamilyFrame = { chapter: number; time: number; settle: number; stopRequested: boolean };
type Materials = ReturnType<typeof familyMaterials>;
type Point = [number, number, number];
const V = (p: Point) => new THREE.Vector3(...p);
const lerp = THREE.MathUtils.lerp;
const smooth = (v: number) => { const t = THREE.MathUtils.clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const up = new THREE.Vector3(0, 1, 0);
const forward = new THREE.Vector3(0, 0, 1);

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

function rod(parent: THREE.Object3D, from: Point, to: Point, radius: number, material: THREE.Material, name: string, radiusEnd = radius) {
  const a = V(from), b = V(to), direction = b.clone().sub(a);
  const result = mesh(parent, new THREE.CylinderGeometry(radiusEnd, radius, direction.length(), 12, 1), material, name);
  result.position.copy(a.add(b).multiplyScalar(.5));
  result.quaternion.setFromUnitVectors(up, direction.normalize());
  return result;
}

/** Broad, shaped cloth volumes, with a flattened back and an asymmetric hem. */
function torso(parent: THREE.Object3D, child: boolean, material: THREE.Material) {
  const profile = child
    ? [[0, .86], [.15, .87], [.205, .94], [.218, 1.12], [.212, 1.32], [.23, 1.44], [.188, 1.52], [.085, 1.56], [0, 1.56]]
    : [[0, .82], [.265, .84], [.305, .98], [.29, 1.19], [.31, 1.47], [.325, 1.63], [.27, 1.72], [.115, 1.78], [0, 1.78]];
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 36);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    positions.setXYZ(i, x * (1 + .018 * Math.sin(y * 14 + z * 5)), y + .01 * Math.sin(x * 9) * Math.max(0, 1.1 - y), z * .66 + .025 * Math.sin((y - .9) * 3));
  }
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material, child ? 'Child · knitted sea-glass sweater' : 'Parent · shaped ochre cardigan');
}

/** A curved sleeve keeps fixed topology; only its existing vertex buffer moves. */
function sleeve(parent: THREE.Object3D, material: THREE.Material, radius: number, name: string) {
  const rings = 19, sides = 12;
  const geometry = new THREE.BufferGeometry();
  const data = new Float32Array((rings + 1) * (sides + 1) * 3);
  const uv = new Float32Array((rings + 1) * (sides + 1) * 2);
  const indices: number[] = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) {
    const n = i * (sides + 1) + j;
    uv[n * 2] = j / sides; uv[n * 2 + 1] = i / rings;
    if (i < rings && j < sides) indices.push(n, n + 1, n + sides + 1, n + 1, n + sides + 2, n + sides + 1);
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(data, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  const result = mesh(parent, geometry, material, name);
  // These very small, moving meshes deliberately skip stale bounding spheres.
  result.frustumCulled = false;
  const cuff = ellipsoid(parent, [radius * .73, radius * .73, radius * .32], material, `${name} · rolled cuff`, [0, 0, 0]);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const center = new THREE.Vector3(), tangent = new THREE.Vector3(), n = new THREE.Vector3(), binormal = new THREE.Vector3();
  return {
    set(shoulder: Point, elbow: Point, wrist: THREE.Vector3) {
      a.set(...shoulder); b.set(...elbow); c.copy(wrist);
      for (let i = 0; i <= rings; i++) {
        const t = i / rings, q = 1 - t;
        center.copy(a).multiplyScalar(q * q).addScaledVector(b, 2 * q * t).addScaledVector(c, t * t);
        tangent.copy(b).sub(a).multiplyScalar(q).addScaledVector(c.clone().sub(b), t).normalize();
        n.crossVectors(tangent, Math.abs(tangent.y) > .93 ? forward : up).normalize();
        binormal.crossVectors(tangent, n).normalize();
        const taper = lerp(1.06, .60, smooth(t));
        const wrinkle = 1 + .022 * Math.sin(t * 42) * Math.pow(Math.sin(Math.PI * t), 2);
        for (let j = 0; j <= sides; j++) {
          const angle = j / sides * Math.PI * 2, r = radius * taper * wrinkle;
          const index = (i * (sides + 1) + j) * 3;
          data[index] = center.x + n.x * Math.cos(angle) * r + binormal.x * Math.sin(angle) * r * .92;
          data[index + 1] = center.y + n.y * Math.cos(angle) * r + binormal.y * Math.sin(angle) * r * .92;
          data[index + 2] = center.z + n.z * Math.cos(angle) * r + binormal.z * Math.sin(angle) * r * .92;
        }
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.computeVertexNormals();
      cuff.position.copy(c);
      cuff.quaternion.setFromUnitVectors(forward, tangent);
    },
  };
}

function hand(parent: THREE.Object3D, material: THREE.Material, shade: THREE.Material, size: number, pose: 'rest' | 'pinch' | 'point' | 'embrace', name: string) {
  const group = new THREE.Group(); group.name = name; group.scale.setScalar(size); parent.add(group);
  ellipsoid(group, [.046, .025, .067], material, 'Sculpted palm', [0, 0, .055]);
  ellipsoid(group, [.032, .023, .038], material, 'Wrist into palm', [0, 0, .008]);
  const lengths = [.087, .1, .093, .073];
  for (let i = 0; i < 4; i++) {
    const x = -.032 + i * .022;
    const length = lengths[i];
    const extended = pose === 'point' && i === 0;
    const curled = pose === 'pinch' ? .048 : pose === 'embrace' ? .028 : .016;
    const z = .094 - Math.abs(i - 1.4) * .004;
    const endZ = z + (extended ? .123 : length * (pose === 'pinch' ? .46 : .82));
    const endY = extended ? -.006 : -curled;
    tube(group, [[x, .001, z], [x + (i - 1.5) * .002, .006, z + length * .38], [x, -.004 - curled * .3, z + length * .75], [x - .002, endY, endZ]], i === 3 ? .008 : .0093, material, ['Index finger', 'Middle finger', 'Ring finger', 'Little finger'][i], 9);
    ellipsoid(group, [.0084, .0045, .011], shade, 'Tiny matte fingernail', [x, endY + .005, endZ - .003]);
  }
  const thumbEnd: Point = pose === 'pinch' ? [-.022, -.013, .137] : pose === 'embrace' ? [-.055, -.018, .1] : [-.065, -.006, .1];
  tube(group, [[-.031, -.001, .027], [-.06, -.003, .058], [-.065, -.009, .083], thumbEnd], .012, material, 'Thumb · separate opposing digit', 9);
  return group;
}

function placeHand(group: THREE.Group, wrist: THREE.Vector3, direction: Point, roll = 0) {
  group.position.copy(wrist);
  group.quaternion.setFromUnitVectors(forward, V(direction).normalize());
  if (roll) group.rotateZ(roll);
}

function hairCap(parent: THREE.Object3D, child: boolean, material: THREE.Material) {
  const columns = 40, rows = 22;
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
    const phi = i / columns * Math.PI * 2;
    const max = (child ? 1.55 : 1.63) - .38 * Math.cos(phi) + .1 * Math.sin(phi);
    const theta = j / rows * max;
    const ridge = 1 + .007 * Math.sin(phi * 18 + theta * 8) * Math.sin(theta);
    const scale = child ? .92 : 1;
    positions.push(Math.sin(phi) * Math.sin(theta) * .253 * scale * ridge, Math.cos(theta) * .327 * scale + .015, Math.cos(phi) * Math.sin(theta) * .242 * scale * ridge - .007);
    uv.push(i / columns, j / rows);
    const n = j * (columns + 1) + i;
    if (j < rows && i < columns) indices.push(n, n + columns + 1, n + 1, n + 1, n + columns + 1, n + columns + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(indices); geometry.computeVertexNormals();
  mesh(parent, geometry, material, child ? 'Child · sculpted cropped hair' : 'Parent · swept sculpted hair');
}

function face(parent: THREE.Object3D, child: boolean, materials: Materials) {
  const group = new THREE.Group(); group.name = child ? 'Child · face and eye line' : 'Parent · face and eye line'; parent.add(group);
  const skin = child ? materials.childSkin : materials.skin;
  const skinShade = child ? materials.childSkinShade : materials.skinShade;
  const hair = child ? materials.childHair : materials.parentHair;
  const hairLight = child ? materials.childHairLight : materials.parentHairLight;
  const lip = child ? materials.childLips : materials.lips;
  const head = new THREE.SphereGeometry(1, 64, 48);
  const positions = head.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const jaw = y < -.12 ? 1 - Math.pow((-y - .12) / .88, .75) * (child ? .2 : .29) : 1;
    const cheek = Math.exp(-Math.pow((y + .2) * 3.5, 2)) * Math.max(0, z) * .011;
    const xx = x * .242 * jaw + Math.sign(x) * cheek;
    const yy = y * (child ? .282 : .313);
    const gaussian = (cx: number, cy: number, rx: number, ry: number) => Math.exp(-Math.pow((xx - cx) / rx, 2) - Math.pow((yy - cy) / ry, 2));
    const noseBridge = .020 * gaussian(0, -.008, .022, .075);
    const noseTip = .043 * gaussian(0, -.067, .037, .031);
    const noseWings = .010 * (gaussian(-.029, -.08, .019, .019) + gaussian(.029, -.08, .019, .019));
    const cheeks = .012 * (gaussian(-.113, -.078, .059, .067) + gaussian(.113, -.078, .059, .067));
    const chin = .018 * gaussian(0, -.211, .078, .052);
    const brows = .004 * (gaussian(-.09, .085, .061, .029) + gaussian(.09, .085, .061, .029));
    const frontMask = Math.pow(Math.max(0, z), 2);
    positions.setXYZ(i, xx, yy, z * .216 + (noseBridge + noseTip + noseWings + cheeks + chin + brows) * frontMask + (y < -.6 ? .008 : 0));
  }
  head.computeVertexNormals(); mesh(group, head, skin, 'Continuous cheek, jaw and chin sculpture');
  for (const side of [-1, 1]) {
    ellipsoid(group, [.045, .071, .033], skin, 'Ear with helix', [side * .231, -.025, -.008]);
    ellipsoid(group, [.022, .043, .017], skinShade, 'Ear inner concha', [side * .25, -.024, .014]);
    ellipsoid(group, [.011, .021, .018], skin, 'Ear tragus', [side * .235, -.037, .028]);
  }
  // Bridge, nose tip, alae, cheek pads and chin are sculpted in the continuous
  // head surface above. Only the tiny nostril hollows are separate insets.
  for (const side of [-1, 1]) {
    ellipsoid(group, [.0065, .0035, .004], skinShade, 'Nostril inset', [side * .023, -.087, .239]);
  }
  const eyes: { globe: THREE.Group; gaze: THREE.Group; lid: THREE.Group; brow: THREE.Group }[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(side * .091, .027, .196); group.add(eye);
    // The whites sit within the face, framed by a complete socket and upper lid.
    ellipsoid(eye, [.052, child ? .037 : .032, .028], skinShade, 'Eye socket shadow', [0, 0, -.006]);
    const globe = new THREE.Group(); eye.add(globe);
    ellipsoid(globe, [.046, child ? .031 : .027, .027], materials.eye, 'Warm eye white', [0, 0, 0]);
    const gaze = new THREE.Group(); gaze.position.z = .025; globe.add(gaze);
    ellipsoid(gaze, [.017, .019, .005], materials.iris, 'Iris', [0, 0, 0]);
    ellipsoid(gaze, [.008, .012, .0035], materials.pupil, 'Pupil', [0, 0, .0035]);
    ellipsoid(gaze, [.0032, .0032, .0017], materials.highlight, 'Small eye catchlight', [-.0045, .007, .006]);
    tube(eye, [[-.046, -.003, .007], [-.025, -.024, .019], [0, -.028, .024], [.026, -.022, .02], [.046, -.002, .007]], .0055, skin, 'Lower eyelid', 14);
    const lid = new THREE.Group(); eye.add(lid);
    tube(lid, [[-.047, 0, .008], [-.028, .022, .021], [0, .031, .025], [.029, .021, .022], [.047, 0, .009]], .008, skin, 'Upper eyelid volume', 14);
    tube(lid, [[-.043, .004, .016], [-.024, .026, .028], [0, .03, .031], [.027, .022, .027], [.043, .003, .016]], .0025, hair, 'Upper lash line', 14);
    const brow = new THREE.Group(); brow.position.set(side * .09, .094, .184); group.add(brow);
    tube(brow, [[-.048, -.002, -.004], [-.025, .012, .009], [0, .016, .014], [.029, .008, .006], [.043, -.002, -.003]], child ? .007 : .009, hair, 'Sculpted expressive brow', 12);
    eyes.push({ globe, gaze, lid, brow });
  }
  const smile = new THREE.Group(); group.add(smile);
  tube(smile, [[-.055, -.141, .175], [-.028, -.157, .192], [0, -.16, .198], [.032, -.151, .191], [.054, -.136, .173]], .0035, materials.mouth, 'Closed warm smile', 16);
  tube(smile, [[-.037, -.166, .185], [0, -.175, .196], [.036, -.161, .185]], .006, lip, 'Sculpted lower lip', 12);
  const concerned = new THREE.Group(); concerned.visible = false; group.add(concerned);
  tube(concerned, [[-.047, -.159, .178], [-.026, -.152, .194], [0, -.15, .2], [.026, -.155, .192], [.045, -.16, .178]], .0038, materials.mouth, 'Concerned closed mouth', 16);
  tube(concerned, [[-.032, -.164, .184], [0, -.167, .197], [.031, -.167, .183]], .006, lip, 'Tension in lower lip', 12);
  hairCap(group, child, hair);
  // Swept hairline and a few broad locks follow the cap instead of floating strands.
  tube(group, [[-.214, .12, .106], [-.177, .192, .171], [-.105, .249, .179], [.008, .254, .167], [.111, .208, .162], [.19, .124, .106]], child ? .024 : .026, hair, 'Swept hairline lock', 24);
  for (let i = 0; i < 4; i++) {
    const d = i * .021;
    tube(group, [[-.205 + d * .35, .146 + d, .115], [-.126 + d * .22, .253 + d * .5, .148], [.015 + d * .2, .287 + d * .1, .119], [.146, .22 + d * .14, .102]], .0026, hairLight, 'Incised broad hair strand', 18);
  }
  if (child) {
    const forelock = ellipsoid(group, [.065, .034, .055], hair, 'One soft unruly forelock', [-.1, .276, .117]); forelock.rotation.z = -.42;
  } else {
    ellipsoid(group, [.121, .108, .11], hair, 'Low tucked bun', [-.125, -.03, -.197]);
    tube(group, [[-.21, -.04, -.148], [-.21, .043, -.201], [-.115, .058, -.256], [-.047, -.018, -.242]], .012, hairLight, 'Bun fold', 18);
    ellipsoid(group, [.006, .009, .006], materials.brass, 'Small brass earring', [.254, -.087, .009]);
  }
  return {
    group,
    pose(time: number, worry: number, gx: number, gy: number) {
      // Two brief, offset blinks over a long period; deterministic when scrubbing.
      const phase = (time + (child ? 1.27 : 0)) % 6.3;
      const blink = phase < .16 ? Math.sin(phase / .16 * Math.PI) : phase > .34 && phase < .43 ? .5 * Math.sin((phase - .34) / .09 * Math.PI) : 0;
      for (let i = 0; i < eyes.length; i++) {
        const eye = eyes[i];
        eye.globe.scale.y = Math.max(.05, 1 - blink * .95);
        eye.lid.scale.y = Math.max(.07, 1 - blink * .93);
        eye.lid.position.y = -blink * .007;
        eye.gaze.position.x = THREE.MathUtils.clamp(gx, -.018, .018);
        eye.gaze.position.y = THREE.MathUtils.clamp(gy, -.009, .009);
        eye.brow.rotation.z = (i === 0 ? .19 : -.19) * worry;
        eye.brow.position.y = .094 + worry * .012;
      }
      smile.visible = worry < .5; concerned.visible = worry >= .5;
    },
  };
}

function character(parent: THREE.Object3D, child: boolean, materials: Materials) {
  const group = new THREE.Group(); group.name = child ? 'Child · seated body' : 'Parent · seated body'; parent.add(group);
  torso(group, child, child ? materials.childSweater : materials.sweater);
  const neckY = child ? 1.57 : 1.81;
  ellipsoid(group, child ? [.075, .09, .071] : [.095, .1, .086], child ? materials.childSkin : materials.skin, 'Neck', [0, neckY, 0]);
  const collar = mesh(group, new THREE.TorusGeometry(child ? .083 : .116, child ? .018 : .022, 10, 32), child ? materials.childRib : materials.rib, 'Ribbed neckline', [0, child ? 1.548 : 1.765, .015]);
  collar.rotation.x = Math.PI / 2; collar.scale.y = .73;
  const hem = mesh(group, new THREE.TorusGeometry(child ? .192 : .28, child ? .02 : .023, 8, 36), child ? materials.childRib : materials.rib, 'Knitted lower hem', [0, child ? .94 : .947, .015]);
  hem.rotation.x = Math.PI / 2; hem.scale.y = .67;
  if (!child) {
    // A real under-layer shows at the open neck and the cardigan closure.
    const undershirt = ellipsoid(group, [.097, .105, .024], materials.shirt, 'Linen under-layer', [0, 1.689, .185]);
    undershirt.rotation.x = .2;
    tube(group, [[-.038, 1.697, .199], [-.027, 1.48, .227], [-.019, 1.23, .211], [-.014, 1.02, .198]], .012, materials.rib, 'Cardigan placket', 22);
    for (let i = 0; i < 4; i++) ellipsoid(group, [.012, .012, .007], materials.woodEdge, 'Corozo cardigan button', [-.012, 1.46 - i * .115, .23 - i * .01]);
    tube(group, [[-.243, 1.17, .104], [-.18, 1.122, .165], [-.095, 1.13, .194]], .005, materials.rib, 'Pocket welt seam', 12);
  } else {
    for (let i = 0; i < 4; i++) tube(group, [[-.168 + i * .025, 1.03, .119], [-.16 + i * .025, 1.11, .135], [-.155 + i * .025, 1.17, .138]], .0027, materials.childRib, 'Subtle cable-knit stitch', 9);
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
  const headPivot = new THREE.Group(); headPivot.position.set(0, child ? 1.625 : 1.9, 0); group.add(headPivot);
  const head = face(headPivot, child, materials); head.group.position.y = child ? .225 : .25;
  return { group, head, headPivot };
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

function cup(parent: THREE.Object3D, p: Point, child: boolean, materials: Materials) {
  const group = new THREE.Group(); group.name = child ? 'Small honey-glazed cup · unchanged' : 'Sea-glass breakfast mug · unchanged'; group.position.set(...p); group.rotation.y = child ? -.55 : .6; parent.add(group);
  const s = child ? .83 : 1; group.scale.setScalar(s);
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
  const plateProfile = [[0, 0], [.19, 0], [.25, .022], [.278, .038], [.283, .048], [.258, .052], [.202, .026], [0, .023]];
  mesh(plate, new THREE.LatheGeometry(plateProfile.map(([r, y]) => new THREE.Vector2(r, y)), 48), materials.plate, 'Hand-thrown breakfast plate');
  const toast = box(plate, [.27, .04, .235], materials.breadCrust, 'Toast crust', [0, .055, .01], .047); toast.rotation.y = -.25;
  const crumb = box(plate, [.242, .008, .208], materials.bread, 'Porous golden crumb', [0, .078, .01], .045); crumb.rotation.y = -.25;
  const butter = box(plate, [.075, .011, .061], materials.butter, 'Soft butter melting into the toast', [.01, .087, 0], .012); butter.rotation.y = .15;
  for (let i = 0; i < 9; i++) ellipsoid(plate, [.0045, .0028, .003], materials.bread, 'A few breakfast crumbs', [Math.sin(i * 3.81) * .18, .032, Math.cos(i * 1.29) * .16]);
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
  const parentLeft = sleeve(people, materials.sweater, .112, 'Parent · left sleeve');
  const parentRight = sleeve(people, materials.sweater, .112, 'Parent · right sleeve');
  const childLeft = sleeve(people, materials.childSweater, .08, 'Child · left sleeve');
  const childRight = sleeve(people, materials.childSweater, .08, 'Child · right sleeve');
  const pLeftHand = hand(people, materials.skin, materials.skinShade, 1, 'rest', 'Parent · resting left hand');
  const pTapHand = hand(people, materials.skin, materials.skinShade, 1, 'point', 'Parent · stop request hand, five fingers');
  const pRightHand = hand(people, materials.skin, materials.skinShade, 1, 'embrace', 'Parent · protective right hand');
  const cLeftHand = hand(people, materials.childSkin, materials.childSkinShade, .74, 'rest', 'Child · left hand');
  const cRightHand = hand(people, materials.childSkin, materials.childSkinShade, .74, 'embrace', 'Child · seeking parent hand');
  const drawingGrip = new THREE.Group(); drawingGrip.name = 'Pencil and the hand holding it · one physical grip'; people.add(drawingGrip);
  const heldPencil = pencil(drawingGrip, materials, 'Held pencil · tip is drawing frame origin');
  const cDrawHand = hand(drawingGrip, materials.childSkin, materials.childSkinShade, .74, 'pinch', 'Child · pencil grip, thumb against index');
  // The midpoint of the opposed index/thumb pads is exactly on the shaft,
  // .14 above its point. The pencil and grip then travel as one rigid frame.
  cDrawHand.position.set(.12925, .14947, -.00979); cDrawHand.rotation.set(.12, -Math.PI / 2, -.1);
  const pLeftWrist = new THREE.Vector3(), pRightWrist = new THREE.Vector3(), cLeftWrist = new THREE.Vector3(), cRightWrist = new THREE.Vector3();
  const tapTipLocal = new THREE.Vector3(-.032, -.006, .211);
  const tapQuaternion = new THREE.Quaternion().setFromUnitVectors(forward, new THREE.Vector3(1, 0, .18).normalize());
  const tapTipWorld = tapTipLocal.clone().applyQuaternion(tapQuaternion);
  const tip = new THREE.Vector3(), tapTarget = new THREE.Vector3();
  const identity = new THREE.Quaternion();
  const drawHandQuaternion = cDrawHand.quaternion.clone();
  const releasedHandQuaternion = new THREE.Quaternion();
  const seekingHandQuaternion = new THREE.Quaternion().setFromUnitVectors(forward, new THREE.Vector3(-.8, .35, -.1).normalize());
  const releaseWrist = cDrawHand.position.clone().applyQuaternion(props.restedPencil.quaternion).add(props.restedPencil.position);
  let lastPose = '';

  function update({ chapter, time, settle, stopRequested }: FamilyFrame) {
    const entry = smooth(settle), worry = chapter >= 2 ? 1 : 0;
    const closeness = chapter >= 2 ? (chapter === 2 ? smooth((entry - .26) / .74) : 1) : 0;
    const px = lerp(-.9, -.81, closeness), cx = lerp(.55, .10, closeness);
    const breathing = Math.sin(time * 1.28) * .004;
    people.visible = chapter < 4;
    props.tablet.visible = chapter >= 1;
    props.tabletBars.visible = !stopRequested;
    props.acknowledgement.visible = stopRequested;
    props.restedPencil.visible = chapter > 2 || (chapter === 2 && entry >= .45);
    // A paused update with the same pose has no reason to touch vertex buffers.
    const poseKey = `${chapter}|${time}|${settle}|${stopRequested}`;
    if (poseKey === lastPose || chapter >= 4) { lastPose = poseKey; return; }
    lastPose = poseKey;
    parent.group.position.set(px, breathing, .35);
    child.group.position.set(cx, breathing * .6, lerp(.45, .37, closeness));
    parent.group.rotation.x = .025;
    child.group.rotation.x = lerp(.035, .012, closeness);
    parent.headPivot.rotation.set(chapter === 1 ? .14 : lerp(.36, .1, closeness), chapter === 1 ? .8 : lerp(.60, 1.03, closeness), lerp(-.065, -.035, closeness));
    child.headPivot.rotation.set(chapter === 1 ? -.03 : lerp(.34, -.025, closeness), chapter === 1 ? -.65 : lerp(-.18, -.7, closeness), lerp(.025, .11, closeness));
    // Gaze lands just ahead of the child's pencil, then on the child in distress.
    parent.head.pose(time, worry, chapter === 1 ? .018 : .014, chapter === 1 ? -.002 : lerp(-.008, -.002, closeness));
    child.head.pose(time, worry, chapter === 1 ? -.018 : lerp(-.006, -.017, closeness), chapter === 1 ? .004 : lerp(-.009, .003, closeness));

    const reach = chapter === 3 ? entry : 0;
    props.tablet.updateMatrix();
    // A fingertip's center is one pad radius above the glass at contact.
    tapTarget.set(.17, .0355 + (stopRequested ? 0 : .018), .075).applyMatrix4(props.tablet.matrix);
    const tapWrist = tapTarget.clone().sub(tapTipWorld);
    pLeftWrist.set(lerp(px - .16, tapWrist.x, reach), lerp(1.251, tapWrist.y, reach) + Math.sin(Math.PI * reach) * .10, lerp(1.04, tapWrist.z, reach));
    pLeftHand.visible = reach < .99;
    pTapHand.visible = reach >= .99;
    placeHand(pLeftHand, pLeftWrist, [lerp(.12, 1, reach), 0, lerp(1, .18, reach)]);
    pTapHand.position.copy(pLeftWrist); pTapHand.quaternion.copy(tapQuaternion);
    parentLeft.set([px - .285, 1.655 + breathing, .395], [lerp(px - .49, px - .34, reach), lerp(1.34, 1.34, reach), lerp(.73, .78, reach)], pLeftWrist);

    pRightWrist.set(lerp(px + .57, cx + .25, closeness), lerp(1.266, 1.478, closeness), lerp(1.04, .63, closeness));
    placeHand(pRightHand, pRightWrist, [lerp(.5, -.55, closeness), lerp(-.01, -.32, closeness), lerp(.65, -.05, closeness)], -.08 * closeness);
    parentRight.set([px + .285, 1.655 + breathing, .39], [lerp(px + .54, cx + .32, closeness), lerp(1.34, 1.82, closeness), lerp(.74, -.32, closeness)], pRightWrist);

    cLeftWrist.set(lerp(cx - .17, px + .32, closeness), lerp(1.248, 1.34, closeness), lerp(1.065, .56, closeness));
    placeHand(cLeftHand, cLeftWrist, [lerp(-.12, -.75, closeness), lerp(-.02, .4, closeness), lerp(1, -.15, closeness)], -.1 * closeness);
    childLeft.set([cx - .19, 1.448 + breathing * .6, lerp(.47, .39, closeness)], [cx - .35, lerp(1.27, 1.22, closeness), lerp(.80, .67, closeness)], cLeftWrist);

    const puttingDown = chapter === 2 && entry < .45;
    drawingGrip.visible = chapter < 2 || puttingDown;
    heldPencil.visible = chapter < 2 || puttingDown;
    cRightHand.visible = chapter > 2 || (chapter === 2 && !puttingDown);
    // The tip stays on the paper plane. A small closed arc, not random jitter.
    const drawTime = time * .95;
    tip.set(.28 + Math.sin(drawTime) * .034, 0, 1.63 + Math.sin(drawTime * 2) * .021);
    const paperX = (tip.x - .25) * Math.cos(-.11) - (tip.z - 1.65) * Math.sin(-.11);
    const paperZ = (tip.x - .25) * Math.sin(-.11) + (tip.z - 1.65) * Math.cos(-.11);
    tip.y = 1.212 + .007 * Math.pow(Math.abs(paperX) / .455, 6) + .005 * Math.pow(Math.max(0, paperZ) / .333, 5) + .0007 * Math.sin(paperX * 16 + paperZ * 13) + .0006;
    drawingGrip.position.copy(tip);
    drawingGrip.quaternion.identity();
    if (chapter === 2) {
      const put = smooth(entry / .45);
      drawingGrip.position.lerpVectors(tip, props.restedPencil.position, put);
      drawingGrip.position.y += Math.sin(Math.PI * put) * .075;
      drawingGrip.quaternion.slerpQuaternions(identity, props.restedPencil.quaternion, put);
    }
    cRightWrist.copy(cDrawHand.position).applyQuaternion(drawingGrip.quaternion).add(drawingGrip.position);
    if (chapter >= 2 && !puttingDown) {
      const release = chapter === 2 ? smooth((entry - .45) / .55) : 1;
      cRightWrist.copy(releaseWrist).lerp(new THREE.Vector3(cx + .39, 1.423, .66), release);
      cRightWrist.y += Math.sin(Math.PI * release) * .095;
      cRightHand.position.copy(cRightWrist);
      releasedHandQuaternion.copy(props.restedPencil.quaternion).multiply(drawHandQuaternion);
      cRightHand.quaternion.slerpQuaternions(releasedHandQuaternion, seekingHandQuaternion, release);
    }
    childRight.set([cx + .19, 1.448 + breathing * .6, lerp(.47, .39, closeness)], [lerp(cx + .42, cx + .34, closeness), lerp(1.25, 1.23, closeness), lerp(1.04, .74, closeness)], cRightWrist);
  }
  update({ chapter: 0, time: 0, settle: 1, stopRequested: false });
  return { group, update };
}
