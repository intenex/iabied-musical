import * as THREE from 'three';
import { lin3 } from './glsl.ts';
import type { Part, VecStage } from './stage.ts';

/**
 * THE KITCHEN at 1 a.m. (KINETIC VECTOR look): every layer a flat vector
 * card in real 3D, so a camera move gives true parallax (the city through the
 * window slides against the window frame, the frame against the lamp).
 *
 *   sky + moon (z −40) · four skyline layers (z −28 … −5) · window glass
 *   · wall with window, shelf, clock (z −1.7) · floor · chairs (on the people)
 *   · lamp beam · table top (horizontal) · table front edge · props · lamp
 *
 * Painter's orders (higher draws later) are listed in ORDER so a scene can
 * slot people between the table top and its front edge.
 */

export const ORDER = {
  sky: 0,
  city: 1,
  glass: 6,
  wall: 7,
  shelf: 8,
  floor: 9,
  chair: 12,
  beam: 15,
  table: 18,
  farArm: 20,
  torso: 21,
  head: 22,
  tableEdge: 25,
  box: 30,
  laptop: 31,
  juneNear: 33,
  juneThumb: 34,
  mugs: 40,
  glassProp: 42,
  felixNear: 46,
  letter: 47,
  felixThumb: 48,
  lamp: 60,
  diagram: 70,
} as const;

export interface Layout {
  /** window centre height and half height on the back wall */
  winY: number;
  winH: number;
  seatX: number;
  tableHX: number;
  laptopX: number;
  boxX: number;
  mugJ: [number, number];
  mugF: [number, number];
  glass: [number, number];
}

export const WIDE_LAYOUT: Layout = { winY: 1.64, winH: 0.62, seatX: 0.98, tableHX: 0.74, laptopX: -0.6, boxX: -0.1, mugJ: [-0.36, 0.27], mugF: [0.3, -0.14], glass: [0.5, 0.17] };
export const TALL_LAYOUT: Layout = { winY: 1.98, winH: 0.96, seatX: 0.64, tableHX: 0.46, laptopX: -0.27, boxX: 0.02, mugJ: [-0.08, 0.27], mugF: [0.17, -0.15], glass: [0.27, 0.19] };

const C = {
  wall: lin3('#2E3160'),
  wallLo: lin3('#252852'),
  frame: lin3('#181B33'),
  sill: lin3('#3A3D6B'),
  oak: lin3('#C99467'),
  oakDark: lin3('#8E5F3F'),
  walnut: lin3('#6E4733'),
  floor: lin3('#2A2240'),
};

// ------------------------------------------------------------------ GLSL

const SKY = /* glsl */ `
uniform float uTime;
void paint(vec2 p, inout Paint P){
  float y = p.y;
  vec3 top = ${lin3('#060818')}, mid = ${lin3('#141A45')}, hor = ${lin3('#3B2F6E')}, glowc = ${lin3('#6A4A86')};
  vec3 c = mix(hor, mid, smoothstep(0.0, 9.0, y));
  c = mix(c, top, smoothstep(8.0, 26.0, y));
  c = mix(c, glowc, (1.0 - smoothstep(-1.0, 3.5, y)) * 0.6);
  c *= 1.0 + grainN() * 0.06;
  emi(P, c, 1.0);
  // stars: sparse, a few twinkle
  vec2 g = p * 1.1;
  vec2 cell = floor(g);
  float h = hash12(cell);
  if (h > 0.86) {
    vec2 sp = cell + 0.5 + (vec2(hash12(cell + 3.1), hash12(cell + 7.7)) - 0.5) * 0.5;
    float r = 0.025 + 0.03 * hash12(cell + 9.2);
    float tw = 0.6 + 0.4 * sin(uTime * (1.0 + 3.0 * h) + h * 40.0);
    float bl = gBlur * 1.1;
    float w = 0.5 * gPx * 1.1 + min(bl, 0.2);
    float k = r / (r + bl);
    glow(P, vec3(0.85, 0.88, 1.0) * tw * smoothstep(3.0, 8.0, y), smoothstep(w, -w, length(g - sp) - r) * 0.9 * k * k);
  }
  // the moon, with a soft halo
  vec2 mc = vec2(-5.2, 7.6);
  float dm = length(p - mc);
  glow(P, ${lin3('#8E86C8')}, exp(-dm * 0.55) * 0.3);
  glow(P, ${lin3('#C9C2EE')}, exp(-dm * 1.8) * 0.35);
  float moon = fill(dm - 0.78);
  vec3 mcol = ${lin3('#F4EBD6')};
  // craters and a soft terminator
  float cr = fill(length(p - mc - vec2(0.24, 0.19)) - 0.16) * 0.5 + fill(length(p - mc - vec2(-0.26, -0.15)) - 0.22) * 0.4 + fill(length(p - mc - vec2(0.11, -0.37)) - 0.1) * 0.5;
  mcol = mix(mcol, ${lin3('#D9CFC0')}, cr * 0.6);
  mcol = mix(mcol, ${lin3('#BDB4B4')}, smoothstep(0.15, 0.8, dot(p - mc, vec2(-0.8, -0.6))) * 0.55);
  emi(P, mcol, moon);
}
`;

const CITY = /* glsl */ `
uniform float uTime, uCell, uSeedL, uLit, uFar;
uniform vec2 uH;
uniform vec3 uBody, uHaze;
vec3 winCol(vec2 wc, float bi, float nW, float h, vec2 ws){
  float inside = step(1.0, wc.x) * step(wc.x, nW) * step((wc.y + 0.5) * ws.y, h - ws.y * 1.2);
  float r = hash12(wc + bi * 17.3 + uSeedL * 3.7);
  float lit = step(1.0 - uLit, r) * inside;
  vec3 c = r > 0.97 ? ${lin3('#7F9BFF')} : (fract(r * 37.0) > 0.35 ? ${lin3('#FFD18A')} : ${lin3('#FFE6B8')});
  return c * (0.55 + 0.45 * fract(r * 91.0)) * lit;
}
float bH(float i){ return mix(uH.x, uH.y, pow(hash11(i * 1.31 + uSeedL * 7.1), 1.4)); }
float bW(float i){ return 0.62 + 0.34 * hash11(i * 2.17 + uSeedL); }
float sdB(vec2 p, float i){
  float x0 = i * uCell;
  float w = bW(i) * uCell;
  float h = bH(i);
  float d = sdBox(p - vec2(x0 + w * 0.5, (h - 40.0) * 0.5), vec2(w * 0.5, (h + 40.0) * 0.5), 0.0);
  // stepped crown on some
  float st = step(0.6, hash11(i * 5.3 + uSeedL));
  float dc = sdBox(p - vec2(x0 + w * 0.5, h + 0.06 * uCell * 4.0), vec2(w * 0.28, 0.06 * uCell * 4.0), 0.0);
  return mix(d, min(d, dc), st);
}
void paint(vec2 p, inout Paint P){
  float i = floor(p.x / uCell);
  float d = 1e9; float bi = i;
  for (int k = -1; k <= 1; k++) { float dd = sdB(p, i + float(k)); if (dd < d) { d = dd; bi = i + float(k); } }
  float a = fill(d);
  if (a < 0.002) return;
  float h = bH(bi);
  vec3 body = mix(uBody, uHaze, (1.0 - smoothstep(-3.0, h, p.y)) * 0.55);
  // a soft vertical shade on one side of each tower
  float x0 = bi * uCell; float w = bW(bi) * uCell;
  float side = smoothstep(0.55, 1.0, (p.x - x0) / w);
  body *= 1.0 - side * 0.18;
  emi(P, body, a);
  // windows
  vec2 ws = vec2(uCell * 0.105, uCell * 0.09);
  vec2 wq = (p - vec2(x0, 0.0)) / ws;
  vec2 wc = floor(wq);
  vec2 wf = fract(wq) - 0.5;
  float nW = floor(w / ws.x) - 2.0;
  float kb = smoothstep(0.3, 0.75, gBlur / ws.x);
  if (kb < 0.999) {
    vec3 wcol = winCol(wc, bi, nW, h, ws);
    float dw = sdBox(wf * ws, ws * vec2(0.28, 0.24), ws.x * 0.06);
    emi(P, mix(wcol, uHaze * 1.4, uFar * 0.5), fill(dw) * step(0.001, dot(wcol, vec3(1.0))) * a * (1.0 - kb));
  }
  if (kb > 0.001) {
    // defocused: every lit window spreads into a soft disc (energy kept), summed over the neighbourhood
    float rc = clamp(gBlur / ws.x, 0.6, 3.2);
    vec2 c0 = floor(wq);
    vec3 acc = vec3(0.0);
    for (int j = -3; j <= 3; j++) {
      for (int i = -3; i <= 3; i++) {
        vec2 cc = c0 + vec2(float(i), float(j));
        vec2 dv = (wq - cc - 0.5) * vec2(1.0, ws.y / ws.x);
        float dd = length(dv);
        if (dd > rc + 0.6) continue;
        vec3 wc2 = winCol(cc, bi, nW, h, ws);
        acc += wc2 * smoothstep(rc + 0.35, rc - 0.35, dd);
      }
    }
    acc *= 0.27 / (3.14159 * rc * rc) * 1.6;
    glow(P, mix(acc, uHaze * 1.4 * dot(acc, vec3(0.33)), uFar * 0.5), a * kb);
  }
  // antenna with a red light on the tallest
  if (hash11(bi * 9.1 + uSeedL) > 0.8) {
    vec2 ap = vec2(x0 + w * 0.5, h);
    float da = sdBox(p - ap - vec2(0.0, uCell * 0.25), vec2(uCell * 0.008, uCell * 0.25), 0.0);
    emi(P, uBody, fill(da));
    float blink = smoothstep(0.6, 0.9, sin(uTime * 2.4 + bi) * 0.5 + 0.5);
    float dl = length(p - ap - vec2(0.0, uCell * 0.5)) - uCell * 0.025;
    emi(P, ${lin3('#FF5A4A')}, fill(dl) * (0.35 + 0.65 * blink));
    glow(P, ${lin3('#FF5A4A')}, exp(-length(p - ap - vec2(0.0, uCell * 0.5)) / (uCell * 0.08)) * 0.4 * blink);
  }
}
`;

