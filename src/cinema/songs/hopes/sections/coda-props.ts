import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { canvas, texture } from '../../../heroes/hc-art.ts';
import { officeMat } from '../../../heroes/hc-office.ts';
import { clamp01, smooth } from '../../../kit/anim.ts';
import { locketLid, locketPortrait, paperHand, pencilNote } from './coda-art.ts';

/**
 * CODA PROPS (builder E): the small things of the coda.
 *
 *  - PaperHand: the young man's hand cut from black card (coda-art paperHand),
 *    an alpha-tested plane. `grip` holds a card's foot; `pinch` holds a chain.
 *    hand.group's origin is the point it holds; its plane faces +z.
 *  - Locket: a brass oval locket on a chain. Its origin is the top of the
 *    chain (the pinch); it hangs along -y, swings, turns, and its lid opens on
 *    two profiles in silhouette, 'yours' engraved inside the lid (CODA.locket).
 *    set({ open 0..1, swing (rad), turn (rad) })
 *  - Pencil: a cedar pencil (origin at the graphite tip, the body running up
 *    along +y, tilted by the caller).
 *  - PencilNote: the "(so far)" in graphite as a decal on paper (faceAnchor
 *    frame), written on left to right: set({ write 0..1 }); tipAt(write) is
 *    where the pencil's point is (decal-local).
 */

export class PaperHand {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  constructor(cin: Cinema, kind: 'grip' | 'pinch', height: number) {
    const cv = paperHand(kind);
    const w = (height * cv.width) / cv.height;
    const geo = new THREE.PlaneGeometry(w, height);
    // move the held point to the origin
    const hy = kind === 'grip' ? 0.18 : 0.86;
    geo.translate(0, -height * (0.5 - hy), 0);
    const mat = officeMat(cin, { map: texture(cv), alphaTest: 0.5, roughness: 0.75, env: 0.06, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.group.add(this.mesh);
  }
}

/** an engraved guilloche for the locket's face: brass with fine wavy rings */
function locketFace(W = 512, H = 640): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  const g = c.createRadialGradient(W * 0.42, H * 0.38, 10, W / 2, H / 2, W * 0.75);
  g.addColorStop(0, '#F3D99A');
  g.addColorStop(1, '#A47A36');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(70,44,12,0.55)';
  c.lineWidth = 1.6;
  for (let k = 1; k < 26; k++) {
    c.beginPath();
    for (let a = 0; a <= 360; a += 2) {
      const th = (a * Math.PI) / 180;
      const r = k / 26 + 0.012 * Math.sin(th * 12 + k * 0.7);
      const x = W / 2 + Math.cos(th) * r * W * 0.47;
      const y = H / 2 + Math.sin(th) * r * H * 0.47;
      if (a === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  return cv;
}

export class Locket {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private lidPivot = new THREE.Group();
  private chainLen: number;
  readonly rx = 0.017;
  readonly ry = 0.022;

  constructor(cin: Cinema, chainLen = 0.075) {
    this.chainLen = chainLen;
    const brass = officeMat(cin, { color: 0xd8b25a, metalness: 1, roughness: 0.28, env: 0.6 });
    const faceMat = officeMat(cin, { map: texture(locketFace()), metalness: 0.9, roughness: 0.35, env: 0.55 });
    const { rx, ry } = this;
    const depth = 0.0045;
    // the chain: alternating small links from the pinch down to the bail
    const linkGeo = new THREE.TorusGeometry(0.0024, 0.0006, 6, 12);
    linkGeo.scale(1, 1.5, 1);
    const n = Math.round(chainLen / 0.0055);
    for (let i = 0; i < n; i++) {
      const l = new THREE.Mesh(linkGeo, brass);
      l.position.y = -i * (chainLen / n) - 0.002;
      l.rotation.y = i % 2 ? Math.PI / 2 : 0;
      l.castShadow = true;
      this.group.add(l);
    }
    this.body.position.y = -chainLen;
    this.group.add(this.body);
    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.003, 0.0011, 8, 16), brass);
    bail.position.y = -0.002;
    this.body.add(bail);
    // the back half: a shallow brass dome facing back, the portrait inside it facing front
    const dome = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
    dome.rotateX(Math.PI / 2);
    const backHalf = new THREE.Mesh(dome, brass);
    backHalf.scale.set(rx, ry, depth);
    backHalf.rotation.y = Math.PI;
    backHalf.position.y = -ry - 0.004;
    backHalf.castShadow = true;
    this.body.add(backHalf);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 64), brass);
    rim.scale.set(rx, ry, rx);
    rim.position.y = backHalf.position.y;
    this.body.add(rim);
    const disk = new THREE.CircleGeometry(1, 64);
    const portrait = new THREE.Mesh(disk, officeMat(cin, { map: texture(locketPortrait()), roughness: 0.7, env: 0.04 }));
    portrait.scale.set(rx * 0.9, ry * 0.9, 1);
    portrait.position.set(0, backHalf.position.y, 0.0006);
    this.body.add(portrait);
    // the lid: hinged on the left edge, a dome facing front (engraved), 'yours' inside
    this.lidPivot.position.set(-rx, backHalf.position.y, 0.0008);
    this.body.add(this.lidPivot);
    const lid = new THREE.Mesh(dome, faceMat);
    lid.scale.set(rx, ry, depth);
    lid.position.x = rx;
    lid.castShadow = true;
    this.lidPivot.add(lid);
    const inner = new THREE.Mesh(disk, officeMat(cin, { map: texture(locketLid()), metalness: 0.85, roughness: 0.4, env: 0.5 }));
    inner.scale.set(rx * 0.92, ry * 0.92, 1);
    inner.rotation.y = Math.PI;
    inner.position.set(rx, 0, -0.0002);
    this.lidPivot.add(inner);
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.008, 10), brass);
    hinge.position.set(-rx, backHalf.position.y, 0.0005);
    this.body.add(hinge);
  }

  /** centre of the locket's face (local), for framing */
  get faceY() {
    return -this.chainLen - this.ry - 0.004;
  }

  set(o: { open?: number; swing?: number; turn?: number }) {
    // the whole thing swings about the pinch, and turns about the chain
    this.group.rotation.set(0, o.turn ?? 0, o.swing ?? 0, 'ZYX');
    this.lidPivot.rotation.y = -2.1 * smooth(clamp01(o.open ?? 0));
  }
}

