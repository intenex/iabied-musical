import * as THREE from 'three';
import { PS } from '../palette.ts';

/**
 * v2b's last beat ("now the whole world is the stage"): faint ruled board lines
 * laid over builder A's real shore (heroes/ps-shore.ts), one square per lit
 * circle, so the beach's circle of firelight is just one square of a board that
 * runs on over the night sea. It rhymes with builder D's final pull-back
 * (sections/final-board.ts): thin rulings in lattice light (~0.85 px, faint,
 * fading with distance), the lit square's border in firelight, the other
 * squares sinking a little darker (the board's checker). Drawn over the world
 * (no depth test), anti-aliased in screen space.
 */
export class WorldGrid {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  constructor(o: { square: number; size?: number; y?: number }) {
    const size = o.size ?? 3000;
    const g = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uS: { value: o.square },
        uGlow: { value: 0 },
        uDark: { value: 0 },
        uFire: { value: 0 },
        uR: { value: 900 },
        uPx: { value: 0.85 },
        uLine: { value: new THREE.Color(PS.lattice) },
        uCore: { value: new THREE.Color(PS.latticeCore) },
        uFireCol: { value: new THREE.Color(PS.fire) },
        uC: { value: new THREE.Vector2() },
      },
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform float uS, uGlow, uDark, uFire, uR, uPx; uniform vec2 uC; uniform vec3 uLine, uCore, uFireCol; varying vec3 vW;
        void main(){
          vec2 p = (vW.xz - uC) / uS + 0.5;              // the lit square is [0,1]^2
          vec2 cell = floor(p);
          vec2 f = fract(p);
          vec2 d = min(f, 1.0 - f);
          vec2 w = fwidth(p) * uPx;
          vec2 l2 = 1.0 - smoothstep(vec2(0.0), w, d);
          float line = max(l2.x, l2.y);
          float r = length(vW.xz - uC);
          float dist = clamp(1.0 - r / uR, 0.0, 1.0);
          float alias = clamp(1.0 - max(w.x, w.y) * 5.0, 0.0, 1.0);
          float a = line * (0.15 + 0.85 * dist * dist) * alias;
          vec3 col = mix(uLine, uCore, 0.35) * a * uGlow * 0.34;
          // the lit square's border in firelight
          float inX = step(-0.02, p.x) * step(p.x, 1.02);
          float inY = step(-0.02, p.y) * step(p.y, 1.02);
          float border = line * inX * inY;
          col = mix(col, uFireCol * 3.2 * border * uGlow, uFire * border);
          // the checker: the other squares sink a little darker (never the lit one)
          bool lit = cell.x == 0.0 && cell.y == 0.0;
          float chk = mod(cell.x + cell.y, 2.0);
          float darken = uDark * (0.35 + 0.35 * chk) * (lit ? 0.0 : 1.0) * (0.3 + 0.7 * dist);
          gl_FragColor = vec4(col, darken);
        }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendEquation: THREE.AddEquation,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.position.y = o.y ?? 0.05;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }
  /** glow: line brightness (D uses 0.42); dark: the checker; fire: the lit square's warm border */
  set(p: { glow: number; dark?: number; fire?: number; centre: THREE.Vector3 }) {
    const u = this.mat.uniforms;
    this.mesh.visible = p.glow > 0.001 || (p.dark ?? 0) > 0.001;
    u.uGlow.value = p.glow;
    u.uDark.value = p.dark ?? 0;
    u.uFire.value = p.fire ?? 0;
    u.uC.value.set(p.centre.x, p.centre.z);
  }
}
