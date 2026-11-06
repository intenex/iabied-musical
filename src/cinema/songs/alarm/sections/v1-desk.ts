import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { silverMat } from '../../../heroes/al-film.ts';

/**
 * (sweep 8) MIDGLEY'S DESK under the 1923 calendar (v1's CAL shot, "(Then he got lead poisoning… for the second time!)").
 * It was a near-black slab with a blown lamp reflection and two wire rings: paper floating on nothing. Now a real roll-top's
 * writing surface: oak with a grain you can read, a tooled leather blotter the calendar lies on, spectacles with their
 * arms, a square glass inkwell with a brass cap, a fountain pen on its tray, a pipette and a stoppered bottle of the stuff.
 * The tones are film silver. Nothing here carries a word. `at` is the calendar's centre on the desk's surface.
 */
export const CAL_DESK = {
  /** the desk's size (m), the wood's tone (dark, light), how many grain lines */
  size: [1.9, 1.2] as [number, number],
  oak: [0.2, 0.42] as [number, number],
  grain: 900,
  /** the blotter under the leaf: size, tone, its corners' tone */
  blotter: { w: 0.42, h: 0.34, tone: 0.14, corner: 0.24 },
  /** the lamp's pool: power, cone, where it stands from the calendar; a low, soft fill from the far side */
  lamp: { power: 2.6, angle: 0.8, penumbra: 0.9, at: [-0.5, 0.62, -0.25] as [number, number, number] },
  fill: 0.2,
  /** the props, from the calendar's centre (x right, z toward the lens; m) */
  specs: [-0.285, 0.11],
  inkwell: [0.31, -0.13],
  pen: [0.3, 0.1],
  bottle: [-0.33, -0.17],
};