const GLASS = /* glsl */ `
uniform vec2 uWin;
void paint(vec2 p, inout Paint P){
  float inWin = fill(sdBox(p, uWin, 0.0));
  // glass darkens the city a touch and catches the lamp
  mul(P, vec3(0.8, 0.82, 0.9), inWin);
  P.alb.a = max(P.alb.a, inWin * 0.18);
  vec2 lp = p - vec2(0.0, 0.62);
  glow(P, ${lin3('#FFB870')}, exp(-dot(lp, lp) * 22.0) * 0.16 * inWin);
  glow(P, ${lin3('#FFE2B0')}, exp(-dot(lp, lp) * 200.0) * 0.35 * inWin);
  // two diagonal sheens
  float s1 = abs(dot(p - vec2(-0.45, 0.1), normalize(vec2(1.0, -0.8)))) - 0.05;
  float s2 = abs(dot(p - vec2(-0.25, 0.1), normalize(vec2(1.0, -0.8)))) - 0.015;
  glow(P, vec3(0.5, 0.55, 0.8), (fillW(s1, 0.01) * 0.045 + fillW(s2, 0.005) * 0.05) * inWin * smoothstep(-0.6, 0.6, p.y));
}
`;

const WALL = /* glsl */ `
uniform vec2 uWin;
uniform float uTime;
float sdFrame(vec2 p){
  float outer = sdBox(p, uWin + 0.05, 0.004);
  float inner = sdBox(p, uWin, 0.0);
  float fr = max(outer, -inner);
  // mullions: three panes
  fr = min(fr, sdBox(p - vec2(uWin.x / 3.0, 0.0), vec2(0.018, uWin.y), 0.0));
  fr = min(fr, sdBox(p - vec2(-uWin.x / 3.0, 0.0), vec2(0.018, uWin.y), 0.0));
  fr = min(fr, sdBox(p - vec2(0.0, -uWin.y * 0.32), vec2(uWin.x, 0.014), 0.0));
  return fr;
}
float sil(vec2 p){ return min(sdFrame(p), sdBox(p - vec2(0.0, -uWin.y - 0.07), vec2(uWin.x + 0.12, 0.022), 0.006)); }
void paint(vec2 p, inout Paint P){
  float hole = fill(sdBox(p, uWin, 0.0));
  vec3 wc = mix(${C.wallLo}, ${C.wall}, smoothstep(-1.4, 0.6, p.y));
  alb(P, wc, 1.0 - hole);
  float fr = sdFrame(p);
  alb(P, ${C.frame}, fill(fr));
  // the inner lip of the frame catches the lamp: a thin lighter edge
  float lip = fill(abs(sdBox(p, uWin, 0.0) + 0.0) - 0.006) * (1.0 - hole * 0.0);
  alb(P, ${lin3('#262A4A')}, lip * fill(fr));
  // sill
  float ds = sdBox(p - vec2(0.0, -uWin.y - 0.07), vec2(uWin.x + 0.12, 0.022), 0.006);
  alb(P, ${C.sill}, fill(ds));
  alb(P, ${lin3('#4A4E82')}, fill(ds) * fill(-(p.y - (-uWin.y - 0.054))) * 0.0 + fill(ds) * smoothstep(-uWin.y - 0.062, -uWin.y - 0.05, p.y) * 0.7);
  // a soft shadow under the sill
  mul(P, vec3(0.7, 0.72, 0.85), fillW(sdBox(p - vec2(0.0, -uWin.y - 0.11), vec2(uWin.x + 0.1, 0.03), 0.02), 0.03) * (1.0 - hole) * 0.8);
}
`;

const SHELF = /* glsl */ `
uniform float uTime;
float sdLeaf(vec2 p, vec2 a, vec2 b, float w){
  vec2 ba = b - a; float L = length(ba); vec2 d = ba / L;
  vec2 q = vec2(dot(p - a, d), dot(p - a, vec2(-d.y, d.x)));
  float u = clamp(q.x / L, 0.0, 1.0);
  float hw = w * sin(u * 3.14159) * (1.0 - 0.3 * u);
  return max(abs(q.y) - hw, max(-q.x, q.x - L));
}
float plant(vec2 p){
  // a trailing pothos over the shelf edge
  float d = 1e9;
  float sw = sin(uTime * 0.8) * 0.004;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float y = -0.02 - fi * 0.055;
    float x = 0.02 + sin(fi * 1.7) * 0.03 + sw * fi;
    vec2 a = vec2(x, y);
    vec2 b = a + vec2((mod(fi, 2.0) * 2.0 - 1.0) * 0.045, -0.02);
    d = min(d, sdLeaf(p, a, b, 0.018));
  }
  // vine
  d = min(d, sdStroke(p, vec2(0.01, 0.04), vec2(0.06, -0.12), vec2(0.03, -0.36), 0.002, 0.0015));
  // leaves up top
  d = min(d, sdLeaf(p, vec2(0.0, 0.05), vec2(-0.07, 0.11), 0.025));
  d = min(d, sdLeaf(p, vec2(0.0, 0.05), vec2(0.03, 0.14), 0.025));
  d = min(d, sdLeaf(p, vec2(0.0, 0.05), vec2(0.08, 0.09), 0.022));
  return d;
}
float sil(vec2 p){
  float sh = sdBox(p - vec2(0.0, 0.0), vec2(0.30, 0.014), 0.004);
  float pot = sdTrap(p - vec2(0.0, 0.05), 0.035, 0.045, 0.036) - 0.004;
  float j1 = sdBox(p - vec2(0.17, 0.07), vec2(0.032, 0.055), 0.012);
  float j2 = sdBox(p - vec2(0.24, 0.05), vec2(0.026, 0.036), 0.01);
  float bk = sdBox(p - vec2(-0.2, 0.075), vec2(0.07, 0.06), 0.004);
  return min(min(min(sh, pot), min(j1, j2)), min(plant(p - vec2(0.0, 0.03)), bk));
}
void paint(vec2 p, inout Paint P){
  // shadow on the wall
  mul(P, vec3(0.6, 0.62, 0.8), fillW(sdBox(p - vec2(0.02, -0.03), vec2(0.30, 0.02), 0.01), 0.02) * 0.7);
  // books
  alb(P, ${lin3('#C9574A')}, fill(sdBox(p - vec2(-0.235, 0.07), vec2(0.016, 0.056), 0.002)));
  alb(P, ${lin3('#E8C26A')}, fill(sdBox(p - vec2(-0.20, 0.064), vec2(0.014, 0.05), 0.002)));
  alb(P, ${lin3('#5E8FA8')}, fill(sdBox(rot2(-0.18) * (p - vec2(-0.155, 0.06)), vec2(0.014, 0.05), 0.002)));
  // jars
  alb(P, ${lin3('#B8C7D6')}, fill(sdBox(p - vec2(0.17, 0.07), vec2(0.032, 0.055), 0.012)) * 0.9);
  alb(P, ${lin3('#8A5A3C')}, fill(sdBox(p - vec2(0.17, 0.055), vec2(0.028, 0.035), 0.01)));
  alb(P, ${lin3('#3B3F5E')}, fill(sdBox(p - vec2(0.17, 0.128), vec2(0.03, 0.008), 0.003)));
  alb(P, ${lin3('#E7DCC8')}, fill(sdBox(p - vec2(0.24, 0.05), vec2(0.026, 0.036), 0.01)));
  // pot and plant
  alb(P, ${lin3('#D98B62')}, fill(sdTrap(p - vec2(0.0, 0.05), 0.035, 0.045, 0.036) - 0.004));
  float pl = plant(p - vec2(0.0, 0.03));
  alb(P, ${lin3('#4F9A6B')}, fill(pl));
  mul(P, vec3(0.75, 0.85, 0.8), fill(pl) * smoothstep(0.0, -0.2, p.y) * 0.5);
  // shelf board
  alb(P, ${C.oak}, fill(sdBox(p, vec2(0.30, 0.014), 0.004)));
  alb(P, ${C.oakDark}, fill(sdBox(p - vec2(0.0, -0.008), vec2(0.30, 0.006), 0.003)));
}
`;

