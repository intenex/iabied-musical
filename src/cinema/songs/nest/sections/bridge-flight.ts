import * as THREE from 'three';
import { clamp01, seg, smooth, lerp } from '../../../kit/anim.ts';
import { SpaceStars, SkyDome, Sun, Rock, Orbits } from './bridge-space.ts';
import { BlueEarth, DC_LL } from './bridge-earth.ts';
import { llDir } from '../../../heroes/planet.ts';
import type { BridgeTimes } from './bridge-time.ts';

/**
 * THE SPACE SET and its camera (bridge shots B and H, builder E): the flight
 * across the sky to the small yellow star, past planets 1 and 2 to the blue
 * world, number three, down toward the datacenter's blue pinpoint on the dusk
 * side (B); and the little blue world alone in the dark at the end (H).
 *
 * Units: the Sun sits at the origin (radius SUN_R); the planets lie on their
 * orbits in the y = 0 plane, lined up to the +x side so the camera can glide
 * past them in order (1, 2, 3); they're lit from the origin, so a camera on
 * the sun side sees their day sides.
 *
 *   const sp = new Flight(cin.lensUniforms); group.add(sp.group)
 *   sp.pose(t, T, cin, { portrait })     // poses everything and the camera for shot B
 *   sp.poseAlone(t, T, cin, ...)         // shot H
 *   sp.planetsOnScreen(cin)              // HUD: projected planets 1-3 and the sun
 */

// ---------------------------------------------------------------- tweakables
/** the sun's radius (world units) */
export const SUN_R = 10;
/** planets: orbit radius, angle on the orbit (rad), body radius */
export const PLANETS = [
  { r: 30.6, a: 0.2, R: 0.75 },
  { r: 48.1, a: -0.07, R: 1.7 },
  { r: 72.0, a: 0.015, R: 2.2 },
];
/** where the flight starts (far out, the yellow star a point ahead) */
const FLY_FROM = new THREE.Vector3(-34, 12, 330);
/** where the approach ends, beside the sun, on "The" */
const FLY_SUN = new THREE.Vector3(-26, 6.5, 44);
/** the glide past planets 1 and 2 to planet 3 ("The blue world, number three") */
const GLIDE = [new THREE.Vector3(-26, 6.5, 44), new THREE.Vector3(4, 4.5, 33), new THREE.Vector3(30, 2.6, 13), new THREE.Vector3(50, 1.4, 9.5), new THREE.Vector3(65.4, 0.8, 7.6)];
/** the push from planet 3 toward the datacenter's pinpoint (altitude above it, planet radii, at the cut) */
const PUSH_ALT = 0.42;
/** Earth's axis (world, roughly): north leans a little toward -x, -z */
const EARTH_NORTH = new THREE.Vector3(-0.2, 1, -0.1).normalize();
/** where the datacenter sits (world direction from Earth's centre): on the visible disc, just past the dusk line (+x is night) */
const DC_W = new THREE.Vector3(0.1, 0.62, 0.78).normalize();
/** shot H: where the camera looks back from (direction from Earth): the sun behind Earth and well out of frame, a crescent */
const ALONE_DIR = new THREE.Vector3(0.35, 0.2, 0.92).normalize();
/** shot H: the pull back from Earth into the dark (camera distance in Earth radii, start -> end) */
const ALONE_DIST: [number, number] = [5.5, 26];

export class Flight {
  readonly group = new THREE.Group();
  readonly stars: SpaceStars;
  readonly dome: SkyDome;
  readonly sun: Sun;
  readonly rocks: Rock[];
  readonly earth: BlueEarth;
  readonly orbits: Orbits;
  readonly planetPos: THREE.Vector3[];
  readonly earthC: THREE.Vector3;
  readonly earthQ = new THREE.Quaternion();
  /** world point of the datacenter on Earth's surface */
  readonly dcW = new THREE.Vector3();
  private readonly glide: THREE.CatmullRomCurve3;

