import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOARD, GH, lookFlag, lookNum, type Studio } from '../../../heroes/gh-chess.ts';
import { text3d, setText, type Text3D } from '../../../kit/text3d.ts';
import { CHORUS } from '../copy.ts';

/**
 * THE CHORUS STAGE (builder B): everything around the board in the three
 * choruses. The black lacquer table, the Saul Bass backdrop (a red paper
 * wall, black bars that slide on the beat), the vault walls that rise out of
 * the board's edges ("Locked inside a test"), the Professor's placard
 * ("Say it doesn't care") and the two plates of "Call it what you want, it's
 * the same" (the name riffles, the result never changes). Words: copy.ts CHORUS.
 */

export const TABLE_Y = -BOARD.tileH - 0.08 - BOARD.plinthH + 0.01 - 0.03;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const easeOutBack = (x: number, s = 1.7) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);

function paperMat(color: THREE.Color, o: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, envMapIntensity: 0.02, ...o });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWp;
        float sph(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float spn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
          return mix(mix(sph(i), sph(i+vec2(1,0)), f.x), mix(sph(i+vec2(0,1)), sph(i+vec2(1,1)), f.x), f.y); }`,
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat pf = spn(vWp.xy * vec2(9.0, 40.0)) * 0.5 + spn(vWp.xy * 3.0 + vWp.z) * 0.5; diffuseColor.rgb *= 0.9 + 0.2 * pf;');
  };
  m.customProgramCacheKey = () => 'gh-ch-paper-v1';
  return m;
}

// ---------------------------------------------------------------- table + backdrop
/**
 * LOOK (sweep 10 round 3): the room behind the board is lit, not empty (`&ghroom=0` on the URL shows the black table
 * and the flat red wall again).
 */
export const ROOM = {
  /**
   * the table top: dark walnut boards under a thin lacquer, so the key's pool and the board's shadow lie on something.
   * color; plank: a board's width (m); grain: the rings' depth; seam: how dark the joints are; tone: board to board
   */
  table: { color: 0x2a1a11, plank: 1.7, grain: 0.5, seam: 0.65, tone: 0.3 },
  /**
   * the key's spill on the table: the lamp's soft light outside its beam, so the boards show round the set and fall
   * away into the dark. level (0 = only the beam lights the table); wide: the spill's half angle (radians); flag: the
   * spill is cut to a pool behind the set (centre x, z; radius, m), so the table toward the lens, where the read-along
   * lies in the card and slam shots, stays as dark as it was
   */
  spill: { level: 0.22, wide: 1.25, flag: { at: [-3, -6] as [number, number], radius: 12 } },
  /**
   * the far wall as a hung curtain: folds (per metre) and their depth, and the pool of light on it: its centre (x, y,
   * m), its radius, the level at its centre and far from it (1 = the flat wall's level)
   */
  wall: { folds: 0.42, depth: 0.55, pool: { at: [-5, 6.5] as [number, number], radius: 15, peak: 1.5, floor: 0.2 } },
};
const ROOM_ON = lookFlag('ghroom');
const NOISE2 = /* glsl */ `
  float sph(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float spn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(sph(i), sph(i+vec2(1,0)), f.x), mix(sph(i+vec2(0,1)), sph(i+vec2(1,1)), f.x), f.y); }`;
const WP_VERT = (sh: { vertexShader: string }) =>
  sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
/** the table top: walnut boards that run across the frame, each with its own place in the grain */
function tableMat(u: Record<string, THREE.IUniform>) {
  const T = ROOM.table;
  // the lacquer is the black table's own (so the rim lamp's pool toward the lens is unchanged); only the wood under it is new
  const m = new THREE.MeshPhysicalMaterial({ color: T.color, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = WP_VERT(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform vec3 uKP, uKN, uKC; float tMask;${NOISE2}`).replace(
      '#include <color_fragment>',
      /* glsl */ `#include <color_fragment>
      float tb = vWp.z / ${T.plank.toFixed(3)} + 0.37;
      float th = sph(vec2(floor(tb), 3.7));
      vec2 tp = vec2(vWp.z, vWp.x + th * 40.0);
      float tw = (spn(tp * vec2(1.0, 0.11) + th * 9.0) - 0.5) * 2.0 + (spn(tp * vec2(3.1, 0.5)) - 0.5) * 0.6;
      float tr = (tp.x + tw * 0.32) * 6.5;
      float tfr = fract(tr);
      float tRing = smoothstep(0.0, 0.8, tfr) * (1.0 - smoothstep(0.88, 1.0, tfr));
      tRing = mix(tRing, 0.42, smoothstep(0.3, 0.8, fwidth(tr)));
      float tFib = mix(spn(tp * vec2(60.0, 2.2)), 0.5, smoothstep(0.5, 1.4, fwidth(tp.x * 60.0)));
      float tsd = min(fract(tb), 1.0 - fract(tb)) * ${T.plank.toFixed(3)};
      float tSeam = (1.0 - smoothstep(0.004, 0.016 + fwidth(vWp.z), tsd)) * (1.0 - smoothstep(0.25, 0.9, fwidth(tb)));
      tMask = 1.0 - smoothstep(0.45, 1.0, length(vWp.xz - vec2(${ROOM.spill.flag.at[0].toFixed(2)}, ${ROOM.spill.flag.at[1].toFixed(2)})) / ${ROOM.spill.flag.radius.toFixed(2)});
      diffuseColor.rgb *= max(0.0, 1.0 - ${T.grain.toFixed(3)} * (tRing - 0.42) - 0.25 * (tFib - 0.5)) * (1.0 - ${(T.tone / 2).toFixed(3)} + ${T.tone.toFixed(3)} * th) * (1.0 - ${T.seam.toFixed(3)} * tSeam);
      // outside the pool the table is the black lacquer it was
      diffuseColor.rgb = mix(vec3(0.00182, 0.00182, 0.00212), diffuseColor.rgb, tMask);`,
    ).replace(
      '#include <emissivemap_fragment>',
      /* glsl */ `#include <emissivemap_fragment>
      {
        vec3 tL = uKP - vWp;
        float tr2 = dot(tL, tL);
        tL *= inversesqrt(tr2);
        float tCone = smoothstep(${Math.cos(ROOM.spill.wide).toFixed(4)}, 0.88, dot(-tL, uKN));
        tCone *= tMask;
        totalEmissiveRadiance += diffuseColor.rgb * uKC * (max(tL.y, 0.0) * tCone * dot(uKP, uKP) / tr2 * ${(ROOM.spill.level * lookNum('ghspill', 1)).toFixed(4)});
      }`,
    );
  };
  m.customProgramCacheKey = () => 'gh-ch-table-v1';
  return m;
}
/** the far wall: the red paper hung as a curtain, lit in one pool that falls off */
function curtainMat(color: THREE.Color, o: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const Wl = ROOM.wall;
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, envMapIntensity: 0.02, ...o });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = WP_VERT(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp;${NOISE2}\nfloat ghPool;`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float pf = spn(vWp.xy * vec2(9.0, 40.0)) * 0.5 + spn(vWp.xy * 3.0 + vWp.z) * 0.5; diffuseColor.rgb *= 0.9 + 0.2 * pf;
        // folds: uneven pleats that hang straight, a little wider toward the hem
        float cx = vWp.x * ${Wl.folds.toFixed(3)} + (spn(vec2(vWp.x * 0.23, 1.7)) - 0.5) * 2.2 + (spn(vec2(vWp.x * 0.9, vWp.y * 0.05 + 4.0)) - 0.5) * 0.35;
        float cf = 0.5 + 0.5 * sin(cx * 6.2832);
        cf = cf * cf * (3.0 - 2.0 * cf);
        float cFold = 1.0 - ${Wl.depth.toFixed(3)} * (1.0 - cf);
        float cd = length((vWp.xy - vec2(${Wl.pool.at[0].toFixed(2)}, ${Wl.pool.at[1].toFixed(2)})) / ${Wl.pool.radius.toFixed(2)});
        ghPool = (${Wl.pool.floor.toFixed(3)} + ${(Wl.pool.peak - Wl.pool.floor).toFixed(3)} * exp(-cd * cd * 1.6)) * cFold;
        diffuseColor.rgb *= ghPool;`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= ghPool;');
  };
  m.customProgramCacheKey = () => 'gh-ch-curtain-v1';
  return m;
}
export class Stage {
  readonly group = new THREE.Group();
  private tableU: Record<string, THREE.IUniform> = { uKP: { value: new THREE.Vector3(-6, 8, 6) }, uKN: { value: new THREE.Vector3(0.5, -0.7, -0.5).normalize() }, uKC: { value: new THREE.Color(0, 0, 0) } };
  /** the table's spill follows a light rig's key (ChessLights.studio) */
  setStudio(S: Studio) {
    this.tableU.uKP.value = S.keyP;
    this.tableU.uKN.value = S.keyN;
    this.tableU.uKC.value = S.keyC;
  }
  readonly table: THREE.Mesh;
  readonly wall: THREE.Mesh;
  private wallMat: THREE.MeshStandardMaterial;
  readonly bars: THREE.Mesh[] = [];
  private barMat: THREE.MeshStandardMaterial;
  constructor() {
    this.table = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2),
      ROOM_ON ? tableMat(this.tableU) : new THREE.MeshPhysicalMaterial({ color: 0x060607, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.0 }),
    );
    this.table.position.y = TABLE_Y;
    this.table.receiveShadow = true;
    this.wallMat = (ROOM_ON ? curtainMat : paperMat)(GH.red.clone(), { emissive: GH.red.clone(), emissiveIntensity: 0.0 });
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), this.wallMat);
    this.wall.position.set(0, 12, -24);
    this.wall.receiveShadow = true;
    this.barMat = paperMat(new THREE.Color(0x0a0a0b), { roughness: 0.8 });
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1, 40, 0.05), this.barMat);
      b.receiveShadow = true;
      this.bars.push(b);
    }
    this.group.add(this.table, this.wall, ...this.bars);
  }
  /**
   * wallGlow: the red wall's own light (0 = only what the spots give it);
   * bars: 0..1 how far the black bars have slid in; barShift: a slide on the beat
   */
  set(p: { wallGlow?: number; wall?: THREE.Color; bars?: number; barShift?: number; t: number }) {
    this.wallMat.color.copy(p.wall ?? GH.red);
    this.wallMat.emissive.copy(p.wall ?? GH.red);
    this.wallMat.emissiveIntensity = p.wallGlow ?? 0.05;
    const n = this.bars.length;
    this.bars.forEach((b, i) => {
      const w = 1.2 + 3.2 * hash(i * 3.7);
      const x0 = -36 + (72 * (i + 0.5)) / n + (hash(i * 9.1) - 0.5) * 6;
      const k = clamp01((p.bars ?? 0) * 1.4 - i * 0.06);
      const from = x0 + (i % 2 === 0 ? -60 : 60);
      b.position.set(from + (x0 - from) * k + (p.barShift ?? 0) * (i % 2 === 0 ? 1 : -1) * (1 + hash(i)), 12, -20 + (i % 3) * 0.8);
      b.scale.x = w;
      b.visible = k > 0.001;
    });
  }
}

