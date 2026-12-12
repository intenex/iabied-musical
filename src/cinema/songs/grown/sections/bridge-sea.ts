import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { engraveMaterial, withGlow } from '../../../kit/engrave.ts';
import { buildPlane, buildShip, vesselUniforms, type Plane, type Ship, type VesselUniforms } from '../../../heroes/vessels.ts';
import { clamp01, easeInOutCubic, easeOutExpo, lerp, noise1, seg, smooth, spring } from '../../../kit/anim.ts';
import { HUD, callout, frameMarks } from '../../../hud.ts';
import { Threads } from './bridge-threads.ts';
import { blockFont, blockMaterial, type BlockMaterial } from '../../../heroes/blocktype.ts';
import { lockToCuts } from './cutlock.ts';
import { BRIDGE } from '../copy.ts';

/**
 * "A sailboat and a plane can reach the same shore / Different machines, a
 * different core". Match cut: the ink dot becomes a pale dawn sun, and a
 * crash zoom out reveals an engraved sea (copperplate wave lines, a glitter
 * path of thick bright strokes), a full-rigged ship and an airliner both
 * converging on one headland. On "Different", an x-ray scan sweeps across
 * both: canvas and wind vs turbofans.
 */

// ---------------------------------------------------------------- waves (shared by shader and JS)
/** the wide after the crash zoom (to "Different"): its vertical fov and the look point's x, 16:9 / 9:16. The tall frame
 *  needs the wider fov and the look a touch left, or the ship's bow is cut by the left edge (at 58 / -1.0) */
const SEA_WIDE = { l: { fov: 38, x: 1.5 }, p: { fov: 64, x: -2.6 } };
/**
 * The x-ray plate's callouts (copy.ts BRIDGE.sea.who): which machine is which. `tShip`/`tPlane`: seconds after
 * "Different" (the scan has crossed each by then); `shipAt`/`planeAt`: the point each ring sits on, from the hull's
 * waterline / the fuselage's centre (world units); per aspect, the leader's end from the ring (`dx`, `dy` px), the ring's
 * radius `r` and the label scale `k` (1 = 13 px; ~1.6 reads on a phone).
 */
const WHO = {
  tShip: 0.3,
  tPlane: 0.38,
  shipAt: new THREE.Vector3(0, 1.6, 0),
  planeAt: new THREE.Vector3(0, 0, 0),
  l: { r: 30, k: 1.7, ship: { dx: -150, dy: -40 }, plane: { dx: 120, dy: -110 } },
  p: { r: 30, k: 2.0, ship: { dx: -110, dy: -70 }, plane: { dx: 110, dy: -70 } },
};
/**
 * 9:16 only (sweep 10 round 8): the film's soft dark pool under the two-row read-along for the length of the shot, as
 * v2.ts's COIL_LYRIC_SHADE does, so the words don't sit on the pale mist (161.6) or the bright crests (162.4, 164.6).
 * `y`, `rx`, `ry`: the pool's centre and radii as fractions of the frame (rx of the width, ry of the height); `a` its
 * darkest alpha; `inFrom`/`inTo` its fade-in, seconds after the shot's cut (the crash zoom off the sun); `fade` its
 * fade-out before the cut to the theatre (s). `?seashade=0` shows the shot as it was.
 */
