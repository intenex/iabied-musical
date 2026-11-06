import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { CellProg, cellAt, DRUM, di, LETTERS, type CellState } from './flapboard.ts';
import { registerAtlas } from '../kit/tileqa.ts';
import { wobble } from '../kit/motion.ts';
import { softHit } from '../kit/anim.ts';
import { boxOf, type Box } from '../kit/contact.ts';
import { fitText, drawFitted, fitWidth } from '../kit/fit.ts';
import { loadCanvasFonts, CF } from './ic-studio.ts';
import { QZ } from '../songs/quiz/palette.ts';
import { PODIUM, SHARED } from '../songs/quiz/copy.ts';
import { CARD, cardTexture } from './qz-puppets-parts.ts';

/**
 * THE PODIUM, THE LECTERN AND THE VERDICTS (No. 09, builder B; used by every
 * section). Storyboard: docs/storyboard-09.md › Recurring devices 3. Stable
 * API: it only grows.
 *
 * ── Units and frames ─────────────────────────────────────────────────────
 *   Metres. Each prop's origin is the centre of its footprint on the stage
 *   floor; its FRONT faces +Z (the audience); the person using it stands
 *   behind it at about z = −0.42, facing +Z. Place at builder A's
 *   STUDIO.slots (contestant, hostess) with .place({ pos, yaw }).
 *
 * ── PODIUM: the contestant's podium ─────────────────────────────────────
 *   const podium = await Podium.create(cin, { name?: string })   // name: SHARED.cast.skeptic
 *   ctx.group.add(podium.group); podium.place({ pos, yaw?, scale? })
 *   podium.update(t, s)          every sub-frame, pure:
 *     s.score       string | number | null   the bulb score (default 0; null = blank, the outro)
 *     s.renameAt    { text, t } | null        the split-flap nameplate riffles to `text` and lands at t
 *                                             (the outro: { text: 'HUMANITY', t: <"humanity!" t0> })
 *     s.answer      0..1                      the answer lamp lit (PODIUM.answer: NO)
 *     s.answerLamp  boolean (true)            false hides the lamp (a close it would bloom in, unlit, under a spot)
 *     s.buzz        0..1                      the buzzer's dome lamp (use buzzLamp(t, tBuzz))
 *     s.press       0..1                      the buzzer plunger pushed down
 *     s.lights      0..1                      the podium's own trim bulbs (default 1)
 *     s.flapGlow    0..1                      nameplate backlight (default 1)
 *   podium.anchor(name, out?)    world points: 'buzzer' (the dome's top), 'nameplate', 'score',
 *                                'answer', 'top' (centre of the top), 'front'
 *   podium.buzzerTop() → { pos, normal }   for a hand landing on the buzzer (Puppet.wristForPalm)
 *   PODIUM_SIZE                  { w, h, d, buzzer: { x, z, r } } (local, metres)
 *
 * ── LECTERN: the hostess's gold lectern and its question cards ───────────
 *   const lectern = await Lectern.create(cin)
 *   ctx.group.add(lectern.group); lectern.place({ pos, yaw? })
 *   lectern.update(t, s)
 *     s.taken       how many cards she has taken off the stack (card n+1 shows on top)
 *     s.lift        { n, u } card n lifting off the top: u 0..1 (pair with her 'take' arm pose; at
 *                   u = 1 hide it here and show it in her glove with pose.card = n)
 *   lectern.anchor('stack' | 'top' | 'front', out?)   world points
 *   lectern.cardFrame(out?) → Frame        the top card's frame (for a reach)
 *   lectern.topBox() / podium.topBox() → Box   the tops as oriented boxes for kit/contact.ts probes
 *
 * ── THE VERDICT FLASH (every section's "Buzz!" and "Ding ding!") ────────
 *   In update():  const v = verdict(t, tHit, kind)            kind 'buzz' | 'ding'
 *                 cin.shot(pos.add(v.kick), aim.add(v.kick), { roll: v.roll, … })
 *                 applyVerdictGrade(cin, v)                   the red / gold flash in the grade
 *   In hud():     drawVerdict(cin, t, tHit, kind)              the full-frame ✕ (2–3 frames) or ✓,
 *                                                             crisp on the HUD + glow in cin.glow
 *   buzzLamp(t, tHit) → 0..1     the buzzer lamp's envelope (flash, hold, fade)
 *   VERDICT                      timing and sizes (tweakable)
 *
 * Words: PODIUM in songs/quiz/copy.ts (B block): the answer lamp, the score
 * label, the card texts. The nameplate's default name is SHARED.cast.skeptic.
 */

// ====================================================================== shared bits
const lin = (hex: number | string) => new THREE.Color(hex as THREE.ColorRepresentation);
function mat(env: THREE.Texture | undefined, o: THREE.MeshPhysicalMaterialParameters & { envI?: number }) {
  const { envI, ...rest } = o;
  const m = new THREE.MeshPhysicalMaterial(rest);
  if (env) {
    m.envMap = env;
    m.envMapIntensity = envI ?? 0.35;
  }
  return m;
}
function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  return b;
}

