import * as THREE from 'three';
import { GdBook, GdPage, INKC, gdPaperMaterial, mkCanvas, mkTexture } from './gd-book.ts';

/**
 * Builder B's bridge to gd-a's book (heroes/gd-book.ts) for No. 15: how the crucible's and Death's own drawings
 * become the book's paper and ink.
 *
 * Builder B draws ink as ALPHA (any colour; alpha = how much ink) on transparent canvases, and hand-colour as
 * real pigment with alpha. These helpers turn that into the book's conventions:
 *
 *   redInk(canvas) → canvas            alpha ink → the book's ink texture (INKC.black on black)
 *   printInto(page, x, y, w, h, ink, o?)  print an alpha-ink canvas into a page's ink at page cm (x, y = the
 *                                      rect's centre; w × h cm); o.knockout: first clear the page's ink under
 *                                      o.mask's alpha (a printed object covering what is behind it)
 *   paintInto(page, x, y, w, h, wash)  lay a pigment canvas into the page's hand-colour
 *   bookPart(book, shape, o) → Part    a cut paper part with real thickness: the book's laid paper, its front
 *                                      and back printed from alpha-ink canvases covering o.rect, a cut edge;
 *                                      lit by the book's lights, casting and taking shadows
 *   inkLayer(book, w, h, px) → Layer   a transparent layer of printed ink lying on a page (redrawn per frame for
 *                                      the fire's flames and the fumes): draw white on its canvas, commit()
 *   washLayer(w, h, color) → Mesh      a glaze multiplied over what lies beneath (an animated hand-colour)
 *   engraveRender(renderer, objects, o) → { ink, mask, project }   render 3D meshes OFFSCREEN as a copperplate
 *                                      engraving (burin lines that follow the form, crossing in shadow, a
 *                                      keyline; optional brick coursing) into an alpha-ink canvas, so a 3D
 *                                      model prints into the page as one print with its paper and plate tone
 *
 * Owner: builder B (gd-b).
 */

/** alpha ink → the book's ink texture convention (red = warm black ink, on black) */
export function redInk(src: HTMLCanvasElement) {
  const [tv, t] = mkCanvas(src.width, src.height);
  t.fillStyle = INKC.black;
  t.fillRect(0, 0, tv.width, tv.height);
  t.globalCompositeOperation = 'destination-in';
  t.drawImage(src, 0, 0);
  const [cv, c] = mkCanvas(src.width, src.height);
  c.fillStyle = '#000';
  c.fillRect(0, 0, cv.width, cv.height);
  c.globalCompositeOperation = 'lighter';
  c.drawImage(tv, 0, 0);
  return cv;
}

/** alpha ink tinted to INKC.black, transparent elsewhere (to draw with 'lighter' into a page) */
function tinted(src: HTMLCanvasElement, color: string) {
  const [tv, t] = mkCanvas(src.width, src.height);
  t.fillStyle = color;
  t.fillRect(0, 0, tv.width, tv.height);
  t.globalCompositeOperation = 'destination-in';
  t.drawImage(src, 0, 0);
  return tv;
}

/** print an alpha-ink canvas into a page's ink at page cm (x, y = centre of a w × h cm rect) */
export function printInto(page: GdPage, x: number, y: number, w: number, h: number, ink: HTMLCanvasElement, o: { mask?: HTMLCanvasElement; color?: string } = {}) {
  page.draw((c, S) => {
    const dx = S.x(x - w / 2), dy = S.y(y + h / 2), dw = S.s(w), dh = S.s(h);
    if (o.mask) {
      // knock out what is printed behind the object (paper shows inside its silhouette)
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.drawImage(tinted(o.mask, '#000'), dx, dy, dw, dh);
      c.restore();
    }
    c.imageSmoothingQuality = 'high';
    c.drawImage(tinted(ink, o.color ?? INKC.black), dx, dy, dw, dh);
  });
}

