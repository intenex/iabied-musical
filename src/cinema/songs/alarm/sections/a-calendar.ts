import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { clamp01, hash } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { silverMat } from '../../../heroes/al-film.ts';
import { A_INTRO } from '../copy.ts';

/**
 * THE YEAR PAD (intro F5, builder A): "Why, history's full of teeny ones." A desk calendar pad on a desk,
 * photographed on nitrate, while THE REEL RUNS BACKWARDS: torn-off leaves fly back up onto the pad one after
 * another (the film in reverse), each a year earlier, the last (1921) slapping down on "ones."
 * Leaves: A_INTRO.years (the first is on the pad at the start). Origin: the pad's centre on the desk; +y up.
 *
 *   const pad = new YearPad(cin);  ctx.group.add(pad.group);
 *   pad.update(t, landTimes)   landTimes[i] = when leaf i (years[i], i ≥ 1) lands on the pad
 */

export const PAD = { w: 0.24, h: 0.32, leaf: 0.0012, fly: 0.62 };
/** the desk lamp over the pad (pad-local m, high front-left, out of frame): the pad sits far from the stage's lights
 *  and, lit by the stage's faint fill alone, read as dark brown paper with the years barely there (L 0.04 against the
 *  stage's 0.07-0.09 either side; mv-sweep-5). A pool of lamplight on the leaves, the desk falling off into the dark */
export const PAD_LAMP = { pos: [-0.42, 0.85, 0.5] as const, intensity: 2.1, dist: 4, angle: 0.3, penumbra: 0.85, decay: 1.8 };

function leafCanvas(year: string, i: number): HTMLCanvasElement {
  const W = 720;
  const H = 960;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  // card stock, a touch uneven
  c.fillStyle = '#e9e5dc';
  c.fillRect(0, 0, W, H);
  for (let k = 0; k < 600; k++) {
    c.fillStyle = `rgba(${hash(k + i * 7) < 0.5 ? '90,86,80' : '255,255,255'},${0.04 + 0.05 * hash(k * 1.7 + i)})`;
    c.fillRect(hash(k * 2.1 + i) * W, hash(k * 3.3 + i) * H, 1 + 3 * hash(k * 4.7), 1 + 2 * hash(k * 5.9));
  }
  // the perforated stub at the top
  c.fillStyle = '#c9c4ba';
  c.fillRect(0, 0, W, 54);
  for (let x = 14; x < W; x += 22) {
    c.beginPath();
    c.arc(x, 58, 4, 0, Math.PI * 2);
    c.fillStyle = '#8c877e';
    c.fill();
  }
  c.fillStyle = '#26231f';
  const h1 = fitText(c, A_INTRO.padHead, { x: 40, y: 80, w: W - 80, h: 70 }, { id: 'alarm/intro/pad-head', family: 'Big Shoulders Display', weight: 700, maxSize: 46, minSize: 18, upper: true, align: 'center', valign: 'middle', tracking: 0.16, padding: 0 });
  drawFitted(c, h1);
  c.fillRect(60, 160, W - 120, 4);
  c.fillRect(60, 170, W - 120, 1.5);
  const y = fitText(c, year, { x: 30, y: 200, w: W - 60, h: 560 }, { id: 'alarm/intro/pad-year', family: 'Big Shoulders Display', weight: 900, maxSize: 520, minSize: 120, align: 'center', valign: 'middle', tracking: -0.01, padding: 0 });
  drawFitted(c, y);
  c.fillRect(60, 790, W - 120, 1.5);
  c.fillRect(60, 797, W - 120, 4);
  const f = fitText(c, A_INTRO.padFoot, { x: 60, y: 820, w: W - 120, h: 90 }, { id: 'alarm/intro/pad-foot', family: 'Fraunces', weight: 500, italic: true, maxSize: 52, minSize: 18, align: 'center', valign: 'middle', padding: 0 });
  drawFitted(c, f);
  return cv;
}

export class YearPad {
  readonly group = new THREE.Group();
  private leaves: THREE.Mesh[] = [];
  private seeds: { p0: THREE.Vector3; r0: THREE.Euler }[] = [];