  constructor(lens: Record<string, THREE.IUniform>) {
    this.dome = new SkyDome(320);
    this.stars = new SpaceStars(lens, 9000, new THREE.Box3(new THREE.Vector3(-170, -120, -160), new THREE.Vector3(220, 130, 380)), 3);
    this.sun = new Sun(SUN_R);
    this.planetPos = PLANETS.map((p) => new THREE.Vector3(Math.cos(p.a) * p.r, 0, Math.sin(p.a) * p.r));
    this.rocks = [new Rock(PLANETS[0].R, 'mercury'), new Rock(PLANETS[1].R, 'venus')];
    this.rocks.forEach((r, i) => r.mesh.position.copy(this.planetPos[i]));
    this.earth = new BlueEarth();
    this.earthC = this.planetPos[2].clone();
    this.orbits = new Orbits(
      PLANETS.map((p) => p.r),
      new THREE.Color(0.93, 0.89, 0.82).multiplyScalar(0.18),
      0.8,
    );
    this.group.add(this.dome.mesh, this.stars.points, this.sun.group, ...this.rocks.map((r) => r.mesh), this.earth.mesh, this.orbits.ribbons.mesh);
    // Earth's orientation: north up (tilted), the datacenter on the visible disc just past the dusk line
    // north sits (90° - latitude) from the datacenter, leaning toward EARTH_NORTH
    const lat = (DC_LL.lat * Math.PI) / 180;
    const dW = DC_W.clone();
    const pn = EARTH_NORTH.clone().sub(dW.clone().multiplyScalar(EARTH_NORTH.dot(dW))).normalize();
    const north = dW.clone().multiplyScalar(Math.sin(lat)).addScaledVector(pn, Math.cos(lat)).normalize();
    const dP = llDir(DC_LL.lon, DC_LL.lat);
    const nP = new THREE.Vector3(0, 1, 0);
    const basis = (n: THREE.Vector3, d: THREE.Vector3) => {
      const x = d.clone().sub(n.clone().multiplyScalar(d.dot(n))).normalize();
      const z = new THREE.Vector3().crossVectors(x, n);
      return new THREE.Matrix4().makeBasis(x, n, z);
    };
    const mW = basis(north, dW);
    const mP = basis(nP, dP);
    this.earthQ.setFromRotationMatrix(mW.multiply(mP.clone().invert()));
    this.glide = new THREE.CatmullRomCurve3(GLIDE, false, 'centripetal', 0.5);
  }

