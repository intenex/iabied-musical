import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fitText, drawFitted, type FitOptions } from '../../../kit/fit.ts';
import { HALL_U, HALL_GLSL } from '../../../heroes/wl-light.ts';
import { unAgx } from '../../../heroes/wd-print.ts';
import { loadFonts } from '../../../../motion/fonts.ts';
import type { WlFrame } from '../../../heroes/wl-frame.ts';
import { WL } from '../palette.ts';

/**
 * THE END CARD (builder E, the outro): the gallery's last printed card, on its own museum label stand in front of
 * the frame under the gold IF (sweep 7: `setPose` with WlFrame.cardStand; it was propped on the tool shelf, over the
 * cloth's lower border: `place`), in the museum's house style (the labels' board and type, wl-label.ts): NOBODY HAS BUILT IT YET.
 * / WE STILL GET TO DECIDE. / IfAnyoneBuildsIt.com/act / the film's title. Laid out with kit/fit.ts in boxes on the
 * card (never a fixed size), lit by the hall's light. Words: copy.ts › SHARED.endCard (order: E_OUTRO.card).
 *
 *   const card = await EndCard.create(SHARED.endCard);  ctx.group.add(card.group);  card.place(frame);
 *   card.face(u, v) → world point on its face (u 0 left → 1 right, v 0 bottom → 1 top); card.normal()
 */

/** the card (m), its lean back against the stretcher (rad), and how far left of the IF's centre it stands (m) */
export const CARD = { w: 0.33, h: 0.22, thick: 0.006, lean: THREE.MathUtils.degToRad(13), dx: -0.12, px: 4400, gain: 1.35, curve: 2.75 };

export interface EndCardWords {
  line1: string;
  line2: string;
  act: string;
  title: string;
  sub: string;
}

const INK = WL.labelInk;
const ACCENT = '#7A2E22';

let LUT: THREE.DataTexture | null = null;
/** display grey → the albedo that shows as that grey under the hall's reference light (as wl-label's card) */
function lut() {
  if (LUT) return LUT;
  const N = 256;
  const d = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const a = unAgx([i / (N - 1), i / (N - 1), i / (N - 1)]);
    d.set([a[0], a[1], a[2], 1], i * 4);
  }
  LUT = new THREE.DataTexture(d, N, 1, THREE.RGBAFormat, THREE.FloatType);
  LUT.minFilter = LUT.magFilter = THREE.NearestFilter;
  LUT.needsUpdate = true;
  return LUT;
}