const SEA_LYRIC_SHADE = { a: 0.88, y: 0.805, rx: 0.66, ry: 0.11, fade: 0.12, inFrom: 0.5, inTo: 1.15 };
const SEA_SHADE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('seashade') !== '0';
const WAVES: [number, number, number, number, number][] = [
  // dirX, dirZ, wavelength, amplitude, speed
  [0.3, 1, 9, 0.16, 1.2],
  [-0.5, 0.85, 5.3, 0.09, 1.6],
  [0.9, 0.45, 3.1, 0.05, 2.1],
  [-0.2, 1, 2.0, 0.03, 2.6],
  [0.7, -0.7, 13, 0.1, 0.9],
];
function waveH(x: number, z: number, t: number) {
  let h = 0;
  for (const [dx, dz, wl, a, sp] of WAVES) {
    const l = Math.hypot(dx, dz);
    const k = (Math.PI * 2) / wl;
    h += a * Math.sin(k * ((dx / l) * x + (dz / l) * z) - sp * t * k * 0.35 * 2);
  }
  return h;
}
const WAVE_GLSL = /* glsl */ `
const int NW = ${WAVES.length};
const vec4 WD[NW] = vec4[NW](${WAVES.map(([dx, dz, wl, a]) => { const l = Math.hypot(dx, dz); return `vec4(${(dx / l).toFixed(4)}, ${(dz / l).toFixed(4)}, ${((Math.PI * 2) / wl).toFixed(4)}, ${a.toFixed(4)})`; }).join(',')});
const float WS[NW] = float[NW](${WAVES.map((w) => w[4].toFixed(3)).join(',')});
vec3 waveHD(vec2 p, float t){ // height, d/dx, d/dz
  vec3 r = vec3(0.0);
  for(int i=0;i<NW;i++){
    float k = WD[i].z; float ph = k*dot(WD[i].xy, p) - WS[i]*t*k*0.7;
    r.x += WD[i].w*sin(ph);
    r.yz += WD[i].w*k*cos(ph)*WD[i].xy;
  }
  return r;
}
`;

export class SeaShot {
  readonly group = new THREE.Group();
  U: VesselUniforms = vesselUniforms();
  UP: VesselUniforms = vesselUniforms();
  ship!: Ship;
  plane!: Plane;
  ocean!: THREE.Mesh;
  oceanMat!: THREE.ShaderMaterial;
  sky!: THREE.Mesh;
  skyMat!: THREE.ShaderMaterial;
  land!: THREE.Mesh;
  wind = new Threads(90, 40);
  headings = new Threads(4, 48);
  plaque = new THREE.Group();
  plaqueLetters: { mesh: THREE.Mesh; mat: BlockMaterial; home: THREE.Vector3 }[] = [];
  plaquePlate!: THREE.Mesh;
  marker = new THREE.Vector3(5.5, 3.0, -68);
  trails = new Threads(4, 40);
  sunDir = new THREE.Vector3(-0.08, 0.1, -1).normalize();
  shore = new THREE.Vector3(9, 0, -78);
  /** fallbacks (shot start, line onsets, cut); all set from the clock by bridge.ts / setup */
  t0 = 160.55;
  tLine = 160.78;
  tPlane = 162.34;
  tSame = 163.28;
  tDiff = 164.22;
  tCore = 165.6;
  tEnd = 165.95;

