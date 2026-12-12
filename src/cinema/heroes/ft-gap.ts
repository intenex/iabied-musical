import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../cinema.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { seg, clamp01 } from '../kit/anim.ts';
import { minJerk } from '../kit/motion.ts';
import { clonePose, restPose, type HandPose } from './ay-hand.ts';
import { RealHand, handSleeve } from './hand-real.ts';
import { SHARED, FT_GAP } from '../songs/try/copy.ts';
import { FtPage, PAGE, mkCanvas, mkTexture, h2, vnoise2, pageFontsReady } from './ft-page.ts';

/**
 * THE TRIES COUNTERS AND THE REACHING HAND (No. 13 "First Try", builder A;
 * docs/storyboard-13.md › Recurring devices 2). The film's deadpan anchor: two
 * mechanical counters, one each side of THE GAP. Stamped satin-steel housings,
 * black number wheels with white digits behind a small glazed window, a front
 * plate with the label pressed into it, a plunger on top that dips with every
 * click. The left one (`TRIES`) rolls on every retry and can spin freely; the
 * right one (`TRY 1 OF 1`, red plate) never moves and has no reset knob
 * (a capped hole stamped `NO RESET`). Plus THE REACHING HAND: No. 02's
 * anatomical hand (heroes/ay-hand.ts) that reaches across the line, optionally
 * holding a chrome wrench, and comes back empty.
 *
 *   import { FtGap, FtCounter, FtHand, buildWrench } from '../../../heroes/ft-gap.ts';
 *   const gap = await FtGap.create(ctx.cin);               // in setup(): both counters (+ gap.hand if { hand: true })
 *   gap.placeOn(page);                                      // sits them on the page at PAGE.counterL / counterR
 *   ctx.group.add(gap.group);                               // (placeOn parents them to page.sheet instead)
 *   gap.left.click(T.four, 2);                              // TRY 1 → TRY 2 on "four"
 *   gap.left.spin(T.break, T.try, 412, 4000);               // runs freely from 412 to 4,000
 *   update(ctx, sub) → gap.update(sub.t)
 *
 * FtCounter (a single counter; gap.left, gap.right):
 *   new FtCounter({ digits (6 left, 4 right), plate (label text), red (false), reset (true), start (1) })
 *   counter.group                         local frame (cm): origin on its base at the centre, +y up, +z the
 *                                         window side (face it at the camera), x right. Size: COUNTER.w × h × d
 *   counter.click(t, value?)              steps to `value` (default +1) at t: the plunger dips, the units wheel
 *                                         rolls one digit with a little overshoot (carries roll the wheels above)
 *   counter.spin(t0, t1, from, to, ease?) rolls continuously from `from` at t0 to `to` at t1 (default ease:
 *                                         fast in the middle, minJerk); the plunger chatters
 *   counter.relabel(t, text)              the plate reads `text` from t (e.g. SHARED.tries.rightFinal)
 *   counter.value(t) → number             the reading at t (fractional while rolling)
 *   counter.anchor(name) → local point    'window' (the digits' centre), 'plate', 'plunger', 'top'
 *   counter.update(t)
 *   counter.drawFace(c, cx, cy, w, t)     its face in 2D (plate as labelled at t, the window's reading at t),
 *                                         centred at (cx, cy) px, w px wide: for page art and prints
 * FtGap: { group, left, right, hand?, placeOn(page, o?), update(t) }. placeOn uses PAGE.counterL/R and
 *   o = { yawL, yawR (rad, default facing the page's bottom edge), scale (1) }; it also puts both counters'
 *   faces on the page's art (page.art; tag 'counters', leave them out with art(t, { skip: ['counters'] })).
 *
 * FtHand (the reaching hand; skinned, meshed once at setup, ~1 s):
 *   const hand = await FtHand.create(ctx.cin, { scale: 100 })   // metres → world units (100 = cm)
 *   ctx.group.add(hand.group)   (or page.sheet.add(hand.group) and give page-local points)
 *   hand.plan({ from, to, t0, t1, t2, t3, prop?: 'wrench', release?, lose?, palm? })
 *       the wrist travels from → to (world/parent space) between t0 and t1 (minJerk, a slight arc up), holds
 *       to t2, and goes back to `from` by t3. With prop 'wrench' the hand holds a chrome wrench; at `release`
 *       the wrench is let go (it stays where it was let go, unless `lose` = true: it slips out of reach and
 *       fades: the wrench can't fix anything over there). From release the fingers close on nothing.
 *       `palm` = 'down' (default) | 'side'. `up` = the parent's up (default +y; on page.sheet pass (0, 0, 1)). Pose names: 'open' (reaching), 'grip' (round the wrench), 'empty'.
 *   hand.update(t)    every sub-frame
 *   hand.tip(t) → THREE.Vector3   the middle fingertip (parent space), for cameras and contact checks
 *   buildWrench() → THREE.Group   a 15 cm chrome combination wrench (cm; long axis +x, centre at origin)
 *
 * Words: SHARED.tries (the plates), FT_GAP (the small stamped words; builder A's copy.ts block).
 * Owner: builder A. Stable API; it only grows.
 */

// ---------------------------------------------------------------- dimensions (cm)
export const COUNTER = {
  w: 6.4,
  h: 3.3,
  d: 3.0,
  /** a wheel's radius and width (cm) */
  wheelR: 0.62,
  wheelW: 0.62,
  /** window glazing height (cm) */
  winH: 0.9,
  /** the plate (above the window) */
  plateH: 0.95,
};

/**
 * TRIES's plunger cap (cm): a black lacquer top set in a turned satin-steel collar whose rounded top edge (`rim`)
 * catches the light. A plain black cylinder reflected the lamp as a broad beige disk where the camera looks toward it
 * (the intro's crane, 8.6) and its black side vanished into the dark desk in v1's low closes (S3b, 20.3); the collar
 * reads as a cap from the side and draws a thin lit ring round the black top from above (sweep 7). `r`/`rBase` the
 * top/foot radii, `hh` half the height, `lip` the flat steel lip inside the rim, `dome` the lacquer top's rise above the collar; the lacquer
 * is mostly a sharp clear coat (`ccRough`) over a rough, weakly specular base, so the lamp reads as a small glint, not
 * a wash. TRY 1 OF 1's red cap is unchanged (`RED_CAP`).
 */
