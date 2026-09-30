import type { Stage } from '../stage.ts';

// ORGANISM: a raymarched signed-distance sculpture rendered as an engraving.
// Two passes from one shader:
//   mode 0 (ink):  hatch lines that wrap the 3D form + silhouette, in `ink` color
//   mode 1 (glow): emissive veins + rim light (premultiplied, for additive glow)
// Everything is driven by uniforms (time, growth, pulse, rotation), so it is a
// pure function of time like the rest of the engine.

const VS = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.,1.); }`;

const FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform vec2 uRes; uniform float uT, uGrow, uPulse, uMode, uHatch, uArms, uFold;
uniform vec3 uInk, uGlow; uniform mat3 uRot; uniform float uZoom, uGlowGain; uniform vec2 uOff;

float smin(float a, float b, float k){ float h = clamp(0.5+0.5*(b-a)/k, 0., 1.); return mix(b, a, h) - k*h*(1.-h); }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }

vec3 armDir(float i){
  float a = i*2.39996; float z = 1.0 - (i+0.5)/uArms*2.0; float r = sqrt(1.0-z*z);
  return normalize(vec3(cos(a)*r, z, sin(a)*r));
}

float map(vec3 p){
  p = uRot*p;
  float t = uT;
  float wob = sin(p.x*3.1+t*0.9)*sin(p.y*2.7-t*0.7)*sin(p.z*3.3+t*0.5);
  float fold = sin(p.x*9.0+sin(p.y*7.0+t))*sin(p.y*8.0+sin(p.z*6.0-t))*sin(p.z*9.0+sin(p.x*5.0));
  float r = 0.62 + 0.1*wob + uPulse*0.05 + uGrow*0.08;
  float d = length(p) - r + fold*0.035*uFold;
  // tendrils: curved arms that grow out
  for(int k=0;k<14;k++){
    float i = float(k);
    if(i>=uArms) break;
    vec3 dir = armDir(i);
    float L = (0.25 + 0.95*uGrow) * (0.7 + 0.3*sin(i*1.7));
    vec3 side = normalize(cross(dir, vec3(0.31,0.93,0.17)));
    vec3 a = dir*0.4;
    vec3 m = dir*(0.4+L*0.55) + side*0.18*sin(t*0.8+i);
    vec3 b = dir*(0.4+L) + side*0.3*sin(t*0.6+i*2.0);
    float rr = 0.085*(1.0-0.4*uGrow*0.0);
    d = smin(d, sdCapsule(p, a, m, rr), 0.12);
    d = smin(d, sdCapsule(p, m, b, rr*0.55), 0.08);
    // a fork
    vec3 c2 = m + normalize(cross(dir, side))*0.35*L + dir*0.2*L;
    d = smin(d, sdCapsule(p, m, c2, rr*0.45), 0.06);
  }
  return d;
}

vec3 calcN(vec3 p){
  vec2 e = vec2(0.0015, 0.);
  return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx)));
}

void main(){
  vec2 uv = (vUv - 0.5) * vec2(uRes.x/uRes.y, 1.0);
  uv = uv/uZoom - uOff;
  vec3 ro = vec3(0., 0., 3.2);
  vec3 rd = normalize(vec3(uv, -1.9));
  float t = 0.; float d; bool hit = false; float minD = 1e9; float tMin = 0.;
  for(int i=0;i<96;i++){
    vec3 p = ro + rd*t;
    d = map(p);
    if(d < minD){ minD = d; tMin = t; }
    if(d < 0.0012){ hit = true; break; }
    t += d*0.85;
    if(t > 7.0) break;
  }
  if(!hit){
    // glow halo around the silhouette in the glow pass
    if(uMode > 0.5){ float h = exp(-minD*22.0)*0.12*uGlowGain; o = vec4(uGlow*h, h); }
    else o = vec4(0.);
    return;
  }
  vec3 p = ro + rd*t;
  vec3 n = calcN(p);
  vec3 L = normalize(vec3(-0.5, 0.7, 0.6));
  float dif = clamp(dot(n, L), 0., 1.);
  float fres = pow(1.0 - clamp(dot(n, -rd), 0., 1.), 2.2);
  vec3 q = uRot*p;
  if(uMode < 0.5){
    // engraving: two families of stripes wrapping the form, thickness by shade
    float shade = 1.0 - dif*0.9;
    float f1 = abs(fract(q.y*uHatch + 0.15*sin(q.x*4.0)) - 0.5)*2.0;
    float f2 = abs(fract((q.x+q.z)*uHatch*0.8) - 0.5)*2.0;
    float w1 = mix(0.06, 0.62, shade);
    float line = smoothstep(w1, w1-0.18, f1);
    float line2 = shade > 0.55 ? smoothstep(w1*0.7, w1*0.7-0.2, f2) : 0.0;
    float sil = smoothstep(0.55, 0.9, fres);
    float a = clamp(max(max(line, line2*0.85), sil), 0., 1.);
    o = vec4(uInk*a, a);
  } else {
    // emissive veins along curvature ridges + rim light
    float vein = pow(abs(sin(q.x*7.0+sin(q.y*5.0+uT))*sin(q.y*6.0+sin(q.z*4.0-uT*1.3))), 8.0);
    float e = (vein*(0.14+uPulse*0.55) + fres*0.32) * uGlowGain;
    o = vec4(uGlow*e, clamp(e,0.,1.));
  }
}`;

