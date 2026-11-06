import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../../../cinema.ts';
import { clamp01, smooth, hash, noise1, easeOutBack } from '../../../kit/anim.ts';
import { canvas, texture, inkText, font, paperTone } from '../../../heroes/hc-art.ts';
import { officeMat } from '../../../heroes/hc-office.ts';
import { HC } from '../palette.ts';
import { V2 } from '../copy.ts';

/**
 * THE PRICE OF A PERSON (v2 E and F, builder B), stage props at miniature
 * scale (metres, theatre-stage local):
 *  - EdisonBulb: a big carbon-filament bulb on a brass socket, etched 100 W;
 *    its filament glows HDR and it throws a warm point light (glow 0..1).
 *  - Dial: a brass panel meter, ONE HUMAN · 100 W, its needle sprung on a
 *    cue and quivering at 100 (pure function of `reading`).
 *  - Balance: brass scales; the left pan holds a person, the right pan fills
 *    with small blue-lit goods the machine makes from the same 100 W; the beam
 *    tips as they pile up (tilt from the caller).
 */

const brass = (cin: Cinema, rough = 0.28) => officeMat(cin, { color: new THREE.Color(HC.brass), metalness: 1, roughness: rough, env: 0.55 });

/** how much of the light the dial's card gives back: little, on this bright stage (see hc-art's PAPER_LIGHT) */
const DIAL_FACE = 0.3;
/** F: how far under the beam's end the pan's tag hangs (m; sweep 8: it hung in front of the woman on the pan, leaving a black stump) */
const TAG_DROP = 0.021;
/** the dial's glass: thin, or its sheen is a milky veil over the words (it was 0.08, 0.8) */
const DIAL_GLASS = { opacity: 0.01, env: 0.06 };

export class EdisonBulb {
  readonly group = new THREE.Group();
  private fil: THREE.MeshStandardMaterial;
  private light: THREE.PointLight;
  private glassM: THREE.MeshPhysicalMaterial;
  readonly height: number;