export const CAP = { r: 0.55, rBase: 0.5, hh: 0.14, rim: 0.05, lip: 0.03, dome: 0.055, color: 0x0b0b0d, rough: 0.6, spec: 0.35, ccRough: 0.06 };
const RED_CAP = { color: 0x8f1015, rough: 0.35, clearcoat: 0.8 };

/** the black cap: the steel collar (lathe) with the lacquer top inset (cap-local, centred like the old cylinder) */
function blackCap(steel: THREE.Material) {
  const { r, rBase, hh, rim, lip, dome } = CAP;
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  // lathe profiles run up the outside (bottom to top) so their normals face out
  const collar = [V(0.22, -hh), V(rBase, -hh), V(rBase + 0.015, -hh + 0.015)];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * (Math.PI / 2);
    collar.push(V(r - rim + rim * Math.cos(a), hh - rim + rim * Math.sin(a)));
  }
  const ri = r - rim - lip;
  collar.push(V(ri, hh), V(ri, hh - 0.01), V(0, hh - 0.01));
  // the lacquer stands proud of the collar and domes, so a low lens sees a filled button (not a cup) and the lamp a glint
  const top = [V(ri - 0.002, hh - 0.01), V(ri - 0.002, hh + 0.012), V(ri - 0.025, hh + dome * 0.55), V(ri * 0.5, hh + dome * 0.9), V(0, hh + dome)];
  const lacquer = new THREE.MeshPhysicalMaterial({ color: CAP.color, roughness: CAP.rough, specularIntensity: CAP.spec, clearcoat: 1, clearcoatRoughness: CAP.ccRough });
  const cap = new THREE.Mesh(new THREE.LatheGeometry(collar, 48), steel);
  cap.add(new THREE.Mesh(new THREE.LatheGeometry(top, 48), lacquer));
  return cap;
}

const DIGITS_PX = 128;

/** the wheel strip: 10 digits around a cylinder (see the UV notes in wheelTexture) */
let wheelTexP: THREE.CanvasTexture | null = null;
function wheelTexture() {
  if (wheelTexP) return wheelTexP;
  // canvas x ↔ around the wheel (CylinderGeometry u), canvas y ↔ across the wheel
  const W = DIGITS_PX * 10, H = DIGITS_PX;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#0d0d0f';
  c.fillRect(0, 0, W, H);
  // a faint machined ring at both edges
  c.fillStyle = 'rgba(255,255,255,0.06)';
  c.fillRect(0, 0, W, 5);
  c.fillRect(0, H - 5, W, 5);
  for (let d = 0; d < 10; d++) {
    c.save();
    c.translate((d + 0.5) * DIGITS_PX, H / 2);
    c.rotate(-Math.PI / 2);
    c.fillStyle = '#F4F1E8';
    c.font = `700 ${Math.round(DIGITS_PX * 0.78)}px "Big Shoulders Display"`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(d), 0, DIGITS_PX * 0.04);
    c.restore();
  }
  // worn paint specks
  for (let k = 0; k < 400; k++) {
    c.fillStyle = `rgba(0,0,0,${0.3 * h2(k, 101)})`;
    c.fillRect(h2(k, 102) * W, h2(k, 103) * H, 1 + 2 * h2(k, 104), 1);
  }
  wheelTexP = mkTexture(cv);
  return wheelTexP;
}

/** brushed steel: fine horizontal grain (roughness + colour variation) */
let brushP: { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } | null = null;
function brushed() {
  if (brushP) return brushP;
  const W = 512, H = 512;
  const [cv, c] = mkCanvas(W, H);
  const [rv, r] = mkCanvas(W, H);
  c.fillStyle = '#b8bcc0';
  c.fillRect(0, 0, W, H);
  r.fillStyle = '#6a6a6a';
  r.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y++) {
    const k = vnoise2(0, y / 3, 111) * 0.6 + h2(0, y, 112) * 0.4;
    c.fillStyle = `rgba(${k > 0.5 ? '255,255,255' : '0,0,0'},${Math.abs(k - 0.5) * 0.25})`;
    c.fillRect(0, y, W, 1);
    r.fillStyle = `rgba(${k > 0.5 ? '255,255,255' : '0,0,0'},${Math.abs(k - 0.5) * 0.35})`;
    r.fillRect(0, y, W, 1);
  }
  // handling marks
  for (let k = 0; k < 22; k++) {
    c.fillStyle = `rgba(60,55,50,${0.03 + 0.05 * h2(k, 113)})`;
    c.beginPath();
    c.ellipse(h2(k, 114) * W, h2(k, 115) * H, 6 + 20 * h2(k, 116), 4 + 10 * h2(k, 117), h2(k, 118) * 3, 0, 6.28);
    c.fill();
  }
  brushP = { map: mkTexture(cv, true, true), rough: mkTexture(rv, false, true) };
  return brushP;
}

/** the front plate: label pressed into steel, paint-filled (black on steel, or white on red enamel) */
function plateCanvas(text: string, red: boolean, id: string) {
  const W = 1024, H = Math.round((1024 * COUNTER.plateH) / (COUNTER.w - 0.5));
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = red ? '#B5161B' : '#C3C7CB';
  c.fillRect(0, 0, W, H);
  // enamel / satin texture
  for (let k = 0; k < 2000; k++) {
    c.fillStyle = `rgba(${h2(k, 121) > 0.5 ? '255,255,255' : '0,0,0'},${0.04 * h2(k, 122)})`;
    c.fillRect(h2(k, 123) * W, h2(k, 124) * H, 2, 1);
  }
  // a pressed border line
  c.strokeStyle = red ? 'rgba(255,230,220,0.55)' : 'rgba(30,30,32,0.55)';
  c.lineWidth = 5;
  c.strokeRect(14, 12, W - 28, H - 24);
  const r = fitText(c, text, { x: 40, y: 18, w: W - 80, h: H - 36 }, { id, family: 'Big Shoulders Display', weight: 900, maxSize: H * 0.78, minSize: 20, tracking: 0.14, align: 'center', valign: 'middle', upper: true, padding: 2 });
  // the pressed letters: a highlight below-right, a shadow above-left, then the fill
  c.fillStyle = red ? 'rgba(80,0,0,0.6)' : 'rgba(255,255,255,0.7)';
  c.save();
  c.translate(2, 3);
  drawFitted(c, r);
  c.restore();
  c.fillStyle = red ? '#F6EFE6' : '#141416';
  drawFitted(c, r);
  // rivets
  for (const x of [26, W - 26]) {
    const g = c.createRadialGradient(x - 3, H / 2 - 3, 1, x, H / 2, 10);
    g.addColorStop(0, '#eeeeee');
    g.addColorStop(1, '#55585c');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, H / 2, 9, 0, 6.28);
    c.fill();
  }
  return cv;
}

