import * as THREE from 'three';
import type { Clock } from '../../motion/video.ts';
import type { Cinema } from '../cinema.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { MN } from '../songs/mini/palette.ts';

/**
 * THE ORB (No. 11 "Sable-Mini"; builder A, shared by every builder):
 * Sable-mini's face. A ball of liquid glass, raymarched:
 *   - a clear glass skin with a fresnel rim, a crisp reflection of the
 *     bedroom WINDOW (four panes, the city's amber and teal in it) and a
 *     small sharp eye-glint, and a fine etched frit of dots on the glass that
 *     catches the light at macro distances;
 *   - inside, a clear liquid that REFRACTS whatever is behind it (the phone's
 *     own UI when you give it a backdrop, otherwise the dark room) like a
 *     ball lens, upside down and magnified;
 *   - suspended in the liquid, slow luminous ribbons of pastel light (lilac,
 *     coral, pearl: MN.lilac / MN.coral / MN.pearl) round a soft pearl iris
 *     that breathes with the 808s (`breath`);
 *   - under it all, Sable's Cherenkov-blue core (MN.cherenkov): `core` 0..1
 *     thins the pastel and lights the blue ("the product is a skin over Sable").
 *
 * The SAME shader draws it in 3D (huge, filling the frame: B's chorus) and in
 * 2D (small, in the phone's UI; there it refracts the UI already drawn under
 * it), so the two read as one object.
 *
 * API
 *   const orb = new MnOrb();                   a 3D orb; add orb.mesh to your group
 *   orb.update({ center, radius, t, breath, core, glint, glow, spin, opacity })
 *                                              per sub-frame (pure function of the params)
 *   orb.setBackdrop(tex, center, uHalf, vHalf) what the orb refracts and reflects behind/below it (world
 *                                              space: the rect's centre, half-width vector, half-height vector
 *                                              pointing to the texture's TOP); null = the dark room
 *   orb.backdropPhone(phone)                   the same for the phone's screen (call after phone.update)
 *   orbBreath(clock, t)                        0..1, the orb's breathing on the 808s; pass it as `breath`
 *   initOrb(cin)                               once in setup (MnPhone.create calls it): enables drawOrb's GPU path
 *   drawOrb(c2d, x, y, r, look)                draws the orb into ANY 2D canvas at centre (x, y), radius r in
 *                                              that canvas's current units, refracting what's already drawn under
 *                                              it. look = { t, breath, core, glint, glow, spin, halo }.
 *                                              Call it from prepare()/hud() (it renders on the GPU).
 *   ORB_GLSL                                   the shading chunk, for custom shaders
 *
 * Look parameters (all optional; defaults in DEFAULT_LOOK):
 *   t       seconds (the ribbons' drift)
 *   breath  0..1 (radius +4%, the iris swells and brightens; use orbBreath)
 *   core    0..1 (0 = the friendly pastel orb; 1 = the pastel thin, the blue core blazing through)
 *   glint   0..1 the eye-glint (default 1)
 *   glow    overall brightness of the light inside (default 1)
 *   spin    radians, turns the ribbons (e.g. t * 0.2)
 *   halo    0..1 the soft outer glow (default 1)
 *
 * CAMERA DISTANCES (3D): the orb holds up full-frame. From the centre: >= 2.2
 * radii shows the whole ball with its rim (the best read); 1.4–2.2 radii fills
 * the frame with the window reflection, the ribbons and the refracted UI; down
 * to 1.15 radii the etched frit and the ribbons' fine edges carry a macro.
 * Don't put the camera inside the ball (< 1.05 radii). Give it a backdrop
 * (backdropPhone) whenever the phone is behind it: the refraction is what
 * makes it read as glass.
 *
 * Units: a unit sphere scaled by `radius` (world units) at `center`. The 3D
 * proxy is a back-faced sphere of 1.45 × radius.
 */

export interface OrbLook {
  t: number;
  breath?: number;
  core?: number;
  glint?: number;
  glow?: number;
  spin?: number;
  halo?: number;
}

export const DEFAULT_LOOK: Required<OrbLook> = { t: 0, breath: 0, core: 0, glint: 1, glow: 1, spin: 0, halo: 1 };

const lin = (hex: string) => new THREE.Color(hex);
const PROXY = 1.45;

