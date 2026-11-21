import * as THREE from 'three';
import { text3d, type Text3D, type TextOpts } from '../../../kit/text3d.ts';
import { colonize, scatter, GrowthMesh, GrowthPoints, hashN } from '../../../heroes/growth.ts';
import { CHORUS } from '../copy.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { PLAQUE } from './chorus-grown.ts';

// ---------------------------------------------------------------- tuning: the code's pane of glass (sweep 10 round 3)
/** `?codeglass=0` on the studio URL (or `--q '&codeglass=0'` on a render) shows the code as it was: bare type in the water */
const CODE_GLASS_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('codeglass') !== '0';
/**
 * The code hangs on a pane of the film's smoked glass (the same glass as the "not crafted" plaque: its colours,
 * mirror share and key come from `PLAQUE` in chorus-grown.ts, so the two always match). Units: the code group's.
 *  - `pad`: the glass round the code: the pane is fitted to the laid-out text (the line numbers on the left, the
 *    longest line on the right, the first and last rows), so new code or another font needs no change here
 *  - `z`: the front face (the glyphs sit at 0, just proud of it); `depth`: the slab's thickness; `radius`: its corners
 *  - `clear`: how much of the water shows through (lower = darker glass behind the letters)
 *  - `bevel`: the width of the rounded lip round the face (it bends the view, so it is darker, with a bright hairline
 *    on the very edge); `rim`: how bright that hairline and the slab's back edge, seen through the glass, are
 *  - `gloss`: how much of the lit water above the face mirrors, on top of a clear pane's few percent
 *  - `caustic`: the water's light moving behind the glass, as soft slanted bands: how much they lift and dim what
 *    comes through (0 = none; where the water behind is dark, as in choruses 2 and 3, there is little to see, as
 *    in life); `causticGlow`: the little light they add of their own; `causticScale`: their size (smaller =
 *    broader); `drift`: their speed (keep it slow: it must never shimmer)
 *  - `spill`: the cursor's blue light on the glass round it; `spillR`: its reach
 *  - `fog`: how fast the water swallows it with distance
 * The pane stays when the letters crumble: the growth comes up through and over it.
 */
export const CODE_GLASS = {
  pad: { left: 0.85, right: 1.05, top: 0.7, bottom: 0.7 },
  z: -0.04,
  depth: 0.45,
  radius: 0.16,
  clear: 0.5,
  bevel: 0.14,
  rim: 1.0,
  gloss: 0.12,
  caustic: 0.5,
  causticGlow: 0.06,
  causticScale: 0.42,
  drift: 0.09,
  spill: 0.5,
  spillR: 1.5,
  fog: 0.012,
};

