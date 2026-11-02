import * as THREE from 'three';
import { Art, BOOK, POPUP_GLSL, SHADOW_OUT, animUniforms, flatPhase, type LeafPose, type PopupU } from '../../../heroes/popup.ts';
import { hash } from '../../../kit/anim.ts';

/**
 * PAGE 4 · NOW · "Humanity was on the brink of building a mind smarter than itself."
 *
 * The mind is a paper-engineered pop-up like the pages before it: three concertina strips (pleated paper, folded
 * flat into thin pads behind the chip while the page is blank), each cut as a column that tapers a little as it
 * climbs under a crown in two halves (a brain seen from the front), printed with an engraved neural tree that grows
 * out of circuit traces at the foot. A strip is never wider higher up, so its folded pleats always lie inside the
 * open pleat under them (no flanges sticking out sideways). From "Humanity" they unfold upward pleat by pleat (the
 * front strip first, the back one last and tallest), lit from inside by the mind's own light, which shines through
 * the paper; signals climb the printed wiring from the chip out into the branches (only the crisp printed lines
 * light). On "smarter" the back strip surges past the ghost of the city; on "itself" it stops with its last pleats
 * still folded on top: unfinished. As the book closes they fold flat again.
 *
 * Edit here: MIND (the pleat size, how far a pleat leans open and folded, each strip's place, length, foot width,
 * how fast it follows the mind's height, its wash; the taper and crown of the cut; the hatch tone and fineness; the
 * share of tips with a synapse knot), MIND_LIGHT (the signals' spacing, speed and halo; the light through the paper
 * and how much the ink blocks it).
 * The height over time is the lattice's `heightAt()` (bridge-lattice.ts), keyed to the sung words.
 */

export const MIND = {
  /** one pleat's height (page units) */
  pleat: 0.095,
  /** a pleat's lean from upright when unfolded, and when folded flat (rad) */
  open: 0.22,
  closed: 1.562,
  /** s: distance from the spine of each strip's foot (the chip is at 1.18, in front of them all; the pleats fold
   *  toward the spine, so a strip takes s - pleat .. s); n: pleats; w: width at the foot; follow: its height = the
   *  mind's x this */
  strips: [
    { s: 0.69, n: 25, w: 1.0, follow: 1.0, wash: '#9fb4cc', seed: 3 },
    { s: 0.86, n: 16, w: 0.8, follow: 1.12, wash: '#b4c4d4', seed: 2 },
    { s: 1.03, n: 10, w: 0.62, follow: 1.3, wash: '#c6cfd6', seed: 1 },
  ],
  /** the cut: how much narrower the top is than the foot (never wider anywhere up the strip, so a folded pleat
   *  always lies inside the open pleat under it), and the lobed crown's height (page units) */
  taper: 0.3,
  crown: 0.2,
  /** the print: hatch tone at the foot, a third of the way up, at the top; hatch lines per page unit */
  tone: [0.22, 0.12, 0.06],
  freq: 150,
  /** the share of the neural tree's tips that end in a synapse knot */
  knots: 0.4,
  /** how strongly the print shows on the folded pads (0..1 of the open pleats' ink, in its colour and in the shadow it
   *  casts in the light through the paper): the light from the open pleats under a pad comes up through several
   *  layers of paper, diffused, so its tree reads as a soft grey print, not black scribbles on the lit column */
  foldInk: 0.45,
  /** print resolution (px per page unit) */
  ppu: 460,
};

/** how far under the closing leaf the strips keep their tops (page units) */
const MIND_CLEAR = 0.06;

export const MIND_LIGHT = {
  /** signal colour (the lattice's blue) and strength */
  sig: new THREE.Color(0.24, 0.48, 1.0),
  sigGain: 0.85,
  /** signals: pulses per page unit of wiring, and how fast they climb (page units per clock unit; the clock speeds
   *  up as the mind grows); a soft halo round a lit wire (0 = only the printed line lights) */
  sigSpace: 1.3,
  sigSpeed: 0.38,
  halo: 0.12,
  /** light from inside shining through the paper; how much of it the printed ink blocks */
  through: 0.8,
  trans: 0.46,
  inkBlock: 0.9,
};

