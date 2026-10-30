import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { lamp, LAMP_GLSL } from './intro-look.ts';
import { TILE_D, TILE_T, TILE_W } from './v1-lattice.ts';
import { registerAtlas } from '../../../kit/tileqa.ts';

/**
 * The three hero cards: O, N, C. Each is a split-flap module: it stands up
 * out of the field, then flutters flap by flap from its letter to its number
 * (15, 14, 03) like a departures board, then folds back down face-up.
 */

const SLOT_W = 256;
const SLOT_H = Math.round((256 * TILE_D) / TILE_W);

export interface FlapAtlas {
  tex: THREE.CanvasTexture;
  slot(s: string): number;
  cols: number;
  rows: number;
}

let cache: FlapAtlas | null = null;
export function flapAtlas(strings: string[]): FlapAtlas {
  if (cache) return cache;
  const cols = 8;
  const rows = Math.ceil(strings.length / cols);
  const cv = document.createElement('canvas');
  cv.width = cols * SLOT_W;
  cv.height = rows * SLOT_H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  strings.forEach((s, i) => {
    const x = (i % cols) * SLOT_W + SLOT_W / 2;
    const y = Math.floor(i / cols) * SLOT_H;
    const size = s.length > 1 ? 250 : 262;
    c.font = `900 ${size}px "Big Shoulders Display"`;
    // the cap band centred on the card's split (the face's own cap height: Big Shoulders' is 0.8 em; a fixed
    // 0.36 em set the letters ~10 px high on the card, 2026-10-30)
    c.fillText(s, x, y + SLOT_H * 0.5 + c.measureText('H').actualBoundingBoxAscent / 2);
  });
  registerAtlas({ id: 'grown/v1-flap.ts flapAtlas', read: () => ({ data: c.getImageData(0, 0, cv.width, cv.height).data, width: cv.width, height: cv.height, channels: 4 }), slotW: SLOT_W, slotH: SLOT_H, cols, glyphs: strings, channel: 0, level: 127, light: true });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  const idx = new Map(strings.map((s, i) => [s, i]));
  cache = { tex, slot: (s) => idx.get(s) ?? 0, cols, rows };
  return cache;
}

export interface FlapSeq {
  /** strings shown in order */
  seq: string[];
  /** time the first flap starts */
  t0: number;
  /** seconds per flap */
  step: number;
}