const CLOCK = /* glsl */ `
uniform float uTime, uHour;
float sil(vec2 p){ return length(p) - 0.13; }
void paint(vec2 p, inout Paint P){
  mul(P, vec3(0.6, 0.62, 0.8), fillW(length(p - vec2(0.012, -0.016)) - 0.13, 0.02) * 0.7);
  alb(P, ${lin3('#1E2140')}, fill(length(p) - 0.13));
  alb(P, ${lin3('#F2ECE0')}, fill(length(p) - 0.115));
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 0.5236;
    vec2 q = rot2(a) * p;
    float big = step(2.5, mod(float(i), 3.0)) + step(float(i), 0.5);
    alb(P, ${lin3('#2A2D4A')}, fill(sdBox(q - vec2(0.0, 0.098), vec2(0.0025 + 0.002 * big, 0.008 + 0.004 * big), 0.001)));
  }
  float hr = uHour;
  float ah = -hr / 12.0 * 6.28318;
  float am = -fract(hr) * 6.28318;
  float as_ = -uTime * 6.28318 / 60.0;
  alb(P, ${lin3('#22253F')}, fill(sdCapsule(p, vec2(0.0), rot2(ah) * vec2(0.0, 0.055), 0.0055)));
  alb(P, ${lin3('#22253F')}, fill(sdCapsule(p, vec2(0.0), rot2(am) * vec2(0.0, 0.085), 0.0038)));
  alb(P, ${lin3('#E2533F')}, fill(sdCapsule(p, rot2(as_) * vec2(0.0, -0.02), rot2(as_) * vec2(0.0, 0.092), 0.0014)));
  alb(P, ${lin3('#E2533F')}, fill(length(p) - 0.007));
}
`;

const FLOOR = /* glsl */ `
float sil(vec2 p){ return -1.0; }
void paint(vec2 p, inout Paint P){
  float plank = abs(fract(p.x * 5.0) - 0.5);
  vec3 c = mix(${C.floor}, ${lin3('#332A4C')}, hash11(floor(p.x * 5.0)) * 0.6);
  alb(P, c, 1.0);
  mul(P, vec3(0.7), fill(abs(plank - 0.5) - 0.006));
  // the table's shadow pooled under it
  mul(P, vec3(0.35, 0.35, 0.5), fillW(sdBox(p - vec2(0.0, 0.0), vec2(0.8, 0.42), 0.2), 0.25) * 0.75);
}
`;

const TABLE = /* glsl */ `
uniform float uHX;
uniform vec4 uCast[8];
float sil(vec2 p){ return sdBox(p, vec2(uHX, 0.40), 0.035); }
void paint(vec2 p, inout Paint P){
  float d = sil(p);
  float a = fill(d);
  // oak with a soft long grain
  float gr = vnoise(vec2(p.x * 3.0, p.y * 60.0)) * 0.6 + vnoise(vec2(p.x * 9.0, p.y * 140.0)) * 0.4;
  vec3 c = mix(${C.oak}, ${C.oakDark}, smoothstep(0.35, 0.85, gr) * 0.35);
  alb(P, c, a);
  // contact and cast shadows of whatever stands on the table (soft, elongated away from the lamp)
  for (int i = 0; i < 8; i++) {
    vec4 cs = uCast[i];
    if (cs.z <= 0.0) continue;
    vec2 q = p - cs.xy;
    vec2 away = normalize(cs.xy + vec2(1e-4)) ;
    float along = dot(q, away);
    vec2 qq = vec2(along * 0.75 - cs.z * 0.25, dot(q, vec2(-away.y, away.x)));
    float ds = length(qq / vec2(1.0, 0.85)) - cs.z;
    mul(P, vec3(0.42, 0.36, 0.48), fillW(ds, cs.z * 0.9) * cs.w * a);
    mul(P, vec3(0.35, 0.3, 0.42), fillW(length(q) - cs.z * 0.8, cs.z * 0.25) * cs.w * a * 0.8);
  }
  // a darker band along the back edge
  mul(P, vec3(0.8, 0.78, 0.86), smoothstep(0.25, 0.4, p.y) * a);
}
`;

const TABLE_EDGE = /* glsl */ `
uniform float uHX;
float sil(vec2 p){
  float slab = sdBox(p - vec2(0.0, -0.018), vec2(uHX, 0.018), 0.004);
  float apron = sdBox(p - vec2(0.0, -0.06), vec2(uHX - 0.06, 0.03), 0.0);
  float legs = min(sdBox(p - vec2(uHX - 0.07, -0.42), vec2(0.024, 0.4), 0.006), sdBox(p - vec2(-uHX + 0.07, -0.42), vec2(0.024, 0.4), 0.006));
  return min(min(slab, apron), legs);
}
void paint(vec2 p, inout Paint P){
  // the dark under the table (darkens laps and knees behind it)
  float under = fill(sdBox(p - vec2(0.0, -0.4), vec2(uHX - 0.05, 0.36), 0.03));
  P.alb = vec4(0.0, 0.0, 0.0, 1.0) * under * 0.55 * smoothstep(-0.75, -0.04, p.y);
  float legs = min(sdBox(p - vec2(uHX - 0.07, -0.42), vec2(0.024, 0.4), 0.006), sdBox(p - vec2(-uHX + 0.07, -0.42), vec2(0.024, 0.4), 0.006));
  alb(P, ${C.oakDark}, fill(legs));
  mul(P, vec3(0.6), fill(legs) * smoothstep(-0.1, -0.6, p.y));
  float apron = sdBox(p - vec2(0.0, -0.06), vec2(uHX - 0.06, 0.03), 0.0);
  alb(P, ${lin3('#7D5235')}, fill(apron));
  float slab = sdBox(p - vec2(0.0, -0.018), vec2(uHX, 0.018), 0.004);
  alb(P, ${lin3('#A9744E')}, fill(slab));
  // a crisp highlight where the top meets the edge
  alb(P, ${lin3('#E8B98A')}, fill(slab) * fill(-(p.y + 0.0045)) * 0.9);
}
`;

