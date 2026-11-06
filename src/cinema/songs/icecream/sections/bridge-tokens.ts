import * as THREE from 'three';
import { text3d, whenSynced, type Text3D } from '../../../kit/text3d.ts';
import { seg, easeOutBack } from '../../../kit/anim.ts';
import { NIGHT } from './bridge-kit.ts';

/**
 * THE GLITCH-WORD CANDIES (builder E, pair 2: "Like fake sugar: gibberish,
 * 'Solid Gold Magic-karp,' tastes sweet today"). The book's ONE MODEST
 * COMPLICATION: Mink's "zero-calorie" treat is a pattern in its own number
 * space, the real glitch tokens researchers found in an AI in 2023, shown as
 * the strings themselves (with their leading space) in glowing Cherenkov mono,
 * each wrapped like a sweet in a clear cellophane twist, floating in the case.
 * Never `petertodd` (a real person's name); no game imagery (brief, Don'ts).
 *
 *   const C = new TokenCandies(tokens)       // copy.ts BRIDGE.tokens; [0] is the hero token
 *   await C.ready
 *   door.content.add(C.group)                // door-local metres
 *   C.pose(t, { on, segs, sweet })           on = time they glow in; segs = word times that
 *                                            light the hero token's three parts (" Solid / Gold /
 *                                            Magikarp"); sweet = time of the sparkle
 *
 * The hero token's parts are split from its own text (the space before "Gold"
 * and "Magikarp" does not exist in the token: it is one string).
 */

