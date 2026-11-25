import * as THREE from 'three';
import { clamp01, seg, smooth, lerp } from '../../../kit/anim.ts';
import { easeIO, minJerk as minJerkF } from '../../../kit/motion.ts';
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
/** the sun's size at the start of the approach (a fraction of SUN_R): a little star that becomes the Sun as we near it */
const SUN_START = 0.18;
/** where the flight starts (far out, the yellow star a point ahead) */
const FLY_FROM = new THREE.Vector3(-34, 12, 330);
/** 9:16 starts nearer (the tall frame's edges magnify the dolly: it read as a whip from 330) */
const FLY_FROM_P = new THREE.Vector3(-33, 11.5, 200);
/** where the approach ends, beside the sun, on "The" */
const FLY_SUN = new THREE.Vector3(-26, 6.5, 44);
/** the glide past planets 1 and 2 to planet 3 ("The blue world, number three") */
const GLIDE = [new THREE.Vector3(-26, 6.5, 44), new THREE.Vector3(2, 6, 40), new THREE.Vector3(28, 4.5, 33), new THREE.Vector3(50, 2.6, 22), new THREE.Vector3(65.4, 0.8, 7.6)];
/** the hairline orbit rings' brightness (0 = off; the planets' count tags carry "number three") */
const ORBITS_DIM = 0;
/** the push from planet 3 toward the datacenter's pinpoint (altitude above it, planet radii, at the cut) */
const PUSH_ALT = 0.75;
/** the approach's ease (in, out powers): out of rest at the cut, a long soft arrival beside the sun */
const APPROACH_EASE: [number, number] = [1.3, 2.6];
/** B1 with bridge.ts ONE_CUT (the read-along stays high through the approach): the aim sits this far (m) above the
 *  sun's centre in 16:9, so the grown Sun and its prominences stay clear under the line (0 = centred, as before) */
const B1_AIM_UP = 2.4;
/** B2: the cut to the wide of the inner system comes this long before "The"; the wide's camera (a slow drift
 *  from → to), its aim and fov, landscape / portrait */
const SYS_CUT_LEAD = 0.08;
const SYS_CAM = {
  l: { from: new THREE.Vector3(30, 16, 66), to: new THREE.Vector3(36, 13, 58), tgt: new THREE.Vector3(38, -2, 0), fov: 44 },
  p: { from: new THREE.Vector3(40, 42, 128), to: new THREE.Vector3(42, 38, 118), tgt: new THREE.Vector3(40, -2, 4), fov: 64 },
};
/** B3: the cut to the blue world comes this long after "three" ends; where the push starts (from the datacenter's
 *  point: degrees of longitude/latitude off it, altitude in Earth radii) */
const PUSH_CUT = 0.05;
const PUSH_FROM = { lon: -25, lat: -8, alt: 2.6, altP: 1.9 };
/** the push to the datacenter's ease */
const PUSH_EASE: [number, number] = [1.8, 2.2];
/** shot H's pull back from the Earth: its ease (in, out powers) */
const ALONE_EASE: [number, number] = [1.4, 2.4];
/** Earth's axis (world, roughly): north leans a little toward -x, -z */
const EARTH_NORTH = new THREE.Vector3(-0.2, 1, -0.1).normalize();
/** where the datacenter sits (world direction from Earth's centre): on the visible disc, just past the dusk line (+x is night) */
const DC_W = new THREE.Vector3(0.1, 0.62, 0.78).normalize();
/** shot H: where the camera looks back from (direction from Earth): the sun behind Earth and well out of frame, a crescent.
 *  It was (-0.05, 0.25, 0.97), side-on to the sun: a half-lit disc (a stock globe), not the crescent the board asks for;
 *  now ~125° from the sun: a thin sunlit crescent on the left, the night side with its lights and the one blue pinpoint
 *  (the datacenter, DC_W, stays on the visible night side) */
