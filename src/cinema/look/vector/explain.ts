import * as THREE from 'three';
import { lin3 } from './glsl.ts';
import type { Part, VecStage } from './stage.ts';
import { text3d, whenSynced, type Text3D } from '../../kit/text3d.ts';
import { springStep } from '../../kit/motion.ts';

/**
 * EXPLAIN: a point turns into a diagram in the same visual language (vector
 * cards in the room's 3D space, lit by nothing, type set in the scene).
 *
 * The test diagram (book ch. 1's "easy call / hard call"): Felix's ice cube
 * WILL MELT (easy: you know how it ends) beside a spray of drops, WHICH DROP
 * GOES WHERE? (hard: nobody can say). A dotted thread rises from the glass to
 * the cards, so the picture is visibly June's point about his glass.
 *
 *   const ex = new Explain(stage, order); await ex.ready;
 *   ex.update(t, appearT0, cam, glassWorldPos)   // cards pop in from appearT0, springy, staggered
 *
 * All copy is in EXPLAIN_COPY (one place to edit words).
 */
export const EXPLAIN_COPY = {
  easyKicker: 'THE EASY CALL',
  easyLabel: 'WILL MELT',
  hardKicker: 'THE HARD CALL',
  hardLabel: 'WHICH DROP\nGOES WHERE?',
};

const CARD_W = 0.25;
const CARD_H = 0.19;

const CARD = /* glsl */ `
uniform float uKind, uTime, uPop;
float sdCard(vec2 p){ return sdBox(p, vec2(${CARD_W.toFixed(3)}, ${CARD_H.toFixed(3)}), 0.028); }
float sdDrop(vec2 p, float r){ // a teardrop pointing up
  float d = sdCircle(p, r);
  return smin(d, sdTri(p, vec2(-r * 0.86, r * 0.5), vec2(r * 0.86, r * 0.5), vec2(0.0, r * 2.3)), r * 0.25);
}
void paint(vec2 p, inout Paint P){
  // soft long shadow under the card
  float dsh = sdCard(p - vec2(0.012, -0.022));
  P.alb = vec4(vec3(0.01, 0.01, 0.04) * 0.55, 0.55) * fillW(dsh, 0.03);
  float dc = sdCard(p);
  alb(P, ${lin3('#F4EEE3')}, fill(dc));
  // a fine border
  alb(P, ${lin3('#D9D0C0')}, fill(abs(dc + 0.006) - 0.0012));
  if (uKind < 0.5) {
    // THE EASY CALL: an ice cube, a puddle spreading, one drop on its way
    vec2 c = (p - vec2(-0.125, -0.0)) / 1.25;
    float melt = 0.5 + 0.5 * sin(uTime * 1.3);
    alb(P, ${lin3('#BFD8F2')}, fill(sdEllipse(c - vec2(0.0, -0.088), vec2(0.088 + 0.006 * melt, 0.016))));
    alb(P, ${lin3('#D8E9FA')}, fill(sdEllipse(c - vec2(0.0, -0.088), vec2(0.07 + 0.006 * melt, 0.009))) * 0.8);
    float cube = sdBox(rot2(0.06) * (c - vec2(0.0, -0.012)), vec2(0.062, 0.062), 0.022);
    alb(P, ${lin3('#8FC0EE')}, fill(cube));
    alb(P, ${lin3('#B9DAF8')}, fill(sdBox(rot2(0.06) * (c - vec2(-0.008, 0.0)), vec2(0.046, 0.046), 0.016)));
    alb(P, vec3(1.0), fill(sdBox(rot2(0.06) * (c - vec2(-0.028, 0.026)), vec2(0.018, 0.007), 0.006)));
    // the drop sliding down
    float ty = fract(uTime * 0.6);
    alb(P, ${lin3('#6FA6E6')}, fill(sdDrop(c - vec2(0.064, 0.02 - ty * 0.09), 0.009)) * smoothstep(1.0, 0.8, ty));
  } else {
    // THE HARD CALL: drops spraying off on dashed paths, each ending in a question
    vec2 o = (p - vec2(-0.14, -0.085)) / 1.35;
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float ang = 0.35 + fi * 0.42 + 0.15 * sin(fi * 2.1);
      float L = 0.085 + 0.035 * fract(fi * 0.618);
      vec2 dir = vec2(cos(ang), sin(ang));
      vec2 nrm2 = vec2(-dir.y, dir.x);
      vec2 A = vec2(0.0), C = dir * L, B = C * 0.5 + nrm2 * (0.025 * (mod(fi, 2.0) * 2.0 - 1.0));
      vec2 bt = sdBezierT(o, A, B, C);
      float dash = step(0.5, fract(bt.y * 7.0));
      alb(P, ${lin3('#8FA6C8')}, fill(bt.x - 0.0016) * dash * step(0.12, bt.y));
      // a drop at the end, and a small question beside it
      alb(P, ${lin3('#6FA6E6')}, fill(sdDrop(rot2(-ang + 1.5708) * (o - C), 0.0095)));
      vec2 qp = o - C - dir * 0.022 - nrm2 * 0.006;
      float qa = abs(sdCircle(qp - vec2(0.0, 0.004), 0.0048)) - 0.0016;
      qa = max(qa, -(qp.y - 0.003 + qp.x * 0.9));
      float qd = min(min(qa, sdCapsule(qp, vec2(0.0016, -0.0003), vec2(0.0, -0.0035), 0.0016)), sdCircle(qp - vec2(0.0, -0.0085), 0.0019));
      alb(P, ${lin3('#F2A541')}, fill(qd));
    }
    alb(P, ${lin3('#8FC0EE')}, fill(sdCircle(o, 0.016)));
  }
  float a = fill(dc);
  P.alb *= uPop;
  P.emi *= uPop;
}
`;

