import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Piece } from '../../../heroes/pieces.ts';
import { brassMat, ivoryMat } from './v2-world.ts';
import { tapeTexture, stampTexture, thoughtTextures, canvasTex, C, font } from './v2-paper.ts';
import { V2 } from '../copy.ts';

/**
 * Shots 2–4 of verse 2: THE RIVER, one continuous set on the board.
 *
 *  beaver   "Beaver builds a dam 'cause the genes wrote the trade". Book, Ch. 1:
 *           "Other species on Earth are born with specialized skills: bees build
 *           beehives, beavers build dams." The beaver (builder B's piece) lays a
 *           stick on its dam; a DNA helix rises out of it and unrolls a tape of
 *           dam instructions, stamped INSTRUCTIONS: BUILT IN.
 *  human    "Human sees the dam, figures out how it's done". Book: "A human looks
 *           at the beaver's dam and figures out how it's done; we learned to make
 *           dams, without needing the knowledge built into our genes." The human
 *           piece watches (a dashed sight line), a thought cloud sketches the dam
 *           stroke by stroke, stamped LEARNED · NOT IN THE GENES.
 *  works    "Now we're damming up the rivers, now we're catching the sun". Book:
 *           "Now we dam rivers, like beavers… We build power plants and
 *           space-rockets that no other species builds at all." Downstream a
 *           concrete arch dam pops up out of the board, its reservoir fills, a
 *           power plant and pylons rise, a solar field tilts to a brass sun.
 *
 * Coordinates are local to the set (the river runs along +x; the camera side is +z).
 */

export const DAM_X = 2.1;
/** the beaver: where it sits as the shot opens, and where its shuffle up to the dam ends (set coordinates, on the bank) */
const BEAVER_FROM = new THREE.Vector3(-0.15, 0, 0.28);
const BEAVER_TO = new THREE.Vector3(-0.12, 0, 0.27);
/** the stick lands on the crest this far along the dam (toward the beaver's bank), from a low arc this high */
const STICK_Z = 0.17;
const STICK_ARC = 0.045;
/** the gene helix stands here on the bank, on a brass foot this tall */
const HELIX_AT = new THREE.Vector3(-0.28, 0, 0.25);
const HX_FOOT = 0.01;
const lerpN = (a: number, b: number, k: number) => a + (b - a) * k;
const RD = 1.4;
const DAM_H = 0.55;
const RIVER_W = 0.42;
/** how brightly the human's brain lights while it works out the dam (× the sketch's progress; low, so the hair still reads as hair) */
const HUMAN_THINK = 0.3;
/**
 * the tape and the thought cloud share the top of the frame (sweep 8: the cloud hid half of INSTRUCTIONS: BUILT IN, 96.0-100):
 * the tape's far end rises `tapeRise` rad about the helix's top, its stamp sits at `stampU` of its length, and the cloud
 * hangs at `at` (`atP` and `scaleP` in 9:16, whose lens looks along the tape), so the stamp stands clear above and beside the cloud.
 */
const TAPE_CLEAR = { tapeRise: 0.1, stampU: 0.84, at: [0.5, 0.47, 0.42] as const, atP: [0.458, 0.47, 0.436] as const, scaleP: 0.78 };
/** the dam's abutments, the paper-model hills, are this much broader (at 1 they stood like tiered cakes, not terrain) */
const HILL_WIDE = 1.35;
/** the LEARNED stamp lies inside the cloud (it ran off its lower edge): its width (m) and its centre (× the cloud's height, from the middle) */
const LEARNED_ON = { w: 0.15, y: -0.17, tilt: -0.07 };

export interface RiverPose {
  t: number;
  /** the 9:16 frame (the cloud's place) */
  portrait?: boolean;
  /** the beaver's stick flies onto its dam 0..1 */
  stick: number;
  /** the beaver nods as it lays the stick (impulse 0..1) */
  nod: number;
  /** the beaver shuffles up to its dam before it lays the stick 0..1 */
  step: number;
  /** the helix rises out of the beaver 0..1, then lights rung by rung (genes 0..1) */
  helix: number;
  genes: number;
  /** the tape unrolls 0..1 */
  tape: number;
  /** INSTRUCTIONS: BUILT IN stamp 0..1 (0 = above, 1 = pressed) */
  stamp: number;
  /** the dashed sight line from the human's eye to the dam 0..1 */
  sees: number;
  /** the thought cloud pops in 0..1, its sketch draws 0..1 */
  card: number;
  sketch: number;
  /** LEARNED stamp 0..1 */
  learned: number;
  /** the arch dam rises 0..1 (overshoot allowed), the reservoir fills 0..1 */
  dam: number;
  water: number;
  /** power plant and pylons rise 0..1 */
  plant: number;
  /** solar panels tilt to the sun 0..1, the sun flares 0..1, power runs down the lines 0..1 */
  panels: number;
  sun: number;
  power: number;
  /** show the beaver-scale props (hide when far away) */
  near: boolean;
  /** show the works (dam, plant, solar, sun) */
  works: boolean;
}

