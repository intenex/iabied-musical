import * as THREE from 'three';
import { hash } from '../../../kit/anim.ts';
import { loadModel, fitHeight, eachMaterial, type ModelInstance } from '../../../kit/models.ts';

type V3 = [number, number, number];

/**
 * THE CAMPFIRE (verse 1, builder B): what the aliens' scope sees, "cavemen eat".
 * Hunter-gatherers a million years ago on the East African savanna at dusk,
 * shot the way the realism note asks: TRUE SILHOUETTES. The camera sits low, so
 * heads and shoulders break the horizon against the burning sky; every figure is
 * a pure black shape lit only by a thin warm rim on its fire side (no front fill),
 * which reads as human instantly and hides sculpt detail.
 *
 * The bodies are a real rigged human model (kit/models.ts 'neanderthal', CC BY,
 * credited on the end card), one load, four instances. It has no animation, so
 * every sub-frame each skeleton is posed from the DATA in campPoses(): the
 * figure's joints in metres; each Biped bone is aimed (shortest rotation from
 * its bind pose) along its segment of that data, and the figure is placed by
 * its pelvis or its feet. The cast:
 *   - SPIT: sitting on a log left of the fire, holding meat on a stick over it;
 *   - EATER: sitting cross-legged right of the fire, lifting berries to the mouth on "eat";
 *   - HUNTER: standing behind the fire in profile, a spear upright in his hand;
 *   - CHILD: standing beside the hunter, reaching toward the fire.
 *
 * Units: metres, ground at y = 0, the fire at the origin of `group`.
 *   const camp = new Campfire();  await camp.ready;  group.add(camp.group)   (far from the saucer set)
 *   camp.update(t, { eat: 0..1 (hand to mouth), fire: 0..1 })
 *   campPoses()     the cast's poses (positions, facings, joints, props)
 *   CAMP_CAM        the scope's framing (local to the group): low, looking across the fire at the sunset
 */

export const CAMP_CAM = { pos: new THREE.Vector3(0.1, 0.42, 4.9), tgt: new THREE.Vector3(-0.05, 0.86, -0.6), fov: 38 };
/** an adult's height (m); the child is campPoses()'s `scale` of it */
const FIG_H = 1.68;
/** standing figures: the lowest foot bone sits this high (the sole is below the bone) */
const FOOT_Y = 0.07;
/** where the haunch roasts (over the fire, group-local metres) */
const SPIT_OVER: V3 = [-0.08, 0.6, 0.12];
/** the log the spit man sits on (radius) */
const LOG_R = 0.12;

interface Rigged {
  person: CampPerson;
  fig: THREE.Group;
  orient: THREE.Group;
  inst: ModelInstance;
  bind: Map<THREE.Bone, THREE.Quaternion>;
  B: Bones;
  scale: number;
}

/** the Biped bones we pose (3ds Max Biped names, e.g. "Bip001 L Thigh_036"; GLTFLoader turns spaces into _) */
const BONE_NAMES = {
  pelvis: 'Pelvis', spine: 'Spine', spine1: 'Spine1', spine2: 'Spine2', neck: 'Neck', head: 'Head',
  lClav: 'L Clavicle', lUp: 'L UpperArm', lFore: 'L Forearm', lHand: 'L Hand', lFing: 'L Finger2',
  rClav: 'R Clavicle', rUp: 'R UpperArm', rFore: 'R Forearm', rHand: 'R Hand', rFing: 'R Finger2',
  lThigh: 'L Thigh', lCalf: 'L Calf', lFoot: 'L Foot', lToe: 'L Toe0',
  rThigh: 'R Thigh', rCalf: 'R Calf', rFoot: 'R Foot', rToe: 'R Toe0',
} as const;
type Bones = Record<keyof typeof BONE_NAMES, THREE.Bone>;

function resolveBones(inst: ModelInstance): Bones {
  const all = [...inst.bones().entries()];
  const out = {} as Bones;
  for (const [key, name] of Object.entries(BONE_NAMES) as [keyof Bones, string][]) {
    const re = new RegExp('^Bip001_' + name.replace(/ /g, '_') + '_\\d+$');
    const hit = all.find(([n]) => re.test(n.replace(/\s/g, '_')));
    if (!hit) throw new Error(`neanderthal model: no bone "${name}" (have ${all.map(([n]) => n).join(', ')})`);
    out[key] = hit[1];
  }
  return out;
}