/** the orb's breathing on the 808s: 0..1 (bass envelope + a slow kick swell), pure in t */
export function orbBreath(clock: Clock, t: number) {
  const a = clock.audio;
  let low = 0;
  // a short look-back average: a soft attack, no sub-frame flicker
  for (let i = 0; i < 6; i++) low += a.low(t - i * 0.03);
  low /= 6;
  const kick = a.kickP(t, 0.42);
  const idle = 0.5 + 0.5 * Math.sin(t * 1.3);
  const v = Math.max(Math.min(1, low * 1.6) * 0.7, kick * 0.85) + idle * 0.12;
  return Math.max(0, Math.min(1, v));
}

/**
 * The shading chunk. orbShade(ro, rd, …) takes a ray in ORB space (the orb is
 * the unit sphere at the origin) and returns premultiplied colour (rgb, linear
 * HDR) and coverage (a); tHit is the ray distance to the skin (-1 on a miss).
 * The backdrop (uHasBack 1) is a textured rect in orb space: centre uBO,
 * half-axes uBU, uBV (uBV toward the texture's top).
 */
export const ORB_GLSL = /* glsl */ `
${NOISE}
uniform vec3 uLilac, uCoral, uPearl, uCher, uCoreCol, uAmber, uTeal;
uniform sampler2D uBack;
uniform float uHasBack;
uniform vec3 uBO, uBU, uBV;
uniform float uDebug;
// the direction from the orb toward the camera (orb space): set by main() before orbShade
vec3 gView = vec3(0.0, 0.0, 1.0);
// 0 when the orb is big on screen, 1 when it's an icon (radius < ~40 px): small orbs get bolder light, so they read the same
float gSmall = 0.0;

vec3 orbPal(float x){
  x = fract(x);
  vec3 a = uLilac, b = uCoral, c = uPearl;
  if(x < 0.3333) return mix(a, b, smoothstep(0.0, 1.0, x*3.0));
  if(x < 0.6667) return mix(b, c, smoothstep(0.0, 1.0, x*3.0 - 1.0));
  return mix(c, a, smoothstep(0.0, 1.0, x*3.0 - 2.0));
}
mat2 orbRot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float orbRR(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }

// the backdrop rect: hit test along a ray; returns rgb (linear) and a coverage in .a
vec4 orbBackdrop(vec3 o, vec3 d){
  if(uHasBack < 0.5) return vec4(0.0);
  vec3 n = normalize(cross(uBU, uBV));
  float dn = dot(d, n);
  if(abs(dn) < 1e-4) return vec4(0.0);
  float s = dot(uBO - o, n) / dn;
  if(s <= 0.0) return vec4(0.0);
  vec3 p = o + d*s - uBO;
  vec2 uv = vec2(dot(p, uBU)/dot(uBU, uBU), dot(p, uBV)/dot(uBV, uBV));
  if(abs(uv.x) > 1.0 || abs(uv.y) > 1.0) return vec4(0.0);
  // (sRGB textures are decoded by the GPU: this is linear)
  vec3 c = texture2D(uBack, uv*0.5 + 0.5).rgb;
  return vec4(c * 1.35, 1.0);
}

// the dark bedroom as the glass sees it: a faint ceiling, the window with the city in it
vec3 orbRoom(vec3 R){
  vec3 c = vec3(0.004, 0.0035, 0.008) + uLilac*0.025*smoothstep(-0.2, 1.0, R.y);
  // the window: behind the viewer, up and to the left of the camera
  vec3 Vc = normalize(gView);
  vec3 Rt = normalize(cross(vec3(0.0, 1.0, 0.0), Vc) + vec3(1e-4, 0.0, 0.0));
  vec3 Up = cross(Vc, Rt);
  vec3 W = normalize(Vc*0.80 + Up*0.42 - Rt*0.42);
  vec3 Wu = normalize(cross(vec3(0.0, 1.0, 0.0), W));
  vec3 Wv = cross(W, Wu);
  float dw = dot(R, W);
  if(dw > 0.2){
    vec2 q = vec2(dot(R, Wu), dot(R, Wv)) / dw;
    vec2 b = vec2(0.30, 0.38);
    float frame = orbRR(q, b, 0.03);
    float inside = smoothstep(0.012, -0.004, frame);
    // mullions: one vertical, one horizontal bar
    float bars = smoothstep(0.012, 0.004, abs(q.x)) + smoothstep(0.012, 0.004, abs(q.y - 0.05));
    float glass = inside * (1.0 - clamp(bars, 0.0, 1.0));
    // the city: a low warm band with bokeh dots, teal at the edges
    vec2 bq = q * vec2(22.0, 22.0);
    vec2 id = floor(bq); vec2 f = fract(bq) - 0.5;
    float h = hash12(id);
    float dots = smoothstep(0.45, 0.05, length(f)) * step(0.6, h) * smoothstep(0.2, -0.25, q.y);
    vec3 city = mix(uAmber, uTeal, step(0.75, fract(h*9.1))) * dots * 3.0;
    vec3 sky = mix(vec3(0.9, 0.9, 1.5), vec3(1.6, 1.05, 1.15), smoothstep(0.38, -0.3, q.y));
    c += glass * (sky + city);
  }
  return c;
}

// what a ray leaving the glass sees: the backdrop if it hits it, else the room
vec3 orbScene(vec3 o, vec3 d){
  vec4 b = orbBackdrop(o, d);
  return mix(orbRoom(d), b.rgb, b.a);
}

// the ribbons and the iris: emission and extinction at p (orb space)
void orbMedium(vec3 p, float t, float breath, float core, float spin, out vec3 em, out vec3 ext){
  vec3 q = p; q.xz = orbRot(spin + 0.35*sin(t*0.11))*q.xz;
  float w = vnoise(q*2.3 + vec3(0.0, t*0.18, 0.0)) - 0.5;
  float r = length(p);
  float milk = mix(1.0, 0.18, core);
  em = vec3(0.0); ext = vec3(0.0);
  // three ribbons of light orbiting the iris: thin wavy rings on tilted planes, brighter where they flow
  for(int k = 0; k < 3; k++){
    float fk = float(k);
    float ang0 = spin + t*(0.13 + 0.05*fk) + fk*2.09;
    vec3 n = normalize(vec3(sin(ang0)*0.8, 1.0 + 0.3*fk, cos(ang0*1.3 + fk)*0.8));
    vec3 a = normalize(cross(n, vec3(0.31, 0.17, 0.93)));
    vec3 bdir = cross(n, a);
    float u = dot(p, a), v = dot(p, bdir);
    float ang = atan(v, u);
    float rho = length(vec2(u, v));
    float rk = 0.50 + 0.12*fk + 0.03*sin(t*0.7 + fk);
    float s = dot(p, n) + 0.07*sin(3.0*ang + t*0.9 + fk*1.3) + 0.06*w;
    float th = (0.020 + 0.010*breath) * (1.0 + 2.0*gSmall);
    float wb = 0.07 + 0.04*gSmall;
    float ring = exp(-(s*s)/(th*th)) * exp(-((rho - rk)*(rho - rk))/(wb*wb));
    float flow = 0.45 + 0.55*pow(0.5 + 0.5*sin(ang*2.0 - t*1.6 - fk*1.1), 2.0);
    vec3 col = orbPal(fk*0.33 + ang*0.08 + t*0.02);
    float coreLine = exp(-(s*s)/(th*th*0.15)) * exp(-((rho - rk)*(rho - rk))/(wb*wb*0.2));
    col = mix(col, uPearl*1.3, clamp(coreLine/(ring + 1e-4), 0.0, 1.0)*0.75);
    em += col * ring * flow * (7.0 + 3.0*breath) * milk;
    ext += vec3(ring * 1.5 * milk);
  }
  // a soft milky body, lilac, thicker near the skin (the "soft" in soft glass)
  float body = 0.10 * milk * (0.4 + 0.6*smoothstep(0.3, 1.0, r));
  em += uLilac * body * 0.12;
  // the liquid is a violet: it drinks some of the reds and greens of what's behind it
  ext += body * vec3(5.5, 7.0, 3.2);
  // a pastel glow just under the skin (the light inside scattering in the milky edge): the friendly face
  float shell = smoothstep(0.92, 1.0, r);
  em += mix(uCoral, uLilac, smoothstep(-0.6, 0.7, p.y + 0.2*w)) * shell * (1.1 + 2.4*gSmall) * milk * (0.8 + 0.4*breath);
  // the iris: a pearl glow in the middle that breathes
  float ir = 0.13 + 0.05*breath;
  float iris = exp(-(r*r)/(ir*ir));
  em += mix(uPearl, uCoral, 0.25) * iris * (1.4 + 1.6*breath) * (1.0 + 1.2*gSmall) * milk;
  // the core: Cherenkov blue with filaments
  float fil = vnoise(q*9.0 + vec3(0.0, t*1.1, 0.0));
  float cr = 0.26 + 0.12*core;
  float cd = exp(-(r*r)/(cr*cr)) * (0.35 + 1.1*fil*fil);
  em += mix(uCher, uCoreCol, smoothstep(0.7, 1.3, cd*(0.5 + core))) * cd * 2.6 * core;
  ext += vec3(cd * 0.8 * core);
}

// the etched frit: a hex grid of tiny dots on the glass (orb-space unit normal N); pix = pixel size in orb units
float orbFrit(vec3 N, float pix){
  vec3 a = abs(N);
  vec2 uv = a.z > a.x && a.z > a.y ? N.xy : (a.x > a.y ? N.yz : N.xz);
  float cell = 0.011;
  vec2 g = uv / cell;
  g.x += 0.5*mod(floor(g.y), 2.0);
  vec2 f = fract(g) - 0.5;
  float d = length(f) * cell;
  float r = cell * 0.18;
  float aa = max(pix, 1e-5);
  float dotv = clamp((r - d) / aa + 0.5, 0.0, 1.0);
  // fade out when the dots are below a few pixels (no moiré)
  return dotv * smoothstep(1.0, 2.2, r / aa);
}

vec4 orbShade(vec3 ro, vec3 rd, float t, float breath, float core, float glint, float glow, float spin, float pix, out float tHit){
  tHit = -1.0;
  float b = dot(ro, rd);
  float c = dot(ro, ro) - 1.0;
  float h = b*b - c;
  float closest = sqrt(max(dot(ro, ro) - b*b, 0.0));
  // the soft outer glow (additive: alpha 0), fading to nothing at the proxy's edge
  float hk = exp(-max(closest - 1.0, 0.0)*7.0) * smoothstep(${PROXY.toFixed(2)} - 0.02, 1.02, closest) * step(0.0, -b + 1e-4);
  vec3 halo = (mix(uLilac, uCoral, 0.4) * 0.07 * (0.7 + 0.6*breath) + uCher * 0.25 * core) * hk * glow;
  if(h < 0.0) return vec4(halo, 0.0);
  float sh = sqrt(h);
  float t0 = -b - sh, t1 = -b + sh;
  if(t1 < 0.0) return vec4(halo, 0.0);
  float tin = max(t0, 0.0);
  tHit = tin;
  vec3 P = ro + rd*tin;
  vec3 N = normalize(P);
  float ndv = clamp(dot(N, -rd), 0.0, 1.0);
  float edge = clamp((1.0 - closest) / max(pix, 1e-5), 0.0, 1.0);
  gSmall = smoothstep(0.006, 0.03, pix);

  // ---- refraction into the liquid (IOR ~1.33)
  vec3 rdIn = refract(rd, N, 1.0/1.33);
  if(dot(rdIn, rdIn) < 1e-6) rdIn = rd;
  // exit point along the refracted ray
  float bb = dot(P, rdIn);
  float tout = -bb + sqrt(max(bb*bb - (dot(P, P) - 1.0), 0.0));
  vec3 acc = vec3(0.0);
  vec3 T = vec3(1.0);
  const int STEPS = 56;
  float dt = tout / float(STEPS);
  float jit = hash12(gl_FragCoord.xy + fract(t*13.0)) - 0.5;
  for(int i = 0; i < STEPS; i++){
    vec3 x = P + rdIn*(dt*(float(i) + 0.5 + jit*0.5));
    vec3 em; vec3 ext;
    orbMedium(x, t, breath, core, spin, em, ext);
    acc += T * em * dt * glow;
    T *= exp(-ext*dt);
  }
  // out the back: refract again and see the backdrop/room through the ball
  vec3 Pout = P + rdIn*tout;
  vec3 Nout = normalize(Pout);
  vec3 rdOut = refract(rdIn, -Nout, 1.33);
  if(dot(rdOut, rdOut) < 1e-6) rdOut = reflect(rdIn, -Nout);
  vec3 through = orbScene(Pout, rdOut) * mix(vec3(0.92, 0.88, 1.0), vec3(1.0), 0.5);

  // ---- the skin
  vec3 R = reflect(rd, N);
  float F = 0.03 + 0.97*pow(max(1.0 - ndv, 0.0), 5.0);
  // thin-film tint on the reflection (a hint of iridescence at grazing angles)
  float film = (1.0 - ndv)*2.4 + N.y*0.3;
  vec3 irid = mix(vec3(1.0), 0.6 + 0.4*cos(6.28318*(vec3(0.0, 0.33, 0.67) + film)), 0.45*pow(max(1.0 - ndv, 0.0), 1.5));
  vec3 refl = orbScene(P, R) * irid;
  // the eye-glint: one small crisp highlight
  vec3 Vg = normalize(gView);
  vec3 Rg = normalize(cross(vec3(0.0, 1.0, 0.0), Vg) + vec3(1e-4, 0.0, 0.0));
  vec3 Lg = normalize(Vg*0.86 + cross(Vg, Rg)*0.40 - Rg*0.30);
  float g = pow(max(dot(R, Lg), 0.0), mix(1600.0, 500.0, gSmall)) * 8.0 + pow(max(dot(R, Lg), 0.0), 140.0) * 0.25;
  // the frit catches the window and the rim
  float frit = orbFrit(N, pix);
  float gl = pow(max(dot(R, Lg), 0.0), 60.0);
  vec3 fritCol = (vec3(1.0, 0.96, 1.0)*gl*0.45 + uLilac*0.045*pow(max(1.0 - ndv, 0.0), 2.0) + acc*0.18) * frit;
  // a pastel rim where the light inside reaches the edge
  float rim = pow(max(1.0 - ndv, 0.0), 3.0);
  vec3 rimCol = mix(uCoral, uLilac, smoothstep(-0.5, 0.6, N.y)) * rim * (0.22 + 0.5*gSmall) * mix(1.0, 0.3, core) + uCher * rim * 0.8 * core;

  vec3 col = (acc + through*T) * (1.0 - F) + refl*F*1.6 + vec3(1.0, 0.97, 0.99)*g*glint + fritCol + rimCol*glow;
  if(uDebug > 0.5 && uDebug < 1.5) col = acc;
  if(uDebug > 1.5 && uDebug < 2.5) col = through*T;
  if(uDebug > 2.5 && uDebug < 3.5) col = refl*F*1.6;
  if(uDebug > 3.5) col = fritCol + rimCol + g*vec3(1.0);
  float a = edge;
  return vec4(col*a + halo*(1.0 - a), a);
}
`;

