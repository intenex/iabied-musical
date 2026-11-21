import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { ftRedLine, mkCanvas, mkTexture, h2, vnoise2 } from '../../../heroes/ft-page.ts';
import { buildWrench } from '../../../heroes/ft-gap.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { FT } from '../palette.ts';
import { woodMat, woodLight, woodSky, syncWood, type WoodLight, type WoodOpts } from './br-wood.ts';
import { landShell } from './br-world.ts';

/**
 * OUT OF REACH (builder C, v2 S1): space. Clean and black, a field of crisp
 * stars, the sun off the top left, Earth small and lit LEFT of THE GAP (here a
 * literal red line hanging in the dark, BEFORE | AFTER at its top), a space
 * probe that crosses the line and dwindles, and a chrome wrench (ft-gap's)
 * tumbling past in the foreground on the right: nobody's up there with it.
 * The chrome reflects a space environment built here (black, the sun, Earth's
 * blue), so it reads as polished metal and not as a mirror of a room.
 *
 * Units: metres-ish. The camera works near the origin looking down −z; the line
 * stands at z = LINE_Z, Earth further back on the left.
 *
 *   const sp = await SpaceSet.create(cin);  ctx.group.add(sp.group);
 *   sp.update(t, { probe: 0..1 along its path, wrench: { pos, rot } })
 */

export const SPACE_SET = {
  lineZ: -30,
  lineX: 0,
  /** the line's base and height (its top, with BEFORE | AFTER, sits in frame) */
  lineY0: -60,
  lineH: 64,
  earth: new THREE.Vector3(-34, -6, -110),
  /** 9:16: Earth's x (the tall frame cut it in half at the left edge) */
  earthXP: -27,
  earthR: 9,
  /** the sun's direction (toward the sun) */
  sun: new THREE.Vector3(-0.8, 0.45, 0.4).normalize(),
};

/**
 * SPACE AS A WOODCUT (sweep 10 round 3, critic 3's defect 2): the space shot was the film's one stock-3D image (a
 * photoreal Earth, a gold-foil probe, a chrome wrench, light type on black). Now it is printed in the bridge's
 * medium (br-wood.ts, the same subject as the bridge's probe at 126 s): the sky is the key block's uncut black with
 * the stars cut as nicks, Earth, the probe and the wrench are cut as white lines whose width is the tone, the print
 * has its paper margin (v2.ts `hud`) and the narrator is on his slip. `on` false = the photoreal set (`&spacewood=0`).
 *  `key`/`rim`/`fill`: the woodcut's light (the sun's direction is SPACE_SET.sun); `earth`: the globe's cut spacing
 *  (`freq` per metre, `px` on screen) and its land (`seed`, `share` of the globe, `lift` = the land's tone over the sea);
 *  `probe`/`wrench`: their cut spacing and tone lift; `margin`: the print's paper margin (px); `aperture`: the lens.
 */
export const SPACE_WOOD = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('spacewood') === '0'),
  keyAmt: 0.95,
  rimAmt: 0.5,
  fill: 0.04,
  earth: { freq: 1.6, px: 5, landFreq: 2.4, landPx: 3.5, seed: 3.1, share: 0.34, lift: 0.2 },
  probe: { freq: 4, px: 4, lift: 0.08 },
  wrench: { freq: 3, px: 4, lift: 0.12 },
  margin: 22,
  /** the lens on the print (the bridge's 0.006): the sky's cut stars stay nicks, not discs, when focus pulls to the wrench */
  aperture: 0.006,
};

/** every mesh under root printed as a woodcut: the cut pattern follows the part's shape (rods and drums cut along
 *  their length, dishes and rings in rings, boxes and the rest on each face's diagonal) */
function woodify(root: THREE.Object3D, L: WoodLight, o: WoodOpts) {
  root.traverse((n) => {
    const m = n as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry;
    const mode: WoodOpts['mode'] = g instanceof THREE.CylinderGeometry ? 'around' : g instanceof THREE.LatheGeometry || g instanceof THREE.TorusGeometry ? 'radial' : 'tri';
    m.material = woodMat(L, { ...o, mode, side: THREE.DoubleSide });
  });
}

