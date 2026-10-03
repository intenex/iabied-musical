import * as THREE from 'three';
import { WD } from '../palette.ts';
import { PRINT_GLSL, PRINT_VERT, PRINT_SHARED, paperTexture, disp, rng, hdr } from '../../../heroes/wd-print.ts';

/**
 * THE NIGHT PRINT's sky (builder D, br shot F: "Probes to every star" ×3), after Hiroshige's fireworks over
 * the river: a deep night bokashi printed in front of the view's own sky (sumi at the top, Prussian toward
 * the horizon, a dull ember glow just above it where the converted Earth runs hot), stars printed as small
 * dots of pale pigment, and the PROBES: trails printed like the firework's fine lines with dots at their
 * ends, fanning out from beyond the hills to the stars. Every star a probe reaches turns machine blue
 * (WD.cherenkov, the only light allowed to glow). Three waves, as the line is sung three times:
 *   1  from Earth: three launches rise from behind the hills, burst, and fan out to the nearest stars;
 *   2  from every claimed star, probes to its nearest neighbours (each claimed star becomes a factory);
 *   3  the rest of the sky, the front spreading star to star until every star is blue.
 * Everything lies on one plane (z = SKY_Z), a pure function of time.
 *
 *   const n = new NightSky(); ctx.group.add(n.group)     // setup (seeded; no randomness at runtime)
 *   n.schedule({ w1, w1Burst, w1Arrive, w2, w2Arrive, w3, w3Arrive })   // word times (seconds), once
 *   n.setPortrait(cin.portrait)                        // per frame: the bursts are placed per aspect
 *   n.update(t, { sky, stars })                          // sky: 0..1 printed on; stars: 0..1 pricked in
 *   n.claimed(t) → how many stars are blue (0..N)
 */

/** the plane: in front of the view's sky (z −270) and its sun (−258), behind the clouds and the hills */
export const SKY_Z = -262;
/** the plane's extent (world units on the plane) */
const X0 = -340;
const X1 = 340;
const Y0 = -12;
const Y1 = 1000;
/** stars printed (count), and the lowest a star sits (above the hills' ridge, about) */
const STARS = 720;
const STAR_Y0 = 25;
/** stars spread across x ±STAR_X (the locked frames see x ±164 in 16:9, ±93 in 9:16) */
const STAR_X = 220;
/** stars reach this far above STAR_Y0 (the 9:16 tilt sees up to y ≈ 700) */
const STAR_H = 780;
/** the three launch sites (plane coordinates, behind the far hill) and their burst points, per aspect: the
 *  bursts must sit inside the locked frame (16:9 sees y ≈ 2–111, x ±164; 9:16 sees x ±93, y up to ≈195) */
const LAUNCH = {
  l: [new THREE.Vector2(-74, 6), new THREE.Vector2(6, 5), new THREE.Vector2(82, 6)],
  p: [new THREE.Vector2(-44, 6), new THREE.Vector2(4, 5), new THREE.Vector2(48, 6)],
};
const BURST = {
  l: [new THREE.Vector2(-100, 62), new THREE.Vector2(8, 88), new THREE.Vector2(105, 70)],
  p: [new THREE.Vector2(-55, 70), new THREE.Vector2(5, 110), new THREE.Vector2(60, 80)],
};
/** how many stars each burst reaches in wave 1, and neighbours per claimed star in wave 2 */
const W1_FAN = 9;
const W2_PER = 4;
const W2_RADIUS = 70;

