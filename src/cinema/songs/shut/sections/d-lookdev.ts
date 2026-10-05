import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { SdPerson, SdCrowd, SD_ROLE_NAMES, SEAT_H, crowdField, type SdRole } from '../../../heroes/sd-people.ts';
import { SD } from '../palette.ts';

/**
 * LOOK-DEV for the people (builder D; only with ?sdlook=<mode> in the URL: 'line' the cast standing in a row,
 * 'row' a seated row with cards up, 'crowd' the instanced crowd). Not part of the film.
 */
export class PeopleLookdev {
  readonly group = new THREE.Group();
  people: SdPerson[] = [];
  crowd: SdCrowd | null = null;
  constructor(readonly mode: string) {}
  async setup(ctx: SectionCtx) {
    const env = ctx.cin.envMap;
    const g = this.group;
    // a floor of wet concrete, steps behind
    const conc = new THREE.MeshStandardMaterial({ color: new THREE.Color(SD.concreteDark), roughness: 0.7 });
    conc.envMap = env;
    conc.envMapIntensity = 0.02;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), conc);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);
    // the floodlight: a cool key from high behind the people (they face +Z, toward it), a warm rim
    const key = new THREE.SpotLight(new THREE.Color(SD.flood), 900, 120, 0.35, 0.5, 1.2);
    key.position.set(-14, 26, 40);
    key.target.position.set(0, 1.2, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const rim = new THREE.SpotLight(new THREE.Color(SD.floodWarm), 500, 120, 0.4, 0.5, 1.2);
    rim.position.set(18, 22, -30);
    rim.target.position.set(0, 1.2, 0);
    g.add(key, key.target, rim, rim.target, new THREE.HemisphereLight(0x223048, 0x080808, 0.6));
    if (this.mode === 'crowd') {
      this.crowd = new SdCrowd({ n: 1500, env });
      g.add(this.crowd.group);
      return;
    }
    const roles: SdRole[] = this.mode === 'row' ? ['fan', 'mom', 'fan', 'student', 'fan', 'nurse', 'fan', 'grandma'] : SD_ROLE_NAMES.filter((r) => r !== 'fan');
    this.people = roles.map((r, i) => new SdPerson(r, { env, variant: i, seat: [37, 12, 9 + i], card: { front: i % 2 ? SD.cardRed : SD.cardWhite, back: i % 2 ? SD.cardWhite : SD.cardRed } }));
    for (const p of this.people) g.add(p.group);
    await Promise.all(this.people.map((p) => p.ready));
  }
  update(ctx: SectionCtx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    cin.scene.background = new THREE.Color(SD.night);
    if (this.crowd) {
      const pts = crowdField(this.crowd.n, { x0: -30, x1: 30, z0: -20, z1: 20 }, 3);
      this.crowd.update(t, (i, m) => {
        m.x = pts[i].x;
        m.z = pts[i].z;
        m.yaw = Math.PI;
        m.walk = t * 1.8 + this.crowd!.seedOf(i) * 2;
        m.walkAmt = i % 3 === 0 ? 1 : 0;
        m.up = (Math.sin(t + i * 0.01) * 0.5 + 0.5);
        m.color = i % 2 ? [0.68, 0.02, 0.02] : [0.85, 0.82, 0.75];
      });
      cin.shot(new THREE.Vector3(0, 9, -42), new THREE.Vector3(0, 1, 0), { fov: 32, focus: 42, aperture: 0.01 });
      return;
    }
    const n = this.people.length;
    const front = /[?&]sdfront=1/.test(location.search);
    this.people.forEach((p, i) => {
      const x = (i - (n - 1) / 2) * 0.62;
      const row = this.mode === 'row';
      const k = (t * 0.6 + i * 0.37) % 4;
      p.update(t, {
        pos: { x, y: 0, z: 0 },
        yaw: 0,
        sit: row ? 1 : 0,
        card: row ? 1 : [1, 0.5, 1.5, 0][i % 4],
        laugh: i === 3 ? 1 : 0,
        point: i === 5 ? 1 : 0,
        torch: i === 7 ? 1 : 0,
        torchOn: 1,
        turn: i === 9 ? 1.2 : 0,
        talk: i === 10 ? 1 : 0,
        walk: i === 11 ? t * 2 : undefined,
        frameT: sub.frameT,
      });
      void k;
    });
    // ?sdcam=close: three of them from behind and a quarter, close (the forms); ?sdcam=side: in profile
    const close = /[?&]sdcam=close/.test(location.search);
    const side = /[?&]sdcam=side/.test(location.search);
    const cam = front ? new THREE.Vector3(1.2, 1.7, 5.8) : close ? new THREE.Vector3(-1.1, 1.75, -2.4) : side ? new THREE.Vector3(-4.2, 1.5, 0.3) : new THREE.Vector3(-1.4, 1.9, -5.6);
    const aim = close ? new THREE.Vector3(-0.6, 1.25, 0) : new THREE.Vector3(0, this.mode === 'row' ? 1.0 : 1.3, 0);
    cin.shot(cam, aim, { fov: close ? 36 : 40, focus: cam.distanceTo(aim), aperture: 0.02 });
    void SEAT_H;
  }
}
