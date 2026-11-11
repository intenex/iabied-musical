// Sweep 10 look options: the shaders behind the optional Grade fields (cinema.ts › LookOptions).
// Nothing here is compiled unless a frame switches an option on: the default path keeps post.glsl.ts's programs.
import { BLOOM_DOWN_FRAG, BLOOM_UP_FRAG, FINAL_FRAG } from './post.glsl.ts';

/** a patch that fails loudly: only a frame that uses a look option ever reaches it */
function patch(src: string, find: string, repl: string): string {
  if (!src.includes(find)) throw new Error(`look patch not found: ${find.slice(0, 60)}`);
  return src.replace(find, repl);
}

/**
 * Grounding, pass 1: ambient occlusion and screen-space contact shadows from the sub-frame's own depth.
 * Writes (occlusion, contact shadow, view depth).
 *
 * - The sample spiral turns by a 4x4 ordered pattern (and by the sub-frame index); the accumulate pass averages each
 *   4x4 block, so every pixel gets 16 turns x 12 taps a sub-frame and the frame's sub-frames add up to a smooth
 *   two-scale occlusion: even sub-frames the wide soft dark, odd ones the tight line at a contact.
 * - The pattern depends on the pixel and the sub-frame index only: the same frame renders the same anywhere, and
 *   nothing shimmers.
 * - Nearer than the focus plane the picture is larger than the shot's scale, so the reaches shrink with the distance
 *   (the same reach on screen as at the focus plane, at the same strength), and what the lens blurs away loses its
 *   grounding with it (NEAR_BLUR). Before this a piece near the lens was all "crease": it went black, and a hand in
 *   front of the focus plane got dark slits between its fingers. At the focus plane and behind it nothing changed.
 * - A neighbour occludes by how far it rises above a slope (uAoAngle, Grade.aoAngle), not above the surface itself: the
 *   estimator over-darkens fine, shallow modelling (it grows as 1 / distance), so the tendons on the back of a hand in
 *   focus drew dark streaks. A neighbour straight above the point still counts in full.
 */
