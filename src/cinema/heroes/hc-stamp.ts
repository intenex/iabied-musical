import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { tryModel } from '../kit/models.ts';
import { clamp01, seg, smooth } from '../kit/anim.ts';
import { HC } from '../songs/hopes/palette.ts';
import { artReady, canvas, texture, font, measure, noiseAt, hash2, blurAlpha } from './hc-art.ts';
import { officeMat, restyle } from './hc-office.ts';

/**
 * THE DEBUNKER'S VERDICT (No. 07 "Hopes and Copes"): the brass stamp that
 * comes down from out of frame with a bang, and the red-ink impression it
 * leaves. Owner: builder A. Used by every section. Stable API; it only grows.
 *
 * ── Units and frames ──────────────────────────────────────────────────────
 *   Metres, the office frame (y = 0 is the desk top). The stamp's group
 *   origin is the CENTRE OF ITS DIE FACE (the contact point); its long axis
 *   is local z. Real size: the die is STAMP.dieL × STAMP.dieW (9 × 3.8 cm);
 *   scale it up for a giant stamp (set({ scale: 8 }) covers the desk).
 *
 * ── Setup ────────────────────────────────────────────────────────────────
 *   const stamp = await HcStamp.create(cin)          // loads the `stamp` model (a crude brass
 *   ctx.group.add(stamp.group)                       //  stand-in if the file is missing)
 *
 * ── Every sub-frame ──────────────────────────────────────────────────────
 *   const s = slam(t, tSlam, o?)          the drop: pure function of time; key tSlam to the
 *                                          verdict word's t0 (it lands ON the word)
 *     o = { hover (m above the paper before the drop, default 0.5: out of frame),
 *           drop (s, 0.07), hold (s on the paper, 0.3), lift (s, 0.4), liftTo (m, 0.5) }
 *     returns { height (m above the contact point), squash (0..1), tilt (rad), show (0..1),
 *               impact (an impulse 0..1 on landing: feed it to camera shake),
 *               flex (paper flex 0..1: card.set({ flex })), jolt (desk jolt: office.set({ jolt })),
 *               after (s since the slam, negative before) }
 *   stamp.set({ pos (contact point, world), yaw, height, squash, tilt, show, scale, ink (0..1 wet ink on the die) })
 *     — spread slam()'s result straight in: stamp.set({ pos, yaw, ...s })
 *   pump(t, t0, t1, rate) → slam-like result   the patter's blur: the stamp pumping up and down
 *                                          `rate` times a second between t0 and t1
 *
 * ── InkPrint: the impression ─────────────────────────────────────────────
 *   const print = new InkPrint(cin, words, o?)
 *     words  the verdict (string, or lines: ['SEE:', 'HORSES']); caller's copy.ts words
 *     o = { w (m, default STAMP.dieL), h (m, default STAMP.dieW), border (default true),
 *           seed, color (default HC.stamp) }
 *   print.mesh                            lay it on paper: card.faceAnchor.add(print.mesh) (faceAnchor's
 *                                         frame: x right, y up the card, z out of the face)
 *                                         or on the desk (it faces local +z: rotate it flat)
 *   print.set({ amount, spread, show })   amount 0..1 ink laid down; spread 0..1 the soak (soft bleed
 *                                         growing over ~0.3 s, the ink darkening as it dries)
 *   inkMotion(t, tSlam) → { amount, spread }   for a print made by a slam at tSlam
 */

export const STAMP = { dieL: 0.09, dieW: 0.038 };
/** the verdict's ink: a deep vermilion (a little deeper than HC.stamp, so it holds its colour under the lamp) */
const INK_RED = 0xb01e14;

export interface SlamOpts {
  hover?: number;
  drop?: number;
  hold?: number;
  lift?: number;
  liftTo?: number;
}
export interface SlamState {
  height: number;
  squash: number;
  tilt: number;
  show: number;
  impact: number;
  flex: number;
  jolt: number;
  after: number;
}

export function slam(t: number, tSlam: number, o: SlamOpts = {}): SlamState {
  const hover = o.hover ?? 0.5;
  const drop = o.drop ?? 0.07;
  const hold = o.hold ?? 0.3;
  const lift = o.lift ?? 0.4;
  const liftTo = o.liftTo ?? hover;
  const a = t - tSlam;
  let height: number;
  let tilt = 0;
  let show = 1;
  if (a < -drop - 0.12) {
    height = hover;
    show = 0;
  } else if (a < -drop) {
    // anticipation: it eases into frame from above, a hair of wind-up
    const u = seg(a, -drop - 0.12, -drop);
    height = hover * (1.0 + 0.04 * Math.sin(u * Math.PI));
    tilt = -0.08 * u;
  } else if (a < 0) {
    const u = seg(a, -drop, 0);
    height = hover * (1 - u * u);
    tilt = -0.08 * (1 - u);
  } else if (a < hold) {
    height = 0;
  } else {
    const u = seg(a, hold, hold + lift);
    height = liftTo * Math.pow(u, 1.7);
    show = u < 1 ? 1 : 0;
  }
  const squash = a >= 0 && a < 0.12 ? Math.sin(Math.PI * (a / 0.12)) : 0;
  const impact = a >= 0 ? Math.exp(-a / 0.1) : 0;
  const flex = a >= 0 ? Math.exp(-a / 0.09) * Math.cos(a * 70) : 0;
  return { height, squash, tilt, show, impact, flex, jolt: a >= 0 ? Math.exp(-a / 0.07) * Math.abs(Math.cos(a * 50)) : 0, after: a };
}

