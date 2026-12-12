import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { blockFont, type BlockFont } from '../../../heroes/blocktype.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { SpotBeam, lookFlag } from '../../../heroes/gh-chess.ts';
import { seg, easeOutBack, hash, clamp01, lerp } from '../../../kit/anim.ts';
import { V1 } from '../copy.ts';

/**
 * VERSE 1 · SHOT A (38.45–42.54) · "Summer twenty-six, OpenAI runs an exam"
 * The lab at night as a Saul Bass title: cut-paper layers with real depth
 * (sky and moon, two skyline bands, the lab block with its lit window grid
 * and rooftop mast, searchlights, a fence in the foreground) and the title
 * card slamming in on the words: SUMMER ("Summer"), 2026 ("twenty-six"),
 * A HACKING EXAM ("runs", MIRRORS THE LYRIC), the sub-line under it.
 * Words: copy.ts V1.title. Times: v1-time.ts. Owner: builder C.
 */

/** how long each title slam takes to land (s) */
export const SLAM_DUR = 0.22;
/** how far the type flies in from (toward the camera, world units) */
const SLAM_FROM = 6;
/** the red block is as wide as the wider of its two words (ja: 夏 over 2026), so the year never hangs past its edge.
 *  `&ghyear=0` shows the before (the block followed the top word only) */
const YEAR_FIT = lookFlag('ghyear');

const C = (h: number) => new THREE.Color(h);
const PAL = {
  skyTop: C(0x05101a),
  skyLow: C(0x173d44),
  moon: C(0xefe4cc),
  far: C(0x0b1a1e),
  mid: C(0x0e2328),
  lab: C(0x1d3f45),
  labEdge: C(0xefe4cc),
  window: C(0xf2d48a),
  fence: C(0x030405),
  red: C(0xc81f18),
  cream: C(0xefe4cc),
  mustard: C(0xe0a526),
  ink: C(0x0c0c0e),
};

export interface LabTimes {
  summer: number;
  twentySix: number;
  runs: number;
  exam: number;
}

