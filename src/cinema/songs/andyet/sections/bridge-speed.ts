import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { text3d, whenSynced, type Text3D, type TextOpts } from '../../../kit/text3d.ts';
import { colonize, GrowthMesh, hashN, pathTree, scatter } from '../../../heroes/growth.ts';
import { clamp01, easeOutBack, easeOutExpo, hit, seg, smooth } from '../../../kit/anim.ts';
import { BRIDGE } from '../copy.ts';

/**
 * BRIDGE S3–S5 (builder E) · the speed math, made visible.
 *
 *   THE CHIP     a black chip on gold pins with a clock in its heart. Its hand
 *                turns billions of times a second, so it is not a hand at all:
 *                a solid disc of light.            BILLIONS / SECOND
 *   THE NEURON   an engraved brain cell (dendrites grown by space colonization,
 *                an axon to the board) with the same clock in its body. One
 *                tick per spike: the hand sweeps once a second. 100 / SECOND
 *   THE DIVISION types itself between them, with the book's handicap step:
 *                1,000,000,000 ÷ 100 = 10,000,000
 *                ÷ 1,000   TO BE SAFE: 1,000 CHIP STEPS PER FIRING
 *                = 10,000× FASTER
 *
 * Words: copy.ts BRIDGE.speed. Placed by bridge.ts (Speed.group in a frame
 * whose +z faces the camera, +y up, metres).
 */

// ---------------------------------------------------------------- a typed line of 3D type
/** a text line revealed character by character (clipRect, no re-layout) with a hot cursor */
/**
 * "= 10,000x FASTER": how bright the answer is held after its slam (`main` the white "= 10,000x", `sub` the blue
 * "FASTER"; they were 1.35 and 1.8, and their bloom washed the read-along's row under them: critic4 defect 2), and the
 * slam's flash on top (`flash`, x a 0.3 s hit).
 */
const SUM_HOLD = { main: 1.05, sub: 1.35, flash: 2.6 };
/**
 * round 9: a typed line counts the characters it really draws. In ja and zh-Hans text3d draws the translation, shorter
 * than the English `str`, and the caret lookups past its end gave the line no width (NaN): the sum's second row
 * ("÷ 1,000" and its note, both placed from those widths) never showed in either language. English is unchanged (the same
 * string). `?typelang=0` shows the before.
 */