/** the patter's blur: the stamp pumping `rate` times a second between t0 and t1 */
export function pump(t: number, t0: number, t1: number, rate: number, o: SlamOpts = {}): SlamState {
  if (t < t0 - 0.2 || t > t1 + 0.6) return slam(t, t1 + 10, o);
  const k = Math.floor((Math.min(t, t1) - t0) * rate);
  const tk = t0 + Math.max(0, k) / rate;
  const s = slam(t, tk, { hover: o.hover ?? 0.25, drop: Math.min(0.05, 0.4 / rate), hold: Math.min(0.06, 0.3 / rate), lift: Math.min(0.25, 0.5 / rate), liftTo: o.hover ?? 0.25 });
  return { ...s, show: 1 };
}

export interface StampPose {
  pos?: THREE.Vector3Like;
  yaw?: number;
  height?: number;
  squash?: number;
  tilt?: number;
  show?: number;
  scale?: number;
  ink?: number;
}

export class HcStamp {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private plunger: THREE.Object3D | null = null;
  private plungerY = 0;
  private constructor(readonly cin: Cinema) {}
  static async create(cin: Cinema): Promise<HcStamp> {
    const s = new HcStamp(cin);
    await artReady();
    await s.build();
    return s;
  }
  private async build() {
    const cin = this.cin;
    const m = await tryModel('stamp');
    if (m) {
      const inst = m.instance();
      const root = inst.root;
      root.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(root, true);
      // the die's long side is z; scale so the die is STAMP.dieL long
      const s = STAMP.dieL / (b.max.z - b.min.z);
      root.scale.multiplyScalar(s);
      const c = b.getCenter(new THREE.Vector3());
      root.position.set(-c.x * s, -b.min.y * s, -c.z * s);
      restyle(root, cin, { env: 0.5 });
      // the plunger (second mesh) moves on impact; the frame stays
      const meshes: THREE.Mesh[] = [];
      root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
      });
      if (meshes.length > 1) {
        this.plunger = meshes[1];
        this.plungerY = meshes[1].position.y;
      }
      this.body.add(root);
    } else {
      // stand-in: a brass block on a turned handle
      const brass = officeMat(cin, { color: HC.brass, metalness: 1, roughness: 0.3, env: 0.6 });
      const blk = new THREE.Mesh(new THREE.BoxGeometry(STAMP.dieW, 0.03, STAMP.dieL), brass);
      blk.position.y = 0.02;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.08, 24), officeMat(cin, { color: 0x140a06, roughness: 0.35 }));
      handle.position.y = 0.075;
      this.body.add(blk, handle);
    }
    this.group.add(this.body);
  }
  set(p: StampPose) {
    const show = p.show ?? 1;
    this.group.visible = show > 0.001;
    if (!this.group.visible) return;
    const pos = p.pos ?? { x: 0, y: 0, z: 0 };
    const sc = p.scale ?? 1;
    this.group.position.set(pos.x, pos.y + (p.height ?? 0) * Math.max(1, sc * 0.6), pos.z);
    this.group.rotation.set(p.tilt ?? 0, p.yaw ?? 0, 0, 'YXZ');
    const sq = clamp01(p.squash ?? 0);
    this.group.scale.set(sc * (1 + sq * 0.05), sc * (1 - sq * 0.08), sc * (1 + sq * 0.05));
    if (this.plunger) this.plunger.position.y = this.plungerY - sq * 0.02;
  }
}