const SLEEVE_VERT = /* glsl */ `
  varying vec3 vN; varying vec3 vV; varying vec3 vP;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = position; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
const SLEEVE_FRAG = /* glsl */ `
  uniform vec3 uTint; uniform float uAmt, uTime, uSeed;
  varying vec3 vN; varying vec3 vV; varying vec3 vP;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main(){
    float f = pow(max(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0), 2.2);
    // crinkles: thin bright creases along the wrapper
    float cr = smoothstep(0.92, 1.0, sin(vP.x * 90.0 + sin(vP.y * 40.0 + uSeed) * 3.0)) * 0.5;
    float streak = smoothstep(0.85, 1.0, sin(vP.x * 9.0 + vP.y * 30.0 + uSeed * 3.0 + uTime * 0.3));
    vec3 film = 0.5 + 0.5 * cos(6.283 * (f * 1.3 + vec3(0.0, 0.33, 0.67) + uSeed));
    vec3 col = (uTint * 0.6 + film * 0.4) * (f * 0.9 + cr * 0.35 + streak * 0.25) * uAmt;
    gl_FragColor = vec4(col, 1.0);
  }`;

function sleeveMaterial(seed: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uTint: { value: new THREE.Color('#9CC2FF') }, uAmt: { value: 0 }, uTime: { value: 0 }, uSeed: { value: seed } },
    vertexShader: SLEEVE_VERT,
    fragmentShader: SLEEVE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** a candy wrapper's twisted end: pinched, then flaring in pleats (axis +x, base at x = 0) */
function twistGeometry(r: number, len: number) {
  const pts: THREE.Vector2[] = [];
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    // radius: r at the body → pinch at 30% → flare to 0.9 r at the tip
    const rad = u < 0.3 ? r * (1 - 0.85 * Math.sin((u / 0.3) * Math.PI * 0.5)) : r * (0.15 + 0.75 * Math.pow((u - 0.3) / 0.7, 0.7));
    pts.push(new THREE.Vector2(Math.max(0.0005, rad), u * len));
  }
  const g = new THREE.LatheGeometry(pts, 48);
  // pleats: radial ripples that twist along the length
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const u = y / len;
    const k = 1 + 0.18 * Math.max(0, u - 0.3) * Math.sin(a * 14 + u * 9);
    p.setXYZ(i, x * k, y, z * k);
  }
  g.computeVertexNormals();
  g.rotateZ(-Math.PI / 2); // lathe axis y → +x
  return g;
}

interface Candy {
  group: THREE.Group;
  base: Text3D;
  parts: Text3D[];
  sleeves: THREE.ShaderMaterial[];
  home: THREE.Vector3;
  phase: number;
  scale: number;
}

export class TokenCandies {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  private candies: Candy[] = [];
  private sparks: THREE.Points;
  private sparkMat: THREE.PointsMaterial;

  constructor(tokens: string[]) {
    const homes = [new THREE.Vector3(0, 1.12, -0.18), new THREE.Vector3(-0.13, 1.52, -0.36), new THREE.Vector3(0.1, 0.88, -0.3)];
    const sizes = [0.034, 0.03, 0.026];
    const waits: Promise<void>[] = [];
    tokens.slice(0, 3).forEach((tok, k) => {
      const g = new THREE.Group();
      const base = text3d(tok, { font: 'monoMed', size: sizes[k], color: NIGHT.ai, intensity: 1.0, anchorX: 'center', anchorY: 'middle' });
      base.renderOrder = 4;
      g.add(base);
      const c: Candy = { group: g, base, parts: [], sleeves: [], home: homes[k], phase: k * 2.1, scale: 1 };
      this.candies.push(c);
      this.group.add(g);
      waits.push(
        whenSynced(base).then(() => {
          const bb = base.textRenderInfo!.blockBounds;
          const w = bb[2] - bb[0];
          const h = (bb[3] - bb[1]) * 0.85;
          const r = h * 0.95;
          const sl = sleeveMaterial(k * 1.7);
          const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w * 1.08, 40, 1, true), sl);
          body.rotation.z = Math.PI / 2;
          const tm = sleeveMaterial(k * 1.7 + 0.5);
          const tL = new THREE.Mesh(twistGeometry(r, r * 2.6), tm);
          tL.position.x = -w * 0.54;
          tL.rotation.z = Math.PI;
          const tR = new THREE.Mesh(twistGeometry(r, r * 2.6), tm);
          tR.position.x = w * 0.54;
          g.add(body, tL, tR);
          c.sleeves.push(sl, tm);
          // the hero token: three lit parts over the dim base, by character position (monospace)
          if (k === 0) {
            const cut = [0, tok.indexOf('Gold'), tok.indexOf('Magikarp'), tok.length];
            const adv = w / tok.length;
            for (let s = 0; s < 3; s++) {
              const str = tok.slice(cut[s], cut[s + 1]);
              const pt = text3d(str, { font: 'monoMed', size: sizes[k], color: NIGHT.aiHot, intensity: 2.6, anchorX: 'left', anchorY: 'middle' });
              pt.position.set(bb[0] + cut[s] * adv, 0, 0.0005);
              pt.renderOrder = 5;
              g.add(pt);
              c.parts.push(pt);
            }
          }
        }),
      );
    });
    // sparkles (the "tastes sweet" burst)
    const n = 90;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.sin(i * 12.9898) * 43758.5453;
      const b = Math.sin(i * 78.233) * 43758.5453;
      const c2 = Math.sin(i * 39.425) * 43758.5453;
      pos[i * 3] = ((a - Math.floor(a)) - 0.5) * 0.6;
      pos[i * 3 + 1] = 0.55 + (b - Math.floor(b)) * 1.3;
      pos[i * 3 + 2] = -0.1 - (c2 - Math.floor(c2)) * 0.45;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sparkMat = new THREE.PointsMaterial({ color: '#BFD5FF', size: 0.012, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.sparks = new THREE.Points(sg, this.sparkMat);
    this.group.add(this.sparks);
    this.ready = Promise.all(waits).then(() => undefined);
  }

  pose(t: number, o: { heroOnly?: boolean; on: number; segs: number[]; sweet: number }) {
    const inP = seg(t, o.on, o.on + 0.5);
    this.candies.forEach((c, k) => {
      const d = o.on + k * 0.12;
      const a = easeOutBack(seg(t, d, d + 0.45));
      const bob = Math.sin(t * 1.6 + c.phase) * 0.018;
      c.group.visible = !(o.heroOnly && k !== 0);
      c.group.position.set(c.home.x + Math.sin(t * 0.7 + c.phase) * 0.012, c.home.y + bob + (1 - a) * -0.05, c.home.z);
      c.group.rotation.set(Math.sin(t * 0.9 + c.phase) * 0.12, Math.sin(t * 0.5 + c.phase) * 0.22, Math.sin(t * 1.1 + c.phase) * 0.06 + (k === 1 ? 0.18 : k === 2 ? -0.12 : 0));
      c.group.scale.setScalar(Math.max(0.001, a));
      // the base glow: dim before the line, full once on
      (c.base as unknown as { color: THREE.Color }).color = new THREE.Color(NIGHT.ai).multiplyScalar(0.35 + (k === 0 ? 0.9 : 1.6) * inP);
      for (const s of c.sleeves) {
        s.uniforms.uAmt.value = 0.15 + 0.85 * inP;
        s.uniforms.uTime.value = t;
      }
      c.parts.forEach((p, s) => {
        const w = o.segs[s] ?? 1e9;
        const lit = seg(t, w - 0.02, w + 0.12);
        p.fillOpacity = lit;
        p.visible = lit > 0.01;
      });
    });
    const sp = t >= o.sweet ? Math.exp(-(t - o.sweet) / 0.5) * Math.min(1, (t - o.sweet) / 0.05) : 0;
    this.sparkMat.opacity = 0.9 * sp;
    this.sparks.rotation.y = t * 0.2;
    this.sparks.scale.setScalar(0.8 + 0.4 * (1 - sp));
  }
}
