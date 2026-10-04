import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PC } from '../palette.ts';
import { BUILD } from '../copy.ts';
import { canvasTex, dialFace, digitStrip, engravedPlate, mkCanvas, h2, vnoise2 } from './build-art.ts';

/**
 * THE SPLIT TIMER (builder D; S9 "The brake rods take eighteen seconds to come
 * down."). The speed curse as two instruments side by side in one enamelled
 * steel panel: on the left the ROD CLOCK, a big white-enamel dial with one turn
 * = 18 s and a red sweep hand, under a domed glass in a chrome bezel; on the
 * right a mechanical MILLISECOND COUNTER, six black drum wheels behind a glazed
 * window. Both start at the press. The clock's hand creeps (1 s per second, as
 * the rods really came down); the counter's last wheels spin so fast that the
 * renderer's shutter blurs them (real motion blur: 100 turns a second on the
 * last wheel).
 *
 *   const timer = new SplitTimer(cin.envMap);       // setup
 *   group.add(timer.group);                          // units: metres; origin at the panel's centre, +z out of it
 *   timer.pose(elapsed)                              // seconds since the press (≤ 0: both at zero)
 *   timer.anchor('clock' | 'counter' | 'panel')      // local points for look-at and focus
 *
 * Words: BUILD.timer (+ SHARED.night.rodClock on the dial).
 */

export const TIMER = {
  /** the panel (m) */
  w: 0.92,
  h: 0.5,
  d: 0.04,
  /** the dial's centre (x), radius */
  clockX: -0.22,
  clockY: -0.015,
  dialR: 0.145,
  /** the counter's centre */
  counterX: 0.235,
  counterY: -0.015,
  /** counter wheels */
  wheels: 6,
  wheelR: 0.03,
  wheelW: 0.036,
};

function enamelTex() {
  const [cv, c] = mkCanvas(1024, 512);
  const img = c.createImageData(1024, 512);
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 1024; x++) {
      const n = vnoise2(x / 90, y / 90, 3) * 0.6 + vnoise2(x / 20, y / 20, 5) * 0.4;
      const i = (y * 1024 + x) * 4;
      // roughness map: uneven gloss (G channel) with brush-marked orange peel
      const r = 0.42 + (n - 0.5) * 0.22 + (h2(x, y, 9) - 0.5) * 0.05;
      img.data[i] = 255;
      img.data[i + 1] = Math.max(0, Math.min(255, r * 255));
      img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  // chips: small bare-steel flecks near the edges (roughness high, read through the colour map below)
  return canvasTex(cv, false);
}

function enamelColorTex() {
  const [cv, c] = mkCanvas(1024, 512);
  c.fillStyle = PC.enamel;
  c.fillRect(0, 0, 1024, 512);
  const img = c.getImageData(0, 0, 1024, 512);
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 1024; x++) {
      const i = (y * 1024 + x) * 4;
      const m = (vnoise2(x / 140, y / 140, 2) - 0.5) * 14 + (h2(x, y, 4) - 0.5) * 5;
      img.data[i] += m;
      img.data[i + 1] += m;
      img.data[i + 2] += m;
    }
  c.putImageData(img, 0, 0);
  // chipped edges: dark steel showing through where the enamel flaked
  for (let k = 0; k < 40; k++) {
    const side = k % 4;
    const u = h2(k, 1);
    const x = side === 0 ? u * 1024 : side === 1 ? 1024 - 6 - h2(k, 2) * 10 : side === 2 ? u * 1024 : 4 + h2(k, 2) * 10;
    const y = side === 0 ? 4 + h2(k, 2) * 10 : side === 1 ? u * 512 : 512 - 6 - h2(k, 2) * 10;
    c.fillStyle = `rgba(38,40,40,${0.6 + 0.4 * h2(k, 3)})`;
    c.beginPath();
    c.ellipse(x, y, 3 + h2(k, 5) * 9, 2 + h2(k, 6) * 5, h2(k, 7) * 3, 0, Math.PI * 2);
    c.fill();
  }
  return canvasTex(cv);
}

export class SplitTimer {
  readonly group = new THREE.Group();
  private hand = new THREE.Group();
  private wheels: THREE.Mesh[] = [];
  private envMats: { m: THREE.MeshStandardMaterial; base: number }[] = [];

