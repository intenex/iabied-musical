import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import type { Cinema } from '../cinema.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { hash } from '../kit/anim.ts';
import { AL } from '../songs/alarm/palette.ts';
import { SHARED } from '../songs/alarm/copy.ts';
import { filmScreenMaterial, FILM_GLSL_NOISE, type Tint } from './al-film.ts';
import { giltPatina, glowPlaster, runAlong, openingPath, flutedColumn, Facade, cypress, urn, houseGlow, theatreBox } from './al-house-ornament.ts';

/**
 * THE TRANQUIL (No. 16 "I Don't Want to Be Alarmist", builder A; docs/storyboard-16.md › The look: THE HOUSE).
 * A 1920s "atmospheric" picture palace at real scale (metres), in real colour: the raked auditorium of
 * oxblood velvet seats (hats in silhouette in the front rows), the gilt proscenium with its velvet valance,
 * the tab curtains (they part and close; B's fire can mount on them), the SCREEN (a canvas or texture the
 * caller gives it, shown as a projected nitrate print: al-film's filmScreenMaterial), the booth port high in
 * the back wall with the projector BEAM (a volumetric pyramid through haze, dust motes in it), the pit band
 * (music-stand lamps, brass), the side boxes (one for the quartet), the "atmospheric" ceiling (a painted night
 * sky with star bulbs and drifting cloud), red glass EXIT signs, the FIRE-CURTAIN slot (a curtain that drops
 * just behind the proscenium carrying a texture the caller paints: al-e's ad curtain), and the light rig
 * (house lights, the beam, a follow-spot with its own haze cone, footlights, the screen's spill, and FIRE
 * lights for B's fire to drive). Named framings for both aspects.
 *
 *   import { House, HOUSE } from '../../../heroes/al-house.ts';
 *   const house = await House.create(ctx.cin);           // in setup()
 *   ctx.group.add(house.group);
 *   house.screenMap(myCanvasTexture);                      // what the screen shows (any texture; null = blank white)
 *   // update(ctx, sub), every sub-frame, a pure function of the state you pass:
 *   house.update(sub.t, { house: 0.15, beam: 1, screen: { on: 1, tint: 'none' }, tabs: 1, foot: 0.4 });
 *   house.frame(ctx.cin, 'aisle', { dolly: 0.3 });         // or cin.shot(...) with house.at.* anchors
 *   houseGrade(ctx.cin, { exposure: 1 });                   // the live grade (after the section's own)
 *
 * HouseState (all optional; 0 = off unless noted):
 *   house      0..1 the house lights (wall sconces, the ceiling's cove glow)            [0.08]
 *   stars      0..1 the ceiling's star bulbs and cloud                                  [1]
 *   beam       0..1 the projector beam (and the booth port's glow)                      [0]
 *   haze       density multiplier for every beam                                        [1]
 *   screen     { on 0..1 (the lamp), tint, tintAmt, wear, intensity, visible (false hides the mesh and its
 *              spill: house.screenMesh is the mesh itself) }                                 [{ on: 0 }]
 *   tabs       0..1 how far the tab curtains are open                                   [0]
 *   fireCurtain 0..1 how far the fire curtain has dropped (1 = down on the stage)        [0]
 *   follow     { level 0..1, target: Vector3, radius (m at the target) }                 [off]
 *   foot       0..1 the footlights                                                       [0]
 *   pit        0..1 the pit band's stand lamps                                          [0.6]
 *   exit       0..1 the EXIT signs                                                       [1]
 *   fire       { level 0..1, flicker 0..1 (from al-fire's flicker(t)) }: warm lights at the proscenium [off]
 * house.at: anchors (Vector3, metres): apron (centre stage, front), stage (centre stage), screen (its centre),
 *   booth (the port), boxL / boxR (where someone stands in each box), pit, aisle (mid-house, eye height),
 *   footY / footZ (the footlight trough), fireHem (the fire curtain's hem line, centre)
 * house.size: the proscenium opening { w, h, y0, z }, the screen { w, h, z }.
 * house.mounts: for B's fire: { tabs: [left, right], valance, proscenium (mesh), boothWall }.
 * house.fireCurtainMap(texture): the fire curtain's painting (al-e); house.fireCurtainMat to tune it.
 * house.frame(cin, name, o): named framings 'wideBack' | 'aisle' | 'screen' | 'apron' | 'box' (the right box,
 *   seen from the stalls) | 'fromBox' (the stage from the right box) | 'booth' | 'stage' (from the stage into the
 *   house) | 'pit'; o: { dolly (m toward the target), lift, pan (m sideways),
 *   fov, aperture, focus } and portrait-aware.
 */

// ---------------------------------------------------------------- dimensions (metres)
export const HOUSE = {
  stageY: 1.05,
  pros: { w: 12.4, h: 8.6, z: -1.2, band: 1.6 },
  apronZ: 0.75,
  pit: { z0: 0.75, z1: 2.4, y: -1.0 },
  rows: { z0: 3.0, dz: 0.95, n: 22, rise: 0.13, seatW: 0.56, aisle: 0.8 },
  walls: { x: 11.6, back: 25.5, ceil: 14.5 },
  screen: { w: 8.8, h: 6.6, z: -4.3, cy: 1.05 + 4.35 },
  booth: new THREE.Vector3(0, 9.6, 25.45),
  tabsZ: -1.65,
  fireZ: -1.4,
};
const H = HOUSE;
/** the courtyard's house fronts along each side wall (z centre, width, windows) and the cypresses between them */
const FACADES = [
  { z: 7.0, w: 5.6, windows: 2 },
  { z: 13.3, w: 6.0, windows: 2 },
  { z: 19.6, w: 5.4, windows: 1 },
];
const CYPRESS_Z = [4.45, 10.15, 16.45, 22.7];
/** the boxes: centre z and the floor's top (m) */
const BOX = { z: 2.2, floorY: 4.2 };
const floorY = (z: number) => (z < H.rows.z0 ? 0 : Math.min(H.rows.n, Math.floor((z - H.rows.z0) / H.rows.dz + 0.5)) * H.rows.rise);

export interface HouseState {
  house?: number;
  stars?: number;
  beam?: number;
  haze?: number;
  screen?: { on?: number; tint?: Tint; tintAmt?: number; wear?: number; intensity?: number; visible?: boolean };
  tabs?: number;
  fireCurtain?: number;
  follow?: { level: number; target: THREE.Vector3; radius?: number };
  foot?: number;
  pit?: number;
  exit?: number;
  fire?: { level: number; flicker?: number };
}

export type Framing = 'wideBack' | 'aisle' | 'screen' | 'apron' | 'box' | 'fromBox' | 'booth' | 'stage' | 'pit';

// ---------------------------------------------------------------- materials
function velvet(cin: Cinema, hex: string = AL.velvet, o: { sheen?: number } = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    roughness: 0.92,
    sheen: o.sheen ?? 1,
    sheenColor: new THREE.Color(AL.velvetLit).lerp(new THREE.Color('#ffb0a0'), 0.25),
    sheenRoughness: 0.42,
    envMap: cin.envMap,
    envMapIntensity: 0.02,
  });
}
function gilt(cin: Cinema, o: { rough?: number; dark?: boolean } = {}) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(o.dark ? AL.giltDark : AL.gilt),
    metalness: 0.92,
    roughness: o.rough ?? 0.34,
    envMap: cin.envMap,
    envMapIntensity: 0.18,
  });
}
function plaster(cin: Cinema, hex: string = AL.plaster, k = 0.55) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).multiplyScalar(k), roughness: 0.88, metalness: 0, envMap: cin.envMap, envMapIntensity: 0.015 });
}