// ---------------------------------------------------------------- the vault
/**
 * LOOK (sweep 10 round 3): the vault as brushed steel plate with seams and bolts, its door a lathe-turned face with a
 * painted wheel that has seen use (`&ghvault=0` on the URL shows the plain grey panels and the plain red ring again).
 */
export const STEEL = {
  /** the plate: its colour; how deep the brushing shows in tone and in gloss; the tone step from plate to plate */
  color: 0x2b2e35,
  brush: 0.4,
  gloss: 0.5,
  tone: 0.26,
  /** the seam round each plate: its width (m) and how dark; the catch-light on a plate's upper edge; the bolts' lift */
  seam: 0.05,
  seamDark: 0.75,
  bevel: 0.9,
  bolt: 1.7,
  /** the key's long streak across the brushing (0 = none) and how tight it is (higher = narrower) */
  streak: 0.01,
  streakTight: 55,
  /** the board's red bounced into the low plates (0 = none), up to this height (m) */
  bounce: 0.5,
  bounceH: 1.4,
  /** the wheel's and ring's paint: how much is chipped and rubbed to the steel (0 = new paint), and the grime in it */
  wear: 0.55,
  grime: 0.35,
  /** the door's face: the depth of its lathe rings */
  lathe: 0.3,
};
const VAULT_ON = lookFlag('ghvault');
const OBJ_VERT = (sh: { vertexShader: string }, extra = '', extraMain = '') =>
  sh.vertexShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vPp; varying vec3 vWp; ${extra}`)
    .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\nvPp = position; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; ${extraMain}`);
