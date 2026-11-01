import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { silverMat, silver } from '../../../heroes/al-film.ts';
import { AlGauge } from '../../../heroes/al-gauge.ts';
import { AlPerson } from '../../../heroes/al-people.ts';
import { PrintedCard, mkCanvas, setColumn } from '../../../heroes/al-press.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { clamp01, seg } from '../../../kit/anim.ts';
import { move, minJerk } from '../../../kit/motion.ts';
import { boxOf, contactCheck } from '../../../kit/contact.ts';
import { D_V3 } from '../copy.ts';

/**
 * THE DOSIMETRIST'S REPORT (builder D, v3 shot DESK, "Who read the radiation right? 'Highly emotional!' Brushed
 * aside"). A night-office desk in amber lamplight, seen from above and in front:
 *   - THE GAUGE, dose face (B's al-gauge 'dose'), standing at the back: its red needle slams OFF THE SCALE on
 *     "radiation" and stays pinned; the black hand rests on HIGHLY EMOTIONAL (its polite end reads SAFE AS A
 *     TEAKETTLE);
 *   - the REPORT (al-press card): a printed form, the reading filled in by hand: OFF THE SCALE;
 *   - an official's rubber stamp comes down on "emotional": HIGHLY EMOTIONAL in red ink (dark on the print);
 *   - on "Brushed aside" his sleeve sweeps the report off the desk, and under it lies the ORDER he was keeping
 *     to: NO EVACUATION · DO NOT “SPREAD PANIC.” (the book: officials thought evacuating would spread panic).
 * The official is C's figure (a grey suit; we see a sleeve, a hand and a shoulder, never his face).
 *
 *   const desk = new Desk(cin); await desk.ready;   group at DESK_AT
 *   desk.update(sub.t, sub.frameT, { pinAt, stampAt, sweepAt, sweepEnd })   (word times from d-time.ts)
 *   DESK_CAM (16:9 / 9:16), desk.anchor(name)
 */

export const DESK_AT = new THREE.Vector3(-600, 0, 0);
/** the desk top's height (m) */
const TOP = 0.76;
/** where the report lies (desk-local, on the top) and the stamp lands on it */
/** per aspect: 16:9 sets the gauge and the report side by side; 9:16 stacks the gauge behind the report */
const LAYOUT = {
  land: { report: new THREE.Vector3(0.16, TOP + 0.004, -0.13), gauge: new THREE.Vector3(-0.2, 0, -0.22) },
  // (mv7 w4) 9:16 laid out as 16:9 is, the gauge to the official's right with the report between: when he moved in
  // to reach the report (OFFICIAL.dx 0.26 -> 0.02) he stood inside the gauge's case in 9:16 and his belly hid the
  // reading (120.7-124.1; collide rows 25, 32, 35). Was report x 0.03, gauge x -0.03
  port: { report: new THREE.Vector3(0.13, TOP + 0.004, -0.09), gauge: new THREE.Vector3(-0.17, 0, -0.34) },
};
let REPORT_AT = LAYOUT.land.report.clone();
let STAMP_ON = REPORT_AT.clone().add(new THREE.Vector3(0, 0.002, 0.0475));
/** the stamp: how high it hovers before the blow, its turn (matches the impression's), the knob's top above its face */
const STAMP = { hover: 0.2, yaw: -0.2, knobTop: 0.129 };
/** the official: where he stands behind the desk (x from the report), his turn and his lean over the desk */
const OFFICIAL = { dx: 0.02, z: -0.45, yaw: -0.15, lean: 0.55, scale: 1.0 };
/** the brush aside: how far the palm pushes the report (m) in how long (s), its speed when let go (m/s), friction (m/s²) */
const SWEEP = { push: 0.12, contact: 0.16, friction: 1.0, follow: 0.3, touch: 0.62, lean: 0.36, twist: -0.46, arc: 0.2 };
/** (mv7) the sweep's palm: flat on the report's top, this far in from its right edge (m), fingers forward and to his
 *  right. r3's backhand stood the palm on its edge 5 cm up and the arm couldn't reach it: the hand swept past a hand's
 *  length above and behind the paper and the report slid off by itself (sweep 7, lens A). Now he leans and turns into
 *  it (SWEEP.lean, .twist), the palm lands on the paper (SWEEP.touch: when, as a fraction of the descent), the paper is
 *  carried under it, accelerating, and leaves it at the hand's speed (2·push/contact) to slide on by friction */
