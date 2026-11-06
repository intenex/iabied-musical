/**
 * THE BARN, AS THE INFRARED CAMERA SEES IT (M3, sweep 8): a raymarched still, one picture rendered once at load in its
 * own small WebGL context and handed to v2-cam.ts as a canvas (grey; the barrel, the sensor noise, the LEDs and the
 * burnt-in display are v2-cam's). It replaces a 2D painting whose bales read as stairs and whose robots were
 * mannequins (the user's note on No. 12's androids, "way too simplistic", is the same class).
 *
 * What's in it (metres, y up; the barn runs along +z from the camera):
 *   a concrete floor with joints, stains and loose straw; board-and-batten walls; timber posts, tie beams and rafters
 *   under a pitched roof; a hayloft at the back, stacked with bales; more bales stepped along the left wall; a big
 *   tractor tyre leaning on the right wall; oil drums; a workbench under the loft with a pegboard; one hanging work
 *   light in an enamel shade; and SIX CAPABLE HUMANOID ROBOTS parked in a row, each on its floor dock with a cable
 *   plugged into its back: satin shells over dark joints, heads bowed, arms at their sides. Nothing moves.
 *
 * Tweak: BARN below (the light, the exposure, the IR illuminator); the robots' places come from v2-cam.ts ROBOTS.
 */

export const BARN = {
  /** the hanging work light's strength, the IR illuminator's (at the camera), the ambient, the exposure */
  light: 7.5,
  ir: 7.0,
  ambient: 0.02,
  exposure: 1.25,
  /** march steps, shadow steps (the still is rendered once, so it can afford them) */
  steps: 150,
  shadowSteps: 36,
};

export interface BarnScene {
  w: number;
  h: number;
  cam: { pos: number[]; fwd: number[]; right: number[]; up: number[]; f: number };
  light: number[];
  /** x, z, turn (rad), bow (rad) */
  robots: { x: number; z: number; turn: number; bow: number }[];
}

const FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec3 uCam, uF, uR, uU, uLight;
uniform float uFocal;
uniform vec4 uRobots[6];
uniform float uKLight, uKIr, uKAmb, uExp;
out vec4 outC;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a*noise(p); p = p*2.03 + 7.1; a *= 0.5; } return s; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float sdRB(vec3 p, vec3 b, float r){ return sdBox(p, b - r) - r; }
float sdCone(vec3 p, vec3 a, vec3 b, float r1, float r2){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0.0, 1.0); return length(pa - ba*h) - mix(r1, r2, h); }
vec2 U(vec2 a, vec2 b){ return a.x < b.x ? a : b; }

// materials
const float M_FLOOR = 1.0, M_WALL = 2.0, M_TIMBER = 3.0, M_HAY = 4.0, M_SHELL = 5.0, M_JOINT = 6.0, M_TYRE = 7.0, M_METAL = 8.0, M_ROOF = 9.0, M_VISOR = 10.0, M_BULB = 11.0, M_ENAMEL = 12.0, M_BOARD = 13.0, M_CABLE = 14.0;

