import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { Flare, Planet, Sites, Swarm, earth, llDir } from '../../../heroes/planet.ts';
import { Dust } from '../../../dust.ts';
import type { ShotSpan } from '../shots.ts';

/**
 * The planet rig shared by the chorus planet shots and the outro: the Earth,
 * its datacenter sites, the light swarm, the core flare, the final point,
 * foreground motes. World units = planet radii, planet at the origin.
 */

export const UP = new THREE.Vector3(0, 1, 0);

export class PlanetRig {
  readonly group = new THREE.Group();
  readonly planet: Planet;
  readonly sites: Sites;
  readonly swarm: Swarm;
  readonly core = new Flare();
  readonly point = new Flare();
  readonly motes: Dust;
  readonly siteLL: { lon: number; lat: number; cont: number }[];
  constructor(cin: Cinema) {
    const e = earth();
    this.siteLL = e.sites;
    this.planet = new Planet(cin.lensUniforms);
    this.sites = new Sites(cin.lensUniforms, e.sites);
    this.swarm = new Swarm(cin.lensUniforms);
    // ice motes drifting past the lens: a foreground layer in orbit
    this.motes = new Dust(cin.lensUniforms, 220, new THREE.Vector3(3, 2, 3), new THREE.Color(0.55, 0.7, 1.0));
    this.motes.mat.uniforms.uAmt.value = 0.22;
    this.motes.mat.uniforms.uScale.value = 0.5;
    this.motes.mat.uniforms.uRise.value = 0.01;
    this.group.add(this.planet.mesh, this.sites.points, this.swarm.group, this.core.mesh, this.point.mesh, this.motes.points);
  }
  /** index of the site nearest lon/lat */
  nearestSite(lon: number, lat: number) {
    const v = llDir(lon, lat);
    let best = 0;
    let bd = -2;
    this.siteLL.forEach((s, i) => {
      const d = llDir(s.lon, s.lat).dot(v);
      if (d > bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }
}

const rigs = new Map<string, PlanetRig>();
/** one rig per user per page (a group can only have one parent: the chorus and the outro each get their own) */
export function planetRig(cin: Cinema, key = 'chorus') {
  let r = rigs.get(key);
  if (!r) rigs.set(key, (r = new PlanetRig(cin)));
  return r;
}

/** camera on an orbit over lon/lat at dist (planet radii), aimed at the centre shifted by (ox, oy) in camera space */
export function orbit(lon: number, lat: number, dist: number, ox = 0, oy = 0, q?: THREE.Quaternion) {
  const dir = llDir(lon, lat);
  const pos = dir.clone().multiplyScalar(dist);
  const fwd = dir.clone().negate();
  const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd);
  const tgt = right.multiplyScalar(ox).add(up.multiplyScalar(oy));
  if (q) {
    pos.applyQuaternion(q);
    tgt.applyQuaternion(q);
  }
  return { pos, tgt };
}

/** night-side lighting for a camera over camDir: the sun just behind the limb (twilight on one side), the moon over our shoulder */
export function nightLights(camDir: THREE.Vector3, side = 0.3, lift = 0.16) {
  const fwd = camDir.clone().negate();
  const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd);
  const sun = fwd.clone().addScaledVector(right, side).addScaledVector(up, lift).normalize();
  const moon = camDir.clone().multiplyScalar(0.55).addScaledVector(right, -0.55).addScaledVector(up, 0.62).normalize();
  return { sun, moon };
}

/** normalised word text */
export const norm = (s: string) => s.toLowerCase().replace(/[^a-z']/g, '');

/** t0 of the nth word matching text in the span (by text, never by index) */
export function wordT(s: ShotSpan, text: string, nth = 0, fallback?: number) {
  let k = 0;
  for (const w of s.words) {
    if (norm(w.text) === text) {
      if (k === nth) return w.t0;
      k++;
    }
  }
  return fallback ?? s.t0;
}
export function wordEnd(s: ShotSpan, text: string, nth = 0, fallback?: number) {
  let k = 0;
  for (const w of s.words) {
    if (norm(w.text) === text) {
      if (k === nth) return w.t1;
      k++;
    }
  }
  return fallback ?? s.t1;
}

/** angular distance (radians) between two planet-frame directions */
export const angle = (a: THREE.Vector3, b: THREE.Vector3) => Math.acos(Math.max(-1, Math.min(1, a.clone().normalize().dot(b.clone().normalize()))));
