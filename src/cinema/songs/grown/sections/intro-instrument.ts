import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { lamp, LAMP_GLSL } from './intro-look.ts';
import { HUD, mono } from '../../../hud.ts';
import type { Cinema } from '../../../cinema.ts';
import { SHARED } from '../copy.ts';

/**
 * THE PROBABILITY INSTRUMENT: one glass bar per candidate next token.
 * Etched graduations, bright polished edges, a column of light inside whose
 * height is the probability. The chosen bar ignites Cherenkov blue.
 * Used for the intro's "m" (0.964) and verse 1's wrong guess "b" (0.31).
 */

export interface Candidate {
  tok: string;
  p: number;
}

export class Instrument {
  readonly group = new THREE.Group();
  readonly bars: THREE.Mesh[] = [];
  readonly mats: THREE.ShaderMaterial[] = [];
  /** world-space tops of the bars (for HUD callouts), updated by pose() */
  readonly tops: THREE.Vector3[] = [];
  readonly bases: THREE.Vector3[] = [];
  heights: number[] = [];

  constructor(
    readonly cands: Candidate[],
    readonly o: { width: number; depth: number; spacing: number; maxH: number },
  ) {
    const geo = new RoundedBoxGeometry(1, 1, 1, 2, 0.08);
    geo.translate(0, 0.5, 0);
    cands.forEach((c, i) => {
      const mat = glassMaterial();
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 5;
      m.position.x = i * o.spacing;
      this.group.add(m);
      this.bars.push(m);
      this.mats.push(mat);
      this.tops.push(new THREE.Vector3());
      this.bases.push(new THREE.Vector3());
      this.heights.push(0);
      void c;
    });
  }

  /**
   * rise: 0..1 per bar (from pose), chosen index lights up with `ignite`.
   * `think` jitters the heights before the decision.
   */
  pose(t: number, rise: (i: number) => number, ignite: number, chosen: number, think = 0, extraFill = 1) {
    this.cands.forEach((c, i) => {
      const r = rise(i);
      const jitter = think * (0.25 + 0.2 * Math.sin(t * 23 + i * 2.1) + 0.15 * Math.sin(t * 37 + i));
      const p = Math.max(0.004, c.p * (1 - think) + jitter * (i === chosen ? 0.5 : 0.18));
      const h = Math.max(0.0001, (0.06 + p * 0.94) * this.o.maxH * r);
      this.heights[i] = h;
      const m = this.bars[i];
      m.scale.set(this.o.width, h, this.o.depth);
      m.visible = r > 0.002;
      const u = this.mats[i].uniforms;
      u.uH.value = h;
      u.uW.value = this.o.width;
      u.uD.value = this.o.depth;
      u.uFill.value = extraFill;
      u.uIgnite.value = i === chosen ? ignite : 0;
      u.uMaxH.value = this.o.maxH;
      m.updateMatrixWorld(true);
      this.bases[i].set(0, 0, 0).applyMatrix4(m.matrixWorld);
      this.tops[i].set(0, 1, 0).applyMatrix4(m.matrixWorld);
    });
  }