// ---------------------------------------------------------------- the impression
export class InkPrint {
  readonly mesh: THREE.Mesh;
  private u: { uAmt: { value: number }; uSpread: { value: number } };
  /** the impression's textures, colours and size, for laying it onto other things (LetterPile.inkDecal) */
  readonly ink: { crisp: THREE.Texture; soft: THREE.Texture; color: THREE.Color; deep: THREE.Color; size: [number, number] };
  constructor(readonly cin: Cinema, words: string | string[], o: { w?: number; h?: number; border?: boolean; seed?: number; color?: THREE.ColorRepresentation } = {}) {
    const W = o.w ?? STAMP.dieL;
    const H = o.h ?? STAMP.dieW;
    const seed = o.seed ?? 7;
    const lines = Array.isArray(words) ? words : [words];
    const tw = 1024;
    const th = Math.round((tw * H) / W);
    const [cv, c] = canvas(tw, th);
    c.fillStyle = '#fff';
    const border = o.border ?? true;
    const pad = border ? th * 0.16 : th * 0.06;
    if (border) {
      c.strokeStyle = '#fff';
      c.lineWidth = th * 0.055;
      const r = th * 0.08;
      const x0 = th * 0.05;
      const y0 = th * 0.05;
      const x1 = tw - th * 0.05;
      const y1 = th - th * 0.05;
      c.beginPath();
      c.roundRect(x0, y0, x1 - x0, y1 - y0, r);
      c.stroke();
      c.lineWidth = th * 0.018;
      c.beginPath();
      c.roundRect(x0 + th * 0.07, y0 + th * 0.07, x1 - x0 - th * 0.14, y1 - y0 - th * 0.14, r * 0.6);
      c.stroke();
    }
    // fit the words: one size for all lines, as big as the die allows
    const availH = th - pad * 2;
    const availW = tw - pad * 2 - th * 0.06;
    let size = (availH / lines.length) * 0.98;
    const fw = (sz: number) => Math.max(...lines.map((l) => measure(c, l, font('display', 900, sz), sz * 0.04)));
    while (fw(size) > availW && size > 8) size *= 0.95;
    c.font = font('display', 900, size);
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${size * 0.04}px`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const lh = size * 0.98;
    lines.forEach((l, i) => c.fillText(l, tw / 2, th / 2 + (i - (lines.length - 1) / 2) * lh + size * 0.04));
    // the rubber's texture: uneven pressure (one end lighter), voids, speckle
    const img = c.getImageData(0, 0, tw, th);
    const d = img.data;
    for (let y = 0; y < th; y++)
      for (let x = 0; x < tw; x++) {
        const i = (y * tw + x) * 4;
        if (d[i + 3] === 0) continue;
        const press = 0.85 + 0.15 * (x / tw) + (noiseAt(x, y, 60, seed) - 0.5) * 0.25;
        const grain = noiseAt(x, y, 3, seed + 3);
        let k = press * (0.78 + 0.32 * grain);
        if (noiseAt(x, y, 18, seed + 7) > 0.86) k *= 0.55;
        if (hash2(x, y, seed) > 0.992) k *= 0.3;
        const v = Math.round(255 * Math.min(1, Math.max(0, k)) * (d[i + 3] / 255));
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
    c.putImageData(img, 0, 0);
    const crisp = texture(cv, false);
    const soft = texture(blurAlpha(cv, 7), false);
    const mat = officeMat(cin, { color: new THREE.Color(o.color ?? INK_RED), roughness: 0.55, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, env: 0.06 });
    const u = { uAmt: { value: 0 }, uSpread: { value: 0 }, uCrisp: { value: crisp }, uSoft: { value: soft }, uDeep: { value: new THREE.Color(HC.stampDeep) } };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vInkUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvInkUv = uv;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vInkUv; uniform float uAmt, uSpread; uniform sampler2D uCrisp, uSoft; uniform vec3 uDeep;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          {
            float cr = texture2D(uCrisp, vInkUv).r;
            float so = texture2D(uSoft, vInkUv).r;
            // the soak: a soft bleed creeping out round the letters as the ink wicks into the fibres
            float bleed = smoothstep(0.05, 0.6, so) * uSpread * 0.45;
            float a = max(cr * uAmt, bleed * uAmt);
            // wet ink is brighter; as it soaks it darkens toward the deep red
            diffuseColor.rgb = mix(diffuseColor.rgb, uDeep, 0.1 + 0.3 * uSpread);
            diffuseColor.a *= clamp(a * 1.15, 0.0, 1.0);
          }`,
        );
    };
    this.u = u;
    this.ink = { crisp, soft, color: new THREE.Color(o.color ?? INK_RED), deep: new THREE.Color(HC.stampDeep), size: [W, H] };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 2;
  }
  set(p: { amount?: number; spread?: number; show?: number }) {
    const show = p.show ?? 1;
    this.mesh.visible = show > 0.001 && (p.amount ?? 0) > 0.001;
    this.u.uAmt.value = clamp01(p.amount ?? 0) * show;
    this.u.uSpread.value = clamp01(p.spread ?? 0);
  }
}

/** the impression after a slam at tSlam: ink laid on contact, the soak over ~0.3 s */
export function inkMotion(t: number, tSlam: number): { amount: number; spread: number } {
  if (t < tSlam) return { amount: 0, spread: 0 };
  const a = t - tSlam;
  return { amount: Math.min(1, 0.75 + a * 5), spread: smooth(a / 0.35) };
}
