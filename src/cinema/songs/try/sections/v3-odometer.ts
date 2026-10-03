import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mkCanvas, mkTexture, h2, vnoise2 } from '../../../heroes/ft-page.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { brassMaterial } from './v3-type.ts';

/**
 * THE BRASS ODOMETER (v3, builder D): the odds as a machine you can watch fail
 * to get there by chance. A desk instrument on a walnut plinth: a brass housing
 * with 20 ivory number wheels behind a glazed window (grouped in threes by
 * engraved commas, like the number they can show), an engraved plaque above
 * the window and a small engraved strip below it.
 *
 *   const odo = new Odometer({ plaque: [line1, line2], strip: [left, right], id });
 *   page.sheet.add(odo.group)            // cm; local: x along the wheels (wheel 0 at the left), +z up, the window faces -y
 *   odo.set(i, value)                    // wheel i shows `value` (0..10, fractional while rolling; 10 wraps to 0)
 *   odo.wheelX(i) → local x of wheel i   // for a light sweeping the wheels
 *
 * Words come from the caller (copy.ts › V3.odometer and SHARED.overflow.odds).
 */

export const ODO = {
  /** number of wheels (2^64 has 20 digits) */
  n: 20,
  /** wheel radius, width, gap between wheels, the extra gap for a comma (cm) */
  r: 0.92,
  w: 0.6,
  gap: 0.07,
  comma: 0.26,
  /** housing (x length is derived), depth (y), height (z), the front plate's thickness */
  depth: 3.0,
  height: 3.7,
  front: 0.22,
  /** the window band's height and its centre above the plinth; the plinth */
  win: 0.66,
  winAt: 1.15,
  plinthH: 0.7,
};

function wheelTexture() {
  // u runs round the wheel (canvas x), v across its width (canvas y). Digit d sits at u = 1 - (d + 0.5)/10, so a
  // rising value rolls the next digit up from below, as on a real odometer; each glyph is turned 90° so it stands
  // upright at the window (see Odometer.set).
  const W = 1280, H = 128;
  const [cv, c] = mkCanvas(W, H);
  // ivory celluloid, a touch yellowed, darker toward the flanges, with fine tooling marks round the wheel
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#B9AA88');
  g.addColorStop(0.14, '#EDE3CB');
  g.addColorStop(0.86, '#EDE3CB');
  g.addColorStop(1, '#B9AA88');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 2) {
    c.fillStyle = `rgba(110,90,60,${0.02 + 0.03 * h2(y, 1)})`;
    c.fillRect(0, y, W, 1);
  }
  c.fillStyle = '#121214';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let d = 0; d < 10; d++) {
    c.save();
    c.translate((9.5 - d) * (W / 10), H / 2);
    c.rotate(Math.PI / 2);
    c.font = `600 ${H * 0.66}px "Inter Tight"`;
    c.fillText(String(d), 0, 3);
    c.restore();
  }
  // the flanges
  c.fillStyle = 'rgba(30,24,16,0.85)';
  c.fillRect(0, 0, W, 6);
  c.fillRect(0, H - 6, W, 6);
  return mkTexture(cv);
}

/** an engraved brass plate: brushed brass, letters cut in and filled with black wax; returns map + metalness */
function plateCanvases(lines: string[], wcm: number, hcm: number, id: string, o: { sizes?: number[]; align?: 'center' | 'left' | 'right'; split?: boolean } = {}) {
  const px = 140;
  const W = Math.round(wcm * px), H = Math.round(hcm * px);
  const [cv, c] = mkCanvas(W, H);
  const [mv, m] = mkCanvas(W, H);
  // brushed brass
  c.fillStyle = '#C9A24B';
  c.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y++) {
    const v = vnoise2(0, y / 3, 9) * 0.5 + h2(y, 2) * 0.5;
    c.fillStyle = `rgba(${v > 0.5 ? '255,240,200' : '80,60,20'},${0.05 + 0.06 * Math.abs(v - 0.5)})`;
    c.fillRect(0, y, W, 1);
  }
  m.fillStyle = '#fff';
  m.fillRect(0, 0, W, H);
  // a fine engraved border
  for (const ctx of [c, m]) {
    ctx.strokeStyle = ctx === c ? 'rgba(25,18,8,0.8)' : '#000';
    ctx.lineWidth = Math.max(2, H * 0.03);
    ctx.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H - H * 0.16);
  }
  const n = lines.length;
  const sizes = o.sizes ?? lines.map(() => 1 / n);
  let y = H * 0.12;
  lines.forEach((ln, i) => {
    const hh = (H * 0.76) * sizes[i];
    const r = fitText(c, ln, { x: H * 0.25, y, w: W - H * 0.5, h: hh }, { id: `${id}-${i}`, family: 'Inter Tight', weight: 700, maxSize: hh * 0.9, minSize: 6, tracking: 0.08, align: o.align ?? 'center', valign: 'middle', upper: true, padding: 1 });
    // the cut: a light lip below each letter, the black wax fill
    c.save();
    c.fillStyle = 'rgba(255,236,180,0.55)';
    c.translate(0, 2);
    drawFitted(c, r);
    c.restore();
    c.fillStyle = '#16120C';
    drawFitted(c, r);
    m.fillStyle = '#000';
    drawFitted(m, r);
    y += hh;
  });
  return { map: mkTexture(cv), metal: mkTexture(mv, false) };
}

