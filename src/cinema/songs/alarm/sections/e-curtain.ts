import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { CURTAIN, Cartouche, paintCurtainBase, adCanvas, type AdId, type CartoucheState } from './e-curtain-art.ts';
import { PasteBill, paintBan, paintSnipe, paintEnd, BAN, SNIPE, END } from './e-bill.ts';
import { mkTexture, mkCanvas, fbm2 } from './e-art.ts';

/**
 * THE PAINTED FIRE CURTAIN in 3D (builder E; the outro). The painting (e-curtain-art.ts) on a heavy, stiff cloth
 * (period safety curtains were asbestos cloth, painted): the base canvas, each ad panel and the central cartouche
 * as their own high-resolution planes laid a hair in front, a bump of the cracked paint and the cloth's weave, a
 * weighted bottom batten, and the pasted bills (e-bill.ts). The cloth hangs with a slow, shallow ripple and swings a
 * little as it lands.
 *
 *   const fc = await FireCurtain.create(cin)       // setup
 *   house.add(fc.group); fc.group.position.set(0, 0, CURTAIN_Z)   // origin: the centre of its BOTTOM edge at the
 *                                                  // stage floor when down; +y up, +z toward the audience
 *   fc.drop(t0, dur)                               // it drops from the flies over [t0, t0 + dur]
 *   fc.ban.paste(t, dur); fc.snipe.paste(t, dur); fc.end.paste(t, dur)
 *   fc.cart(state)                                 // the cartouche's live state (prepare(): it redraws a canvas)
 *   fc.update(t)
 *   fc.at(xm, ym, out?)                            // a world point on the painting, from metres measured from its
 *                                                  // top-left (as e-curtain-art's CURTAIN rects)
 *   fc.down(t) → 0..1                              // how far down it is (1 = landed)
 */

export const FC = {
  /** how far above its landed place the curtain hangs in the flies (m) */
  FLY: 9.6,
  /** the swing after it lands: amplitude (rad) and decay (1/s) */
  SWING: 0.012,
  SWING_DECAY: 2.2,
  /** the slow ripple of the cloth (m) */
  RIPPLE: 0.006,
};

type Rect = { x: number; y: number; w: number; h: number };
/** where the notice is pasted (curtain metres, from the cartouche's rect) and its tilt (rad) */
export const BAN_AT = { x: (c: Rect) => c.x + c.w * 0.255, y: (c: Rect) => c.y + c.h * 0.7, rot: 0.06 };
/** (sweep 8) the snipe, slapped up beside the notice with its left end just on the notice's margin: across the corner it
 *  covered MONTREAL, 1987 and SIGNED BY EVERY COUNTRY (and the ad's tagline); here every word on the notice still reads */
export const SNIPE_AT = { x: (c: Rect) => c.x + c.w * 0.56, y: (c: Rect) => c.y + c.h * 0.74, rot: 0.13 };

export class FireCurtain {
  readonly group = new THREE.Group();
  /** the hanging part (moves when it drops); children are laid out in curtain metres (top-left origin, y down → see at()) */
  readonly cloth = new THREE.Group();
  readonly ban: PasteBill;
  readonly snipe: PasteBill;
  readonly end: PasteBill;
  private readonly cartouche = new Cartouche();
  private readonly cartTex: THREE.CanvasTexture;
  private t0 = Infinity;
  private dur = 1.2;
  private readonly rippleMats: { uniforms: { uT: { value: number }; uA: { value: number } } }[] = [];

