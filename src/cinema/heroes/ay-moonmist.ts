// And Yet · the moon mist (sweep 10, lift 2): lit air behind a game piece, so a close-up never stands in a black void.
//
// What it is: a low bank of mist out in the rotunda, beyond the columns, lit from behind by the moon. It is one big
// open cylinder round the hall (seen from inside), drawn additively: thick near the hall's floor, thinning with
// height; brightest in one direction (the moon behind the subject) and falling off to both sides. The hall's columns
// stand in front of it as dark bars, the god's mask and the piece cut their shapes out of it, and the piece's cold rim
// light gets a source.
//
// It keeps clear of the lyric line: a shot passes `clear` (two heights in the frame) and the mist fades out between them,
// so nothing new is lit behind the sung words. For the same reason the table's lacquer does not mirror it
// (`userData.noMirror`, read by ay-lacquer.ts): the lyric line of a low shot lies across the table's far edge.
//
// Calm on purpose: nothing in it moves. The break-up is a fixed pattern on the cylinder; there is no time term, no
// randomness, so a frame depends only on the camera (deterministic, nothing to boil).
//
// Every dial is in MOONMIST. `gain: 0` (or `?mist=0` on the URL) switches it off: the mesh is hidden. `?mist=<n>` scales
// its brightness by n without an edit (a tuning aid: `?mist=0.5`, `?mist=2`).
import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';

export const MOONMIST = {
  /** overall brightness (0 = off, the picture before this lift) */
  gain: 1,
  /** the mist's colour in linear light at its brightest point (a cold moon blue; the candles are 0.4 warm) */
  color: [0.03, 0.046, 0.085] as [number, number, number],
  /** radius of the bank (m): beyond the hall's columns (13.5), so they stand as dark bars against it */
  radius: 17,
  /** the bank's foot (world y; the hall's floor is -1.35) and how tall the cylinder is (m) */
  foot: -1.35,
  tall: 16,
  /** the mist thins to about a third every `height` metres above the foot (low mist: 3 to 5) */
  height: 4.2,
  /** the moon's glow: half-width (radians round the hall) of the bright part behind the subject */
  spread: 0.5,
  /** what is left of the mist far from the moon's direction (0 = black to the sides, 1 = even all round) */
  floor: 0.12,
  /** break-up of the bank into soft drifts (0 = perfectly smooth, 1 = strong); fixed, it never moves */
  wisp: 0.4,
};

/** `?mist=<n>` on the URL: a multiplier on the brightness (0 = off, the film before this lift) */
const URL_GAIN = (() => {
  if (typeof location === 'undefined') return 1;
  const v = new URLSearchParams(location.search).get('mist');
  const n = v === null ? 1 : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 1;
})();

export class MoonMist {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;

  constructor() {
    const M = MOONMIST;
    const geo = new THREE.CylinderGeometry(M.radius, M.radius, M.tall, 96, 1, true);
    geo.translate(0, M.foot + M.tall / 2, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uCol: { value: new THREE.Vector3(...M.color) },
        uGain: { value: 0 },
        uAz: { value: 0 },
        // (foot, 1/height, spread, floor)
        uK: { value: new THREE.Vector4(M.foot, 1 / M.height, M.spread, M.floor) },
        uWisp: { value: M.wisp },
        // the lyric's clearing, in clip-space y (-1 = the frame's bottom): no mist below x, all of it above y
        uClear: { value: new THREE.Vector2(-3, -2) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vW; varying vec4 vC;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; vC = gl_Position; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; uniform float uGain, uAz, uWisp; uniform vec4 uK; uniform vec2 uClear;
        varying vec3 vW; varying vec4 vC;
        ${NOISE}
        void main(){
          float az = atan(vW.x, vW.z);
          // the angle round the hall from the moon's direction, wrapped to -pi..pi
          float da = mod(az - uAz + 3.14159265, 6.2831853) - 3.14159265;
          float moon = uK.w + (1.0 - uK.w) * exp(-da * da / (uK.z * uK.z));
          float h = max(vW.y - uK.x, 0.0);
          float bank = exp(-h * uK.y);
          // fixed drifts: wide along the bank, flatter than tall (cos/sin so the pattern has no seam)
          vec3 q = vec3(cos(az) * 2.6, vW.y * 0.42, sin(az) * 2.6);
          float n = fbm3(q + vec3(3.1, 7.7, 1.3));
          float drift = mix(1.0, 0.45 + 1.1 * n, uWisp);
          float keep = smoothstep(uClear.x, uClear.y, vC.y / vC.w);
          gl_FragColor = vec4(uCol * (uGain * moon * bank * drift * keep), 1.0);
        }`,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -5;
    this.mesh.visible = false;
    this.mesh.userData.noMirror = true;
  }

  /**
   * amount 0..1 (x MOONMIST.gain) and the moon's direction round the hall: `azimuth` = atan2(x, z) of the direction
   * from the table's centre in which the mist is brightest (behind the subject, a little to the side of its rim light).
   * `clear` = [from, to], heights in the frame as fractions from its top (0 = top, 1 = bottom): the mist is absent below
   * `from` and whole above `to`. Put `from` above the shot's lyric line. Leave it out for mist down to the horizon.
   * `height` = this shot's own thinning height (m; default MOONMIST.height): taller for a tall frame that looks up.
   */
  set(amount: number, azimuth: number, clear?: readonly [number, number], height?: number) {
    const M = MOONMIST;
    const k = URL_GAIN * amount * M.gain;
    this.mesh.visible = k > 0.0005;
    const u = this.mat.uniforms;
    u.uGain.value = k;
    u.uAz.value = azimuth;
    (u.uCol.value as THREE.Vector3).set(...M.color);
    (u.uK.value as THREE.Vector4).set(M.foot, 1 / (height ?? M.height), M.spread, M.floor);
    u.uWisp.value = M.wisp;
    if (clear) (u.uClear.value as THREE.Vector2).set(1 - 2 * clear[0], 1 - 2 * clear[1]);
    else (u.uClear.value as THREE.Vector2).set(-3, -2);
  }
}
