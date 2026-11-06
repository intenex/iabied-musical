import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { texture, paperTone } from '../../../heroes/hc-art.ts';
import { officeMat } from '../../../heroes/hc-office.ts';
import { clamp01, smooth } from '../../../kit/anim.ts';
import { bookCover, bookPage, versoPage } from './coda-art.ts';
import { CODA } from '../copy.ts';

/**
 * CODA · THE STORY OF US (builder E): a leather-bound book lying open on the
 * desk. Its leaves riffle BACK, from the film's own story (a hundred letters,
 * the planets, the cat…) through our history (the telescope, the press, the
 * ships, the first song, the first fire) to Chapter One (a hand on a cave wall);
 * then the front cover swings over and closes it.
 *
 * Book frame (the group): the spine runs along z at x = 0 on the desk (y = 0);
 * the right-hand pages lie toward +x, the left toward -x; the page tops point
 * to -z (readable from a camera at +z). BOOK.page is the leaf size.
 *
 *   const book = new StoryBook(cin); await book.ready
 *   group.add(book.group); book.group.position/rotation as you like
 *   book.update({ turns, close, candle })    every sub-frame:
 *     turned  how many leaves have turned back (0 .. book.leaves; fractional = mid-turn,
 *             several leaves can be in the air at once: see riffle())
 *     close   0 open .. 1 the front cover closed over
 *   riffle(t, t0, t1, n, dur) → per-leaf turn progress list (0..1) for a riffle from t0 to t1
 *   book.pagePos(i)  world centre of picture page i on the right (camera targets)
 */

export const BOOK = { page: { w: 0.15, h: 0.21 }, board: { w: 0.158, h: 0.218, t: 0.005 }, block: 0.018 };
/**
 * Thin paper is translucent: a leaf's face shows this share of the candle light falling on its far face.
 * (Round 3, a photosensitivity fix: in the riffle each turning leaf's back faced away from the candle and flicked
 * dark blue across the lit left page, so the top-left of the frame strobed at 7.5-8 a second. Lit through, a
 * turning leaf stays near the page's brightness and each one is a small change in the picture.)
 */
export const LEAF_TRANSLUCENCY = 0.6;
/**
 * Paper scatters the light it catches, so a leaf just lifting off the stack stays nearly as bright as the page under
 * it: its shading normal leans this much further toward the vertical than the leaf itself (0 = the true bend). The
 * candle is low and to the left, so a leaf tilted a few degrees lost a third of its light and every leaf of the riffle
 * dimmed the whole left page as it lifted (round 3, with LEAF_TRANSLUCENCY).
 */
export const LEAF_SOFT = 3;

const LEAF_HEAD = /* glsl */ `
  uniform float uPhi, uCurve, uLift, uW, uSoft;
`;
// the leaf bends as an arc: its direction at distance s from the spine is phi0 + c·s
const LEAF_POS = /* glsl */ `
  float s = position.x;
  float c = uCurve / uW;
  float ph = uPhi + c * s;
  vec3 transformed;
  if (abs(c) < 1e-3) transformed = vec3(s * cos(uPhi), s * sin(uPhi), -position.y);
  else transformed = vec3((sin(ph) - sin(uPhi)) / c, (cos(uPhi) - cos(ph)) / c, -position.y);
  transformed.y += uLift;
`;
const LEAF_NRM = /* glsl */ `
  float s_n = position.x;
  float ph_n = uPhi + (uCurve / uW) * s_n;
  vec3 objectNormal = normalize(vec3(-sin(ph_n), cos(ph_n) * (1.0 + uSoft), 0.0));
  #ifdef USE_TANGENT
    vec3 objectTangent = vec3(cos(ph_n), sin(ph_n), 0.0);
  #endif
`;

// the candle light through the paper: on the face we see, the share of the light on its far face (view space)
const LEAF_TRANS = /* glsl */ `
  {
    vec3 toC = uCandleV + vViewPosition;
    float d2 = max(1e-4, dot(toC, toC));
    float far = max(0.0, -dot(normal, toC) * inversesqrt(d2));
    totalEmissiveRadiance += diffuseColor.rgb * uTrans * far / d2;
  }
`;
/** the candle, shared by every leaf: its world position, its view-space position (set per draw), its light (colour x
 *  intensity x LEAF_TRANSLUCENCY / pi) */
const CANDLE = { world: new THREE.Vector3(0, 10, 0), uCandleV: { value: new THREE.Vector3() }, uTrans: { value: new THREE.Color(0, 0, 0) } };

