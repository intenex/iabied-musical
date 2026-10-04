import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';
import { GD } from '../songs/gold/palette.ts';

/**
 * ===================================================================================================
 *  STAND-IN for gd-a's `heroes/gd-book.ts` (paper, the engraved-ink material, the light rig).
 *  Builder B builds the crucible and Death against these until gd-book's API lands; then every
 *  material here is swapped for gd-book's behind the same calls (callers of gd-crucible / gd-death
 *  never touch this file). Owner: builder B. Delete when gd-book's paper + ink are wired in.
 * ===================================================================================================
 *
 *   GD_LIGHT                       the shared light uniforms (WORLD space): the candle (warm, low at the left,
 *                                  raking) and the window (cool fill from the upper right); a section sets
 *                                  GD_LIGHT.uCandleDir etc. per shot, or lightForPage(pageObj) to aim them
 *                                  from a page's own frame
 *   inkMesh(geo, o) → InkMesh      a 3D mesh drawn as a copperplate engraving on laid paper: line families that
 *                                  follow the mesh's uv (uv.y the primary contour lines, uv.x the crossing set
 *                                  that comes in only in shadow), highlights left bare paper, a keyline round
 *                                  the silhouette, and an optional hand-colour wash (o.wash, set per frame with
 *                                  m.setWash(amount, color?))
 *   paperPart(shape, o) → PaperPart  a cut paper part with real thickness (front print, back print, a cut edge),
 *                                  lit by GD_LIGHT; its print and wash come from canvases covering o.rect
 *   softShadow(shape, o) → Mesh    a blurred contact shadow of a part's outline, multiplied onto what's below
 */

/** the light rig (WORLD space directions toward each light). */
export const GD_LIGHT = {
  uCandleDir: { value: new THREE.Vector3(-0.82, 0.42, 0.38).normalize() },
  uCandleCol: { value: new THREE.Color('#ffd7a0').multiplyScalar(1.0) },
  uWindowDir: { value: new THREE.Vector3(0.45, 0.75, -0.35).normalize() },
  uWindowCol: { value: new THREE.Color('#b8c8e0').multiplyScalar(0.35) },
  uAmb: { value: 0.42 },
  uLevel: { value: 1 },
  /** the page's normal (world): printed 3D objects are lit as the paper they're printed on */
  uPageN: { value: new THREE.Vector3(0, 0, 1) },
};

/**
 * Aim the stand-in lights from an object's frame (e.g. a page group whose +z is out of the paper and +y up the
 * page): the candle low at the left of the page, the window high at the right. Call once per frame if it moves.
 */
export function lightForPage(page: THREE.Object3D, o: { candle?: THREE.Vector3Like; window?: THREE.Vector3Like } = {}) {
  page.updateMatrixWorld(true);
  const m = new THREE.Matrix3().setFromMatrix4(page.matrixWorld);
  const c = o.candle ?? { x: -0.85, y: 0.15, z: 0.5 };
  const w = o.window ?? { x: 0.4, y: 0.6, z: 0.7 };
  GD_LIGHT.uCandleDir.value.set(c.x, c.y, c.z).applyMatrix3(m).normalize();
  GD_LIGHT.uWindowDir.value.set(w.x, w.y, w.z).applyMatrix3(m).normalize();
  GD_LIGHT.uPageN.value.set(0, 0, 1).applyMatrix3(m).normalize();
}