// ---------------------------------------------------------------- stars
class Stars {
  readonly points: THREE.Points;
  constructor(lens: Record<string, THREE.IUniform>, n = 5200) {
    const pos = new Float32Array(n * 3);
    const mag = new Float32Array(n);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // uniform on the sphere, a denser band (the galaxy) across it
      let u = h2(i, 1) * 2 - 1;
      const a = h2(i, 2) * Math.PI * 2;
      if (i % 3 === 0) u = (h2(i, 3) - 0.5) * 0.35 + 0.15 * Math.sin(a * 2);
      const r = Math.sqrt(1 - u * u);
      const R = 300;
      // tilt the band
      const x = r * Math.cos(a), y = u, z = r * Math.sin(a);
      const ty = y * Math.cos(0.5) - x * Math.sin(0.5), tx = x * Math.cos(0.5) + y * Math.sin(0.5);
      pos.set([tx * R, ty * R, z * R], i * 3);
      // a few bright, many faint
      mag[i] = Math.pow(h2(i, 4), 7) * 1.0 + 0.06 + 0.12 * h2(i, 5);
      const temp = h2(i, 6);
      const c = temp < 0.2 ? [1.0, 0.82, 0.62] : temp > 0.85 ? [0.72, 0.82, 1.0] : [1, 0.97, 0.92];
      col.set(c, i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...lens, uAmt: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float aMag; attribute vec3 aCol;
        uniform mat4 uBaseView, uBaseProj; uniform float uPxH, uCoC, uFocus;
        varying float vA; varying vec3 vC; varying float vSoft;
        void main(){
          // the stars sit at infinity: rotate with the camera, never translate
          vec4 mv = uBaseView * vec4(position + cameraPosition, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(1.0, -mv.z);
          float core = (1.2 + 2.6 * aMag) * uPxH / 1080.0;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus) * 0.35;
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 64.0);
          vA = aMag * clamp((core*core)/(size*size), 0.03, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          vC = aCol;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uAmt; varying float vA; varying vec3 vC; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if (r > 1.0) discard;
          float f = mix(exp(-r*r*5.0), 0.8 + 0.2*smoothstep(0.6, 0.95, r), vSoft) * (1.0 - smoothstep(0.85, 1.0, r));
          gl_FragColor = vec4(vC * vA * f * 3.0 * uAmt, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = -10;
  }
}

// ---------------------------------------------------------------- Earth
/** Earth's look (sweep 7: it was a flat sphere of noise, lit in its own frame, so it never showed a night side).
 *  Lit in WORLD space by the sun: from this lens a gibbous Earth, day on the left, the terminator and the night's
 *  city lights on the side facing THE GAP. `cloud` = cover, `city` = how bright the night lights are, `twilight` =
 *  the warm band along the terminator, `halo` = the atmosphere's glow past the limb (× the planet's radius). */
export const EARTH_LOOK = { cloud: 0.42, city: 0.85, twilight: 0.55, glint: 0.9, halo: 1.11, haloGain: 1.15 };
function earthMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SPACE_SET.sun.clone() }, uTime: { value: 0 }, uCloud: { value: EARTH_LOOK.cloud }, uCity: { value: EARTH_LOOK.city }, uTw: { value: EARTH_LOOK.twilight }, uGlint: { value: EARTH_LOOK.glint } },
    vertexShader: /* glsl */ `
      varying vec3 vWN; varying vec3 vP; varying vec3 vW; varying vec3 vT; varying vec3 vB;
      void main(){
        vP = position;
        vWN = normalize(mat3(modelMatrix) * normal);
        // a tangent frame (world) for the relief's shading
        vec3 up = abs(normal.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 t = normalize(cross(up, normal));
        vT = normalize(mat3(modelMatrix) * t);
        vB = normalize(mat3(modelMatrix) * cross(normal, t));
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun; uniform float uTime, uCloud, uCity, uTw, uGlint;
      varying vec3 vWN; varying vec3 vP; varying vec3 vW; varying vec3 vT; varying vec3 vB;
      ${NOISE}
      float fbm6(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<6;i++){ s += a*vnoise(p); p = p*2.02 + 11.3; a *= 0.5; } return s; }
      // continents: domain-warped, so the coasts wander like real ones
      float landH(vec3 p){
        vec3 q = p * 1.9 + vec3(1.7, 0.3, 4.1);
        q += 0.55 * vec3(fbm3(q * 1.3), fbm3(q * 1.3 + 7.1), fbm3(q * 1.3 + 3.3));
        return fbm6(q);
      }
      void main(){
        vec3 p = normalize(vP);
        vec3 n = normalize(vWN);
        vec3 v = normalize(cameraPosition - vW);
        float lat = abs(p.y);
        float h = landH(p);
        float land = smoothstep(0.515, 0.535, h);
        // relief: the height's slope across the surface bends the normal (mountains catch the low sun)
        float e = 0.012;
        vec3 tp = normalize(p + e * normalize(cross(vec3(0.0, 1.0, 0.0), p) + 1e-4));
        vec3 bp = normalize(p + e * normalize(cross(p, normalize(cross(vec3(0.0, 1.0, 0.0), p) + 1e-4))));
        float dh1 = landH(tp) - h, dh2 = landH(bp) - h;
        vec3 nl = normalize(n - (vT * dh1 + vB * dh2) * 9.0 * land);
        // the ground: forest, grassland and desert by a moisture field and latitude, ice at the poles
        float moist = fbm3(p * 4.2 + 9.0) + 0.25 * (1.0 - smoothstep(0.15, 0.45, abs(lat - 0.42)));
        vec3 forest = vec3(0.045, 0.085, 0.035), grass = vec3(0.16, 0.17, 0.07), desert = vec3(0.42, 0.31, 0.17);
        vec3 ground = mix(desert, mix(grass, forest, smoothstep(0.55, 0.75, moist)), smoothstep(0.38, 0.55, moist));
        ground *= 0.75 + 0.5 * fbm3(p * 22.0);
        float ice = smoothstep(0.8, 0.88, lat + 0.06 * fbm3(p * 9.0));
        ground = mix(ground, vec3(0.82, 0.85, 0.88), ice);
        // the sea: deep blue, lighter over the shelves near the coasts
        float shelf = smoothstep(0.44, 0.515, h);
        vec3 sea = mix(vec3(0.006, 0.026, 0.085), vec3(0.03, 0.15, 0.24), shelf * shelf);
        sea = mix(sea, vec3(0.75, 0.8, 0.85), ice);
        vec3 surf = mix(sea, ground, land);
        // clouds: swirled bands, thicker at mid latitudes, thin over the subtropics
        // stretched along the latitudes (the winds), swirled, finer than the continents
        vec3 cq = vec3(p.x, p.y * 2.2, p.z) * 5.2 + vec3(uTime * 0.006, 0.0, 0.0);
        cq += 0.9 * vec3(fbm3(cq * 0.7 + 2.0), fbm3(cq * 0.7 + 5.0), fbm3(cq * 0.7 + 8.0));
        float band = 0.12 * smoothstep(0.2, 0.5, lat) - 0.1 * (1.0 - smoothstep(0.1, 0.3, abs(lat - 0.25)));
        float cd = fbm6(cq) + band;
        float cl = smoothstep(1.0 - uCloud * 0.8, 1.0 - uCloud * 0.8 + 0.18, cd) * (0.55 + 0.45 * fbm3(p * 40.0));
        // the light: the sun in world space
        float ndl = dot(n, uSun), ndlR = dot(nl, uSun);
        float day = smoothstep(-0.06, 0.22, ndl);
        float tw = exp(-pow(ndl / 0.14, 2.0));
        vec3 sunC = mix(vec3(1.0, 0.97, 0.92), vec3(1.0, 0.5, 0.22), tw * uTw);
        vec3 lit = surf * sunC * (0.03 + 0.95 * max(ndlR, 0.0) * day);
        // the sea's glint, a sharp core in a broad sheen, dimmed under cloud
        vec3 hv = normalize(uSun + v);
        float sp = pow(max(dot(n, hv), 0.0), 140.0) * 2.2 + pow(max(dot(n, hv), 0.0), 18.0) * 0.12;
        lit += vec3(1.0, 0.92, 0.78) * sp * (1.0 - land) * (1.0 - cl) * day * uGlint;
        // clouds on top, lit a touch past the terminator (they stand high)
        float cday = smoothstep(-0.12, 0.2, ndl);
        vec3 cloudC = vec3(0.95, 0.96, 0.98) * sunC * (0.02 + 0.98 * cday * (0.55 + 0.45 * max(ndl, 0.0)));
        lit = mix(lit, cloudC, cl * 0.92);
        // the night: city lights along the coasts and plains, under thin cloud only
        float night = 1.0 - smoothstep(-0.12, 0.02, ndl);
        float town = smoothstep(0.62, 0.78, fbm3(p * 38.0)) * smoothstep(0.66, 0.9, fbm3(p * 9.0 + 4.0) + 0.3 * (1.0 - ice));
        float coast = 1.0 - smoothstep(0.0, 0.06, h - 0.525);
        lit += vec3(1.0, 0.62, 0.28) * town * land * (0.45 + 0.8 * coast) * night * (1.0 - cl * 0.85) * 0.5 * uCity;
        // the atmosphere on the face: a blue veil thickening to the limb, warm along the terminator
        float fres = pow(1.0 - max(dot(n, v), 0.0), 2.6);
        vec3 sky = mix(vec3(0.16, 0.38, 1.0), vec3(1.0, 0.45, 0.2), tw * uTw * 0.8);
        lit = lit * (1.0 - 0.35 * fres * day) + sky * fres * (0.04 + 0.9 * smoothstep(-0.2, 0.55, ndl));
        gl_FragColor = vec4(lit, 1.0);
      }`,
  });
}
/** the atmosphere's glow past the limb: a back-faced shell, brightest just off the planet's edge on the day side */
function atmosphere() {
  const k = EARTH_LOOK.halo;
  const limb = Math.sqrt(1 - 1 / (k * k));
  return new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SPACE_SET.sun.clone() }, uLimb: { value: limb }, uGain: { value: EARTH_LOOK.haloGain } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun; uniform float uLimb, uGain; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 v = normalize(cameraPosition - vW);
        vec3 n = normalize(vN);
        // 0 at the shell's edge → 1 at the planet's limb
        float r = clamp(-dot(n, v) / uLimb, 0.0, 1.0);
        float g = pow(r, 3.2);
        float ndl = dot(n, uSun);
        float day = smoothstep(-0.35, 0.5, ndl);
        float tw = exp(-pow(ndl / 0.2, 2.0));
        vec3 c = mix(vec3(0.2, 0.48, 1.15), vec3(1.0, 0.5, 0.25), tw * 0.5);
        gl_FragColor = vec4(c * g * (0.03 + 0.9 * day) * uGain, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
  });
}