class Leaf {
  readonly front: THREE.Mesh;
  readonly back: THREE.Mesh;
  readonly u = { uPhi: { value: Math.PI }, uCurve: { value: 0 }, uLift: { value: 0 }, uW: { value: BOOK.page.w }, uSoft: { value: LEAF_SOFT } };
  constructor(cin: Cinema, recto: THREE.Texture, verso: THREE.Texture) {
    const geo = new THREE.PlaneGeometry(BOOK.page.w, BOOK.page.h, 24, 2);
    geo.translate(BOOK.page.w / 2, 0, 0);
    const mk = (map: THREE.Texture, side: THREE.Side, flip: boolean) => {
      const m = officeMat(cin, { map, color: paperTone(), roughness: 0.88, env: 0.05, side });
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, this.u, { uCandleV: CANDLE.uCandleV, uTrans: CANDLE.uTrans });
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform vec3 uCandleV, uTrans;')
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${LEAF_TRANS}`);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', `#include <common>\n${LEAF_HEAD}`)
          .replace('#include <begin_vertex>', LEAF_POS)
          .replace('#include <beginnormal_vertex>', LEAF_NRM);
        if (flip) sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.x = 1.0 - vMapUv.x;\n#endif');
      };
      m.customProgramCacheKey = () => `hc-leaf-${flip ? 'v' : 'r'}`;
      const mesh = new THREE.Mesh(geo, m);
      mesh.onBeforeRender = (_r, _s, cam) => void CANDLE.uCandleV.value.copy(CANDLE.world).applyMatrix4(cam.matrixWorldInverse);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      return mesh;
    };
    this.front = mk(recto, THREE.FrontSide, false);
    this.back = mk(verso, THREE.BackSide, true);
  }
  set(phi: number, curve: number, lift: number) {
    this.u.uPhi.value = phi;
    this.u.uCurve.value = curve;
    this.u.uLift.value = lift;
  }
}

/**
 * per-leaf turn progress (0..1) for n leaves riffling back between t0 and t1: each goes over in `dur` s, they leave
 * the stack on an even beat, and the last lands on t1. (Round 3, the flash fix: the leaves overlap as a fan, so the
 * page is never bared between them; the old riffle's slow last leaf bared it and dimmed it once more.)
 */
export function riffle(t: number, t0: number, t1: number, n: number, dur = 0.7): number[] {
  const out: number[] = [];
  const beat = Math.max(0, t1 - t0 - dur) / Math.max(1, n - 1);
  for (let i = 0; i < n; i++) out.push(smooth(clamp01((t - (t0 + beat * i)) / dur)));
  return out;
}

export class StoryBook {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  readonly leaves: number;
  private leafs: Leaf[] = [];
  private coverPivot = new THREE.Group();
  private leftBlock!: THREE.Mesh;
  private rightBlock!: THREE.Mesh;
  private base!: THREE.Mesh;

