import * as THREE from 'three';
import { fitText } from '../../../kit/fit.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { mkCanvas, mkTexture, h2, warpZ } from '../../../heroes/ft-page.ts';
import { typeInk } from './v2-art.ts';
import { FT } from '../palette.ts';

/**
 * VIKING'S LINE HOME (builder C, v2 S5). A red-and-white baker's twine tied to
 * a pushpin in a pen-drawn Earth on the BEFORE side and to the antenna on
 * Viking's card: when the card flips over THE GAP, it pulls the twine across
 * the line (the antenna was the second chance: fixes sent from Earth). A tag
 * hangs on it where it crosses the line (LINE HOME / THE SECOND CHANCE); a
 * second tag (BATTERY UPDATE) rides up the twine to the antenna; the antenna, a
 * paper cut-out on a brass split pin, turns away; the twine slips off its feed
 * and falls slack across the page.
 *
 *   const line = new LineHome({ pin, words, envMap });  page.sheet.add(line.group);
 *   line.update(t, { dish: Vector3 (page-local, the antenna's feed), state })
 * Everything is page-local cm (x right, y up the page, z out of the paper).
 */

const R = 0.055; // twine radius (cm)
const SEGS = 72;
/** where the LINE HOME tag hangs on the twine (page x, just before THE GAP) */
const TAG_X = -0.7;
/** how far below the twine the tag lies (cm) */
const TAG_DROP = 1.05;
/** the twine once it slips off the antenna ("There goes the line home!"): its free end recoils back across THE GAP
 *  and comes to rest just on Earth's side (end = the share of the way from the pin to the feed, past TAG_X so the tag
 *  keeps hanging on it; drop = cm down the page). On the card it would lie under the S6 stamps that come down next.
 *  (Sweep 9: the feed it measures from is the antenna's rest place, LINE_SLIP in v2.ts; 0.47 lands the end at x ≈ -0.3.) */
const SLACK = { end: 0.47, drop: 1.6 };

function twineTex() {
  const W = 256, H = 32;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#F2EEE6';
  c.fillRect(0, 0, W, H);
  // the red ply twisting round the white: diagonal bands
  for (let i = -4; i < 12; i++) {
    const x = (i / 8) * W;
    c.fillStyle = '#C21E25';
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + W / 16, 0);
    c.lineTo(x + W / 16 + W / 8, H);
    c.lineTo(x + W / 8, H);
    c.closePath();
    c.fill();
  }
  // fibre fuzz
  for (let k = 0; k < 600; k++) {
    c.fillStyle = `rgba(${h2(k, 1) < 0.5 ? '255,255,255' : '90,20,20'},${0.15 * h2(k, 2)})`;
    c.fillRect(h2(k, 3) * W, h2(k, 4) * H, 2, 1);
  }
  const t = mkTexture(cv, true, true);
  return t;
}

/** a manila shipping tag with a reinforced hole, typed */
export function tagCanvas(lines: string[], id: string, o: { w?: number; h?: number; red?: boolean; holeRight?: boolean } = {}) {
  const px = 120;
  const w = o.w ?? 4.2, h = o.h ?? 1.9;
  const W = Math.round(w * px), H = Math.round(h * px);
  const [cv, c] = mkCanvas(W, H);
  // tag outline: a rectangle with the hole end clipped
  const cut = H * 0.28;
  c.beginPath();
  c.moveTo(cut, 0);
  c.lineTo(W, 0);
  c.lineTo(W, H);
  c.lineTo(cut, H);
  c.lineTo(0, H - cut);
  c.lineTo(0, cut);
  c.closePath();
  c.fillStyle = o.red ? '#F4EFE4' : '#D9BF8A';
  c.fill();
  c.save();
  c.clip();
  for (let k = 0; k < (W * H) / 60; k++) {
    c.fillStyle = `rgba(110,80,40,${0.06 * h2(k, 5)})`;
    c.fillRect(h2(k, 6) * W, h2(k, 7) * H, 2, 1);
  }
  if (o.red) {
    c.strokeStyle = '#C4161C';
    c.lineWidth = H * 0.06;
    c.strokeRect(H * 0.08 + cut * 0.5, H * 0.08, W - H * 0.16 - cut * 0.5, H - H * 0.16);
  }
  c.restore();
  // the hole and its reinforcing ring
  c.fillStyle = '#C9AE76';
  c.beginPath();
  c.arc(cut * 0.95, H / 2, H * 0.16, 0, 6.283);
  c.fill();
  c.globalCompositeOperation = 'destination-out';
  c.beginPath();
  c.arc(cut * 0.95, H / 2, H * 0.08, 0, 6.283);
  c.fill();
  c.globalCompositeOperation = 'source-over';
  // the hole on the right: mirror the blank before typing
  if (o.holeRight) {
    const [m, mc] = mkCanvas(W, H);
    mc.translate(W, 0);
    mc.scale(-1, 1);
    mc.drawImage(cv, 0, 0);
    c.clearRect(0, 0, W, H);
    c.drawImage(m, 0, 0);
  }
  // typed
  const x0 = o.holeRight ? H * 0.14 : cut * 1.8, x1 = o.holeRight ? W - cut * 1.8 : W - H * 0.12;
  const n = lines.length;
  lines.forEach((ln, i) => {
    const bh = (H * 0.8) / n;
    const r = fitText(c, ln, { x: x0, y: H * 0.1 + i * bh, w: x1 - x0, h: bh }, { id: `${id}/${i}`, family: 'Martian Mono', weight: i === 0 ? 600 : 450, maxSize: bh * (i === 0 ? 0.62 : 0.48), minSize: 10, tracking: 0.02, align: 'left', valign: 'middle', upper: true, padding: 2 });
    typeInk(c, r, i === 0 && o.red ? '#A3141A' : '#1C1B1F', 9 + i);
  });
  return { cv, w, h };
}