// ---------------------------------------------------------------- the Milky Way
/** the galaxy's glow behind the stars, along the stars' own dense band: a soft river of light with dark dust lanes.
 *  Dim on purpose (the read-along lies on space): `gain` is its peak, `width` its spread (rad) */
export const MILKY = { gain: 0.016, width: 0.15, dust: 0.55 };
class MilkyWay {
  readonly mesh: THREE.Mesh;
  constructor(lens: Record<string, THREE.IUniform>) {
    // the stars' band: the equator tilted 0.5 rad about z (Stars)
    const bandN = new THREE.Vector3(-Math.sin(0.5), Math.cos(0.5), 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...lens, uN: { value: bandN }, uGain: { value: MILKY.gain }, uW: { value: MILKY.width }, uDust: { value: MILKY.dust }, uAmt: { value: 1 } },
      vertexShader: /* glsl */ `
        uniform mat4 uBaseView, uBaseProj; varying vec3 vD;
        void main(){ vD = normalize(position); vec4 mv = uBaseView * vec4(position + cameraPosition, 1.0); gl_Position = uBaseProj * mv; gl_Position.z = gl_Position.w * 0.99999; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uN; uniform float uGain, uW, uDust, uAmt; varying vec3 vD;
        ${NOISE}
        void main(){
          vec3 d = normalize(vD);
          float off = dot(d, uN);
          float wob = 0.06 * (fbm3(d * 3.0) - 0.5);
          float core = exp(-pow((off + wob) / uW, 2.0));
          // grainy star clouds, not smoke: two fine octaves multiplied
          float clouds = 0.35 + 1.6 * fbm3(d * 14.0 + 3.0) * fbm3(d * 31.0 + 1.0);
          // the dust lanes: dark rifts down the middle of the band
          float lane = smoothstep(0.55, 0.72, fbm3(d * 16.0 + 6.0)) * exp(-pow((off - 0.02) / (uW * 0.35), 2.0));
          float k = core * clouds * (1.0 - uDust * lane);
          vec3 c = mix(vec3(0.6, 0.68, 0.9), vec3(0.95, 0.92, 0.86), exp(-pow(off / (uW * 0.5), 2.0)));
          gl_FragColor = vec4(c * k * uGain * uAmt, 1.0);
        }`,
      depthWrite: false,
      depthTest: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(250, 64, 32), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -20;
  }
}

