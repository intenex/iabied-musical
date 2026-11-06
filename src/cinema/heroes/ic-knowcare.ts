import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { text3d, whenSynced, type Text3D } from '../kit/text3d.ts';
import { IC } from '../songs/icecream/palette.ts';
import { candy, chrome, jelly, satin, applyStudioEnv } from './ic-studio.ts';

/**
 * KNOW ✓ / CARE ✗ (No. 05 "Ice Cream", recurring device 2; owner builder C,
 * also used by builder D for Mink's "I know it's not what 'yay' was for").
 * Knowing isn't caring, as a two-box checklist on a clipboard: a gel pen
 * ticks KNOW and crosses CARE with a fat marker stroke that draws itself
 * along its path (the pen's tip rides the stroke's leading edge).
 * It's the SAME card for us (the pre-chorus) and for the AI (verse 3), so
 * the mapping is visible. Words come from the caller (each section's copy.ts
 * group); KNOWCARE_TEXT below is only a default.
 *
 * Units: the board is 1.0 wide (x), 1.3 tall (y), lying in the XY plane with
 * its printed face toward +z; origin at the board's centre. Scale the group.
 *
 * ---------------------------------------------------------------- API
 *   const kc = new KnowCare({ env, text, board?, tick?, cross?, pen? })
 *     env    the env map (cin.envMap, or studioEnv(renderer) from ic-studio.ts)
 *     text   KnowCareText (pass your copy.ts strings)
 *     board  'clipboard' (default: pink lacquer board, chrome clip, cream card)
 *            | 'card' (just the index card, no board)
 *     tick / cross  stroke colours (default mint-deep tick, pink-deep cross;
 *            never signal red: a cross here is "don't care", not WRONG)
 *     pen    true (default) to show the gel pen that draws the strokes
 *   ctx.group.add(kc.group); await kc.ready
 *   kc.pose({ t, know, care, pen, glow })
 *     know   0..1 progress of the KNOW tick (0 = blank box, 1 = drawn)
 *     care   0..1 progress of the CARE cross (two strokes: 0..0.5, 0.5..1)
 *     pen    0..1 pen presence (0 = gone, 1 = in hand; it lifts and travels
 *            between strokes by itself); default 1
 *     glow   0..1 a soft glint across the box that was just ticked
 *   strokeP(t, t0, dur?)  -> 0..1, the stroke progress for a stroke that starts at t0
 *                (eased; dur defaults to KC.tickDur). Key t0 to the sung word.
 *   kc.anchors() -> world points { know, care, title, pen }  (HUD callouts)
 *   KC: sizes and stroke durations
 */

export interface KnowCareText {
  /** the card's heading (small caps), e.g. 'READ THE LABEL' */
  title: string;
  know: string;
  care: string;
  /** a small line under KNOW / CARE (optional) */
  knowNote?: string;
  careNote?: string;
  /** a tiny foot line (optional) */
  foot?: string;
}

export const KNOWCARE_TEXT: KnowCareText = { title: 'CHECKLIST', know: 'KNOW', care: 'CARE' };

export const KC = {
  w: 1.0,
  h: 1.3,
  /** the cream card on the board */
  cardW: 0.86,
  cardH: 0.98,
  /** the checkbox size */
  box: 0.17,
  /** stroke durations (s) */
  tickDur: 0.24,
  crossDur: 0.42,
};

const easeIO = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
export const strokeP = (t: number, t0: number, dur = KC.tickDur) => easeIO((t - t0) / dur);
/** how long the pen takes between its rests and a stroke (s) */
const PEN_TRAVEL = 0.26;

type P2 = [number, number];

/** a ribbon along a 2D polyline (z = 0) with per-point width; attribute aS = 0..1 arc length */
function ribbon(pts: P2[], width: (u: number) => number, segs = 48) {
  // resample the polyline (Catmull-Rom) to segs points
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const P = curve.getSpacedPoints(segs);
  const pos: number[] = [];
  const nrm: number[] = [];
  const as: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const a = P[Math.max(0, i - 1)];
    const b = P[Math.min(segs, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const u = i / segs;
    const w = width(u) / 2;
    pos.push(P[i].x + nx * w, P[i].y + ny * w, 0, P[i].x - nx * w, P[i].y - ny * w, 0);
    nrm.push(0, 0, 1, 0, 0, 1);
    as.push(u, u);
    if (i < segs) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(as, 1));
  g.setIndex(idx);
  return { geometry: g, curve };
}

/** a marker-ink material that reveals itself along aS up to uProg */
function inkMat(color: THREE.ColorRepresentation, env: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color), roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.15, envMap: env, envMapIntensity: 0.6, transparent: false });
  const u = { uProg: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uProg = u.uProg;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS; varying float vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = aS;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uProg; varying float vS;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vS > uProg) discard;');
  };
  return { mat: m, u };
}

