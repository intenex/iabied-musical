// WebGL2 compositor: turns three 2D layers into a printed/lit frame.
//
//   ink  : everything printed on the sheet (ink on paper, or light ink on night stock)
//   glow : emitted light (Cherenkov). Added, bloomed, tone-mapped
//   hud  : crisp overlay (annotations, UI). Composited last, gets grain only
//
// The paper itself is procedural (fibres, mottling, tooth) so there is no
// texture asset to load and it re-renders at any resolution.

export interface PostParams {
  paper: [number, number, number];
  /** how strongly the paper texture shows (0..1) */
  paperTex: number;
  /** ink printing imperfection (0..1) */
  inkGrit: number;
  glowGain: number;
  bloom: number;
  bloomRadius: number;
  exposure: number;
  grain: number;
  vignette: number;
  aberration: number;
  weave: number;
  glitch: number;
  /** 0 = paper (cyanotype light), 1 = night stock (emitted light) */
  night: number;
  /** flash to white (0..1) */
  flash: number;
  /** fade to black (0..1) */
  fade: number;
  /** tint added to shadows (0..1 rgb) */
  lift: [number, number, number];
  seed: number;
  time: number;
}

export const defaultPost = (): PostParams => ({
  paper: [0.925, 0.902, 0.847],
  paperTex: 1,
  inkGrit: 0.6,
  glowGain: 1,
  bloom: 0.9,
  bloomRadius: 1,
  exposure: 1,
  grain: 0.06,
  vignette: 0.2,
  aberration: 0.0,
  weave: 0.4,
  glitch: 0,
  night: 0,
  flash: 0,
  fade: 0,
  lift: [0, 0, 0],
  seed: 0,
  time: 0,
});

const VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.,1.); }`;

const DOWN = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uTex; uniform vec2 uTexel; uniform float uThresh;
void main(){
  vec2 d = uTexel*0.5;
  vec4 s = texture(uTex, vUv)*4.0;
  s += texture(uTex, vUv-d); s += texture(uTex, vUv+d);
  s += texture(uTex, vUv+vec2(d.x,-d.y)); s += texture(uTex, vUv+vec2(-d.x,d.y));
  s /= 8.0;
  if(uThresh>0.){ float l = max(max(s.r,s.g),s.b); s.rgb *= smoothstep(uThresh, uThresh+0.2, l); }
  o = s;
}`;

