/**
 * KINETIC VECTOR: the GLSL every vector part is built from.
 *
 * Every part is a quad whose fragment shader evaluates 2D signed distance
 * fields in the part's own units (metres), so edges are analytic, resolution
 * independent and perfectly anti-aliased at any zoom. A part paints a small
 * stack of shapes (back to front) into a `Paint`: lit colour (albedo) and
 * unlit colour (emission). The common main() then lights the albedo with the
 * stylised light model below and writes premultiplied linear colour.
 *
 * Light, the vector way (no normals, no shadow maps):
 *   pool      each light makes a soft pool of colour from its world position
 *             (distance falloff, spot cone), grainy like a noise-brush gradient
 *   crescent  the side of a shape away from a light falls into a crisp shadow
 *             shape: the silhouette shifted toward the light, clipped (the
 *             illustrator's offset-shadow trick, done analytically)
 *   rim       a thin band of light on the edges that face the light
 * Defocus is per shape: the anti-aliasing width grows with the circle of
 * confusion at the part's depth, so out-of-focus layers go soft like a lens,
 * smoothly, with one sample.
 */

export const VEC_VERT = /* glsl */ `
varying vec2 vP;
varying vec3 vW;
varying float vZ;
void main(){
  vP = position.xy;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vec4 v = viewMatrix * w;
  vZ = -v.z;
  gl_Position = projectionMatrix * v;
}
`;

/** SDF primitives and helpers (pure functions) */
export const SDF2 = /* glsl */ `
#define PI 3.14159265
float dot2(vec2 v){ return dot(v, v); }
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float sdCircle(vec2 p, float r){ return length(p) - r; }
float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
/* per-corner radius: r = (top-right, bottom-right, top-left, bottom-left) */
float sdBox4(vec2 p, vec2 b, vec4 r){
  r.xy = (p.x > 0.0) ? r.xy : r.zw;
  r.x = (p.y > 0.0) ? r.x : r.y;
  vec2 q = abs(p) - b + r.x;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r.x;
}
/* ellipse, a good approximation of the true distance near the edge */
float sdEllipse(vec2 p, vec2 ab){
  float k0 = length(p / ab);
  float k1 = length(p / (ab * ab));
  return k0 < 1e-5 ? -min(ab.x, ab.y) : k0 * (k0 - 1.0) / k1;
}
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float sdCapsule(vec2 p, vec2 a, vec2 b, float r){ return sdSeg(p, a, b) - r; }
/* a capsule whose radius goes from ra at a to rb at b */
float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb){
  vec2 ba = b - a; float h = length(ba);
  if (h < 1e-6) return length(p - a) - max(ra, rb);
  vec2 dir = ba / h;
  vec2 q = vec2(abs(dot(p - a, vec2(-dir.y, dir.x))), dot(p - a, dir));
  float b0 = (ra - rb) / h; float a0 = sqrt(max(1.0 - b0 * b0, 0.0));
  float k = dot(q, vec2(-b0, a0));
  if (k < 0.0) return length(q) - ra;
  if (k > a0 * h) return length(q - vec2(0.0, h)) - rb;
  return dot(q, vec2(a0, b0)) - ra;
}
/* iq's isosceles trapezoid: half widths r1 (bottom, y=-he) and r2 (top, y=+he) */
float sdTrap(vec2 p, float r1, float r2, float he){
  vec2 k1 = vec2(r2, he); vec2 k2 = vec2(r2 - r1, 2.0 * he);
  p.x = abs(p.x);
  vec2 ca = vec2(p.x - min(p.x, (p.y < 0.0) ? r1 : r2), abs(p.y) - he);
  vec2 cb = p - k1 + k2 * clamp(dot(k1 - p, k2) / dot2(k2), 0.0, 1.0);
  float s = (cb.x < 0.0 && ca.y < 0.0) ? -1.0 : 1.0;
  return s * sqrt(min(dot2(ca), dot2(cb)));
}
float sdTri(vec2 p, vec2 p0, vec2 p1, vec2 p2){
  vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2;
  vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;
  vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
  vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
  vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}
/* quadratic bezier A-B-C: x = unsigned distance, y = curve parameter at the nearest point */
vec2 sdBezierT(vec2 pos, vec2 A, vec2 B, vec2 C){
  B += vec2(1e-5, -1e-5);
  vec2 a = B - A; vec2 b = A - 2.0 * B + C; vec2 c = a * 2.0; vec2 d = A - pos;
  float kk = 1.0 / max(dot(b, b), 1e-12);
  float kx = kk * dot(a, b);
  float ky = kk * (2.0 * dot(a, a) + dot(d, b)) / 3.0;
  float kz = kk * dot(d, a);
  float p = ky - kx * kx; float p3 = p * p * p;
  float q = kx * (2.0 * kx * kx - 3.0 * ky) + kz;
  float h = q * q + 4.0 * p3;
  if (h >= 0.0) {
    h = sqrt(h);
    vec2 x = (vec2(h, -h) - q) / 2.0;
    vec2 uv = sign(x) * pow(abs(x), vec2(1.0 / 3.0));
    float t = clamp(uv.x + uv.y - kx, 0.0, 1.0);
    return vec2(length(d + (c + b * t) * t), t);
  }
  float z = sqrt(-p);
  float v = acos(clamp(q / (p * z * 2.0), -1.0, 1.0)) / 3.0;
  float m = cos(v); float n = sin(v) * 1.732050808;
  vec3 t = clamp(vec3(m + m, -n - m, n - m) * z - kx, 0.0, 1.0);
  float d1 = dot2(d + (c + b * t.x) * t.x);
  float d2 = dot2(d + (c + b * t.y) * t.y);
  return d1 < d2 ? vec2(sqrt(d1), t.x) : vec2(sqrt(d2), t.y);
}
/* a tapered stroke along a quadratic bezier: radius r0 at A to r1 at C, rounded caps */
float sdStroke(vec2 p, vec2 A, vec2 B, vec2 C, float r0, float r1){
  vec2 dt = sdBezierT(p, A, B, C);
  return dt.x - mix(r0, r1, dt.y);
}
/* a tapered stroke whose radius swells in the middle: r at the ends, rm in the middle */
float sdStrokeM(vec2 p, vec2 A, vec2 B, vec2 C, float r, float rm){
  vec2 dt = sdBezierT(p, A, B, C);
  float s = 4.0 * dt.y * (1.0 - dt.y);
  return dt.x - mix(r, rm, s);
}
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float smax(float a, float b, float k){ return -smin(-a, -b, k); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
`;