  async setup(ctx: SectionCtx) {
    const lines = ctx.clock.linesIn('bridge');
    const L5 = lines[4];
    const L6 = lines[5];
    const w = (l: typeof L5, k: number, d: number) => l?.words[k]?.t0 ?? d;
    this.tLine = L5?.t0 ?? this.tLine;
    this.tPlane = w(L5, 4, this.tPlane);
    this.tSame = w(L5, 8, this.tSame);
    this.tDiff = L6?.t0 ?? this.tDiff;
    this.tCore = w(L6, 4, this.tCore);
    // --- sky: engraved horizontal hatching, a pale sun
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { uInvPV: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() }, uSun: { value: this.sunDir }, uSunR: { value: 0.014 }, uPix: { value: 0.001 }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform mat4 uInvPV; uniform vec3 uCamPos, uSun; uniform float uSunR, uPix, uTime; varying vec2 vUv;
        ${NOISE}
        void main(){
          vec4 wp = uInvPV * vec4(vUv*2.0 - 1.0, 1.0, 1.0); wp /= wp.w;
          vec3 rd = normalize(wp.xyz - uCamPos);
          float el = asin(clamp(rd.y, -1.0, 1.0));
          vec3 bone = vec3(0.93, 0.89, 0.82);
          float sd = acos(clamp(dot(rd, uSun), -1.0, 1.0));
          // tone of the grey dawn: dark overhead, a luminous band at the horizon, a halo round the sun
          float cloud = smoothstep(0.42, 0.78, fbm3(vec3(rd.x*2.2 + uTime*0.008, el*14.0, rd.z*2.2)));
          float tone = 0.05 + 0.4*exp(-max(el, 0.0)*9.0) + 0.55*exp(-sd*7.0) + 0.5*exp(-sd*30.0);
          tone *= 0.75 + 0.5*cloud;
          // engraved: tone is carried by the width of horizontal lines on a fixed screen pitch
          float pitch = uPix * 5.5;
          float f = el / pitch + 0.18*sin(rd.x*23.0 + rd.z*17.0) + 0.1*sin(rd.x*71.0 - el*40.0);
          float aa = fwidth(f) * 1.1;
          float w = clamp(tone * tone * 1.1, 0.03, 0.58);
          float L = 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, abs(fract(f) - 0.5));
          vec3 col = vec3(0.006, 0.007, 0.009) + bone * L * (0.16 + 0.55*tone);
          col += bone * 0.04 * exp(-sd*5.0);
          col *= smoothstep(-0.03, 0.0, el) * 0.8 + 0.2;
          // the sun: a pale disc with a crisp limb
          float disc = 1.0 - smoothstep(uSunR - uPix*1.5, uSunR + uPix*1.5, sd);
          col = mix(col, bone * 2.2, disc);
          gl_FragColor = vec4(col, 1.0);
        }`,
      depthTest: false,
      depthWrite: false,
    });
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    const pv = new THREE.Matrix4();
    this.sky.onBeforeRender = (r, _s, camera) => {
      camera.updateMatrixWorld();
      this.skyMat.uniforms.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      this.skyMat.uniforms.uInvPV.value.copy(pv).invert();
      const cam = camera as THREE.PerspectiveCamera;
      this.skyMat.uniforms.uPix.value = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / r.getDrawingBufferSize(new THREE.Vector2()).y;
    };
    this.group.add(this.sky);
    // --- ocean: displaced grid with engraved wave lines
    const og = new THREE.PlaneGeometry(420, 420, 360, 360);
    og.rotateX(-Math.PI / 2);
    this.oceanMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uSun: { value: this.sunDir }, uShip: { value: new THREE.Vector4(0, 0, 1, 0) }, uFogD: { value: 0.012 } },
      vertexShader: /* glsl */ `
        uniform float uTime; varying vec3 vW; varying vec3 vN;
        ${WAVE_GLSL}
        void main(){
          vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
          vec3 h = waveHD(p.xz, uTime);
          p.y += h.x;
          vW = p; vN = normalize(vec3(-h.y, 1.0, -h.z));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uFogD; uniform vec3 uSun; uniform vec4 uShip; varying vec3 vW; varying vec3 vN;
        ${NOISE}
        ${WAVE_GLSL}
        void main(){
          vec3 n = normalize(vN);
          vec3 v = normalize(cameraPosition - vW);
          vec3 r = reflect(-v, n);
          float glit = pow(clamp(dot(r, uSun), 0.0, 1.0), 90.0);
          float sky = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0);
          float dif = clamp(dot(n, normalize(uSun + vec3(0.0, 0.6, 0.0))), 0.0, 1.0);
          // engraving: lines along the crests (iso-lines of z warped by the wave height)
          vec3 h = waveHD(vW.xz, uTime);
          float f = (vW.z * 3.4 + h.x * 7.0 + 0.5*sin(vW.x*0.35 + vW.z*0.2));
          float aa = fwidth(f) * 1.1;
          // Kelvin wake behind the ship: extra bright churned lines in a 19.5 degree wedge
          vec2 sp = vW.xz - uShip.xy; vec2 fw = uShip.zw;
          float along = -dot(sp, fw); float across = abs(dot(sp, vec2(-fw.y, fw.x)));
          float wake = along > 0.0 ? smoothstep(0.36*along + 0.8, 0.3*along, across) * exp(-along*0.035) : 0.0;
          float lit = clamp(0.12 + dif*0.2 + glit*1.8 + sky*0.35 + wake*0.6, 0.0, 1.0);
          float w = mix(0.04, 0.8, lit*lit);
          float L = 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, abs(fract(f) - 0.5));
          float far = smoothstep(0.35, 1.0, aa);
          vec3 bone = vec3(0.93, 0.89, 0.82);
          vec3 col = vec3(0.004, 0.005, 0.007) + bone * L * (0.2 + 1.6*glit + 0.3*sky + 0.6*wake) * (1.0 - far);
          col += bone * far * (0.05 + 0.5*glit + 0.12*sky);
          float d = length(cameraPosition - vW);
          col = mix(col, vec3(0.06, 0.06, 0.064), 1.0 - exp(-d*uFogD));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.ocean = new THREE.Mesh(og, this.oceanMat);
    this.ocean.frustumCulled = false;
    this.group.add(this.ocean);
    // --- the shore: a headland with contour engraving, a lighthouse
    const lg = new THREE.PlaneGeometry(160, 60, 220, 90);
    lg.rotateX(-Math.PI / 2);
    const la = lg.getAttribute('position');
    for (let i = 0; i < la.count; i++) {
      const x = la.getX(i);
      const z = la.getZ(i);
      const ridge = Math.exp(-Math.pow((x - 18) / 26, 2)) * 9 + Math.exp(-Math.pow((x + 30) / 30, 2)) * 3.5;
      const n = noise1(x * 0.18, 3) * 1.4 + noise1(x * 0.6 + z * 0.3, 7) * 0.5;
      const shoreFall = smooth(clamp01((-z + 18) / 26));
      la.setY(i, Math.max(-1.5, (ridge + n) * shoreFall - 1.2 + 0.03 * z * 0));
    }
    lg.computeVertexNormals();
    withGlow(lg);
    const lm = engraveMaterial({ mode: 'contour', freq: 3.2, warp: 0.5, keyDir: new THREE.Vector3(0.4, 0.6, 0.7), rimAmt: 0.3, fog: new THREE.Color(0.06, 0.06, 0.064), fogDensity: 0.014 });
    this.land = new THREE.Mesh(lg, lm);
    this.land.position.set(this.shore.x - 10, 0, this.shore.z - 22);
    this.group.add(this.land);
    const lh = new THREE.Group();
    const tower = new THREE.Mesh(withGlow(new THREE.CylinderGeometry(0.9, 1.3, 9, 16)), engraveMaterial({ mode: 'axis', freq: 3, axis: new THREE.Vector3(0, 1, 0), fog: new THREE.Color(0.06, 0.06, 0.064), fogDensity: 0.014 }));
    tower.position.y = 4.5;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.9, 2.6) }));
    lamp.position.y = 9.6;
    lh.add(tower, lamp);
    lh.position.set(this.shore.x + 6, 7.2, this.shore.z - 12);
    this.group.add(lh);
    // --- the machines
    this.ship = buildShip(this.U);
    this.plane = buildPlane(this.UP);
    this.group.add(this.ship.group, this.plane.group);
    this.group.add(this.wind.mesh, this.trails.mesh, this.headings.mesh);
    // the plaque: SAME SHORE in engraved display type on a survey plate, standing on the headland
    const font = await blockFont({ depth: 0.25, bevel: 0.03, curveSegments: 5, bevelSegments: 1 });
    const size = 2.0;
    const { xs, width } = font.layout(BRIDGE.sea.plaque, 0.08);
    [...BRIDGE.sea.plaque].forEach((ch, i) => {
      if (ch === ' ') return;
      const mat = blockMaterial({ mode: 0, lineFreq: 14, fogDensity: 0.004, fog: new THREE.Color(0.06, 0.06, 0.064), rimAmt: 0.4, emit: 0.35 });
      mat.uniforms.uKey.value.set(-0.35, 0.5, 0.8).normalize();
      const mesh = new THREE.Mesh(font.glyph(ch), mat);
      mesh.scale.setScalar(size);
      const home = new THREE.Vector3((xs[i] - width / 2) * size, 0, 0);
      mesh.position.copy(home);
      this.plaque.add(mesh);
      this.plaqueLetters.push({ mesh, mat, home });
    });
    const plateG = withGlow(new THREE.BoxGeometry(width * size + 2.2, size * 2.05, 0.18));
    this.plaquePlate = new THREE.Mesh(plateG, engraveMaterial({ mode: 'hatch', freq: 5, line: 0x55524c, base: 0x040405, keyDir: new THREE.Vector3(-0.35, 0.5, 0.8), rimAmt: 0.2, fog: new THREE.Color(0.06, 0.06, 0.064), fogDensity: 0.004 }));
    this.plaquePlate.position.set(0, size * 0.35, -0.3);
    this.plaque.add(this.plaquePlate);
    this.plaque.position.copy(this.marker);
    this.plaque.rotation.y = -0.12;
    this.group.add(this.plaque);
    for (const U of [this.U, this.UP]) {
      U.uKey.value.set(U === this.UP ? 0.3 : -0.35, U === this.UP ? -0.25 : 0.5, 0.85).normalize();
      U.uFog.value.setRGB(0.06, 0.06, 0.064);
      U.uFogD.value = 0.012;
    }
  }

  shipPose(t: number) {
    // sails from the left toward the headland
    const u = (t - this.t0) / 6;
    const start = new THREE.Vector3(-6.2, 0, -12.5);
    const dir = this.shore.clone().setY(0).sub(start).normalize();
    const p = start.clone().addScaledVector(dir, u * 4.2);
    const yaw = Math.atan2(-dir.z, dir.x);
    const h = waveH(p.x, p.z, t);
    const pitch = (waveH(p.x + dir.x * 2, p.z + dir.z * 2, t) - waveH(p.x - dir.x * 2, p.z - dir.z * 2, t)) * 0.22;
    const roll = Math.sin(t * 1.1) * 0.04 + (waveH(p.x - dir.z, p.z + dir.x, t) - waveH(p.x + dir.z, p.z - dir.x, t)) * 0.2;
    return { p: p.setY(h - 0.35), yaw, pitch, roll, dir };
  }

  planePose(t: number) {
    // roars over the camera from behind on "plane", recedes toward the headland
    const u = clamp01((t - (this.tPlane - 0.45)) / (this.tDiff - this.tPlane + 0.45));
    const a = new THREE.Vector3(1.5, 6.2, 18);
    const b = this.shore.clone().add(new THREE.Vector3(-7, 10, 16));
    const k = 1 - Math.pow(1 - u, 2.2);
    const p = a.clone().lerp(b, k);
    const dir = b.clone().sub(a).normalize();
    const yaw = Math.atan2(-dir.z, dir.x);
    const pitch = Math.asin(dir.y);
    return { p, yaw, pitch, bank: 0.1 * Math.sin(t * 0.7), dir };
  }

  /** x-ray plate: both machines side by side in profile, tracked by the camera */
  xrayPoses(t: number) {
    const k = t - this.tDiff;
    const base = new THREE.Vector3(0, 0, -30);
    const dir = new THREE.Vector3(1, 0, 0);
    const shipP = base.clone().add(new THREE.Vector3(k * 1.6, waveH(base.x + k * 1.6, base.z, t) - 0.35, 0));
    const planeP = base.clone().add(new THREE.Vector3(1.5 + k * 1.9, 9.2, -5));
    return { shipP, planeP, dir };
  }

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    // the cut to the x-ray plate on "Different" never blends the two (cutlock.ts)
    const t = lockToCuts(sub.t, sub.frameT, [this.tDiff]);
    const portrait = cin.portrait;
    this.oceanMat.uniforms.uTime.value = t;
    this.skyMat.uniforms.uTime.value = t;
    const X = t >= this.tDiff ? this.xrayPoses(t) : null;
    // ship
    const S = this.shipPose(t);
    if (X) {
      S.p.copy(X.shipP);
      S.yaw = 0;
      S.dir.copy(X.dir);
    }
    const ss = 0.62;
    this.ship.group.position.copy(S.p);
    this.ship.group.rotation.set(0, 0, 0);
    this.ship.group.rotateY(S.yaw);
    this.ship.group.rotateZ(S.pitch);
    this.ship.group.rotateX(S.roll);
    this.ship.group.scale.setScalar(ss);
    this.oceanMat.uniforms.uShip.value.set(S.p.x, S.p.z, S.dir.x, S.dir.z);
    // plane
    const P = this.planePose(t);
    if (X) {
      P.p.copy(X.planeP);
      P.yaw = 0;
      P.pitch = 0.02;
      P.dir.copy(X.dir);
    }
    this.plane.group.position.copy(P.p);
    this.plane.group.rotation.set(0, 0, 0);
    this.plane.group.rotateY(P.yaw);
    this.plane.group.rotateZ(P.pitch);
    this.plane.group.rotateX(P.bank);
    this.plane.group.scale.setScalar(0.7);
    for (const f of this.plane.fans) f.rotation.x = t * 45;
    // ---- shots
    const tDiff = this.tDiff;
    const xrayShot = t >= tDiff;
    let pos: THREE.Vector3;
    let look: THREE.Vector3;
    let fov: number;
    let focus: number;
    let aperture = 0.02;
    if (!xrayShot) {
      // match cut: a telephoto on the sun, then a crash zoom out
      const camP = new THREE.Vector3(-1.5, 1.35, 7);
      const z = easeInOutCubic(seg(t, this.t0 + 0.42, this.t0 + 1.35));
      const sunT = camP.clone().addScaledVector(this.sunDir, 100);
      const W = SEA_WIDE[portrait ? 'p' : 'l'];
      const wide = new THREE.Vector3(W.x, 3.0, -40);
      pos = camP.clone().add(new THREE.Vector3(0.9 * smooth(seg(t, this.t0 + 1, tDiff)), 0.25 * smooth(seg(t, this.t0 + 1, tDiff)), -1.8 * smooth(seg(t, this.t0 + 1, tDiff))));
      look = sunT.clone().lerp(wide, z);
      const fovWide = W.fov;
      fov = Math.exp(lerp(Math.log(portrait ? 3.1 : 2.2), Math.log(fovWide), z));
      focus = lerp(100, 24, z);
      aperture = 0.012 * z;
    } else {
      // x-ray plate: a 3/4 two-shot from ahead, tracking at the machines' speed
      const k = t - tDiff;
      const mid = S.p.clone().lerp(P.p, 0.5);
      pos = new THREE.Vector3(mid.x + 9.5 + k * 1.2, portrait ? 3.4 : 2.6, S.p.z + (portrait ? 26 : 17.5));
      look = new THREE.Vector3(mid.x - 0.8, portrait ? 4.9 : 4.5, S.p.z - 2.5);
      fov = portrait ? 52 : 42;
      focus = pos.distanceTo(S.p) - 1;
      aperture = 0.028;
    }
    const sh = new THREE.Vector3(noise1(t * 0.9, 1), noise1(t * 0.8, 2), 0).multiplyScalar(0.03);
    cin.shot(pos.add(sh), look, { fov, focus, aperture, roll: noise1(t * 0.3, 5) * 0.01 });
    // ---- x-ray: a scan plane sweeping across the frame (camera right vector)
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cin.camera.quaternion);
    const scanU = easeInOutCubic(seg(t, tDiff + 0.05, tDiff + 0.85));
    const xr = xrayShot ? 1 : 0;
    const core = Math.exp(-Math.max(0, t - this.tCore) / 0.35) * (t >= this.tCore ? 1 : 0);
    for (const [U, c] of [
      [this.U, S.p],
      [this.UP, P.p],
    ] as const) {
      U.uScanN.value.copy(right).multiplyScalar(-1);
      // the plane sweeps from the left of the frame to the right: points left of it are x-rayed
      const extent = 12;
      U.uScanD.value = -(right.dot(c) + lerp(-extent, extent, scanU));
      U.uXray.value = xr;
      U.uCore.value = core;
      U.uTime.value = t;
    }
    this.ship.interior.visible = xrayShot;
    this.plane.interior.visible = xrayShot;
    // wind through the canvas (x-ray only): streamlines from astern, through the sails
    this.wind.clear();
    if (xrayShot) {
      const m = this.ship.group.matrixWorld;
      this.ship.group.updateMatrixWorld(true);
      this.ship.sailPts.forEach((sp, i) => {
        if (i >= this.wind.n) return;
        const w1 = Math.sin(i * 2.1 + t * 1.3) * 0.6;
        const w2 = Math.cos(i * 1.3 + t * 0.9) * 0.5;
        const a = sp.clone().add(new THREE.Vector3(-8, 0.6 * Math.sin(i * 0.7) + w2, 1.4 * Math.sin(i * 1.9))).applyMatrix4(m);
        const b1 = sp.clone().add(new THREE.Vector3(-5, w1, 0.8 * Math.sin(i * 1.9) - w2 * 0.5)).applyMatrix4(m);
        const b2 = sp.clone().add(new THREE.Vector3(-1.6, -w1 * 0.4, 0.3 * Math.sin(i))).applyMatrix4(m);
        const d = sp.clone().add(new THREE.Vector3(0.05, 0, 0)).applyMatrix4(m);
        this.wind.set(i, a, b1, b2, d, { alpha: 0.55 * scanU, width: 1.2, reveal: 1, phase: (i * 0.37) % 1, hue: 0.85, pulse: 1.2, speed: 1.1 + core, taper: 1 });
      });
    }
    this.wind.commit(t);
    // contrails
    this.trails.clear();
    this.plane.group.updateMatrixWorld(true);
    this.plane.engines.forEach((e, i) => {
      const m = this.plane.group.matrixWorld;
      const a = e.clone().add(new THREE.Vector3(-1.2, 0, 0)).applyMatrix4(m);
      const b = e.clone().add(new THREE.Vector3(-30, 0.4, 0)).applyMatrix4(m);
      this.trails.set(i, b, b.clone().lerp(a, 0.33), b.clone().lerp(a, 0.66), a, { alpha: 0.35, width: 2.4, reveal: 1, hue: 0, pulse: 0, taper: 1 });
    });
    this.trails.commit(t);
    // the plaque rises on "same", heading lines converge on it on "shore"
    const pa = this.tSame - 0.1;
    this.plaque.visible = !xrayShot && t > pa;
    this.plaqueLetters.forEach((L, i) => {
      const a = pa + i * 0.03;
      const u = spring(t, a, 2.2, 0.55);
      L.mesh.position.set(L.home.x, L.home.y - 1.2 * (1 - u), L.home.z);
      L.mesh.visible = t > a;
      L.mat.uniforms.uHot.value = Math.exp(-Math.max(0, t - a) / 0.3) * (t >= a ? 1.2 : 0);
      L.mat.uniforms.uHotCol.value.setRGB(0.9, 0.9, 0.95);
    });
    this.plaquePlate.scale.set(1, easeOutExpo(clamp01((t - pa) / 0.35)), 1);
    this.headings.clear();
    if (!xrayShot) {
      const conv = easeOutExpo(clamp01((t - (this.tSame + 0.1)) / 0.55));
      const target = this.marker.clone().add(new THREE.Vector3(0, -1.8, 0));
      [S.p.clone().add(new THREE.Vector3(0, 2.5, 0)), P.p.clone()].forEach((from, k) => {
        const mid = from.clone().lerp(target, 0.5).add(new THREE.Vector3(0, k === 0 ? 3 : 1.5, 0));
        this.headings.set(k, from, from.clone().lerp(mid, 0.66), target.clone().lerp(mid, 0.66), target, { alpha: 1.0 * conv, width: 2.2, reveal: conv, phase: k * 0.5, hue: 0, pulse: 1.6, speed: 0.9, taper: 0 });
      });
    }
    this.headings.commit(t);
    // ---- grade: dawn grey
    const G = cin.grade;
    G.exposure = 1.05;
    G.bloom = 0.3;
    G.bloomRadius = 0.7;
    G.halation = 0.08;
    G.vignette = 0.45;
    G.aberration = 0.5;
    G.grain = 0.07;
    G.saturation = 0.5;
    G.contrast = 1.06;
    G.lift = [0, 0, 0];
    G.flash = xrayShot ? 0.35 * Math.exp(-Math.max(0, t - tDiff) / 0.08) : 0;
    G.flashColor = [0.7, 0.8, 1.0];
    cin.scene.background = new THREE.Color(0x05070b);
  }

  hud(ctx: SectionCtx, t: number) {
    const { cin } = ctx;
    const a = clamp01((t - this.tLine) / 0.4);
    frameMarks(cin.hud, cin.W, cin.H, 0.5 * a);
    if (cin.portrait && SEA_SHADE_ON) {
      const S = SEA_LYRIC_SHADE;
      // in with the crash zoom (on the pale sun the row already reads, and a dark pool there is a stain), out at the cut
      const sa = S.a * smooth(seg(t, this.t0 + S.inFrom, this.t0 + S.inTo)) * (1 - smooth(seg(t, this.tEnd - S.fade, this.tEnd)));
      const c = cin.hud;
      const rx = cin.W * S.rx;
      c.save();
      c.translate(cin.W / 2, cin.H * S.y);
      c.scale(1, (cin.H * S.ry) / rx);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, `rgba(3,5,10,${sa})`);
      g.addColorStop(0.55, `rgba(3,5,10,${sa * 0.6})`);
      g.addColorStop(1, 'rgba(3,5,10,0)');
      c.fillStyle = g;
      c.fillRect(-rx, -rx, 2 * rx, 2 * rx);
      c.restore();
    }
    // WHO THEY ARE (sweep 9: the analogy never said): on the x-ray plate, once the scan has crossed them, the ship is
    // called A BRAIN and the plane AN AI (copy.ts BRIDGE.sea.who). Bone for the brain, the film's blue for the AI
    if (t >= this.tDiff) {
      const X = this.xrayPoses(t);
      const W = WHO[cin.portrait ? 'p' : 'l'];
      const marks: [THREE.Vector3, string, string, number, { dx: number; dy: number }][] = [
        [X.shipP.clone().add(WHO.shipAt), BRIDGE.sea.who.ship, HUD.bone, WHO.tShip, W.ship],
        [X.planeP.clone().add(WHO.planeAt), BRIDGE.sea.who.plane, HUD.blue, WHO.tPlane, W.plane],
      ];
      for (const [p, label, col, after, d] of marks) {
        const sp = cin.project(p);
        if (!sp.visible) continue;
        const k = smooth(seg(t, this.tDiff + after, this.tDiff + after + 0.25));
        callout(cin.hud, sp.x, sp.y, W.r, sp.x + d.dx, sp.y + d.dy, label, '', k, col, W.k);
      }
    }
  }
}
