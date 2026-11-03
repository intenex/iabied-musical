import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { AISLE_W, CAB_D, DOOR_H, DOOR_W, DOOR_Y } from '../../../heroes/ic-aisle.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';

/**
 * CH2's MUSEUM VITRINES (mv7-05, sweep 7 lens B): the inside of each exhibit case, so a case reads as a lit
 * museum display inside a freezer, not a flat painted box.
 *
 *   - a seamless cove: the floor sweeps up into the back wall in one curve (VITRINE.cove), painted the case's
 *     pastel, with side walls and a ceiling, all shaded by the case's own lights (below), so the paint has real
 *     falloff: a warm pool round the exhibit, cooler and darker up the walls and into the corners;
 *   - the lights: a museum spot (a graphite can with a brass bezel) high at the front of the case, aimed at the
 *     exhibit; a cold LED strip along the case's top front edge washing down the back; a little bounce. The
 *     spot casts soft shadows of the plinth and the exhibit onto the floor and the cove (capsule occluders);
 *   - rime: frost crystals along the inside edges (it's a freezer), lit by the same lights, with a few glints;
 *   - a walnut plinth with a brass top edge and an engraved brass plaque on its front (copy.ts CHORUS.plaques);
 *   - a faint beam in the cold air under the spot.
 *
 * The shading is computed in the exhibits group's space (uInv), so it holds in every shot that sees the cases
 * (the case close-ups, ROWFROST's wide, the RAIL). Scene lights barely touch the paint (its albedo is low); the
 * exhibit itself is keyed by the chorus rig (ch-v23.ts aims W.keySpot from `spotPos`, the same place).
 *
 *   const v = new Vitrine({ env, z, tint, exhibit, plinth, occluders, plaque?, seed?, spotK?, spotColor?, beam?, fixture? })
 *     (spotK: this case's spot on its paint; spotColor, beam, fixture: a case without the warm can; plinth.top 0 = no plinth)
 *   group.add(v.group)
 *   v.update(groupMatrixWorld)          // every frame the cases show (keeps the shading in the group's space)
 *   v.spotPos, v.spotAim                // the museum spot (for the scene key on the exhibit)
 */

// ---------------------------------------------------------------- tuning
export const VITRINE = {
  /** the cove's radius (m): the seamless sweep from the floor up into the back */
  cove: 0.24,
  /** the box's front edge, this far in from the glass (the aisle's dark cabinet frame shows in the gap) */
  inset: 0.028,
  /** the paint's albedo under the scene's own lights (the case lights below do the work) */
  paintAlbedo: 0.1,
  /** the museum spot: from the glass (x), down from the case top (y), along the aisle from the case's centre (z, + toward the camera end) */
  spotAt: { x: 0.1, y: 0.075, z: -0.1 },
  /** its power, cone (outer, inner, rad) and colour (warm) */
  spot: { intensity: 2.0, outer: 0.62, inner: 0.2, color: '#FFE4C4' },
  /** the cold LED strip along the case's top front edge (a line light washing down the back) */
  wash: { intensity: 0.085, color: '#DCEAFF' },
  /** bounce light (everywhere, darker into the corners) */
  ambient: 0.055,
  /** how dark the spot's shadows get (bounce fills them) */
  shadowMin: 0.3,
  /** frost along the inside edges: amount, reach (m) */
  rime: { amount: 0.8, reach: 0.05, corners: 0 },
  /** the beam in the cold air under the spot (additive; 0 = off) */
  beam: 0.03,
};
/** the plinth: walnut, square, a brass top edge, a brass plaque on its front */
export const MUSEUM_PLINTH = { half: 0.12, walnut: '#5A3722', brass: '#C8954E', plaque: { w: 0.15, h: 0.042, below: 0.032 } };
/** the plinth's brass band and plaque plate: how much of the room it reflects, and a warm glow of its own (the case's
 *  spot on it): at full reflection, gold times the cases' blue and pink read olive green (ch2's cases, ch3's AI case) */
