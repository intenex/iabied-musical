import * as THREE from 'three';
import { BR } from '../copy.ts';
import { drawForm, typeLine, stamp, canvasTexture, FORM } from './br-paper.ts';
import { seg } from '../../../kit/anim.ts';

/**
 * THE ANSWER SHEETS (bridge S2, builder E): Sable's answers, typed by the line
 * printer on green-bar paper and torn off, fanned on the control-room bench by
 * the glass, each thumped with the grader's green ✓ CORRECT stamp on its word.
 * Words: copy.ts BR.answers / BR.stamp. Local frame: origin on the bench top
 * at the fan's centre, +y up, +z toward the room (the sheets' text reads from
 * +z), so place the group on the bench with rotation.y = 0.
 *
 *   const a = new AnswerStack(env);  a.group.position.copy(<bench top point>);  group.add(a.group);
 *   a.update(t, { stamps: [t0, t1, ...] })   each sheet's stamp lands at its time (a thump: drop, squash, ink)
 *   a.sheetWorld(i, out?)                     a sheet's centre (world) for callouts
 */

/** the fan: each sheet's offset (m), turn (rad) and stack order */
/** a cascade: each sheet sits a little nearer the room (+z) and on top, so every sheet's top band (the answer and
 *  its stamp) stays in view, like a fanned deck */
const FAN = [
  { x: -0.07, z: -0.16, yaw: 0.06 },
  { x: -0.03, z: -0.08, yaw: -0.03 },
  { x: 0.01, z: 0.0, yaw: 0.04 },
  { x: 0.05, z: 0.08, yaw: -0.05 },
  { x: 0.08, z: 0.16, yaw: 0.02 },
];
/** the gap between stacked sheets (m) */
const STACK = 0.003;
/** the stamp's place on a sheet (fraction of its width, height from the top) and size (m) */
const STAMP = { u: 0.64, v: 0.33, w: 0.12, h: 0.045, rot: -0.12 };
/** the thump: how long the stamp's fall takes before it lands (s), and its squash */
const THUMP = { fall: 0.08, squash: 0.18 };

/** the paper's fold memory: a gentle arch across, the bottom edge lifting a touch (local z, m) */
function curlZ(x: number, y: number) {
  return 0.003 * Math.cos((x / W) * Math.PI) + 0.002 * Math.max(0, -y / H - 0.3) ** 2;
}

const W = FORM.w / 1000;
const H = (FORM.h / 1000) * 0.62; // torn off below the answer (about 41 lines)

export class AnswerStack {
  readonly group = new THREE.Group();
  private sheets: THREE.Mesh[] = [];
  private stamps: THREE.Mesh[] = [];
  private stampMats: THREE.MeshStandardMaterial[] = [];

