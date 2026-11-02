import * as THREE from 'three';

/**
 * SEARCHLIGHTS (sweep 7, verse 2): a battery of WWII-style anti-aircraft searchlights in the city beyond the north end,
 * their beams standing up into the night haze behind the scoreboard while the crowd plays the war (the home-front
 * poster of planes, WORLD WAR II on the board). Each beam is a narrow shaft of lit haze, drawn analytically: per pixel
 * the view ray's closest approach to the beam's axis, a Gaussian cross-section (widening a little with height) and
 * the haze thinning with height, so the shaft is brightest low down and fades up into the sky. The mesh is only a
 * proxy (a long box round the axis, back faces, additive, no depth write): the stands in front hide its foot.
 *
 *   const sl = new Searchlights(SEARCHLIGHTS);   group.add(sl.group);
 *   sl.pose(t, level);                           // level 0 → off; each beam sweeps slowly on its own phase
 */

export interface SearchlightSpec {
  /** the lamp on the ground (world m) */
  at: [number, number, number];
  /** the beam's mean direction: lean across (deg, + = toward +x), lean toward the field (deg, + = toward +z), from straight up */
  lean: number;
  tilt: number;
  /** the slow sweep: amplitude (deg, across), period (s), phase (0-1) */
  sweep: number;
  period: number;
  phase: number;
}

export interface SearchlightOpts {
  beams: SearchlightSpec[];
  /** the shaft's half-width at the lamp (m) and how much it widens per metre of height */
  width: number;
  spread: number;
  /** the beam's length (m) and the haze's e-folding height (m): the shaft fades over this */
  length: number;
  fall: number;
  /** the shaft's colour (a carbon arc's cold white) and brightness */
  color: [number, number, number];
  power: number;
}

const FRAG = /* glsl */ `
  uniform vec3 uA, uDir, uCol;
  uniform float uW, uK, uLen, uFall;
  varying vec3 vW;
  void main(){
    vec3 ro = cameraPosition;
    vec3 rd = normalize(vW - ro);
    vec3 w0 = ro - uA;
    float b = dot(rd, uDir), d = dot(rd, w0), e = dot(uDir, w0);
    float den = max(1.0 - b * b, 1e-4);
    float s = (b * e - d) / den;
    float h = (e - b * d) / den;
    if (s < 0.0) discard;
    h = clamp(h, 0.0, uLen);
    vec3 p1 = ro + rd * max(s, 0.0);
    vec3 p2 = uA + uDir * h;
    float dm = length(p1 - p2);
    float w = uW + uK * h;
    // the shaft's lit haze along the ray: a Gaussian tube integrated across it (w·√π / sinθ, sinθ kept off 0)
    float prof = exp(-dm * dm / (w * w)) * w * 1.7725 / max(sqrt(den), 0.25);
    float along = smoothstep(0.0, 8.0, h) * exp(-h / uFall) * (1.0 - smoothstep(uLen * 0.55, uLen, h));
    gl_FragColor = vec4(uCol * prof * along, 1.0);
  }`;

class Shaft {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(o: SearchlightOpts) {
    const r = (o.width + o.spread * o.length) * 3;
    const g = new THREE.BoxGeometry(r * 2, o.length, r * 2);
    g.translate(0, o.length / 2, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uA: { value: new THREE.Vector3() },
        uDir: { value: new THREE.Vector3(0, 1, 0) },
        uCol: { value: new THREE.Vector3() },
        uW: { value: o.width },
        uK: { value: o.spread },
        uLen: { value: o.length },
        uFall: { value: o.fall },
      },
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const D2R = Math.PI / 180;

export class Searchlights {
  readonly group = new THREE.Group();
  private shafts: Shaft[];
  constructor(readonly o: SearchlightOpts) {
    this.shafts = o.beams.map(() => new Shaft(o));
    for (const s of this.shafts) this.group.add(s.mesh);
    this.group.name = 'sd-searchlights';
  }
  /** the beams at time t (s), at `level` (0 = off) */
  pose(t: number, level: number) {
    this.group.visible = level > 1e-4;
    if (!this.group.visible) return;
    const o = this.o;
    o.beams.forEach((b, i) => {
      const s = this.shafts[i];
      const u = s.mat.uniforms;
      // a slow sweep across, eased at its ends (a sine), the lean toward the field fixed
      const across = (b.lean + b.sweep * Math.sin(2 * Math.PI * (t / b.period + b.phase))) * D2R;
      const toward = b.tilt * D2R;
      const dir = new THREE.Vector3(Math.sin(across), Math.cos(across) * Math.cos(toward), Math.cos(across) * Math.sin(toward)).normalize();
      u.uA.value.set(b.at[0], b.at[1], b.at[2]);
      u.uDir.value.copy(dir);
      u.uCol.value.set(o.color[0], o.color[1], o.color[2]).multiplyScalar(o.power * level);
      s.mesh.position.copy(u.uA.value);
      s.mesh.quaternion.setFromUnitVectors(UP, dir);
    });
  }
}