/** the common fragment prologue: uniforms, coverage, the paint stack, lights */
export const VEC_FRAG_HEAD = /* glsl */ `
varying vec2 vP;
varying vec3 vW;
varying float vZ;
uniform float uFocus, uCoC, uSeed, uOpacity, uBlurPx;
uniform vec3 uAmb;
/* lights: xyz position, w falloff radius; colour (linear, intensity folded in); spot axis xyz, w = cone cos (−1 = omni) */
uniform vec4 uLPos[2];
uniform vec3 uLCol[2];
uniform vec4 uLDir[2];
uniform vec2 uLTint;
/* the part's world basis (right, up, out) and its shading response:
   x crescent offset (m), y crescent depth 0..1, z rim width (m), w rim strength */
uniform vec3 uBR, uBU, uBO;
uniform vec4 uShade;
uniform float uGrain;
/* light linking: per-part gain on each light */
uniform vec2 uLGain;
/* a soft drop shadow under the part: offset xy (m), softness (m), opacity */
uniform vec4 uDrop;
/* NORMAL parts: the terminator sits where n·l = uTerm (higher = more of the form in shadow) */
uniform float uTerm;

float gPx;   /* part units per output pixel */
float gBlur; /* extra edge softness (defocus), part units */

/* coverage of a signed distance (inside < 0), anti-aliased over one pixel plus defocus */
float fill(float d){ float w = 0.5 * gPx + gBlur; return smoothstep(w, -w, d); }
float fillW(float d, float extra){ float w = 0.5 * gPx + gBlur + extra; return smoothstep(w, -w, d); }
/* coverage of an implicit (non-distance) field, AA from its screen derivative */
float fillF(float f){ float w = max(fwidth(f), 1e-7) * 0.5 + gBlur; return smoothstep(w, -w, f); }

struct Paint { vec4 alb; vec3 emi; };
/* lit colour (premultiplied over) */
void alb(inout Paint P, vec3 c, float a){ P.alb = vec4(c * a, a) + P.alb * (1.0 - a); P.emi *= 1.0 - a; }
/* unlit colour (a screen, a bulb, a moon): opaque to what is behind it */
void emi(inout Paint P, vec3 c, float a){ P.alb.rgb *= 1.0 - a; P.alb.a = a + P.alb.a * (1.0 - a); P.emi = c * a + P.emi * (1.0 - a); }
/* additive light (a halo, a beam): adds, covers nothing */
void glow(inout Paint P, vec3 c, float a){ P.emi += c * a; }
/* darken what is already painted (a contact shadow, a crease) */
void mul(inout Paint P, vec3 m, float a){ vec3 k = mix(vec3(1.0), m, a); P.alb.rgb *= k; P.emi *= k; }

/* screen-space grain for gradients (boils at 12 fps with uSeed) */
float grainN(){ return hash12(floor(gl_FragCoord.xy) + uSeed * 17.31) - 0.5; }

/* a light's pool at the fragment (distance falloff and spot cone), and its direction */
float pool(int i, out vec3 ld){
  vec3 lw = uLPos[i].xyz - vW; float dist = length(lw); ld = lw / max(dist, 1e-5);
  float r = uLPos[i].w;
  float att = 1.0 / (1.0 + (dist * dist) / (r * r));
  float cs = uLDir[i].w;
  if (cs > -0.99) { float c = dot(-ld, uLDir[i].xyz); att *= smoothstep(cs, mix(cs, 1.0, 0.55), c); }
  return att;
}
`;

