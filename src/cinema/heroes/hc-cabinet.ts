import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HC } from '../songs/hopes/palette.ts';
import { CABINET } from '../songs/hopes/copy.ts';
import { loadFonts } from '../../motion/fonts.ts';

/**
 * ITS FAVOURITE THINGS (No. 07 "Hopes and Copes", builder C; reused by builder
 * E in the final chorus). A tall glass-fronted Victorian display cabinet that
 * stands behind THE MACHINE door: ebonised mahogany, brass trim, a gold-leaf
 * frieze, glass doors and glass shelves, deep blue velvet behind. On the
 * shelves, each on a turned ebony plinth, the
 * strange beautiful things the machine would rather make (crystal lattice,
 * a perfect cube balanced on its corner, a star probe, a levitating mirror
 * sphere, an endless knot, a geodesic shell, 100 watts of cubes, a wrapped
 * star, a fractal, a spiral, a grown crystal), lit from within in Cherenkov
 * blue: alien, calm, not robots, not menacing. One plinth on the middle shelf
 * (second from the left) stands EMPTY, its one brass label `HUMANITY · not selected`
 * (book: "We would not be its favorite things, among all things it could create").
 *
 * Words: copy.ts CABINET (labels are drawn at setup: reload to see edits).
 *
 * Units: metres. The cabinet's group origin is on the floor at the centre of
 * its footprint; +y is up, +z is the glass front (face the camera down -z).
 * Default overall height 2.0 m (crest included), 1.2 m wide, 0.46 m deep.
 *
 * ---------------------------------------------------------------- API
 *   const cab = new Cabinet({ env: cin.envMap,
 *     height?: number,           // overall height in metres (2.0); everything scales with it
 *     lights?: boolean,          // blue point lights inside each shelf (true); they light the velvet,
 *                                //   the glass and anything just in front of the cabinet
 *     labels?: typeof CABINET,   // override the words (default: copy.ts CABINET)
 *   });
 *   await cab.ready;             // labels drawn (fonts loaded); geometry exists immediately
 *   group.add(cab.group); cab.group.position.set(x, floorY, z); cab.group.rotation.y = ...
 *   cab.update({                 // every sub-frame, a pure function of these params
 *     t,                         // seconds: idle motion (objects turn, hover, pulse; pure functions of t)
 *     glow?: number,             // 0..1 the objects' Cherenkov light and the shelf lights (1)
 *     lit?: number,              // 0..1 a reveal: the shelves light up from the bottom shelf to the top
 *                                //   (1 = all lit; 0 = all dark; fractional = the sweep in progress)
 *     open?: number,             // 0..1 the two glass doors fold open (bi-fold, DOORS: 0 shut, 1 folded back
 *                                //   at the sides, reaching at most half a door's width forward)
 *     empty?: number,            // 0..1 a pale spotlight on the empty HUMANITY plinth; its label brightens
 *     flash?: number,            // 0..1 an extra burst of light (a hit on a word)
 *     frost?: number,            // 0..1 the glass doors' reflections (1); lower it for a clean look through
 *   });
 *   cab.emptyWorld()             // world point: the top centre of the empty plinth (camera target, HUD)
 *   cab.beamWorld()              // the museum spot's lamp and aim (world), null before build
 *   cab.emptyLabelWorld()        // world point: the centre of the HUMANITY label plate
 *   cab.doorsWorld()             // [left, right] world boxes of the doors at the current open
 *   cab.itemWorld(id)            // world point: the centre of one object (id: an ItemId, e.g. 'sphere')
 *   cab.headerWorld()            // world point: the centre of the gold-leaf header
 *   cab.centreWorld()            // world point: the middle of the glass front
 *   cab.size                     // { w, h, d } in metres at the chosen height
 *   cab.slots                    // [{ id, shelf, x }] in shelf order (id 'empty' for the empty one)
 *
 * Look notes: the objects are emissive (they bloom in the HDR pipeline); the
 * wood, brass and chrome take cin.envMap for their reflections; the glass is a
 * fresnel shader with soft streaks (no transmission pass), so put light BEHIND
 * it (the shelves) and it reads as glass. For a frontal close-up on the empty
 * plinth, open the doors (open: 1) or drop frost so reflections don't veil it.
 */

export interface CabinetOpts {
  env: THREE.Texture;
  height?: number;
  lights?: boolean;
  labels?: typeof CABINET;
}

export interface CabinetParams {
  t: number;
  glow?: number;
  lit?: number;
  open?: number;
  empty?: number;
  /** 0..1 the museum spot on the empty plinth (final B, BEAM): a warm gallery spot through the empty place, the
   *  plinth's shadow on the velvet and an empty lit pool over it, a faint shaft in the dust */
  beam?: number;
  flash?: number;
  frost?: number;
}

export type ItemId = 'lattice' | 'cube' | 'probe' | 'sphere' | 'knot' | 'shell' | 'cubes' | 'star' | 'fractal' | 'spiral' | 'crystal';

/** layout at the reference height (2.0 m); the body group is scaled for other heights */
const L = {
  H: 2.0,
  W: 1.2,
  D: 0.46,
  baseTop: 0.34,
  caseBot: 0.37,
  caseTop: 1.74,
  friezeTop: 1.84,
  corniceTop: 1.9,
  side: 0.05,
  /** glass shelf tops (the case floor is caseBot): three tall compartments */
  shelves: [0.83, 1.29],
  /** four plinths per shelf, clear of the doors' meeting stiles at x = 0 */
  slotX: [-0.405, -0.14, 0.14, 0.405],
  /** objects are modelled ~0.1–0.2 m; this scales them up to fill the tall compartments */
  thingScale: 1.25,
  plinthH: 0.066,
};

/**
 * DOORS: each glass door folds in two as it opens (a bi-fold). Its outer leaf turns out on the carcass hinges; its
 * inner leaf (the handle's) folds back on hinges at the two leaves' back faces, its free edge running along the case
 * front in a brass track under the frieze, so the pair ends folded back at the case's side. Sweep 7: hung whole, a
 * 0.58 m door swept 0.58 m forward, but the cabinet stands 0.38 m behind the office's back wall (v4-set
 * PLACE.cabinet), so in chorus D the doors swung through the wall and the MACHINE door's leaf; folded, a door reaches
 * at most half its width forward (0.28 m at 1.95 m). swing = the outer leaf's turn at open 1 (degrees; the inner leaf
 * turns back by twice that, so short of 90 the pair stands in a slim V, never flat face to face); T = a leaf's
 * thickness; gap = the slit each side of the fold line between the two leaves' stiles; track = the brass track's
 * height (it sits just above the leaves' top rails)
 */
const DOORS = { swing: 86, T: 0.022, gap: 0.002, track: 0.008 };

