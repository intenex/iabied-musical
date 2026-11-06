/**
 * THE SCAN'S PICTURE (br-ui.ts SCAN, sweep 8; it was a thin line drawing of a body): a quiet full-body X-ray, computed
 * once at load in its own small WebGL context and handed back as a canvas. An X-ray is how much stuff a ray passes
 * through, so everything here is a thickness: soft tissue a dim veil, each bone a tube whose walls are denser than its
 * core (so it shows bright edges, as real film does). No features on the head: the marks stay off the face, and a skull
 * would be a shock this film doesn't want.
 *
 * The figure's units are those of the old outline: `s` = a tenth of the figure's height, x across from the body's
 * axis, y down from the top of the head, so MARKS in br-ui.ts still land on it.
 */

export const XRAY = {
  /** soft tissue's brightness, the bones' brightness, the film's base fog */
  soft: 0.16,
  bone: 0.95,
  fog: 0.02,
  /** the film's colours: unexposed, exposed (linear-ish sRGB, the drain greys them with everything else) */
  dark: [0.018, 0.028, 0.045],
  light: [0.82, 0.93, 1.0],
};

const FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uRes;      // canvas px
uniform vec4 uMap;      // figure units: x0, y0, width, height of the canvas
uniform float uKSoft, uKBone, uFog;
uniform vec3 uDark, uLight;
out vec4 o;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0.0, 1.0); return length(pa - ba*h); }
float chord(float d, float r){ return sqrt(max(r*r - d*d, 0.0))/r; }
// a limb's soft tissue: a tube's thickness, 0..1
float tube(vec2 p, vec2 a, vec2 b, float r){ return chord(seg(p, a, b), r); }
// a long bone: dense walls, a lighter core
float bone(vec2 p, vec2 a, vec2 b, float r){ float d = seg(p, a, b); return chord(d, r) - 0.62*chord(d, r*0.66); }
float ell(vec2 p, vec2 c, vec2 r){ vec2 q = (p - c)/r; return sqrt(max(1.0 - dot(q, q), 0.0)); }
float ring(vec2 p, vec2 c, vec2 r, float inner){ return ell(p, c, r) - 0.8*ell(p, c, r*inner); }

float soft(vec2 p){
  vec2 m = vec2(abs(p.x), p.y);
  float s = 0.0;
   s = max(s, 0.7*ell(p, vec2(0.0, 0.75), vec2(0.62, 0.78)));            // head
  s = max(s, 0.7*tube(p, vec2(0.0, 1.4), vec2(0.0, 2.05), 0.27));        // neck
  s = max(s, ell(p, vec2(0.0, 3.55), vec2(1.2, 2.15)));                  // torso
  s = max(s, 0.85*ell(m, vec2(1.0, 2.3), vec2(0.6, 0.52)));              // shoulders
  s = max(s, 0.95*ell(p, vec2(0.0, 5.05), vec2(1.08, 0.85)));            // hips
  s = max(s, 0.75*tube(m, vec2(1.46, 2.35), vec2(1.6, 3.9), 0.3));       // upper arm
  s = max(s, 0.65*tube(m, vec2(1.6, 3.9), vec2(1.72, 5.2), 0.235));      // forearm
  s = max(s, 0.55*tube(m, vec2(1.72, 5.2), vec2(1.77, 5.85), 0.17));     // hand
  s = max(s, 0.9*tube(m, vec2(0.56, 5.3), vec2(0.6, 7.55), 0.46));       // thigh
  s = max(s, 0.72*tube(m, vec2(0.6, 7.55), vec2(0.62, 9.4), 0.3));       // shin
  s = max(s, 0.55*tube(m, vec2(0.62, 9.4), vec2(0.72, 9.85), 0.19));     // foot
  return s;
}

