import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ClearLine } from './renderer.ts';
import { toon, type ToonMaterial } from './toon.ts';
import { TABLE_Y } from './set.ts';

/**
 * CLEAR LINE props on the table: June's laptop (its screen is the blue key on
 * her face), two mugs, Felix's glass with a melting ice cube and its puddle,
 * June's cardboard box with her desk plant, and Felix's offer letter.
 *
 * Every prop is a Group you can move; `letter` is posed each frame from a hand
 * (Hand.grip) and bends a little as it's waved (bendLetter).
 */

export interface Props {
  laptop: THREE.Group;
  screen: THREE.Mesh;
  /** the screen's centre and facing (world) for the laptop light */
  screenFrame(): { pos: THREE.Vector3; n: THREE.Vector3 };
  mugJ: THREE.Group;
  mugF: THREE.Group;
  glass: THREE.Group;
  box: THREE.Group;
  letter: THREE.Mesh;
  /** bend the letter: curl 0..1 (a soft curve across the sheet), flutter (a travelling wave) */
  bendLetter(curl: number, flutter: number): void;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const PRINT_FRAG = /* glsl */ `
  if (gl_FrontFacing) {
    vec4 tx = texture(uMap, vUv);
    inkC = tx.rgb; inkA = tx.a * 0.92;
  }
`;

const GLASS_FRAG = /* glsl */ `
  {
    // glass drawn the cartoon way: a dark rim where it turns away, two white glints
    vec3 V2 = normalize(cameraPosition - vW);
    float f = 1.0 - abs(dot(normalize(vNW), V2));
    float edge = smoothstep(0.78, 0.86, f);
    float g1 = smoothstep(0.02, 0.0, abs(fract(vUv.x + 0.13) - 0.5) - 0.012) * smoothstep(0.15, 0.25, vUv.y) * smoothstep(0.92, 0.8, vUv.y);
    float g2 = smoothstep(0.02, 0.0, abs(fract(vUv.x + 0.17) - 0.5) - 0.004) * smoothstep(0.2, 0.3, vUv.y) * smoothstep(0.7, 0.6, vUv.y);
    base = mix(base, vec3(1.0), max(g1, g2) * 0.9);
    shade = mix(shade, vec3(0.92), max(g1, g2) * 0.8);
    inkC = vec3(0.12, 0.13, 0.22); inkA = edge * 0.85;
    alpha = max(alpha, max(edge * 0.9, max(g1, g2) * 0.85));
  }
`;

function letterTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 1325;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  g.clearRect(0, 0, W, H);
  const ink = '#26222E';
  const blue = '#3D7BFF';
  // logo: a ring split by a bolt
  g.save();
  g.translate(118, 132);
  g.strokeStyle = blue;
  g.lineWidth = 15;
  g.beginPath();
  g.arc(0, 0, 40, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = blue;
  g.beginPath();
  g.moveTo(8, -40);
  g.lineTo(-16, 6);
  g.lineTo(2, 6);
  g.lineTo(-8, 40);
  g.lineTo(18, -8);
  g.lineTo(0, -8);
  g.closePath();
  g.fill();
  g.restore();
  g.fillStyle = ink;
  g.font = '800 54px "Inter Tight"';
  (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '8px';
  g.fillText('GALVANIC', 186, 152);
  (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
  g.fillStyle = blue;
  g.fillRect(96, 214, W - 192, 5);
  g.fillStyle = ink;
  g.font = '500 30px "Inter Tight"';
  g.fillText('October 7', 96, 290);
  g.font = '500 34px "Inter Tight"';
  g.fillText('Dear Felix,', 96, 372);
  g.font = '400 32px "Inter Tight"';
  g.fillText('We are pleased to offer you the position of', 96, 440);
  g.font = '800 58px "Inter Tight"';
  g.fillText('Senior Research Engineer', 96, 520);
  // body copy as grey lines
  g.fillStyle = 'rgba(38,34,46,0.42)';
  let y = 600;
  const widths = [0.92, 0.86, 0.95, 0.7, 0, 0.9, 0.82, 0.94, 0.88, 0.55, 0, 0.93, 0.8, 0.6];
  for (const w of widths) {
    if (w > 0) g.fillRect(96, y, (W - 192) * w, 15);
    y += w > 0 ? 40 : 30;
  }
  g.fillStyle = ink;
  g.font = '700 32px "Inter Tight"';
  g.fillText('Please reply by 9:00 a.m.', 96, y + 46);
  // signature
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(100, y + 170);
  g.bezierCurveTo(140, y + 100, 170, y + 210, 210, y + 150);
  g.bezierCurveTo(240, y + 110, 250, y + 190, 300, y + 160);
  g.bezierCurveTo(330, y + 140, 360, y + 170, 420, y + 150);
  g.stroke();
  g.font = '500 28px "Inter Tight"';
  g.fillText('The People Team', 96, y + 230);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function screenTexture(): THREE.CanvasTexture {
  const W = 1024, H = 640;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#CFE0FF');
  grd.addColorStop(1, '#9CC0FF');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#7FA6F4';
  g.fillRect(0, 0, W, 54);
  g.fillStyle = '#E8F0FF';
  g.fillRect(60, 110, W - 380, H - 170);
  g.fillStyle = '#5F86D8';
  let y = 150;
  for (let i = 0; i < 14; i++) {
    g.fillRect(100, y, (W - 480) * (0.5 + 0.5 * Math.abs(Math.sin(i * 2.3))), 12);
    y += 30;
  }
  g.fillStyle = '#B6CCF6';
  g.fillRect(W - 290, 110, 230, H - 170);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

export function buildProps(cl: ClearLine): Props {
  const L = cl.lights;
  const id = cl.ink('props', { color: '#2A1E28', width: 2.1, inner: 0.65, touch: 0.55, crease: 0.5, priority: 2 });
  const idPaper = cl.ink('paper', { color: '#2A1E28', width: 2.2, inner: 0.65, touch: 0.5, crease: 0.5, priority: 6 });
  const idBox = cl.ink('box', { color: '#2E1E1E', width: 2.1, inner: 0.65, touch: 0.55, crease: 0.55, priority: 2 });
  const idLeaf = cl.ink('leaf', { color: '#16261E', width: 1.7, inner: 0.65, touch: 0.6, crease: 0.4, priority: 2 });
  const idLap = cl.ink('laptop', { color: '#1E2030', width: 2.0, inner: 0.65, touch: 0.5, crease: 0.6, priority: 2 });
  const idIce = cl.ink('ice', { color: '#2A5A8A', width: 1.4, inner: 0.6, touch: 0.5, crease: 0.4, priority: 2 });

  // ---- the laptop: hinge away from June, lid open toward her
  const laptop = new THREE.Group();
  const alu = toon(L, { base: '#CBD0DA', shade: '#5A6182', id: idLap, rim: 0.6, spec: 0.7, specSize: 0.012 });
  const keys = toon(L, { base: '#2C2F3C', shade: '#171923', id: idLap, rim: 0.2 });
  const baseG = new RoundedBoxGeometry(0.215, 0.012, 0.31, 2, 0.004);
  const base = new THREE.Mesh(baseG, alu);
  base.position.y = 0.006;
  laptop.add(base);
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.002, 0.26), keys);
  kb.position.set(0.038, 0.0125, 0);
  laptop.add(kb);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.0015, 0.11), toon(L, { base: '#BCC2CE', shade: '#545B7C', id: idLap }));
  pad.position.set(-0.058, 0.0125, 0);
  laptop.add(pad);
  const lid = new THREE.Group();
  lid.position.set(0.105, 0.012, 0);
  lid.rotation.z = THREE.MathUtils.degToRad(-104);
  laptop.add(lid);
  const lidM = new THREE.Mesh(new RoundedBoxGeometry(0.205, 0.007, 0.31, 2, 0.003), alu);
  lidM.position.set(-0.1025, 0.0035, 0);
  lid.add(lidM);
  const screenM = toon(L, { base: '#B8D0FF', id: idLap, flat: true, glow: 0.22, frag: /* glsl */ `
    { vec4 tx = texture(uScreen, vUv); base = tx.rgb; }
  `, uniforms: { uScreen: { value: screenTexture() } } });
  // the screen on the lid's inner face: texture up toward the lid's top edge, facing June
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.285, 0.185), screenM);
  screen.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(-1, 0, 0), V(0, -1, 0)));
  screen.position.set(-0.1025, -0.0006, 0);
  lid.add(screen);
  // a small sticker on the back of the lid: a hand held up, "stop"
  const stk = new THREE.Mesh(new THREE.CircleGeometry(0.022, 32), toon(L, { base: '#3D7BFF', shade: '#26406E', id: idLap, frag: /* glsl */ `
    { vec2 p = vL.xy / 0.022; float bar = step(abs(p.x), 0.5) * step(abs(p.y), 0.16); inkC = vec3(0.97, 0.96, 1.0); inkA = bar; }
  ` }));
  stk.position.set(-0.12, 0.0072, 0.06);
  stk.rotation.set(-Math.PI / 2, 0, 0);
  lid.add(stk);
  laptop.position.set(-0.31, TABLE_Y, 0.03);
  laptop.rotation.y = -0.08;
  cl.world.add(laptop);
  const screenFrame = () => {
    laptop.updateMatrixWorld(true);
    const pos = V(-0.1025, 0.02, 0).applyMatrix4(lid.matrixWorld);
    const n = V(0, -1, 0).transformDirection(lid.matrixWorld);
    return { pos, n };
  };

  // ---- mugs
  const mug = (color: string, shadeC: string, band: string | null) => {
    const g = new THREE.Group();
    const pts = [
      [0.0, 0.0], [0.038, 0.0], [0.041, 0.004], [0.042, 0.092], [0.038, 0.094], [0.035, 0.09], [0.035, 0.012], [0.0, 0.012],
    ].map(([r, y]) => new THREE.Vector2(r + 1e-4, y));
    const m = toon(L, { base: color, shade: shadeC, id, rim: 0.6, spec: 0.8, specSize: 0.018, side: THREE.DoubleSide, lap: 0, frag: band ? /* glsl */ `
      { float b = step(0.05, vL.y) * step(vL.y, 0.064) * step(0.039, length(vL.xz)); base = mix(base, uBand2, b); shade = mix(shade, uBand2 * 0.45, b); }
    ` : '', uniforms: band ? { uBand2: { value: new THREE.Color().setHex(parseInt(band.slice(1), 16), THREE.LinearSRGBColorSpace) } } : {} });
    g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 40), m));
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0065, 12, 24, Math.PI * 1.15), m);
    handle.position.set(0.042, 0.05, 0);
    handle.rotation.z = -Math.PI / 2 - 0.25;
    g.add(handle);
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.035, 32), toon(L, { base: '#8A4E32', shade: '#3C2430', id, rim: 0, spec: 0.6, specSize: 0.01 }));
    tea.rotation.x = -Math.PI / 2;
    tea.position.y = 0.07;
    g.add(tea);
    cl.world.add(g);
    return g;
  };
  const mugJ = mug('#CF6F52', '#673A48', null);
  mugJ.position.set(-0.47, TABLE_Y, -0.17);
  mugJ.rotation.y = 2.2;
  const mugF = mug('#F1EDE5', '#6F7092', '#3D7BFF');
  mugF.position.set(0.2, TABLE_Y, -0.31);
  mugF.rotation.y = 0.6;

  // ---- the glass with a melting ice cube, and its puddle
  const glass = new THREE.Group();
  const gpts = [[0.0, 0.0], [0.036, 0.0], [0.038, 0.012], [0.042, 0.105], [0.039, 0.105], [0.035, 0.014], [0.0, 0.014]].map(([r, y]) => new THREE.Vector2(r + 1e-4, y));
  const glassM = toon(L, { base: '#DCEBFF', shade: '#6C7AA8', id, alpha: 0.32, rim: 0.0, frag: GLASS_FRAG, side: THREE.DoubleSide, shadows: false });
  const gmesh = new THREE.Mesh(new THREE.LatheGeometry(gpts, 48), glassM);
  gmesh.renderOrder = 2;
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.0375, 0.035, 0.045, 40), toon(L, { base: '#B9D7F2', shade: '#5A6E9E', id, alpha: 0.4, rim: 0, shadows: false }));
  water.position.y = 0.014 + 0.0225;
  water.renderOrder = 1;
  const surf = new THREE.Mesh(new THREE.CircleGeometry(0.0372, 40), toon(L, { base: '#D6E8FA', shade: '#7088B8', id, alpha: 0.55, rim: 0, shadows: false, frag: /* glsl */ `
    { float r = length(vL.xy) / 0.0372; inkC = vec3(0.2, 0.32, 0.55); inkA = smoothstep(0.9, 0.97, r) * 0.7; }
  ` }));
  surf.rotation.x = -Math.PI / 2;
  surf.position.y = 0.059;
  surf.renderOrder = 1;
  const iceM = toon(L, { base: '#E8F6FF', shade: '#8FB0D8', id: idIce, rim: 0.6, spec: 1, specSize: 0.06, lap: 0.5 });
  const ice = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.03, 0.034, 3, 0.009), iceM);
  ice.position.set(0.004, 0.062, -0.002);
  ice.rotation.set(0.25, 0.6, 0.12);
  glass.add(ice, water, surf, gmesh);
  const puddleM = toon(L, { base: '#C99258', shade: '#6E4A4E', id: cl.ink('puddle', { color: '#5A3A30', width: 0.0 }), rim: 0, frag: /* glsl */ `
    { vec2 p = vL.xy; float a = atan(p.y, p.x); float r = length(p) / (0.07 * (1.0 + 0.12 * sin(a * 3.0) + 0.07 * sin(a * 5.0 + 1.0)));
      float hl = smoothstep(0.012, 0.0, abs(r - 0.72) - 0.02) * smoothstep(0.2, 0.9, sin(a + 2.2));
      base = mix(base, vec3(1.0, 0.97, 0.92), hl * 0.8); }
  ` });
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.1, 48), puddleM);
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(0.035, 0.0006, 0.02);
  glass.add(puddle);
  glass.position.set(0.37, TABLE_Y, 0.19);
  cl.world.add(glass);

  // ---- June's box, flaps open, her desk plant poking out
  const box = new THREE.Group();
  const kraft = toon(L, { base: '#CF9F66', shade: '#6C4D4D', id: idBox, rim: 0.4, side: THREE.DoubleSide, lap: 0 });
  const bw = 0.3, bh = 0.19, bd = 0.23, th = 0.005;
  const panel = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), kraft);
    m.position.set(x, y, z);
    box.add(m);
    return m;
  };
  panel(bw, th, bd, 0, th / 2, 0);
  panel(bw, bh, th, 0, bh / 2, bd / 2);
  panel(bw, bh, th, 0, bh / 2, -bd / 2);
  panel(th, bh, bd, bw / 2, bh / 2, 0);
  panel(th, bh, bd, -bw / 2, bh / 2, 0);
  const flap = (w: number, d: number, hx: number, hz: number, axis: 'x' | 'z', ang: number) => {
    const g = new THREE.Group();
    g.position.set(hx, bh, hz);
    const m = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? w : d, th, axis === 'x' ? d : w), kraft);
    if (axis === 'x') m.position.set(0, 0, Math.sign(hz) * d / 2);
    else m.position.set(Math.sign(hx) * d / 2, 0, 0);
    g.add(m);
    if (axis === 'x') g.rotation.x = Math.sign(hz) * ang;
    else g.rotation.z = -Math.sign(hx) * ang;
    box.add(g);
  };
  flap(bw, bd * 0.5, 0, bd / 2, 'x', 1.9);
  flap(bw, bd * 0.5, 0, -bd / 2, 'x', 2.15);
  flap(bd, bw * 0.38, bw / 2, 0, 'z', 1.7);
  flap(bd, bw * 0.38, -bw / 2, 0, 'z', 2.0);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.002), toon(L, { base: '#E6C894', shade: '#7A6050', id: idBox, spec: 0.6, specSize: 0.01 }));
  tape.position.set(0.06, bh - 0.06, bd / 2 + 0.004);
  box.add(tape);
  // the plant: a snake plant in a white pot
  const potM = toon(L, { base: '#F2EEE6', shade: '#5C5F84', id, rim: 0.5, lap: 0 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.045, 0.12, 32), potM);
  pot.position.set(-0.05, 0.065, 0.0);
  box.add(pot);
  const leafM = toon(L, { base: '#5FA05E', shade: '#1F4A42', id: idLeaf, rim: 0.6, side: THREE.DoubleSide, lap: 0, frag: /* glsl */ `
    { float b = smoothstep(0.35, 0.5, abs(fract(vL.y * 26.0 + sin(vL.y * 60.0) * 0.3) - 0.5)) * 0.18; base = mix(base, base * vec3(0.72, 0.86, 0.7), b); shade *= 1.0 - b * 0.4;
      float edge = smoothstep(0.7, 0.92, abs(vUv.x - 0.5) * 2.0); base = mix(base, vec3(0.86, 0.85, 0.48), edge * 0.85); }
  ` });
  const leaf = (h: number, w: number, lean: number, yaw: number, dx: number, dz: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.quadraticCurveTo(-w * 0.62, h * 0.55, 0, h);
    s.quadraticCurveTo(w * 0.62, h * 0.55, w / 2, 0);
    s.closePath();
    const g = new THREE.ShapeGeometry(s, 10);
    // uv.x across the blade for the yellow edge
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h);
    // a gentle fold along the midrib
    for (let i = 0; i < p.count; i++) p.setZ(i, -Math.abs(p.getX(i)) * 0.35);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, leafM);
    m.position.set(-0.05 + dx, 0.11, dz);
    m.rotation.set(lean, yaw, 0, 'YXZ');
    box.add(m);
  };
  leaf(0.3, 0.05, -0.08, 0.2, 0.0, 0.0);
  leaf(0.26, 0.045, 0.22, 1.4, 0.012, 0.01);
  leaf(0.22, 0.045, -0.3, 2.6, -0.01, 0.006);
  leaf(0.24, 0.04, 0.32, -0.9, 0.008, -0.012);
  leaf(0.18, 0.04, -0.4, -2.2, -0.012, -0.008);
  // a couple of folders standing in the box
  const fold = toon(L, { base: '#E9C46A', shade: '#6E5A55', id, rim: 0.3 });
  const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.2, 0.18), fold);
  f1.position.set(0.09, 0.11, 0.0);
  f1.rotation.z = -0.16;
  box.add(f1);
  const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.19, 0.17), toon(L, { base: '#E2E7F0', shade: '#5A6082', id, rim: 0.3 }));
  f2.position.set(0.075, 0.105, 0.01);
  f2.rotation.z = -0.08;
  box.add(f2);
  box.position.set(-0.13, TABLE_Y, -0.33);
  box.rotation.y = 0.22;
  cl.world.add(box);

  // ---- the offer letter (posed from a hand each frame)
  const lw = 0.216, lh = 0.279;
  const lg = new THREE.PlaneGeometry(lw, lh, 10, 14);
  const rest = Float32Array.from(lg.attributes.position.array as Float32Array);
  const paperM = toon(L, { base: '#F7F3EA', shade: '#9A9AB6', id: idPaper, rim: 0.5, side: THREE.DoubleSide, frag: PRINT_FRAG, uniforms: { uMap: { value: letterTexture() } } });
  const letter = new THREE.Mesh(lg, paperM);
  cl.world.add(letter);
  const bendLetter = (curl: number, flutter: number) => {
    const p = lg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = rest[i * 3], y = rest[i * 3 + 1];
      const u = x / lw, v = y / lh + 0.5;
      const z = curl * 0.018 * (1 - Math.cos(u * Math.PI * 2)) * 0.5 + flutter * 0.012 * Math.sin(v * 3.0 + u * 2.0) * v;
      p.setXYZ(i, x, y, z - curl * 0.02 * v * v);
    }
    p.needsUpdate = true;
    lg.computeVertexNormals();
  };
  bendLetter(0.4, 0);

  return { laptop, screen, screenFrame, mugJ, mugF, glass, box, letter, bendLetter };
}