const BEAM = /* glsl */ `
uniform float uTop, uBot;
void paint(vec2 p, inout Paint P){
  float y = p.y;
  float u = clamp((uTop - y) / (uTop - uBot), 0.0, 1.0);
  float hw = mix(0.15, 0.62, u);
  float d = abs(p.x) - hw;
  float a = fillW(d, 0.06 + 0.12 * u) * smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.85, 1.0, u));
  float g = 1.0 + grainN() * 0.5;
  glow(P, ${lin3('#FFB067')}, a * (0.075 - 0.04 * u) * g);
}
`;

const LAMP = /* glsl */ `
uniform float uTime;
float sdShade(vec2 p){
  // a dome: half an ellipse with a lip
  float d = max(sdEllipse(p, vec2(0.17, 0.15)), -p.y);
  d = min(d, sdBox(p - vec2(0.0, 0.004), vec2(0.172, 0.006), 0.003));
  d = min(d, sdBox(p - vec2(0.0, 0.16), vec2(0.022, 0.018), 0.006));
  return d;
}
float sil(vec2 p){ return min(sdShade(p), sdBox(p - vec2(0.0, 1.0), vec2(0.004, 0.84), 0.0)); }
void paint(vec2 p, inout Paint P){
  // halo around the opening
  vec2 hp = p - vec2(0.0, -0.02);
  float hd = length(hp * vec2(0.8, 1.6));
  glow(P, ${lin3('#FFB067')}, exp(-hd * 8.0) * 0.42 * (1.0 + grainN() * 0.3) * smoothstep(0.42, 0.2, hd));
  glow(P, ${lin3('#FFC98A')}, exp(-length(hp * vec2(0.8, 1.6)) * 22.0) * 0.6);
  // cord
  alb(P, ${lin3('#15172A')}, fill(sdBox(p - vec2(0.0, 1.0), vec2(0.0035, 0.84), 0.0)));
  // the shade itself
  float ds = sdShade(p);
  alb(P, ${lin3('#24443F')}, fill(ds));
  // a warm highlight on the lip
  alb(P, ${lin3('#C9A36B')}, fill(sdBox(p - vec2(0.0, 0.004), vec2(0.172, 0.006), 0.003)));
  // the lit inside of the shade, seen from slightly below
  float inner = sdEllipse(p - vec2(0.0, 0.0), vec2(0.162, 0.016));
  emi(P, ${lin3('#FFD49A')}, fill(inner) * fill(p.y));
  // bulb
  float db = length((p - vec2(0.0, -0.010)) * vec2(1.0, 1.25)) - 0.036;
  emi(P, ${lin3('#FFF4DE')}, fill(db) * fill(p.y + 0.004));
  // specular sheen on the dome
  float sh = sdStroke(p, vec2(-0.12, 0.06), vec2(-0.09, 0.12), vec2(-0.03, 0.145), 0.008, 0.002);
  alb(P, ${lin3('#4F7A70')}, fill(sh) * fill(ds) * 0.9);
}
`;

const CHAIR = /* glsl */ `
float sdChair(vec2 p){
  // bentwood: back posts and rail behind the sitter, seat, legs (canonical facing +x)
  float post = sdTaper(p, vec2(-0.17, -0.03), vec2(-0.235, 0.40), 0.016, 0.013);
  float rail = sdStroke(p, vec2(-0.245, 0.43), vec2(-0.23, 0.47), vec2(-0.13, 0.44), 0.024, 0.02);
  float seat = sdBox(p - vec2(0.02, -0.035), vec2(0.21, 0.02), 0.012);
  float l1 = sdTaper(p, vec2(-0.16, -0.05), vec2(-0.21, -0.46), 0.016, 0.012);
  float l2 = sdTaper(p, vec2(0.19, -0.05), vec2(0.23, -0.46), 0.016, 0.012);
  return min(min(min(post, rail), seat), min(l1, l2));
}
float sil(vec2 p){ return sdChair(p); }
void paint(vec2 p, inout Paint P){
  alb(P, ${C.walnut}, fill(sdChair(p)));
}
`;


const COUNTER = /* glsl */ `
uniform float uTime;
/* the lower run: origin at its right end, extending to −x; y from the floor */
float sdRun(vec2 p){ return sdBox(p - vec2(-1.0, 0.46), vec2(1.0, 0.46), 0.004); }
float sdKettle(vec2 p){
  vec2 q = p - vec2(-0.42, 0.92);
  float body = sdBox(q - vec2(0.0, 0.085), vec2(0.075, 0.085), 0.05);
  float lid = sdBox(q - vec2(0.0, 0.178), vec2(0.03, 0.012), 0.008);
  float handle = abs(sdBox(q - vec2(0.0, 0.19), vec2(0.05, 0.04), 0.035)) - 0.007;
  handle = max(handle, -(q.y - 0.17));
  float spout = sdTaper(q, vec2(0.06, 0.07), vec2(0.12, 0.13), 0.018, 0.008);
  return min(min(body, lid), min(handle, spout));
}
float sdBowl(vec2 p){ vec2 q = p - vec2(-0.95, 0.92); return max(sdEllipse(q - vec2(0.0, 0.05), vec2(0.13, 0.07)), q.y - 0.05); }
float sdFruit(vec2 p){
  vec2 q = p - vec2(-0.95, 0.92);
  return min(min(sdCircle(q - vec2(-0.05, 0.075), 0.042), sdCircle(q - vec2(0.035, 0.08), 0.045)), sdCircle(q - vec2(-0.005, 0.115), 0.04));
}
float sdCrock(vec2 p){
  vec2 q = p - vec2(-1.45, 0.92);
  float c = sdBox(q - vec2(0.0, 0.07), vec2(0.05, 0.07), 0.015);
  float sp1 = sdTaper(q, vec2(-0.015, 0.1), vec2(-0.05, 0.27), 0.006, 0.016);
  float sp2 = sdTaper(q, vec2(0.01, 0.1), vec2(0.03, 0.30), 0.005, 0.012);
  float sp3 = sdTaper(q, vec2(0.0, 0.1), vec2(-0.005, 0.25), 0.004, 0.004);
  return min(c, min(min(sp1, sp2), sp3));
}
float sil(vec2 p){ return min(min(sdRun(p), sdKettle(p)), min(min(sdBowl(p), sdFruit(p)), sdCrock(p))); }
void paint(vec2 p, inout Paint P){
  // lower cabinets: flat doors with hairline gaps and slim brass pulls
  float dr = sdRun(p);
  alb(P, ${lin3('#2C365C')}, fill(dr));
  float gx = abs(fract((p.x + 2.0) / 0.5) - 0.5) * 0.5;
  mul(P, vec3(0.55, 0.55, 0.7), fill(gx - 0.0018) * fill(dr) * fill(p.y - 0.86));
  mul(P, vec3(0.55, 0.55, 0.7), fill(abs(p.y - 0.62) - 0.0018) * fill(dr));
  vec2 hq = vec2(fract((p.x + 2.0) / 0.5) - 0.82, p.y - 0.74);
  alb(P, ${lin3('#C9A36B')}, fill(sdBox(hq * vec2(0.5, 1.0), vec2(0.03, 0.005), 0.004)) * fill(dr));
  // toe kick in shadow
  mul(P, vec3(0.35, 0.35, 0.5), fill(p.y - 0.08) * fill(dr));
  // countertop slab
  float dt = sdBox(p - vec2(-1.0, 0.9), vec2(1.02, 0.022), 0.004);
  alb(P, ${lin3('#D9D0C2')}, fill(dt));
  alb(P, ${lin3('#F3ECE0')}, fill(dt) * fill(-(p.y - 0.911)) * fill(p.y - 0.917) * 0.0 + fill(dt) * smoothstep(0.905, 0.915, p.y) * 0.8);
  // crock with wooden spoons
  float dc = sdCrock(p);
  alb(P, ${lin3('#8E5F3F')}, fill(dc) * fill(p.y - 1.06) * 0.0 + fill(dc) * step(1.06, p.y));
  alb(P, ${lin3('#E7E2D6')}, fill(sdBox(p - vec2(-1.45, 0.99), vec2(0.05, 0.07), 0.015)));
  // fruit bowl
  alb(P, ${lin3('#F08A3C')}, fill(sdFruit(p)));
  mul(P, vec3(0.8, 0.7, 0.6), fill(sdFruit(p)) * smoothstep(0.98, 1.0, p.y) * 0.0);
  alb(P, ${lin3('#E7E2D6')}, fill(sdBowl(p)));
  // kettle
  float dk = sdKettle(p);
  alb(P, ${lin3('#E06A4E')}, fill(dk));
  alb(P, ${lin3('#2A2D45')}, fill(sdBox(p - vec2(-0.42, 1.098), vec2(0.03, 0.012), 0.008)));
}
`;

