import * as THREE from 'three';
import { Art, BOOK, POPUP_GLSL, SHADOW_OUT, animUniforms, flatPhase, type LeafPose, type PopupU } from '../../../heroes/popup.ts';
import { hash } from '../../../kit/anim.ts';

/**
 * PAGE 4 · NOW · "Humanity was on the brink of building a mind smarter than itself."
 *
 * The mind is a paper-engineered pop-up like the pages before it: three concertina strips (pleated paper, folded
 * flat into thin pads behind the chip while the page is blank), printed with an engraved neural tree that grows out
 * of circuit traces at the foot. From "Humanity" they unfold upward pleat by pleat (front strip first, the back one
 * last and tallest), lit from inside by the mind's own light, which shines through the paper and races up the
 * printed wiring as signals. On "smarter" the back strip surges past the ghost of the city; on "itself" it stops
 * with its last pleats still folded on top: unfinished. As the book closes they fold flat again.
 *
 * Edit here: MIND (the pleat size, how far a pleat leans open and folded, each strip's place, length, width, how fast
 * it follows the mind's height, its wash), MIND_LIGHT (the signals and the light through the paper).
 * The height over time is the lattice's `heightAt()` (bridge-lattice.ts), keyed to the sung words.
 */

export const MIND = {
  /** one pleat's height (page units) */
  pleat: 0.095,
  /** a pleat's lean from upright when unfolded, and when folded flat (rad) */
  open: 0.22,
  closed: 1.562,
  /** s: distance from the spine of each strip's foot (the chip is at 1.18, in front of them all; the pleats fold
   *  toward the spine, so a strip takes s - pleat .. s); n: pleats; w: width; follow: its height = the mind's x this */
  strips: [
    { s: 0.69, n: 25, w: 1.06, follow: 1.0, wash: '#9fb4cc', seed: 3 },
    { s: 0.86, n: 16, w: 0.86, follow: 1.12, wash: '#b4c4d4', seed: 2 },
    { s: 1.03, n: 10, w: 0.66, follow: 1.3, wash: '#c6cfd6', seed: 1 },
  ],
  /** print resolution (px per page unit) */
  ppu: 460,
};

/** how far under the closing leaf the strips keep their tops (page units) */
const MIND_CLEAR = 0.06;

export const MIND_LIGHT = {
  /** signal colour (the lattice's blue) and strength */
  sig: new THREE.Color(0.24, 0.48, 1.0),
  sigGain: 1.0,
  /** light from inside shining through the paper */
  through: 0.8,
  trans: 0.46,
};

type Tex2 = { ink: THREE.Texture; wash: THREE.Texture; phase: THREE.Texture };

/** the strip's print: a cut silhouette that widens into a lobed crown, an engraved neural tree rising from circuit
 *  traces at its foot, synapse knots at the branch tips; the wiring also goes into the glow mask (the anim channel) */