export const GROUND_FRAG = /* glsl */ `
uniform sampler2D tDepth;
uniform float uSub;
uniform vec2 uPz;   // projection: (m22, m32)
uniform vec4 uPxy;  // projection: (1/m00, 1/m11, m20, m21)
uniform vec2 uRes;
uniform float uProjScale;
uniform float uAo, uAoRadius, uAoTight, uAoAngle, uAoWidth;
uniform float uContact, uContactLen;
uniform vec4 uLight;
uniform vec2 uLens;  // (the focus distance, or 0 = Grade.aoNear off; the lens blur's diameter in frame heights per unit of 1/z difference, 0 = no lens)
varying vec2 vUv;

// near-side lens blur (its diameter, in frame heights) where the grounding starts to fade, and where it is gone
const vec2 NEAR_BLUR = vec2(0.008, 0.04);

float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
vec3 viewPos(vec2 uv){
  float d = texture2D(tDepth, uv).x;
  float z = -uPz.y / (d * 2.0 - 1.0 + uPz.x);
  return vec3(-z * (uv * 2.0 - 1.0 + uPxy.zw) * uPxy.xy, z);
}

void main(){
  float depth = texture2D(tDepth, vUv).x;
  vec3 P = viewPos(vUv);
  float shade = 1.0, sh = 1.0;
  if (depth < 0.99999) {
    vec2 px = 1.0 / uRes;
    // the surface normal from depth: on each axis, the neighbour on the same surface (the smaller step)
    vec3 Pr = viewPos(vUv + vec2(px.x, 0.0)), Pl = viewPos(vUv - vec2(px.x, 0.0));
    vec3 Pu = viewPos(vUv + vec2(0.0, px.y)), Pd = viewPos(vUv - vec2(0.0, px.y));
    vec3 dx = abs(Pr.z - P.z) < abs(P.z - Pl.z) ? Pr - P : P - Pl;
    vec3 dy = abs(Pu.z - P.z) < abs(P.z - Pd.z) ? Pu - P : P - Pd;
    vec3 N = normalize(cross(dx, dy));
    float b = bayer4(gl_FragCoord.xy);
    // how the point stands to the focus plane: nearK 1 at the plane and behind it; keep 0 where the lens blurs it away
    float zc = max(-P.z, 1e-3);
    float nearK = uLens.x > 0.0 ? min(zc / uLens.x, 1.0) : 1.0;
    float keep = nearK < 1.0 ? 1.0 - smoothstep(NEAR_BLUR.x, NEAR_BLUR.y, uLens.y * (1.0 / zc - 1.0 / uLens.x)) : 1.0;

    if (uAo > 0.0 && keep > 0.0) {
      // McGuire's scalable ambient obscurance
      bool tight = mod(uSub, 2.0) > 0.5;
      float R = uAoRadius * (tight ? uAoTight : 1.0) * nearK;
      float rpx = min(R * uProjScale / max(-P.z, 1e-3), 0.16 * uRes.y);
      if (rpx > 1.0) {
        float sum = 0.0;
        float a0 = (b + uSub * 0.61803399) * 6.2831853;
        float jr = fract(b * 7.0 + 0.03125 + uSub * 0.7548777);
        float r2 = R * R;
        float bias = 0.012 * R + 0.0015 * -P.z;
        // (Grade.aoWidth: neighbours nearer than that share of the wide reach count less and less, so a crease narrower
        //  than it, a designed seam, draws no dark line; 0 is the estimator as it was)
        float eps = 0.0001 * r2 + uAoWidth * uAoWidth * uAoRadius * uAoRadius * nearK * nearK;
        for (int i = 0; i < 12; i++) {
          float a = (float(i) + jr) / 12.0;
          float ang = a0 + a * 7.0 * 6.2831853;
          vec2 suv = vUv + vec2(cos(ang), sin(ang)) * (a * rpx) * px;
          if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) continue;
          vec3 v = viewPos(suv) - P;
          float vv = dot(v, v), vn = dot(v, N);
          float f = max(r2 - vv, 0.0);
          // (Grade.aoAngle: a neighbour counts by how far it rises above that slope, so shallow modelling casts nothing;
          //  one straight above the point counts in full, and 0 is the estimator as it was)
          sum += f * f * f * max((vn - bias - uAoAngle * sqrt(vv)) / ((1.0 - uAoAngle) * (eps + vv)), 0.0);
        }
        // (the sum grows as the reach shrinks: x nearK holds a near thing's occlusion at what it would be at the focus plane)
        shade = max(0.0, 1.0 - sum * 5.0 / (r2 * r2 * r2 * 12.0) * uAo * (tight ? 1.5 : 1.0) * nearK);
        shade = mix(1.0, shade, smoothstep(1.0, 3.0, rpx));
        if (keep < 1.0) shade = mix(1.0, shade, keep);
      }
    }

    if (uContact > 0.0 && keep > 0.0) {
      // a short march toward the key light through the depth buffer: what the shadow map's bias leaves lit at a contact
      vec3 L = uLight.w > 0.5 ? normalize(uLight.xyz - P) : normalize(uLight.xyz);
      float facing = dot(N, L);
      if (facing > 0.02) {
        float len = uContactLen * nearK;
        float thick = 0.6 * len + 0.004 * -P.z;
        vec3 O = P + N * (0.003 * -P.z + 0.012 * len);
        float j = fract(b * 5.0 + 0.03125 + uSub * 0.61803399);
        float occ = 0.0;
        for (int i = 0; i < 12; i++) {
          float s = (float(i) + j) / 12.0;
          vec3 Q = O + L * (len * s);
          if (Q.z > -0.001) break;
          vec2 suv = ((Q.xy / uPxy.xy + uPxy.zw * Q.z) / -Q.z) * 0.5 + 0.5;
          if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) break;
          float dz = viewPos(suv).z - Q.z;
          if (dz > 0.0 && dz < thick) { occ = 1.0 - s * s; break; }
        }
        sh = 1.0 - uContact * occ * smoothstep(0.02, 0.25, facing) * keep;
      }
    }
  }
  gl_FragColor = vec4(shade, sh, -P.z, 1.0);
}
`;

