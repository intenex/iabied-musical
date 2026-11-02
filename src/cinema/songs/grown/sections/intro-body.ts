import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { lamp, LAMP_GLSL } from './intro-look.ts';
import type { GlyphAtlas } from './intro-atlas.ts';
import { BAR_CHARS, C_PLATEN, P0, metalMaterial, swing, type Strike } from './intro-typewriter.ts';
import { INTRO } from '../copy.ts';

/**
 * The rest of the machine, so it reads as a typewriter in the wide shots:
 * four rows of round glass-topped keys on exposed levers, black enamel side
 * frames, ribbon spools, the carriage rail and the chrome return lever.
 * Keys dip when their typebar fires.
 */

/** key legends, four rows (copy.ts INTRO.typewriter.keycaps) */
const ROWS = INTRO.typewriter.keycaps;
const PITCH = 1.95;

export class TypewriterBody {
  readonly group = new THREE.Group();
  /**
   * the chrome return lever, rooted in the platen's left knob. It rides with the platen, not the keys: the section adds
   * it to the typewriter's fixed group (with the platen), while `group` rides the carriage with the typebars. On the
   * carriage it slid through the knob as the line was typed (the outro's "Nobody knows", sweep 7).
   */
  readonly lever = new THREE.Group();
  readonly keys: THREE.InstancedMesh;
  readonly levers: THREE.InstancedMesh;
  private keyHome: THREE.Vector3[] = [];
  private keyBar: number[] = [];
  private leverEnd: THREE.Vector3[] = [];
  readonly enamel: THREE.ShaderMaterial;
  readonly chrome: THREE.ShaderMaterial;

  constructor(atlas: GlyphAtlas) {
    this.enamel = enamelMaterial();
    this.chrome = metalMaterial({ axis: new THREE.Vector3(1, 0, 0), freq: 90 });
    const S = P0.clone().add(new THREE.Vector3(0, -6.2, 0.4));
    // ---- keys
    const codes: number[] = [];
    ROWS.forEach((row, r) => {
      [...row].forEach((ch, i) => {
        const x = (i - (row.length - 1) / 2) * PITCH + r * 0.45 - 0.4;
        const z = S.z + 11.5 + r * 1.95;
        const y = S.y - 0.6 - r * 0.72;
        this.keyHome.push(new THREE.Vector3(x, y, z));
        this.keyBar.push(BAR_CHARS.indexOf(ch));
        codes.push(atlas.code(ch.toUpperCase()));
        this.leverEnd.push(new THREE.Vector3(x * 0.55, S.y - 2.6, S.z + 3.2));
      });
    });
    const n = this.keyHome.length;
    const keyGeo = new THREE.CylinderGeometry(0.66, 0.62, 0.34, 40, 1);
    this.keys = new THREE.InstancedMesh(keyGeo, keyMaterial(atlas), n);
    this.keys.geometry.setAttribute('aCode', new THREE.InstancedBufferAttribute(new Float32Array(codes), 1));
    this.keys.frustumCulled = false;
    const leverGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 8, 1);
    leverGeo.translate(0, 0.5, 0);
    this.levers = new THREE.InstancedMesh(leverGeo, this.chrome, n);
    this.levers.frustumCulled = false;
    this.group.add(this.keys, this.levers);
    // spacebar
    const space = new THREE.Mesh(new RoundedBoxGeometry(11, 0.3, 0.9, 2, 0.12), this.enamel);
    space.position.set(0.5, S.y - 3.6, S.z + 19.6);
    this.group.add(space);
    // ---- frame: side plates, front apron, rail, spools, lever
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new RoundedBoxGeometry(1.0, 8.5, 25, 3, 0.45), this.enamel);
      side.position.set(sx * 13.6, S.y + 0.9, S.z + 6.5);
      side.rotation.x = -0.12;
      this.group.add(side);
      const spool = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.7, 64), this.enamel);
      spool.position.set(sx * 8.4, C_PLATEN.y - 1.1, C_PLATEN.z + 3.6);
      this.group.add(spool);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 24), this.chrome);
      hub.position.copy(spool.position).add(new THREE.Vector3(0, 0.1, 0));
      this.group.add(hub);
    }
    const apron = new THREE.Mesh(new RoundedBoxGeometry(27.2, 3.2, 1.0, 3, 0.4), this.enamel);
    apron.position.set(0, S.y - 3.4, S.z + 22.4);
    apron.rotation.x = -0.35;
    this.group.add(apron);
    const deck = new THREE.Mesh(new RoundedBoxGeometry(27.2, 0.6, 12.5, 2, 0.25), this.enamel);
    deck.position.set(0, S.y - 3.9, S.z + 15.5);
    deck.rotation.x = 0.36;
    this.group.add(deck);
    const rail = new THREE.Mesh(new RoundedBoxGeometry(36, 1.0, 1.6, 2, 0.3), this.chrome);
    rail.position.set(0, C_PLATEN.y - 0.4, C_PLATEN.z - 2.6);
    this.group.add(rail);
    const lever = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-15.9, C_PLATEN.y + 0.2, 0.4),
          new THREE.Vector3(-16.6, C_PLATEN.y + 2.4, 2.0),
          new THREE.Vector3(-17.4, C_PLATEN.y + 3.4, 5.2),
          new THREE.Vector3(-17.2, C_PLATEN.y + 3.7, 8.2),
        ]),
        48,
        0.2,
        16,
      ),
      this.chrome,
    );
    this.lever.add(lever);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), this.enamel);
    knob.position.set(-17.2, C_PLATEN.y + 3.7, 8.4);
    this.lever.add(knob);
    this.pose(0, []);
  }

  pose(t: number, strikes: Strike[]) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < this.keyHome.length; i++) {
      let d = 0;
      for (const s of strikes) {
        if (s.ghost || s.bar !== this.keyBar[i]) continue;
        d = Math.max(d, swing(t + 0.02, s.t));
      }
      const p = this.keyHome[i].clone().add(new THREE.Vector3(0, -0.45 * d, 0.1 * d));
      m.compose(p, q.identity(), new THREE.Vector3(1, 1, 1));
      this.keys.setMatrixAt(i, m);
      // lever from under the key back into the machine
      const a = p.clone().add(new THREE.Vector3(0, -0.15, 0));
      const b = this.leverEnd[i];
      const dir = b.clone().sub(a);
      const len = dir.length();
      q.setFromUnitVectors(up, dir.normalize());
      m.compose(a, q, new THREE.Vector3(1, len, 1));
      this.levers.setMatrixAt(i, m);
    }
    this.keys.instanceMatrix.needsUpdate = true;
    this.levers.instanceMatrix.needsUpdate = true;
  }
}

