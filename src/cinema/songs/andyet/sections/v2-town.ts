import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { brassMat, ivoryMat } from './v2-world.ts';
import { townTexture, predictBubble } from './v2-paper.ts';
import { V2 } from '../copy.ts';

/**
 * Shots 6–7 of verse 2: THE BOARD-GAME TOWN.
 *
 *  predict  "Predict: know the yellow light's about to appear". Book, Ch. 1:
 *           "If you're driving to the airport, your brain is succeeding at the
 *           task of prediction whenever you anticipate a light turning yellow."
 *           A toy car rolls toward a brass traffic light; its thought bubble
 *           shows YELLOW while the real light is still green; on "appear" the
 *           real light turns yellow and the guess is scored against reality.
 *  routes   "Steer: find the road to the airport". Book: steering "finds a
 *           pattern of street-turns such that you wind up at the airport". Seen
 *           from above, dozens of routes fan out through the streets, almost all
 *           dead ends; one lights all the way to AIRPORT.
 *
 * Coordinates are local to the town (streets every STEP; x east, z south).
 */

export const STEP = 0.4;
const N = 7;
const HALF = ((N - 1) / 2) * STEP;
const STREET_W = 0.085;
export const LANE_Z = 0.4 + 0.022;
export const LIGHT_AT = new THREE.Vector3(0.075, 0, 0.5);
const LIGHT_S = 1.5;
/** the least distance between two buildings' centres, along either axis (a house is 0.06 x 0.058) */
const BUILDING_GAP = 0.07;
/** no hotel on the camera's side of the lane, this deep and along this stretch of the car's run */
const HOTEL_CLEAR = { z: 0.32, x: [-1.3, 0.2] };
export const AIRPORT_AT = new THREE.Vector3(HALF + 0.32, 0, -HALF - 0.32);

export interface TownPose {
  t: number;
  /** car position along the lane (x) */
  carX: number;
  /** the real light: 0 green, 1 yellow */
  light: number;
  /** bubble pops in 0..1; its yellow lamp lights 0..1 */
  bubble: number;
  guess: number;
  /** the dashed check line from the guess to the real lamp 0..1 */
  check: number;
  /** routes: fan drawn 0..1; the good route lit 0..1; dead routes fade 0..1 */
  fan: number;
  good: number;
  fade: number;
  /** show the routes */
  routes: boolean;
}
export interface Town {
  root: THREE.Group;
  pose(p: TownPose): void;
  car: THREE.Group;
  bubble: THREE.Group;
  /** world-local anchors */
  lamp(k: number): THREE.Vector3;
  guessLamp(): THREE.Vector3;
  deadEnds: THREE.Vector3[];
}

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
const node = (i: number, j: number) => new THREE.Vector3(-HALF + i * STEP, 0, -HALF + j * STEP);

/** routes through the street grid: a fan of self-avoiding walks from the light's corner, and the one that gets there */
function makeRoutes() {
  const r = rng(91);
  const start: [number, number] = [3, 4];
  const good: [number, number][] = [[3, 4], [4, 4], [4, 3], [5, 3], [5, 2], [5, 1], [6, 1], [6, 0]];
  const walks: [number, number][][] = [];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let w = 0; w < 44; w++) {
    const path: [number, number][] = [start];
    const seen = new Set([start.join(',')]);
    const len = 3 + Math.floor(r() * 8);
    for (let s = 0; s < len; s++) {
      const [ci, cj] = path[path.length - 1];
      const opts = dirs.map(([di, dj]) => [ci + di, cj + dj] as [number, number]).filter(([i, j]) => i >= 0 && j >= 0 && i < N && j < N && !seen.has(`${i},${j}`));
      if (!opts.length) break;
      const nx = opts[Math.floor(r() * opts.length)];
      if (nx[0] === 6 && nx[1] === 0) break;
      path.push(nx);
      seen.add(nx.join(','));
    }
    if (path.length > 2) walks.push(path);
  }
  return { walks, good };
}