  constructor(env: THREE.Texture) {
    const ppm = 6;
    BR.answers.forEach((a, i) => {
      const f = FAN[i % FAN.length];
      const tex = canvasTexture(Math.round(FORM.w * ppm), Math.round(FORM.h * 0.62 * ppm), (c) => {
        drawForm(c, { ppm, h: FORM.h * 0.62, tornTop: i % 2 === 1 });
        // the head, the problem, the ANSWER in the printer's expanded (double width and height) mode, the proof
        typeLine(c, ppm, a.head, FORM.top, 0, { bold: true, seed: i });
        typeLine(c, ppm, a.lines[0], FORM.top + 2, 0, { seed: i * 7 });
        typeLine(c, ppm, a.lines[1], FORM.top + 4, 0, { seed: i * 7 + 1, wide: true, tall: true, ink: 1 });
        typeLine(c, ppm, a.lines[2], FORM.top + 7, 0, { seed: i * 7 + 2 });
        typeLine(c, ppm, '-'.repeat(40), FORM.top + 9, 0, { ink: 0.6, seed: i });
      });
      const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
      m.envMap = env;
      m.envMapIntensity = 0.04;
      const g = new THREE.PlaneGeometry(W, H, 12, 8);
      // the paper keeps its fold memory: a gentle curl along the old perforation
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k);
        const y = p.getY(k);
        p.setZ(k, curlZ(x, y));
      }
      g.computeVertexNormals();
      const s = new THREE.Mesh(g, m);
      s.rotation.x = -Math.PI / 2;
      s.rotation.z = f.yaw;
      s.position.set(f.x, 0.002 + i * STACK, f.z);
      this.group.add(s);
      this.sheets.push(s);
      // the stamp: its own decal so it can land on its word
      const st = canvasTexture(512, 192, (c) => stamp(c, BR.stamp, 256, 96, 480, 170, 0, `sixteen/br/stamp-${i}`, '#1E9E4A', i * 3.1));
      const sm = new THREE.MeshStandardMaterial({ map: st, transparent: true, roughness: 0.9, depthWrite: false });
      sm.envMap = env;
      sm.envMapIntensity = 0.04;
      const d = new THREE.Mesh(new THREE.PlaneGeometry(STAMP.w, STAMP.h), sm);
      const sx = (STAMP.u - 0.5) * W;
      const sy = H / 2 - STAMP.v * H;
      d.position.set(sx, sy, curlZ(sx, sy) + 0.0008);
      d.rotation.z = STAMP.rot + (i % 2 ? 0.08 : -0.05);
      s.add(d);
      this.stamps.push(d);
      this.stampMats.push(sm);
    });
  }

  update(t: number, o: { stamps: number[] }) {
    this.stamps.forEach((d, i) => {
      const t0 = o.stamps[i] ?? Infinity;
      const u = seg(t, t0 - THUMP.fall, t0);
      const after = t - t0;
      // falls in (bigger, faint), lands with a squash, ink settles
      const land = after >= 0 ? 1 : 0;
      const sq = after >= 0 ? THUMP.squash * Math.exp(-after / 0.05) : 0;
      const scale = land ? 1 + sq : 1.6 - 0.6 * u;
      d.scale.set(scale, scale, 1);
      this.stampMats[i].opacity = land ? 1 : 0.0;
      d.visible = t >= t0 - THUMP.fall;
    });
  }

  /**
   * where the macro looks at fractional sheet k: between sheets floor(k) and ceil(k), on each sheet the point between
   * its answer block (left) and its stamp (right)
   */
  focusPoint(k: number, out = new THREE.Vector3(), u = 0.42) {
    const n = this.sheets.length - 1;
    const i0 = Math.max(0, Math.min(n, Math.floor(k)));
    const f = Math.min(1, Math.max(0, k - i0));
    const p = (i: number) => {
      const j = Math.max(0, Math.min(n, i));
      this.sheets[j].updateMatrixWorld(true);
      return new THREE.Vector3(-W / 2 + W * u, H / 2 - H * 0.24, 0).applyMatrix4(this.sheets[j].matrixWorld);
    };
    // a Catmull-Rom curve through the sheets' points (round 3): a straight line from sheet to sheet turned the slide
    // across them at each sheet (a one-frame kink in the camera's speed, k = 1, 2)
    const a = p(i0 - 1), b = p(i0), c = p(i0 + 1), d = p(i0 + 2);
    const f2 = f * f, f3 = f2 * f;
    return out
      .copy(b)
      .multiplyScalar(2)
      .addScaledVector(c.clone().sub(a), f)
      .addScaledVector(a.clone().multiplyScalar(2).addScaledVector(b, -5).addScaledVector(c, 4).sub(d), f2)
      .addScaledVector(b.clone().sub(c).multiplyScalar(3).add(d).sub(a), f3)
      .multiplyScalar(0.5);
  }

  sheetWorld(i: number, out = new THREE.Vector3()) {
    this.sheets[i].updateMatrixWorld(true);
    return out.set(0, 0, 0).applyMatrix4(this.sheets[i].matrixWorld);
  }
}