function smallLabel(text: string, id: string) {
  const [cv, c] = mkCanvas(512, 128);
  const r = fitText(c, text, { x: 0, y: 0, w: 512, h: 128 }, { id, family: 'Martian Mono', weight: 500, maxSize: 80, minSize: 12, tracking: 0.16, align: 'center', valign: 'middle', upper: true, padding: 4 });
  c.fillStyle = 'rgba(20,20,22,0.85)';
  drawFitted(c, r);
  return mkTexture(cv);
}

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

interface Key {
  t0: number;
  t1: number;
  from: number;
  to: number;
  kind: 'click' | 'spin';
  ease?: (u: number) => number;
}

export interface CounterOpts {
  digits?: number;
  plate?: string;
  red?: boolean;
  reset?: boolean;
  start?: number;
}

export class FtCounter {
  readonly group = new THREE.Group();
  readonly digits: number;
  private keys: Key[] = [];
  private wheels: THREE.Mesh[] = [];
  private plunger: THREE.Group;
  private plates: { t: number; mat: THREE.MeshStandardMaterial }[] = [];
  private plateMesh: THREE.Mesh;
  private start: number;
  private red: boolean;
  private idBase: string;

  constructor(o: CounterOpts = {}) {
    this.digits = o.digits ?? 6;
    this.start = o.start ?? 1;
    this.red = !!o.red;
    this.idBase = `try/counter/${this.red ? 'right' : 'left'}`;
    const C = COUNTER;
    const B = brushed();
    const steel = new THREE.MeshPhysicalMaterial({ color: 0xdedede, map: B.map, roughnessMap: B.rough, metalness: 0.92, roughness: 0.7, clearcoat: 0.0 }); // × the brushed roughnessMap (≈0.42) ≈ 0.36: satin, never a hot white top
    steel.envMapIntensity = 0.5;
    const dark = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.6 });
    // the housing (a rounded box sitting on a slightly wider foot)
    const body = new THREE.Mesh(new RoundedBoxGeometry(C.w, C.h, C.d, 4, 0.28), steel);
    body.position.y = C.h / 2 + 0.15;
    const foot = new THREE.Mesh(new RoundedBoxGeometry(C.w + 0.5, 0.3, C.d + 0.4, 3, 0.1), steel);
    foot.position.y = 0.15;
    this.group.add(body, foot);
    // screws in the foot
    for (const sx of [-1, 1]) {
      const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 16), steel);
      sc.position.set(sx * (C.w / 2 + 0.05), 0.31, C.d / 2 + 0.05);
      this.group.add(sc);
    }
    // the window: a dark recess with the wheels inside, glazed
    const winW = this.digits * (C.wheelW + 0.08) + 0.2;
    const winY = 0.15 + C.h * 0.36;
    // the window's dark surround (the wheels stand just proud of the housing's face, behind the glass)
    const recess = new THREE.Mesh(new THREE.PlaneGeometry(winW + 0.16, C.winH + 0.16), dark);
    recess.position.set(0, winY, C.d / 2 + 0.003);
    this.group.add(recess);
    const wtex = wheelTexture();
    // matte black wheels (white digits): a satin paint that never washes grey under the lamp
    const wheelMat = new THREE.MeshStandardMaterial({ map: wtex, roughness: 0.82, metalness: 0.0 });
    // the room's bounce off the page lights the digits (the window faces away from the lamp); `wheels` tells a
    // section's restyle (final-set.ts satinCounters) to leave it alone
    wheelMat.envMapIntensity = 1.1;
    wheelMat.userData.wheels = true;
    const wheelGeo = new THREE.CylinderGeometry(C.wheelR, C.wheelR, C.wheelW, 40, 1, false);
    for (let i = 0; i < this.digits; i++) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = -Math.PI / 2; // axis along +x
      const pivot = new THREE.Group();
      // wheel 0 (units) is rightmost
      pivot.position.set(winW / 2 - 0.1 - (C.wheelW + 0.08) * (i + 0.5), winY, C.d / 2 - C.wheelR + 0.07);
      pivot.add(w);
      this.group.add(pivot);
      this.wheels.push(pivot as unknown as THREE.Mesh);
    }
    // the glazing: a thin pane with a faint reflection
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(winW + 0.1, C.winH + 0.1),
      // dark glazing: reflections only (a white pane milks the black wheels to grey under the lamp)
      new THREE.MeshPhysicalMaterial({ color: 0x000000, transparent: true, opacity: 0.18, roughness: 0.04, metalness: 0, clearcoat: 1, depthWrite: false }),
    );
    glass.position.set(0, winY, C.d / 2 + 0.09);
    this.group.add(glass);
    // a bezel round the window
    const bezelShape = new THREE.Shape();
    const bw = winW / 2 + 0.22, bh = C.winH / 2 + 0.22;
    bezelShape.moveTo(-bw, -bh);
    bezelShape.lineTo(bw, -bh);
    bezelShape.lineTo(bw, bh);
    bezelShape.lineTo(-bw, bh);
    const hole = new THREE.Path();
    hole.moveTo(-winW / 2 - 0.04, -C.winH / 2 - 0.04);
    hole.lineTo(-winW / 2 - 0.04, C.winH / 2 + 0.04);
    hole.lineTo(winW / 2 + 0.04, C.winH / 2 + 0.04);
    hole.lineTo(winW / 2 + 0.04, -C.winH / 2 - 0.04);
    bezelShape.holes.push(hole);
    const bezel = new THREE.Mesh(new THREE.ExtrudeGeometry(bezelShape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), steel);
    bezel.position.set(0, winY, C.d / 2 + 0.02);
    this.group.add(bezel);
    // the plate above the window
    const plateY = 0.15 + C.h * 0.76;
    this.plateMesh = new THREE.Mesh(new THREE.BoxGeometry(C.w - 0.5, C.plateH, 0.06), steel);
    this.plateMesh.position.set(0, plateY, C.d / 2 + 0.02);
    this.group.add(this.plateMesh);
    this.relabel(-1e9, o.plate ?? (this.red ? SHARED.tries.right : SHARED.tries.left));
    // the plunger on top (it dips on each click)
    this.plunger = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.7, 24), steel);
    stem.position.y = 0.35;
    const cap = this.red
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 0.28, 32), new THREE.MeshPhysicalMaterial({ color: RED_CAP.color, roughness: RED_CAP.rough, clearcoat: RED_CAP.clearcoat }))
      : blackCap(steel);
    cap.position.y = 0.78;
    this.plunger.add(stem, cap);
    this.plunger.position.set(C.w * 0.28, 0.15 + C.h, 0);
    this.group.add(this.plunger);
    // the reset knob (right side), or its capped hole with NO RESET
    const side = new THREE.Group();
    side.position.set(C.w / 2 + 0.02, 0.15 + C.h * 0.45, 0.2);
    if (o.reset ?? !this.red) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.5, 24), new THREE.MeshPhysicalMaterial({ color: 0x161618, roughness: 0.4, clearcoat: 0.6 }));
      knob.rotation.z = Math.PI / 2;
      knob.position.x = 0.25;
      side.add(knob);
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshStandardMaterial({ map: smallLabel(FT_GAP.reset, `${this.idBase}/reset`), transparent: true, roughness: 0.6 }));
      lab.rotation.y = Math.PI / 2;
      lab.position.set(0.02, -0.75, 0);
      side.add(lab);
    } else {
      const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24), new THREE.MeshStandardMaterial({ color: 0x8f1015, roughness: 0.5 }));
      plug.rotation.z = Math.PI / 2;
      side.add(plug);
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.45), new THREE.MeshStandardMaterial({ map: smallLabel(FT_GAP.noReset, `${this.idBase}/noreset`), transparent: true, roughness: 0.6 }));
      lab.rotation.y = Math.PI / 2;
      lab.position.set(0.02, -0.75, 0);
      side.add(lab);
    }
    this.group.add(side);
    // a little stamped "NO RESET" also on the front for the right counter (so it reads in a front view)
    if (this.red) {
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.42), new THREE.MeshStandardMaterial({ map: smallLabel(FT_GAP.noReset, `${this.idBase}/noreset-front`), transparent: true, roughness: 0.6 }));
      lab.position.set(0, 0.15 + C.h * 0.1, C.d / 2 + 0.005);
      this.group.add(lab);
    }
  }

  relabel(t: number, text: string) {
    const tex = mkTexture(plateCanvas(text, this.red, `${this.idBase}/plate`));
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: this.red ? 0.35 : 0.45, metalness: this.red ? 0.1 : 0.85 });
    mat.envMapIntensity = 0.5;
    this.plates.push({ t, mat });
    this.plates.sort((a, b) => a.t - b.t);
    return this;
  }

  click(t: number, value?: number) {
    const from = this.keys.length ? this.keys[this.keys.length - 1].to : this.start;
    this.keys.push({ t0: t, t1: t + 0.09, from, to: value ?? from + 1, kind: 'click' });
    this.keys.sort((a, b) => a.t0 - b.t0);
    return this;
  }

  spin(t0: number, t1: number, from: number, to: number, ease?: (u: number) => number) {
    this.keys.push({ t0, t1, from, to, kind: 'spin', ease });
    this.keys.sort((a, b) => a.t0 - b.t0);
    return this;
  }

  value(t: number) {
    let v = this.start;
    for (const k of this.keys) {
      if (t < k.t0) break;
      if (t >= k.t1) {
        v = k.to;
        continue;
      }
      const u = (t - k.t0) / (k.t1 - k.t0);
      if (k.kind === 'click') {
        // a click: snap with a little overshoot
        const e = 1 - Math.pow(1 - u, 3) + Math.sin(u * Math.PI) * 0.12;
        v = k.from + (k.to - k.from) * e;
      } else v = k.from + (k.to - k.from) * (k.ease ?? minJerk)(u);
      break;
    }
    return v;
  }

  /** plunger depression 0..1 */
  private press(t: number) {
    let p = 0;
    for (const k of this.keys) {
      if (k.kind === 'click') {
        const a = t - k.t0 + 0.04;
        if (a > 0 && a < 0.22) p = Math.max(p, a < 0.05 ? a / 0.05 : Math.exp(-(a - 0.05) / 0.05));
      } else if (t >= k.t0 && t < k.t1) p = Math.max(p, 0.5 + 0.5 * Math.sin((t - k.t0) * 70));
    }
    return p;
  }

  anchor(name: 'window' | 'plate' | 'plunger' | 'top') {
    const C = COUNTER;
    if (name === 'window') return new THREE.Vector3(0, 0.15 + C.h * 0.36, C.d / 2 + 0.1);
    if (name === 'plate') return new THREE.Vector3(0, 0.15 + C.h * 0.76, C.d / 2 + 0.06);
    if (name === 'plunger') return new THREE.Vector3(C.w * 0.28, 0.15 + C.h + 0.9, 0);
    return new THREE.Vector3(0, 0.15 + C.h, 0);
  }

  update(t: number) {
    const v = Math.max(0, this.value(t));
    for (let i = 0; i < this.digits; i++) {
      const p = Math.pow(10, i);
      const below = v % p; // the part shown by lower wheels
      let pos = Math.floor(v / p) % 10;
      // a carry: this wheel turns during the last unit of the lower wheels' range
      if (i > 0) pos += clamp01(below - (p - 1));
      else pos = v % 10;
      // turn the wheel so digit `pos` faces the window (next digit rolls up from below)
      (this.wheels[i] as unknown as THREE.Group).rotation.x = -((pos + 0.5) / 10) * Math.PI * 2;
    }
    let cur = this.plates[0];
    for (const pl of this.plates) if (t >= pl.t) cur = pl;
    this.plateMesh.material = this.plateFaces(cur.mat);
    this.plunger.position.y = 0.15 + COUNTER.h - 0.32 * this.press(t);
  }

  /**
   * Draw the counter's face (front elevation: the steel housing, its plate as labelled at t, the window with
   * the wheels' reading at t) into a 2D canvas, centred at (cx, cy) px, `w` px wide. For page art and prints.
   */
  drawFace(c: CanvasRenderingContext2D, cx: number, cy: number, w: number, t: number) {
    const C = COUNTER;
    const k = w / C.w;
    const h = C.h * k;
    const x0 = cx - w / 2, y0 = cy - h / 2;
    c.save();
    // housing: satin steel with a soft top light, a dark foot line
    const g = c.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, '#d9dcdf');
    g.addColorStop(0.5, '#aeb2b6');
    g.addColorStop(1, '#7d8186');
    c.fillStyle = g;
    c.shadowColor = 'rgba(20,14,8,0.5)';
    c.shadowBlur = 0.3 * k;
    c.shadowOffsetY = 0.15 * k;
    rr(c, x0, y0, w, h, 0.28 * k);
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(30,30,34,0.6)';
    c.lineWidth = Math.max(1, 0.04 * k);
    c.stroke();
    // the plate as labelled at t
    let cur = this.plates[0];
    for (const pl of this.plates) if (t >= pl.t) cur = pl;
    const plate = cur.mat.map?.image as HTMLCanvasElement | undefined;
    const pw = (C.w - 0.5) * k, ph = C.plateH * k, py = y0 + h - (0.15 + C.h * 0.76) * k;
    if (plate) c.drawImage(plate, cx - pw / 2, py - ph / 2, pw, ph);
    // the window: dark recess, the digits (white on black wheels), a glint on the glass
    const winW = (this.digits * (C.wheelW + 0.08) + 0.2) * k, winH = C.winH * k, wy = y0 + h - (0.15 + C.h * 0.36) * k;
    c.fillStyle = '#0b0b0c';
    c.fillRect(cx - winW / 2 - 0.08 * k, wy - winH / 2 - 0.08 * k, winW + 0.16 * k, winH + 0.16 * k);
    const v = Math.max(0, Math.round(this.value(t)));
    const s = String(v).padStart(this.digits, '0').slice(-this.digits);
    c.fillStyle = '#F4F1E8';
    c.font = `700 ${Math.round(winH * 0.86)}px "Big Shoulders Display"`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const step = (C.wheelW + 0.08) * k;
    for (let i = 0; i < this.digits; i++) c.fillText(s[i], cx - winW / 2 + 0.1 * k + step * (i + 0.5), wy + winH * 0.04);
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.fillRect(cx - winW / 2, wy - winH / 2, winW, winH * 0.3);
    c.restore();
  }

  private faceCache = new Map<THREE.Material, THREE.Material[]>();
  private plateFaces(front: THREE.Material) {
    let f = this.faceCache.get(front);
    if (!f) {
      const side = (this.group.children[0] as THREE.Mesh).material as THREE.Material;
      // BoxGeometry groups: +x, -x, +y, -y, +z (front), -z
      f = [side, side, side, side, front, side];
      this.faceCache.set(front, f);
    }
    return f;
  }
}