  constructor(cin: Cinema) {
    const pages = CODA.book.pages.length;
    const nLeaves = pages - 1;
    this.leaves = nLeaves;
    const leather = officeMat(cin, { map: texture(bookCover()), roughness: 0.55, env: 0.12 });
    const plainLeather = officeMat(cin, { color: 0x3a1510, roughness: 0.6, env: 0.1 });
    const endpaper = officeMat(cin, { color: 0xd9c9a4, roughness: 0.9, env: 0.04 });
    // page edges: fine lines
    const [ecv, ec] = (() => {
      const cv = document.createElement('canvas');
      cv.width = 64;
      cv.height = 256;
      return [cv, cv.getContext('2d')!] as const;
    })();
    ec.fillStyle = '#E8DCC0';
    ec.fillRect(0, 0, 64, 256);
    for (let y = 0; y < 256; y += 2) {
      ec.fillStyle = `rgba(120,100,70,${0.15 + 0.15 * ((y * 7) % 5) / 5})`;
      ec.fillRect(0, y, 64, 1);
    }
    const edges = officeMat(cin, { map: texture(ecv), roughness: 0.9, env: 0.04 });
    const B = BOOK.board;
    // the back board (under the right-hand pages) and the spine
    const boardGeo = new THREE.BoxGeometry(B.w, B.t, B.h);
    boardGeo.translate(B.w / 2, B.t / 2, 0);
    const back = new THREE.Mesh(boardGeo, [plainLeather, plainLeather, endpaper, plainLeather, plainLeather, plainLeather]);
    back.castShadow = back.receiveShadow = true;
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, B.h, 24, 1, true, Math.PI, Math.PI), plainLeather);
    spine.rotation.x = Math.PI / 2;
    spine.position.y = 0.004;
    this.group.add(back, spine);
    // the left board (open, lying flat under the left pages): the front cover, hinged at the spine
    const coverGeo = new THREE.BoxGeometry(B.w, B.t, B.h);
    coverGeo.translate(B.w / 2, B.t / 2, 0);
    // materials: +x, -x, +y (outside: the leather and its title, up when closed), -y (inside: endpaper), +z, -z
    const cover = new THREE.Mesh(coverGeo, [plainLeather, plainLeather, leather, endpaper, plainLeather, plainLeather]);
    cover.castShadow = cover.receiveShadow = true;
    this.coverPivot.add(cover);
    this.group.add(this.coverPivot);
    // the page blocks: thickness moves from left to right as the leaves turn back
    const blockGeo = new THREE.BoxGeometry(BOOK.page.w, 1, BOOK.page.h);
    blockGeo.translate(BOOK.page.w / 2, 0.5, 0);
    const pageTop = officeMat(cin, { color: 0xeee4cc, roughness: 0.9, env: 0.04 });
    this.rightBlock = new THREE.Mesh(blockGeo, [edges, edges, pageTop, pageTop, edges, edges]);
    this.leftBlock = new THREE.Mesh(blockGeo, [edges, edges, pageTop, pageTop, edges, edges]);
    for (const b of [this.rightBlock, this.leftBlock]) {
      b.castShadow = b.receiveShadow = true;
      this.group.add(b);
    }
    this.leftBlock.scale.x = -1;
    this.ready = (async () => {
      const verso = texture(versoPage());
      // the base right page: picture 0 (the newest), lying on the right block
      const baseGeo = new THREE.PlaneGeometry(BOOK.page.w, BOOK.page.h);
      baseGeo.rotateX(-Math.PI / 2);
      baseGeo.translate(BOOK.page.w / 2, 0, 0);
      this.base = new THREE.Mesh(baseGeo, officeMat(cin, { map: texture(bookPage(0)), color: paperTone(), roughness: 0.88, env: 0.05 }));
      this.base.receiveShadow = true;
      this.group.add(this.base);
      for (let i = 1; i <= nLeaves; i++) {
        const l = new Leaf(cin, texture(bookPage(i)), verso);
        this.leafs.push(l);
        this.group.add(l.front, l.back);
      }
    })();
  }

  /** turns: per-leaf progress 0..1 (riffle()); close 0..1; candle: the flame's world point and its light (colour x
   *  intensity, summed over its lights), which shows through the turning leaves (LEAF_TRANSLUCENCY) */
  update(o: { turns: number[]; close?: number; candle?: { pos: THREE.Vector3; light: THREE.Color } }) {
    if (o.candle) {
      CANDLE.world.copy(o.candle.pos);
      CANDLE.uTrans.value.copy(o.candle.light).multiplyScalar(LEAF_TRANSLUCENCY / Math.PI);
    }
    const n = this.leaves;
    const turned = o.turns.reduce((a, b) => a + b, 0);
    const T = BOOK.block;
    const bt = BOOK.board.t;
    const step = 0.0004;
    // the right block grows a little as leaves land; the left thins as they leave
    const right = T * 0.5 + T * 0.4 * (turned / n);
    const left = Math.max(0.001, T * 0.9 * (1 - turned / n));
    this.rightBlock.scale.y = right;
    this.rightBlock.position.y = bt;
    this.leftBlock.scale.y = left;
    this.leftBlock.position.y = bt;
    // once every leaf has gone over, the left side is the bare endpaper
    this.leftBlock.visible = turned < n - 0.02;
    this.base.position.y = bt + right + 0.0002;
    // each leaf rests on the left stack (phi = π) until it turns, then lands on the right (phi = 0)
    this.leafs.forEach((l, i) => {
      const p = o.turns[i] ?? 0;
      const phi = Math.PI * (1 - p);
      // a turning leaf bows: its free edge lags behind the turn
      const curve = Math.sin(Math.PI * p) * 0.9;
      const onL = bt + left + step * (n - i);
      const onR = bt + right + step * (i + 1);
      l.set(phi, curve, p <= 0 ? onL : p >= 1 ? onR : onL + (onR - onL) * p);
    });
    // the front cover swings from flat on the left (π) over to closed on the right (0)
    const e = smooth(clamp01(o.close ?? 0));
    const stackTop = bt + right + step * (n + 1);
    this.coverPivot.position.set(0, bt + (stackTop - bt) * e, 0);
    this.coverPivot.rotation.z = Math.PI * (1 - e);
  }

  /** world centre of the top page on the right (a camera target) */
  rightPageCentre(out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return out.set(BOOK.page.w / 2, BOOK.board.t + BOOK.block * 0.6, 0).applyMatrix4(this.group.matrixWorld);
  }
}
