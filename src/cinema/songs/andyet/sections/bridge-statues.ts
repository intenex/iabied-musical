import * as THREE from 'three';
import { setText, text3d, type Text3D } from '../../../kit/text3d.ts';
import { clamp01, seg, smooth } from '../../../kit/anim.ts';
import { BRIDGE } from '../copy.ts';

/**
 * BRIDGE S6 (builder E) · "We're statues talkin' one word an hour, flat"
 *
 * To a mind running 10,000× faster, people barely move (Ch. 1, endnote 2).
 * The human pieces freeze into veined marble from the base up (a marble
 * skin drawn over B's pieces, sharing their skeletons: B's files untouched).
 * Over the talking one, a speech bubble gets out one letter at a time while
 * the clock beside it (the AI's clock) spins through a whole hour:
 * 1 WORD / HOUR.
 *
 * Words: copy.ts BRIDGE.statues.
 */

// ---------------------------------------------------------------- marble skin over any mesh tree
const MARBLE_HEAD = /* glsl */ `
  uniform float uFront, uFrontSoft, uMarble;
  varying vec3 vWPos;
  float mh(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float mn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(mh(i), mh(i+vec3(1,0,0)), f.x), mix(mh(i+vec3(0,1,0)), mh(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(mh(i+vec3(0,0,1)), mh(i+vec3(1,0,1)), f.x), mix(mh(i+vec3(0,1,1)), mh(i+vec3(1,1,1)), f.x), f.y), f.z); }
  float mfbm(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*mn(p); p = p*2.07 + 11.3; a *= 0.5; } return s; }
`;