// ---------------------------------------------------------------- the beam (a volumetric pyramid or cone through haze)
const BEAM_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uApex, uAx, uAy, uAz; uniform vec2 uTan; uniform float uLen, uDens, uRound, uTime;
  uniform vec3 uCol; uniform vec4 uPl[5];
  varying vec3 vW;
  ${FILM_GLSL_NOISE}
  float n3(vec3 p){ return alVn(p.xz + p.y * 1.7) * 0.6 + alVn(p.zy * 1.3 - p.x * 0.9) * 0.4; }
  void main(){
    vec3 ro = cameraPosition; vec3 rd = normalize(vW - ro);
    float t0 = 0.0, t1 = 1e4;
    for (int i = 0; i < 5; i++) {
      vec3 n = uPl[i].xyz; float d = uPl[i].w;   // inside: dot(n, x) + d <= 0
      float dn = dot(n, rd), s = dot(n, ro) + d;
      if (abs(dn) < 1e-6) { if (s > 0.0) discard; continue; }
      float th = -s / dn;
      if (dn < 0.0) t0 = max(t0, th); else t1 = min(t1, th);
    }
    if (t1 <= t0) discard;
    const int NS = 14;
    float dt = (t1 - t0) / float(NS);
    float jit = alHh(gl_FragCoord.xy + fract(uTime * 7.31) * 517.0);
    float acc = 0.0;
    for (int i = 0; i < NS; i++) {
      float s = t0 + (float(i) + jit) * dt;
      vec3 q = ro + rd * s;
      vec3 rel = q - uApex;
      float h = dot(rel, uAz);
      if (h <= 0.0) continue;
      vec2 xy = vec2(dot(rel, uAx), dot(rel, uAy)) / (h * uTan);
      float edge = uRound > 0.5 ? length(xy) : max(abs(xy.x), abs(xy.y));
      float fall = 1.0 - smoothstep(0.86, 1.0, edge);
      float core = 0.75 + 0.25 * (1.0 - edge * edge);
      // haze: slow drifting curls (cigarette smoke in a 1920s house), denser in places
      vec3 hp = q * vec3(0.55, 0.8, 0.35) + vec3(uTime * 0.06, uTime * 0.035, -uTime * 0.04);
      float n = n3(hp) * 0.65 + n3(hp * 2.3) * 0.35;
      float dens = 0.25 + 1.5 * smoothstep(0.35, 0.85, n);
      // the light spreads: the same flux over a bigger section further from the lamp
      float att = 1.0 / (1.0 + h * h * 0.004);
      // haze right at the lens doesn't scatter into the picture (a camera standing in the beam isn't fogged)
      float near = smoothstep(0.6, 5.0, s);
      acc += fall * core * dens * att * near * dt;
    }
    // forward scattering: brighter looking up the beam toward the lamp
    float cth = dot(-rd, uAz);
    float g = 0.55;
    float hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cth, 1.5) * 0.25;
    gl_FragColor = vec4(uCol * acc * uDens * (0.25 + hg), 1.0);
  }`;

export class Beam {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(readonly round = false) {
    const g = new THREE.BoxGeometry(1, 1, 1);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uApex: { value: new THREE.Vector3() },
        uAx: { value: new THREE.Vector3(1, 0, 0) },
        uAy: { value: new THREE.Vector3(0, 1, 0) },
        uAz: { value: new THREE.Vector3(0, 0, -1) },
        uTan: { value: new THREE.Vector2(0.15, 0.11) },
        uLen: { value: 30 },
        uDens: { value: 0.05 },
        uRound: { value: round ? 1 : 0 },
        uTime: { value: 0 },
        uCol: { value: new THREE.Color(AL.beam) },
        uPl: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) },
      },
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: BEAM_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  /** apex → the centre of the target section `len` away; half-sizes at that distance (m) */
  pose(apex: THREE.Vector3, target: THREE.Vector3, halfW: number, halfH: number, col: THREE.Color, power: number, dens: number, t: number) {
    const u = this.mat.uniforms;
    const az = target.clone().sub(apex);
    const len = az.length();
    az.normalize();
    const ax = new THREE.Vector3().crossVectors(az, new THREE.Vector3(0, 1, 0)).normalize();
    if (ax.lengthSq() < 0.5) ax.set(1, 0, 0);
    const ay = new THREE.Vector3().crossVectors(ax, az).normalize();
    u.uApex.value.copy(apex);
    u.uAx.value.copy(ax);
    u.uAy.value.copy(ay);
    u.uAz.value.copy(az);
    const tx = halfW / len;
    const ty = halfH / len;
    u.uTan.value.set(tx, ty);
    u.uLen.value = len;
    u.uDens.value = dens;
    u.uTime.value = t;
    (u.uCol.value as THREE.Color).copy(col).multiplyScalar(power);
    // the bounding pyramid's planes (outward normals; inside where n·x + d <= 0), and the far cap
    const pl = u.uPl.value as THREE.Vector4[];
    const side = (dir: THREE.Vector3, tn: number, i: number) => {
      // plane through the apex containing the edge direction az + dir*tn, normal pointing out along dir
      const n = dir.clone().sub(az.clone().multiplyScalar(tn)).normalize();
      pl[i].set(n.x, n.y, n.z, -n.dot(apex));
    };
    const m = 1.04;
    side(ax, tx * m, 0);
    side(ax.clone().negate(), tx * m, 1);
    side(ay, ty * m, 2);
    side(ay.clone().negate(), ty * m, 3);
    pl[4].set(az.x, az.y, az.z, -az.dot(target) + 0.25);
    // the box mesh just has to cover the pyramid on screen
    // (its far face stops just short of the target, so the surface the beam lands on doesn't hide it)
    const corners = [apex.clone()];
    const end = target.clone().addScaledVector(az, -0.25);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) corners.push(end.clone().addScaledVector(ax, sx * halfW * m).addScaledVector(ay, sy * halfH * m));
    const bb = new THREE.Box3().setFromPoints(corners);
    bb.getCenter(this.mesh.position);
    bb.getSize(this.mesh.scale).addScalar(0.02);
    this.mesh.visible = power * dens > 1e-6;
  }
}

// ---------------------------------------------------------------- the atmospheric ceiling
const SKY_FRAG = /* glsl */ `
  precision highp float;
  uniform float uStars, uTime, uHouse; uniform vec3 uStarCol;
  varying vec2 vP;
  ${FILM_GLSL_NOISE}
  void main(){
    vec2 p = vP;                         // metres on the ceiling
    // the painted night: deep indigo, paler toward the proscenium (a painted horizon glow)
    float k = clamp((p.y + 2.0) / 28.0, 0.0, 1.0);
    vec3 sky = mix(vec3(0.010, 0.016, 0.040), vec3(0.003, 0.005, 0.014), k);
    // the cloud machine: soft clouds drifting slowly across
    float cl = alFbm(vec2(p.x * 0.12 + uTime * 0.035, p.y * 0.2 + uTime * 0.01));
    sky += vec3(0.020, 0.022, 0.030) * smoothstep(0.48, 0.8, cl);
    vec3 col = sky * (0.4 + 2.5 * uHouse) * (0.35 + 0.65 * uStars);
    // the cove lights hidden behind the courtyard's eaves wash the sky's edge (a horizon glow)
    col += vec3(0.05, 0.03, 0.022) * smoothstep(7.0, 11.4, abs(p.x)) * (0.25 + 2.0 * uHouse);
    // star bulbs: tiny, twinkling, on a jittered grid
    vec2 g = p * 1.15;
    vec2 cell = floor(g);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = cell + vec2(float(i), float(j));
      float h = alHh(c * 1.31 + 7.0);
      if (h > 0.42) continue;
      vec2 sp = c + vec2(alHh(c + 3.1), alHh(c + 9.7));
      float d = length(g - sp);
      float big = alHh(c + 17.3);
      float tw = 0.6 + 0.4 * sin(uTime * (1.3 + 3.0 * alHh(c + 5.5)) + h * 40.0);
      float core = exp(-d * d / (0.0016 + 0.002 * big));
      col += uStarCol * core * tw * (0.6 + 2.4 * big) * uStars;
    }
    gl_FragColor = vec4(col, 1.0);
  }`;

// ---------------------------------------------------------------- the tab curtains (pleats in the vertex shader)
function pleatPatch(mat: THREE.Material, side: number, panelW: number, U: { uOpen: THREE.IUniform; uTime: THREE.IUniform }) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOpen = U.uOpen;
    sh.uniforms.uTime = U.uTime;
    sh.uniforms.uW = { value: panelW };
    sh.uniforms.uSide = { value: side };
    const head = /* glsl */ `
      uniform float uOpen, uTime, uW, uSide;
      // local x: 0 at the centre line, uW at the side; y: 0 at the hem
      vec3 pleat(vec3 p, out vec3 nrm){
        float x = p.x * uSide;                      // 0..uW
        float y = p.y;
        float s = 1.0 - 0.84 * uOpen;               // gather
        float lag = 0.18 * uOpen * (1.0 - uOpen) * 4.0 * exp(-y * 0.5);   // the hem trails a moving curtain
        float xs = uW - (uW - x) * s + lag * (uW - x) / uW * 0.6;
        float k = 6.2831853 / 0.36;
        float A = 0.035 + 0.09 * (1.0 - s) + 0.012 * sin(y * 0.9 + x * 2.1);
        float ph = x * k + sin(y * 0.35 + x * 0.7) * 0.6;
        float z = A * sin(ph) + 0.05 * sin(x * 1.1 + uTime * 0.3) * (1.0 - uOpen * 0.5);
        float dzdx = A * k * cos(ph) / max(s, 0.12);
        float dzdy = A * cos(ph) * 0.35 * cos(y * 0.35 + x * 0.7) * 0.6;
        nrm = normalize(vec3(-dzdx * uSide, -dzdy, 1.0));
        return vec3(xs * uSide, y, z);
      }`;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + head + '\n')
      .replace('#include <beginnormal_vertex>', 'vec3 pNrm; vec3 pPos = pleat(position, pNrm);\nvec3 objectNormal = pNrm;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3( tangent.xyz );\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = pPos;');
  };
  mat.customProgramCacheKey = () => `al-pleat-${side}`;
}

// ---------------------------------------------------------------- canvas helpers
function exitTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3a0806';
  g.fillRect(0, 0, 512, 192);
  const grd = g.createRadialGradient(256, 96, 10, 256, 96, 300);
  grd.addColorStop(0, 'rgba(255,120,90,0.55)');
  grd.addColorStop(1, 'rgba(120,10,6,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 192);
  const r = fitText(g, SHARED.house.exit, { x: 40, y: 20, w: 432, h: 152 }, { id: 'alarm/house/exit', family: 'Big Shoulders Display', weight: 800, maxSize: 150, minSize: 40, upper: true, align: 'center', valign: 'middle', tracking: 0.18, padding: 0 });
  g.fillStyle = '#ffe6d8';
  drawFitted(g, r);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function fireCurtainDefault() {
  // until al-e paints it: an asbestos-grey safety curtain in a gilt frame
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 768;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6d665b';
  g.fillRect(0, 0, 1024, 768);
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = `rgba(${hash(i) < 0.5 ? '40,36,30' : '150,142,128'},${0.05 + 0.08 * hash(i * 3.1)})`;
    g.fillRect(hash(i * 1.7) * 1024, hash(i * 2.3) * 768, 2 + 3 * hash(i * 5.1), 1 + 2 * hash(i * 7.9));
  }
  g.strokeStyle = '#b8954a';
  g.lineWidth = 18;
  g.strokeRect(24, 24, 976, 720);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- the house
export class House {
  readonly group = new THREE.Group();
  readonly at = {
    apron: new THREE.Vector3(0, H.stageY, -0.1),
    stage: new THREE.Vector3(0, H.stageY, -2.4),
    screen: new THREE.Vector3(0, H.screen.cy, H.screen.z),
    booth: H.booth.clone(),
    /** the floor of each box where someone stands (feet), a little behind its rail */
    boxL: new THREE.Vector3(-(11.6 - 0.4 - 0.75), 4.2, 2.2),
    boxR: new THREE.Vector3(11.6 - 0.4 - 0.75, 4.2, 2.2),
    pit: new THREE.Vector3(0, H.pit.y, 1.6),
    aisle: new THREE.Vector3(0, floorY(13) + 1.15, 13),
    footY: H.stageY + 0.12,
    footZ: H.apronZ - 0.18,
    fireHem: new THREE.Vector3(0, H.stageY, H.fireZ),
  };
  readonly size = { pros: { w: H.pros.w, h: H.pros.h, y0: H.stageY, z: H.pros.z }, screen: { ...H.screen } };
  readonly mounts: { tabs: THREE.Mesh[]; valance: THREE.Object3D; proscenium: THREE.Object3D; boothWall: THREE.Object3D };
  fireCurtainMat!: THREE.MeshStandardMaterial;
  /** the screen's own mesh (hide it or swap it: al-e's burned screen hangs in its place) */
  screenMesh!: THREE.Mesh;

  private screen!: ReturnType<typeof filmScreenMaterial>;
  private screenLight!: THREE.RectAreaLight;
  private beam = new Beam(false);
  private followBeam = new Beam(true);
  private follow!: THREE.SpotLight;
  private projector!: THREE.SpotLight;
  private foot: THREE.SpotLight[] = [];
  private footBulbs!: THREE.InstancedMesh;
  private sconces: THREE.PointLight[] = [];
  private stalls: THREE.PointLight[] = [];
  private facades: Facade[] = [];
  private sconceMat!: THREE.MeshStandardMaterial;
  private fireLights: THREE.PointLight[] = [];
  private pitLights: THREE.PointLight[] = [];
  private pitLampMat!: THREE.MeshStandardMaterial;
  private exitMat!: THREE.MeshStandardMaterial;
  private portMat!: THREE.MeshStandardMaterial;
  private skyU!: Record<string, THREE.IUniform>;
  private tabsU = { uOpen: { value: 0 }, uTime: { value: 0 } };
  private fireCurtain!: THREE.Mesh;
  private motes!: THREE.Points;
  private moteU!: Record<string, THREE.IUniform>;
  private cin: Cinema;

  private constructor(cin: Cinema) {
    this.cin = cin;
    this.mounts = { tabs: [], valance: new THREE.Group(), proscenium: new THREE.Group(), boothWall: new THREE.Group() };
  }

  static async create(cin: Cinema): Promise<House> {
    RectAreaLightUniformsLib.init();
    const h = new House(cin);
    h.build();
    return h;
  }

  private build() {
    const cin = this.cin;
    const G = this.group;
    G.name = 'al-house';
    const W = H.walls;
    // ---- the auditorium floor (stepped rake) and the seats
    const floorMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#2a0c0e'), roughness: 0.95, envMap: cin.envMap, envMapIntensity: 0.01 });
    for (let r = 0; r <= H.rows.n; r++) {
      const z0 = H.rows.z0 + (r - 0.5) * H.rows.dz;
      const step = new THREE.Mesh(new THREE.BoxGeometry(W.x * 2, 0.4, H.rows.dz), floorMat);
      step.position.set(0, r * H.rows.rise - 0.2, z0 + H.rows.dz / 2);
      G.add(step);
    }
    const front = new THREE.Mesh(new THREE.BoxGeometry(W.x * 2, 0.4, H.rows.z0 - H.pit.z1 + 0.5), floorMat);
    front.position.set(0, -0.2, (H.rows.z0 + H.pit.z1) / 2 - 0.25);
    G.add(front);
    // seats: a velvet back with a rolled top, a gilt-edged aisle end; instanced
    const seatGeo = (() => {
      const back = new THREE.BoxGeometry(0.5, 0.62, 0.08, 1, 1, 1);
      back.translate(0, 0.72, 0.18);
      const roll = new THREE.CylinderGeometry(0.06, 0.06, 0.52, 12);
      roll.rotateZ(Math.PI / 2);
      roll.translate(0, 1.04, 0.19);
      const cushion = new THREE.BoxGeometry(0.48, 0.1, 0.42);
      cushion.translate(0, 0.44, -0.02);
      return mergeGeos([back, roll, cushion]);
    })();
    const armGeo = (() => {
      const a = new THREE.BoxGeometry(0.06, 0.62, 0.5);
      a.translate(0, 0.32, 0);
      return a;
    })();
    const seatXs: number[] = [];
    for (let x = H.rows.aisle; x < W.x - 0.8; x += H.rows.seatW) {
      if (Math.abs(x - 6.6) < 0.4) continue; // the side aisles
      seatXs.push(x, -x);
    }
    const nSeats = seatXs.length * H.rows.n;
    const seats = new THREE.InstancedMesh(seatGeo, velvet(cin), nSeats);
    const arms = new THREE.InstancedMesh(armGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color('#1a0f0a'), roughness: 0.55, envMap: cin.envMap, envMapIntensity: 0.05 }), nSeats);
    const m4 = new THREE.Matrix4();
    let i = 0;
    for (let r = 0; r < H.rows.n; r++) {
      const z = H.rows.z0 + r * H.rows.dz;
      for (const x of seatXs) {
        // rows curve gently toward the stage
        const zc = z + (x * x) * 0.006;
        m4.makeRotationY(-x * 0.012);
        m4.setPosition(x, r * H.rows.rise, zc);
        seats.setMatrixAt(i, m4);
        m4.setPosition(x + H.rows.seatW / 2 * Math.sign(x || 1), r * H.rows.rise, zc);
        arms.setMatrixAt(i, m4);
        i++;
      }
    }
    G.add(seats, arms);
    // the audience: hats and shoulders in the front rows (silhouettes against the screen)
    this.buildAudience(seatXs);
    // ---- the pit and the apron
    const dark = new THREE.MeshStandardMaterial({ color: new THREE.Color('#0d0a09'), roughness: 0.9, envMap: cin.envMap, envMapIntensity: 0.01 });
    const pitFloor = new THREE.Mesh(new THREE.BoxGeometry(W.x * 2 - 4, 0.2, H.pit.z1 - H.pit.z0), dark);
    pitFloor.position.set(0, H.pit.y - 0.1, (H.pit.z0 + H.pit.z1) / 2);
    G.add(pitFloor);
    const pitWall = new THREE.Mesh(new THREE.BoxGeometry(W.x * 2 - 4, 1.1, 0.12), velvet(cin, '#3c0a0e', { sheen: 0.6 }));
    pitWall.position.set(0, 0.15 - 0.2, H.pit.z1 + 0.06);
    G.add(pitWall);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, W.x * 2 - 4, 12), gilt(cin, { rough: 0.25 }));
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, 0.72, H.pit.z1 + 0.06);
    G.add(rail);
    for (let k = -8; k <= 8; k += 2) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 8), gilt(cin));
      post.position.set(k, 0.37, H.pit.z1 + 0.06);
      G.add(post);
    }
    this.buildPit();
    const stageMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#3a2a1e'), roughness: 0.55, envMap: cin.envMap, envMapIntensity: 0.06 });
    const stage = new THREE.Mesh(new THREE.BoxGeometry(H.pros.w + 1.4, 0.3, H.apronZ - H.screen.z + 2.0), stageMat);
    stage.position.set(0, H.stageY - 0.15, (H.apronZ + H.screen.z - 2.0) / 2);
    stage.name = 'al-house-stage';
    G.add(stage);
    const apronFace = new THREE.Mesh(new THREE.BoxGeometry(H.pros.w + 1.4, H.stageY - H.pit.y, 0.1), velvet(cin, '#3c0a0e', { sheen: 0.5 }));
    apronFace.position.set(0, (H.stageY + H.pit.y) / 2, H.apronZ + 0.05);
    G.add(apronFace);
    // the footlight trough and its bulbs
    const trough = new THREE.Mesh(new THREE.BoxGeometry(H.pros.w - 0.6, 0.16, 0.22), gilt(cin, { dark: true }));
    trough.position.set(0, H.stageY + 0.08, this.at.footZ);
    G.add(trough);
    const bulbG = new THREE.SphereGeometry(0.035, 10, 8);
    const nb = 34;
    this.footBulbs = new THREE.InstancedMesh(bulbG, new THREE.MeshBasicMaterial({ color: new THREE.Color(AL.fireWhite) }), nb);
    for (let k = 0; k < nb; k++) {
      m4.makeTranslation(-H.pros.w / 2 + 0.5 + (k / (nb - 1)) * (H.pros.w - 1.0), H.stageY + 0.17, this.at.footZ - 0.02);
      this.footBulbs.setMatrixAt(k, m4);
    }
    G.add(this.footBulbs);
    for (const sx of [-1, 0, 1]) {
      const s = new THREE.SpotLight(new THREE.Color('#ffc890'), 0, 22, 0.75, 0.6, 1.4);
      s.position.set(sx * 4.2, H.stageY + 0.2, this.at.footZ);
      s.target.position.set(sx * 3.0, H.stageY + 3.5, -2.2);
      G.add(s, s.target);
      this.foot.push(s);
    }
    // ---- the proscenium wall, its gilt mouldings, the valance
    this.buildProscenium();
    // ---- the tab curtains
    this.buildTabs();
    // ---- the screen and its masking
    this.screen = filmScreenMaterial(null, { intensity: 2.0 });
    this.screen.update(0, { aspect: H.screen.w / H.screen.h });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(H.screen.w, H.screen.h), this.screen.material);
    scr.position.set(0, H.screen.cy, H.screen.z);
    scr.name = 'al-house-screen';
    G.add(scr);
    this.screenMesh = scr;
    const maskMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#050404'), roughness: 1, envMap: cin.envMap, envMapIntensity: 0 });
    const mask = new THREE.Mesh(new THREE.PlaneGeometry(H.pros.w + 4, H.pros.h + 4), maskMat);
    mask.position.set(0, H.stageY + H.pros.h / 2, H.screen.z - 0.05);
    G.add(mask);
    this.screenLight = new THREE.RectAreaLight(0xffffff, 0, H.screen.w, H.screen.h);
    this.screenLight.position.set(0, H.screen.cy, H.screen.z + 0.05);
    this.screenLight.lookAt(0, H.screen.cy, 10);
    G.add(this.screenLight);
    // ---- the fire curtain (hidden in the flies until it drops)
    this.fireCurtainMat = new THREE.MeshStandardMaterial({ map: fireCurtainDefault(), roughness: 0.82, envMap: cin.envMap, envMapIntensity: 0.03 });
    this.fireCurtain = new THREE.Mesh(new THREE.PlaneGeometry(H.pros.w + 0.6, H.pros.h + 0.4), this.fireCurtainMat);
    this.fireCurtain.position.set(0, H.stageY + H.pros.h * 1.6, H.fireZ);
    G.add(this.fireCurtain);
    // ---- the walls, the boxes, the EXIT signs, the sconces, the back wall and the booth port
    this.buildWalls();
    // ---- the ceiling
    this.skyU = { uStars: { value: 1 }, uTime: { value: 0 }, uHouse: { value: 0 }, uStarCol: { value: new THREE.Color(AL.star).multiplyScalar(6) } };
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(W.x * 2, W.back - H.pros.z + 2, 1, 1),
      new THREE.ShaderMaterial({
        uniforms: this.skyU,
        vertexShader: /* glsl */ `varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = vec2(w.x, w.z); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: SKY_FRAG,
      }),
    );
    sky.rotation.x = Math.PI / 2;
    sky.position.set(0, W.ceil, (W.back + H.pros.z) / 2);
    G.add(sky);
    // ---- the beams and the motes
    G.add(this.beam.mesh, this.followBeam.mesh);
    // the projector's light itself (it lands on the closed tabs before they part, and on the stage)
    this.projector = new THREE.SpotLight(new THREE.Color(AL.beam), 0, 45, Math.atan((H.screen.w / 2) / (H.booth.z - H.screen.z)) * 1.15, 0.5, 1.0);
    this.projector.position.copy(H.booth).add(new THREE.Vector3(0, 0, -0.2));
    this.projector.target.position.set(0, H.screen.cy, H.screen.z);
    G.add(this.projector, this.projector.target);
    this.follow = new THREE.SpotLight(new THREE.Color(AL.beam), 0, 40, 0.05, 0.25, 1.0);
    this.follow.position.copy(H.booth).add(new THREE.Vector3(1.2, -0.2, -0.2));
    G.add(this.follow, this.follow.target);
    this.buildMotes();
    // ---- the house lights over the stalls (concealed in the ceiling's cove; they go down for the picture)
    for (const p of [new THREE.Vector3(-5, 12.5, 9), new THREE.Vector3(5, 12.5, 9), new THREE.Vector3(0, 12.5, 18)]) {
      const l = new THREE.PointLight(new THREE.Color('#ffc890'), 0, 30, 1.5);
      l.position.copy(p);
      G.add(l);
      this.stalls.push(l);
    }
    // ---- fire lights (B's fire drives them through update({ fire }))
    for (const p of [new THREE.Vector3(-H.pros.w / 2, H.stageY + 3, H.pros.z + 0.6), new THREE.Vector3(H.pros.w / 2, H.stageY + 3, H.pros.z + 0.6), new THREE.Vector3(0, H.stageY + H.pros.h - 0.5, H.pros.z + 0.6)]) {
      const l = new THREE.PointLight(new THREE.Color(AL.flame), 0, 30, 1.6);
      l.position.copy(p);
      G.add(l);
      this.fireLights.push(l);
    }
  }

  private buildAudience(seatXs: number[]) {
    const cin = this.cin;
    const people: { x: number; y: number; z: number; hat: number; s: number }[] = [];
    for (let r = 0; r < 9; r++) {
      const z = H.rows.z0 + r * H.rows.dz;
      for (const x of seatXs) {
        const sd = r * 31.7 + x * 3.13;
        if (hash(sd) < 0.38 + r * 0.03) continue;
        people.push({ x: x + (hash(sd + 1) - 0.5) * 0.08, y: r * H.rows.rise + 0.42, z: z + x * x * 0.006 - 0.05, hat: Math.floor(hash(sd + 2) * 5), s: 0.94 + 0.12 * hash(sd + 3) });
      }
    }
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#0c0a09'), roughness: 0.7, envMap: cin.envMap, envMapIntensity: 0.02 });
    const shoulders = new THREE.CapsuleGeometry(0.17, 0.24, 6, 12);
    shoulders.rotateZ(Math.PI / 2);
    shoulders.scale(1, 1, 0.55);
    shoulders.translate(0, 0.55, 0);
    const neck = new THREE.CylinderGeometry(0.05, 0.06, 0.14, 10);
    neck.translate(0, 0.7, 0);
    const head = new THREE.SphereGeometry(0.1, 16, 12);
    head.scale(0.9, 1.1, 1.0);
    head.translate(0, 0.84, 0);
    const body = mergeGeos([shoulders, neck, head]);
    // hats: 0 fedora, 1 cloche, 2 boater, 3 bobbed hair, 4 bare (short hair)
    const fedora = mergeGeos([tr(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 20), 0, 0.92, 0), tr(new THREE.CylinderGeometry(0.095, 0.11, 0.12, 16), 0, 0.98, 0)]);
    const cloche = tr(sc(new THREE.SphereGeometry(0.125, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), 1, 0.95, 1.05), 0, 0.86, 0);
    const boater = mergeGeos([tr(new THREE.CylinderGeometry(0.19, 0.19, 0.01, 22), 0, 0.93, 0), tr(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 18), 0, 0.97, 0)]);
    const bob = tr(sc(new THREE.SphereGeometry(0.118, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.7), 1.05, 1.0, 1.05), 0, 0.85, 0);
    const shapes = [fedora, cloche, boater, bob];
    const m4 = new THREE.Matrix4();
    const bodies = new THREE.InstancedMesh(body, mat, people.length);
    people.forEach((p, k) => {
      m4.makeScale(p.s, p.s, p.s).setPosition(p.x, p.y, p.z);
      bodies.setMatrixAt(k, m4);
    });
    this.group.add(bodies);
    shapes.forEach((g, hi) => {
      const list = people.filter((p) => p.hat === hi);
      if (!list.length) return;
      const im = new THREE.InstancedMesh(g, hi === 2 ? new THREE.MeshStandardMaterial({ color: new THREE.Color('#2a2418'), roughness: 0.8, envMap: cin.envMap, envMapIntensity: 0.02 }) : mat, list.length);
      list.forEach((p, k) => {
        m4.makeRotationY((hash(p.x * 7 + p.z) - 0.5) * 0.5);
        m4.premultiply(new THREE.Matrix4().makeScale(p.s, p.s, p.s));
        m4.setPosition(p.x, p.y, p.z);
        im.setMatrixAt(k, m4);
      });
      this.group.add(im);
    });
  }

  private buildPit() {
    const cin = this.cin;
    this.pitLampMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#000000'), emissive: new THREE.Color('#ffcf8a'), emissiveIntensity: 3, roughness: 0.5 });
    const standMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#141110'), roughness: 0.6, envMap: cin.envMap, envMapIntensity: 0.05 });
    const brass = gilt(cin, { rough: 0.22 });
    const zs = [1.2, 1.9];
    let k = 0;
    for (const z of zs)
      for (let x = -7; x <= 7; x += 2.2) {
        const xx = x + (z > 1.5 ? 1.1 : 0);
        const desk = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.03), standMat);
        desk.position.set(xx, H.pit.y + 1.15, z);
        desk.rotation.x = -0.35;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 6), standMat);
        pole.position.set(xx, H.pit.y + 0.6, z + 0.05);
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.09, 0.06, 14, 1, true), this.pitLampMat);
        lamp.position.set(xx, H.pit.y + 1.38, z - 0.08);
        this.group.add(desk, pole, lamp);
        // a player behind the stand (a dark silhouette) with a brass bell now and then
        const pl = new THREE.Mesh(tr(new THREE.CapsuleGeometry(0.2, 0.5, 6, 10), 0, 0, 0), standMat);
        pl.position.set(xx, H.pit.y + 0.95, z + 0.55);
        this.group.add(pl);
        if (hash(k * 3.7) < 0.55) {
          const bell = new THREE.Mesh(new THREE.ConeGeometry(0.08 + 0.2 * hash(k), 0.3, 24, 1, true), brass);
          bell.rotation.x = Math.PI / 2 + 0.4;
          bell.position.set(xx + 0.25, H.pit.y + 1.25, z + 0.3);
          this.group.add(bell);
        }
        if (k % 3 === 0) {
          const l = new THREE.PointLight(new THREE.Color('#ffc27a'), 0, 3.5, 2);
          l.position.set(xx, H.pit.y + 1.3, z - 0.1);
          this.group.add(l);
          this.pitLights.push(l);
        }
        k++;
      }
  }

  private buildProscenium() {
    const cin = this.cin;
    const P = H.pros;
    const W = H.walls;
    // the proscenium wall: plaster, with the opening cut out (a shallow elliptical arch at the top corners)
    const opening = (w: number, h: number, r: number) => {
      const s = new THREE.Path();
      s.moveTo(-w / 2, 0);
      s.lineTo(w / 2, 0);
      s.lineTo(w / 2, h - r);
      s.quadraticCurveTo(w / 2, h, w / 2 - r, h);
      s.lineTo(-w / 2 + r, h);
      s.quadraticCurveTo(-w / 2, h, -w / 2, h - r);
      s.closePath();
      return s;
    };
    const wallShape = new THREE.Shape();
    wallShape.moveTo(-W.x, -1);
    wallShape.lineTo(W.x, -1);
    wallShape.lineTo(W.x, W.ceil - H.stageY + 0.5);
    wallShape.lineTo(-W.x, W.ceil - H.stageY + 0.5);
    wallShape.closePath();
    wallShape.holes.push(opening(P.w + P.band * 2, P.h + P.band, 1.6));
    const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(wallShape, { depth: 0.4, bevelEnabled: false }), glowPlaster(cin, '#9C7F5C', 0.45));
    wall.position.set(0, H.stageY, P.z - 0.4);
    this.group.add(wall);
    // the courtyard continues across the proscenium wall: a narrow house front either side (a lit window, tiled
    // eaves) and a corbelled cornice across the top, so the stage sits in the village square
    for (const sx of [-1, 1]) {
      const fa = new Facade(cin, { w: 2.7, windows: 1, y0: 5.6, y1: 12.9, seed: 40 + sx });
      fa.group.position.set(sx * 10.2, 0, P.z);
      this.group.add(fa.group);
      this.facades.push(fa);
    }
    const corn = new THREE.Mesh(new THREE.BoxGeometry(2 * (P.w / 2 + P.band + 1.3), 0.3, 0.7), glowPlaster(cin, '#E3CFA8', 0.5));
    corn.position.set(0, 13.35, P.z + 0.35);
    this.group.add(corn);
    const nC = 30;
    const cb = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.34, 0.5), glowPlaster(cin, '#E3CFA8', 0.48), nC);
    const mC = new THREE.Matrix4();
    for (let i = 0; i < nC; i++) {
      mC.makeTranslation(-(P.w / 2 + P.band + 1.1) + (i / (nC - 1)) * 2 * (P.w / 2 + P.band + 1.1), 13.03, P.z + 0.25);
      cb.setMatrixAt(i, mC);
    }
    this.group.add(cb);
    // the gilt mouldings: nested frames with bevelled profiles
    const frame = (outW: number, outH: number, inW: number, inH: number, rOut: number, rIn: number, depth: number, bevel: number, mat: THREE.Material, z: number) => {
      const s = new THREE.Shape();
      const o = opening(outW, outH, rOut);
      s.curves = (o as THREE.Path).curves.slice();
      s.currentPoint = (o as THREE.Path).currentPoint.clone();
      s.holes.push(opening(inW, inH, rIn));
      const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 24 });
      const m = new THREE.Mesh(g, mat);
      m.position.set(0, H.stageY - 0.001, z);
      this.group.add(m);
      this.mounts.proscenium.add(m.clone());
      return m;
    };
    const g1 = giltPatina(cin, { rough: 0.38 });
    const g2 = giltPatina(cin, { rough: 0.24, env: 0.26 });
    const gd = giltPatina(cin, { rough: 0.5, dark: true });
    frame(P.w + P.band * 2, P.h + P.band, P.w + P.band * 1.1, P.h + P.band * 0.55, 1.6, 1.25, 0.12, 0.08, g1, P.z + 0.02);
    frame(P.w + P.band * 1.1, P.h + P.band * 0.55, P.w + P.band * 0.7, P.h + P.band * 0.35, 1.25, 1.05, 0.06, 0.04, gd, P.z + 0.0);
    frame(P.w + P.band * 0.7, P.h + P.band * 0.35, P.w + 0.2, P.h + 0.1, 1.05, 0.8, 0.16, 0.07, g2, P.z + 0.05);
    // running ornament: bead-and-reel round the opening's lip, egg-and-dart in the dark middle band, dentils
    // along the outer band's inner edge (relief that catches the light)
    const runs = [
      ...runAlong(openingPath(P.w + 0.2 + 0.18, P.h + 0.1 + 0.09, 0.86), 'bead', g2, { z: P.z + 0.05 + 0.16 + 0.07 + 0.02, size: 0.035 }),
      ...runAlong(openingPath(P.w + P.band * 0.9, P.h + P.band * 0.45, 1.15), 'egg', g2, { z: P.z + 0.06 + 0.04 + 0.03, size: 0.075 }),
      ...runAlong(openingPath(P.w + P.band * 1.1 + 0.16, P.h + P.band * 0.55 + 0.08, 1.27), 'dentil', g1, { z: P.z + 0.02 + 0.12 + 0.08 + 0.02, size: 0.07 }),
    ];
    for (const r of runs) {
      r.position.y = H.stageY;
      this.group.add(r);
    }
    // rosettes along the broad band
    const ros = new THREE.SphereGeometry(0.14, 16, 10);
    ros.scale(1, 1, 0.45);
    const rosM = new THREE.InstancedMesh(ros, g2, 40);
    const m4 = new THREE.Matrix4();
    let k = 0;
    const bx = P.w / 2 + P.band * 0.78;
    for (let i = 0; i < 9; i++) {
      const y = H.stageY + 0.6 + i * ((P.h - 0.6) / 8);
      for (const sx of [-1, 1]) {
        m4.makeTranslation(sx * bx, y, P.z + 0.22);
        rosM.setMatrixAt(k++, m4);
      }
    }
    for (let i = 0; i < 11; i++) {
      const x = -P.w / 2 + 0.9 + i * ((P.w - 1.8) / 10);
      m4.makeTranslation(x, H.stageY + P.h + P.band * 0.42, P.z + 0.22);
      rosM.setMatrixAt(k++, m4);
    }
    rosM.count = k;
    this.group.add(rosM);
    // the cartouche at the top: a gilt oval shield with a sunburst
    const cart = new THREE.Mesh(sc(new THREE.SphereGeometry(0.9, 32, 20), 1.3, 0.85, 0.3), g2);
    cart.position.set(0, H.stageY + P.h + P.band * 0.55, P.z + 0.25);
    this.group.add(cart);
    for (let r = 0; r < 13; r++) {
      const a = Math.PI * (0.08 + 0.84 * (r / 12));
      const ray = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.05), g1);
      ray.position.set(Math.cos(a) * 1.5, H.stageY + P.h + P.band * 0.55 + Math.sin(a) * 1.1, P.z + 0.16);
      ray.rotation.z = a - Math.PI / 2;
      this.group.add(ray);
    }
    // side columns (fluted, gilt capitals) flanking the arch
    for (const sx of [-1, 1]) {
      const col = new THREE.Mesh(flutedColumn(0.33, P.h - 0.75, 20), giltPatina(cin, { rough: 0.42 }));
      col.position.set(sx * (P.w / 2 + P.band + 0.55), H.stageY + 0.35, P.z + 0.35);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.4, 0.95), g1);
      cap.position.set(col.position.x, H.stageY + P.h - 0.2, P.z + 0.35);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.9), gd);
      base.position.set(col.position.x, H.stageY + 0.17, P.z + 0.35);
      this.group.add(col, cap, base);
    }
    // the valance: velvet swags across the top of the opening, with a gold fringe. (mv7) The swags and the pelmet sit
    // in the 0.18 m between the proscenium wall (P.z) and No. 16's fire-curtain line (fireZ, 0.2 m behind it), so the
    // safety curtain drops down behind them; r3's swags hung 0.13 m deep either side of P.z - 0.15 and the curtain
    // came down through them (No. 16 collide row 22)
    const SWAG = { z: P.z - 0.1, depth: 0.36, pelmetD: 0.16 };
    const val = new THREE.Group();
    const vm = velvet(this.cin);
    const nSw = 6;
    const sw = P.w / nSw;
    for (let i = 0; i < nSw; i++) {
      const tor = new THREE.Mesh(new THREE.TorusGeometry(sw * 0.55, 0.22, 12, 32, Math.PI), vm);
      tor.rotation.z = Math.PI;
      tor.scale.set(1, 0.55, SWAG.depth);
      tor.position.set(-P.w / 2 + sw * (i + 0.5), H.stageY + P.h - 0.1, SWAG.z);
      val.add(tor);
      const fr = new THREE.Mesh(new THREE.TorusGeometry(sw * 0.55, 0.035, 6, 32, Math.PI), gilt(this.cin, { rough: 0.45 }));
      fr.rotation.z = Math.PI;
      fr.scale.set(1, 0.55, 0.6);
      fr.position.copy(tor.position).add(new THREE.Vector3(0, -0.2, 0.05));
      val.add(fr);
    }
    const pelmet = new THREE.Mesh(new THREE.BoxGeometry(P.w + 0.4, 0.9, SWAG.pelmetD), vm);
    pelmet.position.set(0, H.stageY + P.h + 0.25, SWAG.z);
    val.add(pelmet);
    this.group.add(val);
    this.mounts.valance = val;
  }

  private buildTabs() {
    const panelW = H.pros.w / 2 + 0.35;
    const hgt = H.pros.h + 0.2;
    for (const side of [-1, 1]) {
      const g = new THREE.PlaneGeometry(panelW, hgt, 220, 24);
      g.translate(panelW / 2, hgt / 2, 0);
      if (side < 0) {
        // mirror x (keep the winding facing +z)
        const p = g.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i));
        g.index && g.setIndex(Array.from(g.index.array).reduce((a: number[], _v, i, arr) => (i % 3 === 0 ? a.concat([arr[i], arr[i + 2], arr[i + 1]]) : a), []));
      }
      // the pleat shader expects position.x as side * (0..panelW)
      const m = velvet(this.cin);
      pleatPatch(m, side, panelW, this.tabsU);
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(0, H.stageY, H.tabsZ);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.mounts.tabs.push(mesh);
      // the gold fringe along the hem, pleated the same way
      const fg = new THREE.PlaneGeometry(panelW, 0.16, 220, 1);
      fg.translate(panelW / 2, 0.08, 0.01);
      if (side < 0) {
        const p = fg.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i));
        fg.index && fg.setIndex(Array.from(fg.index.array).reduce((a: number[], _v, i, arr) => (i % 3 === 0 ? a.concat([arr[i], arr[i + 2], arr[i + 1]]) : a), []));
      }
      const fm = gilt(this.cin, { rough: 0.55 });
      fm.side = THREE.DoubleSide;
      pleatPatch(fm, side, panelW, this.tabsU);
      const fringe = new THREE.Mesh(fg, fm);
      fringe.position.copy(mesh.position);
      fringe.frustumCulled = false;
      this.group.add(fringe);
    }
  }

  private buildWalls() {
    const cin = this.cin;
    const W = H.walls;
    const wallMat = glowPlaster(cin, '#8a7a62', 0.35);
    for (const sx of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(W.back - H.pros.z, W.ceil + 2), wallMat);
      wall.rotation.y = -sx * Math.PI / 2;
      wall.position.set(sx * W.x, W.ceil / 2 - 1, (W.back + H.pros.z) / 2);
      this.group.add(wall);
      // the atmospheric courtyard: house fronts with lit windows and tiled eaves, cypresses and urns between them,
      // against the painted sky (al-house-ornament.ts)
      FACADES.forEach((f, i) => {
        const fa = new Facade(cin, { w: f.w, windows: f.windows, seed: i * 3 + (sx > 0 ? 11 : 0) });
        fa.group.rotation.y = -sx * Math.PI / 2;
        fa.group.position.set(sx * W.x, 0, f.z);
        this.group.add(fa.group);
        this.facades.push(fa);
      });
      for (const [i, z] of CYPRESS_Z.entries()) {
        const planter = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.9), glowPlaster(cin, '#E3CFA8', 0.42));
        planter.position.set(sx * (W.x - 0.55), 5.2, z);
        const tree = cypress(cin, 7.6 + 1.2 * hash(i * 3.1 + sx), i + (sx > 0 ? 7 : 0));
        tree.position.set(sx * (W.x - 0.55), 5.45, z);
        this.group.add(planter, tree);
        const u = urn(cin);
        u.position.set(sx * (W.x - 0.5), 12.85, z + (i % 2 ? 0.0 : 0.0));
        if (i % 2 === 1) this.group.add(u);
      }
      // a balustraded parapet along the foot of the courtyard (the garden wall)
      const par = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, W.back - 3.5), glowPlaster(cin, '#E3CFA8', 0.5));
      par.position.set(sx * (W.x - 0.25), 5.36, (W.back + 3.5) / 2);
      this.group.add(par);
      // the box near the stage (al-house-ornament.ts › theatreBox): the quartet's box on the right
      const box = theatreBox(cin, { floorY: BOX.floorY, velvet: velvet(cin) });
      box.rotation.y = -sx * Math.PI / 2;
      box.position.set(sx * (W.x - 0.4), 0, BOX.z);
      this.group.add(box);
      // sconces: fan-shaped glass shades on the walls
      for (const z of [7, 13, 19]) {
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.05, 0.3, 16, 1, true, 0, Math.PI), this.sconceMat ?? (this.sconceMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#000'), emissive: new THREE.Color('#ffb066'), emissiveIntensity: 0, side: THREE.DoubleSide })));
        sh.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
        sh.position.set(sx * (W.x - 0.12), 4.2 + floorY(z), z);
        this.group.add(sh);
        const l = new THREE.PointLight(new THREE.Color('#ffb066'), 0, 9, 1.8);
        l.position.set(sx * (W.x - 0.4), 4.4 + floorY(z), z);
        this.group.add(l);
        this.sconces.push(l);
      }
      // EXIT signs over the side doors
      this.exitMat ??= new THREE.MeshStandardMaterial({ color: new THREE.Color('#000'), emissiveMap: exitTexture(), emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 2.2, roughness: 0.3 });
      for (const z of [8.5, 20.5]) {
        const door = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), velvet(cin, '#2c070a', { sheen: 0.4 }));
        door.rotation.y = -sx * Math.PI / 2;
        door.position.set(sx * (W.x - 0.03), 1.2 + floorY(z), z);
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.86), [this.exitMat, this.exitMat, this.exitMat, this.exitMat, this.exitMat, this.exitMat]);
        sign.position.set(sx * (W.x - 0.06), 2.75 + floorY(z), z);
        this.group.add(door, sign);
      }
    }
    // the back wall and the booth port
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W.x * 2, W.ceil + 2), wallMat);
    back.rotation.y = Math.PI;
    back.position.set(0, W.ceil / 2 - 1, W.back);
    this.group.add(back);
    this.mounts.boothWall = back;
    this.portMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#000'), emissive: new THREE.Color(AL.beam), emissiveIntensity: 0, roughness: 0.4 });
    for (const dx of [-1.6, 0, 1.6]) {
      const port = new THREE.Mesh(new THREE.PlaneGeometry(dx === 0 ? 0.5 : 0.36, dx === 0 ? 0.34 : 0.26), dx === 0 ? this.portMat : new THREE.MeshStandardMaterial({ color: new THREE.Color('#000'), emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0.25 }));
      port.rotation.y = Math.PI;
      port.position.set(dx, H.booth.y + (dx === 0 ? 0 : 0.05), W.back - 0.03);
      this.group.add(port);
    }
  }

  private buildMotes() {
    const n = 2600;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = hash(i * 1.13 + 0.3);
      // along the beam's path from the booth to the screen, spread wider toward the screen
      const z = H.booth.z + (H.screen.z - H.booth.z) * u;
      const y = H.booth.y + (H.screen.cy - H.booth.y) * u;
      const sp = 0.3 + u * 4.8;
      pos[i * 3] = (hash(i * 2.71) - 0.5) * 2 * sp * 1.1;
      pos[i * 3 + 1] = y + (hash(i * 3.97) - 0.5) * 2 * sp * 0.8;
      pos[i * 3 + 2] = z;
      seed[i] = hash(i * 7.77);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.moteU = {
      ...this.cin.lensUniforms,
      uTime: { value: 0 },
      uLevel: { value: 0 },
      uApex: this.beam.mat.uniforms.uApex,
      uAx: this.beam.mat.uniforms.uAx,
      uAy: this.beam.mat.uniforms.uAy,
      uAz: this.beam.mat.uniforms.uAz,
      uTan: this.beam.mat.uniforms.uTan,
      uCol: { value: new THREE.Color(AL.beam) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.moteU,
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uTime, uLevel, uFocus, uCoC, uPxH;
        uniform mat4 uBaseView, uBaseProj; uniform vec3 uApex, uAx, uAy, uAz; uniform vec2 uTan;
        varying float vA; varying float vSoft;
        void main(){
          vec3 p = position;
          p.x += sin(uTime * 0.21 + seed * 40.0) * 0.35 + uTime * 0.03 * (seed - 0.5);
          p.y += sin(uTime * 0.17 + seed * 23.0) * 0.25 + mod(uTime * 0.04 * (0.3 + seed) + seed * 5.0, 2.0) - 1.0;
          p.z += cos(uTime * 0.13 + seed * 31.0) * 0.4;
          vec3 rel = p - uApex; float h = dot(rel, uAz);
          vec2 xy = vec2(dot(rel, uAx), dot(rel, uAy)) / (max(h, 0.01) * uTan);
          float inBeam = (1.0 - smoothstep(0.8, 1.0, max(abs(xy.x), abs(xy.y)))) * step(0.0, h);
          vec4 mv = uBaseView * modelMatrix * vec4(p, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.2, -mv.z);
          float core = (0.5 + 1.0 * seed) * uPxH * 0.0016 / z;
          float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 160.0);
          float glint = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(uTime * (2.0 + 5.0 * seed) + seed * 90.0), 4.0);
          vA = inBeam * uLevel * glint * clamp((core * core) / (size * size), 0.02, 1.0) / (1.0 + h * h * 0.003);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          if (z < 0.5) vA = 0.0;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; varying float vA; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if (r > 1.0) discard;
          float fall = mix(1.0 - r * r, 0.85 + 0.15 * smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.92, 1.0, r));
          gl_FragColor = vec4(uCol * vA * fall * 3.0, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.motes = new THREE.Points(g, mat);
    this.motes.frustumCulled = false;
    this.group.add(this.motes);
  }

  /** what the screen shows (null = a blank lit screen) */
  screenMap(tex: THREE.Texture | null) {
    this.screen.update(0, { map: tex });
  }
  /** the fire curtain's painting (al-e) */
  fireCurtainMap(tex: THREE.Texture) {
    this.fireCurtainMat.map = tex;
    this.fireCurtainMat.needsUpdate = true;
  }

  /** pose everything for time t (a pure function of t and the state) */
  update(t: number, s: HouseState = {}) {
    const house = s.house ?? 0.08;
    // screen
    const sc = s.screen ?? {};
    const on = sc.on ?? 0;
    this.screen.update(t, { tint: sc.tint ?? 'none', tintAmt: sc.tintAmt, wear: sc.wear ?? 1, on });
    this.screen.uniforms.uIntensity.value = sc.intensity ?? 2.0;
    const flick = 1 + (hash(Math.floor(t * 24) * 1.7) - 0.5) * 0.12;
    const tg = this.screen.uniforms.uTint.value as THREE.Vector3;
    this.screenLight.color.setRGB(tg.x, tg.y, tg.z);
    this.screenLight.intensity = (sc.visible === false ? 0 : 1) * on * 1.6 * flick * (sc.intensity ?? 2.0) / 2.0;
    this.screenMesh.visible = sc.visible !== false;
    // beam
    const beam = s.beam ?? 0;
    const haze = s.haze ?? 1;
    const port = H.booth.clone().add(new THREE.Vector3(0, 0, -0.05));
    const tgt = new THREE.Vector3(0, H.screen.cy, H.screen.z);
    this.beam.pose(port, tgt, H.screen.w / 2, H.screen.h / 2, new THREE.Color(AL.beam), beam * 1.6 * flick, 0.05 * haze, t);
    this.portMat.emissiveIntensity = beam * 30;
    this.projector.intensity = beam * 380 * flick;
    this.moteU.uTime.value = t;
    this.moteU.uLevel.value = beam * haze;
    this.motes.visible = beam > 0.001;
    // follow-spot
    const f = s.follow;
    if (f && f.level > 0) {
      const apex = this.follow.position;
      const r = f.radius ?? 1.2;
      this.follow.target.position.copy(f.target);
      const d = apex.distanceTo(f.target);
      this.follow.angle = Math.atan(r / d) * 1.1;
      this.follow.penumbra = 0.35;
      this.follow.intensity = f.level * 900;
      this.followBeam.pose(apex.clone(), f.target.clone().add(f.target.clone().sub(apex).normalize().multiplyScalar(2)), r * (d + 2) / d, r * (d + 2) / d, new THREE.Color(AL.beam), f.level * 1.2, 0.045 * haze, t);
    } else {
      this.follow.intensity = 0;
      this.followBeam.mesh.visible = false;
    }
    // footlights
    const foot = s.foot ?? 0;
    this.foot.forEach((l) => (l.intensity = foot * 140));
    (this.footBulbs.material as THREE.MeshBasicMaterial).color.set(AL.fireWhite).multiplyScalar(0.05 + foot * 6);
    // pit
    const pit = s.pit ?? 0.6;
    this.pitLampMat.emissiveIntensity = pit * 6;
    this.pitLights.forEach((l) => (l.intensity = pit * 1.4));
    // house lights
    this.sconces.forEach((l) => (l.intensity = house * 22));
    this.stalls.forEach((l) => (l.intensity = house * 140));
    houseGlow.uGlow.value = 0.03 + house * 0.45;
    this.facades.forEach((f) => f.glow(0.55 + house * 1.6));
    this.sconceMat.emissiveIntensity = 0.3 + house * 6;
    this.skyU.uHouse.value = house;
    this.skyU.uStars.value = s.stars ?? 1;
    this.skyU.uTime.value = t;
    this.exitMat.emissiveIntensity = 2.4 * (s.exit ?? 1);
    // curtains
    this.tabsU.uOpen.value = Math.min(1, Math.max(0, s.tabs ?? 0));
    this.tabsU.uTime.value = t;
    const drop = Math.min(1, Math.max(0, s.fireCurtain ?? 0));
    this.fireCurtain.position.y = H.stageY + (H.pros.h + 0.4) / 2 + (1 - drop) * (H.pros.h + 1.2);
    this.fireCurtain.visible = drop > 0.001;
    // fire light
    const fire = s.fire;
    this.fireLights.forEach((l, i) => (l.intensity = fire ? fire.level * 180 * (0.75 + 0.5 * (fire.flicker ?? 0.5) * (i === 2 ? 0.8 : 1)) : 0));
  }

  /** a named framing (portrait-aware); o.dolly moves toward the target (m), lift raises, pan slides sideways */
  frame(cin: Cinema, name: Framing, o: { dolly?: number; lift?: number; pan?: number; fov?: number; aperture?: number; focus?: number } = {}) {
    const P = cin.portrait;
    const F: Record<Framing, { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number; pfov: number; ap: number }> = {
      wideBack: { pos: new THREE.Vector3(0, 7.2, 23.5), tgt: new THREE.Vector3(0, 4.6, -2), fov: 48, pfov: 78, ap: 0.02 },
      aisle: { pos: new THREE.Vector3(0.0, floorY(14) + 1.3, 14), tgt: new THREE.Vector3(0, 4.9, -3), fov: 40, pfov: 70, ap: 0.04 },
      screen: { pos: new THREE.Vector3(0, H.screen.cy, 7.5), tgt: new THREE.Vector3(0, H.screen.cy, H.screen.z), fov: 42, pfov: 70, ap: 0.0 },
      apron: { pos: new THREE.Vector3(0, H.stageY + 1.5, 6.5), tgt: new THREE.Vector3(0, H.stageY + 1.4, -0.2), fov: 34, pfov: 52, ap: 0.05 },
      box: { pos: new THREE.Vector3(3.2, 2.4, 9.5), tgt: new THREE.Vector3(9.9, 5.6, 2.2), fov: 36, pfov: 58, ap: 0.03 },
      fromBox: { pos: new THREE.Vector3(9.6, 5.85, 2.4), tgt: new THREE.Vector3(0, 3.4, -1.8), fov: 44, pfov: 70, ap: 0.03 },
      booth: { pos: new THREE.Vector3(0.35, H.booth.y + 0.15, H.booth.z - 0.6), tgt: new THREE.Vector3(0, H.screen.cy, H.screen.z), fov: 38, pfov: 64, ap: 0.03 },
      stage: { pos: new THREE.Vector3(0, H.stageY + 1.8, -0.8), tgt: new THREE.Vector3(0, 3.2, 18), fov: 52, pfov: 80, ap: 0.03 },
      pit: { pos: new THREE.Vector3(-1.2, 0.9, 4.2), tgt: new THREE.Vector3(0.5, 0.2, 0.8), fov: 40, pfov: 64, ap: 0.06 },
    };
    const f = F[name];
    const dir = f.tgt.clone().sub(f.pos).normalize();
    const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const pos = f.pos.clone().addScaledVector(dir, o.dolly ?? 0).add(new THREE.Vector3(0, o.lift ?? 0, 0)).addScaledVector(side, o.pan ?? 0);
    const tgt = f.tgt.clone().addScaledVector(side, (o.pan ?? 0) * 0.5);
    cin.shot(pos, tgt, { fov: o.fov ?? (P ? f.pfov : f.fov), aperture: o.aperture ?? f.ap, focus: o.focus });
  }
}