// ---------------------------------------------------------------- the wrench
/** a 15 cm chrome combination wrench (cm): long axis +x, centred, flat in the x-y plane... lying flat: thickness along z */
/**
 * The wrench as forged steel (sweep 10 round 8, third stretch; critic 8's AAA gap 5): `buildWrench({ forged: true })`
 * gives a darker, satin steel with a forging's mottle at two scales, a polished band where the jaw and ring were ground,
 * and the size stamped into the shank (`FT_GAP.wrenchStamp` in copy.ts), in place of the smooth unmarked chrome.
 * Only PRE's wrench asks for it (v2's in space stays chrome). Every mark is drawn from a fixed seed: the same pixels on
 * every load. `on` false = the chrome (`&forged=0`).
 */
export const FORGED = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('forged') === '0'),
  color: 0xa9adb3,
  roughness: 0.36,
  mottle: 0.22,
};
function forgedTex(stamp: string | null) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const g = c.getContext('2d')!;
  // roughness: mid grey, a forging's mottle at two scales (seeded), a ground band at each end
  let seed = 1301;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#8a8a8a';
  g.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 900; i++) {
    const x = rnd() * 1024, y = rnd() * 128, r = 2 + rnd() * 14, v = Math.round(110 + (rnd() - 0.5) * 255 * FORGED.mottle * 2);
    g.fillStyle = `rgba(${v},${v},${v},0.35)`;
    g.beginPath();
    g.ellipse(x, y, r * 1.8, r, 0, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 260; i++) {
    const y = rnd() * 128;
    g.fillStyle = `rgba(${rnd() < 0.5 ? 60 : 170},${rnd() < 0.5 ? 60 : 170},${rnd() < 0.5 ? 60 : 170},0.12)`;
    g.fillRect(rnd() * 1024, y, 30 + rnd() * 160, 1);
  }
  if (stamp) {
    // the stamped size, pressed in: darker and rougher letters
    g.fillStyle = '#e6e6e6';
    // (turned half round: the wrench lies turned π on the page, so the face the lens sees carries the cap's uv upside down)
    g.save();
    g.translate(1024, 128);
    g.scale(-1, -1);
    drawFitted(g, fitText(g, stamp, { x: 140, y: 30, w: 744, h: 72 }, { id: 'try/wrench-stamp', family: 'Martian Mono', weight: 600, maxSize: 56, minSize: 14, tracking: 0.12, align: 'center', valign: 'middle', upper: true, padding: 2 }));
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
function forgedMat(stamp: string | null, x0: number, x1: number, y0: number, y1: number) {
  const rough = forgedTex(stamp);
  // ExtrudeGeometry's caps carry the shape's own x, y as uv: map that box onto the canvas
  rough.repeat.set(1 / (x1 - x0), 1 / (y1 - y0));
  rough.offset.set(-x0 / (x1 - x0), -y0 / (y1 - y0));
  const m = new THREE.MeshPhysicalMaterial({ color: FORGED.color, metalness: 1, roughness: 1, roughnessMap: rough, bumpMap: rough, bumpScale: -0.6 });
  m.roughness = FORGED.roughness * 2.2;
  m.envMapIntensity = 1.0;
  return m;
}
export function buildWrench(o: { forged?: boolean } = {}) {
  const g = new THREE.Group();
  const chromeM = new THREE.MeshPhysicalMaterial({ color: 0xe6e8ec, metalness: 1, roughness: 0.12, clearcoat: 0.3 });
  chromeM.envMapIntensity = 1.0;
  const forged = !!o.forged && FORGED.on;
  const chrome = forged ? forgedMat(null, -1.5, 1.5, -1.5, 1.5) : chromeM;
  const shankMat = forged ? forgedMat(FT_GAP.wrenchStamp, -5.2, 5.0, -0.55, 0.55) : chromeM;
  // the shank: a tapered, slightly dished bar
  const sh = new THREE.Shape();
  sh.moveTo(-5.2, -0.55);
  sh.lineTo(5.0, -0.42);
  sh.lineTo(5.0, 0.42);
  sh.lineTo(-5.2, 0.55);
  sh.closePath();
  const shank = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.38, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 3 }), shankMat);
  shank.position.z = -0.19;
  g.add(shank);
  // the open end (left): a C-shaped head, its jaw opening to the left (cut into the outline: a hole that
  // crosses the outline fails to triangulate and the head reads as a solid disc)
  const R = 1.45, J = 0.55, lip = Math.sqrt(R * R - J * J), a = Math.atan2(J, lip);
  const open = new THREE.Shape();
  open.moveTo(-lip, J);
  open.lineTo(0.15, J);
  open.absarc(0.15, 0, J, Math.PI / 2, -Math.PI / 2, true);
  open.lineTo(-lip, -J);
  open.absarc(0, 0, R, -Math.PI + a, Math.PI - a, false);
  open.closePath();
  const openM = new THREE.Mesh(new THREE.ExtrudeGeometry(open, { depth: 0.5, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 32 }), chrome);
  openM.position.set(-6.1, 0, -0.25);
  openM.rotation.z = 0.26;
  g.add(openM);
  // the ring end (right): a 12-point box ring
  const ring = new THREE.Shape();
  ring.absarc(0, 0, 1.25, 0, Math.PI * 2, false);
  const pts = new THREE.Path();
  for (let k = 0; k <= 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const r = k % 2 ? 0.62 : 0.72;
    if (k === 0) pts.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else pts.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ring.holes.push(pts);
  const ringM = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.6, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 32 }), chrome);
  ringM.position.set(5.9, 0, -0.3);
  g.add(ringM);
  return g;
}