const UPPERS = /* glsl */ `
uniform float uTime;
float sdUpper(vec2 p){ return sdBox(p - vec2(-1.0, 1.92), vec2(1.0, 0.36), 0.004); }
float sil(vec2 p){ return sdUpper(p); }
void paint(vec2 p, inout Paint P){
  // backsplash: small white tiles, washed warm by the strip light under the cabinets
  float bs = fill(sdBox(p - vec2(-1.0, 1.24), vec2(1.0, 0.33), 0.0));
  vec2 tq = vec2(p.x / 0.15, (p.y - 0.91) / 0.075);
  tq.x += 0.5 * mod(floor(tq.y), 2.0);
  vec2 tf = abs(fract(tq) - 0.5);
  alb(P, ${lin3('#6E6C88')}, bs);
  mul(P, vec3(0.7, 0.7, 0.8), bs * fill(min(0.5 - tf.x, 0.5 - tf.y) * 0.075 - 0.0016));
  float wash = smoothstep(1.0, 1.56, p.y);
  glow(P, ${lin3('#FFB870')}, bs * pow(wash, 3.0) * 0.32 * (1.0 + grainN() * 0.4));
  // upper cabinets
  float du = sdUpper(p);
  alb(P, ${lin3('#2C365C')}, fill(du));
  float gx = abs(fract((p.x + 2.0) / 0.5) - 0.5) * 0.5;
  mul(P, vec3(0.55, 0.55, 0.7), fill(gx - 0.0018) * fill(du));
  vec2 hq = vec2(fract((p.x + 2.0) / 0.5) - 0.82, p.y - 1.62);
  alb(P, ${lin3('#C9A36B')}, fill(sdBox(hq * vec2(0.5, 1.0), vec2(0.004, 0.035), 0.003)) * fill(du));
  // the strip light under the cabinets
  float ds = sdBox(p - vec2(-1.0, 1.565), vec2(0.98, 0.006), 0.003);
  emi(P, ${lin3('#FFE2B8')}, fill(ds));
}
`;

const PRINT = /* glsl */ `
float sil(vec2 p){ return sdBox(p, vec2(0.19, 0.25), 0.003); }
void paint(vec2 p, inout Paint P){
  mul(P, vec3(0.6, 0.62, 0.8), fillW(sdBox(p - vec2(0.012, -0.016), vec2(0.19, 0.25), 0.003), 0.02) * 0.8);
  alb(P, ${lin3('#1A1C30')}, fill(sdBox(p, vec2(0.19, 0.25), 0.003)));
  alb(P, ${lin3('#EDE6D8')}, fill(sdBox(p, vec2(0.175, 0.235), 0.0)));
  // an abstract print: a sun, a hill, a wave (the house palette)
  vec2 q = p;
  float art = sdBox(q, vec2(0.13, 0.19), 0.0);
  alb(P, ${lin3('#E8B24A')}, fill(max(sdCircle(q - vec2(0.03, 0.06), 0.065), art)));
  alb(P, ${lin3('#C9573A')}, fill(max(sdCircle(q - vec2(-0.09, -0.21), 0.2), art)));
  alb(P, ${lin3('#2F7F86')}, fill(max(max(q.y + 0.12 + 0.025 * sin(q.x * 40.0), -1.0), art)));
  mul(P, vec3(0.9), fill(abs(art) - 0.0012));
}
`;

const PLANT = /* glsl */ `
uniform float uTime;
float sdMonLeaf(vec2 p, vec2 a, float ang, float L){
  vec2 q = rot2(-ang) * (p - a);
  float d = sdEllipse(q - vec2(L * 0.5, 0.0), vec2(L * 0.5, L * 0.36));
  // the monstera's slits
  float sl = abs(fract(q.x / (L * 0.2) + 0.5) - 0.5) * L * 0.2 - L * 0.012;
  d = max(d, -max(sl, abs(q.y) - L * 0.36 + L * 0.06 + 0.0 * q.x) * step(L * 0.15, abs(q.y)) );
  return d;
}
float leaves(vec2 p){
  float sw = sin(uTime * 0.7) * 0.015;
  float d = sdMonLeaf(p, vec2(0.0, 0.55), 2.2 + sw, 0.42);
  d = min(d, sdMonLeaf(p, vec2(0.02, 0.6), 1.2 - sw, 0.46));
  d = min(d, sdMonLeaf(p, vec2(0.0, 0.5), 0.55 + sw, 0.40));
  d = min(d, sdMonLeaf(p, vec2(0.0, 0.45), 2.75, 0.36));
  return d;
}
float stems(vec2 p){
  float d = sdStroke(p, vec2(0.0, 0.3), vec2(-0.05, 0.5), vec2(-0.12, 0.62), 0.006, 0.004);
  d = min(d, sdStroke(p, vec2(0.0, 0.3), vec2(0.02, 0.5), vec2(0.12, 0.68), 0.006, 0.004));
  d = min(d, sdStroke(p, vec2(0.0, 0.3), vec2(0.05, 0.45), vec2(0.2, 0.58), 0.006, 0.004));
  return d;
}
float sdPot(vec2 p){ return sdTrap(p - vec2(0.0, 0.16), 0.12, 0.15, 0.16) - 0.01; }
float sil(vec2 p){ return min(min(leaves(p), stems(p)), sdPot(p)); }
void paint(vec2 p, inout Paint P){
  alb(P, ${lin3('#3E7F58')}, fill(stems(p)));
  float dl = leaves(p);
  alb(P, ${lin3('#3E8A5C')}, fill(dl));
  alb(P, ${lin3('#2F6E49')}, fill(dl) * smoothstep(0.55, 0.9, p.y) * 0.0);
  alb(P, ${lin3('#E5DED0')}, fill(sdPot(p)));
  mul(P, vec3(0.8), fill(sdPot(p)) * smoothstep(0.2, 0.0, p.y));
}
`;

// props on the table ---------------------------------------------------