/** lay a pigment canvas (RGBA) into the page's hand-colour at page cm */
export function paintInto(page: GdPage, x: number, y: number, w: number, h: number, wash: HTMLCanvasElement) {
  page.paint((c, S) => {
    c.imageSmoothingQuality = 'high';
    c.drawImage(wash, S.x(x - w / 2), S.y(y + h / 2), S.s(w), S.s(h));
  });
}

// ---------------------------------------------------------------- cut paper parts
export interface Face {
  /** ink as alpha (draw in any colour) */
  ink: HTMLCanvasElement;
  /** hand-colour: real pigment colours with alpha */
  wash?: HTMLCanvasElement;
}
export interface PartOpts {
  /** the canvases' extent in the shape's units (cm): [x0, y0, w, h] */
  rect: [number, number, number, number];
  front: Face;
  /** the back, drawn as seen from behind */
  back?: Face;
  /** paper thickness (cm), default 0.025 */
  thick?: number;
  seed?: number;
  age?: number;
  /** the cut edge's colour */
  edge?: THREE.ColorRepresentation;
  /** don't cast shadows (a part pasted flat) */
  noShadow?: boolean;
}
export interface Part {
  group: THREE.Group;
  front: THREE.Mesh;
  back: THREE.Mesh;
  frontMat: THREE.MeshStandardMaterial;
  backMat: THREE.MeshStandardMaterial;
}

function remapUV(geo: THREE.BufferGeometry, r: [number, number, number, number]) {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - r[0]) / r[2];
    uv[i * 2 + 1] = (pos.getY(i) - r[1]) / r[3];
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** the cut edge of a paper part: a thin wall round the shape's outline (and its holes) from z = −thick to 0 */
export function edgeWall(shape: THREE.Shape, thick: number) {
  const loops: THREE.Vector2[][] = [shape.getPoints(160), ...shape.holes.map((h) => h.getPoints(64))];
  const P: number[] = [], N: number[] = [];
  for (const pts of loops) {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if (a.distanceTo(b) < 1e-6) continue;
      const nx = b.y - a.y, ny = -(b.x - a.x);
      const l = Math.hypot(nx, ny) || 1;
      const n = [nx / l, ny / l, 0];
      const q = [
        [a.x, a.y, 0], [b.x, b.y, 0], [b.x, b.y, -thick],
        [a.x, a.y, 0], [b.x, b.y, -thick], [a.x, a.y, -thick],
      ];
      for (const v of q) {
        P.push(...v);
        N.push(...n);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return g;
}

let seedN = 40;
/** a cut paper part in the book's paper: front at z = 0 (facing +z), back at z = −thick, a cut edge between */
export function bookPart(book: GdBook, shape: THREE.Shape, o: PartOpts): Part {
  const thick = o.thick ?? 0.025;
  const [x0, y0, w, h] = o.rect;
  const geo = new THREE.ShapeGeometry(shape, 48);
  remapUV(geo, o.rect);
  const seed = o.seed ?? seedN++;
  const washTex = (cv?: HTMLCanvasElement) => {
    if (!cv) return null;
    const t = mkTexture(cv, false);
    t.premultiplyAlpha = true;
    return t;
  };
  const frontMat = gdPaperMaterial({ size: [w, h], ink: mkTexture(redInk(o.front.ink), false), wash: washTex(o.front.wash), seed, age: o.age ?? 0.6 });
  const backMat = gdPaperMaterial({
    size: [w, h],
    ink: o.back ? mkTexture(redInk(o.back.ink), false) : null,
    wash: washTex(o.back?.wash),
    seed: seed + 3,
    age: (o.age ?? 0.6) + 0.15,
    side: THREE.BackSide,
    flipU: true,
  });
  const group = new THREE.Group();
  const front = new THREE.Mesh(geo, frontMat);
  const back = new THREE.Mesh(geo, backMat);
  back.position.z = -thick;
  const edge = new THREE.Mesh(edgeWall(shape, thick), new THREE.MeshStandardMaterial({ color: o.edge ?? 0xcdbb94, roughness: 0.95 }));
  group.add(front, back, edge);
  book.adopt(group, 0.02);
  if (o.noShadow) group.traverse((m) => ((m as THREE.Mesh).castShadow = false));
  void x0;
  void y0;
  return { group, front, back, frontMat, backMat };
}

// ---------------------------------------------------------------- animated ink and wash layers
export interface Layer {
  mesh: THREE.Mesh;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** px per cm */
  px: number;
  /** cm → canvas px (x, y = cm from the layer's centre, y up) */
  X(x: number): number;
  Y(y: number): number;
  clear(): void;
  commit(): void;
}

/** a transparent layer of printed ink on a page (w × h cm, centred on its origin): draw WHITE on its canvas */
export function inkLayer(book: GdBook, w: number, h: number, px = 90): Layer {
  const [cv, c] = mkCanvas(w * px, h * px);
  const tex = mkTexture(cv, false);
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.028, 0.022, 0.018), roughness: 0.62, transparent: true, alphaMap: tex, depthWrite: false });
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  mat.polygonOffsetUnits = -4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  book.adopt(mesh, 0.02);
  mesh.castShadow = false;
  return {
    mesh,
    canvas: cv,
    ctx: c,
    px,
    X: (x) => (x + w / 2) * px,
    Y: (y) => (h / 2 - y) * px,
    clear() {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, cv.width, cv.height);
      c.fillStyle = '#000';
      c.fillRect(0, 0, cv.width, cv.height);
      c.fillStyle = '#fff';
      c.strokeStyle = '#fff';
    },
    commit() {
      tex.needsUpdate = true;
    },
  };
}