export function marbleMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xe9e6e0, roughness: 0.32, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.2 });
  const u = { uFront: { value: -10 }, uFrontSoft: { value: 0.02 }, uMarble: { value: 1 } };
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  m.polygonOffsetUnits = -4;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + MARBLE_HEAD)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if(vWPos.y > uFront) discard;
        vec3 q = vWPos * 9.0;
        float w = mfbm(q * 0.7);
        float vein = abs(sin(dot(q, vec3(0.7, 0.45, 0.55)) * 1.3 + w * 7.0));
        vein = 1.0 - smoothstep(0.0, 0.06, vein);
        float fine = 1.0 - smoothstep(0.0, 0.03, abs(sin(dot(q, vec3(-0.3, 0.8, 0.5)) * 3.1 + w * 11.0)));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.44, 0.5), clamp(vein * 0.85 + fine * 0.35, 0.0, 1.0));
        diffuseColor.rgb *= 0.92 + 0.08 * mfbm(q * 2.3);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // the freeze front: a cold rim of light creeping up the body
        float edge = exp(-max(uFront - vWPos.y, 0.0) / max(uFrontSoft, 1e-4));
        totalEmissiveRadiance += vec3(0.45, 0.65, 1.3) * edge * 2.5;`,
      );
  };
  return { mat: m, u };
}

/** draw a marble skin over every opaque mesh under `root` (skinned meshes share their skeleton) */
export function marbleSkin(root: THREE.Object3D) {
  const { mat, u } = marbleMaterial();
  const added: THREE.Mesh[] = [];
  const list: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry?.getAttribute('position')) return;
    const mm = m.material as THREE.Material;
    if (Array.isArray(mm) || mm.transparent || (mm as THREE.MeshBasicMaterial).blending === THREE.AdditiveBlending) return;
    list.push(m);
  });
  for (const m of list) {
    let k: THREE.Mesh;
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) {
      const s = m as THREE.SkinnedMesh;
      const sk = new THREE.SkinnedMesh(s.geometry, mat);
      sk.bind(s.skeleton, s.bindMatrix);
      sk.frustumCulled = false;
      k = sk;
    } else {
      k = new THREE.Mesh(m.geometry, mat);
    }
    k.renderOrder = 1;
    m.add(k);
    added.push(k);
  }
  return {
    u,
    mat,
    set(front: number, on = true) {
      u.uFront.value = front;
      for (const k of added) k.visible = on;
    },
  };
}

// ---------------------------------------------------------------- the speech bubble and the AI's clock
function bubbleShape(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  // the tail, pointing down-left at the speaker
  s.lineTo(-w * 0.22, -h / 2);
  s.lineTo(-w * 0.36, -h / 2 - h * 0.42);
  s.lineTo(-w * 0.06, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

export class Statues {
  readonly group = new THREE.Group();
  readonly bubble = new THREE.Group();
  readonly clock = new THREE.Group();
  private letters: Text3D;
  private ghost: Text3D;
  private minute: THREE.Mesh;
  private hourH: THREE.Mesh;
  private rate: Text3D;
  private sub: Text3D;
  private sweep: THREE.Mesh;
  private sweepMat: THREE.ShaderMaterial;
  readonly W = 0.42;
  constructor() {
    const S = BRIDGE.statues;
    const W = this.W;
    const H = 0.15;
    const g = new THREE.ExtrudeGeometry(bubbleShape(W, H, 0.05), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 12 });
    g.translate(0, 0, -0.012);
    const paper = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xe8e2d4, roughness: 0.75, sheen: 0.3, emissive: new THREE.Color(0.07, 0.075, 0.09) }));
    this.bubble.add(paper);
    // the sentence: the words still to come are faint pencil; the first word inks in a letter at a time
    this.ghost = text3d(S.bubble, { font: 'serifItalic', size: 0.062, color: new THREE.Color(0.55, 0.52, 0.48), anchorX: 'left' });
    this.letters = text3d('', { font: 'serifBold', size: 0.062, color: new THREE.Color(0.06, 0.05, 0.05), anchorX: 'left' });
    this.ghost.position.set(-W / 2 + 0.035, 0.0, 0.006);
    this.letters.position.set(-W / 2 + 0.035, 0.0, 0.008);
    this.bubble.add(this.ghost, this.letters);
    this.group.add(this.bubble);
    // the AI's clock: a full hour goes round while one word gets out
    const R = 0.11;
    const face = new THREE.Mesh(new THREE.CircleGeometry(R, 72), new THREE.MeshPhysicalMaterial({ color: 0x0b0e14, roughness: 0.3, clearcoat: 1 }));
    this.clock.add(face);
    const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.005, 0.018, 0.002), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.92, 1.0) }), 12);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      m.makeRotationZ(-a).setPosition(Math.sin(a) * R * 0.82, Math.cos(a) * R * 0.82, 0.002);
      ticks.setMatrixAt(i, m);
    }
    this.clock.add(ticks);
    // the swept hour lights up behind the minute hand
    this.sweepMat = new THREE.ShaderMaterial({
      uniforms: { uU: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uU; varying vec2 vUv; void main(){ vec2 p = vUv*2.0-1.0; float r = length(p); float a = fract(atan(p.x, p.y)/6.2831853);
        float on = step(a, uU) * smoothstep(0.98, 0.9, r) * smoothstep(0.05, 0.12, r); gl_FragColor = vec4(vec3(0.12, 0.25, 0.75) * on * (0.4 + 0.6*a/max(uU,1e-3)), 1.0); }`,
    });
    this.sweep = new THREE.Mesh(new THREE.CircleGeometry(R * 0.95, 72), this.sweepMat);
    this.sweep.position.z = 0.001;
    this.clock.add(this.sweep);
    const hand = (len: number, w: number, col: THREE.Color) => {
      const hg = new THREE.BoxGeometry(w, len, 0.003);
      hg.translate(0, len / 2 - len * 0.12, 0.004);
      const mm = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ color: col }));
      this.clock.add(mm);
      return mm;
    };
    this.minute = hand(R * 0.86, 0.006, new THREE.Color(1.4, 1.6, 2.2));
    this.hourH = hand(R * 0.55, 0.01, new THREE.Color(0.9, 0.92, 1.0));
    const bez = new THREE.Mesh(new THREE.TorusGeometry(R, 0.006, 10, 72), new THREE.MeshPhysicalMaterial({ color: 0x9aa4b4, metalness: 1, roughness: 0.25 }));
    this.clock.add(bez);
    const lab = text3d(S.clock, { font: 'monoMed', size: 0.016, color: new THREE.Color(0.7, 0.8, 1.0), intensity: 1.0, letterSpacing: 0.12 });
    lab.position.set(0, R + 0.03, 0);
    this.clock.add(lab);
    this.rate = text3d(S.rate, { font: 'display', size: 0.075, color: new THREE.Color(0.75, 0.88, 1.4), intensity: 1.6 });
    this.rate.position.set(0, -R - 0.06, 0);
    this.sub = text3d(S.sub, { font: 'monoMed', size: 0.016, color: new THREE.Color(0.7, 0.8, 1.0), intensity: 0.9, letterSpacing: 0.12 });
    this.sub.position.set(0, -R - 0.115, 0);
    this.clock.add(this.rate, this.sub);
    this.group.add(this.clock);
  }

  /** the first word, letter by letter (call from prepare: changes text) */
  type(u: number) {
    const word = BRIDGE.statues.bubble.split(' ')[0];
    const n = Math.min(word.length, Math.floor(clamp01(u) * word.length + 1e-6));
    const s = word.slice(0, n);
    setText(this.letters, s);
  }

  /** u: 0..1 through the AI's hour (one turn of the minute hand) */
  update(t: number, u: number, on: number) {
    this.minute.rotation.z = -u * Math.PI * 2;
    this.hourH.rotation.z = -((10 + u) / 12) * Math.PI * 2;
    this.sweepMat.uniforms.uU.value = clamp01(u);
    this.group.visible = on > 0.001;
    this.bubble.scale.setScalar(Math.max(0.001, smooth(on)) * 0.78);
    this.clock.scale.setScalar(Math.max(0.001, smooth(seg(on, 0.2, 1))) * 0.78);
    this.rate.fillOpacity = smooth(seg(u, 0.05, 0.25));
    this.sub.fillOpacity = smooth(seg(u, 0.15, 0.35));
    void t;
  }
}