  /** h = total height (m), socket to tip */
  constructor(cin: Cinema, h = 0.1) {
    this.height = h;
    const s = h / 0.11;
    // the glass: a pear-shaped envelope with a pointed tip (the exhaust nipple)
    const prof: THREE.Vector2[] = [];
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const v = i / N; // 0 neck .. 1 tip
      const y = 0.022 + v * 0.082;
      const r = v < 0.25 ? 0.012 + (v / 0.25) * 0.012 : 0.024 + Math.sin(((v - 0.25) / 0.75) * Math.PI * 0.82) * 0.013 - Math.pow(Math.max(0, v - 0.8) / 0.2, 2) * 0.026;
      prof.push(new THREE.Vector2(Math.max(0.0008, r), y));
    }
    prof.push(new THREE.Vector2(0.0008, 0.107), new THREE.Vector2(0.0, 0.109));
    this.glassM = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#fff4e0'),
      transparent: true,
      opacity: 0.07,
      roughness: 0.03,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      envMap: cin.envMap,
      envMapIntensity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), this.glassM);
    glass.renderOrder = 3;
    // the screw base: a threaded brass shell, a black glass insulator, the contact
    const thread: THREE.Vector2[] = [];
    for (let i = 0; i <= 30; i++) {
      const y = 0.004 + (i / 30) * 0.018;
      thread.push(new THREE.Vector2(0.0105 + 0.0009 * Math.sin((i / 30) * Math.PI * 10), y));
    }
    thread.unshift(new THREE.Vector2(0.006, 0.0035));
    thread.push(new THREE.Vector2(0.0125, 0.0225));
    const base = new THREE.Mesh(new THREE.LatheGeometry(thread, 40), brass(cin, 0.32));
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.007, 0.003, 24), officeMat(cin, { color: new THREE.Color('#0b0b0b'), roughness: 0.2, env: 0.4 }));
    ins.position.y = 0.0025;
    // the stem and the looped carbon filament (a hairpin with an extra loop, like the old lamps)
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.004, 0.03, 16), new THREE.MeshPhysicalMaterial({ color: '#e8f0ff', transparent: true, opacity: 0.35, roughness: 0.1, envMap: cin.envMap }));
    stem.position.y = 0.036;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 120; i++) {
      const u = i / 120;
      const a = u * Math.PI * 2;
      // a tall loop with a twist at its crown
      const x = Math.sin(a) * 0.0095 * (1 - 0.25 * Math.cos(a * 3));
      const y = 0.05 + (1 - Math.cos(a)) * 0.018 + 0.004 * Math.sin(a * 3);
      const z = 0.003 * Math.sin(a * 2);
      pts.push(new THREE.Vector3(x, y, z));
    }
    this.fil = new THREE.MeshStandardMaterial({ color: '#2a1408', emissive: new THREE.Color('#ffae55'), emissiveIntensity: 0, roughness: 0.6 });
    const fil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false), 160, 0.00045, 6, false), this.fil);
    // the etched rating on the glass, as a tiny decal
    const [lcv, lc] = canvas(256, 128);
    lc.clearRect(0, 0, 256, 128);
    lc.font = font('serif', 600, 64);
    lc.fillStyle = 'rgba(255,255,255,0.85)';
    lc.textAlign = 'center';
    lc.fillText(V2.bulb, 128, 84);
    const etch = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.008), new THREE.MeshBasicMaterial({ map: texture(lcv), transparent: true, depthWrite: false, opacity: 0.6 }));
    etch.position.set(0, 0.03, 0.0225);
    etch.renderOrder = 4;
    // a turned walnut socket stand
    const stand = new THREE.Mesh(
      new THREE.LatheGeometry([0, 0.022, 0.024, 0.02, 0.014, 0.013, 0.013, 0].map((r, i) => new THREE.Vector2(r, [0, 0, 0.004, 0.008, 0.012, 0.02, 0.026, 0.026][i])), 32),
      officeMat(cin, { color: new THREE.Color('#3a1c0e'), roughness: 0.35, env: 0.2 }),
    );
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0135, 0.012, 28), brass(cin, 0.35));
    socket.position.y = 0.032;
    const bulb = new THREE.Group();
    bulb.add(glass, base, ins, stem, fil, etch);
    bulb.position.y = 0.026;
    this.group.add(stand, socket, bulb);
    this.group.scale.setScalar(s);
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m !== glass) m.castShadow = m.receiveShadow = true;
    });
    this.light = new THREE.PointLight('#ffb466', 0, 1.2, 2);
    this.light.position.set(0, 0.026 + 0.062, 0);
    // no shadow from the bulb's light (a point shadow is six extra scene renders per sub-frame); the stage key casts
    this.group.add(this.light);
  }

  update(t: number, glow: number) {
    const g = clamp01(glow);
    const hum = 1 + 0.03 * noise1(t * 40, 2);
    this.fil.emissiveIntensity = g * 30 * hum;
    this.light.intensity = g * 0.05 * hum;
    this.light.visible = g > 0.001;
    this.glassM.emissive = new THREE.Color('#ffcf90');
    this.glassM.emissiveIntensity = g * 0.04;
  }
}