function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTop: { value: PAL.skyTop }, uLow: { value: PAL.skyLow }, uMoon: { value: PAL.moon }, uMoonP: { value: new THREE.Vector2(0.72, 0.74) } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uTop, uLow, uMoon; uniform vec2 uMoonP; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec3 c = mix(uLow, uTop, smoothstep(0.18, 0.85, vUv.y));
        // a big paper moon with a soft halo
        vec2 d = (vUv - uMoonP) * vec2(2.0, 1.0);
        float r = length(d);
        float disc = 1.0 - smoothstep(0.052, 0.055, r);
        c += uMoon * 0.06 * exp(-r * 9.0);
        c = mix(c, uMoon * 0.9, disc);
        // paper grain
        c *= 0.95 + 0.1 * h(floor(vUv * vec2(900.0, 450.0)));
        gl_FragColor = vec4(c, 1.0);
      }`,
    depthWrite: false,
  });
}

/** a band of building silhouettes as one extruded shape */
function skyline(x0: number, x1: number, hMin: number, hMax: number, seed: number, depth: number) {
  const s = new THREE.Shape();
  s.moveTo(x0, -2);
  let x = x0;
  let k = 0;
  const wins: { x: number; y: number; w: number; h: number }[] = [];
  while (x < x1) {
    const w = 3 + hash(seed + k * 1.7) * 7;
    const h = hMin + hash(seed + k * 3.1) * (hMax - hMin);
    s.lineTo(x, h);
    // a water tower / mast on some roofs
    if (hash(seed + k * 5.3) > 0.8) {
      s.lineTo(x + w * 0.4, h);
      s.lineTo(x + w * 0.45, h + 2.4);
      s.lineTo(x + w * 0.55, h + 2.4);
      s.lineTo(x + w * 0.6, h);
    }
    s.lineTo(x + w, h);
    for (let wy = 1.5; wy < h - 1; wy += 1.6)
      for (let wx = x + 0.8; wx < x + w - 0.8; wx += 1.3) if (hash(wx * 3.7 + wy * 9.1 + seed) > 0.9) wins.push({ x: wx, y: wy, w: 0.5, h: 0.7 });
    x += w;
    k++;
  }
  s.lineTo(x, -2);
  s.lineTo(x0, -2);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  return { g, wins };
}

export class LabSet {
  readonly group = new THREE.Group();
  private card = new THREE.Group();
  private parts: { g: THREE.Object3D; at: keyof LabTimes; home: THREE.Vector3; rot: number }[] = [];
  private beams: SpotBeam[] = [];
  private sub!: Text3D;
  private moonLight: THREE.DirectionalLight;
  private cardLight: THREE.SpotLight;
  private winMat: THREE.MeshBasicMaterial;
  readonly ready: Promise<void>;

  constructor(private portrait = false) {
    const g = this.group;
    // sky
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(420, 210), skyMaterial());
    sky.position.set(0, 60, -140);
    g.add(sky);
    // skylines
    const farMat = new THREE.MeshStandardMaterial({ color: PAL.far, roughness: 0.9, envMapIntensity: 0.05 });
    const midMat = new THREE.MeshStandardMaterial({ color: PAL.mid, roughness: 0.9, envMapIntensity: 0.05 });
    this.winMat = new THREE.MeshBasicMaterial({ color: PAL.window.clone().multiplyScalar(1.4) });
    const far = skyline(-170, 170, 10, 34, 3, 2);
    const fm = new THREE.Mesh(far.g, farMat);
    fm.position.set(0, 0, -95);
    g.add(fm);
    const mid = skyline(-110, 110, 6, 20, 17, 2);
    const mm = new THREE.Mesh(mid.g, midMat);
    mm.position.set(0, 0, -58);
    g.add(mm);
    const winG: THREE.BufferGeometry[] = [];
    for (const [w, z] of [
      [far.wins, -92.9],
      [mid.wins, -55.9],
    ] as const)
      for (const q of w) {
        const pg = new THREE.PlaneGeometry(q.w, q.h);
        pg.translate(q.x, q.y, z);
        winG.push(pg);
      }
    // the lab: a modernist block with a cream cut edge and a lit window grid
    const labW = 30;
    const labH = 15;
    const labD = 10;
    const labZ = -24;
    const labMat = new THREE.MeshStandardMaterial({ color: PAL.lab, roughness: 0.8, envMapIntensity: 0.08 });
    const lab = new THREE.Mesh(new THREE.BoxGeometry(labW, labH, labD), labMat);
    lab.position.set(0, labH / 2, labZ);
    lab.receiveShadow = true;
    g.add(lab);
    const edgeMat = new THREE.MeshStandardMaterial({ color: PAL.labEdge, roughness: 0.7, envMapIntensity: 0.05 });
    const cap = new THREE.Mesh(new THREE.BoxGeometry(labW + 0.6, 0.5, labD + 0.6), edgeMat);
    cap.position.set(0, labH + 0.25, labZ);
    g.add(cap);
    // the window grid on the facade (some dark), and the entrance
    for (let r = 0; r < 6; r++)
      for (let c = 0; c < 14; c++) {
        const lit = hash(r * 17.3 + c * 3.1) > 0.28;
        if (!lit) continue;
        const pg = new THREE.PlaneGeometry(1.2, 1.25);
        pg.translate(-labW / 2 + 1.6 + c * 2.0, 2.6 + r * 2.0, labZ + labD / 2 + 0.02);
        winG.push(pg);
      }
    const door = new THREE.PlaneGeometry(4.2, 2.2);
    door.translate(0, 1.1, labZ + labD / 2 + 0.03);
    winG.push(door);
    const wins = new THREE.Mesh(mergeGeometries(winG)!, this.winMat);
    g.add(wins);
    // mullions over the window grid (thin cream bars: cut paper)
    const mull: THREE.BufferGeometry[] = [];
    for (let c = 0; c <= 14; c++) {
      const b = new THREE.BoxGeometry(0.08, labH - 2, 0.06);
      b.translate(-labW / 2 + 0.6 + c * 2.0, labH / 2 + 0.8, labZ + labD / 2 + 0.05);
      mull.push(b);
    }
    g.add(new THREE.Mesh(mergeGeometries(mull)!, edgeMat));
    // rooftop: a mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 9, 8), new THREE.MeshStandardMaterial({ color: PAL.fence, roughness: 0.8 }));
    mast.position.set(9, labH + 4.5, labZ);
    g.add(mast);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.3, 0.2) }));
    beacon.position.set(9, labH + 9.1, labZ);
    beacon.name = 'beacon';
    g.add(beacon);
    // ground and a road, a fence and a lamp post in the foreground
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), new THREE.MeshStandardMaterial({ color: 0x07090a, roughness: 0.95, envMapIntensity: 0.05 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = -40;
    ground.receiveShadow = true;
    g.add(ground);
    const fenceMat = new THREE.MeshStandardMaterial({ color: PAL.fence, roughness: 0.9, envMapIntensity: 0.0 });
    const fence: THREE.BufferGeometry[] = [];
    for (let i = -16; i <= 16; i++) {
      const p = new THREE.BoxGeometry(0.16, 3.4, 0.16);
      p.translate(i * 2.6, 1.7, -9);
      fence.push(p);
    }
    for (const y of [0.4, 3.2]) {
      const r = new THREE.BoxGeometry(84, 0.1, 0.1);
      r.translate(0, y, -9);
      fence.push(r);
    }
    // diagonal chain-link wires (cut paper threads)
    for (let i = -40; i < 40; i++) {
      for (const s of [1, -1]) {
        const w = new THREE.BoxGeometry(0.03, 3.9, 0.03);
        w.rotateZ(s * 0.62);
        w.translate(i * 1.05 + 0.5, 1.8, -8.98);
        fence.push(w);
      }
    }
    g.add(new THREE.Mesh(mergeGeometries(fence)!, fenceMat));
    // a second, nearer fence low across the bottom of frame (soft, foreground depth)
    const near: THREE.BufferGeometry[] = [];
    for (let i = -10; i <= 10; i++) {
      const p = new THREE.BoxGeometry(0.12, 2.0, 0.12);
      p.translate(i * 1.9, 1.0, 12.5);
      near.push(p);
    }
    for (const y of [0.3, 1.95]) {
      const r = new THREE.BoxGeometry(40, 0.08, 0.08);
      r.translate(0, y, 12.5);
      near.push(r);
    }
    for (let i = -24; i < 24; i++)
      for (const s2 of [1, -1]) {
        const w = new THREE.BoxGeometry(0.025, 2.3, 0.025);
        w.rotateZ(s2 * 0.62);
        w.translate(i * 0.8 + 0.4, 1.1, 12.52);
        near.push(w);
      }
    g.add(new THREE.Mesh(mergeGeometries(near)!, fenceMat));
    const lamp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 8, 8), fenceMat);
    pole.position.y = 4;
    lamp.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.14), fenceMat);
    arm.position.set(0.9, 7.9, 0);
    lamp.add(arm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshBasicMaterial({ color: PAL.window.clone().multiplyScalar(3) }));
    bulb.position.set(1.9, 7.7, 0);
    lamp.add(bulb);
    lamp.position.set(-17, 0, 6);
    g.add(lamp);
    // searchlights from behind the lab
    for (let i = 0; i < 2; i++) {
      const b = new SpotBeam();
      this.beams.push(b);
      g.add(b.mesh);
    }
    // light: moon (cool, from upper right), a hard key on the card, a little fill
    this.moonLight = new THREE.DirectionalLight(0x9fc4d6, 1.2);
    this.moonLight.position.set(40, 60, 20);
    g.add(this.moonLight);
    g.add(new THREE.HemisphereLight(0x2a4550, 0x050505, 0.35));
    this.cardLight = new THREE.SpotLight(0xfff1dc, 260, 0, 0.42, 0.45, 2);
    this.cardLight.position.set(-6, 12, 16);
    this.cardLight.target.position.set(0, 4, -2);
    g.add(this.cardLight, this.cardLight.target);
    // the title card
    g.add(this.card);
    this.ready = this.buildCard();
  }

  private async buildCard() {
    const font: BlockFont = await blockFont({ depth: 0.12, bevel: 0.0, curveSegments: 6 });
    const cream = new THREE.MeshStandardMaterial({ color: PAL.cream, roughness: 0.65, envMapIntensity: 0.1 });
    const ink = new THREE.MeshStandardMaterial({ color: PAL.ink, roughness: 0.7, envMapIntensity: 0.05 });
    const red = new THREE.MeshStandardMaterial({ color: PAL.red, roughness: 0.7, envMapIntensity: 0.05 });
    const mustard = new THREE.MeshStandardMaterial({ color: PAL.mustard, roughness: 0.7, envMapIntensity: 0.05 });
    const LIFT = 0.9; // the whole card sits this much higher (clear of the lyric band)
    const add = (g: THREE.Object3D, at: keyof LabTimes, x: number, y0: number, z: number, rot = 0) => {
      const y = y0 + LIFT;
      g.position.set(x, y, z);
      this.card.add(g);
      this.parts.push({ g, at, home: new THREE.Vector3(x, y, z), rot });
    };
    // SUMMER (cream) over 2026 (mustard, right-aligned under it) on a red cut-paper block
    const CAP1 = 2.7;
    const CAP2 = 2.15;
    const X0 = -6.2;
    const w1 = font.word(V1.title.a, { tracking: 0.05, anchor: 0 });
    const w2 = font.word(V1.title.b, { tracking: 0.04, anchor: 0 });
    // the block is as wide as the wider word: ja's 夏 is narrower than 2026, whose 2 hung past the block's left edge
    // (round 8, `&ghyear=0` shows the before). English and zh-Hans, where the top word is the wider, are unchanged.
    const right = X0 + (YEAR_FIT ? Math.max(w1.width * CAP1, w2.width * CAP2) : w1.width * CAP1);
    const m1 = new THREE.Mesh(w1.geometry, cream);
    m1.scale.setScalar(CAP1);
    m1.castShadow = true;
    const g1 = new THREE.Group();
    g1.add(m1);
    add(g1, 'summer', X0, 5.35, -2.0, -0.035);
    const m2 = new THREE.Mesh(w2.geometry, mustard);
    m2.scale.setScalar(CAP2);
    m2.castShadow = true;
    const g2 = new THREE.Group();
    g2.add(m2);
    add(g2, 'twentySix', right - w2.width * CAP2, 2.85, -2.0, -0.035);
    const bx0 = X0 - 0.55;
    const bx1 = right + 0.55;
    const blockG = new THREE.Group();
    const blk = new THREE.Mesh(new THREE.BoxGeometry(bx1 - bx0, 6.3, 0.08), red);
    blk.castShadow = true;
    blk.receiveShadow = true;
    blockG.add(blk);
    const border = new THREE.Mesh(new THREE.BoxGeometry(bx1 - bx0 + 0.45, 6.75, 0.04), cream);
    border.position.z = -0.06;
    blockG.add(border);
    add(blockG, 'summer', (bx0 + bx1) / 2, 2.35 + 3.15, -2.2, -0.035);
    // A HACKING EXAM: black type on a cream strip, offset (Bass likes the off-axis stack)
    const CAP3 = 1.05;
    const w3 = font.word(V1.title.c, { tracking: 0.08, anchor: 0.5 });
    const stripG = new THREE.Group();
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w3.width * CAP3 + 1.2, CAP3 + 0.85, 0.06), cream);
    strip.castShadow = true;
    strip.receiveShadow = true;
    stripG.add(strip);
    const m3 = new THREE.Mesh(w3.geometry, ink);
    m3.scale.setScalar(CAP3);
    m3.position.set(0, -CAP3 / 2, 0.05);
    stripG.add(m3);
    add(stripG, 'runs', 1.4, 1.3, -1.6, 0.02);
    // the sub-line: small mono under the strip
    // one row in 16:9 (sweep 8: on two rows its last touched the read-along's "Summer twenty-six"), two in 9:16
    this.sub = text3d(V1.title.sub, { font: 'monoMed', size: 0.34, color: PAL.cream, letterSpacing: 0.04, anchorX: 'center', maxWidth: this.portrait ? 13 : 24 });
    const subG = new THREE.Group();
    subG.add(this.sub);
    add(subG, 'runs', 1.4, this.portrait ? -0.1 : 0.0, -1.6, 0.02);
  }

  /** pose the set for time t (titles slam on their words) */
  update(t: number, T: LabTimes) {
    for (const p of this.parts) {
      const t0 = T[p.at] - 0.05;
      const u = seg(t, t0, t0 + SLAM_DUR);
      p.g.visible = t >= t0;
      if (!p.g.visible) continue;
      const e = easeOutBack(u, 2.2);
      p.g.position.set(p.home.x, p.home.y, p.home.z + (1 - e) * SLAM_FROM);
      p.g.rotation.set(0, 0, p.rot + (1 - u) * 0.18);
      const sc = lerp(1.25, 1, e);
      p.g.scale.setScalar(sc);
    }
    // searchlights sweep
    for (let i = 0; i < this.beams.length; i++) {
      const a = Math.sin(t * 0.55 + i * 2.1) * 0.45 + (i ? 0.5 : -0.5);
      const from = new THREE.Vector3(i ? 14 : -12, 0, -34);
      const to = from.clone().add(new THREE.Vector3(Math.sin(a) * 40, 70, -10));
      this.beams[i].set({ from, to, radius: 5, color: 0xfff0d0, amt: 0.05, time: t });
    }
    const beacon = this.group.getObjectByName('beacon') as THREE.Mesh;
    (beacon.material as THREE.MeshBasicMaterial).color.setRGB(3 * (0.3 + 0.7 * (Math.sin(t * 5) > 0 ? 1 : 0.15)), 0.3, 0.2);
    void clamp01;
  }

  /** the slam's camera kick: 1 at a landing, decaying */
  /** the title slams' camera kick, 0..1 */
  kick(t: number, T: LabTimes) {
    let k = 0;
    for (const at of ['summer', 'twentySix', 'runs'] as const) {
      // an eased rise (never a one-frame jump), then a settle
      const d = t - (T[at] - 0.05 + SLAM_DUR * 0.8);
      if (d > 0) k = Math.max(k, smoothRise(d / 0.06) * Math.exp(-Math.max(0, d - 0.06) / 0.12));
    }
    return k;
  }
}

function smoothRise(x: number) {
  const u = x < 0 ? 0 : x > 1 ? 1 : x;
  return u * u * (3 - 2 * u);
}