const LAPTOP = /* glsl */ `
uniform float uTime, uGlow;
/* canonical: the screen faces -x (toward June); base along x, lid hinged at x=0 */
float sdBase(vec2 p){ return sdBox(p - vec2(-0.15, 0.008), vec2(0.15, 0.008), 0.004); }
float sdLid(vec2 p){
  vec2 q = rot2(0.2) * (p - vec2(0.0, 0.012));
  return sdBox(q - vec2(-0.006, 0.112), vec2(0.0075, 0.112), 0.004);
}
float sdBack(vec2 p){
  // the back of the lid seen in 3/4: a slanted panel
  vec2 a = vec2(0.004, 0.016), b = a + vec2(0.045, 0.214), c = b + vec2(0.035, -0.006), d = a + vec2(0.035, -0.004);
  return min(sdTri(p, a, b, c), sdTri(p, a, c, d));
}
float sil(vec2 p){ return min(min(sdBase(p), sdLid(p)), sdBack(p)); }
void paint(vec2 p, inout Paint P){
  // the screen's light falling toward June (an additive wedge)
  vec2 sp = p - vec2(-0.02, 0.12);
  float wedge = smoothstep(0.0, -0.12, sp.x) * (1.0 - smoothstep(-0.32, -0.55, sp.x)) * exp(-abs(sp.y + sp.x * 0.2) * 9.0) * smoothstep(-0.02, 0.06, p.y);
  glow(P, ${lin3('#3D7BFF')}, wedge * 0.12 * uGlow * (1.0 + grainN() * 0.5));
  float db = sdBase(p);
  alb(P, ${lin3('#4A5068')}, fill(db));
  alb(P, ${lin3('#8890AE')}, fill(db) * fill(-(p.y - 0.0125)) * fill(p.y - 0.017) );
  // keyboard glow on the base top
  float dk = sdBox(p - vec2(-0.15, 0.0165), vec2(0.12, 0.0018), 0.001);
  emi(P, ${lin3('#6E94FF')} * 0.7, fill(dk) * uGlow);
  float dback = sdBack(p);
  alb(P, ${lin3('#666E8E')}, fill(dback));
  mul(P, vec3(0.8), fill(dback) * smoothstep(0.02, 0.04, p.x - 0.03 - (p.y - 0.016) * 0.21));
  // stickers on the lid's back
  vec2 st1 = p - vec2(0.045, 0.15);
  alb(P, ${lin3('#3FA7A0')}, fill(length(st1 * vec2(2.0, 1.0)) - 0.014) * fill(dback));
  alb(P, ${lin3('#F2EAD8')}, fill(sdBox(rot2(0.2) * (st1 - vec2(0.002, 0.0)), vec2(0.0035, 0.008), 0.002)) * fill(dback) * 0.9);
  vec2 st2 = p - vec2(0.03, 0.08);
  alb(P, ${lin3('#E8C26A')}, fill(sdBox(rot2(-0.1) * st2 * vec2(2.0, 1.0), vec2(0.014, 0.007), 0.003)) * fill(dback));
  float dl = sdLid(p);
  alb(P, ${lin3('#3A4058')}, fill(dl));
  // the screen side of the lid glows
  vec2 q = rot2(0.2) * (p - vec2(0.0, 0.012));
  emi(P, ${lin3('#8FB3FF')}, fill(dl) * fill(q.x + 0.0095) * uGlow);
  glow(P, ${lin3('#3D7BFF')}, exp(-abs(q.x + 0.012) * 90.0) * fill(abs(q.y - 0.112) - 0.11) * 0.5 * uGlow);
}
`;

const MUG = /* glsl */ `
uniform vec3 uCol, uIn;
uniform float uTag, uSteam, uTime;
float sdBody(vec2 p){ return sdBox(p - vec2(0.0, 0.048), vec2(0.040, 0.048), 0.012); }
float sdHandle(vec2 p){ vec2 q = p - vec2(0.046, 0.05); return abs(length(q * vec2(1.0, 0.9)) - 0.022) - 0.0065; }
float sil(vec2 p){ return min(sdBody(p), max(sdHandle(p), -(p.x - 0.03))); }
void paint(vec2 p, inout Paint P){
  float dh = max(sdHandle(p), -(p.x - 0.03));
  alb(P, uCol * 0.85, fill(dh));
  float db = sdBody(p);
  alb(P, uCol, fill(db));
  // speckles (stoneware)
  float sp = step(0.93, hash12(floor(p * 900.0)));
  mul(P, vec3(0.7), sp * fill(db + 0.004) * 0.5);
  // the rim, and what is in it
  float rim = sdEllipse(p - vec2(0.0, 0.094), vec2(0.040, 0.009));
  alb(P, uCol * 1.15, fill(rim));
  alb(P, uIn, fill(sdEllipse(p - vec2(0.0, 0.093), vec2(0.034, 0.0065))));
  // tea tag on its string
  if (uTag > 0.5) {
    float s = sdStroke(p, vec2(0.01, 0.094), vec2(0.03, 0.08), vec2(0.036, 0.055), 0.0008, 0.0008);
    alb(P, ${lin3('#F4EEE2')}, fill(s));
    alb(P, ${lin3('#E2533F')}, fill(sdBox(p - vec2(0.037, 0.043), vec2(0.008, 0.011), 0.0015)));
  }
  // steam
  if (uSteam > 0.0) {
    float y = p.y - 0.1;
    float x = p.x + sin(y * 60.0 - uTime * 2.0) * 0.006;
    float dd = abs(x - 0.004) - 0.0025 * (1.0 - smoothstep(0.0, 0.08, y));
    glow(P, vec3(0.5, 0.5, 0.6), fillW(dd, 0.003) * smoothstep(0.0, 0.01, y) * (1.0 - smoothstep(0.03, 0.09, y)) * 0.25 * uSteam);
  }
}
`;

const GLASSPROP = /* glsl */ `
uniform float uMelt, uTime;
float sdGlass(vec2 p){ return sdTrap(p - vec2(0.0, 0.055), 0.030, 0.036, 0.055) - 0.003; }
float sil(vec2 p){ return sdGlass(p); }
void paint(vec2 p, inout Paint P){
  float dg = sdGlass(p);
  float ag = fill(dg);
  // glass body: a faint tint, edges brighter
  alb(P, ${lin3('#9FB4D8')}, ag * 0.22);
  // water
  float wl = 0.045 + uMelt * 0.006;
  float dw = max(dg + 0.003, p.y - wl);
  alb(P, ${lin3('#7FA6D6')}, fill(dw) * 0.35);
  emi(P, ${lin3('#BFD6FF')} * 0.5, fill(abs(p.y - wl) - 0.0012) * fill(dg + 0.004) * 0.8);
  // the ice cube, rounding as it melts, floating at the surface
  float s = 0.019 * (1.0 - uMelt * 0.35);
  vec2 ic = vec2(-0.002, wl - s * 0.35);
  float di = sdBox(rot2(0.22) * (p - ic), vec2(s), s * (0.25 + uMelt * 0.5));
  alb(P, ${lin3('#E3F1FF')}, fill(di) * 0.85);
  alb(P, vec3(1.0), fill(sdBox(rot2(0.22) * (p - ic - vec2(-s * 0.3, s * 0.3)), vec2(s * 0.45, s * 0.18), s * 0.1)) * 0.8);
  // a drop running down the outside
  float t = fract(uTime * 0.25);
  vec2 dp = vec2(0.03, 0.09 - t * 0.07);
  alb(P, ${lin3('#E3F1FF')}, fill(length((p - dp) * vec2(1.0, 0.8)) - 0.0035) * 0.9);
  for (int i = 0; i < 6; i++) {
    vec2 cp = vec2(hash11(float(i) * 3.1) * 0.05 - 0.025, 0.02 + hash11(float(i) * 7.3) * 0.07);
    alb(P, ${lin3('#D6E6FF')}, fill(length(p - cp) - 0.0016) * ag * 0.6);
  }
  // rim and sides
  float edge = fill(abs(dg + 0.0015) - 0.0016);
  emi(P, ${lin3('#C9DAF5')} * 0.55, edge * 0.85);
  emi(P, ${lin3('#C9DAF5')} * 0.5, fill(abs(sdEllipse(p - vec2(0.0, 0.112), vec2(0.037, 0.006))) - 0.0012));
  emi(P, vec3(0.9), fill(sdBox(p - vec2(-0.02, 0.06), vec2(0.0025, 0.03), 0.002)) * 0.5);
}
`;