const tickPath = (s: number): P2[] => [
  [-0.48 * s, 0.04 * s],
  [-0.28 * s, -0.16 * s],
  [-0.08 * s, -0.4 * s],
  [0.22 * s, 0.1 * s],
  [0.62 * s, 0.72 * s],
];
const crossA = (s: number): P2[] => [
  [-0.46 * s, 0.48 * s],
  [0.02 * s, 0.0 * s],
  [0.52 * s, -0.5 * s],
];
const crossB = (s: number): P2[] => [
  [0.48 * s, 0.52 * s],
  [-0.02 * s, 0.02 * s],
  [-0.5 * s, -0.46 * s],
];
/** a marker's width along its stroke: a quick press in, a taper out */
const press = (w: number) => (u: number) => w * (0.35 + 0.65 * Math.min(1, u / 0.12)) * (1 - 0.75 * Math.max(0, (u - 0.8) / 0.2));

export class KnowCare {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  private board: THREE.Group;
  private pen = new THREE.Group();
  private tick: { mesh: THREE.Mesh; u: { uProg: { value: number } }; curve: THREE.CatmullRomCurve3 };
  private cross: { mesh: THREE.Mesh; u: { uProg: { value: number } }; curve: THREE.CatmullRomCurve3 }[];
  private boxKnow = new THREE.Vector3();
  private boxCare = new THREE.Vector3();
  private titleP = new THREE.Vector3();
  private glint: THREE.Mesh;
  private texts: Text3D[] = [];