const PALM = { inset: 0.05, above: 0.012, fing: new THREE.Vector3(-0.45, -0.05, 0.9) };

/** (mv7) the lamp's light bounced off the white report up onto him: a soft spot from just above the paper aimed at
 *  his chest (no shadow), its cone above the desk top so it lights him and not the desk. He stood behind the lamp's
 *  pool, lit only by the rim from behind: a black mass over the desk (sweep 7 B5). `i` its strength, `up` how far
 *  above the paper it sits (m), `angle` the cone's half-angle (rad), `dist` its reach (m) */
const BOUNCE = { i: 0.18, up: 0.03, angle: 0.5, dist: 1.6 };

export const DESK_CAM = {
  land: { pos: new THREE.Vector3(0.06, 1.42, 0.62), look: new THREE.Vector3(0.0, 0.84, -0.14), fov: 36, push: 0.06 },
  // (mv7 w4) 5 cm left with the 9:16 layout, so the gauge's face is whole at the left edge (was pos x 0.02, look x 0.0).
  // (mv7 w5) 0.18 m further back and a little higher, centred between the gauge and the report: at z 0.72 the frame
  // was 0.55 m wide for a 0.5 m layout and the report was cut ~2 cm at the right edge, the stamp's impression with it
  port: { pos: new THREE.Vector3(-0.02, 1.6, 0.9), look: new THREE.Vector3(-0.02, 0.88, -0.14), fov: 50, push: 0.05 },
};

export class Desk {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  gauge!: AlGauge;
  report!: PrintedCard;
  order!: PrintedCard;
  stampI = 0;
  readonly official: AlPerson;
  private stamp = new THREE.Group();
  private lamp: THREE.SpotLight;
  private bounce: THREE.SpotLight;
  private top!: THREE.Mesh;