// one robot, in its own frame: on the floor, facing -z
vec2 robot(vec3 q, float bow){
  float bound = sdCone(q, vec3(0.0, 0.15, 0.0), vec3(0.0, 1.55, 0.0), 0.42, 0.42);
  // its dock and cable stay in the bound: the dock is added by the caller
  if (bound > 0.25) return vec2(bound, M_JOINT);
  vec3 m = vec3(abs(q.x), q.y, q.z);
  vec2 d = vec2(1e3, M_JOINT);
  // feet, ankles
  d = U(d, vec2(sdRB(m - vec3(0.115, 0.045, -0.04), vec3(0.058, 0.045, 0.135), 0.03), M_JOINT));
  d = U(d, vec2(length(m - vec3(0.115, 0.115, 0.0)) - 0.042, M_JOINT));
  // shins: a calf shell, the knee's cap
  d = U(d, vec2(sdCone(m, vec3(0.115, 0.15, 0.005), vec3(0.113, 0.47, 0.01), 0.042, 0.066), M_SHELL));
  d = U(d, vec2(length(m - vec3(0.112, 0.515, -0.005)) - 0.066, M_JOINT));
  d = U(d, vec2(sdRB(m - vec3(0.112, 0.52, -0.05), vec3(0.042, 0.052, 0.026), 0.022), M_SHELL));
  // thighs
  d = U(d, vec2(sdCone(m, vec3(0.112, 0.56, 0.0), vec3(0.105, 0.9, 0.0), 0.066, 0.092), M_SHELL));
  // pelvis, waist
  d = U(d, vec2(sdRB(q - vec3(0.0, 0.97, 0.0), vec3(0.158, 0.075, 0.105), 0.05), M_JOINT));
  d = U(d, vec2(sdCone(q, vec3(0.0, 1.03, 0.0), vec3(0.0, 1.14, 0.0), 0.098, 0.11), M_JOINT));
  // chest: a shell tapering to the waist, a pack on its back
  d = U(d, vec2(sdRB(q - vec3(0.0, 1.29, 0.0), vec3(0.178 - 0.14*clamp(1.18 - q.y, 0.0, 0.4), 0.17, 0.112), 0.075), M_SHELL));
  d = U(d, vec2(sdRB(q - vec3(0.0, 1.27, 0.115), vec3(0.11, 0.13, 0.045), 0.03), M_JOINT));
  // shoulders, arms hanging, a little apart
  d = U(d, vec2(length(m - vec3(0.245, 1.405, 0.0)) - 0.08, M_SHELL));
  d = U(d, vec2(sdCone(m, vec3(0.255, 1.36, 0.0), vec3(0.272, 1.09, 0.012), 0.056, 0.047), M_SHELL));
  d = U(d, vec2(length(m - vec3(0.274, 1.06, 0.012)) - 0.048, M_JOINT));
  d = U(d, vec2(sdCone(m, vec3(0.276, 1.03, 0.01), vec3(0.286, 0.82, -0.02), 0.046, 0.034), M_SHELL));
  // the hand: a palm and a loose row of fingers
  d = U(d, vec2(sdRB(m - vec3(0.29, 0.76, -0.028), vec3(0.021, 0.05, 0.036), 0.016), M_JOINT));
  d = U(d, vec2(sdCone(m, vec3(0.292, 0.72, -0.05), vec3(0.285, 0.655, -0.05), 0.012, 0.009), M_JOINT));
  d = U(d, vec2(sdCone(m, vec3(0.292, 0.72, -0.024), vec3(0.285, 0.645, -0.026), 0.012, 0.009), M_JOINT));
  d = U(d, vec2(sdCone(m, vec3(0.292, 0.72, 0.0), vec3(0.286, 0.655, -0.002), 0.012, 0.009), M_JOINT));
  // the neck, then the head, bowed about the neck's base
  d = U(d, vec2(sdCone(q, vec3(0.0, 1.45, 0.0), vec3(0.0, 1.54, -0.01), 0.05, 0.042), M_JOINT));
  vec3 h = q - vec3(0.0, 1.5, 0.0);
  h.yz = rot(-bow) * h.yz;
  h -= vec3(0.0, 0.115, -0.012);
  float head = sdRB(h, vec3(0.088, 0.105, 0.102), 0.07);
  float visor = sdRB(h - vec3(0.0, 0.01, -0.068), vec3(0.076, 0.042, 0.04), 0.03);
  d = U(d, vec2(head, M_SHELL));
  d = U(d, vec2(visor, M_VISOR));
  return d;
}

