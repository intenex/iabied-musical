import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Sculpt, meshSculpt, sphere, ellipsoid, cone, chain, vnoise3, type SDF, type V3 } from './pieces-sculpt.ts';
import { applyIcEnv, normalMapFrom } from './ic-musicbox.ts';
import { IC } from '../songs/icecream/palette.ts';

/**
 * THE SAUCER, THE ALIENS, THE SCOPE AND THE PREDICTION BUBBLES (No. 05 "Ice
 * Cream"; builder B). Verse 1's orbiting observers, shot as a candy-chrome
 * toy commercial:
 *   - a polished chrome Y2K saucer (lathe-turned hull, a candy-jelly rim with
 *     a ring of pink / mint / butter lamps, a glass bubble canopy, a jelly
 *     belly dome with a beam emitter);
 *   - two designer vinyl-toy aliens (articulated like real toys, translucent
 *     candy vinyl, glossy black almond eyes): the NAIVE one, small and mint,
 *     with antennae; the SMART one, lilac, with a big clear cranium and a
 *     candy-pink brain inside (smarter, not dumber: the book's careful alien);
 *   - a brass scope on the deck between them;
 *   - the scope's iris view (a camera-attached iris mask with a brass bezel,
 *     and its HUD reticle);
 *   - the prediction thought-bubbles: glossy iridescent bubbles holding the
 *     naive guess (jet fuel poured neat into a rocks glass) and the smart
 *     guess (raw bear fat drenched in honey under falling salt flakes).
 *
 * ---------------------------------------------------------------- API
 *   const s = new Saucer();  group.add(s.group);  s.setEnv(env)   // origin: hull centre; +y up; nose +z
 *     s.update(t, { lamps?: 0..1, beam?: 0..1, chase?: number (lamp chase phase), wobble?: 0..1 })
 *     s.naive / s.smart              the two ToyAliens (already seated in the canopy)
 *     s.scope                         the brass scope group (eyepiece toward the naive alien)
 *     s.peer                          the naive alien's pose at the eyepiece, solved from the scope ({ lean, yaw,
 *                                     pitch }; see PEER): pose it with lean-in k = 0..1 by scaling these
 *     s.anchor('canopy' | 'scopeEye' | 'naiveHead' | 'smartHead' | 'belly' | 'rim', out?)  world points
 *     Saucer.R                        hull radius (2.0 units); canopy radius s.canopyR
 *
 *   const a = new ToyAlien('naive' | 'smart');  a.setEnv(env)   // origin: between the feet; faces +z
 *     a.pose({ lean, headYaw, headPitch, headTilt, armL: [pitch, yaw], armR: [pitch, yaw],
 *              bob, blink: 0..1, brain: 0..1 (smart: the brain lights), t })
 *     a.headPoint(out?)  world centre of the head (thought bubbles grow from just above it)
 *
 *   const iris = new ScopeIris();  scene.add(iris.group)
 *     iris.place(camera, { open: 0..1, radius?: fraction of the frame's short side, ring?: 0..1 })
 *       (a screen-space mask: crisp, never takes the lens; call each sub-frame)
 *   drawScopeHUD(c, cx, cy, r, t, { label, sub, zoom, a })   the reticle and readouts (design units)
 *
 *   const b = new PredictionBubble('jetfuel' | 'bearfat', { card?: [line1, line2] });  b.setEnv(env)
 *     b.group (origin = bubble centre; radius 1, scale it); b.trail (the little bubbles: place
 *       from the head to the bubble with b.setTrail(from, to))
 *     b.update(t, { grow: 0..1, contents?: 0..1, pour?: 0..1, honey?: 0..1, salt?: 0..1, pop?: 0..1, spin?, wobble? })
 *       grow: the bubble inflates (with a wobble); pop: bursts into droplets and the contents drop out
 *       jetfuel: pour = the can tips and pours, the glass fills (1 = full, can upright again)
 *       bearfat: honey = the drizzle runs and sheets over the fat; salt = flakes fall and settle
 *     For a finished bubble (ch1's "Nobody saw it coming"): update(t, { grow: 1, pour: 1 }) or
 *       { grow: 1, honey: 1, salt: 1 }.
 */

// ================================================================ materials
const phys = (o: THREE.MeshPhysicalMaterialParameters & { envK?: number }) => {
  const { envK, ...rest } = o;
  const m = new THREE.MeshPhysicalMaterial(rest);
  m.userData.envK = envK ?? 1;
  return m;
};
/**
 * Clear glass / soap film that only ADDS its reflections (and iridescence) over
 * whatever is behind it. Unlike transmission, everything inside stays visible
 * (three's transmission pass skips transmissive and transparent objects behind
 * a transmissive one), so canopies and bubbles can hold translucent things.
 */
/**
 * A coating for addGlass (sweep 10; opt-in: glass built without `coat` is the material it always was).
 * Bare glass mirrors 4% of the room square-on, so a flat gauge face or a phone screen that looks at the lens shows
 * almost nothing of it; a coat mirrors more, takes a colour, and brightens toward the glancing rim.
 *   addGlass({ coat: 0.3 })                                    gauge glass, a watch crystal: the room shows in the face
 *   addGlass({ coat: { k: 0.5, tint: 0xa88bff, far: 0x7bffc0 } })   a coated lens: violet square-on, green at the rim
 *   addGlass({ coat: { k: 0.2, tint: 0xdfe8ff, edge: 1.2 } })   phone glass: a faint cool mirror, a bright bevel line
 * Look-dev: `&glasscoat=0.3` (k : tint hex : far hex : edge) coats every addGlass that has no coat of its own.
 */
