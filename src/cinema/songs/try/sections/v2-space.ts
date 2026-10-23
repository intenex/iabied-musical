import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { ftRedLine, mkCanvas, mkTexture, h2, vnoise2 } from '../../../heroes/ft-page.ts';
import { buildWrench } from '../../../heroes/ft-gap.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { FT } from '../palette.ts';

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
  earthR: 9,
  /** the sun's direction (toward the sun) */
  sun: new THREE.Vector3(-0.8, 0.45, 0.4).normalize(),
};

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
function earthMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SPACE_SET.sun.clone() }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vP; varying vec3 vW;
      void main(){ vN = normalize(normal); vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun; uniform float uTime;
      varying vec3 vN; varying vec3 vP; varying vec3 vW;
      ${NOISE}
      void main(){
        vec3 n = normalize(vN);
        vec3 p = normalize(vP);
        float land = fbm3(p * 2.3 + vec3(1.7, 0.3, 4.1));
        float isLand = smoothstep(0.52, 0.56, land);
        float ice = smoothstep(0.82, 0.9, abs(p.y));
        vec3 ocean = mix(vec3(0.01, 0.05, 0.16), vec3(0.02, 0.12, 0.3), smoothstep(0.3, 0.52, land));
        vec3 ground = mix(vec3(0.12, 0.2, 0.06), vec3(0.36, 0.28, 0.16), smoothstep(0.56, 0.75, fbm3(p * 6.0)));
        vec3 col = mix(ocean, ground, isLand);
        col = mix(col, vec3(0.85), ice);
        float cl = smoothstep(0.58, 0.8, fbm3(p * 4.0 + vec3(uTime * 0.01, 0.0, 0.0)) + 0.15 * fbm3(p * 13.0));
        col = mix(col, vec3(0.9), cl * 0.85);
        float ndl = dot(n, uSun);
        float day = smoothstep(-0.08, 0.25, ndl);
        // the sun's glint on the ocean
        vec3 v = normalize(cameraPosition - vW);
        vec3 h = normalize(uSun + v);
        float spec = pow(max(dot(n, h), 0.0), 60.0) * (1.0 - isLand) * (1.0 - cl);
        vec3 lit = col * (0.02 + 0.85 * day) + vec3(1.0, 0.9, 0.75) * spec * 0.6 * day;
        // the thin blue atmosphere on the limb, brightest on the day side
        float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        lit += vec3(0.18, 0.4, 1.0) * fres * (0.08 + 0.7 * smoothstep(-0.3, 0.6, ndl));
        gl_FragColor = vec4(lit, 1.0);
      }`,
  });
}
function atmosphere() {
  return new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SPACE_SET.sun.clone() } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 v = normalize(cameraPosition - vW);
        float rim = pow(1.0 - abs(dot(normalize(vN), v)), 4.0);
        float day = smoothstep(-0.4, 0.6, dot(normalize(vN), uSun));
        gl_FragColor = vec4(vec3(0.2, 0.45, 1.1) * rim * (0.05 + 0.5 * day), 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
  });
}

// ---------------------------------------------------------------- the probe
/** crinkled gold foil (multi-layer insulation): a tile */
function foilTex() {
  const N = 256;
  const [cv, c] = mkCanvas(N, N);
  const img = c.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const n = vnoise2(x / 14, y / 14, 3) * 0.6 + vnoise2(x / 5, y / 5, 4) * 0.4;
      const k = 0.55 + 0.6 * n;
      const i = (y * N + x) * 4;
      img.data[i] = Math.min(255, 230 * k);
      img.data[i + 1] = Math.min(255, 170 * k);
      img.data[i + 2] = Math.min(255, 60 * k);
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  return mkTexture(cv, true, true);
}
/** a solar wing's face: a silver frame, four panels, rows of blue-violet cells with silver bus lines between them
 *  (the cells read from across the frame: a big grid, not a fine one) */
function cellsTex() {
  const W = 512, H = 144;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#C9CDD3';
  c.fillRect(0, 0, W, H);
  const fr = 6, gapP = 8, panels = 4;
  const pw = (W - 2 * fr - gapP * (panels - 1)) / panels;
  for (let p = 0; p < panels; p++) {
    const x0 = fr + p * (pw + gapP);
    c.fillStyle = '#141C3C';
    c.fillRect(x0, fr, pw, H - 2 * fr);
    const nx = 6, ny = 4, cw = (pw - 4) / nx, ch = (H - 2 * fr - 4) / ny;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const k = h2(p * 31 + i, j, 5);
        c.fillStyle = `rgb(${34 + 18 * k},${52 + 22 * k},${120 + 40 * k})`;
        c.fillRect(x0 + 2 + i * cw + 1, fr + 2 + j * ch + 1, cw - 2, ch - 2);
      }
  }
  return mkTexture(cv);
}
function buildProbe(env: THREE.Texture) {
  const g = new THREE.Group();
  const foil = new THREE.MeshPhysicalMaterial({ map: foilTex(), metalness: 0.7, roughness: 0.38, envMap: env, envMapIntensity: 1.4 });
  const white = new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.5, envMap: env, envMapIntensity: 0.6 });
  const cells = new THREE.MeshStandardMaterial({ map: cellsTex(), color: 0x9fb4ff, roughness: 0.35, metalness: 0.25, envMap: env, envMapIntensity: 1.0 });
  const strut = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 1, roughness: 0.3, envMap: env });
  const bus = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.1, 0.9), foil);
  g.add(bus);
  // two solar wings on struts (the classic silhouette: a foil box between two wings)
  for (const side of [1, -1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.04, 1.0), cells);
    panel.position.set(side * 2.6, 0, 0);
    g.add(panel);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8), strut);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(side * 0.8, 0, 0);
    g.add(arm);
  }
  // a thruster bell under the bus, a magnetometer boom off its corner
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, 0.36, 20, 1, true), strut);
  bell.position.set(0, -0.73, 0);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.6, 6), strut);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0.35, 0.4, 1.2);
  g.add(bell, boom);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.75, 32, 12, 0, Math.PI * 2, 0, 0.7), white);
  dish.scale.set(1, 0.45, 1);
  dish.rotation.x = Math.PI;
  dish.position.set(-0.2, 0.95, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), strut);
  mast.position.set(-0.2, 0.62, 0);
  g.add(dish, mast);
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
  private earthMat: THREE.ShaderMaterial;

  private constructor(cin: Cinema) {
    this.env = spaceEnv(cin);
    this.stars = new Stars(cin.lensUniforms);
    this.group.add(this.stars.points);
    this.earthMat = earthMaterial();
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(SPACE_SET.earthR, 96, 64), this.earthMat);
    this.earth.position.copy(SPACE_SET.earth);
    this.earth.rotation.set(0.35, 2.2, 0.1);
    const atm = new THREE.Mesh(new THREE.SphereGeometry(SPACE_SET.earthR * 1.06, 64, 32), atmosphere());
    atm.position.copy(SPACE_SET.earth);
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
    this.probe.rotation.set(1.25 + 0.05 * Math.sin(t * 0.4), -0.35 + t * 0.03, 0.15);
    this.probe.visible = s.probe < 0.999;
    this.wrench.visible = s.wrench.show;
    this.wrench.position.copy(s.wrench.pos);
    this.wrench.rotation.copy(s.wrench.rot);
    (this.stars.points.material as THREE.ShaderMaterial).uniforms.uAmt.value = s.stars ?? 1;
  }
}