const VERT = /* glsl */ `
varying vec3 vWorld;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCenter; uniform float uRadius;
uniform float uTime, uBreath, uCore, uGlint, uGlow, uSpin, uOpacity, uPix;
uniform mat4 uPV;
uniform vec3 uCDir; uniform float uCAng, uCK;
varying vec3 vWorld;
${ORB_GLSL}
void main(){
  vec3 rdW = normalize(vWorld - cameraPosition);
  float R = uRadius * (1.0 + 0.04*uBreath);
  vec3 ro = (cameraPosition - uCenter) / R;
  gView = normalize(ro);
  float tHit;
  float dist = max(length(cameraPosition - uCenter) - R, R*0.05);
  float pix = uPix * dist / R;
  vec4 o = orbShade(ro, rdW, uTime, uBreath, uCore, uGlint, uGlow, uSpin, pix, tHit);
  vec3 Pd = tHit >= 0.0 ? cameraPosition + rdW*(tHit*R) : uCenter;
  // a contact shadow on the skin under something pinned to it (MnOrb.contact: the JUST A TOOL badge)
  if (uCK > 0.0 && tHit >= 0.0) {
    float a = acos(clamp(dot(normalize(Pd - uCenter), uCDir), -1.0, 1.0));
    float s = uCK * (1.0 - smoothstep(uCAng*0.55, uCAng*1.75, a));
    // (the glass is mostly see-through: the shadow darkens what shows through it too, premultiplied)
    o.rgb *= 1.0 - s;
    o.a += (1.0 - o.a) * s;
  }
  vec4 clip = uPV * vec4(Pd, 1.0);
  gl_FragDepth = clamp((clip.z/clip.w)*0.5 + 0.5, 0.0, 0.99999);
  gl_FragColor = o * uOpacity;
}
`;