const ALONE: Record<string, number> = { dx: 0.58, dy: 0.28, dz: 0.76, tilt: 0.55, off: -0.15, band: 1.1 };
/** shot H: the Milky Way's plane turned so its band crosses the frame behind Earth, rising to the right (`tilt` rad from
 *  level, `off` how far its middle passes from Earth, `band` its brightness × the dome's): the pale blue dot against the
 *  galaxy, still alone in the dark (look-dev: `?cnalone=dx=0.58;dy=0.28;dz=0.76;tilt=0.55;off=-0.15;band=1.1`) */
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnalone') : null;
  if (q) for (const kv of q.split(';')) if (kv.split('=')[0] in ALONE) ALONE[kv.split('=')[0]] = Number(kv.split('=')[1]);
}
const ALONE_DIR = new THREE.Vector3(ALONE.dx, ALONE.dy, ALONE.dz).normalize();
/** shot B (B1 the approach, B2 the inner system): the Milky Way's plane turned so a faint band lies behind the system,
 *  rising to the right (`tilt` rad from level, `off` how far its middle passes from the frame's centre, `band` × the
 *  dome's brightness), fixed per sub-shot from that shot's resting view (the arrival's look at the sun; B2's aim), so
 *  the sky never turns with the camera. It was a plain star field, the system a diagram on black (critic-l w2 #3).
 *  `orbits`: B2's hairline orbit rings (× ORBITS_DIM's role; the third ring × 1.3 already), catching the sun's glow.
 *  Look-dev `?cnsysband=tilt=0.4;off=-0.12;band=1.1;orbits=0.4`; `band=0;orbits=0` ≈ before */
const SYS_BAND: Record<string, number> = { tilt: 0.4, off: -0.12, band: 1.1, orbits: 0.4 };
/** B2: on "three" the blue world's orbit ring warms from the cool hairline to ember (the counting made visible as light):
 *  a warm ring of its own (`rgb` linear, `k` its brightness × B2's orbit dim) cross-fades in over [`at`, `at` + `rise`] s
 *  from "three"'s start while the cool ring fades out. Look-dev `?cnring3=k=…;at=…;rise=…` (`k=0` = before) */
const RING3: { rgb: [number, number, number]; k: number; at: number; rise: number } = { rgb: [1.0, 0.58, 0.26], k: 1.8, at: -0.05, rise: 0.4 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnring3') : null;
  if (q) for (const kv of q.split(';')) { const [k, v] = kv.split('='); if (k === 'k' || k === 'at' || k === 'rise') RING3[k] = Number(v); }
}
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnsysband') : null;
  if (q) for (const kv of q.split(';')) if (kv.split('=')[0] in SYS_BAND) SYS_BAND[kv.split('=')[0]] = Number(kv.split('=')[1]);
}
/** the band's plane normal for a view looking along `f`: rising to the right at `tilt`, its middle `off` from the centre */
function bandFor(f0: THREE.Vector3, tilt: number, off: number) {
  const f = f0.clone().normalize();
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(r, f);
  return r.multiplyScalar(-Math.sin(tilt)).addScaledVector(up, Math.cos(tilt)).addScaledVector(f, off).normalize();
}
/** the dome's Milky Way plane everywhere else (bridge-space.ts SkyDome's default) */
const BAND_DEFAULT = new THREE.Vector3(0.3, 0.82, -0.48).normalize();
/** shot H: the pull back from Earth into the dark (camera distance in Earth radii, start -> end) */
const ALONE_DIST: [number, number] = [5.5, 20];

export class Flight {
  readonly group = new THREE.Group();
  readonly stars: SpaceStars;
  readonly dome: SkyDome;
  readonly sun: Sun;
  readonly rocks: Rock[];
  readonly earth: BlueEarth;
  readonly orbits: Orbits;
  /** the blue world's ring in ember (RING3), for the warm cross-fade on "three" */
  readonly ring3: Orbits;
  readonly planetPos: THREE.Vector3[];
  readonly earthC: THREE.Vector3;
  readonly earthQ = new THREE.Quaternion();
  /** world point of the datacenter on Earth's surface */
  readonly dcW = new THREE.Vector3();
  private readonly glide: THREE.CatmullRomCurve3;
  /** the sun's current scale (the approach grows it from a little star) */
  sunScale = 1;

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
    this.ring3 = new Orbits([PLANETS[2].r], new THREE.Color(...RING3.rgb).multiplyScalar(0.18), 0.8);
    this.group.add(this.dome.mesh, this.stars.points, this.sun.group, ...this.rocks.map((r) => r.mesh), this.earth.mesh, this.orbits.ribbons.mesh, this.ring3.ribbons.mesh);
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

