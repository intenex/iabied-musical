import * as THREE from 'three';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { hash } from '../../../kit/anim.ts';
import { IC } from '../palette.ts';

/**
 * THE TASTE SCAN (verse 1, builder B): the smarter alien decodes the hominids'
 * tastebuds (the book: tastebuds "hooked up to their reward centers", favouring
 * sugar, fat and salt). A mint hologram (alien tech, never the AI's blue) of a
 * human tongue covered in tastebuds; three kinds of tastebud light up as
 * clusters, each wired up to one REWARD lamp. Each sung word lights its
 * cluster, runs a pulse up its wire, flashes the lamp, and lifts its label.
 * (No "tongue map": the clusters are just three kinds of receptor.)
 *
 *   const scan = new TasteScan(['SUGAR', 'SALT', 'FAT'], 'REWARD');  await scan.ready
 *   group.add(scan.group)          origin: the tongue's centre; +y up; faces +z; ~0.9 wide
 *   scan.update(t, { on: 0..1, lit: [t0, t0, t0] (each channel's word time), reward?: label alpha })
 */

const HOLO = new THREE.Color(IC.mint);
/** the tongue's half-length (z) and half-width at a point 0 (root) .. 1 (tip) along it */
const TL = 0.48;
const tongueW = (along: number) => 0.27 * (1.0 - 0.3 * Math.pow(along, 2.0)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, along - 0.8) / 0.2, 2)) * 0.7 + 0.3) * Math.sqrt(Math.max(0.05, Math.min(1, along / 0.06)));

