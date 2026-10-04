import * as THREE from 'three';
import type { Cinema, SubFrame } from '../../../cinema.ts';
import { House, HOUSE, houseGrade } from '../../../heroes/al-house.ts';
import { AL } from '../palette.ts';
import { clamp01, seg, hash } from '../../../kit/anim.ts';
import { mkCanvas, rng } from '../../../heroes/al-press.ts';

/**
 * THE DARK HOUSE (builder D, the bridge's last second, ≈172.7–173.98): the film has burned in the projector.
 * THE TRANQUIL (A's al-house) in real colour and nearly black: the screen dead, the beam gone, the star bulbs
 * dimmed, the red EXIT signs; and up at the back wall the booth port glows orange (the fire is in the booth now)
 * with smoke rolling out of it into the house, through where the beam was, catching the glow. The audience are
 * silhouettes. Then al-e's follow-spot snaps on (final, 173.98).
 *
 *   const dark = new DarkHouse(cin); await dark.ready; parent.add(dark.group)
 *   dark.update(cin, sub, { t0, t1 })     poses the house, the smoke and the camera; sets the live grade
 */

const PORT = HOUSE.booth.clone();
/** smoke puffs in flight at once */
const PUFFS = 26;

function smokeTex(seed: number) {
  const [cv, c] = mkCanvas(256, 256);
  const r = rng(seed);
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 85;
    const x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * 0.8;
    const rad = 18 + r() * 42;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(255,255,255,${0.1 + r() * 0.1})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const t = new THREE.CanvasTexture(cv);
  return t;
}

export class DarkHouse {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  house!: House;
  private puffs: { m: THREE.Mesh; seed: number }[] = [];
  private glow: THREE.PointLight;
  private portGlow: THREE.Mesh;

  constructor(private cin: Cinema) {
    // the fire in the booth: an orange light just inside the port, a hot glow in the port's glass
    this.glow = new THREE.PointLight(new THREE.Color(AL.flame), 0, 9, 2);
    this.glow.position.copy(PORT).add(new THREE.Vector3(0, 0.1, 1.2));
    this.group.add(this.glow);
    this.portGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.9),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(AL.flame).multiplyScalar(3), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, map: smokeTex(3) }),
    );
    this.portGlow.position.copy(PORT).add(new THREE.Vector3(0, 0, -0.05));
    this.portGlow.rotation.y = Math.PI;
    this.group.add(this.portGlow);
    // smoke puffs rolling out of the port toward the screen, rising to the ceiling
    for (let i = 0; i < PUFFS; i++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: smokeTex(10 + i), color: new THREE.Color(AL.smoke), transparent: true, depthWrite: false, opacity: 0 }),
      );
      this.puffs.push({ m, seed: i });
      this.group.add(m);
    }
    this.ready = (async () => {
      this.house = await House.create(this.cin);
      this.group.add(this.house.group);
    })();
  }

  update(cin: Cinema, sub: SubFrame, o: { t0: number; t1: number }) {
    const t = sub.t;
    const u = seg(t, o.t0, o.t1);
    // the house: dark, the screen dead, the stars dimmed, the EXIT signs
    // the beam dies: the lamp's last light through the smoke, guttering out over the shot
    const beam = 0.32 * (1 - u) * (0.7 + 0.3 * Math.sin(t * 31) * Math.sin(t * 13));
    this.house.update(t, { house: 0.08, stars: 0.35, beam, haze: 2.4, screen: { on: 0 }, tabs: 1, foot: 0, pit: 0.15, exit: 1 });
    // the booth fire flickers
    const fl = 0.75 + 0.25 * Math.sin(t * 23.0) * Math.sin(t * 7.3 + 1.1) + 0.1 * hash(Math.floor(t * 24));
    const grow = clamp01((t - o.t0 + 0.4) / 1.0);
    this.glow.intensity = 60 * fl * grow;
    (this.portGlow.material as THREE.MeshBasicMaterial).opacity = grow * fl;
    // the camera: from the front stalls, looking back up the raked house to the booth port at the back wall
    const P = cin.portrait;
    const pos = P ? new THREE.Vector3(0.2, 2.2 + u * 0.1, 3.6) : new THREE.Vector3(-1.5, 2.3 + u * 0.1, 4.2);
    const tgt = P ? new THREE.Vector3(0.0, 7.4, 25.4) : new THREE.Vector3(0.6, 6.6, 25.4);
    cin.shot(pos, tgt, { fov: P ? 66 : 48, aperture: 0.01, focus: pos.distanceTo(PORT) * 0.8 });
    // the smoke: puffs leave the port one after another, roll forward, rise and spread, lit orange near the port
    const cam = cin.camera;
    this.puffs.forEach(({ m, seed }) => {
      const life = 3.2;
      const age = ((t - o.t0 + 1.6 + seed * (life / PUFFS)) % life + life) % life;
      const k = age / life;
      const p = PORT.clone().add(new THREE.Vector3((hash(seed) - 0.5) * (1.6 + k * 9) + Math.sin(age * 1.3 + seed) * 0.4, -0.2 + k * 1.6 + hash(seed + 3) * 0.6, -0.6 - k * 12.0));
      m.position.copy(p);
      m.quaternion.copy(cam.quaternion);
      m.rotateZ(seed + age * 0.3);
      const s = 0.8 + k * 3.6 + hash(seed + 9) * 0.8;
      m.scale.set(s, s, 1);
      const near = Math.exp(-k * 3.0);
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.color.copy(new THREE.Color(AL.smoke).multiplyScalar(0.55)).lerp(new THREE.Color(AL.ember).multiplyScalar(0.9), near * 0.55 * fl);
      mat.opacity = 0.6 * Math.sin(Math.PI * clamp01(k * 1.1)) * grow;
    });
    houseGrade(cin, { exposure: 1.0 });
  }
}
