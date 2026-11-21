import * as THREE from 'three';
import { BLOCK_FONT, loadTTF, type TTF } from '../../../heroes/blocktype.ts';
import { GH } from '../../../heroes/gh-chess.ts';

/**
 * IT WENT HARD (builder B): the chorus's slam type. Giant 1960s title letters
 * cut from thick card (cream faces, black edges, each letter a hair crooked)
 * that drop and slam on the sung words, with BRASS ECHOES: on each "(hard)"
 * coloured copies of HARD punch out behind it (red, mustard, teal, blue),
 * stacking like layered cut paper. Words come from copy.ts (CHORUS.slam).
 *
 * Units: 1 = cap height before scaling. Each word is a group whose origin
 * is its baseline centre; the section places the words (layout per aspect).
 */

export interface SlamTimes {
  /** landing time of each word: IT, WENT, HARD */
  it: number;
  went: number;
  hard: number;
  /** the second pass (letters hop and re-slam) */
  it2: number;
  went2: number;
  hard2: number;
  /** echo layers, in order (each "(hard)" can pop more than one) */
  echoes: number[];
  /** the letters drop through the floor from here (exit) */
  exit: number;
}

export interface SlamLayout {
  /** world position and cap height of each word (baseline centre) */
  top: { pos: THREE.Vector3; cap: number; yaw?: number };
  big: { pos: THREE.Vector3; cap: number; yaw?: number };
  /** echo step (offset per layer, in units of the big word's cap) */
  echoStep?: THREE.Vector3;
}

const ECHO_COLS = [GH.red, GH.mustard, GH.teal, GH.blue];
/** sweep 10 r3: an echo appears on its "(hard)" already this far along its step (0..1), so it peeks out from behind
 *  HARD at once. It used to appear 0.02 s early at step 0, in HARD's own place (or in front of it, as the spring
 *  started backwards): for one frame the whole word looked flat red (29.40, 74.73, 178.67), then mustard */
const ECHO_START = 0.35;
const DEPTH = 0.22;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** cut paper: faces with fibre, black edges */
function faceMat(color: THREE.Color, emissive = 0) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.4, emissive: color.clone().multiplyScalar(emissive), envMapIntensity: 0.04 });
}
const EDGE = () => new THREE.MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: 0.45, clearcoat: 0.8, envMapIntensity: 0.12 });

interface Letter {
  mesh: THREE.Mesh;
  home: THREE.Vector3;
  rot: THREE.Euler;
  i: number;
}
class Word {
  readonly group = new THREE.Group();
  readonly letters: Letter[] = [];
  width = 0;
  constructor(ttf: TTF, str: string, mats: THREE.Material[], seed: number, tracking = 0.05) {
    let x = 0;
    const xs: number[] = [];
    for (const ch of str) {
      xs.push(x);
      x += ttf.adv(ch) / 1 + tracking;
    }
    this.width = x - tracking;
    [...str].forEach((ch, i) => {
      if (ch === ' ') return;
      const shapes = ttf.shapes(ch);
      if (!shapes.length) return;
      const g = new THREE.ExtrudeGeometry(shapes, { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 1, curveSegments: 6 });
      g.computeBoundingBox();
      const bb = g.boundingBox!;
      // centre each glyph on its own x so it can rotate about its middle
      const cx = (bb.min.x + bb.max.x) / 2;
      g.translate(-cx, 0, -DEPTH / 2);
      const m = new THREE.Mesh(g, mats);
      m.castShadow = true;
      m.receiveShadow = true;
      const home = new THREE.Vector3(xs[i] + cx - this.width / 2, 0, 0);
      const h = (k: number) => hash(seed * 31.7 + i * 7.3 + k);
      const rot = new THREE.Euler((h(1) - 0.5) * 0.05, (h(2) - 0.5) * 0.16, (h(3) - 0.5) * 0.07);
      home.y += (h(4) - 0.5) * 0.05;
      this.letters.push({ mesh: m, home, rot, i });
      this.group.add(m);
    });
  }
}