export interface River {
  root: THREE.Group;
  beaver: Piece;
  human: Piece;
  pose(p: RiverPose): void;
  /** local anchors for the camera and HUD */
  at: Record<'beaver' | 'dam' | 'helixTop' | 'tape' | 'human' | 'card' | 'bigDam' | 'plant' | 'solar' | 'sun', THREE.Vector3>;
}

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** concrete: ivory-grey with inked lift joints and block joints (world space) */
function concreteMat(center: THREE.Vector3) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.62, 0.6, 0.56), roughness: 0.82, side: THREE.DoubleSide, envMapIntensity: 0.35 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uC = { value: center };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCW; uniform vec3 uC;\nfloat jl(float c, float s, float w){ float aa = fwidth(c) * 1.2; float d = abs(fract(c / s - 0.5) - 0.5) * s; float ww = max(w, aa); return (1.0 - smoothstep(ww*0.5 - aa*0.5, ww*0.5 + aa*0.5, d)) * (w / ww); }')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        { vec3 q = vCW - uC; float a = atan(q.z, q.x) * ${RD.toFixed(2)};
          float lift = jl(vCW.y, 0.045, 0.0025);
          float blk = jl(a + floor(vCW.y / 0.045) * 0.06, 0.12, 0.002) ;
          float stain = 0.06 * sin(vCW.y * 90.0 + a * 13.0) * sin(a * 31.0);
          diffuseColor.rgb *= (1.0 + stain) * (1.0 - 0.32 * max(lift, blk)) * (0.88 + 0.12 * smoothstep(0.0, 0.5, vCW.y)); }`,
      );
  };
  return m;
}

/** a lattice pylon (merged thin cylinders), height h */
function pylonGeometry(h: number) {
  const parts: THREE.BufferGeometry[] = [];
  const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
    const g = new THREE.CylinderGeometry(r, r, 1, 5, 1, true);
    const d = b.clone().sub(a);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, d.length(), 1));
    g.applyMatrix4(m);
    parts.push(g);
  };
  const leg = (y: number) => 0.045 * (1 - y / h) + 0.012 * (y / h);
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (const [sx, sz] of corners) rod(new THREE.Vector3(sx * leg(0), 0, sz * leg(0)), new THREE.Vector3(sx * leg(h), h, sz * leg(h)), 0.0028);
  const N = 6;
  for (let i = 0; i < N; i++) {
    const y0 = (i / N) * h * 0.9, y1 = ((i + 1) / N) * h * 0.9;
    for (let c = 0; c < 4; c++) {
      const [ax, az] = corners[c], [bx, bz] = corners[(c + 1) % 4];
      rod(new THREE.Vector3(ax * leg(y0), y0, az * leg(y0)), new THREE.Vector3(bx * leg(y1), y1, bz * leg(y1)), 0.0016);
    }
  }
  // cross arms
  rod(new THREE.Vector3(-0.09, h * 0.86, 0), new THREE.Vector3(0.09, h * 0.86, 0), 0.003);
  rod(new THREE.Vector3(-0.065, h * 0.98, 0), new THREE.Vector3(0.065, h * 0.98, 0), 0.0026);
  return mergeGeometries(parts);
}
/** where the three wires hang on a pylon (local) */
const ARMS = (h: number) => [new THREE.Vector3(-0.088, h * 0.86, 0), new THREE.Vector3(0.088, h * 0.86, 0), new THREE.Vector3(0, h * 0.98, 0)];

export function buildRiver(): River {
  const root = new THREE.Group();
  root.name = 'v2-river';
  const near = new THREE.Group();
  const works = new THREE.Group();
  root.add(near, works);

  // ---------------------------------------------------------------- the river print and water
  const riverTex = canvasTex(2048, 512, (c) => {
    c.clearRect(0, 0, 2048, 512);
    const y0 = 256 - (RIVER_W / 1.2) * 512 * 0.5, y1 = 256 + (RIVER_W / 1.2) * 512 * 0.5;
    c.fillStyle = 'rgba(31,63,153,0.13)';
    c.beginPath();
    c.moveTo(0, y0);
    for (let x = 0; x <= 2048; x += 16) c.lineTo(x, y0 + Math.sin(x * 0.011) * 5);
    for (let x = 2048; x >= 0; x -= 16) c.lineTo(x, y1 + Math.sin(x * 0.013 + 2) * 5);
    c.closePath();
    c.fill();
    // bank hatching
    c.strokeStyle = 'rgba(24,20,15,0.55)';
    c.lineWidth = 2;
    for (let x = 0; x < 2048; x += 9) {
      const a = y0 + Math.sin(x * 0.011) * 5, b = y1 + Math.sin(x * 0.013 + 2) * 5;
      c.beginPath();
      c.moveTo(x, a - 2);
      c.lineTo(x - 7, a - 14 - (x % 27 === 0 ? 8 : 0));
      c.moveTo(x, b + 2);
      c.lineTo(x - 7, b + 14 + (x % 27 === 0 ? 8 : 0));
      c.stroke();
    }
    c.strokeStyle = 'rgba(31,63,153,0.35)';
    c.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      c.beginPath();
      for (let x = 0; x <= 2048; x += 12) c.lineTo(x, 256 + (k - 2) * 26 + Math.sin(x * 0.02 + k) * 4);
      c.stroke();
    }
    c.fillStyle = 'rgba(24,20,15,0.6)';
    font(c, 'mono', 26, 500);
    c.fillText(V2.river.label, 120, y1 + 52);
  });
  const riverDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 1.2).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: riverTex, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  riverDecal.position.set(1.2, 0.0006, 0);
  riverDecal.receiveShadow = true;
  root.add(riverDecal);
  const waterMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.12, 0.24, 0.5), roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.82, envMapIntensity: 1.4 });
  // upstream of the beaver dam the pond stands higher: the dam holds it back
  const pond = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.026, RIVER_W), waterMat);
  pond.position.set(-0.63, 0.013, 0);
  near.add(pond);
  const stream = new THREE.Mesh(new THREE.PlaneGeometry(0.78, RIVER_W * 0.96).rotateX(-Math.PI / 2), waterMat);
  stream.position.set(0.42, 0.004, 0);
  root.add(stream);

  // ---------------------------------------------------------------- the beaver's dam: sticks over a mud core
  const r = rng(7);
  const stickGeo = new THREE.CylinderGeometry(0.0034, 0.0028, 1, 6).rotateZ(Math.PI / 2);
  const NST = 460;
  const sticks = new THREE.InstancedMesh(stickGeo, new THREE.MeshStandardMaterial({ color: 0x6e4c2c, roughness: 0.85 }), NST);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const DAM_HALF = RIVER_W / 2 + 0.03;
  const mound = (z: number) => 0.06 * Math.sqrt(Math.max(0, 1 - (z / DAM_HALF) ** 2)) + 0.012;
  for (let i = 0; i < NST; i++) {
    const z = (r() * 2 - 1) * DAM_HALF;
    const hgt = mound(z) * Math.sqrt(r());
    const x = (r() - 0.5) * 0.1 * (1 - hgt / 0.08);
    e.set((r() - 0.5) * 0.5, (r() - 0.5) * 1.6 + (r() < 0.5 ? 0 : Math.PI / 2), (r() - 0.5) * 0.5);
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(x, hgt + 0.004, z), q, new THREE.Vector3(0.05 + r() * 0.08, 1, 1));
    sticks.setMatrixAt(i, m4);
  }
  sticks.castShadow = true;
  sticks.receiveShadow = true;
  near.add(sticks);
  const mud = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.95 }));
  mud.scale.set(0.055, 0.05, DAM_HALF);
  mud.position.y = 0.004;
  mud.receiveShadow = true;
  near.add(mud);

  // ---------------------------------------------------------------- the beaver (builder B's piece, no base)
  const beaver = new Piece('beaver', { base: false });
  const BEAVER_S = 0.5;
  beaver.group.scale.setScalar(BEAVER_S);
  beaver.group.position.set(BEAVER_FROM.x, 0, BEAVER_FROM.z);
  near.add(beaver.group);
  // the stick goes onto the near end of the crest, a short reach from where the beaver ends its shuffle (it was flung
  // 0.2 m to the middle of the dam, like a dart)
  const STICK_TO = new THREE.Vector3(0.0, mound(STICK_Z) + 0.01, STICK_Z);
  // the stick in the beaver's arms (part of B's piece): at "dam" it flies onto the crest
  let bStick: THREE.Mesh | null = null;
  beaver.group.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.CylinderGeometry | undefined;
    if (!bStick && g && g.type === 'CylinderGeometry' && Math.abs(g.parameters.height - 0.2) < 1e-6) bStick = o as THREE.Mesh;
  });
  const flyStick = new THREE.Mesh(bStick ? (bStick as THREE.Mesh).geometry : stickGeo, bStick ? (bStick as THREE.Mesh).material : sticks.material);
  flyStick.castShadow = true;
  near.add(flyStick);
  const qEnd = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 0.5, Math.PI / 2 - 0.1));
  const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), s0 = new THREE.Vector3(), mS = new THREE.Matrix4();

  // ---------------------------------------------------------------- the beaver's genes: a helix that unrolls a tape
  // it stands on the bank on a turned brass foot, clear of the beaver (it rose out of mid-air behind its body and read
  // as growing through it), and rises from the board; its top stays where the tape starts (0.53)
  const helix = new THREE.Group();
  helix.position.set(HELIX_AT.x, HX_FOOT, HELIX_AT.z);
  near.add(helix);
  const HX_H = 0.53 - HX_FOOT, HX_R = 0.026, TURNS = 4.7;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, HX_FOOT, 48).translate(0, HX_FOOT / 2, 0), brassMat(0.28));
  foot.position.set(HELIX_AT.x, 0, HELIX_AT.z);
  foot.castShadow = foot.receiveShadow = true;
  near.add(foot);
  const strand = (ph: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 160; i++) {
      const u = i / 160;
      const a = u * TURNS * Math.PI * 2 + ph;
      pts.push(new THREE.Vector3(Math.cos(a) * HX_R, u * HX_H, Math.sin(a) * HX_R));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.0042, 8);
  };
  const strandMat = brassMat(0.3);
  const s1 = new THREE.Mesh(strand(0), strandMat);
  const s2 = new THREE.Mesh(strand(Math.PI), strandMat);
  s1.castShadow = s2.castShadow = true;
  helix.add(s1, s2);
  const NR = 40;
  const rungGeo = new THREE.CylinderGeometry(0.0024, 0.0024, HX_R * 2, 6).rotateZ(Math.PI / 2);
  const rungMat = new THREE.MeshStandardMaterial({ color: 0xece2cc, roughness: 0.4, emissive: new THREE.Color(0.24, 0.48, 1.0), emissiveIntensity: 0 });
  const rungIdx = new Float32Array(NR);
  rungMat.onBeforeCompile = (sh) => {
    sh.uniforms.uLitTo = { value: 0 };
    (rungMat as any).userData.sh = sh;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aIdx; varying float vIdx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIdx = aIdx;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vIdx; uniform float uLitTo;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= smoothstep(vIdx - 0.04, vIdx, uLitTo) * 2.6;');
  };
  rungMat.emissiveIntensity = 1;
  const rungs = new THREE.InstancedMesh(rungGeo, rungMat, NR);
  for (let i = 0; i < NR; i++) {
    const u = (i + 0.5) / NR;
    const a = u * TURNS * Math.PI * 2;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a);
    m4.compose(new THREE.Vector3(0, u * HX_H, 0), q, new THREE.Vector3(1, 1, 1));
    rungs.setMatrixAt(i, m4);
    rungIdx[i] = u;
  }
  rungGeo.setAttribute('aIdx', new THREE.InstancedBufferAttribute(rungIdx, 1));
  helix.add(rungs);
  // the tape: unrolls rightward from the helix's top, over the beaver toward its dam
  const TAPE_L = 0.7, TAPE_W = 0.086;
  const tapeG = new THREE.Group();
  tapeG.position.set(HELIX_AT.x, HX_FOOT + HX_H + 0.01, HELIX_AT.z);
  tapeG.rotation.set(-0.32, 0.12, 0.02 + TAPE_CLEAR.tapeRise);
  near.add(tapeG);
  const tapeMat = new THREE.MeshStandardMaterial({ map: tapeTexture(V2.beaver.tapeTitle, V2.beaver.steps), roughness: 0.8, side: THREE.DoubleSide });
  tapeMat.onBeforeCompile = (sh) => {
    sh.uniforms.uShow = { value: 0 };
    (tapeMat as any).userData.sh = sh;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uShow;').replace('#include <map_fragment>', '#include <map_fragment>\nif (vMapUv.x > uShow) discard;');
  };
  const tapeGeo = new THREE.PlaneGeometry(TAPE_L, TAPE_W, 48, 1).translate(TAPE_L / 2, 0, 0);
  {
    const p = tapeGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setZ(i, 0.006 * Math.sin((x / TAPE_L) * Math.PI * 1.5));
      p.setY(i, p.getY(i) - 0.03 * (x / TAPE_L) ** 2);
    }
    tapeGeo.computeVertexNormals();
  }
  const tape = new THREE.Mesh(tapeGeo, tapeMat);
  tape.castShadow = true;
  tapeG.add(tape);
  const stampW = 0.165;
  const stamp = new THREE.Mesh(
    new THREE.PlaneGeometry(stampW, stampW * (360 / 1024)),
    new THREE.MeshStandardMaterial({ map: stampTexture(V2.beaver.stamp), transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide }),
  );
  const STAMP_U = TAPE_CLEAR.stampU;
  stamp.position.set(TAPE_L * STAMP_U, -0.03 * STAMP_U * STAMP_U, 0.009);
  stamp.rotation.z = 0.06;
  tapeG.add(stamp);

  // ---------------------------------------------------------------- the human (the ape piece at evolve 1: the modern human, heroes/pieces-human.ts)
  const human = new Piece('ape', { base: false });
  const HUMAN_S = 0.62;
  human.group.scale.setScalar(HUMAN_S);
  human.group.position.set(0.62, 0, 0.36);
  human.group.rotation.y = -0.95;
  // it stands on the paper with the board's own soft shadow (it has no base here)
  human.group.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = true) : null));
  near.add(human.group);
  // the thought cloud: paper, with the dam sketch drawn on stroke by stroke
  const TT = thoughtTextures(V2.human.notes);
  const cardG = new THREE.Group();
  cardG.position.set(...TAPE_CLEAR.at);
  cardG.rotation.set(-0.1, 0.18, 0.02);
  near.add(cardG);
  const CW = 0.27, CH = CW / TT.aspect;
  const cardPaper = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), new THREE.MeshStandardMaterial({ map: TT.paper, transparent: true, roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.02 }));
  cardPaper.castShadow = true;
  cardG.add(cardPaper);
  const sketchMat = new THREE.ShaderMaterial({
    uniforms: { tS: { value: TT.sketch }, uP: { value: 0 }, uCol: { value: new THREE.Color(C.pencil) } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform sampler2D tS; uniform float uP; uniform vec3 uCol; varying vec2 vUv;
      void main(){ vec4 s = texture2D(tS, vUv); float on = smoothstep(s.r - 0.03, s.r, uP); float a = s.a * on; if (a < 0.01) discard;
        gl_FragColor = vec4(pow(uCol, vec3(2.2)) * 0.8, a); }`,
    transparent: true,
    depthWrite: false,
  });
  const sketch = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), sketchMat);
  sketch.position.z = 0.001;
  cardG.add(sketch);
  const learned = new THREE.Mesh(
    new THREE.PlaneGeometry(LEARNED_ON.w, LEARNED_ON.w * (360 / 1024)),
    new THREE.MeshStandardMaterial({ map: stampTexture(V2.human.stamp, C.pencil), transparent: true, roughness: 0.7, depthWrite: false }),
  );
  learned.position.set(0, CH * LEARNED_ON.y, 0.003);
  learned.rotation.z = LEARNED_ON.tilt;
  cardG.add(learned);
  const bubbles: THREE.Mesh[] = [];
  const bubMat = ivoryMat(0xefe7d6, 0.8);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.008 + i * 0.006, 16, 10), bubMat);
    b.castShadow = true;
    near.add(b);
    bubbles.push(b);
  }
  // the dashed sight line from the human's eye to the beaver's dam
  const sightGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]);
  const sight = new THREE.Line(sightGeo, new THREE.LineDashedMaterial({ color: new THREE.Color(C.pencil).multiplyScalar(0.7), dashSize: 0.018, gapSize: 0.012, transparent: true }));
  near.add(sight);

  // ---------------------------------------------------------------- the works: arch dam, reservoir, plant, pylons, solar field, the sun
  const damG = new THREE.Group();
  works.add(damG);
  const center = new THREE.Vector3(DAM_X + RD, 0, 0);
  const cmat = concreteMat(center);
  const strip = (a: [number, number], b: [number, number]) =>
    new THREE.LatheGeometry([new THREE.Vector2(a[0], a[1]), new THREE.Vector2(b[0], b[1])], 96, (3 * Math.PI) / 2 - 0.5, 1.0);
  const T0 = 0.17, T1 = 0.045;
  const damGeo = mergeGeometries([
    strip([RD + T0, 0], [RD + T0, DAM_H]), // upstream face (vertical)
    strip([RD + T0, DAM_H], [RD + T0 - T1, DAM_H]), // crest
    strip([RD + T0 - T1, DAM_H], [RD, 0]), // downstream face (battered)
  ]);
  damGeo.translate(center.x, 0, 0);
  const dam = new THREE.Mesh(damGeo, cmat);
  dam.castShadow = true;
  dam.receiveShadow = true;
  damG.add(dam);
  // abutments: stacked paper-model terrain (contour layers) at each end of the arch
  const hillCap = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.86, 0.8, 0.68), roughness: 0.9 });
  const hillSide = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.36, 0.27, 0.18), roughness: 0.9 });
  const hill = (cx: number, cz: number, R: number, layers: number, lh: number, seed: number) => {
    const g = new THREE.Group();
    for (let i = 0; i < layers; i++) {
      const k = Math.pow(1 - i / layers, 0.75);
      const sh = new THREE.Shape();
      for (let j = 0; j <= 48; j++) {
        const a = (j / 48) * Math.PI * 2;
        const rr = R * k * (1 + 0.16 * Math.sin(3 * a + seed + i * 0.3) + 0.08 * Math.sin(5 * a + seed * 2));
        const x = Math.cos(a) * rr * 1.25, y = Math.sin(a) * rr;
        if (j === 0) sh.moveTo(x, y);
        else sh.lineTo(x, y);
      }
      const geo = new THREE.ExtrudeGeometry(sh, { depth: lh, bevelEnabled: false, curveSegments: 2 }).rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, [hillCap, hillSide]);
      m.position.set(cx, i * lh, cz);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    return g;
  };
  for (const sgn of [-1, 1]) {
    const a = (3 * Math.PI) / 2 + sgn * 0.5;
    const ex = center.x + Math.sin(a) * (RD + T0 * 0.5), ez = Math.cos(a) * (RD + T0 * 0.5);
    damG.add(hill(ex + 0.02, ez + sgn * 0.13, (sgn > 0 ? 0.15 : 0.19) * HILL_WIDE, 8, DAM_H / 7.6, sgn * 2.3 + 1));
  }
  // the reservoir: a block of water behind the arch, its right edge follows the dam
  const shape = new THREE.Shape();
  const RES_X0 = 1.32;
  const arcPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (3 * Math.PI) / 2 - 0.5 + (i / 40) * 1.0;
    arcPts.push(new THREE.Vector2(center.x + Math.sin(a) * (RD + T0 - 0.004), -Math.cos(a) * (RD + T0 - 0.004)));
  }
  shape.moveTo(RES_X0, arcPts[0].y);
  for (const pt of arcPts) shape.lineTo(pt.x, pt.y);
  shape.lineTo(RES_X0, arcPts[arcPts.length - 1].y);
  shape.closePath();
  const resGeo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 4 }).rotateX(-Math.PI / 2);
  const resMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.03, 0.09, 0.26), roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.95, envMapIntensity: 0.3, emissive: new THREE.Color(0.06, 0.16, 0.5), emissiveIntensity: 0 });
  // water: a glossy top; the cut-away sides darken with depth (a section through the reservoir)
  const resSide = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.02, 0.07, 0.2), roughness: 0.3, transparent: true, opacity: 0.95 });
  resSide.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(0.35, 1.6, vY);');
  };
  // the reservoir's surface: engraved ripple lines (a diagram of water, not a blue box)
  resMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRW;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        { float f = (vRW.z + 0.035 * sin(vRW.x * 9.0) + 0.02 * sin(vRW.x * 23.0 + vRW.z * 7.0)) * 26.0;
          float aa = fwidth(f) * 1.2; float d = abs(fract(f) - 0.5);
          float ln = (1.0 - smoothstep(0.06 - aa, 0.06 + aa, d)) * step(0.5, fract(vRW.x * 3.0 + floor(f) * 0.37) + 0.35);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.85, 1.0), ln * 0.55); }`,
      );
  };
  const reservoir = new THREE.Mesh(resGeo, [resMat, resSide]);
  works.add(reservoir);
  // power plant at the foot of the dam
  const plantG = new THREE.Group();
  plantG.position.set(DAM_X + 0.38, 0, 0);
  works.add(plantG);
  const hall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.42), cmat);
  hall.position.y = 0.05;
  hall.castShadow = hall.receiveShadow = true;
  plantG.add(hall);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 24, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), cmat);
  roof.scale.set(1, 0.35, 1);
  roof.position.y = 0.1;
  plantG.add(roof);
  const winMat = new THREE.MeshStandardMaterial({ color: 0x0a1020, emissive: new THREE.Color(0.35, 0.6, 1.0), emissiveIntensity: 0, roughness: 0.3 });
  for (let i = 0; i < 9; i++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.03, 0.028), winMat);
    w.position.set(0.111, 0.055, -0.17 + i * 0.0425);
    plantG.add(w);
  }
  for (let i = 0; i < 3; i++) {
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.32, 16).rotateZ(Math.PI / 2 + 0.75), cmat);
    pen.position.set(-0.17, 0.12, -0.12 + i * 0.12);
    pen.castShadow = true;
    plantG.add(pen);
  }
  // pylons marching off to the near side, with wires
  const PY_H = 0.36;
  const pyGeo = pylonGeometry(PY_H);
  const pyMat = brassMat(0.38, 0xb08a48);
  const pyPos = [new THREE.Vector3(DAM_X + 0.62, 0, -0.14), new THREE.Vector3(DAM_X + 0.9, 0, -0.52), new THREE.Vector3(DAM_X + 1.18, 0, -0.9), new THREE.Vector3(DAM_X + 1.46, 0, -1.28)];
  const pylons = pyPos.map((p, i) => {
    const m = new THREE.Mesh(pyGeo, pyMat);
    m.position.copy(p);
    m.rotation.y = Math.atan2(0.38, 0.28) + Math.PI / 2;
    m.castShadow = true;
    works.add(m);
    return m;
  });
  const wirePos: number[] = [];
  const wireU: number[] = [];
  for (let i = 0; i < pylons.length - 1; i++) {
    pylons[i].updateMatrix();
    pylons[i + 1].updateMatrix();
    const A = ARMS(PY_H), B = ARMS(PY_H);
    for (let k = 0; k < 3; k++) {
      const a = A[k].clone().applyMatrix4(pylons[i].matrix), b = B[k].clone().applyMatrix4(pylons[i + 1].matrix);
      for (let s = 0; s < 24; s++) {
        for (const u of [s / 24, (s + 1) / 24]) {
          const p = a.clone().lerp(b, u);
          p.y -= 0.035 * 4 * u * (1 - u);
          wirePos.push(p.x, p.y, p.z);
          wireU.push((i + u) / (pylons.length - 1));
        }
      }
    }
  }
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePos, 3));
  wireGeo.setAttribute('u', new THREE.Float32BufferAttribute(wireU, 1));
  const wireMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uP: { value: 0 }, uShow: { value: 0 } },
    vertexShader: /* glsl */ `attribute float u; varying float vU; void main(){ vU = u; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uT, uP, uShow; varying float vU; void main(){ if (vU > uShow) discard;
      float pulse = exp(-pow((fract(vU * 2.0 - uT * 1.4) - 0.5) * 10.0, 2.0)) * uP;
      vec3 c = mix(vec3(0.02, 0.018, 0.015), vec3(0.4, 0.65, 1.0) * 5.0, pulse);
      gl_FragColor = vec4(c, 1.0); }`,
  });
  const wires = new THREE.LineSegments(wireGeo, wireMat);
  works.add(wires);
  // the solar tower: a field of mirrors that turn to bounce the sun onto one receiver
  const SUN_AT = new THREE.Vector3(2.5, 0.88, -1.1);
  const TOWER_AT = new THREE.Vector3(1.05, 0, 0.98);
  const TOWER_H = 0.3;
  const RECV = TOWER_AT.clone().add(new THREE.Vector3(0, TOWER_H, 0));
  const tower = new THREE.Group();
  tower.position.copy(TOWER_AT);
  works.add(tower);
  const tShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, TOWER_H, 16).translate(0, TOWER_H / 2, 0), cmat);
  tShaft.castShadow = true;
  tower.add(tShaft);
  const recvMat = new THREE.MeshStandardMaterial({ color: 0x2a1d10, emissive: new THREE.Color(1.0, 0.75, 0.45), emissiveIntensity: 0, roughness: 0.4 });
  const recv = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.04, 20).translate(0, TOWER_H, 0), recvMat);
  tower.add(recv);
  const mirrors: { pos: THREE.Vector3; d: number }[] = [];
  for (let ring = 0; ring < 3; ring++) {
    const rr = 0.11 + ring * 0.065;
    const n = 10 + ring * 5;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.08 + 0.84 * (i + 0.5 * (ring % 2)) / n);
      const pos = TOWER_AT.clone().add(new THREE.Vector3(Math.cos(a) * rr * 1.25, 0.028, Math.sin(a) * rr));
      mirrors.push({ pos, d: (i / n) * 0.6 + ring * 0.15 });
    }
  }
  const NM = mirrors.length;
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xb8c8e8, roughness: 0.06, metalness: 1.0, emissive: new THREE.Color(1.0, 0.85, 0.6), emissiveIntensity: 0, envMapIntensity: 2.0 });
  const mirrorMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.003, 0.03), mirrorMat, NM);
  mirrorMesh.castShadow = true;
  works.add(mirrorMesh);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.028, 5).translate(0, 0.014, 0), brassMat(0.4, 0x9a7a44), NM);
  mirrors.forEach((m, i) => posts.setMatrixAt(i, m4.makeTranslation(m.pos.x, 0, m.pos.z)));
  works.add(posts);
  // light beams: sun → mirror → receiver (additive lines, drawn on as the mirrors turn)
  const beamPos: number[] = [];
  const beamA: number[] = [];
  mirrors.forEach((m) => {
    beamPos.push(SUN_AT.x, SUN_AT.y, SUN_AT.z, m.pos.x, m.pos.y, m.pos.z, m.pos.x, m.pos.y, m.pos.z, RECV.x, RECV.y, RECV.z);
    beamA.push(0, 0.35, 1, 1);
  });
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(beamPos, 3));
  beamGeo.setAttribute('k', new THREE.Float32BufferAttribute(beamA, 1));
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uIn: { value: 0 }, uOut: { value: 0 } },
    vertexShader: /* glsl */ `attribute float k; varying float vK; void main(){ vK = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uIn, uOut; varying float vK; void main(){ float a = vK < 0.5 ? uIn * 0.35 : uOut; gl_FragColor = vec4(vec3(1.0, 0.8, 0.5) * a * 1.6, 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beams = new THREE.LineSegments(beamGeo, beamMat);
  works.add(beams);
  // the sun: a brass ornament hung over the board
  const sunG = new THREE.Group();
  sunG.position.copy(SUN_AT);
  works.add(sunG);
  const sunMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.82, 0.55).multiplyScalar(4) });
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 20), sunMat);
  sunG.add(sunBall);
  const rayGeo = new THREE.ConeGeometry(0.018, 0.09, 4).translate(0, 0.16, 0);
  for (let i = 0; i < 16; i++) {
    const ray = new THREE.Mesh(rayGeo, brassMat(0.25));
    ray.rotation.z = (i / 16) * Math.PI * 2;
    ray.scale.y = i % 2 ? 0.7 : 1.1;
    sunG.add(ray);
  }
  const sunRod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 3, 6).translate(0, 1.5 + 0.1, 0), brassMat(0.4));
  sunG.add(sunRod);

  const at = {
    beaver: new THREE.Vector3(BEAVER_TO.x + 0.02, 0.08, BEAVER_TO.z),
    dam: new THREE.Vector3(0, 0.05, 0.05),
    helixTop: new THREE.Vector3(HELIX_AT.x, HX_FOOT + HX_H, HELIX_AT.z),
    tape: new THREE.Vector3(0.02, 0.5, 0.26),
    human: new THREE.Vector3(0.62, 0.25, 0.36),
    card: cardG.position.clone(),
    bigDam: new THREE.Vector3(DAM_X - 0.1, DAM_H * 0.8, 0),
    plant: new THREE.Vector3(DAM_X + 0.38, 0.12, 0),
    solar: RECV.clone(),
    sun: sunG.position.clone(),
  };

  const tmp = new THREE.Vector3();
  const pose = (p: RiverPose) => {
    near.visible = p.near;
    const cloudAt = p.portrait ? TAPE_CLEAR.atP : TAPE_CLEAR.at;
    cardG.position.set(cloudAt[0], cloudAt[1], cloudAt[2]);
    works.visible = p.works;
    // beaver: idle breathing, a nod as it lays the stick
    beaver.update({ time: p.t, glow: 0 });
    beaver.group.rotation.set(0, 0.25, -0.18 * p.nod);
    // it sits on the bank (its feet on the paper); the shuffle up to the dam has a little hop in it
    beaver.group.position.set(lerpN(BEAVER_FROM.x, BEAVER_TO.x, p.step), 0.006 * Math.sin(Math.PI * p.step), lerpN(BEAVER_FROM.z, BEAVER_TO.z, p.step));
    beaver.group.scale.set(BEAVER_S, BEAVER_S * (1 + 0.008 * Math.sin(p.t * 3.1)), BEAVER_S);
    // the stick leaves its arms in an arc and lands on the crest, then stays
    const u = p.stick;
    near.updateMatrixWorld(true);
    if (bStick) {
      const bs = bStick as THREE.Mesh;
      bs.visible = u <= 0;
      mS.copy(near.matrixWorld).invert().multiply(bs.matrixWorld);
      mS.decompose(p0, q0, s0);
    } else {
      p0.set(-0.12, 0.1, 0.26);
      s0.set(0.1, 1, 1);
    }
    flyStick.visible = u > 0;
    // laid, not thrown: a short low arc, easing out as it settles onto the crest, turning to lie across it
    const ue = u * u * (3 - 2 * u);
    tmp.copy(p0).lerp(STICK_TO, ue);
    tmp.y += STICK_ARC * 4 * ue * (1 - ue);
    flyStick.position.copy(tmp);
    flyStick.quaternion.copy(q0).slerp(qEnd, Math.min(1, ue * 1.3));
    flyStick.scale.copy(s0);
    // the helix rises out of the beaver; rungs light from the bottom up
    helix.scale.set(1, Math.max(0.001, p.helix), 1);
    helix.rotation.y = p.t * 0.9;
    helix.visible = p.helix > 0.001;
    foot.visible = helix.visible;
    const rsh = (rungMat as any).userData.sh;
    if (rsh) rsh.uniforms.uLitTo.value = p.genes * 1.08;
    tapeG.visible = p.tape > 0.001;
    const tsh = (tapeMat as any).userData.sh;
    if (tsh) tsh.uniforms.uShow.value = p.tape;
    tapeG.rotation.x = -0.32 + 0.03 * Math.sin(p.t * 1.6);
    // the stamp: drops onto the tape and squashes
    stamp.visible = p.stamp > 0.001;
    const sd = 1 - p.stamp;
    stamp.position.z = 0.009 + sd * 0.12;
    stamp.scale.setScalar(1 + sd * 0.5);
    (stamp.material as THREE.MeshStandardMaterial).opacity = Math.min(1, p.stamp * 1.4);
    // the human: idle; the thought cloud pops in and sketches; the sight line draws
    human.update({ time: p.t, evolve: 1, brain: p.sketch * HUMAN_THINK });
    const head = human.anchor('head');
    root.updateMatrixWorld(true);
    const headL = root.worldToLocal(head.clone());
    const pop = p.card;
    cardG.scale.setScalar(Math.max(0.001, pop * (p.portrait ? TAPE_CLEAR.scaleP : 1)));
    cardG.visible = pop > 0.001;
    sketchMat.uniforms.uP.value = p.sketch;
    learned.visible = p.learned > 0.001;
    learned.scale.setScalar(1 + (1 - p.learned) * 0.6);
    (learned.material as THREE.MeshStandardMaterial).opacity = Math.min(1, p.learned * 1.4);
    bubbles.forEach((b, i) => {
      const k = (i + 1) / 4;
      b.position.copy(headL).lerp(cardG.position.clone().add(new THREE.Vector3(0.06, -CH * 0.42, 0)), k);
      b.position.y += 0.02;
      b.scale.setScalar(Math.max(0.001, Math.min(1, pop * 3 - i * 0.6)));
      b.visible = pop > 0.01;
    });
    const eye = headL.clone().add(new THREE.Vector3(-0.01, 0.0, 0));
    const tgt = STICK_TO.clone().add(new THREE.Vector3(0, 0.02, 0));
    const end = eye.clone().lerp(tgt, p.sees);
    sightGeo.setFromPoints([eye, end]);
    sight.computeLineDistances();
    sight.visible = p.sees > 0.001;
    // the works
    damG.scale.set(1, Math.max(0.001, p.dam), 1);
    damG.visible = p.dam > 0.001;
    reservoir.scale.set(1, Math.max(0.001, p.water * DAM_H * 0.93), 1);
    reservoir.visible = p.water > 0.001;
    resMat.emissiveIntensity = 0.3 * p.power;
    plantG.scale.set(1, Math.max(0.001, p.plant), 1);
    plantG.visible = p.plant > 0.001;
    winMat.emissiveIntensity = 3 * p.power;
    pylons.forEach((m, i) => {
      const k = Math.max(0, Math.min(1, p.plant * 1.6 - i * 0.2));
      m.scale.set(1, Math.max(0.001, k), 1);
      m.visible = k > 0.001;
    });
    wireMat.uniforms.uShow.value = p.plant >= 1 ? 1 : Math.max(0, p.plant * 1.6 - 0.6);
    wireMat.uniforms.uP.value = p.power;
    wireMat.uniforms.uT.value = p.t;
    // mirrors turn (a wave) until each bisects sun and receiver; then the beams light and the receiver blazes
    const toS = new THREE.Vector3(), toR = new THREE.Vector3(), nrm = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    mirrors.forEach((m, i) => {
      const k = Math.max(0, Math.min(1, p.panels * 1.6 - m.d));
      const ease = 1 - Math.pow(1 - k, 3);
      toS.copy(SUN_AT).sub(m.pos).normalize();
      toR.copy(RECV).sub(m.pos).normalize();
      nrm.copy(toS).add(toR).normalize();
      nrm.lerp(up, 1 - ease).normalize();
      q.setFromUnitVectors(up, nrm);
      m4.compose(m.pos, q, new THREE.Vector3(1, 1, 1));
      mirrorMesh.setMatrixAt(i, m4);
    });
    mirrorMesh.instanceMatrix.needsUpdate = true;
    mirrorMat.emissiveIntensity = 0.6 * p.sun;
    beamMat.uniforms.uIn.value = p.sun;
    beamMat.uniforms.uOut.value = p.sun * (0.7 + 0.3 * Math.sin(p.t * 9));
    beams.visible = p.sun > 0.001;
    recvMat.emissiveIntensity = 6 * p.sun;
    sunMat.color.setRGB(1.0, 0.82, 0.55).multiplyScalar(3 + 7 * p.sun);
    sunG.rotation.z = p.t * 0.2;
  };
  return { root, beaver, human, pose, at };
}