export interface GlassCoat {
  /** 0..1 how much more than bare glass it mirrors square-on: 0.3 raises the 4% to 13%, 1 to 34% (a half-mirror) */
  k: number;
  /** the reflections' colour square-on (default white) */
  tint?: THREE.ColorRepresentation;
  /** their colour at a glancing angle (default: the same as tint) */
  far?: THREE.ColorRepresentation;
  /** 0..2 extra brightness at the glancing rim: the bright line round a dome's edge or a bevel (default 0.5) */
  edge?: number;
}
/** how much a full coat adds to bare glass's 4% reflectance square-on */
const COAT_F0 = 0.3;
const DEV_COAT: GlassCoat | null = (() => {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('glasscoat') : null;
  if (!q) return null;
  const [k, tint, far, edge] = q.split(':');
  return { k: Number(k), ...(tint ? { tint: `#${tint}` } : {}), ...(far ? { far: `#${far}` } : {}), ...(edge ? { edge: Number(edge) } : {}) };
})();
function coatGlass(m: THREE.MeshPhysicalMaterial, c: GlassCoat) {
  const near = new THREE.Color(c.tint ?? 0xffffff);
  const u = {
    uGcK: { value: THREE.MathUtils.clamp(c.k, 0, 1) },
    uGcNear: { value: near },
    uGcFar: { value: new THREE.Color(c.far ?? c.tint ?? 0xffffff) },
    uGcEdge: { value: c.edge ?? 0.5 },
  };
  m.userData.glassCoat = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    const f0 = '#include <lights_physical_fragment>';
    const out = '#include <opaque_fragment>';
    if (!sh.fragmentShader.includes(f0) || !sh.fragmentShader.includes(out)) {
      console.warn('addGlass coat: shader chunks not found, glass left bare');
      return;
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGcK, uGcEdge; uniform vec3 uGcNear, uGcFar;')
      // the coat mirrors more than bare glass square-on (the clearcoat's own Fresnel still takes it to 1 at the rim)
      .replace(f0, `${f0}\n#ifdef USE_CLEARCOAT\n  material.clearcoatF0 = vec3(0.04 + ${COAT_F0.toFixed(2)} * uGcK);\n#endif`)
      .replace(
        out,
        `{
          float gcGraze = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
          // the coat's colour: one hue square-on, another at a glancing angle; and the bright glancing rim
          vec3 gcTint = mix(uGcNear, uGcFar, smoothstep(0.15, 0.75, gcGraze));
          outgoingLight *= mix(vec3(1.0), gcTint, min(1.0, uGcK * 2.0)) * (1.0 + uGcEdge * gcGraze * gcGraze * gcGraze);
        }
        ${out}`,
      );
  };
  m.customProgramCacheKey = () => 'addGlass-coat';
}
export function addGlass(o: { iridescence?: number; envK?: number; tint?: THREE.ColorRepresentation; coat?: number | GlassCoat } = {}) {
  const coat = o.coat ?? DEV_COAT;
  const m = phys({
    color: 0x000000,
    metalness: 0,
    roughness: 0.02,
    clearcoat: 1,
    clearcoatRoughness: 0.0,
    iridescence: o.iridescence ?? 0,
    iridescenceIOR: 1.3,
    iridescenceThicknessRange: [240, 680],
    specularColor: new THREE.Color(o.tint ?? 0xffffff),
    envK: o.envK ?? 1.4,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  if (coat !== null && coat !== undefined) coatGlass(m, typeof coat === 'number' ? { k: coat } : coat);
  return m;
}

/** the aliens' vinyl's clearcoat roughness: moulded toy gloss. (At 0.05 the studio's softboxes lay on their heads as hard-edged
 *  pale polygons, seen at full size in shot B) */
const VINYL_GLOSS = 0.2;
/**
 * Candy vinyl that reads translucent without transmission: a deep body colour,
 * a wet clearcoat, and light that seems to glow through the thin edges (an
 * inverse-fresnel emission in the attenuation colour) plus a soft wrap.
 */
export function jellyVinyl(color: THREE.ColorRepresentation, glowColor: THREE.ColorRepresentation, o: { glow?: number; envK?: number; vertexColors?: boolean } = {}) {
  const m = phys({ color, vertexColors: o.vertexColors ?? false, roughness: 0.26, clearcoat: 1, clearcoatRoughness: VINYL_GLOSS, sheen: 0.5, sheenColor: new THREE.Color(glowColor).lerp(new THREE.Color('#ffffff'), 0.5), sheenRoughness: 0.3, envK: o.envK ?? 0.9 });
  const glow = new THREE.Color(glowColor);
  const k = o.glow ?? 0.55;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uJelly = { value: glow.multiplyScalar(k) };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uJelly;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float ndv = abs(dot(normalize(normal), normalize(vViewPosition)));
          // thin edges let light through; the core is denser
          totalEmissiveRadiance += uJelly * (pow(1.0 - ndv, 2.2) * 0.9 + 0.12);
        }`,
      );
  };
  return m;
}

const hashN = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

function bakeAO(g: THREE.BufferGeometry, col: THREE.Color, dark: THREE.Color, k = 1) {
  const A = g.getAttribute('ao') as THREE.BufferAttribute;
  const n = (g.getAttribute('position') as THREE.BufferAttribute).count;
  const C = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    c.copy(col).lerp(dark, clamp01((1 - (A ? A.getX(i) : 1)) * k));
    C[i * 3] = c.r;
    C[i * 3 + 1] = c.g;
    C[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
}

// ================================================================ the aliens
export type AlienKind = 'naive' | 'smart';
export interface AlienPose {
  lean: number;
  headYaw: number;
  headPitch: number;
  headTilt: number;
  armL: [number, number];
  armR: [number, number];
  bob: number;
  blink: number;
  brain: number;
  t: number;
}

/**
 * THE LOOK THROUGH THE SCOPE. The naive alien's feet, the scope's height and the alien's head turn are SOLVED from these
 * (Saucer.solvePeer), so that at the fullest lean its near eye looks straight down the eyepiece's axis with `relief` of
 * clear air between the eye and the eyecup, and every lesser lean is further away. Nothing is placed by hand: change any
 * of these and the alien still can't touch the scope. (Sweep 8, the user's note: hand-placed, the eyepiece sat in the head
 * upright and went 37 px through the eye leaning in.)
 *   tilt      the tube's slope, eyepiece end up (radians)
 *   yaw       which way the tube points (radians; 0: eyepiece toward -x; negative swings the objective toward the lens)
 *   at        the scope's place on the deck (x, z)
 *   lean      the body's lean into it (ToyAlien.pose's `lean`)
 *   relief    the gap from the eye's surface to the eyecup at the fullest lean (world units; the head's radius is 0.19)
 *   face      which way the alien's body stands (radians about y; 0 faces +z, the lens)
 */
export const PEER = { tilt: 0.5, yaw: -0.52, at: [0, 0.12] as const, lean: 0.55, relief: 0.016, face: 0.95 };
/** the tube, lathed about its axis (radius, distance along the axis from the pivot, eyepiece end positive) */
const SCOPE_TUBE: [number, number][] = [
  [0.05, -0.232],
  [0.06, -0.232],
  [0.064, -0.228],
  [0.064, -0.178],
  [0.06, -0.174],
  [0.052, -0.172],
  [0.051, -0.06],
  [0.0545, -0.058],
  [0.0545, -0.044],
  [0.05, -0.042],
  [0.046, 0.06],
  [0.05, 0.062],
  [0.05, 0.082],
  [0.044, 0.084],
  [0.036, 0.086],
  [0.034, 0.158],
  [0.0385, 0.16],
  [0.0385, 0.18],
  [0.03, 0.182],
  [0.026, 0.186],
  [0.024, 0.232],
];
/** the rubber eyecup on the end of the eyepiece; its last ring is the scope's tip */
const SCOPE_CUP: [number, number][] = [
  [0.0235, 0.23],
  [0.031, 0.235],
  [0.033, 0.256],
  [0.031, 0.264],
  [0.024, 0.266],
  [0.017, 0.264],
  [0.015, 0.25],
];
const SCOPE_TIP = 0.266;
/** the canopy's height against its radius (at 0.92 the mint alien's antennae and the lilac one's dome came out through the glass) */
const CANOPY_Y = 1.12;
/** the aliens' soles above the deck's own height (the deck disc lies a touch above deckY) */
const FOOT_LIFT = 0.002;
const ALIEN_CACHE = new Map<string, THREE.BufferGeometry>();
function sculptOnce(key: string, build: () => THREE.BufferGeometry) {
  let g = ALIEN_CACHE.get(key);
  if (!g) ALIEN_CACHE.set(key, (g = build()));
  return g;
}
const mesh = (S: Sculpt, cell: number, ao = 0.01) => meshSculpt(S, cell, 1, { aoScale: ao }).geometry;

/**
 * A designer vinyl toy alien, articulated at the neck, shoulders and hips like
 * the real thing (rigid parts, seams), in translucent candy vinyl with a wet
 * clearcoat; glossy black eyes. Origin between the feet, facing +z.
 */
export class ToyAlien {
  readonly group = new THREE.Group();
  readonly hips = new THREE.Group();
  readonly torso = new THREE.Group();
  readonly head = new THREE.Group();
  readonly armL = new THREE.Group();
  readonly armR = new THREE.Group();
  readonly lids: THREE.Mesh[] = [];
  /** the eyes' meshes, [the alien's right (its -x), its left]; each is a unit sphere scaled flat, its apex at local +z */
  readonly eyes: THREE.Mesh[] = [];
  private brainMat: THREE.MeshPhysicalMaterial | null = null;
  readonly headR: number;
  readonly headY: number;
  constructor(readonly kind: AlienKind) {
    const smart = kind === 'smart';
    const col = new THREE.Color(smart ? IC.lilac : IC.mint);
    const deep = new THREE.Color(smart ? '#7B58C9' : IC.mintDeep);
    const vinyl = jellyVinyl(0xffffff, col.clone().lerp(deep, 0.25), { vertexColors: true, glow: 0.5 });
    const eyeMat = phys({ color: 0x050307, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envK: 1.4 });
    // sizes
    const headR = smart ? 0.25 : 0.19;
    const headY = smart ? 0.52 : 0.47;
    this.headR = headR;
    this.headY = headY;
    const s = smart ? 1.04 : 1;
    // ---- legs (fixed to hips), torso
    const legs = sculptOnce(kind + ':legs', () => {
      const S = new Sculpt();
      for (const x of [-0.048, 0.048]) {
        S.add(chain([[x, 0.15, 0], [x * 1.08, 0.08, 0.005], [x * 1.1, 0.035, 0.01]], [0.034, 0.03, 0.028]), 0, 0.01);
        S.add(ellipsoid([x * 1.1, 0.022, 0.025], [0.036, 0.022, 0.052]), 0, 0.02);
      }
      S.bounds([-0.11, -0.01, -0.06], [0.11, 0.2, 0.1]);
      const g = mesh(S, 0.0035, 0.006);
      bakeAO(g, col, deep, 1.4);
      return g;
    });
    this.group.add(this.hips);
    this.hips.position.y = 0.15;
    const legM = new THREE.Mesh(legs, vinyl);
    legM.position.y = -0.15;
    this.hips.add(legM);
    this.hips.add(this.torso);
    const torsoG = sculptOnce(kind + ':torso', () => {
      const S = new Sculpt();
      S.add(ellipsoid([0, 0.045, 0.008], [0.088 * s, 0.075, 0.078]), 0, 0.02);
      S.add(cone([0, 0.03, 0], [0, 0.15, 0], 0.08 * s, 0.055), 0, 0.03);
      S.add(sphere([0, 0.17, 0], 0.035), 0, 0.02);
      // a belly button and a seam at the waist (toy details)
      S.sub(sphere([0, 0.035, 0.088], 0.008), 0.004);
      S.bounds([-0.12, -0.05, -0.1], [0.12, 0.22, 0.12]);
      const g = mesh(S, 0.0032, 0.008);
      bakeAO(g, col, deep, 1.3);
      return g;
    });
    this.torso.add(new THREE.Mesh(torsoG, vinyl));
    // ---- arms (pivot at the shoulder; hang down -y, hands slightly forward)
    const armG = sculptOnce(kind + ':arm', () => {
      const S = new Sculpt();
      S.add(chain([[0, 0, 0], [0.012, -0.07, 0.01], [0.016, -0.135, 0.022]], [0.022, 0.019, 0.017]), 0, 0.01);
      S.add(sphere([0.018, -0.155, 0.026], 0.027), 0, 0.012);
      // three stubby fingers and a thumb
      for (let k = 0; k < 3; k++) S.add(cone([0.018, -0.165, 0.026], [0.006 + k * 0.016, -0.2, 0.034 + (k === 1 ? 0.006 : 0)], 0.011, 0.008), 0, 0.006);
      S.add(cone([0.018, -0.15, 0.04], [0.004, -0.165, 0.065], 0.01, 0.008), 0, 0.006);
      S.bounds([-0.05, -0.23, -0.04], [0.07, 0.04, 0.09]);
      const g = mesh(S, 0.0028, 0.006);
      bakeAO(g, col, deep, 1.4);
      return g;
    });
    for (const [grp, side] of [
      [this.armL, -1],
      [this.armR, 1],
    ] as const) {
      grp.position.set(side * 0.07 * s, 0.13, 0.0);
      const m = new THREE.Mesh(armG, vinyl);
      m.scale.x = side;
      grp.add(m);
      this.torso.add(grp);
    }
    // ---- head (pivot at the neck)
    this.head.position.y = 0.19;
    this.torso.add(this.head);
    const hy = headY - 0.15 - 0.19;
    if (!smart) {
      const headG = sculptOnce('naive:head', () => {
        const S = new Sculpt();
        S.add(ellipsoid([0, hy, 0], [headR, headR * 0.9, headR * 0.92]), 0, 0.02);
        S.add(ellipsoid([0, hy - 0.085, 0.04], [headR * 0.62, headR * 0.45, headR * 0.6]), 0, 0.05);
        // antennae with balls
        for (const x of [-1, 1]) {
          S.add(chain([[x * 0.05, hy + 0.14, -0.01], [x * 0.085, hy + 0.23, -0.025], [x * 0.115, hy + 0.3, -0.03]], [0.011, 0.008, 0.007]), 0, 0.012);
          S.add(sphere([x * 0.118, hy + 0.315, -0.03], 0.026), 0, 0.008);
        }
        // a small smile
        S.sub(chain([[-0.035, hy - 0.08, 0.16], [0, hy - 0.095, 0.168], [0.035, hy - 0.08, 0.16]], [0.006, 0.007, 0.006]), 0.004);
        S.bounds([-0.24, hy - 0.22, -0.22], [0.24, hy + 0.36, 0.24]);
        const g = mesh(S, 0.0034, 0.01);
        bakeAO(g, col, deep, 1.3);
        return g;
      });
      this.head.add(new THREE.Mesh(headG, vinyl));
    } else {
      // the smart one: a lilac face and jaw, a clear dome cranium over a candy-pink brain
      const faceG = sculptOnce('smart:face', () => {
        const S = new Sculpt();
        S.add(ellipsoid([0, hy - 0.04, 0.01], [headR * 0.92, headR * 0.62, headR * 0.86]), 0, 0.02);
        S.add(ellipsoid([0, hy - 0.11, 0.05], [headR * 0.55, headR * 0.36, headR * 0.55]), 0, 0.05);
        // a rim where the dome seats (a toy's seam ring)
        S.add(chain([[-headR * 0.9, hy + 0.02, 0], [0, hy + 0.02, headR * 0.86], [headR * 0.9, hy + 0.02, 0], [0, hy + 0.02, -headR * 0.86], [-headR * 0.9, hy + 0.02, 0]], [0.012, 0.012, 0.012, 0.012, 0.012]), 0, 0.006);
        S.sub(chain([[-0.035, hy - 0.12, headR * 0.86 * 0.98], [0, hy - 0.128, headR * 0.86], [0.035, hy - 0.12, headR * 0.86 * 0.98]], [0.005, 0.006, 0.005]), 0.004);
        S.bounds([-0.3, hy - 0.26, -0.28], [0.3, hy + 0.06, 0.3]);
        const g = mesh(S, 0.0036, 0.01);
        bakeAO(g, col, deep, 1.3);
        return g;
      });
      this.head.add(new THREE.Mesh(faceG, vinyl));
      const brainG = sculptOnce('smart:brain', () => {
        const S = new Sculpt();
        const r = headR * 0.76;
        const b = ellipsoid([0, hy + 0.06, 0], [r, r * 0.78, r * 1.05]);
        const folds: SDF = Object.assign(
          (x: number, y: number, z: number) => {
            // sulci: ridged noise, and the fissure down the middle
            const n = Math.abs(vnoise3(x * 34, y * 34, z * 34) - 0.5) * 2;
            const fiss = Math.exp(-(x * x) / 0.00008) * 0.012;
            return b(x, y, z) + (1 - n) * 0.006 + fiss;
          },
          { bb: b.bb },
        );
        S.add(folds, 0, 0.01);
        S.bounds([-0.21, hy - 0.12, -0.23], [0.21, hy + 0.22, 0.23]);
        const g = mesh(S, 0.003, 0.006);
        bakeAO(g, new THREE.Color('#FF9CC8'), new THREE.Color('#B8306E'), 2.2);
        return g;
      });
      this.brainMat = phys({ vertexColors: true, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15, emissive: new THREE.Color(IC.pink), emissiveIntensity: 0, envK: 0.8 });
      this.head.add(new THREE.Mesh(brainG, this.brainMat));
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 0.96, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.56),
        addGlass({ iridescence: 0.3, envK: 1.6 }),
      );
      dome.position.y = hy + 0.02;
      dome.scale.set(1, 1.08, 0.94);
      this.head.add(dome);
    }
    // ---- eyes: big glossy almonds (narrower and keener on the smart one)
    const eyeG = new THREE.SphereGeometry(1, 32, 20);
    // (the lid is solid vinyl: in the jelly body's see-through material a blink read as a glass blister over the eye)
    const lidMat = phys({ color: col.clone().lerp(deep, 0.2), roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.12, envK: 0.8 });
    for (const side of [-1, 1]) {
      const e = new THREE.Mesh(eyeG, eyeMat);
      const ex = smart ? 0.085 : 0.075;
      const ey = smart ? hy - 0.05 : hy - 0.005;
      const ez = smart ? headR * 0.74 : headR * 0.8;
      e.position.set(side * ex, ey, ez);
      e.scale.set(smart ? 0.058 : 0.052, smart ? 0.05 : 0.07, 0.03);
      e.rotation.set(-0.15, side * 0.38, side * (smart ? -0.5 : -0.62));
      this.head.add(e);
      this.eyes.push(e);
      // a lid (vinyl) that drops over the eye to blink
      const lid = new THREE.Mesh(eyeG, lidMat);
      lid.position.copy(e.position).add(new THREE.Vector3(0, 0, 0.004));
      lid.rotation.copy(e.rotation);
      lid.scale.set(e.scale.x * 1.08, 0.001, e.scale.z * 1.25);
      this.head.add(lid);
      this.lids.push(lid);
    }
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
  }
  setEnv(env: THREE.Texture, k = 1) {
    applyIcEnv(this.group, env, k);
  }
  pose(p: Partial<AlienPose>) {
    const t = p.t ?? 0;
    // the bob lifts the body and head off the legs: the feet stay planted on the deck (it moved the hips, legs and all,
    // so the feet sank into the deck and hovered over it in turn)
    this.torso.position.y = (p.bob ?? 0) * 0.012;
    this.torso.rotation.x = (p.lean ?? 0) * 0.6;
    this.head.rotation.set((p.headPitch ?? 0) + (p.lean ?? 0) * 0.25, p.headYaw ?? 0, p.headTilt ?? 0, 'YXZ');
    const [lp, ly] = p.armL ?? [0, 0];
    const [rp, ry] = p.armR ?? [0, 0];
    this.armL.rotation.set(-lp, 0, -0.12 - ly);
    this.armR.rotation.set(-rp, 0, 0.12 + ry);
    const bl = clamp01(p.blink ?? 0);
    // (open, the lid is hidden: flattened to a disc it cut across the eye as a pale stripe)
    for (const l of this.lids) {
      l.visible = bl > 0.002;
      l.scale.y = 0.001 + bl * (this.kind === 'smart' ? 0.052 : 0.072);
    }
    if (this.brainMat) this.brainMat.emissiveIntensity = (p.brain ?? 0) * (0.6 + 0.4 * Math.sin(t * 9));
  }
  headPoint(out = new THREE.Vector3()) {
    return this.head.localToWorld(out.set(0, this.headY - 0.15 - 0.19, 0));
  }
}

// ================================================================ the saucer
export class Saucer {
  static readonly R = 2.0;
  readonly group = new THREE.Group();
  readonly hull = new THREE.Group();
  readonly naive: ToyAlien;
  readonly smart: ToyAlien;
  readonly scope = new THREE.Group();
  readonly canopyR = 0.95;
  readonly deckY = 0.34;
  /** the naive alien's pose at the eyepiece: the fullest lean; v1 scales these by its lean-in (see PEER, solvePeer) */
  readonly peer = { lean: PEER.lean, yaw: 0, pitch: 0 };
  private canopy!: THREE.Mesh;
  private lamps: THREE.InstancedMesh;
  private lampCol: THREE.Color[] = [];
  private beam: THREE.Mesh;
  private beamMat: THREE.MeshBasicMaterial;
  private belly: THREE.MeshPhysicalMaterial;
  private consoleLights: THREE.InstancedMesh;
  constructor() {
    this.group.add(this.hull);
    const chromeN = normalMapFrom(512, 64, (u, v) => 0.5 + 0.08 * Math.sin(u * Math.PI * 2 * 90) * 0.5 + 0.02 * Math.sin(v * 40), 0.6);
    const chrome = phys({ color: 0xf2f5fa, metalness: 1, roughness: 0.07, normalMap: chromeN, normalScale: new THREE.Vector2(0.15, 0.15), envK: 1.15 });
    const chromeDark = phys({ color: 0xb9c0cc, metalness: 1, roughness: 0.18, envK: 1 });
    // ---- hull: a lathe profile (bottom centre → rim → top deck)
    const R = Saucer.R;
    const prof: [number, number][] = [
      [0.0, -0.42],
      [0.42, -0.4],
      [0.75, -0.34],
      [1.2, -0.22],
      [1.62, -0.11],
      [1.88, -0.05],
      [R, 0.0],
      [R + 0.02, 0.03],
      [R, 0.07],
      [1.86, 0.12],
      [1.5, 0.22],
      [1.12, 0.3],
      [this.canopyR + 0.08, 0.34],
      [this.canopyR + 0.02, 0.35],
    ];
    const pts: THREE.Vector2[] = [];
    // smooth the profile with a Catmull-Rom
    const curve = new THREE.SplineCurve(prof.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const p of curve.getPoints(120)) pts.push(p);
    const hullG = new THREE.LatheGeometry(pts, 160);
    const hullM = new THREE.Mesh(hullG, chrome);
    this.hull.add(hullM);
    // the jelly rim band (candy pink, translucent) with a ring of lamps
    const rimMat = phys({ color: new THREE.Color(IC.pink), roughness: 0.15, transmission: 0.7, thickness: 0.2, attenuationColor: new THREE.Color(IC.pinkDeep), attenuationDistance: 0.25, clearcoat: 1, clearcoatRoughness: 0.05, emissive: new THREE.Color(IC.pinkDeep), emissiveIntensity: 0.15, envK: 1 });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R - 0.02, 0.065, 24, 160), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.03;
    this.hull.add(rim);
    const NL = 16;
    this.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 20, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }), NL);
    const lampPal = [IC.pink, IC.mint, IC.butter];
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < NL; i++) {
      const a = (i / NL) * Math.PI * 2;
      m4.makeTranslation(Math.cos(a) * (R + 0.03), 0.03, Math.sin(a) * (R + 0.03));
      this.lamps.setMatrixAt(i, m4);
      this.lampCol.push(new THREE.Color(lampPal[i % 3]));
      this.lamps.setColorAt(i, this.lampCol[i]);
    }
    this.hull.add(this.lamps);
    // a chrome ring and fins (three small tail fins, Y2K)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(this.canopyR + 0.05, 0.035, 16, 128), chrome);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = this.deckY + 0.01;
    this.hull.add(ring);
    for (const a of [Math.PI, Math.PI * 0.82, Math.PI * 1.18]) {
      const fs = new THREE.Shape();
      fs.moveTo(0, 0);
      fs.quadraticCurveTo(0.35, 0.05, 0.55, 0.32);
      fs.lineTo(0.62, 0.32);
      fs.quadraticCurveTo(0.5, 0.02, 0.62, -0.02);
      fs.lineTo(0, -0.02);
      const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(fs, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 }), rimMat);
      fin.position.set(Math.cos(a) * 1.25, 0.24, Math.sin(a) * 1.25);
      fin.rotation.y = -a + Math.PI;
      this.hull.add(fin);
    }
    // belly dome (mint jelly) with the beam emitter
    this.belly = phys({ color: new THREE.Color(IC.mint), roughness: 0.12, transmission: 0.6, thickness: 0.3, attenuationColor: new THREE.Color(IC.mintDeep), attenuationDistance: 0.3, clearcoat: 1, emissive: new THREE.Color(IC.mint), emissiveIntensity: 0.2, envK: 1 });
    const bellyM = new THREE.Mesh(new THREE.SphereGeometry(0.42, 48, 24, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), this.belly);
    bellyM.position.y = -0.38;
    bellyM.scale.y = 0.55;
    this.hull.add(bellyM);
    this.beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(IC.mint), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1.4, 6, 48, 1, true), this.beamMat);
    this.beam.position.y = -0.6 - 3;
    this.hull.add(this.beam);
    // ---- deck under the canopy: pink lacquer, a console ring with lights
    const deck = new THREE.Mesh(new THREE.CircleGeometry(this.canopyR + 0.02, 96), phys({ color: new THREE.Color(IC.pink).multiplyScalar(0.85), roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08, envK: 0.7 }));
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = this.deckY + 0.002;
    this.hull.add(deck);
    const consoleG = new THREE.TorusGeometry(this.canopyR - 0.12, 0.06, 12, 96, Math.PI * 1.2);
    const consoleM = new THREE.Mesh(consoleG, chromeDark);
    consoleM.rotation.x = Math.PI / 2;
    consoleM.rotation.z = Math.PI * 0.9;
    consoleM.position.y = this.deckY + 0.07;
    this.hull.add(consoleM);
    const NCL = 28;
    this.consoleLights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.012, 0.03), new THREE.MeshBasicMaterial({ color: 0xffffff }), NCL);
    for (let i = 0; i < NCL; i++) {
      const a = Math.PI * 0.9 + (i / (NCL - 1)) * Math.PI * 1.2;
      const rr = this.canopyR - 0.12;
      m4.makeTranslation(Math.cos(a) * rr, this.deckY + 0.13, -Math.sin(a) * rr);
      this.consoleLights.setMatrixAt(i, m4);
      this.consoleLights.setColorAt(i, new THREE.Color(lampPal[i % 3]).multiplyScalar(1.5));
    }
    this.hull.add(this.consoleLights);
    // ---- the aliens: the naive one at the eyepiece (left), the smart one at the right. The naive one's stance and the
    // scope's height are solved together (solvePeer): the eye meets the eyepiece, it never goes in
    this.naive = new ToyAlien('naive');
    this.naive.group.rotation.y = PEER.face;
    this.hull.add(this.naive.group);
    this.smart = new ToyAlien('smart');
    this.smart.group.position.set(0.4, this.deckY + FOOT_LIFT, 0.04);
    this.smart.group.rotation.y = -0.55;
    this.hull.add(this.smart.group);
    const pivotY = this.solvePeer();
    // ---- the brass scope: a spyglass on a yoke and a tripod, tilted toward the naive alien's eye
    const brass = phys({ color: 0xe2b05c, metalness: 1, roughness: 0.2, envK: 1.1 });
    const brassDark = phys({ color: 0xb98a44, metalness: 1, roughness: 0.34, envK: 0.95 });
    const rubber = phys({ color: 0x1a1512, roughness: 0.62, envK: 0.45 });
    this.scope.position.set(PEER.at[0], this.deckY, PEER.at[1]);
    this.hull.add(this.scope);
    const lathe = (pr: [number, number][], m: THREE.Material) => new THREE.Mesh(new THREE.LatheGeometry(pr.map(([r, y]) => new THREE.Vector2(r, y)), 48), m);
    // the tripod: three tapered legs from a hub to rubber feet on the deck, none under the alien's side of the tube
    const hubY = pivotY - 0.092;
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.024, 24, 16), brassDark);
    hub.position.y = hubY;
    this.scope.add(hub);
    for (const a of [Math.PI / 6 - PEER.yaw, (Math.PI * 5) / 6 - PEER.yaw, (Math.PI * 3) / 2 - PEER.yaw]) {
      const top = new THREE.Vector3(Math.cos(a) * 0.012, hubY, Math.sin(a) * 0.012);
      const foot = new THREE.Vector3(Math.cos(a) * 0.15, 0.008, Math.sin(a) * 0.15);
      const dir = foot.clone().sub(top);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0065, dir.length(), 12), brass);
      leg.position.copy(top).addScaledVector(dir, 0.5);
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
      this.scope.add(leg);
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 10), rubber);
      shoe.position.copy(foot);
      shoe.scale.y = 0.7;
      this.scope.add(shoe);
    }
    // the yoke turns with the tube; its cheeks hold the tube's trunnion pin at the pivot
    const tubeG = new THREE.Group();
    tubeG.position.y = pivotY;
    tubeG.rotation.y = PEER.yaw;
    this.scope.add(tubeG);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.05, 16), brassDark);
    stem.position.y = -0.07;
    tubeG.add(stem);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.146), brassDark);
    bar.position.y = -0.05;
    tubeG.add(bar);
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.066, 0.008), brass);
      cheek.position.set(0, -0.02, side * 0.069);
      tubeG.add(cheek);
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 18), brassDark);
      nut.rotation.x = Math.PI / 2;
      nut.position.set(0, 0, side * 0.077);
      tubeG.add(nut);
    }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.14, 12), brassDark);
    pin.rotation.x = Math.PI / 2;
    tubeG.add(pin);
    // the tube itself, its axis this group's +y (the eyepiece end)
    const axisG = new THREE.Group();
    axisG.rotation.z = Math.PI / 2 - PEER.tilt;
    tubeG.add(axisG);
    axisG.add(lathe(SCOPE_TUBE, brass));
    axisG.add(lathe(SCOPE_CUP, rubber));
    const lensMat = phys({ color: 0x223355, metalness: 0.2, roughness: 0.02, clearcoat: 1, iridescence: 0.6, envK: 1.6 });
    const objective = new THREE.Mesh(new THREE.CircleGeometry(0.051, 40), lensMat);
    objective.rotation.x = Math.PI / 2;
    objective.position.y = -0.226;
    axisG.add(objective);
    const ocular = new THREE.Mesh(new THREE.CircleGeometry(0.0155, 24), phys({ color: 0x0a0d14, roughness: 0.04, clearcoat: 1, envK: 1.4 }));
    ocular.rotation.x = -Math.PI / 2;
    ocular.position.y = 0.25;
    axisG.add(ocular);
    // a focus knob on the draw tube, on the side the lens sees
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.016, 18), brassDark);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0, 0.12, 0.042);
    axisG.add(knob);
    this.scope.userData.eye = this.eyepieceAxis(pivotY).tip.sub(this.scope.position);
    // ---- the canopy: a glass bubble with a faint Y2K iridescence
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(this.canopyR, 96, 48, 0, Math.PI * 2, 0, Math.PI * 0.5),
      addGlass({ iridescence: 0.3, envK: 0.55 }),
    );
    canopy.position.y = this.deckY;
    canopy.renderOrder = 5;
    this.canopy = canopy;
    canopy.scale.y = CANOPY_Y;
    this.hull.add(canopy);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 8), chrome);
    antenna.position.y = this.deckY + this.canopyR * CANOPY_Y + 0.1;
    this.hull.add(antenna);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.04, 20, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(IC.pink).multiplyScalar(2.5) }));
    ball.position.y = this.deckY + this.canopyR * CANOPY_Y + 0.22;
    this.hull.add(ball);
    this.hull.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m !== this.beam) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
  }
  setEnv(env: THREE.Texture, k = 1) {
    applyIcEnv(this.group, env, k);
  }
  /** the bubble's own reflections, after setEnv: icStudio's 'canopy' (no hard sun, no softbox, so nothing lies across the aliens) */
  setCanopyEnv(env: THREE.Texture, k = 1) {
    applyIcEnv(this.canopy, env, k);
  }
  /** the scope's pivot, its eyepiece axis (pointing out of the eyepiece) and its tip, in hull coordinates */
  private eyepieceAxis(pivotY: number) {
    const axis = new THREE.Vector3(-Math.sin(Math.PI / 2 - PEER.tilt), Math.cos(Math.PI / 2 - PEER.tilt), 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), PEER.yaw);
    const pivot = new THREE.Vector3(PEER.at[0], this.deckY + pivotY, PEER.at[1]);
    return { axis, pivot, tip: pivot.clone().addScaledVector(axis, SCOPE_TIP) };
  }
  /**
   * Seats the naive alien at the eyepiece: turns its head so the near eye looks straight down the eyepiece's axis at the
   * fullest lean, then places its feet (x, z) and returns the tube's pivot height so that the eye's apex lands `relief`
   * off the eyecup, on the axis. All deterministic, once, at build.
   */
  private solvePeer() {
    const a = this.naive;
    const eye = a.eyes[0];
    const q = new THREE.Quaternion();
    const gaze = new THREE.Vector3();
    const { axis } = this.eyepieceAxis(0);
    const pose = (yaw: number, pitch: number) => {
      a.pose({ lean: PEER.lean, headYaw: yaw, headPitch: pitch });
      a.group.updateMatrixWorld(true);
    };
    // the head's turn: coarse to fine, the eye's own axis onto the eyepiece's
    let by = 0,
      bp = 0,
      span = 0.8;
    for (let round = 0; round < 5; round++) {
      let best = -2,
        y0 = by,
        p0 = bp;
      for (let i = -5; i <= 5; i++)
        for (let j = -5; j <= 5; j++) {
          const yaw = y0 + (i / 5) * span;
          const pitch = p0 + (j / 5) * span;
          pose(yaw, pitch);
          eye.getWorldQuaternion(q);
          const d = gaze.set(0, 0, 1).applyQuaternion(q).dot(axis);
          // (the eye looks against the axis, out of the eyepiece: -d = 1 when it's dead on)
          if (-d > best) {
            best = -d;
            by = yaw;
            bp = pitch;
          }
        }
      span /= 4;
    }
    this.peer.yaw = by;
    this.peer.pitch = bp;
    pose(by, bp);
    const apex = eye.localToWorld(new THREE.Vector3(0, 0, 1));
    // the apex relative to the alien's feet, then the tube's pivot height and the feet's place that bring it to the axis
    apex.sub(a.group.position);
    const reach = SCOPE_TIP + PEER.relief;
    const pivotY = FOOT_LIFT + apex.y - axis.y * reach;
    const pivot = this.eyepieceAxis(pivotY).pivot;
    a.group.position.set(pivot.x + axis.x * reach - apex.x, this.deckY + FOOT_LIFT, pivot.z + axis.z * reach - apex.z);
    a.pose({});
    return pivotY;
  }
  update(t: number, o: { lamps?: number; beam?: number; chase?: number; wobble?: number } = {}) {
    const L = o.lamps ?? 1;
    const ch = o.chase ?? t * 3;
    const n = this.lampCol.length;
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const k = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.cos(((i / n) * 3 - ch) * Math.PI * 2), 3);
      c.copy(this.lampCol[i]).multiplyScalar(L * (1.2 + 5 * k));
      this.lamps.setColorAt(i, c);
    }
    if (this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true;
    this.beamMat.opacity = 0.12 * (o.beam ?? 0);
    this.beam.visible = (o.beam ?? 0) > 0.01;
    const w = o.wobble ?? 0;
    this.hull.rotation.set(0.04 * w * Math.sin(t * 1.3), 0, 0.05 * w * Math.sin(t * 1.1 + 1));
    this.hull.position.y = 0.04 * w * Math.sin(t * 1.7);
  }
  anchor(name: 'canopy' | 'scopeEye' | 'naiveHead' | 'smartHead' | 'belly' | 'rim', out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    switch (name) {
      case 'canopy':
        return this.hull.localToWorld(out.set(0, this.deckY + 0.35, 0));
      case 'scopeEye':
        return this.scope.localToWorld(out.copy(this.scope.userData.eye as THREE.Vector3));
      case 'naiveHead':
        return this.naive.headPoint(out);
      case 'smartHead':
        return this.smart.headPoint(out);
      case 'belly':
        return this.hull.localToWorld(out.set(0, -0.6, 0));
      case 'rim':
        return this.hull.localToWorld(out.set(Saucer.R, 0.03, 0));
    }
  }
}

// ================================================================ the scope's iris
/**
 * The scope's iris view: a screen-space mask (it never takes the lens jitter,
 * so its edge stays crisp) with a circular aperture, a dark throat inside the
 * edge and a brass bezel ring with a highlight. Drawn last, over the scene and
 * under the HUD. place() every sub-frame.
 */
export class ScopeIris {
  readonly group = new THREE.Group();
  private mask: THREE.Mesh;
  private maskMat: THREE.ShaderMaterial;
  constructor() {
    this.maskMat = new THREE.ShaderMaterial({
      uniforms: { uR: { value: 0.4 }, uAspect: { value: 16 / 9 }, uRing: { value: 1 }, uOpen: { value: 1 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uR, uAspect, uRing, uOpen; varying vec2 vUv;
        void main(){
          vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
          float r = length(p);
          float R = uR;
          float aa = 0.0015;
          float outside = smoothstep(R - aa, R + aa, r);
          // the throat: darker toward the edge inside
          float throat = smoothstep(R * 0.72, R, r) * 0.55;
          // a brass bezel: a bright band just outside the aperture, lit from the upper left
          float band = smoothstep(R + 0.002, R + 0.005, r) * (1.0 - smoothstep(R + 0.011, R + 0.014, r));
          float lit = 0.15 + 0.85 * pow(max(0.0, dot(normalize(p + 1e-5), normalize(vec2(-0.6, 0.8)))), 3.0);
          vec3 brass = vec3(0.7, 0.48, 0.2) * band * lit * uRing * 0.9;
          float a = max(outside, throat) ;
          gl_FragColor = vec4(brass, clamp(a + band * uRing, 0.0, 1.0) * uOpen);
        }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.mask = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.maskMat);
    this.mask.frustumCulled = false;
    this.mask.renderOrder = 999;
    this.group.add(this.mask);
    this.group.visible = false;
  }
  setEnv(_env: THREE.Texture) {
    /* screen-space: no env */
  }
  place(camera: THREE.PerspectiveCamera, o: { open: number; radius?: number; ring?: number; fov?: number }) {
    const vis = o.open > 0.001;
    this.group.visible = vis;
    if (!vis) return;
    const short = Math.min(1, camera.aspect);
    // the aperture opens from a pinhole to its full radius
    this.maskMat.uniforms.uR.value = (o.radius ?? 0.44) * short * Math.max(0.002, o.open);
    this.maskMat.uniforms.uAspect.value = camera.aspect;
    this.maskMat.uniforms.uRing.value = o.ring ?? 1;
    this.maskMat.uniforms.uOpen.value = 1;
  }
}

/** the scope's reticle and readouts (Canvas2D, design units) */
export function drawScopeHUD(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number, o: { label: string; sub?: string; zoom?: string; a: number; ink?: string }) {
  if (o.a <= 0.01) return;
  const ink = o.ink ?? 'rgba(200,255,232,0.85)';
  c.save();
  c.globalAlpha = o.a;
  c.strokeStyle = ink;
  c.lineWidth = 1.4;
  // ticks around the aperture
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * Math.PI * 2 + t * 0.05;
    const l = k % 6 === 0 ? 16 : 7;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
    c.lineTo(cx + Math.cos(a) * (r - 4 - l), cy + Math.sin(a) * (r - 4 - l));
    c.stroke();
  }
  // crosshair with a gap
  const g = r * 0.12;
  c.beginPath();
  c.moveTo(cx - r * 0.86, cy);
  c.lineTo(cx - g, cy);
  c.moveTo(cx + g, cy);
  c.lineTo(cx + r * 0.86, cy);
  c.moveTo(cx, cy - r * 0.86);
  c.lineTo(cx, cy - g);
  c.moveTo(cx, cy + g);
  c.lineTo(cx, cy + r * 0.86);
  c.stroke();
  // readouts: beside the aperture when there's room, else above it (portrait)
  c.fillStyle = ink;
  const W = c.canvas.width / (c.getTransform().a || 1);
  const room = W - (cx + r * 0.72) > 380;
  c.font = '500 18px "Martian Mono"';
  c.textAlign = room ? 'left' : 'center';
  const lx = room ? cx + r * 0.72 : cx;
  const ly = room ? cy - r * 0.78 : cy - r - 58;
  c.fillText(o.label, lx, ly);
  if (o.sub) {
    c.font = '400 14px "Martian Mono"';
    c.fillText(o.sub, lx, ly + 22);
  }
  if (o.zoom) {
    c.textAlign = 'right';
    c.font = '500 16px "Martian Mono"';
    c.fillText(o.zoom, cx - r * 0.72, cy + r * 0.84);
  }
  c.restore();
}

// ================================================================ the prediction bubbles
export type BubbleKind = 'jetfuel' | 'bearfat';
export interface BubblePose {
  grow: number;
  /** 0..1 the product inside materialises (default: with the bubble) */
  contents: number;
  pour: number;
  honey: number;
  salt: number;
  pop: number;
  spin: number;
  wobble: number;
  t: number;
}

function stencilTexture(lines: { text: string; font: string; y: number; color: string }[], bg: string, w = 1024, h = 512) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const l of lines) {
    c.font = l.font;
    c.fillStyle = l.color;
    c.fillText(l.text, w / 2, l.y * h);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** the naive guess: a butter-yellow jerrycan stencilled JET FUEL pouring neat into a rocks glass on a napkin */
class JetFuelSet {
  readonly group = new THREE.Group();
  private can = new THREE.Group();
  private stream: THREE.Mesh;
  private streamMat: THREE.ShaderMaterial;
  private liquid: THREE.Mesh;
  private canLabel = 'JET FUEL';
  constructor(canText = 'JET FUEL') {
    this.canLabel = canText;
    // napkin (scalloped, pink) and a cream pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.08, 64), phys({ color: new THREE.Color(IC.cream), roughness: 0.4, clearcoat: 0.6, envK: 0.7 }));
    ped.position.y = -0.48;
    this.group.add(ped);
    const nap = new THREE.Shape();
    const NS = 40;
    for (let i = 0; i <= NS; i++) {
      const a = (i / NS) * Math.PI * 2;
      const r = 0.3 + 0.018 * Math.cos(a * 16);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) nap.moveTo(x, y);
      else nap.lineTo(x, y);
    }
    const napkin = new THREE.Mesh(new THREE.ExtrudeGeometry(nap, { depth: 0.004, bevelEnabled: false }), phys({ color: new THREE.Color(IC.pink), roughness: 0.8, sheen: 0.5, envK: 0.4 }));
    napkin.rotation.x = -Math.PI / 2;
    napkin.position.set(0.18, -0.438, 0.04);
    this.group.add(napkin);
    // the rocks glass: thick base, straight walls (a lathe)
    const gp: THREE.Vector2[] = [];
    const gr = 0.13;
    const gh = 0.24;
    gp.push(new THREE.Vector2(0.0, 0), new THREE.Vector2(gr - 0.01, 0), new THREE.Vector2(gr, 0.01), new THREE.Vector2(gr + 0.004, gh), new THREE.Vector2(gr - 0.008, gh), new THREE.Vector2(gr - 0.012, 0.05), new THREE.Vector2(0.0, 0.05));
    const glass = new THREE.Mesh(new THREE.LatheGeometry(gp, 64), addGlass({ envK: 1.8 }));
    glass.renderOrder = 4;
    glass.position.set(0.18, -0.434, 0.04);
    this.group.add(glass);
    this.liquid = new THREE.Mesh(
      new THREE.CylinderGeometry(gr - 0.014, gr - 0.016, 1, 48),
      phys({ color: new THREE.Color('#FFE9A8'), roughness: 0.02, clearcoat: 1, emissive: new THREE.Color('#FFC860'), emissiveIntensity: 0.55, iridescence: 0.5, iridescenceIOR: 1.4, envK: 1.4 }),
    );
    this.liquid.position.set(0.18, -0.434 + 0.05, 0.04);
    this.group.add(this.liquid);
    // the jerrycan: a rounded body with the classic X pressing, triple handle, spout
    const xN = normalMapFrom(256, 256, (u, v) => {
      const inset = Math.min(u, 1 - u, v, 1 - v) > 0.08 ? 1 : 0;
      const d1 = Math.abs(u - v);
      const d2 = Math.abs(u - (1 - v));
      const x = Math.max(0, 1 - Math.min(d1, d2) / 0.07);
      return inset * (0.4 + 0.6 * x * x);
    }, 5);
    const canMat = phys({ color: new THREE.Color(IC.butter), roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, normalMap: xN, normalScale: new THREE.Vector2(0.8, 0.8), envK: 1 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.42, 0.15, 4, 0.03), canMat);
    this.can.add(body);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.12),
      phys({ map: stencilTexture([{ text: this.canLabel, font: '900 190px "Big Shoulders Display"', y: 0.52, color: '#1B1420' }], '#FFE27A'), roughness: 0.4, clearcoat: 0.6, envK: 0.8 }),
    );
    label.position.set(0, 0.0, 0.0765);
    this.can.add(label);
    const handleMat = phys({ color: new THREE.Color(IC.butter).multiplyScalar(0.9), roughness: 0.3, clearcoat: 1, envK: 1 });
    for (const x of [-0.08, 0, 0.08]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.06, 0.03), handleMat);
      h.position.set(x, 0.24, 0);
      this.can.add(h);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 12), handleMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.275, 0);
    this.can.add(bar);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.06, 20), phys({ color: 0x2a2a30, metalness: 0.6, roughness: 0.3, envK: 1 }));
    spout.position.set(0.12, 0.23, 0);
    spout.rotation.z = -0.5;
    this.can.add(spout);
    this.can.position.set(-0.2, -0.22, -0.02);
    this.group.add(this.can);
    // the pour stream: from the spout at full tip down into the glass (a tube revealed and flowing in the shader)
    const tipRot = new THREE.Euler(0, 0, -1.25);
    const spout0 = new THREE.Vector3(0.15, 0.25, 0).applyEuler(tipRot).add(new THREE.Vector3(-0.14, -0.1, -0.02));
    const into = new THREE.Vector3(0.18, -0.39, 0.04);
    const curve = new THREE.QuadraticBezierCurve3(spout0, new THREE.Vector3(spout0.x + 0.05, spout0.y - 0.02, (spout0.z + into.z) / 2), into);
    this.streamMat = new THREE.ShaderMaterial({
      uniforms: { uP: { value: 0 }, uT: { value: 0 }, uA: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform float uP, uT, uA; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){
          if (vUv.x > uP) discard;
          float fr = pow(1.0 - abs(dot(vN, vV)), 2.0);
          float flow = 0.5 + 0.5*sin(vUv.x*60.0 - uT*30.0 + vUv.y*6.283);
          vec3 c = mix(vec3(1.0, 0.82, 0.4), vec3(1.0, 0.97, 0.82), fr*0.8 + flow*0.15);
          gl_FragColor = vec4(c * (0.9 + 1.2*fr), (0.6 + 0.4*fr) * uA);
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.stream = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.012, 10), this.streamMat);
    this.group.add(this.stream);
  }
  update(t: number, pour: number) {
    // the can tips (0..0.25), pours (0.25..0.8), rights itself (0.8..1)
    const tip = smooth(pour / 0.25) * (1 - smooth((pour - 0.82) / 0.18));
    this.can.rotation.z = -tip * 1.25;
    this.can.position.set(-0.2 + tip * 0.06, -0.22 + tip * 0.12, -0.02);
    const flowing = pour > 0.22 && pour < 0.86;
    this.streamMat.uniforms.uP.value = flowing ? clamp01((pour - 0.22) / 0.08) : pour >= 0.86 ? 0 : 0;
    this.streamMat.uniforms.uA.value = flowing ? 1 - smooth((pour - 0.8) / 0.06) : 0;
    this.streamMat.uniforms.uT.value = t;
    this.stream.visible = flowing;
    const fill = smooth((pour - 0.28) / 0.55);
    const h = Math.max(0.002, fill * 0.15);
    this.liquid.scale.y = h;
    this.liquid.position.y = -0.434 + 0.05 + h / 2;
    this.liquid.visible = fill > 0.005;
  }
}

/**
 * The smart guess, shot like food: an irregular slab of raw bear fat (creamy
 * ivory with soft marbling, a thin streak of pink meat, a waxy sheen, rounded
 * torn edges) on a cream plate. Honey (translucent golden amber, refractive)
 * pours from a dipper in a thick ribbon, pools across the top and runs down the
 * sides in drips with bulbs at their ends; flaky salt crystals fall and settle,
 * catching the light.
 */
const FAT_Y = -0.36;
/** how far the honey pool spreads (its elliptical radius along x; z is 1/1.55 of it): it stays on the fat */
const POOL_R = 0.235;
/** the honey's drips (sweep 7: they began mid-side as round-headed pins with no trail from the pool): each runs from
 *  the pool's rim over the shoulder and down; the ribbon is `top` x its radius where it leaves the pool, `side` x down
 *  the side; the drop at its end is `drop` x the radius, a teardrop that swells as it runs. The ribbon swells out of
 *  the pool over its first `swell` of length and is `flat` x as tall as wide where it runs across the top (a round
 *  tube there, open at its start, stood ~2.5 cm over the pool: a far drip's start read as a hook over the fat's
 *  far edge, 24.2-24.6) */
const DRIP = { top: 1.5, side: 0.8, drop: 1.35, swell: 0.08, flat: 0.45 };
const DRIP_DIR = new THREE.Vector3();
const DRIP_UP = new THREE.Vector3(0, 1, 0);
/** the plate's height: its well's top (0.03 above it) meets the fat's flattened underside (FAT_Y - 0.075), so the
 *  fat rests on it (at -0.5 the fat's belly hovered ~3 cm above the plate) */
const PLATE_Y = -0.468;
/** the fat sits on the plate (sweep 10 round 3: it read as hovering, 22.4-27.4): a soft contact shadow on the glaze
 *  under its footprint (`rx`, `rz` the core's radii, `soft` how far it fades past them, `dark` its strength) and its
 *  underside shaded where it meets the plate (`base` the shade at the very bottom, over `band` of height).
 *  `&fatseat=0` shows the old look */
const FAT_SEAT = { rx: 0.37, rz: 0.25, soft: 0.07, dark: 0.8, base: 0.4, band: 0.05 };
const FAT_SEAT_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('fatseat') !== '0';
function contactShadow() {
  const n = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d')!;
  // radial falloff in a unit circle: solid to the core's edge, then a smooth fade (the plane is scaled to an ellipse);
  // an alphaMap reads the green channel, so white on black
  g.fillStyle = '#000';
  g.fillRect(0, 0, n, n);
  const k = FAT_SEAT.rx / (FAT_SEAT.rx + FAT_SEAT.soft);
  const grd = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(k * 0.7, 'rgba(255,255,255,0.92)');
  grd.addColorStop(k, 'rgba(255,255,255,0.55)');
  grd.addColorStop(k + (1 - k) * 0.5, 'rgba(255,255,255,0.15)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, n, n);
  const t = new THREE.CanvasTexture(cv);
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color('#2A1408'), alphaMap: t, transparent: true, opacity: FAT_SEAT.dark, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const sx = FAT_SEAT.rx + FAT_SEAT.soft;
  const sz = FAT_SEAT.rz + FAT_SEAT.soft;
  // the plate's top rises from 0.03 at its centre to 0.035 at r 0.55: the decal follows it (local z is world up)
  const geo = new THREE.CircleGeometry(1, 48, 0, Math.PI * 2);
  const P = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) P.setZ(i, 0.0015 + (0.005 / 0.55) * Math.hypot(P.getX(i) * sx, P.getY(i) * sz));
  const mesh = new THREE.Mesh(geo, m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(sx, sz, 1);
  mesh.position.y = PLATE_Y + 0.03;
  mesh.renderOrder = 1;
  return mesh;
}
class BearFatSet {
  readonly group = new THREE.Group();
  private stream: THREE.Mesh;
  private streamU = { uP: { value: 0 } };
  private poolU = { uR: { value: 0 }, uThick: { value: 0.013 }, uT: { value: 0 } };
  private pool: THREE.Mesh;
  private drips: { mesh: THREE.Mesh; u: { uLen: { value: number } }; bulb: THREE.Mesh; curve: THREE.CatmullRomCurve3; r0: number; start: number; len: number }[] = [];
  private flakes: THREE.InstancedMesh;
  private flakeAt: { x: number; z: number; y: number }[] = [];
  private dipper = new THREE.Group();
  private readonly NF = 64;
  private sdf: SDF;
  private _m = new THREE.Matrix4();
  private _q = new THREE.Quaternion();
  private _e = new THREE.Euler();
  private _p = new THREE.Vector3();
  private _s = new THREE.Vector3();
  constructor() {
    const plate = new THREE.Mesh(
      new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0.6, 0.03), new THREE.Vector2(0.66, 0.06), new THREE.Vector2(0.64, 0.065), new THREE.Vector2(0.55, 0.035), new THREE.Vector2(0, 0.03)], 64),
      phys({ color: new THREE.Color(IC.cream), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, envK: 0.9 }),
    );
    plate.position.y = PLATE_Y;
    this.group.add(plate);
    if (FAT_SEAT_ON) this.group.add(contactShadow());
    // ---- the slab: three soft lobes smoothly joined, flattened, a lumpy rind, a gently undulating top
    const S1 = new Sculpt();
    const lobes: [V3, V3][] = [
      [[-0.12, 0, 0.02], [0.2, 0.085, 0.17]],
      [[0.1, 0.005, -0.03], [0.21, 0.09, 0.16]],
      [[0.02, -0.01, 0.07], [0.16, 0.075, 0.13]],
    ];
    const base: SDF[] = lobes.map(([c, r]) => ellipsoid(c, r));
    const flat = (x: number, y: number, z: number) => {
      let d = 1e9;
      for (const f of base) d = smin(d, f(x, y, z), 0.07);
      // flatten the top a little (a slab, not a pillow) and the bottom where it sits
      d = Math.max(d, y - (0.062 + 0.012 * Math.sin(x * 11 + 1.3) * Math.cos(z * 9)));
      d = Math.max(d, -0.075 - y);
      // torn, lumpy edges
      const n = (vnoise3(x * 6 + 2, y * 6, z * 6) - 0.5) * 0.05 + (vnoise3(x * 18, y * 18 + 5, z * 18) - 0.5) * 0.012;
      return d + n;
    };
    this.sdf = Object.assign(flat, { bb: [[-0.36, -0.1, -0.24], [0.36, 0.1, 0.24]] as [V3, V3] });
    S1.add(this.sdf, 0, 0.004);
    S1.bounds([-0.37, -0.11, -0.25], [0.37, 0.11, 0.25]);
    const slabG = meshSculpt(S1, 0.0045, 1, { aoScale: 0.01 }).geometry;
    {
      const P = slabG.getAttribute('position') as THREE.BufferAttribute;
      const A = slabG.getAttribute('ao') as THREE.BufferAttribute;
      const C = new Float32Array(P.count * 3);
      const ivory = new THREE.Color('#EBD9B4');
      const cream = new THREE.Color('#FAF2E2');
      const tallow = new THREE.Color('#D9BC8A');
      const meat = new THREE.Color('#A8313F');
      const meat2 = new THREE.Color('#D9606C');
      const c = new THREE.Color();
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i);
        const y = P.getY(i);
        const z = P.getZ(i);
        // soft marbling: warped bands of whiter and more yellow fat
        const w = vnoise3(x * 7 + vnoise3(x * 3, y * 3, z * 3) * 2.5, y * 16, z * 7);
        const w2 = vnoise3(x * 22, y * 22 + 4, z * 22);
        c.copy(ivory).lerp(cream, smoothstep01((w - 0.5) / 0.22)).lerp(tallow, 0.6 * smoothstep01((0.42 - w) / 0.2));
        // fine marbling veins
        c.lerp(tallow, 0.35 * smoothstep01((Math.abs(w2 - 0.5) < 0.04 ? 1 : 0)));
        // a streak of pink meat through the side, wavy, thickening and thinning
        const layer = -0.018 + 0.016 * Math.sin(x * 8 + z * 4) + 0.012 * (vnoise3(x * 12, 0, z * 12) - 0.5);
        const th = 0.009 + 0.012 * vnoise3(x * 6, 3, z * 6);
        const m = 1 - smoothstep01((Math.abs(y - layer) - th) / 0.005);
        c.lerp(meat.clone().lerp(meat2, vnoise3(x * 30, y * 30, z * 30)), m * 0.9);
        c.multiplyScalar(0.78 + 0.22 * (A ? A.getX(i) : 1));
        // FAT_SEAT: shade where the underside meets the plate
        if (FAT_SEAT_ON) c.multiplyScalar(FAT_SEAT.base + (1 - FAT_SEAT.base) * smoothstep01((y + 0.075) / FAT_SEAT.band));
        C[i * 3] = c.r;
        C[i * 3 + 1] = c.g;
        C[i * 3 + 2] = c.b;
      }
      slabG.setAttribute('color', new THREE.BufferAttribute(C, 3));
    }
    const fatMat = phys({ vertexColors: true, roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.22, sheen: 0.8, sheenColor: new THREE.Color('#FFF3DC'), sheenRoughness: 0.35, emissive: new THREE.Color('#3A2410'), emissiveIntensity: 0.12, envK: 0.8 });
    const slab = new THREE.Mesh(slabG, fatMat);
    slab.position.y = FAT_Y;
    this.group.add(slab);
    // ---- honey (one material for the pool, drips, ribbon and the dipper's blob)
    const honeyParams = { color: new THREE.Color('#FFC448'), roughness: 0.02, transmission: 1, thickness: 0.02, ior: 1.48, attenuationColor: new THREE.Color('#E8900E'), attenuationDistance: 0.1, clearcoat: 1, clearcoatRoughness: 0.0, emissive: new THREE.Color('#F09A18'), emissiveIntensity: 0.32, envK: 2.6 };
    // the pool: a grid over the top, each vertex resting on the fat (baked heights), thickness grown in the shader
    const NX = 90;
    const NZ = 64;
    const poolG = new THREE.PlaneGeometry(0.72, 0.5, NX, NZ);
    poolG.rotateX(-Math.PI / 2);
    const PP = poolG.getAttribute('position') as THREE.BufferAttribute;
    const nrm = poolG.getAttribute('normal') as THREE.BufferAttribute;
    const aTop = new Float32Array(PP.count);
    for (let i = 0; i < PP.count; i++) {
      let x = PP.getX(i);
      let z = PP.getZ(i);
      let y = this.topY(x, z);
      // off the fat: borrow the height of the nearest point on it (walking in toward the centre), so the
      // grid stays a smooth skin (the shader hides everything outside the pool anyway)
      for (let k = 0; k < 40 && y < -1; k++) {
        x = 0.02 + (x - 0.02) * 0.95;
        z *= 0.95;
        y = this.topY(x, z);
      }
      aTop[i] = y < -1 ? 0 : y;
      PP.setY(i, aTop[i]);
      // the fat's surface normal there
      const e = 0.004;
      const gx = this.sdf(x + e, y, z) - this.sdf(x - e, y, z);
      const gy = this.sdf(x, y + e, z) - this.sdf(x, y - e, z);
      const gz = this.sdf(x, y, z + e) - this.sdf(x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1;
      nrm.setXYZ(i, gx / l, gy / l, gz / l);
    }
    poolG.setAttribute('aTop', new THREE.BufferAttribute(aTop, 1));
    const poolMat = phys(honeyParams);
    const PU = this.poolU;
    poolMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, PU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nattribute float aTop; uniform float uR, uThick, uT; varying float vCov;\nfloat ph(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }\nfloat pn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(ph(i), ph(i+vec2(1,0)), f.x), mix(ph(i+vec2(0,1)), ph(i+vec2(1,1)), f.x), f.y); }`)
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          vec2 c0 = position.xz - vec2(0.02, 0.0);
          // an elliptical pool, the slab's shape (wider along x than z)
          float rr = length(c0 * vec2(1.0, 1.55)) + (pn(position.xz * 14.0) - 0.5) * 0.05 + (pn(position.xz * 40.0) - 0.5) * 0.012;
          float cov = smoothstep(uR, uR - 0.035, rr);
          vCov = cov;
          // the edge's rounded bevel tilts the normal outward
          float dcov = (smoothstep(uR, uR - 0.035, rr + 0.003) - cov) / 0.003;
          objectNormal = normalize(objectNormal - vec3(normalize(c0 + 1e-5).x, 0.0, normalize(c0 + 1e-5).y) * dcov * uThick * 3.0);`,
        )
        .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.y = aTop + 0.0015 + uThick * pow(vCov, 0.6);`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vCov;')
        .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif (vCov < 0.04) discard;');
    };
    this.pool = new THREE.Mesh(poolG, poolMat);
    this.pool.position.y = FAT_Y;
    this.group.add(this.pool);
    // drips down the sides: paths that hug the fat, revealed by length, each with a bulb
    const dripMat = phys(honeyParams);
    const dripAngles = [0.35, 1.25, 2.3, 3.4, 4.6, 5.5];
    for (const [k, ang] of dripAngles.entries()) {
      const dir = new THREE.Vector2(Math.cos(ang), Math.sin(ang));
      const pts: THREE.Vector3[] = [];
      const yTop = 0.05;
      // the top of the fat along this direction (highest inside point at radius r)
      const topAt = (r: number) => {
        let lo = -0.1;
        let hi = 0.12;
        for (let it = 0; it < 24; it++) {
          const mid = (lo + hi) / 2;
          if (this.sdf(0.02 + dir.x * r, mid, dir.y * r) < 0) lo = mid;
          else hi = mid;
        }
        return lo;
      };
      // the pool's rim along this direction (an ellipse: POOL_R along x, POOL_R / 1.55 along z)
      const rim = 1 / Math.hypot(dir.x / POOL_R, (dir.y * 1.55) / POOL_R);
      // below the side's widest point the fat curves back in, and honey falls straight down from there
      let rMax = 0;
      for (let j = 0; j <= 12; j++) {
        const y = yTop - (j / 12) * 0.12;
        // walk out from the centre to the surface at this height
        let lo = 0;
        let hi = 0.45;
        for (let it = 0; it < 24; it++) {
          const mid = (lo + hi) / 2;
          if (this.sdf(0.02 + dir.x * mid, y, dir.y * mid) < 0) lo = mid;
          else hi = mid;
        }
        const r = (rMax = Math.max(rMax, lo + 0.006));
        pts.push(new THREE.Vector3(0.02 + dir.x * r, y + FAT_Y, dir.y * r));
      }
      // from the pool's rim across the top to the shoulder, so every drip leaves the pool
      const r1 = Math.hypot(pts[0].x - 0.02, pts[0].z);
      if (r1 > rim + 0.01) {
        const head: THREE.Vector3[] = [];
        for (let j = 0; j < 6; j++) {
          const r = rim + ((r1 - rim) * j) / 6;
          const y = topAt(r);
          if (y < yTop + 0.004) break;
          head.push(new THREE.Vector3(0.02 + dir.x * r, y + 0.006 + FAT_Y, dir.y * r));
        }
        pts.unshift(...head);
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const u = { uLen: { value: 0 } };
      const m = dripMat.clone();
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAlong;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong = uv.x;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vAlong; uniform float uLen;')
          .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif (vAlong > uLen) discard;');
      };
      const r0 = 0.011 + 0.004 * hashN(k * 3.3);
      // a tapering ribbon: wide where it leaves the pool, thinner down the side
      const tg = new THREE.TubeGeometry(curve, 40, r0, 10);
      const tp = tg.attributes.position as THREE.BufferAttribute;
      const c = new THREE.Vector3();
      const tan = new THREE.Vector3();
      for (let i = 0; i <= 40; i++) {
        curve.getPointAt(i / 40, c);
        curve.getTangentAt(i / 40, tan);
        // it swells out of the pool (no open ring at its start) and lies flat where it runs across the top
        const kk = (DRIP.top + (DRIP.side - DRIP.top) * Math.min(1, i / 40 / 0.35)) * smooth(i / 40 / DRIP.swell);
        const ky = kk * (DRIP.flat + (1 - DRIP.flat) * Math.abs(tan.y));
        for (let j = 0; j <= 10; j++) {
          const vi = i * 11 + j;
          tp.setXYZ(vi, c.x + (tp.getX(vi) - c.x) * kk, c.y + (tp.getY(vi) - c.y) * ky, c.z + (tp.getZ(vi) - c.z) * kk);
        }
      }
      tg.computeVertexNormals();
      const mesh = new THREE.Mesh(tg, m);
      this.group.add(mesh);
      // the drop: a teardrop, its point up into the ribbon
      const rb = r0 * DRIP.drop;
      const prof = [new THREE.Vector2(0, -rb)];
      for (let a = 1; a <= 8; a++) prof.push(new THREE.Vector2(rb * Math.sin((a / 8) * (Math.PI / 2)), -rb * Math.cos((a / 8) * (Math.PI / 2))));
      prof.push(new THREE.Vector2(rb * 0.72, rb * 0.8), new THREE.Vector2(rb * 0.42, rb * 1.5), new THREE.Vector2(r0 * DRIP.side * 0.9, rb * 2.1), new THREE.Vector2(0, rb * 2.15));
      const bulb = new THREE.Mesh(new THREE.LatheGeometry(prof, 18), dripMat);
      this.group.add(bulb);
      this.drips.push({ mesh, u, bulb, curve, r0, start: 0.42 + 0.3 * hashN(k * 1.7), len: 0.6 + 0.4 * hashN(k * 2.9) });
    }
    // the dipper (grooved wood) and its blob of honey
    const wood = phys({ color: new THREE.Color('#C98E52'), roughness: 0.55, clearcoat: 0.3, envK: 0.6 });
    const dipHead = new THREE.Mesh(new THREE.LatheGeometry([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => new THREE.Vector2(0.045 + (i % 2 ? 0.0 : 0.012), i * 0.018)), 32), wood);
    dipHead.rotation.z = Math.PI / 2;
    this.dipper.add(dipHead);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.34, 12), wood);
    handle.rotation.z = Math.PI / 2;
    handle.position.x = -0.3;
    this.dipper.add(handle);
    const blob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 16), dripMat);
    blob.position.x = -0.07;
    blob.scale.set(1.6, 1.08, 1.08);
    this.dipper.add(blob);
    this.dipper.position.set(0.1, 0.32, 0.0);
    this.dipper.rotation.z = -0.12;
    this.group.add(this.dipper);
    // the ribbon: a thick, slightly twisting rope of honey from the dipper to the pool's centre
    const ribbonCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.0, 0.27, 0), new THREE.Vector3(0.01, 0.1, 0.005), new THREE.Vector3(0.02, -0.15, 0), new THREE.Vector3(0.02, FAT_Y + 0.07, 0)]);
    const streamMat = phys(honeyParams);
    const SU = this.streamU;
    streamMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, SU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAlong;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong = uv.x;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vAlong; uniform float uP;')
        .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif (vAlong > uP) discard;');
    };
    this.stream = new THREE.Mesh(new THREE.TubeGeometry(ribbonCurve, 60, 0.011, 12), streamMat);
    this.group.add(this.stream);
    // ---- salt: flat hollow pyramids (flaky sea salt), crisp and bright; each lands on the fat or the honey
    const flakeG = new THREE.ConeGeometry(0.022, 0.011, 4, 1, true);
    flakeG.rotateY(Math.PI / 4);
    this.flakes = new THREE.InstancedMesh(flakeG, phys({ color: 0xffffff, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.22, side: THREE.DoubleSide, envK: 2.2 }), this.NF);
    for (let i = 0; i < this.NF; i++) {
      const x = 0.02 + (hashN(i * 1.3) - 0.5) * 0.46;
      const z = (hashN(i * 2.9) - 0.5) * 0.3;
      const y = this.topY(x, z);
      this.flakeAt.push({ x, z, y: y < -1 ? 0.05 : y });
    }
    this.flakes.frustumCulled = false;
    this.group.add(this.flakes);
  }
  /** height of the fat's top surface at (x, z) (slab-local; < -1 if there's no fat there) */
  private topY(x: number, z: number) {
    if (this.sdf(x, 0.12, z) < 0) return 0.12;
    let y = 0.12;
    for (let k = 0; k < 60; k++) {
      const d = this.sdf(x, y, z);
      if (d < 0.0005) return y;
      y -= Math.max(0.0015, d * 0.8);
      if (y < -0.09) return -9;
    }
    return y;
  }
  update(t: number, honey: number, salt: number) {
    // the ribbon pours from the dipper (0..0.85) and thins away
    const flowing = honey > 0.001 && honey < 0.9;
    this.streamU.uP.value = flowing ? clamp01(honey / 0.1) : 0;
    this.stream.visible = flowing;
    this.stream.scale.set(1 - 0.5 * smooth((honey - 0.7) / 0.2), 1, 1 - 0.5 * smooth((honey - 0.7) / 0.2));
    this.dipper.position.y = 0.32 + (1 - smooth(honey / 0.08)) * 0.12;
    // the pool spreads from where it lands
    this.poolU.uR.value = POOL_R * smooth((honey - 0.06) / 0.75);
    this.poolU.uT.value = t;
    this.pool.visible = honey > 0.07;
    // drips run once the pool reaches the edge
    for (const d of this.drips) {
      const u = clamp01((honey - d.start) / 0.45);
      const len = d.len * (1 - Math.pow(1 - u, 2));
      d.u.uLen.value = len;
      d.mesh.visible = len > 0.01;
      d.bulb.visible = len > 0.04;
      if (d.bulb.visible) {
        // the drop leads the ribbon's end, its point back up the ribbon, swelling as it runs: along the path's
        // direction, so crossing the top it lies on the fat as a bead (pointed straight up there, a far drip's
        // drop stood over the fat's top edge as a small hook) and down the side it hangs
        const a = Math.min(1, len);
        d.curve.getTangentAt(a, DRIP_DIR);
        d.bulb.position.copy(d.curve.getPointAt(a)).addScaledVector(DRIP_DIR, d.r0 * DRIP.drop * 0.9);
        d.bulb.quaternion.setFromUnitVectors(DRIP_UP, DRIP_DIR.negate());
        d.bulb.scale.setScalar(0.65 + 0.35 * u);
      }
    }
    // flakes fall at their own times and settle on the surface (on the honey if it got there first)
    const thick = this.poolU.uThick.value;
    for (let i = 0; i < this.NF; i++) {
      const f = this.flakeAt[i];
      const t0 = hashN(i * 3.7) * 0.7;
      const u = clamp01((salt - t0) / 0.3);
      const y0 = 0.42 + hashN(i * 5.1) * 0.2;
      const onHoney = Math.hypot(f.x - 0.02, f.z * 1.55) < this.poolU.uR.value - 0.02 ? thick : 0;
      const yLand = FAT_Y + f.y + 0.012 + onHoney;
      const y = salt <= t0 ? y0 + 10 : y0 + (yLand - y0) * (u * u);
      const spin = (1 - u) * 6 + hashN(i * 7.7) * 6.28;
      this._e.set(u < 1 ? spin * 0.7 : 0.2 * (hashN(i) - 0.5), spin, u < 1 ? spin * 0.5 : 0.2 * (hashN(i * 2) - 0.5));
      this._q.setFromEuler(this._e);
      const sc = 0.55 + hashN(i * 9.1) * 0.6;
      this._p.set(f.x, y, f.z);
      this._m.compose(this._p, this._q, this._s.set(sc, sc * 0.7, sc));
      this.flakes.setMatrixAt(i, this._m);
    }
    this.flakes.instanceMatrix.needsUpdate = true;
    this.flakes.visible = salt > 0.001;
  }
}
const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const smoothstep01 = (x: number) => {
  const u = x < 0 ? 0 : x > 1 ? 1 : x;
  return u * u * (3 - 2 * u);
};