/** joint positions of a figure (metres, the figure faces +x, its left is -z) */
interface Joints {
  pelvis: V3;
  chest: V3;
  neck: V3;
  head: V3;
  sh: [V3, V3];
  el: [V3, V3];
  wr: [V3, V3];
  /** where each hand points (unit-ish direction from the wrist) */
  hand: [V3, V3];
  hip: [V3, V3];
  kn: [V3, V3];
  an: [V3, V3];
  toe: [V3, V3];
}

/** the fire's tongues (sweep 7: five planes stacked at the centre summed into one smooth white spike, "a lightsaber
 *  in the logs"): each tongue's x offset, height, width (m) and turn toward the scope; their brightness (`gain`, the
 *  base's), how narrow each tongue is (`narrow`), how readily the tips break off (`breakup`); the embers' size on screen */
const TONGUES = [
  { x: 0.0, h: 1.05, w: 0.52, yaw: 0.1 },
  { x: -0.13, h: 0.78, w: 0.46, yaw: -0.35 },
  { x: 0.12, h: 0.86, w: 0.46, yaw: 0.4 },
  { x: -0.05, h: 0.6, w: 0.42, yaw: 0.9 },
  { x: 0.2, h: 0.5, w: 0.36, yaw: -0.8 },
];
const FLAME = { gain: 1.9, narrow: 0.85, breakup: 0.85, ember: 15 };