  constructor(private cin: Cinema) {
    const g = this.group;
    g.position.copy(DESK_AT);
    const env = 0.03;
    // the room: a dark panelled wall, the floor
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), silverMat(cin, 0.09, { rough: 0.9, env: 0.005 }));
    wall.position.set(0, 2, -1.6);
    g.add(wall);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), silverMat(cin, 0.08, { rough: 0.9, env }));
    floor.rotation.x = -Math.PI / 2;
    g.add(floor);
    // the desk: a leather-topped writing surface in a wooden frame
    const wood = silverMat(cin, 0.22, { rough: 0.45, env: 0.06, clearcoat: 0.4 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.9), wood);
    top.position.set(0, TOP - 0.02, 0);
    g.add(top);
    this.top = top;
    const leather = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.7), silverMat(cin, 0.2, { rough: 0.75, env: 0.03 }));
    leather.rotation.x = -Math.PI / 2;
    leather.position.set(0, TOP + 0.001, 0.02);
    g.add(leather);
    const front = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 0.04), wood);
    front.position.set(0, TOP - 0.38, 0.43);
    g.add(front);
    // a desk lamp (a period shade on a brass stem) at the left: the key light
    const brass = silverMat(cin, 0.7, { rough: 0.3, metal: 0.8, env: 0.4 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 24), brass);
    base.position.set(-0.6, TOP + 0.015, -0.22);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 10), brass);
    stem.position.set(-0.6, TOP + 0.2, -0.22);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 0.13, 28, 1, true), silverMat(cin, 0.32, { rough: 0.3, env: 0.2, clearcoat: 0.8, side: THREE.DoubleSide }));
    shade.position.set(-0.56, TOP + 0.4, -0.18);
    shade.rotation.z = -0.35;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: silver(1).multiplyScalar(4) }));
    bulb.position.set(-0.55, TOP + 0.37, -0.18);
    g.add(base, stem, shade, bulb);
    this.lamp = new THREE.SpotLight(0xffffff, 7, 4, 0.85, 0.6, 1.8);
    this.lamp.position.set(-0.52, TOP + 0.36, -0.15);
    this.lamp.target.position.set(0.15, TOP, 0.1);
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.set(1024, 1024);
    this.lamp.shadow.bias = -0.0005;
    g.add(this.lamp, this.lamp.target);
    const fill = new THREE.PointLight(0xffffff, 0.12, 6, 2);
    fill.position.set(0.8, 1.8, 1.4);
    g.add(fill);
    const rim = new THREE.SpotLight(0xffffff, 3, 5, 0.5, 0.6, 1.5);
    rim.position.set(0.9, 2.1, -1.2);
    rim.target.position.set(0, TOP + 0.1, 0);
    g.add(rim, rim.target);
    // the report's bounce onto the official (BOUNCE; placed and aimed each frame in update)
    this.bounce = new THREE.SpotLight(0xffffff, BOUNCE.i, BOUNCE.dist, BOUNCE.angle, 1, 2);
    this.bounce.castShadow = false;
    g.add(this.bounce, this.bounce.target);
    // the rubber stamp: a turned wooden knob and handle on a block, rubber letters underneath
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), silverMat(cin, 0.3, { rough: 0.35, clearcoat: 0.6, env: 0.1 }));
    knob.position.y = 0.105;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.08, 14), silverMat(cin, 0.32, { rough: 0.4, clearcoat: 0.5, env: 0.08 }));
    handle.position.y = 0.06;
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.04), silverMat(cin, 0.36, { rough: 0.5, env: 0.05 }));
    block.position.y = 0.014;
    const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.004, 0.034), silverMat(cin, 0.12, { rough: 0.8, env: 0.02 }));
    rubber.position.y = 0.002;
    this.stamp.add(knob, handle, block, rubber);
    g.add(this.stamp);
    // the official (C's), standing behind the desk to the right: only his sleeve and hand reach into frame
    this.official = new AlPerson('official', { mode: 'film', env: cin.envMap, detail: 'hero' });
    g.add(this.official.group);
    this.ready = this.build();
  }

  private async build() {
    const cin = this.cin;
    const g = this.group;
    const V = D_V3.desk;
    // THE GAUGE, dose face, standing on the desk at the back left of centre
    this.gauge = await AlGauge.create(cin, { face: 'dose', mode: 'film' });
    const s = this.gauge.size;
    // on a small desk stand, its face tilted back to the reader
    this.gauge.group.position.set(-0.2, TOP + s.h / 2 + 0.01, -0.2 - s.d);
    this.gauge.group.rotation.set(-0.32, 0.2, 0);
    g.add(this.gauge.group);
    // the ORDER (under the report): a printed notice
    this.order = await PrintedCard.create(cin, {
      id: 'alarm/v3/order', kind: 'card', w: 0.21, h: 0.297,
      draw: (c, W, H) => drawForm(c, W, H, 'order'),
    });
    this.order.group.rotation.x = -Math.PI / 2;
    this.order.group.rotation.z = 0.06;
    this.order.group.position.set(0.18, TOP + 0.002, -0.06);
    g.add(this.order.group);
    // the REPORT on top of it
    this.report = await PrintedCard.create(cin, {
      id: 'alarm/v3/report', kind: 'card', w: 0.21, h: 0.297,
      draw: (c, W, H) => drawForm(c, W, H, 'report'),
    });
    this.stampI = this.report.addStamp({ text: V.stamp, x: 0.5, y: 0.66, rot: -0.16, ink: 'red', size: 0.86 });
    g.add(this.report.group);
    await this.official.ready;
    this.holdStamp();
  }

  /** pose for a sub-frame. pinAt "radiation" · stampAt "emotional" · sweepAt "Brushed" · sweepEnd "aside" end */
  /** place the props for the frame's aspect (call before update) */
  layout(portrait: boolean) {
    const L = portrait ? LAYOUT.port : LAYOUT.land;
    REPORT_AT = L.report.clone();
    STAMP_ON = REPORT_AT.clone().add(new THREE.Vector3(0, 0.002, 0.0475));
    const s = this.gauge.size;
    this.gauge.group.position.set(L.gauge.x, TOP + s.h / 2 + 0.01, L.gauge.z - s.d);
    this.order.group.position.set(REPORT_AT.x + 0.02, TOP + 0.002, REPORT_AT.z - 0.02);
  }

  update(t: number, frameT: number, T: { pinAt: number; stampAt: number; sweepAt: number; sweepEnd: number }) {
    const g = this.group;
    g.updateMatrixWorld();
    const W = (v: THREE.Vector3) => v.clone().applyMatrix4(g.matrixWorld);
    this.gauge.update(t);
    // ---- the stamp's planned path (desk-local, the rubber face's centre): it comes in from the right, rises on
    // "Highly" (the anticipation), slams on "emotional", holds a beat, lifts away. The stamp itself rides in the
    // official's fist (parented to his hand), so it can never part from it: the hand is IK'd along this path.
    const tS = T.stampAt;
    const down = move(t, tS - 0.16, tS, { antic: 0.35, anticDur: 0.22, pIn: 3, pOut: 1 });
    const lift = minJerk(seg(t, tS + 0.18, tS + 0.55));
    const sy = STAMP.hover * (1 - clamp01(down)) + (down < 0 ? -down * 0.08 : 0) + lift * 0.3;
    const sx = STAMP_ON.x + 0.14 * (1 - smoothIn(seg(t, tS - 1.25, tS - 0.25))) + lift * 0.2;
    const stampAt = new THREE.Vector3(sx, STAMP_ON.y + Math.max(0, sy), STAMP_ON.z - lift * 0.08);
    this.stamp.visible = t > tS - 1.5 && t < tS + 1.7;
    this.report.stamp(this.stampI, t >= tS ? 1 : 0);
    // ---- the sweep (mv7): the palm comes down flat on the report near its right edge, carries it to his right
    // (accelerating: x = push·u²), lets it go at speed and follows through, lifting away. edgePlan is the palm's target.
    const tB = T.sweepAt - 0.05;
    const tR = tB + SWEEP.contact;
    const vRel = (2 * SWEEP.push) / SWEEP.contact;
    const uC = clamp01((t - tB) / SWEEP.contact);
    const tau = Math.min(Math.max(0, t - tR), SWEEP.follow);
    const handX = t < tR ? SWEEP.push * uC * uC : SWEEP.push + vRel * tau - (0.5 * vRel * tau * tau) / SWEEP.follow;
    const descend = 1 - minJerk(seg(t, tB - 0.35, tB));
    const rise = minJerk(seg(t, tR, tR + SWEEP.follow + 0.15));
    const edgePlan = new THREE.Vector3(REPORT_AT.x + 0.105 - PALM.inset - handX, TOP + 0.006 + PALM.above + SWEEP.arc * descend + 0.14 * rise, REPORT_AT.z + 0.02 + 0.06 * clamp01(handX / SWEEP.push));
    // ---- the official's right hand
    const stampW = clamp01(seg(t, tS - 1.45, tS - 1.0)) * (1 - clamp01(seg(t, tS + 0.7, tS + 1.6)));
    const sweepW = clamp01(seg(t, T.sweepAt - 0.4, T.sweepAt - 0.06)) * (1 - clamp01(seg(t, T.sweepEnd + 0.1, T.sweepEnd + 0.5)));
    const yaw = STAMP.yaw;
    const fing = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const ik: Record<string, unknown> = {};
    if (stampW > 0.001) {
      // RIGHT hand: the palm on the stamp's knob, palm down, fingers toward us: the stamp hangs straight down
      const palmAt = W(stampAt.clone().add(new THREE.Vector3(0, STAMP.knobTop, 0)));
      const fW = W(fing).sub(W(new THREE.Vector3())).normalize();
      const pW = new THREE.Vector3(0, -1, 0);
      ik.R = this.official.wristFor('R', 'palm', palmAt, fW, pW);
      ik.fingR = fW;
      ik.palmR = pW;
      ik.wR = stampW;
    }
    if (sweepW > 0.001) {
      // LEFT hand: flat on the report, palm down, fingers forward and to his right (the way it carries the paper)
      const fW = W(PALM.fing).sub(W(new THREE.Vector3())).normalize();
      const pW = new THREE.Vector3(0, -1, 0);
      ik.L = this.official.wristFor('L', 'palm', W(edgePlan), fW, pW);
      ik.fingL = fW;
      ik.palmL = pW;
      ik.wL = sweepW;
    }
    const offPos = new THREE.Vector3(REPORT_AT.x + OFFICIAL.dx, 0, OFFICIAL.z);
    this.official.update(t, {
      pos: offPos, yaw: OFFICIAL.yaw, scale: OFFICIAL.scale, frameT, film: true,
      lean: OFFICIAL.lean + SWEEP.lean * sweepW, twist: SWEEP.twist * sweepW, arms: 'rest', ik: ik as never,
      // the stamp's knob in a closed hand (r3's open palm sat on it with the fingers spread: glued on), the sweep flat
      hands: { R: stampW > 0.3 ? 'grip' : 'relaxed', L: sweepW > 0.3 ? 'flat' : 'relaxed' },
      look: W(REPORT_AT), lookAmt: 0.5,
    });
    // ---- the bounce: from just above where the report lies (the ORDER under it is white too), up at his chest
    this.bounce.position.set(REPORT_AT.x, REPORT_AT.y + BOUNCE.up, REPORT_AT.z);
    this.bounce.target.position.copy(g.worldToLocal(this.official.anchor('chest')));
    // ---- the report: under the palm while it's down on it (it moves only if the palm really touches it), then
    // sliding on by itself from the hand's release speed, tipping off the desk's left edge
    let pushed = 0;
    let drop = 0;
    const palm = g.worldToLocal(this.official.anchor('handL'));
    const onPaper = palm.y < TOP + 0.006 + PALM.above + 0.025;
    if (t < tR) {
      pushed = sweepW > 0.001 && onPaper ? handX : 0;
    } else {
      const dt = t - tR;
      const tStop = vRel / SWEEP.friction;
      const d = dt < tStop ? vRel * dt - 0.5 * SWEEP.friction * dt * dt : 0.5 * vRel * tStop;
      pushed = SWEEP.push + d;
      // past the desk's left edge it tips and drops
      const over = pushed - (REPORT_AT.x + 0.8 - 0.05);
      if (over > 0) drop = over * over * 6;
    }
    if (typeof window !== 'undefined' && /[?&]qadesk=1/.test(location.search)) (window as unknown as { __desk: unknown }).__desk = { t, palm: palm.toArray(), plan: edgePlan.toArray(), onPaper };
    this.report.group.rotation.set(-Math.PI / 2 - Math.min(0.9, drop * 3), 0, -0.04 + pushed * 0.6);
    this.report.group.position.set(REPORT_AT.x - pushed, REPORT_AT.y + 0.003 + Math.min(0.004, pushed * 0.01) - drop, REPORT_AT.z + 0.03 * Math.min(1, pushed / SWEEP.push) + pushed * 0.12);
    this.report.group.visible = pushed < 1.6;
    // ---- QA: the hand never passes through the desk top or the report (kit/contact.ts; a no-op unless ?qacontact=1)
    contactCheck('v3 desk: the official\'s hands', t, () => this.official.spheres().map((x) => ({ c: x.c, r: x.r, part: x.name })), () => [boxOf(this.top, { x: 1.6, y: 0.04, z: 0.9 }, 'desk top')]);
  }

  /** parent the stamp to the official's right fist (after ready): its knob in the palm, its handle straight down */
  private holdStamp() {
    const hand = this.official.parts?.hand.R;
    hand?.add(this.stamp);
    // hand-local: the palm centre (right hand) is (0, -0.052, 0.02); +z leaves the palm. The stamp's +y (up its
    // handle to the knob) points into the palm (−z), the knob's top touching the palm
    this.stamp.position.set(0, -0.052, 0.02 + STAMP.knobTop);
    this.stamp.rotation.set(-Math.PI / 2, 0, 0);
  }

  /** the gauge's timeline (call once, after ready): the red needle climbs and pins on "radiation" */
  setTimeline(T: { start: number; pinAt: number }) {
    const F = D_V3.desk;
    this.gauge.set('black', -1, F.polite);
    this.gauge.set('red', -1, 0.55);
    this.gauge.ease('red', T.start, T.pinAt, 1.0, { over: 0.0 });
    this.gauge.pin(T.pinAt, 0.06);
    this.gauge.tremble('red', T.pinAt + 0.3, Infinity, 0.004);
  }
}
const smoothIn = (u: number) => u * u * (3 - 2 * u);