const TYPE_LANG_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('typelang') !== '0';
export class TypeLine extends THREE.Group {
  readonly text: Text3D;
  readonly cursor: THREE.Mesh;
  private carets: number[] = [];
  /** the characters drawn (the translation's, in another language; TYPE_LANG_ON) */
  private len = 0;
  width = 0;
  constructor(readonly str: string, o: TextOpts) {
    super();
    this.text = text3d(str, { ...o, anchorX: 'left', anchorY: 'middle' });
    this.add(this.text);
    const sz = o.size ?? 0.1;
    this.cursor = new THREE.Mesh(new THREE.PlaneGeometry(sz * 0.12, sz * 1.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.8, 1.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.add(this.cursor);
    whenSynced(this.text).then(() => {
      const cp = this.text.textRenderInfo?.caretPositions;
      if (!cp) return;
      const x0 = cp[0];
      const shown = (this.text as Text3D & { text?: string }).text;
      const n = TYPE_LANG_ON && typeof shown === 'string' && shown.length ? Math.min(shown.length, Math.floor(cp.length / 4)) : str.length;
      this.len = n;
      for (let i = 0; i < n; i++) this.carets.push(cp[i * 4] - x0);
      this.width = cp[(n - 1) * 4 + 1] - x0;
      this.carets.push(this.width);
    });
  }
  /** shift so the line is centred on x = 0 (after layout) */
  centre() {
    this.text.position.x = -this.width / 2;
  }
  /** reveal u (0..1) of the characters; the cursor blinks at the edge while typing */
  reveal(u: number, t: number) {
    const n = this.len || this.str.length;
    const k = Math.floor(clamp01(u) * n + 1e-6);
    const x = this.carets[k] ?? (k >= n ? this.width : 0);
    const r = this.text.textRenderInfo?.blockBounds;
    const tx = this.text as Text3D & { clipRect: number[] | null };
    tx.clipRect = r ? [r[0] - 1, r[1] - 1, u >= 1 ? r[2] + 1 : x + (r[0] ?? 0) - 0.0001, r[3] + 1] : null;
    tx.visible = u > 0;
    this.cursor.position.set(this.text.position.x + x + 0.01, 0, 0.001);
    const typing = u > 0 && u < 1;
    (this.cursor.material as THREE.MeshBasicMaterial).opacity = typing ? 1 : u >= 1 ? 0.0 : 0;
    this.cursor.visible = typing && Math.floor(t * 14) % 3 !== 0;
  }
}

// ---------------------------------------------------------------- the clock face
const FACE_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FACE_FRAG = /* glsl */ `
  uniform float uAng, uTrail, uBlur, uTime, uGlow, uFlash, uOn;
  uniform vec3 uLine, uHot, uTint;
  varying vec2 vUv;
  float band(float x, float a, float b, float aa){ return smoothstep(a - aa, a + aa, x) * (1.0 - smoothstep(b - aa, b + aa, x)); }
  float h(float n){ return fract(sin(n*127.1 + 311.7)*43758.5453); }
  void main(){
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if(r > 1.0) discard;
    float a = atan(p.x, p.y);               // 0 at 12 o'clock, clockwise positive
    float u = fract(a / 6.2831853);
    float aa = fwidth(r) * 1.2;
    // 100 ticks; every 10th long
    float f = u * 100.0;
    float tk = 1.0 - smoothstep(0.06, 0.06 + fwidth(f) * 1.5, abs(fract(f + 0.5) - 0.5));
    float major = step(abs(fract(u * 10.0 + 0.5) - 0.5) * 10.0, 0.5);
    float ticks = tk * band(r, mix(0.78, 0.66, major), 0.9, aa);
    float rings = band(r, 0.925, 0.94, aa) + 0.6 * band(r, 0.965, 0.975, aa) + 0.5 * band(r, 0.045, 0.06, aa);
    vec3 col = vec3(0.004, 0.006, 0.01);
    col += uLine * (ticks * 0.75 + rings * 0.6);
    // the sweep: ticks behind the hand burn hot (one spike each), fading
    float behind = fract((uAng / 6.2831853) - u);
    float trail = uTrail > 0.0 ? exp(-behind / max(uTrail, 1e-3)) : 0.0;
    col += uHot * ticks * trail * 2.2 * uGlow;
    // the blur: a hand turning billions of times a second is a solid disc of light
    if(uBlur > 0.0){
      float disc = (1.0 - smoothstep(0.7, 0.86, r)) * smoothstep(0.02, 0.1, r);
      float streak = 0.75 + 0.25 * h(floor((a + uTime * 37.0) * 40.0) + floor(uTime * 60.0));
      float spokes = 0.85 + 0.15 * sin(a * 3.0 + uTime * 211.0);
      col += uTint * disc * streak * spokes * 0.9 * uBlur * uGlow;
      col += uHot * disc * pow(max(1.0 - r, 0.0), 3.0) * 1.2 * uBlur * uGlow;
      col += uHot * ticks * 0.6 * uBlur * uGlow;
    }
    col += uHot * uFlash * (ticks + rings) * 1.5;
    gl_FragColor = vec4(col * uOn, 1.0);
  }`;

export class Gauge {
  readonly group = new THREE.Group();
  readonly face: THREE.Mesh;
  readonly hand: THREE.Mesh;
  readonly u = {
    uAng: { value: 0 },
    uTrail: { value: 0 },
    uBlur: { value: 0 },
    uTime: { value: 0 },
    uGlow: { value: 1 },
    uFlash: { value: 0 },
    uOn: { value: 1 },
    uLine: { value: new THREE.Color(0.93, 0.9, 0.85) },
    uHot: { value: new THREE.Color(0.75, 0.9, 1.6) },
    uTint: { value: new THREE.Color(0.25, 0.5, 1.4) },
  };
  constructor(readonly r: number) {
    this.face = new THREE.Mesh(new THREE.CircleGeometry(r, 96), new THREE.ShaderMaterial({ vertexShader: FACE_VERT, fragmentShader: FACE_FRAG, uniforms: this.u }));
    this.group.add(this.face);
    // the hand: a fine needle with a counterweight, pivot at the centre
    const hg = new THREE.BoxGeometry(r * 0.028, r * 0.86, r * 0.02);
    hg.translate(0, r * 0.3, r * 0.03);
    const cw = new THREE.CircleGeometry(r * 0.07, 24);
    cw.translate(0, -r * 0.1, r * 0.031);
    const merged = new THREE.BufferGeometry();
    const parts = [hg.toNonIndexed(), cw.toNonIndexed()];
    const pos = parts.flatMap((g) => Array.from(g.getAttribute('position').array as Float32Array));
    merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.hand = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.75, 2.2) }));
    this.group.add(this.hand);
    // a thin glass dome catching a highlight
    const bez = new THREE.Mesh(new THREE.TorusGeometry(r * 1.0, r * 0.035, 12, 96), new THREE.MeshPhysicalMaterial({ color: 0x9aa4b4, metalness: 1, roughness: 0.25 }));
    this.group.add(bez);
  }
  update(o: { t: number; ang?: number; trail?: number; blur?: number; glow?: number; flash?: number; on?: number }) {
    const u = this.u;
    u.uTime.value = o.t;
    u.uAng.value = o.ang ?? 0;
    u.uTrail.value = o.trail ?? 0;
    u.uBlur.value = o.blur ?? 0;
    u.uGlow.value = o.glow ?? 1;
    u.uFlash.value = o.flash ?? 0;
    u.uOn.value = o.on ?? 1;
    this.hand.visible = (o.blur ?? 0) < 0.5;
    this.hand.rotation.z = -(o.ang ?? 0);
  }
}

