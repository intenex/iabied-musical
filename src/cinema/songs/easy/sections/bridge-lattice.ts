import * as THREE from 'three';
import { POPUP_GLSL, SHADOW_OUT, type LeafPose, type PopupU } from '../../../heroes/popup.ts';
import { clamp01, hash, seg, smooth } from '../../../kit/anim.ts';
import type { BT } from './bridge-time.ts';

/**
 * PAGE 4 · NOW · "Humanity was on the brink of building a mind smarter than
 * itself." A blank page. A chip lies on it; its die lights (the single point
 * of light), then a lattice of light builds itself upward out of it: a
 * scaffold of glowing struts and nodes growing along a front (breadth-first
 * from the seed, biased upward), white-hot where it is being built. On
 * "smarter" it surges past the height of the city from the page before; on
 * "itself" it stops, unfinished, its top struts half drawn. It is a pop-up
 * like the others: as the book closes it folds down with the page.
 */

interface Node {
  p: THREE.Vector3;
  d: number;
}

export class Lattice {
  readonly group = new THREE.Group();
  readonly edges: THREE.Mesh;
  readonly nodes: THREE.Points;
  readonly chip: THREE.Mesh;
  readonly emat: THREE.ShaderMaterial;
  readonly nmat: THREE.ShaderMaterial;
  readonly cmat: THREE.ShaderMaterial;
  /** page coords of the seed */
  readonly sx = 0;
  readonly ss = 1.18;
  hmax: { d: number; h: number }[] = [];
  maxH = 0;
  constructor(readonly U: PopupU, lens: Record<string, THREE.IUniform>, readonly T: BT) {
    // ---- the lattice graph: a cubic scaffold in a tapering, irregular tower
    const a = 0.082;
    const H = 2.3;
    const nodes: Node[] = [];
    const key = new Map<string, number>();
    // a column that widens as it rises (it outgrows its footprint), with bulges
    const rAt = (y: number) => 0.13 + 0.2 * Math.pow(y / H, 0.8) + 0.045 * Math.sin(y * 3.3 + 0.5) + 0.03 * Math.sin(y * 8.1);
    for (let j = 0; j * a <= H; j++)
      for (let i = -5; i <= 5; i++)
        for (let k = -5; k <= 5; k++) {
          const x = i * a;
          const z = k * a;
          const y = j * a;
          const r = rAt(y);
          if (x * x + z * z > r * r) continue;
          // holes: the scaffold is not solid
          if (j > 2 && hash(i * 13.1 + j * 7.3 + k * 3.7) > 0.86) continue;
          const jit = 0.06 * a;
          key.set(`${i},${j},${k}`, nodes.length);
          nodes.push({ p: new THREE.Vector3(x + (hash(i + j * 9 + k * 31) - 0.5) * jit, y, z + (hash(i * 3 + j + k * 7) - 0.5) * jit), d: Infinity });
        }
    const adj: [number, number, number][] = [];
    const nbr: number[][] = nodes.map(() => []);
    const wts: number[][] = nodes.map(() => []);
    for (const [kk, idx] of key) {
      const [i, j, k] = kk.split(',').map(Number);
      for (const [di, dj, dk, w] of [
        [1, 0, 0, 1.25],
        [0, 1, 0, 0.75],
        [0, 0, 1, 1.25],
        [1, 1, 0, 1.1],
        [0, 1, 1, 1.1],
      ] as const) {
        const o = key.get(`${i + di},${j + dj},${k + dk}`);
        if (o === undefined) continue;
        // diagonals only here and there (bracing)
        if (di + dj + dk > 1 && hash(idx * 1.7 + o * 0.3) > 0.18) continue;
        adj.push([idx, o, w]);
        nbr[idx].push(o);
        wts[idx].push(w);
        nbr[o].push(idx);
        wts[o].push(w);
      }
    }
    // breadth-first (Dijkstra) from the seed at the base centre
    const seed = key.get('0,0,0')!;
    nodes[seed].d = 0;
    const open = [seed];
    while (open.length) {
      let bi = 0;
      for (let q = 1; q < open.length; q++) if (nodes[open[q]].d < nodes[open[bi]].d) bi = q;
      const u = open.splice(bi, 1)[0];
      const du = nodes[u].d;
      nbr[u].forEach((v, q) => {
        const dv = du + wts[u][q] * a * (1 + 0.25 * hash(u * 3.1 + v));
        if (dv < nodes[v].d) {
          if (nodes[v].d === Infinity) open.push(v);
          nodes[v].d = dv;
        }
      });
    }
    // running max height by distance (to drive the front by height)
    const order = nodes.map((n, i) => i).filter((i) => isFinite(nodes[i].d)).sort((x, y) => nodes[x].d - nodes[y].d);
    let m = 0;
    for (const i of order) {
      m = Math.max(m, nodes[i].p.y);
      this.hmax.push({ d: nodes[i].d, h: m });
    }
    this.maxH = m;
    // ---- edges: camera-facing ribbons, each drawn from its nearer end toward the farther as the front passes
    const quad = new THREE.PlaneGeometry(1, 1, 1, 1);
    quad.translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    const E = adj.filter(([x, y]) => isFinite(nodes[x].d) && isFinite(nodes[y].d));
    const aA = new Float32Array(E.length * 4);
    const aB = new Float32Array(E.length * 4);
    E.forEach(([x, y], i) => {
      let A = nodes[x];
      let B = nodes[y];
      if (A.d > B.d) [A, B] = [B, A];
      aA.set([A.p.x, A.p.y, A.p.z, A.d], i * 4);
      aB.set([B.p.x, B.p.y, B.p.z, B.d], i * 4);
    });
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 4));
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4));
    g.instanceCount = E.length;
    const frame = {
      uO: { value: new THREE.Vector3() },
      uX: { value: new THREE.Vector3(1, 0, 0) },
      uY: { value: new THREE.Vector3(0, 1, 0) },
      uZ: { value: new THREE.Vector3(0, 0, 1) },
    };
    // thinking: pulses fire outward along the struts from the seed (crests of a travelling wave in
    // path distance), branching wherever the lattice branches; each crest is gated per sector so
    // bursts climb one side, then another; they run faster higher up and surge on "smarter"
    const FIRE = /* glsl */ `
      uniform float uClock, uK, uH, uFire;
      float hsh(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
      float firing(float s, vec3 lp, float sharp){
        float sp = 1.0 + 1.6 * clamp(lp.y / uH, 0.0, 1.0);
        float ph = s * uK - uClock * sp;
        float n = floor((ph - 1.5707963) / 6.2831853 + 0.5);
        float sector = floor((atan(lp.z, lp.x) + 3.14159265) / 6.2831853 * 5.0);
        float gate = step(0.42, hsh(n * 1.73 + sector * 13.1));
        return pow(max(0.0, sin(ph)), sharp) * gate * uFire;
      }`;
    this.emat = new THREE.ShaderMaterial({
      uniforms: {
        ...frame,
        uFront: { value: -1 },
        uTime: { value: 0 },
        uGain: { value: 1 },
        uStop: { value: 0 },
        uWidth: { value: 0.0062 },
        uGhost: { value: 0.1 },
        uClock: { value: 0 },
        uK: { value: 18 },
        uH: { value: 2.2 },
        uFire: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aA; attribute vec4 aB;
        uniform vec3 uO, uX, uY, uZ; uniform float uFront, uWidth, uGhost;
        varying float vHot; varying float vAcross; varying float vD; varying float vS; varying vec3 vLoc;
        vec3 toW(vec3 p){ return uO + uX * p.x + uY * p.y + uZ * p.z; }
        void main(){
          // drawn up to the build front, plus a short reach of unbuilt struts where only signals run
          float reach = uFront + uGhost;
          float f = clamp((reach - aA.w) / max(1e-4, aB.w - aA.w), 0.0, 1.0);
          if(f <= 0.0){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec3 la = aA.xyz, lb = mix(aA.xyz, aB.xyz, f);
          vec3 A = toW(la), B = toW(lb);
          vec3 d = B - A;
          vec3 mid = (A + B) * 0.5;
          vec3 toC = normalize(cameraPosition - mid);
          vec3 side = normalize(cross(d, toC) + 1e-6);
          vec3 p = mix(A, B, position.y) + side * position.x * uWidth;
          float s = mix(aA.w, mix(aA.w, aB.w, f), position.y);
          vHot = exp(-max(0.0, uFront - s) / 0.05);
          vAcross = position.x * 2.0; vD = aB.w; vS = s; vLoc = mix(la, lb, position.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uGain, uStop, uFront, uGhost;
        varying float vHot; varying float vAcross; varying float vD; varying float vS; varying vec3 vLoc;
        ${FIRE}
        void main(){
          float core = exp(-vAcross * vAcross * 4.0);
          vec3 cher = vec3(0.24, 0.48, 1.0);
          float built = 1.0 - smoothstep(uFront - 0.004, uFront + 0.004, vS);
          float beyond = (1.0 - built) * (1.0 - smoothstep(0.0, uGhost, vS - uFront));
          // after it stops: the unfinished tips flicker
          float fl = 1.0 + uStop * vHot * 0.6 * sin(uTime * 37.0 + vD * 90.0);
          vec3 col = (cher * (0.75 + 0.5 * core) * core + mix(cher * 2.0, vec3(1.4, 1.6, 2.0), 0.7) * vHot * 4.0 * core) * built * fl;
          // signals: bright pulses racing along the struts, and on past the build front into nothing
          float sig = firing(vS, vLoc, 40.0);
          float halo = exp(-vAcross * vAcross * 1.2);
          col += mix(cher * 3.0, vec3(1.5, 1.7, 2.1), 0.75) * sig * (core * 5.0 + halo * 1.2) * (built + beyond * 1.4);
          gl_FragColor = vec4(col * uGain, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.edges = new THREE.Mesh(g, this.emat);
    this.edges.frustumCulled = false;
    this.edges.renderOrder = 6;
    this.group.add(this.edges);
    // ---- nodes: bright points with bokeh
    const np = new Float32Array(order.length * 4);
    order.forEach((i, q) => np.set([nodes[i].p.x, nodes[i].p.y, nodes[i].p.z, nodes[i].d], q * 4));
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.BufferAttribute(new Float32Array(order.length * 3), 3));
    ng.setAttribute('aN', new THREE.BufferAttribute(np, 4));
    this.nmat = new THREE.ShaderMaterial({
      uniforms: { ...lens, ...frame, uFront: { value: -1 }, uGain: { value: 1 }, uTime: { value: 0 }, uClock: { value: 0 }, uK: { value: 18 }, uH: { value: 2.2 }, uFire: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec4 aN;
        uniform vec3 uO, uX, uY, uZ; uniform float uFront, uFocus, uCoC, uPxH, uGain, uTime;
        uniform mat4 uBaseView, uBaseProj;
        varying float vA; varying float vSoft; varying float vHot;
        ${FIRE}
        void main(){
          if(uFront < aN.w){ gl_Position = vec4(2.0); vA = 0.0; return; }
          vec3 p = uO + uX * aN.x + uY * aN.y + uZ * aN.z;
          vec4 mv = uBaseView * vec4(p, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          float core = 0.006 * uPxH * 1.2 / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.5, 120.0);
          // a node flares as a pulse arrives
          float flare = firing(aN.w, aN.xyz, 14.0);
          float hot = max(exp(-(uFront - aN.w) / 0.06), flare);
          vHot = hot;
          vA = uGain * (0.4 + 2.0 * exp(-(uFront - aN.w) / 0.06) + 3.2 * flare) * (0.8 + 0.4 * sin(uTime * 3.0 + aN.w * 40.0)) * clamp((core*core)/(size*size), 0.03, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA; varying float vSoft; varying float vHot;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if(r > 1.0) discard;
          float f = mix(exp(-r*r*5.0), 0.8 + 0.2*smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
          vec3 col = mix(vec3(0.45, 0.8, 2.2), vec3(1.6, 1.7, 2.0), vHot);
          gl_FragColor = vec4(col * f * vA, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.nodes = new THREE.Points(ng, this.nmat);
    this.nodes.frustumCulled = false;
    this.nodes.renderOrder = 7;
    this.group.add(this.nodes);
    // ---- the chip: a dark ceramic package with bone pins and a die that lights
    const cg = new THREE.BoxGeometry(0.15, 0.014, 0.15, 1, 1, 1);
    cg.translate(0, 0.007, 0);
    cg.scale(1.35, 1.2, 1.35);
    this.cmat = new THREE.ShaderMaterial({
      uniforms: {
        ...U,
        uO: { value: new THREE.Vector3() },
        uX: { value: new THREE.Vector3(1, 0, 0) },
        uY: { value: new THREE.Vector3(0, 1, 0) },
        uZ: { value: new THREE.Vector3(0, 0, 1) },
        uDie: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform vec3 uO, uX, uY, uZ;
        varying vec3 vW; varying vec3 vN; varying vec3 vL;
        void main(){
          vec3 p = uO + uX * position.x + uY * position.y + uZ * position.z;
          vW = p; vL = position; vN = normalize(uX * normal.x + uY * normal.y + uZ * normal.z);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uDie;
        varying vec3 vW; varying vec3 vN; varying vec3 vL;
        ${POPUP_GLSL}
        void main(){
          ${SHADOW_OUT}
          vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW);
          vec2 q = vL.xz / 1.35;
          float top = step(0.016, vL.y);
          // pins around the edge, a die in the middle with engraved traces
          float pins = step(0.062, max(abs(q.x), abs(q.y))) * step(0.5, fract((abs(q.x) > 0.062 ? q.y : q.x) * 70.0)) * top;
          float die = step(max(abs(q.x), abs(q.y)), 0.032) * top;
          float traces = top * (1.0 - die) * step(0.85, fract((q.x + q.y) * 90.0)) * step(max(abs(q.x), abs(q.y)), 0.055);
          vec3 alb = mix(vec3(0.02, 0.022, 0.026), vec3(0.75, 0.72, 0.65), max(pins, traces * 0.5));
          vec3 L; vec3 E = lampAt(vW, L);
          float sh = shadowAt(vW, n, L);
          vec3 col = alb * E * max(dot(n, L), 0.0) * sh + alb * uFill;
          vec3 H = normalize(L + V);
          col += E * sh * pow(max(dot(n, H), 0.0), 60.0) * 0.5;
          vec3 cher = vec3(0.24, 0.48, 1.0);
          col += (cher * 3.0 + vec3(1.0) * 2.0 * uDie) * die * uDie;
          col += cher * uDie * 0.4 * exp(-length(q) * 40.0) * top;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.chip = new THREE.Mesh(cg, this.cmat);
    this.chip.frustumCulled = false;
    this.chip.layers.enable(1);
    this.group.add(this.chip);
  }

  /** the height the scaffold reaches over time (page-normal units): steady, a surge on "smarter", stop on "itself" */
  heightAt(t: number) {
    const T = this.T;
    const keys: [number, number][] = [
      [T.humanity - 0.05, 0.0],
      [T.humanity + 0.6, 0.12],
      [T.was, 0.3],
      [T.brink, 0.5],
      [T.building, 0.74],
      [T.mind, 1.02],
      [T.smarter - 0.04, 1.3],
      [T.smarter + 0.3, 1.86],
      [T.itself, 2.06],
    ];
    if (t <= keys[0][0]) return 0;
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const u = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
        // ease within each segment, but keep momentum (blend linear and smooth)
        const e = 0.55 * u + 0.45 * smooth(u);
        return keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * e;
      }
    }
    return keys[keys.length - 1][1];
  }

  /** firing rate (1 = baseline): quickens as it grows, surges past the city on "smarter", keeps going after it stops */
  rateAt(t: number) {
    const T = this.T;
    const keys: [number, number][] = [
      [T.humanity - 0.1, 0.0],
      [T.humanity + 0.25, 1.0],
      [T.brink, 1.4],
      [T.mind, 2.0],
      [T.smarter - 0.04, 2.4],
      [T.smarter + 0.35, 5.2],
      [T.itself, 4.4],
      [T.itself + 3.0, 4.0],
    ];
    if (t <= keys[0][0]) return 0;
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) return keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * ((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
    return keys[keys.length - 1][1];
  }

  /** the phase clock: the integral of the rate (so changing speed never makes pulses jump) */
  clockAt(t: number) {
    const t0 = this.T.humanity - 0.1;
    if (t <= t0) return 0;
    const dt = 1 / 240;
    let c = 0;
    let x = t0;
    while (x + dt < t) {
      c += this.rateAt(x + dt * 0.5) * dt;
      x += dt;
    }
    c += this.rateAt((x + t) * 0.5) * (t - x);
    return c * 12.6;
  }

  frontFor(h: number) {
    const L = this.hmax;
    if (h <= 0) return -1;
    let lo = 0;
    let hi = L.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (L[mid].h < h) lo = mid + 1;
      else hi = mid;
    }
    // ease into the next strut so the top is half drawn
    return L[lo].d + 0.4 * 0.082;
  }

  update(t: number, o: number, pose: LeafPose) {
    const T = this.T;
    const vis = o > 0.002;
    this.group.visible = vis;
    if (!vis) return { h: 0, glow: 0, top: new THREE.Vector3(), base: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };
    const f = pose.frame(this.sx, this.ss);
    // a pop-up like the others: it stands as the page is open and folds toward the spine as it closes
    const phi = (Math.PI / 2) * smooth(clamp01((o - 0.05) / 0.9));
    const X = new THREE.Vector3(1, 0, 0);
    const toSpine = f.T.clone().negate();
    const up = toSpine.clone().multiplyScalar(Math.cos(phi)).addScaledVector(f.N, Math.sin(phi));
    const Z = X.clone().cross(up).normalize();
    const O = f.P.clone().addScaledVector(f.N, 0.016);
    for (const m of [this.emat, this.nmat]) {
      m.uniforms.uO.value.copy(O);
      m.uniforms.uX.value.copy(X);
      m.uniforms.uY.value.copy(up);
      m.uniforms.uZ.value.copy(Z);
    }
    // the chip lies flat on the page
    this.cmat.uniforms.uO.value.copy(f.P).addScaledVector(f.N, 0.001);
    this.cmat.uniforms.uX.value.set(1, 0, 0);
    this.cmat.uniforms.uY.value.copy(f.N);
    this.cmat.uniforms.uZ.value.copy(f.T);
    const h = this.heightAt(t);
    const front = this.frontFor(h);
    const stop = clamp01((t - T.itself) / 0.15);
    this.emat.uniforms.uFront.value = front;
    this.nmat.uniforms.uFront.value = front;
    this.emat.uniforms.uTime.value = t;
    this.nmat.uniforms.uTime.value = t;
    this.emat.uniforms.uStop.value = stop;
    const clock = this.clockAt(t);
    const fire = smooth(seg(t, T.humanity - 0.1, T.humanity + 0.4));
    for (const m of [this.emat, this.nmat]) {
      m.uniforms.uClock.value = clock;
      m.uniforms.uFire.value = fire;
      m.uniforms.uH.value = this.maxH;
    }
    // the reach of signals past the build front: short while it builds, longer once it stops
    this.emat.uniforms.uGhost.value = 0.06 + 0.22 * smooth(seg(t, T.itself, T.itself + 0.6));
    // the die lights on "time" (a flash, then a steady glow) and kicks again as the mind starts on "Humanity"
    const on = smooth(seg(t, T.time4 - 0.04, T.time4 + 0.18));
    const flash = t > T.time4 ? Math.exp(-(t - T.time4) / 0.25) : 0;
    const kick = t > T.humanity ? Math.exp(-(t - T.humanity) / 0.3) : 0;
    const die = on * (0.85 + 0.15 * Math.sin(t * 5.0)) + 1.5 * flash + 0.8 * kick;
    this.cmat.uniforms.uDie.value = die;
    const glow = die * 0.25 + Math.min(1.6, h * 0.8);
    this.emat.uniforms.uGain.value = 1;
    const top = O.clone().addScaledVector(up, h);
    return { h, glow, top, base: O.clone(), up };
  }
}
