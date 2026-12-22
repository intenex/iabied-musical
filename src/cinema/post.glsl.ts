// Post-processing shaders for the Cinema renderer.

export const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const ACCUM_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform float uWeight;
varying vec2 vUv;
void main(){
  vec3 c = texture2D(tSrc, vUv).rgb;
  // one bad pixel (Inf/NaN from a wild interpolant on an edge-on triangle)
  // must never poison the accumulation and bloom chain into black blocks
  if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
  gl_FragColor = vec4(clamp(c, 0.0, 64.0) * uWeight, uWeight);
}
`;

// 13-tap "Call of Duty" downsample; the first pass applies a soft knee and
// Karis average so single hot pixels don't flicker
export const BLOOM_DOWN_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst;
varying vec2 vUv;
vec3 s(vec2 o){ return texture2D(tSrc, vUv + o * uTexel).rgb; }
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 karis(vec3 c){ return c / (1.0 + luma(c)); }
void main(){
  vec3 a=s(vec2(-2,2)), b=s(vec2(0,2)), c=s(vec2(2,2));
  vec3 d=s(vec2(-2,0)), e=s(vec2(0,0)), f=s(vec2(2,0));
  vec3 g=s(vec2(-2,-2)), h=s(vec2(0,-2)), i=s(vec2(2,-2));
  vec3 j=s(vec2(-1,1)), k=s(vec2(1,1)), l=s(vec2(-1,-1)), m=s(vec2(1,-1));
  vec3 col;
  if(uFirst > 0.5){
    vec3 g0=(a+b+d+e)*0.25, g1=(b+c+e+f)*0.25, g2=(d+e+g+h)*0.25, g3=(e+f+h+i)*0.25, g4=(j+k+l+m)*0.25;
    float w0=1.0/(1.0+luma(g0)), w1=1.0/(1.0+luma(g1)), w2=1.0/(1.0+luma(g2)), w3=1.0/(1.0+luma(g3)), w4=1.0/(1.0+luma(g4));
    col = (g0*w0*0.125 + g1*w1*0.125 + g2*w2*0.125 + g3*w3*0.125 + g4*w4*0.5) / (w0*0.125+w1*0.125+w2*0.125+w3*0.125+w4*0.5);
    // soft threshold: only energy above ~0.8 blooms
    float br = max(col.r, max(col.g, col.b));
    float knee = 0.45;
    float soft = clamp(br - 0.8 + knee, 0.0, 2.0*knee); soft = soft*soft/(4.0*knee + 1e-4);
    col *= max(soft, br - 0.8) / max(br, 1e-4);
  } else {
    col = e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125;
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

export const BLOOM_UP_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uRadius;
varying vec2 vUv;
void main(){
  vec2 o = uTexel * uRadius;
  vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
  c += texture2D(tSrc, vUv + vec2(-o.x, 0.0)).rgb * 2.0;
  c += texture2D(tSrc, vUv + vec2( o.x, 0.0)).rgb * 2.0;
  c += texture2D(tSrc, vUv + vec2(0.0, -o.y)).rgb * 2.0;
  c += texture2D(tSrc, vUv + vec2(0.0,  o.y)).rgb * 2.0;
  c += texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb;
  c += texture2D(tSrc, vUv + vec2( o.x, -o.y)).rgb;
  c += texture2D(tSrc, vUv + vec2(-o.x,  o.y)).rgb;
  c += texture2D(tSrc, vUv + vec2( o.x,  o.y)).rgb;
  gl_FragColor = vec4(c / 16.0, 1.0);
}
`;

