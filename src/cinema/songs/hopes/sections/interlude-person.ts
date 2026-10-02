import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { clamp01, hash } from '../../../kit/anim.ts';
import { canvas, texture, blurAlpha, noiseAt } from '../../../heroes/hc-art.ts';
import { officeMat } from '../../../heroes/hc-office.ts';
import { drawSilhouette, type Sitter } from '../../../heroes/hc-silhouette.ts';
import { HC } from '../palette.ts';

/**
 * THE PAPER PERSON WHO COMES APART (interlude, builder D): builder B's
 * Victorian profile (drawSilhouette from hc-silhouette.ts) cut from black
 * paper and stood in a little wooden foot on the desk. On "atoms" she comes
 * apart gently FROM THE EDGES IN: a ragged front eats inward (thin parts first,
 * her core last), its edge lit a faint warm cream, as if the paper were
 * turning into the letters that lift off it. No gore: paper becoming letters;
 * the empty foot is left standing.
 *
 *   const p = new PaperPerson(cin, { kind, height })    // feet on the group's origin, card in local x/y facing +z
 *   group.add(p.group)
 *   p.update({ erode })            // 0 whole .. 1 gone (a pure function of its params)
 *   p.pick(n) → [{ local, f }]     // n points spread over her, each with the erode level f at which
 *                                  // the front reaches it (0 = her edge .. 1 = her last core): spawn
 *                                  // an atom there when erode passes f
 *   p.world(local, out?)           // a local point → world
 *   p.chest(out?)                  // world point on her chest (for a tag's thread)
 */

/** the width of the warm lit edge along the eroding front (in field units, 0..1) */
const RIM_W = 0.022;

export interface PersonSample {
  local: THREE.Vector3;
  f: number;
}

export class PaperPerson {
  readonly group = new THREE.Group();
  private u = { uSil: { value: null as THREE.Texture | null }, uField: { value: null as THREE.Texture | null }, uErode: { value: 0 }, uRim: { value: new THREE.Color(HC.paper) } };
  private inside: { x: number; y: number; f: number }[] = [];
  private cw = 1;
  private ch = 1;
  private planeW = 0.05;
  private planeH = 0.15;
  private footH = 0.007;