const SKY_FRAG = /* glsl */ `
uniform vec3 uTop, uMid, uLow, uEmber, uPaperCol;
uniform float uAlpha, uTime;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec4 vClip;
varying vec2 vUv;
${PRINT_GLSL}
void main(){
  vec2 px = wdDesignPx(vClip);
  vec3 paper = wdPaper(px);
  vec3 sheet = uPaperCol * (1.0 + paper.x * 0.06 + paper.y * 0.015) - paper.z * 0.1;
  float y = vWorld.y;
  float wob = (wdFbm(vec2(vWorld.x * 0.004, y * 0.012)) - 0.5) * 18.0 + (wdNoise(vec2(px.x * 0.01, px.y * 0.4)) - 0.5) * 3.0;
  // the night wiped down from the top: sumi → Prussian → a deep blue at the horizon, an ember line just above it
  vec3 col = mix(uLow, uMid, smoothstep(10.0, 110.0, y + wob));
  col = mix(col, uTop, smoothstep(90.0, 260.0, y + wob * 1.5));
  col = mix(col, uEmber, (1.0 - smoothstep(4.0, 34.0, y + wob * 0.6)) * 0.55);
  // the block's grain, long and horizontal, and the paper's take
  float g = wdGrain(vWorld.xy * vec2(0.012, 0.04), 1.0, 0.015);
  float dens = wdTake(px, paper, g, 0.35);
  col = wdLay(sheet, col, clamp(dens * 1.02, 0.0, 1.06));
  // a faint wiped band across the sky (the printer's second, thinner pass of Prussian)
  float band = exp(-pow((vWorld.y - 0.42 * vWorld.x - 150.0) / 60.0, 2.0));
  col = mix(col, col * vec3(1.12, 1.16, 1.25) + vec3(0.01, 0.015, 0.03), band * 0.22 * (0.6 + 0.4 * wdFbm(vWorld.xy * 0.02)));
  gl_FragColor = vec4(wdToHDR(col), uAlpha);
}`;

const STAR_VERT = /* glsl */ `
attribute float aSize;
attribute float aReach;
attribute float aSeed;
attribute float aRay;
uniform float uTime, uIn;
varying vec2 vQ;
varying float vReach;
varying float vSeed;
varying float vRay;
varying float vSize;
varying vec4 vClip;
varying float vWdAsp;
void main(){
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vQ = position.xy * 2.0;
  vReach = uTime - aReach;
  vSeed = aSeed;
  vRay = aRay;
  // the star pricks in (uIn), swells a little when it is claimed, and the claim's ring needs room
  float claimed = smoothstep(0.0, 0.25, vReach);
  float s = aSize * (0.6 + 0.4 * smoothstep(aSeed * 0.6, aSeed * 0.6 + 0.4, uIn)) * (1.0 + 0.35 * claimed);
  vSize = s;
  float room = 3.2;
  vec4 w = instanceMatrix * vec4(position.xy * s * room, 0.0, 1.0);
  vec4 clip = projectionMatrix * viewMatrix * modelMatrix * w;
  vClip = clip;
  gl_Position = clip;
}`;

const STAR_FRAG = /* glsl */ `
uniform vec3 uPale, uBlue, uPaperCol;
uniform float uTime, uIn, uGain;
varying vec2 vQ;
varying float vReach;
varying float vSeed;
varying float vRay;
varying float vSize;
${PRINT_GLSL}
varying vec4 vClip;
void main(){
  vec2 q = vQ * 3.2; // in star radii
  float r = length(q);
  vec2 px = wdDesignPx(vClip);
  vec3 paper = wdPaper(px);
  float fw = fwidth(r);
  // a printed dot: a hair ragged, and four fine rays on the brighter stars
  float ang = atan(q.y, q.x);
  float rag = (wdNoise(vec2(ang * 3.0 + vSeed * 20.0, vSeed)) - 0.5) * 0.18;
  float dot = 1.0 - smoothstep(1.0 + rag - fw, 1.0 + rag + fw, r);
  float rays = 0.0;
  if(vRay > 0.5){
    float a = abs(q.x) < abs(q.y) ? abs(q.x) : abs(q.y);
    float l = max(abs(q.x), abs(q.y));
    rays = (1.0 - smoothstep(0.08, 0.08 + fw * 1.5, a)) * (1.0 - smoothstep(1.4, 2.8, l));
  }
  float pin = smoothstep(vSeed * 0.6, vSeed * 0.6 + 0.4, uIn);
  float claimed = smoothstep(0.0, 0.25, vReach);
  vec3 col = mix(wdToHDR(uPale), uBlue * uGain, claimed);
  float a = max(dot, rays * 0.85) * pin;
  // the claim: a ring that opens and fades as the probe arrives
  if(vReach > 0.0 && vReach < 1.2){
    float k = vReach / 1.2;
    float rr = 1.3 + k * 1.6;
    float ring = (1.0 - smoothstep(0.1, 0.1 + fw * 1.5, abs(r - rr))) * (1.0 - k);
    a = max(a, ring * 0.9);
  }
  // fibres showing through the pigment
  a *= 1.0 - smoothstep(0.55, 0.95, paper.x * 0.7 + 0.3) * 0.35;
  if(a < 0.01) discard;
  gl_FragColor = vec4(mix(col, uBlue * uGain * 1.8, claimed * smoothstep(1.0, 0.0, r) * 0.5), a);
}`;