/** a flat ribbon along a polyline, with per-vertex arc-length fraction `u` */
function ribbon(pts: THREE.Vector3[], width: number, y: number) {
  const pos: number[] = [];
  const uu: number[] = [];
  const idx: number[] = [];
  let total = 0;
  const L: number[] = [0];
  for (let i = 1; i < pts.length; i++) {
    total += pts[i].distanceTo(pts[i - 1]);
    L.push(total);
  }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const d = b.clone().sub(a).setY(0).normalize();
    const nrm = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(width / 2);
    pos.push(pts[i].x + nrm.x, y, pts[i].z + nrm.z, pts[i].x - nrm.x, y, pts[i].z - nrm.z);
    uu.push(L[i] / total, L[i] / total);
    if (i > 0) {
      const k = i * 2;
      idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('u', new THREE.Float32BufferAttribute(uu, 1));
  g.setIndex(idx);
  return { g, length: total };
}

export function buildTown(): Town {
  const root = new THREE.Group();
  root.name = 'v2-town';
  const map = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF * 2 + 1.2, HALF * 2 + 1.2).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: townTexture({ size: HALF * 2 + 1.2, n: N, step: STEP, streetW: STREET_W, names: V2.town.streets }),
      transparent: true,
      depthWrite: false,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  map.position.y = 0.0007;
  map.receiveShadow = true;
  root.add(map);

  // houses: ivory game houses with dark roofs; a few brass "hotels"
  const houseGeo = mergeGeometries([
    new THREE.BoxGeometry(0.06, 0.04, 0.05).translate(0, 0.02, 0).toNonIndexed(),
    (() => {
      const s = new THREE.Shape();
      s.moveTo(-0.034, 0);
      s.lineTo(0.034, 0);
      s.lineTo(0, 0.03);
      s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: 0.056, bevelEnabled: false }).translate(0, 0.04, -0.028);
    })(),
  ]);
  const roofGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.036, 0);
    s.lineTo(0.036, 0);
    s.lineTo(0, 0.032);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.058, bevelEnabled: false }).translate(0, 0.0395, -0.029);
  })();
  const r = rng(5);
  const spots: { x: number; z: number; rot: number; hotel: boolean }[] = [];
  for (let i = 0; i < N - 1; i++)
    for (let j = 0; j < N - 1; j++) {
      const cx = -HALF + (i + 0.5) * STEP, cz = -HALF + (j + 0.5) * STEP;
      const n = 2 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const side = Math.floor(r() * 4);
        const off = (r() - 0.5) * 0.18;
        const e = 0.1;
        const x = cx + (side === 0 ? e : side === 1 ? -e : off), z = cz + (side === 2 ? e : side === 3 ? -e : off);
        spots.push({ x, z, rot: [Math.PI / 2, -Math.PI / 2, 0, Math.PI][side], hotel: r() < 0.12 });
      }
    }
  // no two buildings share ground (26 pairs of the random spots interpenetrated: double roofs, a hotel through a house), and
  // no tall hotel stands between the chase camera and the car (one hid the car and lay under the read-along, 103.3-103.7)
  const kept: typeof spots = [];
  for (const s of spots) {
    if (kept.some((o) => Math.abs(o.x - s.x) < BUILDING_GAP && Math.abs(o.z - s.z) < BUILDING_GAP)) continue;
    if (s.hotel && s.z > LANE_Z && s.z < LANE_Z + HOTEL_CLEAR.z && s.x > HOTEL_CLEAR.x[0] && s.x < HOTEL_CLEAR.x[1]) continue;
    kept.push(s);
  }
  const houses = kept.filter((s) => !s.hotel);
  const hotels = kept.filter((s) => s.hotel);
  const hMesh = new THREE.InstancedMesh(houseGeo, ivoryMat(0xe8dfc9, 0.5), houses.length);
  // the roofs: lacquered walnut (a wooden game's houses), so the raking key catches their gables from the 3/4 crane
  const rMesh = new THREE.InstancedMesh(roofGeo, new THREE.MeshPhysicalMaterial({ color: 0x6a3c22, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3 }), houses.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  houses.forEach((s, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.rot);
    m4.compose(new THREE.Vector3(s.x, 0, s.z), q, new THREE.Vector3(1, 1, 1));
    hMesh.setMatrixAt(i, m4);
    rMesh.setMatrixAt(i, m4);
  });
  hMesh.castShadow = rMesh.castShadow = true;
  hMesh.receiveShadow = true;
  root.add(hMesh, rMesh);
  const hotelMesh = new THREE.InstancedMesh(new RoundedBoxGeometry(0.05, 0.085, 0.045, 2, 0.004).translate(0, 0.0425, 0), brassMat(0.35, 0xb88f4c), hotels.length);
  hotels.forEach((s, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.rot);
    m4.compose(new THREE.Vector3(s.x, 0, s.z), q, new THREE.Vector3(1, 1, 1));
    hotelMesh.setMatrixAt(i, m4);
  });
  hotelMesh.castShadow = true;
  root.add(hotelMesh);

  // the toy car: lacquered body, ivory cabin glass, brass hubs
  const car = new THREE.Group();
  const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x1b2f5c, roughness: 0.25, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.022, 0.038, 4, 0.009), lacquer);
  body.position.y = 0.021;
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(0.042, 0.022, 0.033, 4, 0.009), lacquer);
  cabin.position.set(-0.006, 0.038, 0);
  const glass = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.014, 0.034, 3, 0.006), new THREE.MeshStandardMaterial({ color: 0xc9d6ea, roughness: 0.08, metalness: 0.6 }));
  glass.position.set(-0.006, 0.039, 0);
  car.add(body, cabin, glass);
  const wheelGeo = new THREE.CylinderGeometry(0.0095, 0.0095, 0.008, 20).rotateX(Math.PI / 2);
  const tyre = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.7 });
  const hub = brassMat(0.3);
  for (const [x, z] of [[0.026, 0.018], [-0.026, 0.018], [0.026, -0.018], [-0.026, -0.018]]) {
    const w = new THREE.Mesh(wheelGeo, tyre);
    w.position.set(x, 0.0095, z);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.0085, 10).rotateX(Math.PI / 2), hub);
    h.position.copy(w.position);
    car.add(w, h);
  }
  const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.92, 0.75).multiplyScalar(3) });
  for (const z of [0.012, -0.012]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), lampMat);
    hl.position.set(0.04, 0.022, z);
    car.add(hl);
  }
  car.traverse((o) => ((o as THREE.Mesh).castShadow = true));
  root.add(car);

  // the traffic light: brass pole and arm, black housing, three lamps facing the car (-x)
  const lightG = new THREE.Group();
  lightG.position.copy(LIGHT_AT);
  lightG.scale.setScalar(LIGHT_S);
  root.add(lightG);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.006, 0.2, 12).translate(0, 0.1, 0), brassMat(0.32));
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.07, 8).rotateX(Math.PI / 2).translate(0, 0.19, -0.035), brassMat(0.32));
  const housing = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.062, 0.022, 2, 0.004), new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 0.45 }));
  housing.position.set(0, 0.165, -0.068);
  housing.castShadow = true;
  lightG.add(pole, arm, housing);
  const lampCols = [new THREE.Color(1.0, 0.18, 0.12), new THREE.Color(1.0, 0.68, 0.12), new THREE.Color(0.2, 1.0, 0.45)];
  const lamps = lampCols.map((col, k) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 16, 10, 0, Math.PI), new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.06), emissive: col, emissiveIntensity: 0, roughness: 0.2 }));
    m.rotation.y = -Math.PI / 2;
    m.position.set(-0.011, 0.185 - k * 0.02, -0.068);
    lightG.add(m);
    return m;
  });
  const visors = [0, 1, 2].map((k) => {
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.008, 16, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x15120f, side: THREE.DoubleSide }));
    v.position.set(-0.014, 0.185 - k * 0.02, -0.068);
    lightG.add(v);
    return v;
  });
  void visors;

  // the bubble: rides above the car
  const BB = predictBubble(V2.town.bubble);
  const bubble = new THREE.Group();
  root.add(bubble);
  const BW = 0.2, BH = BW / BB.aspect;
  const bubbleMat = new THREE.MeshStandardMaterial({ map: BB.map, emissiveMap: BB.glow, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0, transparent: true, alphaTest: 0.02, roughness: 0.85, side: THREE.DoubleSide });
  const bubblePlane = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), bubbleMat);
  bubblePlane.castShadow = true;
  bubble.add(bubblePlane);
  const dots = [0, 1].map((i) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.006 + i * 0.004, 12, 8), ivoryMat(0xefe7d6, 0.8));
    root.add(d);
    return d;
  });
  // the dashed check line from the guessed lamp to the real one
  const checkGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]);
  const check = new THREE.Line(checkGeo, new THREE.LineDashedMaterial({ color: new THREE.Color(0.12, 0.25, 0.6), dashSize: 0.01, gapSize: 0.007 }));
  root.add(check);

  // the airport: a little plane and a control tower on the apron
  const airport = new THREE.Group();
  airport.position.copy(AIRPORT_AT);
  airport.rotation.y = Math.PI / 4;
  root.add(airport);
  const ivory = ivoryMat(0xeee6d4, 0.4);
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.09, 6, 12).rotateZ(Math.PI / 2), ivory);
  fus.position.set(-0.05, 0.016, 0.0);
  const wing = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.004, 0.14, 2, 0.002), ivory);
  wing.position.set(-0.05, 0.014, 0);
  const tail = new THREE.Mesh(new RoundedBoxGeometry(0.018, 0.026, 0.004, 2, 0.002), ivory);
  tail.position.set(-0.098, 0.03, 0);
  const tailW = new THREE.Mesh(new RoundedBoxGeometry(0.014, 0.003, 0.05, 2, 0.0012), ivory);
  tailW.position.set(-0.098, 0.02, 0);
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.12, 12).translate(0, 0.06, 0), ivory);
  tw.position.set(0.09, 0, 0.1);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.022, 12).translate(0, 0.131, 0), new THREE.MeshStandardMaterial({ color: 0x1b2433, emissive: new THREE.Color(0.35, 0.6, 1.0), emissiveIntensity: 0, roughness: 0.2 }));
  cab.position.set(0.09, 0, 0.1);
  airport.add(fus, wing, tail, tailW, tw, cab);
  airport.traverse((o) => ((o as THREE.Mesh).castShadow = true));

  // the routes
  const R = makeRoutes();
  const deadMat = new THREE.ShaderMaterial({
    uniforms: { uFan: { value: 0 }, uFade: { value: 0 } },
    vertexShader: /* glsl */ `attribute float u; attribute float d; varying float vU; varying float vD; void main(){ vU = u; vD = d; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uFan, uFade; varying float vU; varying float vD;
      void main(){ float show = clamp((uFan * 1.6 - vD) * 1.0, 0.0, 1.0); if (vU > show) discard;
        vec3 ink = vec3(0.36, 0.1, 0.06); float a = mix(0.9, 0.3, uFade);
        gl_FragColor = vec4(pow(ink, vec3(2.2)), a); }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const deadGeos: THREE.BufferGeometry[] = [];
  const deadEnds: THREE.Vector3[] = [];
  R.walks.forEach((w, k) => {
    const off = ((k % 7) - 3) * 0.006;
    const pts = w.map(([i, j]) => node(i, j).add(new THREE.Vector3(off, 0, off)));
    // first segment starts at the car's lane
    const rb = ribbon(pts, 0.012, 0.0025 + k * 0.00002);
    const d = new Float32Array(rb.g.getAttribute('u').count).fill((k / R.walks.length) * 0.6);
    rb.g.setAttribute('d', new THREE.BufferAttribute(d, 1));
    deadGeos.push(rb.g);
    deadEnds.push(pts[pts.length - 1].clone());
  });
  const dead = new THREE.Mesh(mergeGeometries(deadGeos), deadMat);
  root.add(dead);
  // ✗ marks at the dead ends
  const xGeo = mergeGeometries([new THREE.BoxGeometry(0.05, 0.001, 0.009).rotateY(Math.PI / 4), new THREE.BoxGeometry(0.05, 0.001, 0.009).rotateY(-Math.PI / 4)]);
  const xMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.1, 0.06), transparent: true, opacity: 0 });
  const xs = new THREE.InstancedMesh(xGeo, xMat, deadEnds.length);
  deadEnds.forEach((p, i) => xs.setMatrixAt(i, m4.makeTranslation(p.x, 0.003, p.z)));
  root.add(xs);
  const goodPts = [new THREE.Vector3(-0.2, 0, LANE_Z), ...R.good.map(([i, j]) => node(i, j)), AIRPORT_AT.clone().add(new THREE.Vector3(-0.08, 0, 0.08))];
  const gr = ribbon(goodPts, 0.02, 0.004);
  const goodMat = new THREE.ShaderMaterial({
    uniforms: { uGood: { value: 0 }, uT: { value: 0 } },
    vertexShader: /* glsl */ `attribute float u; varying float vU; void main(){ vU = u; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uGood, uT; varying float vU;
      void main(){ if (vU > uGood * 1.02) discard; float head = exp(-pow((vU - uGood) * 18.0, 2.0)); float pulse = exp(-pow((fract(vU * 3.0 - uT * 1.2) - 0.5) * 8.0, 2.0));
        gl_FragColor = vec4(vec3(0.24, 0.48, 1.0) * (1.4 + 2.5 * head + 0.8 * pulse), 1.0); }`,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const goodRoute = new THREE.Mesh(gr.g, goodMat);
  root.add(goodRoute);

  const tmp = new THREE.Vector3();
  const pose = (p: TownPose) => {
    car.position.set(p.carX, 0, LANE_Z);
    car.rotation.y = 0;
    // a touch of brake dive as it slows
    body.rotation.z = -0.03 * p.guess * (1 - p.light);
    // the real light: green until "appear", then yellow
    lamps[2].material.emissiveIntensity = 7 * (1 - p.light);
    lamps[1].material.emissiveIntensity = 8 * p.light;
    lamps[0].material.emissiveIntensity = 0.15;
    // the bubble floats over the car, angled to the camera behind it
    const b = Math.max(0.001, p.bubble);
    bubble.position.set(p.carX - 0.02, 0.15 + 0.006 * Math.sin(p.t * 2.0), LANE_Z - 0.13);
    bubble.rotation.set(-0.12, -Math.PI / 2 + 0.75, 0);
    bubble.scale.setScalar(b);
    bubble.visible = p.bubble > 0.001;
    bubbleMat.emissiveIntensity = 2.4 * p.guess;
    dots.forEach((d, i) => {
      d.position.set(p.carX - 0.01 - i * 0.006, 0.065 + i * 0.03, LANE_Z - 0.03 - i * 0.04);
      d.scale.setScalar(Math.max(0.001, Math.min(1, p.bubble * 3 - i * 0.7)));
      d.visible = p.bubble > 0.01;
    });
    // check line: from the guessed lamp to the real lamp
    root.updateMatrixWorld(true);
    const a = guessLamp();
    const lb = lamp(1);
    tmp.copy(a).lerp(lb, p.check);
    checkGeo.setFromPoints([a, tmp.clone()]);
    check.computeLineDistances();
    check.visible = p.check > 0.001;
    // routes
    dead.visible = xs.visible = goodRoute.visible = p.routes;
    deadMat.uniforms.uFan.value = p.fan;
    deadMat.uniforms.uFade.value = p.fade;
    xMat.opacity = Math.min(1, Math.max(0, p.fan * 1.6 - 0.9)) * (1 - 0.5 * p.fade);
    goodMat.uniforms.uGood.value = p.good;
    goodMat.uniforms.uT.value = p.t;
    (cab.material as THREE.MeshStandardMaterial).emissiveIntensity = 3 * Math.max(0, p.good * 1.2 - 0.2);
  };
  /** the real lamp k (0 red, 1 yellow, 2 green), local to the town */
  function lamp(k: number) {
    return LIGHT_AT.clone().add(new THREE.Vector3(-0.014, 0.185 - k * 0.02, -0.068).multiplyScalar(LIGHT_S));
  }
  /** the yellow lamp drawn in the bubble, local to the town */
  function guessLamp() {
    bubble.updateMatrixWorld(true);
    const local = new THREE.Vector3(BW * (-110 / 768), BH * (-(-120 + 92) / 576), 0.001);
    const w = bubblePlane.localToWorld(local);
    return root.worldToLocal(w);
  }
  return { root, pose, car, bubble, lamp, guessLamp, deadEnds };
}