  constructor(cin: Cinema) {
    const G = this.group;
    // the desk: a dark polished top with a blotter
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 1.4), silverMat(cin, 0.22, { rough: 0.35, clearcoat: 0.7 }));
    desk.position.y = -0.02;
    G.add(desk);
    const blot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.004, 0.46), silverMat(cin, 0.42, { rough: 0.95 }));
    blot.position.set(0.05, 0.002, 0.02);
    G.add(blot);
    // the pad: a stack of leaves on a card back
    const stack = new THREE.Mesh(new THREE.BoxGeometry(PAD.w, 0.03, PAD.h), silverMat(cin, 0.8, { rough: 0.9 }));
    stack.position.y = 0.015 + 0.004;
    G.add(stack);
    // the desk lamp's pool (PAD_LAMP): on only while the pad's group is (the intro hides it outside its shot)
    const lamp = new THREE.SpotLight(0xffffff, PAD_LAMP.intensity, PAD_LAMP.dist, PAD_LAMP.angle, PAD_LAMP.penumbra, PAD_LAMP.decay);
    lamp.position.set(...PAD_LAMP.pos);
    lamp.target.position.set(0.02, 0.03, 0);
    G.add(lamp, lamp.target);
    // an inkwell and a pen beside it
    const ink = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.06, 24), silverMat(cin, 0.12, { rough: 0.15, clearcoat: 1 }));
    ink.position.set(-0.34, 0.03, -0.12);
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 10), silverMat(cin, 0.15, { rough: 0.25, clearcoat: 1 }));
    pen.rotation.z = Math.PI / 2;
    pen.rotation.y = 0.5;
    pen.position.set(0.3, 0.008, 0.14);
    G.add(ink, pen);
    // the leaves
    A_INTRO.years.forEach((yr, i) => {
      const tex = new THREE.CanvasTexture(leafCanvas(yr, i));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const g = new THREE.PlaneGeometry(PAD.w, PAD.h, 8, 8);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, silverMat(cin, 1, { rough: 0.85, map: tex, side: THREE.DoubleSide }));
      G.add(m);
      this.leaves.push(m);
      this.seeds.push({
        p0: new THREE.Vector3((hash(i * 3.1) - 0.3) * 1.2, 0.5 + 0.4 * hash(i * 5.7), 0.4 + 0.4 * hash(i * 7.9)),
        r0: new THREE.Euler((hash(i * 2.3) - 0.5) * 3, (hash(i * 4.1) - 0.5) * 4, (hash(i * 6.7) - 0.5) * 3),
      });
    });
  }

  /** landTimes[i] = when leaf i lands (leaf 0 is on the pad from the start) */
  update(t: number, landTimes: number[]) {
    this.leaves.forEach((m, i) => {
      const yTop = 0.034 + i * PAD.leaf;
      if (i === 0) {
        m.position.set(0, yTop, 0);
        m.rotation.set(0, 0, 0);
        m.visible = true;
        return;
      }
      const tl = landTimes[i] ?? Infinity;
      const u = clamp01((t - (tl - PAD.fly)) / PAD.fly);
      if (u <= 0) {
        m.visible = false;
        return;
      }
      m.visible = true;
      const e = minJerk(u);
      const s = this.seeds[i];
      // flying back in reverse: tumbling out of the air, flattening as it lands (with a little flutter)
      const p = s.p0.clone().lerp(new THREE.Vector3(0, yTop, 0), e);
      p.y += Math.sin(u * Math.PI) * 0.12 * (1 - e);
      m.position.copy(p);
      const k = 1 - e;
      m.rotation.set(s.r0.x * k + Math.sin(u * 9 + i) * 0.15 * k, s.r0.y * k, s.r0.z * k);
      // the slap: a tiny bounce at contact
      if (t > tl) m.position.y = yTop + Math.max(0, Math.sin((t - tl) * 30) * 0.004 * Math.exp(-(t - tl) * 12));
    });
  }
}