  constructor(o: { env: THREE.Texture; text?: KnowCareText; board?: 'clipboard' | 'card'; tick?: THREE.ColorRepresentation; cross?: THREE.ColorRepresentation; pen?: boolean }) {
    const env = o.env;
    const tx = o.text ?? KNOWCARE_TEXT;
    this.board = new THREE.Group();
    this.group.add(this.board);
    const clip = (o.board ?? 'clipboard') === 'clipboard';
    const zCard = clip ? 0.016 : 0;
    if (clip) {
      const b = new THREE.Mesh(new RoundedBoxGeometry(KC.w, KC.h, 0.026, 4, 0.05), candy(IC.pink, env, { roughness: 0.3 }));
      b.position.z = -0.005;
      this.board.add(b);
      // the chrome clip: a plate, a rolled hinge and a little wire ring
      const cm = chrome(env);
      const plate = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.13, 0.03, 3, 0.012), cm);
      plate.position.set(0, KC.h / 2 - 0.1, 0.04);
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.46, 24), cm);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(0, KC.h / 2 - 0.035, 0.035);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 10, 32), cm);
      ring.position.set(0, KC.h / 2 + 0.01, 0.035);
      this.board.add(plate, roll, ring);
    }
    // the cream card (a hair of thickness so its edge catches the light)
    const cardH = clip ? KC.cardH : KC.h * 0.62;
    const cardW = clip ? KC.cardW : KC.w;
    const cy = clip ? -0.07 : 0;
    const card = new THREE.Mesh(new RoundedBoxGeometry(cardW, cardH, 0.006, 2, 0.003), satin(IC.cream, env));
    card.position.set(0, cy, zCard);
    this.board.add(card);
    const zp = zCard + 0.0045;
    const ink = IC.ink;
    // the heading and a rule under it
    const top = cy + cardH / 2;
    const title = text3d(tx.title, { font: 'monoMed', size: 0.052, color: ink, anchorX: 'center', anchorY: 'middle', letterSpacing: 0.12, lit: true });
    title.position.set(0, top - 0.09, zp);
    this.titleP.set(0, top - 0.09, zp);
    const rule = new THREE.Mesh(new THREE.PlaneGeometry(cardW * 0.8, 0.006), new THREE.MeshStandardMaterial({ color: ink, roughness: 0.6, envMap: env, envMapIntensity: 0.2 }));
    rule.position.set(0, top - 0.14, zp);
    this.board.add(title, rule);
    this.texts.push(title);
    // two rows: [box] KNOW / [box] CARE
    const rowY = [top - 0.36, top - 0.66];
    const bx = -cardW / 2 + 0.17;
    const boxMat = new THREE.MeshStandardMaterial({ color: ink, roughness: 0.55, envMap: env, envMapIntensity: 0.2 });
    const frame = (() => {
      const s = KC.box / 2;
      const th = 0.012;
      const sh = new THREE.Shape([new THREE.Vector2(-s, -s), new THREE.Vector2(s, -s), new THREE.Vector2(s, s), new THREE.Vector2(-s, s)]);
      sh.holes.push(new THREE.Path([new THREE.Vector2(-s + th, -s + th), new THREE.Vector2(-s + th, s - th), new THREE.Vector2(s - th, s - th), new THREE.Vector2(s - th, -s + th)]));
      return new THREE.ShapeGeometry(sh);
    })();
    const labels: [string, string | undefined][] = [
      [tx.know, tx.knowNote],
      [tx.care, tx.careNote],
    ];
    rowY.forEach((y, i) => {
      const f = new THREE.Mesh(frame, boxMat);
      f.position.set(bx, y, zp);
      this.board.add(f);
      (i === 0 ? this.boxKnow : this.boxCare).set(bx, y, zp);
      const [big, note] = labels[i];
      const L = text3d(big, { font: 'display', size: 0.17, color: ink, anchorX: 'left', anchorY: 'middle', letterSpacing: 0.04, lit: true });
      L.position.set(bx + KC.box / 2 + 0.07, y + (note ? 0.025 : 0), zp);
      this.board.add(L);
      this.texts.push(L);
      if (note) {
        const N = text3d(note, { font: 'mono', size: 0.036, color: ink, anchorX: 'left', anchorY: 'middle', letterSpacing: 0.05, lit: true, maxWidth: cardW - 0.42 });
        N.position.set(bx + KC.box / 2 + 0.075, y - 0.085, zp);
        this.board.add(N);
        this.texts.push(N);
      }
    });
    if (tx.foot) {
      const F = text3d(tx.foot, { font: 'mono', size: 0.03, color: ink, anchorX: 'center', anchorY: 'middle', letterSpacing: 0.08, lit: true, fillOpacity: 0.7 });
      F.position.set(0, cy - cardH / 2 + 0.06, zp);
      this.board.add(F);
      this.texts.push(F);
    }
    // the strokes
    const zs = zp + 0.0015;
    const s = KC.box;
    const mk = (pts: P2[], color: THREE.ColorRepresentation, at: THREE.Vector3, w: number) => {
      const r = ribbon(pts, press(w));
      const { mat, u } = inkMat(color, env);
      const mesh = new THREE.Mesh(r.geometry, mat);
      mesh.position.set(at.x, at.y, zs);
      this.board.add(mesh);
      return { mesh, u, curve: r.curve };
    };
    this.tick = mk(tickPath(s), o.tick ?? IC.mintDeep, this.boxKnow, 0.05);
    this.cross = [mk(crossA(s), o.cross ?? IC.pinkDeep, this.boxCare, 0.046), mk(crossB(s), o.cross ?? IC.pinkDeep, this.boxCare, 0.046)];
    // a glint card that sweeps the freshly ticked box
    this.glint = new THREE.Mesh(
      new THREE.PlaneGeometry(0.06, 0.34),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.5), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.glint.rotation.z = -0.5;
    this.board.add(this.glint);
    // the gel pen: translucent pink barrel, mint grip, chrome cone and clip; tip at the group origin
    if (o.pen ?? true) {
      const L = 0.62;
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, L * 0.62, 32), jelly(IC.pink, env, { transmission: 0.55, thickness: 0.05 }));
      barrel.position.y = L * 0.55;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, L * 0.22, 32), candy(IC.mint, env, { roughness: 0.5, clearcoat: 0.3 }));
      grip.position.y = L * 0.13 + 0.03;
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.006, 0.07, 32), chrome(env));
      cone.position.y = 0.018;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.033, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), candy(IC.pinkDeep, env));
      cap.position.y = L * 0.86;
      const clipM = new THREE.Mesh(new RoundedBoxGeometry(0.012, L * 0.3, 0.02, 2, 0.004), chrome(env));
      clipM.position.set(0, L * 0.7, 0.04);
      this.pen.add(barrel, grip, cone, cap, clipM);
      this.group.add(this.pen);
    }
    applyStudioEnv(this.group, env, 1);
    this.ready = Promise.all(this.texts.map((t) => whenSynced(t))).then(() => {
      applyStudioEnv(this.group, env, 1);
    });
  }

  /** the pen's tip (board-local) for the current strokes; returns lift too */
  private penTip(know: number, care: number, out: THREE.Vector3) {
    const at = (s: { curve: THREE.CatmullRomCurve3; mesh: THREE.Mesh }, u: number) => s.curve.getPointAt(Math.min(1, Math.max(0, u))).add(s.mesh.position);
    let lift = 0;
    if (know > 0 && know < 1) out.copy(at(this.tick, know));
    else if (care > 0 && care < 0.5) out.copy(at(this.cross[0], care * 2));
    else if (care >= 0.5 && care < 1) {
      // between the two strokes the pen hops from the end of A to the start of B
      const u = (care - 0.5) * 2;
      if (u < 0.18) {
        const k = u / 0.18;
        out.copy(at(this.cross[0], 1)).lerp(at(this.cross[1], 0), k);
        lift = Math.sin(k * Math.PI) * 0.06;
      } else out.copy(at(this.cross[1], (u - 0.18) / 0.82));
    } else if (care >= 1) {
      // done: the pen lifts off the cross and settles beside the card's text (the cross stays readable)
      out.copy(this.boxCare).add(new THREE.Vector3(0.62, 0.02, 0));
      lift = 0.1;
    } else if (know >= 1) {
      // rest after the tick: beside the row, off the print (it hovered over KNOW, its barrel across the board's title)
      out.copy(this.boxKnow).add(new THREE.Vector3(0.62, -0.06, 0));
      lift = 0.1;
    } else {
      // at rest beside the KNOW box, off the print
      out.copy(this.boxKnow).add(new THREE.Vector3(0.62, -0.06, 0));
      lift = 0.1;
    }
    return lift;
  }

  /** the pen's tip at time t when the caller gave the strokes' times: it travels between its rests and the strokes on a smooth
   *  ease (it used to jump in one frame); returns the lift off the board */
  private penTravel(t: number, w: { knowAt: number; knowDur: number; careAt: number; careDur: number }, know: number, care: number, out: THREE.Vector3) {
    const ease = (u: number) => {
      const k = Math.min(1, Math.max(0, u));
      return k * k * (3 - 2 * k);
    };
    const at = (s: { curve: THREE.CatmullRomCurve3; mesh: THREE.Mesh }, u: number) => s.curve.getPointAt(u).add(s.mesh.position);
    const rest = this.boxKnow.clone().add(new THREE.Vector3(0.62, -0.06, 0));
    const done = this.boxCare.clone().add(new THREE.Vector3(0.62, 0.02, 0));
    const from = (a: THREE.Vector3, b: THREE.Vector3, u: number, liftA: number, liftB: number) => {
      const k = ease(u);
      out.copy(a).lerp(b, k);
      return liftA + (liftB - liftA) * k;
    };
    const lift = 0.1;
    if (t < w.knowAt) return from(rest, at(this.tick, 0), (t - (w.knowAt - PEN_TRAVEL)) / PEN_TRAVEL, lift, 0);
    if (t < w.knowAt + w.knowDur) return this.penTip(know, 0, out);
    if (t < w.careAt - PEN_TRAVEL) return from(at(this.tick, 1), rest, (t - (w.knowAt + w.knowDur)) / PEN_TRAVEL, 0, lift);
    if (t < w.careAt) return from(rest, at(this.cross[0], 0), (t - (w.careAt - PEN_TRAVEL)) / PEN_TRAVEL, lift, 0);
    if (t < w.careAt + w.careDur) return this.penTip(1, care, out);
    return from(at(this.cross[1], 1), done, (t - (w.careAt + w.careDur)) / PEN_TRAVEL, 0, lift);
  }

  pose(p: { t: number; know: number; care: number; pen?: number; glow?: number; strokes?: { knowAt: number; knowDur: number; careAt: number; careDur: number } }) {
    this.tick.u.uProg.value = p.know <= 0 ? -1 : p.know;
    this.cross[0].u.uProg.value = p.care <= 0 ? -1 : Math.min(1, p.care * 2);
    this.cross[1].u.uProg.value = p.care <= 0.59 ? -1 : (p.care * 2 - 1 - 0.18) / 0.82;
    // the pen: tip on the stroke; tilted like a right-handed writer; a hair of wobble
    const pv = p.pen ?? 1;
    this.pen.visible = pv > 0.01 && this.pen.children.length > 0;
    if (this.pen.visible) {
      const tip = new THREE.Vector3();
      const lift = p.strokes ? this.penTravel(p.t, p.strokes, p.know, p.care, tip) : this.penTip(p.know, p.care, tip);
      const away = (1 - pv) * 0.9;
      this.pen.position.set(tip.x + away * 0.6, tip.y + away * 0.5, tip.z + lift + away + 0.002);
      this.pen.rotation.set(0.62 + 0.03 * Math.sin(p.t * 5.3), 0, -0.55 + 0.02 * Math.sin(p.t * 3.7), 'XYZ');
      // the pen's long axis is +y; tilt it back toward the viewer and to the right
      this.pen.rotation.order = 'ZXY';
    }
    // the glint sweeps the box just ticked/crossed
    const g = p.glow ?? 0;
    // (off: a hard white strip lying across the cross for half a second read as tape over the box)
    void g;
    (this.glint.material as THREE.MeshBasicMaterial).opacity = 0.0;
  }

  anchors() {
    this.group.updateMatrixWorld(true);
    const w = (v: THREE.Vector3) => v.clone().applyMatrix4(this.board.matrixWorld);
    return { know: w(this.boxKnow), care: w(this.boxCare), title: w(this.titleP), pen: this.pen.getWorldPosition(new THREE.Vector3()) };
  }
}
