import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { SH } from '../songs/sixteen/palette.ts';

/**
 * THE HALL AT NIGHT: its own fittings (No. 10, sweep 10 round 3). Before this the tripod and its timer stood in a black
 * void: nothing in the hall was lit but the status LEDs. Now the hall has what a real machine hall has at night:
 *
 *   - THE WORK LIGHT: one caged bulkhead lamp, left on, on the end of a rack at the first cross aisle (behind the
 *     tripod from every camera that looks down the hall). A warm pool on the rack end and the floor under it, a warm
 *     rim on the tripod's legs and the camera's edges, a soft halo in the air.
 *   - THE GREEN WINDOW: the control room's panel glows through the glass wall. Its pool lies on the hall floor in
 *     front of the glass, a little reaches the first racks, and it fills the side of the tripod that faces the room.
 *   - THE SKY: a faint cool light from the long skylight on the racks' tops and upper doors (a long exposure sees it).
 *   - DUST in a key's beam: built, and off. No section passes `night: { dust: 1 }`: tried on the plate camera at 226,
 *     the warm key there is a wide soft spot, so the motes read as a few stray specks over the frame, not as a beam.
 *     A shot with a narrow hard key could switch it on (`night: { dust: 1, dustKey: { pos, aim, angle } }`).
 *   - THE TOE: the film curve's toe lifted on the exposure shots only (`gradeExposure`), so the beams, the trays and the
 *     racks sit just above black. The control room and the darkroom keep their deep blacks.
 *
 * `&hall10=0` on the studio URL (or `--q '&hall10=0'` on render/frames.ts) shows the hall as it was; `&look10=0` too.
 * Every number is here. Check 20.9, 33, 104.5, 226 in both aspects after a change, and 38 and 208 (the wides).
 */
export const HALL_NIGHT = {
  /** the toe lift on the exposure shots (the shared `filmToe`; 0 = the film curve as it was, 0.5 = just readable) */
  toe: 0.5,
  /** ... and on the close shots that have their own warm key (the hand on the timer I7, the plate camera O0/O1): they
   *  keep nearly all of their deep blacks */
  toeClose: 0.15,
  work: {
    /** where the lamp hangs (metres): on the near end panel of the first rack of block 1, right of the main aisle */
    pos: new THREE.Vector3(2.62, 2.08, -26.33),
    color: '#ffb46e',
    /** the real light on the tripod's legs and the camera's edges (it falls off as 1 / distance^falloff): a narrow
     *  beam at the tripod only (`cone` radians, soft-edged), because on the cable trays above the racks a real light
     *  draws a long orange streak */
    power: 2.2,
    aim: new THREE.Vector3(0, 1.15, -11),
    cone: 0.16,
    falloff: 1.35,
    /** where it has faded to nothing (metres): short of the glass, so the control room never sees it */
    reach: 25,
    /** its pool on the racks' painted steel and on the floor tiles (they are near black, so they need more) */
    racks: 5.5,
    floor: 9,
    /** the bulb's own brightness (above 1 it blooms) and the halo in the air around it (0 = none; metres across) */
    bulb: 5,
    halo: 0.5,
    haloSize: 2.6,
  },
  green: {
    color: SH.logGreen,
    /** the window's pool on the floor in front of the glass, and what reaches the first racks */
    floor: 7,
    racks: 2.2,
    /** the real light on the tripod's back and legs: a narrow soft beam from the window at the tripod only (wider, it
     *  drew a green streak on the cable trays behind the plate camera at 226) */
    spot: 20,
    spotCone: 0.2,
    spotReach: 30,
  },
  /** the skylight's faint cool light on the racks (0 = none) */
  sky: 1,
  /** THE STREAMS AS LIGHT (round 3, second pass; the critic: the hall of light trails "reads as drawn speed lines: even,
   *  flat, pale ribbons ... in a room that stays black"). The streams along the racks draw as open-shutter lines: a
   *  thin white-hot filament in a soft coloured falloff (`hot` 0..1, sh-trails.ts `hot`; `widen` gives the falloff
   *  room), and the hall is exposed by them: `wash` is their light on the racks' painted steel (their own colour, blue
   *  then violet, following their level: nothing before "Begin."), strongest on the faces along the main aisle. The
   *  floor mirrors them already. `&trail10=0` (or `&hall10=0`) = the ribbons and the racks as they were */
  streams: { hot: 1, widen: 1.75, wash: 0.85 },
  /** THE LEDs' OWN LIGHT on the tripod: the racks either side of the main aisle glow while Sable runs, so the legs and
   *  the camera's sides get a blue edge and stop being a cut-out (two soft lights at rack height beside the tripod;
   *  they follow the field's level and colour, so they are off before "Begin.") */
  led: { power: 2.4, x: 1.9, y: 1.0, back: 0.9, reach: 5, falloff: 1.4 },
  dust: {
    count: 700,
    /** the motes live in this box (metres), centred between the key and the lens */
    box: new THREE.Vector3(1.3, 1.1, 1.3),
    centre: new THREE.Vector3(0.38, 0.28, -0.42),
    /** brightness in the key's beam, size (1 = about 2 mm), and how far a mote wanders (metres) */
    gain: 0.5,
    size: 0.8,
    drift: 0.09,
    /** the key the motes show by default: the warm spot on the plate camera (intro/outro CAM_KEY), relative to the lens */
    keyPos: new THREE.Vector3(0.75, 0.55, -0.85),
    keyAngle: 0.55,
    color: '#ffd9b0',
  },
};