function orbUniforms() {
  return {
    uLilac: { value: lin(MN.lilac) },
    uCoral: { value: lin(MN.coral) },
    uPearl: { value: lin(MN.pearl) },
    uAmber: { value: lin(MN.amber) },
    uTeal: { value: lin(MN.teal) },
    uCher: { value: lin(MN.cherenkov).multiplyScalar(1.6) },
    uCoreCol: { value: lin(MN.core).multiplyScalar(2.2) },
    uBack: { value: null as THREE.Texture | null },
    uHasBack: { value: 0 },
    uDebug: { value: typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('orbdbg') ?? 0) : 0 },
    uBO: { value: new THREE.Vector3() },
    uBU: { value: new THREE.Vector3(1, 0, 0) },
    uBV: { value: new THREE.Vector3(0, 1, 0) },
    uCenter: { value: new THREE.Vector3() },
    uRadius: { value: 1 },
    uTime: { value: 0 },
    uBreath: { value: 0 },
    uCore: { value: 0 },
    uGlint: { value: 1 },
    uGlow: { value: 1 },
    uSpin: { value: 0 },
    uOpacity: { value: 1 },
    uPix: { value: 0.001 },
    uPV: { value: new THREE.Matrix4() },
    uCDir: { value: new THREE.Vector3(0, 0, 1) },
    uCAng: { value: 0.2 },
    uCK: { value: 0 },
  };
}