// ---------------------------------------------------------------- the chip
function circuitTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, 512, 512);
  c.strokeStyle = 'rgba(255,255,255,0.9)';
  c.lineWidth = 2;
  // traces from the rim inward, in right angles (a die's wiring)
  for (let i = 0; i < 90; i++) {
    let x = hashN(i * 3.1) * 512;
    let y = hashN(i * 7.7) * 512;
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      if (k % 2 === 0) x += (hashN(i * 11 + k) - 0.5) * 140;
      else y += (hashN(i * 13 + k) - 0.5) * 140;
      c.lineTo(x, y);
    }
    c.stroke();
    c.fillStyle = '#fff';
    c.fillRect(x - 3, y - 3, 6, 6);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export class Chip {
  readonly group = new THREE.Group();
  readonly gauge: Gauge;
  readonly dieMat: THREE.ShaderMaterial;
  constructor() {
    const S = 0.3;
    const pkg = new THREE.Mesh(new RoundedBoxGeometry(S, S, 0.03, 3, 0.008), new THREE.MeshPhysicalMaterial({ color: 0x050608, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35 }));
    this.group.add(pkg);
    // gold pins along all four edges
    const pin = new THREE.BoxGeometry(0.012, 0.045, 0.006);
    const pins = new THREE.InstancedMesh(pin, new THREE.MeshPhysicalMaterial({ color: 0xd6a650, metalness: 1, roughness: 0.28 }), 48);
    const m = new THREE.Matrix4();
    let k = 0;
    for (let side = 0; side < 4; side++)
      for (let i = 0; i < 12; i++) {
        const s = -S * 0.42 + (i / 11) * S * 0.84;
        const rot = (side * Math.PI) / 2;
        m.makeRotationZ(rot).setPosition(new THREE.Vector3(Math.cos(rot + Math.PI / 2) * 0, 0, 0));
        const p = new THREE.Vector3(s, S / 2 + 0.018, -0.004).applyAxisAngle(new THREE.Vector3(0, 0, 1), rot);
        m.setPosition(p);
        pins.setMatrixAt(k++, m);
      }
    this.group.add(pins);
    // the die window: a square of circuitry glowing round the clock
    this.dieMat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: circuitTexture() }, uGlow: { value: 1 }, uTime: { value: 0 } },
      vertexShader: FACE_VERT,
      fragmentShader: /* glsl */ `uniform sampler2D uTex; uniform float uGlow, uTime; varying vec2 vUv;
        void main(){ float l = texture2D(uTex, vUv).r; vec2 p = vUv*2.0-1.0; float r = max(abs(p.x), abs(p.y));
          float flow = 0.6 + 0.4*sin(length(p)*30.0 - uTime*40.0);
          vec3 col = vec3(0.01,0.015,0.03) + vec3(0.2,0.45,1.3) * l * 0.55 * flow * uGlow * smoothstep(1.0, 0.85, r);
          gl_FragColor = vec4(col, 1.0); }`,
    });
    const die = new THREE.Mesh(new THREE.PlaneGeometry(S * 0.8, S * 0.8), this.dieMat);
    die.position.z = 0.0155;
    this.group.add(die);
    this.gauge = new Gauge(S * 0.3);
    this.gauge.group.position.z = 0.017;
    this.group.add(this.gauge.group);
  }
}