  private poseBodies(t: number, cam: THREE.Camera, o: { sunI?: number; dc?: number; city?: number; orbits?: number[]; orbitsDim?: number }) {
    this.rocks.forEach((r) => (r.mesh.visible = true));
    this.sun.group.visible = true;
    this.sun.update(t, cam, { i: o.sunI ?? 1.0 });
    this.rocks.forEach((r) => r.update(new THREE.Vector3(0, 0, 0)));
    const sunP = new THREE.Vector3(0, 0, 0).sub(this.earthC).normalize().applyQuaternion(this.earthQ.clone().invert());
    this.earth.update({ center: this.earthC, radius: PLANETS[2].R, q: this.earthQ, sun: sunP, t, cloud: 1, vis: 1, atmo: 1, city: o.city ?? 1, dc: o.dc ?? 0 });
    this.earth.world(llDir(DC_LL.lon, DC_LL.lat), 0, this.dcW);
    const d = o.orbitsDim ?? 1;
    // the rings sweep on from each planet's own position
    this.orbits.update(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), o.orbits ?? [0, 0, 0], [d, d, d * 1.3], PLANETS.map((p) => p.a));
  }

  /** shot B: the flight. Returns the HUD state. */
  pose(t: number, T: BridgeTimes, cin: { shot: (p: THREE.Vector3Like, tg: THREE.Vector3Like, o: object) => void; camera: THREE.PerspectiveCamera; portrait: boolean }) {
    const P = cin.portrait;
    let pos: THREE.Vector3;
    let tgt: THREE.Vector3;
    let fov = P ? 62 : 40;
    // 1) the approach: fast off the cut, easing in beside the sun
    const tA0 = T.star - 0.05;
    const tA1 = T.the;
    // 2) the glide past 1 and 2 to 3
    const tG1 = T.threeEnd + 0.05;
    // 3) the push toward the datacenter
    const tP1 = T.growing;
    if (t < tA1) {
      const u = clamp01((t - tA0) / (tA1 - tA0));
      const e = 1 - Math.pow(1 - u, 2.6);
      pos = FLY_FROM.clone().lerp(FLY_SUN, e);
      tgt = new THREE.Vector3(0, 0, 0);
      fov += (1 - e) * (P ? 6 : 4);
    } else if (t < tG1) {
      const u = clamp01((t - tA1) / (tG1 - tA1));
      const e = smooth(u) * 0.75 + u * 0.25;
      pos = this.glide.getPoint(e);
      // look from the sun to planet 1, 2, then hold on 3
      const k = clamp01(e * 1.25);
      const look = [new THREE.Vector3(0, 0, 0), this.planetPos[0], this.planetPos[1], this.earthC, this.earthC];
      const f = k * (look.length - 1);
      const i = Math.min(look.length - 2, Math.floor(f));
      const w = smooth(f - i);
      tgt = look[i].clone().lerp(look[i + 1], w);
    } else {
      const u = clamp01((t - tG1) / (tP1 - tG1));
      const e = u * u * (3 - 2 * u) * 0.6 + u * u * 0.4;
      const end = this.earth.world(llDir(DC_LL.lon, DC_LL.lat), PUSH_ALT);
      const start = GLIDE[GLIDE.length - 1];
      pos = start.clone().lerp(end, e);
      const dcPt = this.earth.world(llDir(DC_LL.lon, DC_LL.lat), 0);
      tgt = this.earthC.clone().lerp(dcPt, smooth(u * 1.4));
      fov = lerp(fov, P ? 56 : 36, e);
    }
    cin.shot(pos, tgt, { fov, aperture: 0, focus: pos.distanceTo(tgt) });
    const cam = cin.camera;
    this.dome.follow(pos);
    const orbitsOn = [seg(t, T.the - 0.1, T.world + 0.5), seg(t, T.world, T.number + 0.4), seg(t, T.number + 0.1, T.three + 0.5)];
    this.poseBodies(t, cam, { dc: seg(t, T.threeEnd - 0.2, T.threeEnd + 0.4), orbits: orbitsOn, orbitsDim: 1 - seg(t, T.threeEnd, T.threeEnd + 0.6) });
    return { pos, tgt };
  }

  /** shot H: the little blue world alone in the dark */
  poseAlone(t: number, t0: number, t1: number, cin: { shot: (p: THREE.Vector3Like, tg: THREE.Vector3Like, o: object) => void; camera: THREE.PerspectiveCamera; portrait: boolean }) {
    const u = clamp01((t - t0) / (t1 - t0));
    const e = 1 - Math.pow(1 - u, 2.2);
    const R = PLANETS[2].R;
    const dist = lerp(ALONE_DIST[0], ALONE_DIST[1], e) * R;
    // from behind the dusk line: a blue crescent and the night's lights, the sun out of frame behind it
    const dir = ALONE_DIR.clone();
    const pos = this.earthC.clone().addScaledVector(dir, dist);
    const tgt = this.earthC.clone().add(new THREE.Vector3(0, -R * 0.15 * (1 - e), 0));
    cin.shot(pos, tgt, { fov: cin.portrait ? 50 : 32, aperture: 0, focus: dist });
    this.dome.follow(pos);
    this.poseBodies(t, cin.camera, { dc: 1, orbits: [0, 0, 0] });
    // alone: no other planet in the dark with it
    this.rocks.forEach((r) => (r.mesh.visible = false));
    this.sun.group.visible = false;
  }
}
