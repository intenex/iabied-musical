import { AL_FACES } from '../faces.ts';
import './people-gen.ts';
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
  // (mv7 w8) the gauge 5 cm further left (was x -0.2): his right hand on the stamp at rest grazed its case (collide 1.8 cm)
  land: { report: new THREE.Vector3(0.16, TOP + 0.004, -0.13), gauge: new THREE.Vector3(-0.25, 0, -0.22) },
  // (mv7 w4) 9:16 laid out as 16:9 is, the gauge to the official's right with the report between: when he moved in
  // to reach the report (OFFICIAL.dx 0.26 -> 0.02) he stood inside the gauge's case in 9:16 and his belly hid the
  // reading (120.7-124.1; collide rows 25, 32, 35). Was report x 0.03, gauge x -0.03
  // (mv7 w8) seated, his right shoulder and sleeve went through the gauge's case standing at x -0.17 behind the
  // report's line (z -0.34; collide 120.7-124.1, to 76 px): it stands 0.09 further left and 0.12 nearer the front, its
  // face where 16:9's is, and he sits `dx` 0.08 to his left of the report (16:9 0.02, OFFICIAL.dx)
  port: { report: new THREE.Vector3(0.13, TOP + 0.004, -0.09), gauge: new THREE.Vector3(-0.26, 0, -0.22), dx: 0.08 },
};
/** the official's x from the report in the current aspect (LAYOUT.port.dx in 9:16, OFFICIAL.dx in 16:9) */
let OFF_DX = 0.02;
/** (sweep 10, round 4, critic #9) where his LEFT palm rests in 9:16 (x from the report, m; 16:9 keeps REST.palm.x). At
 *  REST.palm.x (0.24) the tall frame's right edge cut the hand at the knuckles: four fingers came in from the edge with no
 *  arm, one of them dark, for the whole shot. Here it rests wholly outside the tall frame, in front of his left shoulder,
 *  and comes in over the report only for the sweep on "Brushed aside" (0.24 = before) */
const REST_PALM_X_PORT = 0.36;
let REST_PALM_X = 0.24;
let REPORT_AT = LAYOUT.land.report.clone();
let STAMP_ON = REPORT_AT.clone().add(new THREE.Vector3(0, 0.002, 0.0475));
/** the stamp: how high it hovers before the blow, its turn (matches the impression's), the knob's top above its face */
/** (mv7 w9) hover 0.05 (was 0.1) and the anticipation's rise `antic` 0.05 m (was 0.08): at the top of its raise the fist and
 *  stamp came up across his chin in 16:9 for ~0.2 s (122.3-122.5) */
const STAMP = { hover: 0.05, antic: 0.05, yaw: -0.2, knobTop: 0.129 };
/** the official: where he sits behind the desk (x from the report; z his hips), his turn and his lean over the desk.
 *  (mv7 w8) he SITS at his desk (`sit` 1, on CHAIR): standing and bent over it (z -0.45, lean 0.55), the camera
 *  above the desk saw only his belly and forearms, a dark form from above (sweep 7 B5); seated, his head and
 *  shoulders come down over the report into the frame, lit by the paper's bounce: a person at a desk */
const OFFICIAL = { dx: 0.02, z: -0.74, yaw: -0.15, lean: 0.3, scale: 1.0, sit: 1 };
/** his chair (chair-local, +z the way he faces; the rig's hips sit 0.5 m up on a 0.47 m seat): a plain office chair,
 *  oak legs and a padded seat and back. `fwd` how far the seat's centre lies in front of his hips (his thighs lie on
 *  it), `backH` the back's height above the seat, `rake` its tilt back (rad) */
const CHAIR = { seat: 0.47, w: 0.46, d: 0.44, fwd: 0.08, backH: 0.42, rake: 0.14 };
/** the brush aside: how far the palm pushes the report (m) in how long (s), its speed when let go (m/s), friction (m/s²) */
/** (mv7 w8) `friction` 3 (was 1): the report stops on the desk 0.37 m on, short of the lamp's base (at 1 it slid 1.1 m,
 *  through the base, now in the 16:9 frame); `twist` -0.3 (was -0.46: seated, his right forearm swung into the gauge);
 *  `pole` where his left elbow points while the palm is on the paper */
