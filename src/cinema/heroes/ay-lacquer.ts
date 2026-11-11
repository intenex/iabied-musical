// And Yet · the lacquer: the gods' board and the table's wood ring are polished black lacquer, so they MIRROR what
// stands on and over them (the candles and their flames, the pieces, the hands, the cards, the masks, the hall).
//
// How: a planar mirror. Just before the board is drawn in a sub-frame, the scene is rendered once more from the
// camera's mirror image under the table top into a small buffer; the board and the wood ring then look that buffer up
// at each pixel and add it with a Fresnel weight (weak looking straight down, strong at a grazing angle). The mirror
// camera copies the sub-frame's own lens offset and pixel jitter, so the reflection gets the shot's depth of field,
// motion blur and anti-aliasing for free, and it depends on nothing but the frame (deterministic).
//
// Every dial is in LACQUER. `gain: 0` switches the whole thing off (the extra pass is skipped).
import * as THREE from 'three';

export const LACQUER = {
  /** the mirror buffer's size as a share of the frame (0.5 = a quarter of the pixels; the cost of the extra pass) */
  scale: 0.5,
  /** how much the lacquer reflects looking straight down (real black lacquer: 0.04 to 0.06) */
  f0: 0.055,
  /** how fast it climbs toward a grazing view (5 = physical; lower = more mirror at steep angles) */
  fresnelPow: 5,
  /** overall strength of the mirror image (0 = off) */
  gain: 1,
  /** softness of the mirror image, in buffer pixels (the polish: 0 = glass, 3 = satin) */
  blur: 1.4,
  /** how much longer the softness is toward the viewer than across (a real glossy streak) */
  streak: 2.2,
  /** how much the engraved lines break the gloss (0 = none, 1 = a line is matte) */
  groove: 0.7,
  /** the engraved land is satin, the open sea is polished: the land keeps this share of the mirror */
  land: 0.5,
  /** slow waviness of a hand-rubbed surface: how far the mirror image bends (share of the frame) and its scale */
  wave: 0.0022,
  waveFreq: 4.5,
  /** the wood ring keeps this share (its grain is more open than the board's) */
  wood: 0.8,
  /** the mirror pass cuts the world this far under the table top, so tiles and cards lying on it keep their sides */
  clipBias: 0.003,
};

/** GLSL: `mirrorAt(world point, 0..1 gloss)` returns the mirrored light to ADD at a point of the table top */
export const MIRROR_GLSL = /* glsl */ `
  uniform sampler2D tMirror; uniform mat4 uMirrorM; uniform vec4 uMirrorK; uniform vec4 uMirrorPx; uniform vec4 uMirrorW;
  // uMirrorK = (on * gain, f0, fresnel power, groove) · uMirrorPx = (1/w, 1/h, blur px, streak) · uMirrorW = (wave, freq, land, wood)
  vec3 mirrorTap(vec2 uv){
    // the buffer's edge repeats (a point just outside the frame mirrors what the edge saw)
    return texture2D(tMirror, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
  }
  vec3 mirrorAt(vec3 w, float gloss){
    if(uMirrorK.x <= 0.0) return vec3(0.0);
    vec3 v = normalize(cameraPosition - w);
    float nv = clamp(v.y, 0.0, 1.0);
    float F = uMirrorK.y + (1.0 - uMirrorK.y) * pow(1.0 - nv, uMirrorK.z);
    vec4 c = uMirrorM * vec4(w, 1.0);
    if(c.w <= 0.0) return vec3(0.0);
    vec2 uv = c.xy / c.w;
    // a hand-rubbed surface is never quite flat: the image bends a little, fixed to the table
    vec2 q = w.xz * uMirrorW.y;
    vec2 bend = vec2(vnoise(vec3(q, 3.0)), vnoise(vec3(q, 11.0))) - 0.5;
    uv += bend * uMirrorW.x;
    // the polish: a small blur, longer along the line toward the viewer (up the frame)
    vec2 px = uMirrorPx.xy * uMirrorPx.z;
    vec2 a = vec2(px.x, 0.0); vec2 b = vec2(0.0, px.y * uMirrorPx.w);
    vec3 s = mirrorTap(uv) * 0.28;
    s += (mirrorTap(uv + a) + mirrorTap(uv - a)) * 0.11;
    s += (mirrorTap(uv + b * 0.5) + mirrorTap(uv - b * 0.5)) * 0.15;
    s += (mirrorTap(uv + b) + mirrorTap(uv - b)) * 0.10;
    return s * F * gloss * uMirrorK.x;
  }
`;

const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);

/** a horizontal mirror plane at height y: renders the scene from below once per sub-frame for whoever asks */
export class PlaneMirror {
  readonly uniforms = {
    tMirror: { value: null as THREE.Texture | null },
    uMirrorM: { value: new THREE.Matrix4() },
    uMirrorK: { value: new THREE.Vector4(0, LACQUER.f0, LACQUER.fresnelPow, LACQUER.groove) },
    uMirrorPx: { value: new THREE.Vector4(1, 1, LACQUER.blur, LACQUER.streak) },
    uMirrorW: { value: new THREE.Vector4(LACQUER.wave, LACQUER.waveFreq, LACQUER.land, LACQUER.wood) },
  };
  /** the film's time for this sub-frame (set it in update(): the buffer is redrawn when the time or the camera moves) */
  time = 0;
  /** 0..1 from the section (the table's own dim) */
  level = 1;
  private rt: THREE.WebGLRenderTarget | null = null;
  private cam = new THREE.PerspectiveCamera();
  private key = new Float64Array(33).fill(NaN);
  private busy = false;
  private own: THREE.Object3D[] = [];
  private tmp = { p: new THREE.Vector3(), l: new THREE.Vector3(), rot: new THREE.Matrix4(), plane: new THREE.Plane(), clip: new THREE.Vector4(), q: new THREE.Vector4(), size: new THREE.Vector2() };