function printCard(words: EndCardWords) {
  const W = Math.round(CARD.w * CARD.px);
  const H = Math.round(CARD.h * CARD.px);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = WL.label;
  c.fillRect(0, 0, W, H);
  // the board's fibre: a faint mottle
  for (let i = 0; i < 2600; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    c.fillStyle = `rgba(120,100,70,${0.025 + 0.02 * ((i * 7) % 3)})`;
    c.fillRect(Math.abs(x) * W, Math.abs(y) * H, 2 + (i % 3), 1);
  }
  const m = W * 0.075;
  const inner = W - 2 * m;
  const fit = (text: string, box: { x: number; y: number; w: number; h: number }, o: Partial<FitOptions> & { maxSize: number }, color: string) => {
    const r = fitText(c, text, box, { id: `life/outro/card/${text.slice(0, 12)}`, family: 'Fraunces', weight: 600, padding: 0, align: 'left', valign: 'top', ...o });
    c.fillStyle = color;
    drawFitted(c, r);
    return r;
  };
  let y = H * 0.12;
  const capH = H * 0.11;
  fit(words.line1, { x: m, y, w: inner, h: capH * 1.25 }, { maxSize: capH * 1.25, upper: true, tracking: 0.03, maxLines: 1 }, INK);
  y += capH * 1.55;
  fit(words.line2, { x: m, y, w: inner, h: capH * 1.25 }, { maxSize: capH * 1.25, upper: true, tracking: 0.03, maxLines: 1 }, ACCENT);
  y += capH * 1.85;
  c.fillStyle = 'rgba(30,28,26,0.55)';
  c.fillRect(m, y, inner * 0.22, Math.max(2, H * 0.004));
  y += H * 0.06;
  fit(words.act, { x: m, y, w: inner, h: capH * 1.05 }, { maxSize: capH * 1.0, italic: true, weight: 400, maxLines: 1 }, INK);
  y += capH * 1.6;
  fit(words.title, { x: m, y, w: inner, h: capH * 0.62 }, { maxSize: capH * 0.55, upper: true, tracking: 0.14, weight: 600, maxLines: 1 }, 'rgba(30,28,26,0.82)');
  y += capH * 0.9;
  fit(words.sub, { x: m, y, w: inner, h: capH * 0.52 }, { maxSize: capH * 0.42, upper: true, tracking: 0.12, weight: 400, maxLines: 1 }, 'rgba(30,28,26,0.7)');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

/**
 * THE CARD AS A MOUNTED BOARD (sweep 10 round 8; critic 8 AAA 1 and 3: "the sign a flat white card", "pure flat white
 * with no edge, tooth or shadow"): the last image of the show. The card's four edges are the board's cut core, a shade
 * under the face's white (`edge` × the face's paper), and the card stands off its oak backboard with a soft shade round
 * it on the oak (`shade`: how dark at the card's edge; `reach` m it fades over; `drop` m it sits low, as the room's
 * light comes from above). `on: false` (or `--q "&wledge=0"`) = the flat card as before (no shade mesh, white edges).
 * A/B: `--q "&wledge=edge,shade,reach,drop"`.
 */
export const CARD_EDGE = (() => {
  const d = { on: true, edge: 0.74, shade: 0.55, reach: 0.01, drop: 0.004 };
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('wledge') : null;
  if (q === '0') d.on = false;
  else if (q) {
    const v = q.split(',').map(Number);
    (['edge', 'shade', 'reach', 'drop'] as const).forEach((n, i) => { if (Number.isFinite(v[i])) d[n] = v[i]; });
  }
  return d;
})();

/** the card's soft shade on its backboard (CARD_EDGE): a rounded-rect falloff just behind the card, on the board */
function standOff() {
  const E = CARD_EDGE;
  const W = CARD.w + 2 * E.reach, H = CARD.h + 2 * E.reach;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.ShaderMaterial({
      uniforms: { uHalf: { value: new THREE.Vector2(CARD.w / 2, CARD.h / 2) }, uReach: { value: E.reach }, uK: { value: E.shade } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform vec2 uHalf; uniform float uReach; uniform float uK; varying vec2 vP;
        void main(){
          vec2 d = max(abs(vP) - uHalf, 0.0);
          float a = uK * (1.0 - smoothstep(0.0, uReach, length(d)));
          gl_FragColor = vec4(0.0, 0.0, 0.0, a);
        }`,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  // on the board's face, just behind the card (the card's centre is thick/2 + 0.6 mm off the board)
  m.position.set(0, -E.drop, -CARD.thick / 2 - 0.0004);
  m.renderOrder = 2;
  return m;
}

export class EndCard {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  private constructor(tex: THREE.Texture) {
    const geo = new RoundedBoxGeometry(CARD.w, CARD.h, CARD.thick, 2, CARD.thick * 0.4);
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...HALL_U, map: { value: tex }, uLut: { value: lut() }, uFill: { value: 0.12 }, uGain: { value: CARD.gain }, uCurve: { value: CARD.curve }, uEdge: { value: CARD_EDGE.on ? CARD_EDGE.edge : 1 } },
      vertexShader: /* glsl */ `
        varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vFront;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv;
          vFront = step(0.5, normal.z); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        ${HALL_GLSL}
        uniform sampler2D map; uniform sampler2D uLut; uniform float uFill; uniform float uGain; uniform float uCurve; uniform float uEdge;
        varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vFront;
        float lu(float v){ return texture2D(uLut, vec2(clamp(v, 0.0, 1.0) * (255.0 / 256.0) + 0.5 / 256.0, 0.5)).r; }
        void main(){
          vec3 n = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          vec3 tx = vFront > 0.5 ? texture2D(map, vUv).rgb : vec3(0.93, 0.91, 0.86) * (abs(n.z) < 0.5 ? uEdge : 1.0);
          // printed colour → albedo: a steep curve so the ink prints near-black against the white board (the
          // board's display white maps to uGain; the ink falls ~300× below it)
          vec3 alb = uGain * pow(clamp(tx / 0.957, 0.0, 1.2), vec3(uCurve));
          vec3 c = alb * (hallIrrSoft(vW, n, 0.1) + uSkyCol * uFill);
          // a matte board: only a faint sheen at grazing angles (the env reflection would lift the ink)
          float fres = pow(1.0 - max(dot(n, V), 0.0), 5.0);
          c += hallSpec(vW, n, V, 0.6) * fres * 0.05;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.group.add(this.mesh);
    if (CARD_EDGE.on) this.group.add(standOff());
  }
  static async create(words: EndCardWords) {
    await loadFonts();
    await document.fonts.ready;
    return new EndCard(printCard(words));
  }
  /** prop it on the frame's shelf under the IF, leaning back against the bottom stretcher */
  place(frame: WlFrame, dx = CARD.dx) {
    const s = frame.shelf(frame.ifLocalX() + dx, 0.72);
    const g = this.group;
    g.position.copy(s.p);
    g.rotation.set(0, 0, 0);
    g.rotateY(s.yaw);
    g.rotateX(-CARD.lean);
    g.translateY(CARD.h / 2);
    g.translateZ(CARD.thick / 2 + 0.001);
    g.updateMatrixWorld(true);
  }
  /** set it at a world pose (the outro: on its stand, WlFrame.cardStand) */
  setPose(pos: THREE.Vector3, quat: THREE.Quaternion) {
    this.group.position.copy(pos);
    this.group.quaternion.copy(quat);
    this.group.updateMatrixWorld(true);
  }
  face(u = 0.5, v = 0.5) {
    this.group.updateMatrixWorld(true);
    return new THREE.Vector3((u - 0.5) * CARD.w, (v - 0.5) * CARD.h, CARD.thick / 2).applyMatrix4(this.group.matrixWorld);
  }
  normal() {
    this.group.updateMatrixWorld(true);
    return new THREE.Vector3(0, 0, 1).transformDirection(this.group.matrixWorld);
  }
}