export class SlamType {
  readonly group = new THREE.Group();
  private top!: Word;
  private big!: Word;
  private echoes: Word[] = [];
  private faceMats: THREE.MeshPhysicalMaterial[] = [];
  static async create(top: string, big: string) {
    const s = new SlamType();
    const ttf = await loadTTF(BLOCK_FONT);
    const cream = faceMat(GH.cream.clone());
    const edge = EDGE();
    s.faceMats.push(cream);
    s.top = new Word(ttf, top, [cream, edge], 1);
    s.big = new Word(ttf, big, [cream, edge], 2, 0.04);
    ECHO_COLS.forEach((col, k) => {
      const fm = faceMat(col.clone(), k === 3 ? 0.6 : 0.08);
      s.faceMats.push(fm);
      const w = new Word(ttf, big, [fm, edge], 2, 0.04);
      s.echoes.push(w);
    });
    s.group.add(s.top.group, s.big.group, ...s.echoes.map((e) => e.group));
    return s;
  }
  get bigWidth() {
    return this.big.width;
  }
  get topWidth() {
    return this.top.width;
  }
  /**
   * pose for time t. kick (0..1+) returns the impact energy (camera shake,
   * light flash) so the section can react.
   */
  set(t: number, T: SlamTimes, L: SlamLayout, flash = 0): { kick: number; echoKick: number; visible: boolean } {
    const vis = t > Math.min(T.it, T.went, T.hard) - 0.5 && t < T.exit + 0.4;
    this.group.visible = vis;
    if (!vis) return { kick: 0, echoKick: 0, visible: false };
    let kick = 0;
    let echoKick = 0;
    const exitK = seg(t, T.exit, T.exit + 0.3);
    const poseWord = (w: Word, place: SlamLayout['top'], times: number[], drop: number) => {
      w.group.position.copy(place.pos);
      w.group.rotation.set(0, place.yaw ?? 0, 0);
      w.group.scale.setScalar(place.cap);
      w.letters.forEach((Lt, n) => {
        // letters within a word: IT WENT keys IT to its word and WENT to its own
        const tl = times.length > 1 ? (n < 2 ? times[0] : times[1]) : times[0];
        const stag = (times.length > 1 ? (n < 2 ? n : n - 2) : n) * 0.022;
        const land = tl + stag;
        const fall = seg(t, land - 0.2, land);
        let y = (1 - fall * fall) * drop;
        // the second pass: hop and re-slam
        const tl2 = times.length > 1 ? (n < 2 ? T.it2 : T.went2) : T.hard2;
        const land2 = tl2 + stag;
        if (t > land2 - 0.34 && t < land2) {
          const u = seg(t, land2 - 0.34, land2);
          y += Math.sin(Math.PI * u) * 0.55;
        }
        let squash = 0;
        for (const ld of [land, land2]) {
          if (t >= ld) {
            const k = t - ld;
            squash += Math.exp(-k / 0.06) * 0.14;
            y += Math.max(0, Math.sin(k * 30) * Math.exp(-k * 13)) * 0.05;
            if (n === 0 || n === w.letters.length - 1) kick = Math.max(kick, Math.exp(-k / 0.12) * (w === this.big ? 1 : 0.55));
          }
        }
        const hidden = t < land - 0.2;
        Lt.mesh.visible = !hidden && exitK < 1;
        y -= exitK * exitK * 3.5;
        Lt.mesh.position.set(Lt.home.x, Lt.home.y + y, Lt.home.z);
        const wob = t > land ? Math.sin((t - land) * 24) * Math.exp(-(t - land) * 9) * 0.06 : 0;
        Lt.mesh.rotation.set(Lt.rot.x + wob - exitK * 0.6, Lt.rot.y, Lt.rot.z + wob * 0.5);
        Lt.mesh.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
      });
    };
    poseWord(this.top, L.top, [T.it, T.went], 5.5);
    poseWord(this.big, L.big, [T.hard], 7.5);
    // echoes: layers punch out behind HARD on each "(hard)"
    const step = L.echoStep ?? new THREE.Vector3(0.11, 0.1, -0.22);
    this.echoes.forEach((e, k) => {
      const te = T.echoes[k];
      const on = te !== undefined && t >= te;
      e.group.visible = on && exitK < 1;
      if (!e.group.visible) return;
      const u = t - te;
      const sp = Math.max(ECHO_START, 1 - Math.exp(-u * 16) * Math.cos(u * 30));
      const off = step.clone().multiplyScalar((k + 1) * sp);
      e.group.position.copy(L.big.pos).add(off.applyAxisAngle(new THREE.Vector3(0, 1, 0), L.big.yaw ?? 0).multiplyScalar(L.big.cap));
      e.group.rotation.set(0, L.big.yaw ?? 0, 0);
      e.group.scale.setScalar(L.big.cap * (1 + 0.012 * (k + 1) * sp));
      e.letters.forEach((Lt, n) => {
        const src = this.big.letters[n];
        Lt.mesh.position.copy(src.mesh.position);
        Lt.mesh.rotation.copy(src.mesh.rotation);
        Lt.mesh.scale.copy(src.mesh.scale);
      });
      echoKick = Math.max(echoKick, Math.exp(-u / 0.14));
    });
    for (const m of this.faceMats) m.emissiveIntensity = 1 + flash;
    return { kick, echoKick, visible: true };
  }
}