/** the brass panel meter */
export class Dial {
  readonly group = new THREE.Group();
  private needle: THREE.Group;
  /** r = dial radius (m) */
  constructor(cin: Cinema, r = 0.04) {
    const D = V2.dial;
    const [cv, c] = canvas(1024, 1024);
    c.fillStyle = '#d8cbab';
    c.fillRect(0, 0, 1024, 1024);
    const cx = 512, cy = 600;
    // the scale arc 0..200 W (-130°..+130° about straight up)
    const A0 = -Math.PI * 0.6, A1 = Math.PI * 0.6;
    c.strokeStyle = HC.ink;
    c.lineWidth = 6;
    c.beginPath();
    c.arc(cx, cy, 380, -Math.PI / 2 + A0, -Math.PI / 2 + A1);
    c.stroke();
    for (let i = 0; i <= 40; i++) {
      const a = -Math.PI / 2 + A0 + ((A1 - A0) * i) / 40;
      const big = i % 10 === 0, mid = i % 5 === 0;
      const r0 = 380, r1 = big ? 320 : mid ? 340 : 356;
      c.lineWidth = big ? 8 : 4;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      c.stroke();
      if (big) {
        c.font = font('serif', 600, 62);
        c.fillStyle = HC.ink;
        c.textAlign = 'center';
        c.fillText(D.scale[i / 10], cx + Math.cos(a) * 262, cy + Math.sin(a) * 262 + 22);
      }
    }
    // a red band at 100 W
    const a100 = -Math.PI / 2 + (A0 + A1) / 2;
    c.strokeStyle = HC.stamp;
    c.lineWidth = 22;
    c.beginPath();
    c.arc(cx, cy, 392, a100 - 0.06, a100 + 0.06);
    c.stroke();
    inkText(c, D.label, cx, 236 + 0, { font: font('display', 900, 96), align: 'center', track: 8, seed: 51, uneven: 0 });
    inkText(c, D.value, cx, 820, { font: font('display', 900, 128), align: 'center', track: 4, seed: 52, color: HC.stampDeep, uneven: 0 });
    c.font = font('mono', 500, 34);
    c.fillStyle = '#5a4a30';
    c.textAlign = 'center';
    c.fillText(D.unit, cx, 878);
    // (sweep 8: `DIAL_FACE` dims the card under the stage's key: in full it burned out to white and took 100 W with it)
    const face = new THREE.Mesh(new THREE.CircleGeometry(r, 64), officeMat(cin, { map: texture(cv), color: new THREE.Color(DIAL_FACE, DIAL_FACE, DIAL_FACE), roughness: 1, env: 0 }));
    face.receiveShadow = true;
    // the case: a deep brass drum with a bezel and glass
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.06, r * 1.1, r * 0.5, 64, 1, true), brass(cin));
    drum.rotation.x = Math.PI / 2;
    drum.position.z = -r * 0.25;
    const back = new THREE.Mesh(new THREE.CircleGeometry(r * 1.1, 48), brass(cin, 0.5));
    back.position.z = -r * 0.5;
    back.rotation.y = Math.PI;
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(r * 1.06, r * 0.07, 16, 72), brass(cin, 0.22));
    bezel.position.z = r * 0.02;
    const glass = new THREE.Mesh(
      new THREE.CircleGeometry(r * 1.02, 64),
      new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: DIAL_GLASS.opacity, roughness: 0.03, clearcoat: 1, envMap: cin.envMap, envMapIntensity: DIAL_GLASS.env, depthWrite: false }),
    );
    glass.position.z = r * 0.06;
    // the needle: a blued-steel pointer with a counterweight and a brass hub
    this.needle = new THREE.Group();
    const nm = officeMat(cin, { color: new THREE.Color('#1b2230'), metalness: 0.8, roughness: 0.3, env: 0.5 });
    const shape = new THREE.Shape();
    shape.moveTo(-r * 0.03, 0);
    shape.lineTo(0, r * 0.74);
    shape.lineTo(r * 0.03, 0);
    shape.lineTo(r * 0.05, -r * 0.18);
    shape.lineTo(-r * 0.05, -r * 0.18);
    shape.closePath();
    const nd = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: r * 0.02, bevelEnabled: false }), nm);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.07, r * 0.07, r * 0.05, 24), brass(cin, 0.2));
    hub.rotation.x = Math.PI / 2;
    hub.position.z = r * 0.03;
    this.needle.add(nd, hub);
    this.needle.position.set(0, ((600 - 512) / 512) * -r, r * 0.02);
    // a little easel post so it stands on the stage
    const post = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.06, r * 0.08, r * 1.3, 16), brass(cin, 0.35));
    post.position.set(0, -r * 1.65, -r * 0.25);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.4, r * 0.08, 32), brass(cin, 0.35));
    foot.position.set(0, -r * 2.3, -r * 0.25);
    this.group.add(face, drum, back, bezel, glass, this.needle, post, foot);
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m !== glass) m.castShadow = m.receiveShadow = true;
    });
    this.r = r;
  }
  readonly r: number;
  /** the stand's foot is r * 2.34 below the dial's centre */
  get footDrop() {
    return this.r * 2.34;
  }

  /** reading in watts (0..200) and a quiver amount */
  update(t: number, watts: number, quiver = 1) {
    const A = Math.PI * 0.6;
    const w = watts + quiver * (0.8 * Math.sin(t * 23) + 0.5 * noise1(t * 9, 4));
    this.needle.rotation.z = -(-A + (clamp01(w / 200) * 2 * A));
  }
}

/** the brass balance: a pillar, a beam, two hanging pans */
export class Balance {
  readonly group = new THREE.Group();
  readonly left = new THREE.Group();
  readonly right = new THREE.Group();
  private beam = new THREE.Group();
  private hangers: { g: THREE.Group; side: number }[] = [];
  private goods: THREE.InstancedMesh;
  private goodsKinds: THREE.InstancedMesh[] = [];
  private goodsN: number;
  private goodsLight: THREE.PointLight;
  readonly span: number;
  readonly height: number;
  private tags: THREE.Mesh[] = [];