const PAPER = /* glsl */ `
  uniform vec3 uCandleDir, uCandleCol, uWindowDir, uWindowCol, uPageN;
  uniform float uAmb, uLevel;
  ${NOISE}
  // laid paper (stand-in): fibre, tooth, faint laid lines and chain lines in the part's own units (cm)
  vec3 paperBase(vec3 p, vec3 tint){
    float f = fbm3(vec3(p.xy * 3.2, p.z * 3.2 + 1.3)) * 0.6 + vnoise(p * 38.0) * 0.4;
    float laid = 0.5 + 0.5 * sin(p.y * 6.283 * 10.0 + vnoise(p * 2.0) * 0.6);
    float chain = smoothstep(0.92, 1.0, 0.5 + 0.5 * cos(p.x * 6.283 / 2.5));
    vec3 b = tint * (0.955 + 0.06 * f) * (1.0 - 0.012 * laid) * (1.0 - 0.02 * chain);
    return b;
  }
  vec3 lightAt(vec3 n){
    float k = max(dot(n, uCandleDir), 0.0);
    float w = max(dot(n, uWindowDir), 0.0);
    return (uAmb + k * uCandleCol + w * uWindowCol) * uLevel;
  }
`;

// ---------------------------------------------------------------- the engraved-ink material (3D meshes)
const INK_VERT = /* glsl */ `
  varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying vec3 vO;
  void main(){
    vUv = uv; vO = position;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const INK_FRAG = /* glsl */ `
  uniform vec2 uFreq;
  uniform float uSpec, uDarken, uWashAmt, uScale;
  uniform vec3 uWash, uPaper, uInk;
  varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying vec3 vO;
  ${PAPER}
  float lineCov(float f, float w){
    float aa = fwidth(f) * 1.1;
    float x = abs(fract(f) - 0.5);
    float c = 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, x);
    return mix(c, w, smoothstep(0.25, 0.6, aa));
  }
  void main(){
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vW);
    float dif = max(dot(n, uCandleDir), 0.0);
    float fill = max(dot(n, uWindowDir), 0.0);
    float rim = pow(1.0 - max(dot(n, v), 0.0), 2.0);
    float spec = pow(max(dot(reflect(-uCandleDir, n), v), 0.0), mix(8.0, 48.0, uSpec));
    float tone = 0.18 + 0.85 * dif + 0.18 * fill - 0.18 * rim;
    float D = clamp(1.0 - tone + uDarken - spec * 0.6 * uSpec, 0.0, 1.0);
    // a burin's line wanders a little and swells with the tone
    float wob = (vnoise(vO * 3.0) - 0.5) * 0.18;
    float c1 = lineCov(vUv.y * uFreq.x + wob, clamp(0.05 + D * 0.85, 0.0, 0.9));
    float c2 = lineCov(vUv.x * uFreq.y + 0.25 + wob, clamp((D - 0.6) * 1.7, 0.0, 0.8));
    float c3 = lineCov((vUv.y * uFreq.x + vUv.x * uFreq.y) * 0.7071, clamp((D - 0.8) * 2.2, 0.0, 0.7));
    float ink = max(c1, max(c2, c3));
    vec3 paper = paperBase(vW / uScale, uPaper);
    // the hand-colour wash: transparent, pooling darker toward the silhouette (rim)
    float wa = uWashAmt * (0.75 + 0.5 * rim) * (0.85 + 0.3 * vnoise(vO * 5.0));
    paper *= mix(vec3(1.0), uWash, clamp(wa, 0.0, 1.0));
    // one print: the object's paper and ink are lit as the page they're printed on
    vec3 col = mix(paper, uInk, ink) * lightAt(uPageN);
    gl_FragColor = vec4(col, 1.0);
  }`;
const HULL_VERT = /* glsl */ `
  uniform float uOutline;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vec3 n = normalize(mat3(modelMatrix) * normal);
    float d = length(cameraPosition - w.xyz);
    w.xyz += n * uOutline * d;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const HULL_FRAG = /* glsl */ `
  uniform vec3 uInk; uniform float uLevel;
  void main(){ gl_FragColor = vec4(uInk * uLevel * 0.8, 1.0); }`;

export interface InkOpts {
  /** line families: [primary along uv.y, crossing along uv.x] (lines per uv unit) */
  freq?: [number, number];
  /** 1 = polished (a sharp highlight left as paper), 0 = matte */
  spec?: number;
  /** extra tone (a darker material) */
  darken?: number;
  /** hand-colour wash colour and amount 0..1 */
  wash?: string;
  washAmt?: number;
  /** keyline width (fraction of the camera distance; 0 = none) */
  outline?: number;
  /** world units per cm (paper grain scale), default 1 */
  scale?: number;
}

