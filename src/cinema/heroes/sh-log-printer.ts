import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { CF } from './ic-studio.ts';
import { SH } from '../songs/sixteen/palette.ts';
import { LOG as LOG_WORDS } from '../songs/sixteen/copy.ts';

/**
 * THE PRINTER's body (part of THE LOG, heroes/sh-log.ts; builder B): a 1980s
 * wide-carriage 9-pin dot-matrix printer in putty-beige ABS. Built once by
 * ShLog; nothing here is public API beyond `buildPrinter`.
 *
 * Local frame as ShLog: metres, the stand's top at y = TOP, +z the front. The
 * platen's axis runs along x at (PLATEN.y, PLATEN.z); the paper leaves its
 * front face (z = PLATEN.z + PLATEN.r) and rises, leaning back by LEAN. In
 * front of the print line, in the carriage well: the head on two chrome rods,
 * the ribbon cartridge and its ribbon across the print line, all under a
 * sloped smoked-acrylic window; above it, the paper bail with its rollers and
 * the two pull tractors on the paper's edges.
 */

export interface PrinterDims {
  top: number;
  platenY: number;
  platenZ: number;
  platenR: number;
  lean: number;
  paperW: number; // mm
}

const lin = (hex: string) => new THREE.Color(hex);

/** ABS with a fine moulded stipple (colour and roughness), via object-space noise */
function abs(color: string, env: THREE.Texture, rough = 0.48) {
  const m = new THREE.MeshStandardMaterial({ color: lin(color), roughness: rough, metalness: 0, envMap: env, envMapIntensity: 0.5 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAP;\n${NOISE}`)
      .replace('#include <map_fragment>', `{ float st = vnoise(vAP * 900.0); diffuseColor.rgb *= 0.97 + 0.05 * st; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + (vnoise(vAP * 900.0) - 0.5) * 0.18, 0.05, 1.0);`);
  };
  m.customProgramCacheKey = () => `sh-abs-${color}-${rough}`;
  return m;
}

function labelTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function buildPrinter(env: THREE.Texture, D: PrinterDims) {
  const g = new THREE.Group();
  const beige = abs('#BDB4A1', env, 0.46);
  const beigeDark = abs('#A69D8A', env, 0.5);
  const charcoal = abs('#26272A', env, 0.55);
  const black = new THREE.MeshStandardMaterial({ color: lin('#0E0E10'), roughness: 0.62, metalness: 0.05, envMap: env, envMapIntensity: 0.3 });
  const rubber = new THREE.MeshStandardMaterial({ color: lin('#0B0B0C'), roughness: 0.9, metalness: 0, envMap: env, envMapIntensity: 0.15 });
  const chrome = new THREE.MeshStandardMaterial({ color: lin('#C3C9CF'), roughness: 0.16, metalness: 1, envMap: env, envMapIntensity: 1.1 });
  const alu = new THREE.MeshStandardMaterial({ color: lin('#8C9198'), roughness: 0.35, metalness: 0.9, envMap: env, envMapIntensity: 0.9 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: lin('#141416'), roughness: 0.75, metalness: 0, envMap: env, envMapIntensity: 0.25 });
  const smoked = new THREE.MeshPhysicalMaterial({ color: lin('#3A2A1C'), roughness: 0.04, metalness: 0, transparent: true, opacity: 0.32, envMap: env, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide });
  const y0 = D.top;
  const W = 0.64;
  const pz = D.platenZ;
  const paperZ = pz + D.platenR;

  // ---- the shell: base tub, front deck, rear housing round the platen, a seam between the halves
  const base = new THREE.Mesh(new RoundedBoxGeometry(W, 0.06, 0.41, 4, 0.016), beigeDark);
  base.position.set(0, y0 + 0.03, 0.025);
  const deck = new THREE.Mesh(new RoundedBoxGeometry(W, 0.05, 0.17, 4, 0.02), beige);
  deck.position.set(0, y0 + 0.07, 0.145);
  const rear = new THREE.Mesh(new RoundedBoxGeometry(W, 0.12, 0.12, 4, 0.024), beige);
  rear.position.set(0, y0 + 0.075, pz - 0.084);
  // the side cheeks of the carriage well (left and right of the paper path)
  for (const sx of [-1, 1]) {
    const ch = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.1, 0.16, 3, 0.014), beige);
    ch.position.set(sx * (W / 2 - 0.025), y0 + 0.07, pz + 0.05);
    g.add(ch);
  }
  // the carriage well's floor (dark, deep)
  const well = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.01, 0.12), charcoal);
  well.position.set(0, y0 + 0.06, pz + 0.07);
  const seam = new THREE.Mesh(new THREE.BoxGeometry(W + 0.002, 0.003, 0.412), black);
  seam.position.set(0, y0 + 0.061, 0.025);
  g.add(base, deck, rear, well, seam);

  // ---- the platen, its knob (knurled) and the paper's entry slot behind
  const platen = new THREE.Mesh(new THREE.CylinderGeometry(D.platenR, D.platenR, 0.52, 40), rubber);
  platen.rotation.z = Math.PI / 2;
  platen.position.set(0, D.platenY, pz);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.026, 36), charcoal);
  knob.rotation.z = Math.PI / 2;
  knob.position.set(W / 2 + 0.014, D.platenY, pz);
  const knurl = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0025, 6, 48), black);
  knurl.rotation.y = Math.PI / 2;
  knurl.position.copy(knob.position);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.6, 12), alu);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(0.02, D.platenY, pz);
  g.add(platen, knob, knurl, axle);

  // ---- the carriage: two chrome rods, the head (finned heatsink, a nose to the paper), the ribbon cartridge
  for (const [dy, dz] of [
    [-0.03, 0.03],
    [-0.012, 0.052],
  ]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, W - 0.09, 16), chrome);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, D.platenY + dy, pz + dz);
    g.add(rod);
  }
  const head = new THREE.Group();
  const hb = new THREE.Mesh(new RoundedBoxGeometry(0.046, 0.034, 0.052, 2, 0.004), black);
  hb.position.set(0, D.platenY - 0.016, pz + 0.05);
  head.add(hb);
  for (let i = 0; i < 6; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.0022), alu);
    fin.position.set(0, D.platenY + 0.001, pz + 0.034 + i * 0.0066);
    head.add(fin);
  }
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.024), alu);
  nose.position.set(0, D.platenY, paperZ + 0.016);
  const nosePlate = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, 0.002), chrome);
  nosePlate.position.set(0, D.platenY, paperZ + 0.0045);
  head.add(nose, nosePlate);
  g.add(head);
  const cart = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.022, 0.03, 2, 0.006), black);
  cart.position.set(0, D.platenY - 0.034, pz + 0.085);
  g.add(cart);
  // the ribbon across the print line (13 mm, on edge), with its two runs back to the cartridge ends
  const rib = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.013, 0.0008), ribbonMat);
  rib.position.set(0, D.platenY + 0.0005, paperZ + 0.0025);
  g.add(rib);
  for (const sx of [-1, 1]) {
    const run = new THREE.Mesh(new THREE.BoxGeometry(0.0008, 0.013, 0.07), ribbonMat);
    run.position.set(sx * 0.25, D.platenY - 0.012, paperZ + 0.038);
    run.rotation.x = 0.35;
    g.add(run);
  }

  // ---- the smoked window over the well: sloping from the deck up to just in front of the paper
  const wa = new THREE.Vector2(pz + 0.13, y0 + 0.097); // front edge (z, y)
  const wb = new THREE.Vector2(paperZ + 0.011, D.platenY + 0.0125); // back edge: just above the ribbon, so printed lines clear it
  const wl = wa.distanceTo(wb);
  const win = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.003, wl), smoked);
  win.position.set(0, (wa.y + wb.y) / 2, (wa.x + wb.x) / 2);
  win.rotation.x = Math.atan2(wb.y - wa.y, wa.x - wb.x);
  win.renderOrder = 3;
  g.add(win);
  // its two moulded hinge lugs at the back corners
  for (const sx of [-1, 1]) {
    const lug = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.012, 0.02, 2, 0.004), charcoal);
    lug.position.set(sx * (W / 2 - 0.062), wb.y + 0.002, wb.x + 0.006);
    g.add(lug);
  }

  // ---- the paper bail: a chrome bar with rubber rollers lying on the paper, above the window
  const bailY = D.platenY + 0.078;
  const paperAt = (y: number) => paperZ - (y - D.platenY) * Math.tan(D.lean);
  const bz = paperAt(bailY) + 0.0068;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.5, 12), chrome);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, bailY, bz);
  g.add(bar);
  for (const x of [-0.16, -0.06, 0.06, 0.16]) {
    const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.014, 20), rubber);
    rl.rotation.z = Math.PI / 2;
    rl.position.set(x, bailY, paperAt(bailY) + 0.0063);
    g.add(rl);
  }
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.05, 0.008), alu);
    arm.position.set(sx * 0.25, bailY - 0.022, bz - 0.004);
    g.add(arm);
  }

  // ---- the pull tractors on the paper's edges: a black body behind, a hinged door in front of the holes
  const hx = (D.paperW / 2 - 6.35) / 1000;
  for (const sx of [-1, 1]) {
    const tg = new THREE.Group();
    const ty = D.platenY + 0.125;
    tg.position.set(sx * hx, ty, paperAt(ty));
    tg.rotation.x = -D.lean;
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.09, 0.028, 2, 0.005), charcoal);
    body.position.set(sx * 0.004, 0, -0.016);
    const door = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.078, 0.004, 2, 0.0015), black);
    door.position.set(sx * -0.0015, 0, 0.0035);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.06, 0.002), charcoal);
    ridge.position.set(sx * -0.0015, 0, 0.0062);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.012), beigeDark);
    lever.position.set(sx * 0.02, 0.036, -0.01);
    tg.add(body, door, ridge, lever);
    g.add(tg);
  }

  // ---- the control strip (front right): a dark membrane panel, three lamps, three buttons, printed legends
  const pw = 0.2;
  const ph = 0.06;
  const legends = labelTex(1024, 307, (c) => {
    c.fillStyle = '#2A2B2D';
    c.fillRect(0, 0, 1024, 307);
    c.strokeStyle = '#8E8B82';
    c.lineWidth = 4;
    c.strokeRect(14, 14, 996, 279);
    c.fillStyle = '#D9D4C6';
    LOG_WORDS.lamps.forEach((l, i) => {
      drawFitted(c, fitText(c, l, { x: 40 + i * 160, y: 36, w: 150, h: 46 }, { id: 'sixteen/log/printer-lamp', family: CF.sans, weight: 500, maxSize: 30, minSize: 10, upper: true, align: 'center', valign: 'middle', maxLines: 1 }));
    });
    LOG_WORDS.buttons.forEach((l, i) => {
      drawFitted(c, fitText(c, l, { x: 520 + i * 160, y: 36, w: 150, h: 46 }, { id: 'sixteen/log/printer-button', family: CF.sans, weight: 500, maxSize: 30, minSize: 10, upper: true, align: 'center', valign: 'middle', maxLines: 1 }));
    });
  });
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: legends, roughness: 0.55, metalness: 0, envMap: env, envMapIntensity: 0.3 }));
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(W / 2 - 0.13, y0 + 0.0952, 0.17);
  g.add(strip);
  const lamps: THREE.MeshStandardMaterial[] = [];
  const lampG = new THREE.SphereGeometry(0.0034, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  [SH.logGreen, SH.logGreen, '#FF8A1F'].forEach((col, i) => {
    const m = new THREE.MeshStandardMaterial({ color: lin('#20241F'), emissive: lin(col), emissiveIntensity: 0, roughness: 0.2, envMap: env, envMapIntensity: 0.6 });
    lamps.push(m);
    const lamp = new THREE.Mesh(lampG, m);
    lamp.position.set(W / 2 - 0.13 - pw / 2 + (0.04 + i * 0.16) * (pw / 1.024) + 0.0145, y0 + 0.0955, 0.17 + 0.008);
    g.add(lamp);
  });
  const btnG = new RoundedBoxGeometry(0.018, 0.006, 0.012, 2, 0.002);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(btnG, beigeDark);
    b.position.set(W / 2 - 0.13 - pw / 2 + (0.52 + i * 0.16) * (pw / 1.024) + 0.0145, y0 + 0.0975, 0.17 + 0.008);
    g.add(b);
  }
  // the model badge on the front face (silver on black, raised)
  const badge = labelTex(512, 128, (c) => {
    c.fillStyle = '#121214';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#C7CBCF';
    drawFitted(c, fitText(c, LOG_WORDS.model, { x: 20, y: 12, w: 472, h: 104 }, { id: 'sixteen/log/printer-badge', family: CF.display7, weight: 700, maxSize: 90, minSize: 20, upper: true, align: 'center', valign: 'middle', tracking: 0.18, maxLines: 1 }));
  });
  const bd = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.019, 0.002), [black, black, black, black, new THREE.MeshStandardMaterial({ map: badge, roughness: 0.3, metalness: 0.5, envMap: env, envMapIntensity: 0.8 }), black]);
  bd.position.set(-W / 2 + 0.07, y0 + 0.07, 0.145 + 0.086);
  g.add(bd);
  // vents in the deck (left): moulded slots
  for (let i = 0; i < 9; i++) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.0012, 0.0042), black);
    v.position.set(-W / 2 + 0.11, y0 + 0.0952, 0.105 + i * 0.011);
    g.add(v);
  }
  return { group: g, head, lamps, window: win, bailY };
}
