import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';

/**
 * YOUR LAP (ch1/ch2 ORB, sweep 7): the jeans under the phone in your hand, far out of focus. The orb shrinks into
 * the screen and the camera pulls out to the phone; it used to end on a small phone in a black void. Now your lap is
 * behind it: two thighs in indigo twill, the window's cool light raking down them from the top of the frame, the
 * right front pocket's mouth (its worn hem and double amber topstitching) curving up from under your hand to the
 * side seam. The next shot drops the phone into that pocket.
 *
 * Like the bedroom window (one-window.ts), the lap defocuses itself: one plate drawn from the un-jittered camera,
 * every edge and line blurred analytically by its circle of confusion (2·A·|1 − z/f| world units at depth z, A =
 * LAP.aperture), so the cinema's 8 lens samples can't smear its stitches into ghosts. It writes depth, so the dark
 * bed under it stays hidden.
 *
 * Units: the phone's (1 = 10 cm). The plate lies level, `height` above the bed's sheet (y = 0), where the thighs' tops
 * are as you sit up in bed: x = the end camera's right, y = forward along the floor of the view (+y = toward your
 * knees, the top of the frame; -y = toward your waist), its origin where the end camera's line of sight meets it.
 *
 * API
 *   const lap = new Lap(cin)                          add lap.group to the scene (hidden until placed)
 *   lap.place(camEnd, targetEnd, height)              lay it under the shot's END line of sight, `height` above
 *                                                     the sheet (world y)
 *   lap.update({ amt })                               per sub-frame, after cin.shot(): the camera and focus feed the
 *                                                     self-defocus; amt 0..1 dims it
 * Used by: ch1-hook.ts (ORB, ch1 and ch2). Edit map: ../EDIT.md (B, the lap).
 */
export const LAP = {
  /** the twill's colours (sRGB; the pocket's, ch1-pocket.ts) and the thread and the bed beyond the thighs */
  indigo: '#1d2c52',
  weft: '#c9c3b4',
  thread: '#c98a35',
  bed: [0.0016, 0.0015, 0.0024] as [number, number, number],
  /** the two thighs: centre x at the plate's origin and how it leans toward the knees (units per unit of y; they
   *  converge forward), half width at the origin and its taper (units per unit of y) */
  thighs: { left: -1.05, right: 1.25, lean: 0.12, half: 0.98, taper: 0.06 },
  /** the window's cool light: direction in the plate's frame (x right, y forward = from beyond the knees, where the
   *  window is; z up), colour (linear) and strength; how much reaches the side of a thigh turned away from it; how
   *  much brighter it is toward the knees (per unit of y) */
  key: { dir: [-0.35, 0.6, 0.7] as [number, number, number], color: [0.5, 0.6, 0.85] as [number, number, number], amt: 0.65, floor: 0.16, toward: 0.12 },
  /** the right front pocket's mouth: from the waistband (inner end, below the frame) out to the side seam (outer
   *  end), y = a + (b − a)·u^bend; the hem's width, the two stitch rows' distances from the edge and their width */
  mouth: { a: [0.75, -2.6] as [number, number], b: [2.25, -0.5] as [number, number], bend: 0.6, hem: 0.05, rows: [0.07, 0.14] as [number, number], stitch: 0.011 },
  /** wear: the ring-dyed indigo lifts toward the weft (base, more along the thighs' lit tops), the whiskers across
   *  the lap's crease at the hips; how much weft shows in the twill's average at no wear and at full wear */
  wear: { base: 0.3, top: 0.25, whisker: 0.3, mix: [0.06, 0.34] as [number, number] },
  /** the warp's slubs: streaks along the legs (across, along: their frequency per unit) and their depth */
  slub: { across: 9, along: 0.8, depth: 0.22 },
  /** the pocket's hem (how much weft shows in it) and the thread's brightness */
  hemWeft: 0.28,
  threadGain: 3.5,
  /** the plate's own lens: aperture radius (world units) */
  aperture: 0.06,
};

export class Lap {
  readonly group = new THREE.Group();
  private plate: THREE.Mesh;
  private mat: THREE.ShaderMaterial;

