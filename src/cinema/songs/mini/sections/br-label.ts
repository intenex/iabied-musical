import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted, fitWidth } from '../../../kit/fit.ts';
import { MN } from '../palette.ts';
import { BR_CURE } from '../copy.ts';
import { hash, clamp01 } from '../../../kit/anim.ts';

/**
 * THE PHARMACY LABEL (builder D; br's CURE shot, "I find the cures. I choose
 * who gets them"). A small thermal label printer on a clinical counter feeds a
 * strip of die-cut labels toward the lens. Each label carries the pharmacy's
 * teal PRE-PRINT (the header, Rx, the field names, a snowflake) on every
 * label; the THERMAL print (black, with the print head's dot rows and a little
 * fade) fills it in: PERSONALISED CURE, who it's FOR, YOUR GENOME, KEEP
 * REFRIGERATED, DELIVERY 1–2 WEEKS, a barcode, DESIGNED BY SABLE-MINI. Some
 * labels feed out BLANK: the pre-print with empty fields, nobody's name.
 * That's the choice, made visible. Behind it the orb (A's MnOrb) that designed
 * both the cure and the disease.
 *
 *   const lp = new LabelPrinter(cin)    in setup; add lp.group (world units ≈ 10 cm; the counter top is y = 0)
 *   lp.update(t, feed)                 per sub-frame: feed = how many labels have come out (fractional)
 *   lp.labelPoint(k, u, v)             world point on label k (u across 0..1, v along 0..1 from its top) at the
 *                                      current feed (for camera targets); valid once the label is out
 *   lp.slot                            the slot's world point
 *   LABEL                              sizes
 * Words: copy.ts BR_CURE (the queue decides which labels print).
 */

export const LABEL = {
  /** across the strip, along one label, the gap between labels (world units) */
  w: 0.62,
  len: 0.88,
  gap: 0.08,
  /** the backing liner is a little wider than the labels */
  liner: 0.7,
  /** canvas px per world unit */
  ppu: 1500,
  /** the strip runs flat on the guide for this long, then droops */
  flat: 1.9,
  sag: 0.5,
};

const N = BR_CURE.queue.length;
const PITCH = LABEL.len + LABEL.gap;
const TEAL = MN.pharmacy;
const INK = '#17141A';

/** the strip's centreline at arc length s from the slot, in the printer's frame (x across, y up, z toward the lens) */
function stripAt(s: number) {
  const f = LABEL.flat;
  if (s <= f) return { y: 0, z: s, ang: 0 };
  // past the guide: a gentle droop (a cantilevered strip curling under its own weight)
  const u = s - f;
  const ang = Math.min(1.25, LABEL.sag * u * 1.6);
  // integrate the curl (approximate: angle grows linearly with arc length)
  const k = LABEL.sag * 1.6;
  const z = f + (ang < 1.25 ? Math.sin(k * u) / k : Math.sin(1.25) / k + (u - 1.25 / k) * Math.cos(1.25));
  const y = ang < 1.25 ? -(1 - Math.cos(k * u)) / k : -(1 - Math.cos(1.25)) / k - (u - 1.25 / k) * Math.sin(1.25);
  return { y, z, ang };
}

/** the tray of vials on the counter: position and turn (counter units), grid, vial radius and height */
const RACK = { x: 1.06, z: -0.46, yaw: 0.2, rows: 3, cols: 6, gap: 0.125, r: 0.044, h: 0.2 };

