import * as THREE from 'three';
import { NOISE } from './glsl/common.glsl.ts';

/**
 * The void behind everything: a deep gradient, slow volumetric murk, and a
 * glow where the light source sits. Drawn first, at the far plane.
 */
export class Atmosphere {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uInvPV: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() },
        uTop: { value: new THREE.Color(0.006, 0.008, 0.014) },
        uBottom: { value: new THREE.Color(0.001, 0.0015, 0.003) },
        uGlowDir: { value: new THREE.Vector3(0.2, 0.3, -1).normalize() },
        uGlowCol: { value: new THREE.Color(0.025, 0.05, 0.12) },
        uMurk: { value: 1 },
      },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uMurk; uniform mat4 uInvPV; uniform vec3 uCamPos, uTop, uBottom, uGlowDir, uGlowCol;
        varying vec2 vUv;
        ${NOISE}
        void main(){
          vec4 wp = uInvPV * vec4(vUv*2.0 - 1.0, 1.0, 1.0); wp /= wp.w;
          vec3 rd = normalize(wp.xyz - uCamPos);
          vec3 col = mix(uBottom, uTop, smoothstep(-0.6, 0.7, rd.y));
          float g = max(dot(rd, uGlowDir), 0.0);
          col += uGlowCol * (pow(g, 10.0)*0.7 + pow(g, 60.0)*1.2);
          float m = fbm3(rd*3.0 + vec3(uTime*0.02, 0.0, uTime*0.015));
          col += vec3(0.006, 0.01, 0.02) * smoothstep(0.4, 0.85, m) * uMurk;
          gl_FragColor = vec4(col, 1.0);
        }`,
      depthTest: false,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    const pv = new THREE.Matrix4();
    this.mesh.onBeforeRender = (_r, _s, camera) => {
      camera.updateMatrixWorld();
      this.mat.uniforms.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      this.mat.uniforms.uInvPV.value.copy(pv).invert();
    };
  }
  update(t: number) {
    this.mat.uniforms.uTime.value = t;
  }
}