  /** span = beam half-length (m), height = pivot height (m) */
  constructor(cin: Cinema, span = 0.11, height = 0.16, n = 46) {
    this.span = span;
    this.height = height;
    const b = brass(cin, 0.26);
    const base = new THREE.Mesh(new THREE.LatheGeometry([0, 0.05, 0.052, 0.046, 0.03, 0.012, 0.01, 0].map((r, i) => new THREE.Vector2(r * span * 6, [0, 0, 0.006, 0.012, 0.016, 0.022, 0.03, 0.03][i] * span * 6)), 48), b);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.006, height, 20), b);
    pillar.position.y = height / 2;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.008, 20, 12), b);
    finial.position.y = height + 0.012;
    // the beam: a tapered bar with scroll ends
    const bar = new THREE.Mesh(new THREE.BoxGeometry(span * 2, 0.005, 0.005), b);
    const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.003, 0.05, 10), b);
    pointer.position.y = 0.028;
    for (const s of [-1, 1]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.005, 14, 10), b);
      knob.position.x = s * span;
      this.beam.add(knob);
    }
    this.beam.add(bar, pointer);
    this.beam.position.y = height;
    // the pans hang from the beam ends on three rods each
    for (const [side, pan] of [
      [-1, this.left],
      [1, this.right],
    ] as [number, THREE.Group][]) {
      const g = new THREE.Group();
      const L = height * 0.62;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, L * 1.02, 6), b);
        const ex = Math.cos(a) * 0.036, ez = Math.sin(a) * 0.036;
        rod.position.set(ex / 2, -L / 2, ez / 2);
        rod.lookAt(new THREE.Vector3(ex, -L, ez));
        rod.rotateX(Math.PI / 2);
        g.add(rod);
      }
      const dish = new THREE.Mesh(new THREE.LatheGeometry([0, 0.04, 0.042, 0.038, 0].map((r, i) => new THREE.Vector2(r, [0, 0, 0.004, 0.008, 0.006][i] - 0.006)), 40), b);
      dish.position.y = -L;
      pan.position.y = -L + 0.001;
      g.add(dish, pan);
      this.group.add(g);
      this.hangers.push({ g, side });
    }
    // the machine's goods (sweep 7: they were plain translucent cubes): small made things in its blue: cogs of
    // blued steel, cut crystals and faceted lattice orbs, each lying on its flat as it lands in the pan
    this.goodsN = n;
    const cog = new THREE.Shape();
    const teeth = 10, ro = 0.0078, ri = 0.0062;
    for (let k = 0; k < teeth * 4; k++) {
      const a = (k / (teeth * 4)) * Math.PI * 2;
      const r = k % 4 === 1 || k % 4 === 2 ? ro : ri;
      if (k === 0) cog.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else cog.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    cog.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.0021, 0, Math.PI * 2, true);
    cog.holes.push(hole);
    const cogGeo = new THREE.ExtrudeGeometry(cog, { depth: 0.0024, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0003, bevelSegments: 1, curveSegments: 4 });
    cogGeo.rotateX(-Math.PI / 2);
    cogGeo.translate(0, -0.0012, 0);
    const gemGeo = new THREE.CylinderGeometry(0.0046, 0.0074, 0.0052, 8, 1).toNonIndexed();
    gemGeo.computeVertexNormals();
    const orbGeo = new THREE.IcosahedronGeometry(0.0062, 1);
    const steel = new THREE.MeshStandardMaterial({ color: '#2b3f73', emissive: new THREE.Color(HC.cherenkov), emissiveIntensity: 0.35, roughness: 0.28, metalness: 0.85, envMap: cin.envMap, envMapIntensity: 0.9 });
    const glass = new THREE.MeshStandardMaterial({ color: '#2a4ea8', emissive: new THREE.Color(HC.cherenkov), emissiveIntensity: 1.0, roughness: 0.08, metalness: 0.1, flatShading: true, envMap: cin.envMap, envMapIntensity: 1.1 });
    const orb = new THREE.MeshStandardMaterial({ color: '#1c2f66', emissive: new THREE.Color(HC.cherenkov), emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.4, flatShading: true, envMap: cin.envMap, envMapIntensity: 0.7 });
    this.goodsKinds = [cogGeo, gemGeo, orbGeo].map((geo, k) => {
      const im = new THREE.InstancedMesh(geo, [steel, glass, orb][k], n);
      im.castShadow = true;
      im.frustumCulled = false;
      this.right.add(im);
      return im;
    });
    this.goods = this.goodsKinds[0];
    this.goodsLight = new THREE.PointLight(HC.cherenkov, 0, 0.5, 2);
    this.goodsLight.position.y = 0.03;
    this.right.add(this.goodsLight);
    this.group.add(base, pillar, finial, this.beam);
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.castShadow = m.receiveShadow = true;
    });
    // the pans' tags (hanging cards)
    const tagOf = (str: string, blue: boolean) => {
      const [cv, c] = canvas(768, 200);
      c.fillStyle = '#efe5cc';
      c.fillRect(0, 0, 768, 200);
      c.strokeStyle = HC.ink;
      c.lineWidth = 6;
      c.strokeRect(10, 10, 748, 180);
      inkText(c, str, 384, 128, { font: font('serif', 700, 74), align: 'center', color: blue ? '#0f2a78' : '#120c06', seed: 61, maxW: 700, uneven: 0 });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.026), officeMat(cin, { map: texture(cv), color: paperTone(), roughness: 0.7, env: 0.05, side: THREE.DoubleSide }));
      m.castShadow = true;
      return m;
    };
    const tl = tagOf(V2.balance.human, false), tr = tagOf(V2.balance.machine, true);
    this.hangers[0].g.add(tl);
    this.hangers[1].g.add(tr);
    // the tags hang on the rods, above the pans (clear of the read-along below)
    for (const tg of [tl, tr]) {
      tg.position.set(0, -TAG_DROP, 0.024);
      tg.rotation.x = -0.05;
    }
    this.tags.push(tl, tr);
  }

  /**
   * tilt: beam angle (rad; + = the right pan down). goods: how many of the
   * machine's goods have landed (0..n, fractional = the next one dropping in).
   */
  update(t: number, tilt: number, goods: number, sway = 1) {
    this.beam.rotation.z = -tilt;
    for (const h of this.hangers) {
      const end = new THREE.Vector3(h.side * this.span, 0, 0).applyEuler(this.beam.rotation).add(this.beam.position);
      h.g.position.copy(end);
      h.g.rotation.z = sway * 0.03 * Math.sin(t * 2.3 + h.side);
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const n = this.goodsN;
    for (let i = 0; i < n; i++) {
      // a pyramid pile: rings of goods stacking up in the pan (7, 12, 8, 3, then on top)
      const ring = i < 7 ? 0 : i < 19 ? 1 : i < 27 ? 2 : 3;
      const kInRing = ring === 0 ? i : ring === 1 ? i - 7 : ring === 2 ? i - 19 : i - 27;
      const nRing = [7, 12, 8, 3][ring];
      const rr = [0.013, 0.03, 0.017, 0.007][ring];
      const a = (kInRing / nRing) * Math.PI * 2 + ring * 0.5;
      const yy = [0.006, 0.006, 0.019, 0.031][ring];
      const land = clamp01(goods - i);
      const drop = 1 - easeOutBack(land, 1.2);
      // each kind rests on its own height: on the pan (rings 0, 1) or on the goods below (2, 3)
      const sc0 = 0.8 + hash(i * 13) * 0.4;
      const rest = GOODS_BASE[ring] + GOODS_HALF[i % 3] * sc0;
      void yy;
      p.set(Math.cos(a) * rr + (hash(i) - 0.5) * 0.004, rest + drop * 0.09, Math.sin(a) * rr + (hash(i * 3) - 0.5) * 0.004);
      // it tumbles as it drops and lands on its flat, a little canted where it lies on the ones below
      const tumble = 1 - land;
      const cant = ring === 0 ? 0.06 : 0.22;
      e.set((hash(i * 5) - 0.5) * 2 * cant + tumble * hash(i * 5) * 3, hash(i * 7) * 6.3, (hash(i * 11) - 0.5) * 2 * cant + tumble * hash(i * 11) * 3);
      q.setFromEuler(e);
      const sc = land > 0 ? sc0 : 0;
      const kind = i % 3;
      for (let k = 0; k < this.goodsKinds.length; k++) {
        s.setScalar(k === kind ? sc : 0);
        m.compose(p, q, s);
        this.goodsKinds[k].setMatrixAt(i, m);
      }
    }
    for (const im of this.goodsKinds) im.instanceMatrix.needsUpdate = true;
    this.goods.instanceMatrix.needsUpdate = true;
    this.goodsLight.intensity = 0.05 * clamp01(goods / 10);
  }
}

/** the goods' resting heights: each ring's floor (on the pan, then on the goods below; m) and each kind's half height (cog, crystal, orb) */
const GOODS_BASE = [0, 0, 0.0075, 0.0135];
const GOODS_HALF = [0.0016, 0.0026, 0.0059];

export { smooth };