/** the live house's grade (real colour, a modern lens on a 1920s room) */
export function houseGrade(cin: Cinema, o: { exposure?: number; bloom?: number } = {}) {
  const G = cin.grade;
  G.exposure = o.exposure ?? 1.0;
  G.bloom = o.bloom ?? 0.45;
  G.bloomRadius = 0.9;
  G.halation = 0.35;
  G.vignette = 0.42;
  G.aberration = 0.35;
  G.grain = 0.045;
  G.contrast = 1.08;
  G.saturation = 1.0;
  G.lift = [0.004, 0.003, 0.004];
  cin.scene.background = new THREE.Color(AL.houseDark);
}

// ---------------------------------------------------------------- geometry helpers
function tr(g: THREE.BufferGeometry, x: number, y: number, z: number) {
  g.translate(x, y, z);
  return g;
}
function sc(g: THREE.BufferGeometry, x: number, y: number, z: number) {
  g.scale(x, y, z);
  return g;
}
/** merge geometries (position, normal, uv), non-indexed */
export function mergeGeos(gs: THREE.BufferGeometry[]) {
  const parts = gs.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  parts.forEach((g) => (n += g.attributes.position.count));
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array as Float32Array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array as Float32Array, o * 2);
    o += g.attributes.position.count;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return m;
}