// ---------------------------------------------------------------- the neuron
export class Neuron {
  readonly group = new THREE.Group();
  readonly gauge: Gauge;
  readonly tree: GrowthMesh;
  readonly axon: GrowthMesh;
  readonly soma: THREE.Mesh;
  constructor() {
    const R = 0.115;
    // dendrites: a crown grown from the cell body outward and up
    const att = scatter(1800, new THREE.Box3(new THREE.Vector3(-0.34, -0.08, -0.12), new THREE.Vector3(0.34, 0.36, 0.08)), (x, y, z) => {
      const d = Math.hypot(x, y * 0.9, z * 2.2);
      return d > R * 1.25 && d < 0.34 && y > -0.08;
    }, 21);
    const roots: [number, number, number][] = [];
    for (let i = 0; i < 7; i++) {
      const a = -1.2 + (i / 6) * 2.4 + (hashN(i) - 0.5) * 0.2;
      roots.push([Math.sin(a) * R * 0.95, Math.cos(a) * R * 0.95, -0.01]);
    }
    const tr = colonize({ attractors: att, roots, influence: 0.12, kill: 0.02, step: 0.012, rTip: 0.0018, rMax: 0.012, rExp: 2.2, jitter: 0.3, seed: 4 });
    this.tree = new GrowthMesh(tr, { rings: 60 }, 7);
    this.tree.u.uSway.value = 0.2;
    this.tree.u.uEmit.value = 0.25;
    this.tree.u.uTipHeat.value = 0.4;
    this.group.add(this.tree);
    // the axon: down and away to the board, with a few terminals
    // (it swings out to the side and back, so it never crosses the labels under the cell)
    const axP = [new THREE.Vector3(0.03, -R * 0.9, -0.01), new THREE.Vector3(0.14, -0.17, -0.04), new THREE.Vector3(0.28, -0.27, -0.06), new THREE.Vector3(0.35, -0.5, -0.07), new THREE.Vector3(0.39, -0.68, -0.07)];
    const ax = pathTree(axP, { r0: 0.012, r1: 0.006, step: 0.012, twigs: 6, twigLen: 0.08, seed: 9 });
    this.axon = new GrowthMesh(ax, { rings: 70 }, 7);
    this.axon.u.uSway.value = 0.1;
    this.axon.u.uEmit.value = 0.25;
    this.axon.u.uTipHeat.value = 0.3;
    this.group.add(this.axon);
    // the cell body: an engraved ivory bead, the clock set into its face
    const g = new THREE.SphereGeometry(R, 48, 32);
    g.scale(1, 1, 0.55);
    this.soma = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xcfc3ad, roughness: 0.45, clearcoat: 0.3, sheen: 0.4 }));
    this.group.add(this.soma);
    this.gauge = new Gauge(R * 0.78);
    this.gauge.group.position.z = R * 0.55 + 0.002;
    this.gauge.u.uLine.value.setRGB(0.95, 0.88, 0.75);
    this.group.add(this.gauge.group);
  }
}

// ---------------------------------------------------------------- the whole instrument
export interface SpeedTimes {
  and: number;
  ticks: number;
  billions: number;
  fast: number;
  fires: number;
  hundred: number;
  lowball: number;
  math: number;
  reckon: number;
  ten: number;
  thousand: number;
  to: number;
}