const GLSL_NOISE = /* glsl */ `
float h13(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h13(i+vec3(0,0,0)), h13(i+vec3(1,0,0)), f.x), mix(h13(i+vec3(0,1,0)), h13(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i+vec3(0,0,1)), h13(i+vec3(1,0,1)), f.x), mix(h13(i+vec3(0,1,1)), h13(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<4;i++){ s += a*vn(p); p *= 2.03; a *= 0.5; } return s; }
`;

/**
 * A prediction thought-bubble: a glossy iridescent soap bubble (radius 1) with
 * a product shot inside, a trail of little bubbles back to the thinker, and a
 * burst (droplets fly, the contents drop away) for WRONG.
 */
export class PredictionBubble {
  readonly group = new THREE.Group();
  readonly trail = new THREE.Group();
  readonly contents = new THREE.Group();
  private shell: THREE.Mesh;
  private shellMat: THREE.MeshPhysicalMaterial;
  private sweep: THREE.Mesh;
  private sweepMat: THREE.ShaderMaterial;
  private droplets: THREE.InstancedMesh;
  private jet?: JetFuelSet;
  private fat?: BearFatSet;
  private trailBalls: THREE.Mesh[] = [];
  private trailFrom = new THREE.Vector3();
  private trailTo = new THREE.Vector3();
  private readonly ND = 60;
  private _m = new THREE.Matrix4();
  constructor(readonly kind: BubbleKind, o: { canLabel?: string } = {}) {
    this.shellMat = addGlass({ iridescence: 1, envK: 1.8 });
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), this.shellMat);
    this.shell.renderOrder = 6;
    this.group.add(this.shell);
    // inside: a soft studio sweep (the imagined product shot), mint for jet fuel, pink for bear fat
    const top = new THREE.Color(kind === 'jetfuel' ? '#1E4A42' : '#4A1E36');
    const bot = new THREE.Color(kind === 'jetfuel' ? '#7FD9BC' : '#F7A8C8');
    this.sweepMat = new THREE.ShaderMaterial({
      uniforms: { uTop: { value: top }, uBot: { value: bot }, uA: { value: 1 } },
      vertexShader: /* glsl */ `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform vec3 uTop, uBot; uniform float uA; varying vec3 vP; varying vec3 vN; varying vec3 vV;
        void main(){
          float h = smoothstep(0.6, -0.5, vP.y);
          vec3 c = mix(uTop * 0.2, uBot * 0.38, h);
          // a soft key glow behind the product, upper left
          c += uBot * 0.25 * exp(-dot(vP.xy - vec2(-0.3, 0.35), vP.xy - vec2(-0.3, 0.35)) * 3.0);
          float edge = pow(abs(dot(vN, vV)), 0.6);
          gl_FragColor = vec4(c * uA * edge, 1.0);
        }`,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.sweep = new THREE.Mesh(new THREE.SphereGeometry(0.985, 64, 40), this.sweepMat);
    this.sweep.renderOrder = -1;
    this.group.add(this.sweep);
    this.group.add(this.contents);
    if (kind === 'jetfuel') {
      this.jet = new JetFuelSet(o.canLabel);
      this.contents.add(this.jet.group);
    } else {
      this.fat = new BearFatSet();
      this.contents.add(this.fat.group);
    }
    this.contents.scale.setScalar(1.15);
    this.contents.position.y = 0.12;
    this.droplets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 12, 8), this.shellMat, this.ND);
    this.droplets.visible = false;
    this.group.add(this.droplets);
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), this.shellMat);
      this.trailBalls.push(b);
      this.trail.add(b);
    }
    this.group.traverse((o2) => {
      const m = o2 as THREE.Mesh;
      if (m.isMesh) m.castShadow = false;
    });
  }
  setEnv(env: THREE.Texture, k = 1) {
    applyIcEnv(this.group, env, k);
    applyIcEnv(this.trail, env, k);
  }
  /** lay the little bubbles from the thinker's head (from) toward the bubble (to), in the trail's parent space */
  setTrail(from: THREE.Vector3, to: THREE.Vector3) {
    this.trailFrom.copy(from);
    this.trailTo.copy(to);
  }
  update(t: number, p: Partial<BubblePose>) {
    const grow = p.grow ?? 1;
    const pop = p.pop ?? 0;
    const wob = (p.wobble ?? 1) * Math.exp(-grow * 3) * 0 + (p.wobble ?? 0);
    // inflate with a springy overshoot; jiggle a little forever
    const g = grow <= 0 ? 0 : grow >= 1 ? 1 : 1 + Math.exp(-grow * 5) * Math.sin(grow * 14) * -1 + (grow < 1 ? -Math.exp(-grow * 5) * 0 : 0);
    const k = grow <= 0 ? 0 : Math.min(1.08, smooth(grow / 0.6) + 0.08 * Math.sin(grow * Math.PI) * (1 - grow));
    void g;
    const jig = 1 + 0.015 * Math.sin(t * 5.3) + wob * 0.04 * Math.sin(t * 13);
    const burst = pop > 0;
    this.shell.visible = k > 0.001 && pop < 0.04;
    this.shell.scale.set(k * jig, k * (2 - jig), k * jig);
    this.sweep.visible = this.shell.visible;
    this.sweep.scale.copy(this.shell.scale);
    this.sweepMat.uniforms.uA.value = smooth((k - 0.3) / 0.7);
    const ck = p.contents ?? 1;
    this.contents.visible = k > 0.2 && ck > 0.001;
    this.contents.rotation.y = p.spin ?? 0.25 * Math.sin(t * 0.6);
    // contents fall away after a pop
    this.contents.position.y = 0.12 - (burst ? 2.5 * pop * pop : 0);
    const cs = ck >= 1 ? 1 : Math.max(0.0001, 1 - Math.exp(-ck * 6) * Math.cos(ck * 9));
    this.contents.scale.setScalar(1.15 * Math.max(0.0001, k) * cs * (burst ? Math.max(0.0001, 1 - pop) : 1));
    this.droplets.visible = burst && pop < 0.999;
    if (burst) {
      for (let i = 0; i < this.ND; i++) {
        const u = hashN(i * 1.7) * 2 - 1;
        const ph = hashN(i * 3.1) * Math.PI * 2;
        const sn = Math.sqrt(1 - u * u);
        const dir = new THREE.Vector3(Math.cos(ph) * sn, u, Math.sin(ph) * sn);
        const sp = 1 + pop * (1.2 + hashN(i * 5.3) * 1.6);
        const pos = dir.multiplyScalar(sp).add(new THREE.Vector3(0, -pop * pop * 0.8, 0));
        const s = (1 - pop) * (0.4 + hashN(i * 7.9) * 1.1);
        this._m.makeScale(s, s, s).setPosition(pos);
        this.droplets.setMatrixAt(i, this._m);
      }
      this.droplets.instanceMatrix.needsUpdate = true;
    }
    if (this.jet) this.jet.update(t, p.pour ?? 0);
    if (this.fat) this.fat.update(t, p.honey ?? 0, p.salt ?? 0);
    // trail: three little bubbles from the head toward the big one, appearing before it
    const tr = clamp01(grow * 3);
    this.trailBalls.forEach((b, i) => {
      const f = (i + 1) / 4;
      b.position.lerpVectors(this.trailFrom, this.trailTo, f * 0.75);
      const s = (0.05 + 0.05 * i) * smooth(tr * 3 - i) * (burst ? 1 - pop : 1);
      b.scale.setScalar(Math.max(0.0001, s * (1 + 0.04 * Math.sin(t * 6 + i))));
      b.visible = s > 0.002;
    });
  }
}