const TRAIL_VERT = /* glsl */ `
attribute float aU;
attribute float aV;
attribute float aT0;
attribute float aT1;
attribute float aKind;
attribute float aLen;
attribute vec3 aSide;
uniform float uTime;
varying float vU;
varying float vV;
varying float vT0;
varying float vT1;
varying float vKind;
varying float vLen;
varying vec4 vClip;
varying float vWdAsp;
void main(){
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vU = aU; vV = aV; vT0 = aT0; vT1 = aT1; vKind = aKind; vLen = aLen;
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(position + aSide, 1.0);
  vClip = clip;
  gl_Position = clip;
}`;

const TRAIL_FRAG = /* glsl */ `
uniform vec3 uLine, uHot, uBlue;
uniform float uTime, uGain, uAlpha;
varying float vU;
varying float vV;
varying float vT0;
varying float vT1;
varying float vKind;
varying float vLen;
${PRINT_GLSL}
varying vec4 vClip;
void main(){
  float head = (uTime - vT0) / max(0.05, vT1 - vT0);
  if(head <= 0.0 || vU > head) discard;
  vec2 px = wdDesignPx(vClip);
  vec3 paper = wdPaper(px);
  // ragged edge across the stroke, voids along it where the pigment didn't take
  float e = abs(vV - 0.5) * 2.0;
  float rag = (wdNoise(vec2(vU * vLen * 0.8, vT0 * 7.0)) - 0.5) * 0.35 + (wdNoise(px * 0.4) - 0.5) * 0.4;
  float a = 1.0 - smoothstep(0.75 + rag * 0.3 - fwidth(e), 0.75 + rag * 0.3 + fwidth(e), e);
  float voids = smoothstep(0.6, 0.95, paper.x * 0.7 + wdNoise(px * 0.5 + vT0) * 0.5);
  a *= 1.0 - voids * 0.6;
  // the head: a hot spark; behind it the printed line, dimming with distance from the head
  float behind = (min(head, 1.0) - vU) * vLen; // world units behind the head
  float hot = exp(-behind * (vKind < 0.5 ? 0.25 : 0.6));
  // after it arrives the line fades to a faint trace (the sky must not clutter)
  float age = uTime - vT1;
  float keep = age > 0.0 ? mix(1.0, vKind < 0.5 ? 0.0 : 0.12, smoothstep(0.0, vKind < 0.5 ? 1.4 : 3.5, age)) : 1.0;
  // rockets fade out entirely once they have burst
  a *= keep * mix(0.55, 1.0, hot);
  vec3 col = mix(wdToHDR(uLine), uHot * uGain, hot * (head < 1.0 ? 1.0 : 0.0));
  if(a < 0.01) discard;
  gl_FragColor = vec4(col, a * uAlpha);
}`;

interface Trail {
  pts: THREE.Vector2[];
  t0: number;
  t1: number;
  kind: number; // 0 rocket, 1 wave-1 spark, 2 relay
  star: number; // the star it claims (-1 for rockets)
}

export interface NightTimes {
  w1: number;
  w1Burst: number;
  w1Arrive: number;
  w2: number;
  w2Arrive: number;
  w3: number;
  w3Arrive: number;
}

export class NightSky {
  readonly group = new THREE.Group();
  readonly sky: THREE.ShaderMaterial;
  private starMat: THREE.ShaderMaterial;
  private trailMat: THREE.ShaderMaterial;
  private stars: THREE.InstancedMesh;
  private trails: THREE.Mesh | null = null;
  private pos: THREE.Vector2[] = [];
  private size: number[] = [];
  private reach: number[] = [];
  private reachAttr!: THREE.InstancedBufferAttribute;
  private sorted: number[] = [];

  private portrait: boolean;
  private times: NightTimes | null = null;