const SWEEP = { push: 0.12, contact: 0.16, friction: 3.0, follow: 0.24, touch: 0.62, lean: 0.18, twist: -0.3, arc: 0.2, pole: new THREE.Vector3(0.8, 0.25, -0.45) };
/** (mv7) the sweep's palm: flat on the report's top, this far in from its right edge (m), fingers forward and to his
 *  right. r3's backhand stood the palm on its edge 5 cm up and the arm couldn't reach it: the hand swept past a hand's
 *  length above and behind the paper and the report slid off by itself (sweep 7, lens A). Now he leans and turns into
 *  it (SWEEP.lean, .twist), the palm lands on the paper (SWEEP.touch: when, as a fraction of the descent), the paper is
 *  carried under it, accelerating, and leaves it at the hand's speed (2·push/contact) to slide on by friction */
const PALM = { inset: 0.05, above: 0.012, fing: new THREE.Vector3(-0.45, -0.05, 0.9) };
/** (mv7 w8) seated, his hands rest ON the desk between actions (hung at his sides they were under the desk top and
 *  came up through its back edge): the right fist on the stamp standing on the leather beside and behind the report
 *  (`stamp`, from REPORT_AT: behind the line the report slides along, in front of the gauge), lifted off it in an
 *  arc over the report for the blow and set back down on it in an arc `aloft` m high; the left palm flat on the leather at the report's right (`palm`, fingers along `fing`) until
 *  it comes up and over (`hop` m) onto the report for the sweep, and flat on the leather again where the
 *  follow-through ends (`settle` m its little lift). `pole`: where his left elbow points (his right mirrored in x): down
 *  and out, low by his sides (the IK's default stuck both elbows out and up, wings); the right one tucks in closer
 *  (`poleR`), clear of the gauge at his right */
const REST = { stamp: new THREE.Vector3(-0.19, 0, -0.17), aloft: 0.08, palm: new THREE.Vector3(0.24, 0, -0.04), fing: new THREE.Vector3(-0.3, -0.05, 0.95), hop: 0.08, settle: 0.04, pole: new THREE.Vector3(0.55, -0.75, -0.35), poleR: new THREE.Vector3(-0.25, -0.85, -0.45) };

/** (mv7) the lamp's light bounced off the white report up onto him: a soft spot from just above the paper aimed at
 *  his chest (no shadow), its cone above the desk top so it lights him and not the desk. He stood behind the lamp's
 *  pool, lit only by the rim from behind: a black mass over the desk (sweep 7 B5). `i` its strength, `up` how far
 *  above the paper it sits (m), `angle` the cone's half-angle (rad), `dist` its reach (m) */
const BOUNCE = { i: 0.12, up: 0.03, angle: 0.5, dist: 1.6, aim: 0.6 };
/** (sweep 9) a soft fill on his face from the camera's side and a little above (no shadow): the bounce alone lit him from
 *  below and left a dark bronze mask under a helmet of hair while the report shone (critic 16 #5). `at` is where it
 *  stands from his head (m, desk axes: toward the camera, up), `i` its power */
const FACE_FILL = AL_FACES ? { i: 1.1, at: new THREE.Vector3(0.3, 0.08, 1.1), angle: 0.32, dist: 3 } : { i: 0.55, at: new THREE.Vector3(0.1, 0.35, 1.1), angle: 0.32, dist: 3 };
/** (sweep 10, lift 3: critic round 3 #1, "a dark bronze head lit only on the top of its dome ... reads as a mask") THE
 *  DESK LAMP REACHES HIS FACE: a soft key from the lamp's side, level with his face (never from below: that is a ghost
 *  story's light), no shadow of its own. `at` is where it stands from his head (m, desk axes: x toward the lamp at the
 *  left, y up, z toward the camera), `i` its power; FACE_FILL above is then the fill from the lens at about a quarter.
 *  `rim` is the light from behind on his head and shoulders (it was 3 and lit only his crown). `?alface=0` = before */