  private constructor(cin: Cinema) {
    const env = cin.envMap;
    const W = CURTAIN.W, H = CURTAIN.H;
    // the cloth's bump: the craquelure's relief is in the colour; this adds the weave and a few soft buckles
    const bump = weaveBump();
    const rip = (mat: THREE.MeshStandardMaterial) => {
      const U = { uT: { value: 0 }, uA: { value: FC.RIPPLE } };
      this.rippleMats.push({ uniforms: U });
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uT, uA;')
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            { vec4 wp0 = modelMatrix * vec4(position, 1.0);
              float r = sin(wp0.x * 0.9 + uT * 0.7) * sin(wp0.y * 0.55 - uT * 0.4) + 0.5 * sin(wp0.x * 2.1 - uT * 1.1);
              transformed.z += uA * r; }`,
          );
      };
      return mat;
    };
    const base = new THREE.Mesh(
      new THREE.PlaneGeometry(W, H, 64, 44),
      rip(new THREE.MeshStandardMaterial({ map: mkTexture(paintCurtainBase()), bumpMap: bump, bumpScale: 0.6, roughness: 0.78, metalness: 0, envMap: env, envMapIntensity: 0.1 })),
    );
    base.position.set(0, H / 2, 0);
    this.cloth.add(base);
    // the panels and the cartouche (each a hair in front of the base, in curtain metres)
    const panel = (cv: HTMLCanvasElement | THREE.Texture, r: { x: number; y: number; w: number; h: number }, z: number, transparent = false) => {
      const map = cv instanceof THREE.Texture ? cv : mkTexture(cv);
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(r.w, r.h, Math.max(4, Math.round(r.w * 5)), Math.max(4, Math.round(r.h * 5))),
        rip(new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.4, roughness: 0.74, metalness: 0, envMap: env, envMapIntensity: 0.1, transparent, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })),
      );
      m.position.set(r.x + r.w / 2 - W / 2, H - (r.y + r.h / 2), z);
      this.cloth.add(m);
      return m;
    };
    for (const id of Object.keys(CURTAIN.ads) as AdId[]) panel(adCanvas(id), CURTAIN.ads[id], 0.003);
    this.cartTex = mkTexture(this.cartouche.canvas);
    this.cartouche.draw({ hole: 0, wink: 0, puff: 0, breath: 0 });
    this.cartTex.needsUpdate = true;
    panel(this.cartTex, CURTAIN.cartouche, 0.004, true);
    // the weighted bottom batten (a brass-shod pipe in a pocket)
    const batten = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, W, 16), new THREE.MeshStandardMaterial({ color: '#2A1E16', roughness: 0.6, envMap: env, envMapIntensity: 0.2 }));
    batten.rotation.z = Math.PI / 2;
    batten.position.set(0, 0.06, -0.02);
    this.cloth.add(batten);
    // the bills
    this.ban = new PasteBill(cin, paintBan(), BAN.w, BAN.h);
    this.snipe = new PasteBill(cin, paintSnipe(), SNIPE.w, SNIPE.h);
    this.end = new PasteBill(cin, paintEnd(), END.w, END.h);
    // the notice across the icebox (left of the cartouche), tilted a little; the snipe across its lower-right corner
    const ct = CURTAIN.cartouche;
    // (low across the icebox's body, so its face still peeps over the notice and can wink)
    this.place(this.ban.mesh, BAN_AT.x(ct), BAN_AT.y(ct), 0.012, BAN_AT.rot);
    this.place(this.snipe.mesh, SNIPE_AT.x(ct), SNIPE_AT.y(ct), 0.016, SNIPE_AT.rot);
    // the end card over the curtain's centre (a little low of the cartouche's centre: the eye's centre in a wide)
    this.place(this.end.mesh, END.cx, END.cy, 0.02, 0);
    this.group.add(this.cloth);
  }

  static async create(cin: Cinema) {
    return new FireCurtain(cin);
  }

  /** put a mesh on the painting at (xm, ym) metres from its top-left, z in front, rotated by `rot` (rad) */
  private place(m: THREE.Object3D, xm: number, ym: number, z: number, rot: number) {
    m.position.set(xm - CURTAIN.W / 2, CURTAIN.H - ym, z);
    m.rotation.z = rot;
    this.cloth.add(m);
  }

  drop(t0: number, dur = 1.2) {
    this.t0 = t0;
    this.dur = dur;
    return this;
  }

  /** 0 = up in the flies .. 1 = landed */
  down(t: number) {
    const u = (t - this.t0) / this.dur;
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    // falls under gravity (accelerating), checked by its counterweight near the end
    return u < 0.82 ? Math.pow(u / 0.82, 1.8) * 0.97 : 0.97 + 0.03 * Math.sin(((u - 0.82) / 0.18) * Math.PI * 0.5);
  }

  cart(s: CartoucheState) {
    if (this.cartouche.draw(s)) this.cartTex.needsUpdate = true;
  }

  update(t: number) {
    const d = this.down(t);
    // the landing: the hem swings a hair toward the house and back. (mv7) It hangs from its fly lines, so it swings
    // about its TOP edge: r3 pivoted it on the hem, and the top went 0.1 m toward the house, through the valance
    const since = t - (this.t0 + this.dur);
    const sw = since > 0 ? FC.SWING * Math.exp(-since * FC.SWING_DECAY) * Math.sin(since * 5.5) : 0;
    this.cloth.rotation.x = -sw;
    this.cloth.position.set(0, (1 - d) * FC.FLY + CURTAIN.H * (1 - Math.cos(sw)), CURTAIN.H * Math.sin(sw));
    this.group.visible = d > 0;
    for (const m of this.rippleMats) m.uniforms.uT.value = t;
    this.ban.update(t);
    this.snipe.update(t);
    this.end.update(t);
  }

  /** a world point on the painting, (xm, ym) metres from its top-left (as CURTAIN's rects), z in front */
  at(xm: number, ym: number, out = new THREE.Vector3(), z = 0) {
    out.set(xm - CURTAIN.W / 2, CURTAIN.H - ym, z);
    return this.cloth.localToWorld(out);
  }
}

/** the cloth's weave and a few soft buckles, as a bump map */
function weaveBump() {
  const S = 512;
  const [cv, c] = mkCanvas(S, S);
  const img = c.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const weave = (Math.sin(x * 1.3) * 0.5 + 0.5) * (Math.sin(y * 1.3 + (Math.floor(x / 2.4) % 2) * 1.5) * 0.5 + 0.5);
      const buckle = fbm2(x / 90, y / 90, 3);
      const v = 0.55 * weave + 0.45 * buckle;
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(v * 255);
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  const t = mkTexture(cv, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(10, 7);
  return t;
}
