import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PC } from '../palette.ts';
import { BUILD } from '../copy.ts';
import { bezelGeometry } from '../../../heroes/pc-room.ts';
import { canvasTex, dialFace, digitStrip, engravedPlate, h2 } from './build-art.ts';

/**
 * THE SPLIT TIMER (builder D; S9 "The brake rods take eighteen seconds to come
 * down."). The speed curse as two instruments side by side on one enamelled
 * steel panel, mounted in builder A's room.slots.timer: on the left the ROD
 * CLOCK, a white-enamel dial with one turn = 18 s and a red sweep hand under a
 * domed glass in a chrome bezel; on the right a mechanical MILLISECOND
 * COUNTER, six black drum wheels in a moulded Bakelite bezel behind glass. Both
 * start at the press. The clock's hand creeps (1 s per second, as the rods
 * really came down); the counter's last wheels spin so fast that the
 * renderer's shutter blurs them (real motion blur: 100 turns a second on the
 * last wheel). The panel uses the room's own materials (room.materials), so
 * it darkens with the hall's tubes.
 *
 *   const timer = new SplitTimer(cin.envMap, room.materials);   // setup
 *   room.slots.timer.add(timer.group);         // metres; origin on the face plate's centre, +z out of it
 *   timer.pose(elapsed)                        // seconds since the press (≤ 0: both at zero)
 *   timer.setEnv(k)                            // the dial's and labels' reflections follow the room's light 0..1
 *   timer.anchor('clock' | 'counter' | 'panel')   // local points for look-at and focus
 *
 * Words: BUILD.timer (+ SHARED.night.rodClock on the dial).
 */

export const TIMER = {
  /** the panel (m) */
  w: 0.9,
  h: 0.48,
  d: 0.03,
  /** the dial's centre and radius */
  clockX: -0.205,
  clockY: -0.02,
  dialR: 0.14,
  /** the counter's centre */
  counterX: 0.225,
  counterY: -0.005,
  /** counter wheels */
  wheels: 6,
  wheelR: 0.03,
  wheelW: 0.034,
  /** the counter bezel's depth (m, out of the panel) */
  bezelD: 0.05,
};

type Mats = Record<string, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>;

export class SplitTimer {
  readonly group = new THREE.Group();
  private hand = new THREE.Group();
  private wheels: THREE.Mesh[] = [];
  private envMats: { m: THREE.MeshStandardMaterial; base: number }[] = [];