float bones(vec2 p){
  vec2 m = vec2(abs(p.x), p.y);
  float b = 0.0;
  // the cranium, a soft shell (no face)
  b += 0.42*ring(p, vec2(0.0, 0.7), vec2(0.54, 0.66), 0.9);
  // the spine: vertebrae with dark discs between them, wider toward the hips
  {
    float y = p.y - 1.55;
    float n = clamp(floor(y/0.155), 0.0, 22.0);
    float cy = 1.55 + (n + 0.5)*0.155;
    float hw = 0.075 + 0.055*(n/22.0);
    vec2 q = vec2(p.x, p.y - cy);
    float d = length(max(abs(q) - vec2(hw, 0.055), 0.0));
    if (y > -0.05 && y < 3.6) b += 0.85*(1.0 - smoothstep(0.0, 0.035, d)) * (0.65 + 0.35*chord(p.x, hw + 0.03));
  }
  // the ribs: each runs out from the spine, round the side and down
  for (int k = 0; k < 11; k++){
    float f = float(k);
    float y0 = 2.14 + f*0.235;
    float out_ = 0.72 + 0.36*sin(min(f + 1.5, 7.0)*0.42);
    vec2 a = vec2(0.13, y0);
    vec2 c = vec2(out_, y0 + 0.02);
    vec2 e = vec2(out_*0.72, y0 + 0.62);
    vec2 last = a;
    for (int i = 1; i <= 6; i++){
      float u = float(i)/6.0;
      vec2 q = mix(mix(a, c, u), mix(c, e, u), u);
      b += 0.34*(u < 0.2 ? 0.8 : 1.0)*bone(m, last, q, 0.05 - 0.012*u);
      last = q;
    }
  }
  // collarbones, shoulder blades
  b += 0.8*bone(m, vec2(0.1, 2.02), vec2(1.08, 1.86), 0.06);
  b += 0.2*ell(m, vec2(0.86, 2.7), vec2(0.34, 0.55));
  // arms
  b += 0.95*bone(m, vec2(1.43, 2.2), vec2(1.57, 3.86), 0.095);
  b += 0.5*ell(m, vec2(1.4, 2.16), vec2(0.15, 0.16));
  b += 0.75*bone(m, vec2(1.55, 3.96), vec2(1.67, 5.1), 0.048);
  b += 0.75*bone(m, vec2(1.65, 3.96), vec2(1.77, 5.1), 0.042);
  for (int i = 0; i < 4; i++){ float f = float(i)*0.05; b += 0.45*bone(m, vec2(1.66 + f, 5.24), vec2(1.68 + f*1.4, 5.76), 0.019); }
  // the pelvis
  b += 0.8*ring(m, vec2(0.56, 4.92), vec2(0.42, 0.44), 0.8);
  b += 0.6*ell(p, vec2(0.0, 5.0), vec2(0.2, 0.3));
  b += 0.55*ring(m, vec2(0.28, 5.62), vec2(0.2, 0.15), 0.62);
  // legs
  b += 0.5*ell(m, vec2(0.43, 5.32), vec2(0.15, 0.15));
  b += 1.0*bone(m, vec2(0.52, 5.42), vec2(0.58, 7.42), 0.125);
  b += 0.4*ell(m, vec2(0.58, 7.55), vec2(0.16, 0.13));
  b += 0.9*bone(m, vec2(0.55, 7.68), vec2(0.58, 9.38), 0.082);
  b += 0.6*bone(m, vec2(0.73, 7.68), vec2(0.75, 9.38), 0.038);
  for (int i = 0; i < 4; i++){ float f = float(i)*0.05; b += 0.4*bone(m, vec2(0.58 + f, 9.5), vec2(0.62 + f*1.4, 9.92), 0.02); }
  return b;
}

void main(){
  vec2 uv = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y)/uRes;
  vec2 p = uMap.xy + uv*uMap.zw;
  float s = soft(p);
  float b = bones(p);
  float v = uFog + uKSoft*s*(0.86 + 0.14*sin(p.y*1.3 + 0.6)) + uKBone*b*(0.3 + 0.7*smoothstep(0.0, 0.7, s + 0.25));
  v *= 0.94 + 0.06*hash(floor(gl_FragCoord.xy/2.0));
  // the film's response: a soft toe and shoulder
  v = 1.0 - exp(-1.5*max(v, 0.0));
  o = vec4(mix(uDark, uLight, v), 1.0);
}`;

const VERT = /* glsl */ `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }`;

let cached: HTMLCanvasElement | null = null;

/** the picture for a thumbnail `w` × `h` (px), in which the figure's top is `top` px down and `s` px make one figure
 *  unit, centred across; rendered once */
export function xrayCanvas(w: number, h: number, top: number, s: number): HTMLCanvasElement {
  if (cached) return cached;
  const gl3 = document.createElement('canvas');
  gl3.width = w;
  gl3.height = h;
  const gl = gl3.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }) as WebGL2RenderingContext;
  const sh = (type: number, src: string) => {
    const o = gl.createShader(type)!;
    gl.shaderSource(o, src);
    gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('xray shader: ' + gl.getShaderInfoLog(o));
    return o;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('xray program: ' + gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  gl.uniform2f(U('uRes'), w, h);
  gl.uniform4f(U('uMap'), -w / 2 / s, -top / s, w / s, h / s);
  gl.uniform1f(U('uKSoft'), XRAY.soft);
  gl.uniform1f(U('uKBone'), XRAY.bone);
  gl.uniform1f(U('uFog'), XRAY.fog);
  gl.uniform3fv(U('uDark'), XRAY.dark);
  gl.uniform3fv(U('uLight'), XRAY.light);
  gl.bindVertexArray(gl.createVertexArray());
  gl.viewport(0, 0, w, h);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.finish();
  // onto a plain 2D canvas, so the GL context can go
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  out.getContext('2d')!.drawImage(gl3, 0, 0);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  cached = out;
  return out;
}