  private poseBodies(t: number, cam: THREE.Camera, o: { sunI?: number; dc?: number; city?: number; orbits?: number[]; orbitsDim?: number; warm3?: number }) {
    this.rocks.forEach((r) => (r.mesh.visible = true));
    this.sun.group.visible = true;
    this.sun.update(t, cam, { i: o.sunI ?? 1.0 });
    this.sun.group.scale.setScalar(this.sunScale);
    this.rocks.forEach((r, i) => r.update(new THREE.Vector3(0, 0, 0), i === 1 ? 0.55 : 0.8));
    const sunP = new THREE.Vector3(0, 0, 0).sub(this.earthC).normalize().applyQuaternion(this.earthQ.clone().invert());
    this.earth.update({ center: this.earthC, radius: PLANETS[2].R, q: this.earthQ, sun: sunP, t, cloud: 1, vis: 1, atmo: 1, city: o.city ?? 1, dc: o.dc ?? 0 });
    this.earth.world(llDir(DC_LL.lon, DC_LL.lat), 0, this.dcW);
    const d = o.orbitsDim ?? 1;
    // the rings sweep on from each planet's own position
    const w3 = o.warm3 ?? 0;
    this.orbits.update(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), o.orbits ?? [0, 0, 0], [d, d, d * 1.3 * (1 - w3)], PLANETS.map((p) => p.a));
    this.ring3.update(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), [w3 > 0 ? (o.orbits ?? [0, 0, 0])[2] : 0], [d * 1.3 * RING3.k * w3], [PLANETS[2].a]);
  }

  /**
   * shot B: the flight, as three calm shots picked on the FRAME's time (`frameT`): B1 the approach, easing in
   * beside the sun (lands at rest on "The"); B2 a cut to a wide of the inner system, the camera drifting slowly
   * while planets 1, 2 and the blue world are counted on their words; B3 a cut after "three" to the blue world,
   * a slow push to the datacenter's pinpoint, landing at rest on "growing". (It was one flight that whipped its
   * look to each planet on its word: up to 351 px/frame, then 83-118 after a first calming.)
   */
  pose(t: number, T: BridgeTimes, cin: { shot: (p: THREE.Vector3Like, tg: THREE.Vector3Like, o: object) => void; camera: THREE.PerspectiveCamera; portrait: boolean }, frameT = t, from?: number) {
    const P = cin.portrait;
    let pos: THREE.Vector3;
    let tgt: THREE.Vector3;
    let fov = P ? 62 : 40;
    // (`from`: bridge.ts ONE_CUT starts the approach at its cut on "little" instead of on "star?")
    const tA0 = from ?? T.star - 0.05;
    const tA1 = T.the - SYS_CUT_LEAD;
    const tG1 = T.threeEnd + PUSH_CUT;
    const tP1 = T.growing;
    if (frameT < tA1) {
      const u = clamp01((t - tA0) / (tA1 - tA0));
      // out of rest, a long soft arrival beside the sun, looking at it
      const e = easeIO(u, APPROACH_EASE[0], APPROACH_EASE[1]);
      pos = (P ? FLY_FROM_P : FLY_FROM).clone().lerp(FLY_SUN, e);
      tgt = new THREE.Vector3(0, from !== undefined && !P ? B1_AIM_UP : 0, 0);
      this.sunScale = SUN_START + (1 - SUN_START) * smooth(u * 1.15);
      fov += (1 - e) * (P ? 6 : 4);
    } else if (frameT < tG1) {
      // the inner system from above and behind: the sun at the left, planets 1, 2, 3 across the frame
      this.sunScale = 1;
      const u = minJerkF(seg(t, tA1, tG1));
      const S = P ? SYS_CAM.p : SYS_CAM.l;
      pos = S.from.clone().lerp(S.to, u);
      tgt = S.tgt.clone();
      fov = S.fov;
    } else {
      const u = clamp01((t - tG1) / (tP1 - tG1));
      const e = easeIO(u, PUSH_EASE[0], PUSH_EASE[1]);
      const end = this.earth.world(llDir(DC_LL.lon, DC_LL.lat), PUSH_ALT);
      const start = this.earth.world(llDir(DC_LL.lon + PUSH_FROM.lon, DC_LL.lat + PUSH_FROM.lat), P ? PUSH_FROM.altP : PUSH_FROM.alt);
      pos = start.clone().lerp(end, e);
      const dcPt = this.earth.world(llDir(DC_LL.lon, DC_LL.lat), 0);
      tgt = this.earthC.clone().lerp(dcPt, smooth(u) * 0.85 + 0.15);
      fov = P ? 56 : 36;
    }
    cin.shot(pos, tgt, { fov, aperture: 0, focus: pos.distanceTo(tgt) });
    const cam = cin.camera;
    this.dome.follow(pos);
    // B1 / B2: the Milky Way's band behind the system (SYS_BAND), fixed per sub-shot; B3 the dome's default
    const inB2 = frameT >= tA1 && frameT < tG1;
    if (frameT < tG1 && SYS_BAND.band > 0) {
      const S = P ? SYS_CAM.p : SYS_CAM.l;
      const look = inB2 ? S.tgt.clone().sub(S.to) : FLY_SUN.clone().negate();
      this.dome.mat.uniforms.uBand.value.copy(bandFor(look, SYS_BAND.tilt, SYS_BAND.off));
      this.dome.mat.uniforms.uI.value = SYS_BAND.band;
    } else {
      this.dome.mat.uniforms.uBand.value.copy(BAND_DEFAULT);
      this.dome.mat.uniforms.uI.value = 1;
    }
    const orbitsOn = [seg(t, T.the - 0.1, T.world + 0.5), seg(t, T.world, T.number + 0.4), seg(t, T.number + 0.1, T.three + 0.5)];
    const dim = inB2 ? Math.max(ORBITS_DIM, SYS_BAND.orbits) : ORBITS_DIM;
    const warm3 = inB2 ? smooth(seg(t, T.three + RING3.at, T.three + RING3.at + RING3.rise)) : 0;
    this.poseBodies(t, cam, { dc: seg(t, T.threeEnd - 0.2, T.threeEnd + 0.4), orbits: orbitsOn, orbitsDim: dim * (1 - seg(t, T.threeEnd, T.threeEnd + 0.6)), warm3 });
    return { pos, tgt };
  }

  /** when B cuts from the wide of the system to the blue world (B3) */
  earthCut(T: BridgeTimes) {
    return T.threeEnd + PUSH_CUT;
  }

  /** shot H: the little blue world alone in the dark */
  /** the projected radius (design px) of planet i (2 = Earth) */
  screenRadius(i: number, cin: { camera: THREE.PerspectiveCamera; H: number }) {
    const c = i === 2 ? this.earthC : this.planetPos[i];
    const d = cin.camera.position.distanceTo(c);
    return (PLANETS[i].R / (d * Math.tan(THREE.MathUtils.degToRad(cin.camera.fov) / 2))) * (cin.H / 2);
  }

  poseAlone(t: number, t0: number, t1: number, cin: { shot: (p: THREE.Vector3Like, tg: THREE.Vector3Like, o: object) => void; camera: THREE.PerspectiveCamera; portrait: boolean }) {
    const u = clamp01((t - t0) / (t1 - t0));
    // out of rest (it started at full speed on the cut: a one-frame pop), a long soft pull back
    const e = easeIO(u, ALONE_EASE[0], ALONE_EASE[1]);
    const R = PLANETS[2].R;
    this.sunScale = 1;
    const dist = lerp(ALONE_DIST[0], ALONE_DIST[1], e) * R;
    // from behind the dusk line: a blue crescent and the night's lights, the sun out of frame behind it
    const dir = ALONE_DIR.clone();
    const pos = this.earthC.clone().addScaledVector(dir, dist);
    const tgt = this.earthC.clone().add(new THREE.Vector3(0, -R * 0.15 * (1 - e), 0));
    cin.shot(pos, tgt, { fov: cin.portrait ? 50 : 32, aperture: 0, focus: dist });
    this.dome.follow(pos);
    // the Milky Way's band behind Earth, rising to the right (ALONE.tilt, .off, .band)
    const f = dir.clone().negate();
    const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(r, f);
    this.dome.mat.uniforms.uBand.value.copy(r.multiplyScalar(-Math.sin(ALONE.tilt)).addScaledVector(up, Math.cos(ALONE.tilt)).addScaledVector(f, ALONE.off).normalize());
    this.dome.mat.uniforms.uI.value = ALONE.band;
    this.poseBodies(t, cin.camera, { dc: 2.2, orbits: [0, 0, 0] });
    // alone: no other planet in the dark with it
    this.rocks.forEach((r) => (r.mesh.visible = false));
    this.sun.group.visible = false;
  }
}