const BOX = /* glsl */ `
uniform float uTime;
float sdLeafV(vec2 p, vec2 a, vec2 b, float w){
  vec2 ba = b - a; float L = length(ba); vec2 d = ba / L;
  vec2 q = vec2(dot(p - a, d), dot(p - a, vec2(-d.y, d.x)));
  float u = clamp(q.x / L, 0.0, 1.0);
  float hw = w * pow(sin(u * 3.14159), 0.8) * (1.0 - 0.45 * u);
  return max(abs(q.y) - hw, max(-q.x, q.x - L));
}
float leaves(vec2 p){
  float sw = sin(uTime * 0.9) * 0.01;
  float d = sdLeafV(p, vec2(-0.02, 0.15), vec2(-0.07 + sw, 0.40), 0.02);
  d = min(d, sdLeafV(p, vec2(0.0, 0.15), vec2(0.02 + sw, 0.44), 0.022));
  d = min(d, sdLeafV(p, vec2(0.02, 0.15), vec2(0.09 + sw, 0.36), 0.019));
  d = min(d, sdLeafV(p, vec2(0.01, 0.15), vec2(0.05 + sw, 0.30), 0.016));
  return d;
}
float sdBoxBody(vec2 p){ return sdBox(p - vec2(0.0, 0.08), vec2(0.13, 0.08), 0.004); }
float sdFlaps(vec2 p){
  float f1 = sdTri(p, vec2(-0.13, 0.158), vec2(-0.20, 0.215), vec2(-0.02, 0.17));
  float f2 = sdTri(p, vec2(0.13, 0.158), vec2(0.19, 0.22), vec2(0.03, 0.172));
  return min(f1, f2);
}
float sil(vec2 p){ return min(min(sdBoxBody(p), sdFlaps(p)), leaves(p)); }
void paint(vec2 p, inout Paint P){
  // the back flap and the inside of the box
  alb(P, ${lin3('#8E6440')}, fill(sdTri(p, vec2(-0.11, 0.16), vec2(-0.06, 0.24), vec2(0.12, 0.16))));
  // a framed photo leaning inside
  float df = sdBox(rot2(0.15) * (p - vec2(0.065, 0.19)), vec2(0.04, 0.05), 0.003);
  alb(P, ${lin3('#2C2F48')}, fill(df));
  alb(P, ${lin3('#E7C77F')}, fill(sdBox(rot2(0.15) * (p - vec2(0.065, 0.19)), vec2(0.03, 0.04), 0.002)));
  alb(P, ${lin3('#6FA4C9')}, fill(sdBox(rot2(0.15) * (p - vec2(0.065, 0.175)), vec2(0.03, 0.025), 0.002)));
  // the plant: a pot and snake-plant leaves
  float lv = leaves(p);
  alb(P, ${lin3('#4E9C6E')}, fill(lv));
  mul(P, vec3(0.7, 0.85, 0.75), fill(lv) * 0.5 * (0.5 + 0.5 * sin(p.y * 120.0)) * smoothstep(0.2, 0.42, p.y) * 0.4);
  alb(P, ${lin3('#E7E2D6')}, fill(sdTrap(p - vec2(0.0, 0.15), 0.038, 0.045, 0.03) - 0.003));
  // box body
  float db = sdBoxBody(p);
  alb(P, ${lin3('#C9955E')}, fill(db));
  // tape strip and a printed arrow
  alb(P, ${lin3('#B98550')}, fill(sdBox(p - vec2(0.0, 0.14), vec2(0.13, 0.012), 0.0)) * fill(db));
  float ar = min(sdBox(p - vec2(-0.08, 0.06), vec2(0.004, 0.022), 0.0), sdTri(p, vec2(-0.094, 0.08), vec2(-0.066, 0.08), vec2(-0.08, 0.098)));
  alb(P, ${lin3('#7A5530')}, fill(ar) * 0.7);
  alb(P, ${lin3('#7A5530')}, fill(sdBox(p - vec2(-0.08, 0.026), vec2(0.016, 0.003), 0.0)) * 0.7);
  // flaps
  float dfl = sdFlaps(p);
  alb(P, ${lin3('#D7A66F')}, fill(dfl));
  // the lanyard and badge hanging over the front edge
  float ly = sdStroke(p, vec2(0.02, 0.165), vec2(0.06, 0.12), vec2(0.075, 0.07), 0.0035, 0.0035);
  ly = min(ly, sdStroke(p, vec2(0.11, 0.165), vec2(0.10, 0.12), vec2(0.085, 0.07), 0.0035, 0.0035));
  alb(P, ${lin3('#3FA7A0')}, fill(ly));
  float bd = sdBox(p - vec2(0.08, 0.045), vec2(0.022, 0.029), 0.004);
  alb(P, ${lin3('#F4F0E8')}, fill(bd));
  alb(P, ${lin3('#6E7BA8')}, fill(sdBox(p - vec2(0.08, 0.052), vec2(0.011, 0.012), 0.002)));
  alb(P, ${lin3('#9AA0B8')}, fill(sdBox(p - vec2(0.08, 0.030), vec2(0.014, 0.0022), 0.001)));
}
`;

const LETTER = /* glsl */ `
uniform float uBend;
float sdSheet(vec2 p){
  vec2 q = p; q.x += uBend * (q.y * q.y) * 0.6;
  return sdBox(q, vec2(0.075, 0.105), 0.003);
}
float sil(vec2 p){ return sdSheet(p); }
void paint(vec2 p, inout Paint P){
  vec2 q = p; q.x += uBend * (q.y * q.y) * 0.6;
  float d = sdSheet(p);
  alb(P, ${lin3('#F6F2EA')}, fill(d));
  // the paper's curl shading
  mul(P, vec3(0.86, 0.86, 0.92), fill(d) * smoothstep(0.02, 0.075, q.x) * 0.6);
  // letterhead: a little spark logo and a rule
  vec2 lg = q - vec2(-0.052, 0.082);
  alb(P, ${lin3('#3D7BFF')}, fill(length(lg) - 0.0095));
  vec2 la = abs(lg);
  float spk = (la.x * la.y > 0.0) ? pow(la.x, 0.5) + pow(la.y, 0.5) - pow(0.0062, 0.5) : 1.0;
  alb(P, ${lin3('#F6F2EA')}, fillF(spk));
  alb(P, ${lin3('#2B2F4A')}, fill(sdBox(q - vec2(-0.012, 0.085), vec2(0.026, 0.004), 0.002)));
  // headline and body lines
  alb(P, ${lin3('#2B2F4A')}, fill(sdBox(q - vec2(-0.02, 0.055), vec2(0.044, 0.007), 0.002)));
  for (int i = 0; i < 7; i++) {
    float y = 0.032 - float(i) * 0.015;
    float w = (i == 6) ? 0.03 : 0.058 - 0.006 * hash11(float(i));
    alb(P, ${lin3('#9AA0B8')}, fill(sdBox(q - vec2(-0.064 + w, y), vec2(w, 0.0022), 0.0015)));
  }
  // signature
  float sg = sdStroke(q, vec2(-0.05, -0.088), vec2(-0.03, -0.07), vec2(-0.012, -0.09), 0.0012, 0.0012);
  sg = min(sg, sdStroke(q, vec2(-0.012, -0.09), vec2(0.004, -0.072), vec2(0.018, -0.086), 0.0012, 0.0012));
  alb(P, ${lin3('#3D7BFF')}, fill(sg));
}
`;

// ------------------------------------------------------------------ build

export class Kitchen {
  readonly parts: Record<string, Part> = {};
  layout: Layout = WIDE_LAYOUT;
  readonly winHalf = new THREE.Vector2(0.95, 0.62);
  readonly winCenter = new THREE.Vector3(0, 1.64, -1.7);
  readonly lampPos = new THREE.Vector3(0, 1.72, 0.02);