/** the report and the order: printed forms in Big Shoulders and Fraunces, filled in by hand (Fraunces italic) */
function drawForm(c: CanvasRenderingContext2D, W: number, H: number, which: 'report' | 'order') {
  const F = D_V3.desk[which];
  const id = `alarm/v3/${which}`;
  const m = W * 0.08;
  c.fillStyle = '#000';
  c.strokeStyle = '#000';
  // the letterhead
  const head = fitText(c, F.head, { x: m, y: H * 0.05, w: W - 2 * m, h: H * 0.06 }, { id: `${id}/head`, family: 'Big Shoulders Display', weight: 800, maxSize: H * 0.05, minSize: 10, upper: true, align: 'center', maxLines: 1, tracking: 0.08 });
  drawFitted(c, head);
  c.fillRect(m, H * 0.12, W - 2 * m, H * 0.004);
  c.fillRect(m, H * 0.127, W - 2 * m, H * 0.0015);
  const title = fitText(c, F.title, { x: m, y: H * 0.14, w: W - 2 * m, h: H * 0.09 }, { id: `${id}/title`, family: 'Big Shoulders Display', weight: 900, maxSize: H * 0.08, minSize: 12, upper: true, align: 'center', maxLines: 1 });
  drawFitted(c, title);
  // the fields: a label, a ruled line, the entry in "hand" (Fraunces italic, heavier)
  let y = H * 0.27;
  for (const [label, entry] of F.fields) {
    const lb = fitText(c, label, { x: m, y, w: W * 0.36, h: H * 0.045 }, { id: `${id}/label`, family: 'Fraunces', weight: 600, maxSize: H * 0.03, minSize: 8, upper: true, align: 'left', maxLines: 1 });
    drawFitted(c, lb);
    c.fillRect(m + W * 0.37, y + H * 0.04, W - 2 * m - W * 0.37, H * 0.0015);
    const en = fitText(c, entry, { x: m + W * 0.38, y: y - H * 0.012, w: W - 2 * m - W * 0.38, h: H * 0.055 }, { id: `${id}/entry`, family: 'Fraunces', weight: 700, italic: true, maxSize: H * 0.045, minSize: 8, align: 'left', maxLines: 1 });
    drawFitted(c, en);
    y += H * 0.065;
  }
  // the big line (the reading / the order)
  const big = fitText(c, F.big, { x: m, y: y + H * 0.02, w: W - 2 * m, h: H * 0.2 }, { id: `${id}/big`, family: which === 'order' ? 'Big Shoulders Display' : 'Fraunces', weight: which === 'order' ? 900 : 800, italic: which !== 'order', maxSize: H * 0.09, minSize: 12, upper: which === 'order', align: 'center', maxLines: 3, lineHeight: 1.0 });
  drawFitted(c, big);
  // small print to the foot
  const smallTop = y + H * 0.24;
  setColumn(c, { x: m, y: smallTop, w: W - 2 * m, h: H * 0.9 - smallTop }, F.small, { size: Math.round(H * 0.017) });
  c.fillRect(m, H * 0.93, W * 0.3, H * 0.0015);
  const sig = fitText(c, F.sign, { x: m, y: H * 0.935, w: W * 0.5, h: H * 0.04 }, { id: `${id}/sign`, family: 'Fraunces', weight: 400, italic: true, maxSize: H * 0.022, minSize: 6, align: 'left', maxLines: 1 });
  drawFitted(c, sig);
}

export { mkCanvas };