/**
 * Grounding, pass 2: the accumulate pass. It averages pass 1 over each 4x4 block (four bilinear taps, kept to the
 * pixel's own surface by depth) and folds it into the sub-frame's colour as it is added to the frame.
 * Hot pixels (lit signs, flames, emissive type) keep their light: the occlusion fades out above uKeep.
 */
export const GROUND_ACCUM_FRAG = /* glsl */ `
uniform sampler2D tSrc, tGround;
uniform float uWeight, uShift, uView;
uniform vec2 uRes;
uniform vec3 uAoTint;
uniform vec2 uKeep;
varying vec2 vUv;
void main(){
  vec3 c = texture2D(tSrc, vUv).rgb;
  if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
  c = clamp(c, 0.0, 64.0);
  vec2 px = 1.0 / uRes;
  vec4 g0 = texture2D(tGround, vUv);
  float tol = 1.0 / (0.02 * g0.z + 0.005);
  vec2 acc = g0.xy * 0.1;
  float ws = 0.1;
  // (the 4x4 block sits half a pixel to one side; uShift swaps the side every sub-frame, so the frame's average is centred)
  for (int i = 0; i < 4; i++) {
    vec2 o = (vec2(float(i - (i / 2) * 2), float(i / 2)) * 2.0 - 1.0 + uShift) * px;
    vec4 g = texture2D(tGround, vUv + o);
    float w = max(0.0, 1.0 - abs(g.z - g0.z) * tol);
    acc += g.xy * w;
    ws += w;
  }
  acc /= ws;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float keep = 1.0 - smoothstep(uKeep.x, uKeep.y, l);
  vec3 m = mix(vec3(1.0), mix(uAoTint, vec3(1.0), acc.x) * acc.y, keep);
  // uView 1: the grounding alone on grey (look-dev: what the option adds, before it meets the picture)
  c = uView > 0.5 ? m * 0.6 : c * m;
  gl_FragColor = vec4(c * uWeight, uWeight);
}
`;

/** the bloom's first downsample with the threshold, the knee and a cap as uniforms (Grade.bloomThreshold, bloomKnee, bloomCap) */
export function bloomDownFrag2(): string {
  let s = patch(BLOOM_DOWN_FRAG, 'uniform float uFirst;', 'uniform float uFirst, uThr, uKnee, uCap;');
  // Grade.bloomCap: a pixel hotter than the cap feeds the bloom as if it were the cap (the picture itself is untouched)
  s = patch(
    s,
    'vec3 s(vec2 o){ return texture2D(tSrc, vUv + o * uTexel).rgb; }',
    'vec3 s(vec2 o){ vec3 c = texture2D(tSrc, vUv + o * uTexel).rgb; float b = max(c.r, max(c.g, c.b)); return b > uCap ? c * (uCap / b) : c; }',
  );
  s = patch(s, 'float knee = 0.45;', 'float knee = uKnee;');
  s = patch(s, 'float soft = clamp(br - 0.8 + knee, 0.0, 2.0*knee);', 'float soft = clamp(br - uThr + knee, 0.0, 2.0*knee);');
  s = patch(s, 'col *= max(soft, br - 0.8) / max(br, 1e-4);', 'col *= max(soft, br - uThr) / max(br, 1e-4);');
  return s;
}

/** the bloom's upsample with a weight per level (Grade.bloomFalloff: wide levels count less, the glow hugs its source) */
export function bloomUpFrag2(): string {
  let s = patch(BLOOM_UP_FRAG, 'uniform float uRadius;', 'uniform float uRadius, uW;');
  s = patch(s, 'gl_FragColor = vec4(c / 16.0, 1.0);', 'gl_FragColor = vec4(c / 16.0 * uW, 1.0);');
  return s;
}