/**
 * The lighting step of main(): needs the part's `float sil(vec2 p)`.
 * Returns colour = albedo * (ambient + pools with crescents) + rims.
 */
export const VEC_FRAG_LIGHT = /* glsl */ `
/* colour = albedo * ambient + per light: (albedo, desaturated by the light's tint) * light * pool * crescent, + rims */
vec3 shadeCol(vec2 p, vec3 albP, float a){
  vec3 col = albP * uAmb;
  float d0 = sil(p);
  float in0 = fill(d0);
  float gn = grainN();
  float lum = dot(albP, vec3(0.2126, 0.7152, 0.0722));
  for (int i = 0; i < 2; i++) {
    vec3 ld; float att = pool(i, ld);
    if (att < 1e-4) continue;
    att *= (i == 0 ? uLGain.x : uLGain.y) * (1.0 + gn * uGrain);
    if (att < 1e-4) continue;
    vec2 l2 = vec2(dot(ld, uBR), dot(ld, uBU));
    float side = length(l2);
    vec2 dir = side > 1e-4 ? l2 / side : vec2(0.0, 1.0);
    float lz = dot(ld, uBO);
    float face = clamp(0.62 + 0.55 * lz, 0.0, 1.0);
    float lit = 1.0;
#ifdef NORMAL
    /* a designed terminator from the part's pseudo-3D normal: soft-edged, AA'd in screen space */
    vec3 n = nrm(p);
    float nl = dot(n, vec3(dot(ld, uBR), dot(ld, uBU), lz));
    float tw = fwidth(nl) * 0.75 + uShade.x;
    lit = smoothstep(-tw, tw, nl - uTerm);
#else
    if (uShade.x > 0.0) lit = fill(sil(p - dir * uShade.x * clamp(side * 1.25, 0.0, 1.0)));
#endif
    vec3 tinted = mix(albP, vec3(lum * 1.1), i == 0 ? uLTint.x : uLTint.y);
    col += tinted * uLCol[i] * att * face * mix(1.0 - uShade.y, 1.0, lit);
    if (uShade.w > 0.0) {
      float band = in0 * (1.0 - fill(sil(p + dir * uShade.z)));
      col += mix(albP, vec3(a), 0.6) * uLCol[i] * att * band * uShade.w * smoothstep(0.45, 0.9, side);
    }
  }
  return col;
}
`;

export const VEC_FRAG_MAIN = /* glsl */ `
void main(){
  vec2 p = vP;
  gPx = max(length(fwidth(p)) * 0.7071, 1e-7);
  float coc = uCoC * abs(1.0 / max(vZ, 1e-3) - 1.0 / uFocus);
  gBlur = 0.5 * (coc + uBlurPx) * gPx;
  Paint P = Paint(vec4(0.0), vec3(0.0));
#ifdef LIT
  if (uDrop.w > 0.0) { float da = fillW(sil(p - uDrop.xy), uDrop.z) * uDrop.w; P.alb = vec4(vec3(0.010, 0.010, 0.030) * da, da); }
#endif
  paint(p, P);
  if (P.alb.a < 1e-4 && dot(P.emi, vec3(1.0)) < 1e-5) discard;
  vec3 col = P.alb.rgb;
#ifdef LIT
  col = shadeCol(p, col, P.alb.a);
#endif
  col += P.emi;
  gl_FragColor = vec4(col, P.alb.a) * uOpacity;
}
`;

/** convert '#rrggbb' to a GLSL vec3 literal in linear light (for constants baked into shaders) */
export function lin3(hex: string, k = 1): string {
  const h = hex.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const l = c.map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)) * k);
  return `vec3(${l.map((v) => v.toFixed(5)).join(', ')})`;
}
