import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { hash } from '../../../kit/anim.ts';
import { silverMat, silver } from '../../../heroes/al-film.ts';
import { A_INTRO } from '../copy.ts';

/**
 * THE SOUND SHORT's stage (intro, builder A): the little studio set the crooner sings his introduction on,
 * photographed on nitrate. A sign-painted backdrop (a trompe-l'oeil swagged drape, a painted deco sunburst that
 * sits behind his head like a halo, a painted banner with his billing), real velvet side drapes with tie-backs,
 * a standard lamp with a fringed shade, a potted palm, polished boards. Everything in SILVER tones (al-film).
 * Origin: the crooner's mark on the floor; he faces +z; the backdrop hangs at z = BACK.
 *
 *   const set = new SoundStage(cin);  ctx.group.add(set.group);  set.update(t, { lamp: 1 });
 *   set.lights: key (high front-left arc), back (the halo), fill, drape (the pool on the backdrop)
 */

export const STAGE = {
  /** the backdrop's distance behind the crooner (m) */
  BACK: -2.4,
  /** the backdrop's size (m) */
  W: 7.2,
  H: 4.2,
  /** the sunburst's centre on the backdrop (m above the floor): behind his head */
  HALO_Y: 1.72,
};

/** a sign-painter's backdrop in greys (painted, not photographed: flat shading, visible strokes) */
function paintBackdrop(): HTMLCanvasElement {
  const W = 2400;
  const H = Math.round((W * STAGE.H) / STAGE.W);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  const g = (v: number, a = 1) => `rgba(${Math.round(v * 255)},${Math.round(v * 250)},${Math.round(v * 242)},${a})`;
  // ground: a soft painted wall, darker toward the edges
  const bg = c.createRadialGradient(W / 2, H * 0.48, 40, W / 2, H * 0.5, W * 0.62);
  bg.addColorStop(0, g(0.62));
  bg.addColorStop(0.55, g(0.44));
  bg.addColorStop(1, g(0.2));
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  // the painted sunburst: alternating rays from a point behind his head
  const hx = W / 2;
  const hy = H * (1 - STAGE.HALO_Y / STAGE.H);
  const N = 36;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2;
    const a1 = ((i + 0.5) / N) * Math.PI * 2;
    c.beginPath();
    c.moveTo(hx, hy);
    c.lineTo(hx + Math.cos(a0) * W, hy + Math.sin(a0) * W);
    c.lineTo(hx + Math.cos(a1) * W, hy + Math.sin(a1) * W);
    c.closePath();
    const rg = c.createRadialGradient(hx, hy, 0, hx, hy, W * 0.55);
    rg.addColorStop(0, g(0.85, 0.55));
    rg.addColorStop(0.5, g(0.7, 0.18));
    rg.addColorStop(1, g(0.6, 0));
    c.fillStyle = rg;
    c.fill();
  }
  // concentric deco rings round the halo
  for (const [r, w, v] of [[230, 10, 0.86], [262, 4, 0.78], [420, 6, 0.7], [440, 2, 0.66]] as const) {
    c.beginPath();
    c.arc(hx, hy, r, 0, Math.PI * 2);
    c.lineWidth = w;
    c.strokeStyle = g(v, 0.85);
    c.stroke();
  }
  // a stepped (ziggurat) arch framing the halo
  c.lineWidth = 8;
  c.strokeStyle = g(0.8, 0.7);
  for (let k = 0; k < 3; k++) {
    const ww = 1180 - k * 70;
    const top = hy - 560 + k * 40;
    c.beginPath();
    c.moveTo(hx - ww / 2, H);
    c.lineTo(hx - ww / 2, top + 140);
    c.lineTo(hx - ww / 2 + 70, top + 140);
    c.lineTo(hx - ww / 2 + 70, top + 70);
    c.lineTo(hx - ww / 2 + 140, top + 70);
    c.lineTo(hx - ww / 2 + 140, top);
    c.lineTo(hx + ww / 2 - 140, top);
    c.lineTo(hx + ww / 2 - 140, top + 70);
    c.lineTo(hx + ww / 2 - 70, top + 70);
    c.lineTo(hx + ww / 2 - 70, top + 140);
    c.lineTo(hx + ww / 2, top + 140);
    c.lineTo(hx + ww / 2, H);
    c.stroke();
  }
  // the painted swag drape across the top and down the sides (trompe-l'oeil folds, flat painted shading)
  const swag = (x0: number, x1: number, y0: number, sag: number) => {
    for (let f = 0; f < 9; f++) {
      const u = f / 8;
      c.beginPath();
      c.moveTo(x0, y0 + u * 30);
      c.quadraticCurveTo((x0 + x1) / 2, y0 + sag * (0.55 + 0.5 * u), x1, y0 + u * 30);
      c.lineWidth = 34 - u * 18;
      c.strokeStyle = g(f % 2 ? 0.2 : 0.34, 0.95);
      c.stroke();
    }
    // fringe
    for (let x = x0; x < x1; x += 9) {
      const u = (x - x0) / (x1 - x0);
      const y = y0 + 30 + sag * 1.05 * (4 * u * (1 - u));
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 2, y + 34);
      c.lineWidth = 3;
      c.strokeStyle = g(0.72, 0.8);
      c.stroke();
    }
  };
  const nS = 4;
  for (let i = 0; i < nS; i++) swag((i / nS) * W - 30, ((i + 1) / nS) * W + 30, 30, 210);
  // side drapes: painted vertical folds
  for (const side of [0, 1]) {
    const x0 = side ? W - 330 : 0;
    for (let x = 0; x < 330; x += 6) {
      const v = 0.18 + 0.2 * (0.5 + 0.5 * Math.sin((x / 330) * Math.PI * 7 + side));
      c.fillStyle = g(v);
      c.fillRect(x0 + x, 0, 6, H);
    }
    // a painted tassel tie-back
    const tx = side ? W - 300 : 300;
    c.beginPath();
    c.ellipse(tx, H * 0.56, 26, 60, 0, 0, Math.PI * 2);
    c.fillStyle = g(0.78);
    c.fill();
  }
  // the banner with his billing, painted in a ribbon above the arch
  const bx = W / 2;
  const by = hy - 700;
  c.save();
  c.fillStyle = g(0.82);
  c.beginPath();
  c.moveTo(bx - 520, by - 70);
  c.quadraticCurveTo(bx, by - 110, bx + 520, by - 70);
  c.lineTo(bx + 560, by + 10);
  c.lineTo(bx + 520, by + 70);
  c.quadraticCurveTo(bx, by + 30, bx - 520, by + 70);
  c.lineTo(bx - 560, by + 10);
  c.closePath();
  c.fill();
  c.lineWidth = 5;
  c.strokeStyle = g(0.3);
  c.stroke();
  c.fillStyle = g(0.14);
  const r1 = fitText(c, A_INTRO.drapeBanner, { x: bx - 430, y: by - 78, w: 860, h: 100 }, { id: 'alarm/intro/banner', family: 'Big Shoulders Display', weight: 800, maxSize: 96, minSize: 30, upper: true, align: 'center', valign: 'middle', tracking: 0.22, padding: 0 });
  drawFitted(c, r1);
  const r2 = fitText(c, A_INTRO.drapeSub, { x: bx - 380, y: by + 14, w: 760, h: 48 }, { id: 'alarm/intro/banner-sub', family: 'Fraunces', weight: 500, italic: true, maxSize: 44, minSize: 16, align: 'center', valign: 'middle', padding: 0 });
  drawFitted(c, r2);
  c.restore();
  // brush texture: long soft strokes and speckle (scene paint on canvas)
  for (let i = 0; i < 2600; i++) {
    const x = hash(i * 1.31) * W;
    const y = hash(i * 2.77) * H;
    const l = 20 + 90 * hash(i * 3.3);
    const a = (hash(i * 4.1) - 0.5) * 0.6 + (hash(i * 9.1) < 0.5 ? 0 : Math.PI / 2);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.lineWidth = 2 + 6 * hash(i * 5.7);
    c.strokeStyle = g(hash(i * 6.1) < 0.5 ? 0.0 : 1.0, 0.03 + 0.03 * hash(i * 7.3));
    c.stroke();
  }
  return cv;
}

