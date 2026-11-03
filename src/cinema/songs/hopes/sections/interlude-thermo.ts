import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { tryModel, fitHeight } from '../../../kit/models.ts';
import { clamp01, hash } from '../../../kit/anim.ts';
import { restyle } from '../../../heroes/hc-office.ts';
import { artReady, canvas, texture, font } from '../../../heroes/hc-art.ts';
import { HC } from '../palette.ts';
import { INTERLUDE } from '../copy.ts';

/**
 * THE DESK SET'S THERMOMETER (interlude, builder D): the `barometer` model (an
 * 1800s clock · thermometer · barometer desk set; one of its three finishes),
 * with a crisp scale and column laid over its little thermometer, because the
 * real one stops at 50 °C and its texture is 1k. The scale runs to 400 °C:
 * 100 °C carries a hairline (water boils); the band above 200 °C is the
 * factories' (the book: "a few hundred degrees, at least").
 *
 * Sweep 7 (lens B): the tube is real glass, not a pale strip: one lathe-turned envelope (the bulb,
 * the neck, the bore, a domed top; `GLASS`) whose walls darken where they're seen edge-on, with a
 * thin warm line where the lamp behind it catches the glass and a cool one from the door's blue
 * glass (`setLights`), a hairline at the silhouette, a clear core and, above the spirit, the empty
 * bore as a thread of light; the spirit has a concave meniscus (`MENISCUS`) with the glass's bright
 * line where it climbs the wall; two brass clips hold the tube (`CLIPS`); the ticks and numbers are
 * engraved into the plate and filled (`ENGRAVE`).
 *
 *   const th = await DeskThermometer.create(cin, { height })   // stands on its origin
 *   group.add(th.group)
 *   th.setLights({ key, fill, rim }) // world points: the lamp's bulb, the room's bounce, the door's glass (the glass's lines)
 *   th.update({ temp, light? })    // °C: the column's top; light: the lamp's level (the key line follows it)
 *   th.markWorld(tempC, out?)      // world point on the scale at that temperature (HUD callouts)
 *   th.topWorld(out?)              // world point at the column's top
 */

/** the scale's range (°C) */
export const SCALE_MIN = 0;
export const SCALE_MAX = 400;
/** the overlay plate on the model's thermometer, in the model's native units (fit before scaling) */
const PLATE = { x: 0, y: 0.083, z: 0.0335, w: 0.0165, h: 0.092 };
/** where the column runs on the plate (fractions of its height): bottom bulb .. top of the scale */
const COL = { y0: 0.1, y1: 0.9 };
/** the column's x on the plate (fraction of its width) */
const TUBE_X = 0.3;
/** the spirit's bore radius (fraction of the plate's width); the tube's axis stands this many bore radii off the plate */
const BORE_R = 0.085;
const TUBE_Z = 2.4;
/**
 * the glass (radii in bore radii): the tube `r`, the bulb's glass `bulbR` round the spirit's bulb `spiritR`;
 * the lines: `key` (the lamp's warm line, x the lamp's level) and `keyExp` (its sharpness), `sheen` (the same
 * lamp's soft spread into the glass's body), `fill` (the room's bounce in front: a soft line down the front, over the
 * spirit), `rim` (the door's cool line, half white), `edge` (the silhouette's hairline), `wall` (the walls' dark where seen edge-on), `core` (the
 * clear middle's veil), `thread` (the empty bore above the spirit)
 */
export const GLASS = { r: 1.5, bulbR: 2.45, spiritR: 2.15, key: 3.2, keyExp: 260, sheen: 0.1, fill: 0.5, rim: 0.35, edge: 0.55, wall: 0.42, core: 0.035, thread: 0.1 };
/** the spirit's top: it dips `dip` bore radii at the middle; the glass's bright line where it climbs the wall (`line`, width `w` bore radii) */
export const MENISCUS = { dip: 0.55, line: 0.6, w: 0.2 };
/** brass wire clips holding the tube off the plate (fractions of the plate's height: between the 10 and 20 ticks,
 *  over 400), the wire's radius in bore radii */
export const CLIPS = [COL.y0 + 0.035, COL.y1 + 0.015];
const CLIP_WIRE = 0.12;
/** the spirit's glow: base + per unit of the reading (the heat) */
const SPIRIT_GLOW: [number, number] = [0.12, 1.2];
/** the scale's engraving: the plate texture's resolution scale; the cut's shadow and lit lip (px at that scale) */
export const ENGRAVE = { res: 1.5, shadow: 1.6, lip: 1.1 };
/** the bulb's centre sits this many bore radii under the column's foot */
const BULB_DROP = 1.6;

