import * as THREE from 'three';
import { HALL_U } from '../../../heroes/wl-light.ts';

/**
 * THE SUN'S DISC, HOT (builder E, the outro's sill shot): the hall's sky draws the sun at its true size and
 * brightness, which a window exposed for the room swallows; this is the same disc drawn again as a hot HDR sprite far
 * out along the sun's direction from the eye, so it blooms in the grade and reads as the sun clearing the frame.
 * It sits behind the east wall, the window's bars and the frame (depth-tested), so they hide it exactly as they would
 * the real one. Colour from the dawn (HALL_U.uSunCol).
 *
 *   const disc = new SunDisc();  ctx.group.add(disc.mesh);  disc.update(cin.camera.position, gain)  (after cin.shot)
 */
/** `radiusDeg`: the disc's size (a little over the true sun, sweep 8: the show's last image); `sprite`: how far its glow reaches, × the disc */
export const SUN_DISC = { dist: 60, radiusDeg: 0.62, gain: 60, sprite: 22 };

export class SunDisc {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uSunCol: HALL_U.uSunCol, uGain: { value: SUN_DISC.gain } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunCol; uniform float uGain; varying vec2 vUv;
        void main(){
          float r = length(vUv - 0.5) * ${SUN_DISC.sprite.toFixed(1)}; // 1 at the disc's edge
          float disc = 1.0 - smoothstep(0.86, 1.0, r);
          float edge = 1.0 - smoothstep(${(SUN_DISC.sprite * 0.25).toFixed(1)}, ${(SUN_DISC.sprite * 0.5).toFixed(1)}, r);
          float corona = exp(-r * r * 0.7) * 0.14 + exp(-r * 0.42) * 0.028 * edge;
          vec3 c = uSunCol * uGain * (disc * vec3(1.0, 0.95, 0.84) + corona * vec3(1.0, 0.56, 0.2));
          gl_FragColor = vec4(c, 1.0);
        }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -5;
  }
  /** place it along the sun's direction from the eye (call after cin.shot); gain 0 hides it */
  update(eye: THREE.Vector3, gain = 1) {
    const d = HALL_U.uSunDir.value as THREE.Vector3;
    const size = 2 * SUN_DISC.dist * Math.tan(THREE.MathUtils.degToRad(SUN_DISC.radiusDeg)) * SUN_DISC.sprite;
    this.mesh.position.copy(eye).addScaledVector(d, SUN_DISC.dist);
    this.mesh.scale.setScalar(size);
    this.mesh.lookAt(eye);
    this.mat.uniforms.uGain.value = SUN_DISC.gain * gain;
    this.mesh.visible = gain > 0;
  }
}