vec2 barn(vec3 p){
  vec2 d = vec2(p.y, M_FLOOR);
  // the walls, the pitched roof
  d = U(d, vec2(min(13.2 - p.z, min(p.x + 6.6, 6.6 - p.x)), M_WALL));
  d = U(d, vec2(p.z - 0.8, M_WALL));
  d = U(d, vec2((5.9 - 0.42*abs(p.x) - p.y)*0.92, M_ROOF));
  // posts and tie beams, every 4 m
  float zb = p.z - 5.0 - 4.0*clamp(floor((p.z - 5.0)/4.0 + 0.5), 0.0, 2.0);
  float zc = p.z - 9.0 - 4.0*clamp(floor((p.z - 9.0)/4.0 + 0.5), 0.0, 1.0);
  // (the near post on the camera's side and all the near braces are left out: they stood across the picture)
  d = U(d, vec2(sdBox(vec3(p.x + 3.4, p.y - 1.75, zb), vec3(0.11, 1.75, 0.11)), M_TIMBER));
  d = U(d, vec2(sdBox(vec3(p.x - 3.4, p.y - 1.75, zc), vec3(0.11, 1.75, 0.11)), M_TIMBER));
  d = U(d, vec2(sdBox(vec3(p.x, p.y - 3.48, zb), vec3(6.6, 0.12, 0.09)), M_TIMBER));
  // diagonal braces at each post
  { vec3 b = vec3(abs(p.x) - 3.4, p.y, zc); b.xy -= vec2(-0.55, 2.85); b.xy = rot(-0.78) * b.xy; d = U(d, vec2(sdBox(b, vec3(0.05, 0.85, 0.05)), M_TIMBER)); }
  // rafters, every 1.2 m, under the roof's slope
  { float zr = p.z - 1.2*floor(p.z/1.2 + 0.5); vec2 n = normalize(vec2(0.42, 1.0)); float t = dot(vec2(abs(p.x), p.y) - vec2(0.0, 5.72), n); d = U(d, vec2(max(abs(t) - 0.09, abs(zr) - 0.05), M_TIMBER)); }
  // the ridge beam, and the wire run the work light hangs from
  d = U(d, vec2(sdBox(vec3(p.x, p.y - 5.62, p.z - 7.0), vec3(0.09, 0.12, 6.5)), M_TIMBER));
  d = U(d, vec2(sdBox(vec3(p.x + 0.4, p.y - 3.64, p.z - 7.0), vec3(0.06, 0.05, 6.2)), M_TIMBER));
  // the loft: its deck, its edge, two posts holding it up
  d = U(d, vec2(sdBox(vec3(p.x, p.y - 3.06, p.z - 12.0), vec3(6.6, 0.07, 1.25)), M_BOARD));
  d = U(d, vec2(sdBox(vec3(p.x, p.y - 2.98, p.z - 10.72), vec3(6.6, 0.11, 0.07)), M_TIMBER));
  d = U(d, vec2(sdBox(vec3(abs(p.x + 1.0) - 2.2, p.y - 1.45, p.z - 10.72), vec3(0.09, 1.45, 0.09)), M_TIMBER));
  // the ladder to the loft
  { vec3 l = vec3(p.x - 3.05, p.y, p.z - 10.45); float rail = sdBox(vec3(abs(l.x) - 0.24, l.y - 1.55, l.z - l.y*0.06 + 0.09), vec3(0.03, 1.6, 0.03));
    float ry = l.y - 0.32*clamp(floor(l.y/0.32 + 0.5), 1.0, 9.0);
    float rung = sdBox(vec3(l.x, ry, l.z - l.y*0.06 + 0.09), vec3(0.24, 0.018, 0.018));
    d = U(d, vec2(min(rail, rung), M_TIMBER)); }
  // bales stepped along the left wall (long side along z, each row set back and offset)
  for (int r = 0; r < 3; r++){
    float fr = float(r);
    float n = 4.0 - fr;
    float z0 = 3.9 + fr*0.6;
    float zz = p.z - z0 - 1.14*clamp(floor((p.z - z0)/1.14 + 0.5), 0.0, n - 1.0);
    vec3 q = vec3(p.x + 5.95, p.y - 0.235 - fr*0.47, zz);
    q.x -= 0.03*sin(floor((p.z - z0)/1.14 + 0.5)*2.3 + fr);
    d = U(d, vec2(sdRB(q, vec3(0.5, 0.235, 0.555), 0.06), M_HAY));
  }
  { float zz = p.z - 4.5 - 1.14*clamp(floor((p.z - 4.5)/1.14 + 0.5), 0.0, 2.0);
    d = U(d, vec2(sdRB(vec3(p.x + 4.88, p.y - 0.235, zz), vec3(0.5, 0.235, 0.555), 0.06), M_HAY)); }
  // bales on the loft: two rows along x
  for (int r = 0; r < 3; r++){
    float fr = float(r);
    float xo = fr == 1.0 ? -5.45 : -5.95;
    float xx = p.x - xo - 1.14*clamp(floor((p.x - xo)/1.14 + 0.5), 0.0, fr == 2.0 ? 7.0 : 10.0);
    float y = fr == 2.0 ? 3.13 + 0.235 + 0.47 : 3.13 + 0.235;
    float z = fr == 0.0 ? 12.6 : fr == 1.0 ? 11.55 : 12.6;
    d = U(d, vec2(sdRB(vec3(xx, p.y - y, p.z - z), vec3(0.555, 0.235, 0.5), 0.06), M_HAY));
  }
  // a tractor tyre leaning on the right wall
  { vec3 t = p - vec3(3.05, 0.72, 8.7); t.xy = rot(0.26) * t.xy; float rr = length(t.yz) - 0.56;
    float a = atan(t.y, t.z);
    float tread = 0.016*smoothstep(0.0, 0.5, sin(a*18.0 + abs(t.x)*14.0)) * smoothstep(-0.05, 0.14, rr);
    float tyre = length(vec2(rr, t.x*0.8)) - 0.2 + tread;
    d = U(d, vec2(tyre*0.8, M_TYRE)); }
  // oil drums
  { vec3 a = p - vec3(3.9, 0.46, 10.5); float c1 = max(length(a.xz) - 0.29, abs(a.y) - 0.46);
    vec3 b = p - vec3(4.55, 0.46, 10.95); float c2 = max(length(b.xz) - 0.29, abs(b.y) - 0.46);
    d = U(d, vec2(min(c1, c2), M_METAL)); }
  // the workbench under the loft, a toolbox, a vice, the pegboard behind it
  d = U(d, vec2(sdBox(p - vec3(-2.4, 0.92, 12.7), vec3(1.9, 0.045, 0.42)), M_TIMBER));
  d = U(d, vec2(sdBox(vec3(abs(p.x + 2.4) - 1.75, p.y - 0.45, p.z - 12.7), vec3(0.06, 0.45, 0.36)), M_TIMBER));
  d = U(d, vec2(sdRB(p - vec3(-3.3, 1.08, 12.72), vec3(0.32, 0.12, 0.17), 0.02), M_METAL));
  d = U(d, vec2(sdRB(p - vec3(-1.2, 1.05, 12.6), vec3(0.09, 0.09, 0.14), 0.02), M_METAL));
  d = U(d, vec2(sdBox(p - vec3(-2.4, 1.72, 13.17), vec3(1.7, 0.6, 0.02)), M_BOARD));
  // the work light: the cable, the enamel shade, the bulb under it
  d = U(d, vec2(sdCone(p, uLight + vec3(0.0, 0.2, 0.0), vec3(uLight.x, 3.6, uLight.z), 0.008, 0.008), M_CABLE));
  { vec3 l = p - uLight; float cone = sdCone(l, vec3(0.0, 0.2, 0.0), vec3(0.0, 0.02, 0.0), 0.04, 0.2); d = U(d, vec2(max(cone, -(length(l - vec3(0.0, -0.08, 0.0)) - 0.17)), M_ENAMEL)); }
  d = U(d, vec2(length(p - uLight) - 0.055, M_BULB));
  return d;
}