const flameMat = (seed: number) =>
  new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uAmt: { value: 1 }, uSeed: { value: seed } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uT, uAmt, uSeed; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<4;i++){ s += a*n(p); p *= 2.1; a *= 0.5; } return s; }
      void main(){
        vec2 p = vUv; p.x -= 0.5;
        float y = p.y;
        // rising turbulence
        float t = uT * 2.2 + uSeed * 10.0;
        float turb = fbm(vec2(p.x*3.0, y*2.4 - t)) - 0.5;
        float x = p.x + turb * 0.28 * y;
        // a teardrop that narrows and breaks up toward the tip
        float w = ${FLAME.narrow.toFixed(3)} * 0.32 * (1.0 - y) * sqrt(max(0.0, y*3.0 + 0.05)) ;
        float body = smoothstep(w, w*0.2, abs(x));
        // the tip licks off: the noise climbs faster than the flame, so its upper part breaks into loose tongues
        float breakup = smoothstep(0.25, 0.75, fbm(vec2(x*5.0, y*5.0 - t*1.6)) + 0.55 - y*${FLAME.breakup.toFixed(3)});
        float a = body * breakup * smoothstep(1.0, 0.6, y) * smoothstep(0.0, 0.06, y);
        vec3 core = vec3(1.0, 0.92, 0.6);
        vec3 mid = vec3(1.0, 0.5, 0.12);
        vec3 tip = vec3(0.8, 0.18, 0.04);
        vec3 c = mix(core, mid, smoothstep(0.1, 0.45, y + abs(x)*1.5));
        c = mix(c, tip, smoothstep(0.45, 0.85, y));
        gl_FragColor = vec4(c * a * uAmt * (${FLAME.gain.toFixed(3)} - y*0.8), 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

export class Campfire {
  readonly group = new THREE.Group();
  readonly fireLight: THREE.PointLight;
  readonly skyLight: THREE.HemisphereLight;
  private flames: THREE.ShaderMaterial[] = [];
  private silMat!: THREE.ShaderMaterial;
  private rigs: Rigged[] = [];
  private silMats: THREE.ShaderMaterial[] = [];
  /** resolves once the model is loaded and the cast is posed */
  readonly ready: Promise<void>;
  private embers: THREE.Points;
  private emberMat: THREE.ShaderMaterial;
  private meat = new THREE.Mesh();
  private sky: THREE.Mesh;
  constructor() {
    const g = this.group;
    // ---- the sky: a dusk dome (deep blue overhead, rose, a burning band on the horizon behind the fire)
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uSun: { value: new THREE.Vector3(-0.15, 0.02, -1).normalize() } },
      vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun; varying vec3 vD;
        float h(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
        void main(){
          float y = vD.y;
          float s = max(dot(normalize(vec3(vD.x, 0.0, vD.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0);
          // a bright afterglow band low on the horizon (the silhouettes stand against it), rose above, night overhead
          vec3 top = vec3(0.01, 0.016, 0.05);
          vec3 mid = vec3(0.16, 0.06, 0.16);
          vec3 low = mix(vec3(0.62, 0.24, 0.14), vec3(1.25, 0.55, 0.2), pow(s, 3.0));
          vec3 c = mix(low, mid, smoothstep(0.0, 0.16, y));
          c = mix(c, top, smoothstep(0.14, 0.6, y));
          c += vec3(1.4, 0.6, 0.2) * pow(s, 18.0) * exp(-max(y, 0.0)*16.0);
          // first stars
          vec3 q = vD * 260.0; vec3 id = floor(q);
          float st = step(0.992, h(id)) * smoothstep(0.12, 0.4, y) * (0.3 + 0.7*h(id+3.1));
          c += vec3(st) * 0.5;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), skyMat);
    this.sky.renderOrder = -1;
    g.add(this.sky);
    // ---- the ground: dry grass at dusk, gently rolling, a dark band of grass tufts
    const groundG = new THREE.PlaneGeometry(600, 600, 200, 200);
    groundG.rotateX(-Math.PI / 2);
    const GP = groundG.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < GP.count; i++) {
      const x = GP.getX(i);
      const z = GP.getZ(i);
      const r = Math.hypot(x, z);
      GP.setY(i, r < 8 ? 0 : (r - 8) * 0.004 * Math.sin(x * 0.02 + z * 0.013));
    }
    groundG.computeVertexNormals();
    const ground = new THREE.Mesh(groundG, new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.95 }));
    ground.receiveShadow = true;
    g.add(ground);
    // grass tufts: instanced thin blades round the camp, catching the firelight
    const bladeG = new THREE.PlaneGeometry(0.03, 0.32, 1, 3);
    bladeG.translate(0, 0.16, 0);
    {
      const B = bladeG.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < B.count; i++) B.setX(i, B.getX(i) * (1 - B.getY(i) / 0.34));
    }
    const NB = 2600;
    // dark grass: it silhouettes against the horizon too, the fire picks out the nearest blades
    const blades = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: 0x1a1208, roughness: 0.9, side: THREE.DoubleSide }), NB);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < NB; i++) {
      const a = hash(i * 1.3) * Math.PI * 2;
      const r = 2.2 + Math.pow(hash(i * 2.1), 0.6) * 14;
      let s = 0.6 + hash(i * 3.7) * 1.2;
      // keep the scope's lens clear (no blade smears across the frame)
      const bx = Math.cos(a) * r;
      const bz = Math.sin(a) * r;
      if (bz > 2.6 && Math.abs(bx - CAMP_CAM.pos.x) < 1.6) s = 0;
      q.setFromEuler(new THREE.Euler((hash(i * 5.1) - 0.5) * 0.5, hash(i * 7.3) * 6.28, (hash(i * 9.1) - 0.5) * 0.5));
      m4.compose(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), q, new THREE.Vector3(s, s, s));
      blades.setMatrixAt(i, m4);
    }
    g.add(blades);
    // ---- the acacia on the horizon (flat crown, forked trunk) and a distant ridge
    const treeMat = new THREE.MeshBasicMaterial({ color: 0x050304 });
    const acacia = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 6, 8), treeMat);
    trunk.position.y = 3;
    trunk.rotation.z = 0.08;
    acacia.add(trunk);
    for (const [dx, rz] of [
      [-1.5, 0.55],
      [1.6, -0.5],
      [0.2, -0.08],
    ]) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 4, 6), treeMat);
      br.position.set(dx * 0.6, 6.6, 0);
      br.rotation.z = rz;
      acacia.add(br);
    }
    const crownS = new THREE.Shape();
    crownS.moveTo(-6, 0);
    for (let i = 0; i <= 24; i++) {
      const x = -6 + (i / 24) * 12;
      crownS.lineTo(x, 1.1 + 0.5 * Math.sin(i * 1.7) * hash(i) + (1 - Math.pow(Math.abs(x) / 6, 2)) * 0.8);
    }
    crownS.lineTo(6, 0);
    crownS.lineTo(-6, 0);
    const crown = new THREE.Mesh(new THREE.ShapeGeometry(crownS), treeMat);
    crown.position.y = 8.2;
    acacia.add(crown);
    acacia.position.set(-28, -0.5, -70);
    acacia.rotation.y = 0.2;
    acacia.scale.setScalar(1.2);
    g.add(acacia);
    const ridgeS = new THREE.Shape();
    ridgeS.moveTo(-400, -5);
    for (let i = 0; i <= 80; i++) {
      const x = -400 + i * 10;
      ridgeS.lineTo(x, 6 + 7 * Math.sin(i * 0.37) * Math.sin(i * 0.11 + 1) + 3 * hash(i));
    }
    ridgeS.lineTo(400, -5);
    const ridge = new THREE.Mesh(new THREE.ShapeGeometry(ridgeS), new THREE.MeshBasicMaterial({ color: 0x0b0610 }));
    ridge.position.set(0, -1, -230);
    g.add(ridge);
    // ---- the fire: a ring of stones, crossed logs, flames, embers
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: 0.85 });
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085 + hash(i) * 0.035, 2), stoneMat);
      st.position.set(Math.cos(a) * 0.42, 0.05, Math.sin(a) * 0.42);
      st.scale.set(1.2, 0.7, 1);
      st.rotation.set(hash(i * 3), hash(i * 5) * 6, 0);
      st.castShadow = true;
      g.add(st);
    }
    const logMat = new THREE.MeshStandardMaterial({ color: 0x1c120c, roughness: 0.85, emissive: new THREE.Color(0xff4a10), emissiveIntensity: 0.25 });
    for (let i = 0; i < 4; i++) {
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.75, 8), logMat);
      lg.rotation.set(Math.PI / 2 - 0.35, (i / 4) * Math.PI, 0, 'YXZ');
      lg.position.y = 0.1;
      g.add(lg);
    }
    TONGUES.forEach((tg, i) => {
      const f = flameMat(i * 1.37);
      this.flames.push(f);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(tg.w, tg.h), f);
      // each tongue stands on the logs (its plane's foot at 0.06 m) and rises to its own height
      pl.position.set(tg.x, 0.06 + tg.h / 2, (hash(i * 6.6) - 0.5) * 0.14);
      pl.rotation.y = tg.yaw;
      pl.renderOrder = 4;
      g.add(pl);
    });
    this.emberMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 } },
      vertexShader: /* glsl */ `attribute float seed; uniform float uT; varying float vA;
        void main(){
          float life = fract(uT*0.45 + seed);
          vec3 p = position + vec3(sin(uT*1.3 + seed*30.0)*0.15*life, life*2.6, cos(uT*1.1 + seed*20.0)*0.15*life);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(${FLAME.ember.toFixed(1)} / -mv.z, 1.5, 6.0);
          vA = (1.0 - life) * smoothstep(0.0, 0.08, life);
        }`,
      fragmentShader: /* glsl */ `varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; if(length(c) > 0.5) discard; gl_FragColor = vec4(vec3(1.0, 0.5, 0.12)*vA*4.0, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const NE = 90;
    const ep = new Float32Array(NE * 3);
    const es = new Float32Array(NE);
    for (let i = 0; i < NE; i++) {
      ep[i * 3] = (hash(i * 2.3) - 0.5) * 0.3;
      ep[i * 3 + 1] = 0.3;
      ep[i * 3 + 2] = (hash(i * 4.7) - 0.5) * 0.3;
      es[i] = hash(i * 8.9);
    }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
    eg.setAttribute('seed', new THREE.BufferAttribute(es, 1));
    this.embers = new THREE.Points(eg, this.emberMat);
    this.embers.frustumCulled = false;
    g.add(this.embers);
    this.fireLight = new THREE.PointLight(0xff8a3a, 8, 14, 1.6);
    this.fireLight.position.set(0, 0.55, 0);
    this.fireLight.castShadow = true;
    this.fireLight.shadow.mapSize.set(1024, 1024);
    this.fireLight.shadow.bias = -0.002;
    g.add(this.fireLight);
    this.skyLight = new THREE.HemisphereLight(0x3a2a5a, 0x120a08, 0.12);
    g.add(this.skyLight);
    const rimSky = new THREE.DirectionalLight(0xff9a5a, 0.6);
    rimSky.position.set(-0.15 * 50, 3, -50);
    g.add(rimSky);
    this.silMat = silhouetteMaterial();
    this.silMats.push(this.silMat);
    this.ready = this.buildPeople();
  }

  /** the cast: the rigged model, four instances, each posed from campPoses(); then their props */
  private async buildPeople() {
    const g = this.group;
    const model = await loadModel('neanderthal');
    const hairMats = new Map<THREE.Texture, THREE.ShaderMaterial>();
    for (const person of campPoses()) {
      const inst = model.instance();
      const orient = new THREE.Group();
      orient.add(inst.root);
      const sc = person.scale ?? 1;
      const s = fitHeight(inst.root, FIG_H * sc);
      // the silhouette look on every mesh (hair cards keep their alpha cut-out)
      eachMaterial(inst.root, (m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (m.transparent && std.map) {
          let hm = hairMats.get(std.map);
          if (!hm) {
            hairMats.set(std.map, (hm = silhouetteMaterial(std.map)));
            this.silMats.push(hm);
          }
          return hm;
        }
        return this.silMat;
      });
      inst.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = false;
      });
      const B = resolveBones(inst);
      // which way the bind pose faces: forward = left x up (left = L thigh - R thigh)
      inst.root.updateMatrixWorld(true);
      const left = B.lThigh.getWorldPosition(new THREE.Vector3()).sub(B.rThigh.getWorldPosition(new THREE.Vector3()));
      const fwd = new THREE.Vector3().crossVectors(left, new THREE.Vector3(0, 1, 0));
      orient.rotation.y = Math.atan2(fwd.z, fwd.x);
      const fig = new THREE.Group();
      fig.position.set(person.at[0], 0, person.at[1]);
      fig.rotation.y = person.rotY;
      fig.add(orient);
      g.add(fig);
      const bind = new Map<THREE.Bone, THREE.Quaternion>();
      for (const b of inst.bones().values()) bind.set(b, b.quaternion.clone());
      const rig: Rigged = { person, fig, orient, inst, bind, B, scale: s };
      this.rigs.push(rig);
      this.poseRig(rig, 0);
      // a holder on the right hand in metres (bone space carries the model's scale)
      if (person.animForearm) {
        const hold = new THREE.Group();
        hold.scale.setScalar(1 / s);
        B.rHand.add(hold);
        const berryMat = new THREE.MeshBasicMaterial({ color: 0x050202 });
        for (let i = 0; i < 5; i++) {
          const bb = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), berryMat);
          bb.position.set(0.08 + (hash(i) - 0.5) * 0.035, -0.02 + (hash(i * 3) - 0.5) * 0.02, (hash(i * 5) - 0.5) * 0.04);
          hold.add(bb);
        }
      }
    }
    // props from the posed hands (the poses are static apart from the eater's arm)
    g.updateMatrixWorld(true);
    const toLocal = (b: THREE.Object3D) => g.worldToLocal(b.getWorldPosition(new THREE.Vector3()));
    for (const rig of this.rigs) {
      const P = rig.person;
      if (P.prop === 'spit') {
        // the stick from between the hands out over the fire, a haunch roasting on its end
        const hand = toLocal(rig.B.rHand).lerp(toLocal(rig.B.lHand), 0.5);
        const over = new THREE.Vector3(SPIT_OVER[0], SPIT_OVER[1], SPIT_OVER[2]);
        const dir = over.clone().sub(hand).normalize();
        const back = hand.clone().addScaledVector(dir, -0.12);
        const end = over.clone().addScaledVector(dir, 0.07);
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 1, 6), this.silMat);
        stick.position.copy(back).lerp(end, 0.5);
        stick.scale.y = back.distanceTo(end);
        stick.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        g.add(stick);
        this.meat = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), this.silMat);
        this.meat.scale.set(0.95, 1.6, 0.95);
        this.meat.position.copy(over);
        this.meat.quaternion.copy(stick.quaternion);
        g.add(this.meat);
        const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.019, 0.11, 8), this.silMat);
        bone.position.copy(over).addScaledVector(dir, -0.11);
        bone.quaternion.copy(stick.quaternion);
        g.add(bone);
        // the log under him
        const pel = toLocal(rig.B.pelvis);
        const log = new THREE.Mesh(new THREE.CylinderGeometry(LOG_R, LOG_R + 0.01, 1.2, 12), this.silMat);
        log.rotation.set(Math.PI / 2, P.rotY, 0, 'YXZ');
        log.position.set(pel.x - 0.03, LOG_R, pel.z);
        g.add(log);
      }
      if (P.prop === 'spear') {
        const hand = toLocal(rig.B.rHand);
        const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 2.15, 6), this.silMat);
        spear.position.set(hand.x, 1.07, hand.z);
        g.add(spear);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.16, 4), this.silMat);
        tip.position.set(hand.x, 2.22, hand.z);
        g.add(tip);
      }
    }
  }

  /** pose one figure from its data: reset to bind, aim each bone along its segment, place it */
  private poseRig(r: Rigged, eat: number) {
    const J = r.person.joints;
    const k = r.person.scale ?? 1;
    const B = r.B;
    for (const [b, q] of r.bind) b.quaternion.copy(q);
    const figQ = r.fig.getWorldQuaternion(new THREE.Quaternion());
    const v = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);
    const seg = (a: V3, b: V3) => v(b).sub(v(a));
    const aim = (bone: THREE.Bone, child: THREE.Object3D, dLocal: THREE.Vector3) => {
      const d = dLocal.clone().applyQuaternion(figQ).normalize();
      const bq = bone.getWorldQuaternion(new THREE.Quaternion());
      const cw = child.position.clone().applyQuaternion(bq).normalize();
      const nq = new THREE.Quaternion().setFromUnitVectors(cw, d).multiply(bq);
      const pq = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
      bone.quaternion.copy(pq.invert().multiply(nq));
      bone.updateMatrixWorld(true);
    };
    const mid = v(J.pelvis).lerp(v(J.chest), 0.5);
    aim(B.spine, B.spine1, mid.clone().sub(v(J.pelvis)));
    aim(B.spine1, B.spine2, v(J.chest).sub(mid));
    aim(B.spine2, B.neck, seg(J.chest, J.neck));
    aim(B.neck, B.head, seg(J.neck, J.head));
    const side = [
      { clav: B.lClav, up: B.lUp, fore: B.lFore, hand: B.lHand, fing: B.lFing, i: 0 },
      { clav: B.rClav, up: B.rUp, fore: B.rFore, hand: B.rHand, fing: B.rFing, i: 1 },
    ];
    for (const a of side) {
      aim(a.clav, a.up, seg(J.neck, J.sh[a.i]));
      aim(a.up, a.fore, seg(J.sh[a.i], J.el[a.i]));
      let fore = seg(J.el[a.i], J.wr[a.i]);
      let hand = v(J.hand[a.i]);
      if (r.person.animForearm && a.i === 1) {
        // the eater: the right forearm swings from the knee up to the mouth
        const mouth = v(J.head).add(new THREE.Vector3(0.11, -0.07, 0)).sub(v(J.el[1]));
        fore = fore.normalize().lerp(mouth.normalize(), eat);
        hand = hand.normalize().lerp(new THREE.Vector3(0.3, 1, 0).normalize(), eat);
      }
      aim(a.fore, a.hand, fore);
      aim(a.hand, a.fing, hand);
    }
    const legs = [
      { th: B.lThigh, ca: B.lCalf, ft: B.lFoot, toe: B.lToe, i: 0 },
      { th: B.rThigh, ca: B.rCalf, ft: B.rFoot, toe: B.rToe, i: 1 },
    ];
    for (const l of legs) {
      aim(l.th, l.ca, seg(J.hip[l.i], J.kn[l.i]));
      aim(l.ca, l.ft, seg(J.kn[l.i], J.an[l.i]));
      aim(l.ft, l.toe, seg(J.an[l.i], J.toe[l.i]));
    }
    // place: the pelvis on its xz (and y for sitters), or the lowest foot on the ground
    r.orient.position.set(0, 0, 0);
    r.fig.updateMatrixWorld(true);
    const cur = r.fig.worldToLocal(B.pelvis.getWorldPosition(new THREE.Vector3()));
    const tgt = v(J.pelvis).multiplyScalar(k);
    let dy: number;
    if (r.person.place === 'pelvis') dy = (r.person.pelvisY ?? tgt.y) - cur.y;
    else {
      let low = 1e9;
      for (const b of [B.lFoot, B.rFoot, B.lToe, B.rToe]) low = Math.min(low, r.fig.worldToLocal(b.getWorldPosition(new THREE.Vector3())).y);
      dy = FOOT_Y - low;
    }
    r.orient.position.set(tgt.x - cur.x, dy, tgt.z - cur.z);
    r.orient.updateMatrixWorld(true);
  }

  setEnv(env: THREE.Texture, k = 0.04) {
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        m.envMap = env;
        m.envMapIntensity = k;
      }
    });
  }
  update(t: number, o: { eat?: number; fire?: number } = {}) {
    const f = o.fire ?? 1;
    const flick = 0.82 + 0.12 * Math.sin(t * 17.3) + 0.08 * Math.sin(t * 29.1 + 1.3) + 0.05 * Math.sin(t * 7.7);
    this.fireLight.intensity = 9 * f * flick;
    this.fireLight.position.set(0.04 * Math.sin(t * 11), 0.5 + 0.05 * Math.sin(t * 13), 0.04 * Math.cos(t * 9));
    this.flames.forEach((m) => {
      m.uniforms.uT.value = t;
      m.uniforms.uAmt.value = f;
    });
    this.emberMat.uniforms.uT.value = t;
    // every skeleton posed from its data (the eater lifts the berries to the mouth on "eat")
    const e = o.eat ?? 0;
    for (const r of this.rigs) this.poseRig(r, r.person.animForearm ? e : 0);
    // the silhouettes' rim follows the fire's flicker
    for (const m of this.silMats) {
      m.uniforms.uFire.value.copy(this.fireLight.position);
      m.uniforms.uRim.value = 1.0 * f * flick;
    }
  }
}

// ================================================================ the cast's poses (data)
export interface CampPerson {
  id: 'spit' | 'eater' | 'hunter' | 'child';
  /** ground position (x, z) and facing (radians; 0 = the figure faces +x) */
  at: [number, number];
  rotY: number;
  joints: Joints;
  /** height as a fraction of an adult's (the child) */
  scale?: number;
  /** 'feet': the lowest foot on the ground (standing); 'pelvis': the pelvis at pelvisY (sitting) */
  place: 'feet' | 'pelvis';
  pelvisY?: number;
  prop?: 'spit' | 'spear';
  /** the right forearm lifts to the mouth with `eat` (the eater) */
  animForearm?: boolean;
}

/**
 * Where everyone sits or stands and how (metres; each figure faces +x in its own
 * frame, its left side toward -z). Adult proportions: head ~0.22 m of a 1.65 m body,
 * shoulders 0.38 m wide, thigh and shin ~0.42 m each.
 */
export function campPoses(): CampPerson[] {
  return [
    {
      // sitting on a log left of the fire, leaning in, both hands on the spit
      id: 'spit',
      at: [-0.98, 0.25],
      rotY: 0.12,
      place: 'pelvis',
      pelvisY: LOG_R * 2 + 0.1,
      prop: 'spit',
      joints: {
        pelvis: [0, 0.52, 0],
        chest: [0.1, 0.86, 0],
        neck: [0.16, 1.0, 0],
        head: [0.21, 1.12, 0],
        sh: [
          [0.11, 0.95, -0.18],
          [0.11, 0.95, 0.18],
        ],
        el: [
          [0.3, 0.8, -0.17],
          [0.32, 0.82, 0.17],
        ],
        wr: [
          [0.5, 0.85, -0.06],
          [0.52, 0.87, 0.06],
        ],
        hand: [
          [1, 0.1, 0.2],
          [1, 0.1, -0.2],
        ],
        hip: [
          [0.03, 0.5, -0.09],
          [0.03, 0.5, 0.09],
        ],
        kn: [
          [0.45, 0.52, -0.11],
          [0.45, 0.52, 0.11],
        ],
        an: [
          [0.47, 0.08, -0.12],
          [0.43, 0.08, 0.13],
        ],
        toe: [
          [0.63, 0.03, -0.13],
          [0.59, 0.03, 0.14],
        ],
      },
    },
    {
      // sitting cross-legged right of the fire, facing it; left hand on the knee, berries in the right
      id: 'eater',
      at: [0.92, 0.32],
      rotY: Math.PI - 0.12,
      place: 'pelvis',
      pelvisY: 0.13,
      animForearm: true,
      joints: {
        pelvis: [0, 0.17, 0],
        chest: [0.04, 0.5, 0],
        neck: [0.06, 0.64, 0],
        head: [0.09, 0.76, 0],
        sh: [
          [0.04, 0.58, -0.18],
          [0.04, 0.58, 0.18],
        ],
        el: [
          [0.12, 0.38, -0.23],
          [0.14, 0.38, 0.21],
        ],
        wr: [
          [0.27, 0.24, -0.2],
          [0.36, 0.3, 0.12],
        ],
        hand: [
          [1, -0.4, 0],
          [1, 0, 0],
        ],
        hip: [
          [0.02, 0.15, -0.09],
          [0.02, 0.15, 0.09],
        ],
        kn: [
          [0.3, 0.14, -0.3],
          [0.3, 0.14, 0.3],
        ],
        an: [
          [0.34, 0.07, 0.08],
          [0.34, 0.07, -0.08],
        ],
        toe: [
          [0.42, 0.05, 0.17],
          [0.42, 0.05, -0.17],
        ],
      },
    },
    {
      // standing behind the fire in profile, weight on the back leg, a spear upright in the near hand
      id: 'hunter',
      at: [0.1, -1.95],
      rotY: 0.1,
      place: 'feet',
      prop: 'spear',
      joints: {
        pelvis: [0, 0.95, 0],
        chest: [0.02, 1.3, 0],
        neck: [0.04, 1.46, 0],
        head: [0.07, 1.58, 0],
        sh: [
          [0.02, 1.41, -0.19],
          [0.02, 1.41, 0.19],
        ],
        el: [
          [-0.02, 1.13, -0.22],
          [0.12, 1.16, 0.22],
        ],
        wr: [
          [0.0, 0.88, -0.21],
          [0.27, 1.22, 0.2],
        ],
        hand: [
          [0.1, -1, 0],
          [0, 1, 0],
        ],
        hip: [
          [0, 0.92, -0.09],
          [0, 0.92, 0.09],
        ],
        kn: [
          [-0.05, 0.5, -0.1],
          [0.07, 0.5, 0.1],
        ],
        an: [
          [-0.1, 0.08, -0.11],
          [0.05, 0.07, 0.11],
        ],
        toe: [
          [0.06, 0.03, -0.12],
          [0.21, 0.03, 0.12],
        ],
      },
    },
    {
      // a child beside the hunter, facing the fire's way, one arm reaching out
      id: 'child',
      at: [0.66, -0.95],
      rotY: Math.PI + 0.25,
      scale: 0.62,
      place: 'feet',
      joints: {
        pelvis: [0, 0.95, 0],
        chest: [0.02, 1.28, 0],
        neck: [0.04, 1.44, 0],
        head: [0.07, 1.58, 0],
        sh: [
          [0.02, 1.39, -0.19],
          [0.02, 1.39, 0.19],
        ],
        el: [
          [0.0, 1.12, -0.22],
          [0.2, 1.3, 0.2],
        ],
        wr: [
          [0.03, 0.88, -0.21],
          [0.44, 1.36, 0.16],
        ],
        hand: [
          [0.1, -1, 0],
          [1, 0.2, 0],
        ],
        hip: [
          [0, 0.92, -0.09],
          [0, 0.92, 0.09],
        ],
        kn: [
          [0.02, 0.5, -0.1],
          [0.04, 0.5, 0.1],
        ],
        an: [
          [0.0, 0.07, -0.11],
          [0.02, 0.07, 0.11],
        ],
        toe: [
          [0.16, 0.03, -0.12],
          [0.18, 0.03, 0.12],
        ],
      },
    },
  ];
}

/**
 * pure black with a thin warm rim where the surface turns away from the camera
 * on the fire's side; skinning-aware (it follows the posed skeleton); `map`
 * keeps a texture's alpha as a cut-out (the hair cards)
 */
function silhouetteMaterial(map?: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { uFire: { value: new THREE.Vector3(0, 0.55, 0) }, uRim: { value: 1 }, uRimCol: { value: new THREE.Color(1.0, 0.52, 0.2) }, uSkyCol: { value: new THREE.Color(0.9, 0.42, 0.3) }, uMap: { value: map ?? null } },
    defines: map ? { USE_CUTOUT: '' } : {},
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vW; varying vec3 vN; varying vec2 vUv2;
      void main(){
        vUv2 = uv;
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 w = modelMatrix * vec4(transformed, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * objectNormal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uFire; uniform float uRim; uniform vec3 uRimCol; uniform vec3 uSkyCol; uniform sampler2D uMap;
      varying vec3 vW; varying vec3 vN; varying vec2 vUv2;
      void main(){
        #ifdef USE_CUTOUT
          if (texture2D(uMap, vUv2).a < 0.5) discard;
        #endif
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        if (dot(N, V) < 0.0) N = -N;
        vec3 L = normalize(uFire - vW);
        float edge = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
        float toFire = smoothstep(-0.05, 0.5, dot(N, L));
        float near = 1.0 / (1.0 + 0.35 * dot(uFire - vW, uFire - vW));
        vec3 c = vec3(0.004, 0.003, 0.003);
        c += uRimCol * edge * toFire * uRim * near * 2.2;
        c += uSkyCol * edge * max(N.y, 0.0) * 0.08;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}