const FACE_KEY = { i: 4.2, at: new THREE.Vector3(-0.55, 0.02, 0.7), angle: 0.4, dist: 3, rim: AL_FACES ? 2.2 : 3 };
/** (sweep 10, lift 3) THE OFFICE WALL behind him (the same critic row: "in a black void"): the wall was there and unlit.
 *  Now a soft pool from the lamp's side falls on it (`wash` its power, `washFrom` where that light stands: behind the
 *  desk's line, so it rakes the wall and not him; `washAt` where the pool's middle is on the wall,
 *  `washAngle` its spread: the corners still fall to black), and it is dressed: a panelled dado to `dado` m with a rail,
 *  a stile every `stile` m. Nothing hangs on it: a framed chart was tried and was cut by the frame's edge in both
 *  aspects. `tone` is the plaster's silver tone, `wood` the panelling's */
const WALL_RAKE = { wash: 9, washFrom: new THREE.Vector3(-0.6, 1.25, -0.62), washAt: new THREE.Vector3(0.3, 1.25, -1.6), washAngle: 0.62 };
/** (sweep 10, round 3: the director's note, "the lit wall ends in hard straight edges, like two rectangles of light") THE
 *  POOL IS A LAMP'S. The wash stood 1 m from the wall and raked it from the left, so the cone's near edge drew a hard
 *  vertical line down the plaster and the dado, and the light ran level to the frame's top: a panel. Now it stands
 *  beside him on the lamp's side, behind the desk's line, square to the wall (`washFrom`, `washAt`): the pool is
 *  round, its heart between the lamp and him at the dado rail's height, and it falls off on every side by distance
 *  alone, long before the cone's edge (`washAngle`): past his head to the right, and toward the frame's top. `wash` its power. `?alwall=0` (or `--q '&alwall=0'`) is the raking wash (WALL_RAKE) */
const WALL_POOL = typeof location === 'undefined' || !/[?&]alwall=0(&|$)/.test(location.search);
const WALL = { tone: 0.3, wood: 0.2, dado: 1.02, stile: 0.52, ...(WALL_POOL ? { wash: 3.8, washFrom: new THREE.Vector3(-0.45, 1.0, -0.7), washAt: new THREE.Vector3(-0.45, 1.0, -1.6), washAngle: 1.0 } : WALL_RAKE) };

/** (sweep 10, round 6: the critic's AAA 5, "the plainest lit room in the film: the right 40% of the frame is black, the
 *  gauge box glows brighter than the lamp beside it while the lamp's shade is dark") THE LAMP IS THE SOURCE, AND THE ROOM
 *  GOES ON TO THE RIGHT. `?aloffice=0` (or `--q '&aloffice=0'`) is the office before.
 *  - `shade`: the desk lamp's shade glows (lit from inside: brightest in a band at the bulb's height, falling off to
 *    its rims; 0 = the dark shade it was);
 *  - `lamp`: the lamp's falloff. Its `decay` was 1.8: the gauge's enamel case, 0.37 m from the bulb, took four times
 *    the report's light and bloomed white, the brightest thing in the room. At 0.8, with the power `i` set so the report
 *    keeps its level (7 before), the case takes half of that and the dial reads; the light also carries further along
 *    the desk to the right;
 *  - `window`: a window off frame to the right throws its panes on the wall behind him, at the right of the 16:9 frame
 *    (night light from outside, where the town is): a spot with the panes as its mask. `i` its power, `from` where it
 *    stands and `at` where it lands on the wall (desk axes, m), `angle` its cone (it must not reach him or the desk),
 *    `cols` x `rows` panes, `bar` the glazing bars' width (of a pane), `soft` the panes' blur (px of a 512 px mask) */
const AL_OFFICE = typeof location === 'undefined' || !/[?&]aloffice=0(&|$)/.test(location.search);
/**
 * (sweep 10, round 7) HIS GLANCE AT THE GAUGE. He looked at the report all shot, so the needle pinned OFF THE SCALE on
 * "radiation" and he never saw it. Now he looks across at the dial and then stamps the report anyway: his head starts
 * to turn `after` s after the needle pins, takes `turn` s to get there, and is back on the report `settle` s before the
 * stamp lands (the way back takes `back` s; what is left between is the hold). `amt` = how far the head follows while
 * he looks (0..1; 0.4 on the report). Keyed to the two words ("radiation", "emotional") through the shot's times.
 * `?alglance=0` on the studio URL (or `--q '&alglance=0'` on a render) is the shot before: eyes on the report throughout
 */
