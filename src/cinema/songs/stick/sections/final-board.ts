import * as THREE from 'three';
import { PS } from '../palette.ts';

/**
 * THE BOARD OF NIGHT (builder D, final.ts): the final's pull-back reveals the
 * whole world as a game board. A vast plane of squares ruled in lattice light
 * (the drawing system of the thing from outside: it can see the board, we
 * can't) laid over the dark beach and sea out to the horizon; the beach's lit
 * circle sits in exactly ONE square, whose border is drawn in firelight.
 *
 *   const board = new NightBoard({ square: 11, centre: fire position });
 *   board.update({ reveal, glow, sweep, t })
 *     reveal 0..1  how far out from the lit square the ruling has drawn itself
 *                  (as a fraction of the board's radius)
 *     glow         line brightness (1 = normal, >1 a flash)
 *     dark 0..1    how much the alternate squares darken (the board's checker)
 *     fire 0..1    the lit square's warm border
 * Lines are anti-aliased in screen space (constant pixel width), like every
 * lattice line in the film.
 */

export interface NightBoardOpts {
  /** one square's side (m) */
  square?: number;
  /** the lit square's centre (the fire) */
  centre?: THREE.Vector3;
  /** how far the board runs (m) */
  radius?: number;
  /** height of the plane above the sand (m) */
  y?: number;
  /** keep only the part of the plane with world z in [zMin, zMax] (e.g. the sand or the sea side) */
  zMin?: number;
  zMax?: number;
  /** the plane rises this many metres per metre toward -z from zMax (rides over the paper waves, which grow
   *  taller with distance) */
  slope?: number;
}

export class NightBoard {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly square: number;
  readonly centre: THREE.Vector3;
  readonly y: number;
  constructor(o: NightBoardOpts = {}) {
    this.square = o.square ?? 11;
    this.centre = (o.centre ?? new THREE.Vector3()).clone();
    const R = o.radius ?? 2400;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uSq: { value: this.square },
        uC: { value: new THREE.Vector2(this.centre.x, this.centre.z) },
        uR: { value: R },
        uReveal: { value: 0 },
        uGlow: { value: 1 },
        uDark: { value: 0 },
        uFire: { value: 0 },
        uLine: { value: new THREE.Color(PS.lattice) },
        uCore: { value: new THREE.Color(PS.latticeCore) },
        uFireCol: { value: new THREE.Color(PS.fire) },
        uPx: { value: 0.85 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vW;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uSq, uR, uReveal, uGlow, uDark, uFire, uPx; uniform vec2 uC;
        uniform vec3 uLine, uCore, uFireCol; varying vec3 vW;
        void main(){
          vec2 p = (vW.xz - uC) / uSq + 0.5;          // the lit square is [0,1]^2
          vec2 cell = floor(p);
          vec2 f = fract(p);
          vec2 d = min(f, 1.0 - f);                      // distance to the nearest ruling (in squares)
          vec2 w = fwidth(p) * uPx;
          vec2 l2 = 1.0 - smoothstep(vec2(0.0), w, d);
          float line = max(l2.x, l2.y);
          // fine construction ticks at tenths (only near, where they resolve)
          vec2 ft = fract(p * 10.0); vec2 dt = min(ft, 1.0 - ft); vec2 wt = fwidth(p * 10.0) * 0.8;
          vec2 tk = 1.0 - smoothstep(vec2(0.0), wt, dt);
          float tick = max(tk.x * step(d.y, 0.035), tk.y * step(d.x, 0.035)) * clamp(1.0 - length(wt) * 2.5, 0.0, 1.0);
          float r = length(vW.xz - uC);
          // the ruling draws itself outward from the lit square
          float front = uReveal * uR;
          float shown = 1.0 - smoothstep(front - uSq * 1.5, front, r);
          float edgeGlow = exp(-abs(r - front) / (uSq * 0.6)) * step(0.001, uReveal) * (1.0 - step(0.999, uReveal));
          // fade with distance (aerial perspective) and where lines get denser than pixels
          float dist = clamp(1.0 - r / uR, 0.0, 1.0);
          float alias = clamp(1.0 - max(w.x, w.y) * 5.0, 0.0, 1.0);
          float a = line * shown * (0.15 + 0.85 * dist * dist) * alias;
          bool lit = cell.x == 0.0 && cell.y == 0.0;
          vec3 col = mix(uLine, uCore, 0.35) * a * uGlow * 0.34 + uLine * tick * shown * 0.1 * uGlow;
          col += uLine * edgeGlow * line * 2.2;
          // the lit square's border in firelight
          float inLitX = step(-0.02, p.x) * step(p.x, 1.02);
          float inLitY = step(-0.02, p.y) * step(p.y, 1.02);
          float litBorder = line * inLitX * inLitY;
          col = mix(col, uFireCol * 3.2 * litBorder, uFire * litBorder);
          // the checker: alternate squares sink darker (never the lit one)
          float chk = mod(cell.x + cell.y, 2.0);
          float darken = uDark * shown * (0.35 + 0.35 * chk) * (lit ? 0.0 : 1.0);
          gl_FragColor = vec4(col, darken);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendEquation: THREE.AddEquation,
      extensions: { derivatives: true } as never,
    });
    // a quad in world space: x across ±R, z from zMin to zMax, y rising toward -z by `slope`
    const z0 = Math.max(this.centre.z - R, o.zMin ?? -1e9);
    const z1 = Math.min(this.centre.z + R, o.zMax ?? 1e9);
    const y0 = o.y ?? 0.04;
    const sl = o.slope ?? 0;
    const yAt = (z: number) => y0 + sl * (z1 - z);
    const x0 = this.centre.x - R;
    const x1 = this.centre.x + R;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0, yAt(z1), z1, x1, yAt(z1), z1, x0, yAt(z0), z0, x1, yAt(z0), z0], 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    this.mesh = new THREE.Mesh(g, this.mat);
    this.y = y0;
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;
  }
  update(o: { reveal?: number; glow?: number; dark?: number; fire?: number }) {
    const u = this.mat.uniforms;
    u.uReveal.value = o.reveal ?? u.uReveal.value;
    u.uGlow.value = o.glow ?? 1;
    u.uDark.value = o.dark ?? u.uDark.value;
    u.uFire.value = o.fire ?? u.uFire.value;
    this.mesh.visible = (u.uReveal.value as number) > 0.0001;
  }
  /** the centre of square (i, j) from the lit one (world, on the board) */
  squareAt(i: number, j: number) {
    return new THREE.Vector3(this.centre.x + i * this.square, this.y, this.centre.z + j * this.square);
  }
}