/** false with `&hall10=0` (or `&look10=0`): the hall as it was before round 3 */
/** false with `&trail10=0` (or `&hall10=0`, `&look10=0`): the streams as flat ribbons, no wash on the racks */
export function streamsLit(): boolean {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  return nightOn() && !(q && q.get('trail10') === '0');
}
export function nightOn(): boolean {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  return !(q && (q.get('hall10') === '0' || q.get('look10') === '0'));
}

/** per-shot multipliers a section may pass in `hall.update(cin, { night })`; all default 1 except `dust` (0) */
export interface NightState {
  /** the work light (1) */
  work?: number;
  /** the green window's light on the hall (1; it also follows `room.green`) */
  green?: number;
  /** the skylight's faint light on the racks (1) */
  sky?: number;
  /** the LEDs' blue edge light on the tripod (1) */
  led?: number;
  /** dust in the key's beam (0): 1 on the shots where the warm key is on the plate camera */
  dust?: number;
  /** another key for the motes: its position, what it aims at, its half angle (radians) */
  dustKey?: { pos: THREE.Vector3; aim: THREE.Vector3; angle: number };
}

/** the GLSL the hall's own shaders share (racks, floor): irradiance from the work light and the green window */
export const NIGHT_GLSL = /* glsl */ `
  uniform vec4 uWork;      // the lamp: xyz, w = level
  uniform vec3 uWorkCol;
  uniform vec3 uGreenWin;  // the window's green x level
  uniform float uSkyAmb;
  uniform vec3 uStreamWash;
  vec3 nightLight(vec3 p, vec3 N, float kWork, float kGreen){
    vec3 d = uWork.xyz - p; float r = length(d) + 1e-3;
    float nl = max(dot(N, d / r) * 0.8 + 0.2, 0.0);
    float w = 1.0 - smoothstep(0.55, 1.0, r / ${HALL_NIGHT.work.reach.toFixed(1)});
    vec3 E = kWork * uWorkCol * uWork.w * nl * w / pow(max(r, 0.45), ${HALL_NIGHT.work.falloff.toFixed(2)});
    // the window: the nearest point of its rectangle (x −6..6, y 0.9..2.9 at z = 0), an area light facing −z
    vec3 c = vec3(clamp(p.x, -6.0, 6.0), clamp(p.y, 0.9, 2.9), 0.0);
    vec3 g = c - p; float gr = length(g) + 1e-3; vec3 gd = g / gr;
    E += kGreen * uGreenWin * max(dot(N, gd) * 0.85 + 0.15, 0.0) * max(gd.z, 0.0) / (1.0 + gr * gr * 0.05);
    return E;
  }
`;

export const nightUniforms = () => ({
  uWork: { value: new THREE.Vector4(HALL_NIGHT.work.pos.x, HALL_NIGHT.work.pos.y, HALL_NIGHT.work.pos.z + 0.12, 0) },
  uWorkCol: { value: new THREE.Color(HALL_NIGHT.work.color) },
  uGreenWin: { value: new THREE.Color(0, 0, 0) },
  uSkyAmb: { value: 0 },
  uStreamWash: { value: new THREE.Color(0, 0, 0) },
});

/** the lamp itself, the real lights, the halo and the dust. `ShHall` builds one and drives it from `update` */
export class NightFittings {
  readonly group = new THREE.Group();
  private workLight: THREE.SpotLight;
  private greenSpot: THREE.SpotLight;
  private led: THREE.PointLight[] = [];
  private bulbMat: THREE.MeshBasicMaterial;
  private haloMat: THREE.ShaderMaterial;
  private dustMat: THREE.ShaderMaterial;
  private dust: THREE.Points;
  private readonly on = nightOn();