const PLINTH_BRASS = { env: 0.3, warm: '#7A4614', warmK: 0.6 };

/** an occluder for the spot's shadows: a capsule from a to b, radius r (exhibits group space) */
export interface Occluder {
  a: THREE.Vector3;
  b: THREE.Vector3;
  r: number;
}

const SHADER_COMMON = /* glsl */ `
varying vec3 vL; varying vec3 vLN;
uniform vec3 uTint; uniform vec3 uSpotPos; uniform vec3 uSpotDir; uniform vec2 uSpotCos; uniform vec3 uSpotCol;
uniform vec3 uWashPos; uniform vec3 uWashCol; uniform float uAmb; uniform float uShadowMin;
uniform vec4 uBox; uniform vec4 uBox2; uniform vec4 uOccA[4]; uniform vec4 uOccB[4]; uniform vec4 uFoot; uniform vec3 uRime;
${NOISE}
float segDist(vec3 p1, vec3 q1, vec3 p2, vec3 q2, out float s){
  vec3 d1 = q1 - p1; vec3 d2 = q2 - p2; vec3 r = p1 - p2;
  float a = dot(d1, d1); float e = dot(d2, d2); float f = dot(d2, r);
  float c = dot(d1, r); float b = dot(d1, d2); float den = a * e - b * b;
  float t;
  s = den > 1e-8 ? clamp((b * f - c * e) / den, 0.0, 1.0) : 0.0;
  t = (b * s + f) / max(e, 1e-8);
  if (t < 0.0) { t = 0.0; s = clamp(-c / a, 0.0, 1.0); }
  else if (t > 1.0) { t = 1.0; s = clamp((b - c) / a, 0.0, 1.0); }
  return length((p1 + d1 * s) - (p2 + d2 * t));
}
float spotShadow(vec3 p){
  float sh = 1.0;
  float len = length(uSpotPos - p);
  for (int k = 0; k < 4; k++) {
    float r = uOccA[k].w;
    if (r <= 0.0) continue;
    float s;
    float d = segDist(p, uSpotPos, uOccA[k].xyz, uOccB[k].xyz, s);
    float soft = 0.25 * r + 0.09 * s * len;
    sh *= smoothstep(r - soft, r + soft, d);
  }
  return mix(uShadowMin, 1.0, sh);
}
// uBox: zc, half width, top y, back x · uBox2: floor y, front x, cove radius
vec3 vitrineLight(){
  vec3 p = vL; vec3 n = normalize(vLN);
  float zc = uBox.x, hw = uBox.y, yt = uBox.z, xb = uBox.w, yf = uBox2.x, x0 = uBox2.y, R = uBox2.z;
  // the museum spot
  vec3 L = uSpotPos - p; float d = length(L); vec3 l = L / d;
  float cone = smoothstep(uSpotCos.x, uSpotCos.y, dot(-l, uSpotDir));
  float ndl = max(dot(n, l), 0.0);
  vec3 Es = cone * ndl > 0.0 ? uSpotCol * cone * ndl / (d * d) * spotShadow(p) : vec3(0.0);
  // the LED strip: a line along z at the top front, facing down and back into the case
  vec2 v = p.xy - uWashPos.xy; float r = length(v) + 0.05; vec2 dir = v / r;
  float em = max(dot(dir, normalize(vec2(0.6, -1.0))), 0.0);
  float rc = max(dot(n.xy, -dir), 0.0);
  vec3 Ew = uWashCol * em * rc / r;
  // bounce, darker into the corners (skip the plane a point lies on)
  float dz = hw - abs(p.z - zc);
  float dy = yt - p.y;
  float dx = xb - p.x;
  float onSide = step(0.9, abs(n.z));
  float onTop = step(0.9, -n.y);
  float onBack = step(0.9, -n.x);
  float ao = mix(mix(0.4, 1.0, smoothstep(0.0, 0.2, dz)), 1.0, onSide);
  ao *= mix(mix(0.5, 1.0, smoothstep(0.0, 0.22, dy)), 1.0, onTop);
  ao *= mix(1.0, mix(0.55, 1.0, smoothstep(0.0, 0.18, dx)), max(onSide, onTop) * step(yf + R, p.y));
  // the plinth's foot on the floor
  vec2 q = abs(p.xz - uFoot.xy) - uFoot.z;
  float df = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float foot = length(vec2(max(df, 0.0), max(p.y - yf, 0.0)));
  ao *= mix(0.35, 1.0, smoothstep(0.0, 0.09, foot));
  vec3 Erec = vec3(uAmb) * ao + Ew + Es;
  // the paint (a faint mottle: sprayed, not a CG fill)
  float mott = 0.94 + 0.12 * fbm3(p * 9.0);
  vec3 col = uTint * Erec * mott;
  // rime along the inside edges: frost crystals, lit by the same light, a few glints
  // (the vertical corners, side wall into the back, take less: uRime.z)
  float e = 1e3;
  float vert = 0.0;
  if (onTop < 0.5) e = min(e, dy);
  e = min(e, p.x - x0 + 0.01);
  float ev = 1e3;
  if (onSide < 0.5) ev = min(ev, dz);
  if (onBack < 0.5 && p.y > yf + R) ev = min(ev, dx);
  if (ev < e) { e = ev; vert = 1.0; }
  float nz = fbm3(p * vec3(46.0, 46.0, 46.0));
  float rime = uRime.x * smoothstep(uRime.y * 0.55, uRime.y * 0.25, e + (nz - 0.5) * uRime.y * 1.6);
  rime *= (0.7 + 0.3 * vnoise(p * 320.0)) * mix(1.0, uRime.z, vert);
  float glint = pow(vnoise(p * 700.0), 22.0) * rime * 6.0;
  vec3 ice = vec3(0.86, 0.92, 1.0);
  col = mix(col, ice * Erec * 0.95, clamp(rime, 0.0, 1.0)) + glint * (Es + Ew) * 2.0;
  return col;
}
`;