const VERT = /* glsl */ `
  varying vec3 vW; varying vec3 vN; varying vec3 vO;
  #ifdef KEY
  attribute float aCode; varying float vCode;
  #endif
  void main(){
    mat4 M = modelMatrix;
    #ifdef USE_INSTANCING
    M = M * instanceMatrix;
    #endif
    vec4 w = M * vec4(position, 1.0);
    vW = w.xyz; vO = position; vN = normalize(mat3(M) * normal);
    #ifdef KEY
    vCode = aCode;
    #endif
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

/** black enamel: deep base, a clearcoat that mirrors the lamp, faint engraved pinstripes */
export function enamelMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...lamp },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      ${NOISE}
      ${LAMP_GLSL}
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 V = normalize(cameraPosition - vW);
        vec3 L; vec3 E = lampAt(vW, L);
        float dif = max(dot(n, L), 0.0);
        vec3 R = reflect(-V, n);
        float s = max(dot(R, L), 0.0);
        float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
        vec3 col = vec3(0.012, 0.011, 0.012) * E * dif;
        col += E * (pow(s, 300.0) * 4.0 + pow(s, 30.0) * 0.06) * (0.2 + fres);
        col += uRimCol * fres * 0.6;
        float f = (vO.y + vO.z) * 9.0;
        col += vec3(0.93, 0.89, 0.82) * E * dif * engraveL(f, clamp(dif, 0.0, 1.0), 0.0, 0.25) * 0.02 * (1.0 - smoothstep(0.3, 0.8, fwidth(f)));
        col += uAmb * 0.4;
        gl_FragColor = vec4(fogMix(col, vW), 1.0);
      }`,
  });
}

function keyMaterial(atlas: GlyphAtlas) {
  return new THREE.ShaderMaterial({
    defines: { KEY: 1 },
    uniforms: { ...lamp, uAtlas: { value: atlas.tex } },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vCode;
      ${NOISE}
      ${LAMP_GLSL}
      ${atlas.glsl}
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 V = normalize(cameraPosition - vW);
        vec3 L; vec3 E = lampAt(vW, L);
        float dif = max(dot(n, L), 0.0);
        vec3 R = reflect(-V, n);
        float s = max(dot(R, L), 0.0);
        float top = step(0.16, vO.y);
        float r = length(vO.xz);
        // glass top: black, bone glyph, a chrome ring
        vec2 p = vec2(vO.x / 0.62 * 0.5 * A_ADV * 1.1 + A_ADV * 0.5, -vO.z / 0.62 * 0.55 + 0.33);
        float sd = glyphSD(vCode, p);
        float g = smoothstep(-0.02, 0.02, sd) * top;
        float ring = smoothstep(0.5, 0.56, r) * top;
        vec3 glass = vec3(0.01) + E * pow(s, 200.0) * 4.0 + E * pow(s, 20.0) * 0.1;
        vec3 bone = vec3(0.93, 0.89, 0.82) * (0.1 + 0.9 * dif) * E * 0.5;
        vec3 chrome = vec3(0.7) * (E * (pow(s, 60.0) * 3.0 + pow(s, 6.0) * 0.1) + uRimCol * 0.6 + 0.01);
        vec3 col = mix(glass, bone, g);
        col = mix(col, chrome, max(ring, 1.0 - top));
        col += uRimCol * pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.4;
        gl_FragColor = vec4(fogMix(col, vW), 1.0);
      }`,
  });
}