function oakTexture(size: [number, number]) {
  const W = 2048;
  const H = Math.round((W * size[1]) / size[0]);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const [dark, light] = CAL_DESK.oak;
  const v = (t: number) => Math.round(255 * t);
  g.fillStyle = `rgb(${v((dark + light) / 2)},${v((dark + light) / 2)},${v((dark + light) / 2)})`;
  g.fillRect(0, 0, W, H);
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  // the planks: three boards with a thin dark joint, each its own tone
  const planks = 3;
  for (let p = 0; p < planks; p++) {
    const y0 = (p / planks) * H;
    const y1 = ((p + 1) / planks) * H;
    const tone = dark + (light - dark) * (0.3 + 0.4 * rnd());
    g.fillStyle = `rgb(${v(tone)},${v(tone)},${v(tone)})`;
    g.fillRect(0, y0, W, y1 - y0);
    // the grain: long wavering lines, denser round a cathedral figure
    const cx = rnd() * W;
    const cy = y0 + (y1 - y0) * (0.3 + 0.4 * rnd());
    for (let i = 0; i < CAL_DESK.grain / planks; i++) {
      const yy = y0 + rnd() * (y1 - y0);
      const off = (yy - cy) / (y1 - y0);
      const shade = rnd() < 0.72 ? dark * 0.62 : light * 1.12;
      g.strokeStyle = `rgba(${v(shade)},${v(shade)},${v(shade)},${0.06 + rnd() * 0.2})`;
      g.lineWidth = 0.6 + rnd() * 1.8;
      g.beginPath();
      const ph = rnd() * 6;
      for (let x = -20; x <= W + 20; x += 40) {
        // lines bow round the figure's centre, as a flat-sawn board's do
        const dx = (x - cx) / W;
        const bow = Math.exp(-dx * dx * 16) * 26 * Math.sign(off || 1) * (1 - Math.min(1, Math.abs(off) * 2.2));
        const y = yy + bow + Math.sin(x * 0.006 + ph) * 3;
        if (x === -20) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    // the open pores: short dark ticks along the grain
    for (let i = 0; i < 2600 / planks; i++) {
      const x = rnd() * W;
      const y = y0 + rnd() * (y1 - y0);
      const a = 0.08 + rnd() * 0.22;
      g.strokeStyle = `rgba(0,0,0,${a})`;
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 6 + rnd() * 18, y + (rnd() - 0.5) * 0.8);
      g.stroke();
    }
    if (p > 0) {
      g.fillStyle = 'rgba(0,0,0,0.75)';
      g.fillRect(0, y0 - 1, W, 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function blotterTexture(tone: number, corner: number) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 820;
  const g = c.getContext('2d')!;
  const v = (t: number) => Math.round(255 * t);
  g.fillStyle = `rgb(${v(tone)},${v(tone)},${v(tone)})`;
  g.fillRect(0, 0, 1024, 820);
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  // the leather's pebble
  for (let i = 0; i < 16000; i++) {
    const x = rnd() * 1024;
    const y = rnd() * 820;
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
    g.beginPath();
    g.arc(x, y, 0.8 + rnd() * 2.4, 0, Math.PI * 2);
    g.fill();
  }
  // the tooled border and its corners
  g.strokeStyle = `rgb(${v(corner)},${v(corner)},${v(corner)})`;
  g.lineWidth = 3;
  g.strokeRect(30, 30, 964, 760);
  g.lineWidth = 1;
  g.strokeRect(42, 42, 940, 736);
  g.fillStyle = `rgb(${v(corner)},${v(corner)},${v(corner)})`;
  for (const [x, y, sx, sy] of [[0, 0, 1, 1], [1024, 0, -1, 1], [0, 820, 1, -1], [1024, 820, -1, -1]]) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + sx * 120, y);
    g.lineTo(x, y + sy * 120);
    g.closePath();
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** the desk, its props and its lights (a group, world space; visible = the shot) */
export function calDesk(cin: Cinema, at: THREE.Vector3) {
  const D = CAL_DESK;
  const g = new THREE.Group();
  const P = (x: number, y: number, z: number) => at.clone().add(new THREE.Vector3(x, y, z));
  const add = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => {
    o.position.copy(P(x, y, z));
    o.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    g.add(o);
    return o;
  };
  // the oak top
  const oak = oakTexture(D.size);
  const top = new THREE.Mesh(new THREE.BoxGeometry(D.size[0], 0.04, D.size[1]), silverMat(cin, 0.92, { rough: 0.5, clearcoat: 0.15, map: oak }));
  add(top, 0, -0.0215, 0);
  // the blotter (the calendar lies on it): a thin leather pad
  const bl = new THREE.Mesh(new THREE.BoxGeometry(D.blotter.w, 0.0015, D.blotter.h), silverMat(cin, 0.92, { rough: 0.62, map: blotterTexture(D.blotter.tone, D.blotter.corner) }));
  add(bl, 0, -0.00075 - 0.0003, 0.005);
  // the spectacles: two rims, a bridge, the arms folded back behind them
  const rimM = silverMat(cin, 0.7, { metal: 0.9, rough: 0.25, env: 0.3 });
  const specs = new THREE.Group();
  for (const sx of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0195, 0.0013, 8, 36), rimM);
    rim.position.set(sx * 0.0255, 0, 0);
    specs.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0188, 32), silverMat(cin, 0.8, { rough: 0.06, clearcoat: 1, env: 0.5 }));
    (lens.material as THREE.Material).transparent = true;
    (lens.material as THREE.MeshPhysicalMaterial).opacity = 0.16;
    lens.position.set(sx * 0.0255, 0, 0);
    specs.add(lens);
    // the arm: from the hinge at the rim's outside, back and a little inward
    const hinge = new THREE.Vector3(sx * 0.046, 0, 0);
    const curve = new THREE.CatmullRomCurve3([hinge, hinge.clone().add(new THREE.Vector3(sx * 0.004, -0.03, -0.008)), hinge.clone().add(new THREE.Vector3(-sx * 0.012, -0.078, -0.012)), hinge.clone().add(new THREE.Vector3(-sx * 0.024, -0.1, -0.024))]);
    specs.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0009, 6), rimM));
  }
  const bridge = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.0065, 0.004, 0), new THREE.Vector3(0, 0.0095, 0.002), new THREE.Vector3(0.0065, 0.004, 0)]);
  specs.add(new THREE.Mesh(new THREE.TubeGeometry(bridge, 10, 0.0011, 6), rimM));
  specs.rotation.set(-Math.PI / 2 + 0.28, 0, 0.5);
  add(specs, D.specs[0], 0.0215, D.specs[1]);
  // the inkwell: a square glass block, the ink in it, a hinged brass cap
  const well = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.07), silverMat(cin, 0.32, { rough: 0.05, clearcoat: 1, env: 0.7 }));
  glass.position.y = 0.025;
  well.add(glass);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.021, 0.012, 24), silverMat(cin, 0.55, { metal: 0.9, rough: 0.3, env: 0.4 }));
  collar.position.y = 0.056;
  well.add(collar);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.022, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), silverMat(cin, 0.55, { metal: 0.9, rough: 0.28, env: 0.4 }));
  cap.position.y = 0.06;
  well.add(cap);
  add(well, D.inkwell[0], 0, D.inkwell[1]);
  // the fountain pen on its tray
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.008, 0.045), silverMat(cin, 0.18, { rough: 0.3, clearcoat: 0.7 }));
  tray.rotation.y = 0.5;
  add(tray, D.pen[0], 0.004, D.pen[1]);
  const pen = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0065, 0.11, 14), silverMat(cin, 0.08, { rough: 0.15, clearcoat: 1 }));
  barrel.rotation.z = Math.PI / 2;
  pen.add(barrel);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.006, 14), silverMat(cin, 0.6, { metal: 0.9, rough: 0.3 }));
  band.rotation.z = Math.PI / 2;
  band.position.x = -0.02;
  pen.add(band);
  const sect = new THREE.Mesh(new THREE.ConeGeometry(0.0055, 0.022, 12), silverMat(cin, 0.1, { rough: 0.2, clearcoat: 1 }));
  sect.rotation.z = -Math.PI / 2;
  sect.position.x = 0.066;
  pen.add(sect);
  const nib = new THREE.Mesh(new THREE.ConeGeometry(0.0028, 0.018, 8), silverMat(cin, 0.7, { metal: 1, rough: 0.2, env: 0.4 }));
  nib.rotation.z = -Math.PI / 2;
  nib.scale.z = 0.3;
  nib.position.x = 0.083;
  pen.add(nib);
  pen.rotation.y = 0.5;
  add(pen, D.pen[0], 0.0145, D.pen[1]);
  // a stoppered bottle of the stuff, a little soft at the frame's far corner (no label: the shot isn't about it)
  const prof: [number, number][] = [[0.0, 0.0], [0.03, 0.0], [0.032, 0.004], [0.032, 0.085], [0.027, 0.1], [0.012, 0.112], [0.011, 0.128], [0.013, 0.13], [0.013, 0.135], [0.0, 0.135]];
  const bottle = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28), silverMat(cin, 0.26, { rough: 0.08, clearcoat: 1, env: 0.8, side: THREE.DoubleSide }));
  add(bottle, D.bottle[0], 0, D.bottle[1]);
  const stopper = new THREE.Mesh(new THREE.SphereGeometry(0.015, 16, 12), silverMat(cin, 0.5, { rough: 0.2, clearcoat: 1, env: 0.4 }));
  add(stopper, D.bottle[0], 0.148, D.bottle[1]);
  // the lamp's pool and the far side's fill
  const L = D.lamp;
  const lamp = new THREE.SpotLight(0xffffff, L.power, 3, L.angle, L.penumbra, 1.4);
  lamp.position.copy(P(...L.at));
  lamp.target.position.copy(at);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.radius = 6;
  g.add(lamp, lamp.target, new THREE.HemisphereLight(0xffffff, 0x202020, D.fill));
  return g;
}