vec2 map(vec3 p){
  vec2 d = barn(p);
  for (int i = 0; i < 6; i++){
    vec4 r = uRobots[i];
    vec3 q = p - vec3(r.x, 0.0, r.y);
    q.xz = rot(r.z) * q.xz;
    d = U(d, robot(q, r.w));
    // its dock on the floor behind it, the cable into its back
    d = U(d, vec2(sdRB(q - vec3(0.0, 0.06, 0.5), vec3(0.2, 0.06, 0.13), 0.03), M_METAL));
    float c = min(sdCone(q, vec3(0.0, 1.2, 0.16), vec3(0.03, 0.55, 0.36), 0.012, 0.012), sdCone(q, vec3(0.03, 0.55, 0.36), vec3(0.0, 0.1, 0.48), 0.012, 0.012));
    d = U(d, vec2(c, M_CABLE));
  }
  return d;
}

vec3 normalAt(vec3 p, float e){
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy*map(p + k.xyy*e).x + k.yyx*map(p + k.yyx*e).x + k.yxy*map(p + k.yxy*e).x + k.xxx*map(p + k.xxx*e).x);
}

float shadow(vec3 ro, vec3 rd, float tMax){
  float s = 1.0, t = 0.03;
  for (int i = 0; i < ${BARN.shadowSteps}; i++){
    float h = map(ro + rd*t).x;
    if (h < 0.0015) return 0.0;
    s = min(s, 14.0*h/t);
    t += clamp(h, 0.015, 0.45);
    if (t > tMax) break;
  }
  return clamp(s, 0.0, 1.0);
}