export class Speed {
  readonly group = new THREE.Group();
  readonly chip = new Chip();
  readonly neuron = new Neuron();
  readonly labels: Text3D[] = [];
  readonly eq1: TypeLine;
  readonly eq2: TypeLine;
  readonly note: TypeLine;
  readonly result: Text3D;
  readonly resultSub: Text3D;
  /** layout: x of the two instruments, their height, and the equation rows */
  L = { x: 0.37, y: 1.05, eqY: [0.715, 0.645, 0.47] };
  private nameC: Text3D;
  private rateC: Text3D;
  private nameN: Text3D;
  private rateN: Text3D;
  constructor() {
    const S = BRIDGE.speed;
    this.group.add(this.chip.group, this.neuron.group);
    const bone = new THREE.Color(0.93, 0.9, 0.85);
    const hot = new THREE.Color(0.7, 0.85, 1.6);
    this.nameC = text3d(S.chip, { font: 'monoMed', size: 0.022, color: bone, intensity: 0.8, letterSpacing: 0.12 });
    this.rateC = text3d(S.chipRate, { font: 'display', size: 0.07, color: hot, intensity: 1.6, letterSpacing: 0.02 });
    this.nameN = text3d(S.cell, { font: 'monoMed', size: 0.022, color: bone, intensity: 0.8, letterSpacing: 0.12 });
    this.rateN = text3d(S.cellRate, { font: 'display', size: 0.07, color: new THREE.Color(1.0, 0.93, 0.8), intensity: 1.3, letterSpacing: 0.02 });
    for (const x of [this.nameC, this.rateC, this.nameN, this.rateN]) {
      this.group.add(x);
      this.labels.push(x);
    }
    const eo: TextOpts = { font: 'monoMed', size: 0.046, color: bone, intensity: 1.15 };
    this.eq1 = new TypeLine(S.eq1, eo);
    this.eq2 = new TypeLine(S.eq2, { ...eo, color: hot, intensity: 1.5 });
    this.note = new TypeLine(S.eq2note, { ...eo, size: 0.026, color: hot, intensity: 1.1 });
    this.group.add(this.eq1, this.eq2, this.note);
    this.result = text3d(S.result, { font: 'display', size: 0.18, color: new THREE.Color(0.85, 0.93, 1.0), intensity: 2.2, anchorX: 'right' });
    this.resultSub = text3d(S.resultSub, { font: 'display', size: 0.18, color: new THREE.Color(0.35, 0.6, 1.0), intensity: 2.6, anchorX: 'left' });
    this.group.add(this.result, this.resultSub);
  }

  /** lay the parts out (landscape: side by side; portrait: closer, smaller) */
  layout(P: boolean) {
    const L = this.L;
    L.x = P ? 0.26 : 0.37;
    const k = P ? 0.78 : 1;
    // the chip reads first (screen left), the neuron second (screen right)
    this.chip.group.position.set(-L.x, L.y, 0);
    this.chip.group.scale.setScalar(k);
    this.neuron.group.position.set(L.x, L.y + 0.01, 0);
    this.neuron.group.scale.setScalar(k);
    this.nameC.position.set(-L.x, L.y - 0.19 * k, 0.02);
    this.rateC.position.set(-L.x, L.y - 0.245 * k, 0.02);
    this.nameN.position.set(L.x, L.y - 0.19 * k, 0.02);
    this.rateN.position.set(L.x, L.y - 0.245 * k, 0.02);
    for (const l of this.labels) l.scale.setScalar(k);
    // the division: centred lines (the second line is "÷ 1,000" with its note after it)
    const ek = P ? 0.72 : 1;
    this.eq1.scale.setScalar(ek);
    this.eq2.scale.setScalar(ek);
    this.note.scale.setScalar(ek);
    this.eq1.centre();
    this.eq1.position.set(0, L.eqY[0], 0.08);
    const w2 = this.eq2.width + 0.04 + this.note.width;
    this.eq2.text.position.x = 0;
    this.note.text.position.x = 0;
    this.eq2.position.set((-w2 / 2) * ek, L.eqY[1], 0.08);
    this.note.position.set((-w2 / 2 + this.eq2.width + 0.04) * ek, L.eqY[1] - 0.004, 0.08);
    this.result.position.set(0.0, L.eqY[2], 0.12);
    this.resultSub.position.set(0.04, L.eqY[2], 0.12);
    this.result.scale.setScalar(P ? 0.62 : 1);
    this.resultSub.scale.setScalar(P ? 0.62 : 1);
    if (P) this.resultSub.position.x = 0.025;
  }