/** light levels (multiplied by glow): the blue shelf lights, the velvet's own faint glow, the empty plinth's spot */
const LIGHT = { shelf: 0.32, velvet: 0.015, spot: 0.35 };
/**
 * BEAM: the empty plinth's museum spot (final B, `beam`): a warm gallery spot in the machine's dark room, in front of
 * the open case, a little above and left, aimed across the empty place where a thing would stand to the velvet behind.
 * It catches the plinth's top and brass, throws the plinth's shadow back onto the velvet, and lights an empty pool on
 * the velvet over it, where nothing's shadow falls; a faint shaft shows it in the dust over the plinth. The label stays
 * below the cone (lit, it washed out). Body-local metres (2 m cabinet): from = the lamp relative to the empty plinth's
 * top (x right, y up; z out of the glass from the case's centre); aimH = where it meets the back velvet, over the plinth
 * top; angle (rad) and penumbra its cone; power = its intensity (x beam); color warm, the one warm light in the
 * machine's blue case; shaft = the shaft's opacity (x beam); cut = the framing shutter's bottom edge (degrees below
 * the horizontal, from the lamp: the plinth's front edge is ~25.2°, the label's top ~28°), soft = its edge's blur
 * (degrees)
 */
const BEAM = { from: { x: -0.08, y: 0.22, z: 0.5 }, aimH: -0.02, angle: 0.24, penumbra: 0.55, power: 16, color: new THREE.Color(1.0, 0.84, 0.66), shaft: 0.08, cut: 26.3, soft: 0.6 };
/**
 * VELVET: the case's lining, real velvet: a pile with sheen (the nap's soft bright flanks where light or the eye grazes
 * it) and the back hung in soft vertical folds. sheen colour, sheenRoughness; fold depth (m), the folds' widths (m)
 */
const VELVET = { sheen: new THREE.Color(0.3, 0.38, 0.78), sheenRough: 0.42, fold: 0.013, widths: [0.071, 0.043, 0.113] };

/** shelf-by-shelf from the bottom, left to right; 'empty' = humanity's plinth */
const ORDER: (ItemId | 'empty')[][] = [
  ['lattice', 'cubes', 'probe', 'knot'],
  ['crystal', 'empty', 'sphere', 'cube'],
  ['spiral', 'star', 'shell', 'fractal'],
];

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