const PANE_VERT = /* glsl */ `
  varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vNo;
  void main(){
    vL = position; vNo = normal;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const PANE_FRAG = /* glsl */ `
  uniform float uF0, uClear, uBevel, uRim, uGloss, uCaustic, uCausticGlow, uCausticScale, uDrift, uSpill, uSpillR, uEdgeLit, uWave, uFogD;
  uniform float uTime, uOn, uRad, uDepth;
  uniform vec3 uBody, uWaterLo, uWaterHi, uKeyCol, uEdge, uKey, uCher, uFog, uCur;
  uniform vec2 uKeyLobe, uCtr, uHalf;
  varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vNo;
  ${NOISE}
  // what the glass sees round it (the plaque's sky): dark water below, lit water above with slow curtains of light, the light overhead
  vec3 env(vec3 d){
    vec3 c = mix(uWaterLo, uWaterHi, smoothstep(-0.35, 0.9, d.y));
    vec2 q = d.xz / (abs(d.y) + 0.35);
    c += uWaterHi * 1.6 * smoothstep(0.45, 0.8, vnoise(vec3(q * 2.6 + uTime * uDrift * 0.3, 3.1))) * smoothstep(0.05, 0.6, d.y);
    c += uKeyCol * smoothstep(uKeyLobe.x, uKeyLobe.y, dot(d, uKey));
    return c;
  }
  // the rounded rectangle: < 0 inside, 0 on the border
  float box(vec2 p){ vec2 q = abs(p) - (uHalf - uRad); return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRad; }
  void main(){
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    vec2 p = vL.xy - uCtr;
    float sd = box(p);
    // g points out of the rectangle
    vec2 q = abs(p) - (uHalf - uRad);
    vec2 g = (q.x > 0.0 && q.y > 0.0) ? normalize(q) * sign(p) : (q.x > q.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y)));
    vec3 col; float a;
    if(abs(vNo.z) > 0.5){
      // the face: polished, faintly uneven, rounding off into a lip at the border
      float lip = smoothstep(-uBevel, 0.0, sd);
      float hair = smoothstep(-uBevel * 0.3, -uBevel * 0.06, sd);
      vec2 wv = vec2(vnoise(vec3(p * 0.9, 1.0)), vnoise(vec3(p * 0.9, 5.0))) - 0.5;
      vec3 nb = normalize(n + vec3(g * lip * lip * 1.3 + wv * uWave, 0.0));
      float F = uF0 + (1.0 - uF0) * pow(1.0 - clamp(dot(nb, v), 0.0, 1.0), 5.0);
      col = uBody * (1.0 - F) + env(reflect(-v, nb)) * (F + uGloss * (1.0 - lip));
      // smoked glass: the water behind comes through dimmed; the lip bends the view away, so it is darker
      a = 1.0 - uClear * (1.0 - F) * (1.0 - 0.65 * lip);
      // the water's light, moving slowly in the glass: soft slanted bands, two layers drifting across each other
      vec2 pc = mat2(0.906, -0.423, 0.423, 0.906) * p;
      float ca = vnoise(vec3(pc.x * uCausticScale + uTime * uDrift, pc.y * uCausticScale * 0.3, 2.0 + uTime * uDrift * 0.5));
      float cb = vnoise(vec3(pc.x * uCausticScale * 2.3 - uTime * uDrift * 0.7, pc.y * uCausticScale * 0.5, 6.0 + uTime * uDrift * 0.4));
      float band = smoothstep(0.25, 0.9, ca * 0.6 + cb * 0.4) * (1.0 - lip);
      a = 1.0 - (1.0 - a) * (1.0 + uCaustic * (band - 0.4));
      col += uWaterHi * uCausticGlow * band;
      // the cursor's light on the glass round it
      vec2 dc = (vL.xy - uCur.xy) / uSpillR;
      col += uCher * uSpill * uCur.z * exp(-dot(dc, dc) * 2.5);
      // the slab's thickness: its back edge seen through the glass (it slides against the front edge as the camera moves),
      // and the side wall glowing between the two
      float sb = box(p - v.xy / max(v.z, 0.25) * uDepth * 0.66);
      float lit = mix(1.0, uEdgeLit, smoothstep(-0.3, 0.9, dot(nb, uKey)));
      col += uEdge * uRim * (0.6 * (1.0 - smoothstep(0.0, 0.035, abs(sb))) + 0.45 * smoothstep(-0.01, 0.02, sb)) * (1.0 - hair);
      // the very edge pipes the slab's light: brightest where it turns to the light overhead
      col += uEdge * uRim * (0.2 * lip + 0.9 * hair) * lit;
    } else {
      // the slab's side: a polished edge
      float F = uF0 + (1.0 - uF0) * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
      col = env(reflect(-v, n)) * F + uEdge * uRim * 0.7 * mix(1.0, uEdgeLit, smoothstep(-0.3, 0.9, dot(n, uKey)));
      a = 1.0;
    }
    float d = length(cameraPosition - vW);
    col = mix(col, uFog, 1.0 - exp(-d * uFogD));
    gl_FragColor = vec4(col * uOn, a * uOn);
  }`;

/** the slab: a rounded rectangle from (x0, y0) to (x1, y1), its front face at CODE_GLASS.z */
function paneGeometry(x0: number, x1: number, y0: number, y1: number) {
  const G = CODE_GLASS;
  const w = x1 - x0;
  const h = y1 - y0;
  const r = G.radius;
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2 + r, -h / 2);
  sh.lineTo(w / 2 - r, -h / 2);
  sh.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0, false);
  sh.lineTo(w / 2, h / 2 - r);
  sh.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false);
  sh.lineTo(-w / 2 + r, h / 2);
  sh.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false);
  sh.lineTo(-w / 2, -h / 2 + r);
  sh.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, false);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: G.depth, bevelEnabled: false, curveSegments: 10 });
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, G.z - G.depth);
  return geo;
}

/** the pane of smoked glass behind the code (constants: CODE_GLASS); null with `?codeglass=0`. Hidden until fitPane() has the text's box */
function buildPane(): THREE.Mesh | null {
  if (!CODE_GLASS_ON) return null;
  const G = CODE_GLASS;
  const P = PLAQUE;
  const r = G.radius;
  const mat = new THREE.ShaderMaterial({
    vertexShader: PANE_VERT,
    fragmentShader: PANE_FRAG,
    // drawn see-through (premultiplied: the light it mirrors adds on top of the water that comes through)
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    uniforms: {
      uF0: { value: P.f0 },
      uClear: { value: G.clear },
      uBody: { value: new THREE.Vector3(...P.body) },
      uWaterLo: { value: new THREE.Vector3(...P.waterLo) },
      uWaterHi: { value: new THREE.Vector3(...P.waterHi) },
      uKeyCol: { value: new THREE.Vector3(...P.keyCol) },
      uKeyLobe: { value: new THREE.Vector2(...P.keyLobe) },
      uEdge: { value: new THREE.Vector3(...P.edge) },
      uEdgeLit: { value: P.edgeLit },
      uWave: { value: P.wave },
      uKey: { value: new THREE.Vector3(-0.55, 0.8, 0.12).normalize() },
      uCher: { value: new THREE.Color(0x3d7bff) },
      uFog: { value: new THREE.Color(0.0032, 0.0075, 0.019) },
      uFogD: { value: G.fog },
      uBevel: { value: G.bevel },
      uRim: { value: G.rim },
      uCaustic: { value: G.caustic },
      uCausticGlow: { value: G.causticGlow },
      uCausticScale: { value: G.causticScale },
      uDrift: { value: G.drift },
      uGloss: { value: G.gloss },
      uSpill: { value: G.spill },
      uSpillR: { value: G.spillR },
      uCtr: { value: new THREE.Vector2(0, 0) },
      uHalf: { value: new THREE.Vector2(1, 1) },
      uRad: { value: r },
      uDepth: { value: G.depth },
      uCur: { value: new THREE.Vector3(0, 0, 0) },
      uTime: { value: 0 },
      uOn: { value: 0 },
    },
  });
  const pane = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  // before the glyphs and the cursor, which are see-through too and sit in front of it
  pane.renderOrder = -1;
  pane.visible = false;
  return pane;
}

/** once the text has laid out: cut the slab to the code's box plus CODE_GLASS.pad. True when the pane is fitted */
function fitPane(C: CodeSet): boolean {
  if (!C.pane) return false;
  if (C.pane.userData.fit) return true;
  if (!C.runs.length || C.runs.some((r) => !r.box) || C.gutter.some((g) => !g.box)) return false;
  const pad = CODE_GLASS.pad;
  const first = C.runs[0];
  const last = C.runs[C.runs.length - 1];
  const x0 = Math.min(...C.gutter.map((g) => g.position.x + g.box![0])) - pad.left;
  const x1 = Math.max(...C.runs.map((r) => r.position.x + r.box![2])) + pad.right;
  const y0 = Math.min(last.position.y + last.box![1], ...C.gutter.map((g) => g.position.y + g.box![1])) - pad.bottom;
  const y1 = first.position.y + first.box![3] + pad.top;
  C.pane.geometry.dispose();
  C.pane.geometry = paneGeometry(x0, x1, y0, y1);
  const u = (C.pane.material as THREE.ShaderMaterial).uniforms;
  u.uCtr.value.set((x0 + x1) / 2, (y0 + y1) / 2);
  u.uHalf.value.set((x1 - x0) / 2, (y1 - y0) / 2);
  C.pane.userData.fit = true;
  return true;
}

/**
 * each frame, from shotWrite: `t` the song's time (the water's light drifts on it), `on` the code's fade-in,
 * `cursorLight` the cursor's brightness now (0 when it is dark or gone)
 */
export function updatePane(C: CodeSet, t: number, on: number, cursorLight: number) {
  if (!C.pane) return;
  const fit = fitPane(C);
  const u = (C.pane.material as THREE.ShaderMaterial).uniforms;
  u.uTime.value = t;
  u.uOn.value = on;
  C.pane.visible = fit && on > 0.001;
  u.uCur.value.set(C.cursor.position.x, C.cursor.position.y, cursorLight);
}

/**
 * "We didn't WRITE it, we grew it": a function nobody wrote. Three lines of
 * code hang in the dark, the body empty but for a blinking cursor. On "grew"
 * the glyphs crumble left to right and branches erupt from where they were.
 */

/**
 * per-glyph line (like kit GlyphRun, which never resolves: its probe.sync()
 * callback is dropped because text3d() already started the sync). Built from
 * the probe's 'synccomplete' event instead; glyph texts are tracked by text3d
 * so the runtime's flushText still waits for them. Nothing here is awaited.
 */
export class GlyphLine extends THREE.Group {
  readonly glyphs: (Text3D & { home: THREE.Vector3 })[] = [];
  /** the laid-out line box (troika's blockBounds, local: minX, minY, maxX, maxY) and one letter's advance, once synced */
  box: [number, number, number, number] | null = null;
  advance = 0;
  constructor(str: string, o: TextOpts = {}) {
    super();
    const probe = text3d(str, { ...o, anchorX: 'left', anchorY: 'baseline' });
    const onDone = () => {
      probe.removeEventListener('synccomplete' as never, onDone);
      const cp = probe.textRenderInfo?.caretPositions;
      if (!cp) return;
      const x0 = cp[0];
      this.box = probe.textRenderInfo?.blockBounds ?? null;
      this.advance = str.length > 1 ? cp[4] - cp[0] : 0;
      for (let i = 0; i < str.length; i++) {
        if (str[i] === ' ') continue;
        // each letter keeps the whole line's face (kit text3d `run`): in ja/zh the line lays out in the CJK face, and a
        // Latin letter drawn alone in the mono face is wider than its slot ("function" overlapped itself)
        const g = text3d(str[i], { ...o, anchorX: 'left', anchorY: 'baseline', run: { face: (probe as unknown as { font: string }).font } }) as Text3D & { home: THREE.Vector3 };
        g.home = new THREE.Vector3(cp[i * 4] - x0, 0, 0);
        g.position.copy(g.home);
        this.glyphs.push(g);
        this.add(g);
      }
      probe.visible = false;
    };
    probe.addEventListener('synccomplete' as never, onDone);
    probe.visible = false;
    this.add(probe);
  }
}

/** the three lines of code (copy.ts CHORUS.write.code); line 2 is the empty body where the cursor blinks */
export const CODE_LINES = CHORUS.write.code;

export interface CodeSet {
  group: THREE.Group;
  runs: GlyphLine[];
  /** the cursor: a block in the empty body (row 002), placed from the laid-out first line by placeCursor() */
  cursor: THREE.Mesh;
  /** the pane of smoked glass behind the code (CODE_GLASS); null with `?codeglass=0` */
  pane: THREE.Mesh | null;
  /** the row height and the code's left edge (group units) */
  lh: number;
  x0: number;
  gutter: GlyphLine[];
  tree: GrowthMesh;
  pts: GrowthPoints;
  size: number;
}

export function buildCode(lens: Record<string, THREE.IUniform>): CodeSet {
  const group = new THREE.Group();
  const size = 0.62;
  const lh = size * 1.55;
  const runs: GlyphLine[] = [];
  const gutter: GlyphLine[] = [];
  CODE_LINES.forEach((ln, i) => {
    if (ln.trim().length) {
      const r = new GlyphLine(ln.trim(), { font: 'mono', size, color: new THREE.Color(0xece6d8) });
        r.position.set(-7.2 + (ln.length - ln.trimStart().length) * size * 0.62, lh - i * lh, 0);
      group.add(r);
      runs.push(r);
    }
    const g = new GlyphLine(String(i + 1).padStart(3, '0'), { font: 'mono', size: size * 0.7, color: new THREE.Color(0.25, 0.3, 0.4), });
    g.position.set(-9.0, lh - i * lh, 0);
    group.add(g);
    gutter.push(g);
  });
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.55, size * 1.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.6, 1.4).multiplyScalar(3), transparent: true, toneMapped: false }));
  // (a first guess until the text has laid out; placeCursor() sets it from the real line box)
  cursor.position.set(-7.2 + size * 0.62 * 2.5, -lh * CURSOR_ROW_GUESS, 0.01);
  group.add(cursor);
  // branches erupt from the code: roots along the text, attractors in a slab around it
  const roots: [number, number, number][] = [];
  for (let k = 0; k < 9; k++) roots.push([-6.8 + k * 1.45, lh + size * 0.3 - (k % 3) * lh * 0.5, 0]);
  // a rising plume: narrow at the code, spreading into a ragged canopy above it
  const att = scatter(4600, new THREE.Box3(new THREE.Vector3(-11, -1.2, -2.6), new THREE.Vector3(11, 5.2, 2.0)), (x, y, z) => {
    const u = (y + 1.2) / 6.4;
    const half = 5.5 + 5.0 * Math.sqrt(u) + 1.2 * Math.sin(x * 0.7 + 1.3) * u;
    const lobes = 0.75 + 0.25 * Math.sin(x * 1.1 + 0.4) * Math.cos(y * 0.9);
    const top = 5.2 - 1.2 * (0.5 + 0.5 * Math.sin(x * 0.55 + 2.1)) - 3.0 * (x / 11) ** 2;
    return Math.abs(x + 1.5) < half * lobes && y < top && Math.abs(z) < 0.6 + 1.6 * u && !(y < 1.6 && y > -1.2 && Math.abs(z) < 0.35 && hashN(x * 5.1 + y * 3.3) < 0.6);
  }, 17);
  const tr = colonize({ attractors: att, roots, influence: 0.9, kill: 0.14, step: 0.06, rTip: 0.005, rMax: 0.05, jitter: 0.3, seed: 31, tropism: [0, 0.25, 0] });
  const tree = new GrowthMesh(tr, { rings: 60 });
  const pts = new GrowthPoints(tr, lens, 18);
  group.add(tree, pts);
  const pane = buildPane();
  if (pane) group.add(pane);
  return { group, runs, cursor, pane, lh, x0: -7.2, gutter, tree, pts, size };
}

/** (until the first line has laid out) the cursor's centre this many rows under the first line's baseline */
const CURSOR_ROW_GUESS = 0.4;

/**
 * THE CURSOR sits in the empty body (row 002, after its indent), so the joke shows: a function with nothing in it.
 * It is centred on the row's line box (troika's blockBounds of the first line, one row down), the block a code editor
 * draws, and one letter wide in the body's indent column. Until sweep 9 it sat on a guessed height that put it
 * half a line high, on the "n" of "function" (the critic's "fu▮ction"). Cheap: call it every frame.
 */
export function placeCursor(C: CodeSet) {
  const first = C.runs[0];
  if (!first?.box) return;
  const [, y0, , y1] = first.box;
  const indent = CODE_LINES[1].length - CODE_LINES[1].trimStart().length;
  const adv = first.advance || C.size * 0.62;
  C.cursor.position.set(C.x0 + adv * (indent + 0.5), first.position.y - C.lh + (y0 + y1) / 2, 0.01);
}