export interface InkMesh {
  obj: THREE.Group;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  setWash(amount: number, color?: THREE.ColorRepresentation): void;
}

export function inkMesh(geo: THREE.BufferGeometry, o: InkOpts = {}): InkMesh {
  const mat = new THREE.ShaderMaterial({
    vertexShader: INK_VERT,
    fragmentShader: INK_FRAG,
    uniforms: {
      ...GD_LIGHT,
      uFreq: { value: new THREE.Vector2(...(o.freq ?? [40, 60])) },
      uSpec: { value: o.spec ?? 0.3 },
      uDarken: { value: o.darken ?? 0 },
      uWash: { value: new THREE.Color(o.wash ?? GD.ochre) },
      uWashAmt: { value: o.washAmt ?? 0 },
      uPaper: { value: new THREE.Color(GD.paper) },
      uInk: { value: new THREE.Color(GD.ink) },
      uScale: { value: o.scale ?? 1 },
    },
  });
  const obj = new THREE.Group();
  const mesh = new THREE.Mesh(geo, mat);
  obj.add(mesh);
  const ow = o.outline ?? 0.0014;
  if (ow > 0) {
    const hull = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({ vertexShader: HULL_VERT, fragmentShader: HULL_FRAG, side: THREE.BackSide, uniforms: { uOutline: { value: ow }, uInk: mat.uniforms.uInk, uLevel: GD_LIGHT.uLevel } }),
    );
    obj.add(hull);
  }
  return {
    obj,
    mesh,
    mat,
    setWash(amount, color) {
      mat.uniforms.uWashAmt.value = amount;
      if (color !== undefined) (mat.uniforms.uWash.value as THREE.Color).set(color);
    },
  };
}