/**
 * The lens fill (Grade.dofFill). The lens is n pinhole views from points spread over the aperture, so anything far out
 * of focus lands as n separate copies. This pass treats each view as its own small aperture: it blurs the sub-frame by
 * the gap between lens points (a disc whose radius is a fixed share of the circle of confusion at each pixel's depth),
 * so the copies melt into one disc while whatever is in focus is passed through untouched. A gather with a fixed
 * spiral turned by the sub-frame only (no per-pixel noise: nothing to stipple or sizzle).
 */
export const LENS_FILL_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform sampler2D tDepth;
uniform float uWeight, uSub, uCoc, uInvFocus, uMaxR;
uniform vec2 uPz, uRes;
varying vec2 vUv;
// this pixel's fill radius in pixels; what wrote no depth (the cleared far plane) is left as it is
float fillR(vec2 uv){
  float d = texture2D(tDepth, uv).x;
  if (d >= 0.9999999) return 0.0;
  float z = uPz.y / (d * 2.0 - 1.0 + uPz.x);
  return min(uCoc * abs(1.0 / max(z, 1e-4) - uInvFocus), uMaxR);
}
void main(){
  vec3 c0 = texture2D(tSrc, vUv).rgb;
  float r0 = fillR(vUv);
  float r = r0;
  float rot = uSub * 2.39996323 + 0.5;
  // a blurred thing in front of this pixel spreads over it: look around for nearer, softer neighbours
  for (int i = 0; i < 12; i++){
    float fi = float(i);
    float dist = uMaxR * (i < 6 ? 0.32 : 0.78);
    float a = fi * 1.04719755 + rot + (i < 6 ? 0.0 : 0.5236);
    float rp = fillR(vUv + vec2(cos(a), sin(a)) * dist / uRes);
    if (rp >= dist * 0.8) r = max(r, rp);
  }
  if (r < 0.6){ gl_FragColor = vec4(c0 * uWeight, uWeight); return; }
  float lod = clamp(log2(max(1.0, r * 0.3)) - 0.5, 0.0, 3.0);
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 28; i++){
    float fi = float(i);
    float dist = sqrt((fi + 0.5) / 28.0) * r;
    float a = fi * 2.39996323 + rot;
    vec2 uv = vUv + vec2(cos(a), sin(a)) * dist / uRes;
    // a neighbour reaches this pixel only if its own disc is that wide (the sharp never smears into the soft)
    float w = clamp(fillR(uv) - dist + 1.0, 0.0, 1.0);
    acc += mix(c0, texture2DLodEXT(tSrc, uv, lod).rgb, w);
  }
  gl_FragColor = vec4(acc / 28.0 * uWeight, uWeight);
}
`;

/** halation's own blur: the thresholded highlights an eighth of the frame across, spread with a tent */
export const HALO_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uRadius;
varying vec2 vUv;
void main(){
  vec2 o = uTexel * uRadius;
  vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
  c += (texture2D(tSrc, vUv + vec2(-o.x, 0.0)).rgb + texture2D(tSrc, vUv + vec2(o.x, 0.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, -o.y)).rgb + texture2D(tSrc, vUv + vec2(0.0, o.y)).rgb) * 2.0;
  c += texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb;
  gl_FragColor = vec4(c / 16.0, 1.0);
}
`;

/**
 * The final pass with the optics options: the film tone curve blended over AgX, halation from its own blur, and grain
 * with a rate, a size, a crossfade and a midtone response. Built from FINAL_FRAG so the CRT, glitch, HUD and grade
 * stay one piece of code; with every option at rest it computes what FINAL_FRAG computes.
 */