function plateTexture() {
  const R = ENGRAVE.res;
  const W = Math.round(192 * R);
  const H = Math.round(1024 * R);
  const [cv, c] = canvas(W, H);
  c.fillStyle = '#0d0b0a';
  c.fillRect(0, 0, W, H);
  // the enamel's grain: a fine speckle and faint brushing across, so the plate isn't a flat fill
  for (let i = 0; i < 2600; i++) {
    const x = hash(i * 1.7) * W;
    const y = hash(i * 3.1 + 0.5) * H;
    c.fillStyle = hash(i * 5.3) > 0.5 ? 'rgba(255,240,220,0.035)' : 'rgba(0,0,0,0.25)';
    c.fillRect(x, y, 1 + hash(i * 7.7) * 1.5 * R, 1 * R);
  }
  for (let y = 0; y < H; y += 3 * R) {
    c.fillStyle = `rgba(255,236,210,${(0.008 + 0.012 * hash(y * 0.37)).toFixed(3)})`;
    c.fillRect(0, y, W, 1);
  }
  // thin brass border
  c.strokeStyle = '#a8864a';
  c.lineWidth = 5 * R;
  c.strokeRect(4 * R, 4 * R, W - 8 * R, H - 8 * R);
  const yOf = (tc: number) => H * (1 - (COL.y0 + ((tc - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * (COL.y1 - COL.y0)));
  // the factory band (200-400 °C): a dark heat-orange wash behind the ticks
  const g = c.createLinearGradient(0, yOf(400), 0, yOf(200));
  g.addColorStop(0, 'rgba(255,106,31,0.42)');
  g.addColorStop(1, 'rgba(255,106,31,0.08)');
  c.fillStyle = g;
  c.fillRect(10 * R, yOf(400), W - 20 * R, yOf(200) - yOf(400));
  // the column runs at TUBE_X; ticks just right of it, numbers on the right
  const tx = W * TUBE_X;
  // the tube's channel behind the glass: a soft shadow, darkest under the tube, a lit lip on its right
  const gw = W * BORE_R * GLASS.r * 2.3;
  const gy0 = yOf(SCALE_MIN) + 30 * R;
  const gy1 = yOf(SCALE_MAX) - 40 * R;
  const ch = c.createLinearGradient(tx - gw / 2, 0, tx + gw / 2, 0);
  ch.addColorStop(0, 'rgba(0,0,0,0)');
  ch.addColorStop(0.3, 'rgba(0,0,0,0.55)');
  ch.addColorStop(0.62, 'rgba(0,0,0,0.7)');
  ch.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = ch;
  c.fillRect(tx - gw / 2, gy1, gw, gy0 - gy1);
  // the bulb's well: a round recess the bulb sits in
  const by = yOf(SCALE_MIN) + BULB_DROP * BORE_R * PLATE.w * (H / PLATE.h);
  const wr = W * BORE_R * GLASS.bulbR * 1.15;
  const wg = c.createRadialGradient(tx, by, wr * 0.2, tx, by, wr);
  wg.addColorStop(0, 'rgba(0,0,0,0.75)');
  wg.addColorStop(0.8, 'rgba(0,0,0,0.6)');
  wg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = wg;
  c.beginPath();
  c.arc(tx, by, wr, 0, Math.PI * 2);
  c.fill();
  // engraved and filled: each cut's upper wall in shadow, its lower lip catching the light, the cream fill between
  const cut = (x: number, y: number, w: number, h: number) => {
    c.fillStyle = 'rgba(0,0,0,0.85)';
    c.fillRect(x - 0.5 * R, y - ENGRAVE.shadow * R, w + 1 * R, h + ENGRAVE.shadow * R);
    c.fillStyle = 'rgba(255,246,228,0.5)';
    c.fillRect(x, y + h, w, ENGRAVE.lip * R);
    c.fillStyle = '#E6DCC6';
    c.fillRect(x, y, w, h);
  };
  // ticks every 10 °C, majors every 50, numbers every 100
  for (let tc = SCALE_MIN; tc <= SCALE_MAX; tc += 10) {
    const y = yOf(tc);
    const major = tc % 50 === 0;
    const len = (tc % 100 === 0 ? 34 : major ? 24 : 14) * R;
    const th = (major ? 5 : 3) * R;
    cut(tx + 22 * R, y - th / 2, len, th);
  }
  const engraveText = (text: string, x: number, y: number) => {
    c.fillStyle = 'rgba(0,0,0,0.85)';
    c.fillText(text, x, y - ENGRAVE.shadow * R);
    c.fillStyle = 'rgba(255,246,228,0.45)';
    c.fillText(text, x, y + ENGRAVE.lip * R);
    c.fillStyle = '#E6DCC6';
    c.fillText(text, x, y);
  };
  c.font = font('mono', 500, 30 * R);
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  for (let tc = 0; tc <= SCALE_MAX; tc += 100) engraveText(String(tc), tx + 62 * R, yOf(tc));
  // water boils: a red hairline across
  c.fillStyle = HC.stamp;
  c.fillRect(10 * R, yOf(100) - 3 * R, W - 20 * R, 6 * R);
  c.font = font('mono', 500, 26 * R);
  c.textAlign = 'center';
  engraveText(INTERLUDE.thermo.unit, W / 2, H * 0.04);
  return texture(cv);
}

/** the glass: lines where the lights catch it, dark walls where it's seen edge-on, a clear core (premultiplied over) */
function glassMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uKeyPos: { value: new THREE.Vector3(-1, 1, -1) },
      uKeyCol: { value: new THREE.Color(HC.lamp) },
      uKey: { value: GLASS.key },
      uKeyExp: { value: GLASS.keyExp },
      uRimPos: { value: new THREE.Vector3(0, 1, -2) },
      uRimCol: { value: new THREE.Color(HC.cherenkov).lerp(new THREE.Color(1, 1, 1), 0.45) },
      uSheen: { value: GLASS.sheen },
      uFillPos: { value: new THREE.Vector3(0, 2, 1) },
      uFill: { value: GLASS.fill },
      uRim: { value: GLASS.rim },
      uEdge: { value: GLASS.edge },
      uWall: { value: GLASS.wall },
      uCore: { value: GLASS.core },
      uThread: { value: GLASS.thread },
      uAxis: { value: new THREE.Vector3(0, 1, 0) },
      uNeck: { value: 0 },
      uTop: { value: 0 },
      uMen: { value: MENISCUS.line },
      uMenW: { value: 0.001 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying float vLy;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vLy = position.y;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uKeyPos, uKeyCol, uRimPos, uRimCol, uFillPos, uAxis;
      uniform float uKey, uKeyExp, uSheen, uFill, uRim, uEdge, uWall, uCore, uThread, uNeck, uTop, uMen, uMenW;
      varying vec3 vW; varying vec3 vN; varying float vLy;
      vec3 flat3(vec3 d, vec3 a, float k){ return normalize(mix(d, d - a * dot(d, a), k) + vec3(1e-5)); }
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float c = clamp(dot(n, v), 0.0, 1.0);
        vec3 A = normalize(uAxis);
        // the tube reflects the lamp's shade as a line down its length; the bulb as a spot
        float lineK = smoothstep(uNeck - 0.002, uNeck + 0.002, vLy);
        vec3 np = flat3(n, A, lineK);
        vec3 vp = flat3(v, A, lineK);
        vec3 hk = normalize(flat3(normalize(uKeyPos - vW), A, lineK) + vp);
        vec3 hr = normalize(flat3(normalize(uRimPos - vW), A, lineK) + vp);
        float kd = max(dot(np, hk), 0.0);
        float key = pow(kd, uKeyExp);
        float sheen = pow(kd, 16.0) * uSheen;
        float rim = pow(max(dot(np, hr), 0.0), uKeyExp * 0.4);
        vec3 hf = normalize(flat3(normalize(uFillPos - vW), A, lineK) + vp);
        float fill = pow(max(dot(np, hf), 0.0), uKeyExp * 0.2) * uFill;
        float edge = smoothstep(0.42, 0.12, c) * mix(0.45, 1.0, lineK);
        float wall = smoothstep(0.84, 0.55, c) * (1.0 - edge);
        float above = step(uTop, vLy) * lineK;
        float thread = uThread * smoothstep(0.99, 0.999, c) * above;
        float men = uMen * exp(-pow((vLy - uTop) / uMenW, 2.0)) * (0.3 + 0.7 * (1.0 - c)) * lineK;
        vec3 col = uKeyCol * ((key + sheen) * uKey + (thread + men) * uKey * 0.25)
                 + mix(uKeyCol, vec3(1.0), 0.6) * fill * (0.4 + 0.6 * uKey / 3.2)
                 + uRimCol * rim * uRim
                 + mix(uKeyCol, vec3(1.0), 0.5) * edge * uEdge * (0.4 + 0.6 * uKey / 3.2);
        float a = clamp(uCore + wall * uWall + edge * 0.2 + (key + fill * 0.5) * 0.25, 0.0, 0.92);
        gl_FragColor = vec4(col / max(a, 1e-3), a);
      }`,
  });
}

export class DeskThermometer {
  readonly group = new THREE.Group();
  private model = new THREE.Group();
  private plate = new THREE.Group();
  private column!: THREE.Mesh;
  private meniscus!: THREE.Mesh;
  private colMat!: THREE.MeshStandardMaterial;
  private glass!: THREE.ShaderMaterial;
  private scale = 1;

  static async create(cin: Cinema, o: { height?: number; finish?: RegExp } = {}) {
    const th = new DeskThermometer();
    await th.build(cin, o.height ?? 0.24, o.finish ?? /Wood[ _]?01/);
    return th;
  }

  private async build(cin: Cinema, height: number, finish: RegExp) {
    await artReady();
    void INTERLUDE;
    const b = await tryModel('barometer');
    if (b) {
      const inst = b.instance();
      // the file holds three finishes of the same set: keep one
      inst.root.traverse((o) => {
        if (/Desk[ _]?Set[ _]?Type[ _]?B/.test(o.name) && !finish.test(o.name)) o.visible = false;
      });
      restyle(inst.root, cin, { env: 0.25 });
      // fit the one finish we keep: measure only visible meshes
      const box = new THREE.Box3();
      inst.root.updateMatrixWorld(true);
      inst.root.traverse((o) => {
        const me = o as THREE.Mesh;
        let vis = true;
        for (let p: THREE.Object3D | null = me; p; p = p.parent) if (!p.visible) vis = false;
        if (me.isMesh && vis) box.expandByObject(me, true);
      });
      const s = height / Math.max(1e-6, box.max.y - box.min.y);
      inst.root.scale.setScalar(s);
      const cx = (box.min.x + box.max.x) / 2;
      const cz = (box.min.z + box.max.z) / 2;
      inst.root.position.set(-cx * s, -box.min.y * s, -cz * s);
      this.scale = s;
      this.model.add(inst.root);
      void fitHeight;
    }
    this.group.add(this.model);
    // the overlay: an engraved enamel scale, a glass tube and a red spirit column
    const s = this.scale;
    this.plate.position.set(PLATE.x * s, PLATE.y * s, PLATE.z * s);
    this.group.add(this.plate);
    const pm = new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: 0.45, metalness: 0 });
    pm.envMap = cin.envMap;
    pm.envMapIntensity = 0.15;
    const PW = PLATE.w * s;
    const PH = PLATE.h * s;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), pm);
    plate.receiveShadow = true;
    this.plate.add(plate);
    const tubeR = PW * BORE_R;
    const colLen = PH * (COL.y1 - COL.y0);
    const cx = (TUBE_X - 0.5) * PW;
    const cz = tubeR * TUBE_Z;
    const foot = -PH * 0.5 + PH * COL.y0;
    const bulbY = foot - tubeR * BULB_DROP;
    // the spirit: a red column (open at the top, the meniscus caps it) and its bulb
    this.colMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(HC.stamp), roughness: 0.14, emissive: new THREE.Color(HC.stamp), emissiveIntensity: 0.3 });
    this.colMat.envMap = cin.envMap;
    this.colMat.envMapIntensity = 0.35;
    const cg = new THREE.CylinderGeometry(tubeR, tubeR, 1, 16, 1, true);
    cg.translate(0, 0.5, 0);
    this.column = new THREE.Mesh(cg, this.colMat);
    this.column.position.set(cx, foot, cz);
    this.plate.add(this.column);
    // the meniscus: spirit wets glass, so its top is a shallow dish, high at the wall, low in the middle
    const mp: THREE.Vector2[] = [];
    for (let i = 0; i <= 8; i++) {
      const r = (i / 8) * tubeR;
      mp.push(new THREE.Vector2(r, -MENISCUS.dip * tubeR * (1 - (r / tubeR) ** 2)));
    }
    this.meniscus = new THREE.Mesh(new THREE.LatheGeometry(mp, 16), this.colMat);
    (this.meniscus.material as THREE.Material).side = THREE.DoubleSide;
    this.meniscus.position.set(cx, foot, cz);
    this.plate.add(this.meniscus);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(tubeR * GLASS.spiritR, 24, 18), this.colMat);
    bulb.position.set(cx, bulbY, cz);
    this.plate.add(bulb);
    // the glass: one lathe-turned envelope round the bulb, up the bore to a domed top
    const rb = tubeR * GLASS.bulbR;
    const rt = tubeR * GLASS.r;
    const top = foot + colLen * 1.03;
    const neckA = Math.acos(rt / rb);
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = -Math.PI / 2 + (i / 14) * (neckA + Math.PI / 2);
      prof.push(new THREE.Vector2(Math.max(1e-5, rb * Math.cos(a)), bulbY + rb * Math.sin(a)));
    }
    const neckY = bulbY + rb * Math.sin(neckA);
    for (let i = 1; i <= 12; i++) prof.push(new THREE.Vector2(rt, neckY + ((top - neckY) * i) / 12));
    for (let i = 1; i <= 8; i++) {
      const a = (i / 8) * (Math.PI / 2);
      prof.push(new THREE.Vector2(Math.max(1e-5, rt * Math.cos(a)), top + rt * Math.sin(a)));
    }
    this.glass = glassMaterial();
    this.glass.uniforms.uNeck.value = neckY + tubeR * 0.3;
    this.glass.uniforms.uMenW.value = tubeR * MENISCUS.w;
    const env = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), this.glass);
    env.position.set(cx, 0, cz);
    env.renderOrder = 2;
    this.plate.add(env);
    // two brass wire clips: a staple over the tube, its legs through the plate
    const brass = new THREE.MeshStandardMaterial({ color: new THREE.Color(HC.brass), metalness: 1, roughness: 0.32 });
    brass.envMap = cin.envMap;
    brass.envMapIntensity = 0.9;
    const wire = tubeR * CLIP_WIRE;
    const cr = rt + wire;
    for (const f of CLIPS) {
      const y = -PH * 0.5 + PH * f;
      const strap = new THREE.Mesh(new THREE.TorusGeometry(cr, wire, 6, 20, Math.PI), brass);
      strap.rotation.x = Math.PI / 2;
      strap.position.set(cx, y, cz);
      this.plate.add(strap);
      for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(wire, wire, cz, 6), brass);
        leg.rotation.x = Math.PI / 2;
        leg.position.set(cx + sx * cr, y, cz / 2);
        this.plate.add(leg);
      }
    }
  }

  /** the lights the glass reflects (world points): the lamp's bulb (`key`, the warm line), the room's bounce (`fill`, the
   *  soft line down the front) and the door's glass (`rim`, the cool one) */
  setLights(o: { key?: THREE.Vector3; fill?: THREE.Vector3; rim?: THREE.Vector3 }) {
    if (o.key) this.glass.uniforms.uKeyPos.value.copy(o.key);
    if (o.fill) this.glass.uniforms.uFillPos.value.copy(o.fill);
    if (o.rim) this.glass.uniforms.uRimPos.value.copy(o.rim);
  }

  private frac(tc: number) {
    return clamp01((tc - SCALE_MIN) / (SCALE_MAX - SCALE_MIN));
  }

  update(o: { temp: number; glow?: number; light?: number }) {
    const s = this.scale;
    const len = PLATE.h * s * (COL.y1 - COL.y0) * Math.max(0.002, this.frac(o.temp));
    this.column.scale.set(1, len, 1);
    this.meniscus.position.y = this.column.position.y + len;
    this.colMat.emissiveIntensity = SPIRIT_GLOW[0] + SPIRIT_GLOW[1] * (o.glow ?? this.frac(o.temp));
    const u = this.glass.uniforms;
    u.uTop.value = this.meniscus.position.y;
    u.uKey.value = GLASS.key * (o.light ?? 1);
    this.plate.updateWorldMatrix(true, false);
    u.uAxis.value.set(0, 1, 0).transformDirection(this.plate.matrixWorld);
  }

  markWorld(tc: number, out = new THREE.Vector3()) {
    const s = this.scale;
    out.set((TUBE_X - 0.5) * PLATE.w * s, -PLATE.h * s * 0.5 + PLATE.h * s * (COL.y0 + this.frac(tc) * (COL.y1 - COL.y0)), 0);
    this.plate.updateWorldMatrix(true, false);
    return out.applyMatrix4(this.plate.matrixWorld);
  }
}