/** the paper antenna's size (cm) */
const DW = 3.3, DH = 2.5;
/** the antenna as a paper cut-out: a dish in profile and its feed, drawn in pen on card stock (alpha = the cut) */
/** the paper antenna's cut-out (canvas; size w × h cm; pivot and feed in cm from its centre) */
export function dishCanvas() {
  const px = 140;
  const W = Math.round(DW * px), H = Math.round(DH * px);
  const [cv, c] = mkCanvas(W, H);
  const cx = W * 0.55, cy = H * 0.5;
  // the cut shape: the bowl and the boom to its pivot
  c.fillStyle = '#F3EEE2';
  c.beginPath();
  c.ellipse(cx, cy, W * 0.16, H * 0.44, 0, -Math.PI / 2, Math.PI / 2, true);
  c.closePath();
  c.fill();
  c.fillRect(cx - W * 0.02, cy - H * 0.03, W * 0.42, H * 0.06);
  c.beginPath();
  c.arc(W * 0.93, cy, H * 0.09, 0, 6.283);
  c.fill();
  // the feed on struts toward the open side (left)
  c.fillRect(W * 0.12, cy - H * 0.035, cx - W * 0.12, H * 0.07);
  c.beginPath();
  c.arc(W * 0.12, cy, H * 0.07, 0, 6.283);
  c.fill();
  // pen work
  c.strokeStyle = '#121318';
  c.lineWidth = 7;
  c.beginPath();
  c.ellipse(cx, cy, W * 0.16, H * 0.44, 0, -Math.PI / 2, Math.PI / 2, true);
  c.stroke();
  c.beginPath();
  c.moveTo(cx, cy - H * 0.44);
  c.lineTo(cx, cy + H * 0.44);
  c.stroke();
  c.beginPath();
  c.moveTo(W * 0.12, cy);
  c.lineTo(cx - W * 0.16, cy - H * 0.3);
  c.moveTo(W * 0.12, cy);
  c.lineTo(cx - W * 0.16, cy + H * 0.3);
  c.stroke();
  for (let i = 1; i < 5; i++) {
    c.beginPath();
    c.ellipse(cx, cy, W * 0.16 * (i / 5), H * 0.44 * (i / 5) ** 0.5, 0, Math.PI / 2, -Math.PI / 2, false);
    c.globalAlpha = 0.35;
    c.stroke();
    c.globalAlpha = 1;
  }
  return { cv, w: DW, h: DH, pivot: [0.93 * DW - DW / 2, 0] as [number, number], feed: [0.12 * DW - DW / 2, 0] as [number, number] };
}

export interface LineState {
  /** the antenna's feed in page-local cm (where the twine is tied), and the antenna's pivot */
  feed: THREE.Vector3;
  /** the twine has been pulled out (the card is over); 0 = under the card, 1 = across */
  out: number;
  /** 0..1 slack (the twine has slipped off the feed and is falling) */
  slack: number;
  /** the update tag's progress along the twine (0 at Earth, 1 at the antenna; < 0 hidden) */
  update: number;
  /** the height (page-local cm) of the card the twine runs onto at (x, y), or null off it: the twine lies over the
   *  card's back instead of along the paper under it and up through it to the antenna */
  over?: (x: number, y: number) => number | null;
}