  constructor(portrait = false) {
    this.portrait = portrait;
    const R = rng(4242);
    // the sky plane
    this.sky = new THREE.ShaderMaterial({
      vertexShader: PRINT_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: {
        uPaperTex: { value: paperTexture() },
        uSheet: PRINT_SHARED.uSheet,
        uSlip: { value: new THREE.Vector2(0, 0) },
        uTop: { value: disp('#0E1018') },
        uMid: { value: disp('#16243F') },
        uLow: { value: disp('#22385C') },
        uEmber: { value: disp('#6A3A2A') },
        uPaperCol: { value: disp(WD.washi) },
        uAlpha: { value: 1 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: true,
      extensions: { derivatives: true } as never,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Y1 - Y0), this.sky);
    plane.position.set((X0 + X1) / 2, (Y0 + Y1) / 2, SKY_Z);
    plane.renderOrder = -2;
    this.group.add(plane);
    // the stars: seeded positions, a faint band of denser stars across the sky
    for (let i = 0; i < STARS; i++) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 40; tries++) {
        x = (R() * 2 - 1) * STAR_X;
        // denser low, where the locked frame looks
        y = STAR_Y0 + STAR_H * Math.pow(R(), 1.6);
        const band = Math.exp(-Math.pow((y - 0.42 * x - 150) / 70, 2));
        const ok = R() < 0.45 + 0.55 * band;
        const far = this.pos.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > 36);
        if (ok && far) break;
      }
      this.pos.push(new THREE.Vector2(x, y));
      const big = R();
      this.size.push(big > 0.97 ? 1.25 + R() * 0.45 : big > 0.85 ? 0.75 + R() * 0.3 : 0.38 + R() * 0.3);
      this.reach.push(1e6);
    }
    this.sorted = this.pos.map((_, i) => i);
    const geo = new THREE.PlaneGeometry(1, 1);
    const aSize = new Float32Array(STARS);
    const aSeed = new Float32Array(STARS);
    const aRay = new Float32Array(STARS);
    for (let i = 0; i < STARS; i++) {
      aSize[i] = this.size[i];
      aSeed[i] = R();
      aRay[i] = this.size[i] > 1.1 ? 1 : 0;
    }
    geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(aSize, 1));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));
    geo.setAttribute('aRay', new THREE.InstancedBufferAttribute(aRay, 1));
    this.reachAttr = new THREE.InstancedBufferAttribute(new Float32Array(this.reach), 1);
    geo.setAttribute('aReach', this.reachAttr);
    this.starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: {
        uPaperTex: { value: paperTexture() },
        uSheet: PRINT_SHARED.uSheet,
        uPale: { value: disp(WD.washi) },
        uBlue: { value: hdrV(WD.cherenkov) },
        uPaperCol: { value: disp(WD.washi) },
        uTime: { value: 0 },
        uIn: { value: 0 },
        uGain: { value: 1.4 },
      },
      transparent: true,
      depthWrite: false,
      extensions: { derivatives: true } as never,
    });
    this.stars = new THREE.InstancedMesh(geo, this.starMat, STARS);
    const m = new THREE.Matrix4();
    for (let i = 0; i < STARS; i++) {
      m.makeTranslation(this.pos[i].x, this.pos[i].y, SKY_Z + 0.3);
      this.stars.setMatrixAt(i, m);
    }
    this.stars.instanceMatrix.needsUpdate = true;
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -1;
    this.group.add(this.stars);
    this.trailMat = new THREE.ShaderMaterial({
      vertexShader: TRAIL_VERT,
      fragmentShader: TRAIL_FRAG,
      uniforms: {
        uPaperTex: { value: paperTexture() },
        uSheet: PRINT_SHARED.uSheet,
        uLine: { value: disp('#E9CF92') },
        uHot: { value: hdrV('#CFE0FF') },
        uBlue: { value: hdrV(WD.cherenkov) },
        uTime: { value: 0 },
        uGain: { value: 2.2 },
        uAlpha: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      extensions: { derivatives: true } as never,
    });
  }

  /** build the probes' schedule from the word times (call once, after setup) */
  schedule(T: NightTimes) {
    this.times = T;
    if (this.trails) {
      this.group.remove(this.trails);
      this.trails.geometry.dispose();
      this.trails = null;
    }
    this.reach.fill(1e6);
    const R = rng(777);
    const trails: Trail[] = [];
    const claimed: number[] = [];
    const N = this.pos.length;
    const reach = this.reach;
    const d2 = (a: THREE.Vector2, b: THREE.Vector2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
    // wave 1: rockets rise and burst; each burst fans to its nearest unclaimed stars
    const asp = this.portrait ? 'p' : 'l';
    LAUNCH[asp].forEach((L, j) => {
      const B = BURST[asp][j];
      const t0 = T.w1 + j * 0.22;
      const tb = T.w1Burst + j * 0.18;
      const mid = new THREE.Vector2(L.x + (B.x - L.x) * 0.15 + (j - 1) * 6, (L.y + B.y) * 0.55);
      trails.push({ pts: quad(L, mid, B, 24), t0, t1: tb, kind: 0, star: -1 });
      const near = this.pos.map((p, i) => ({ i, d: d2(p, B) })).filter((o) => reach[o.i] > 1e5).sort((a, b) => a.d - b.d).slice(0, W1_FAN);
      near.forEach((o, k) => {
        const S = this.pos[o.i];
        const dist = Math.sqrt(o.d);
        const t1 = Math.min(T.w1Arrive, tb + 0.35 + dist / 70 + R() * 0.3 + k * 0.03);
        // a firework's spark droops a little as it flies
        const c = new THREE.Vector2((B.x + S.x) / 2, (B.y + S.y) / 2 + dist * 0.12);
        trails.push({ pts: quad(B, c, S, 18), t0: tb, t1, kind: 1, star: o.i });
        reach[o.i] = t1;
        claimed.push(o.i);
      });
    });
    // wave 2: every claimed star sends probes to its nearest unclaimed neighbours
    const w2: number[] = [];
    for (const c of claimed.slice()) {
      const P = this.pos[c];
      const near = this.pos.map((p, i) => ({ i, d: d2(p, P) })).filter((o) => reach[o.i] > 1e5 && o.d < W2_RADIUS ** 2).sort((a, b) => a.d - b.d).slice(0, W2_PER);
      for (const o of near) {
        const t0 = T.w2 + R() * 0.45;
        const dist = Math.sqrt(o.d);
        const t1 = Math.min(T.w2Arrive, t0 + 0.45 + dist / 90);
        trails.push({ pts: bend(P, this.pos[o.i], R() - 0.5), t0, t1, kind: 2, star: o.i });
        reach[o.i] = t1;
        w2.push(o.i);
      }
    }
    claimed.push(...w2);
    // wave 3: the rest, each from its nearest claimed star, the front spreading outward (Prim's order)
    const best = new Float64Array(N).fill(Infinity);
    const parent = new Int32Array(N).fill(-1);
    const isC = new Uint8Array(N);
    for (const c of claimed) isC[c] = 1;
    const relax = (c: number) => {
      for (let i = 0; i < N; i++) {
        if (isC[i]) continue;
        const d = d2(this.pos[i], this.pos[c]);
        if (d < best[i]) {
          best[i] = d;
          parent[i] = c;
        }
      }
    };
    for (const c of claimed) relax(c);
    const w3: Trail[] = [];
    const start = new Float64Array(N);
    for (;;) {
      let k = -1;
      for (let i = 0; i < N; i++) if (!isC[i] && (k < 0 || best[i] < best[k])) k = i;
      if (k < 0) break;
      const p = parent[k];
      const dist = Math.sqrt(best[k]);
      const t0 = Math.max(T.w3 + R() * 0.3, (reach[p] < T.w3 ? T.w3 : reach[p]) + 0.04);
      const t1 = t0 + 0.3 + dist / 110;
      reach[k] = t1;
      start[k] = t0;
      isC[k] = 1;
      w3.push({ pts: bend(this.pos[p], this.pos[k], R() - 0.5), t0, t1, kind: 2, star: k });
      relax(k);
    }
    // squeeze wave 3 so the last star is claimed by w3Arrive
    const last = Math.max(T.w3 + 0.5, ...w3.map((x) => x.t1));
    const squeeze = (t: number) => T.w3 + ((t - T.w3) * (T.w3Arrive - T.w3)) / (last - T.w3);
    for (const x of w3) {
      if (last > T.w3Arrive) {
        x.t0 = squeeze(x.t0);
        x.t1 = squeeze(x.t1);
      }
      reach[x.star] = x.t1;
      trails.push(x);
    }
    this.reachAttr.array.set(reach);
    this.reachAttr.needsUpdate = true;
    this.sorted = reach.map((_, i) => i).sort((a, b) => reach[a] - reach[b]);
    this.trails = new THREE.Mesh(trailGeometry(trails), this.trailMat);
    this.trails.frustumCulled = false;
    this.trails.renderOrder = 0;
    this.group.add(this.trails);
  }

  /** how many stars are claimed (machine blue) at time t */
  claimed(t: number) {
    let n = 0;
    for (const r of this.reach) if (r <= t) n++;
    return n;
  }

  /** the first claimed star's position (world), for the legend's pointer */
  firstClaimed() {
    const i = this.sorted[0] ?? 0;
    return new THREE.Vector3(this.pos[i].x, this.pos[i].y, SKY_Z);
  }

  /** the bursts are placed per aspect: rebuild the schedule if the aspect changed since setup */
  setPortrait(portrait: boolean) {
    if (portrait === this.portrait) return;
    this.portrait = portrait;
    if (this.times) this.schedule(this.times);
  }

  update(t: number, k: { sky: number; stars: number }) {
    this.group.visible = k.sky > 0.002;
    this.sky.uniforms.uAlpha.value = k.sky;
    this.sky.uniforms.uTime.value = t;
    this.starMat.uniforms.uTime.value = t;
    this.starMat.uniforms.uIn.value = k.stars;
    this.trailMat.uniforms.uTime.value = t;
    this.trailMat.uniforms.uAlpha.value = k.sky;
  }
}

