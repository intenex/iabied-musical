import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { QZ } from '../palette.ts';
import { physMat, showMats } from './bonus-kit.ts';
import { HazeCone } from './br1-world.ts';

/**
 * THE BONUS SIRENS (builder D; bonus "Bonus round!"): two amber rotating
 * beacons on the proscenium, the kind a 1960s show bolts on for the bonus:
 * a chrome base, a faceted amber glass dome, a chrome reflector turning round
 * a hot bulb inside, throwing a beam that sweeps the haze, the set and the
 * audience. Amber, not red: red means WRONG in this film (palette.ts).
 *
 *   const s = new Sirens(cin, positions, scale?)   positions: where each base stands (its underside); scale 1 = a 38 cm base
 *   s.group
 *   s.update(t, on, lens?)   on 0..1 (the beams fade with it); the reflectors spin at SIREN.rpm; lens: the camera's
 *                            position, to hush the haze of a beam turned toward it (LENS_HUSH)
 */

export const SIREN = {
  /** turns per second (mv-flash: was 1.6; each beam sweeps the haze across the lens once a turn and the two sirens
   *  alternate, so the 9:16 top corners flashed 4 times a second on "Bonus round!"; at 0.8 they flash 1.6 a second) */
  rps: 0.8,
  /** the beam's half-angle and length (m) */
  angle: 0.12,
  reach: 11,
  /** haze brightness of a beam, and the amber light it throws on the set (mv-flash: 0.7 / 14, softened so the beam
   *  passing the lens is a glow, not a blast) */
  haze: 0.5,
  light: 11,
};

/** a beam turned toward the lens: its haze is scaled down by up to `amt` as the cosine between the beam and the
 *  direction to the lens goes from `from` to `to`. In 9:16 on "Bonus round!" (106.3-108.3) the near siren's beam filled
 *  the tall frame's top left and went out again three times in two seconds (sweep 10 r8, critic row 8); hushed, each
 *  pass is a soft amber glow over the set (and every beam's haze is at `all` of its 16:9 strength); the beam's light on
 *  the set is unchanged. The section passes `lens` in 9:16
 *  only (`&qzsiren=0` on the studio URL: never). */
export const LENS_HUSH = { amt: 0.8, from: 0.2, to: 0.85, /** and every beam's haze, wherever it points, in that framing */ all: 0.4 };

export class Sirens {
  readonly group = new THREE.Group();
  private units: { root: THREE.Group; refl: THREE.Group; cone: HazeCone; lamp: THREE.SpotLight; bulb: THREE.MeshBasicMaterial; dome: THREE.MeshPhysicalMaterial; phase: number }[] = [];
  private readonly k: number;
  constructor(cin: Cinema, at: THREE.Vector3[], scale = 1) {
    this.k = scale;
    const M = showMats(cin);
    at.forEach((p, i) => {
      const root = new THREE.Group();
      root.position.copy(p);
      root.scale.setScalar(scale);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.12, 32), M.chrome);
      base.position.y = 0.06;
      root.add(base);
      const domeM = physMat(cin, { color: '#FF9A1F', roughness: 0.15, transparent: true, opacity: 0.55, emissive: new THREE.Color('#FF8A10'), emissiveIntensity: 0.6, env: 0.8, clearcoat: 1 });
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.26, 12, 1), domeM);
      dome.position.y = 0.25;
      root.add(dome);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), domeM);
      cap.position.y = 0.38;
      root.add(cap);
      const bulbM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFD08A').multiplyScalar(6) });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), bulbM);
      bulb.position.y = 0.26;
      root.add(bulb);
      const refl = new THREE.Group();
      refl.position.y = 0.26;
      const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 16, 1, true, 0, Math.PI), M.chrome);
      mirror.material = M.chrome;
      mirror.rotation.y = Math.PI / 2;
      refl.add(mirror);
      root.add(refl);
      const cone = new HazeCone();
      this.group.add(cone.mesh);
      const lamp = new THREE.SpotLight('#FFA733', 0, SIREN.reach, SIREN.angle * 1.4, 0.6, 1.0);
      root.add(lamp, lamp.target);
      this.group.add(root);
      this.units.push({ root, refl, cone, lamp, bulb: bulbM, dome: domeM, phase: i * 0.5 });
    });
  }
  update(t: number, on: number, lens?: THREE.Vector3) {
    for (const u of this.units) {
      const a = (t * SIREN.rps + u.phase) * Math.PI * 2;
      u.refl.rotation.y = a;
      const dir = new THREE.Vector3(Math.sin(a), -0.12, Math.cos(a)).normalize();
      // (the root is a direct child of the section group, which sits at the origin)
      const from = u.root.position.clone().add(new THREE.Vector3(0, 0.26 * this.k, 0));
      let hush = 1;
      if (lens) {
        const toLens = lens.clone().sub(from).normalize();
        const k = THREE.MathUtils.clamp((dir.dot(toLens) - LENS_HUSH.from) / (LENS_HUSH.to - LENS_HUSH.from), 0, 1);
        hush = LENS_HUSH.all * (1 - LENS_HUSH.amt * k * k * (3 - 2 * k));
      }
      u.cone.set({ from, to: from.clone().addScaledVector(dir, SIREN.reach), angle: SIREN.angle, color: '#FFB347', amt: SIREN.haze * on * hush, t, floor: -1, fall: 0.008 });
      u.lamp.position.set(0, 0.26, 0);
      u.lamp.target.position.set(dir.x * 5, 0.26 + dir.y * 5, dir.z * 5);
      u.lamp.intensity = SIREN.light * on;
      u.bulb.color.set('#FFD08A').multiplyScalar(6 * on + 0.2);
      u.dome.emissiveIntensity = 0.15 + 1.2 * on * (0.6 + 0.4 * Math.max(0, Math.cos(a)));
      u.root.visible = true;
    }
    void QZ;
  }
}