/** a 3D orb: add `mesh` to your group and call update() every sub-frame */
export class MnOrb {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly center = new THREE.Vector3();
  radius = 1;
  private back: { tex: THREE.Texture; c: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3 } | null = null;

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: orbUniforms(),
      transparent: true,
      depthWrite: true,
      depthTest: true,
      side: THREE.BackSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendEquation: THREE.AddEquation,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(PROXY, 48, 32), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    const pv = new THREE.Matrix4();
    this.mesh.onBeforeRender = (r, _s, camera) => {
      const u = this.mat.uniforms;
      camera.updateMatrixWorld();
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      u.uPV.value.copy(pv);
      const cam = camera as THREE.PerspectiveCamera;
      const size = r.getDrawingBufferSize(new THREE.Vector2());
      u.uPix.value = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / Math.max(1, size.y);
    };
  }

  /**
   * What the orb refracts and reflects: a textured rect in world space (its
   * centre, half-width vector, half-height vector toward the texture's top).
   * null = the dark room. Call before update() (it's applied there).
   */
  setBackdrop(tex: THREE.Texture | null, center?: THREE.Vector3Like, uHalf?: THREE.Vector3Like, vHalf?: THREE.Vector3Like) {
    if (!tex || !center || !uHalf || !vHalf) {
      this.back = null;
      return;
    }
    this.back = { tex, c: new THREE.Vector3(center.x, center.y, center.z), u: new THREE.Vector3(uHalf.x, uHalf.y, uHalf.z), v: new THREE.Vector3(vHalf.x, vHalf.y, vHalf.z) };
  }

  /** the phone's screen as the backdrop (call after phone.update, every sub-frame the phone moves) */
  backdropPhone(phone: { screen: { texture: THREE.Texture }; screenPoint(u: number, v: number, out?: THREE.Vector3): THREE.Vector3 }) {
    const c = phone.screenPoint(0.5, 0.5);
    const u = phone.screenPoint(1, 0.5).sub(c);
    const v = phone.screenPoint(0.5, 0).sub(c);
    this.setBackdrop(phone.screen.texture, c, u, v);
  }

  /**
   * A soft contact shadow on the skin under something pinned to it: `dir` from the centre to the shadow's middle
   * (world, unit), its angular radius (rad; the darkening fades out to ~1.75×), strength 0..1 (0 = none).
   */
  contact(dir: THREE.Vector3Like | null, ang = 0.2, k = 0.5) {
    const u = this.mat.uniforms;
    if (!dir || k <= 0) {
      u.uCK.value = 0;
      return;
    }
    u.uCDir.value.set(dir.x, dir.y, dir.z).normalize();
    u.uCAng.value = ang;
    u.uCK.value = Math.min(1, k);
  }

  update(p: Partial<OrbLook> & { center?: THREE.Vector3Like; radius?: number; opacity?: number }) {
    if (p.center) this.center.set(p.center.x, p.center.y, p.center.z);
    if (p.radius !== undefined) this.radius = p.radius;
    const u = this.mat.uniforms;
    const L = { ...DEFAULT_LOOK, ...p };
    const R = this.radius * (1 + 0.04 * L.breath);
    u.uCenter.value.copy(this.center);
    u.uRadius.value = this.radius;
    u.uTime.value = L.t;
    u.uBreath.value = L.breath;
    u.uCore.value = L.core;
    u.uGlint.value = L.glint;
    u.uGlow.value = L.glow;
    u.uSpin.value = L.spin;
    u.uOpacity.value = p.opacity ?? 1;
    if (this.back) {
      u.uBack.value = this.back.tex;
      u.uHasBack.value = 1;
      u.uBO.value.copy(this.back.c).sub(this.center).divideScalar(R);
      u.uBU.value.copy(this.back.u).divideScalar(R);
      u.uBV.value.copy(this.back.v).divideScalar(R);
    } else u.uHasBack.value = 0;
    this.mesh.position.copy(this.center);
    this.mesh.scale.setScalar(R);
    this.mesh.visible = (p.opacity ?? 1) > 0.001;
  }
}

