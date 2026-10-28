import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createHomeContactMaterial, createHomeMaterials } from './world-materials.ts';
import { consolidateStaticWorldChildren } from './world-batching.ts';
import { homeManufacture, MANUFACTURE_CAP_UNDER_HEAD, MANUFACTURE_CAP_SEATED } from './world-manufacture.ts';

export type HomeWorldFrame = { chapter: number; time: number; settle: number; stopRequested: boolean; resourceElapsed?: number };

const Y = new THREE.Vector3(0, 1, 0);
const smooth = (value: number) => { const t = THREE.MathUtils.clamp(value, 0, 1); return t * t * (3 - 2 * t); };
const interval = (value: number, start: number, end: number) => smooth((value - start) / (end - start));
const point = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The kitchen and the world beyond it share a real opening, rather than a screen. */
export function createHomeWorld(): { group: THREE.Group; update(frame: HomeWorldFrame): void } {
  const group = new THREE.Group();
  group.name = 'home-world';
  const m = createHomeMaterials();
  const unitSphere = new THREE.SphereGeometry(1, 20, 14);
  const unitCylinder = new THREE.CylinderGeometry(1, 1, 1, 16);
  const thinCylinder = new THREE.CylinderGeometry(1, 1, 1, 10);
  const leafGeometry = new THREE.SphereGeometry(1, 12, 8);
  const crownGeometry = new THREE.SphereGeometry(1, 20, 14);
  const crownPositions = crownGeometry.getAttribute('position');
  const crownColors: number[] = [];
  const crownColor = new THREE.Color(), crownTop = new THREE.Color(0xf2e7b4), crownUnder = new THREE.Color(0x829582);
  for (let i = 0; i < crownPositions.count; i++) {
    const x = crownPositions.getX(i), y = crownPositions.getY(i), z = crownPositions.getZ(i);
    const relief = .96 + Math.sin(x * 8 + y * 4) * .045 + Math.cos(z * 9 - y * 5) * .035;
    crownPositions.setXYZ(i, x * relief, y * relief * .94, z * relief);
    // Broad leaf planes describe a sunlit crown and a cooler, recessed belly.
    // Their scale survives the small hero frame without individual leaf meshes.
    const upperPlane = smooth((y + .5) / 1.45);
    crownColor.copy(crownUnder).lerp(crownTop, upperPlane);
    crownColors.push(crownColor.r, crownColor.g, crownColor.b);
  }
  crownGeometry.setAttribute('color', new THREE.Float32BufferAttribute(crownColors, 3));
  crownGeometry.computeVertexNormals();
  const crownMaterial = m.leaf.clone(); crownMaterial.color.setHex(0x91a975); crownMaterial.roughness = .9; crownMaterial.bumpScale = .012; crownMaterial.vertexColors = true;
  const retiredWorldGeometry = new Set<THREE.BufferGeometry>();

  function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, name?: string) {
    const item = new THREE.Mesh(geometry, material);
    item.castShadow = item.receiveShadow = true;
    if (name) item.name = name;
    parent.add(item);
    return item;
  }
  function box(parent: THREE.Object3D, size: number[], position: number[], material: THREE.Material, radius = .025, name?: string) {
    const geometry = radius > 0 ? new RoundedBoxGeometry(size[0], size[1], size[2], 2, Math.min(radius, Math.min(...size) * .4)) : new THREE.BoxGeometry(...size as [number, number, number]);
    const item = mesh(geometry, material, parent, name);
    item.position.set(...position as [number, number, number]);
    return item;
  }
  function sphere(parent: THREE.Object3D, size: number[], position: number[], material: THREE.Material) {
    const item = mesh(unitSphere, material, parent);
    item.scale.set(...size as [number, number, number]);
    item.position.set(...position as [number, number, number]);
    return item;
  }
  function staticBoxes(parent: THREE.Object3D, shapes: { size: number[]; position: number[]; radius?: number }[], material: THREE.Material, name: string) {
    const pieces = shapes.map(({ size, position, radius = .012 }) => {
      const geometry = new RoundedBoxGeometry(size[0], size[1], size[2], 2, Math.min(radius, Math.min(...size) * .4));
      geometry.translate(...position as [number, number, number]);
      return geometry;
    });
    const geometry = mergeGeometries(pieces, false);
    pieces.forEach(piece => piece.dispose());
    if (!geometry) throw new Error(`Could not merge ${name}`);
    return mesh(geometry, material, parent, name);
  }
  function cylinder(parent: THREE.Object3D, radius: number, height: number, position: number[], material: THREE.Material, fine = false) {
    const item = mesh(fine ? thinCylinder : unitCylinder, material, parent);
    item.scale.set(radius, height, radius);
    item.position.set(...position as [number, number, number]);
    return item;
  }
  function link(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.Material) {
    const item = cylinder(parent, radius, a.distanceTo(b), a.clone().add(b).multiplyScalar(.5).toArray(), material);
    item.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize());
    return item;
  }
  function setLink(item: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, radius: number) {
    item.position.copy(a).add(b).multiplyScalar(.5);
    item.scale.set(radius, a.distanceTo(b), radius);
    item.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize());
  }
  function pipe(parent: THREE.Object3D, points: THREE.Vector3[], radius: number, material = m.pipe) {
    const curve = new THREE.CatmullRomCurve3(points);
    return mesh(new THREE.TubeGeometry(curve, points.length * 10, radius, 10, false), material, parent);
  }
  function torus(parent: THREE.Object3D, radius: number, tube: number, position: number[], material: THREE.Material) {
    const item = mesh(new THREE.TorusGeometry(radius, tube, 8, 28), material, parent);
    item.position.set(...position as [number, number, number]);
    return item;
  }

  const room = new THREE.Group();
  room.name = 'handmade-kitchen';
  group.add(room);
  // Separate wall pieces leave a genuine 6.5 m opening at the back of the room.
  box(room, [3, 6.5, .22], [-4.3, 3.15, -2.95], m.wall, .035);
  box(room, [2.3, 6.5, .22], [4.85, 3.15, -2.95], m.wall, .035);
  box(room, [6.5, 1.4, .22], [.45, .7, -2.95], m.wall, .035);
  box(room, [6.5, 1.8, .22], [.45, 5.6, -2.95], m.wall, .035);
  box(room, [.18, 6.4, 7], [-5.8, 3.1, .4], m.wallInset, .025);
  box(room, [13, .18, 11.6], [0, -.17, 1.3], m.oakDark, 0);
  const floor = new THREE.InstancedMesh(new RoundedBoxGeometry(3.63, .07, .625, 2, .008), m.oak, 68);
  floor.name = 'bevelled-oak-floorboards'; floor.castShadow = floor.receiveShadow = true; room.add(floor);
  const plankTransform = new THREE.Object3D(), plankTint = new THREE.Color();
  for (let row = 0; row < 17; row++) {
    const z = -3.9 + row * .64;
    for (let column = 0; column < 4; column++) {
      const x = -6.4 + column * 3.65 + (row % 2 ? 1.8 : 0);
      const index = row * 4 + column, tone = .92 + ((row * 7 + column * 3) % 9) * .01;
      plankTransform.position.set(x, -.045, z); plankTransform.updateMatrix();
      floor.setMatrixAt(index, plankTransform.matrix);
      floor.setColorAt(index, plankTint.setRGB(tone, tone, tone));
    }
  }
  box(room, [12, .14, .1], [0, .08, -2.79], m.oakDark, .015);
  box(room, [.12, .14, 6.7], [-5.68, .08, .5], m.oakDark, .015);

  // Tight occlusion at built junctions, fading into the receiving surface.
  // These are attached to the room planes, so the depth survives camera moves.
  const joinContact = createHomeContactMaterial('edge', .26);
  function contactBand(width: number, depth: number, position: number[], floorPlane = false, turn = 0) {
    const band = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), joinContact);
    band.name = 'surface-bound-join-occlusion';
    band.position.set(...position as [number, number, number]);
    band.rotation.set(floorPlane ? -Math.PI / 2 : 0, 0, turn);
    room.add(band);
    return band;
  }
  contactBand(11.4, .17, [0, -.007, -2.655], true);
  const sideContact = contactBand(6.7, .16, [-5.54, -.006, .5], true);
  sideContact.rotation.z = Math.PI / 2;
  // The sill projects from this wall; the narrow top-dark gradient describes
  // its underside without extending into the open view beyond the window.
  contactBand(6.88, .16, [.45, 1.19, -2.827]);

  const window = new THREE.Group();
  window.name = 'deep-painted-window';
  room.add(window);
  box(window, [6.98, .19, .53], [.45, 1.34, -2.7], m.oakDark, .045);
  box(window, [7.13, .08, .63], [.45, 1.45, -2.64], m.cream, .025);
  // A painted nose and recessed lower bead give the sill a built section.
  // This is broad enough to read at the final shot size without extra clutter.
  box(window, [7.05, .105, .075], [.45, 1.365, -2.375], m.sillPaint, .016);
  box(window, [6.93, .035, .055], [.45, 1.295, -2.405], m.trim, .012);
  for (const x of [-2.9, 3.8]) {
    box(window, [.2, 3.56, .34], [x, 3.07, -2.76], m.trim, .024);
    box(window, [.048, 3.32, .045], [x + (x < 0 ? .12 : -.12), 3.07, -2.54], m.sillPaint, .01);
  }
  box(window, [6.9, .2, .34], [.45, 4.78, -2.76], m.trim, .024);
  // One off-centre mullion keeps the river and the machine's assembly readable.
  box(window, [.075, 3.3, .16], [.6, 3.1, -2.77], m.trim, .012);
  box(window, [6.6, .065, .13], [.45, 3.87, -2.77], m.trim, .01);
  for (const x of [-2.61, .82]) {
    const latch = box(window, [.045, .16, .065], [x, 2.68, -2.6], m.brass, .02);
    latch.rotation.z = -.12;
  }
  // No glazed plane: this preserves the view and avoids transparency artefacts.
  const curtain = new THREE.Group();
  curtain.name = 'gathered-linen-curtain';
  room.add(curtain);
  const curtainPositions: number[] = [];
  const curtainUvs: number[] = [];
  const curtainIndices: number[] = [];
  for (let j = 0; j <= 16; j++) {
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, v = j / 16;
      // The tie gathers the cloth rather than cutting across a flat rectangle.
      const gather = Math.exp(-(((v - .736) / .155) ** 2));
      const width = .56 + .2 * v - .24 * gather;
      const fold = .067 - .03 * gather;
      const pleat = Math.sin(u * Math.PI * 8 + Math.sin(u * Math.PI * 2) * .26 + Math.sin(v * Math.PI) * .38);
      curtainPositions.push(-3.5 + u * width, 4.73 - v * 3.49, -2.42 + pleat * fold * (.78 + .22 * Math.sin(u * Math.PI)) + Math.sin(v * Math.PI) * .07);
      curtainUvs.push(u * 2, v * 4);
      if (i < 24 && j < 16) { const a = j * 25 + i; curtainIndices.push(a, a + 1, a + 25, a + 1, a + 26, a + 25); }
    }
  }
  const curtainGeometry = new THREE.BufferGeometry();
  curtainGeometry.setAttribute('position', new THREE.Float32BufferAttribute(curtainPositions, 3));
  curtainGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(curtainUvs, 2));
  curtainGeometry.setIndex(curtainIndices);
  curtainGeometry.computeVertexNormals();
  const linen = m.linen.clone();
  linen.side = THREE.DoubleSide;
  mesh(curtainGeometry, linen, curtain);
  link(curtain, point(-3.7, 4.92, -2.41), point(4, 4.92, -2.41), .027, m.brass);
  for (let i = 0; i < 7; i++) torus(curtain, .047, .01, [-3.48 + i * .085, 4.88, -2.41], m.brass);
  const curtainTie = box(curtain, [.53, .078, .079], [-3.267, 2.16, -2.338], m.curtainTie, .032, 'soft-linen-curtain-tie');
  curtainTie.rotation.z = -.025;
  // The turned bottom hem has its own shallow normal, not a printed stripe.
  const hemPositions: number[] = [], hemUvs: number[] = [], hemIndices: number[] = [];
  for (let row = 0; row < 2; row++) for (let i = 0; i <= 24; i++) {
    const u = i / 24, v = 1 - row * .01, width = .56 + .2 * v;
    const pleat = Math.sin(u * Math.PI * 8 + Math.sin(u * Math.PI * 2) * .26 + Math.sin(v * Math.PI) * .38);
    hemPositions.push(-3.5 + u * width, 4.73 - v * 3.49, -2.402 + pleat * .067 * (.78 + .22 * Math.sin(u * Math.PI)) + Math.sin(v * Math.PI) * .07);
    hemUvs.push(u * 2, row * .1);
    if (row === 0 && i < 24) hemIndices.push(i, i + 1, i + 25, i + 1, i + 26, i + 25);
  }
  const hemGeometry = new THREE.BufferGeometry();
  hemGeometry.setAttribute('position', new THREE.Float32BufferAttribute(hemPositions, 3));
  hemGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(hemUvs, 2));
  hemGeometry.setIndex(hemIndices); hemGeometry.computeVertexNormals();
  mesh(hemGeometry, linen, curtain, 'turned-linen-curtain-hem');

  // Intimate details live outside the main window's silhouette.
  box(room, [1.9, .12, .48], [-4.46, 3.17, -2.53], m.oak, .04);
  for (const x of [-5.1, -3.87]) {
    box(room, [.05, .36, .06], [x, 2.96, -2.62], m.brass, .015);
    link(room, point(x, 2.8, -2.63), point(x, 3.13, -2.3), .018, m.brass);
  }
  const bookColors = [0xc4b795, 0xb18166, 0x607f78, 0xd4c2a0];
  for (let i = 0; i < 4; i++) {
    const book = box(room, [.105, .44 + i % 2 * .05, .25], [-4.72 + i * .135, 3.44, -2.55], new THREE.MeshStandardMaterial({ color: bookColors[i], roughness: .91 }), .01);
    book.rotation.z = i === 3 ? .17 : -.035;
    box(book, [.108, .012, .005], [0, .13, .128], m.cream, .002);
  }
  const vase = mesh(new THREE.LatheGeometry([new THREE.Vector2(.12, 0), new THREE.Vector2(.14, .04), new THREE.Vector2(.105, .32), new THREE.Vector2(.074, .36), new THREE.Vector2(.074, .42)], 24), m.terracotta, room);
  vase.position.set(-3.83, 3.24, -2.51);
  for (let i = 0; i < 3; i++) {
    const a = point(-3.83, 3.61, -2.51), b = point(-3.95 + i * .12, 3.93 + i * .075, -2.5);
    link(room, a, b, .009, m.bark);
    const leaf = mesh(leafGeometry, i % 2 ? m.leaf : m.leafLight, room);
    leaf.position.copy(b); leaf.scale.set(.065, .14, .022); leaf.rotation.z = -.8 + i * .7;
  }
  const clock = new THREE.Group();
  clock.position.set(-4.33, 4.31, -2.73);
  room.add(clock);
  const clockBody = cylinder(clock, .29, .07, [0, 0, 0], m.oakDark); clockBody.rotation.x = Math.PI / 2;
  const clockFace = cylinder(clock, .253, .008, [0, 0, .041], m.cream); clockFace.rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const angle = i / 12 * Math.PI * 2;
    const tick = box(clock, [.014, i % 3 ? .029 : .045, .006], [Math.sin(angle) * .217, Math.cos(angle) * .217, .048], m.oakDark, .003);
    tick.rotation.z = -angle;
  }
  const clockMinute = link(clock, point(0, 0, .056), point(.045, .17, .056), .009, m.oakDark);
  link(clock, point(0, 0, .06), point(-.117, .057, .06), .012, m.oakDark);
  sphere(clock, [.022, .022, .013], [0, 0, .068], m.brass);

  const cabinet = new THREE.Group();
  cabinet.position.set(-4.42, .63, -.85);
  room.add(cabinet);
  box(cabinet, [1.83, 1.13, .84], [0, 0, 0], m.cabinetPaint, .032);
  box(cabinet, [1.64, .11, .7], [0, -.55, -.015], m.oakDark, .014);
  box(cabinet, [1.93, .035, .91], [0, .573, 0], m.oakDark, .012);
  box(cabinet, [1.98, .09, .96], [0, .62, 0], m.countertop, .026);
  const doorFrames: { size: number[]; position: number[]; radius?: number }[] = [];
  // Narrow recessed reveals sit behind the two separate doors; the light paint
  // keeps a clean silhouette while these seams establish cabinet depth.
  staticBoxes(cabinet, [
    { size: [.025, .96, .018], position: [0, .02, .438], radius: .003 },
    { size: [1.75, .025, .018], position: [0, -.458, .438], radius: .003 },
  ], m.cabinetReveal, 'recessed-cabinet-door-reveals');
  for (const x of [-.45, .45]) {
    box(cabinet, [.84, .92, .04], [x, .02, .44], m.cabinetInset, .015);
    for (const side of [-1, 1]) {
      doorFrames.push({ size: [.073, .92, .022], position: [x + side * .383, .02, .469] });
      doorFrames.push({ size: [.698, .074, .022], position: [x, .02 + side * .423, .469] });
    }
    box(cabinet, [.025, .2, .043], [x + .285, .105, .501], m.brass, .01);
  }
  staticBoxes(cabinet, doorFrames, m.cabinetPaint, 'painted-shaker-door-frames');
  const bowl = mesh(new THREE.LatheGeometry([new THREE.Vector2(.1, 0), new THREE.Vector2(.2, .025), new THREE.Vector2(.27, .12), new THREE.Vector2(.27, .15)], 24), m.ceramic, cabinet);
  bowl.position.set(-.35, .68, 0);
  sphere(cabinet, [.09, .095, .09], [-.43, .79, 0], m.terracotta);
  sphere(cabinet, [.09, .09, .09], [-.26, .78, .04], m.leafLight);
  // Towel has a turned hem and a slight drape, rather than a flat icon.
  box(cabinet, [.29, .48, .025], [.55, .34, .47], m.linen, .018);
  box(cabinet, [.3, .027, .03], [.55, .12, .488], m.oakDark, .008);

  const plant = new THREE.Group();
  plant.position.set(3.87, 0, -.83);
  room.add(plant);
  const potContact = new THREE.Mesh(new THREE.PlaneGeometry(.66, .66), createHomeContactMaterial('round', .3));
  potContact.name = 'pot-foot-contact'; potContact.rotation.x = -Math.PI / 2;
  potContact.position.y = -.006; plant.add(potContact);
  const pot = mesh(new THREE.LatheGeometry([new THREE.Vector2(.25, 0), new THREE.Vector2(.29, .05), new THREE.Vector2(.36, .67), new THREE.Vector2(.37, .7), new THREE.Vector2(.33, .71), new THREE.Vector2(.32, .65)], 28), m.terracotta, plant);
  pot.receiveShadow = true;
  cylinder(plant, .32, .025, [0, .65, 0], m.soil);
  const plantLeaves: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4;
    const end = point(Math.cos(angle) * (.35 + i % 3 * .15), 1.25 + i * .17, Math.sin(angle) * .31);
    pipe(plant, [point(0, .55, 0), point(end.x * .2, end.y * .66, end.z * .2), end], .018, m.leaf);
    const leaf = mesh(leafGeometry, i % 3 === 0 ? m.leafLight : i % 3 === 1 ? m.leaf : m.leafShade, plant);
    leaf.position.copy(end); leaf.scale.set(.19 + i % 2 * .04, .035, .37); leaf.rotation.set(-.2, angle + .7, .12);
    plantLeaves.push(leaf);
  }

  const pendant = new THREE.Group();
  pendant.name = 'brass-breakfast-pendant';
  pendant.position.set(-.9, 3.55, .9);
  room.add(pendant);
  cylinder(pendant, .012, 2.5, [0, 1.4, 0], m.oakDark, true);
  const shadePoints: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const angle = .09 + (Math.PI / 2 - .09) * i / 14;
    shadePoints.push(new THREE.Vector2(Math.sin(angle) * .76, Math.cos(angle) * .432));
  }
  shadePoints.push(new THREE.Vector2(.762, -.017), new THREE.Vector2(.75, -.03), new THREE.Vector2(.736, -.022));
  mesh(new THREE.LatheGeometry(shadePoints, 40), m.pendantOutside, pendant, 'spun-champagne-metal-pendant');
  cylinder(pendant, .062, .1, [0, .465, 0], m.brass);
  const shadeRim = torus(pendant, .75, .011, [0, -.018, 0], m.brass); shadeRim.rotation.x = Math.PI / 2;
  const shadeInner = mesh(new THREE.LatheGeometry(shadePoints.map(v => new THREE.Vector2(v.x * .985, v.y - .02)), 40), m.lampInside, pendant);
  shadeInner.castShadow = false;
  sphere(pendant, [.11, .11, .11], [0, .06, 0], m.lampInside).castShadow = false;

  const exterior = new THREE.Group();
  exterior.name = 'village-and-river';
  group.add(exterior);
  // A low-cost, unlit painted sky behind fully three-dimensional terrain.
  const skyData = new Uint8Array(64 * 4);
  const skyBottom = new THREE.Color(0xc5d2c4), skyTop = new THREE.Color(0x70a2b9);
  for (let i = 0; i < 64; i++) {
    const color = skyBottom.clone().lerp(skyTop, i / 63);
    skyData.set([Math.round(color.r * 255), Math.round(color.g * 255), Math.round(color.b * 255), 255], i * 4);
  }
  const skyTexture = new THREE.DataTexture(skyData, 1, 64); skyTexture.needsUpdate = true; skyTexture.magFilter = THREE.LinearFilter;
  const skyMaterial = new THREE.MeshBasicMaterial({ map: skyTexture, depthWrite: false });
  const sky = mesh(new THREE.PlaneGeometry(100, 45), skyMaterial, exterior); sky.position.set(0, 12, -45); sky.castShadow = sky.receiveShadow = false;
  const sun = mesh(new THREE.CircleGeometry(1.8, 48), new THREE.MeshBasicMaterial({ color: 0xf1d9a1 }), exterior);
  sun.position.set(-7, 9, -39); sun.castShadow = sun.receiveShadow = false;
  // Bring the meadow to the cottages' foundations and the riverbanks. The old
  // surface sat twelve centimetres below every trunk, fence and front step.
  box(exterior, [100, .2, 74], [0, -.115, -33], m.grass, 0);
  // Shared, gently broken ridges replace identical perfect domes. Broad colour
  // changes follow the landform rather than introducing decorative field props.
  const ridgeGeometry = new THREE.SphereGeometry(1, 24, 14);
  const ridgePositions = ridgeGeometry.getAttribute('position'), ridgeColors: number[] = [];
  const ridgeColor = new THREE.Color(), ridgeShade = new THREE.Color(0x9baea0), ridgeLight = new THREE.Color(0xe4dfb8);
  for (let i = 0; i < ridgePositions.count; i++) {
    const x = ridgePositions.getX(i), y = ridgePositions.getY(i), z = ridgePositions.getZ(i);
    const relief = .92 + Math.sin(x * 3.8 + z * 2.1) * .085 + Math.cos(z * 5 - x * 1.5) * .045;
    ridgePositions.setXYZ(i, x, y * relief, z);
    const field = .5 + Math.sin(x * 3.1 + z * 2.3) * .14 + y * .23;
    ridgeColor.copy(ridgeShade).lerp(ridgeLight, THREE.MathUtils.clamp(field, 0, 1));
    ridgeColors.push(ridgeColor.r, ridgeColor.g, ridgeColor.b);
  }
  ridgeGeometry.setAttribute('color', new THREE.Float32BufferAttribute(ridgeColors, 3)); ridgeGeometry.computeVertexNormals();
  for (let i = 0; i < 7; i++) {
    const material = new THREE.MeshStandardMaterial({ color: i % 2 ? 0x9aad8e : 0xb3b896, roughness: 1, vertexColors: true, map: m.grass.map });
    const ridge = mesh(ridgeGeometry, material, exterior, 'rolling-meadow-ridge');
    ridge.scale.set(8 + i % 3 * 3, 2.7 + i % 2 * 1.1, 5); ridge.position.set(-24 + i * 8, -.4, -30 - i % 2 * 4); ridge.rotation.y = Math.sin(i * 1.3) * .12;
    ridge.castShadow = false;
  }
  sphere(exterior, [7, 1.5, 6], [-13, -.4, -19], m.grassNear).castShadow = false;
  sphere(exterior, [8, 1.4, 5], [14, -.5, -17], m.grassNear).castShadow = false;

  function channelWidth(t: number, continuation: boolean) {
    const q = t + (continuation ? 1 : 0);
    return (.8 + .2 * Math.min(q, 1)) * (.96 + Math.sin(q * Math.PI * 7) * .045 + Math.sin(q * Math.PI * 13 + .7) * .018);
  }
  function channelSide(curve: THREE.CatmullRomCurve3, t: number, continuation: boolean) {
    const tangent = curve.getTangent(t);
    const join = continuation ? 1 - interval(t, 0, .12) : interval(t, .88, 1);
    tangent.lerp(point(0, 0, 1), join);
    return point(-tangent.z, 0, tangent.x).normalize();
  }
  function riverRibbon(curve: THREE.CatmullRomCurve3, width: number, material: THREE.Material, parent: THREE.Group, continuation = false) {
    const positions: number[] = [], indices: number[] = [], uv: number[] = [];
    for (let i = 0; i <= 96; i++) {
      const t = i / 96, p = curve.getPoint(t);
      const sideways = channelSide(curve, t, continuation).multiplyScalar(width * channelWidth(t, continuation));
      positions.push(p.x + sideways.x, p.y, p.z + sideways.z, p.x - sideways.x, p.y, p.z - sideways.z);
      uv.push(0, t * 8, 1, t * 8);
      if (i < 96) { const a = i * 2; indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(indices); geometry.computeVertexNormals();
    const result = mesh(geometry, material, parent); result.castShadow = false; return result;
  }
  const riverCurve = new THREE.CatmullRomCurve3([point(-2, .025, -32), point(1.7, .025, -22), point(.2, .025, -16), point(2.3, .025, -12), point(1.4, .025, -8.7)]);
  const lowerCurve = new THREE.CatmullRomCurve3([point(1.4, .025, -8.7), point(1.85, .025, -6.8), point(1.15, .025, -5), point(1.3, .025, -3.5)]);
  // Both wet and depleted stretches share the same built channel section:
  // grass lips, irregular earthen banks, a dark former waterline, and a broad
  // low silt floor. The empty branch therefore cannot read as another path.
  const bankMaterial = m.path.clone(); bankMaterial.color.setHex(0xffffff); bankMaterial.vertexColors = true;
  const bankProfile: readonly [number, number, number][] = [
    [-1.18, .015, 0x768c63], [-1.00, .045, 0x809366], [-.87, .22, 0x869a6b], [-.78, .31, 0x8fa071],
    [-.68, .25, 0x85745b], [-.615, .17, 0x5b6257], [-.60, .145, 0x62695a], [-.56, .10, 0x9a8c70], [-.46, .015, 0xb5a17d],
    [.46, .015, 0xb5a17d], [.56, .10, 0x9a8c70], [.60, .145, 0x62695a], [.615, .17, 0x5b6257], [.68, .25, 0x85745b],
    [.78, .31, 0x8fa071], [.87, .22, 0x869a6b], [1.00, .045, 0x809366], [1.18, .015, 0x768c63],
  ];
  function channelBanks(curve: THREE.CatmullRomCurve3, continuation: boolean) {
    const positions: number[] = [], uv: number[] = [], colors: number[] = [], indices: number[] = [];
    const color = new THREE.Color(), columns = bankProfile.length;
    for (let row = 0; row <= 96; row++) {
      const t = row / 96, q = t + (continuation ? 1 : 0), p = curve.getPoint(t), side = channelSide(curve, t, continuation);
      for (let column = 0; column < columns; column++) {
        const [cross, height, tint] = bankProfile[column];
        const brokenLip = 1 + Math.sin(q * 27 + Math.sign(cross) * .8) * .08 + Math.sin(q * 71) * .035;
        const width = .9 * channelWidth(t, continuation) * cross;
        positions.push(p.x + side.x * width, p.y + height * brokenLip, p.z + side.z * width);
        uv.push(cross, q * 10);
        color.setHex(tint).multiplyScalar(.96 + Math.sin(q * 21 + cross * 2) * .045);
        colors.push(color.r, color.g, color.b);
        // Leave the broad central floor to the retained silt ribbon below.
        if (row < 96 && column < columns - 1 && column !== 8) {
          const a = row * columns + column;
          indices.push(a, a + 1, a + columns, a + 1, a + columns + 1, a + columns);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    const banks = new THREE.Group(); banks.name = continuation ? 'downstream-concave-bank-profile' : 'upstream-concave-bank-profile'; exterior.add(banks);
    mesh(geometry, bankMaterial, banks);
  }
  channelBanks(riverCurve, false); channelBanks(lowerCurve, true);
  const siltMaterial = m.path.clone(); siltMaterial.color.setHex(0xb5a17d); siltMaterial.bumpScale = .018;
  riverRibbon(riverCurve, .9, siltMaterial, exterior).position.y = .015;
  const upstreamWater = riverRibbon(riverCurve, .57, m.water, exterior);
  upstreamWater.name = 'living-upstream-water'; upstreamWater.position.y = .145;
  const downstreamBed = riverRibbon(lowerCurve, .9, siltMaterial, exterior, true);
  downstreamBed.name = 'exposed-downstream-riverbed'; downstreamBed.position.y = .015;
  const downstreamMaterial = m.water.clone();
  const downstreamWater = riverRibbon(lowerCurve, .57, downstreamMaterial, exterior, true);
  downstreamWater.name = 'receding-downstream-water';
  const riverStones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), m.riverStone, 11);
  riverStones.name = 'stones-emerging-from-the-drained-channel'; riverStones.castShadow = riverStones.receiveShadow = true; exterior.add(riverStones);
  const stoneTransform = new THREE.Object3D(), stoneTint = new THREE.Color();
  const stonePositions = riverStones.geometry.getAttribute('position'), stoneVertex = new THREE.Vector3();
  for (let i = 0; i < 11; i++) {
    const t = .27 + i * .057, p = lowerCurve.getPoint(t), side = channelSide(lowerCurve, t, true);
    p.addScaledVector(side, Math.sin(i * 2.4) * .27);
    stoneTransform.position.set(p.x, .077, p.z);
    stoneTransform.scale.set(.085 + i % 3 * .023, .038 + i % 2 * .013, .065 + i % 4 * .017);
    stoneTransform.rotation.set(i * .17, i * 1.7, i % 2 ? .15 : -.1); stoneTransform.updateMatrix();
    // Rotation can turn a long stone axis upward. Fit the actual transformed
    // vertices beneath the full .17 m water plane with 2 cm of cover, while
    // retaining the exposed upper stone above the .04 m dry silt floor.
    let peak = -Infinity;
    for (let vertex = 0; vertex < stonePositions.count; vertex++) peak = Math.max(peak, stoneVertex.fromBufferAttribute(stonePositions, vertex).applyMatrix4(stoneTransform.matrix).y);
    stoneTransform.position.y -= Math.max(0, peak - .15); stoneTransform.updateMatrix();
    riverStones.setMatrixAt(i, stoneTransform.matrix);
    riverStones.setColorAt(i, stoneTint.setHex(i % 3 === 0 ? 0xd0ccba : i % 3 === 1 ? 0xa4aea2 : 0xbeb7a5));
  }
  const downstreamPositions = downstreamWater.geometry.getAttribute('position');
  const downstreamBanks = new Float32Array(downstreamPositions.array);
  downstreamWater.geometry.computeBoundingBox(); downstreamWater.geometry.computeBoundingSphere();
  downstreamWater.geometry.boundingBox!.max.y += .145;
  downstreamWater.geometry.boundingSphere!.radius += .15;
  let previousDownstreamTakeover = -1;
  // Retain the channel's two real banks. Taking the water exposes the bed
  // between them; a colour change alone reads as a different river material.
  function setDownstreamWater(takeover: number) {
    if (takeover === previousDownstreamTakeover) return;
    previousDownstreamTakeover = takeover;
    for (let i = 0; i <= 96; i++) {
      const flow = 1 - takeover * (.84 + .12 * (1 - i / 96));
      const a = i * 6, centerX = (downstreamBanks[a] + downstreamBanks[a + 3]) * .5;
      const centerZ = (downstreamBanks[a + 2] + downstreamBanks[a + 5]) * .5;
      for (let bank = 0; bank < 2; bank++) {
        const offset = a + bank * 3;
        downstreamPositions.setXYZ(i * 2 + bank,
          centerX + (downstreamBanks[offset] - centerX) * flow,
          downstreamBanks[offset + 1] + .145 - takeover * .14,
          centerZ + (downstreamBanks[offset + 2] - centerZ) * flow);
      }
    }
    downstreamPositions.needsUpdate = true;
  }
  const ripples: { mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; offset: number; lower: boolean }[] = [];
  for (let i = 0; i < 19; i++) {
    const ripple = torus(exterior, .09 + i % 3 * .025, .008, [0, 0, 0], m.waterFoam);
    ripple.rotation.x = Math.PI / 2; ripple.scale.x = 2.1; ripple.castShadow = false;
    ripples.push({ mesh: ripple, curve: i < 12 ? riverCurve : lowerCurve, offset: i / 19, lower: i >= 12 });
  }
  pipe(exterior, [point(-7, .015, -5), point(-4, .015, -6), point(-2, .015, -6.7), point(.3, .015, -7.6)], .14, m.path).castShadow = false;

  function house(parent: THREE.Group, x: number, z: number, scale: number, material: THREE.Material) {
    const home = new THREE.Group(); home.position.set(x, 0, z); home.scale.setScalar(scale); parent.add(home);
    box(home, [1.95, 1.45, 1.76], [0, .725, 0], material, .055);
    // Pitched roof with a solid triangular gable and separately lapped eaves.
    const shape = new THREE.Shape(); shape.moveTo(-1.075, 0); shape.lineTo(0, .88); shape.lineTo(1.075, 0); shape.closePath();
    const gable = mesh(new THREE.ExtrudeGeometry(shape, { depth: 1.82, bevelEnabled: false }), material, home);
    gable.position.set(-.91, 1.43, 0); gable.rotation.y = Math.PI / 2;
    for (const side of [-1, 1]) {
      const roof = box(home, [2.17, .11, 1.42], [0, 1.88, side * .53], m.roof, .022);
      roof.rotation.x = side * .691;
      for (let i = 0; i < 6; i++) {
        const seam = box(home, [.026, .026, 1.42], [-.91 + i * .364, 1.945, side * .53], m.trim, .005);
        seam.rotation.x = side * .691;
      }
    }
    staticBoxes(home, [
      { size: [2.23, .065, .065], position: [0, 1.42, 1.085], radius: .012 },
      { size: [2.23, .065, .065], position: [0, 1.42, -1.085], radius: .012 },
      { size: [.51, .046, .11], position: [-.58, .791, .955], radius: .008 },
      { size: [.51, .046, .11], position: [.59, .791, .955], radius: .008 },
    ], m.cream, 'painted-eaves-and-window-sills');
    link(home, point(-1.1, 2.34, 0), point(1.1, 2.34, 0), .043, m.roof);
    box(home, [.43, .9, .055], [.45, .45, .906], m.oakDark, .025);
    sphere(home, [.026, .026, .021], [.59, .43, .949], m.brass);
    for (const px of [-.58, .59]) {
      box(home, [.43, .4, .045], [px, 1.01, .91], m.cream, .012);
      box(home, [.34, .31, .025], [px, 1.01, .941], m.window, .009);
      box(home, [.018, .32, .025], [px, 1.01, .962], m.cream, .004);
    }
    box(home, [.27, .82, .27], [-.59, 2.12, -.32], m.house, .035);
    box(home, [.34, .08, .34], [-.59, 2.56, -.32], m.trim, .015);
    box(home, [.63, .1, .4], [.45, .05, 1.06], m.path, .025);
    return home;
  }
  house(exterior, -2.35, -8.6, 1.12, m.house);
  house(exterior, 4.5, -13.8, .9, m.houseSecond);
  house(exterior, -6.1, -16, .85, m.houseSecond);

  const garden = new THREE.Group(); garden.position.set(-3.5, 0, -5.8); exterior.add(garden);
  for (let row = 0; row < 3; row++) {
    box(garden, [1.6, .11, .31], [0, .025, row * .42], m.oakDark, .035);
    box(garden, [1.48, .03, .22], [0, .095, row * .42], m.soil, .015);
    for (let i = 0; i < 6; i++) {
      const sprout = sphere(garden, [.075, .09, .07], [-.62 + i * .245, .16, row * .42], i % 2 ? m.leaf : m.leafLight);
      sprout.rotation.z = i % 2 ? .4 : -.4;
    }
  }
  for (let i = 0; i < 7; i++) {
    box(exterior, [.055, .47, .055], [-5.5 + i * .45, .235, -5.1], m.cream, .008);
    if (i < 6) box(exterior, [.47, .065, .04], [-5.28 + i * .45, .31, -5.1], m.cream, .006);
  }

  const treeCrowns: THREE.Group[] = [];
  function tree(x: number, z: number, scale: number) {
    const treeGroup = new THREE.Group(); treeGroup.position.set(x, 0, z); treeGroup.scale.setScalar(scale); exterior.add(treeGroup);
    link(treeGroup, point(0, 0, 0), point(.06, 1.9, 0), .105, m.bark);
    for (const side of [-1, 1]) link(treeGroup, point(0, .8, 0), point(side * .55, 1.65, .06), .055, m.bark);
    const crown = new THREE.Group(); treeGroup.add(crown); treeCrowns.push(crown);
    const leaves = new THREE.InstancedMesh(crownGeometry, crownMaterial, 7);
    leaves.name = 'irregular-leaf-canopy'; leaves.castShadow = leaves.receiveShadow = true; crown.add(leaves);
    const transform = new THREE.Object3D(), tint = new THREE.Color();
    const canopyLobes = [
      [-.48, 1.96, .03, .64, .5, .57], [.12, 2.08, -.18, .7, .58, .58], [.54, 1.92, .12, .57, .48, .54],
      [-.27, 2.43, -.02, .58, .51, .54], [.24, 2.48, .04, .54, .49, .52], [-.6, 2.24, -.16, .47, .47, .5], [.56, 2.25, -.18, .48, .5, .49],
    ];
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.4;
      const lobe = canopyLobes[i];
      transform.position.set(lobe[0], lobe[1], lobe[2]);
      transform.scale.set(lobe[3], lobe[4], lobe[5]);
      transform.rotation.set(i * .17, angle, i % 2 ? .15 : -.1); transform.updateMatrix();
      leaves.setMatrixAt(i, transform.matrix);
      leaves.setColorAt(i, tint.setHex(i % 3 === 0 ? 0xf1e8c8 : i % 3 === 1 ? 0xd3dfb8 : 0xe5e7c9));
    }
    treeGroup.rotation.y = x * .37;
  }
  tree(-5, -9.3, 1.15); tree(.1, -13, 1.2); tree(5.3, -9.1, .95); tree(-8.5, -20, 1.7); tree(7.7, -21, 1.8);

  const helpful = new THREE.Group(); helpful.name = 'useful-workshop-and-solar-arm'; exterior.add(helpful);
  const workshop = new THREE.Group(); workshop.position.set(3.35, 0, -8.3); helpful.add(workshop);
  box(workshop, [1.7, 1.42, 1.6], [0, .71, 0], m.machine, .12);
  box(workshop, [1.83, .13, 1.73], [0, 1.47, 0], m.arm, .05);
  box(workshop, [1.3, .87, .06], [0, .65, .82], m.machineDark, .04);
  for (let i = 0; i < 8; i++) box(workshop, [1.15, .043, .07], [0, .3 + i * .095, .865], m.machineLight, .008);
  sphere(workshop, [.05, .05, .025], [.57, 1.23, .842], m.signal);
  pipe(workshop, [point(-.7, 1.4, -.3), point(-.7, 1.9, -.3), point(.2, 1.9, -.3)], .065);

  const arm = new THREE.Group(); arm.name = 'articulated-solar-installation-arm'; helpful.add(arm);
  const armBase = point(.25, .27, -7.8);
  cylinder(arm, .36, .3, armBase.toArray(), m.machineDark);
  cylinder(arm, .26, .18, [.25, .5, -7.8], m.arm);
  const shoulder = point(.25, .72, -7.8);
  const upper = link(arm, shoulder, point(0, 2.8, -7.8), .13, m.arm);
  const lower = link(arm, point(0, 2.8, -7.8), point(-2.1, 2.7, -7.9), .105, m.arm);
  const piston = link(arm, shoulder, point(-.1, 2.1, -7.8), .037, m.pipe);
  const elbowJoint = sphere(arm, [.19, .19, .19], [0, 0, 0], m.machineDark);
  const wristJoint = sphere(arm, [.13, .13, .13], [0, 0, 0], m.machineDark);
  const gripper = new THREE.Group(); arm.add(gripper);
  for (const side of [-1, 1]) {
    box(gripper, [.04, .2, .06], [side * .27, -.055, 0], m.pipe, .015);
    box(gripper, [.12, .035, .08], [side * .23, -.155, 0], m.rubber, .012);
  }
  box(gripper, [.61, .07, .12], [0, .06, 0], m.arm, .025);
  const panel = new THREE.Group(); panel.name = 'solar-panel-in-roof-contact'; helpful.add(panel);
  box(panel, [1.54, .07, .82], [0, 0, 0], m.pipe, .025);
  box(panel, [1.44, .017, .73], [0, .043, 0], m.solar, .008);
  for (let i = 1; i < 6; i++) box(panel, [.012, .004, .72], [-.72 + i * .24, .054, 0], m.solarLine, .002);
  for (let i = 1; i < 3; i++) box(panel, [1.43, .004, .008], [0, .054, -.365 + i * .243], m.solarLine, .002);
  // On the front-facing roof plane: roof centre + its normal * the mounting gap.
  const panelFinal = point(-2.35, 2.334, -8.03);
  const panelStart = panelFinal.clone().add(point(.45, 1.4, .1));
  // Short mounting feet sit exactly on the pitched roof under the panel frame.
  const solarMounts = new THREE.Group(); solarMounts.position.copy(panelFinal); solarMounts.rotation.x = .691; helpful.add(solarMounts);
  for (const x of [-.57, .57]) box(solarMounts, [.055, .07, .61], [x, -.065, 0], m.pipe, .01);

  type AssemblyPart = { group: THREE.Group; base: THREE.Vector3; order: number };
  type Machine = { group: THREE.Group; chapter: number; parts: AssemblyPart[]; fans: THREE.Group[]; pistons: { mesh: THREE.Mesh; y: number }[]; phase: number };
  const machines: Machine[] = [];
  function machineBuilding(x: number, z: number, width: number, height: number, depth: number, chapter: number, phase: number) {
    const building = new THREE.Group(); building.position.set(x, 0, z); exterior.add(building);
    building.name = `machine-assembly-${chapter}-${machines.length}`;
    const model: Machine = { group: building, chapter, parts: [], fans: [], pistons: [], phase };
    machines.push(model);
    function part(order: number, make: (part: THREE.Group) => void) {
      const p = new THREE.Group(); building.add(p); make(p); model.parts.push({ group: p, base: p.position.clone(), order }); return p;
    }
    part(0, p => {
      box(p, [width + .25, .24, depth + .24], [0, .12, 0], m.machineDark, .08);
      for (const side of [-1, 1]) box(p, [width + .09, .055, .08], [0, .29, side * (depth / 2 + .04)], m.pipe, .015);
    });
    part(.08, p => {
      for (const px of [-width / 2 + .13, width / 2 - .13]) for (const pz of [-depth / 2 + .13, depth / 2 - .13]) {
        box(p, [.19, height, .19], [px, height / 2 + .22, pz], m.machineLight, .025);
        box(p, [.29, .1, .29], [px, .31, pz], m.pipe, .025);
      }
    });
    part(.21, p => {
      // Deep cylinders, cowlings and dark recesses give machinery a working section.
      box(p, [width - .3, height * .7, depth * .5], [0, height * .46, -.18], m.machine, .12);
      box(p, [width - .45, height * .62, .075], [0, height * .46, depth / 2 - .12], m.machineDark, .035);
      for (let i = 0; i < 3; i++) {
        const drum = cylinder(p, width * .125, height * .62, [-width * .28 + i * width * .28, height * .45, -.05], m.machineLight);
        box(p, [width * .17, .12, .18], [drum.position.x, height * .78, depth * .1], m.pipe, .03);
      }
    });
    part(.34, p => {
      for (let row = 0; row < Math.max(4, Math.floor(height * 2.1)); row++) {
        const y = .57 + row * .38;
        if (y > height - .2) break;
        box(p, [width - .52, .18, .17], [0, y, depth / 2], m.machine, .025);
        box(p, [width - .58, .025, .025], [0, y + .05, depth / 2 + .1], m.pipe, .004);
        sphere(p, [.028, .028, .017], [width * .28, y, depth / 2 + .1], row % 3 ? m.signal : m.amber);
      }
    });
    part(.48, p => {
      for (const side of [-1, 1]) {
        pipe(p, [point(side * width * .35, .35, depth / 2 + .14), point(side * width * .35, height - .2, depth / 2 + .14), point(side * width * .2, height + .05, 0)], .055);
        for (let i = 0; i < 6; i++) box(p, [.035, height * .58, depth * .64], [side * (width / 2 + .03 + i * .055), height * .47, -.08], m.machineLight, .008);
      }
    });
    part(.62, p => {
      box(p, [width + .17, .2, depth + .16], [0, height + .2, 0], m.machine, .055);
      for (const px of [-width * .24, width * .24]) {
        cylinder(p, .25, .14, [px, height + .36, 0], m.machineDark);
        const fan = new THREE.Group(); fan.position.set(px, height + .45, 0); p.add(fan); model.fans.push(fan);
        for (let blade = 0; blade < 5; blade++) {
          const angle = blade / 5 * Math.PI * 2;
          const vane = box(fan, [.1, .025, .24], [Math.sin(angle) * .12, 0, Math.cos(angle) * .12], m.pipe, .025); vane.rotation.y = angle + .4;
        }
        cylinder(fan, .045, .05, [0, .015, 0], m.brass);
      }
    });
    part(.75, p => {
      pipe(p, [point(-width * .3, height + .25, -.1), point(-width * .3, height + .65, -.1), point(width * .25, height + .65, -.1), point(width * .25, height + .25, -.1)], .085);
      for (const side of [-1, 1]) {
        const piston = cylinder(p, .048, .45, [side * width * .35, height * .5, depth / 2 + .19], m.pipe); model.pistons.push({ mesh: piston, y: height * .5 });
        cylinder(p, .08, .36, [side * width * .35, height * .5 - .26, depth / 2 + .19], m.machineDark);
      }
    });
    return model;
  }
  machineBuilding(2.9, -7.5, 2.1, 3.35, 1.6, 2, .15);
  machineBuilding(-.6, -11.4, 2.5, 5.45, 2, 2, .55);
  machineBuilding(-4.2, -7.1, 2.6, 5.8, 1.8, 3, .8);
  machineBuilding(3.1, -5.3, 2.2, 6.3, 1.7, 3, .45);
  for (let i = 0; i < 5; i++) machineBuilding(-6.8 + i * 2.75, -5.3 - i % 2 * .45, 2.65, 7.5 + i % 2 * .6, 1.55, 4, i * .13);

  const industrial = new THREE.Group(); industrial.name = 'river-intake-and-working-logistics'; exterior.add(industrial);
  const intake = new THREE.Group(); intake.name = 'river-water-intake'; intake.position.set(1.4, 0, -8.7); industrial.add(intake);
  // The mouth occupies the flowing channel, rather than resembling a small
  // building on its bank. Dark slots remain open between substantial teeth.
  box(intake, [1.3, .21, .94], [0, .1, .1], m.machineDark, .055);
  box(intake, [1.39, .13, 1.02], [0, .27, .1], m.pipe, .035);
  for (let i = 0; i < 7; i++) box(intake, [.07, .48, .07], [-.54 + i * .18, .1, .61], m.machineLight, .012);
  const feed = new THREE.Group(); feed.name = 'continuous-river-to-machine-feed'; industrial.add(feed);
  // One unbroken, large-section feed line rises from that mouth to a visible
  // pump and ends inside the receiving machine. Its bends, cast flanges and
  // dark collars make the connection readable above the sill at hero size.
  pipe(feed, [point(1.4, .2, -8.7), point(1.4, .7, -8.7), point(1.17, 1.14, -7.9), point(.98, 1.42, -6.83)], .235, m.machineLight);
  pipe(feed, [point(.98, 1.42, -6.83), point(.98, 2.22, -6.83), point(1.37, 2.52, -6.83), point(2.57, 2.52, -7.05), point(2.76, 2.2, -7.43)], .235, m.pipe);
  for (const p of [[.98, 1.94, -6.83], [1.55, 2.52, -6.865], [2.31, 2.52, -7.00]]) {
    const flange = cylinder(feed, .302, .095, p, m.machineDark);
    if (p[1] > 2.5) flange.rotation.z = Math.PI / 2;
  }
  for (const x of [.98, 2.3]) {
    box(feed, [.3, .12, .42], [x, .06, -6.83], m.machineDark, .025);
    link(feed, point(x, .12, -6.83), point(x, 2.3, -6.83), .055, m.machineDark);
  }
  const pump = new THREE.Group(); pump.name = 'operating-river-pump'; pump.position.set(.98, 1.42, -6.83); industrial.add(pump);
  const pumpBody = cylinder(pump, .43, .36, [0, 0, 0], m.machine); pumpBody.rotation.x = Math.PI / 2;
  torus(pump, .355, .045, [0, 0, .2], m.pipe);
  const pumpWheel = new THREE.Group(); pumpWheel.name = 'continuing-pump-impeller'; pumpWheel.position.z = .23; pump.add(pumpWheel);
  for (let i = 0; i < 6; i++) {
    const spoke = box(pumpWheel, [.063, .6, .055], [0, 0, 0], m.pipe, .012); spoke.rotation.z = i / 6 * Math.PI;
  }
  sphere(pumpWheel, [.105, .105, .06], [0, 0, .04], m.brass);

  // A service gantry crosses in front of the final façades, high enough for its
  // continuing manufacture to remain visible through the kitchen's real sill.
  const conveyor = new THREE.Group(); conveyor.name = 'continuing-manufacture-conveyor'; conveyor.position.set(-.6, 2.1, -4.1); industrial.add(conveyor);
  box(conveyor, [10.8, .15, .63], [0, 0, 0], m.machineDark, .05);
  const rollers: THREE.Mesh[] = [];
  for (let i = 0; i < 34; i++) {
    const roller = cylinder(conveyor, .065, .57, [-5.1 + i * .31, .085, 0], m.pipe); roller.rotation.x = Math.PI / 2; rollers.push(roller);
  }
  for (const z of [-.34, .34]) {
    box(conveyor, [10.9, .09, .07], [0, .16, z], m.machineLight, .02);
    box(conveyor, [10.9, .055, .055], [0, .34, z], m.pipe, .018);
    for (let i = 0; i < 7; i++) {
      const x = -4.8 + i * 1.6;
      link(conveyor, point(x, -2.19, z), point(x, .02, z), .05, m.machineDark);
      box(conveyor, [.26, .06, .24], [x, -2.19, z], m.machineLight, .018);
      link(conveyor, point(x, .17, z), point(x, .34, z), .024, m.pipe);
      if (i < 6) link(conveyor, point(x, -2.1, z), point(x + 1.6, -.35, z), .023, m.machineLight);
    }
  }
  // The same radiator/pump housings seen in the larger factory are assembled
  // here, rather than moving anonymous boxes behind the people. A bare lower
  // carriage receives a substantial finned casting from the hydraulic tool.
  // All duplicates share the same finishes and geometry vocabulary as the
  // existing receiver, including its dark bore and machined bearing collar.
  function pumpHousing(parent: THREE.Group, name: string) {
    const housing = new THREE.Group(); housing.name = name; parent.add(housing);
    box(housing, [.75, .11, .58], [0, .055, 0], m.machine, .025);
    box(housing, [.55, .47, .39], [0, .325, -.025], m.machineDark, .065);
    for (let fin = 0; fin < 6; fin++) box(housing, [.7, .035, .52], [0, .145 + fin * .075, -.01], m.machinedAlloy, .01);
    const bearing = cylinder(housing, .17, .12, [0, .325, .285], m.machinedAlloy); bearing.rotation.x = Math.PI / 2;
    const bore = cylinder(housing, .105, .014, [0, .325, .352], m.machineDark); bore.rotation.x = Math.PI / 2;
    torus(housing, .135, .014, [0, .325, .364], m.brass);
    for (const x of [-.28, .28]) for (const z of [-.2, .2]) cylinder(housing, .027, .035, [x, .125, z], m.pipe, true);
    return housing;
  }
  const cargo: THREE.Group[] = [], completedHousings: THREE.Group[] = [];
  for (let i = 0; i < 7; i++) {
    const pallet = new THREE.Group(); pallet.name = `continuing-machine-cargo-${i}`; pallet.position.y = .28; conveyor.add(pallet); cargo.push(pallet);
    const blank = new THREE.Group(); blank.name = `bare-pump-carriage-${i}`; pallet.add(blank);
    box(blank, [.81, .07, .64], [0, 0, 0], m.machine, .018);
    for (const x of [-.29, .29]) box(blank, [.055, .075, .44], [x, .07, 0], m.pipe, .01);
    const finished = pumpHousing(pallet, `assembled-pump-housing-${i}`); finished.position.y = MANUFACTURE_CAP_SEATED - .28;
    completedHousings.push(finished);
  }
  const press = new THREE.Group(); press.name = 'continuing-hydraulic-assembly-press'; press.position.x = 1.8; conveyor.add(press);
  // A deep cast C-frame leaves the actual placement visible from the kitchen
  // side, while rear uprights and guide rods describe how the mass is carried.
  box(press, [1.75, .25, 1.12], [0, -.18, -.08], m.pressCasting, .065);
  for (const x of [-.71, .71]) {
    box(press, [.22, 2.13, .28], [x, 1.01, -.37], m.pressCasting, .045);
    link(press, point(x, .1, -.37), point(x * .8, 1.83, -.37), .045, m.pipe);
    box(press, [.31, .16, .42], [x, .08, -.3], m.machineLight, .03);
  }
  box(press, [1.82, .32, 1.03], [0, 2.03, -.08], m.pressCasting, .055);
  box(press, [1.52, .075, .045], [0, 2.06, .455], m.arm, .012);
  // A closed rear feed shroud contains the next casting before it slides
  // forward into the open tool. Its front mouth stays open and its roof
  // prevents a new supply part from appearing in full view at a loop seam.
  const feeder = new THREE.Group(); feeder.name = 'press-casting-rear-feed-shroud'; press.add(feeder);
  for (const x of [-.46, .46]) box(feeder, [.09, .75, 1.5], [x, 1.51, -1.04], m.pressCasting, .025);
  box(feeder, [1.01, .09, 1.5], [0, 1.93, -1.04], m.pressCasting, .025);
  box(feeder, [1.01, .08, 1.5], [0, 1.14, -1.04], m.machineDark, .02);
  box(feeder, [1.01, .75, .09], [0, 1.51, -1.75], m.pressCasting, .025);
  const feedGate = new THREE.Group(); feedGate.name = 'casting-feed-physical-shutter'; feeder.add(feedGate);
  box(feedGate, [.93, .77, .07], [0, 0, -.36], m.machineDark, .018);
  for (const x of [-.36, .36]) box(feedGate, [.035, .61, .025], [x, 0, -.31], m.pipe, .005);
  const ram = cylinder(press, .22, .53, [0, 1.62, -.01], m.machineDark);
  ram.name = 'assembly-press-hydraulic-barrel';
  const pressHead = new THREE.Group(); pressHead.name = 'assembly-press-moving-tool'; press.add(pressHead);
  box(pressHead, [1.15, .16, .81], [0, 0, 0], m.machinedAlloy, .035);
  const ramRod = cylinder(pressHead, .105, 1, [0, .35, -.01], m.pipe); ramRod.name = 'assembly-press-ram-rod';
  const guideRods = [-.47, .47].map(x => cylinder(pressHead, .037, 1, [x, .44, -.22], m.pipe));
  const carriedHousing = pumpHousing(pressHead, 'pump-housing-in-tool-contact'); carriedHousing.position.y = MANUFACTURE_CAP_UNDER_HEAD;
  // Two short jaws hold its casting until it reaches the lower carriage.
  const pressJaws: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const jaw = new THREE.Group(); jaw.name = `assembly-tool-release-jaw-${side}`; pressHead.add(jaw); pressJaws.push(jaw);
    box(jaw, [.055, .55, .12], [0, -.31, -.12], m.machineDark, .012);
    box(jaw, [.085, .05, .14], [-side * .0273, -.575, -.12], m.pipe, .008);
  }
  pipe(press, [point(.49, 2.15, -.36), point(.89, 2.34, -.43), point(1.0, .62, -.4), point(.76, .33, -.35)], .045, m.rubber);
  const crane = new THREE.Group(); crane.name = 'working-lattice-crane'; crane.position.set(-1.8, 0, -8.1); industrial.add(crane);
  const craneSteel = m.arm;
  for (const x of [-.18, .18]) for (const z of [-.18, .18]) link(crane, point(x, .1, z), point(x, 6.4, z), .035, craneSteel);
  for (let i = 0; i < 10; i++) {
    const y = .2 + i * .6;
    link(crane, point(-.18, y, .18), point(.18, y + .6, .18), .018, craneSteel);
    link(crane, point(.18, y, -.18), point(-.18, y + .6, -.18), .018, craneSteel);
  }
  const craneJib = new THREE.Group(); craneJib.position.y = 6.25; crane.add(craneJib);
  for (const y of [0, .28]) link(craneJib, point(-1.6, y, 0), point(3.2, y, 0), .035, craneSteel);
  for (let i = 0; i < 12; i++) link(craneJib, point(-1.6 + i * .4, 0, 0), point(-1.4 + i * .4, .28, 0), .018, craneSteel);
  link(craneJib, point(0, .9, 0), point(3.2, .28, 0), .015, m.pipe);
  link(craneJib, point(0, .9, 0), point(-1.6, .28, 0), .015, m.pipe);
  box(craneJib, [.6, .36, .46], [-1.32, -.14, 0], m.machineDark, .035);
  const trolley = new THREE.Group(); trolley.position.x = 2.25; craneJib.add(trolley);
  box(trolley, [.28, .13, .28], [0, -.04, 0], m.machine, .03);
  const cable = cylinder(trolley, .012, 1.5, [0, -.8, 0], m.machineDark, true);
  const craneLoad = new THREE.Group(); trolley.add(craneLoad);
  box(craneLoad, [.67, .45, .5], [0, 0, 0], m.machineLight, .07);
  for (const x of [-.21, .21]) link(craneLoad, point(x, .23, 0), point(0, .57, 0), .013, m.pipe);
  for (let i = 0; i < 5; i++) box(craneLoad, [.54, .027, .04], [0, -.13 + i * .066, .27], m.machineDark, .006);

  // Keep every animated mesh and every group pivot. Static fan blades, crane
  // lattice and carried details can share draws inside their own moving frame;
  // no geometry is flattened across an assembly stage, wrist, jib or pallet.
  const animatedMeshes = new Set<THREE.Mesh>([
    upper, lower, piston, elbowJoint, wristJoint, clockMinute, cable, ramRod, ...guideRods,
    downstreamWater, downstreamBed,
    ...plantLeaves, ...ripples.map(ripple => ripple.mesh), ...rollers,
    ...machines.flatMap(model => model.pistons.map(part => part.mesh)),
  ]);
  const staticParents: THREE.Group[] = [];
  group.traverse(object => { if (object instanceof THREE.Group) staticParents.push(object); });
  for (const parent of staticParents) consolidateStaticWorldChildren(parent, animatedMeshes, retiredWorldGeometry);
  // Cylinders and spheres are shared elsewhere. Only release removed buffers
  // after construction is complete and no surviving scene mesh references them.
  const retainedGeometry = new Set<THREE.BufferGeometry>();
  group.traverse(object => { if (object instanceof THREE.Mesh) retainedGeometry.add(object.geometry); });
  retiredWorldGeometry.forEach(geometry => { if (!retainedGeometry.has(geometry)) geometry.dispose(); });

  // The stop request is intentionally absent from all machinery conditions.
  function update({ chapter, time, settle, resourceElapsed }: HomeWorldFrame) {
    const entry = THREE.MathUtils.clamp(settle, 0, 1);
    m.lampInside.emissiveIntensity = chapter === 4 ? THREE.MathUtils.lerp(.65, .035, interval(entry, 0, .6)) : .65;
    helpful.visible = chapter >= 1;
    const usefulEntry = chapter === 1 ? entry : 1;
    workshop.position.y = (1 - interval(usefulEntry, 0, .25)) * 2.2;
    const placement = interval(usefulEntry, .05, .73);
    panel.position.lerpVectors(panelStart, panelFinal, placement);
    panel.rotation.x = THREE.MathUtils.lerp(.28, .691, placement);
    solarMounts.visible = placement > .98;
    const release = interval(usefulEntry, .76, 1);
    const panelNormal = point(0, Math.cos(panel.rotation.x), Math.sin(panel.rotation.x));
    const wrist = panel.position.clone().addScaledVector(panelNormal, .19 + release * .28);
    wrist.x += release * .32;
    const elbow = chapter >= 2 ? point(.4, 1.15, -7.8) : point(.03 + release * .08, 3.22 - placement * .24, -7.9);
    // Its useful installation is finished. Fold the actual joints back to
    // the base, clearing the living channel behind them for the resource shot.
    if (chapter >= 2) wrist.set(.65, .9, -7.8);
    setLink(upper, shoulder, elbow, .13); setLink(lower, elbow, wrist, .105);
    setLink(piston, shoulder.clone().add(point(.1, .12, 0)), elbow.clone().add(point(.03, -.37, 0)), .037);
    elbowJoint.position.copy(elbow); wristJoint.position.copy(wrist); gripper.position.copy(wrist); gripper.rotation.x = panel.rotation.x;
    for (const model of machines) {
      model.group.visible = chapter >= model.chapter;
      if (!model.group.visible) continue;
      const progress = chapter === model.chapter ? entry : 1;
      for (const part of model.parts) {
        const assembled = interval(progress, part.order * .71, part.order * .71 + .28);
        part.group.visible = assembled > .001;
        part.group.position.copy(part.base);
        part.group.position.y += (1 - assembled) * (4.4 + part.order * 2.2);
        part.group.rotation.y = (1 - assembled) * .12;
      }
      for (const fan of model.fans) fan.rotation.y = time * (1.4 + model.phase);
      for (let i = 0; i < model.pistons.length; i++) {
        const pistonPart = model.pistons[i];
        pistonPart.mesh.position.y = pistonPart.y + Math.sin(time * 1.8 + i + model.phase) * .07;
      }
    }
    industrial.visible = chapter >= 2;
    // Water has its own authored chapter instant, supplied by the renderer's
    // retained camera/acting clock. Assembly, cargo and fans keep using their
    // existing clocks. The 1.7 s cut must arrive before the taking begins.
    const waterTime = typeof resourceElapsed === 'number' && Number.isFinite(resourceElapsed) ? Math.max(0, resourceElapsed) : chapter === 2 ? entry * 5.2 : 5.2;
    const takeover = chapter === 2 || chapter === 3 ? interval(waterTime, 1.9, 4.5) : chapter >= 4 ? 1 : 0;
    industrial.position.y = chapter === 2 ? (1 - interval(entry, 0, .3)) * 3 : 0;
    downstreamMaterial.color.copy(m.water.color).lerp(new THREE.Color(0x5e7062), takeover * .82);
    downstreamMaterial.roughness = .22 + takeover * .65;
    setDownstreamWater(takeover);
    for (const ripple of ripples) {
      const t = (ripple.offset + time * .035) % 1;
      ripple.mesh.position.copy(ripple.curve.getPoint(t)).y += .159 - (ripple.lower ? takeover * .14 : 0);
      ripple.mesh.visible = !ripple.lower || takeover < .95;
      const direction = ripple.curve.getTangent(t);
      ripple.mesh.rotation.z = Math.atan2(direction.x, direction.z);
    }
    pumpWheel.rotation.z = time * 1.8;
    for (const roller of rollers) roller.rotation.y = time * 2.1;
    const manufacture = homeManufacture(time);
    pressHead.position.y = manufacture.headY;
    ramRod.scale.y = 2.03 - manufacture.headY; ramRod.position.y = ramRod.scale.y / 2;
    for (const rod of guideRods) { rod.scale.y = 2.03 - manufacture.headY; rod.position.y = rod.scale.y / 2; }
    carriedHousing.visible = manufacture.carriedCapVisible;
    carriedHousing.position.z = manufacture.capFeedZ;
    feedGate.position.y = 1.51 - manufacture.feedGateOpen * .98;
    for (let i = 0; i < pressJaws.length; i++) pressJaws[i].position.x = (i === 0 ? -1 : 1) * (.39 + manufacture.jawOpen * .12);
    for (let i = 0; i < cargo.length; i++) {
      cargo[i].position.x = manufacture.slots[i].x + press.position.x;
      cargo[i].visible = Math.abs(cargo[i].position.x) < 5.2;
      completedHousings[i].visible = manufacture.slots[i].finished;
    }
    craneJib.rotation.y = Math.sin(time * .15) * .15;
    trolley.position.x = 1.7 + Math.sin(time * .23) * .75;
    const cableLength = 1.4 + (Math.sin(time * .45) + 1) * .48;
    cable.scale.y = cableLength; cable.position.y = -cableLength / 2 - .1;
    craneLoad.position.y = -cableLength - .68;
    craneLoad.rotation.y = Math.sin(time * .26) * .1;
    // Small, slow living motion gives the opening chapter room to breathe.
    for (let i = 0; i < treeCrowns.length; i++) treeCrowns[i].rotation.z = Math.sin(time * .55 + i) * .012;
    for (let i = 0; i < plantLeaves.length; i++) plantLeaves[i].rotation.x = -.2 + Math.sin(time * .6 + i * .7) * .018;
    curtain.rotation.y = Math.sin(time * .3) * .004;
    clockMinute.rotation.z = -time * .00012;
  }

  update({ chapter: 0, time: 0, settle: 1, stopRequested: false });
  return { group, update };
}
