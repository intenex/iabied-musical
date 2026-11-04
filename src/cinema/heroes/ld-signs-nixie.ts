import * as THREE from 'three';
import { hash } from '../kit/anim.ts';
import { LD } from '../songs/ladder/palette.ts';
import { STROKE_FONT } from './sh-trails.ts';
import { bendTube, type BentTube } from './ld-signs-tube.ts';
import { strike, ldSurface } from './ld-neon.ts';
import { nightLight } from './ld-signs-mat.ts';

/**
 * THE NIXIE DISPLAY (internal to heroes/ld-signs.ts; builder D): the neon
 * age's own calculator readout. Each tube is a glass envelope (a domed
 * cylinder with an exhaust tip and a dark getter flash at the crown) on a
 * black bakelite socket; inside, ten number cathodes and a `?` symbol cathode
 * stacked front to back in the real order (1 6 2 7 5 0 4 9 8 3), a decimal
 * point, and a fine hexagonal mesh anode in front. The lit cathode glows
 * orange in its own sheath of light; the unlit ones stay faintly visible
 * behind it as metal, warmed by the glow; the anode's mesh crosses the glow.
 *
 *   const nx = await NixieRow.create({ count: 7, tubeHeight: 0.5, env: cin.envMap });
 *   group.add(nx.group);                 // origin at the row's bottom centre, faces +z; nx.width (m)
 *   nx.update(t, { show: '257,000' });   // right-aligned; ',' or '.' lights the previous digit's point;
 *                                        // '?' the symbol cathode; ' ' a dark tube
 *   nx.update(t, { show: '0', roll: { t0, dur } })   // every tube rolls through its cathodes, then settles
 *   level (0..1, the blackout multiplies here), strikeAt (each tube strikes with a stutter)
 */

const STACK = ['1', '6', '2', '7', '5', '0', '4', '9', '8', '3', '?'];