/** a pleated velvet drape (static), hanging from y = h, gathered toward a tie-back at `tie` (0..1 of its height) */
function drapeGeo(w: number, h: number, side: number) {
  const g = new THREE.PlaneGeometry(w, h, 90, 30);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + w / 2; // 0..w (0 = the inner edge)
    const y = p.getY(i) + h / 2; // 0..h
    const v = y / h;
    // gathered at the tie-back (v ≈ 0.45): the inner edge pulls outward
    const pull = Math.exp(-Math.pow((v - 0.45) / 0.18, 2)) * 0.55 + (v < 0.45 ? 0.35 * (0.45 - v) : 0);
    const xx = x * (1 - pull) + w * pull;
    const k = 6.2831 / 0.24;
    const z = (0.045 + 0.06 * pull) * Math.sin(x * k + v * 0.8);
    p.setXYZ(i, side * (xx - w / 2), y - h / 2, z);
  }
  g.computeVertexNormals();
  return g;
}

export interface StageState {
  lamp?: number;
  key?: number;
  back?: number;
}

export class SoundStage {
  readonly group = new THREE.Group();
  readonly lights: { key: THREE.SpotLight; back: THREE.SpotLight; fill: THREE.HemisphereLight; drape: THREE.SpotLight; lamp: THREE.PointLight };
  private bulb: THREE.Mesh;

