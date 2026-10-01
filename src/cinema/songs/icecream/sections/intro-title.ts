import * as THREE from 'three';
import { blockFont, type BlockFont } from '../../../heroes/blocktype.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { IC } from '../palette.ts';

/**
 * The intro's title (builder B): ICE CREAM in glossy, puffy 3D candy type
 * (Fraunces 700, extruded with a deep round bevel), strawberry pink with a mint
 * glaze dripping down from the top of every letter, and a mono sub line under
 * it. Letters spring up one by one (staggered, with overshoot). Built at setup
 * from copy.ts (reload to see edits).
 *
 *   const title = await IntroTitle.build(INTRO.title, INTRO.sub, env)
 *   title.group: origin at the baseline centre of the word, cap height 1 (scale the group)
 *   title.update(t, t0, { sub0, out })  letters land from t0 (stagger LETTER_GAP), the sub line from sub0
 */

/** seconds between letters landing */
const LETTER_GAP = 0.055;
/** a letter's spring (Hz, damping) */
const SPRING = { f: 2.4, d: 0.42 };

const GLAZE = /* glsl */ `
float tHash(float n){ return fract(sin(n*127.1 + 311.7)*43758.5453); }
// how far the glaze runs down (cap-height units from the top) at x
float glazeRun(float x){
  float c = floor(x*5.0);
  float run = 0.0;
  for(int k=-1; k<=1; k++){
    float cc = c + float(k);
    float xi = (cc + 0.2 + 0.6*tHash(cc)) / 5.0;
    float len = 0.12 + 0.42*pow(tHash(cc*1.7 + 3.0), 1.6);
    float w = 0.035 + 0.02*tHash(cc*2.3);
    float d = abs(x - xi);
    // a finger with a rounded drop at its end
    float f = len * sqrt(max(0.0, 1.0 - (d*d)/(w*w)));
    run = max(run, f);
  }
  return run;
}
`;

export class IntroTitle {
  readonly group = new THREE.Group();
  readonly letters: THREE.Mesh[] = [];
  readonly sub: Text3D;
  private homes: THREE.Vector3[] = [];
  width = 0;
  private constructor(font: BlockFont, word: string, subText: string, env: THREE.Texture) {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(IC.pink).lerp(new THREE.Color(IC.pinkDeep), 0.15),
      roughness: 0.22,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      sheen: 0.6,
      sheenColor: new THREE.Color('#FFE3F0'),
      sheenRoughness: 0.3,
      envMap: env,
      envMapIntensity: 1.1,
    });
    const mint = new THREE.Color(IC.mint).lerp(new THREE.Color('#FFFFFF'), 0.1);
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uMint = { value: mint };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aWX; varying vec3 vTP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTP = vec3(position.x + aWX, position.y, position.z);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vTP; uniform vec3 uMint;\n${GLAZE}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float run = glazeRun(vTP.x);
          float edge = 1.04 - 0.16 - run;
          float glaze = smoothstep(edge - 0.012, edge + 0.012, vTP.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, uMint, glaze);`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, glaze);');
    };
    const { xs, width } = font.layout(word, 0.02);
    this.width = width;
    [...word].forEach((ch, i) => {
      if (ch === ' ') return;
      const g = font.glyph(ch).clone();
      const x = xs[i] - width / 2;
      const n = g.getAttribute('position').count;
      g.setAttribute('aWX', new THREE.BufferAttribute(new Float32Array(n).fill(x), 1));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.position.set(x, 0, 0);
      m.castShadow = true;
      this.homes.push(m.position.clone());
      this.letters.push(m);
      this.group.add(m);
    });
    this.sub = text3d(subText, { font: 'monoMed', size: 0.13, color: IC.cream, intensity: 1.4, letterSpacing: 0.12, anchorX: 'center', anchorY: 'top' });
    this.sub.position.set(0, -0.26, 0.05);
    this.group.add(this.sub);
  }
  static async build(word: string, sub: string, env: THREE.Texture) {
    const font = await blockFont({ depth: 0.42, bevel: 0.11, bevelSegments: 7, curveSegments: 8 }, '/fonts/static/Fraunces-700.ttf');
    return new IntroTitle(font, word, sub, env);
  }
  update(t: number, t0: number, o: { sub0: number; out?: number } = { sub0: t0 + 0.5 }) {
    const n = this.letters.length;
    this.letters.forEach((m, i) => {
      const tl = t0 + i * LETTER_GAP;
      const x = t - tl;
      if (x <= 0) {
        m.visible = false;
        return;
      }
      m.visible = true;
      const w = 2 * Math.PI * SPRING.f;
      const sp = 1 - Math.exp(-SPRING.d * w * x) * Math.cos(w * Math.sqrt(1 - SPRING.d * SPRING.d) * x);
      const h = this.homes[i];
      m.position.set(h.x, h.y - (1 - sp) * 0.9, h.z);
      const sq = Math.max(0.0001, sp);
      m.scale.set(1 + (1 - sp) * 0.25, sq, 1);
      m.rotation.z = (1 - sp) * (i % 2 ? 0.25 : -0.25) * (1 - i / n);
    });
    const s = Math.min(1, Math.max(0, (t - o.sub0) / 0.4));
    this.sub.visible = s > 0;
    this.sub.fillOpacity = s * s * (3 - 2 * s);
    this.sub.position.y = -0.26 - (1 - s) * 0.06;
    if (o.out !== undefined) this.group.visible = t < o.out;
  }
}
