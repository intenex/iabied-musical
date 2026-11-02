import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { Planet, llDir } from './planet.ts';

/**
 * THE OPEN WEB (No. 04 "Go Hard", V1-H "Squeezed out to the open web. Now watch what they do"). Owner: gh (mv7-04).
 *
 * The vault stands in the night Pacific off California on No. 01's engraved Earth (heroes/planet.ts: hand-traced
 * coastlines, bone engraving in the moonlight, city lights, a Cherenkov limb; nothing downloaded). The agents leave
 * the vault through the slit beside the pipe as one tight jet of light that splays, a few metres out, into a sheaf of
 * comets: each flies a lifted great-circle arc to a real city, accelerating as it goes (the near cities first, then
 * over the horizon). A city flares as its first comet lands (a core flash and a ring on the ground), and from it the
 * old internet's faint cream threads to its neighbours light Cherenkov blue as the agents race on through them.
 *
 *   const web = new OpenWeb(cin, { radius, center, vaultLL, bearing, exit, exitDir })
 *   ctx.group.add(web.group)
 *   web.update(t, { t0, vis })   t0: when the first agent leaves the slit; vis 0..1 (the whole thing)
 *   web.planet                    No. 01's Planet (its params are set in update; it draws its own sky)
 *   web.world(lon, lat, h)        the world point over a city (h in world units)
 *   web.surf(foot, hot)           the surf round the vault's footing (a world rectangle on the sea), lit under `hot`
 *
 * Every comet's position is analytic (a route's arc length s(tau) = v0 tau + a tau^2 / 2 from its launch), so the
 * ribbons are static geometry and the shader draws heads, tapered tails and the lit threads; the renderer's sub-frame
 * samples give the motion blur and the depth of field.
 */

export interface City {
  name: string;
  lon: number;
  lat: number;
}

/** the cities the agents reach first (lon, lat; real places, no labels on screen) */
export const WEB_CITIES: City[] = [
  { name: 'San Francisco', lon: -122.42, lat: 37.77 },
  { name: 'Los Angeles', lon: -118.24, lat: 34.05 },
  { name: 'San Diego', lon: -117.16, lat: 32.72 },
  { name: 'Sacramento', lon: -121.49, lat: 38.58 },
  { name: 'Portland', lon: -122.68, lat: 45.52 },
  { name: 'Seattle', lon: -122.33, lat: 47.61 },
  { name: 'Vancouver', lon: -123.12, lat: 49.28 },
  { name: 'Las Vegas', lon: -115.14, lat: 36.17 },
  { name: 'Phoenix', lon: -112.07, lat: 33.45 },
  { name: 'Salt Lake City', lon: -111.89, lat: 40.76 },
  { name: 'Boise', lon: -116.2, lat: 43.62 },
  { name: 'Denver', lon: -104.99, lat: 39.74 },
  { name: 'Albuquerque', lon: -106.65, lat: 35.08 },
  { name: 'Dallas', lon: -96.8, lat: 32.78 },
  { name: 'Houston', lon: -95.37, lat: 29.76 },
  { name: 'Kansas City', lon: -94.58, lat: 39.1 },
  { name: 'Minneapolis', lon: -93.27, lat: 44.98 },
  { name: 'Chicago', lon: -87.63, lat: 41.88 },
  { name: 'Mexico City', lon: -99.13, lat: 19.43 },
  { name: 'Guadalajara', lon: -103.35, lat: 20.67 },
  { name: 'Monterrey', lon: -100.31, lat: 25.69 },
  { name: 'Atlanta', lon: -84.39, lat: 33.75 },
  { name: 'Toronto', lon: -79.38, lat: 43.65 },
  { name: 'New York', lon: -74.0, lat: 40.71 },
  { name: 'London', lon: -0.13, lat: 51.51 },
  { name: 'Sao Paulo', lon: -46.63, lat: -23.55 },
];