// ------------------------------------------------------------------ 2D sprites
const SPRITE_FRAG = /* glsl */ `
precision highp float;
uniform float uTime, uBreath, uCore, uGlint, uGlow, uSpin, uHalo, uPix, uExtent;
varying vec2 vUv;
${ORB_GLSL}
void main(){
  // an orthographic view of the unit orb from +z; the backdrop (the UI under it) sits just behind
  vec2 p = (vUv*2.0 - 1.0) * uExtent;
  vec3 ro = vec3(p, 4.0);
  vec3 rd = vec3(0.0, 0.0, -1.0);
  float tHit;
  vec4 o = orbShade(ro, rd, uTime, uBreath, uCore, uGlint, uGlow, uSpin, uPix, tHit);
  vec3 c = o.rgb * mix(uHalo, 1.0, o.a);
  // a display-referred encode: soft shoulder, then sRGB
  c = c / (1.0 + 0.45*c);
  c = pow(max(c, 0.0), vec3(1.0/2.2));
  float glowA = clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0) * (1.0 - o.a);
  float A = clamp(o.a + glowA, 0.0, 1.0);
  vec3 straight = A > 0.0 ? c / max(A, 1e-4) : vec3(0.0);
  gl_FragColor = vec4(clamp(straight, 0.0, 1.0), A);
}
`;