const GLANCE = { after: 0.18, turn: 0.34, back: 0.34, settle: 0.1, amt: 0.6 };
const AL_GLANCE = typeof location === 'undefined' || !/[?&]alglance=0(&|$)/.test(location.search);
const OFFICE = {
  shade: 0.46,
  lamp: { decay: 0.8, i: 9.1 },
  window: { i: 19, from: new THREE.Vector3(2.7, 2.5, 0.5), at: new THREE.Vector3(1.48, 1.1, -1.6), angle: 0.29, cols: 2, rows: 3, bar: 0.1, soft: 10 },
};

export const DESK_CAM = {
  // (mv7 w8) pulled back and lower with the official seated (was pos (0.06, 1.42, 0.62), look (0, 0.84, -0.14), fov 36):
  // his head and shoulders in the top right over the report, the gauge at the left, the report above the lyric card
  land: { pos: new THREE.Vector3(0.02, 1.34, 1.0), look: new THREE.Vector3(0.0, 0.93, -0.3), fov: 44, push: 0.08 },
  // (mv7 w4) 5 cm left with the 9:16 layout, so the gauge's face is whole at the left edge (was pos x 0.02, look x 0.0).
  // (mv7 w5) 0.18 m further back and a little higher, centred between the gauge and the report: at z 0.72 the frame
  // was 0.55 m wide for a 0.5 m layout and the report was cut ~2 cm at the right edge, the stamp's impression with it
  // (mv7 w8) lower and further back with him seated, his head and shoulders whole at the top (it was out of the top
  // of the frame: pos (-0.02, 1.6, 0.9), look (-0.02, 0.88, -0.14))
  port: { pos: new THREE.Vector3(0.0, 1.56, 1.0), look: new THREE.Vector3(0.0, 0.93, -0.2), fov: 50, push: 0.05 },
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
  private faceFill!: THREE.SpotLight;
  private faceKey!: THREE.SpotLight;
  private bounce: THREE.SpotLight;
  private top!: THREE.Mesh;
  private chair = new THREE.Group();

  constructor(private cin: Cinema) {
    const g = this.group;
    g.position.copy(DESK_AT);
    const env = 0.03;
    // the room: a dark panelled wall, the floor
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), silverMat(cin, AL_FACES ? WALL.tone : 0.09, { rough: 0.9, env: 0.005 }));
    wall.position.set(0, 2, -1.6);
    g.add(wall);
    if (AL_FACES) {
      // (sweep 10, lift 3) the office: a panelled dado with its rail, and the lamp's pool on the plaster (WALL)
      const panel = silverMat(cin, WALL.wood, { rough: 0.5, env: 0.03, clearcoat: 0.3 });
      const dado = new THREE.Mesh(new THREE.BoxGeometry(8, WALL.dado, 0.02), panel);
      dado.position.set(0, WALL.dado / 2, -1.59);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(8, 0.045, 0.035), panel);
      rail.position.set(0, WALL.dado, -1.575);
      g.add(dado, rail);
      for (let x = -3.9; x <= 3.9; x += WALL.stile) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.05, WALL.dado - 0.06, 0.012), panel);
        st.position.set(x, WALL.dado / 2, -1.575);
        g.add(st);
      }
      const wash = new THREE.SpotLight(0xffffff, WALL.wash, 5, WALL.washAngle, 1, 1.6);
      wash.position.copy(WALL.washFrom);
      wash.target.position.copy(WALL.washAt);
      wash.castShadow = false;
      g.add(wash, wash.target);
    }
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
    if (AL_OFFICE) {
      // (r6, OFFICE) the lamp is the source: its shade glows, its light falls off gently; a window's panes on the wall
      const sm = shade.material as THREE.MeshStandardMaterial;
      sm.emissive = silver(1);
      sm.emissiveIntensity = OFFICE.shade;
      // the glow's fall from the bulb's height to the rims (the cylinder's v runs up the shade)
      const gcv = document.createElement('canvas');
      gcv.width = 4;
      gcv.height = 64;
      const gg = gcv.getContext('2d')!;
      const gr = gg.createLinearGradient(0, 64, 0, 0);
      gr.addColorStop(0, '#5a5a5a');
      gr.addColorStop(0.45, '#ffffff');
      gr.addColorStop(1, '#6e6e6e');
      gg.fillStyle = gr;
      gg.fillRect(0, 0, 4, 64);
      sm.emissiveMap = new THREE.CanvasTexture(gcv);
      sm.emissiveMap.colorSpace = THREE.SRGBColorSpace;
      this.lamp.decay = OFFICE.lamp.decay;
      this.lamp.intensity = OFFICE.lamp.i;
      const Wn = OFFICE.window;
      const cv = document.createElement('canvas');
      cv.width = cv.height = 512;
      const c2 = cv.getContext('2d')!;
      c2.fillStyle = '#000';
      c2.fillRect(0, 0, 512, 512);
      c2.filter = `blur(${Wn.soft}px)`;
      c2.fillStyle = '#fff';
      // a tall sash window in the middle of the mask
      const wx = 150, wy = 70, ww = 212, wh = 372;
      const pw = ww / Wn.cols, ph = wh / Wn.rows, b = Wn.bar * pw;
      for (let i = 0; i < Wn.cols; i++) for (let j = 0; j < Wn.rows; j++) c2.fillRect(wx + i * pw + b / 2, wy + j * ph + b / 2, pw - b, ph - b);
      const mask = new THREE.CanvasTexture(cv);
      mask.colorSpace = THREE.SRGBColorSpace;
      const win = new THREE.SpotLight(0xffffff, Wn.i, 9, Wn.angle, 0.5, 1.2);
      win.position.copy(Wn.from);
      win.target.position.copy(Wn.at);
      win.map = mask;
      win.castShadow = true;
      win.shadow.mapSize.set(1024, 1024);
      win.shadow.bias = -0.0008;
      g.add(win, win.target);
    }
    const fill = new THREE.PointLight(0xffffff, 0.12, 6, 2);
    fill.position.set(0.8, 1.8, 1.4);
    g.add(fill);
    const rim = new THREE.SpotLight(0xffffff, FACE_KEY.rim, 5, 0.5, 0.6, 1.5);
    rim.position.set(0.9, 2.1, -1.2);
    rim.target.position.set(0, TOP + 0.1, 0);
    g.add(rim, rim.target);
    // the report's bounce onto the official (BOUNCE; placed and aimed each frame in update)
    this.bounce = new THREE.SpotLight(0xffffff, BOUNCE.i, BOUNCE.dist, BOUNCE.angle, 1, 2);
    this.bounce.castShadow = false;
    g.add(this.bounce, this.bounce.target);
    this.faceFill = new THREE.SpotLight(0xffffff, FACE_FILL.i, FACE_FILL.dist, FACE_FILL.angle, 1, 2);
    this.faceFill.castShadow = false;
    g.add(this.faceFill, this.faceFill.target);
    this.faceKey = new THREE.SpotLight(0xffffff, AL_FACES ? FACE_KEY.i : 0, FACE_KEY.dist, FACE_KEY.angle, 1, 2);
    this.faceKey.castShadow = false;
    this.faceKey.visible = AL_FACES;
    g.add(this.faceKey, this.faceKey.target);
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
    // his chair (CHAIR): oak legs and frame, a padded seat and back in dark leather
    {
      const C = CHAIR;
      const oak = silverMat(cin, 0.24, { rough: 0.5, env: 0.05, clearcoat: 0.3 });
      const pad = silverMat(cin, 0.16, { rough: 0.6, env: 0.04, clearcoat: 0.15 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(C.w, 0.05, C.d), pad);
      seat.position.set(0, C.seat - 0.025, C.fwd);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(C.w - 0.02, 0.05, C.d - 0.02), oak);
      rail.position.set(0, C.seat - 0.07, C.fwd);
      this.chair.add(seat, rail);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.013, C.seat - 0.05, 10), oak);
        leg.position.set(sx * (C.w / 2 - 0.03), (C.seat - 0.05) / 2, C.fwd + sz * (C.d / 2 - 0.03));
        this.chair.add(leg);
      }
      // the back: two raked stiles off the back legs and a padded panel between them
      const back = new THREE.Group();
      back.position.set(0, C.seat, C.fwd - C.d / 2 + 0.03);
      back.rotation.x = -C.rake;
      for (const sx of [-1, 1]) {
        const stile = new THREE.Mesh(new THREE.BoxGeometry(0.03, C.backH, 0.03), oak);
        stile.position.set(sx * (C.w / 2 - 0.03), C.backH / 2, 0);
        back.add(stile);
      }
      const panel = new THREE.Mesh(new THREE.BoxGeometry(C.w - 0.08, C.backH * 0.55, 0.04), pad);
      panel.position.set(0, C.backH * 0.66, 0.01);
      back.add(panel);
      this.chair.add(back);
      g.add(this.chair);
    }
    // the official (C's), seated behind the desk to the right, leaning over the report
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
    OFF_DX = portrait ? LAYOUT.port.dx : OFFICIAL.dx;
    REST_PALM_X = portrait ? REST_PALM_X_PORT : REST.palm.x;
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
    const up = minJerk(seg(t, tS - 1.25, tS - 0.25));
    const lift = minJerk(seg(t, tS + 0.18, tS + 0.7));
    const sy = STAMP.hover * (1 - clamp01(down)) + (down < 0 ? -down * STAMP.antic : 0);
    // (mv7 w8) off its spot on the desk, up and over the report (an arc), the blow, then back down on its spot
    const restS = new THREE.Vector3(REPORT_AT.x + REST.stamp.x, TOP + 0.001, REPORT_AT.z + REST.stamp.z);
    const stampAt = restS.clone().lerp(new THREE.Vector3(STAMP_ON.x, STAMP_ON.y + Math.max(0, sy), STAMP_ON.z), up);
    stampAt.y += 0.06 * Math.sin(Math.PI * up);
    stampAt.lerp(restS, lift);
    stampAt.y += REST.aloft * Math.sin(Math.PI * lift);
    this.stamp.visible = true;
    this.report.stamp(this.stampI, t >= tS ? 1 : 0);
    // ---- the sweep (mv7): the palm comes down flat on the report near its right edge, carries it to his right
    // (accelerating: x = push·u²), lets it go at speed and follows through, lifting away. edgePlan is the palm's target.
    const tB = T.sweepAt - 0.05;
    const tR = tB + SWEEP.contact;
    const vRel = (2 * SWEEP.push) / SWEEP.contact;
    const uC = clamp01((t - tB) / SWEEP.contact);
    const tau = Math.min(Math.max(0, t - tR), SWEEP.follow);
    const handX = t < tR ? SWEEP.push * uC * uC : SWEEP.push + vRel * tau - (0.5 * vRel * tau * tau) / SWEEP.follow;
    // (mv7 w8) from its rest on the leather, up and over onto the report's right edge; after the follow-through it
    // settles flat on the leather (r3 came down from SWEEP.arc above and lifted 0.14 away: the hands hung at his sides)
    const reach = minJerk(seg(t, tB - 0.5, tB));
    const rise = minJerk(seg(t, tR, tR + SWEEP.follow + 0.15));
    const palmY = TOP + 0.006 + PALM.above;
    const edgePlan = new THREE.Vector3(REPORT_AT.x + 0.105 - PALM.inset - handX, palmY + REST.settle * Math.sin(Math.PI * rise), REPORT_AT.z + 0.02 + 0.06 * clamp01(handX / SWEEP.push));
    const restL = new THREE.Vector3(REPORT_AT.x + REST_PALM_X, palmY, REPORT_AT.z + REST.palm.z);
    if (reach < 1) {
      edgePlan.copy(restL.lerp(edgePlan, reach));
      edgePlan.y += REST.hop * Math.sin(Math.PI * reach);
    }
    // ---- the official's right hand
    // (mv7 w8) both hands are on the desk the whole shot (REST): the IK holds them; sweepW is now the lean and turn into
    // the sweep only
    const stampW = 1;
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
      ik.poleR = REST.poleR.clone().normalize();
    }
    {
      // LEFT hand: flat on the leather at rest, then on the report, palm down, fingers forward and to his right (the
      // way it carries the paper); the fingers turn from REST.fing to PALM.fing as it comes over
      const fW = W(REST.fing.clone().normalize().lerp(PALM.fing.clone().normalize(), reach)).sub(W(new THREE.Vector3())).normalize();
      const pW = new THREE.Vector3(0, -1, 0);
      ik.L = this.official.wristFor('L', 'palm', W(edgePlan), fW, pW);
      ik.fingL = fW;
      ik.palmL = pW;
      ik.wL = 1;
      // the elbow lifts out to his side for the sweep (SWEEP.pole), so the forearm comes down onto the paper: flat
      // along the desk it lay through the report's edge (collide 123.1-123.5)
      ik.poleL = REST.pole.clone().normalize().lerp(SWEEP.pole.clone().normalize(), reach * (1 - rise)).normalize();
    }
    // his glance at the pinned gauge, back on the report before the stamp lands (GLANCE)
    const gOut = T.pinAt + GLANCE.after, gBack = T.stampAt - GLANCE.settle - GLANCE.back;
    const glance = AL_GLANCE && gBack > gOut ? minJerk(clamp01(seg(t, gOut, Math.min(gOut + GLANCE.turn, gBack)))) * (1 - minJerk(clamp01(seg(t, gBack, gBack + GLANCE.back)))) : 0;
    const offPos = new THREE.Vector3(REPORT_AT.x + OFF_DX, 0, OFFICIAL.z);
    this.chair.position.copy(offPos);
    this.chair.rotation.y = OFFICIAL.yaw;
    this.official.update(t, {
      pos: offPos, yaw: OFFICIAL.yaw, scale: OFFICIAL.scale, frameT, film: true, sit: OFFICIAL.sit,
      lean: OFFICIAL.lean + SWEEP.lean * sweepW, twist: SWEEP.twist * sweepW, arms: 'rest', ik: ik as never,
      // the stamp's knob in a closed hand (r3's open palm sat on it with the fingers spread: glued on), the sweep flat
      hands: { R: 'grip', L: 'flat' },
      look: W(REPORT_AT).lerp(W(this.gauge.group.position), glance), lookAmt: 0.4 + (GLANCE.amt - 0.4) * glance,
    });
    // ---- the bounce: from just above where the report lies (the ORDER under it is white too), up at his chest
    this.bounce.position.set(REPORT_AT.x, REPORT_AT.y + BOUNCE.up, REPORT_AT.z);
    this.bounce.target.position.copy(g.worldToLocal(this.official.anchor('chest').lerp(this.official.anchor('head'), BOUNCE.aim)));
    const headL = g.worldToLocal(this.official.anchor('head'));
    this.faceFill.position.copy(headL).add(FACE_FILL.at);
    this.faceFill.target.position.copy(headL);
    this.faceKey.position.copy(headL).add(FACE_KEY.at);
    this.faceKey.target.position.copy(headL);
    // ---- the report: under the palm while it's down on it (it moves only if the palm really touches it), then
    // sliding on by itself from the hand's release speed, tipping off the desk's left edge
    let pushed = 0;
    let drop = 0;
    const palm = g.worldToLocal(this.official.anchor('handL'));
    const onPaper = palm.y < TOP + 0.006 + PALM.above + 0.025;
    if (t < tR) {
      pushed = t >= tB && onPaper ? handX : 0;
    } else {
      const dt = t - tR;
      const tStop = vRel / SWEEP.friction;
      const d = dt < tStop ? vRel * dt - 0.5 * SWEEP.friction * dt * dt : 0.5 * vRel * tStop;
      pushed = SWEEP.push + d;
      // past the desk's left edge it tips and drops
      const over = pushed - (REPORT_AT.x + 0.8 - 0.05);
      if (over > 0) drop = over * over * 6;
    }
    if (typeof window !== 'undefined' && /[?&]qadesk=1/.test(location.search)) (window as unknown as { __desk: unknown }).__desk = { t, palm: palm.toArray(), plan: edgePlan.toArray(), onPaper, head: g.worldToLocal(this.official.anchor('head')).toArray(), top: g.worldToLocal(this.official.anchor('top')).toArray() };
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