export function finalFrag2(): string {
  let s = patch(
    FINAL_FRAG,
    'vec3 toSRGB(vec3 c){',
    /* glsl */ `uniform sampler2D tHalo;
uniform float uFilm, uFilmN, uFilmDesat, uFilmToe, uHalo, uGrainMode, uGrainSeed, uGrainMix, uGrainSize, uGrainMids;
uniform vec3 uHaloTint;
// the film curve: a sigmoid in scene light, x^n / (x^n + k), with mid grey where AgX puts it, a toe that deepens the
// blacks and a long shoulder (diffuse white lands near 0.88 instead of AgX's 0.79; 4x white still isn't clipped)
vec3 filmTone(vec3 c){
  c = max(c, 0.0);
  float L = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // the path to white: a hot saturated source keeps its colour at its edge and burns white in its core
  float over = max(c.r, max(c.g, c.b));
  c = mix(c, vec3(L), uFilmDesat * smoothstep(1.0, 8.0, over));
  vec3 t = c * (1.0 / 0.18);
  vec3 e = vec3(uFilmN);
  // Grade.filmToe: below mid grey the contrast eases toward 1, channel by channel, so warm mid-darks (toasted browns)
  // keep their colour and depth instead of burning; mid grey and everything above it are as they were
  if (uFilmToe > 0.0) e = mix(vec3(mix(uFilmN, 1.0, uFilmToe)), e, smoothstep(0.0, 1.0, t));
  vec3 x = pow(t, e);
  float xw = pow(16.0 / 0.18, uFilmN);
  return x / (x + 3.662) * ((xw + 3.662) / xw);
}
float ghash(vec2 p, float seed){ return ihash(uvec2(ivec2(p) + 65536) + uvec2(uint(seed) * 7919u, uint(seed) * 23757u + 11u)); }
// grain cells of any size, soft at the cell edges, one pattern per seed
float grainAt(vec2 p, float seed){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = ghash(i, seed), b = ghash(i + vec2(1.0, 0.0), seed), c = ghash(i + vec2(0.0, 1.0), seed), d = ghash(i + vec2(1.0, 1.0), seed);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y) - 0.5;
}
vec3 toSRGB(vec3 c){`,
  );
  s = patch(
    s,
    'col += bloom * vec3(1.0, 0.28, 0.12) * uHalation * 0.6;',
    'col += bloom * vec3(1.0, 0.28, 0.12) * uHalation * 0.6;\n  if(uHalo > 0.0) col += texture2D(tHalo, uv).rgb * uHaloTint * uHalo;',
  );
  s = patch(s, 'col = agx(col);', 'col = uFilm > 0.0 ? mix(agx(col), filmTone(col), uFilm) : agx(col);');
  const grain = /* glsl */ `  uvec2 fc = uvec2(gl_FragCoord.xy);
  uint sd = uint(uSeed) * 7919u;
  float g = ihash(fc + uvec2(sd, sd * 3u)) - 0.5;
  g += ihash(fc / 2u + uvec2(sd * 5u + 11u, sd)) - 0.5;
  s += g * uGrain * (0.35 + 0.65 * (1.0 - dot(s, vec3(0.333))));`;
  s = patch(
    s,
    grain,
    /* glsl */ `  if(uGrainMode < 0.5){
${grain}
  } else {
    vec2 gp = (gl_FragCoord.xy - 0.5) / max(uGrainSize, 0.5);
    float g = grainAt(gp, uGrainSeed) + grainAt(gp * 0.5 + 19.0, uGrainSeed + 101.0);
    if(uGrainMix > 0.0){
      // the crossfade between one pattern and the next keeps the grain's strength (cos/sin weights): it breathes, it doesn't pop
      float g2 = grainAt(gp, uGrainSeed + 1.0) + grainAt(gp * 0.5 + 19.0, uGrainSeed + 102.0);
      g = g * cos(uGrainMix * 1.5707963) + g2 * sin(uGrainMix * 1.5707963);
    }
    float gy = dot(s, vec3(0.333));
    s += g * uGrain * mix(0.35 + 0.65 * (1.0 - gy), 0.15 + 3.4 * gy * (1.0 - gy), uGrainMids);
  }`,
  );
  return s;
}