export interface OrganismParams {
  t: number;
  grow: number;
  pulse: number;
  rotY: number;
  rotX: number;
  arms?: number;
  fold?: number;
  hatch?: number;
  zoom?: number;
  offX?: number;
  offY?: number;
  glowGain?: number;
  ink: [number, number, number];
  glow: [number, number, number];
}

export class Organism {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private loc = new Map<string, WebGLUniformLocation | null>();
  scale = 0.6;

  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true, antialias: false });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    const mk = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'sdf shader');
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, mk(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'sdf link');
    this.prog = p;
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  private u(name: string) {
    if (!this.loc.has(name)) this.loc.set(name, this.gl.getUniformLocation(this.prog, name));
    return this.loc.get(name)!;
  }

  /**
   * Render into the stage's ink and glow layers, filling the rect (x,y,w,h)
   * in design units.
   */
  draw(s: Stage, P: OrganismParams, rect: { x: number; y: number; w: number; h: number }, alpha = 1, layers: { ink?: boolean; glow?: boolean } = { ink: true, glow: true }) {
    const gl = this.gl;
    const pw = Math.max(2, Math.round(rect.w * s.scale * this.scale));
    const ph = Math.max(2, Math.round(rect.h * s.scale * this.scale));
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    gl.viewport(0, 0, pw, ph);
    gl.useProgram(this.prog);
    const cy = Math.cos(P.rotY),
      sy = Math.sin(P.rotY),
      cx = Math.cos(P.rotX),
      sx = Math.sin(P.rotX);
    // R = Rx * Ry (column-major)
    const R = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
    gl.uniformMatrix3fv(this.u('uRot'), false, R);
    gl.uniform2f(this.u('uRes'), pw, ph);
    gl.uniform1f(this.u('uT'), P.t);
    gl.uniform1f(this.u('uGrow'), P.grow);
    gl.uniform1f(this.u('uPulse'), P.pulse);
    gl.uniform1f(this.u('uArms'), P.arms ?? 12);
    gl.uniform1f(this.u('uFold'), P.fold ?? 1);
    gl.uniform1f(this.u('uHatch'), P.hatch ?? 26);
    gl.uniform1f(this.u('uZoom'), P.zoom ?? 1);
    gl.uniform2f(this.u('uOff'), P.offX ?? 0, P.offY ?? 0);
    gl.uniform1f(this.u('uGlowGain'), P.glowGain ?? 1);
    gl.uniform3fv(this.u('uInk'), P.ink);
    gl.uniform3fv(this.u('uGlow'), P.glow);
    const blit = (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.drawImage(this.canvas, rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
    };
    if (layers.ink !== false) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(this.u('uMode'), 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      blit(s.ink.ctx);
    }
    if (layers.glow !== false) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(this.u('uMode'), 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      blit(s.glow.ctx);
    }
  }
}