type Tex2 = { ink: THREE.Texture; wash: THREE.Texture; phase: THREE.Texture; dMax: number };

/** the glow mask (the wash's alpha) carries each wire's distance from the chip along the wiring, so a signal
 *  travels the printed lines from the foot up: 0 = no wire, WIRE0..1 = 0..dMax */
const WIRE0 = 0.2;

/** the strip's print: a cut column that tapers a little as it climbs under a lobed crown (two halves, like a brain
 *  seen from the front), an engraved neural tree rising from circuit traces at its foot, synapse knots at the
 *  branch tips; the wiring also goes into the glow mask with its distance along the wiring */
function mindArt(w: number, len: number, seed: number, wash: string): Tex2 {
  const art = new Art(w, len, MIND.ppu, 0.25);
  const cx = w / 2;
  const C = MIND.crown;
  // sides nearly straight at the foot, curving in toward the crown (an ogive: never wider higher up)
  const hw = (y: number) => (w / 2) * (1 - MIND.taper * Math.pow(Math.min(1, Math.max(0, y / (len - C))), 1.7));
  const top = hw(len - C);
  // the crown, u = 0..1 across: a rounded dome in two halves (the fissure notched in the middle, like a brain
  // seen from the front), its edge gently scalloped by the folds of the cortex
  const crown = (u: number) => {
    const x = 2 * u - 1;
    const dome = Math.pow(Math.max(0, 1 - x * x), 0.42);
    const halves = 0.8 + 0.2 * Math.pow(Math.abs(Math.sin(Math.PI * 2 * u)), 0.6);
    const gyri = 1 - 0.06 * (1 - Math.pow(Math.abs(Math.sin(Math.PI * 7 * u + seed)), 0.5));
    const fiss = 1 - 0.3 * Math.exp(-Math.pow(x / 0.035, 2));
    return len - C + C * dome * halves * gyri * fiss;
  };
  const out = new Path2D();
  out.moveTo(cx - hw(0), 0);
  for (let y = 0; y <= len - C; y += 0.01) out.lineTo(cx - hw(y), y);
  for (let u = 0; u <= 1.0001; u += 0.005) out.lineTo(cx - top + 2 * top * u, crown(u));
  for (let y = len - C; y >= 0; y -= 0.01) out.lineTo(cx + hw(y), y);
  out.closePath();
  art.shape(out, {
    alpha: 1,
    tone: (c) => {
      const g = c.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, Art.g(MIND.tone[0]));
      g.addColorStop(0.35, Art.g(MIND.tone[1]));
      g.addColorStop(1, Art.g(MIND.tone[2]));
      return g;
    },
    angle: Math.PI / 2 - 0.12,
    wash,
  });
  art.line(out, 0.004, 0.9);
  // the wiring: collect every segment with its distance along the wiring, then draw (the mask needs the longest)
  type Seg = { p: Path2D; wd: number; ink: number; a: [number, number]; b: [number, number]; d0: number; d1: number };
  const segs: Seg[] = [];
  const knots: { p: Path2D; d: number; fill: boolean }[] = [];
  // circuit traces at the foot: lines up from the bottom edge with 45-degree jogs, ending in pads
  const nTr = Math.max(4, Math.round((hw(0) * 2) / 0.04));
  for (let i = 0; i < nTr; i++) {
    const x0 = cx - hw(0) + (i + 0.5) * ((hw(0) * 2) / nTr);
    const y1 = 0.06 + hash(i * 3.7 + seed) * 0.12;
    const jog = (x0 - cx) * (0.2 + 0.3 * hash(i * 1.3 + seed));
    const pts: [number, number][] = [[x0, 0], [x0, y1], [x0 - jog, y1 + Math.abs(jog)], [x0 - jog, y1 + Math.abs(jog) + 0.04]];
    let d = 0;
    for (let k = 0; k < 3; k++) {
      const [ax, ay] = pts[k];
      const [bx, by] = pts[k + 1];
      const l = Math.hypot(bx - ax, by - ay);
      if (l < 1e-4) continue;
      const p = new Path2D();
      p.moveTo(ax, ay);
      p.lineTo(bx, by);
      segs.push({ p, wd: 0.006, ink: 0.95, a: [ax, ay], b: [bx, by], d0: d, d1: d + l });
      d += l;
    }
    const [px, py] = pts[3];
    const pad = new Path2D();
    pad.rect(px - 0.009, py, 0.018, 0.018);
    knots.push({ p: pad, d, fill: true });
  }
  // the neural tree: a trunk from the chip's traces, branching as it climbs, knots at the tips
  const yMax = len - C * 0.7;
  const branch = (x: number, y: number, ang: number, l: number, wd: number, depth: number, d0: number) => {
    // a branch that would climb past the crown ends early, at its own height under it (no band of tips)
    const yCap = yMax - 0.14 * hash(x * 53 + y * 29 + seed);
    if (y >= yCap - 0.02) return;
    const room = Math.sin(ang) > 1e-3 ? (yCap - y) / Math.sin(ang) : l;
    if (room < l) {
      l = room;
      depth = 0;
    }
    const x1 = x + Math.cos(ang) * l;
    const y1 = y + Math.sin(ang) * l;
    if (Math.abs(x1 - cx) > hw(y1) - 0.035) return;
    const p = new Path2D();
    p.moveTo(x, y);
    const bend = (hash(x * 91 + y * 37 + seed) - 0.5) * 0.4 * l;
    p.quadraticCurveTo((x + x1) / 2 + bend, (y + y1) / 2, x1, y1);
    const d1 = d0 + Math.hypot(x1 - x, y1 - y);
    segs.push({ p, wd, ink: 1, a: [x, y], b: [x1, y1], d0, d1 });
    if (depth <= 0 || l < 0.05) {
      // a synapse knot on some of the tips (all of them crowd into a band of beads)
      if (hash(x1 * 13 + y1 * 7 + seed) < MIND.knots) {
        const k = new Path2D();
        k.arc(x1, y1, 0.006 + 0.004 * hash(x1 * 13 + seed), 0, Math.PI * 2);
        knots.push({ p: k, d: d1, fill: true });
      }
      return;
    }
    const n = hash(x1 * 7 + y1 * 3 + seed) > 0.4 ? 2 : 3;
    for (let j = 0; j < n; j++) {
      const da = (j - (n - 1) / 2) * (0.42 + 0.2 * hash(j + x1 * 11)) + (hash(y1 * 17 + j) - 0.5) * 0.25;
      branch(x1, y1, ang + da, l * (0.72 + 0.12 * hash(j * 5 + y1)), wd * 0.72, depth - 1, d1);
    }
  };
  branch(cx, 0.12, Math.PI / 2, len * 0.2, 0.016, 6 + (len > 1.5 ? 1 : 0), 0.12);
  // the dendrite crowns of neighbours: smaller trees beside the trunk
  for (const side of [-1, 1]) branch(cx + side * hw(0) * 0.5, 0.3, Math.PI / 2 + side * -0.2, len * 0.13, 0.009, 5, 0.3);
  const dMax = Math.max(0.1, ...segs.map((q) => q.d1), ...knots.map((q) => q.d));
  const enc = (d: number) => Art.g(WIRE0 + (1 - WIRE0) * Math.min(1, d / dMax));
  const glow = art.anim;
  for (const q of segs) {
    art.line(q.p, q.wd, q.ink);
    const g = glow.createLinearGradient(q.a[0], q.a[1], q.b[0], q.b[1]);
    g.addColorStop(0, enc(q.d0));
    g.addColorStop(1, enc(q.d1));
    glow.strokeStyle = g;
    glow.lineWidth = Math.max(q.wd * 2.4, 0.026);
    glow.stroke(q.p);
  }
  for (const q of knots) {
    art.ink(q.p, 0.95);
    glow.fillStyle = enc(q.d);
    glow.fill(q.p);
    glow.lineWidth = 0.02;
    glow.strokeStyle = enc(q.d);
    glow.stroke(q.p);
  }
  art.blurWash(1);
  return { ...art.build(), dMax };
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
        uFreq: { value: MIND.freq },
        uDMax: { value: tex.dMax },
        uSigSpace: { value: MIND_LIGHT.sigSpace },
        uSigSpeed: { value: MIND_LIGHT.sigSpeed },
        uHalo: { value: MIND_LIGHT.halo },
        uInkBlock: { value: MIND_LIGHT.inkBlock },
        uTrans: { value: MIND_LIGHT.trans },
        uInkCol: { value: new THREE.Color(0.035, 0.05, 0.08) },
        uFoldInk: { value: MIND.foldInk },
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
        uniform float uDMax, uSigSpace, uSigSpeed, uHalo, uInkBlock, uFoldInk;
        uniform vec3 uX, uUp, uInkCol, uSig;
        varying vec3 vW; varying vec3 vN; varying vec2 vUV; varying float vK;
        ${POPUP_GLSL}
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
          // built: this pleat is unfolded (1) or still folded in the pad on top (0); the pad's print is softer
          float built = 1.0 - smoothstep(uF - 0.8, uF + 0.2, vK + 0.5);
          float inkK = 0.94 * mix(uFoldInk, 1.0, built);
          vec3 alb = front ? mix(washMix(paper, Wc.rgb, pc), uInkCol, ink * inkK) : paper * vec3(0.92, 0.91, 0.9) * (1.0 - 0.12 * ink);
          float h = paperH(pc) - ink * 0.0004;
          vec3 n = bumpN(vW, n0, h);
          vec3 tAlb = paper * paper * mix(vec3(1.0), Wc.rgb, 0.8) * (1.0 - (I.b * uInkBlock + eng * 0.5) * mix(uFoldInk, 1.0, built)) * 1.15;
          vec3 col = paperShade(vW, n, V, alb, uTrans, tAlb, 0.03 + 0.05 * ink);
          // the mind's own light, behind this paper, shines through it: the print shows in silhouette
          col += tAlb * glowAt(vW, -n) * uTrans * uThrough * uPaperGain;
          // signals racing up the printed wiring of the unfolded pleats (the folded ones stay dark): the glow mask
          // holds each wire's distance from the chip along the wiring, so a pulse climbs the printed lines from the
          // foot out into the branches; only the crisp printed line lights, with a faint halo
          float am = Wc.a;
          float onWire = smoothstep(${(WIRE0 * 0.5).toFixed(3)}, ${WIRE0.toFixed(3)}, am);
          float wire = I.b * onWire;
          float dw = max(am - ${WIRE0.toFixed(3)}, 0.0) / ${(1 - WIRE0).toFixed(3)} * uDMax;
          float s1 = fract((dw - uClock * uSigSpeed) * uSigSpace);
          float s2 = fract((dw - uClock * uSigSpeed * 1.04) * uSigSpace * 1.6 + 0.37);
          float pulse = exp(-pow((s1 - 0.5) / 0.03, 2.0)) + 0.6 * exp(-pow((s2 - 0.5) / 0.022, 2.0));
          float tip = smoothstep(uF - 2.5, uF - 0.3, vK + 0.5) * built;
          float fl = 1.0 + uStop * tip * 0.7 * sin(uTime * 31.0 + vK * 5.0);
          float lit = wire * (0.18 + 2.0 * pulse + 0.9 * tip) + uHalo * onWire * (pulse + 0.3 * tip);
          col += uSig * built * lit * fl * (front ? 1.0 : 0.35);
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