/** the update tag on the twine: how far above it its middle rides (page cm), and its sway (rad) */
const UPDATE_RIDE = { up: 0.66, sway: 0.03 };
/** the update tag's size (cm; sweep 9: at 3.6 × 1.2 it covered three rows of Viking's report as it passed) */
const UPDATE_TAG = { w: 3.1, h: 1.05 };

export class LineHome {
  readonly group = new THREE.Group();
  readonly pin: THREE.Group;
  private tube: THREE.Mesh;
  private tag: THREE.Mesh;
  private upd: THREE.Mesh;
  private loop: THREE.Mesh;
  private mat: THREE.MeshStandardMaterial;
  private curve = new THREE.CatmullRomCurve3(Array.from({ length: 8 }, () => new THREE.Vector3()));
  private tagArt: { cv: HTMLCanvasElement; w: number; h: number };

  constructor(readonly o: { pin: THREE.Vector2; line: string[]; update: string[]; envMap?: THREE.Texture; idBase: string }) {
    // the pushpin in Earth
    this.pin = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 1, roughness: 0.25 });
    const red = new THREE.MeshPhysicalMaterial({ color: 0xc8161d, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 12), steel);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.25;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.55, 24), red);
    body.rotation.x = Math.PI / 2;
    body.position.z = 0.75;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 32), red);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 1.08;
    this.pin.add(shaft, body, cap);
    this.pin.position.set(o.pin.x, o.pin.y, warpZ(o.pin.x, o.pin.y));
    this.group.add(this.pin);
    // the twine
    const tex = twineTex();
    this.mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
    if (o.envMap) {
      this.mat.envMap = o.envMap;
      this.mat.envMapIntensity = 0.05;
      this.mat.userData.envBase = 0.05;
    }
    this.tube = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
    this.tube.frustumCulled = false;
    this.group.add(this.tube);
    // the tags
    const mk = (c: { cv: HTMLCanvasElement; w: number; h: number }, holeRight = false) => {
      const m = new THREE.MeshStandardMaterial({ map: mkTexture(c.cv), transparent: true, roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.4 });
      if (o.envMap) {
        m.envMap = o.envMap;
        m.envMapIntensity = 0.04;
        m.userData.envBase = 0.04;
      }
      const g = new THREE.PlaneGeometry(c.w, c.h);
      g.translate(holeRight ? -(c.w / 2 - 0.3) : c.w / 2 - 0.25, 0, 0); // hang it from its hole
      const me = new THREE.Mesh(g, m);
      me.renderOrder = 6;
      return me;
    };
    this.tagArt = tagCanvas(o.line, `${o.idBase}/tag`, { w: 4.6, h: 1.9, holeRight: true });
    this.tag = mk(this.tagArt, true);
    this.upd = mk(tagCanvas(o.update, `${o.idBase}/update`, { ...UPDATE_TAG, red: true }));
    this.loop = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.9 }));
    this.group.add(this.tag, this.upd, this.loop);
    void FT;
  }

  /** the twine's path at this state (page-local cm) */
  private path(s: LineState, t: number): THREE.Vector3[] {
    const A = this.pin.position.clone().add(new THREE.Vector3(0, 0, 0.42));
    const B = s.feed.clone();
    const pts: THREE.Vector3[] = [];
    // taut: from the pin to the feed, sagging onto the paper between them
    const taut = (u: number) => {
      const p = A.clone().lerp(B, u);
      const lie = R + 0.01 + warpZ(p.x, p.y);
      const sag = 4 * u * (1 - u);
      p.z = Math.max(lie, p.z - sag * 1.6);
      return p;
    };
    // slack: the free end recoils toward Earth and the twine lies in a loose S across the line
    const end = new THREE.Vector3(A.x + (B.x - A.x) * SLACK.end, A.y - SLACK.drop, 0);
    const slackP = (u: number) => {
      const p = A.clone().lerp(end, u);
      const w = Math.sin(u * Math.PI * 2.2) * 1.3 * u + Math.sin(u * Math.PI * 5.1 + 1) * 0.25 * u;
      p.y += w;
      p.x += Math.sin(u * Math.PI) * 0.8;
      p.z = R + 0.01 + warpZ(p.x, p.y) + (u < 0.05 ? (0.42 * (0.05 - u)) / 0.05 : 0);
      return p;
    };
    const k = s.slack;
    const recoil = k > 0 && k < 1 ? Math.sin(k * Math.PI) * 1.2 : 0;
    for (let i = 0; i <= SEGS; i++) {
      const u = i / SEGS;
      const p = taut(u).lerp(slackP(u), minJerk(k));
      // as it falls the free end lifts a little and whips
      p.z += recoil * u * u;
      // pulled out from under the card: only the part already out is shown (the rest coils at the pin)
      // where it crosses the card, it lies on its back
      const h = s.over?.(p.x, p.y);
      if (h != null) p.z = Math.max(p.z, h + R + 0.005);
      pts.push(p);
    }
    void t;
    return pts;
  }

  update(t: number, s: LineState) {
    const show = s.out > 0.001;
    // the pin is pressed into Earth as the card lifts off it (under the card it would poke through)
    this.pin.visible = s.out > 0.05;
    this.tube.visible = show;
    this.tag.visible = show && s.out > 0.6;
    this.upd.visible = show && s.update >= 0 && s.update <= 1.2;
    if (!show) return;
    let pts = this.path(s, t);
    if (s.out < 1) {
      // while the card swings over, the twine follows the feed straight from the pin
      const A = this.pin.position.clone().add(new THREE.Vector3(0, 0, 0.42));
      pts = pts.map((_, i) => A.clone().lerp(s.feed, i / SEGS).setZ(Math.max(R + warpZ(0, 0), A.z + (s.feed.z - A.z) * (i / SEGS))));
    }
    this.curve.points = pts;
    const g = new THREE.TubeGeometry(this.curve, SEGS, R, 7, false);
    const L = this.curve.getLength();
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (L / 0.6));
    this.tube.geometry.dispose();
    this.tube.geometry = g;
    // the LINE HOME tag hangs on the twine just BEFORE the line (Earth's side), lying flat, reading left to right
    let ui = 0;
    for (let i = 1; i < pts.length; i++)
      if (pts[i - 1].x <= TAG_X && pts[i].x > TAG_X) {
        ui = i;
        break;
      }
    const at = pts[ui] ?? pts[Math.floor(pts.length / 2)];
    // it hangs below the twine on a short loop of thread
    const hang = new THREE.Vector3(at.x - 0.1, at.y - TAG_DROP, warpZ(at.x, at.y - TAG_DROP) + 0.02);
    this.tag.position.copy(hang);
    this.tag.rotation.set(0, 0, 0.08 - 0.2 * clamp01(s.slack) + 0.03 * Math.sin(t * 2.3));
    const top = at.clone();
    top.z = Math.max(top.z, warpZ(top.x, top.y) + R);
    const mid = top.clone().lerp(hang, 0.5);
    this.loop.position.copy(mid);
    this.loop.scale.set(1, top.distanceTo(hang), 1);
    this.loop.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(hang).normalize());
    this.loop.visible = this.tag.visible;
    // the update tag rides up the twine
    if (s.update >= 0) {
      const u = clamp01(s.update);
      const i = Math.min(pts.length - 1, Math.round(u * (pts.length - 1)));
      const p = pts[i];
      const q = pts[Math.min(pts.length - 1, i + 1)];
      const ang = Math.atan2(q.y - p.y, q.x - p.x);
      // it rides ABOVE the twine, level with it, its words the right way up (sweep 8: it hung sideways below the twine,
      // over LINE HOME's words, which hang there)
      const off = UPDATE_RIDE.up;
      this.upd.position.set(p.x - Math.sin(ang) * off, p.y + Math.cos(ang) * off, Math.max(p.z + 0.05, warpZ(p.x, p.y) + 0.04));
      this.upd.rotation.set(0, 0, ang + UPDATE_RIDE.sway * Math.sin(t * 9));
      this.upd.scale.setScalar(s.update > 1 ? 1 - seg(s.update, 1, 1.2) : 1);
    }
  }

  /** the current state as a flat drawing (for v2PageArt; call after update): the twine and its shadow, the LINE HOME tag on its loop, the pushpin. S maps page cm to canvas px */
  drawArt(c: CanvasRenderingContext2D, S: LineArtSpace) {
    if (!this.tube.visible) return;
    const pts = this.curve.points;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const path = (dx: number, dy: number) => {
      c.beginPath();
      pts.forEach((p, i) => (i ? c.lineTo(S.x(p.x) + dx, S.y(p.y) + dy) : c.moveTo(S.x(p.x) + dx, S.y(p.y) + dy)));
    };
    // a soft shadow, the twine, its twist
    c.strokeStyle = 'rgba(40,28,14,0.28)';
    c.lineWidth = S.s(R * 2.6);
    path(S.s(0.06), S.s(0.08));
    c.stroke();
    c.strokeStyle = '#A88A5C';
    c.lineWidth = S.s(R * 2);
    path(0, 0);
    c.stroke();
    c.strokeStyle = 'rgba(70,50,25,0.6)';
    c.lineWidth = S.s(R * 0.7);
    c.setLineDash([S.s(0.12), S.s(0.1)]);
    path(0, 0);
    c.stroke();
    c.setLineDash([]);
    // the tag on its loop
    if (this.tag.visible) {
      const tp = this.tag.position, lp = this.loop.position;
      const top = new THREE.Vector3().copy(lp).multiplyScalar(2).sub(tp);
      c.strokeStyle = '#E9E2D2';
      c.lineWidth = S.s(0.04);
      c.beginPath();
      c.moveTo(S.x(top.x), S.y(top.y));
      c.lineTo(S.x(tp.x), S.y(tp.y));
      c.stroke();
      const T = this.tagArt;
      c.save();
      c.translate(S.x(tp.x), S.y(tp.y));
      c.rotate(-this.tag.rotation.z);
      c.shadowColor = 'rgba(30,20,10,0.35)';
      c.shadowBlur = S.s(0.15);
      c.shadowOffsetX = S.s(0.06);
      c.shadowOffsetY = S.s(0.08);
      c.drawImage(T.cv, S.s(-(T.w - 0.3)), S.s(-T.h / 2), S.s(T.w), S.s(T.h));
      c.restore();
    }
    // the red pushpin, seen from above
    const pp = this.pin.position;
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    c.arc(S.x(pp.x) + S.s(0.25), S.y(pp.y) + S.s(0.3), S.s(0.42), 0, 6.283);
    c.fill();
    const g = c.createRadialGradient(S.x(pp.x) - S.s(0.12), S.y(pp.y) - S.s(0.12), S.s(0.03), S.x(pp.x), S.y(pp.y), S.s(0.42));
    g.addColorStop(0, '#FF8A8A');
    g.addColorStop(0.35, '#D41E26');
    g.addColorStop(1, '#7A0A0F');
    c.fillStyle = g;
    c.beginPath();
    c.arc(S.x(pp.x), S.y(pp.y), S.s(0.42), 0, 6.283);
    c.fill();
    c.restore();
  }
}