  /** HUD chips: token + probability, attached to each bar's top */
  hud(cin: Cinema, a: number, chosen: number, header: string, t: number, reveal: (i: number) => number, color = HUD.blue, wrongIdx = -1) {
    if (a <= 0.01) return;
    const c = cin.hud;
    c.save();
    const pts = this.tops.map((p) => cin.project(p));
    const base = this.bases.map((p) => cin.project(p));
    // header block above the tallest bar
    const top = pts[chosen];
    if (!top) return;
    const sc = cin.portrait ? 1.25 : 1;
    this.cands.forEach((cd, i) => {
      const r = reveal(i) * a;
      if (r <= 0.01) return;
      const p = pts[i];
      const b = base[i];
      if (!p.visible) return;
      const isC = i === chosen;
      const col = i === wrongIdx ? HUD.red : isC ? color : HUD.bone;
      c.globalAlpha = r * (isC || i === wrongIdx ? 1 : 0.8);
      // leader from the base down to the chip
      const lx = b.x;
      const ly = b.y + 26 * sc;
      c.strokeStyle = col;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(b.x, b.y + 6);
      c.lineTo(lx, ly);
      c.stroke();
      mono(c, 13 * sc, 500);
      const label = cd.tok;
      const val = cd.p.toFixed(3);
      const tw = c.measureText(label).width + 12 * sc;
      mono(c, 11 * sc, 400);
      const vw = c.measureText(val).width + 10 * sc;
      const x0 = lx - (tw + vw) / 2;
      c.fillStyle = col;
      c.fillRect(x0, ly, tw, 19 * sc);
      c.fillStyle = '#05070b';
      mono(c, 13 * sc, 500);
      c.fillText(label, x0 + 6 * sc, ly + 14 * sc);
      c.strokeStyle = col;
      c.strokeRect(x0 + tw, ly + 0.5, vw, 18 * sc);
      c.fillStyle = col;
      mono(c, 11 * sc, 400);
      // digits roll in
      const shown = r < 1 ? (cd.p * Math.min(1, r * 1.3)).toFixed(3) : val;
      c.fillText(shown, x0 + tw + 5 * sc, ly + 13.5 * sc);
    });
    // header: p( next | context )
    c.globalAlpha = a;
    const hx = Math.min(cin.W - 380 * sc, Math.max(40, pts[chosen].x + 40 * sc));
    const hy = Math.max(90, pts[chosen].y - 10);
    c.strokeStyle = HUD.faint;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(pts[chosen].x + 8, pts[chosen].y);
    c.lineTo(hx - 6, hy - 4);
    c.stroke();
    mono(c, 11 * sc, 400);
    c.fillStyle = HUD.dim;
    c.fillText(header, hx, hy);
    mono(c, 10 * sc, 400);
    c.fillStyle = HUD.faint;
    c.fillText(SHARED.instrumentFooter(t.toFixed(2)), hx, hy + 16 * sc);
    c.restore();
  }
}

function glassMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...lamp,
      uH: { value: 1 },
      uW: { value: 1 },
      uD: { value: 1 },
      uMaxH: { value: 1 },
      uFill: { value: 1 },
      uIgnite: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vO = position; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uH, uW, uD, uMaxH, uFill, uIgnite;
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      ${NOISE}
      ${LAMP_GLSL}
      void main(){
        vec3 n = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - abs(dot(n, V)), 3.0);
        // physical size coords
        vec3 q = vec3(vO.x * uW, vO.y * uH, vO.z * uD);
        // polished edges: near two box faces at once
        float ex = 1.0 - smoothstep(0.0, 0.035, 0.5 * uW - abs(q.x));
        float ez = 1.0 - smoothstep(0.0, 0.035, 0.5 * uD - abs(q.z));
        float ey = 1.0 - smoothstep(0.0, 0.035, min(q.y, uH - q.y));
        float edge = max(max(ex * ez, ex * ey), ez * ey);
        // etched graduations every 0.1 of full scale, longer every 0.5
        float g = q.y / uMaxH * 10.0;
        float tick = 1.0 - smoothstep(0.0, fwidth(g) * 1.5, abs(fract(g + 0.5) - 0.5));
        float onFace = step(0.5 * uD - 0.004, abs(q.z)) * step(abs(q.x), 0.5 * uW * 0.55);
        float major = step(abs(fract(g / 5.0 + 0.5) - 0.5), 0.02);
        tick *= onFace * mix(step(0.0, q.x), 1.0, major);
        vec3 L; vec3 E = lampAt(vW, L);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(n, H), 0.0), 120.0);
        vec3 cher = vec3(0.24, 0.48, 1.0);
        vec3 bone = vec3(0.93, 0.89, 0.82);
        // inner light column: bone for the others, Cherenkov for the chosen one
        float inner = 0.22 + 0.5 * smoothstep(uH * 0.2, uH, q.y);
        vec3 fillCol = mix(bone * 0.1, vec3(0.1, 0.3, 1.0) * 0.8, uIgnite) * inner * uFill;
        vec3 col = fillCol + E * spec * 1.4 + (E * 0.12 + bone * 0.05) * edge + E * 0.05 * fres + bone * 0.12 * tick;
        col += cher * uIgnite * (edge * 1.2 + fres * 0.6);
        col += uRimCol * fres * 0.8;
        float a = clamp(0.12 + 0.55 * fres + 0.7 * edge + 0.5 * tick + 0.5 * uIgnite * inner, 0.0, 1.0);
        gl_FragColor = vec4(col, a);
      }`,
  });
}