const BADGE = /* glsl */ `
uniform float uKind, uPop;
void paint(vec2 p, inout Paint P){
  float d = sdCircle(p, 0.034);
  P.alb = vec4(vec3(0.01, 0.01, 0.04) * 0.4, 0.4) * fillW(sdCircle(p - vec2(0.004, -0.008), 0.034), 0.01);
  if (uKind < 0.5) {
    alb(P, ${lin3('#22B58F')}, fill(d));
    // a check: two strokes
    float c1 = sdCapsule(p, vec2(-0.016, 0.000), vec2(-0.005, -0.012), 0.0055);
    float c2 = sdCapsule(p, vec2(-0.005, -0.012), vec2(0.017, 0.013), 0.0055);
    alb(P, vec3(1.0), fill(min(c1, c2)));
  } else {
    alb(P, ${lin3('#F2A541')}, fill(d));
    // a question mark: an arc, a stem, a dot
    float arc = abs(sdCircle(p - vec2(0.0, 0.007), 0.0105)) - 0.0048;
    arc = max(arc, -(p.y - 0.005 + p.x * 0.9));
    float stem = sdCapsule(p, vec2(0.004, -0.0005), vec2(0.0, -0.007), 0.0048);
    float dot_ = sdCircle(p - vec2(0.0, -0.019), 0.0052);
    alb(P, vec3(1.0), fill(min(min(arc, stem), dot_)));
  }
  P.alb *= uPop;
  P.emi *= uPop;
}
`;

const THREAD = /* glsl */ `
uniform vec2 uA, uB, uC;
uniform float uDraw;
void paint(vec2 p, inout Paint P){
  vec2 bt = sdBezierT(p, uA, uB, uC);
  float on = step(bt.y, uDraw) * step(0.4, fract(bt.y * 26.0));
  glow(P, ${lin3('#9FC2FF')}, fill(bt.x - 0.0035) * on * 0.9);
  emi(P, ${lin3('#E8F0FF')}, fill(sdCircle(p - uA, 0.008)) * step(0.01, uDraw));
}
`;

export class Explain {
  readonly group = new THREE.Group();
  readonly cards: Part[] = [];
  readonly badges: Part[] = [];
  readonly thread: Part;
  readonly texts: Text3D[] = [];
  readonly ready: Promise<void>;
  private time = { value: 0 };