  constructor(cin: Cinema) {
    const G = this.group;
    G.name = 'intro-sound-stage';
    // backdrop
    const tex = new THREE.CanvasTexture(paintBackdrop());
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(STAGE.W, STAGE.H), silverMat(cin, 0.62, { rough: 0.95, env: 0.01, map: tex }));
    back.position.set(0, STAGE.H / 2 - 0.05, STAGE.BACK);
    G.add(back);
    // floor: polished boards
    const fc = document.createElement('canvas');
    fc.width = 1024;
    fc.height = 1024;
    const f = fc.getContext('2d')!;
    for (let i = 0; i < 16; i++) {
      const v = 0.28 + 0.1 * hash(i * 3.7);
      f.fillStyle = `rgb(${v * 255},${v * 250},${v * 242})`;
      f.fillRect(i * 64, 0, 62, 1024);
      f.fillStyle = 'rgba(0,0,0,0.5)';
      f.fillRect(i * 64 + 62, 0, 2, 1024);
      for (let k = 0; k < 30; k++) {
        f.fillStyle = `rgba(${hash(i + k) < 0.5 ? '0,0,0' : '255,255,255'},0.05)`;
        f.fillRect(i * 64 + hash(i * 7 + k) * 60, 0, 1.5, 1024);
      }
    }
    const ftex = new THREE.CanvasTexture(fc);
    ftex.colorSpace = THREE.SRGBColorSpace;
    ftex.wrapS = ftex.wrapT = THREE.RepeatWrapping;
    ftex.repeat.set(3, 3);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), silverMat(cin, 1, { rough: 0.32, env: 0.06, map: ftex }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -0.6);
    G.add(floor);
    // velvet side drapes
    const vel = silverMat(cin, 0.32, { rough: 0.9, sheen: 1 });
    for (const side of [-1, 1]) {
      const d = new THREE.Mesh(drapeGeo(1.6, 4.0, side), vel);
      d.position.set(side * 2.55, 2.0, -1.5);
      G.add(d);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 16), silverMat(cin, 0.85, { rough: 0.3, metal: 0.9, env: 0.2 }));
      tie.position.set(side * 3.05, 1.8, -1.42);
      G.add(tie);
    }
    // the standard lamp: a fringed silk shade on a turned stand
    const lamp = new THREE.Group();
    const brass = silverMat(cin, 0.7, { rough: 0.3, metal: 0.95, env: 0.25 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 1.55, 12), brass);
    pole.position.y = 0.8;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 0.06, 24), brass);
    foot.position.y = 0.03;
    const shadeG = new THREE.LatheGeometry([new THREE.Vector2(0.11, 0.0), new THREE.Vector2(0.2, -0.04), new THREE.Vector2(0.26, -0.24), new THREE.Vector2(0.29, -0.3)], 40);
    const shade = new THREE.Mesh(shadeG, silverMat(cin, 0.88, { rough: 0.8, side: THREE.DoubleSide, emissive: 0.0 }));
    shade.position.y = 1.86;
    const fringe = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.3, 0.07, 48, 1, true), silverMat(cin, 0.75, { rough: 0.9, side: THREE.DoubleSide }));
    fringe.position.y = 1.86 - 0.335;
    this.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), new THREE.MeshBasicMaterial({ color: silver(1) }));
    this.bulb.position.y = 1.7;
    lamp.add(pole, foot, shade, fringe, this.bulb);
    lamp.position.set(-1.55, 0, -0.9);
    G.add(lamp);
    // a potted aspidistra (the parlour palm of the period): broad lance leaves arching out of a glazed pot
    const palm = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.0, 0), new THREE.Vector2(0.15, 0), new THREE.Vector2(0.17, 0.05), new THREE.Vector2(0.2, 0.34), new THREE.Vector2(0.23, 0.38), new THREE.Vector2(0.2, 0.4)], 32), silverMat(cin, 0.5, { rough: 0.35, clearcoat: 0.8 }));
    palm.add(pot);
    const leafMat = silverMat(cin, 0.36, { rough: 0.45, clearcoat: 0.4, side: THREE.DoubleSide });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + hash(i * 1.7) * 0.5;
      const len = 0.55 + 0.35 * hash(i * 3.1);
      const wid = 0.09 + 0.04 * hash(i * 2.3);
      const arch = 0.5 + 0.6 * hash(i * 5.3);
      const g = new THREE.PlaneGeometry(1, 1, 4, 18);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) {
        const v = p.getY(k) + 0.5; // 0 base … 1 tip
        const x = p.getX(k) * wid * Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.08)), 0.8) * (v < 0.12 ? v / 0.12 * 0.5 + 0.2 : 1);
        // the leaf rises and arches over; the blade folds a little along its midrib
        const y = Math.sin(v * 1.6) * len * 0.9 - v * v * len * arch * 0.55;
        const z = v * len * 0.75 + Math.abs(x) * 0.6;
        p.setXYZ(k, x, y, z);
      }
      g.computeVertexNormals();
      const leaf = new THREE.Mesh(g, leafMat);
      leaf.position.y = 0.36;
      leaf.rotation.y = a;
      leaf.rotation.x = -0.25 + 0.3 * hash(i * 7.7);
      palm.add(leaf);
    }
    palm.position.set(1.7, 0, -1.0);
    G.add(palm);
    // lights: period studio light (an arc key high front-left, a strong back light that haloes him)
    const key = new THREE.SpotLight(0xffffff, 120, 20, 0.42, 0.55, 1.4);
    key.position.set(-2.6, 4.2, 3.2);
    key.target.position.set(0, 1.3, 0);
    const back2 = new THREE.SpotLight(0xffffff, 90, 15, 0.35, 0.5, 1.4);
    back2.position.set(0.9, 4.0, -1.8);
    back2.target.position.set(0, 1.5, 0.1);
    const drape = new THREE.SpotLight(0xffffff, 16, 15, 0.5, 0.9, 1.2);
    drape.position.set(0, 3.8, 1.5);
    drape.target.position.set(0, 1.6, STAGE.BACK);
    const fill = new THREE.HemisphereLight(0xffffff, 0x202020, 0.08);
    const lampL = new THREE.PointLight(0xffffff, 1.2, 4, 1.8);
    lampL.position.set(-1.55, 1.68, -0.9);
    G.add(key, key.target, back2, back2.target, drape, drape.target, fill, lampL);
    this.lights = { key, back: back2, fill, drape, lamp: lampL };
  }

  update(_t: number, s: StageState = {}) {
    const lamp = s.lamp ?? 1;
    (this.bulb.material as THREE.MeshBasicMaterial).color.copy(silver(1)).multiplyScalar(0.3 + 6 * lamp);
    this.lights.lamp.intensity = 1.2 * lamp;
    this.lights.key.intensity = 120 * (s.key ?? 1);
    this.lights.back.intensity = 90 * (s.back ?? 1);
  }
}