/** a tapered box (frustum) from a w0 × d0 bottom to a w1 × d1 top, height h, bevelled */
function taper(w0: number, d0: number, w1: number, d1: number, h: number) {
  const g = new THREE.BoxGeometry(1, 1, 1, 1, 8, 1);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + 0.5;
    const w = w0 + (w1 - w0) * y;
    const d = d0 + (d1 - d0) * y;
    p.setXYZ(i, p.getX(i) * w, y * h, p.getZ(i) * d);
  }
  g.computeVertexNormals();
  return g;
}

// ====================================================================== split-flap nameplate
// (a film in another language grows the drum, heroes/flapboard.ts)
const ATLAS_N = Math.max(8, Math.ceil(Math.sqrt(DRUM.length)));
let atlasP: Promise<THREE.CanvasTexture> | null = null;
/** cream Big Shoulders glyphs on black flaps, one per DRUM slot (8 × 8 grid) */
function flapAtlas(): Promise<THREE.CanvasTexture> {
  if (atlasP) return atlasP;
  atlasP = (async () => {
    await loadCanvasFonts();
    const S = 128;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S * ATLAS_N;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#121214';
    c.fillRect(0, 0, cv.width, cv.height);
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    [...DRUM].forEach((ch, i) => {
      const x = (i % ATLAS_N) * S;
      const y = Math.floor(i / ATLAS_N) * S;
      // a faint flap texture
      const gr = c.createLinearGradient(0, y, 0, y + S);
      gr.addColorStop(0, '#1a1a1d');
      gr.addColorStop(0.5, '#101012');
      gr.addColorStop(1, '#19191c');
      c.fillStyle = gr;
      c.fillRect(x + 2, y + 2, S - 4, S - 4);
      if (ch === ' ') return;
      c.fillStyle = QZ.cream;
      const size = fitWidth(c, ch, S * 0.8, { id: 'quiz/podium/flap-glyph', family: CF.display7, weight: 700, maxSize: S * 0.86, minSize: 20 });
      c.font = `700 ${size}px "${CF.display7}"`;
      const m = c.measureText('H');
      const cap = m.actualBoundingBoxAscent;
      if (ch === '·') {
        c.beginPath();
        c.arc(x + S / 2, y + S / 2, S * 0.06, 0, Math.PI * 2);
        c.fill();
      } else c.fillText(ch, x + S / 2, y + S / 2 + cap / 2);
    });
    // QA (kit/tileqa.ts): each glyph's cap band centred on its slot (the nameplate's split)
    registerAtlas({ id: 'heroes/qz-podium.ts flapAtlas', read: () => ({ data: c.getImageData(0, 0, cv.width, cv.height).data, width: cv.width, height: cv.height, channels: 4 }), slotW: S, slotH: S, cols: ATLAS_N, glyphs: [...DRUM], channel: 0, level: 128, light: true });
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.generateMipmaps = true;
    return tex;
  })();
  return atlasP;
}

/** a half-card quad: top (y 0..h/2) or bottom (y -h/2..0), facing +Z, or the leaf's back (facing -Z, showing a bottom half) */
function halfGeo(w: number, h: number, kind: 'top' | 'bottom' | 'back') {
  const g = new THREE.BufferGeometry();
  const x0 = -w / 2;
  const x1 = w / 2;
  let pos: number[];
  let uv: number[];
  let nz = 1;
  if (kind === 'top') {
    pos = [x0, 0, 0, x1, 0, 0, x1, h / 2, 0, x0, h / 2, 0];
    uv = [0, 0.5, 1, 0.5, 1, 1, 0, 1];
  } else if (kind === 'bottom') {
    pos = [x0, -h / 2, 0, x1, -h / 2, 0, x1, 0, 0, x0, 0, 0];
    uv = [0, 0, 1, 0, 1, 0.5, 0, 0.5];
  } else {
    // in the leaf's frame (y 0..h/2), facing -Z; after the leaf turns π about X it shows the next glyph's bottom half upright
    pos = [x0, 0, -0.0004, x1, 0, -0.0004, x1, h / 2, -0.0004, x0, h / 2, -0.0004];
    uv = [0, 0.5, 1, 0.5, 1, 0, 0, 0];
    nz = -1;
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, nz, 0, 0, nz, 0, 0, nz, 0, 0, nz], 3));
  g.setIndex(nz > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
  return g;
}