function mindArt(w: number, len: number, seed: number, wash: string): Tex2 {
  const art = new Art(w, len, MIND.ppu, 0.25);
  const cx = w / 2;
  const hw = (y: number) => {
    const f = y / len;
    return (w / 2) * (0.42 + 0.52 * Math.pow(f, 0.7)) * (1 + 0.07 * Math.sin(f * 15 + seed) + 0.04 * Math.sin(f * 37 + seed * 3));
  };
  // outline: up the left side, a crown of lobes across the top, down the right
  const crown = (u: number) => {
    const lobes = 3 + (seed % 2);
    return len - 0.06 - 0.05 * Math.pow(Math.abs(Math.sin(u * Math.PI * lobes)), 0.6) - 0.06 * Math.pow(Math.abs(u - 0.5) * 2, 2);
  };
  const out = new Path2D();
  out.moveTo(cx - hw(0), 0);
  for (let y = 0; y <= len - 0.12; y += 0.01) out.lineTo(cx - hw(y), y);
  const top = hw(len - 0.12);
  for (let u = 0; u <= 1.0001; u += 0.02) out.lineTo(cx - top + 2 * top * u, crown(u));
  for (let y = len - 0.12; y >= 0; y -= 0.01) out.lineTo(cx + hw(y), y);
  out.closePath();
  art.shape(out, {
    alpha: 1,
    tone: (c) => {
      const g = c.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, Art.g(0.4));
      g.addColorStop(0.35, Art.g(0.2));
      g.addColorStop(1, Art.g(0.1));
      return g;
    },
    angle: Math.PI / 2 - 0.12,
    wash,
  });
  art.line(out, 0.004, 0.9);
  const glow = art.anim;
  glow.strokeStyle = '#fff';
  glow.fillStyle = '#fff';
  const stroke = (p: Path2D, wd: number, ink = 1) => {
    art.line(p, wd, ink);
    glow.lineWidth = wd * 2.4;
    glow.stroke(p);
  };
  // circuit traces at the foot: lines up from the bottom edge with 45-degree jogs, ending in pads
  const nTr = Math.max(4, Math.round(hw(0) * 2 / 0.035));
  for (let i = 0; i < nTr; i++) {
    const x0 = cx - hw(0) + (i + 0.5) * ((hw(0) * 2) / nTr);
    const y1 = 0.08 + hash(i * 3.7 + seed) * 0.16;
    const jog = (x0 - cx) * (0.3 + 0.4 * hash(i * 1.3 + seed));
    const p = new Path2D();
    p.moveTo(x0, 0);
    p.lineTo(x0, y1);
    p.lineTo(x0 - jog, y1 + Math.abs(jog));
    p.lineTo(x0 - jog, y1 + Math.abs(jog) + 0.04);
    stroke(p, 0.006, 0.95);
    const pad = new Path2D();
    pad.rect(x0 - jog - 0.009, y1 + Math.abs(jog) + 0.04, 0.018, 0.018);
    art.ink(pad, 0.95);
    glow.fill(pad);
  }
  // the neural tree: a trunk from the chip's traces, branching as it climbs, knots at the tips
  const branch = (x: number, y: number, ang: number, l: number, wd: number, depth: number) => {
    const x1 = x + Math.cos(ang) * l;
    const y1 = Math.min(len - 0.1, y + Math.sin(ang) * l);
    if (Math.abs(x1 - cx) > hw(y1) - 0.03) return;
    const p = new Path2D();
    p.moveTo(x, y);
    const bend = (hash(x * 91 + y * 37 + seed) - 0.5) * 0.4 * l;
    p.quadraticCurveTo((x + x1) / 2 + bend, (y + y1) / 2, x1, y1);
    stroke(p, wd, 1);
    if (depth <= 0 || l < 0.05) {
      const k = new Path2D();
      k.arc(x1, y1, 0.008 + 0.006 * hash(x1 * 13 + seed), 0, Math.PI * 2);
      art.ink(k, 1);
      glow.fill(k);
      return;
    }
    const n = hash(x1 * 7 + y1 * 3 + seed) > 0.4 ? 2 : 3;
    for (let j = 0; j < n; j++) {
      const da = (j - (n - 1) / 2) * (0.42 + 0.2 * hash(j + x1 * 11)) + (hash(y1 * 17 + j) - 0.5) * 0.25;
      branch(x1, y1, ang + da, l * (0.72 + 0.12 * hash(j * 5 + y1)), wd * 0.72, depth - 1);
    }
  };
  branch(cx, 0.12, Math.PI / 2, len * 0.2, 0.016, 6 + (len > 1.5 ? 1 : 0));
  // the dendrite crowns of neighbours: smaller trees beside the trunk
  for (const side of [-1, 1]) branch(cx + side * hw(0) * 0.55, 0.3, Math.PI / 2 + side * -0.25, len * 0.13, 0.009, 5);
  art.blurWash(1);
  return art.build();
}