/** a display hex as the HDR vec3 that shows as it under printGrade */
function hdrV(hex: string) {
  const c = hdr(hex);
  return new THREE.Vector3(c.r, c.g, c.b);
}

/** a quadratic curve a → c → b, n points */
function quad(a: THREE.Vector2, c: THREE.Vector2, b: THREE.Vector2, n: number) {
  const out: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    out.push(new THREE.Vector2((1 - u) * (1 - u) * a.x + 2 * u * (1 - u) * c.x + u * u * b.x, (1 - u) * (1 - u) * a.y + 2 * u * (1 - u) * c.y + u * u * b.y));
  }
  return out;
}
/** a gentle bend from a to b (s −0.5..0.5 sets which way and how much) */
function bend(a: THREE.Vector2, b: THREE.Vector2, s: number) {
  const m = a.clone().add(b).multiplyScalar(0.5);
  const d = b.clone().sub(a);
  const n = new THREE.Vector2(-d.y, d.x).multiplyScalar(s * 0.18);
  return quad(a, m.add(n), b, 10);
}

/** every trail as one ribbon mesh lying on the sky plane (facing +z) */
function trailGeometry(trails: Trail[]) {
  const P: number[] = [];
  const U: number[] = [];
  const V: number[] = [];
  const T0: number[] = [];
  const T1: number[] = [];
  const K: number[] = [];
  const LEN: number[] = [];
  const S: number[] = [];
  const I: number[] = [];
  let base = 0;
  for (const tr of trails) {
    const pts = tr.pts;
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const L = cum[cum.length - 1] || 1;
    const w = tr.kind === 0 ? 0.62 : tr.kind === 1 ? 0.4 : 0.3;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const tx = b.x - a.x;
      const ty = b.y - a.y;
      const tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl;
      const ny = tx / tl;
      const u = cum[i] / L;
      // taper at both ends (a brush stroke)
      const hw = (w / 2) * (0.35 + 0.65 * Math.sin(Math.min(1, u / 0.12) * Math.PI * 0.5)) * (0.5 + 0.5 * Math.sin(Math.min(1, (1 - u) / 0.05) * Math.PI * 0.5));
      for (const side of [1, -1]) {
        P.push(pts[i].x, pts[i].y, SKY_Z + 0.2);
        S.push(nx * hw * side, ny * hw * side, 0);
        U.push(u);
        V.push(side > 0 ? 0 : 1);
        T0.push(tr.t0);
        T1.push(tr.t1);
        K.push(tr.kind);
        LEN.push(L);
      }
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = base + i * 2;
      I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    base += pts.length * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aSide', new THREE.Float32BufferAttribute(S, 3));
  g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 1));
  g.setAttribute('aV', new THREE.Float32BufferAttribute(V, 1));
  g.setAttribute('aT0', new THREE.Float32BufferAttribute(T0, 1));
  g.setAttribute('aT1', new THREE.Float32BufferAttribute(T1, 1));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(K, 1));
  g.setAttribute('aLen', new THREE.Float32BufferAttribute(LEN, 1));
  g.setIndex(I);
  return g;
}