// ---------------------------------------------------------------- the hand
const Y_UP = new THREE.Vector3(0, 1, 0);
/** the wrench's centre in the fist (hand frame, metres): held like a pointer, its open end forward past the knuckles */
/** the reaching hand's shirt sleeve and cuff: its colour, where the cuff sits behind the wrist (metres along the
 *  forearm; the visible forearm is short, so a cuff further back leaves the frame), how much flatter than wide it is
 *  (the forearm is an ellipse), and its radius (snug round the forearm, so its open end shows no hollow) */
const SLEEVE_COLOR = 0x34425c;
/**
 * The reaching hand's skin under the AI's blue light: a colourist's skin-tone keeper. Where the blue glow reaches the
 * fingers and knuckles (alone, or mixed with the warm key) the skin read as bruised purple; any skin pixel with blue
 * over green is pulled toward a skin hue at its own brightness by `k` (0 = off; the rest of the blue cast stays, so
 * the glow still touches the hand). Skin the warm key lights (blue under green) is untouched. `edge`: the ramp in
 * (blue - green) / luminance. Film-local: heroes/ay-hand.ts (shared with other films) is untouched.
 */
const SKIN_KEEP = { k: 0.7, edge: [-0.05, 0.25] };
const SLEEVE = { at: 0.05, r0: [0.0268, 0.0362] as [number, number], r1: [0.05, 0.056] as [number, number] };
/**
 * A lost wrench (plan.lose), in order: the fingers let go over `open` s (from the grip, never a snap); after
 * `pullDelay` the glow pulls the wrench out along the reach (accelerating at `pullAccel` cm/s², at the hand's scale
 * 100), so it is clear of the fingertips before they curl loosely (`relax` of the way to a fist, between relax0 and
 * relax1 s); only once clear does it rise off the paper (`rise` cm/s from `clear` s) and, `spinDelay` s later, turn (`spin` rad/s); it
 * dwindles between fade0 and fade1 s after the release.
 */
