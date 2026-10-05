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
export const SUN_DISC = { dist: 60, radiusDeg: 0.32, gain: 60 };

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
          float r = length(vUv - 0.5) * 2.0;
          float disc = 1.0 - smoothstep(0.42, 0.5, r);
          float corona = exp(-r * r * 7.0) * 0.35;
          vec3 c = uSunCol * uGain * (disc + corona) * vec3(1.0, 0.94, 0.82);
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
    const size = 2 * SUN_DISC.dist * Math.tan(THREE.MathUtils.degToRad(SUN_DISC.radiusDeg)) * 2;
    this.mesh.position.copy(eye).addScaledVector(d, SUN_DISC.dist);
    this.mesh.scale.setScalar(size);
    this.mesh.lookAt(eye);
    this.mat.uniforms.uGain.value = SUN_DISC.gain * gain;
    this.mesh.visible = gain > 0;
  }
}