export class Pencil {
  readonly group = new THREE.Group();
  constructor(cin: Cinema, len = 0.15) {
    const r = 0.0036;
    const paint = officeMat(cin, { color: 0x1d3a2a, roughness: 0.35, env: 0.25 });
    const cedar = officeMat(cin, { color: 0xc9925a, roughness: 0.8, env: 0.05 });
    const lead = officeMat(cin, { color: 0x2a2a2e, metalness: 0.6, roughness: 0.3, env: 0.3 });
    const brass = officeMat(cin, { color: 0xc9a45c, metalness: 1, roughness: 0.3, env: 0.5 });
    const coneL = 0.018;
    const tipL = 0.004;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len - coneL, 6), paint);
    body.position.y = coneL + (len - coneL) / 2;
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.25, coneL - tipL, 6), cedar);
    cone.position.y = tipL + (coneL - tipL) / 2;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 0.25, tipL, 10), lead);
    tip.rotation.x = Math.PI;
    tip.position.y = tipL / 2;
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.05, r * 1.05, 0.008, 16), brass);
    ferrule.position.y = len + 0.004;
    for (const m of [body, cone, tip, ferrule]) {
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
    }
  }
}

export class PencilNote {
  readonly mesh: THREE.Mesh;
  readonly w: number;
  readonly h: number;
  private u = { uWrite: { value: 0 } };
  constructor(cin: Cinema, w: number) {
    const cv = pencilNote();
    this.w = w;
    this.h = (w * cv.height) / cv.width;
    // (sweep 8: darker, less sheen: the note is the joke, and it read as a pale ghost)
    const mat = officeMat(cin, { color: 0x121216, alphaMap: texture(cv, false), transparent: true, roughness: 0.7, metalness: 0, env: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uWrite;')
        .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n#ifdef USE_ALPHAMAP\n diffuseColor.a *= 1.0 - smoothstep(uWrite - 0.015, uWrite + 0.015, vAlphaMapUv.x);\n#endif');
    };
    mat.customProgramCacheKey = () => 'hc-pencil-note';
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.w, this.h), mat);
    this.mesh.receiveShadow = true;
  }
  /** write: 0..1 of the note written (the wipe runs left to right, over the text's 5–80% of the width) */
  set(o: { write: number }) {
    this.u.uWrite.value = 0.04 + 0.78 * clamp01(o.write);
    this.mesh.visible = o.write > 0.001;
  }
  /** where the pencil's point is (mesh-local) at `write` */
  tipAt(write: number, t: number, out = new THREE.Vector3()) {
    const x = (0.04 + 0.78 * clamp01(write) - 0.5) * this.w;
    // the point bobs up and down the letters as it goes
    const y = (Math.sin(t * 38) * 0.18 + Math.sin(t * 61) * 0.08 - 0.05) * this.h;
    return out.set(x, y, 0.0005);
  }
}