float ao(vec3 p, vec3 n){
  float o = 0.0, w = 1.0;
  for (int i = 1; i <= 5; i++){
    float h = 0.03 + 0.11*float(i);
    o += w*(h - map(p + n*h).x);
    w *= 0.62;
  }
  return clamp(1.0 - 1.6*o, 0.0, 1.0);
}

void main(){
  vec2 px = vec2(gl_FragCoord.x - uRes.x*0.5, uRes.y*0.5 - (uRes.y - gl_FragCoord.y));
  vec3 rd = normalize(uF*uFocal + uR*px.x + uU*px.y);
  vec3 ro = uCam;
  float t = 0.05;
  vec2 hit = vec2(0.0);
  for (int i = 0; i < ${BARN.steps}; i++){
    hit = map(ro + rd*t);
    if (hit.x < 0.0006*t) break;
    t += hit.x;
    if (t > 22.0) break;
  }
  vec3 p = ro + rd*t;
  vec3 n = normalAt(p, 0.0008 + 0.0004*t);
  float m = hit.y;
  // ---- albedo in near infrared (grass and hay read bright, rubber black, wood and concrete in between)
  float alb = 0.3, spec = 0.0, gloss = 30.0, emit = 0.0;
  if (m == M_FLOOR){
    float joint = smoothstep(0.02, 0.0, min(abs(fract(p.x/3.0) - 0.5)*3.0, abs(fract(p.z/3.0) - 0.5)*3.0));
    alb = 0.26 + 0.14*fbm(p.xz*vec2(1.3, 1.1)) - 0.12*joint;
    alb *= 0.72 + 0.28*smoothstep(0.35, 0.65, fbm(p.xz*0.7 + 3.0));          // old stains
    float straw = smoothstep(0.78, 0.84, noise(rot(1.1)*p.xz*vec2(5.0, 60.0))) * smoothstep(0.4, 0.75, fbm(p.xz*0.9 + 9.0));
    alb += 0.32*straw;
    spec = 0.12; gloss = 18.0;
  } else if (m == M_WALL){
    float u = abs(n.x) > 0.5 ? p.z : p.x;
    float id = floor(u/0.24);
    float g = smoothstep(0.03, 0.0, abs(fract(u/0.24) - 0.5) - 0.44 + 0.0);
    alb = 0.2 + 0.1*hash(vec2(id, 3.0));
    alb *= 0.7 + 0.5*fbm(vec2(u*20.0, p.y*1.6) + id*7.0);
    alb *= 1.0 - 0.75*(1.0 - smoothstep(0.42, 0.47, abs(fract(u/0.24) - 0.5)*0.0 + 0.47 - abs(abs(fract(u/0.24) - 0.5) - 0.5)));
    alb *= 1.0 - 0.3*g;
  } else if (m == M_ROOF || m == M_BOARD){
    float u = m == M_BOARD && abs(n.y) > 0.5 ? p.z : p.x;
    alb = 0.17 + 0.08*hash(vec2(floor(u/0.2), 11.0));
    alb *= 0.7 + 0.5*fbm(p.xz*vec2(0.9, 9.0));
  } else if (m == M_TIMBER){
    alb = 0.24*(0.72 + 0.56*fbm(vec2(p.x*7.0 + p.z*7.0, p.y*1.3)));
  } else if (m == M_HAY){
    // the stalks run along the bale; twine bands
    vec2 sp = abs(n.y) > 0.5 ? p.xz : (abs(n.x) > 0.5 ? p.zy : p.xy);
    float st = fbm(sp*vec2(2.0, 34.0)) * 0.6 + fbm(sp*vec2(34.0, 3.0) + 5.0)*0.4;
    alb = 0.42 + 0.52*st;
    alb *= 0.82 + 0.35*fbm(sp*1.4);
    spec = 0.04;
    // the twine round each bale: two dark lines along its short way
    float tw = abs(n.x) > 0.5 || abs(n.y) > 0.5 ? abs(fract((abs(p.z - 3.9))/1.14 + 0.5) - 0.5)*1.14 : 9.0;
    if (p.y > 3.0) tw = abs(fract((abs(p.x + 5.95))/1.14 + 0.5) - 0.5)*1.14;
    alb *= 1.0 - 0.55*smoothstep(0.018, 0.006, abs(tw - 0.28));
  } else if (m == M_SHELL){
    alb = 0.7; spec = 0.5; gloss = 42.0;
    // panel seams, in the robot's own frame
    float best = 1e3; vec3 qb = vec3(0.0);
    for (int i = 0; i < 6; i++){ vec4 r = uRobots[i]; vec3 q = p - vec3(r.x, 0.0, r.y); q.xz = rot(r.z)*q.xz; float dq = length(q.xz); if (dq < best){ best = dq; qb = q; } }
    float seam = 0.0;
    seam = max(seam, smoothstep(0.009, 0.0, abs(qb.y - 1.18)) * step(1.0, qb.y));
    seam = max(seam, smoothstep(0.008, 0.0, abs(qb.x)) * step(1.14, qb.y) * step(qb.y, 1.46) * step(qb.z, 0.0));
    seam = max(seam, smoothstep(0.009, 0.0, abs(qb.y - 0.72)));
    seam = max(seam, smoothstep(0.008, 0.0, abs(qb.y - 0.3)));
    seam = max(seam, smoothstep(0.008, 0.0, abs(qb.y - 1.57)) * step(1.5, qb.y));
    alb *= 1.0 - 0.72*seam;
  } else if (m == M_JOINT){
    alb = 0.13; spec = 0.35; gloss = 26.0;
  } else if (m == M_VISOR){
    alb = 0.03; spec = 1.0; gloss = 70.0;
  } else if (m == M_TYRE){
    alb = 0.045; spec = 0.08; gloss = 12.0;
  } else if (m == M_METAL){
    alb = 0.2 + 0.1*fbm(p.xy*5.0); spec = 0.4; gloss = 22.0;
    // drums' ribs
    alb *= 0.85 + 0.15*smoothstep(0.1, 0.0, abs(fract(p.y/0.3) - 0.5));
  } else if (m == M_ENAMEL){
    alb = 0.55; spec = 0.6; gloss = 30.0;
  } else if (m == M_CABLE){
    alb = 0.05;
  } else if (m == M_BULB){
    emit = 9.0; alb = 0.0;
  }
  // ---- the light
  vec3 V = -rd;
  float occ = ao(p, n);
  vec3 ld = uLight - p;
  float dl = length(ld);
  vec3 l = ld/dl;
  float cone = smoothstep(-0.32, 0.12, dot(-l, vec3(0.0, -1.0, 0.0)));          // the shade keeps it down
  float sh = m == M_BULB ? 1.0 : shadow(p + n*0.006, l, dl - 0.1);
  float E1 = uKLight * max(dot(n, l), 0.0) * sh * cone / (dl*dl + 0.4);
  vec3 ic = uCam - p;
  float di = length(ic);
  vec3 il = ic/di;
  // the IR ring round the lens: strong and flat near, falling fast, hottest in the middle of the picture
  float ang = max(dot(-il, uF), 0.0);
  float E2 = uKIr * max(dot(n, il), 0.0) * (0.3 + 0.7*ang*ang*ang) / (di*di + 2.0);
  float col = alb*(E1 + E2 + uKAmb*occ) * mix(0.45, 1.0, occ) + emit;
  if (spec > 0.0){
    vec3 h1 = normalize(l + V), h2 = normalize(il + V);
    col += spec*(pow(max(dot(n, h1), 0.0), gloss)*E1 + pow(max(dot(n, h2), 0.0), gloss)*E2)*0.6;
  }
  // the bulb flares in the lens
  { float s = dot(uLight - ro, rd); float dd = length(ro + rd*s - uLight);
    col += 0.1/(dd*dd*7.0 + 0.012) * smoothstep(0.0, 0.2, s) * (s < t + 0.2 ? 1.0 : 0.25); }
  col *= uExp;
  col = col/(1.0 + col*0.55);
  outC = vec4(vec3(pow(max(col, 0.0), 1.0/2.2)), 1.0);
}`;

const VERT = /* glsl */ `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }`;

/** render the still once (tile by tile, so one huge draw can't stall the GPU) and return it on a canvas */
export function renderBarn(s: BarnScene): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = s.w;
  cv.height = s.h;
  const gl = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }) as WebGL2RenderingContext;
  const sh = (type: number, src: string) => {
    const o = gl.createShader(type)!;
    gl.shaderSource(o, src);
    gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('barn shader: ' + gl.getShaderInfoLog(o));
    return o;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('barn program: ' + gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  gl.uniform2f(U('uRes'), s.w, s.h);
  gl.uniform3fv(U('uCam'), s.cam.pos);
  gl.uniform3fv(U('uF'), s.cam.fwd);
  gl.uniform3fv(U('uR'), s.cam.right);
  gl.uniform3fv(U('uU'), s.cam.up);
  gl.uniform1f(U('uFocal'), s.cam.f);
  gl.uniform3fv(U('uLight'), s.light);
  gl.uniform4fv(U('uRobots'), s.robots.flatMap((r) => [r.x, r.z, r.turn, r.bow]));
  gl.uniform1f(U('uKLight'), BARN.light);
  gl.uniform1f(U('uKIr'), BARN.ir);
  gl.uniform1f(U('uKAmb'), BARN.ambient);
  gl.uniform1f(U('uExp'), BARN.exposure);
  gl.bindVertexArray(gl.createVertexArray());
  gl.viewport(0, 0, s.w, s.h);
  gl.enable(gl.SCISSOR_TEST);
  const TW = Math.ceil(s.w / 8);
  const TH = Math.ceil(s.h / 6);
  for (let y = 0; y < s.h; y += TH) {
    for (let x = 0; x < s.w; x += TW) {
      gl.scissor(x, y, TW, TH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.finish();
    }
  }
  return cv;
}
