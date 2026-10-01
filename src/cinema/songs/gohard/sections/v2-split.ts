import * as THREE from 'three';

/**
 * THE SPLIT SCREEN for verse 2's opening (a 1968 heist-film device): each
 * panel is a second camera rendered (at the panel's own aspect, into the
 * corner of its HDR target) once per sub-frame, then shown on a card in
 * front of the main camera. The panel
 * camera jitters its own thin lens and pixel offset per sub-frame, so the
 * accumulated panel gets the same motion blur, depth of field and
 * anti-aliasing as a normal shot.
 */

export interface PanelLens {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  focus?: number;
  aperture?: number;
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

export class Panel {
  readonly rt: THREE.WebGLRenderTarget;
  readonly cam = new THREE.PerspectiveCamera(35, 1, 0.05, 400);
  readonly quad: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  /** pw, ph: the full frame in pixels (the panel renders a whole frame and shows a window of it) */
  constructor(readonly pw: number, readonly ph: number) {
    this.rt = new THREE.WebGLRenderTarget(pw, ph, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      colorSpace: THREE.LinearSRGBColorSpace,
      depthBuffer: true,
      samples: 4,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: false,
    });
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: this.rt.texture }, uGain: { value: 1 }, uCrop: { value: new THREE.Vector4(0, 0, 1, 1) } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform sampler2D tSrc; uniform float uGain; uniform vec4 uCrop; varying vec2 vUv;
        void main(){ vec2 uv = uCrop.xy + vUv * uCrop.zw; gl_FragColor = vec4(texture2D(tSrc, uv).rgb * uGain, 1.0); }`,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat);
    this.quad.frustumCulled = false;
    this.quad.renderOrder = 10;
  }

  /** render the scene through this panel's camera for sub-frame k of n */
  /** the pixel size of the panel's last render (it renders into the corner of its target at its own aspect) */
  rw = 1;
  rh = 1;
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, lens: PanelLens, rw: number, rh: number, k: number, n: number) {
    const cam = this.cam;
    this.rw = Math.max(2, Math.min(this.pw, Math.round(rw)));
    this.rh = Math.max(2, Math.min(this.ph, Math.round(rh)));
    const aspect = this.rw / this.rh;
    cam.aspect = aspect;
    cam.fov = lens.fov;
    cam.position.copy(lens.pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(lens.target);
    cam.updateMatrixWorld(true);
    const near = cam.near;
    const top = near * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const right = top * aspect;
    const ap = lens.aperture ?? 0;
    const focus = lens.focus ?? lens.pos.distanceTo(lens.target);
    let ox = 0;
    let oy = 0;
    if (ap > 0 && n > 1) {
      const rr = Math.sqrt((k + 0.5) / n) * ap;
      const th = k * GOLDEN;
      ox = Math.cos(th) * rr;
      oy = Math.sin(th) * rr;
    }
    const jx = n > 1 ? ((0.5 + k * 0.7548776662) % 1) - 0.5 : 0;
    const jy = n > 1 ? ((0.5 + k * 0.5698402909) % 1) - 0.5 : 0;
    const rightV = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const upV = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    cam.position.addScaledVector(rightV, ox).addScaledVector(upV, oy);
    const f = Math.max(near * 2, focus);
    const sx = (-near * ox) / f + (jx * 2 * right) / this.rw;
    const sy = (-near * oy) / f + (jy * 2 * top) / this.rh;
    cam.updateMatrixWorld(true);
    cam.projectionMatrix.makePerspective(-right + sx, right + sx, top + sy, -top + sy, near, cam.far);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const prev = renderer.getRenderTarget();
    const bg = scene.background;
    this.rt.viewport.set(0, 0, this.rw, this.rh);
    this.rt.scissor.set(0, 0, this.rw, this.rh);
    this.rt.scissorTest = true;
    renderer.setRenderTarget(this.rt);
    renderer.setClearColor(bg instanceof THREE.Color ? bg : new THREE.Color(0), 1);
    renderer.clear(true, true, false);
    renderer.render(scene, cam);
    renderer.setRenderTarget(prev);
  }

  /** place the card so it covers the screen rect (design units, origin top left) as seen from the main camera, at distance d */
  place(main: THREE.PerspectiveCamera, W: number, H: number, fov: number, x0: number, y0: number, x1: number, y1: number, d = 10) {
    this.mat.uniforms.uCrop.value.set(0, 0, this.rw / this.pw, this.rh / this.ph);
    const h = 2 * d * Math.tan(THREE.MathUtils.degToRad(fov) / 2);
    const w = h * (W / H);
    const cx = ((x0 + x1) / 2 / W - 0.5) * w;
    const cy = (0.5 - (y0 + y1) / 2 / H) * h;
    const q = main.quaternion;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    const rt = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    this.quad.position.copy(main.position).addScaledVector(fwd, d).addScaledVector(rt, cx).addScaledVector(up, cy);
    this.quad.quaternion.copy(q);
    this.quad.scale.set(((x1 - x0) / W) * w, ((y1 - y0) / H) * h, 1);
  }
}