function faceMaterial(atlas: FlapAtlas, half: 'top' | 'bottom') {
  return new THREE.ShaderMaterial({
    side: THREE.FrontSide,
    uniforms: {
      ...lamp,
      uTex: { value: atlas.tex },
      uSlot: { value: 0 },
      uCols: { value: atlas.cols },
      uRows: { value: atlas.rows },
      uInk: { value: 1 },
      uBlue: { value: 0 },
      uShade: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform float uSlot, uCols, uRows, uInk, uBlue, uShade;
      varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      ${NOISE}
      ${LAMP_GLSL}
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 V = normalize(cameraPosition - vW);
        // this quad covers one half of the card face
        vec2 uv = vec2(vUv.x, ${half === 'top' ? '0.5 + 0.5 * vUv.y' : '0.5 * vUv.y'});
        vec2 cell = vec2(mod(uSlot, uCols), floor(uSlot / uCols));
        vec2 tuv = vec2((cell.x + uv.x) / uCols, 1.0 - (cell.y + 1.0 - uv.y) / uRows);
        float ink = texture2D(uTex, tuv).r * uInk;
        vec3 L; vec3 E = lampAt(vW, L);
        float dif = max(dot(n, L), 0.0);
        vec3 bone = vec3(0.8, 0.76, 0.68);
        float fib = vnoise(vec3(uv * vec2(60.0, 80.0), 1.0)) * 0.06;
        vec3 paper = bone * (0.94 + fib) * E * (0.12 + 0.95 * dif) + bone * uAmb * 2.0;
        vec3 cher = vec3(0.24, 0.48, 1.0);
        vec3 inkCol = mix(vec3(0.02), cher * 2.0, uBlue);
        vec3 col = mix(paper, inkCol, ink);
        // the split: a hairline shadow at the hinge
        float hinge = ${half === 'top' ? '1.0 - smoothstep(0.0, 0.03, vUv.y)' : '1.0 - smoothstep(0.0, 0.03, 1.0 - vUv.y)'};
        col *= 1.0 - 0.7 * hinge;
        col *= 1.0 - uShade;
        col += uRimCol * pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.3;
        gl_FragColor = vec4(fogMix(col, vW), 1.0);
      }`,
  });
}

export class FlapCard {
  /** pivot at the card's back edge on the field; rotation.x stands it up */
  readonly pivot = new THREE.Group();
  readonly card = new THREE.Group();
  readonly flap = new THREE.Group();
  readonly upper: THREE.Mesh;
  readonly lower: THREE.Mesh;
  readonly flapFront: THREE.Mesh;
  readonly flapBack: THREE.Mesh;
  readonly body: THREE.Mesh;

  constructor(
    readonly atlas: FlapAtlas,
    bodyMat: THREE.Material,
  ) {
    const W = TILE_W;
    const H = TILE_D;
    const halfGeo = new THREE.PlaneGeometry(W, H / 2);
    // card local frame (standing): x right, y up (0..H), z toward camera; face at z = +TILE_T/2
    this.body = new THREE.Mesh(new THREE.BoxGeometry(W, H, TILE_T), bodyMat);
    this.body.position.set(0, H / 2, 0);
    this.upper = new THREE.Mesh(halfGeo, faceMaterial(atlas, 'top'));
    this.upper.position.set(0, H * 0.75, TILE_T / 2 + 0.001);
    this.lower = new THREE.Mesh(halfGeo, faceMaterial(atlas, 'bottom'));
    this.lower.position.set(0, H * 0.25, TILE_T / 2 + 0.001);
    // the flap hinges at the middle; at 0 it covers the upper half
    this.flap.position.set(0, H / 2, TILE_T / 2 + 0.004);
    this.flapFront = new THREE.Mesh(halfGeo, faceMaterial(atlas, 'top'));
    this.flapFront.position.set(0, H / 4, 0.001);
    this.flapBack = new THREE.Mesh(halfGeo, faceMaterial(atlas, 'bottom'));
    this.flapBack.position.set(0, H / 4, -0.001);
    this.flapBack.rotation.x = Math.PI;
    this.flap.add(this.flapFront, this.flapBack);
    this.card.add(this.body, this.upper, this.lower, this.flap);
    // the card stands on its back edge: pivot at z = -H/2 relative to the cell centre
    this.pivot.add(this.card);
  }

  /** stand: 0 lying face-down, 1 standing, 2 lying face-up (folded forward) */
  pose(t: number, stand: number, fs: FlapSeq, blue = 0, ink = 1) {
    const H = TILE_D;
    // stand 0..1: rotate about the back edge; 1..2: fold forward about the bottom edge
    if (stand <= 1) {
      // rotate about the back edge: lying face-down (face -> -y) up to standing (face -> +z)
      this.pivot.position.z = -H / 2;
      this.card.rotation.x = (Math.PI / 2) * (1 - stand);
    } else {
      // fold back down face-up, sliding forward so it lands in its own cell
      const f = stand - 1;
      this.pivot.position.z = -H / 2 + H * f;
      this.card.rotation.x = -(Math.PI / 2) * f;
    }
    // flap sequence
    const n = fs.seq.length;
    const k = (t - fs.t0) / fs.step;
    const i = Math.max(0, Math.min(n - 1, Math.floor(k)));
    const frac = k < 0 ? 0 : k >= n - 1 ? 0 : k - Math.floor(k);
    const cur = fs.seq[i];
    const next = fs.seq[Math.min(n - 1, i + 1)];
    const settled = k >= n - 1 || k < 0;
    const sCur = this.atlas.slot(cur);
    const sNext = this.atlas.slot(settled ? cur : next);
    // flap falls with gravity and a tiny bounce
    const a = settled ? 0 : Math.min(1, frac * frac * 1.15);
    this.flap.rotation.x = a * Math.PI;
    const set = (m: THREE.Mesh, slot: number, shade = 0) => {
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      u.uSlot.value = slot;
      u.uBlue.value = blue;
      u.uShade.value = shade;
      u.uInk.value = ink;
    };
    set(this.upper, sNext);
    set(this.lower, sCur);
    set(this.flapFront, sCur, a * 0.5);
    set(this.flapBack, sNext, (1 - a) * 0.4);
    this.flap.visible = !settled;
  }
}