const LOSE = { open: 0.22, pullDelay: 0.08, pullAccel: 360, clear: 0.4, relax0: 0.45, relax1: 0.95, relax: 0.55, rise: 5, spinDelay: 0.15, spin: 1.2, fade0: 0.4, fade1: 1.2 };
const WRENCH_GRIP = new THREE.Vector3(0.115, -0.026, -0.012);
/** the wrench's axes in the hand frame: its long axis along the fingers (open end forward), lying flat (thickness along the back of the hand) */
const WRENCH_BASIS = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)));
const POSES: Record<'open' | 'grip' | 'empty', HandPose> = (() => {
  const open = restPose();
  open.fingers.forEach((f, i) => {
    f.flex = [0.08 + 0.03 * i, 0.12 + 0.03 * i, 0.06];
  });
  open.thumb = { flex0: 0.05, swing: 0.15, roll: 0, flex: [0.1, 0.1] };
  const grip = clonePose(open);
  grip.fingers.forEach((f) => {
    f.flex = [0.95, 1.25, 0.7];
  });
  grip.thumb = { flex0: 0.55, swing: 0.25, roll: -0.4, flex: [0.4, 0.45] };
  const empty = clonePose(open);
  empty.fingers.forEach((f, i) => {
    f.flex = [0.85 + 0.05 * i, 1.45, 0.95];
  });
  empty.thumb = { flex0: 0.6, swing: 0.2, roll: -0.5, flex: [0.5, 0.6] };
  return { open, grip, empty };
})();