  constructor(env: THREE.Texture) {
    const T = TIMER;
    const enamel = new THREE.MeshPhysicalMaterial({ map: enamelColorTex(), roughnessMap: enamelTex(), roughness: 1, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.28, envMap: env, envMapIntensity: 0.35 });
    const chrome = new THREE.MeshStandardMaterial({ color: PC.chrome, metalness: 1, roughness: 0.14, envMap: env, envMapIntensity: 1.3 });
    const bakelite = new THREE.MeshPhysicalMaterial({ color: PC.bakelite, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, envMap: env, envMapIntensity: 0.5 });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0, clearcoat: 1, envMap: env, envMapIntensity: 1.4, depthWrite: false });
    const red = new THREE.MeshStandardMaterial({ color: PC.red, roughness: 0.35, metalness: 0.2, envMap: env, envMapIntensity: 0.4 });

    // the panel
    const panel = new THREE.Mesh(new RoundedBoxGeometry(T.w, T.h, T.d, 4, 0.008), enamel);
    panel.position.z = -T.d / 2;
    this.group.add(panel);
    // screws in the corners
    const screwGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.004, 20);
    screwGeo.rotateX(Math.PI / 2);
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const s = new THREE.Mesh(screwGeo, chrome);
        s.position.set(sx * (T.w / 2 - 0.026), sy * (T.h / 2 - 0.026), 0.002);
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.0022, 0.002), bakelite);
        slot.position.set(s.position.x, s.position.y, 0.0045);
        slot.rotation.z = h2(sx, sy) * Math.PI;
        this.group.add(s, slot);
      }

    // --- ROD CLOCK
    const cx = T.clockX, cy = T.clockY, R = T.dialR;
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(R + 0.012, 0.013, 24, 96), chrome);
    bezel.position.set(cx, cy, 0.012);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.014, R + 0.02, 0.02, 96, 1, true), chrome);
    cup.rotation.x = Math.PI / 2;
    cup.position.set(cx, cy, 0.004);
    const face = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshStandardMaterial({ map: canvasTex(dialFace({ id: 'pc/build/timer-dial' })), roughness: 0.42, metalness: 0, envMap: env, envMapIntensity: 0.25 }));
    face.position.set(cx, cy, 0.003);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(R * 3, 64, 16, 0, Math.PI * 2, 0, Math.asin((R + 0.01) / (R * 3))), glass);
    dome.rotation.x = Math.PI / 2;
    dome.position.set(cx, cy, 0.028 - R * 3 * Math.cos(Math.asin((R + 0.01) / (R * 3))) + 0.0);
    // the sweep hand: a red needle with a counterweight tail and a Bakelite hub
    const needle = new THREE.Shape();
    needle.moveTo(-0.0035, -R * 0.24);
    needle.lineTo(-0.0016, R * 0.86);
    needle.lineTo(0, R * 0.92);
    needle.lineTo(0.0016, R * 0.86);
    needle.lineTo(0.0035, -R * 0.24);
    needle.closePath();
    const nGeo = new THREE.ExtrudeGeometry(needle, { depth: 0.0015, bevelEnabled: false });
    const nMesh = new THREE.Mesh(nGeo, red);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.0018, 24), red);
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, -R * 0.2, 0.0008);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.011, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), bakelite);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = 0.002;
    this.hand.add(nMesh, tail, hub);
    this.hand.position.set(cx, cy, 0.006);
    this.group.add(bezel, cup, face, this.hand, dome);
    // label plate over the dial
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.046), new THREE.MeshPhysicalMaterial({ map: canvasTex(engravedPlate(BUILD.timer.clock, { id: 'pc/build/timer-clockplate', w: 1180, h: 160 })), roughness: 0.35, clearcoat: 0.5, envMap: env, envMapIntensity: 0.4 }));
    lp.position.set(cx, T.h / 2 - 0.045, 0.002);
    this.group.add(lp);

    // --- MILLISECOND COUNTER
    const ux = T.counterX, uy = T.counterY;
    const n = T.wheels, ww = T.wheelW, wr = T.wheelR;
    const housing = new THREE.Mesh(new RoundedBoxGeometry(n * ww + 0.05, wr * 2 + 0.07, 0.05, 4, 0.006), new THREE.MeshStandardMaterial({ color: '#9aa0a2', metalness: 0.8, roughness: 0.36, envMap: env, envMapIntensity: 0.9 }));
    housing.position.set(ux, uy, 0.01);
    this.group.add(housing);
    // the window: a black mask with a slot, the wheels behind it
    const [mcv, mc] = mkCanvas(1024, 256);
    mc.fillStyle = '#121314';
    mc.fillRect(0, 0, 1024, 256);
    mc.clearRect(30, 74, 964, 108);
    const maskTex = canvasTex(mcv);
    const mask = new THREE.Mesh(new THREE.PlaneGeometry(n * ww + 0.03, wr * 2 + 0.05), new THREE.MeshStandardMaterial({ map: maskTex, transparent: true, alphaTest: 0.5, roughness: 0.6, metalness: 0.2, envMap: env, envMapIntensity: 0.3 }));
    mask.position.set(ux, uy, 0.0352);
    this.group.add(mask);
    const stripTex = canvasTex(digitStrip());
    stripTex.wrapS = stripTex.wrapT = THREE.RepeatWrapping;
    const wheelMat = new THREE.MeshStandardMaterial({ map: stripTex, roughness: 0.5, metalness: 0.1, envMap: env, envMapIntensity: 0.3 });
    const wheelGeo = new THREE.CylinderGeometry(wr, wr, ww * 0.9, 48, 1, false);
    wheelGeo.rotateZ(Math.PI / 2); // axis along x
    for (let i = 0; i < n; i++) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(ux - ((n - 1) / 2) * ww + i * ww, uy, 0.035 - wr - 0.002);
      this.group.add(w);
      this.wheels.push(w);
    }
    const win = new THREE.Mesh(new THREE.PlaneGeometry(n * ww + 0.01, wr * 0.95), glass);
    win.position.set(ux, uy, 0.037);
    this.group.add(win);
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.046), lp.material);
    (cp as THREE.Mesh).material = new THREE.MeshPhysicalMaterial({ map: canvasTex(engravedPlate(BUILD.timer.counter, { id: 'pc/build/timer-counterplate', w: 1040, h: 160 })), roughness: 0.35, clearcoat: 0.5, envMap: env, envMapIntensity: 0.4 });
    cp.position.set(ux, T.h / 2 - 0.045, 0.002);
    const unit = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.04), new THREE.MeshPhysicalMaterial({ map: canvasTex(engravedPlate(BUILD.timer.counterUnit, { id: 'pc/build/timer-unitplate', w: 1040, h: 160 })), roughness: 0.35, clearcoat: 0.5, envMap: env, envMapIntensity: 0.4 }));
    unit.position.set(ux, uy - wr - 0.075, 0.002);
    this.group.add(cp, unit);
    const seen = new Set<THREE.Material>();
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && m instanceof THREE.MeshStandardMaterial && !seen.has(m)) {
        seen.add(m);
        this.envMats.push({ m, base: m.envMapIntensity });
      }
    });
  }

  /** the room's light level 0..1: the panel's reflections follow it (the room only scales its own materials) */
  setEnv(k: number) {
    for (const e of this.envMats) e.m.envMapIntensity = e.base * Math.max(0, k);
  }

  /** seconds since the press (≤ 0 = both at zero) */
  pose(elapsed: number) {
    const e = Math.max(0, elapsed);
    // the clock: one turn per 18 s, clockwise from the top
    this.hand.rotation.z = -(Math.min(e, 18) / 18) * Math.PI * 2;
    // the counter: elapsed milliseconds; each wheel turns continuously (the last one a full turn per 10 ms)
    const ms = e * 1000;
    for (let i = 0; i < this.wheels.length; i++) {
      const place = Math.pow(10, this.wheels.length - 1 - i);
      const v = ms / place; // digits turned on this wheel
      // the higher wheels step like a real odometer: they only move while the wheel below passes 9 → 0
      const below = i === this.wheels.length - 1 ? 0 : (ms / (place / 10)) % 10;
      const whole = Math.floor(v);
      const carry = i === this.wheels.length - 1 ? v - whole : below > 9 ? below - 9 : 0;
      const d = whole + carry;
      // u = d / 10 round the strip; the window looks at the wheel's front (+z): rotate about x
      this.wheels[i].rotation.x = (d / 10) * Math.PI * 2;
    }
  }

  anchor(name: 'clock' | 'counter' | 'panel') {
    const T = TIMER;
    if (name === 'clock') return new THREE.Vector3(T.clockX, T.clockY, 0.01);
    if (name === 'counter') return new THREE.Vector3(T.counterX, T.counterY, 0.03);
    return new THREE.Vector3(0, 0, 0);
  }
}