export class Odometer {
  readonly group = new THREE.Group();
  readonly wheels: THREE.Mesh[] = [];
  readonly length: number;
  private x0: number;
  /** a lamp-independent lift on the wheel faces (for the searcher's light) */
  readonly wheelMat: THREE.MeshStandardMaterial;

  constructor(o: { plaque: string[]; strip: [string, string]; id: string }) {
    const span = ODO.n * ODO.w + (ODO.n - 1) * ODO.gap + 6 * ODO.comma;
    this.length = span + 1.4;
    this.x0 = -span / 2;
    const L = this.length, D = ODO.depth, Hh = ODO.height;
    const brass = brassMaterial({ rough: 0.3 });
    const darkBrass = brassMaterial({ rough: 0.45, tint: 0.55 });
    // the walnut plinth
    const walnut = new THREE.MeshPhysicalMaterial({ color: 0x3a2416, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.25 });
    const plinth = new THREE.Mesh(new RoundedBoxGeometry(L + 1.6, D + 2.2, ODO.plinthH, 4, 0.18), walnut);
    plinth.position.set(0, -0.4, ODO.plinthH / 2);
    plinth.castShadow = plinth.receiveShadow = true;
    this.group.add(plinth);
    const z0 = ODO.plinthH;
    // the housing: back, top, bottom, ends and the front plates above and below the window (the wheels show between)
    const winZ = z0 + ODO.winAt;
    const parts: THREE.BufferGeometry[] = [];
    const yF = -D / 2, FT = ODO.front;
    parts.push(new RoundedBoxGeometry(L, 0.4, Hh, 3, 0.1).translate(0, D / 2 - 0.2, z0 + Hh / 2));
    parts.push(new RoundedBoxGeometry(L, D, 0.32, 3, 0.1).translate(0, 0, z0 + Hh - 0.16));
    parts.push(new RoundedBoxGeometry(L, D, 0.3, 3, 0.1).translate(0, 0, z0 + 0.15));
    const lowH = winZ - ODO.win / 2 - z0, upH = z0 + Hh - (winZ + ODO.win / 2);
    parts.push(new RoundedBoxGeometry(L, FT, lowH, 2, 0.06).translate(0, yF + FT / 2, z0 + lowH / 2));
    parts.push(new RoundedBoxGeometry(L, FT, upH, 2, 0.06).translate(0, yF + FT / 2, winZ + ODO.win / 2 + upH / 2));
    for (const s of [-1, 1]) parts.push(new RoundedBoxGeometry(0.7, D, Hh, 3, 0.12).translate(s * (L / 2 - 0.35), 0, z0 + Hh / 2));
    const housing = new THREE.Mesh(mergeGeometries(parts, false)!, brass);
    housing.castShadow = housing.receiveShadow = true;
    this.group.add(housing);
    // inside: a dark cavity behind the wheels
    const cav = new THREE.Mesh(new THREE.PlaneGeometry(L - 1.4, Hh - 0.7), new THREE.MeshStandardMaterial({ color: 0x0b0906, roughness: 1 }));
    cav.position.set(0, 0.62, z0 + Hh / 2);
    cav.rotation.x = Math.PI / 2;
    this.group.add(cav);
    // the wheels: drums whose faces sit just behind the window
    const wt = wheelTexture();
    this.wheelMat = new THREE.MeshStandardMaterial({ map: wt, color: 0xd8d2c4, roughness: 0.45, metalness: 0, envMapIntensity: 0.5 });
    const wgeo = new THREE.CylinderGeometry(ODO.r, ODO.r, ODO.w, 72, 1, false);
    wgeo.rotateZ(Math.PI / 2);
    const axleY = yF + FT + ODO.r - 0.12;
    for (let i = 0; i < ODO.n; i++) {
      const w = new THREE.Mesh(wgeo, this.wheelMat);
      w.position.set(this.wheelX(i), axleY, winZ);
      w.castShadow = true;
      this.wheels.push(w);
      this.group.add(w);
    }
    // the commas: thin brass dividers with an engraved comma, between groups of three (from the right)
    const commaMat = darkBrass;
    for (let i = 1; i < ODO.n; i++) {
      if ((ODO.n - i) % 3 !== 0) continue;
      const x = (this.wheelX(i - 1) + this.wheelX(i)) / 2;
      const div = new THREE.Mesh(new THREE.BoxGeometry(ODO.comma * 0.8, ODO.front, ODO.win), commaMat);
      div.position.set(x, yF + ODO.front / 2, winZ);
      this.group.add(div);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshStandardMaterial({ color: 0x0c0a08, roughness: 0.6 }));
      dot.scale.set(1, 0.5, 1.6);
      dot.position.set(x, yF - 0.03, winZ - ODO.win * 0.34);
      this.group.add(dot);
    }
    // glass over the window (a faint reflection)
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(L - 1.4, ODO.win * 1.02), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.08, envMapIntensity: 1.6 }));
    glass.position.set(0, yF - 0.02, winZ);
    glass.rotation.x = Math.PI / 2;
    this.group.add(glass);
    // the engraved plaque above the window and the strip below it
    const pw = L - 1.8, ph = upH * 0.8;
    const pl = plateCanvases(o.plaque, pw, ph, `${o.id}/plaque`, { sizes: o.plaque.length === 3 ? [0.2, 0.56, 0.24] : undefined });
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: pl.map, metalnessMap: pl.metal, metalness: 1, roughness: 0.34, envMapIntensity: 1.2 }));
    plaque.position.set(0, yF - 0.012, winZ + ODO.win / 2 + upH / 2);
    plaque.rotation.x = Math.PI / 2;
    this.group.add(plaque);
    const sw = L - 1.8, shh = lowH * 0.6;
    const sl = plateCanvases([`${o.strip[0]}`], sw * 0.3, shh, `${o.id}/strip-l`, { align: 'left' });
    const sr = plateCanvases([`${o.strip[1]}`], sw * 0.5, shh, `${o.id}/strip-r`, { align: 'right' });
    for (const [tex, w, x] of [[sl, sw * 0.3, -sw / 2 + sw * 0.15], [sr, sw * 0.5, sw / 2 - sw * 0.25]] as const) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(w, shh), new THREE.MeshStandardMaterial({ map: tex.map, metalnessMap: tex.metal, metalness: 1, roughness: 0.38, envMapIntensity: 1.2 }));
      s.position.set(x, yF - 0.012, z0 + lowH / 2);
      s.rotation.x = Math.PI / 2;
      this.group.add(s);
    }
    // four screws in the plaque's corners
    const screwMat = brassMaterial({ rough: 0.25, tint: 0.85 });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 16), screwMat);
        sc.rotation.x = Math.PI / 2;
        sc.position.set(sx * (pw / 2 + 0.25), yF - 0.03, winZ + ODO.win / 2 + upH / 2 + sz * ph * 0.36);
        this.group.add(sc);
      }
  }

  wheelX(i: number) {
    const k = Math.floor((i + ((3 - (ODO.n % 3)) % 3)) / 3);
    return this.x0 + ODO.w / 2 + i * (ODO.w + ODO.gap) + k * ODO.comma;
  }

  /** wheel i shows digit `value` (fractional while rolling) at the window */
  set(i: number, value: number) {
    // rotation.x = φ brings the strip's angle θ = 2πu to θ − φ; the window is at θ = 1.5π (−y)
    const a = ((value % 10) + 10) % 10;
    this.wheels[i].rotation.x = Math.PI * 2 * (1 - (a + 0.5) / 10) - 1.5 * Math.PI + WHEEL_PHASE;
  }
}

/** calibrates which way the strip faces the window (found by look-dev) */
let WHEEL_PHASE = 0;
export function setWheelPhase(p: number) {
  WHEEL_PHASE = p;
}