// ---------------------------------------------------------------- the probe
/** crinkled gold foil (multi-layer insulation): a tile of soft pillows and sharp creases (it doubles as its bump) */
function foilTex() {
  const N = 512;
  const [cv, c] = mkCanvas(N, N);
  const img = c.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const n = vnoise2(x / 30, y / 30, 3) * 0.55 + vnoise2(x / 11, y / 11, 4) * 0.3 + vnoise2(x / 4, y / 4, 7) * 0.15;
      // creases: thin bright/dark ridges where a second field crosses its middle
      const cr = Math.abs(vnoise2(x / 18 + 3, y / 23, 9) - 0.5);
      const crease = Math.exp(-cr * cr * 900) * 0.45;
      const k = 0.42 + 0.75 * n + crease;
      const i = (y * N + x) * 4;
      img.data[i] = Math.min(255, 236 * k);
      img.data[i + 1] = Math.min(255, 168 * k);
      img.data[i + 2] = Math.min(255, 58 * k);
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  return mkTexture(cv, true, true);
}
/** a solar wing's face: a silver frame, three panels, a fine grid of blue-violet cells with silver bus lines between
 *  them and the faint diagonal of each cell's corner chamfers; a slight sheen varies cell to cell */
function cellsTex() {
  const W = 1024, H = 256;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#C9CDD3';
  c.fillRect(0, 0, W, H);
  const fr = 8, gapP = 10, panels = 3;
  const pw = (W - 2 * fr - gapP * (panels - 1)) / panels;
  for (let p = 0; p < panels; p++) {
    const x0 = fr + p * (pw + gapP);
    c.fillStyle = '#10162E';
    c.fillRect(x0, fr, pw, H - 2 * fr);
    const nx = 14, ny = 8, cw = (pw - 4) / nx, ch = (H - 2 * fr - 4) / ny;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const k = h2(p * 31 + i, j, 5);
        const x = x0 + 2 + i * cw + 1, y = fr + 2 + j * ch + 1;
        const g = c.createLinearGradient(x, y, x + cw, y + ch);
        g.addColorStop(0, `rgb(${30 + 16 * k},${44 + 20 * k},${112 + 36 * k})`);
        g.addColorStop(1, `rgb(${22 + 12 * k},${34 + 16 * k},${92 + 30 * k})`);
        c.fillStyle = g;
        c.fillRect(x, y, cw - 2, ch - 2);
        // the cell's fingers: fine horizontal silver lines, and its two bus bars
        c.fillStyle = 'rgba(190,200,220,0.16)';
        for (let f = 1; f < 6; f++) c.fillRect(x, y + (f * (ch - 2)) / 6, cw - 2, 0.6);
        c.fillStyle = 'rgba(205,212,225,0.5)';
        c.fillRect(x + (cw - 2) * 0.3, y, 1.2, ch - 2);
        c.fillRect(x + (cw - 2) * 0.7, y, 1.2, ch - 2);
      }
  }
  return mkTexture(cv);
}
/** the wing's back: a grey honeycomb substrate with its frame ribs */
function wingBackTex() {
  const W = 512, H = 128;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#5E6066';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(30,30,34,0.55)';
  c.lineWidth = 3;
  for (let i = 0; i <= 6; i++) c.strokeRect(4 + (i * (W - 8)) / 6, 4, 0.5, H - 8);
  c.strokeRect(4, 4, W - 8, H - 8);
  c.strokeRect(4, H / 2, W - 8, 0.5);
  return mkTexture(cv);
}
/** the dish's face: a white reflector with its radial ribs and panel seams */
function dishTex() {
  const N = 256;
  const [cv, c] = mkCanvas(N, N);
  c.fillStyle = '#E9E7E1';
  c.fillRect(0, 0, N, N);
  c.strokeStyle = 'rgba(80,80,86,0.35)';
  c.lineWidth = 2;
  for (let i = 0; i < 12; i++) c.strokeRect((i * N) / 12, 0, 0.5, N);
  for (const v of [0.35, 0.7]) c.strokeRect(0, v * N, N, 0.5);
  return mkTexture(cv);
}
/** the probe (sweep 7: was a foil box between two flat wings). An octagonal bus in crinkled gold blanket with a white
 *  radiator on its deck, two three-panel wings on yokes (cells on the face, a grey substrate on the back), a ribbed
 *  high-gain dish with its feed on a tripod, a magnetometer boom and four thruster bells */