  constructor(cin: Cinema, lensAt: THREE.Vector3) {
    const W = HALL_NIGHT.work;
    const steel = new THREE.MeshStandardMaterial({ color: '#20262b', roughness: 0.55, metalness: 0.6 });
    steel.envMap = cin.envMap;
    steel.envMapIntensity = 0.05;
    // ---- the bulkhead lamp: a backplate on the rack's end panel, a glass dome, a wire guard, the conduit up to the tray
    const lamp = new THREE.Group();
    lamp.position.copy(W.pos);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.035), steel);
    plate.position.z = 0.018;
    this.bulbMat = new THREE.MeshBasicMaterial({ color: '#000000', toneMapped: false });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), this.bulbMat);
    dome.rotation.x = Math.PI / 2;
    dome.scale.set(1, 0.85, 1.35);
    dome.position.z = 0.035;
    lamp.add(plate, dome);
    for (let i = 0; i < 4; i++) {
      // the guard: four bent wires over the dome and a ring around its foot
      const wire = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.0035, 6, 16, Math.PI), steel);
      wire.rotation.x = Math.PI / 2; // the half ring stands up off the plate
      wire.scale.set(1, 1.15, 1);
      const hold = new THREE.Group();
      hold.rotation.z = (i * Math.PI) / 4;
      hold.position.z = 0.036;
      hold.add(wire);
      lamp.add(hold);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.005, 6, 24), steel);
    ring.position.z = 0.04;
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.62, 8), steel);
    conduit.position.set(0, 0.13 + 0.31, 0.02);
    lamp.add(ring, conduit);
    this.group.add(lamp);
    // ---- its real light (the tripod, the trays, the roof steel)
    this.workLight = new THREE.SpotLight(W.color, 0, W.reach, W.cone, 1, W.falloff);
    this.workLight.position.copy(W.pos).add(new THREE.Vector3(0, 0, 0.16));
    this.workLight.target.position.copy(W.aim);
    this.group.add(this.workLight, this.workLight.target);
    // ---- its halo in the air: a soft additive disc that always faces the lens (no ray march: nothing to boil)
    this.haloMat = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(W.color) }, uAmt: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main(){
          vUv = uv - 0.5;
          vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          mv.xy += position.xy * ${W.haloSize.toFixed(2)};
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; uniform float uAmt; varying vec2 vUv;
        void main(){
          float r = length(vUv) * 2.0;
          float a = exp(-r * r * 7.0) * 0.75 + exp(-r * 3.2) * 0.25;
          a *= 1.0 - smoothstep(0.8, 1.0, r);
          gl_FragColor = vec4(uCol * a * uAmt, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.haloMat);
    halo.position.copy(W.pos).add(new THREE.Vector3(0, 0, 0.1));
    halo.frustumCulled = false;
    halo.renderOrder = 5;
    this.group.add(halo);
    // ---- the green window as a real light: a wide spot from the glass down the hall (it never lights the room)
    const G = HALL_NIGHT.green;
    this.greenSpot = new THREE.SpotLight(G.color, 0, G.spotReach, G.spotCone, 1, 2);
    this.greenSpot.position.set(0, 1.9, -0.15);
    this.greenSpot.target.position.set(lensAt.x, 1.0, lensAt.z);
    this.group.add(this.greenSpot, this.greenSpot.target);
    // ---- the LEDs' light on the tripod: one soft light each side of the main aisle, a little behind the lens
    const L = HALL_NIGHT.led;
    for (const sx of [-1, 1]) {
      const l = new THREE.PointLight('#3D7BFF', 0, L.reach, L.falloff);
      l.position.set(lensAt.x + sx * L.x, L.y, lensAt.z - L.back);
      this.led.push(l);
      this.group.add(l);
    }
    // ---- dust in the key's beam (posed in the vertex shader from the song time: the same frame every time)
    const D = HALL_NIGHT.dust;
    const n = D.count;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const h = (k: number) => {
        const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
        return x - Math.floor(x);
      };
      pos[i * 3] = (h(1) - 0.5) * D.box.x;
      pos[i * 3 + 1] = (h(2) - 0.5) * D.box.y;
      pos[i * 3 + 2] = (h(3) - 0.5) * D.box.z;
      seed[i] = h(4);
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dg.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.dustMat = new THREE.ShaderMaterial({
      uniforms: {
        ...cin.lensUniforms,
        uTime: { value: 0 },
        uAmt: { value: 0 },
        uCol: { value: new THREE.Color(D.color) },
        uKeyPos: { value: new THREE.Vector3() },
        uKeyDir: { value: new THREE.Vector3(0, -1, 0) },
        uKeyCos: { value: new THREE.Vector2(Math.cos(D.keyAngle), Math.cos(D.keyAngle * 0.45)) },
      },
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float uTime, uFocus, uCoC, uPxH; uniform vec3 uKeyPos, uKeyDir; uniform vec2 uKeyCos;
        uniform mat4 uBaseView, uBaseProj; varying float vA; varying float vSoft;
        void main(){
          vec3 p = position;
          float s = seed * 6.2832;
          p += ${D.drift.toFixed(3)} * vec3(sin(uTime * 0.21 + s * 7.0), sin(uTime * 0.13 + s * 3.0) * 0.6 - fract(uTime * 0.012 + seed) * 2.0 + 1.0, cos(uTime * 0.17 + s * 5.0));
          vec4 w = modelMatrix * vec4(p, 1.0);
          vec4 mv = uBaseView * w;
          gl_Position = uBaseProj * mv;
          float z = max(0.2, -mv.z);
          float core = ${D.size.toFixed(2)} * (0.6 + 1.4 * seed) * uPxH * 0.0022 / z;
          float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 120.0);
          // lit only inside the key's cone, brighter near the lamp
          vec3 v = w.xyz - uKeyPos; float d = length(v) + 1e-3;
          float cone = smoothstep(uKeyCos.x, uKeyCos.y, dot(v / d, uKeyDir));
          float lit = cone / (0.35 + d * d);
          vA = (0.3 + 0.7 * fract(seed * 7.3)) * lit * clamp((core * core) / (size * size), 0.02, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          if (z < 0.5) vA = 0.0;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; uniform float uAmt; varying float vA; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = sqrt(dot(c, c)) * 2.0; if (r > 1.0) discard;
          float fall = mix(1.0 - r * r, 0.85 + 0.15 * smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.92, 1.0, r));
          gl_FragColor = vec4(uCol * vA * uAmt * fall, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dust = new THREE.Points(dg, this.dustMat);
    this.dust.position.copy(lensAt).add(D.centre);
    this.dust.frustumCulled = false;
    this.dust.renderOrder = 6;
    this.dust.visible = false;
    this.group.add(this.dust);
    this.lensAt = lensAt.clone();
    if (!this.on) this.group.visible = false;
  }
  private lensAt: THREE.Vector3;

  /**
   * every sub-frame, from `ShHall.update`. `roomGreen` is the panel's glow (HallState.room.green), `day` how much of
   * the banks or the dawn is up (the fittings fade under real light), `spill` and `spillCol` the LED field's level and
   * colour. Returns the levels for the hall's own shaders.
   */
  update(t: number, s: NightState | undefined, roomGreen: number, day: number, spill: number, spillCol: THREE.Color) {
    const N = HALL_NIGHT;
    const k = this.on ? 1 : 0;
    const night = 1 - 0.7 * Math.min(1, day);
    const work = k * (s?.work ?? 1) * night;
    const green = k * (s?.green ?? 1) * roomGreen * night;
    this.workLight.intensity = N.work.power * work;
    this.bulbMat.color.set(N.work.color).multiplyScalar(N.work.bulb * (0.25 + 0.75 * work) * k);
    this.haloMat.uniforms.uAmt.value = N.work.halo * work;
    this.greenSpot.intensity = N.green.spot * green;
    for (const l of this.led) {
      l.intensity = k * N.led.power * Math.min(1.5, spill) * (s?.led ?? 1);
      l.color.copy(spillCol);
    }
    const dust = k * (s?.dust ?? 0);
    this.dust.visible = dust > 0;
    if (dust > 0) {
      const u = this.dustMat.uniforms;
      u.uTime.value = t;
      u.uAmt.value = N.dust.gain * dust;
      const key = s?.dustKey;
      const pos = key ? key.pos : this.lensAt.clone().add(N.dust.keyPos);
      const aim = key ? key.aim : this.lensAt;
      u.uKeyPos.value.copy(pos);
      u.uKeyDir.value.copy(aim).sub(pos).normalize();
      const a = key ? key.angle : N.dust.keyAngle;
      u.uKeyCos.value.set(Math.cos(a), Math.cos(a * 0.45));
    }
    return { work, green, sky: k * (s?.sky ?? 1) * N.sky * night };
  }
}