function mixPose(a: HandPose, b: HandPose, k: number): HandPose {
  const P = clonePose(a);
  P.fingers.forEach((f, i) => {
    f.yaw = a.fingers[i].yaw + (b.fingers[i].yaw - a.fingers[i].yaw) * k;
    f.roll = a.fingers[i].roll + (b.fingers[i].roll - a.fingers[i].roll) * k;
    f.flex = f.flex.map((x, j) => x + (b.fingers[i].flex[j] - x) * k) as [number, number, number];
  });
  const ta = a.thumb, tb = b.thumb;
  P.thumb = { flex0: ta.flex0 + (tb.flex0 - ta.flex0) * k, swing: ta.swing + (tb.swing - ta.swing) * k, roll: ta.roll + (tb.roll - ta.roll) * k, flex: [ta.flex[0] + (tb.flex[0] - ta.flex[0]) * k, ta.flex[1] + (tb.flex[1] - ta.flex[1]) * k] };
  return P;
}

export interface HandPlan {
  from: THREE.Vector3;
  to: THREE.Vector3;
  t0: number;
  t1: number;
  t2: number;
  t3: number;
  prop?: 'wrench';
  release?: number;
  lose?: boolean;
  palm?: 'down' | 'side';
  /** the hand's shape on the way in, instead of open (a HandPose: a relaxed hover, say) */
  pose?: HandPose;
  /** the parent space's up (default +y; on page.sheet use (0, 0, 1)) */
  up?: THREE.Vector3;
  /** how far the wrist lifts (parent units) as it starts back at t2: the empty fingers relax and curl down after the
   *  release, so without it their tips dip through the paper on the way home (sweep 7: pre's reach, 29.5 s) */
  lift?: number;
}

export class FtHand {
  readonly real: RealHand;
  readonly group = new THREE.Group();
  readonly root: THREE.Group;
  readonly bones: THREE.Bone[];
  readonly mesh: THREE.SkinnedMesh;
  readonly mat: THREE.MeshPhysicalMaterial;
  readonly wrench: THREE.Group;
  private plans: HandPlan[] = [];
  private scale: number;