function buildProbe(env: THREE.Texture) {
  const g = new THREE.Group();
  const ft = foilTex();
  const foil = new THREE.MeshPhysicalMaterial({ map: ft, bumpMap: ft, bumpScale: 2.2, metalness: 0.85, roughness: 0.3, envMap: env, envMapIntensity: 1.8, clearcoat: 0.3 });
  const white = new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.55, envMap: env, envMapIntensity: 0.6 });
  const dishM = new THREE.MeshStandardMaterial({ map: dishTex(), roughness: 0.6, envMap: env, envMapIntensity: 0.5, side: THREE.DoubleSide });
  const cells = new THREE.MeshPhysicalMaterial({ map: cellsTex(), color: 0xaabaff, roughness: 0.22, metalness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1, envMap: env, envMapIntensity: 1.2 });
  const back = new THREE.MeshStandardMaterial({ map: wingBackTex(), roughness: 0.7, metalness: 0.2, envMap: env, envMapIntensity: 0.4 });
  const strut = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 1, roughness: 0.3, envMap: env });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2b2e, metalness: 0.6, roughness: 0.45, envMap: env, envMapIntensity: 0.6 });
  const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.1, 8), foil);
  bus.rotation.y = Math.PI / 8;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 8), white);
  deck.rotation.y = Math.PI / 8;
  deck.position.y = 0.57;
  g.add(bus, deck);
  // two wings, each three panels on a yoke (cells face +y, toward the sun)
  for (const side of [1, -1]) {
    const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 10), strut);
    yoke.rotation.z = Math.PI / 2;
    yoke.position.set(side * 0.95, 0, 0);
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 12), dark);
    hinge.position.set(side * 1.32, 0, 0);
    g.add(yoke, hinge);
    for (let i = 0; i < 3; i++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.035, 1.05), [strut, strut, cells, back, strut, strut]);
      panel.position.set(side * (1.98 + i * 1.2), 0, 0);
      // flip the texture so both wings read the same way round
      if (side < 0) panel.rotation.y = Math.PI;
      g.add(panel);
    }
  }
  // four thruster bells under the bus
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.2, 16, 1, true), strut);
    bell.position.set(Math.cos(a) * 0.32, -0.66, Math.sin(a) * 0.32);
    g.add(bell);
  }
  // a magnetometer boom off the corner, its sensor at the tip
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.8, 6), strut);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0.42, 0.3, 1.4);
  const sensor = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12), white);
  sensor.rotation.x = Math.PI / 2;
  sensor.position.set(0.42, 0.3, 2.32);
  g.add(boom, sensor);
  // the high-gain dish: a shallow paraboloid, its rim, the feed on a tripod
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const r = (i / 16) * 0.8;
    prof.push(new THREE.Vector2(r, (r * r) / (4 * 0.55)));
  }
  // (on a pivot on the deck that keeps it pointed home at Earth, SpaceSet.update; the dish opens along the pivot's +z)
  const aim = new THREE.Group();
  aim.position.set(0, 0.72, 0);
  const hga = new THREE.Group();
  hga.rotation.x = Math.PI / 2;
  aim.add(hga);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 10), strut);
  mast.position.set(0, 0.64, 0);
  g.add(aim, mast);
  g.userData.aim = aim;
  const dish = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), dishM);
  dish.position.set(0, 0, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.018, 8, 48), white);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, (0.8 * 0.8) / 2.2, 0);
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.14, 12), dark);
  feed.position.set(0, 0.55, 0);
  hga.add(dish, rim, feed);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const foot = new THREE.Vector3(Math.cos(a) * 0.62, (0.62 * 0.62) / 2.2, Math.sin(a) * 0.62);
    const top = new THREE.Vector3(0, 0.5, 0);
    const len = foot.distanceTo(top);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, len, 5), strut);
    leg.position.copy(foot).add(top).multiplyScalar(0.5);
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(foot).normalize());
    hga.add(leg);
  }
  return g;
}