let spriteR: THREE.WebGLRenderer | null = null;
let spriteScene: THREE.Scene | null = null;
let spriteCam: THREE.OrthographicCamera | null = null;
let spriteMat: THREE.ShaderMaterial | null = null;
const spriteRT = new Map<number, THREE.WebGLRenderTarget>();
const spriteBuf = new Map<number, { px: Uint8Array; img: ImageData; cv: HTMLCanvasElement }>();
const backBuf = new Map<number, { cv: HTMLCanvasElement; tex: THREE.CanvasTexture }>();
const EXTENT = 1.5;
/** the backdrop plane's distance behind the orb's centre in 2D (orb radii): the UI sits right behind the ball */
const BACK_Z = -1.15;

/** enable drawOrb's GPU path (the same shader as the 3D orb); call once in setup */
export function initOrb(cin: Cinema) {
  if (spriteR === cin.renderer) return;
  spriteR = cin.renderer;
  spriteScene = new THREE.Scene();
  spriteCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const u = orbUniforms();
  spriteMat = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: SPRITE_FRAG,
    uniforms: { ...u, uHalo: { value: 1 }, uExtent: { value: EXTENT } },
    depthTest: false,
    depthWrite: false,
  });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), spriteMat);
  q.frustumCulled = false;
  spriteScene.add(q);
}

function spriteSize(px: number) {
  const s = [64, 96, 128, 192, 256, 384, 512, 768];
  for (const v of s) if (px <= v) return v;
  return 768;
}

