import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { IC } from '../palette.ts';
import { candy, chrome, applyStudioEnv } from '../../../heroes/ic-studio.ts';
import { Sculpt, meshSculpt, ellipsoid, chain, vnoise3 } from '../../../heroes/pieces-sculpt.ts';
import { blockFont } from '../../../heroes/blocktype.ts';

/**
 * VERSE 2 shot B's prize (builder C): "Gave us tastebuds, gave us wanting."
 * A glossy toy tongue on a little chrome stand, its tastebuds dotted over the
 * top, and fibre wires running from its root along the floor to a marquee
 * sign that says WANT. On "wanting" light pulses run down the wires and the
 * sign's bulbs and letters switch on: tastebuds wired to wanting.
 *
 * Units: metres, a 9 cm tongue. Origin: the stand's foot; the tongue points +z.
 *   const tg = new TonguePrize({ env, word }); await tg.ready
 *   tg.pose({ t, rise: 0..1 (springs up out of its capsule), buds: 0..1 (the
 *     tastebuds glow), pulse: seconds since the pulses left (or < 0), want: 0..1
 *     (the sign lights), flicker? })
 *   tg.signAnchor() / tg.tongueAnchor() world points
 *   tg.sign: the sign group (place it: default 0.32 m behind and to the left)
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export class TonguePrize {
  readonly group = new THREE.Group();
  readonly sign = new THREE.Group();
  readonly ready: Promise<void>;
  private lift = new THREE.Group();
  private head = new THREE.Group();
  private tongueMat: THREE.MeshPhysicalMaterial;
  private buds: THREE.InstancedMesh;
  private budMat: THREE.MeshStandardMaterial;
  private wires: { mesh: THREE.Mesh; u: { uPulse: { value: number }; uOn: { value: number } } }[] = [];
  private bulbs: THREE.InstancedMesh;
  private bulbMat: THREE.MeshStandardMaterial;
  private letterMat: THREE.MeshPhysicalMaterial;
  private signLight: THREE.PointLight;
  private nb = 0;
  constructor(o: { env: THREE.Texture; word: string; signAt?: THREE.Vector3; signYaw?: number; signScale?: number; tongueScale?: number }) {
    const env = o.env;
    this.group.add(this.lift, this.sign);
    // the stand: a chrome stem on a small pink disc
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.008, 48), candy(IC.pinkDeep, env));
    disc.position.y = 0.004;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.07, 16), chrome(env));
    stem.position.y = 0.04;
    this.lift.add(disc, stem);
    // the tongue rides on top of the stem, tipped toward the viewer
    this.head.position.set(0, 0.045, 0);
    this.head.rotation.x = 0.42;
    this.head.scale.setScalar(o.tongueScale ?? 1.5);
    this.lift.add(this.head);
    // the tongue (a wet pink sculpt; fungiform papillae in the shader)
    this.tongueMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#D24E6C'),
      roughness: 0.26,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      sheen: 0.8,
      sheenColor: new THREE.Color('#FFB4C4'),
      sheenRoughness: 0.4,
      envMap: env,
      envMapIntensity: 0.8,
    });
    this.tongueMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying vec3 vObj; varying float vAO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vAO = ao;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying float vAO;\nfloat th3(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           // fungiform papillae: darker red dots on the top; a velvety fine texture
           vec3 cp = vObj * 900.0; vec3 ci = floor(cp); vec3 cf = fract(cp) - 0.5;
           float dots = step(0.82, th3(ci)) * smoothstep(0.32, 0.18, length(cf));
           float top = smoothstep(0.0, 0.006, vObj.y - 0.044);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.22, 0.32), dots * top * 0.25);
           // lighter pink sides, deeper red down the groove
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.55, 0.62), smoothstep(0.015, 0.03, abs(vObj.x)) * 0.25);
           diffuseColor.rgb *= mix(0.55, 1.0, vAO);`,
        );
    };
    // the sign
    const sw = 0.24;
    const sh = 0.1;
    const box = new THREE.Mesh(new RoundedBoxGeometry(sw, sh, 0.035, 4, 0.016), candy(IC.pink, env, { roughness: 0.25 }));
    box.position.y = sh / 2 + 0.03;
    box.castShadow = true;
    const panel = new THREE.Mesh(new RoundedBoxGeometry(sw - 0.03, sh - 0.03, 0.01, 3, 0.01), new THREE.MeshPhysicalMaterial({ color: 0x2a0c22, roughness: 0.4, envMap: env, envMapIntensity: 0.3 }));
    panel.position.set(0, sh / 2 + 0.03, 0.017);
    const legs = [-1, 1].map((s) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 12), chrome(env));
      l.position.set(s * sw * 0.36, 0.015, 0);
      return l;
    });
    const foot = new THREE.Mesh(new RoundedBoxGeometry(sw * 0.9, 0.006, 0.05, 2, 0.003), chrome(env));
    foot.position.y = 0.003;
    this.sign.add(box, panel, foot, ...legs);
    this.letterMat = candy(IC.cream, env, { roughness: 0.22 });
    this.letterMat.emissive = new THREE.Color('#FFD9A0');
    this.letterMat.emissiveIntensity = 0;
    this.bulbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(0xffd9a0), emissiveIntensity: 1, roughness: 0.2, envMap: env, envMapIntensity: 0.5 });
    const nb = (this.nb = 22);
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0042, 12, 8), this.bulbMat, nb);
    this.bulbs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(nb * 3).fill(0.3), 3);
    const m = new THREE.Matrix4();
    for (let i = 0; i < nb; i++) {
      const u = i / nb;
      const per = 2 * (sw - 0.02) + 2 * (sh - 0.02);
      let s = u * per;
      let x: number;
      let y: number;
      const W = sw - 0.02;
      const H = sh - 0.02;
      if (s < W) (x = -W / 2 + s), (y = H / 2);
      else if ((s -= W) < H) (x = W / 2), (y = H / 2 - s);
      else if ((s -= H) < W) (x = W / 2 - s), (y = -H / 2);
      else (s -= W), (x = -W / 2), (y = -H / 2 + s);
      m.makeTranslation(x, y + sh / 2 + 0.03, 0.02);
      this.bulbs.setMatrixAt(i, m);
    }
    this.sign.add(this.bulbs);
    this.signLight = new THREE.PointLight(0xffc98a, 0, 0.6, 2);
    this.signLight.position.set(0, sh / 2 + 0.03, 0.08);
    this.sign.add(this.signLight);
    this.sign.position.copy(o.signAt ?? V(-0.13, 0, -0.3));
    this.sign.rotation.y = o.signYaw ?? 0.35;
    this.sign.scale.setScalar(o.signScale ?? 1);
    // the tastebuds: little glowing beads on the top surface (placed when the sculpt is ready)
    this.budMat = new THREE.MeshStandardMaterial({ color: 0xd24e6c, emissive: new THREE.Color(1.0, 0.4, 0.62), emissiveIntensity: 0, roughness: 0.3, envMap: env, envMapIntensity: 0.5 });
    this.buds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0011, 10, 6), this.budMat, 34);
    this.head.add(this.buds);
    const tongueMat = this.tongueMat;
    const head = this.head;
    const buds = this.buds;
    const letterMat = this.letterMat;
    this.ready = (async () => {
      const S = new Sculpt();
      // a tongue: wide and thick at the root, tapering to a rounded tip that curls down, a deep median groove
      S.add(ellipsoid([0, 0.043, -0.022], [0.03, 0.0135, 0.032]), 0, 0.012);
      S.add(ellipsoid([0, 0.044, 0.014], [0.026, 0.0115, 0.03]), 0, 0.014);
      S.add(ellipsoid([0, 0.041, 0.043], [0.017, 0.0088, 0.017]), 0, 0.012);
      S.add(ellipsoid([0, 0.037, 0.054], [0.012, 0.007, 0.009]), 0, 0.008);
      // the root sinking into the stand
      S.add(chain([[0, 0.038, -0.04], [0, 0.028, -0.03], [0, 0.012, -0.012]], [0.018, 0.012, 0.007], 0.006), 0, 0.01);
      // the median groove (the line down the middle that says TONGUE)
      S.sub(chain([[0, 0.0585, -0.035], [0, 0.057, 0.0], [0, 0.0525, 0.04]], [0.0042, 0.0034, 0.0018], 0.003), 0.005);
      // papillae: a fine bumpy surface
      S.noise((x, y, z) => 0.00035 * (vnoise3(x * 1100, y * 1100, z * 1100) - 0.5) + 0.0002 * (vnoise3(x * 300, y * 300, z * 300) - 0.5), 0.0005);
      S.bounds([-0.04, 0.0, -0.08], [0.04, 0.07, 0.075]);
      const g = meshSculpt(S, 0.0012, 1, { aoScale: 0.004 }).geometry;
      const tongue = new THREE.Mesh(g, tongueMat);
      tongue.castShadow = true;
      tongue.receiveShadow = true;
      head.add(tongue);
      // buds on the top surface: raycast down onto the sculpt
      const ray = new THREE.Raycaster();
      const probe = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      probe.updateMatrixWorld(true);
      const mm = new THREE.Matrix4();
      let k = 0;
      for (let i = 0; i < 200 && k < 22; i++) {
        const x = (h1(i * 3.1) - 0.5) * 0.045;
        const z = -0.02 + h1(i * 5.7) * 0.07;
        if ((x / 0.026) ** 2 + ((z - 0.01) / 0.048) ** 2 > 0.8) continue;
        ray.set(V(x, 0.1, z), V(0, -1, 0));
        const hit = ray.intersectObject(probe)[0];
        if (!hit) continue;
        mm.makeTranslation(hit.point.x, hit.point.y + 0.0004, hit.point.z);
        buds.setMatrixAt(k++, mm);
      }
      buds.count = k;
      // the wires: five fibres from the tongue's root, down the stem, along the floor to the sign's back
      const sb = this.sign.position.clone().add(V(0.0, 0.05, -0.02));
      for (let w = 0; w < 5; w++) {
        const off = (w - 2) * 0.004;
        const mid = V(0, 0.002, 0).lerp(V(sb.x, 0.002, sb.z), 0.5);
        const pts = [
          V(off, 0.004, -0.02),
          V(off * 1.2, 0.003, -0.05),
          V(mid.x + off * 2 + 0.02, 0.0025, mid.z + off + 0.02),
          V(sb.x + 0.05 + off, 0.003, sb.z + 0.03),
          V(sb.x + off * 3, sb.y * 0.45, sb.z - 0.03),
          sb.clone().add(V(off * 3, 0, 0)),
        ];
        const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        const tube = new THREE.TubeGeometry(curve, 120, 0.003, 8, false);
        const u = { uPulse: { value: -1 }, uOn: { value: 0 } };
        const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(w % 2 ? IC.pinkDeep : IC.pink), roughness: 0.3, clearcoat: 1, envMap: env, envMapIntensity: 0.5, emissive: new THREE.Color(1.0, 0.7, 0.5), emissiveIntensity: 1 });
        const ww = w;
        mat.onBeforeCompile = (s2) => {
          s2.uniforms.uPulse = u.uPulse;
          s2.uniforms.uOn = u.uOn;
          s2.vertexShader = s2.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTU = uv;');
          s2.fragmentShader = s2.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float uPulse, uOn; varying vec2 vTU;')
            .replace(
              '#include <emissivemap_fragment>',
              `#include <emissivemap_fragment>
               // pulses of light run from the tongue (u=0) to the sign (u=1)
               float head = uPulse * 1.6 - ${(ww * 0.07).toFixed(3)};
               float d = head - vTU.x;
               float p = 0.0;
               for (int k = 0; k < 3; k++) { float dk = d - float(k)*0.32; p += exp(-dk*dk*900.0) * step(0.0, dk + 0.08); }
               totalEmissiveRadiance *= (p * 3.5 + uOn * 0.35 * step(vTU.x, head));`,
            );
        };
        const mesh = new THREE.Mesh(tube, mat);
        mesh.castShadow = true;
        this.group.add(mesh);
        this.wires.push({ mesh, u });
      }
      const bf = await blockFont({ depth: 0.2, bevel: 0.035, curveSegments: 6 });
      const wd = bf.word(o.word, { tracking: 0.1, anchor: 0.5 });
      const lt = new THREE.Mesh(wd.geometry, letterMat);
      const capH = 0.05;
      lt.scale.setScalar(Math.min(capH, (sw - 0.07) / wd.width));
      lt.position.set(0, sh / 2 + 0.03 - lt.scale.x * 0.5, 0.022 + 0.2 * lt.scale.x);
      lt.castShadow = true;
      this.sign.add(lt);
      applyStudioEnv(this.group, env);
    })();
  }
  pose(p: { t: number; rise: number; buds: number; pulse: number; want: number; flicker?: number }) {
    const r = Math.max(0, p.rise);
    // springs up out of the capsule: scale and lift with an overshoot
    const k = r <= 0 ? 0 : 1 - Math.exp(-r * 5) * Math.cos(r * 8);
    this.lift.scale.setScalar(Math.max(0.001, k));
    this.lift.position.y = -0.03 * (1 - Math.min(1, r * 1.5));
    this.lift.visible = r > 0.001;
    this.budMat.emissiveIntensity = p.buds * (1.1 + 0.4 * Math.sin(p.t * 22));
    for (const w of this.wires) {
      w.u.uPulse.value = p.pulse;
      w.u.uOn.value = p.want;
      w.mesh.visible = r > 0.5;
    }
    // the sign: bulbs chase on, letters glow
    const fl = p.flicker ?? 0;
    const col = new THREE.Color();
    for (let i = 0; i < this.nb; i++) {
      const on = p.want > 0 ? Math.min(1, Math.max(0, p.want * 1.6 - (i / this.nb) * 0.6)) : 0;
      const b = on * (0.75 + 0.25 * Math.sin(i * 1.7 + p.t * 9)) * (fl > 0 && h1(i + Math.floor(p.t * 20)) < fl ? 0.1 : 1);
      col.setScalar(0.2 + b * 1.0);
      this.bulbs.setColorAt(i, col);
    }
    this.bulbs.instanceColor!.needsUpdate = true;
    this.letterMat.emissiveIntensity = p.want * 0.18;
    this.signLight.intensity = p.want * 0.12;
  }
  signAnchor() {
    return this.sign.localToWorld(V(0, 0.08, 0.03));
  }
  tongueAnchor() {
    return this.head.localToWorld(V(0, 0.055, 0.01));
  }
}