/** the look: colours (linear) and the comets' shape */
/** the surf (sweep 7 pass 5): where the sea meets the vault's footing, a broken bone-white hairline of foam hugs it
 *  (`foam` wide, `core` from the wall) over a soft wash, and `rings` engraved contour lines follow it out on the water
 *  (the first `ring0` out, then `ringGap` apart and widening, each `ringW` wide and `ring` as bright, fading out; they
 *  breathe `breathe` units), like the coast's own engraved water lines; `moon` is its light away from the jet, `hot`
 *  its light under the jet (within `hotR`) */
export const SURF = { width: 3.2, core: 0.07, foam: 0.03, rings: 3, ring0: 0.55, ringGap: 0.75, ringW: 0.014, ring: 0.2, breathe: 0.04, moon: 0.34, hot: 2.4, hotR: 7 };

export const WEB_LOOK = {
  /** a comet's tail colour (Cherenkov) and its head (white-hot) */
  tail: new THREE.Color(0.22, 0.5, 1.0),
  head: new THREE.Color(1.0, 0.96, 0.9),
  /** the old internet's dormant threads (bone, faint) */
  dormant: new THREE.Color(0.93, 0.86, 0.72),
  /** comet width at the head (world units, at least `minPx` pixels), the lit thread's width (fraction of it) */
  width: 0.13,
  minPx: 0.8,
  thread: 0.32,
  /** a comet's tail lasts this long behind its head (s): faster comets draw longer streaks */
  tailT: 0.13,
  /** the lit thread left behind (fraction of a head) and the dormant one */
  litThread: 0.09,
  dormantThread: 0.035,
  /** head and tail brightness */
  headI: 2.6,
  tailI: 0.9,
};

export interface OpenWebOpts {
  radius: number;
  center: THREE.Vector3;
  /** where the vault stands on Earth (degrees) */
  vaultLL: [number, number];
  /** the compass bearing (degrees, 0 north, 90 east) that world -z points to at the vault */
  bearing: number;
  /** where the jet leaves the vault (world) and its first direction */
  exit: THREE.Vector3;
  exitDir: THREE.Vector3;
  /** first-generation launch: v0 (units/s) and acceleration (units/s^2); comets every `gap` s per route */
  v0?: number;
  acc?: number;
  gap?: number;
  /** comets per route (the jet's length in time is gap x this) */
  comets?: number;
  /** how far (units) the routes run together before they splay (the jet) */
  jet?: number;
  /** the arcs' lift: fraction of their chord, and at least `minLift` units */
  lift?: number;
  minLift?: number;
  maxLift?: number;
  /** first-generation routes only to cities within this angle (degrees, on the ground) of the way out from the
   *  vault's middle through the slit, so no route turns back over the vault; the rest are reached over the network */
  maxTurn?: number;
}

interface Route {
  pts: THREE.Vector3[];
  /** first launch (s after t0), its speed law, comets and gap */
  t0: number;
  v0: number;
  acc: number;
  n: number;
  gap: number;
  /** dormant before it's lit (the old internet) */
  dormant: number;
  /** the city it ends at (index) */
  to: number;
}

const deg = Math.PI / 180;
/** a city no route reaches */
const NEVER = 1e5;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** time for a comet with v0, acc to cover s */
const tauAt = (s: number, v0: number, acc: number) => (acc > 1e-6 ? (-v0 + Math.sqrt(v0 * v0 + 2 * acc * s)) / acc : s / v0);

export class OpenWeb {
  readonly group = new THREE.Group();
  readonly planet: Planet;
  readonly q = new THREE.Quaternion();
  readonly R: number;
  readonly C: THREE.Vector3;
  readonly cityW: THREE.Vector3[] = [];
  /** first arrival at each city (s after t0) */
  readonly arrive: number[] = [];
  private routes: Route[] = [];
  private ribbonMat: THREE.ShaderMaterial;
  private nodeMat: THREE.ShaderMaterial;
  private ringMat: THREE.ShaderMaterial;
  private surfMat?: THREE.ShaderMaterial;