/** a wall plate: brushed along its length, a dark seam round it, a catch-light on its upper edge, bright bolt heads */
function plateMat(pw: number, ph: number, u: Record<string, THREE.IUniform>) {
  const m = new THREE.MeshPhysicalMaterial({ color: STEEL.color, roughness: 0.42, metalness: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 0.25 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = OBJ_VERT(sh, 'attribute float aPl; varying float vPl; varying vec3 vT;', 'vPl = aPl; vT = (modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPp; varying vec3 vWp; varying float vPl; varying vec3 vT; uniform vec3 uKP, uKC; float ghBrush; float ghFace;${NOISE2}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float sy = vPp.y * 150.0;
        ghBrush = mix(spn(vec2(vPp.x * 1.1 + vPl * 7.3, sy)) * 0.6 + spn(vec2(vPp.x * 4.0 + vPl * 3.1, sy * 2.7)) * 0.4, 0.5, smoothstep(0.35, 1.1, fwidth(sy)));
        float sBroad = spn(vPp.xy * vec2(1.6, 2.4) + vPl * 11.0);
        float sTone = sph(vec2(vPl, 1.3));
        float sFace = step(abs(vPp.z), ${(WALL_T / 2 + 0.001).toFixed(4)});
        ghFace = sFace;
        float sEdge = min(${(pw / 2).toFixed(4)} - abs(vPp.x), ${(ph / 2).toFixed(4)} - abs(vPp.y));
        float sSeam = (1.0 - smoothstep(0.0, ${STEEL.seam.toFixed(4)}, sEdge)) * sFace;
        float sBev = (1.0 - smoothstep(0.004, 0.02, ${(ph / 2).toFixed(4)} - vPp.y)) * sFace;
        diffuseColor.rgb *= (1.0 - ${STEEL.brush.toFixed(3)} * (ghBrush - 0.5) - 0.3 * (sBroad - 0.5)) * (1.0 - ${(STEEL.tone / 2).toFixed(3)} + ${STEEL.tone.toFixed(3)} * sTone)
          * (1.0 - ${STEEL.seamDark.toFixed(3)} * sSeam * sSeam) * (1.0 + ${STEEL.bevel.toFixed(3)} * sBev) * mix(${STEEL.bolt.toFixed(3)}, 1.0, sFace);
        // the board's red comes back up off the lacquer into the low plates
        float sB = ${STEEL.bounce.toFixed(3)} * (1.0 - smoothstep(0.0, ${STEEL.bounceH.toFixed(3)}, vWp.y - ${TABLE_Y.toFixed(4)}));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(2.3, 0.7, 0.62), sB);`,
      )
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (1.0 + ${STEEL.gloss.toFixed(3)} * (ghBrush - 0.5) * 2.0), 0.05, 1.0);`)
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `{
          // the key's highlight drawn out across the brushing: one long soft streak down each lit wall
          vec3 sL = normalize(uKP - vWp);
          vec3 sV = normalize(cameraPosition - vWp);
          vec3 sN = normalize(inverseTransformDirection(normal, viewMatrix));
          float sTH = dot(normalize(vT), normalize(sL + sV));
          float sK = pow(max(0.0, 1.0 - sTH * sTH), ${STEEL.streakTight.toFixed(1)}) * max(dot(sN, sL), 0.0) * sqrt(max(dot(sN, sV), 0.0));
          outgoingLight += uKC * (sK * ${(STEEL.streak * lookNum('ghstreak', 1)).toFixed(5)} * (0.5 + ghBrush) * ghFace * smoothstep(0.0, 0.9, vWp.y - ${TABLE_Y.toFixed(4)}));
        }
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'gh-ch-plate-v1';
  return m;
}
/** the wheel's and ring's red paint, chipped to the steel where hands and years have been at it */
function paintMat() {
  const m = new THREE.MeshPhysicalMaterial({ color: GH.red.clone(), roughness: 0.3, clearcoat: 1, envMapIntensity: 0.1 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = OBJ_VERT(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPp; varying vec3 vWp; float ghChip;${NOISE2}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float pc = spn(vPp.xy * 23.0 + vPp.z * 31.0) * 0.55 + spn(vPp.xy * 61.0 + vPp.z * 17.0) * 0.45;
        ghChip = smoothstep(${(1 - STEEL.wear * 0.5).toFixed(3)}, ${(1 - STEEL.wear * 0.5 + 0.05).toFixed(3)}, pc);
        float pg = spn(vPp.xy * 5.0 + 2.0);
        diffuseColor.rgb *= 1.0 - ${STEEL.grime.toFixed(3)} * pg * pg;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.21, 0.23), ghChip);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.55, ghChip);')
      .replace('#include <lights_fragment_begin>', 'material.clearcoat *= 1.0 - ghChip;\n#include <lights_fragment_begin>');
  };
  m.customProgramCacheKey = () => 'gh-ch-paint-v1';
  return m;
}
/** the door's face: turned on a lathe, so fine rings run round its centre */
function latheMat() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x33363c, roughness: 0.34, metalness: 0.8, clearcoat: 0.3, envMapIntensity: 0.35 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = OBJ_VERT(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPp; varying vec3 vWp; float ghRing;${NOISE2}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float lr = length(vPp.xy) * 120.0;
        ghRing = mix(spn(vec2(lr, 0.5)) * 0.65 + spn(vec2(lr * 3.1, 4.5)) * 0.35, 0.5, smoothstep(0.35, 1.1, fwidth(lr)));
        diffuseColor.rgb *= 1.0 - ${STEEL.lathe.toFixed(3)} * (ghRing - 0.5) * 2.0;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (0.75 + 0.5 * ghRing), 0.05, 1.0);');
  };
  m.customProgramCacheKey = () => 'gh-ch-lathe-v1';
  return m;
}
const WALL_H = 2.9;
const WALL_T = 0.22;
/** the breach's burst (ch2, ch3; sweep 7 pass 3): a panel flies out at BURST_OUT[0] + BURST_OUT[1] x (1 - its distance
 *  from the burst's centre / radius) units/s, so even the edge ones lead the agents pouring after them (r3: 2-9, the
 *  agents overtook the edge panels as they fell and ran through them); it spreads away from the centre in the wall's
 *  plane at BURST_SPREAD units/s, and its tumble eases in over BURST_SPIN_IN s, so neighbours part before they turn
 *  (r3 tumbled from the first frame and the panels cut through each other, 15 px at 82.8) */
const BURST_OUT = [5, 7] as const;
const BURST_SPREAD = 2.4;
const BURST_SPIN_IN = 0.18;
const panelCache = new Map<string, THREE.BufferGeometry>();
/** a steel wall panel with a rivet in each corner (shared geometry) */
function panelGeo(w: number, h: number) {
  const key = `${w.toFixed(3)}x${h.toFixed(3)}`;
  const hit = panelCache.get(key);
  if (hit) return hit;
  const parts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(w, h, WALL_T).toNonIndexed()];
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    for (const sz of [1, -1]) {
      const r = new THREE.SphereGeometry(0.045, 10, 6).toNonIndexed();
      r.scale(1, 1, 0.55);
      r.translate(sx * (w / 2 - 0.14), sy * (h / 2 - 0.14), sz * (WALL_T / 2));
      parts.push(r);
    }
  }
  for (const p of parts) p.deleteAttribute('uv');
  const g = mergeGeometries(parts, false)!;
  panelCache.set(key, g);
  return g;
}
interface Panel {
  mesh: THREE.Mesh;
  home: THREE.Vector3;
  out: THREE.Vector3;
  wall: number;
  u: number;
  v: number;
}
export class Vault {
  readonly group = new THREE.Group();
  private keyU: Record<string, THREE.IUniform> = { uKP: { value: new THREE.Vector3(-5, 10, 5) }, uKC: { value: new THREE.Color(0, 0, 0) } };
  /** the plates' streak follows a light rig's key (ChessLights.studio) */
  setStudio(S: Studio) {
    this.keyU.uKP.value = S.keyP;
    this.keyU.uKC.value = S.keyC;
  }
  readonly panels: Panel[] = [];
  private mat: THREE.MeshPhysicalMaterial;
  private rimMat: THREE.MeshPhysicalMaterial;
  readonly crack: THREE.Mesh;
  private crackMat: THREE.MeshBasicMaterial;
  private crackGeo: THREE.BufferGeometry;
  readonly inner = BOARD.half + BOARD.frame + 0.12 + 0.06;
  /** the vault door on the far wall: a steel disc, a red ring, the wheel that spins to lock */
  readonly door = new THREE.Group();
  private wheel = new THREE.Group();
  constructor() {
    const half = this.inner + WALL_T / 2;
    const cols = 6;
    const rows = 3;
    const plateW = (2 * (half + WALL_T / 2)) / cols - 0.03;
    const plateH = WALL_H / rows - 0.03;
    this.mat = VAULT_ON ? plateMat(plateW, plateH, this.keyU) : new THREE.MeshPhysicalMaterial({ color: 0x1c1d21, roughness: 0.38, metalness: 0.55, clearcoat: 0.6, envMapIntensity: 0.25 });
    this.rimMat = VAULT_ON ? paintMat() : new THREE.MeshPhysicalMaterial({ color: GH.red.clone(), roughness: 0.3, clearcoat: 1, envMapIntensity: 0.1 });
    for (let w = 0; w < 4; w++) {
      const yaw = (w * Math.PI) / 2; // 0 far (-z), 1 right (+x), 2 near (+z), 3 left (-x)
      const len = 2 * (half + WALL_T / 2);
      for (let c = 0; c < cols; c++)
        for (let r = 0; r < rows; r++) {
          const pw = len / cols - 0.03;
          const ph = WALL_H / rows - 0.03;
          let g = panelGeo(pw, ph);
          if (VAULT_ON) {
            // its own copy, so each plate can carry its number (its tone and its place in the brushing stay with it as it flies)
            g = g.clone();
            g.setAttribute('aPl', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(w * 100 + c * 10 + r), 1));
          }
          const m = new THREE.Mesh(g, this.mat);
          m.castShadow = true;
          m.receiveShadow = true;
          const lx = -len / 2 + (len / cols) * (c + 0.5);
          const ly = (WALL_H / rows) * (r + 0.5);
          const local = new THREE.Vector3(lx, ly, -half);
          const home = local.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
          const out = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
          m.rotation.y = -yaw;
          this.panels.push({ mesh: m, home, out, wall: w, u: (c + 0.5) / cols, v: (r + 0.5) / rows });
          this.group.add(m);
        }
      // the red lip along the top of each wall
    }
    {
      const steel = VAULT_ON ? latheMat() : new THREE.MeshPhysicalMaterial({ color: 0x2a2c31, roughness: 0.3, metalness: 0.8, clearcoat: 0.5, envMapIntensity: 0.35 });
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.1, 64).rotateX(Math.PI / 2), steel);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.055, 12, 64), this.rimMat);
      ring.position.z = 0.05;
      const bolts: THREE.Mesh[] = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12).rotateX(Math.PI / 2), steel);
        b.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.07);
        bolts.push(b);
      }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 24).rotateX(Math.PI / 2), this.rimMat);
      hub.position.z = 0.12;
      const rimW = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.04, 10, 48), this.rimMat);
      rimW.position.z = 0.16;
      this.wheel.add(hub, rimW);
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.88, 10), this.rimMat);
        sp.rotation.z = (i / 3) * Math.PI;
        sp.position.z = 0.16;
        this.wheel.add(sp);
      }
      this.door.add(disc, ring, this.wheel, ...bolts);
      if (VAULT_ON) {
        // the gap the door sits in, and the two hinge barrels it swings on
        const gap = new THREE.Mesh(new THREE.TorusGeometry(1.085, 0.022, 8, 64), new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.9, envMapIntensity: 0 }));
        gap.position.z = 0.0;
        this.door.add(gap);
        for (const sy of [-0.5, 0.5]) {
          const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 20), steel);
          hb.position.set(-1.14, sy, 0.07);
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.035), steel);
          leaf.position.set(-0.98, sy, 0.065);
          this.door.add(hb, leaf);
        }
      }
      this.door.traverse((o) => ((o as THREE.Mesh).castShadow = true));
      this.group.add(this.door);
    }
    // the crack: a jagged ribbon of white-hot light on the far wall's inner face
    this.crackGeo = new THREE.BufferGeometry();
    const pts: number[] = [];
    const N = 22;
    let x = 0.4;
    for (let i = 0; i <= N; i++) {
      const y = (i / N) * WALL_H * 0.92;
      x += (hash(i * 5.3) - 0.5) * 0.32;
      const w = 0.035 * (1 - (i / N) * 0.6);
      pts.push(x - w, y, 0, x + w, y, 0);
    }
    const idx: number[] = [];
    for (let i = 0; i < N; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.crackGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.crackGeo.setIndex(idx);
    this.crackMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.8, 2.4), side: THREE.DoubleSide });
    this.crack = new THREE.Mesh(this.crackGeo, this.crackMat);
    this.group.add(this.crack);
  }
  /**
   * rise 0..1 per wall [far, right, near, left]; breach: a burst on a wall
   * (wall index, u along it 0..1, t0, now); crack 0..1 up the far wall
   */
  set(p: { rise: number[]; t: number; breach?: { wall: number; u: number; v?: number; t0: number; radius?: number }[]; crack?: number; crackU?: number; dim?: number; lock?: number }) {
    const t = p.t;
    const lift = (w: number) => {
      const r = clamp01(p.rise[w] ?? 0);
      return (easeOutBack(r, 1.2) - 1) * (WALL_H + 0.6);
    };
    for (const P of this.panels) {
      const y = lift(P.wall);
      let pos = P.home.clone();
      pos.y += TABLE_Y + y;
      let rx = 0;
      let ry = 0;
      let vis = (p.rise[P.wall] ?? 0) > 0.001;
      for (const b of p.breach ?? []) {
        if (b.wall !== P.wall || t < b.t0) continue;
        const d = Math.hypot((P.u - b.u) * 2.2, P.v - (b.v ?? 0.3));
        const R = b.radius ?? 0.75;
        if (d > R) continue;
        const k = t - b.t0 - d * 0.12;
        if (k <= 0) continue;
        const sp = BURST_OUT[1] * (1 - d / R) + BURST_OUT[0];
        // away from the burst's centre in the wall's plane (u runs along the wall's local x)
        const du = (P.u - b.u) * 2.2;
        // never down: the lowest panels would spread into the agents pouring out along the floor
        const dv = Math.max(0, P.v - (b.v ?? 0.3));
        const dl = Math.hypot(du, dv) || 1;
        const along = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), -(P.wall * Math.PI) / 2);
        pos = pos
          .clone()
          .addScaledVector(P.out, sp * k)
          .addScaledVector(along, (BURST_SPREAD * k * du) / dl)
          .add(new THREE.Vector3(0, 3.2 * k - 6 * k * k + (BURST_SPREAD * k * dv) / dl, 0));
        // the tumble's angle grows as k^2 / (k + BURST_SPIN_IN): still at first, then the full rate
        const spin = (k * k) / (k + BURST_SPIN_IN);
        rx = spin * 7 * (hash(P.u * 91 + P.v * 13) - 0.5) * 2;
        ry = spin * 5 * (hash(P.u * 37 + P.v * 71) - 0.5) * 2;
        if (k > 1.6) vis = false;
      }
      P.mesh.position.copy(pos);
      P.mesh.rotation.set(rx, -(P.wall * Math.PI) / 2 + ry, 0);
      P.mesh.visible = vis;
    }
    const farY = lift(0);
    this.door.position.set(0, TABLE_Y + farY + WALL_H * 0.4, -this.inner + 0.03);
    this.door.visible = (p.rise[0] ?? 0) > 0.001 && !(p.breach ?? []).some((b) => b.wall === 0 && t > b.t0);
    this.wheel.rotation.z = -(p.lock ?? 0) * Math.PI * 1.5;
    const c = clamp01(p.crack ?? 0);
    this.crack.visible = c > 0.01 && (p.rise[0] ?? 0) > 0.9;
    this.crack.position.set(-this.inner * 0.98 + (p.crackU ?? 0.55) * 2 * this.inner - 0.4, TABLE_Y + farY + 0.02, -this.inner + 0.01);
    this.crack.scale.set(1, c, 1);
  }
}

// ---------------------------------------------------------------- the Professor's placard
function placardArt(): HTMLCanvasElement {
  const W = 1400;
  const H = 900;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#F2E9D2';
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 6000; i++) {
    c.fillStyle = hash(i * 1.3) > 0.5 ? 'rgba(110,86,50,0.05)' : 'rgba(255,255,255,0.05)';
    c.fillRect(hash(i * 2.1) * W, hash(i * 3.7) * H, 2 + hash(i) * 4, 1 + hash(i * 5) * 2);
  }
  // a prim double rule border
  c.strokeStyle = '#1A1612';
  c.lineWidth = 10;
  c.strokeRect(36, 36, W - 72, H - 72);
  c.lineWidth = 3;
  c.strokeRect(62, 62, W - 124, H - 124);
  c.fillStyle = '#16120E';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const [a, b] = CHORUS.placard;
  c.font = 'italic 500 210px "Fraunces"';
  c.fillText(a, W / 2, 330);
  let size = 200;
  do {
    c.font = `italic 500 ${size}px "Fraunces"`;
    size -= 6;
  } while (c.measureText(b).width > W - 200 && size > 60);
  c.fillText(b, W / 2, 620);
  return cv;
}
function fixArt(): HTMLCanvasElement {
  const W = 900;
  const H = 300;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#C81F18';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#F2E9D2';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  let size = 230;
  do {
    c.font = `900 ${size}px "Big Shoulders Display"`;
    size -= 6;
  } while (c.measureText(CHORUS.placardFix).width > W - 90 && size > 60);
  c.fillText(CHORUS.placardFix, W / 2, H / 2 + 10);
  return cv;
}
const canvasTex = (cv: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/**
 * The Professor's placard IT DOESN'T CARE (sweep 7): a sign on a short wooden post in a weighted black iron foot. Her
 * gloved hand slides it in along the table from the frame's right edge, gripping the post low, so it arrives on
 * "doesn't", rocks forward on its foot as it stops and settles; the hand lets go and draws back out of frame. (It rose
 * 3.2 units up through the table plane, its stick running on down into the table, the hand under it.)
 */
export const PLACARD_FOOT = { r: 0.27, h: 0.08 };
export class Placard {
  readonly group = new THREE.Group();
  private board: THREE.Mesh;
  private strike: THREE.Mesh;
  private fix: THREE.Mesh;
  private hand: THREE.Group;
  private post: THREE.Mesh;
  private foot: THREE.Mesh;
  readonly W = 2.0;
  readonly H = 1.29;
  constructor() {
    const face = new THREE.MeshStandardMaterial({ map: canvasTex(placardArt()), roughness: 0.85, envMapIntensity: 0.03 });
    const edge = new THREE.MeshStandardMaterial({ color: 0xd8ccb0, roughness: 0.9, envMapIntensity: 0.03 });
    this.board = new THREE.Mesh(new THREE.BoxGeometry(this.W, this.H, 0.03), [edge, edge, edge, edge, face, edge]);
    this.board.castShadow = true;
    this.board.receiveShadow = true;
    // the post (unit height, scaled to reach the foot) and the weighted iron foot
    this.post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 12).translate(0, 0.5, 0), new THREE.MeshPhysicalMaterial({ color: 0x6b4423, roughness: 0.5, clearcoat: 0.5, envMapIntensity: 0.1 }));
    this.post.position.z = -0.04;
    const F = PLACARD_FOOT;
    this.foot = new THREE.Mesh(
      new THREE.LatheGeometry(
        [[0, 0], [F.r, 0], [F.r, F.h * 0.45], [F.r * 0.82, F.h], [0.07, F.h * 1.15], [0.045, F.h * 1.4], [0, F.h * 1.4]].map(([x, y]) => new THREE.Vector2(x, y)),
        40,
      ),
      new THREE.MeshPhysicalMaterial({ color: 0x141416, metalness: 0.6, roughness: 0.45, clearcoat: 0.4, envMapIntensity: 0.25 }),
    );
    this.foot.position.z = -0.04;
    for (const m of [this.post, this.foot]) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    // her gloved hand (black) on the post, the sleeve running off to the right
    this.hand = new THREE.Group();
    const glove = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, roughness: 0.55, clearcoat: 0.3, envMapIntensity: 0.15 });
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), glove);
    fist.scale.set(1.2, 1.05, 0.95);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.34, 18).rotateZ(Math.PI / 2), glove);
    cuff.position.set(0.24, 0.02, 0.0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 3.6, 18).rotateZ(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x3a3330, roughness: 0.85, envMapIntensity: 0.05 }));
    sleeve.position.set(0.38 + 1.8, 0.05, 0.0);
    sleeve.rotation.z = -0.06;
    this.hand.add(fist, cuff, sleeve);
    for (const m of [fist, cuff, sleeve]) m.castShadow = true;
    // the strike: a red cut-paper strip across "DOESN'T CARE"
    this.strike = new THREE.Mesh(new THREE.BoxGeometry(1, 0.075, 0.012), new THREE.MeshStandardMaterial({ color: GH.red, roughness: 0.7, emissive: GH.red, emissiveIntensity: 0.25, envMapIntensity: 0.03 }));
    this.strike.castShadow = true;
    this.fix = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.29, 0.012), [edge, edge, edge, edge, new THREE.MeshStandardMaterial({ map: canvasTex(fixArt()), roughness: 0.75, envMapIntensity: 0.03 }), edge]);
    this.fix.castShadow = true;
    this.group.add(this.board, this.post, this.foot, this.hand, this.strike, this.fix);
  }
  /**
   * show: 0..1 the slide in (it arrives at 1); since: seconds since it arrived (negative while sliding); floorY: the
   * table's height (the foot stands on it); slide: how far right it starts (world units, off frame); handOut: 0..1 the
   * hand lets go and draws back; strike 0..1 slashes; fix 0..1 the WANTS slip slaps on; shake: the strike's knock
   */
  set(p: { pos: THREE.Vector3; yaw?: number; show: number; since: number; floorY: number; slide: number; handOut: number; strike: number; fix: number; t: number; shake?: number }) {
    const s = clamp01(p.show);
    this.group.visible = s > 0.001;
    if (!this.group.visible) return;
    const d = p.pos.y - p.floorY;
    const F = PLACARD_FOOT;
    // the foot on the table, the post from it up into the board
    this.foot.position.y = -d;
    this.post.position.y = -d + F.h * 1.3;
    this.post.scale.y = Math.max(0.01, d - F.h * 1.3 - this.H / 2 + 0.06);
    // the slide decelerates to a stop; then it rocks forward on its foot (the top runs on) and settles; the strike's
    // knock rocks it again. Rotated about the foot's front rim, so the foot never leaves the table
    const e = 1 - Math.pow(1 - s, 3);
    const sn = Math.max(0, p.since);
    let rock = p.since >= 0 ? 0.075 * Math.sin(sn * 11) * Math.exp(-sn * 5.5) : 0;
    rock += (p.shake ?? 0) * 0.035 * Math.sin(p.t * 17);
    const pivX = rock >= 0 ? -F.r : F.r;
    const cx = (1 - e) * p.slide;
    // rotate the placard about (pivX, -d) by rock: its centre lands at pivot + R(rock) * (-pivX, d)
    const c = Math.cos(rock);
    const sr = Math.sin(rock);
    const ox = pivX + (-pivX * c - d * sr);
    const oy = -d + (-pivX * sr + d * c);
    const yaw = p.yaw ?? 0;
    this.group.position.set(p.pos.x + cx * Math.cos(yaw) + ox * Math.cos(yaw), p.pos.y + oy, p.pos.z - (cx + ox) * Math.sin(yaw));
    this.group.rotation.set(0, yaw, rock);
    // the hand rides the post low, then lets go and draws back to the right
    const ho = clamp01(p.handOut);
    const he = ho * ho * (3 - 2 * ho);
    this.hand.visible = ho < 0.999;
    // the fist grips the middle of the bare post, clear of the foot and the board
    const bare = d - F.h * 1.3 - this.H / 2;
    this.hand.position.set(0.02 + he * 3.2, -d + F.h * 1.3 + Math.min(0.2, Math.max(0.12, bare * 0.5)) + he * 0.1, 0.0);
    const k = clamp01(p.strike);
    // the strip shoots across the second line, from the left, a hair crooked
    const len = 1.75 * k;
    this.strike.visible = k > 0.001;
    this.strike.scale.x = Math.max(0.001, len);
    this.strike.position.set(-0.875 + len / 2, -0.17, 0.03);
    this.strike.rotation.z = -0.05;
    const f = clamp01(p.fix);
    this.fix.visible = f > 0.001;
    const fe = easeOutBack(f, 2.2);
    this.fix.position.set(0.22, -0.48 + (1 - f) * 0.4, 0.045);
    this.fix.rotation.z = 0.12 - (1 - f) * 0.5;
    this.fix.scale.setScalar(Math.max(0.001, fe));
  }
}

// ---------------------------------------------------------------- the attack laser
/** a thin red beam of light from an attacker to its target (a 60s laser sight) */
export class Laser {
  readonly group = new THREE.Group();
  private core: THREE.Mesh;
  private halo: THREE.Mesh;
  private coreMat: THREE.MeshBasicMaterial;
  private haloMat: THREE.MeshBasicMaterial;
  constructor(color = new THREE.Color(1, 0.16, 0.1)) {
    this.coreMat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(5) });
    this.haloMat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(0.5), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
    const g = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).rotateZ(Math.PI / 2).translate(0.5, 0, 0);
    this.core = new THREE.Mesh(g, this.coreMat);
    this.halo = new THREE.Mesh(g, this.haloMat);
    this.group.add(this.core, this.halo);
  }
  set(p: { from: THREE.Vector3; to: THREE.Vector3; grow: number; amt?: number; width?: number }) {
    const g = clamp01(p.grow);
    this.group.visible = g > 0.001 && (p.amt ?? 1) > 0.001;
    if (!this.group.visible) return;
    const d = p.to.clone().sub(p.from);
    const L = d.length();
    this.group.position.copy(p.from);
    this.group.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
    const w = p.width ?? 0.012;
    this.core.scale.set(L * g, w, w);
    this.halo.scale.set(L * g, w * 4, w * 4);
    this.haloMat.opacity = 0.5 * (p.amt ?? 1);
    this.coreMat.color.setRGB(5 * (p.amt ?? 1), 0.8 * (p.amt ?? 1), 0.5 * (p.amt ?? 1));
  }
}

// ---------------------------------------------------------------- name + result plates
export class Plates {
  readonly group = new THREE.Group();
  readonly nameLabel: Text3D;
  readonly name: Text3D;
  readonly resLabel: Text3D;
  readonly result: Text3D;
  readonly stamp: Text3D;
  private namePlate = new THREE.Group();
  private resPlate = new THREE.Group();
  private stampBox: THREE.Mesh;
  private stampG!: THREE.Group;
  constructor() {
    const black = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, roughness: 0.5, clearcoat: 0.7, envMapIntensity: 0.12 });
    const cream = paperMat(GH.cream.clone(), { roughness: 0.8 });
    const nb = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.15, 0.05), black);
    const rb = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.95, 0.05), cream);
    for (const m of [nb, rb]) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    this.nameLabel = text3d(CHORUS.names.label, { font: 'display700', size: 0.3, color: GH.cream.clone(), letterSpacing: 0.2, anchorX: 'left', anchorY: 'middle' });
    this.name = text3d(CHORUS.names.ch1[0], { font: 'display', size: 0.62, color: GH.cream.clone().multiplyScalar(1.05), letterSpacing: 0.03, anchorX: 'left', anchorY: 'middle' });
    this.resLabel = text3d(CHORUS.result.label, { font: 'display700', size: 0.26, color: new THREE.Color(0x1a150f), letterSpacing: 0.2, anchorX: 'left', anchorY: 'middle' });
    this.result = text3d(CHORUS.result.value, { font: 'display', size: 0.56, color: new THREE.Color(0x15110d), letterSpacing: 0.03, anchorX: 'left', anchorY: 'middle' });
    this.stamp = text3d(CHORUS.result.stamp, { font: 'display', size: 0.5, color: GH.red.clone().multiplyScalar(1.3), letterSpacing: 0.12, anchorX: 'center', anchorY: 'middle' });
    // (sweep 8: the labels 0.2 -> 0.3 / 0.26: CALL IT and RESULT carry the joke and were a blur on a phone)
    this.nameLabel.position.set(-1.9, 0.38, 0.03);
    this.name.position.set(-1.9, -0.15, 0.03);
    this.resLabel.position.set(-1.9, 0.28, 0.03);
    this.result.position.set(-1.9, -0.14, 0.03);
    this.stampBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 0.01), new THREE.MeshBasicMaterial({ color: GH.red.clone().multiplyScalar(1.2), wireframe: false, transparent: true, opacity: 0 }));
    this.namePlate.add(nb, this.nameLabel, this.name);
    this.resPlate.add(rb, this.resLabel, this.result);
    // the SAME stamp: red letters in a rubber-stamp frame, slapped on the right of the plate
    const sg = new THREE.Group();
    const ink = new THREE.MeshBasicMaterial({ color: GH.red.clone().multiplyScalar(1.1) });
    const bw = 1.25;
    const bh = 0.62;
    const th = 0.05;
    for (const [w, h, x, y] of [
      [bw, th, 0, bh / 2],
      [bw, th, 0, -bh / 2],
      [th, bh, -bw / 2, 0],
      [th, bh, bw / 2, 0],
    ])
      sg.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(x, y, 0), ink));
    sg.add(this.stamp);
    this.stamp.position.set(0, -0.01, 0.002);
    sg.position.set(1.35, -0.02, 0.03);
    sg.rotation.z = 0.14;
    this.stampG = sg;
    this.resPlate.add(sg);
    this.group.add(this.namePlate, this.resPlate);
    void this.stampBox;
  }
  /** change the riffling name (prepare only) */
  setName(s: string) {
    setText(this.name, s);
  }
  set(p: { pos: THREE.Vector3; yaw?: number; tilt?: number; show: number; flip: number; stamp: number; scale?: number }) {
    const s = clamp01(p.show);
    this.group.visible = s > 0.001;
    if (!this.group.visible) return;
    this.group.position.copy(p.pos);
    this.group.rotation.set(p.tilt ?? 0, p.yaw ?? 0, 0, 'YXZ');
    this.group.scale.setScalar(p.scale ?? 1);
    const e = easeOutBack(s, 1.5);
    this.namePlate.position.set(0, 0.62 + (1 - e) * 2.5, 0);
    this.resPlate.position.set(0, -0.5 - (1 - e) * 2.5, 0.02);
    // the riffle: the name plate flips over its long axis on each change
    this.namePlate.rotation.x = p.flip * Math.PI * 2;
    const st = clamp01(p.stamp);
    this.stampG.visible = st > 0.001;
    const se = 1 + 1.6 * Math.pow(1 - st, 3);
    this.stampG.scale.setScalar(se);
  }
}
