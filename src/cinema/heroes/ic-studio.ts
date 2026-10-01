import * as THREE from 'three';
import { IC } from '../songs/icecream/palette.ts';

/**
 * IC STUDIO (No. 05 "Ice Cream", builder C): the candy-chrome commercial's
 * materials and reflections, shared by builder C's heroes (ic-gacha,
 * ic-peacock, ic-knowcare, ic-props) and free for anyone to use.
 *
 * Why: the Cinema's default env (RoomEnvironment) is a grey room. Chrome and
 * lacquer in an ice-cream ad should reflect big white softboxes and pink and
 * mint gel strips, so the reflections themselves carry the palette.
 *
 * ---------------------------------------------------------------- API
 *   studioEnv(renderer, mood?) -> THREE.Texture (a PMREM; cached per renderer + mood)
 *       mood 'day'     the showroom: a big white softbox overhead-left, pink and
 *                      mint gel strips at the sides, a cream bounce card below
 *       mood 'warm'    the pre-chorus kitchen: warm window light, butter bounce
 *       mood 'jungle'  the peacock's clearing: green canopy, one hot sun spot
 *   candy(color, env, o?)    glossy lacquered candy plastic (clearcoat)
 *   jelly(color, env, o?)    translucent candy plastic (transmission; capsules)
 *   chrome(env, o?)          polished chrome (metalness 1)
 *   glass(env, o?)           clear glass (transmission; needs something lit behind it)
 *   satin(color, env, o?)    matte-satin paper / card stock
 *   lin(hex)                 a palette hex as a linear THREE.Color
 *   applyStudioEnv(root, env, k = 1)  give every lit material under root this env
 *                      (sets envMap explicitly: three r186 otherwise forces
 *                      envMapIntensity to 1; docs/07-cinema.md)
 *
 * Every material here gets its envMap explicitly, so envMapIntensity holds.
 */

export type StudioMood = 'day' | 'warm' | 'jungle';

const cache = new WeakMap<THREE.WebGLRenderer, Map<StudioMood, THREE.Texture>>();

export const lin = (hex: string | number) => new THREE.Color(hex as THREE.ColorRepresentation);

function panel(w: number, h: number, color: THREE.Color, k: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(k), side: THREE.DoubleSide }));
  return m;
}