/** render the orb into a canvas of side n (GPU), refracting `back` (a canvas of the area under it), or null if initOrb wasn't called */
function renderSprite(n: number, L: Required<OrbLook>, back: THREE.Texture | null): HTMLCanvasElement | null {
  if (!spriteR || !spriteScene || !spriteCam || !spriteMat) return null;
  let rt = spriteRT.get(n);
  if (!rt) {
    rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false });
    spriteRT.set(n, rt);
  }
  let buf = spriteBuf.get(n);
  if (!buf) {
    const cv = document.createElement('canvas');
    cv.width = n;
    cv.height = n;
    buf = { px: new Uint8Array(n * n * 4), img: new ImageData(n, n), cv };
    spriteBuf.set(n, buf);
  }
  const u = spriteMat.uniforms;
  u.uTime.value = L.t;
  u.uBreath.value = L.breath;
  u.uCore.value = L.core;
  u.uGlint.value = L.glint;
  u.uGlow.value = L.glow;
  u.uSpin.value = L.spin;
  u.uHalo.value = L.halo;
  u.uPix.value = (2 * EXTENT) / n;
  if (back) {
    // the area under the sprite, as a plane just behind the ball, spanning the sprite's extent
    const ext = EXTENT / (1 + 0.04 * L.breath);
    u.uBack.value = back;
    u.uHasBack.value = 1;
    u.uBO.value.set(0, 0, BACK_Z);
    u.uBU.value.set(ext, 0, 0);
    u.uBV.value.set(0, ext, 0);
  } else u.uHasBack.value = 0;
  const r = spriteR;
  const prevRT = r.getRenderTarget();
  const prevClear = r.getClearColor(new THREE.Color());
  const prevA = r.getClearAlpha();
  r.setRenderTarget(rt);
  r.setClearColor(0x000000, 0);
  r.clear(true, false, false);
  r.render(spriteScene, spriteCam);
  r.readRenderTargetPixels(rt, 0, 0, n, n, buf.px);
  r.setRenderTarget(prevRT);
  r.setClearColor(prevClear, prevA);
  const d = buf.img.data;
  const row = n * 4;
  for (let y = 0; y < n; y++) d.set(buf.px.subarray((n - 1 - y) * row, (n - y) * row), y * row);
  buf.cv.getContext('2d')!.putImageData(buf.img, 0, 0);
  return buf.cv;
}

/** copy the canvas area under the sprite (device pixels) into a texture */
function grabBack(c: CanvasRenderingContext2D, x: number, y: number, half: number, n: number): THREE.Texture | null {
  const m = c.getTransform();
  const x0 = m.a * (x - half) + m.c * (y - half) + m.e;
  const y0 = m.b * (x - half) + m.d * (y - half) + m.f;
  const s = Math.hypot(m.a, m.b) * half * 2;
  if (!(s > 1)) return null;
  let b = backBuf.get(n);
  if (!b) {
    const cv = document.createElement('canvas');
    cv.width = n;
    cv.height = n;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    b = { cv, tex };
    backBuf.set(n, b);
  }
  const g = b.cv.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, n, n);
  g.fillStyle = '#000';
  g.fillRect(0, 0, n, n);
  g.drawImage(c.canvas, x0, y0, s, s, 0, 0, n, n);
  b.tex.needsUpdate = true;
  return b.tex;
}

/** a Canvas2D stand-in (only if initOrb was never called): radial pastel gradient */
function drawOrbFallback(c: CanvasRenderingContext2D, x: number, y: number, r: number, L: Required<OrbLook>) {
  c.save();
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r);
  g.addColorStop(0, MN.pearl);
  g.addColorStop(0.45, MN.lilac);
  g.addColorStop(0.85, MN.coral);
  g.addColorStop(1, 'rgba(255,143,163,0.6)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r * (1 + 0.04 * L.breath), 0, Math.PI * 2);
  c.fill();
  if (L.core > 0) {
    const k = c.createRadialGradient(x, y, 0, x, y, r * 0.6);
    k.addColorStop(0, `rgba(232,240,255,${L.core})`);
    k.addColorStop(0.5, `rgba(61,123,255,${L.core * 0.8})`);
    k.addColorStop(1, 'rgba(61,123,255,0)');
    c.fillStyle = k;
    c.fill();
  }
  c.restore();
}

/**
 * Draw the orb into a 2D canvas at (x, y) with radius r (the canvas's current
 * units; the current transform is honoured, so pass UI points on phone.screen).
 * Same shader as the 3D orb; it refracts what's already drawn under it, so
 * draw the background first. Call from prepare()/hud() (it renders on the GPU).
 */
export function drawOrb(c: CanvasRenderingContext2D, x: number, y: number, r: number, look: OrbLook) {
  const L = { ...DEFAULT_LOOK, ...look };
  const m = c.getTransform();
  const sc = Math.hypot(m.a, m.b);
  const ext = EXTENT * (1 + 0.04 * L.breath);
  const n = spriteSize(2 * r * EXTENT * sc);
  const half = r * ext;
  const back = spriteR ? grabBack(c, x, y, half, Math.min(n, 512)) : null;
  const cv = renderSprite(n, L, back);
  if (!cv) return drawOrbFallback(c, x, y, r, L);
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(cv, x - half, y - half, half * 2, half * 2);
  c.restore();
}