const UP = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uTex; uniform vec2 uTexel; uniform float uRadius;
void main(){
  vec2 d = uTexel*0.5*uRadius;
  vec4 s = texture(uTex, vUv+vec2(-d.x*2.,0.));
  s += texture(uTex, vUv+vec2(-d.x,d.y))*2.;
  s += texture(uTex, vUv+vec2(0.,d.y*2.));
  s += texture(uTex, vUv+vec2(d.x,d.y))*2.;
  s += texture(uTex, vUv+vec2(d.x*2.,0.));
  s += texture(uTex, vUv+vec2(d.x,-d.y))*2.;
  s += texture(uTex, vUv+vec2(0.,-d.y*2.));
  s += texture(uTex, vUv+vec2(-d.x,-d.y))*2.;
  o = s/12.;
}`;

const COMPOSE = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uInk, uGlow, uHud, uBloom;
uniform vec2 uRes;
uniform vec3 uPaper, uLift;
uniform float uNight, uPaperTex, uInkGrit, uGlowGain, uBloomAmt, uExposure, uGrain, uVignette, uAberr, uGlitch, uFlash, uFade, uTime, uSeed;
uniform vec2 uWeave;

float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  float a=h21(i), b=h21(i+vec2(1,0)), c=h21(i+vec2(0,1)), d=h21(i+vec2(1,1));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*vnoise(p); p*=2.03; a*=.5; } return s; }

// identity below the knee, smooth shoulder above: paper keeps its true color,
// only light above paper-white gets compressed
vec3 shoulder(vec3 x){ const float k=0.82; vec3 o;
  for(int i=0;i<3;i++){ float v=x[i]; o[i] = v<k ? v : k + (1.-k)*(1.-exp(-(v-k)/(1.-k))); } return o; }
float fiber(vec2 p, float ang){ vec2 d = vec2(cos(ang), sin(ang)); vec2 q = vec2(dot(p,d), dot(p, vec2(-d.y,d.x))); return vnoise(vec2(q.x*2.0, q.y*55.0)); }

void main(){
  vec2 uv = vUv + uWeave;
  vec2 px = uv*uRes;
  // glitch: horizontal slice displacement
  if(uGlitch>0.){
    float row = floor(px.y/ (6. + 40.*h21(vec2(floor(uTime*24.),uSeed))));
    float g = step(1.-uGlitch*0.35, h21(vec2(row, floor(uTime*30.)+uSeed)));
    uv.x += g*(h21(vec2(row*1.7, floor(uTime*30.)))-.5)*0.12*uGlitch;
  }
  float ar = uRes.x/uRes.y;
  vec2 pp = vec2(uv.x*ar, uv.y);
  // ---- paper
  float big = fbm(pp*2.2);
  float mid = fbm(pp*14.0 + 7.1);
  float fib = fiber(pp*38.0, 0.35) * 0.5 + fiber(pp*41.0 + 3.1, 2.1) * 0.5;
  float tooth = vnoise(px*0.55) * 0.6 + h21(floor(px*0.8)) * 0.4;
  float paperMod = 1.0 + uPaperTex*( (big-.5)*0.055 + (mid-.5)*0.03 + (fib-.5)*0.022 + (tooth-.5)*0.028 );
  vec3 col = uPaper * paperMod;
  // faint warm/cool mottling, like real stock
  col *= 1.0 + uPaperTex*(vec3(0.012,0.004,-0.01)*(big-.5)*2.0);
  // ---- ink (premultiplied)
  vec2 ca = (uv-.5)*uAberr*0.004;
  vec4 ink = texture(uInk, uv);
  if(uAberr>0.){ ink.r = texture(uInk, uv+ca).r; ink.b = texture(uInk, uv-ca).b; }
  float grit = mix(1.0, 0.82 + 0.3*vnoise(px*0.9) , uInkGrit*0.5) * mix(1.0, smoothstep(0.15,0.6,fbm(pp*60.)+.25), uInkGrit*0.35);
  float ia = clamp(ink.a*grit, 0., 1.);
  vec3 inkRGB = ink.a>0.0001 ? ink.rgb/ink.a : vec3(0.);
  col = mix(col, inkRGB, ia);
  // ---- light
  vec3 glow = texture(uGlow, uv).rgb;
  if(uAberr>0.){ glow.r = texture(uGlow, uv+ca*1.5).r; glow.b = texture(uGlow, uv-ca*1.5).b; }
  vec3 bloom = texture(uBloom, uv).rgb;
  vec3 light = glow*uGlowGain + bloom*uBloomAmt;
  // on night stock light is emitted (additive). On paper it behaves like a
  // cyanotype: light develops the sheet toward Prussian blue, cores stay pale.
  float Lmax = max(light.r, max(light.g, light.b));
  vec3 hue = light / max(1e-4, Lmax);
  float dev = 1.0 - exp(-Lmax*1.6);
  vec3 prussian = vec3(0.06, 0.16, 0.52);
  vec3 cyan = mix(col, mix(prussian, vec3(0.78,0.86,1.0), smoothstep(0.55,1.0,hue.r)), dev*0.92);
  cyan += light*0.18;
  vec3 emit = col + light;
  col = mix(cyan, emit, uNight);
  col += uLift*(1.0-col);
  col = shoulder(col*uExposure);
  // ---- hud (premultiplied)
  vec4 hud = texture(uHud, uv);
  col = col*(1.0-hud.a) + hud.rgb;
  // ---- finishing
  vec2 vc = vUv-.5; vc.x *= ar*0.8;
  float vg = uVignette*smoothstep(0.3, 1.1, length(vc)*1.35);
  col *= 1.0 - vg*vec3(0.92, 1.0, 1.08);
  float lum = dot(col, vec3(.299,.587,.114));
  float gt = floor(uTime*12.0)/12.0; // grain steps at 12fps: reads as film, compresses sanely
  float gr = h21(px + fract(gt*37.1)*vec2(113.1, 71.7)) - .5;
  col += gr*uGrain*(1.2-lum*0.6);
  col = mix(col, vec3(1.0), uFlash);
  col *= 1.0-uFade;
  o = vec4(col, 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader error');
  return s;
}

function program(gl: WebGL2RenderingContext, fs: string) {
  const p = gl.createProgram()!;
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link error');
  const u = new Map<string, WebGLUniformLocation | null>();
  return {
    p,
    loc(name: string) {
      if (!u.has(name)) u.set(name, gl.getUniformLocation(p, name));
      return u.get(name)!;
    },
  };
}

interface Target {
  fb: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

export class Compositor {
  readonly gl: WebGL2RenderingContext;
  private down = null as unknown as ReturnType<typeof program>;
  private up = null as unknown as ReturnType<typeof program>;
  private comp = null as unknown as ReturnType<typeof program>;
  private layerTex: WebGLTexture[] = [];
  private chain: Target[] = [];
  private w = 0;
  private h = 0;
  levels = 6;

  constructor(readonly canvas: HTMLCanvasElement, preserve = false) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: preserve,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('EXT_color_buffer_float');
    this.down = program(gl, DOWN);
    this.up = program(gl, UP);
    this.comp = program(gl, COMPOSE);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (let i = 0; i < 3; i++) this.layerTex.push(this.makeTex());
  }

  private makeTex() {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  private makeTarget(w: number, h: number): Target {
    const gl = this.gl;
    const tex = this.makeTex();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { fb, tex, w, h };
  }

  resize(w: number, h: number) {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.canvas.width = w;
    this.canvas.height = h;
    const gl = this.gl;
    for (const t of this.chain) {
      gl.deleteFramebuffer(t.fb);
      gl.deleteTexture(t.tex);
    }
    this.chain = [];
    let cw = w;
    let ch = h;
    for (let i = 0; i < this.levels; i++) {
      cw = Math.max(1, Math.floor(cw / 2));
      ch = Math.max(1, Math.floor(ch / 2));
      this.chain.push(this.makeTarget(cw, ch));
    }
  }

  private upload(i: number, src: TexImageSource) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, this.layerTex[i]);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  }

  render(ink: TexImageSource, glow: TexImageSource, hud: TexImageSource, P: PostParams) {
    const gl = this.gl;
    this.upload(0, ink);
    this.upload(1, glow);
    this.upload(2, hud);
    // ---- bloom chain from glow
    gl.useProgram(this.down.p);
    let srcTex = this.layerTex[1];
    let sw = this.w;
    let sh = this.h;
    for (let i = 0; i < this.chain.length; i++) {
      const t = this.chain[i];
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
      gl.viewport(0, 0, t.w, t.h);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.uniform1i(this.down.loc('uTex'), 3);
      gl.uniform2f(this.down.loc('uTexel'), 1 / sw, 1 / sh);
      gl.uniform1f(this.down.loc('uThresh'), 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      srcTex = t.tex;
      sw = t.w;
      sh = t.h;
    }
    gl.useProgram(this.up.p);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.chain.length - 1; i > 0; i--) {
      const src = this.chain[i];
      const dst = this.chain[i - 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.viewport(0, 0, dst.w, dst.h);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(this.up.loc('uTex'), 3);
      gl.uniform2f(this.up.loc('uTexel'), 1 / src.w, 1 / src.h);
      gl.uniform1f(this.up.loc('uRadius'), P.bloomRadius);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);
    // ---- compose
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    const c = this.comp;
    gl.useProgram(c.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.layerTex[0]);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.layerTex[1]);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.layerTex[2]);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.chain[0].tex);
    gl.uniform1i(c.loc('uInk'), 0);
    gl.uniform1i(c.loc('uGlow'), 1);
    gl.uniform1i(c.loc('uHud'), 2);
    gl.uniform1i(c.loc('uBloom'), 3);
    gl.uniform2f(c.loc('uRes'), this.w, this.h);
    gl.uniform3fv(c.loc('uPaper'), P.paper);
    gl.uniform3fv(c.loc('uLift'), P.lift);
    gl.uniform1f(c.loc('uNight'), P.night);
    gl.uniform1f(c.loc('uPaperTex'), P.paperTex);
    gl.uniform1f(c.loc('uInkGrit'), P.inkGrit);
    gl.uniform1f(c.loc('uGlowGain'), P.glowGain);
    gl.uniform1f(c.loc('uBloomAmt'), P.bloom);
    gl.uniform1f(c.loc('uExposure'), P.exposure);
    gl.uniform1f(c.loc('uGrain'), P.grain);
    gl.uniform1f(c.loc('uVignette'), P.vignette);
    gl.uniform1f(c.loc('uAberr'), P.aberration);
    gl.uniform1f(c.loc('uGlitch'), P.glitch);
    gl.uniform1f(c.loc('uFlash'), P.flash);
    gl.uniform1f(c.loc('uFade'), P.fade);
    gl.uniform1f(c.loc('uTime'), P.time);
    gl.uniform1f(c.loc('uSeed'), P.seed);
    const wx = (Math.sin(P.time * 7.3) * 0.6 + Math.sin(P.time * 13.1) * 0.4) * 0.0006 * P.weave;
    const wy = (Math.sin(P.time * 5.1 + 1.3) * 0.6 + Math.sin(P.time * 17.7) * 0.4) * 0.0009 * P.weave;
    gl.uniform2f(c.loc('uWeave'), wx, wy);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