// ---------------------------------------------------------------- the space environment (what chrome reflects)
function spaceEnv(cin: Cinema) {
  const sc = new THREE.Scene();
  sc.background = new THREE.Color(0.0, 0.0, 0.0);
  const at = (dir: THREE.Vector3, d: number) => dir.clone().normalize().multiplyScalar(d);
  // the sun: tiny and fierce, with a wide soft bloom of light round it
  const sun = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(80, 72, 60) }));
  sun.position.copy(at(SPACE_SET.sun, 80));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(26, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.35, 1.05), transparent: true, opacity: 0.55 }));
  halo.position.copy(sun.position);
  // Earth, big and bright behind the camera's left (what the chrome mostly mirrors)
  const earth = new THREE.Mesh(new THREE.SphereGeometry(44, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 1.35, 2.3) }));
  earth.position.copy(at(new THREE.Vector3(-0.45, -0.3, 0.85), 80));
  // a cool fill panel above and a warm one below (the probe's lit foil, Mars far off)
  const top = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.42, 0.45, 0.55), side: THREE.DoubleSide }));
  top.position.set(0, 70, 0);
  top.rotation.x = Math.PI / 2;
  const line = new THREE.Mesh(new THREE.BoxGeometry(2.5, 160, 2.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.1, 0.08) }));
  line.position.set(0, 0, -50);
  // a wide, dim band of light on the far side (Earthshine and the Milky Way), so the chrome's other face never goes dead black
  const band = new THREE.Mesh(new THREE.PlaneGeometry(200, 50), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.36, 0.48), side: THREE.DoubleSide }));
  band.position.set(60, 10, -40);
  band.lookAt(0, 0, 0);
  band.rotateZ(0.5);
  sc.add(sun, halo, earth, top, line, band);
  const pm = new THREE.PMREMGenerator(cin.renderer);
  const rt = pm.fromScene(sc, 0.03);
  pm.dispose();
  return rt.texture;
}