/** the counter's surface, painted once at load: speckle, faint wipe arcs, a seam */
function counterTexture(cin: Cinema) {
  const S = 1024;
  const mk = () => {
    const cv = document.createElement('canvas');
    cv.width = S;
    cv.height = S;
    return cv;
  };
  const a = mk();
  const r = mk();
  const ga = a.getContext('2d')!;
  const gr = r.getContext('2d')!;
  ga.fillStyle = '#E4E8E8';
  ga.fillRect(0, 0, S, S);
  gr.fillStyle = '#6A6A6A';
  gr.fillRect(0, 0, S, S);
  const h = (k: number) => {
    const v = Math.sin(k * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  // speckle
  for (let i = 0; i < 16000; i++) {
    const v = h(i * 3.3);
    ga.fillStyle = v > 0.5 ? `rgba(70,84,90,${0.1 + 0.3 * h(i * 5.7)})` : `rgba(255,255,255,${0.22 * h(i * 7.9)})`;
    const s = 0.5 + 1.8 * h(i * 9.1);
    ga.fillRect(h(i * 1.3) * S, h(i * 2.7) * S, s, s);
  }
  // wipes: long faint arcs, in the sheen more than the colour
  for (let i = 0; i < 140; i++) {
    const x = h(i * 11.3) * S;
    const y = h(i * 13.7) * S;
    const R = 120 + 500 * h(i * 17.9);
    const a0 = h(i * 19.1) * 6.28;
    const lw = 2 + 16 * h(i * 23.3);
    gr.strokeStyle = `rgba(${h(i * 29.1) > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + 0.06 * h(i * 31.7)})`;
    gr.lineWidth = lw;
    gr.beginPath();
    gr.arc(x, y, R, a0, a0 + 0.5 + h(i * 37.3));
    gr.stroke();
  }
  const tex = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 2);
    t.anisotropy = cin.renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { albedo: tex(a, true), rough: tex(r, false) };
}

export class LabelPrinter {
  readonly group = new THREE.Group();
  private strip: THREE.Mesh;
  private liner: THREE.Mesh;
  private geo: THREE.BufferGeometry;
  private linerGeo: THREE.BufferGeometry;
  private printer = new THREE.Group();
  private led: THREE.MeshBasicMaterial;
  /** the strip's segments along its length */
  private segs = 90;
  /** the slot in the printer frame */
  private slotLocal = new THREE.Vector3(0, 0.36, 0.62);

  constructor(readonly cin: Cinema) {
    // ---- the counter: clinical laminate, speckled, wiped a thousand times, a seam between two runs of it (sweep 8: it was
    // one flat grey fog); the wipes also break up its sheen
    const counterMap = counterTexture(cin);
    const counter = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.MeshStandardMaterial({ map: counterMap.albedo, roughnessMap: counterMap.rough, color: new THREE.Color('#9AA6A6'), roughness: 1, metalness: 0, envMap: cin.envMap, envMapIntensity: 0.07 }));
    counter.rotation.x = -Math.PI / 2;
    this.group.add(counter);
    // ---- the tray of finished vials beside the printer (the cures it decides who gets): steel, a grid of small glass
    // vials with teal caps, the same teal as the label's band; RACK = where, how many, how far apart
    const tray = new THREE.Mesh(new RoundedBoxGeometry(RACK.cols * RACK.gap + 0.16, 0.05, RACK.rows * RACK.gap + 0.16, 3, 0.02), new THREE.MeshStandardMaterial({ color: 0xaab0b8, metalness: 1, roughness: 0.3, envMap: cin.envMap, envMapIntensity: 0.55 }));
    tray.position.set(RACK.x, 0.025, RACK.z);
    tray.rotation.y = RACK.yaw;
    this.group.add(tray);
    const glassM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#BFD4E0'), roughness: 0.12, metalness: 0, transparent: true, opacity: 0.38, clearcoat: 1, clearcoatRoughness: 0.08, envMap: cin.envMap, envMapIntensity: 1.1, depthWrite: false });
    const liquidM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#5FB7C4'), roughness: 0.25, emissive: new THREE.Color('#1F6E86'), emissiveIntensity: 0.35, envMap: cin.envMap, envMapIntensity: 0.3 });
    const capM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#2E8C8C'), roughness: 0.42, clearcoat: 0.5, envMap: cin.envMap, envMapIntensity: 0.25 });
    const vialG = new THREE.CylinderGeometry(RACK.r, RACK.r, RACK.h, 20);
    const liquidG = new THREE.CylinderGeometry(RACK.r * 0.86, RACK.r * 0.86, RACK.h * 0.62, 20);
    const capG = new THREE.CylinderGeometry(RACK.r * 1.06, RACK.r * 1.06, RACK.h * 0.22, 20);
    const rack = new THREE.Group();
    rack.position.set(RACK.x, 0.05, RACK.z);
    rack.rotation.y = RACK.yaw;
    for (let a = 0; a < RACK.rows; a++) {
      for (let b = 0; b < RACK.cols; b++) {
        const x = (b - (RACK.cols - 1) / 2) * RACK.gap;
        const z = (a - (RACK.rows - 1) / 2) * RACK.gap;
        const liquid = new THREE.Mesh(liquidG, liquidM);
        liquid.position.set(x, RACK.h * 0.31 + 0.006, z);
        const glass = new THREE.Mesh(vialG, glassM);
        glass.position.set(x, RACK.h * 0.5, z);
        glass.renderOrder = 2;
        const cap = new THREE.Mesh(capG, capM);
        cap.position.set(x, RACK.h * 1.08, z);
        rack.add(liquid, glass, cap);
      }
    }
    this.group.add(rack);
    // ---- the printer: a rounded dark-grey body, a lid seam, a front slot with a serrated tear bar, a status LED
    const plastic = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#2A2C33'), roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.5, envMap: cin.envMap, envMapIntensity: 0.12 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.6, 1.2, 6, 0.12), plastic);
    body.position.set(0, 0.3, 0);
    this.printer.add(body);
    const lid = new THREE.Mesh(new RoundedBoxGeometry(0.96, 0.08, 0.9, 4, 0.04), new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#3A3D46'), roughness: 0.35, clearcoat: 0.6, envMap: cin.envMap, envMapIntensity: 0.15 }));
    lid.position.set(0, 0.62, -0.12);
    this.printer.add(lid);
    // the slot: a dark mouth across the front
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.04), new THREE.MeshBasicMaterial({ color: 0x050506 }));
    mouth.position.set(0, 0.36, 0.6);
    this.printer.add(mouth);
    // the tear bar: brushed steel with teeth
    const steel = new THREE.MeshStandardMaterial({ color: 0xb9bcc4, metalness: 1, roughness: 0.28, envMap: cin.envMap, envMapIntensity: 0.7 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.03, 0.035), steel);
    bar.position.set(0, 0.395, 0.62);
    this.printer.add(bar);
    for (let i = 0; i < 40; i++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.02, 4), steel);
      tooth.rotation.x = Math.PI;
      tooth.position.set(-0.4 + (i / 39) * 0.8, 0.372, 0.63);
      this.printer.add(tooth);
    }
    // the status LED (green: printing)
    this.led = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 2.2, 0.6) });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), this.led);
    led.position.set(0.36, 0.5, 0.6);
    this.printer.add(led);
    // a small embossed badge (no brand): a raised rounded rectangle
    const badge = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.05, 0.01, 2, 0.008), new THREE.MeshStandardMaterial({ color: 0x4a4d57, metalness: 0.6, roughness: 0.4, envMap: cin.envMap, envMapIntensity: 0.3 }));
    badge.position.set(-0.3, 0.5, 0.603);
    this.printer.add(badge);
    this.group.add(this.printer);
    // ---- the label strip (one long texture: every label in the queue, top to tail)
    const tex = this.paintStrip();
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, envMap: cin.envMap, envMapIntensity: 0.06 });
    this.geo = new THREE.PlaneGeometry(LABEL.w, 1, 1, this.segs);
    this.strip = new THREE.Mesh(this.geo, mat);
    this.group.add(this.strip);
    // the waxy backing liner under the labels (slightly wider, a glossy cream)
    const linerMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#E9E2CC'), roughness: 0.3, metalness: 0, side: THREE.DoubleSide, envMap: cin.envMap, envMapIntensity: 0.12 });
    this.linerGeo = new THREE.PlaneGeometry(LABEL.liner, 1, 1, this.segs);
    this.liner = new THREE.Mesh(this.linerGeo, linerMat);
    this.group.add(this.liner);
    // the light: a cool clinical overhead (the pharmacy's ceiling panel), slightly behind, and a soft front fill
    const key = new THREE.SpotLight(0xe6f2ff, 9, 20, 0.5, 0.85, 1.5);
    key.position.set(-0.8, 4.2, -0.6);
    key.target.position.set(0.1, 0, 0.9);
    const fill = new THREE.PointLight(0xc8d8e8, 0.35, 12, 2);
    fill.position.set(-1.5, 1.6, 3.5);
    this.group.add(key, key.target, fill);
    this.overhead = key;
    this.fill = fill;
    this.shell = [plastic, lid.material as THREE.MeshPhysicalMaterial];
  }

  /** the set's own lights and the printer's shell, for the shot to set (br.ts CURE_LIGHT) */
  readonly overhead: THREE.SpotLight;
  readonly fill: THREE.PointLight;
  readonly shell: THREE.MeshPhysicalMaterial[];

  /** the slot's world point */
  get slot() {
    this.group.updateMatrixWorld(true);
    return this.slotLocal.clone().applyMatrix4(this.group.matrixWorld);
  }

  /** the strip's texture: labels on a transparent ground (the liner shows between them) */
  private paintStrip() {
    const ppu = LABEL.ppu;
    const W = Math.round(LABEL.w * ppu);
    const H = Math.round(PITCH * N * ppu);
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, W, H);
    const lw = W;
    const lh = Math.round(LABEL.len * ppu);
    BR_CURE.queue.forEach((who, k) => {
      const y0 = Math.round(k * PITCH * ppu);
      // the strip lies tip-toward-the-lens: the texture's v runs toward the lens, so each label is painted flipped top to bottom and reads upright from the front
      c.save();
      c.translate(0, y0 + lh);
      c.scale(1, -1);
      this.paintLabel(c, 0, 0, lw, lh, who, k);
      c.restore();
    });
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.cin.renderer.capabilities.getMaxAnisotropy();
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    return tex;
  }

  private paintLabel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, who: string | null, k: number) {
    const r = 34;
    // the label stock: matte white thermal paper, die-cut rounded corners
    c.save();
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
    c.clip();
    c.fillStyle = '#F7F6F1';
    c.fillRect(x, y, w, h);
    // paper tooth
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(120,120,110,${0.03 + 0.04 * hash(i * 1.7 + k)})`;
      c.fillRect(x + hash(i * 3.1 + k) * w, y + hash(i * 5.3 + k) * h, 1.5, 1.5);
    }
    const m = 60;
    // ---- the teal pre-print (on every label)
    c.fillStyle = TEAL;
    c.fillRect(x, y, w, 120);
    c.fillStyle = '#FFFFFF';
    const hd = fitText(c, BR_CURE.pharmacy, { x: x + m, y: y + 18, w: w * 0.6, h: 84 }, { id: 'mini/br/label-pharmacy', family: 'Inter Tight', weight: 800, maxSize: 64, minSize: 28, align: 'left', maxLines: 1, padding: 0, tracking: 0.12 });
    drawFitted(c, hd);
    const rx = fitText(c, BR_CURE.rx, { x: x + w - m - 140, y: y + 14, w: 140, h: 92 }, { id: 'mini/br/label-rx', family: 'Fraunces', weight: 700, italic: true, maxSize: 84, minSize: 36, align: 'right', maxLines: 1, padding: 0 });
    drawFitted(c, rx);
    c.fillStyle = TEAL;
    fitWidth(c, `${BR_CURE.forLabel}:`, 140, { id: 'mini/br/label-for', family: 'Inter Tight', weight: 700, maxSize: 40 });
    c.fillText(`${BR_CURE.forLabel}:`, x + m, y + 322);
    // the field rules
    c.fillRect(x + m + 120, y + 332, w - 2 * m - 120, 3);
    c.fillRect(x + m, y + 600, w - 2 * m, 2);
    // a snowflake (keep cold), pre-printed
    c.strokeStyle = TEAL;
    c.lineWidth = 6;
    const sx = x + w - m - 50;
    const sy = y + 680;
    for (let a = 0; a < 3; a++) {
      const an = (a * Math.PI) / 3;
      c.beginPath();
      c.moveTo(sx - Math.cos(an) * 44, sy - Math.sin(an) * 44);
      c.lineTo(sx + Math.cos(an) * 44, sy + Math.sin(an) * 44);
      c.stroke();
    }
    // the label's number (pre-printed, tiny)
    fitWidth(c, `${String(k + 1).padStart(3, '0')}`, 120, { id: 'mini/br/label-no', family: 'Martian Mono', weight: 500, maxSize: 26 });
    c.fillText(`${String(k + 1).padStart(3, '0')}`, x + m, y + h - 34);
    if (who) {
      // ---- the thermal print: black, crisp, the head's dot rows and a little fade toward one edge
      const tc = document.createElement('canvas');
      tc.width = w;
      tc.height = h;
      const t = tc.getContext('2d')!;
      t.fillStyle = INK;
      const tt = fitText(t, BR_CURE.title, { x: m, y: 150, w: w - 2 * m, h: 90 }, { id: 'mini/br/label-title', family: 'Inter Tight', weight: 850, maxSize: 76, minSize: 32, align: 'left', maxLines: 1, padding: 0, tracking: 0.02 });
      drawFitted(t, tt);
      const nm = fitText(t, who, { x: m + 130, y: 262, w: w - 2 * m - 130, h: 76 }, { id: 'mini/br/label-who', family: 'Inter Tight', weight: 850, maxSize: 72, minSize: 30, align: 'left', maxLines: 1, padding: 0 });
      drawFitted(t, nm);
      const g = fitText(t, `${BR_CURE.genome} · ${BR_CURE.dose}`, { x: m, y: 370, w: w - 2 * m, h: 60 }, { id: 'mini/br/label-genome', family: 'Martian Mono', weight: 600, maxSize: 34, minSize: 16, align: 'left', maxLines: 1, padding: 0 });
      drawFitted(t, g);
      const kp = fitText(t, BR_CURE.keep, { x: m, y: 440, w: (w - 2 * m) * 0.55, h: 60 }, { id: 'mini/br/label-keep', family: 'Inter Tight', weight: 800, maxSize: 40, minSize: 18, align: 'left', maxLines: 1, padding: 0 });
      drawFitted(t, kp);
      const dl = fitText(t, BR_CURE.delivery, { x: m + (w - 2 * m) * 0.56, y: 440, w: (w - 2 * m) * 0.44, h: 60 }, { id: 'mini/br/label-delivery', family: 'Inter Tight', weight: 650, maxSize: 34, minSize: 16, align: 'right', maxLines: 1, padding: 0 });
      drawFitted(t, dl);
      const by = fitText(t, BR_CURE.by, { x: m, y: 515, w: w - 2 * m, h: 70 }, { id: 'mini/br/label-by', family: 'Martian Mono', weight: 700, maxSize: 36, minSize: 16, align: 'left', maxLines: 1, padding: 0 });
      drawFitted(t, by);
      // the barcode (the bars from a hash of the name: a real code's rhythm, no real code)
      let bx = m;
      const bw = w - 2 * m - 140;
      let i = 0;
      while (bx < m + bw) {
        const wide = 4 + Math.floor(hash(i * 7.3 + who.length * 3.1) * 4) * 3;
        const gapW = 4 + Math.floor(hash(i * 3.9 + 1.7) * 3) * 3;
        t.fillRect(bx, 625, wide, 130);
        bx += wide + gapW;
        i++;
      }
      // the head's dot rows: every 6 px a lighter line; a slow fade across (an uneven head)
      t.globalCompositeOperation = 'destination-out';
      for (let yy = 0; yy < h; yy += 6) {
        t.fillStyle = 'rgba(0,0,0,0.22)';
        t.fillRect(0, yy, w, 1.6);
      }
      const fade = t.createLinearGradient(0, 0, w, 0);
      fade.addColorStop(0, 'rgba(0,0,0,0)');
      fade.addColorStop(1, 'rgba(0,0,0,0.18)');
      t.fillStyle = fade;
      t.fillRect(0, 0, w, h);
      c.globalAlpha = 0.94;
      c.drawImage(tc, x, y);
      c.globalAlpha = 1;
    } else {
      // a blank: nobody's name; just a faint dash where it would go
      c.fillStyle = 'rgba(43,163,163,0.45)';
      c.fillRect(x + m + 140, y + 300, 60, 6);
    }
    c.restore();
  }

  /** pose the strip for `feed` labels out (fractional) */
  update(t: number, feed: number) {
    const out = Math.max(0.001, feed * PITCH);
    const pa = this.geo.getAttribute('position') as THREE.BufferAttribute;
    const uv = this.geo.getAttribute('uv') as THREE.BufferAttribute;
    const la = this.linerGeo.getAttribute('position') as THREE.BufferAttribute;
    const S = this.slotLocal;
    // PlaneGeometry(w, 1, 1, segs): vertices row-major from the top (v = 1) to the bottom (v = 0), 2 per row
    for (let r = 0; r <= this.segs; r++) {
      const f = r / this.segs;
      // arc length from the slot: the strip's tip (the first label's top) is `out` from the slot
      const s = out * f;
      const p = stripAt(s);
      // it can't droop through the counter (the counter top is the group's y = 0)
      p.y = Math.max(p.y, -S.y + 0.004);
      // texture coordinate along the strip: the tip is the strip's top (v = 1); s from the slot = out - (distance from tip)
      const along = out - s; // distance from the tip
      const v = 1 - along / (PITCH * N);
      for (let k = 0; k < 2; k++) {
        const i = r * 2 + k;
        const x = (k === 0 ? -0.5 : 0.5) * LABEL.w;
        pa.setXYZ(i, S.x + x, S.y + p.y + 0.002, S.z + p.z);
        uv.setXY(i, k, v);
        la.setXYZ(i, S.x + (k === 0 ? -0.5 : 0.5) * LABEL.liner, S.y + p.y, S.z + p.z);
      }
    }
    pa.needsUpdate = true;
    uv.needsUpdate = true;
    la.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.linerGeo.computeVertexNormals();
    this.geo.computeBoundingSphere();
    this.linerGeo.computeBoundingSphere();
    // the LED blinks while feeding
    const feeding = clamp01(Math.abs(Math.sin(feed * Math.PI)) * 4);
    this.led.color.setRGB(0.2, 0.6 + 1.6 * (Math.sin(t * 18) > 0 ? feeding : 0.4), 0.5);
  }

  /** world point on label k at (u across, v along from its top), at feed `feed` */
  labelPoint(k: number, u: number, v: number, feed: number, out = new THREE.Vector3()) {
    const tipOut = feed * PITCH;
    const along = k * PITCH + v * LABEL.len;
    const s = Math.max(0, tipOut - along);
    const p = stripAt(s);
    p.y = Math.max(p.y, -this.slotLocal.y + 0.004);
    out.set(this.slotLocal.x + (u - 0.5) * LABEL.w, this.slotLocal.y + p.y, this.slotLocal.z + p.z);
    return out.applyMatrix4(this.group.matrixWorld);
  }
}