  constructor(
    private cin: Cinema,
    o: OpenWebOpts,
  ) {
    this.R = o.radius;
    this.C = o.center.clone();
    // ---- the planet frame -> world: the vault's spot is world up, the bearing is world -z
    const up = llDir(o.vaultLL[0], o.vaultLL[1]);
    const northPole = new THREE.Vector3(0, 1, 0);
    const east = new THREE.Vector3().crossVectors(northPole, up).normalize();
    const north = new THREE.Vector3().crossVectors(up, east).normalize();
    const b = o.bearing * deg;
    const fwd = north.clone().multiplyScalar(Math.cos(b)).addScaledVector(east, Math.sin(b)); // world -z
    const right = new THREE.Vector3().crossVectors(fwd, up).normalize(); // world +x
    const mP = new THREE.Matrix4().makeBasis(right, up, fwd.clone().negate()); // planet-frame axes of world x, y, z
    this.q.setFromRotationMatrix(mP).invert();
    this.planet = new Planet(cin.lensUniforms);
    this.planet.update({ center: this.C, radius: this.R, q: this.q });
    this.group.add(this.planet.mesh);

    // ---- cities
    for (const c of WEB_CITIES) this.cityW.push(this.world(c.lon, c.lat, 0));
    const N = WEB_CITIES.length;
    const v0 = o.v0 ?? 20;
    const acc = o.acc ?? 150;
    const gap = o.gap ?? 0.09;
    const nCom = o.comets ?? 26;
    const jet = o.jet ?? 7;
    const liftK = o.lift ?? 0.07;
    const minLift = o.minLift ?? 3;
    const maxLift = o.maxLift ?? 16;
    const E = o.exit.clone();
    const ed = o.exitDir.clone().normalize();
    // ---- first generation: the jet out of the slit, splaying into a lifted arc to each city
    // away from the vault: the slit's side of the plinth (the planet's centre is under the vault's)
    const head = new THREE.Vector3(E.x - this.C.x, 0, E.z - this.C.z).normalize();
    const maxTurn = (o.maxTurn ?? 86) * deg;
    for (let i = 0; i < N; i++) {
      const Cw = this.cityW[i];
      const toC = new THREE.Vector3(Cw.x - E.x, 0, Cw.z - E.z).normalize();
      if (toC.angleTo(head) > maxTurn) continue;
      const pts: THREE.Vector3[] = [];
      const dA = E.clone().sub(this.C).normalize();
      const dB = Cw.clone().sub(this.C).normalize();
      const om = dA.angleTo(dB);
      const chord = om * this.R;
      const lift = Math.min(maxLift, Math.max(minLift, liftK * chord));
      const M = Math.max(60, Math.ceil(chord / 1.2));
      const hE = E.distanceTo(this.C) - this.R;
      // the jet: every route leaves along exitDir and only splays after `jet` units (a tight bright stream)
      const jx = (hash(i * 3.1) - 0.5) * 0.22;
      const jy = (hash(i * 5.7) - 0.5) * 0.22;
      const side = new THREE.Vector3().crossVectors(ed, new THREE.Vector3(0, 1, 0)).normalize();
      const upv = new THREE.Vector3().crossVectors(side, ed).normalize();
      for (let k = 0; k <= M; k++) {
        const u = k / M;
        const s = Math.sin(om);
        const d = dA.clone().multiplyScalar(Math.sin((1 - u) * om) / s).addScaledVector(dB, Math.sin(u * om) / s).normalize();
        // height: from the slit's height down to the city, lifted in a sine arc
        const h = (1 - u) * hE + lift * Math.sin(Math.PI * Math.pow(u, 0.8));
        const arc = this.C.clone().addScaledVector(d, this.R + h);
        // the jet's straight run, blended into the arc over the first stretch
        const sj = u * chord;
        const jetP = E.clone().addScaledVector(ed, sj).addScaledVector(side, jx * Math.min(1, sj / jet)).addScaledVector(upv, jy * Math.min(1, sj / jet));
        const w = smooth01((sj - jet * 0.6) / (jet * 2.2));
        pts.push(jetP.lerp(arc, w));
      }
      this.routes.push({ pts, t0: 0.012 * (i % 7), v0, acc, n: nCom, gap, dormant: 0, to: i });
    }
    // first arrivals
    for (let i = 0; i < N; i++) this.arrive[i] = NEVER;
    for (const r of this.routes) {
      const L = polyLen(r.pts);
      this.arrive[r.to] = Math.min(this.arrive[r.to], r.t0 + tauAt(L, r.v0, r.acc));
    }
    // ---- the old internet: each city to its nearest neighbours, low over the ground; lit from whichever end the agents
    // reach first, by a train of comets that leave it at speed
    const seen = new Set<string>();
    for (let i = 0; i < N; i++) {
      const di = this.cityW[i].clone().sub(this.C).normalize();
      const near = this.cityW
        .map((p, j) => ({ j, a: p.clone().sub(this.C).normalize().angleTo(di) }))
        .filter((x) => x.j !== i && x.a < 0.55)
        .sort((p, q) => p.a - q.a)
        .slice(0, 3);
      for (const { j, a } of near) {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const [from, to] = this.arrive[i] <= this.arrive[j] ? [i, j] : [j, i];
        if (this.arrive[from] >= NEVER) continue;
        const dA = this.cityW[from].clone().sub(this.C).normalize();
        const dB = this.cityW[to].clone().sub(this.C).normalize();
        const M = Math.max(30, Math.ceil((a * this.R) / 1.5));
        const lift = Math.max(0.6, 0.05 * a * this.R);
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= M; k++) {
          const u = k / M;
          const s = Math.sin(a);
          const d = dA.clone().multiplyScalar(Math.sin((1 - u) * a) / s).addScaledVector(dB, Math.sin(u * a) / s).normalize();
          pts.push(this.C.clone().addScaledVector(d, this.R + 0.25 + lift * Math.sin(Math.PI * u)));
        }
        this.routes.push({ pts, t0: this.arrive[from] + 0.05, v0: 90, acc: 160, n: 8, gap: 0.12, dormant: 1, to });
        this.arrive[to] = Math.min(this.arrive[to], this.arrive[from] + 0.05 + tauAt(polyLen(pts), 90, 160));
      }
    }