export interface LineArtSpace {
  x(x: number): number;
  y(y: number): number;
  s(cm: number): number;
}

/** the paper antenna on its brass split pin (child of the card's pivot, on the back face) */
export class PaperDish {
  readonly group = new THREE.Group();
  readonly feedLocal: THREE.Vector3;
  private dish: THREE.Mesh;
  constructor(envMap?: THREE.Texture) {
    const d = dishCanvas();
    const m = new THREE.MeshStandardMaterial({ map: mkTexture(d.cv), transparent: true, alphaTest: 0.5, roughness: 0.85, side: THREE.DoubleSide });
    if (envMap) {
      m.envMap = envMap;
      m.envMapIntensity = 0.04;
      m.userData.envBase = 0.04;
    }
    const g = new THREE.PlaneGeometry(d.w, d.h);
    // pivot at the brass pin
    g.translate(-d.pivot[0], 0, 0);
    this.dish = new THREE.Mesh(g, m);
    this.dish.renderOrder = 5;
    this.dish.position.z = 0.03;
    // its shadow on the card (the cut-out stands a hair proud of it)
    const sm = new THREE.MeshBasicMaterial({ map: m.map, color: 0x000000, transparent: true, opacity: 0.35, alphaTest: 0.5, depthWrite: false });
    const shadow = new THREE.Mesh(g, sm);
    shadow.position.set(0.07, -0.09, 0.004);
    shadow.renderOrder = 4;
    this.dish.add(shadow);
    shadow.position.z = -0.026;
    this.group.add(this.dish);
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9a24b, metalness: 1, roughness: 0.3 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), brass);
    head.rotation.x = Math.PI / 2;
    head.scale.set(1, 1, 0.45);
    head.position.z = 0.01;
    this.group.add(head);
    this.feedLocal = new THREE.Vector3(d.feed[0] - d.pivot[0], d.feed[1], 0.04);
  }
  /** turn the dish about its pin (rad) */
  turn(a: number) {
    this.dish.rotation.z = a;
  }
  /** the feed in the group's space at turn a */
  feedAt(a: number) {
    return this.feedLocal.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), a);
  }
}