// ---------------------------------------------------------------- textures
/** the cabinet's mahogany: long grain along v (exported: the orrery's turned stand in v4 uses it too) */
export function woodTexture(): THREE.CanvasTexture {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#2a120b';
  c.fillRect(0, 0, S, S);
  // long grain lines running along v, with slow waves and knots of tone
  for (let i = 0; i < 260; i++) {
    const x0 = h1(i * 3.1) * S;
    const w = 0.6 + h1(i * 7.7) * 2.2;
    const a = 0.05 + h1(i * 1.3) * 0.16;
    const dark = h1(i * 9.1) > 0.45;
    c.strokeStyle = dark ? `rgba(8,3,2,${a * 1.6})` : `rgba(120,52,28,${a})`;
    c.lineWidth = w;
    c.beginPath();
    for (let y = -8; y <= S + 8; y += 8) {
      const x = x0 + Math.sin(y * 0.011 + i) * 6 + Math.sin(y * 0.041 + i * 2.3) * 1.6;
      if (y < 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  // lacquer depth: a soft vertical sheen variation
  const g = c.createLinearGradient(0, 0, S, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.18)');
  g.addColorStop(0.5, 'rgba(255,140,80,0.04)');
  g.addColorStop(1, 'rgba(0,0,0,0.18)');
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** the velvet's pile: deep blue, crushed in soft patches (lighter where the nap lies flat, darker where it stands), a
 *  fine fibre grain running down the cloth, and the pile's grain noise; it tiles */
function velvetTexture(): THREE.CanvasTexture {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#0b1230';
  c.fillRect(0, 0, S, S);
  // crushed patches, drawn wrapped so the tile repeats
  for (let i = 0; i < 70; i++) {
    const x = h1(i * 2.31 + 0.5) * S;
    const y = h1(i * 4.77 + 1.5) * S;
    const r = 24 + h1(i * 6.13) * 80;
    const light = h1(i * 8.37) > 0.5;
    for (const dx of [-S, 0, S])
      for (const dy of [-S, 0, S]) {
        const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        g.addColorStop(0, light ? 'rgba(70,92,180,0.13)' : 'rgba(0,0,6,0.22)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g;
        c.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
      }
  }
  // fibre grain: short strokes down the cloth
  for (let i = 0; i < 5000; i++) {
    const x = h1(i * 1.91 + 3) * S;
    const y = h1(i * 3.07 + 7) * S;
    const l = 3 + h1(i * 5.3) * 9;
    c.strokeStyle = h1(i * 7.1) > 0.5 ? `rgba(90,110,200,${0.04 + 0.06 * h1(i * 2.2)})` : `rgba(0,0,8,${0.06 + 0.08 * h1(i * 4.4)})`;
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (h1(i * 9.9) - 0.5) * 1.2, y + l);
    c.stroke();
  }
  const img = c.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i++) {
    const n = (h1(i * 0.73) - 0.5) * 12;
    img.data[i * 4] = Math.max(0, img.data[i * 4] + n * 0.4);
    img.data[i * 4 + 1] = Math.max(0, img.data[i * 4 + 1] + n * 0.6);
    img.data[i * 4 + 2] = Math.max(0, img.data[i * 4 + 2] + n);
  }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** the engraved brass plate on the empty plinth: the name cut in and filled dark, the note inked on, a bevelled edge */
function plateTexture(name: string, note: string, w = 1024, h = 300): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#8a6a2c');
  g.addColorStop(0.35, '#e2c27a');
  g.addColorStop(0.55, '#b89048');
  g.addColorStop(1, '#6e521f');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  // brushed lines
  for (let i = 0; i < 220; i++) {
    c.strokeStyle = `rgba(${h1(i) > 0.5 ? '255,240,200' : '60,40,10'},${0.04 + h1(i * 3.3) * 0.06})`;
    c.lineWidth = 1;
    const y = h1(i * 5.1) * h;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y + (h1(i * 2.2) - 0.5) * 4);
    c.stroke();
  }
  // bevel and an engraved border rule
  c.strokeStyle = 'rgba(40,25,5,0.85)';
  c.lineWidth = 10;
  c.strokeRect(5, 5, w - 10, h - 10);
  c.strokeStyle = 'rgba(255,236,180,0.5)';
  c.lineWidth = 3;
  c.strokeRect(14, 14, w - 28, h - 28);
  c.strokeStyle = 'rgba(40,25,5,0.7)';
  c.lineWidth = 3;
  c.strokeRect(26, 26, w - 52, h - 52);
  // (sweep 8: a sturdy face: Fraunces' hairline crossbars left the H two bars, IIUMANITY)
  const cut = (txt: string, y: number, px: number, font: string) => {
    c.font = `${font} ${px}px "Big Shoulders Display"`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let s = px;
    while (c.measureText(txt).width > w - 110 && s > 20) {
      s -= 4;
      c.font = `${font} ${s}px "Big Shoulders Display"`;
    }
    // highlight below-right, cut dark on top (an engraved groove)
    c.fillStyle = 'rgba(255,236,190,0.55)';
    c.fillText(txt, w / 2 + 2, y + 3);
    c.fillStyle = '#0c0702';
    c.fillText(txt, w / 2, y);
  };
  cut(name, h * 0.4, 150, '900');
  // the note is inked on in the debunker's vermilion, like a verdict
  c.font = `italic 600 78px "Fraunces"`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#7E1208';
  c.fillText(note, w / 2, h * 0.76);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** the gold-leaf header on the frieze: letters gilded on black lacquer */
function headerTexture(txt: string): THREE.CanvasTexture {
  const w = 2048;
  const h = 200;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#0a0605';
  c.fillRect(0, 0, w, h);
  c.font = '600 132px "Fraunces"';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '14px';
  let s = 132;
  while (c.measureText(txt).width > w - 180 && s > 40) {
    s -= 4;
    c.font = `600 ${s}px "Fraunces"`;
  }
  const g = c.createLinearGradient(0, h * 0.2, 0, h * 0.8);
  g.addColorStop(0, '#fff1c2');
  g.addColorStop(0.45, '#d8b25a');
  g.addColorStop(0.55, '#a87c2e');
  g.addColorStop(1, '#f2d58c');
  c.fillStyle = 'rgba(0,0,0,0.6)';
  c.fillText(txt, w / 2 + 3, h / 2 + 4);
  c.fillStyle = g;
  c.fillText(txt, w / 2, h / 2);
  // fleurons either side
  c.fillStyle = '#c9a45c';
  for (const sx of [-1, 1]) {
    const x = w / 2 + sx * (c.measureText(txt).width / 2 + 60);
    c.beginPath();
    c.moveTo(x - 18, h / 2);
    c.lineTo(x, h / 2 - 14);
    c.lineTo(x + 18, h / 2);
    c.lineTo(x, h / 2 + 14);
    c.closePath();
    c.fill();
  }
  // thin gilt rules
  c.fillRect(60, 22, w - 120, 4);
  c.fillRect(60, h - 26, w - 120, 4);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------- materials
function glassMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uFrost: { value: 1 }, uTint: { value: new THREE.Color(0x9fb8c8) }, uGlow: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFrost, uGlow; uniform vec3 uTint;
      varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float c = abs(dot(n, v));
        float fres = 0.04 + 0.96 * pow(max(1.0 - c, 0.0), 5.0);
        // two soft diagonal streaks of reflected room light, and a slow vertical sheen
        float d = vUv.x * 0.8 + vUv.y * 0.6;
        float streak = exp(-pow((d - 0.42) * 22.0, 2.0)) * 0.55 + exp(-pow((d - 0.53) * 60.0, 2.0)) * 0.35;
        float sheen = 0.25 + 0.75 * smoothstep(0.0, 1.0, vUv.y);
        vec3 refl = uTint * (fres * 1.6 + streak * 0.11 * sheen) * uFrost;
        // the edge of a pane catches the light inside (a faint blue line)
        float edge = 1.0 - smoothstep(0.0, 0.012, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
        refl += vec3(0.24, 0.42, 1.0) * edge * 0.06 * uGlow;
        float a = clamp(0.03 + fres * 0.5 + streak * 0.06 * uFrost + edge * 0.08, 0.0, 0.85);
        gl_FragColor = vec4(refl / max(a, 1e-3), a);
      }`,
  });
}

// ---------------------------------------------------------------- the things
/** one of the machine's favourite things (also the prize-winners at v3 D's show, v3-pets.ts Podium) */
export interface Thing {
  id: ItemId;
  obj: THREE.Object3D;
  /** emissive materials whose colour follows glow */
  glows: { m: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial; base: THREE.Color; prop: 'color' | 'emissive' }[];
  tick(t: number): void;
  /** height of the object's centre above the plinth top */
  cy: number;
}

const CH = new THREE.Color(HC.cherenkov);
const hot = (k: number, mix = 0) => CH.clone().lerp(new THREE.Color(1, 1, 1), mix).multiplyScalar(k);

function basic(col: THREE.Color) {
  return new THREE.MeshBasicMaterial({ color: col.clone(), toneMapped: false });
}

function darkGlass(env: THREE.Texture, emissive = 0.15) {
  return new THREE.MeshStandardMaterial({
    color: 0x0a1430,
    metalness: 0.85,
    roughness: 0.06,
    envMap: env,
    envMapIntensity: 1.1,
    emissive: CH.clone(),
    emissiveIntensity: emissive,
  });
}

export function makeThing(id: ItemId, env: THREE.Texture, seed: number): Thing {
  const g = new THREE.Group();
  const glows: Thing['glows'] = [];
  const glowB = (col: THREE.Color) => {
    const m = basic(col);
    glows.push({ m, base: col.clone(), prop: 'color' });
    return m;
  };
  const glowS = (m: THREE.MeshStandardMaterial) => {
    glows.push({ m, base: m.emissive.clone(), prop: 'emissive' });
    return m;
  };
  let tick: (t: number) => void = () => {};
  let cy = 0.08;
  switch (id) {
    case 'lattice': {
      // a 4×4×4 crystal lattice of light, nodes and struts, turning on its diagonal
      const n = 4;
      const sp = 0.03;
      const o = ((n - 1) * sp) / 2;
      const nodes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0055, 12, 8), glowB(hot(3.2, 0.5)), n * n * n);
      const strutGeo = new THREE.CylinderGeometry(0.0012, 0.0012, sp, 6);
      const struts = new THREE.InstancedMesh(strutGeo, glowB(hot(1.4, 0.1)), 3 * n * n * (n - 1));
      const m = new THREE.Matrix4();
      let k = 0;
      let s = 0;
      const q = new THREE.Quaternion();
      const axes = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
          for (let l = 0; l < n; l++) {
            const p = V(i * sp - o, j * sp - o, l * sp - o);
            nodes.setMatrixAt(k++, m.makeTranslation(p.x, p.y, p.z));
            axes.forEach((ax, a) => {
              const idx = [i, j, l][a];
              if (idx >= n - 1) return;
              q.setFromUnitVectors(V(0, 1, 0), ax);
              const c = p.clone().addScaledVector(ax, sp / 2);
              struts.setMatrixAt(s++, m.compose(c, q, V(1, 1, 1)));
            });
          }
      const inner = new THREE.Group();
      inner.add(nodes, struts);
      inner.rotation.set(Math.atan(1 / Math.SQRT2), 0, Math.PI / 4);
      g.add(inner);
      cy = 0.085;
      tick = (t) => {
        g.rotation.y = t * 0.25 + seed;
      };
      break;
    }
    case 'cube': {
      // a perfect mirrored cube balanced on one corner, a light inside, its edges lit
      const S = 0.085;
      const cube = new THREE.Mesh(new THREE.BoxGeometry(S, S, S), darkGlass(env, 0.06));
      const core = new THREE.Mesh(new THREE.BoxGeometry(S * 0.42, S * 0.42, S * 0.42), glowB(hot(4.0, 0.6)));
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(S * 1.002, S * 1.002, S * 1.002)), new THREE.LineBasicMaterial({ color: hot(2.4, 0.3), toneMapped: false }));
      glows.push({ m: edges.material as unknown as THREE.MeshBasicMaterial, base: hot(2.4, 0.3), prop: 'color' });
      const inner = new THREE.Group();
      inner.add(cube, core, edges);
      inner.rotation.set(Math.atan(1 / Math.SQRT2), 0, Math.PI / 4);
      g.add(inner);
      cy = (S * Math.sqrt(3)) / 2 + 0.004;
      tick = (t) => {
        g.rotation.y = t * 0.18 + seed;
      };
      break;
    }
    case 'probe': {
      // a sleek star probe: a turned spindle, three fins, a glowing drive ring, standing in a cradle
      const prof: THREE.Vector2[] = [];
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const r = 0.021 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 0.7) * (1 - 0.25 * u);
        prof.push(new THREE.Vector2(Math.max(r, 0.0004), u * 0.2));
      }
      const body = new THREE.Mesh(
        new THREE.LatheGeometry(prof, 48),
        new THREE.MeshStandardMaterial({ color: 0xc8d4e8, metalness: 1, roughness: 0.12, envMap: env, envMapIntensity: 1.2 }),
      );
      body.position.y = -0.1;
      g.add(body);
      const finGeo = new THREE.BoxGeometry(0.0016, 0.05, 0.022);
      finGeo.translate(0, 0, 0.026);
      const finMat = new THREE.MeshStandardMaterial({ color: 0x8090b0, metalness: 1, roughness: 0.2, envMap: env });
      for (let k = 0; k < 3; k++) {
        const f = new THREE.Mesh(finGeo, finMat);
        f.rotation.y = (k * Math.PI * 2) / 3;
        f.position.y = -0.065;
        g.add(f);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0205, 0.0022, 8, 48), glowB(hot(3.6, 0.4)));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.03;
      g.add(ring);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.003, 10, 8), glowB(hot(5, 0.8)));
      tip.position.y = 0.1;
      g.add(tip);
      cy = 0.104;
      tick = (t) => {
        g.rotation.y = t * 0.3 + seed;
        g.position.y = Math.sin(t * 1.1 + seed) * 0.002;
      };
      break;
    }
    case 'sphere': {
      // a perfect mirror sphere, levitating a hand's breadth above its plinth
      const sph = new THREE.Mesh(
        new THREE.SphereGeometry(0.052, 64, 48),
        new THREE.MeshStandardMaterial({ color: 0xdfe8ff, metalness: 1, roughness: 0.02, envMap: env, envMapIntensity: 1.5, emissive: CH.clone(), emissiveIntensity: 0.05 }),
      );
      glowS(sph.material as THREE.MeshStandardMaterial);
      g.add(sph);
      // a thin ring of light under it, where it floats
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0012, 6, 64), glowB(hot(2.4, 0.2)));
      halo.rotation.x = Math.PI / 2;
      halo.position.y = -0.075;
      g.add(halo);
      cy = 0.105;
      tick = (t) => {
        sph.position.y = Math.sin(t * 0.9 + seed) * 0.006;
        halo.scale.setScalar(1 + Math.sin(t * 0.9 + seed) * 0.08);
      };
      break;
    }
    case 'knot': {
      // an endless knot of light: a (3,7) torus knot with a pulse running along it
      const geo = new THREE.TorusKnotGeometry(0.044, 0.0042, 400, 12, 3, 7);
      const mat = new THREE.ShaderMaterial({
        uniforms: { uT: { value: 0 }, uGlow: { value: 1 }, uCol: { value: CH.clone() } },
        vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vW;
          void main(){ vUv = uv; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
        fragmentShader: /* glsl */ `uniform float uT, uGlow; uniform vec3 uCol; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
          void main(){
            float p = fract(vUv.x * 3.0 - uT * 0.12);
            float pulse = exp(-pow((p - 0.5) * 9.0, 2.0));
            vec3 v = normalize(cameraPosition - vW);
            float rim = pow(max(1.0 - abs(dot(normalize(vN), v)), 0.0), 2.0);
            vec3 c = uCol * (1.0 + 2.6 * pulse + 1.2 * rim) + vec3(1.0) * pulse * 1.6;
            gl_FragColor = vec4(c * uGlow, 1.0);
          }`,
      });
      const knot = new THREE.Mesh(geo, mat);
      g.add(knot);
      cy = 0.07;
      tick = (t) => {
        mat.uniforms.uT.value = t;
        knot.rotation.set(0.4, t * 0.22 + seed, 0.2);
      };
      (g.userData as { shader?: THREE.ShaderMaterial }).shader = mat;
      break;
    }
    case 'shell': {
      // a geodesic shell: struts and nodes of an icosphere, a white core inside
      const ico = new THREE.IcosahedronGeometry(0.058, 1);
      const pos = ico.getAttribute('position');
      const pts: THREE.Vector3[] = [];
      const key = (v: THREE.Vector3) => `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`;
      const idx = new Map<string, number>();
      const tri: number[] = [];
      for (let i = 0; i < pos.count; i++) {
        const v = V(pos.getX(i), pos.getY(i), pos.getZ(i));
        const k = key(v);
        if (!idx.has(k)) {
          idx.set(k, pts.length);
          pts.push(v);
        }
        tri.push(idx.get(k)!);
      }
      const edges = new Set<string>();
      for (let i = 0; i < tri.length; i += 3)
        for (const [a, b] of [
          [tri[i], tri[i + 1]],
          [tri[i + 1], tri[i + 2]],
          [tri[i + 2], tri[i]],
        ])
          edges.add(a < b ? `${a}-${b}` : `${b}-${a}`);
      const strut = new THREE.CylinderGeometry(0.0011, 0.0011, 1, 5);
      const struts = new THREE.InstancedMesh(strut, glowB(hot(1.6, 0.15)), edges.size);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      let s = 0;
      for (const e of edges) {
        const [a, b] = e.split('-').map(Number);
        const d = pts[b].clone().sub(pts[a]);
        q.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
        struts.setMatrixAt(s++, m.compose(pts[a].clone().addScaledVector(d, 0.5), q, V(1, d.length(), 1)));
      }
      const nodes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0034, 8, 6), glowB(hot(3, 0.5)), pts.length);
      pts.forEach((p, i) => nodes.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.014, 2), glowB(hot(5, 0.85)));
      g.add(struts, nodes, core);
      cy = 0.068;
      tick = (t) => {
        g.rotation.set(0.3, t * 0.2 + seed, 0);
        core.scale.setScalar(1 + 0.12 * Math.sin(t * 2.1 + seed));
      };
      break;
    }
    case 'cubes': {
      // what it makes with 100 watts: a neat block of identical little cubes, each lit
      const n = 5;
      const sz = 0.012;
      const gap = 0.0155;
      const box = new THREE.InstancedMesh(new THREE.BoxGeometry(sz, sz, sz), darkGlass(env, 0.4), n * n * n);
      glowS(box.material as THREE.MeshStandardMaterial);
      const m = new THREE.Matrix4();
      let k = 0;
      const o = ((n - 1) * gap) / 2;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let l = 0; l < n; l++) box.setMatrixAt(k++, m.makeTranslation(i * gap - o, j * gap - o, l * gap - o));
      g.add(box);
      const core = new THREE.Mesh(new THREE.BoxGeometry(gap * 3.4, gap * 3.4, gap * 3.4), glowB(hot(2.2, 0.4)));
      g.add(core);
      cy = o + sz / 2 + 0.002;
      tick = (t) => {
        g.rotation.y = 0.5 + Math.sin(t * 0.2 + seed) * 0.15;
      };
      break;
    }
    case 'star': {
      // a star, wrapped: a white-hot little sun inside rings of collector panels
      const sun = new THREE.Mesh(new THREE.SphereGeometry(0.016, 32, 24), glowB(hot(7, 0.9)));
      g.add(sun);
      const N = 3;
      const per = 70;
      const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(0.007, 0.0007, 0.004), darkGlass(env, 0.9), N * per);
      glowS(panels.material as THREE.MeshStandardMaterial);
      g.add(panels);
      const rings = Array.from({ length: N }, (_, r) => ({ rad: 0.034 + r * 0.012, tilt: V(0.5 + r * 0.7, r * 1.3, 0.2 * r), sp: 0.5 - r * 0.12 }));
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      cy = 0.075;
      tick = (t) => {
        let k = 0;
        for (const r of rings) {
          e.set(r.tilt.x, r.tilt.y, r.tilt.z);
          const rq = new THREE.Quaternion().setFromEuler(e);
          for (let i = 0; i < per; i++) {
            const a = (i / per) * Math.PI * 2 + t * r.sp + seed;
            const p = V(Math.cos(a) * r.rad, 0, Math.sin(a) * r.rad).applyQuaternion(rq);
            q.setFromAxisAngle(V(0, 1, 0), -a).premultiply(rq);
            panels.setMatrixAt(k++, m.compose(p, q, V(1, 1, 1)));
          }
        }
        panels.instanceMatrix.needsUpdate = true;
      };
      break;
    }
    case 'fractal': {
      // a level-2 Menger sponge in dark glass, lit from inside
      const cells: THREE.Vector3[] = [];
      const rec = (c: THREE.Vector3, s: number, d: number) => {
        if (d === 0) {
          cells.push(c);
          return;
        }
        const s3 = s / 3;
        for (let i = -1; i <= 1; i++)
          for (let j = -1; j <= 1; j++)
            for (let k = -1; k <= 1; k++) {
              if ((i === 0 ? 1 : 0) + (j === 0 ? 1 : 0) + (k === 0 ? 1 : 0) >= 2) continue;
              rec(V(c.x + i * s3, c.y + j * s3, c.z + k * s3), s3, d - 1);
            }
      };
      const S = 0.1;
      rec(V(0, 0, 0), S, 2);
      const cs = S / 9;
      const box = new THREE.InstancedMesh(new THREE.BoxGeometry(cs * 0.98, cs * 0.98, cs * 0.98), darkGlass(env, 0.12), cells.length);
      const m = new THREE.Matrix4();
      cells.forEach((c, i) => box.setMatrixAt(i, m.makeTranslation(c.x, c.y, c.z)));
      const core = new THREE.Mesh(new THREE.BoxGeometry(S * 0.33, S * 0.33, S * 0.33), glowB(hot(4.5, 0.7)));
      g.add(box, core);
      cy = S / 2 + 0.003;
      tick = (t) => {
        g.rotation.y = t * 0.12 + seed;
      };
      break;
    }
    case 'spiral': {
      // spiral No. 7: a phyllotaxis tower, 220 beads of light on the golden angle
      const n = 150;
      const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.003, 8, 6), glowB(hot(2.0, 0.08)), n);
      const m = new THREE.Matrix4();
      const GA = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i++) {
        const u = i / n;
        const r = 0.012 + 0.038 * Math.sqrt(1 - u);
        const a = i * GA;
        beads.setMatrixAt(i, m.makeTranslation(Math.cos(a) * r, u * 0.17 - 0.085, Math.sin(a) * r));
      }
      g.add(beads);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.17, 6), glowB(hot(4, 0.8)));
      g.add(stem);
      cy = 0.09;
      tick = (t) => {
        g.rotation.y = -t * 0.35 + seed;
      };
      break;
    }
    case 'crystal': {
      // a grown crystal: a cluster of hexagonal prisms with pointed tips
      const geos: THREE.BufferGeometry[] = [];
      const m = new THREE.Matrix4();
      for (let k = 0; k < 9; k++) {
        const len = 0.05 + h1(k * 3.7 + seed) * 0.08;
        const r = 0.006 + h1(k * 1.9) * 0.008;
        const prism = new THREE.CylinderGeometry(r, r, len, 6, 1);
        const cap = new THREE.ConeGeometry(r, r * 2.4, 6);
        cap.translate(0, len / 2 + r * 1.2, 0);
        const one = mergeGeometries([prism.toNonIndexed(), cap.toNonIndexed()])!;
        one.translate(0, len / 2, 0);
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((h1(k * 5.1) - 0.5) * 1.1, h1(k * 2.3) * 6.28, (h1(k * 7.9) - 0.5) * 1.1));
        one.applyMatrix4(m.compose(V((h1(k * 4.4) - 0.5) * 0.02, 0, (h1(k * 6.6) - 0.5) * 0.02), q, V(1, 1, 1)));
        geos.push(one);
      }
      const geo = mergeGeometries(geos)!;
      geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({ color: 0x1a3a8a, metalness: 0.3, roughness: 0.08, envMap: env, envMapIntensity: 1.3, emissive: CH.clone(), emissiveIntensity: 0.9, flatShading: true });
      glowS(mat);
      const cr = new THREE.Mesh(geo, mat);
      cr.position.y = -0.065;
      g.add(cr);
      cy = 0.065;
      tick = (t) => {
        mat.emissiveIntensity = 0.75 + 0.25 * Math.sin(t * 1.3 + seed);
      };
      break;
    }
  }
  return { id, obj: g, glows, tick, cy };
}

// ---------------------------------------------------------------- the cabinet
export class Cabinet {
  readonly group = new THREE.Group();
  readonly size: { w: number; h: number; d: number };
  readonly slots: { id: ItemId | 'empty'; shelf: number; x: number }[] = [];
  readonly ready: Promise<void>;
  private body = new THREE.Group();
  private things: (Thing & { shelf: number; base: THREE.Group })[] = [];
  private doors: { hinge: THREE.Group; fold: THREE.Group; sx: number }[] = [];
  private glass: THREE.ShaderMaterial;
  private lights: THREE.PointLight[] = [];
  private spot: THREE.SpotLight;
  private spotTarget = new THREE.Object3D();
  private emptyPlateMat!: THREE.MeshStandardMaterial;
  private emptyTop = new THREE.Object3D();
  private emptyPlate = new THREE.Object3D();
  private header = new THREE.Object3D();
  private centre = new THREE.Object3D();
  private dustMat: THREE.MeshBasicMaterial;
  private beamLight: THREE.SpotLight | null = null;
  private beamShaft: THREE.ShaderMaterial | null = null;
  private beamCone: THREE.Mesh | null = null;
  private headerMat!: THREE.MeshStandardMaterial;
  private velvetMat: THREE.MeshPhysicalMaterial;

  constructor(readonly o: CabinetOpts) {
    const env = o.env;
    const words = o.labels ?? CABINET;
    const k = (o.height ?? L.H) / L.H;
    this.size = { w: L.W * k, h: L.H * k, d: L.D * k };
    this.body.scale.setScalar(k);
    this.group.add(this.body);
    this.group.name = 'hc-cabinet';

    const wood = woodTexture();
    const woodMat = (rep = 1) => {
      const t = wood.clone();
      t.needsUpdate = true;
      t.repeat.set(rep, rep);
      return new THREE.MeshStandardMaterial({ map: t, color: 0x9a7a6a, roughness: 0.32, metalness: 0, envMap: env, envMapIntensity: 0.35 });
    };
    const WOOD = woodMat(1);
    const brass = new THREE.MeshStandardMaterial({ color: HC.brass, metalness: 1, roughness: 0.28, envMap: env, envMapIntensity: 1 });
    const ebony = new THREE.MeshStandardMaterial({ color: 0x0b0806, metalness: 0, roughness: 0.22, envMap: env, envMapIntensity: 0.5 });
    const vel = velvetTexture();
    vel.repeat.set(3, 5);
    this.velvetMat = new THREE.MeshPhysicalMaterial({ map: vel, color: 0x232a40, roughness: 0.95, metalness: 0, envMap: env, envMapIntensity: 0.05, emissive: CH.clone(), emissiveIntensity: 0.0, sheen: 1, sheenColor: VELVET.sheen, sheenRoughness: VELVET.sheenRough });

    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, parent: THREE.Object3D = this.body) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      b.castShadow = true;
      b.receiveShadow = true;
      parent.add(b);
      return b;
    };
    const { W, D } = L;
    const zf = D / 2;
    // ---- base: skirting, the lower cupboard with two fielded panels, a moulding
    box(W + 0.06, 0.06, D + 0.05, 0, 0.03, 0, WOOD);
    box(W, L.baseTop - 0.06, D, 0, (L.baseTop + 0.06) / 2, 0, WOOD);
    for (const sx of [-1, 1]) {
      box(W / 2 - 0.1, 0.18, 0.012, (sx * W) / 4, 0.2, zf + 0.004, WOOD);
      box(W / 2 - 0.14, 0.14, 0.008, (sx * W) / 4, 0.2, zf + 0.012, WOOD);
      // a little brass knob
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 12), brass);
      knob.position.set(sx * 0.05, 0.2, zf + 0.02);
      this.body.add(knob);
    }
    box(W + 0.04, 0.03, D + 0.03, 0, L.baseTop + 0.015, 0, WOOD);
    box(W + 0.02, 0.012, D + 0.02, 0, L.baseTop + 0.034, 0, brass);
    // ---- the case: sides, back (velvet), floor, ceiling
    const caseH = L.caseTop - L.caseBot;
    const cyc = (L.caseTop + L.caseBot) / 2;
    for (const sx of [-1, 1]) box(L.side, caseH, D, sx * (W / 2 - L.side / 2), cyc, 0, WOOD);
    box(W - 2 * L.side, caseH, 0.02, 0, cyc, -zf + 0.01, WOOD);
    // the back hangs in soft vertical folds (VELVET.fold deep, forward of the board), a little irregular down the drop
    const backGeo = new THREE.PlaneGeometry(W - 2 * L.side, caseH, 220, 24);
    {
      const pa = backGeo.attributes.position as THREE.BufferAttribute;
      const [w1, w2, w3] = VELVET.widths;
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i);
        const y = pa.getY(i);
        const f = 0.5 * Math.sin((x / w1) * Math.PI * 2 + 0.6 * Math.sin(y * 3.1)) + 0.3 * Math.sin((x / w2) * Math.PI * 2 + 1.7 + 0.4 * Math.sin(y * 4.7 + 1)) + 0.2 * Math.sin((x / w3) * Math.PI * 2 + 0.4);
        pa.setZ(i, VELVET.fold * (0.5 + 0.5 * f));
      }
      backGeo.computeVertexNormals();
    }
    const back = new THREE.Mesh(backGeo, this.velvetMat);
    back.position.set(0, cyc, -zf + 0.021);
    back.receiveShadow = true;
    this.body.add(back);
    // velvet sides inside too
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.04, caseH), this.velvetMat);
      side.position.set(sx * (W / 2 - L.side - 0.001), cyc, 0);
      side.rotation.y = -sx * Math.PI / 2;
      this.body.add(side);
    }
    box(W - 2 * L.side, 0.02, D - 0.02, 0, L.caseBot + 0.01, -0.01, this.velvetMat);
    box(W - 2 * L.side, 0.03, D, 0, L.caseTop - 0.015, 0, WOOD);
    // ---- frieze with the gold-leaf header, cornice steps, the crest
    box(W, L.friezeTop - L.caseTop, D, 0, (L.friezeTop + L.caseTop) / 2, 0, WOOD);
    this.headerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.6, envMap: env, envMapIntensity: 0.6, emissive: 0xffffff, emissiveIntensity: 0 });
    const head = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.12, (L.friezeTop - L.caseTop) * 0.86), this.headerMat);
    head.position.set(0, (L.friezeTop + L.caseTop) / 2, zf + 0.002);
    this.body.add(head);
    this.header.position.copy(head.position);
    this.body.add(this.header);
    box(W + 0.05, 0.025, D + 0.04, 0, L.friezeTop + 0.0125, 0, WOOD);
    box(W + 0.09, 0.022, D + 0.07, 0, L.friezeTop + 0.036, 0, WOOD);
    box(W + 0.12, 0.016, D + 0.09, 0, L.corniceTop - 0.008, 0, WOOD);
    box(W + 0.122, 0.006, D + 0.092, 0, L.corniceTop - 0.019, 0, brass);
    {
      // the crest: a segmental arch pediment with scrolled ends and a brass finial
      const s = new THREE.Shape();
      const cw = 0.5;
      const chh = (L.H - L.corniceTop) * 0.82;
      s.moveTo(-cw, 0);
      s.lineTo(-cw, 0.02);
      s.quadraticCurveTo(-cw * 0.55, chh * 0.3, -0.08, chh * 0.92);
      s.quadraticCurveTo(0, chh * 1.08, 0.08, chh * 0.92);
      s.quadraticCurveTo(cw * 0.55, chh * 0.3, cw, 0.02);
      s.lineTo(cw, 0);
      s.lineTo(-cw, 0);
      const crest = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 24 }), WOOD);
      crest.position.set(0, L.corniceTop, zf - 0.06);
      crest.castShadow = true;
      this.body.add(crest);
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.016, 16, 12), brass);
      fin.position.set(0, L.corniceTop + chh + 0.012, zf - 0.045);
      this.body.add(fin);
      for (const sx of [-1, 1]) {
        const urn = new THREE.Mesh(new THREE.LatheGeometry([V(0, 0, 0), V(0.018, 0.0, 0), V(0.012, 0.02, 0), V(0.02, 0.04, 0), V(0.008, 0.06, 0), V(0, 0.07, 0)].map((v) => new THREE.Vector2(v.x, v.y)), 24), brass);
        urn.position.set(sx * (W / 2 + 0.02), L.corniceTop, zf);
        this.body.add(urn);
      }
    }
    // ---- interior: glass shelves with brass lips
    const shelfGlass = new THREE.MeshStandardMaterial({ color: 0x40505c, transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0.1, envMap: env, envMapIntensity: 0.8, depthWrite: false });
    for (const y of L.shelves) {
      const sh = box(W - 2 * L.side - 0.004, 0.01, D - 0.05, 0, y - 0.005, -0.015, shelfGlass);
      sh.castShadow = false;
      box(W - 2 * L.side - 0.004, 0.012, 0.006, 0, y - 0.006, zf - 0.04, brass);
    }
    // ---- doors: two glass bi-fold doors hinged at the outer edges (DOORS), with astragal bars at the shelves
    this.glass = glassMaterial();
    const dw = W / 2 - L.side * 0.4;
    const dh = caseH - 0.02;
    const half = dw / 2;
    const lw = half - DOORS.gap;
    const dt = DOORS.T;
    const st = 0.032;
    // one leaf, centred on its group: stiles both sides, rails, the astragal bars, the pane; the handle on its free stile
    const leaf = (parent: THREE.Object3D, x: number, z: number, handleSx: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      parent.add(g);
      box(st, dh, dt, (lw - st) / 2, 0, 0, WOOD, g);
      box(st, dh, dt, -(lw - st) / 2, 0, 0, WOOD, g);
      box(lw, 0.04, dt, 0, dh / 2 - 0.02, 0, WOOD, g);
      box(lw, 0.05, dt, 0, -dh / 2 + 0.025, 0, WOOD, g);
      for (const y of L.shelves) box(lw - 2 * st, 0.012, 0.014, 0, y - cyc, 0, WOOD, g);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(lw - 2 * st, dh - 0.09), this.glass);
      pane.position.set(0, -0.005, 0.0);
      pane.renderOrder = 2;
      g.add(pane);
      if (handleSx) {
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.08, 10), brass);
        handle.position.set((-handleSx * (lw - st)) / 2, 0, 0.018);
        g.add(handle);
      }
    };
    for (const sx of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(sx * (W / 2 - L.side * 0.2), cyc, zf + 0.012);
      this.body.add(hinge);
      // the outer leaf, from the carcass hinge to the fold
      leaf(hinge, (-sx * lw) / 2, 0, 0);
      // the fold: the two leaves' hinges at their back faces; the inner leaf beyond it, its handle on the free stile
      const fold = new THREE.Group();
      fold.position.set(-sx * half, 0, -dt / 2);
      hinge.add(fold);
      leaf(fold, -sx * (DOORS.gap + lw / 2), dt / 2, sx);
      this.doors.push({ hinge, fold, sx });
    }
    // the brass track the inner leaves' free edges run in, just above the leaves
    box(W - L.side * 0.4, DOORS.track, dt, 0, cyc + dh / 2 + 0.0005 + DOORS.track / 2, zf + 0.012, brass);
    // ---- plinths, the empty plinth's label and the things
    const plinthProf = [
      [0, 0],
      [0.052, 0],
      [0.052, 0.008],
      [0.046, 0.012],
      [0.038, 0.016],
      [0.034, 0.048],
      [0.04, 0.054],
      [0.048, 0.058],
      [0.048, L.plinthH],
      [0, L.plinthH],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const plinthGeo = new THREE.LatheGeometry(plinthProf, 48);
    const ringGeo = new THREE.TorusGeometry(0.036, 0.0035, 8, 48);
    const emptyPlateGeo = new THREE.BoxGeometry(0.17, 0.05, 0.004);
    this.dustMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.55, 0.7), transparent: true, opacity: 0.0, depthWrite: false });
    const floors = [L.caseBot + 0.02, ...L.shelves];
    let seed = 0;
    ORDER.forEach((row, shelf) => {
      row.forEach((id, si) => {
        const x = L.slotX[si];
        const y = floors[shelf];
        const zc = -0.02;
        const base = new THREE.Group();
        base.position.set(x, y, zc);
        this.body.add(base);
        const pl = new THREE.Mesh(plinthGeo, ebony);
        pl.castShadow = true;
        pl.receiveShadow = true;
        base.add(pl);
        const ring = new THREE.Mesh(ringGeo, brass);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.051;
        base.add(ring);
        this.slots.push({ id, shelf, x });
        if (id === 'empty') {
          // its label: a little brass plate on a stand, leaning back, in front of the plinth
          // (sweep 8: less metal and less sheen, or the room's reflection is a veil over the cut letters: HUMANITY read gold on gold)
          this.emptyPlateMat = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, map: null, metalness: 0.12, roughness: 0.62, envMap: env, envMapIntensity: 0.08, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 });
          const plate = new THREE.Mesh(emptyPlateGeo, [brass, brass, brass, brass, this.emptyPlateMat, brass]);
          plate.position.set(0, 0.03, 0.085);
          plate.rotation.x = -0.22;
          base.add(plate);
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.03, 6), brass);
          leg.position.set(0, 0.015, 0.08);
          base.add(leg);
          // nothing on it but a faint ring in the dust where something might have stood
          const dust = new THREE.Mesh(new THREE.RingGeometry(0.018, 0.03, 48), this.dustMat);
          dust.rotation.x = -Math.PI / 2;
          dust.position.y = L.plinthH + 0.0008;
          base.add(dust);
          this.emptyTop.position.set(0, L.plinthH, 0);
          base.add(this.emptyTop);
          this.emptyPlate.position.copy(plate.position);
          base.add(this.emptyPlate);
          return;
        }
        const th = makeThing(id, env, (seed += 1.37));
        const holder = new THREE.Group();
        holder.scale.setScalar(L.thingScale);
        holder.position.y = L.plinthH + th.cy * L.thingScale;
        holder.add(th.obj);
        th.obj.traverse((m) => {
          if ((m as THREE.Mesh).isMesh) m.castShadow = false;
        });
        base.add(holder);
        this.things.push({ ...th, shelf, base });
      });
    });
    // ---- light: a blue point light high in each compartment; a pale spot for the empty plinth
    const comps = [L.caseBot, ...L.shelves, L.caseTop];
    if (o.lights !== false) {
      for (let i = 0; i < comps.length - 1; i++) {
        const pl = new THREE.PointLight(CH.clone(), 0, 1.2, 2);
        pl.position.set(0, comps[i + 1] - 0.05, zf - 0.06);
        this.body.add(pl);
        this.lights.push(pl);
      }
    }
    this.spot = new THREE.SpotLight(new THREE.Color(0.75, 0.85, 1.0), 0, 2.2, 0.1, 0.5, 2);
    const es = this.slots.find((s) => s.id === 'empty')!;
    this.spot.position.set(es.x, L.caseTop - 0.03, -0.06);
    this.body.add(this.spot, this.spotTarget);
    this.spotTarget.position.set(es.x, floors[es.shelf] + L.plinthH, -0.02);
    this.spot.target = this.spotTarget;
    {
      // BEAM: the museum spot on the empty plinth (off unless `beam`)
      const top = floors[es.shelf] + L.plinthH;
      const aim = V(es.x, top + BEAM.aimH, -zf + 0.021);
      const from = V(es.x + BEAM.from.x, top + BEAM.from.y, BEAM.from.z);
      const bl = new THREE.SpotLight(BEAM.color.clone(), 0, 2.2, BEAM.angle, BEAM.penumbra, 2);
      bl.position.copy(from);
      const bt = new THREE.Object3D();
      bt.position.copy(aim);
      bl.target = bt;
      bl.castShadow = true;
      bl.shadow.mapSize.set(1024, 1024);
      bl.shadow.camera.near = 0.1;
      bl.shadow.camera.far = 2.2;
      bl.shadow.bias = -0.0004;
      bl.shadow.normalBias = 0.002;
      // the framing shutter: a gallery spot's bottom blade, cut just under the plinth's top, so the label and the letters
      // on the shelf stay out of it (a cookie: the light's map, in the spot's view, up = up)
      {
        const S = 256;
        const cv = document.createElement('canvas');
        cv.width = S;
        cv.height = S;
        const c = cv.getContext('2d')!;
        const axisDown = Math.atan2(from.y - aim.y, from.z - aim.z);
        const half = Math.tan(BEAM.angle);
        const row = (deg: number) => S * (0.5 + 0.5 * Math.tan(THREE.MathUtils.degToRad(deg) - axisDown) / half);
        const g = c.createLinearGradient(0, row(BEAM.cut - BEAM.soft), 0, row(BEAM.cut + BEAM.soft));
        g.addColorStop(0, '#fff');
        g.addColorStop(1, '#000');
        c.fillStyle = g;
        c.fillRect(0, 0, S, S);
        bl.map = new THREE.CanvasTexture(cv);
      }
      bl.visible = false;
      this.body.add(bl, bt);
      this.beamLight = bl;
      // the shaft: the cone from the lamp to the velvet, seen only over its last stretch (from the plinth's front to
      // the velvet: nearer the lens it veiled the frame), soft at its rim (it fades where its surface turns edge-on)
      const dir = aim.clone().sub(from).normalize();
      const len = from.distanceTo(aim);
      this.beamShaft = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: BEAM.color.clone() }, uOpacity: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec3 vN; varying vec3 vV; varying float vAlong;
          void main() {
            vAlong = 1.0 - uv.y;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal);
            vV = -mv.xyz;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; uniform float uOpacity;
          varying vec3 vN; varying vec3 vV; varying float vAlong;
          void main() {
            float facing = abs(dot(normalize(vN), normalize(vV)));
            float a = pow(facing, 2.5) * smoothstep(0.55, 0.8, vAlong) * (1.0 - 0.5 * vAlong) * uOpacity;
            gl_FragColor = vec4(uColor * a, 1.0);
          }`,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.004, Math.tan(BEAM.angle) * len * 0.85, len, 48, 1, true), this.beamShaft);
      cone.position.copy(from).addScaledVector(dir, len / 2);
      cone.quaternion.setFromUnitVectors(V(0, -1, 0), dir);
      cone.renderOrder = 3;
      cone.visible = false;
      this.body.add(cone);
      this.beamCone = cone;
    }
    this.centre.position.set(0, cyc, zf + 0.02);
    this.body.add(this.centre);

    this.ready = (async () => {
      await loadFonts();
      const ht = headerTexture(words.header);
      this.headerMat.map = ht;
      this.headerMat.emissiveMap = ht;
      this.headerMat.needsUpdate = true;
      const tex = plateTexture(words.empty.name, words.empty.note);
      this.emptyPlateMat.map = tex;
      this.emptyPlateMat.emissiveMap = tex;
      this.emptyPlateMat.needsUpdate = true;
    })();
  }

  update(p: CabinetParams) {
    const t = p.t;
    const glow = p.glow ?? 1;
    const lit = p.lit ?? 1;
    const flash = p.flash ?? 0;
    const empty = p.empty ?? 0;
    // shelf k (0 = bottom) lights when the sweep passes it
    const shelfOn = (k: number) => smooth(lit * (ORDER.length + 0.6) - k);
    for (const th of this.things) {
      th.tick(t);
      const on = shelfOn(th.shelf);
      const flick = on > 0 && on < 1 ? 0.65 + 0.35 * Math.sin(t * 61 + th.shelf * 3.1) : 1;
      const k = glow * on * flick * (1 + flash * 1.5);
      for (const gm of th.glows) {
        if (gm.prop === 'color') (gm.m as THREE.MeshBasicMaterial).color.copy(gm.base).multiplyScalar(k);
        else (gm.m as THREE.MeshStandardMaterial).emissive.copy(gm.base).multiplyScalar(k);
      }
      const sh = (th.obj.userData as { shader?: THREE.ShaderMaterial }).shader;
      if (sh) sh.uniforms.uGlow.value = k;
      th.obj.visible = k > 0.002 || glow > 0;
    }
    this.lights.forEach((l, i) => {
      l.intensity = LIGHT.shelf * glow * shelfOn(i) * (1 + flash * 2);
    });
    this.velvetMat.emissiveIntensity = LIGHT.velvet * glow * lit;
    this.headerMat.emissiveIntensity = 0.06 + 0.1 * glow * lit;
    this.glass.uniforms.uFrost.value = p.frost ?? 1;
    this.glass.uniforms.uGlow.value = glow * lit;
    this.emptyPlateMat.emissiveIntensity = 0.05 + 0.07 * empty;
    this.spot.intensity = LIGHT.spot * empty;
    this.dustMat.opacity = 0.18 * empty;
    const beam = p.beam ?? 0;
    if (this.beamLight) {
      this.beamLight.visible = beam > 0.002;
      this.beamLight.intensity = BEAM.power * beam;
    }
    if (this.beamShaft && this.beamCone) {
      this.beamShaft.uniforms.uOpacity.value = BEAM.shaft * beam;
      this.beamCone.visible = beam > 0.002;
    }
    // doors: fold open (DOORS): the outer leaf turns out on the carcass hinge, the inner folds back twice as far, so
    // its free edge runs straight along the case front (in the track); an overshoot-free ease
    const a = smooth(p.open ?? 0) * THREE.MathUtils.degToRad(DOORS.swing);
    for (const d of this.doors) {
      d.hinge.rotation.y = d.sx * a;
      d.fold.rotation.y = -d.sx * 2 * a;
    }
  }

  private world(o: THREE.Object3D) {
    o.updateWorldMatrix(true, false);
    return o.getWorldPosition(new THREE.Vector3());
  }
  emptyWorld() {
    return this.world(this.emptyTop);
  }
  /** the museum spot (BEAM, `beam`): its lamp and its aim (world), or null (final B keeps its falling letters out of it) */
  beamWorld(): { from: THREE.Vector3; aim: THREE.Vector3 } | null {
    if (!this.beamLight) return null;
    return { from: this.world(this.beamLight), aim: this.world(this.beamLight.target) };
  }
  /** the two glass doors' world boxes at the current `open` ([left, right]; each the AABB of both its leaves): final B
   *  keeps its falling letters clear of the folded doors */
  doorsWorld(): THREE.Box3[] {
    return this.doors.map((d) => {
      d.hinge.updateWorldMatrix(true, true);
      return new THREE.Box3().setFromObject(d.hinge);
    });
  }
  emptyLabelWorld() {
    return this.world(this.emptyPlate);
  }
  headerWorld() {
    return this.world(this.header);
  }
  centreWorld() {
    return this.world(this.centre);
  }
  itemWorld(id: ItemId) {
    const th = this.things.find((x) => x.id === id);
    return th ? this.world(th.obj) : this.centreWorld();
  }
}