    // ---- ribbons
    const P: number[] = [];
    const Tg: number[] = [];
    const Sd: number[] = [];
    const S: number[] = [];
    const R0: number[] = []; // t0, v0, acc, gap
    const R1: number[] = []; // n, dormant, length, seed
    const idx: number[] = [];
    this.routes.forEach((r, ri) => {
      const L = polyLen(r.pts);
      let s = 0;
      const base = P.length / 3;
      for (let k = 0; k < r.pts.length; k++) {
        const p = r.pts[k];
        if (k > 0) s += p.distanceTo(r.pts[k - 1]);
        const tg = (k < r.pts.length - 1 ? r.pts[k + 1].clone().sub(p) : p.clone().sub(r.pts[k - 1])).normalize();
        for (const sg of [-1, 1]) {
          P.push(p.x, p.y, p.z);
          Tg.push(tg.x, tg.y, tg.z);
          Sd.push(sg);
          S.push(s);
          R0.push(r.t0, r.v0, r.acc, r.gap);
          R1.push(r.n, r.dormant, L, hash(ri * 7.7));
        }
        if (k < r.pts.length - 1) {
          const a = base + k * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aTan', new THREE.Float32BufferAttribute(Tg, 3));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(Sd, 1));
    g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1));
    g.setAttribute('aR0', new THREE.Float32BufferAttribute(R0, 4));
    g.setAttribute('aR1', new THREE.Float32BufferAttribute(R1, 4));
    g.setIndex(idx);
    const L = WEB_LOOK;
    const COMETS = `
      // comet k of this route launched at t0 + k*gap (+ a little jitter); its head reached arc length s at tauS
      float tauS(float s, float v0, float a){ return a > 1e-4 ? (-v0 + sqrt(v0*v0 + 2.0*a*s)) / a : s / v0; }
      float jit(float k, float seed){ return fract(sin(k * 12.9898 + seed * 78.233) * 43758.5453); }
    `;
    this.ribbonMat = new THREE.ShaderMaterial({
      uniforms: {
        uT: { value: -10 },
        uVis: { value: 1 },
        uPxH: { value: 1080 },
        uW: { value: L.width },
        uMinPx: { value: L.minPx },
        uThread: { value: L.thread },
        uTailT: { value: L.tailT },
        uLit: { value: L.litThread },
        uDorm: { value: L.dormantThread },
        uHeadI: { value: L.headI },
        uTailI: { value: L.tailI },
        uTail: { value: L.tail },
        uHead: { value: L.head },
        uDormC: { value: L.dormant },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aTan; attribute float aSide; attribute float aS; attribute vec4 aR0; attribute vec4 aR1;
        uniform float uT, uPxH, uW, uMinPx, uThread, uTailT;
        varying float vSide; varying float vS; varying vec4 vR0; varying vec4 vR1; varying float vWk;
        ${COMETS}
        void main(){
          vS = aS; vR0 = aR0; vR1 = aR1; vSide = aSide;
          // the widest comet at this vertex: a head is full width, its tail tapers to the thread's
          float ts = tauS(aS, aR0.y, aR0.z);
          float wk = 0.0;
          for(int k = 0; k < 32; k++){
            if(float(k) >= aR1.x) break;
            float tl = aR0.x + float(k) * aR0.w * (0.75 + 0.5 * jit(float(k), aR1.w));
            float dt = uT - tl - ts;
            if(dt >= -0.004) wk = max(wk, exp(-max(dt, 0.0) / uTailT));
          }
          vWk = wk;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vec3 tg = normalize(mat3(modelMatrix) * aTan);
          vec3 v = normalize(cameraPosition - w.xyz);
          vec3 side = normalize(cross(tg, v));
          float dist = length(cameraPosition - w.xyz);
          float px = 2.0 * dist / (projectionMatrix[1][1] * uPxH);
          float width = max(uW * mix(uThread, 1.0, wk), uMinPx * px * mix(0.8, 1.6, wk));
          w.xyz += side * aSide * width;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uT, uVis, uTailT, uLit, uDorm, uHeadI, uTailI; uniform vec3 uTail, uHead, uDormC;
        varying float vSide; varying float vS; varying vec4 vR0; varying vec4 vR1; varying float vWk;
        ${COMETS}
        void main(){
          float across = exp(-vSide * vSide * 3.2);
          float ts = tauS(vS, vR0.y, vR0.z);
          float head = 0.0, tail = 0.0, first = -1.0;
          for(int k = 0; k < 32; k++){
            if(float(k) >= vR1.x) break;
            float tl = vR0.x + float(k) * vR0.w * (0.75 + 0.5 * jit(float(k), vR1.w));
            float dt = uT - tl - ts;
            if(k == 0) first = dt;
            if(dt < -0.004) continue;
            head += exp(-pow(dt / 0.008, 2.0));
            tail += exp(-max(dt, 0.0) / uTailT);
          }
          // the thread: dormant bone before the first comet, a faint Cherenkov line after it
          float lit = smoothstep(0.0, 0.25, first);
          vec3 c = uDormC * uDorm * vR1.y * (1.0 - lit) + uTail * uLit * lit;
          c += uTail * uTailI * tail + uHead * uHeadI * head;
          // ends: fade in at the slit, out into the city
          float endF = smoothstep(0.0, 1.5, vS) * smoothstep(0.0, 1.0, vR1.z - vS);
          gl_FragColor = vec4(c * across * endF * uVis, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const ribbons = new THREE.Mesh(g, this.ribbonMat);
    ribbons.frustumCulled = false;
    ribbons.renderOrder = 4;
    this.group.add(ribbons);

    // ---- cities: a flare (camera-facing) and a ring on the ground as the first comet lands
    const nP: number[] = [];
    const nC: number[] = [];
    const nA: number[] = [];
    const nI: number[] = [];
    const rP: number[] = [];
    const rA: number[] = [];
    const rUV: number[] = [];
    const rI: number[] = [];
    this.cityW.forEach((p, i) => {
      const base = nP.length / 3;
      const nrm = p.clone().sub(this.C).normalize();
      const q = p.clone().addScaledVector(nrm, 0.3);
      for (const [cx, cy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        nP.push(q.x, q.y, q.z);
        nC.push(cx, cy);
        nA.push(this.arrive[i], hash(i * 9.1));
      }
      nI.push(base, base + 1, base + 2, base, base + 2, base + 3);
      // the ring: a quad on the ground
      const t1 = new THREE.Vector3().crossVectors(nrm, new THREE.Vector3(0, 0, 1)).normalize();
      const t2 = new THREE.Vector3().crossVectors(nrm, t1).normalize();
      const rb = rP.length / 3;
      const RS = 3.6;
      for (const [cx, cy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const v = p.clone().addScaledVector(nrm, 0.2).addScaledVector(t1, cx * RS).addScaledVector(t2, cy * RS);
        rP.push(v.x, v.y, v.z);
        rUV.push(cx, cy);
        rA.push(this.arrive[i]);
      }
      rI.push(rb, rb + 1, rb + 2, rb, rb + 2, rb + 3);
    });
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.Float32BufferAttribute(nP, 3));
    ng.setAttribute('aC', new THREE.Float32BufferAttribute(nC, 2));
    ng.setAttribute('aA', new THREE.Float32BufferAttribute(nA, 2));
    ng.setIndex(nI);
    this.nodeMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: -10 }, uVis: { value: 1 }, uPxH: { value: 1080 }, uHead: { value: L.head }, uTail: { value: L.tail }, uDormC: { value: L.dormant } },
      vertexShader: /* glsl */ `attribute vec2 aC; attribute vec2 aA; uniform float uT, uPxH; varying vec2 vC; varying vec2 vA;
        void main(){ vC = aC; vA = aA;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vec4 vp = viewMatrix * w;
          float dist = -vp.z;
          float px = 2.0 * dist / (projectionMatrix[1][1] * uPxH);
          float dt = uT - aA.x;
          // a city: a small bone pinpoint before, a flare when the first comet lands, then a steady blue light
          float r = max(px * 7.0, 0.5) * (1.0 + 2.2 * exp(-max(dt, 0.0) * 5.0) * step(0.0, dt));
          vp.xy += aC * r;
          gl_Position = projectionMatrix * vp; }`,
      fragmentShader: /* glsl */ `uniform float uT, uVis; uniform vec3 uHead, uTail, uDormC; varying vec2 vC; varying vec2 vA;
        void main(){
          float d = length(vC);
          float dt = uT - vA.x;
          float on = step(0.0, dt);
          float flash = on * exp(-max(dt, 0.0) * 4.0);
          float core = exp(-d * d * 22.0);
          float halo = exp(-d * d * 4.0) * 0.25;
          vec3 c = uDormC * core * 0.35 * (1.0 - on);
          c += (uHead * (core * 5.0 + halo * 2.0) * flash + uTail * (core * 2.2 + halo * 0.6) * on * (0.85 + 0.15 * sin(uT * 9.0 + vA.y * 6.3)));
          gl_FragColor = vec4(c * uVis * smoothstep(1.0, 0.7, d), 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const nodes = new THREE.Mesh(ng, this.nodeMat);
    nodes.frustumCulled = false;
    nodes.renderOrder = 5;
    this.group.add(nodes);
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(rP, 3));
    rg.setAttribute('aUV', new THREE.Float32BufferAttribute(rUV, 2));
    rg.setAttribute('aA', new THREE.Float32BufferAttribute(rA, 1));
    rg.setIndex(rI);
    this.ringMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: -10 }, uVis: { value: 1 }, uTail: { value: L.tail } },
      vertexShader: /* glsl */ `attribute vec2 aUV; attribute float aA; varying vec2 vUV; varying float vA;
        void main(){ vUV = aUV; vA = aA; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uT, uVis; uniform vec3 uTail; varying vec2 vUV; varying float vA;
        void main(){
          float dt = uT - vA;
          if(dt < 0.0) discard;
          float d = length(vUV);
          float rr = 1.0 - exp(-dt * 3.2);
          float w = 0.035 + 0.05 * rr;
          float ring = exp(-pow((d - rr) / w, 2.0)) * exp(-dt * 3.0) * 0.7;
          float pool = exp(-d * d * 30.0) * 0.5 * (0.4 + 0.6 * exp(-dt * 3.0));
          gl_FragColor = vec4(uTail * (ring * 1.6 + pool) * uVis, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const rings = new THREE.Mesh(rg, this.ringMat);
    rings.frustumCulled = false;
    rings.renderOrder = 4;
    this.group.add(rings);
  }

  /** world point over a city (or any lon/lat), h units above the ground */
  world(lon: number, lat: number, h = 0, out = new THREE.Vector3()) {
    return out.copy(llDir(lon, lat)).applyQuaternion(this.q).multiplyScalar(this.R + h).add(this.C);
  }

  /** the surf round the vault's footing: `foot` is the footing's world rectangle (it stands in the sea), `hot` the
   *  world point under the jet (the surf there takes the jet's light, by update({ surfHot })) */
  surf(foot: { x0: number; x1: number; z0: number; z1: number }, hot: THREE.Vector3) {
    const S = SURF;
    const NJ = 30;
    const step = 0.2;
    const base: { x: number; z: number; nx: number; nz: number; s: number }[] = [];
    let acc = 0;
    const side = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number) => {
      const L = Math.hypot(bx - ax, bz - az);
      const n = Math.max(2, Math.ceil(L / step));
      for (let i = 0; i < n; i++) {
        const k = i / n;
        base.push({ x: ax + (bx - ax) * k, z: az + (bz - az) * k, nx, nz, s: acc });
        acc += L / n;
      }
    };
    // the offset curve of a rectangle rounds its corners: a fan of normals at each corner
    const corner = (cx: number, cz: number, a0: number) => {
      for (let i = 0; i < 10; i++) {
        const a = a0 - (i / 10) * (Math.PI / 2);
        base.push({ x: cx, z: cz, nx: Math.cos(a), nz: Math.sin(a), s: acc });
        acc += (Math.PI / 2 / 10) * 1.2;
      }
    };
    const { x0, x1, z0, z1 } = foot;
    side(x0, z1, x1, z1, 0, 1);
    corner(x1, z1, Math.PI / 2);
    side(x1, z1, x1, z0, 1, 0);
    corner(x1, z0, 0);
    side(x1, z0, x0, z0, 0, -1);
    corner(x0, z0, -Math.PI / 2);
    side(x0, z0, x0, z1, -1, 0);
    corner(x0, z1, -Math.PI);
    base.push({ ...base[0], s: acc });
    const N = base.length;
    const pos = new Float32Array(N * (NJ + 1) * 3);
    const aS = new Float32Array(N * (NJ + 1));
    const aO = new Float32Array(N * (NJ + 1));
    const C = this.C;
    const R = this.R;
    for (let i = 0; i < N; i++)
      for (let j = 0; j <= NJ; j++) {
        const o = S.width * Math.pow(j / NJ, 1.6);
        const b = base[i];
        const x = b.x + b.nx * o;
        const z = b.z + b.nz * o;
        const dx = x - C.x;
        const dz = z - C.z;
        const y = C.y + Math.sqrt(R * R - dx * dx - dz * dz) + 0.03;
        const v = i * (NJ + 1) + j;
        pos.set([x, y, z], v * 3);
        aS[v] = b.s;
        aO[v] = o;
      }
    const idx: number[] = [];
    for (let i = 0; i < N - 1; i++)
      for (let j = 0; j < NJ; j++) {
        const a = i * (NJ + 1) + j;
        const b = a + NJ + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b); // facing up (the path runs clockwise seen from above)
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
    g.setAttribute('aO', new THREE.BufferAttribute(aO, 1));
    g.setIndex(idx);
    this.surfMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uVis: { value: 1 },
        uHotI: { value: 0 },
        uHotPos: { value: hot.clone() },
        uMoon: { value: S.moon },
        uHot: { value: S.hot },
        uHotR: { value: S.hotR },
        uW: { value: S.width },
        uCore: { value: S.core },
        uFoam: { value: S.foam },
        uRing0: { value: S.ring0 },
        uRingGap: { value: S.ringGap },
        uRingW: { value: S.ringW },
        uRing: { value: S.ring },
        uBreathe: { value: S.breathe },
      },
      vertexShader: /* glsl */ `attribute float aS; attribute float aO; varying float vS; varying float vO; varying vec3 vW;
        void main(){ vS = aS; vO = aO; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform float uTime, uVis, uHotI, uMoon, uHot, uHotR, uW, uCore, uFoam, uRing0, uRingGap, uRingW, uRing, uBreathe;
        uniform vec3 uHotPos; varying float vS; varying float vO; varying vec3 vW;
        float h1(float n){ return fract(sin(n) * 43758.5453); }
        float n1(float x){ float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
        float line(float o, float c, float w){ float aa = fwidth(o) * 1.2; return 1.0 - smoothstep(w, w + aa, abs(o - c)); }
        void main(){
          // the foam: a broken hairline hugging the footing over a soft wash
          float brk = smoothstep(0.2, 0.8, n1(vS * 0.7 + uTime * 0.2)) * 0.65 + 0.35;
          float foam = line(vO, uCore, uFoam) * brk + exp(-vO * 5.0) * 0.22;
          // engraved contour lines on the water following the footing out, slightly wavy, breathing, fading out
          float wk = 0.0;
          for (int k = 0; k < ${S.rings}; k++) {
            float fk = float(k);
            float c = uRing0 + fk * uRingGap + fk * fk * 0.15 + 0.08 * (n1(vS * 0.15 + fk * 5.0) - 0.5) + uBreathe * sin(uTime * 0.6 + vS * 0.3 + fk * 1.7);
            float a = (1.0 - fk * 0.28) * (0.55 + 0.45 * n1(vS * 0.06 + fk * 9.0));
            wk += line(vO, c, uRingW) * a;
          }
          float hot = exp(-distance(vW, uHotPos) / uHotR) * uHotI;
          vec3 bone = vec3(0.86, 0.83, 0.75);
          vec3 cold = vec3(0.72, 0.84, 1.0);
          vec3 c = (foam + uRing * wk) * (bone * uMoon + cold * uHot * hot);
          gl_FragColor = vec4(c * uVis, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const m = new THREE.Mesh(g, this.surfMat);
    m.renderOrder = 1;
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }

  /** a world direction in the planet frame (for its sun and moon) */
  toPlanet(v: THREE.Vector3) {
    return v.clone().normalize().applyQuaternion(this.q.clone().invert());
  }

  update(t: number, o: { t0: number; vis?: number; sun?: THREE.Vector3; moon?: THREE.Vector3; sunI?: number; moonI?: number; atmo?: number; stars?: number; surfHot?: number }) {
    const vis = o.vis ?? 1;
    const tt = t - o.t0;
    if (this.surfMat) {
      const u = this.surfMat.uniforms;
      u.uTime.value = t;
      u.uVis.value = vis;
      u.uHotI.value = o.surfHot ?? 0;
    }
    for (const m of [this.ribbonMat, this.nodeMat, this.ringMat]) {
      m.uniforms.uT.value = tt;
      m.uniforms.uVis.value = vis;
      if (m.uniforms.uPxH) m.uniforms.uPxH.value = this.cin.pxH;
    }
    this.planet.update({
      center: this.C,
      radius: this.R,
      q: this.q,
      t,
      sun: o.sun ? this.toPlanet(o.sun) : this.planet.P.sun,
      sunI: o.sunI ?? 0.5,
      dawnWarm: 0.2,
      moon: o.moon ? this.toPlanet(o.moon) : this.planet.P.moon,
      moonI: o.moonI ?? 1.0,
      lights: 1,
      surfLights: 1,
      vis,
      cloud: 0.55,
      stars: o.stars ?? 0.8,
      atmo: o.atmo ?? 1,
      airglow: 1,
      engrave: 1,
      grid: 0,
      waveTheta: -1,
      shimmer: 0.1,
      mie: 0.015,
    });
  }
}

function polyLen(p: THREE.Vector3[]) {
  let L = 0;
  for (let i = 1; i < p.length; i++) L += p[i].distanceTo(p[i - 1]);
  return L;
}
function smooth01(x: number) {
  const k = x < 0 ? 0 : x > 1 ? 1 : x;
  return k * k * (3 - 2 * k);
}