/** a studio reflection map (PMREM), built once per renderer and mood */
export function studioEnv(renderer: THREE.WebGLRenderer, mood: StudioMood = 'day'): THREE.Texture {
  let per = cache.get(renderer);
  if (!per) cache.set(renderer, (per = new Map()));
  const hit = per.get(mood);
  if (hit) return hit;
  const scene = new THREE.Scene();
  // the room: a big inverted sphere with a soft vertical gradient
  const top = mood === 'jungle' ? lin(0x0c2a1a) : mood === 'warm' ? lin(0x3a2a22) : lin(0x1c1620);
  const bot = mood === 'jungle' ? lin(0x050d07) : mood === 'warm' ? lin(0x1a120e) : lin(0x0a070c);
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(20, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uTop: { value: top }, uBot: { value: bot } },
      vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uTop, uBot; varying vec3 vP; void main(){ float h = normalize(vP).y; gl_FragColor = vec4(mix(uBot, uTop, smoothstep(-0.4, 0.8, h)), 1.0); }`,
    }),
  );
  scene.add(room);
  const add = (m: THREE.Mesh, p: [number, number, number]) => {
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  if (mood === 'day') {
    add(panel(12, 7, lin(0xffffff), 3.2), [-7, 12, 6]); // the big overhead softbox
    add(panel(2.5, 16, lin(IC.pink), 2.0), [15, 2, -2]); // pink gel strip, right
    add(panel(2.5, 16, lin(IC.mint), 1.6), [-15, 2, -3]); // mint gel strip, left
    add(panel(10, 3, lin(IC.cream), 0.5), [0, -9, 12]); // cream bounce card below-front
    add(panel(5, 5, lin(0xffffff), 1.2), [6, 5, 15]); // a front fill card
    add(panel(18, 2.5, lin(IC.lilac), 0.5), [0, 4, -18]); // a soft lilac stripe behind
  } else if (mood === 'warm') {
    add(panel(10, 12, lin(0xfff0d8), 4.5), [-12, 6, 6]); // the kitchen window
    add(panel(12, 5, lin(IC.butter), 1.2), [0, -9, 8]); // butter bounce from the counter
    add(panel(3, 12, lin(IC.pink), 1.6), [14, 3, -4]); // a pink practical
    add(panel(8, 4, lin(0xffe2c0), 1.4), [6, 8, 14]); // warm fill
  } else {
    add(panel(6, 6, lin(0xfff2cc), 9), [-4, 16, 3]); // the hot sun spot through the canopy
    add(panel(20, 8, lin(0x2a6a3a), 1.2), [0, 6, -16]); // canopy green behind
    add(panel(20, 6, lin(0x1c4a28), 0.9), [12, 2, 10]); // foliage bounce
    add(panel(4, 10, lin(IC.mint), 1.0), [-15, 3, -2]);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(scene, 0.03).texture;
  pm.dispose();
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    (m.material as THREE.Material | undefined)?.dispose?.();
  });
  per.set(mood, tex);
  return tex;
}

export interface MatOpts {
  roughness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  env?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  side?: THREE.Side;
}

/** glossy lacquered candy plastic */
export function candy(color: THREE.ColorRepresentation, env: THREE.Texture, o: MatOpts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    roughness: o.roughness ?? 0.32,
    metalness: 0,
    clearcoat: o.clearcoat ?? 1,
    clearcoatRoughness: o.clearcoatRoughness ?? 0.05,
    envMap: env,
    envMapIntensity: o.env ?? 1,
    emissive: new THREE.Color(o.emissive ?? 0x000000),
    emissiveIntensity: o.emissiveIntensity ?? 1,
    side: o.side ?? THREE.FrontSide,
  });
}

/** translucent candy plastic (capsule tops, jelly) */
export function jelly(color: THREE.ColorRepresentation, env: THREE.Texture, o: MatOpts & { transmission?: number; thickness?: number } = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    roughness: o.roughness ?? 0.12,
    metalness: 0,
    transmission: o.transmission ?? 0.85,
    thickness: o.thickness ?? 0.02,
    ior: 1.46,
    attenuationColor: new THREE.Color(color),
    attenuationDistance: 0.05,
    clearcoat: o.clearcoat ?? 1,
    clearcoatRoughness: 0.04,
    envMap: env,
    envMapIntensity: o.env ?? 1,
    side: o.side ?? THREE.FrontSide,
  });
}

/** polished chrome */
export function chrome(env: THREE.Texture, o: MatOpts & { color?: THREE.ColorRepresentation } = {}) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(o.color ?? 0xf1f3f7),
    metalness: 1,
    roughness: o.roughness ?? 0.07,
    envMap: env,
    envMapIntensity: o.env ?? 1.2,
  });
}

/** clear glass (a transmissive physical material; put something lit behind it) */
export function glass(env: THREE.Texture, o: MatOpts & { thickness?: number; tint?: THREE.ColorRepresentation } = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(o.tint ?? 0xffffff),
    metalness: 0,
    roughness: o.roughness ?? 0.02,
    transmission: 1,
    thickness: o.thickness ?? 0.01,
    ior: 1.5,
    specularIntensity: 1,
    clearcoat: 0,
    envMap: env,
    envMapIntensity: o.env ?? 1.4,
    side: o.side ?? THREE.FrontSide,
    transparent: false,
  });
}

/** satin card stock / paper */
export function satin(color: THREE.ColorRepresentation, env: THREE.Texture, o: MatOpts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    roughness: o.roughness ?? 0.62,
    metalness: 0,
    sheen: 0.4,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xffffff),
    envMap: env,
    envMapIntensity: o.env ?? 0.35,
    side: o.side ?? THREE.FrontSide,
  });
}

/** give every lit material under root this env map (and scale its envMapIntensity by k) */
export function applyStudioEnv(root: THREE.Object3D, env: THREE.Texture, k = 1) {
  root.traverse((o) => {
    const mm = (o as THREE.Mesh).material;
    if (!mm) return;
    for (const m of Array.isArray(mm) ? mm : [mm]) {
      const s = m as THREE.MeshStandardMaterial;
      if (!('envMapIntensity' in s) || (s as unknown as THREE.ShaderMaterial).isShaderMaterial) continue;
      if (s.envMap !== env) {
        s.envMap = env;
        s.envMapIntensity = (s.envMapIntensity ?? 1) * k;
        s.needsUpdate = true;
      }
    }
  });
}

// ---------------------------------------------------------------- printed labels (canvas textures drawn at setup)
/** canvas font families for printed labels (loaded from the repo's static TTFs) */
export const CF = { display: 'ICDisplay', display7: 'ICDisplay7', mono: 'ICMono', monoLight: 'ICMonoLight', serif: 'ICSerif', serifIt: 'ICSerifIt', serifBold: 'ICSerifBold', sans: 'ICSans', sansBlack: 'ICSansBlack' } as const;
const FONT_FILES: Record<string, string> = {
  ICDisplay: '/fonts/static/BigShoulders-900.ttf',
  ICDisplay7: '/fonts/static/BigShoulders-700.ttf',
  ICMono: '/fonts/static/MartianMono-500.ttf',
  ICMonoLight: '/fonts/static/MartianMono-300.ttf',
  ICSerif: '/fonts/static/Fraunces-300.ttf',
  ICSerifIt: '/fonts/static/Fraunces-300i.ttf',
  ICSerifBold: '/fonts/static/Fraunces-700.ttf',
  ICSans: '/fonts/static/InterTight-500.ttf',
  ICSansBlack: '/fonts/static/InterTight-800.ttf',
};
let fontsP: Promise<void> | null = null;
/** load the label fonts once (await before drawing a label) */
export function loadCanvasFonts() {
  if (!fontsP)
    fontsP = Promise.all(
      Object.entries(FONT_FILES).map(async ([fam, url]) => {
        const f = new FontFace(fam, `url(${url})`);
        document.fonts.add(await f.load());
      }),
    ).then(() => undefined);
  return fontsP;
}

/** a label texture: draw(c, w, h) paints a w x h canvas (sRGB, mipmapped, anisotropic) */
export async function labelTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, renderer?: THREE.WebGLRenderer) {
  await loadCanvasFonts();
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c, w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** fit text into maxW by shrinking the font size (returns the size used) */
export function fitFont(c: CanvasRenderingContext2D, text: string, family: string, size: number, maxW: number, weight = '') {
  let s = size;
  for (let i = 0; i < 30; i++) {
    c.font = `${weight} ${s}px ${family}`.trim();
    if (c.measureText(text).width <= maxW) break;
    s *= 0.94;
  }
  return s;
}