  constructor(cin: Cinema, o: { kind?: Sitter; height: number }) {
    // ---- the cut-out, drawn by builder B's profile code, cropped to its bounds
    const S = 1024;
    const [big, b] = canvas(S, S);
    drawSilhouette(b, o.kind ?? 'woman', S / 2, S - 40, S * 0.86, { figure: 'full', facing: 1 });
    const id = b.getImageData(0, 0, S, S).data;
    let x0 = S, x1 = 0, y0 = S, y1 = 0;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++)
        if (id[(y * S + x) * 4 + 3] > 127) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
    const pad = 24;
    const cw = x1 - x0 + 1 + pad * 2;
    const ch = y1 - y0 + 1 + pad; // feet sit on the bottom edge
    const [sil, sc] = canvas(cw, ch);
    sc.drawImage(big, x0 - pad, y0 - pad, cw, ch, 0, 0, cw, ch);
    this.cw = cw;
    this.ch = ch;
    // ---- the erosion field: a blend of two blurs (edges low, thin parts low, her core high) + ragged noise
    const b1 = blurAlpha(sil, 10).getContext('2d')!.getImageData(0, 0, cw, ch).data;
    const b2 = blurAlpha(sil, 44).getContext('2d')!.getImageData(0, 0, cw, ch).data;
    const sa = sc.getImageData(0, 0, cw, ch).data;
    const raw = new Float32Array(cw * ch);
    let fMin = 1e9;
    let fMax = -1e9;
    for (let y = 0; y < ch; y++)
      for (let x = 0; x < cw; x++) {
        const i = y * cw + x;
        if (sa[i * 4 + 3] < 128) continue;
        const f = 0.35 * (b1[i * 4 + 3] / 255) + 0.65 * (b2[i * 4 + 3] / 255) + (noiseAt(x, y, 26, 3) - 0.5) * 0.07 + (noiseAt(x, y, 6, 9) - 0.5) * 0.03;
        raw[i] = f;
        fMin = Math.min(fMin, f);
        fMax = Math.max(fMax, f);
      }
    const [fc, fx] = canvas(cw, ch);
    const img = fx.createImageData(cw, ch);
    for (let y = 0; y < ch; y++)
      for (let x = 0; x < cw; x++) {
        const i = y * cw + x;
        const inside = sa[i * 4 + 3] >= 128;
        const f = inside ? (raw[i] - fMin) / (fMax - fMin) : 0;
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = Math.round(255 * f);
        img.data[i * 4 + 3] = 255;
        if (inside && x % 5 === 0 && y % 5 === 0) this.inside.push({ x, y, f });
      }
    fx.putImageData(img, 0, 0);
    const silTex = texture(sil, false);
    const fieldTex = texture(fc, false);
    fieldTex.generateMipmaps = false;
    fieldTex.minFilter = THREE.LinearFilter;
    this.u.uSil.value = silTex;
    this.u.uField.value = fieldTex;
    // ---- the paper and its stand
    this.planeH = o.height;
    this.planeW = o.height * (cw / ch);
    const mat = officeMat(cin, { color: new THREE.Color(HC.ink), roughness: 0.75, side: THREE.DoubleSide, env: 0.04 });
    const U = this.u;
    const patch = (sh: THREE.WebGLProgramParametersWithUniforms, depth: boolean) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPUv = uv;');
      const cut = `
        float hcA = texture2D(uSil, vPUv).a;
        float hcFront = texture2D(uField, vPUv).r - uErode;
        if (hcA < 0.5 || hcFront < 0.0) discard;`;
      if (depth) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPUv; uniform sampler2D uSil, uField; uniform float uErode;').replace('void main() {', `void main() {\n${cut}`);
      } else {
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vPUv; uniform sampler2D uSil, uField; uniform float uErode; uniform vec3 uRim;')
          .replace('void main() {', `void main() {\n${cut}\n        float hcRim = (1.0 - smoothstep(0.0, ${RIM_W.toFixed(3)}, hcFront)) * step(0.001, uErode);`)
          .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uRim * 0.9, hcRim);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uRim * hcRim * 0.35;');
      }
    };
    mat.onBeforeCompile = (sh) => patch(sh, false);
    mat.customProgramCacheKey = () => 'hc-paper-person';
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(this.planeW, this.planeH), mat);
    plane.position.y = this.footH + this.planeH / 2 - 0.002;
    plane.castShadow = true;
    plane.receiveShadow = true;
    const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depthMat.onBeforeCompile = (sh) => patch(sh, true);
    depthMat.customProgramCacheKey = () => 'hc-paper-person-depth';
    plane.customDepthMaterial = depthMat;
    this.group.add(plane);
    // the little wooden foot it stands in
    const wood = officeMat(cin, { color: new THREE.Color('#3a1d10'), roughness: 0.45, env: 0.1 });
    const foot = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.04, this.planeW * 0.7), this.footH, 0.022), wood);
    foot.position.y = this.footH / 2;
    foot.castShadow = foot.receiveShadow = true;
    this.group.add(foot);
  }

  update(o: { erode: number }) {
    this.u.uErode.value = clamp01(o.erode) * 1.02;
  }

  /** the erode value at which the front reaches field level f */
  erodeOf(f: number) {
    return f / 1.02;
  }

  private localOf(px: number, py: number) {
    return new THREE.Vector3((px / this.cw - 0.5) * this.planeW, this.footH - 0.002 + (1 - py / this.ch) * this.planeH, 0.0015);
  }

  /** n points spread over her (in order of when the front reaches them), each with its field level */
  pick(n: number): PersonSample[] {
    const pts = [...this.inside].sort((a, b) => a.f - b.f);
    const out: PersonSample[] = [];
    const chosen: { x: number; y: number }[] = [];
    for (let k = 0; k < n; k++) {
      // a band of candidates around this quantile; take the one farthest from those already chosen
      const q = Math.floor(((k + 0.15 + 0.7 * hash(k * 3.7)) / n) * (pts.length - 1));
      let best = pts[q];
      let bd = -1;
      for (let j = Math.max(0, q - 60); j < Math.min(pts.length, q + 60); j += 3) {
        const p = pts[j];
        const d = chosen.length ? Math.min(...chosen.map((c) => Math.hypot(c.x - p.x, c.y - p.y))) : 1;
        if (d > bd) {
          bd = d;
          best = p;
        }
      }
      chosen.push(best);
      out.push({ local: this.localOf(best.x, best.y), f: best.f });
    }
    return out;
  }

  world(local: THREE.Vector3, out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, false);
    return out.copy(local).applyMatrix4(this.group.matrixWorld);
  }

  chest(out = new THREE.Vector3()) {
    return this.world(new THREE.Vector3(this.planeW * 0.05, this.footH + this.planeH * 0.62, 0), out);
  }
}