  constructor(readonly stage: VecStage, order: number) {
    stage.scene.add(this.group);
    const waits: Promise<void>[] = [];
    this.thread = stage.part({ name: 'thread', bounds: [-1.2, -0.6, 1.2, 1.2], order, lit: false, glsl: THREAD, uniforms: {
      uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uC: { value: new THREE.Vector2() }, uDraw: { value: 0 },
    } }, this.group);
    for (let k = 0; k < 2; k++) {
      const holder = new THREE.Group();
      this.group.add(holder);
      const card = stage.part({ name: `card${k}`, bounds: [-CARD_W - 0.07, -CARD_H - 0.08, CARD_W + 0.07, CARD_H + 0.06], order: order + 1, lit: false, glsl: CARD, uniforms: {
        uKind: { value: k }, uTime: this.time, uPop: { value: 1 },
      } }, holder);
      this.cards.push(card);
      const badge = stage.part({ name: `badge${k}`, bounds: [-0.05, -0.06, 0.05, 0.05], order: order + 3, lit: false, glsl: BADGE, uniforms: {
        uKind: { value: k }, uPop: { value: 1 },
      } }, holder);
      this.badges.push(badge);
      const kick = text3d(k === 0 ? EXPLAIN_COPY.easyKicker : EXPLAIN_COPY.hardKicker, { font: 'monoMed', size: 0.019, color: '#7A8099', anchorX: 'left', anchorY: 'top', letterSpacing: 0.08 });
      const label = text3d(k === 0 ? EXPLAIN_COPY.easyLabel : EXPLAIN_COPY.hardLabel, { font: 'sansBlack', size: k === 0 ? 0.043 : 0.034, color: '#1E2240', anchorX: 'left', anchorY: 'top', lineHeight: 1.0, letterSpacing: -0.01 });
      for (const t of [kick, label]) {
        t.renderOrder = order + 2;
        holder.add(t);
        this.texts.push(t);
        waits.push(whenSynced(t));
      }
    }
    this.ready = Promise.all(waits).then(() => undefined);
  }

  /** pose the diagram for time t; it pops in from t0 (springy, the right card a beat later) */
  update(t: number, t0: number, cam: THREE.Camera, glass: THREE.Vector3, center: THREE.Vector3, gap = 0.29) {
    this.time.value = t;
    const holders = this.cards.map((c) => c.parent!);
    holders.forEach((h, k) => {
      const tk = t0 + 0.12 + k * 0.22;
      const s = springStep(t, tk, 2.2, 0.55);
      const u = Math.max(0, Math.min(1, s));
      h.visible = t > tk;
      h.position.set(center.x + (k === 0 ? -gap : gap), center.y + (1 - Math.min(s, 1.2)) * -0.06, center.z);
      h.lookAt(cam.position.x, h.position.y, cam.position.z);
      h.scale.setScalar(0.6 + 0.4 * s);
      this.cards[k].u.uPop.value = u;
      const bs = springStep(t, tk + 0.25, 3.0, 0.4);
      this.badges[k].u.uPop.value = Math.max(0, Math.min(1, bs));
      this.badges[k].scale.setScalar(Math.max(0.001, bs));
      // layout inside the card (card units): illustration left, text block right, badge under it
      const kick = this.texts[k * 2];
      const label = this.texts[k * 2 + 1];
      const tx = 0.005;
      kick.position.set(tx, 0.105, 0.002);
      label.position.set(tx, 0.072, 0.002);
      this.badges[k].position.set(tx + 0.034, k === 0 ? -0.04 : -0.07, 0.004);
      kick.fillOpacity = u;
      label.fillOpacity = u;
    });
    // the dotted thread rises from the glass to the first card
    const th = this.thread;
    th.position.set(0, 0, center.z - 0.01);
    th.lookAt(cam.position.x, 0, cam.position.z);
    th.updateMatrixWorld(true);
    const inv = th.matrixWorld.clone().invert();
    const a = glass.clone().applyMatrix4(inv);
    const c = new THREE.Vector3(center.x - gap * 0.6, center.y - CARD_H - 0.02, center.z).applyMatrix4(inv);
    (th.u.uA.value as THREE.Vector2).set(a.x, a.y);
    (th.u.uC.value as THREE.Vector2).set(c.x, c.y);
    (th.u.uB.value as THREE.Vector2).set((a.x + c.x) / 2 + 0.06, (a.y + c.y) / 2 + 0.12);
    th.u.uDraw.value = Math.max(0, Math.min(1, (t - t0) / 0.35));
    th.visible = t > t0;
  }
}
