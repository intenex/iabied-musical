import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { Planet, Sites, earth, llDir } from '../../../heroes/planet.ts';

/**
 * THE NIGHT EARTH, EVERY CHIP TURNING BLUE (builder D; br's EARTH shot, "Every
 * chip on Earth runs me to save you"). No. 01's planet (heroes/planet.ts: the
 * engraved night side, city lights, clouds, the atmosphere) with one change,
 * patched into its shader at setup: `blue` 0..1 turns the city lights from
 * sodium warm to GPU blue, town by town, each on its own beat (the metros
 * slightly first), with a little flash as each flips. On top, No. 01's
 * datacenter `Sites` ignite as Cherenkov pinpoints: the hoarded chips brought
 * out of hiding. Colour carries the book's irony: every chip humanity brings
 * out to save itself runs Sable.
 *
 *   const e = new NightEarth(cin)        in setup; add e.group (the planet is a unit sphere at the origin of e.group's
 *                                        world: keep e.group at the origin and far from other sets' cameras)
 *   e.update(t, cam, { blue, sites })    per sub-frame: cam = { lon, lat, d, ox, oy } (orbit view), blue 0..1,
 *                                        sites = seconds since the sites began igniting (< 0: none)
 *   e.camera(view)                       → { pos, tgt, camDir } for cin.shot
 *   e.siteWorld(i) / e.siteFacing(i, cam)    a site's world point / whether it faces the camera
 *   e.hoardSite                          the index of the site the HUD tags (a remote one)
 */

const UP = new THREE.Vector3(0, 1, 0);

export interface EarthView {
  lon: number;
  lat: number;
  /** distance from the centre, planet radii */
  d: number;
  /** aim offset in camera space (planet radii) */
  ox: number;
  oy: number;
  fov: number;
  roll?: number;
}

/** camera on an orbit over lon/lat at distance d, aimed at the centre shifted by (ox, oy) in camera space (after No. 01) */
function orbit(lon: number, lat: number, d: number, ox = 0, oy = 0) {
  const dir = llDir(lon, lat);
  const pos = dir.clone().multiplyScalar(d);
  const fwd = dir.clone().negate();
  const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd);
  const tgt = right.multiplyScalar(ox).add(up.multiplyScalar(oy));
  return { pos, tgt, camDir: dir };
}

/** night lighting for a camera over camDir: the sun just behind the limb, the moon over our shoulder (after No. 01) */
function nightLights(camDir: THREE.Vector3, side = 0.3, lift = 0.16) {
  const fwd = camDir.clone().negate();
  const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd);
  const sun = fwd.clone().addScaledVector(right, side).addScaledVector(up, lift).normalize();
  const moon = camDir.clone().multiplyScalar(0.55).addScaledVector(right, -0.55).addScaledVector(up, 0.62).normalize();
  return { sun, moon };
}

/** where the HUD's "hoarded chips" tag points (lon, lat: the nearest datacenter site to it) */
const HOARD_NEAR: [number, number] = [-2, 45];
/** the GPU blue the lights turn (linear) */
const GPU_BLUE = 'vec3(0.16, 0.40, 1.0)';

export class NightEarth {
  readonly group = new THREE.Group();
  readonly planet: Planet;
  readonly sites: Sites;
  readonly siteLL: { lon: number; lat: number; cont: number }[];
  /** the site the HUD tags (the most remote: farthest from dense city light) */
  readonly hoardSite: number;

  constructor(cin: Cinema) {
    const e = earth();
    this.siteLL = e.sites;
    this.planet = new Planet(cin.lensUniforms);
    // ---- the patch: city lights turn GPU blue town by town
    const m = this.planet.mat;
    const anchor = 'vec3 cityE = lightCol * em * 11.0 * uSurfLights;';
    if (m.fragmentShader.includes(anchor)) {
      m.uniforms.uBlue = { value: 0 };
      m.fragmentShader = m.fragmentShader
        .replace('uniform vec3 uShimDir;', 'uniform vec3 uShimDir;\nuniform float uBlue;')
        .replace(
          anchor,
          `{
            // each town flips on its own beat (a hash per small cell), the dense metros a little first
            float hb = hash13(floor(p * 160.0) + 7.7);
            float order = mix(hb, 1.0 - dens, 0.3);
            float front = uBlue * 1.12 - 0.06;
            float bf = smoothstep(order - 0.03, order + 0.03, front);
            lightCol = mix(lightCol, ${GPU_BLUE}, bf);
            // a flash as each town flips; once blue, a touch brighter (every chip is running)
            em *= 1.0 + 0.35 * bf + 1.6 * exp(-pow((front - order) / 0.035, 2.0));
          }
          ${anchor}`,
        );
    } else console.warn('[br-earth] planet shader changed: the blue-lights patch did not apply');
    this.sites = new Sites(cin.lensUniforms, e.sites);
    this.group.add(this.planet.mesh, this.sites.points);
    // the tagged site: the one nearest HOARD_NEAR (in view at the end of the shot; an unnamed spot, no country implied)
    let best = 0;
    let bd = -2;
    const hv = llDir(HOARD_NEAR[0], HOARD_NEAR[1]);
    e.sites.forEach((s, i) => {
      const d = llDir(s.lon, s.lat).dot(hv);
      if (d > bd) {
        bd = d;
        best = i;
      }
    });
    this.hoardSite = best;
  }

  camera(v: EarthView) {
    return orbit(v.lon, v.lat, v.d, v.ox, v.oy);
  }

  update(t: number, v: EarthView, o: { blue: number; sites: number; siteI?: number }) {
    const cam = this.camera(v);
    const nl = nightLights(cam.camDir);
    this.planet.update({
      t,
      sun: nl.sun,
      sunI: 0.45,
      dawnWarm: 0.15,
      moon: nl.moon,
      moonI: 0.9,
      lights: 1,
      surfLights: 1,
      vis: 1,
      cloud: 0.85,
      stars: 0.8,
      atmo: 1,
      airglow: 1,
      engrave: 1,
      grid: 0,
      waveTheta: -1,
      shimmer: 0.15,
      mie: 0.01,
    });
    (this.planet.mat.uniforms.uBlue as { value: number }).value = o.blue;
    // the sites: their own stagger is 0.34 s wide; stretch it over the line (and the flash with it)
    this.sites.update(this.planet, { t: o.sites < 0 ? -1 : o.sites * 0.22, i: o.siteI ?? 1, size: 0.75 });
  }

  siteWorld(i: number, out = new THREE.Vector3()) {
    const s = this.siteLL[i];
    return this.planet.world(llDir(s.lon, s.lat), 0.002, out);
  }
  siteFacing(i: number, camPos: THREE.Vector3) {
    const s = this.siteLL[i];
    return this.planet.facing(llDir(s.lon, s.lat), camPos);
  }
}