/** a strip of n pleats, each its own quad grid (x across 0..1, k = the pleat, v = 0 at its foot, 1 at its top) */
function pleatGeometry(n: number, nx = 14) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let k = 0; k < n; k++) {
    const b = pos.length / 3;
    for (let r = 0; r < 2; r++) for (let i = 0; i <= nx; i++) pos.push(i / nx, k, r);
    for (let i = 0; i < nx; i++) {
      const a0 = b + i;
      const c0 = b + nx + 1 + i;
      idx.push(a0, a0 + 1, c0 + 1, a0, c0 + 1, c0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

class Strip {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly len: number;
  constructor(U: PopupU, readonly def: (typeof MIND.strips)[number]) {
    this.len = def.n * MIND.pleat;
    const tex = mindArt(def.w, this.len, def.seed, def.wash);
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        ...U,
        ...animUniforms(),
        uO: { value: new THREE.Vector3() },
        uX: { value: new THREE.Vector3(1, 0, 0) },
        uUp: { value: new THREE.Vector3(0, 1, 0) },
        uD: { value: new THREE.Vector3(0, 0, -1) },
        uW: { value: def.w },
        uA: { value: MIND.pleat },
        uF: { value: 0 },
        uOpen: { value: MIND.open },
        uClosed: { value: MIND.closed },
        uSize: { value: new THREE.Vector2(def.w, this.len) },
        uInk: { value: tex.ink },
        uWash: { value: tex.wash },
        uPh: { value: tex.phase ?? flatPhase() },
        uFreq: { value: 96 },
        uTrans: { value: MIND_LIGHT.trans },
        uInkCol: { value: new THREE.Color(0.035, 0.05, 0.08) },
        uSig: { value: new THREE.Color() },
        uClock: { value: 0 },
        uStop: { value: 0 },
        uThrough: { value: MIND_LIGHT.through },
      },
      vertexShader: /* glsl */ `
        uniform vec3 uO, uX, uUp, uD; uniform float uW, uA, uF, uOpen, uClosed;
        uniform vec2 uSize;
        varying vec3 vW; varying vec3 vN; varying vec2 vUV; varying float vK;
        float psiAt(float k){ return mix(uOpen, uClosed, smoothstep(uF - 0.7, uF + 0.7, k + 0.5)); }
        void main(){
          float k = position.y;
          float v = position.z * uA;
          // the pleats zig-zag: the first leans toward the spine (uD), the next back, and so on
          float y = 0.0, z = 0.0;
          for(int i = 0; i < 40; i++){
            if(float(i) >= k) break;
            float ps = psiAt(float(i));
            float d = mod(float(i), 2.0) < 0.5 ? 1.0 : -1.0;
            y += uA * cos(ps); z += d * uA * sin(ps);
          }
          float ps = psiAt(k);
          float d = mod(k, 2.0) < 0.5 ? 1.0 : -1.0;
          y += v * cos(ps); z += d * v * sin(ps);
          vec3 X = normalize(uX), Up = normalize(uUp), D = normalize(uD);
          vec3 p = uO + X * ((position.x - 0.5) * uW) + Up * y + D * z;
          vW = p;
          vN = normalize(-D * cos(ps) + Up * d * sin(ps));
          vUV = vec2(position.x, (k * uA + v) / uSize.y);
          vK = k;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uInk, uWash, uPh; uniform vec2 uSize; uniform float uFreq, uTrans, uF, uClock, uStop, uThrough;
        uniform vec3 uX, uUp, uInkCol, uSig;
        varying vec3 vW; varying vec3 vN; varying vec2 vUV; varying float vK;
        ${POPUP_GLSL}
        float h11(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
        void main(){
          vec2 tuv = vec2(vUV.x, 1.0 - vUV.y);
          vec4 I = texture2D(uInk, tuv);
          float a = I.a;
          if(a < 0.5) discard;
          ${SHADOW_OUT}
          vec2 pc = vUV * uSize;
          vec3 n0 = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          bool front = dot(n0, V) > 0.0;
          if(!front) n0 = -n0;
          vec4 Wc = texture2D(uWash, tuv);
          float ph = texture2D(uPh, tuv).r;
          float eng = engr(pc, I.r, ph, uFreq);
          float ink = max(eng, I.b);
          vec3 paper = vec3(0.76, 0.722, 0.645) * (0.95 + 0.07 * fbm3(vec3(pc * 1.7, 5.0)));
          vec3 alb = front ? mix(washMix(paper, Wc.rgb, pc), uInkCol, ink * 0.94) : paper * vec3(0.92, 0.91, 0.9) * (1.0 - 0.12 * ink);
          float h = paperH(pc) - ink * 0.0004;
          vec3 n = bumpN(vW, n0, h);
          vec3 tAlb = paper * paper * mix(vec3(1.0), Wc.rgb, 0.8) * (1.0 - I.b * 0.75 - eng * 0.5) * 1.15;
          vec3 col = paperShade(vW, n, V, alb, uTrans, tAlb, 0.03 + 0.05 * ink);
          // the mind's own light, behind this paper, shines through it: the print shows in silhouette
          col += tAlb * glowAt(vW, -n) * uTrans * uThrough * uPaperGain;
          // signals racing up the printed wiring of the unfolded pleats (the folded ones stay dark)
          float built = 1.0 - smoothstep(uF - 0.8, uF + 0.2, vK + 0.5);
          float lane = floor(pc.x * 9.0);
          float s1 = fract(pc.y * 1.3 - uClock * 0.5 + h11(lane));
          float s2 = fract(pc.y * 2.1 - uClock * 0.83 + h11(lane + 17.0));
          float pulse = exp(-pow((s1 - 0.5) / 0.03, 2.0)) + 0.6 * exp(-pow((s2 - 0.5) / 0.02, 2.0));
          float tip = smoothstep(uF - 2.5, uF - 0.3, vK + 0.5) * built;
          float fl = 1.0 + uStop * tip * 0.7 * sin(uTime * 31.0 + vK * 5.0);
          col += uSig * Wc.a * built * (0.18 + 2.0 * pulse + 0.9 * tip) * fl * (front ? 1.0 : 0.35);
          // the cut edge catches the lamp as a hairline
          float edge = 1.0 - smoothstep(0.0, 1.6, (a - 0.5) / max(fwidth(a), 1e-4));
          vec3 L; vec3 E = lampAt(vW, L);
          col += paper * edge * (E * 0.35 + uRimCol * 0.5 + uAmb * 4.0) * uPaperGain;
          gl_FragColor = vec4(fogMix(col, vW), 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(pleatGeometry(def.n), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.layers.enable(1);
  }
}

export class PaperMind {
  readonly group = new THREE.Group();
  readonly strips: Strip[];
  constructor(U: PopupU) {
    this.strips = MIND.strips.map((d) => new Strip(U, d));
    for (const s of this.strips) this.group.add(s.mesh);
  }
  /** o: the page's open fraction; h: the mind's height now (lattice heightAt); clock: its firing clock; stop: 0..1 after "itself"; lit: the signals' strength */
  update(o: number, pose: LeafPose, h: number, clock: number, stop: number, lit: number) {
    const vis = o > 0.002;
    this.group.visible = vis;
    const back = this.strips[0];
    if (!vis) return { h: 0, top: new THREE.Vector3(), base: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };
    // they stand from the page's face; as the book closes, each strip folds down just under the closing leaf
    // (the leaf's plane over a strip at s stands s * tan(angle) above the page), flat by the time it lands
    const ang = o * BOOK.BETA;
    const under = (s: number) => (ang >= Math.PI / 2 - 1e-3 ? Infinity : Math.max(0, (s - MIND.pleat) * Math.tan(ang) - MIND_CLEAR));
    let top = new THREE.Vector3();
    let base = new THREE.Vector3();
    let up = new THREE.Vector3(0, 1, 0);
    let hb = 0;
    const cos0 = Math.cos(MIND.open);
    for (const s of this.strips) {
      const f = pose.frame(0, s.def.s);
      const u = s.mat.uniforms;
      const O = f.P.clone().addScaledVector(f.N, 0.0015);
      u.uO.value.copy(O);
      u.uX.value.set(1, 0, 0);
      u.uUp.value.copy(f.N);
      u.uD.value.copy(f.T).negate();
      const hh = Math.min(s.def.n * MIND.pleat * cos0, h * s.def.follow, under(s.def.s));
      u.uF.value = hh / (MIND.pleat * cos0);
      u.uClock.value = clock;
      u.uStop.value = stop;
      (u.uSig.value as THREE.Color).copy(MIND_LIGHT.sig).multiplyScalar(MIND_LIGHT.sigGain * lit);
      if (s === back) {
        hb = hh;
        base = O.clone();
        up = f.N.clone();
        top = O.clone().addScaledVector(f.N, hh);
      }
    }
    return { h: hb, top, base, up };
  }
}