  constructor(env: THREE.Texture, mats: Mats) {
    const T = TIMER;
    const own = <M extends THREE.MeshStandardMaterial>(m: M) => {
      m.envMap = env;
      this.envMats.push({ m, base: m.envMapIntensity });
      return m;
    };
    const enamel = mats.enamel;
    const chrome = mats.chrome;
    const bakelite = mats.bakelite;
    const glass = own(new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.08, roughness: 0.03, metalness: 0, clearcoat: 1, envMapIntensity: 1.2, depthWrite: false }));
    const red = own(new THREE.MeshStandardMaterial({ color: PC.red, roughness: 0.35, metalness: 0.2, envMapIntensity: 0.4 }));

    // the panel, proud of A's plate, with four slotted screws
    const panel = new THREE.Mesh(new RoundedBoxGeometry(T.w, T.h, T.d, 4, 0.006), enamel);
    panel.position.z = T.d / 2;
    this.group.add(panel);
    const z0 = T.d; // the panel's front face
    const screwGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.004, 20).rotateX(Math.PI / 2);
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const s = new THREE.Mesh(screwGeo, chrome);
        s.position.set(sx * (T.w / 2 - 0.024), sy * (T.h / 2 - 0.024), z0 + 0.002);
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0018, 0.002), bakelite);
        slot.position.set(s.position.x, s.position.y, z0 + 0.0042);
        slot.rotation.z = h2(sx, sy) * Math.PI;
        this.group.add(s, slot);
      }

    // --- ROD CLOCK: a chrome cup and bezel, the enamel face, the red hand, a domed glass
    const cx = T.clockX, cy = T.clockY, R = T.dialR;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.016, R + 0.022, 0.024, 96, 1, true).rotateX(Math.PI / 2), chrome);
    cup.position.set(cx, cy, z0 + 0.012);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(R + 0.013, 0.012, 24, 96), chrome);
    bezel.position.set(cx, cy, z0 + 0.024);
    const face = new THREE.Mesh(new THREE.CircleGeometry(R, 96), own(new THREE.MeshStandardMaterial({ map: canvasTex(dialFace({ id: 'pc/build/timer-dial' })), roughness: 0.42, metalness: 0, envMapIntensity: 0.22 })));
    face.position.set(cx, cy, z0 + 0.006);
    const domeR = R * 3;
    const domeA = Math.asin((R + 0.012) / domeR);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(domeR, 64, 16, 0, Math.PI * 2, 0, domeA), glass);
    dome.rotation.x = Math.PI / 2;
    dome.position.set(cx, cy, z0 + 0.032 - domeR);
    // the sweep hand: a red needle, a short tail and a Bakelite hub
    const needle = new THREE.Shape();
    needle.moveTo(-0.003, -R * 0.16);
    needle.lineTo(-0.0014, R * 0.86);
    needle.lineTo(0, R * 0.92);
    needle.lineTo(0.0014, R * 0.86);
    needle.lineTo(0.003, -R * 0.16);
    needle.closePath();
    const nMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(needle, { depth: 0.0012, bevelEnabled: false }), red);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.009, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), bakelite);
    hub.position.z = 0.0015;
    this.hand.add(nMesh, hub);
    this.hand.position.set(cx, cy, z0 + 0.009);
    this.group.add(cup, bezel, face, this.hand, dome);
    // the label plate above the dial
    const plateMat = (text: string, id: string, w: number) => own(new THREE.MeshPhysicalMaterial({ map: canvasTex(engravedPlate(text, { id, w, h: 160 })), roughness: 0.35, clearcoat: 0.5, envMapIntensity: 0.4 }));
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.044), plateMat(BUILD.timer.clock, 'pc/build/timer-clockplate', 1160));
    lp.position.set(cx, T.h / 2 - 0.042, z0 + 0.001);
    this.group.add(lp);

    // --- MILLISECOND COUNTER: six drum wheels in a moulded bezel, behind glass
    const ux = T.counterX, uy = T.counterY;
    const n = T.wheels, ww = T.wheelW, wr = T.wheelR;
    const winW = n * ww + 0.012, winH = 0.052;
    const bz = new THREE.Mesh(bezelGeometry(winW + 0.07, winH + 0.08, winW, winH, T.bezelD, 0.016, 0.006, 0.005), bakelite);
    bz.position.set(ux, uy, z0);
    const well = new THREE.Mesh(new THREE.PlaneGeometry(winW + 0.01, winH + 0.01), mats.black);
    well.position.set(ux, uy, z0 + 0.001);
    this.group.add(bz, well);
    const stripTex = canvasTex(digitStrip());
    stripTex.wrapS = stripTex.wrapT = THREE.RepeatWrapping;
    const wheelMat = own(new THREE.MeshStandardMaterial({ map: stripTex, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.25 }));
    const wheelGeo = new THREE.CylinderGeometry(wr, wr, ww * 0.88, 48).rotateZ(Math.PI / 2);
    const wz = z0 + T.bezelD - wr - 0.008;
    for (let i = 0; i < n; i++) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(ux - ((n - 1) / 2) * ww + i * ww, uy, wz);
      this.group.add(w);
      this.wheels.push(w);
    }
    // a thin red hairline across the window (the reading line) and the glass
    const hair = new THREE.Mesh(new THREE.PlaneGeometry(winW, 0.0012), red);
    hair.position.set(ux, uy, z0 + T.bezelD - 0.004);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(winW + 0.004, winH + 0.004), glass);
    win.position.set(ux, uy, z0 + T.bezelD - 0.003);
    this.group.add(hair, win);
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.044), plateMat(BUILD.timer.counter, 'pc/build/timer-counterplate', 1060));
    cp.position.set(ux, T.h / 2 - 0.042, z0 + 0.001);
    const unit = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.038), plateMat(BUILD.timer.counterUnit, 'pc/build/timer-unitplate', 1050));
    unit.position.set(ux, uy - winH / 2 - 0.085, z0 + 0.001);
    this.group.add(cp, unit);
  }

  /** the room's light level 0..1: the dial's and labels' reflections follow it (the room's own materials already do) */
  setEnv(k: number) {
    for (const e of this.envMats) e.m.envMapIntensity = e.base * Math.max(0, k);
  }

  /** seconds since the press (≤ 0 = both at zero) */
  pose(elapsed: number) {
    const e = Math.max(0, elapsed);
    // the clock: one turn per 18 s, clockwise from the top
    this.hand.rotation.z = -(Math.min(e, 18) / 18) * Math.PI * 2;
    // the counter: elapsed milliseconds; the last wheel turns continuously, the others step as the one below carries
    const ms = e * 1000;
    for (let i = 0; i < this.wheels.length; i++) {
      const place = Math.pow(10, this.wheels.length - 1 - i);
      const v = ms / place;
      const last = i === this.wheels.length - 1;
      const below = last ? 0 : (ms / (place / 10)) % 10;
      const whole = Math.floor(v);
      const d = last ? v : whole + (below > 9 ? below - 9 : 0);
      this.wheels[i].rotation.x = ((d % 10) / 10) * Math.PI * 2;
    }
  }

  anchor(name: 'clock' | 'counter' | 'panel') {
    const T = TIMER;
    if (name === 'clock') return new THREE.Vector3(T.clockX, T.clockY, T.d + 0.01);
    if (name === 'counter') return new THREE.Vector3(T.counterX, T.counterY, T.d + 0.03);
    return new THREE.Vector3(0, 0, T.d);
  }
}