  update(t: number, T: SpeedTimes, P: boolean) {
    this.layout(P);
    const on = smooth(seg(t, T.and - 0.3, T.and + 0.25));
    // the chip: its clock is a blur from the first beat it appears
    const blur = smooth(seg(t, T.and, T.ticks + 0.2));
    this.chip.gauge.update({ t, blur, glow: on * (0.7 + 0.5 * hit(t, T.billions, 0.5)), on, flash: 0.6 * hit(t, T.billions, 0.2) });
    this.chip.dieMat.uniforms.uGlow.value = on * (0.6 + 0.6 * blur);
    this.chip.dieMat.uniforms.uTime.value = t;
    this.chip.group.visible = on > 0.001;
    // the neuron: one tick per spike, 100 a second, so its hand sweeps once a second
    const nOn = smooth(seg(t, T.and - 0.2, T.fast + 0.2));
    const run = t > T.fires ? (t - T.fires) * Math.PI * 2 : 0;
    this.neuron.gauge.update({ t, ang: run, trail: t > T.fires ? 0.12 : 0, glow: nOn, on: nOn, flash: 0.4 * hit(t, T.hundred, 0.2) });
    for (const g of [this.neuron.tree, this.neuron.axon]) {
      g.u.uTime.value = t;
      g.u.uDim.value = 0.25 + 0.75 * nOn;
      g.u.uSignal.value = t > T.fires ? 1.2 : 0.2;
    }
    this.neuron.group.visible = nOn > 0.001;
    // the labels light on their words
    const lab = (x: Text3D, a: number) => {
      x.fillOpacity = a;
      x.visible = a > 0.01;
    };
    lab(this.nameC, on);
    lab(this.rateC, smooth(seg(t, T.billions - 0.1, T.billions + 0.25)));
    lab(this.nameN, nOn);
    lab(this.rateN, smooth(seg(t, T.hundred - 0.1, T.hundred + 0.25)));
    // (the rates land with a flash of light, not a scale pop: a scale change under the shutter doubles the glyphs)
    (this.rateC as Text3D & { color: THREE.Color }).color = new THREE.Color(0.7, 0.85, 1.6).multiplyScalar(1.6 + 2.5 * hit(t, T.billions, 0.2));
    (this.rateN as Text3D & { color: THREE.Color }).color = new THREE.Color(1.0, 0.93, 0.8).multiplyScalar(1.3 + 2.5 * hit(t, T.hundred, 0.2));
    // the division writes itself: line 1 on "Lowball", the handicap on "math", the answer on "ten thousand"
    this.eq1.reveal(seg(t, T.lowball, T.lowball + 0.55), t);
    this.eq2.reveal(seg(t, T.math, T.math + 0.2), t);
    this.note.reveal(seg(t, T.math + 0.22, T.reckon + 0.25), t);
    const r = seg(t, T.ten - 0.02, T.ten + 0.16);
    const s = r <= 0 ? 0 : easeOutBack(r, 2.2);
    this.result.visible = this.resultSub.visible = r > 0;
    this.result.scale.multiplyScalar(Math.max(0.001, s) * (1 + 0.6 * (1 - r)));
    this.resultSub.scale.multiplyScalar(Math.max(0.001, s) * (1 + 0.6 * (1 - r)));
    const fl = hit(t, T.ten, 0.3);
    (this.result as Text3D & { color: THREE.Color }).color = new THREE.Color(0.85, 0.93, 1.0).multiplyScalar(SUM_HOLD.main + SUM_HOLD.flash * fl);
    (this.resultSub as Text3D & { color: THREE.Color }).color = new THREE.Color(0.35, 0.6, 1.0).multiplyScalar(SUM_HOLD.sub + SUM_HOLD.flash * fl);
    // once the answer lands, the working above it dims
    const dimW = 1 - 0.6 * smooth(seg(t, T.ten, T.ten + 0.35));
    this.eq1.text.fillOpacity = dimW;
    this.eq2.text.fillOpacity = dimW;
    this.note.text.fillOpacity = dimW;
    void easeOutExpo;
  }

  /** world anchors for the camera */
  anchors() {
    const w = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
    this.group.updateMatrixWorld(true);
    return { chip: w(this.chip.group), neuron: w(this.neuron.group), eq: w(this.eq1).add(new THREE.Vector3(0, -0.08, 0)) };
  }
}
