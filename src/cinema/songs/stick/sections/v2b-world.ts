import * as THREE from 'three';
import { PS } from '../palette.ts';

/**
 * v2b's last beat ("now the whole world is the stage"): faint ruled board lines
 * laid over builder A's real shore (heroes/ps-shore.ts), one square per lit
 * circle, so the beach's circle of firelight is just one square of a board that
 * runs on over the night sea. Drawn over everything (no depth test), additive,
 * anti-aliased, fading where the squares get too small to read.
 */
export class WorldGrid {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  constructor(o: { square: number; size?: number; y?: number }) {
    const size = o.size ?? 3000;
    const g = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uS: { value: o.square }, uA: { value: 0 }, uCol: { value: new THREE.Color(PS.amateLight) }, uFire: { value: new THREE.Vector3() }, uFireR: { value: 7 } },
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform float uS, uA, uFireR; uniform vec3 uCol, uFire; varying vec3 vW;
        void main(){
          // squares centred on the fire: lines at (k + 0.5) * S
          vec2 q = (vW.xz - uFire.xz) / uS + 0.5;
          vec2 f = abs(fract(q) - 0.5);
          vec2 fw = fwidth(q);
          float px = 1.1;
          vec2 l = smoothstep(0.5 - fw * px, 0.5 - fw * (px - 1.0), f);
          float line = max(l.x, l.y);
          // fade where a square shrinks below ~14 px (no moire), and far away
          float small = 1.0 - smoothstep(0.035, 0.08, max(fw.x, fw.y));
          float far = 1.0 - smoothstep(600.0, 1400.0, length(vW.xz - uFire.xz));
          gl_FragColor = vec4(uCol * line * small * far * uA, 1.0);
        }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.position.y = o.y ?? 1.0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }
  set(p: { a: number; fire: THREE.Vector3 }) {
    this.mesh.visible = p.a > 0.001;
    this.mat.uniforms.uA.value = p.a;
    this.mat.uniforms.uFire.value.copy(p.fire);
  }
}