/** a Nixie's numerals are wire bent round: an oval zero (never slashed), every other stroke rounded */
function chaikin(p: [number, number][], n: number): [number, number][] {
  let q = p;
  for (let k = 0; k < n; k++) {
    if (q.length < 3) return q;
    const r: [number, number][] = [q[0]];
    for (let i = 0; i < q.length - 1; i++) {
      const [ax, ay] = q[i];
      const [bx, by] = q[i + 1];
      r.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    r.push(q[q.length - 1]);
    q = r;
  }
  return q;
}
function nixieStrokes(ch: string): [number, number][][] {
  if (ch === '0') return [Array.from({ length: 41 }, (_, i) => [2 + 2 * Math.sin((i / 40) * Math.PI * 2), 3 + 3 * Math.cos((i / 40) * Math.PI * 2)] as [number, number])];
  return STROKE_FONT[ch].map((s) => (s.length > 2 ? chaikin(s, 3) : s));
}

export interface NixieOpts {
  count: number;
  /** envelope height (m), default 0.5 */
  tubeHeight?: number;
  /** gap between envelopes as a share of the height (default 0.08) */
  gap?: number;
  env?: THREE.Texture;
  seed?: number;
  /** the light the row throws on THE NIGHT (power scale; default 1) */
  light?: number;
}

export interface NixieUpdate {
  /** what to show (right-aligned across the row) */
  show?: string;
  /** every tube rolls through its cathodes over [t0, t0+dur] (a slot-machine shuffle), then shows `show` */
  roll?: { t0: number; dur: number; rate?: number };
  level?: number;
  /** each tube strikes with a stutter from here (staggered); before it, dark */
  strikeAt?: number;
}

const GLASS_VERT = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying vec3 vL;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = -mv.xyz; vN = normalize(normalMatrix * normal); vL = position;
  gl_Position = projectionMatrix * mv;
}`;
const GLASS_FRAG = /* glsl */ `
uniform vec3 uTint; uniform float uGlow; uniform float uTop; uniform float uLevel;
varying vec3 vN; varying vec3 vV; varying vec3 vL;
void main(){
  vec3 n = normalize(vN); vec3 v = normalize(vV);
  float f = abs(dot(n, v));
  float fres = pow(max(1.0 - f, 0.0), 2.5);
  // a tall soft highlight down one side (a light off to the upper left), and the rim
  vec3 h = normalize(vec3(-0.55, 0.35, 0.75));
  float spec = pow(max(dot(reflect(-v, n), h), 0.0), 40.0);
  // the getter flash: a dark silvery deposit on the crown
  float getter = smoothstep(uTop * 0.80, uTop * 0.95, vL.y);
  vec3 c = uTint * (0.015 + 0.22 * fres) + vec3(1.0) * spec * 0.9;
  c += vec3(1.0, 0.45, 0.12) * uGlow * uLevel * (0.05 + 0.25 * fres);
  float a = clamp(0.05 + 0.55 * fres + spec, 0.0, 1.0);
  c = mix(c, vec3(0.05, 0.05, 0.06) + spec * 0.6, getter * 0.85);
  a = mix(a, 0.9, getter * 0.85);
  gl_FragColor = vec4(c, a);
}`;

let HEX_TEX: THREE.CanvasTexture | null = null;
function hexMeshTexture() {
  if (HEX_TEX) return HEX_TEX;
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d')!;
  c.clearRect(0, 0, S, S);
  c.strokeStyle = '#fff';
  c.lineWidth = 3;
  const r = S / 8;
  const w = Math.sqrt(3) * r;
  for (let row = -1; row < 7; row++)
    for (let col = -1; col < 6; col++) {
      const x = col * w + (row % 2 ? w / 2 : 0);
      const y = row * r * 1.5;
      c.beginPath();
      for (let k = 0; k <= 6; k++) {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (k) c.lineTo(px, py);
        else c.moveTo(px, py);
      }
      c.stroke();
    }
  HEX_TEX = new THREE.CanvasTexture(cv);
  HEX_TEX.wrapS = HEX_TEX.wrapT = THREE.RepeatWrapping;
  HEX_TEX.anisotropy = 8;
  return HEX_TEX;
}

class NixieTube {
  readonly group = new THREE.Group();
  private cath = new Map<string, BentTube>();
  private dp: BentTube;
  private cm: BentTube;
  private glass: THREE.ShaderMaterial;
  private meshMat!: THREE.MeshBasicMaterial;
  /** 0..1 how lit (for the row's light) */
  lit = 0;
  constructor(H: number, _env?: THREE.Texture) {
    const r = H * 0.19;
    const bodyH = H * 0.8;
    // socket
    const bak = ldSurface({ color: '#0d0c0b', rough: 0.4, f0: 0.05 });
    const ring = ldSurface({ color: '#8a7e70', rough: 0.3, metal: 0.9 });
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.18, H * 0.12, 32), bak);
    sock.position.y = H * 0.06;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, H * 0.025, 32), ring);
    band.position.y = H * 0.132;
    this.group.add(sock, band);
    // the envelope: a lathe profile (base → wall → dome → exhaust tip)
    const prof: THREE.Vector2[] = [];
    prof.push(new THREE.Vector2(0.0001, H * 0.12));
    prof.push(new THREE.Vector2(r, H * 0.12));
    prof.push(new THREE.Vector2(r, H * 0.12 + bodyH * 0.78));
    for (let k = 1; k <= 10; k++) {
      const a = (k / 10) * (Math.PI / 2);
      prof.push(new THREE.Vector2(r * Math.cos(a), H * 0.12 + bodyH * 0.78 + r * 0.9 * Math.sin(a)));
    }
    const topY = H * 0.12 + bodyH * 0.78 + r * 0.9;
    prof.push(new THREE.Vector2(r * 0.07, topY + H * 0.01));
    prof.push(new THREE.Vector2(0.0001, topY + H * 0.03));
    this.glass = new THREE.ShaderMaterial({
      vertexShader: GLASS_VERT,
      fragmentShader: GLASS_FRAG,
      uniforms: { uTint: { value: new THREE.Color('#c8d2dc') }, uGlow: { value: 1 }, uTop: { value: topY }, uLevel: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const env_ = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), this.glass);
    env_.renderOrder = 10;
    this.group.add(env_);
    // cathodes: digit height and stack depth
    const dh = bodyH * 0.6;
    const y0 = H * 0.12 + bodyH * 0.12;
    const sc = dh / 6; // STROKE_FONT cap = 6
    const cr = H * 0.0045;
    STACK.forEach((ch, i) => {
      const strokes = nixieStrokes(ch);
      const z = r * 0.32 - (i / (STACK.length - 1)) * r * 0.55;
      const cat = new THREE.Group();
      const tubes: BentTube[] = [];
      for (const s of strokes) {
        const pts = s.map(([x, y]) => new THREE.Vector3((x - 2) * sc, y0 + y * sc, z));
        // a dot is too short to bend: give it a tiny loop
        if (pts.length === 2 && pts[0].distanceTo(pts[1]) < sc * 0.5) pts[1].x += sc * 0.15;
        const t = bendTube(pts, { color: LD.nixie, core: LD.nixieCore, phosphor: true, intensity: 7, halo: 1.4 }, { radius: cr, bend: cr * 3, radial: 6 });
        t.mat.uniforms.uGlass.value = new THREE.Color('#7a6a5c');
        cat.add(t.group);
        tubes.push(t);
      }
      this.group.add(cat);
      this.cath.set(ch, {
        group: cat,
        mat: tubes[0].mat,
        setLevel: (l: number) => tubes.forEach((t) => t.setLevel(l)),
      });
    });
    // decimal point: bottom right, in front
    const dpPts = [new THREE.Vector3(2.85 * sc, y0 + 0.05 * sc, r * 0.4), new THREE.Vector3(3.15 * sc, y0 + 0.05 * sc, r * 0.4)];
    this.dp = bendTube(dpPts, { color: LD.nixie, core: LD.nixieCore, phosphor: true, intensity: 7, halo: 1.4 }, { radius: cr * 1.6, radial: 6 });
    this.dp.mat.uniforms.uGlass.value = new THREE.Color('#3a332c');
    this.group.add(this.dp.group);
    // the comma cathode: a dot with a tail (a thousands separator reads as one, never as a decimal point)
    const cmPts = [new THREE.Vector3(3.05 * sc, y0 + 0.15 * sc, r * 0.42), new THREE.Vector3(3.1 * sc, y0 - 0.25 * sc, r * 0.42), new THREE.Vector3(2.75 * sc, y0 - 0.85 * sc, r * 0.42)];
    this.cm = bendTube(cmPts, { color: LD.nixie, core: LD.nixieCore, phosphor: true, intensity: 7, halo: 1.4 }, { radius: cr * 1.4, bend: cr * 4, radial: 6 });
    this.cm.mat.uniforms.uGlass.value = new THREE.Color('#3a332c');
    this.group.add(this.cm.group);
    // the anode: a fine hex mesh in front, and a dark plate behind
    const tex = hexMeshTexture();
    tex.repeat.set(3, 5);
    this.meshMat = new THREE.MeshBasicMaterial({ color: '#2a2622', alphaMap: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const meshMat = this.meshMat;
    const anode = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.78, bodyH * 0.74, 24, 1, true, -Math.PI * 0.42, Math.PI * 0.84), meshMat);
    anode.position.y = H * 0.12 + bodyH * 0.43;
    anode.renderOrder = 9;
    const backPlate = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.2, bodyH * 0.72), ldSurface({ color: '#0e0d0c', rough: 0.5, metal: 0.5 }));
    backPlate.position.set(0, H * 0.12 + bodyH * 0.43, -r * 0.45);
    // two support posts
    const postMat = ldSurface({ color: '#5a5550', rough: 0.35, metal: 0.9 });
    for (const x of [-r * 0.62, r * 0.62]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.003, H * 0.003, bodyH * 0.76, 6), postMat);
      p.position.set(x, H * 0.12 + bodyH * 0.4, 0);
      this.group.add(p);
    }
    this.group.add(anode, backPlate);
  }
  /** light one cathode (or none) and the point */
  set(ch: string | null, dp: false | '.' | ',', level: number) {
    const warm = ch ? level : 0;
    for (const [k, c] of this.cath) {
      const on = k === ch;
      c.setLevel(on ? level : 0);
      // unlit cathodes: dark wire, warmed a little by the lit one's glow
      c.mat.uniforms.uGlass.value.setRGB(0.16 + 0.55 * warm, 0.13 + 0.2 * warm, 0.11 + 0.05 * warm);
    }
    this.dp.setLevel(dp === '.' ? level : 0);
    this.cm.setLevel(dp === ',' ? level : 0);
    this.glass.uniforms.uLevel.value = ch ? level : 0;
    // the mesh anode is lit from behind by the glow: dark wire against orange
    this.meshMat.color.setRGB(0.09 + 0.5 * warm, 0.08 + 0.18 * warm, 0.07);
    this.lit = ch ? level : 0;
  }
}

export class NixieRow {
  /** origin at the row's bottom centre; faces +z */
  readonly group = new THREE.Group();
  readonly width: number;
  readonly tubeHeight: number;
  private tubes: NixieTube[] = [];
  private seed: number;
  private constructor(o: NixieOpts) {
    const H = (this.tubeHeight = o.tubeHeight ?? 0.5);
    const pitch = H * 0.38 + H * (o.gap ?? 0.08);
    this.width = pitch * o.count;
    this.seed = o.seed ?? 0;
    for (let i = 0; i < o.count; i++) {
      const t = new NixieTube(H, o.env);
      t.group.position.x = (i - (o.count - 1) / 2) * pitch;
      this.group.add(t.group);
      this.tubes.push(t);
    }
    // the orange glow on THE NIGHT: a line light along the row, as strong as the tubes lit
    const c = new THREE.Color(LD.nixie);
    const p0 = new THREE.Vector3(-this.width / 2, H * 0.5, H * 0.3), p1 = new THREE.Vector3(this.width / 2, H * 0.5, H * 0.3);
    nightLight(this.group, (out) => {
      const lit = this.tubes.reduce((a, tb) => a + tb.lit, 0) / this.tubes.length;
      if (lit <= 0.001) return;
      this.group.updateWorldMatrix(true, false);
      const M = this.group.matrixWorld;
      out.push({ p0: p0.clone().applyMatrix4(M), p1: p1.clone().applyMatrix4(M), c: c.clone().multiplyScalar(0.9 * H * lit * (o.light ?? 1)) });
    });
  }
  static async create(o: NixieOpts) {
    return new NixieRow(o);
  }
  /** parse a string into per-tube { ch, dp }, right-aligned */
  layout(s: string) {
    const cells: { ch: string | null; dp: false | '.' | ',' }[] = [];
    for (const ch of s) {
      if ((ch === ',' || ch === '.') && cells.length) cells[cells.length - 1].dp = ch;
      else cells.push({ ch: ch === ' ' ? null : ch, dp: false });
    }
    const n = this.tubes.length;
    const out: { ch: string | null; dp: false | '.' | ',' }[] = [];
    for (let i = 0; i < n; i++) out.push(cells[cells.length - n + i] ?? { ch: null, dp: false });
    return out;
  }
  update(t: number, u: NixieUpdate = {}) {
    const cells = this.layout(u.show ?? '');
    const lv = u.level ?? 1;
    this.tubes.forEach((tube, i) => {
      let { ch, dp } = cells[i];
      let l = lv;
      if (u.strikeAt != null) l *= strike(t, u.strikeAt + i * 0.05 + hash(i + this.seed) * 0.08, i * 7 + this.seed, { dur: 0.2 });
      if (u.roll && t >= u.roll.t0 && t < u.roll.t0 + u.roll.dur) {
        const k = Math.floor((t - u.roll.t0) * (u.roll.rate ?? 22) + i * 3 + this.seed);
        ch = '0123456789'[((k % 10) + 10) % 10];
        dp = false;
      }
      tube.set(ch, dp, l);
    });
  }
}