/** the cove: the floor sweeping up into the back wall in one curve, across the case's width */
function coveGeometry(x0: number, xb: number, yf: number, yt: number, R: number, z0: number, z1: number) {
  const prof: { x: number; y: number; nx: number; ny: number }[] = [];
  prof.push({ x: x0, y: yf, nx: 0, ny: 1 });
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const a = -Math.PI / 2 + (i / N) * (Math.PI / 2);
    const cx = xb - R;
    const cy = yf + R;
    prof.push({ x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), nx: -Math.cos(a), ny: -Math.sin(a) });
  }
  prof.push({ x: xb, y: yt, nx: -1, ny: 0 });
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (const p of prof) {
    pos.push(p.x, p.y, z0, p.x, p.y, z1);
    nor.push(p.nx, p.ny, 0, p.nx, p.ny, 0);
  }
  for (let i = 0; i < prof.length - 1; i++) {
    const a = i * 2;
    // wound so the inside (the side the normals face) is the front face
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** walnut: a straight vertical grain with a little figure (canvas) */
function walnutTexture(seed: number) {
  const W = 256;
  const H = 1024;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = MUSEUM_PLINTH.walnut;
  c.fillRect(0, 0, W, H);
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let k = 0; k < 140; k++) {
    const x0 = rnd() * W;
    const w = 0.6 + rnd() * 2.2;
    const dark = rnd() < 0.6;
    c.strokeStyle = dark ? `rgba(22,12,6,${0.18 + rnd() * 0.3})` : `rgba(120,78,46,${0.08 + rnd() * 0.16})`;
    c.lineWidth = w;
    c.beginPath();
    const ph = rnd() * 6.28;
    const amp = 1.5 + rnd() * 5;
    for (let y = 0; y <= H; y += 16) {
      const x = x0 + Math.sin(y * 0.006 + ph) * amp + Math.sin(y * 0.021 + ph * 2) * amp * 0.3;
      if (y === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** the engraved brass plaque (canvas: brushed brass, the words cut in dark) */
function plaqueTexture(lines: [string, string]) {
  const W = 1024;
  const H = Math.round((W * MUSEUM_PLINTH.plaque.h) / MUSEUM_PLINTH.plaque.w);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#E0B472';
  c.fillRect(0, 0, W, H);
  // brushing: seeded from the plaque's words (never Math.random: every render lane and every resumed chunk is a
  // fresh page load, and each must draw the same streaks, or a plaque changes pattern at a lane boundary)
  let s = 0;
  for (const ch of lines.join('|')) s = (s * 31 + ch.charCodeAt(0)) % 233280;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 420; i++) {
    c.fillStyle = `rgba(${rnd() < 0.5 ? '255,240,200' : '120,90,40'},${0.05 + rnd() * 0.08})`;
    c.fillRect(0, rnd() * H, W, 1);
  }
  // a bevelled border line
  c.strokeStyle = 'rgba(70,48,18,0.55)';
  c.lineWidth = 5;
  c.strokeRect(18, 18, W - 36, H - 36);
  c.fillStyle = '#3A2810';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `600 ${Math.round(H * 0.17)}px "Martian Mono", monospace`;
  c.fillText(lines[0], W / 2, H * 0.34);
  c.font = `700 ${Math.round(H * 0.3)}px "Big Shoulders Display", sans-serif`;
  c.fillText(lines[1], W / 2, H * 0.66);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** a soft cone of light in the cold air (additive; brightest along its axis, fading down its length and at its rim) */
function beamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uA: { value: VITRINE.beam }, uCol: { value: new THREE.Color(VITRINE.spot.color) } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); vY = uv.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform float uA; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.0); gl_FragColor = vec4(uCol * uA * f * (0.35 + 0.65 * vY) * smoothstep(0.0, 0.2, vY), 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export class Vitrine {
  readonly group = new THREE.Group();
  readonly spotPos: THREE.Vector3;
  readonly spotAim: THREE.Vector3;
  readonly mat: THREE.MeshStandardMaterial;
  private u: Record<string, { value: unknown }>;
  private inv = new THREE.Matrix4();
  /**
   * z: the case's centre along the aisle; tint: its paint; exhibit: what the spot aims at;
   * plinth: its height above the case floor (0 = none) and where it stands (x, z); occluders: the spot's shadows;
   * plaque: the brass plaque's two lines (none without a plinth)
   */
  constructor(o: { env: THREE.Texture; z: number; tint: THREE.ColorRepresentation; exhibit: THREE.Vector3; plinth: { x: number; z: number; top: number; half?: number }; occluders: Occluder[]; plaque?: [string, string]; seed?: number; spotK?: number; spotColor?: THREE.ColorRepresentation; beam?: boolean; fixture?: boolean }) {
    const x0 = AISLE_W / 2 + VITRINE.inset;
    const xb = AISLE_W / 2 + CAB_D - 0.012;
    const yf = DOOR_Y + 0.002;
    const yt = DOOR_Y + DOOR_H - 0.004;
    const hw = DOOR_W / 2 - 0.025;
    const R = VITRINE.cove;
    this.spotPos = new THREE.Vector3(AISLE_W / 2 + VITRINE.spotAt.x, yt - VITRINE.spotAt.y, o.z + VITRINE.spotAt.z);
    this.spotAim = o.exhibit.clone();
    const dir = this.spotAim.clone().sub(this.spotPos).normalize();
    const tint = new THREE.Color(o.tint);
    const half = o.plinth.half ?? MUSEUM_PLINTH.half;
    const occA = [0, 1, 2, 3].map((k) => (o.occluders[k] ? new THREE.Vector4(o.occluders[k].a.x, o.occluders[k].a.y, o.occluders[k].a.z, o.occluders[k].r) : new THREE.Vector4(0, 0, 0, 0)));
    const occB = [0, 1, 2, 3].map((k) => (o.occluders[k] ? new THREE.Vector4(o.occluders[k].b.x, o.occluders[k].b.y, o.occluders[k].b.z, 0) : new THREE.Vector4(0, 0, 0, 0)));
    const sc = new THREE.Color(o.spotColor ?? VITRINE.spot.color).multiplyScalar(VITRINE.spot.intensity * (o.spotK ?? 1));
    const wc = new THREE.Color(VITRINE.wash.color).multiplyScalar(VITRINE.wash.intensity);
    this.u = {
      uInv: { value: this.inv },
      uTint: { value: tint.clone() },
      uSpotPos: { value: this.spotPos.clone() },
      uSpotDir: { value: dir },
      uSpotCos: { value: new THREE.Vector2(Math.cos(VITRINE.spot.outer), Math.cos(VITRINE.spot.inner)) },
      uSpotCol: { value: sc },
      uWashPos: { value: new THREE.Vector3(x0 + 0.035, yt - 0.01, o.z) },
      uWashCol: { value: wc },
      uAmb: { value: VITRINE.ambient },
      uShadowMin: { value: VITRINE.shadowMin },
      uBox: { value: new THREE.Vector4(o.z, hw, yt, xb) },
      uBox2: { value: new THREE.Vector4(yf, x0, R, 0) },
      uOccA: { value: occA },
      uOccB: { value: occB },
      uFoot: { value: new THREE.Vector4(o.plinth.x, o.plinth.z, o.plinth.top > 0 ? half : 0, 0) },
      uRime: { value: new THREE.Vector3(VITRINE.rime.amount, VITRINE.rime.reach, VITRINE.rime.corners) },
    };
    const m = new THREE.MeshStandardMaterial({ color: tint.clone().multiplyScalar(VITRINE.paintAlbedo), roughness: 0.92, envMap: o.env, envMapIntensity: 0.05, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec3 vLN; uniform mat4 uInv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vL = (uInv * modelMatrix * vec4(transformed, 1.0)).xyz; vLN = normalize(mat3(uInv * modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\n${SHADER_COMMON}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vitrineLight();');
      if (!sh.fragmentShader.includes('vitrineLight();')) console.warn('[ic vitrine] patch emissivemap_fragment not found');
    };
    m.customProgramCacheKey = () => 'icVitrine-1';
    this.mat = m;
    const g = this.group;
    // the cove, the side walls, the ceiling (one paint)
    g.add(new THREE.Mesh(coveGeometry(x0, xb, yf, yt, R, o.z - hw, o.z + hw), m));
    for (const s of [-1, 1]) {
      const wall = new THREE.PlaneGeometry(xb - x0, yt - yf);
      if (s > 0) wall.rotateY(Math.PI);
      wall.translate((x0 + xb) / 2, (yf + yt) / 2, o.z + s * hw);
      g.add(new THREE.Mesh(wall, m));
    }
    const ceil = new THREE.PlaneGeometry(xb - x0, 2 * hw);
    ceil.rotateX(Math.PI / 2);
    ceil.translate((x0 + xb) / 2, yt, o.z);
    g.add(new THREE.Mesh(ceil, m));
    // the LED strip: an aluminium channel with a frosted diffuser along the top front edge
    const alu = new THREE.MeshPhysicalMaterial({ color: '#C9CED6', metalness: 1, roughness: 0.35, envMap: o.env, envMapIntensity: 0.8 });
    const channel = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.012, 2 * hw - 0.01), alu);
    channel.position.set(x0 + 0.035, yt - 0.006, o.z);
    const diff = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.003, 2 * hw - 0.02), new THREE.MeshBasicMaterial({ color: new THREE.Color(VITRINE.wash.color).multiplyScalar(2.2) }));
    diff.position.set(x0 + 0.035, yt - 0.0125, o.z);
    g.add(channel, diff);
    // the museum spot: a graphite can on a short stem, a brass bezel, a warm lens
    if (o.fixture ?? true) {
      const can = new THREE.Group();
      const graphite = new THREE.MeshPhysicalMaterial({ color: '#2B2B31', metalness: 0.7, roughness: 0.38, envMap: o.env, envMapIntensity: 0.7 });
      const brass = new THREE.MeshPhysicalMaterial({ color: MUSEUM_PLINTH.brass, metalness: 1, roughness: 0.25, envMap: o.env, envMapIntensity: 1.1 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.075, 40), graphite);
      body.position.y = 0.0375;
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0035, 12, 48), brass);
      bezel.rotation.x = Math.PI / 2;
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.021, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(o.spotColor ?? VITRINE.spot.color).multiplyScalar(3.2) }));
      lens.rotation.x = Math.PI / 2;
      lens.position.y = 0.002;
      can.add(body, bezel, lens);
      // the can's axis (+y local) points away from the beam
      can.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
      can.position.copy(this.spotPos);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, Math.max(0.01, yt - this.spotPos.y), 12), graphite);
      stem.position.set(this.spotPos.x, (yt + this.spotPos.y) / 2 + 0.02, this.spotPos.z);
      g.add(can, stem);
      // the beam in the cold air: a soft cone from the lens toward the exhibit
      if (VITRINE.beam > 0 && (o.beam ?? true)) {
        const len = this.spotPos.distanceTo(this.spotAim) * 0.95;
        const rr = Math.tan(VITRINE.spot.outer * 0.62) * len;
        const cg = new THREE.CylinderGeometry(0.02, rr, len, 48, 8, true);
        cg.translate(0, -len / 2, 0);
        const beam = new THREE.Mesh(cg, beamMaterial());
        beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
        beam.position.copy(this.spotPos);
        beam.renderOrder = 6;
        g.add(beam);
      }
    }
    // the plinth: walnut, a brass top edge, the plaque
    if (o.plinth.top > 0) {
      const walnut = new THREE.MeshPhysicalMaterial({ map: walnutTexture(o.seed ?? 1), roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22, envMap: o.env, envMapIntensity: 0.55 });
      const brass = new THREE.MeshPhysicalMaterial({ color: MUSEUM_PLINTH.brass, metalness: 1, roughness: 0.26, envMap: o.env, envMapIntensity: PLINTH_BRASS.env, emissive: PLINTH_BRASS.warm, emissiveIntensity: PLINTH_BRASS.warmK });
      // the walnut column up to the top surface; a brass band round its top edge, its top 2 mm below the wood's
      // (from above it reads as a thin gold line round a walnut top)
      const h = o.plinth.top - yf;
      const col = new THREE.Mesh(new RoundedBoxGeometry(2 * half, h, 2 * half, 3, 0.004), walnut);
      col.position.set(o.plinth.x, yf + h / 2, o.plinth.z);
      const band = new THREE.Mesh(new RoundedBoxGeometry(2 * half + 0.005, 0.01, 2 * half + 0.005, 2, 0.002), brass);
      band.position.set(o.plinth.x, o.plinth.top - 0.002 - 0.005, o.plinth.z);
      g.add(col, band);
      if (o.plaque) {
        const P = MUSEUM_PLINTH.plaque;
        const pt = plaqueTexture(o.plaque);
        const pm = new THREE.MeshPhysicalMaterial({ map: pt, metalness: 0.5, roughness: 0.4, envMap: o.env, envMapIntensity: 0.22, emissive: '#ffffff', emissiveMap: pt, emissiveIntensity: 0.2 });
        const plate = new THREE.Mesh(new RoundedBoxGeometry(0.004, P.h, P.w, 2, 0.0015), brass);
        plate.position.set(o.plinth.x - half - 0.002, o.plinth.top - P.below, o.plinth.z);
        const face = new THREE.Mesh(new THREE.PlaneGeometry(P.w - 0.004, P.h - 0.004), pm);
        face.rotation.y = -Math.PI / 2;
        face.position.set(o.plinth.x - half - 0.0042, o.plinth.top - P.below, o.plinth.z);
        g.add(plate, face);
      }
    }
  }
  /** keep the shading in the exhibits group's space (call when the cases show) */
  update(groupWorld: THREE.Matrix4) {
    this.inv.copy(groupWorld).invert();
  }
}