  private constructor(cin: Cinema, scale: number) {
    this.scale = scale;
    // the real hand (sweep 8: heroes/hand-real.ts)
    this.real = RealHand.make({ look: { skin: 0xc89a7e, veins: 0.5, env: 0.08 }, env: cin.envMap });
    this.mat = this.real.mat;
    this.mesh = this.real.mesh;
    this.bones = this.real.bones;
    this.root = this.real.group;
    // the skin's relief is authored in metres: scale its bump to the world
    const inner = this.mat.onBeforeCompile;
    this.mat.onBeforeCompile = (sh, r) => {
      inner.call(this.mat, sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('normal = bumpN(normal, -vViewPosition, gH);', `normal = bumpN(normal, -vViewPosition, gH * ${scale.toFixed(1)});`);
      // (SKIN_KEEP: the skin hue, linear, luminance 1, part way to grey so a shadow never turns orange)
      const [e0, e1] = SKIN_KEEP.edge.map((v) => v.toFixed(3));
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        {
          vec3 c = gl_FragColor.rgb;
          float l = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-5);
          float w = smoothstep(${e0}, ${e1}, (c.b - c.g) / l);
          gl_FragColor.rgb = mix(c, vec3(1.34, 0.925, 0.74) * l, ${SKIN_KEEP.k.toFixed(3)} * w);
        }`,
      );
    };
    const key = this.mat.customProgramCacheKey?.bind(this.mat);
    this.mat.customProgramCacheKey = () => `${key?.() ?? ''}-ft-skin-${scale}`;
    this.group.add(this.root);
    this.root.scale.setScalar(scale);
    // the engineer's shirt sleeve on the forearm bone (an oxford-blue shirt: a white one under the lamp's warm key read as
    // more skin, the cuff as a crease in the arm)
    this.bones[0].add(handSleeve({ at: SLEEVE.at, len: 0.62, r0: SLEEVE.r0, r1: SLEEVE.r1, color: SLEEVE_COLOR, rough: 0.9, sheen: 0.2, folds: { k: 0.05, n: 7, pitch: 0.062 }, band: { len: 0.046, proud: 0.0012 }, button: true, env: cin.envMap, envAmt: 0.06 }));
    this.wrench = buildWrench();
    this.wrench.visible = false;
    this.group.add(this.wrench);
    this.group.visible = false;
  }

  static async create(cin: Cinema, o: { scale?: number } = {}) {
    return new FtHand(cin, o.scale ?? 100);
  }

  plan(p: HandPlan) {
    this.plans.push(p);
    return this;
  }

  private active(t: number) {
    return this.plans.find((p) => t >= p.t0 - 0.05 && t <= p.t3 + 0.05);
  }

  /** the wrist position (parent space) at t for plan p */
  private wristAt(p: HandPlan, t: number) {
    const out = new THREE.Vector3();
    let u: number;
    if (t < p.t1) u = minJerk(seg(t, p.t0, p.t1));
    else if (t < p.t2) u = 1;
    else u = 1 - minJerk(seg(t, p.t2, p.t3));
    out.lerpVectors(p.from, p.to, u);
    // a slight arc up out of the paper on the way
    out.addScaledVector(p.up ?? Y_UP, Math.sin(u * Math.PI) * 0.06 * p.from.distanceTo(p.to) * (t < p.t2 ? 1 : 0.5));
    // lifted off the paper as it starts home, before the empty fingers curl (p.lift)
    if (p.lift) out.addScaledVector(p.up ?? Y_UP, p.lift * minJerk(seg(t, p.t2 - 0.15, p.t2 + 0.3)));
    return out;
  }

  tip(t: number) {
    const p = this.active(t);
    if (!p) return new THREE.Vector3();
    this.update(t);
    const v = new THREE.Vector3(0.19, 0, 0);
    return this.root.localToWorld(v);
  }

  update(t: number) {
    const p = this.active(t);
    this.group.visible = !!p;
    if (!p) return;
    const w = this.wristAt(p, t);
    // orientation: fingers along the reach (from → to), back of the hand up (palm down) or to the side
    const dir = p.to.clone().sub(p.from).normalize();
    const up = (p.up ?? Y_UP).clone();
    const z = new THREE.Vector3().crossVectors(dir, up).normalize();
    const y = new THREE.Vector3().crossVectors(z, dir).normalize();
    const m = new THREE.Matrix4().makeBasis(dir, y, z);
    if (p.palm === 'side') m.multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    // a slight downward pitch toward the page while reaching
    m.multiply(new THREE.Matrix4().makeRotationZ(-0.12));
    this.root.position.copy(w);
    this.root.quaternion.setFromRotationMatrix(m);
    this.root.scale.setScalar(this.scale);
    // pose
    const holding = p.prop === 'wrench' && (p.release === undefined || t < p.release);
    let P: HandPose;
    if (holding) P = POSES.grip;
    else if (p.release !== undefined && t >= p.release) {
      // the fingers let go (grip → open), then, the wrench long gone, curl loosely
      const L = LOSE, r = p.release;
      P = mixPose(mixPose(POSES.grip, POSES.open, minJerk(seg(t, r, r + L.open))), POSES.empty, L.relax * minJerk(seg(t, r + L.relax0, r + L.relax1)));
    }
    else P = mixPose(p.pose ?? POSES.open, POSES.empty, t > p.t2 ? minJerk(seg(t, p.t2, p.t2 + 0.4)) : 0);
    this.root.updateMatrixWorld(true);
    this.real.setPose(P);
    // the wrench: in the grip (across the palm), or let go
    if (p.prop === 'wrench') {
      this.wrench.visible = true;
      const inHand = (tt: number) => {
        const wp = this.wristAt(p, tt);
        const q = new THREE.Quaternion().setFromRotationMatrix(m);
        // the grip point: under the palm, across the fingers (hand frame metres → world)
        const off = WRENCH_GRIP.clone().multiplyScalar(this.scale).applyQuaternion(q);
        const rq = q.clone().multiply(WRENCH_BASIS);
        return { pos: wp.add(off), quat: rq };
      };
      if (holding) {
        const h = inHand(t);
        this.wrench.position.copy(h.pos);
        this.wrench.quaternion.copy(h.quat);
        this.wrench.scale.setScalar(1);
      } else {
        const h = inHand(p.release!);
        const a = t - p.release!;
        if (p.lose) {
          // it is pulled straight out of the opening fingers along the reach (level: it lies under the palm), then,
          // clear of the fingertips, rises off the paper (never down through it), turns, and dwindles into the glow
          const L = LOSE;
          const ap = Math.max(0, a - L.pullDelay), ac = Math.max(0, a - L.clear);
          this.wrench.position.copy(h.pos).addScaledVector(dir, (0.5 * L.pullAccel * ap * ap * this.scale) / 100).addScaledVector(up, (L.rise * ac * this.scale) / 100);
          // (it turns only once it has risen a little: turning as it lifted dipped its open end into the paper, sweep 7)
          const as = Math.max(0, ac - L.spinDelay);
          this.wrench.quaternion.copy(h.quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(as * L.spin, as * L.spin * 0.6, 0)));
          this.wrench.scale.setScalar(Math.max(0.001, 1 - minJerk(seg(a, L.fade0, L.fade1))));
        } else {
          this.wrench.position.copy(h.pos).addScaledVector(up, -Math.min(a * a * 400, Math.max(0, h.pos.dot(up) - 0.3)));
          this.wrench.quaternion.copy(h.quat);
        }
      }
    } else this.wrench.visible = false;
  }
}

// ---------------------------------------------------------------- the pair
export class FtGap {
  readonly group = new THREE.Group();
  readonly left: FtCounter;
  readonly right: FtCounter;
  hand?: FtHand;
  private constructor() {
    this.left = new FtCounter({ digits: 6, plate: SHARED.tries.left, start: 1 });
    this.right = new FtCounter({ digits: 4, plate: SHARED.tries.right, red: true, reset: false, start: 1 });
    this.left.group.position.set(PAGE.counterL.x, 0, -PAGE.counterL.y);
    this.right.group.position.set(PAGE.counterR.x, 0, -PAGE.counterR.y);
    this.group.add(this.left.group, this.right.group);
  }

  static async create(cin: Cinema, o: { hand?: boolean; handScale?: number } = {}) {
    await pageFontsReady();
    const g = new FtGap();
    if (o.hand) {
      g.hand = await FtHand.create(cin, { scale: o.handScale ?? 100 });
      g.group.add(g.hand.group);
    }
    return g;
  }

  /** sit both counters on the page (parents them to page.sheet: page-local) */
  placeOn(page: FtPage, o: { yawL?: number; yawR?: number; scale?: number } = {}) {
    const s = o.scale ?? 1;
    for (const [c, a, yaw] of [
      [this.left, PAGE.counterL, o.yawL ?? 0.06],
      [this.right, PAGE.counterR, o.yawR ?? -0.06],
    ] as const) {
      page.sheet.add(c.group);
      // counter local +y = page +z (up out of the paper); counter +z (window) = page -y (toward the reader)
      c.group.position.set(a.x, a.y, 0.02);
      c.group.rotation.set(Math.PI / 2, yaw, 0);
      c.group.scale.setScalar(s);
    }
    // the page's art (page.art) shows both counters' faces where they stand (tag 'counters')
    page.artLayer((c, S, t) => {
      for (const [ctr, a] of [[this.left, PAGE.counterL], [this.right, PAGE.counterR]] as const) ctr.drawFace(c, S.x(a.x), S.y(a.y + (COUNTER.h * s) / 2), S.s(COUNTER.w * s), t);
    }, { tag: 'counters' });
    return this;
  }

  update(t: number) {
    this.left.update(t);
    this.right.update(t);
    this.hand?.update(t);
  }
}

