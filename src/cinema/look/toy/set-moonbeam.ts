import * as THREE from 'three';
import { ROOM, WINDOW } from './set-layout.ts';

/**
 * THE MOONBEAM (the dark kitchen): the window's light as a faint shaft of haze from the window to the floor, the
 * mullions and the transom striping it, dust drifting in it. A prism from the window opening along the moonlight,
 * drawn additively on its far (back) faces so it reads the same from inside the beam or outside it; each fragment
 * looks back along the light to the window plane to find the panes and the bars. Pure function of t.
 *
 *   const beam = buildMoonbeam()      // add beam.mesh to the set
 *   beam.update(lightDir, level, colour, t)   // lightDir: the direction the light travels (into the room, down)
 */

const VERT = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const FRAG = /* glsl */ `
  uniform vec3 uL;
  uniform float uI;
  uniform float uTime;
  uniform vec3 uCol;
  uniform vec4 uWin;
  uniform float uZ;
  uniform vec3 uBars; // mullion x 1, mullion x 2, transom y
  varying vec3 vW;
  float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float bar(float d, float w) { return 1.0 - smoothstep(w * 0.5, w, abs(d)); }
  /** the haze at p: what of the window the light at p came through, thinning down the shaft, plus drifting dust */
  float haze(vec3 p) {
    float s = (p.z - uZ) / max(0.05, uL.z);
    if (s < 0.0) return 0.0;
    vec3 pw = p - uL * s;
    float soft = 0.05;
    float ex = smoothstep(uWin.x, uWin.x + soft, pw.x) * (1.0 - smoothstep(uWin.y - soft, uWin.y, pw.x));
    float ey = smoothstep(uWin.z, uWin.z + soft, pw.y) * (1.0 - smoothstep(uWin.w - soft, uWin.w, pw.y));
    float bars = max(max(bar(pw.x - uBars.x, 0.05), bar(pw.x - uBars.y, 0.05)), bar(pw.y - uBars.z, 0.05));
    float a = ex * ey * (1.0 - 0.85 * bars);
    a *= exp(-s * 0.3) * smoothstep(0.02, 0.35, p.y);
    float dust = n3(p * 6.0 + vec3(0.0, -uTime * 0.04, uTime * 0.025));
    return a * (0.65 + 0.55 * dust);
  }
  void main() {
    // march the view ray through the shaft up to this far face (or from inside it): the light it crosses
    vec3 ro = cameraPosition;
    vec3 rd = vW - ro;
    float len = length(rd);
    rd /= len;
    float stepL = len / 14.0;
    float acc = 0.0;
    for (int i = 0; i < 14; i++) acc += haze(ro + rd * (stepL * (float(i) + 0.5)));
    float a = acc * stepL;
    // motes: bright specks where the ray meets the beam near this face
    float motes = pow(n3(vW * 34.0 + vec3(uTime * 0.03, uTime * 0.05, 0.0)), 16.0) * 3.0 * haze(vW);
    a += motes;
    gl_FragColor = vec4(uCol * a * uI, 1.0);
  }`;

export interface Moonbeam {
  mesh: THREE.Mesh;
  update(dir: THREE.Vector3, level: number, col: THREE.Color, t: number): void;
}

export function buildMoonbeam(): Moonbeam {
  // the opening on the room side of the window's reveal
  const z = ROOM.back;
  const x0 = WINDOW.x0, x1 = WINDOW.x1, y0 = WINDOW.y0, y1 = WINDOW.y1;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(8 * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // the four sides of the prism (window corners 0..3, floor corners 4..7); no window face, no floor face
  // corners: 0 (x0,y0) 1 (x1,y0) 2 (x1,y1) 3 (x0,y1)
  geo.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]);
  const uniforms = {
    uL: { value: new THREE.Vector3(0, -0.5, 0.85) },
    uI: { value: 0 },
    uTime: { value: 0 },
    uCol: { value: new THREE.Color(0x9db4ff) },
    uWin: { value: new THREE.Vector4(x0 + WINDOW.frame, x1 - WINDOW.frame, y0 + WINDOW.frame, y1 - WINDOW.frame) },
    uZ: { value: z },
    uBars: { value: new THREE.Vector3(WINDOW.mullions[0], WINDOW.mullions[1], WINDOW.transom) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'moonbeam';
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  mesh.visible = false;
  const corners: [number, number][] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  return {
    mesh,
    update(dir, level, col, t) {
      mesh.visible = level > 0.002 && dir.y < -0.05;
      if (!mesh.visible) return;
      const L = dir.clone().normalize();
      corners.forEach(([x, y], i) => {
        pos.set([x, y, z], i * 3);
        // down along the light to the floor
        const s = y / -L.y;
        pos.set([x + L.x * s, 0, z + L.z * s], (i + 4) * 3);
      });
      geo.attributes.position.needsUpdate = true;
      uniforms.uL.value.copy(L);
      uniforms.uI.value = level;
      uniforms.uCol.value.copy(col);
      uniforms.uTime.value = t;
    },
  };
}