function holoMat(alpha: number, k = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { uA: { value: alpha }, uK: { value: k }, uCol: { value: HOLO.clone() }, uT: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform float uA, uK, uT; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        float fr = pow(max(1.0 - abs(dot(vN, vV)), 0.0), 1.8);
        float scan = 0.65 + 0.35 * smoothstep(0.3, 0.0, abs(fract(vP.y*40.0 - uT*0.8) - 0.5));
        gl_FragColor = vec4(uCol * (0.08 + 1.4*fr) * scan * uA * uK, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export class TasteScan {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  private tongueMat: THREE.ShaderMaterial;
  private wireMat: THREE.ShaderMaterial;
  private buds: THREE.InstancedMesh;
  private budChan: number[] = [];
  private budCol: THREE.Color[] = [];
  private wires: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial }[] = [];
  private labels: Text3D[] = [];
  private leaders: THREE.Line[] = [];
  private lamp: THREE.Mesh;
  private lampMat: THREE.MeshBasicMaterial;
  private lampLabel: Text3D;
  private ring: THREE.Mesh;
  constructor(names: string[], reward: string) {
    const g = this.group;
    // the tongue: a long rounded blade with a median groove and a rounded tip, thicker at the root
    const tg = new THREE.SphereGeometry(1, 64, 40);
    const P = tg.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) {
      let x = P.getX(i);
      let y = P.getY(i);
      let z = P.getZ(i);
      // z: tip (+z, toward the camera) to root (-z)
      const along = (z + 1) / 2; // 0 root → 1 tip
      const w = tongueW(along);
      x *= w;
      y *= 0.07 * (1.2 - along * 0.5);
      if (y > 0) y -= 0.025 * Math.exp(-(x * x) / 0.004) * (0.4 + 0.6 * along);
      z *= TL;
      P.setXYZ(i, x, y, z);
    }
    tg.computeVertexNormals();
    this.tongueMat = holoMat(0.55);
    this.tongueMat.uniforms.uCol.value = new THREE.Color(IC.pink);
    const tongue = new THREE.Mesh(tg, this.tongueMat);
    // the tongue lies across the frame, its tip pointing left (an inner group turned a quarter turn)
    const inner = new THREE.Group();
    inner.rotation.y = -Math.PI / 2;
    g.add(inner);
    inner.add(tongue);
    // the outline of the tongue seen from above (an engraved hologram contour) and its median groove
    const outline: THREE.Vector3[] = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const along = (Math.cos(a) + 1) / 2;
      const w = tongueW(along);
      outline.push(new THREE.Vector3(Math.sin(a) * w, 0.075, (along * 2 - 1) * TL));
    }
    const lm = new THREE.LineBasicMaterial({ color: HOLO.clone().multiplyScalar(1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    inner.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(outline), lm));
    inner.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.05, -TL * 0.85), new THREE.Vector3(0, 0.05, TL * 0.55)]), lm));
    // tastebuds: little papillae on top, each one of three kinds (channels)
    const NB = 420;
    this.buds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.009, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), NB);
    const centres = [new THREE.Vector2(-0.15, 0.02), new THREE.Vector2(0.0, 0.28), new THREE.Vector2(0.15, 0.02)];
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < NB; i++) {
      const x = (hash(i * 1.7) - 0.5) * 0.48;
      const z = (hash(i * 3.1) - 0.5) * TL * 1.85;
      // keep inside the blade outline
      const along = (z / TL + 1) / 2;
      const w = tongueW(along);
      if (Math.abs(x) > w * 0.86 || along > 0.98) {
        m4.makeScale(0, 0, 0);
        this.buds.setMatrixAt(i, m4);
        this.budChan.push(-1);
        this.budCol.push(new THREE.Color(0, 0, 0));
        continue;
      }
      let ch = 0;
      let best = 1e9;
      centres.forEach((c, k) => {
        const d = Math.hypot(x - c.x, z - c.y) + hash(i * 7.7 + k) * 0.08;
        if (d < best) {
          best = d;
          ch = k;
        }
      });
      const y = 0.07 * (1.2 - along * 0.5) * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) - 0.02 * Math.exp(-(x * x) / 0.004) + 0.004;
      m4.makeTranslation(x, y, z);
      this.buds.setMatrixAt(i, m4);
      this.budChan.push(best < 0.13 ? ch : -1);
      this.budCol.push(new THREE.Color(0, 0, 0));
    }
    this.buds.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NB * 3), 3);
    inner.add(this.buds);
    // cluster centres in the outer frame (inner (x, z) → outer (-z, x))
    const outer = centres.map((c) => new THREE.Vector2(-c.y, c.x));
    // the reward lamp above, and three wires from the clusters up to it
    const lampPos = new THREE.Vector3(0, 0.55, -0.15);
    this.lampMat = new THREE.MeshBasicMaterial({ color: HOLO.clone() });
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 32, 20), this.lampMat);
    this.lamp.position.copy(lampPos);
    g.add(this.lamp);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.004, 8, 64), new THREE.MeshBasicMaterial({ color: HOLO.clone().multiplyScalar(1.5) }));
    this.ring.position.copy(lampPos);
    g.add(this.ring);
    this.wireMat = holoMat(1);
    outer.forEach((c, k) => {
      const from = new THREE.Vector3(c.x, 0.06, c.y);
      const mid = new THREE.Vector3(c.x * 1.6, 0.32, c.y * 0.4 - 0.05);
      const curve = new THREE.QuadraticBezierCurve3(from, mid, lampPos.clone().add(new THREE.Vector3(c.x * 0.3, -0.04, 0)));
      const mat = new THREE.ShaderMaterial({
        uniforms: { uP: { value: 0 }, uOn: { value: 0.25 }, uCol: { value: HOLO.clone() } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `uniform float uP, uOn; uniform vec3 uCol; varying vec2 vUv;
          void main(){
            float pulse = exp(-pow((vUv.x - uP) / 0.07, 2.0)) * step(0.001, uP) * step(uP, 1.05);
            gl_FragColor = vec4(uCol * (uOn + pulse * 6.0), 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.004, 6), mat);
      g.add(mesh);
      this.wires.push({ mesh, mat });
      // each label sits out beside its cluster, a thin leader line to it
      const off = [new THREE.Vector3(0.3, 0.3, -0.1), new THREE.Vector3(-0.22, 0.16, 0.0), new THREE.Vector3(0.5, 0.3, 0.0)][k];
      const at = new THREE.Vector3(c.x, 0.06, c.y).add(off);
      const lab = text3d(names[k] ?? '', { font: 'monoMed', size: 0.075, color: HOLO, intensity: 1.6, letterSpacing: 0.1, anchorX: k === 1 ? 'right' : 'left', anchorY: 'middle' });
      lab.position.copy(at);
      g.add(lab);
      this.labels.push(lab);
      const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(c.x, 0.07, c.y), at.clone().add(new THREE.Vector3(k === 1 ? 0.03 : -0.03, 0, 0))]);
      const ln = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: HOLO.clone().multiplyScalar(0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      g.add(ln);
      this.leaders.push(ln);
    });
    this.lampLabel = text3d(reward, { font: 'monoMed', size: 0.045, color: HOLO, intensity: 1.8, letterSpacing: 0.14, anchorX: 'center', anchorY: 'bottom' });
    this.lampLabel.position.copy(lampPos).add(new THREE.Vector3(0, 0.14, 0));
    g.add(this.lampLabel);
    this.ready = Promise.resolve();
  }
  /** on: the hologram's presence; lit: each channel's word time (its cluster, wire and label light from then) */
  update(t: number, o: { on: number; lit: number[]; face?: THREE.Vector3 }) {
    const on = o.on;
    this.group.visible = on > 0.01;
    if (!this.group.visible) return;
    this.tongueMat.uniforms.uA.value = 0.55 * on;
    this.tongueMat.uniforms.uT.value = t;
    let flash = 0;
    const level: number[] = o.lit.map((t0) => (t >= t0 ? 1 : 0));
    o.lit.forEach((t0, k) => {
      const age = t - t0;
      const w = this.wires[k];
      w.mat.uniforms.uP.value = age > 0 && age < 0.35 ? age / 0.3 : 0;
      w.mat.uniforms.uOn.value = (0.12 + 0.6 * level[k]) * on;
      if (age > 0.25) flash = Math.max(flash, Math.exp(-(age - 0.25) / 0.25));
      const lab = this.labels[k];
      const pop = age > 0 ? 1 + 0.35 * Math.exp(-age / 0.12) : 0.85;
      lab.scale.setScalar(pop);
      lab.fillOpacity = on * (age > 0 ? 1 : 0.3);
      (this.leaders[k].material as THREE.LineBasicMaterial).opacity = on * (age > 0 ? 1 : 0.25);
    });
    for (let i = 0; i < this.budChan.length; i++) {
      const ch = this.budChan[i];
      const c = this.budCol[i];
      if (ch < 0) {
        const k = 0.25 * on;
        c.setRGB(HOLO.r * k, HOLO.g * k, HOLO.b * k);
      } else {
        const age = t - o.lit[ch];
        const k = on * (age > 0 ? 1.4 + 3 * Math.exp(-age / 0.2) : 0.4);
        c.setRGB(HOLO.r * k, HOLO.g * k, HOLO.b * k);
        if (age > 0) c.lerp(new THREE.Color(k, k, k), 0.35);
      }
      this.buds.setColorAt(i, c);
    }
    if (this.buds.instanceColor) this.buds.instanceColor.needsUpdate = true;
    const lit = level.reduce((a: number, b: number) => a + b, 0) / 3;
    const L = (0.4 + 1.2 * lit + 5 * flash) * on;
    this.lampMat.color.setRGB(HOLO.r * L + flash * on, HOLO.g * L + flash * on, HOLO.b * L + flash * on);
    this.ring.scale.setScalar(1 + flash * 0.6);
    this.lampLabel.fillOpacity = on * (0.5 + 0.5 * Math.min(1, lit * 3));
    // the labels face the camera
    if (o.face) this.face(o.face);
  }
  /** turn the labels to the camera: call it after the frame's camera is posed (cin.shot), so a frame never faces the
   *  camera of the frame drawn before it (frame purity, round 10) */
  face(at: THREE.Vector3) {
    if (!this.group.visible) return;
    for (const l of [...this.labels, this.lampLabel]) l.lookAt(at);
  }
}