// ---------------------------------------------------------------- cut paper parts (discs, wheels, figures)
const PART_VERT = /* glsl */ `
  varying vec3 vL; varying vec3 vNl; varying vec3 vW; varying vec3 vN;
  void main(){
    vL = position; vNl = normal;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const PART_FRAG = /* glsl */ `
  uniform sampler2D tFront, tFrontWash, tBack, tBackWash;
  uniform vec4 uRect;
  uniform float uHasBack, uTooth, uScale, uCutAlpha;
  uniform vec3 uPaper, uInk, uEdge;
  varying vec3 vL; varying vec3 vNl; varying vec3 vW; varying vec3 vN;
  ${PAPER}
  vec3 printed(sampler2D ti, sampler2D tw, vec2 uv, vec3 base, vec2 p){
    vec4 w = texture2D(tw, uv);
    vec3 col = base * mix(vec3(1.0), w.rgb, w.a);
    float ink = texture2D(ti, uv).a;
    // the plate's ink takes the paper's tooth (broken a little at the edges, solid in the middle)
    float tooth = vnoise(vec3(p * 140.0, 2.0));
    ink = clamp(ink * (1.0 - uTooth + uTooth * 1.3 * tooth) + 0.1 * smoothstep(0.6, 1.0, ink), 0.0, 1.0);
    return mix(col, uInk, ink);
  }
  void main(){
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    vec2 uv = (vL.xy - uRect.xy) / uRect.zw;
    vec3 base = paperBase(vec3(vL.xy, 0.0), uPaper);
    vec3 col;
    if (vNl.z > 0.5) col = printed(tFront, tFrontWash, uv, base, vL.xy);
    else if (vNl.z < -0.5) col = uHasBack > 0.5 ? printed(tBack, tBackWash, vec2(1.0 - uv.x, uv.y), base * 0.97, vL.xy) : base * 0.95;
    else col = uEdge * (0.9 + 0.2 * vnoise(vL * 60.0));
    gl_FragColor = vec4(col * lightAt(n), 1.0);
  }`;

export interface PartFace {
  /** ink coverage in alpha (draw ink in any colour) */
  ink: HTMLCanvasElement;
  /** hand-colour washes (RGBA; multiplied over the paper) */
  wash?: HTMLCanvasElement;
}

export interface PaperPartOpts {
  /** the canvases' extent in the shape's units: [x0, y0, w, h] (canvas y down = local y down from y0 + h) */
  rect: [number, number, number, number];
  front: PartFace;
  /** the back as seen from behind (it is mirrored onto the back face) */
  back?: PartFace;
  /** paper thickness (shape units), default 0.025 (a card-weight leaf, in cm) */
  thick?: number;
  paper?: THREE.ColorRepresentation;
  /** how broken the printed ink is by the paper's tooth (0..1) */
  tooth?: number;
}

export interface PaperPart {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  /** redraw a face's canvases and call this to upload them */
  refresh(): void;
}

const blank = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 2;
    t = new THREE.CanvasTexture(cv);
    return t;
  };
})();

function tex(cv: HTMLCanvasElement, srgb: boolean) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  return t;
}

export function paperPart(shape: THREE.Shape, o: PaperPartOpts): PaperPart {
  const thick = o.thick ?? 0.025;
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 96 });
  // flip the cap normals' convention: ExtrudeGeometry's front cap is at z = depth (normal +z)
  const texes = {
    tFront: tex(o.front.ink, false),
    tFrontWash: o.front.wash ? tex(o.front.wash, true) : blank(),
    tBack: o.back ? tex(o.back.ink, false) : blank(),
    tBackWash: o.back?.wash ? tex(o.back.wash, true) : blank(),
  };
  const mat = new THREE.ShaderMaterial({
    vertexShader: PART_VERT,
    fragmentShader: PART_FRAG,
    uniforms: {
      ...GD_LIGHT,
      tFront: { value: texes.tFront },
      tFrontWash: { value: texes.tFrontWash },
      tBack: { value: texes.tBack },
      tBackWash: { value: texes.tBackWash },
      uRect: { value: new THREE.Vector4(...o.rect) },
      uHasBack: { value: o.back ? 1 : 0 },
      uTooth: { value: o.tooth ?? 0.35 },
      uScale: { value: 1 },
      uCutAlpha: { value: 1 },
      uPaper: { value: new THREE.Color(o.paper ?? GD.paper) },
      uInk: { value: new THREE.Color(GD.ink) },
      uEdge: { value: new THREE.Color(GD.paperShade) },
    },
  });
  const mesh = new THREE.Mesh(geo, mat);
  return {
    mesh,
    mat,
    refresh() {
      for (const t of Object.values(texes)) t.needsUpdate = true;
    },
  };
}

/** a soft contact shadow of `shape` (shape units), multiplied onto the surface below; place it just under the part */
export function softShadow(shape: THREE.Shape, o: { blur?: number; strength?: number; px?: number } = {}) {
  const pts = shape.getPoints(96);
  const box = new THREE.Box2().setFromPoints(pts);
  const blur = o.blur ?? 0.12;
  const pad = blur * 3;
  const w = box.max.x - box.min.x + 2 * pad, h = box.max.y - box.min.y + 2 * pad;
  const ppu = o.px ?? 64;
  const cv = document.createElement('canvas');
  cv.width = Math.max(4, Math.round(w * ppu));
  cv.height = Math.max(4, Math.round(h * ppu));
  const c = cv.getContext('2d')!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, cv.width, cv.height);
  c.filter = `blur(${blur * ppu}px)`;
  c.fillStyle = `rgba(40,26,14,${o.strength ?? 0.55})`;
  c.beginPath();
  pts.forEach((p, i) => {
    const x = (p.x - box.min.x + pad) * ppu, y = (box.max.y + pad - p.y) * ppu;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  });
  c.closePath();
  c.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(box.min.x - pad + w / 2, box.min.y - pad + h / 2, 0);
  const mat = new THREE.MeshBasicMaterial({ map: t, blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, premultipliedAlpha: true });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 1;
  return m;
}