export const FINAL_FRAG = /* glsl */ `
uniform sampler2D tAccum, tBloom, tHud, tPlate; uniform float uPlate;
uniform vec2 uRes; uniform float uTime, uSeed;
uniform float uExposure, uBloom, uHalation, uVignette, uAberr, uGrain, uSat, uContrast, uFlash, uFlashUnder, uFade, uGlitch, uCrt, uScan;
uniform vec3 uLift, uGamma, uGain, uFlashColor;
varying vec2 vUv;

// integer hash (a fract-based hash on integer pixel coordinates repeats every few pixels)
float ihash(uvec2 q){
  q = q * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  n ^= n >> 16; n *= 2246822519u; n ^= n >> 13;
  return float(n) * (1.0/4294967296.0);
}
float hash(vec2 p){ return ihash(uvec2(ivec2(floor(p)) + 65536)); }

// AgX-style filmic curve (Troy Sobotka's AgX, minimal fit)
vec3 agxContrast(vec3 x){ vec3 x2=x*x, x4=x2*x2; return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
vec3 agx(vec3 c){
  const mat3 inM = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                        0.0784335999999992, 0.878468636469772, 0.0784336,
                        0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 outM = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                         -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                         -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  c = inM * max(c, 0.0);
  c = clamp(log2(c + 1e-10), -12.47393, 4.026069);
  c = (c + 12.47393) / 16.49999;
  c = agxContrast(c);
  c = outM * c;
  return pow(max(c, 0.0), vec3(2.2));
}
vec3 toSRGB(vec3 c){ return mix(12.92*c, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }

void main(){
  vec2 uv = vUv;
  // CRT tube face: barrel-distort the whole frame (the HUD too) and mask outside a rounded tube
  float tube = 1.0;
  vec2 hudUv = vUv;
  if(uCrt > 0.0){
    float asp = uRes.x / uRes.y;
    vec2 c = uv - 0.5;
    vec2 ca2 = c * vec2(asp, 1.0);
    float rr = dot(ca2, ca2) / (0.25 * (asp * asp + 1.0));
    uv = 0.5 + c * (1.0 + 0.24 * uCrt * rr);
    hudUv = uv;
    vec2 q = (uv - 0.5) * vec2(asp, 1.0);
    vec2 half_ = vec2(0.5 * asp, 0.5);
    float rad = 0.075 * uCrt;
    float sd = length(max(abs(q) - half_ + rad, 0.0)) - rad;
    float px = 1.5 / uRes.y;
    tube = 1.0 - smoothstep(-px, px, sd);
    tube *= mix(1.0, smoothstep(0.0, 0.09, -sd), uCrt * 0.55);
  }
  // glitch: horizontal tearing bands
  if(uGlitch > 0.0){
    float band = floor(uv.y * 38.0 + uSeed * 7.0);
    float r = hash(vec2(band, uSeed));
    if(r < uGlitch * 0.35) uv.x += (hash(vec2(band, uSeed + 3.0)) - 0.5) * 0.08 * uGlitch;
  }
  vec2 d = uv - 0.5;
  float r2 = dot(d, d);
  // radial chromatic aberration (lens), stronger at the edges
  vec2 ca = d * r2 * uAberr * 0.012;
  vec3 col;
  col.r = texture2D(tAccum, uv - ca).r;
  col.g = texture2D(tAccum, uv).g;
  col.b = texture2D(tAccum, uv + ca).b;
  vec3 bloom = texture2D(tBloom, uv).rgb;
  col += bloom * uBloom;
  // halation: film's red glow around hot edges
  col += bloom * vec3(1.0, 0.28, 0.12) * uHalation * 0.6;
  col *= uExposure;
  col = agx(col);
  // grade: lift / gamma / gain, contrast about mid grey, saturation
  col = uGain * (col + uLift * (1.0 - col));
  col = pow(max(col, 0.0), 1.0 / uGamma);
  col = (col - 0.18) * uContrast + 0.18;
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat);
  // vignette (optical falloff)
  col *= mix(1.0, smoothstep(1.05, 0.25, length(d * vec2(uRes.x / uRes.y, 1.0)) * 0.9), uVignette);
  col = clamp(col, 0.0, 1.0);
  vec3 s = toSRGB(col);
  // a finished picture (Cinema.plate): shown as it is, with whatever light the frame drew laid over it
  if(uPlate > 0.5) s = 1.0 - (1.0 - texture2D(tPlate, vec2(uv.x, 1.0 - uv.y)).rgb) * (1.0 - s);
  // flash under the HUD (keeps lyrics legible through a whiteout)
  s = mix(s, uFlashColor, clamp(uFlashUnder, 0.0, 1.0));
  // HUD over the image (straight alpha from the canvas)
  vec4 hud = texture2D(tHud, hudUv);
  s = mix(s, hud.rgb, hud.a);
  // CRT: tube mask, raster lines and a faint phosphor triad
  s *= tube;
  if(uScan > 0.0){
    float line = 0.5 + 0.5 * cos(6.2831853 * gl_FragCoord.y / 3.0);
    s *= 1.0 - uScan * 0.38 * line;
    int col3 = int(mod(gl_FragCoord.x, 3.0));
    vec3 triad = col3 == 0 ? vec3(1.0, 0.82, 0.82) : col3 == 1 ? vec3(0.82, 1.0, 0.82) : vec3(0.82, 0.82, 1.0);
    s *= mix(vec3(1.0), triad, uScan * 0.5);
  }
  // flash / fade
  s = mix(s, uFlashColor, clamp(uFlash, 0.0, 1.0));
  s *= 1.0 - clamp(uFade, 0.0, 1.0);
  // grain: luminance-weighted, refreshed 12x a second
  uvec2 fc = uvec2(gl_FragCoord.xy);
  uint sd = uint(uSeed) * 7919u;
  float g = ihash(fc + uvec2(sd, sd * 3u)) - 0.5;
  g += ihash(fc / 2u + uvec2(sd * 5u + 11u, sd)) - 0.5;
  s += g * uGrain * (0.35 + 0.65 * (1.0 - dot(s, vec3(0.333))));
  gl_FragColor = vec4(s, 1.0);
}
`;