  constructor(readonly y = 0) {}

  /** a mesh that shows the mirror: it asks for the buffer before it draws, and it is hidden while the buffer is drawn */
  attach(mesh: THREE.Mesh) {
    this.own.push(mesh);
    mesh.onBeforeRender = (renderer, scene, camera) => this.ensure(renderer as THREE.WebGLRenderer, scene as THREE.Scene, camera as THREE.PerspectiveCamera);
  }

  dispose() {
    this.rt?.dispose();
    this.rt = null;
  }

  private ensure(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    if (this.busy) return;
    const K = this.uniforms.uMirrorK.value;
    const on = LACQUER.gain * this.level;
    K.set(on, LACQUER.f0, LACQUER.fresnelPow, LACQUER.groove);
    this.uniforms.uMirrorW.value.set(LACQUER.wave, LACQUER.waveFreq, LACQUER.land, LACQUER.wood);
    const T = this.tmp;
    T.p.setFromMatrixPosition(camera.matrixWorld);
    if (on <= 0.001 || T.p.y <= this.y + 1e-4) {
      K.x = 0;
      return;
    }
    // the same camera at the same time: the buffer already holds this view
    const me = camera.matrixWorld.elements;
    const pe = camera.projectionMatrix.elements;
    let same = this.key[32] === this.time;
    for (let i = 0; i < 16 && same; i++) same = this.key[i] === me[i] && this.key[16 + i] === pe[i];
    if (same && this.rt) return;
    for (let i = 0; i < 16; i++) {
      this.key[i] = me[i];
      this.key[16 + i] = pe[i];
    }
    this.key[32] = this.time;

    // ---- the buffer, sized from what is being drawn into
    const outer = renderer.getRenderTarget();
    if (outer) T.size.set(outer.width, outer.height);
    else renderer.getDrawingBufferSize(T.size);
    const w = Math.max(16, Math.round(T.size.x * LACQUER.scale));
    const h = Math.max(16, Math.round(T.size.y * LACQUER.scale));
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) {
      this.rt?.dispose();
      this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: 0 });
      this.rt.texture.generateMipmaps = false;
      this.rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
      this.uniforms.tMirror.value = this.rt.texture;
    }
    this.uniforms.uMirrorPx.value.set(1 / w, 1 / h, LACQUER.blur, LACQUER.streak);

    // ---- the mirror camera: the eye, its target and its up, mirrored in the plane
    const vc = this.cam;
    const y0 = this.y;
    T.rot.extractRotation(camera.matrixWorld);
    T.l.set(0, 0, -1).applyMatrix4(T.rot).add(T.p);
    vc.position.set(T.p.x, 2 * y0 - T.p.y, T.p.z);
    vc.up.set(0, 1, 0).applyMatrix4(T.rot);
    vc.up.y = -vc.up.y;
    vc.lookAt(T.l.x, 2 * y0 - T.l.y, T.l.z);
    vc.near = camera.near;
    vc.far = camera.far;
    vc.updateMatrixWorld(true);
    vc.matrixWorldInverse.copy(vc.matrixWorld).invert();
    // the mirror camera's x axis runs the other way, so the lens's sideways shift (depth of field, pixel jitter) flips
    vc.projectionMatrix.copy(camera.projectionMatrix);
    const P = vc.projectionMatrix.elements;
    P[8] = -P[8];
    this.uniforms.uMirrorM.value.copy(BIAS).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    // cut everything under the table top (an oblique near plane: works with every material, no clip planes needed)
    T.plane.setFromNormalAndCoplanarPoint(UP, T.l.set(0, y0 - LACQUER.clipBias, 0)).applyMatrix4(vc.matrixWorldInverse);
    T.clip.set(T.plane.normal.x, T.plane.normal.y, T.plane.normal.z, T.plane.constant);
    T.q.set((Math.sign(T.clip.x) + P[8]) / P[0], (Math.sign(T.clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    T.clip.multiplyScalar(2 / T.clip.dot(T.q));
    P[2] = T.clip.x;
    P[6] = T.clip.y;
    P[10] = T.clip.z + 1;
    P[14] = T.clip.w;
    vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();

    // ---- draw: without the mirrors themselves, without the things that place themselves by the real lens, and
    // without anything that asks to be left out (`userData.noMirror`: the moon mist, which keeps clear of the lyric line)
    const hidden: THREE.Object3D[] = [];
    for (const o of this.own) {
      if (o.visible) {
        o.visible = false;
        hidden.push(o);
      }
    }
    scene.traverseVisible((o) => {
      const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
      if (o.userData.noMirror || (m && !Array.isArray(m) && m.uniforms && (m.uniforms.uBaseView || m.uniforms.uBaseProj))) hidden.push(o);
    });
    for (const o of hidden) o.visible = false;
    const xr = renderer.xr.enabled;
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    this.busy = true;
    renderer.setRenderTarget(this.rt);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, vc);
    this.busy = false;
    renderer.xr.enabled = xr;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setRenderTarget(outer);
    for (const o of hidden) o.visible = true;
  }
}