/** a glaze (w × h cm) multiplied over what lies beneath; mask: an alpha canvas for its shape; set .material.color */
export function washLayer(w: number, h: number, mask: HTMLCanvasElement, color: THREE.ColorRepresentation) {
  const [cv, c] = mkCanvas(mask.width, mask.height);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, cv.width, cv.height);
  const tint = new THREE.Color(color);
  const mat = new THREE.ShaderMaterial({
    uniforms: { tMask: { value: mkTexture(mask, false) }, uCol: { value: tint }, uK: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tMask; uniform vec3 uCol; uniform float uK; varying vec2 vUv;
      void main(){ float a = texture2D(tMask, vUv).a * uK; gl_FragColor = vec4(mix(vec3(1.0), uCol, a), 1.0); }`,
    blending: THREE.MultiplyBlending,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
  });
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -3;
  mat.polygonOffsetUnits = -6;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.renderOrder = 3;
  void cv;
  return m;
}

// ---------------------------------------------------------------- the offscreen engraver
export interface EngraveOpts {
  /** lines per cm: [along the form (uv.y), crossing (uv.x)] */
  freq?: [number, number];
  darken?: number;
  spec?: number;
  /** brick coursing: [courses along uv.y, bricks around uv.x] */
  brick?: [number, number];
  /** keyline width (cm), default 0.035 */
  keyline?: number;
  /** a flat dark fill (an opening: the fire's mouth) */
  solid?: number;
}

const ENG_VERT = /* glsl */ `
  varying vec2 vUv; varying vec3 vN; varying vec3 vO; varying vec3 vVP;
  void main(){
    vUv = uv; vO = position;
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vVP = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const ENG_FRAG = /* glsl */ `
  uniform vec3 uKey; uniform vec2 uFreq; uniform float uDarken, uSpec, uBrick, uSolid; uniform vec2 uBrickN;
  varying vec2 vUv; varying vec3 vN; varying vec3 vO; varying vec3 vVP;
  float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h13(i), h13(i+vec3(1,0,0)), f.x), mix(h13(i+vec3(0,1,0)), h13(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h13(i+vec3(0,0,1)), h13(i+vec3(1,0,1)), f.x), mix(h13(i+vec3(0,1,1)), h13(i+vec3(1,1,1)), f.x), f.y), f.z); }
  float cov(float f, float w){
    float aa = fwidth(f) * 0.9;
    float x = abs(fract(f) - 0.5);
    float c = 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, x);
    return mix(c, w, smoothstep(0.3, 0.7, aa));
  }
  void main(){
    if (uSolid > 0.0) { gl_FragColor = vec4(uSolid, 0.0, 0.0, 1.0); return; }
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    vec3 v = vec3(0.0, 0.0, 1.0);
    float dif = max(dot(n, uKey), 0.0);
    float rim = pow(1.0 - max(dot(n, v), 0.0), 2.0);
    float spec = pow(max(dot(reflect(-uKey, n), v), 0.0), 20.0) * uSpec;
    float D = clamp(1.0 - (0.14 + 0.92 * dif) + uDarken + 0.22 * rim - 0.9 * spec, 0.0, 1.0);
    // the burin wanders a little
    float wob = (vn(vO * 2.3) - 0.5) * 0.22;
    float f1 = vUv.y * uFreq.x + wob;
    float f2 = vUv.x * uFreq.y + 0.25 + wob * 0.5;
    float ink = cov(f1, clamp(0.03 + D * 0.78, 0.0, 0.88));
    ink = max(ink, cov(f2, clamp((D - 0.5) * 1.5, 0.0, 0.75)));
    ink = max(ink, cov((f1 + f2) * 0.7071, clamp((D - 0.78) * 2.0, 0.0, 0.7)));
    if (uBrick > 0.5) {
      float cy = vUv.y * uBrickN.x;
      float row = floor(cy);
      float bx = vUv.x * uBrickN.y + 0.5 * mod(row, 2.0) + 0.08 * (h13(vec3(row, 1.0, 2.0)) - 0.5);
      // the mortar courses and the staggered joints, heavier on the shadow side
      float mort = cov(cy + 0.5, 0.07 + 0.1 * D);
      float joint = cov(bx + 0.5, 0.05 + 0.08 * D) * (1.0 - cov(cy + 0.5, 0.2));
      // a few bricks darker (burnt), a few chipped
      float burnt = step(0.86, h13(vec3(row, floor(bx), 5.0))) * 0.35;
      ink = max(ink, max(mort, joint));
      ink = max(ink, cov(f1 * 1.0 + 0.5, burnt));
    }
    gl_FragColor = vec4(clamp(ink, 0.0, 1.0), 0.0, 0.0, 1.0);
  }`;
const HULL_VERT = /* glsl */ `
  uniform float uW;
  void main(){
    vec3 n = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    mv.xy += normalize(n.xy + vec2(1e-5)) * uW;
    gl_Position = projectionMatrix * mv;
  }`;
const HULL_FRAG = /* glsl */ `void main(){ gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0); }`;

export interface EngraveItem {
  mesh: THREE.Mesh;
  o?: EngraveOpts;
}

/**
 * Render meshes (in their own frame: x right, y up, the viewer at +z; orthographic) as a copperplate engraving.
 * o.rect = [x0, y0, w, h] (cm, the view), o.px = canvas px per cm, o.key = the engraver's light (view space).
 * Returns ink (alpha), mask (the objects' silhouette, alpha) and project(p) → the point's position in rect cm.
 */
export function engraveRender(renderer: THREE.WebGLRenderer, items: EngraveItem[], o: { rect: [number, number, number, number]; px: number; key?: THREE.Vector3; ss?: number; view?: THREE.Matrix4 }) {
  const [x0, y0, w, h] = o.rect;
  const ss = o.ss ?? 2;
  const W = Math.round(w * o.px * ss), H = Math.round(h * o.px * ss);
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  if (o.view) root.applyMatrix4(o.view);
  scene.add(root);
  const cam = new THREE.OrthographicCamera(x0, x0 + w, y0 + h, y0, -100, 100);
  cam.position.set(0, 0, 50);
  cam.lookAt(0, 0, 0);
  cam.position.set(0, 0, 50);
  cam.updateMatrixWorld(true);
  // the ortho frustum is in camera space: shift it so the view covers rect
  cam.left = x0;
  cam.right = x0 + w;
  cam.top = y0 + h;
  cam.bottom = y0;
  cam.updateProjectionMatrix();
  const key = (o.key ?? new THREE.Vector3(-0.55, 0.62, 0.56)).clone().normalize();
  const mats: THREE.Material[] = [];
  for (const it of items) {
    const e = it.o ?? {};
    const m = new THREE.ShaderMaterial({
      vertexShader: ENG_VERT,
      fragmentShader: ENG_FRAG,
      side: THREE.DoubleSide,
      uniforms: {
        uKey: { value: key },
        uFreq: { value: new THREE.Vector2(...(e.freq ?? [40, 60])) },
        uDarken: { value: e.darken ?? 0 },
        uSpec: { value: e.spec ?? 0.2 },
        uBrick: { value: e.brick ? 1 : 0 },
        uBrickN: { value: new THREE.Vector2(...(e.brick ?? [1, 1])) },
        uSolid: { value: e.solid ?? 0 },
      },
    });
    m.toneMapped = false;
    mats.push(m);
    const mesh = new THREE.Mesh(it.mesh.geometry, m);
    mesh.matrix.copy(it.mesh.matrixWorld);
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
    const kw = e.keyline ?? 0.035;
    if (kw > 0) {
      const hm = new THREE.ShaderMaterial({ vertexShader: HULL_VERT, fragmentShader: HULL_FRAG, side: THREE.BackSide, uniforms: { uW: { value: kw } } });
      hm.toneMapped = false;
      mats.push(hm);
      const hull = new THREE.Mesh(it.mesh.geometry, hm);
      hull.matrix.copy(it.mesh.matrixWorld);
      hull.matrixAutoUpdate = false;
      root.add(hull);
    }
  }
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: true, samples: 0 });
  const prevRT = renderer.getRenderTarget();
  const prevClear = renderer.getClearColor(new THREE.Color());
  const prevAlpha = renderer.getClearAlpha();
  const prevShadow = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 0);
  renderer.clear(true, true, true);
  renderer.render(scene, cam);
  const buf = new Uint8Array(W * H * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
  renderer.setRenderTarget(prevRT);
  renderer.setClearColor(prevClear, prevAlpha);
  renderer.shadowMap.enabled = prevShadow;
  rt.dispose();
  for (const m of mats) m.dispose();
  // into canvases (flip y), then down-sample
  const [big, bc] = mkCanvas(W, H);
  const [bigM, bm] = mkCanvas(W, H);
  const img = bc.createImageData(W, H);
  const imgM = bm.createImageData(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const s = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4;
      img.data[d] = img.data[d + 1] = img.data[d + 2] = 0;
      img.data[d + 3] = buf[s];
      imgM.data[d + 3] = buf[s + 3];
    }
  bc.putImageData(img, 0, 0);
  bm.putImageData(imgM, 0, 0);
  const [ink, ic] = mkCanvas(W / ss, H / ss);
  ic.imageSmoothingQuality = 'high';
  ic.drawImage(big, 0, 0, ink.width, ink.height);
  const [mask, mc] = mkCanvas(W / ss, H / ss);
  mc.imageSmoothingQuality = 'high';
  mc.drawImage(bigM, 0, 0, mask.width, mask.height);
  const project = (p: THREE.Vector3) => {
    const q = p.clone();
    if (o.view) q.applyMatrix4(o.view);
    return new THREE.Vector2(q.x, q.y);
  };
  return { ink, mask, project };
}