  constructor(private cin: Cinema) {
    const T = LAP.thighs;
    const M = LAP.mouth;
    const kd = new THREE.Vector3(...LAP.key.dir).normalize();
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...cin.lensUniforms,
        uWc: { value: new THREE.Vector3() },
        uWX: { value: new THREE.Vector3(1, 0, 0) },
        uWY: { value: new THREE.Vector3(0, 1, 0) },
        uCam: { value: new THREE.Vector3() },
        uAp: { value: LAP.aperture },
        uAmt: { value: 1 },
        uIndigo: { value: new THREE.Color(LAP.indigo) },
        uWeft: { value: new THREE.Color(LAP.weft) },
        uThread: { value: new THREE.Color(LAP.thread) },
        uBed: { value: new THREE.Vector3(...LAP.bed) },
        uKeyDir: { value: kd },
        uKeyCol: { value: new THREE.Vector3(...LAP.key.color).multiplyScalar(LAP.key.amt) },
      },
      vertexShader: /* glsl */ `
        uniform mat4 uBaseView, uBaseProj; varying vec3 vW;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = uBaseProj * uBaseView * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uFocus, uAp, uAmt;
        uniform vec3 uWc, uWX, uWY, uCam, uIndigo, uWeft, uThread, uBed, uKeyDir, uKeyCol;
        varying vec3 vW;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
        float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a*vn(p); p *= 2.03; a *= 0.5; } return s; }
        // a line of width w at distance d, seen through a blur b: wider and fainter as the blur grows (same light)
        float line(float d, float w, float b){ float s = sqrt(w*w + 0.25*b*b); return (w/s) * exp(-(d*d)/(s*s)); }
        // one thigh: x across from its centre / its half width -> coverage, lit share, the crease's occlusion
        vec3 thigh(vec2 p, float cx, float r, float b){
          float s = (p.x - cx) / r;
          float bb = b / r;
          float cover = 1.0 - smoothstep(0.9 - 0.5*bb, 1.0 + 0.5*bb, abs(s));
          float sc = clamp(s, -0.999, 0.999);
          vec3 N = vec3(sc, 0.0, sqrt(1.0 - sc*sc));
          float lit = ${LAP.key.floor.toFixed(3)} + (1.0 - ${LAP.key.floor.toFixed(3)}) * max(0.0, dot(N, uKeyDir));
          lit *= max(0.3, 1.0 + ${LAP.key.toward.toFixed(3)} * p.y);
          float ao = mix(1.0, 0.35, smoothstep(0.55, 1.0, abs(s)));
          return vec3(cover, lit * ao, s);
        }
        float mouthY(float x){
          float u = clamp((x - ${M.a[0].toFixed(3)}) / ${(M.b[0] - M.a[0]).toFixed(3)}, 0.0, 1.0);
          return ${M.a[1].toFixed(3)} + ${(M.b[1] - M.a[1]).toFixed(3)} * pow(u, ${M.bend.toFixed(3)});
        }
        void main(){
          vec3 dd = vW - uWc;
          vec2 p = vec2(dot(dd, uWX), dot(dd, uWY));
          float z = length(vW - uCam);
          float b = max(2.0*uAp*abs(1.0 - z/uFocus), 0.004);
          // ---- the thighs (they converge toward the knees and taper)
          float r = ${T.half.toFixed(3)} - ${T.taper.toFixed(3)} * p.y;
          vec3 L = thigh(p, ${T.left.toFixed(3)} + ${T.lean.toFixed(3)} * p.y, r, b);
          vec3 R = thigh(p, ${T.right.toFixed(3)} - ${T.lean.toFixed(3)} * p.y, r, b);
          float cover = max(L.x, R.x);
          float lit = R.x > L.x ? R.y : L.y;
          float sTop = R.x > L.x ? R.z : L.z;
          // ---- the twill, below the blur: its average colour, mottled; worn lighter along the thighs' lit tops
          float mott = fbm(p * 1.7 + 3.1);
          float whisk = 0.0;
          for (int i = 0; i < 4; i++){
            float fi = float(i);
            float yy = -1.45 - fi*0.16 + 0.18*abs(p.x) + 0.05*sin(p.x*3.0 + fi);
            whisk += line(p.y - yy, 0.035, b) * (0.5 + 0.5*vn(vec2(p.x*2.0, fi*7.0)));
          }
          float wear = clamp(${LAP.wear.base.toFixed(3)} + 0.25*(mott - 0.5) + ${LAP.wear.top.toFixed(3)} * exp(-pow((sTop + 0.15)/0.45, 2.0)) + ${LAP.wear.whisker.toFixed(3)} * whisk, 0.0, 1.0);
          vec3 alb = mix(uIndigo * 0.95, uWeft * 0.7, mix(${LAP.wear.mix[0].toFixed(3)}, ${LAP.wear.mix[1].toFixed(3)}, wear));
          alb *= 1.0 - ${(LAP.slub.depth / 2).toFixed(3)} + ${LAP.slub.depth.toFixed(3)} * vn(vec2(p.x * ${LAP.slub.across.toFixed(2)}, p.y * ${LAP.slub.along.toFixed(2)} + 5.0));
          // ---- the right pocket's mouth: signed distance (+ toward the knee: the front panel; - the facing below)
          float x0 = clamp(p.x, ${M.a[0].toFixed(3)}, ${M.b[0].toFixed(3)});
          float eps = 0.01;
          float slope = (mouthY(x0 + eps) - mouthY(x0 - eps)) / (2.0*eps);
          float d = (p.y - mouthY(p.x)) / sqrt(1.0 + slope*slope);
          float onR = R.x * step(${M.a[0].toFixed(3)} - 0.2, p.x);
          float edge = smoothstep(-0.5*b, 0.5*b, d);
          float hem = edge * exp(-max(d, 0.0) / (${M.hem.toFixed(3)} + 0.5*b));
          float shade = (1.0 - edge) * exp(min(d, 0.0) / (0.06 + 0.5*b));
          float stitch = (line(d - ${M.rows[0].toFixed(3)}, ${M.stitch.toFixed(3)}, b) + line(d - ${M.rows[1].toFixed(3)}, ${M.stitch.toFixed(3)}, b)) * 0.6;
          alb = mix(alb, uWeft * 0.7, ${LAP.hemWeft.toFixed(3)} * hem * onR);
          alb *= 1.0 - 0.65 * shade * onR;
          // ---- light
          vec3 key = uKeyCol * lit;
          vec3 col = alb * key;
          col += uThread * stitch * onR * key * ${LAP.threadGain.toFixed(2)};
          col = mix(uBed, col, cover);
          gl_FragColor = vec4(col * uAmt, 1.0);
        }`,
      depthWrite: true,
    });
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat);
    this.plate.frustumCulled = false;
    this.plate.renderOrder = -10;
    this.plate.matrixAutoUpdate = false;
    this.group.add(this.plate);
    this.group.visible = false;
  }

  /** lay the lap under the phone for a shot whose END camera is at camEnd looking (down) at targetEnd */
  place(camEnd: THREE.Vector3, targetEnd: THREE.Vector3, height: number) {
    const d = targetEnd.clone().sub(camEnd).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    // the line of sight meets the lap's level plane here (the view looks down: d.y < 0)
    const c = camEnd.clone().addScaledVector(d, (height - camEnd.y) / Math.min(-0.05, d.y));
    const fwd = new THREE.Vector3(d.x, 0, d.z).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, up).normalize();
    const S = 60;
    const m = new THREE.Matrix4().makeBasis(right, fwd, up).scale(new THREE.Vector3(S, S, 1)).setPosition(c);
    this.plate.matrix.copy(m);
    this.plate.matrixWorldNeedsUpdate = true;
    this.mat.uniforms.uWc.value.copy(c);
    this.mat.uniforms.uWX.value.copy(right);
    this.mat.uniforms.uWY.value.copy(fwd);
    this.group.visible = true;
  }

  /** per sub-frame, after cin.shot(): the camera's position feeds the self-defocus */
  update(o: { amt?: number; aperture?: number } = {}) {
    this.mat.uniforms.uCam.value.copy(this.cin.camera.position);
    this.mat.uniforms.uAmt.value = o.amt ?? 1;
    this.mat.uniforms.uAp.value = o.aperture ?? LAP.aperture;
  }
}