function flapMaterial(atlas: THREE.Texture, env?: THREE.Texture) {
  const m = mat(env, { color: 0xffffff, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, map: atlas, envI: 0.25, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlyph;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n{ float gx = mod(aGlyph, ${ATLAS_N}.0); float gy = floor(aGlyph / ${ATLAS_N}.0); vec2 cell = (vec2(gx, ${ATLAS_N - 1}.0 - gy) + uv) / ${ATLAS_N}.0; vMapUv = cell; vEmissiveMapUv = cell; }`);
  };
  return m;
}

/** a row of split-flap modules showing a program of texts (pure function of time) */
class FlapRow {
  readonly group = new THREE.Group();
  private progs: CellProg[] = [];
  private top: THREE.InstancedMesh;
  private bot: THREE.InstancedMesh;
  private leafF: THREE.InstancedMesh;
  private leafB: THREE.InstancedMesh;
  private aTop: THREE.InstancedBufferAttribute;
  private aBot: THREE.InstancedBufferAttribute;
  private aLF: THREE.InstancedBufferAttribute;
  private aLB: THREE.InstancedBufferAttribute;
  private st: CellState = { cur: 0, next: 0, angle: 0, flash: 0, jolt: 0 };
  readonly mats: THREE.MeshPhysicalMaterial[] = [];
  constructor(readonly n: number, readonly cw: number, readonly ch: number, atlas: THREE.Texture, env: THREE.Texture | undefined, housing: THREE.Material) {
    const m = flapMaterial(atlas, env);
    this.mats.push(m);
    const mk = (g: THREE.BufferGeometry) => {
      const im = new THREE.InstancedMesh(g, m, n);
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
      g.setAttribute('aGlyph', a);
      im.frustumCulled = false;
      this.group.add(im);
      return [im, a] as const;
    };
    const fw = cw * 0.9;
    const fh = ch * 0.9;
    [this.top, this.aTop] = mk(halfGeo(fw, fh, 'top'));
    [this.bot, this.aBot] = mk(halfGeo(fw, fh, 'bottom'));
    [this.leafF, this.aLF] = mk(halfGeo(fw, fh, 'top'));
    [this.leafB, this.aLB] = mk(halfGeo(fw, fh, 'back'));
    const M = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      M.makeTranslation(this.x(i), 0, 0);
      this.top.setMatrixAt(i, M);
      this.bot.setMatrixAt(i, M);
      // housings: a black bezel behind each module, the hairline split
      const h = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.98, ch * 0.98, 0.012), housing);
      h.position.set(this.x(i), 0, -0.008);
      this.group.add(h);
    }
    const split = new THREE.Mesh(new THREE.BoxGeometry(cw * n, ch * 0.012, 0.002), mat(env, { color: 0x050505, roughness: 0.6 }));
    split.position.z = 0.0015;
    this.group.add(split);
  }
  x(i: number) {
    return (i - (this.n - 1) / 2) * this.cw;
  }
  /** program: show `text` from the start; then for each change riffle and land on its text at t */
  program(text: string, changes: { text: string; t: number }[] = []) {
    const pad = (s: string) => {
      const u = s.toUpperCase().slice(0, this.n);
      const l = Math.floor((this.n - u.length) / 2);
      return (' '.repeat(l) + u).padEnd(this.n, ' ');
    };
    const t0 = pad(text);
    this.progs = [...t0].map((ch, i) => {
      const p = new CellProg(di(ch), i * 1.7 + 0.3);
      for (const c of changes) {
        const tx = pad(c.text);
        // a staggered riffle (left to right), each cell landing a beat apart, the last exactly at t
        const land = c.t - (this.n - 1 - i) * 0.035;
        p.land(land, di(tx[i]), { from: land - 0.9 - (i % 3) * 0.05, rate: 22, charset: LETTERS });
      }
      return p.compile();
    });
  }
  update(t: number, glow = 1) {
    const M = new THREE.Matrix4();
    const R = new THREE.Matrix4();
    for (let i = 0; i < this.n; i++) {
      const s = cellAt(this.progs[i], t, this.st);
      const g = (c: number) => c % 64;
      this.aTop.setX(i, g(s.next));
      this.aBot.setX(i, g(s.cur));
      this.aLF.setX(i, g(s.cur));
      this.aLB.setX(i, g(s.next));
      const visible = s.angle > 1e-4 && s.angle < Math.PI - 1e-4;
      M.makeTranslation(this.x(i), s.jolt * 0.2, 0.0012);
      R.makeRotationX(s.angle);
      M.multiply(R);
      if (!visible) M.makeScale(0, 0, 0);
      this.leafF.setMatrixAt(i, M);
      this.leafB.setMatrixAt(i, M);
    }
    for (const a of [this.aTop, this.aBot, this.aLF, this.aLB]) a.needsUpdate = true;
    this.leafF.instanceMatrix.needsUpdate = true;
    this.leafB.instanceMatrix.needsUpdate = true;
    for (const m of this.mats) m.emissiveIntensity = 0.12 * glow;
  }
}

// ====================================================================== the bulb score (5 × 7)
const GLYPH57: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

class BulbDigit {
  readonly group = new THREE.Group();
  private lit: THREE.InstancedMesh;
  private litMat: THREE.MeshPhysicalMaterial;
  constructor(pitch: number, env?: THREE.Texture) {
    const r = pitch * 0.36;
    const geo = new THREE.SphereGeometry(r, 14, 10);
    const glass = mat(env, { color: 0x3a2e22, roughness: 0.15, clearcoat: 1, envI: 0.6 });
    this.litMat = mat(env, { color: 0xffe2b0, emissive: lin(QZ.bulb), emissiveIntensity: 4, roughness: 0.2, envI: 0.3 });
    const off = new THREE.InstancedMesh(geo, glass, 35);
    this.lit = new THREE.InstancedMesh(geo, this.litMat, 35);
    const M = new THREE.Matrix4();
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 5; i++) {
        M.makeTranslation((i - 2) * pitch, (3 - j) * pitch, 0);
        off.setMatrixAt(j * 5 + i, M);
      }
    this.group.add(off, this.lit);
    this.lit.frustumCulled = false;
    off.frustumCulled = false;
    this.pitch = pitch;
  }
  private pitch: number;
  private shown = '';
  set(ch: string, glow: number) {
    const k = GLYPH57[ch] ? ch : ' ';
    if (k !== this.shown) {
      this.shown = k;
      const M = new THREE.Matrix4();
      let n = 0;
      GLYPH57[k].forEach((row, j) =>
        [...row].forEach((b, i) => {
          if (b === '1') {
            M.makeTranslation((i - 2) * this.pitch, (3 - j) * this.pitch, this.pitch * 0.05);
            this.lit.setMatrixAt(n++, M);
          }
        }),
      );
      this.lit.count = n;
      this.lit.instanceMatrix.needsUpdate = true;
    }
    this.litMat.emissiveIntensity = 4.5 * glow;
    this.lit.visible = glow > 0.001 && this.lit.count > 0;
  }
}

// ====================================================================== the podium
export const PODIUM_SIZE = { w: 0.92, h: 1.02, d: 0.56, buzzer: { x: -0.25, z: 0.04, r: 0.075 } };

async function labelTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  await loadCanvasFonts();
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class Podium {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private flaps!: FlapRow;
  private digit!: BulbDigit;
  private dome!: THREE.Mesh;
  private domeMat!: THREE.MeshPhysicalMaterial;
  private plunger = new THREE.Group();
  private answerMat!: THREE.MeshPhysicalMaterial;
  /** the answer lamp (box, face and stalk): `update`'s `answerLamp: false` hides it */
  private lampBox!: THREE.Group;
  private trim!: THREE.MeshPhysicalMaterial;
  private bulbs!: THREE.InstancedMesh;
  private bulbMat!: THREE.MeshPhysicalMaterial;
  private renameKey = '';
  private name = '';
  private topMesh!: THREE.Mesh;
  private anchors: Record<string, THREE.Object3D> = {};

  static async create(cin: Cinema, o: { name?: string } = {}) {
    const p = new Podium();
    await p.build(cin.envMap, o.name ?? SHARED.cast.skeptic);
    return p;
  }

  private async build(env: THREE.Texture, name: string) {
    const S = PODIUM_SIZE;
    this.name = name;
    this.group.add(this.body);
    const lacquer = mat(env, { color: lin(QZ.turquoise), roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, envI: 0.45 });
    const lacquerDeep = mat(env, { color: lin(QZ.turquoiseDeep), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, envI: 0.4 });
    this.trim = mat(env, { color: lin(QZ.gold), metalness: 1, roughness: 0.22, envI: 0.9 });
    const chrome = mat(env, { color: 0xd9d9dc, metalness: 1, roughness: 0.12, envI: 1.0 });
    const black = mat(env, { color: 0x0a0a0c, roughness: 0.3, clearcoat: 0.8, envI: 0.3 });
    const B = this.body;
    // the plinth: a chrome kick plate under a black base
    B.add(box(S.w * 0.92, 0.05, S.d * 0.92, black, 0, 0.025, 0));
    B.add(box(S.w * 0.94, 0.012, S.d * 0.94, chrome, 0, 0.056, 0));
    // the tapered body, turquoise lacquer
    const bodyM = new THREE.Mesh(taper(S.w * 0.78, S.d * 0.8, S.w * 0.94, S.d * 0.94, 0.9), lacquer);
    bodyM.position.y = 0.062;
    B.add(bodyM);
    // gold bands round the body near the base and under the top
    for (const y of [0.1, 0.9]) {
      const k = (y - 0.062) / 0.9;
      const w = S.w * (0.78 + 0.16 * k) + 0.012;
      const d = S.d * (0.8 + 0.14 * k) + 0.012;
      B.add(box(w, 0.018, d, this.trim, 0, y, 0));
    }
    // the top: black lacquer with a gold edge
    this.topMesh = box(S.w + 0.03, 0.035, S.d + 0.03, this.trim, 0, 0.98, 0);
    B.add(this.topMesh);
    B.add(box(S.w, 0.02, S.d, black, 0, 1.0, 0));
    // the front panel: a deeper turquoise inset with a gold frame
    const fz = (S.d * 0.87) / 2 + 0.004;
    B.add(box(S.w * 0.74, 0.62, 0.01, lacquerDeep, 0, 0.5, fz));
    B.add(box(S.w * 0.78, 0.014, 0.014, this.trim, 0, 0.815, fz + 0.004));
    B.add(box(S.w * 0.78, 0.014, 0.014, this.trim, 0, 0.185, fz + 0.004));
    // the nameplate: a chrome-framed split-flap row
    const atlas = await flapAtlas();
    const n = 16;
    const cw = 0.044;
    const chh = 0.07;
    this.flaps = new FlapRow(n, cw, chh, atlas, env, black);
    this.flaps.group.position.set(0, 0.885, S.d / 2 + 0.02);
    this.flaps.group.rotation.x = -0.05;
    B.add(this.flaps.group);
    const frame = box(n * cw + 0.03, chh + 0.03, 0.02, chrome, 0, 0.885, S.d / 2 + 0.005);
    frame.rotation.x = -0.05;
    B.add(frame);
    this.flaps.program(name);
    // the score: a 5 × 7 bulb numeral under a SCORE plate
    this.digit = new BulbDigit(0.04, env);
    this.digit.group.position.set(0, 0.47, fz + 0.012);
    B.add(this.digit.group);
    const scoreTex = await labelTex(512, 96, (c) => {
      c.fillStyle = '#0c0b0a';
      c.fillRect(0, 0, 512, 96);
      c.fillStyle = QZ.gold;
      const r = fitText(c, PODIUM.score, { x: 8, y: 6, w: 496, h: 84 }, { id: 'quiz/podium/score-label', family: CF.display7, weight: 700, maxSize: 70, upper: true, tracking: 0.3 });
      drawFitted(c, r);
    });
    const scorePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.048), mat(env, { map: scoreTex, roughness: 0.4, envI: 0.2, emissive: 0xffffff, emissiveMap: scoreTex, emissiveIntensity: 0.25 }));
    scorePlate.position.set(0, 0.74, fz + 0.012);
    B.add(scorePlate);
    // marquee bulbs round the front panel (warm, chasing)
    this.bulbMat = mat(env, { color: 0xffe6c0, emissive: lin(QZ.bulb), emissiveIntensity: 2.5, roughness: 0.2 });
    const pts: THREE.Vector3[] = [];
    const bw = S.w * 0.74;
    const bh = 0.62;
    for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(-bw / 2 + (bw * i) / 8, 0.5 + bh / 2 + 0.03, fz + 0.012), new THREE.Vector3(-bw / 2 + (bw * i) / 8, 0.5 - bh / 2 - 0.03, fz + 0.012));
    for (let j = 1; j < 6; j++) pts.push(new THREE.Vector3(-bw / 2 - 0.03, 0.5 - bh / 2 + (bh * j) / 6, fz + 0.012), new THREE.Vector3(bw / 2 + 0.03, 0.5 - bh / 2 + (bh * j) / 6, fz + 0.012));
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 12, 8), this.bulbMat, pts.length);
    pts.forEach((p, i) => this.bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)));
    this.bulbs.frustumCulled = false;
    B.add(this.bulbs);
    // the buzzer: a big red dome in a chrome bezel, on the top (his right hand side: -x)
    const bz = S.buzzer;
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(bz.r * 1.25, bz.r * 1.38, 0.03, 40), chrome);
    bezel.position.set(bz.x, 1.025, bz.z);
    B.add(bezel);
    this.domeMat = mat(env, { color: lin(QZ.buzz), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, emissive: lin(QZ.buzz), emissiveIntensity: 0.05, envI: 0.6, transmission: 0 });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(bz.r, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), this.domeMat);
    this.dome.scale.y = 0.7;
    this.plunger.add(this.dome);
    this.plunger.position.set(bz.x, 1.04, bz.z);
    B.add(this.plunger);
    // the answer lamp: a light box on a short chrome stalk at the top's other corner (NO)
    const ansTex = await labelTex(512, 256, (c) => {
      c.fillStyle = '#2a0406';
      c.fillRect(0, 0, 512, 256);
      c.fillStyle = '#ffd9d0';
      const r = fitText(c, PODIUM.answer, { x: 30, y: 20, w: 452, h: 216 }, { id: 'quiz/podium/answer', family: CF.display, weight: 900, maxSize: 220, upper: true, tracking: 0.06 });
      drawFitted(c, r);
    });
    this.answerMat = mat(env, { color: 0x3a0a0a, map: ansTex, emissive: 0xffffff, emissiveMap: ansTex, emissiveIntensity: 0, roughness: 0.2, clearcoat: 1, envI: 0.3 });
    const lampBox = new THREE.Group();
    lampBox.add(box(0.2, 0.11, 0.07, chrome, 0, 0, 0));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.09), this.answerMat);
    face.position.z = 0.036;
    lampBox.add(face);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.1, 12), chrome);
    stalk.position.y = -0.1;
    lampBox.add(stalk);
    lampBox.position.set(0.25, 1.16, 0.1);
    lampBox.rotation.x = -0.12;
    B.add(lampBox);
    this.lampBox = lampBox;
    // anchors
    const mk = (name: string, x: number, y: number, z: number) => {
      const o = new THREE.Object3D();
      o.position.set(x, y, z);
      B.add(o);
      this.anchors[name] = o;
    };
    mk('buzzer', bz.x, 1.04 + bz.r * 0.7, bz.z);
    mk('nameplate', 0, 0.885, S.d / 2 + 0.03);
    mk('score', 0, 0.47, fz + 0.02);
    mk('answer', 0.25, 1.16, 0.14);
    mk('top', 0, 1.01, 0);
    mk('front', 0, 0.5, fz + 0.02);
  }

  place(o: { pos?: THREE.Vector3Like; yaw?: number; scale?: number }) {
    if (o.pos) this.group.position.set(o.pos.x, o.pos.y, o.pos.z);
    this.group.rotation.y = o.yaw ?? 0;
    this.group.scale.setScalar(o.scale ?? 1);
  }

  update(
    t: number,
    s: { score?: string | number | null; renameAt?: { text: string; t: number } | null; answer?: number; answerLamp?: boolean; buzz?: number; press?: number; lights?: number; flapGlow?: number } = {},
  ) {
    const key = s.renameAt ? `${s.renameAt.text}@${s.renameAt.t}` : '';
    if (key !== this.renameKey) {
      this.renameKey = key;
      this.flaps.program(this.name, s.renameAt ? [s.renameAt] : []);
    }
    this.flaps.update(t, s.flapGlow ?? 1);
    const sc = s.score === undefined ? '0' : s.score === null ? ' ' : String(s.score).slice(-1);
    // the bulbs breathe a little (old filaments)
    this.digit.set(sc, sc === ' ' ? 0 : 0.92 + 0.08 * Math.sin(t * 23.7) * Math.sin(t * 3.1));
    const buzz = s.buzz ?? 0;
    this.domeMat.emissiveIntensity = 0.05 + buzz * 6;
    this.plunger.position.y = 1.04 - (s.press ?? 0) * 0.018;
    this.answerMat.emissiveIntensity = (s.answer ?? 0) * 2.4;
    this.lampBox.visible = s.answerLamp ?? true;
    const L = s.lights ?? 1;
    this.bulbMat.emissiveIntensity = 2.5 * L;
    this.bulbs.visible = L > 0.01;
  }

  anchor(name: 'buzzer' | 'nameplate' | 'score' | 'answer' | 'top' | 'front', out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.anchors[name].getWorldPosition(out);
  }

  /** the podium's top slab as an oriented box (world; kit/contact.ts probes) */
  topBox(): Box {
    const S = PODIUM_SIZE;
    return boxOf(this.topMesh, { x: S.w + 0.03, y: 0.06, z: S.d + 0.03 }, 'podium-top');
  }

  /** the buzzer dome's top point and its world normal (for a hand landing on it) */
  buzzerTop() {
    this.group.updateMatrixWorld(true);
    const pos = this.anchors.buzzer.getWorldPosition(new THREE.Vector3());
    const normal = new THREE.Vector3(0, 1, 0).applyQuaternion(this.group.getWorldQuaternion(new THREE.Quaternion()));
    return { pos, normal };
  }
}

// ====================================================================== the lectern
let cardBack: THREE.CanvasTexture | null = null;
/** the question cards' back: turquoise card stock, a gold rule, a small gold starburst (no words) */
function cardBackTexture() {
  if (cardBack) return cardBack;
  const W = 256;
  const H = Math.round((W * CARD.h) / CARD.w);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = QZ.turquoise;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = QZ.gold;
  c.lineWidth = 5;
  c.strokeRect(12, 12, W - 24, H - 24);
  c.save();
  c.translate(W / 2, H / 2);
  c.fillStyle = QZ.gold;
  for (let i = 0; i < 12; i++) {
    c.rotate(Math.PI / 6);
    c.beginPath();
    c.moveTo(0, -4);
    c.lineTo(i % 2 ? 26 : 44, 0);
    c.lineTo(0, 4);
    c.fill();
  }
  c.beginPath();
  c.arc(0, 0, 9, 0, Math.PI * 2);
  c.fill();
  c.restore();
  cardBack = new THREE.CanvasTexture(cv);
  cardBack.colorSpace = THREE.SRGBColorSpace;
  cardBack.anisotropy = 8;
  return cardBack;
}

export const LECTERN_SIZE = { w: 0.56, h: 1.08, d: 0.42, slope: 0.32 };

export class Lectern {
  readonly group = new THREE.Group();
  private cards: THREE.Mesh[] = [];
  private stack = new THREE.Group();
  private anchors: Record<string, THREE.Object3D> = {};
  private topMesh!: THREE.Mesh;

  static async create(cin: Cinema) {
    const l = new Lectern();
    await l.build(cin.envMap);
    return l;
  }

  private async build(env: THREE.Texture) {
    const S = LECTERN_SIZE;
    const gold = mat(env, { color: lin(QZ.gold), metalness: 1, roughness: 0.24, clearcoat: 0.6, envI: 0.9 });
    const lacquer = mat(env, { color: lin(QZ.turquoise), roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, envI: 0.45 });
    const black = mat(env, { color: 0x0a0a0c, roughness: 0.3, clearcoat: 0.8, envI: 0.3 });
    const g = this.group;
    g.add(box(S.w * 0.95, 0.05, S.d * 0.95, black, 0, 0.025, 0));
    const col = new THREE.Mesh(taper(S.w * 0.62, S.d * 0.62, S.w * 0.9, S.d * 0.86, S.h - 0.11), mat(env, { color: lin(QZ.gold), metalness: 0.9, roughness: 0.34, clearcoat: 0.5, envI: 0.8 }));
    col.position.y = 0.05;
    g.add(col);
    // a black cap on the column under the sloping top (a bare gold cap faces the overhead lights: a blown bar)
    g.add(box(S.w * 0.9 + 0.004, 0.014, S.d * 0.86 + 0.004, black, 0, S.h - 0.06 + 0.007, 0));
    // a turquoise inset down the front with a gold starburst
    g.add(box(S.w * 0.4, 0.56, 0.01, lacquer, 0, 0.55, S.d * 0.38));
    for (let i = 0; i < 8; i++) {
      const ray = box(0.008, 0.16, 0.006, gold, 0, 0.62, S.d * 0.38 + 0.008);
      ray.rotation.z = (i / 8) * Math.PI;
      g.add(ray);
    }
    // the slanted top (tilted toward her, at the back) with a card tray
    const top = new THREE.Group();
    top.position.set(0, S.h - 0.04, 0);
    // the reading slope: down toward her (her side, -z, is the low edge; the lip there stops the cards)
    top.rotation.x = -S.slope;
    // the top: black leatherette in a thin gold frame (a gold slab, seen edge-on under the overhead lights, read
    // as a blown bar of light across the shot)
    const satinGold = mat(env, { color: lin(QZ.gold), metalness: 0.85, roughness: 0.45, clearcoat: 0.2, envI: 0.6 });
    const leather = mat(env, { color: 0x101012, roughness: 0.62, clearcoat: 0.25, envI: 0.2 });
    this.topMesh = box(S.w, 0.03, S.d, leather, 0, 0, 0);
    top.add(this.topMesh);
    // gold only on the side edges: the front edge faces up into the rig's bulbs once the top slopes toward her
    for (const sx of [-1, 1]) top.add(box(0.008, 0.034, S.d + 0.008, satinGold, (sx * S.w) / 2, 0, 0));
    // the lip that stops the cards sliding off toward her
    top.add(box(S.w * 0.86, 0.02, 0.012, satinGold, 0, 0.025, -S.d * 0.42));
    g.add(top);
    // the card stack: numbered question cards, face up toward her
    this.stack.position.set(0, 0.022, -0.02);
    top.add(this.stack);
    const edge = mat(env, { color: lin(QZ.cream), roughness: 0.6, envI: 0.12 });
    // the stacked cards lie FACE DOWN (a hostess turns a card over to read it): their turquoise backs up,
    // each with a small gold studio star; the faces (cardTexture) show only once a card is in her glove
    const back = mat(env, { color: 0xffffff, roughness: 0.55, envI: 0.12, map: cardBackTexture() });
    const face = mat(env, { color: 0xffffff, roughness: 0.55, envI: 0.12, map: await cardTexture(PODIUM.cardText(1)) });
    const n = 6;
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(CARD.w, CARD.t, CARD.h), [edge, edge, back, face, edge, edge]);
      c.position.set((i % 2 ? 0.002 : -0.002) * i, i * CARD.t * 1.05, 0);
      c.rotation.y = ((i % 3) - 1) * 0.02 + Math.PI;
      this.stack.add(c);
      this.cards.push(c);
    }
    const mk = (name: string, parent: THREE.Object3D, x: number, y: number, z: number) => {
      const o = new THREE.Object3D();
      o.position.set(x, y, z);
      parent.add(o);
      this.anchors[name] = o;
    };
    mk('stack', this.stack, 0, CARD.t * 6, 0);
    mk('top', top, 0, 0.03, 0);
    mk('front', g, 0, 0.6, S.d * 0.4);
  }

  place(o: { pos?: THREE.Vector3Like; yaw?: number; scale?: number }) {
    if (o.pos) this.group.position.set(o.pos.x, o.pos.y, o.pos.z);
    this.group.rotation.y = o.yaw ?? 0;
    this.group.scale.setScalar(o.scale ?? 1);
  }

  update(t: number, s: { taken?: number; lift?: { n: number; u: number } } = {}) {
    const taken = s.taken ?? 0;
    // the stack: 6 cards drawn bottom-up; the top ones go as she takes them
    const left = Math.max(0, this.cards.length - taken);
    this.cards.forEach((c, i) => {
      c.visible = i < left;
    });
    if (s.lift && left > 0) {
      const c = this.cards[left - 1];
      const u = s.lift.u;
      c.position.y = (left - 1) * CARD.t * 1.05 + u * 0.05;
      c.visible = u < 1;
    }
    void t;
  }

  anchor(name: 'stack' | 'top' | 'front', out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.anchors[name].getWorldPosition(out);
  }

  /** the slanted top as an oriented box (world; kit/contact.ts probes), the card stack's thickness on it */
  topBox(): Box {
    const S = LECTERN_SIZE;
    return boxOf(this.topMesh, { x: S.w, y: 0.03 + 0.03, z: S.d }, 'lectern-top');
  }

  cardFrame() {
    this.group.updateMatrixWorld(true);
    const o = this.anchors.stack;
    return { pos: o.getWorldPosition(new THREE.Vector3()), quat: o.getWorldQuaternion(new THREE.Quaternion()) };
  }
}

// ====================================================================== the verdict flash
export const VERDICT = {
  /** the ✕ holds full for this long (2–3 frames at 30 fps), then fades over `fade` */
  hold: 0.085,
  fade: 0.12,
  /** the ✓ is gentler: in, hold, out */
  dingHold: 0.32,
  dingFade: 0.3,
  /** camera kick (world units at the camera, at its peak) and roll (rad), eased in over `attack` s and settling over
   *  `tau` (softHit). (Polish pass: at 7 Hz / 0.32 with a 5 Hz wobble the camera shook back and forth five times; round 3:
   *  the 5 Hz spring that replaced it, 0.03 m and 0.014 rad, still peaked in one frame: a jolt, the probe's POP at 113.6) */
  kick: 0.016,
  roll: 0.007,
  attack: 0.06,
  tau: 0.2,
  /** the grade flash */
  flash: 0.45,
};

export type VerdictKind = 'buzz' | 'ding';

export interface VerdictState {
  /** 0..1 the mark's visibility */
  on: number;
  /** add to the camera position and aim */
  kick: THREE.Vector3;
  roll: number;
  /** grade flash amount and colour */
  flash: number;
  color: [number, number, number];
  kind: VerdictKind;
}

/** the verdict's camera flinch a s after the hit: softHit scaled to peak at 1 */
function verdictKick(a: number) {
  const V = VERDICT;
  const peak = V.attack * Math.log(1 + V.tau / V.attack);
  return softHit(a, 0, V.tau, V.attack) / softHit(peak, 0, V.tau, V.attack);
}

/** the verdict at t for a hit at tHit (pure); before tHit everything is 0 */
export function verdict(t: number, tHit: number, kind: VerdictKind): VerdictState {
  const V = VERDICT;
  const a = t - tHit;
  const kick = new THREE.Vector3();
  if (a < 0 || a > 1.2) return { on: 0, kick, roll: 0, flash: 0, color: [1, 1, 1], kind };
  if (kind === 'buzz') {
    const on = a < V.hold ? 1 : Math.max(0, 1 - (a - V.hold) / V.fade);
    const k = verdictKick(a);
    kick.set(0.6 * k, -1 * k, 0).multiplyScalar(V.kick);
    return { on, kick, roll: V.roll * k, flash: V.flash * Math.exp(-a / 0.06), color: [1, 0.12, 0.1], kind };
  }
  const on = a < V.dingHold ? Math.min(1, a / 0.05) : Math.max(0, 1 - (a - V.dingHold) / V.dingFade);
  const k = verdictKick(a);
  kick.set(0, 0.5 * k, 0).multiplyScalar(V.kick);
  return { on, kick, roll: 0, flash: V.flash * 0.6 * Math.exp(-a / 0.12), color: [1, 0.78, 0.35], kind };
}

/** add the verdict's flash to the grade (call in update after setting the grade) */
export function applyVerdictGrade(cin: Cinema, v: VerdictState) {
  if (v.flash <= 0) return;
  cin.grade.flash = Math.max(cin.grade.flash, v.flash);
  cin.grade.flashColor = v.color;
}

/** the buzzer lamp: flashes on at the hit, holds, fades (0 before) */
export function buzzLamp(t: number, tHit: number, hold = 0.6) {
  const a = t - tHit;
  if (a < 0) return 0;
  if (a < hold) return 1 - 0.25 * Math.exp(-a / 0.05) * Math.cos(a * 60);
  return Math.max(0, 1 - (a - hold) / 0.4);
}

/** the full-frame ✕ or ✓ (call in hud) */
/**
 * draw the verdict over the frame; `at` places its centre (fractions of the frame's width and height; default the
 * middle). `o.scale` sizes the mark (1 = the full-frame flash); `o.hold` keeps it up after the hit, full (fading only
 * in), for a mark that stays on its subject until the cut (No. 09 v2's verdict two-shot).
 */
export function drawVerdict(cin: Cinema, t: number, tHit: number, kind: VerdictKind, at: [number, number] = [0.5, 0.5], o: { scale?: number; hold?: boolean } = {}) {
  const v = verdict(t, tHit, kind);
  if (t < tHit) return;
  if (o.hold) v.on = Math.min(1, (t - tHit) / 0.04);
  if (v.on <= 0.001) return;
  const c = cin.hud;
  const g = cin.glow;
  const W = cin.W;
  const H = cin.H;
  const S = Math.min(W, H) * (o.scale ?? 1);
  const a = t - tHit;
  for (const [ctx, glow] of [
    [g, true],
    [c, false],
  ] as [CanvasRenderingContext2D, boolean][]) {
    ctx.save();
    ctx.translate(W * at[0], H * at[1]);
    if (kind === 'buzz') {
      const s = 1.06 - 0.06 * Math.min(1, a / 0.05);
      const r = S * 0.36 * s;
      ctx.lineCap = 'round';
      ctx.strokeStyle = glow ? `rgba(255,40,30,${0.9 * v.on})` : `rgba(224,36,47,${v.on})`;
      ctx.lineWidth = S * (glow ? 0.15 : 0.11);
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(r, r);
      ctx.moveTo(r, -r);
      ctx.lineTo(-r, r);
      ctx.stroke();
      if (!glow) {
        // a hot core
        ctx.strokeStyle = `rgba(255,214,200,${0.7 * v.on})`;
        ctx.lineWidth = S * 0.025;
        ctx.stroke();
      }
    } else {
      const s = 0.9 + 0.1 * Math.min(1, a / 0.12);
      const r = S * 0.3 * s;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = glow ? `rgba(255,200,80,${0.9 * v.on})` : `rgba(232,179,58,${v.on})`;
      ctx.lineWidth = S * (glow ? 0.12 : 0.085);
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, 0);
      ctx.lineTo(-r * 0.2, r * 0.55);
      ctx.lineTo(r * 0.85, -r * 0.6);
      ctx.stroke();
      if (!glow) {
        ctx.strokeStyle = `rgba(255,246,220,${0.75 * v.on})`;
        ctx.lineWidth = S * 0.02;
        ctx.stroke();
      }
      // the bell flash: rays (a held mark keeps only its first burst)
      if (glow) {
        const n = 16;
        const rays = o.hold ? Math.max(0, 1 - a / 0.3) : 1;
        for (let i = 0; rays > 0 && i < n; i++) {
          const ang = (i / n) * Math.PI * 2 + a * 0.6;
          const r0 = S * (0.38 + 0.4 * Math.min(1, a / 0.25));
          ctx.strokeStyle = `rgba(255,214,120,${0.35 * v.on * rays})`;
          ctx.lineWidth = S * 0.01;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * r0 * 0.7, Math.sin(ang) * r0 * 0.7);
          ctx.lineTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
}