export interface SpaceState {
  /** the probe's progress along its path (0 near Earth → 1 gone, far right) */
  probe: number;
  /** the wrench's pose (world) */
  wrench: { pos: THREE.Vector3; rot: THREE.Euler; show: boolean };
  /** stars' brightness */
  stars?: number;
  /** seconds into the shot (the probe's slow turn; it was the song's time, so by 56 s it had turned its wings on end) */
  local?: number;
  /** the camera's place (the woodcut sky rides with it) */
  cam?: THREE.Vector3;
}

export class SpaceSet {
  readonly group = new THREE.Group();
  readonly wrench: THREE.Group;
  readonly probe: THREE.Group;
  readonly earth: THREE.Mesh;
  readonly line: THREE.Group;
  readonly sun: THREE.DirectionalLight;
  readonly env: THREE.Texture;
  private stars: Stars;
  private milky: MilkyWay;
  private earthMat: THREE.ShaderMaterial;
  private L: WoodLight = woodLight();
  private sky: THREE.Mesh | null = null;

  private constructor(cin: Cinema) {
    this.env = spaceEnv(cin);
    this.stars = new Stars(cin.lensUniforms);
    this.milky = new MilkyWay(cin.lensUniforms);
    this.group.add(this.milky.mesh, this.stars.points);
    this.earthMat = earthMaterial();
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(SPACE_SET.earthR, 96, 64), this.earthMat);
    this.earth.position.copy(SPACE_SET.earth);
    if (cin.portrait) this.earth.position.x = SPACE_SET.earthXP;
    this.earth.rotation.set(0.35, 2.2, 0.1);
    const atm = new THREE.Mesh(new THREE.SphereGeometry(SPACE_SET.earthR * EARTH_LOOK.halo, 64, 32), atmosphere());
    atm.position.copy(this.earth.position);
    this.group.add(this.earth, atm);
    this.line = ftRedLine({ height: SPACE_SET.lineH, width: 0.22, labelH: 1.8, glow: 0.55 });
    this.line.position.set(SPACE_SET.lineX, SPACE_SET.lineY0, SPACE_SET.lineZ);
    this.group.add(this.line);
    this.probe = buildProbe(this.env);
    this.probe.scale.setScalar(1.1);
    this.group.add(this.probe);
    this.wrench = buildWrench();
    this.wrench.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
      if (m && 'envMap' in m) {
        m.envMap = this.env;
        m.envMapIntensity = 2.8;
        m.roughness = 0.22;
      }
    });
    this.group.add(this.wrench);
    this.sun = new THREE.DirectionalLight(0xfff1dc, 3.2);
    this.sun.position.copy(SPACE_SET.sun).multiplyScalar(50);
    // a cool rim from Earthshine behind-right, so the wrench's edges catch
    const rim = new THREE.DirectionalLight(0x9fbaff, 1.4);
    rim.position.set(1, 0.3, -1).multiplyScalar(50);
    this.group.add(this.sun, this.sun.target, rim, rim.target);
    const fill = new THREE.HemisphereLight(0x223355, 0x000000, 0.04);
    this.group.add(fill);
    void FT;
    if (SPACE_WOOD.on) this.printWood(atm);
  }

  /** SPACE_WOOD: swap every part for its woodcut */
  private printWood(atm: THREE.Mesh) {
    const W = SPACE_WOOD, L = this.L;
    L.key.copy(SPACE_SET.sun);
    L.keyAmt = W.keyAmt;
    L.rimAmt = W.rimAmt;
    L.fill = W.fill;
    this.stars.points.visible = false;
    this.milky.mesh.visible = false;
    atm.visible = false;
    this.sky = woodSky({ radius: 300 });
    this.group.add(this.sky);
    const ax = new THREE.Vector3(0.2, 1, 0.1);
    this.earth.material = woodMat(L, { mode: 'world', axis: ax, freq: W.earth.freq, px: W.earth.px });
    this.earth.add(new THREE.Mesh(landShell(SPACE_SET.earthR * 1.012, W.earth.seed, W.earth.share), woodMat(L, { mode: 'world', axis: ax, freq: W.earth.landFreq, px: W.earth.landPx, lift: W.earth.lift })));
    woodify(this.probe, L, { freq: W.probe.freq, px: W.probe.px, lift: W.probe.lift });
    woodify(this.wrench, L, { freq: W.wrench.freq, px: W.wrench.px, lift: W.wrench.lift });
  }

  static async create(cin: Cinema) {
    return new SpaceSet(cin);
  }

  /** the probe's path: from near Earth, across the line, away into the dark on the right */
  probeAt(u: number) {
    const a = new THREE.Vector3(-7, -3.4, -16);
    const b = new THREE.Vector3(3.5, -1.6, -22);
    const c = new THREE.Vector3(26, 3, -170);
    if (u < 0.5) return a.clone().lerp(b, u / 0.5);
    return b.clone().lerp(c, (u - 0.5) / 0.5);
  }

  update(t: number, s: SpaceState) {
    this.earthMat.uniforms.uTime.value = t;
    this.earth.rotation.y = 2.2 + t * 0.01;
    const p = this.probeAt(s.probe);
    this.probe.position.copy(p);
    // the probe turns its solar wing to the sun (and to us)
    const lt = s.local ?? t;
    this.probe.rotation.set(1.25 + 0.05 * Math.sin(lt * 0.4), -0.35 + lt * 0.03, 0.15);
    this.probe.visible = s.probe < 0.999;
    // the high-gain dish stays pointed home
    this.probe.updateMatrixWorld(true);
    (this.probe.userData.aim as THREE.Object3D).lookAt(this.earth.getWorldPosition(new THREE.Vector3()));
    this.wrench.visible = s.wrench.show;
    this.wrench.position.copy(s.wrench.pos);
    this.wrench.rotation.copy(s.wrench.rot);
    (this.stars.points.material as THREE.ShaderMaterial).uniforms.uAmt.value = s.stars ?? 1;
    (this.milky.mesh.material as THREE.ShaderMaterial).uniforms.uAmt.value = s.stars ?? 1;
    if (this.sky && s.cam) this.sky.position.copy(s.cam);
    if (SPACE_WOOD.on) syncWood(this.group, this.L, t);
  }
}