  constructor(readonly stage: VecStage) {
    const P = (name: string, o: Parameters<VecStage['part']>[0], parent?: THREE.Object3D) => (this.parts[name] = stage.part({ name, ...o }, parent));
    const time = { value: 0 };
    this.time = time;
    P('sky', { bounds: [-60, -10, 60, 40], order: ORDER.sky, lit: false, glsl: SKY, uniforms: { uTime: time } }).position.set(0, 0, -44);
    const city = [
      { z: -30, cell: 0.9, h: [0.4, 2.4], body: '#2A2A5E', haze: '#4A3A78', lit: 0.16, far: 1, seed: 1 },
      { z: -17, cell: 0.75, h: [0.2, 3.2], body: '#20214E', haze: '#3A2F68', lit: 0.2, far: 0.7, seed: 2 },
      { z: -9, cell: 0.62, h: [-0.2, 3.0], body: '#181A40', haze: '#2E2758', lit: 0.26, far: 0.35, seed: 3 },
      { z: -5, cell: 0.55, h: [-0.6, 2.2], body: '#111331', haze: '#241F48', lit: 0.3, far: 0.0, seed: 4 },
    ];
    city.forEach((c, i) => {
      const half = 3 + (-c.z) * 0.9;
      P(`city${i}`, {
        bounds: [-half, -12, half, 12],
        order: ORDER.city + i,
        lit: false,
        glsl: CITY,
        uniforms: {
          uTime: time, uCell: { value: c.cell }, uSeedL: { value: c.seed }, uLit: { value: c.lit }, uFar: { value: c.far },
          uH: { value: new THREE.Vector2(c.h[0], c.h[1]) }, uBody: { value: new THREE.Color(c.body) }, uHaze: { value: new THREE.Color(c.haze) },
        },
      }).position.set(0, 0, c.z);
    });
    const win = { value: this.winHalf };
    P('glass', { bounds: [-1.1, -1.2, 1.1, 1.2], order: ORDER.glass, lit: false, glsl: GLASS, uniforms: { uWin: win } }).position.copy(this.winCenter).add(new THREE.Vector3(0, 0, 0.01));
    P('wall', { bounds: [-7, -2.5, 7, 3], order: ORDER.wall, glsl: WALL, shade: [0.0, 0, 0.003, 0.6], grain: 0.18, uniforms: { uWin: win, uTime: time } }).position.copy(this.winCenter);
    P('uppers', { bounds: [-2.05, 0.85, 0.05, 2.32], order: ORDER.shelf, glsl: UPPERS, shade: [0.0, 0.0, 0.003, 0.5], grain: 0.12, uniforms: { uTime: time } }).position.set(-1.12, 0, -1.6);
    P('counter', { bounds: [-2.05, -0.02, 0.05, 1.25], order: ORDER.shelf + 1, glsl: COUNTER, shade: [0.012, 0.45, 0.003, 0.5], grain: 0.12, uniforms: { uTime: time } }).position.set(-1.15, 0, -1.1);
    P('print', { bounds: [-0.22, -0.28, 0.22, 0.28], order: ORDER.shelf, glsl: PRINT, shade: [0.008, 0.3, 0.003, 0.5], uniforms: {} }).position.set(1.55, 1.4, -1.68);
    P('clock', { bounds: [-0.16, -0.16, 0.16, 0.16], order: ORDER.shelf, glsl: CLOCK, shade: [0.01, 0.3, 0.004, 0.6], uniforms: { uTime: time, uHour: { value: 1.0 } } }).position.set(1.62, 2.0, -1.66);
    P('plant', { bounds: [-0.65, -0.02, 0.65, 1.25], order: ORDER.shelf + 1, glsl: PLANT, shade: [0.02, 0.5, 0.003, 0.6], uniforms: { uTime: time } }).position.set(2.1, 0, -1.25);
    const floor = P('floor', { bounds: [-6, -4, 6, 4], order: ORDER.floor, glsl: FLOOR, shade: [0, 0, 0, 0] });
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0);
    P('beam', { bounds: [-0.8, 0.6, 0.8, 1.9], order: ORDER.beam, lit: false, glsl: BEAM, uniforms: { uTop: { value: 1.7 }, uBot: { value: 0.76 } } }).position.set(0, 0, 0.0);
    const table = P('table', { bounds: [-0.85, -0.5, 0.85, 0.5], order: ORDER.table, glsl: TABLE, shade: [0, 0, 0, 0], grain: 0.16, uniforms: {
      uHX: { value: 0.74 }, uCast: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
    } });
    table.rotation.x = -Math.PI / 2;
    table.position.set(0, 0.74, 0);
    P('tableEdge', { bounds: [-1.2, -0.8, 1.2, 0.02], order: ORDER.tableEdge, glsl: TABLE_EDGE, shade: [0, 0, 0.002, 0.5], uniforms: { uHX: { value: 0.74 } } }).position.set(0, 0.74, 0.4);
    P('laptop', { bounds: [-0.62, -0.02, 0.14, 0.34], order: ORDER.laptop, glsl: LAPTOP, shade: [0.004, 0.4, 0.002, 0.6], uniforms: { uTime: time, uGlow: { value: 1 } } });
    P('mugJ', { bounds: [-0.05, -0.005, 0.08, 0.2], order: ORDER.mugs, glsl: MUG, shade: [0.012, 0.55, 0.003, 0.7], uniforms: {
      uCol: { value: new THREE.Color('#E9DFCF') }, uIn: { value: new THREE.Color('#9A5A35') }, uTag: { value: 1 }, uSteam: { value: 1 }, uTime: time,
    } });
    P('mugF', { bounds: [-0.05, -0.005, 0.08, 0.2], order: ORDER.mugs, glsl: MUG, shade: [0.012, 0.55, 0.003, 0.7], uniforms: {
      uCol: { value: new THREE.Color('#2F7F86') }, uIn: { value: new THREE.Color('#3A2218') }, uTag: { value: 0 }, uSteam: { value: 0 }, uTime: time,
    } });
    P('glassProp', { bounds: [-0.05, -0.005, 0.05, 0.13], order: ORDER.glassProp, glsl: GLASSPROP, shade: [0, 0, 0.002, 0.4], uniforms: { uMelt: { value: 0.3 }, uTime: time } });
    P('box', { bounds: [-0.22, -0.005, 0.22, 0.47], order: ORDER.box, glsl: BOX, shade: [0.012, 0.45, 0.003, 0.6], uniforms: { uTime: time } });
    P('lamp', { bounds: [-0.5, -0.4, 0.5, 1.9], order: ORDER.lamp, glsl: LAMP, shade: [0.0, 0.0, 0.004, 0.5], uniforms: { uTime: time } }).position.copy(this.lampPos);
    P('letter', { bounds: [-0.09, -0.12, 0.09, 0.12], order: ORDER.letter, glsl: LETTER, shade: [0.0, 0.0, 0.002, 0.5], uniforms: { uBend: { value: 0.3 } } });
  }
  private time: { value: number };

  /** a chair for a person (attach to its rig so it turns with them) */
  chair(parent: THREE.Object3D, name: string) {
    const c = this.stage.part({ name, bounds: [-0.32, -0.5, 0.3, 0.52], order: ORDER.chair, glsl: CHAIR, shade: [0.008, 0.4, 0.003, 0.7] }, parent);
    c.position.z = -0.12;
    this.parts[name] = c;
    return c;
  }

  /** stand a card on the table at (x, z), turned to face the camera */
  private stand(part: Part, x: number, z: number, cam: THREE.Camera, y = 0.74) {
    part.position.set(x, y, z);
    const cp = cam.position;
    part.rotation.set(0, Math.atan2(cp.x - x, cp.z - z), 0);
  }

  /** pose the set for time t (call inside the stage's pose callback) */
  update(t: number, cam: THREE.Camera, casters: THREE.Vector4[] = []) {
    this.time.value = t;
    const L = this.layout;
    const p = this.parts;
    p.table.u.uHX.value = L.tableHX;
    this.winHalf.y = L.winH;
    this.winCenter.y = L.winY;
    p.wall.position.copy(this.winCenter);
    p.glass.position.copy(this.winCenter).add(new THREE.Vector3(0, 0, 0.01));
    p.tableEdge.u.uHX.value = L.tableHX;
    this.stand(p.laptop, L.laptopX + 0.15, 0.04, cam);
    this.stand(p.mugJ, L.mugJ[0], L.mugJ[1], cam);
    this.stand(p.mugF, L.mugF[0], L.mugF[1], cam);
    this.stand(p.glassProp, L.glass[0], L.glass[1], cam);
    this.stand(p.box, L.boxX, -0.2, cam);
    // shadows on the table top (table space: x, -z)
    const cast = p.table.u.uCast.value as THREE.Vector4[];
    const list = [
      new THREE.Vector4(L.mugJ[0], -L.mugJ[1], 0.045, 0.8),
      new THREE.Vector4(L.mugF[0], -L.mugF[1], 0.045, 0.8),
      new THREE.Vector4(L.glass[0], -L.glass[1], 0.036, 0.55),
      new THREE.Vector4(L.boxX, 0.2, 0.15, 0.7),
      new THREE.Vector4(L.laptopX, -0.04, 0.13, 0.75),
      ...casters,
    ];
    for (let i = 0; i < 8; i++) cast[i].copy(list[i] ?? new THREE.Vector4(0, 0, 0, 0));
  }
}
