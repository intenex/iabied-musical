import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FlapBoard, CellProg, flapAtlas, fc, Style, LETTERS, type CellSpec, type FlapAtlas } from './flapboard.ts';
import { loadCanvasFonts, CF } from './ic-studio.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { qzLacquer, qzGold, qzChrome, qzSatin, lin, Bulbs, BULB } from './qz-rig.ts';
import { QZ } from '../songs/quiz/palette.ts';

/**
 * THE TOTE BOARD (part of STUDIO NINE, heroes/qz-studio.ts; builder A). A
 * 1960s game-show scoreboard built from No. 01's real split-flap modules
 * (heroes/flapboard.ts): a headline row (TOTE.headCols cells: QUESTION 1,
 * BONUS ROUND …) over TOTE.rows body rows (TOTE.bodyCols cells each, a ✓/✕
 * lamp at the right end), two gold DING lamps and a brass bell on top, and the
 * WOULD IT? panel on its axle along the bottom (front WOULD IT?, back NOT
 * TONIGHT'S QUESTION). A turquoise-lacquer cabinet framed in gold with a
 * string of marquee bulbs.
 *
 * Use it through the studio: `studio.board` (see qz-studio.ts). Programs are
 * pure functions of time, compiled once in setup:
 *   B.land(row, T, text, o?)   row 0 = headline (centred), 1..TOTE.rows = body (left-aligned). The cells riffle
 *                              and SLAM onto the text exactly at T (a left-to-right cascade of `stagger` s per cell)
 *   B.set(row, t, text)        snap to text at t (no riffle)
 *   B.riffle(row, t0)          riffle without landing (until the next land)
 *   B.lamp(row, t, 'yes' | 'no' | 'off')   a body row's lamp from t (it bangs on with a flash)
 *   B.compile()                after all calls
 * Text: A–Z 0–9 . , : - · ? ! / ' & + % ( ) # (anything else shows blank; ’ becomes ').
 */

export const TOTE = {
  headCols: 14,
  bodyCols: 18,
  rows: 3,
  /** cell heights (m) */
  headS: 0.3,
  bodyS: 0.235,
  /** cabinet outer size (m) */
  w: 4.25,
  h: 2.75,
  d: 0.34,
};
/** the cabinet's top surface, board-local: its height and the middle of its depth (the body below is centred at
 *  y -0.06, z -d/2 - 0.06: its front face at z -0.06, its back at -0.40; edges rounded 8 cm). For things set on it */
export const TOTE_TOP = { y: -0.06 + TOTE.h / 2, z: -TOTE.d / 2 - 0.06 };
const A = 0.64;
const PITCH = 0.745;
/** board-local row centre heights */
export const ROW_Y = [0.78, 0.33, 0.0, -0.33];
const PANEL_Y = -0.86;
const PANEL = { w: 3.4, h: 0.5 };
const BODY_X0 = -0.17;
const V2 = (x: number, y: number) => new THREE.Vector2(x, y);
/** the DING lamps' brass cage (wire radius m, meridian ribs, the band's height as an angle up the dome) and how hot
 *  the bulb inside and the amber glass flash (at 3.2 the glass burnt out to flat cream in the close shots) */
const LAMP_CAGE = { wire: 0.0045, ribs: 6, band: 0.62, bulb: 3.5, flash: 1.1 };
/** the bell: its dome's centre above the cabinet top and radius (m) */
const BELL = { y: 0.38, r: 0.27 };
/**
 * the bell's striker, on the bell's left (the side the close shots look from: ch1 C4, final D): its pivot (x along the
 * board, y above the cabinet top), the hammer ball's rest centre (same frame; 3 cm off the lip) and radius,
 * and the swing (rad, + is anticlockwise seen from the front) that lays it on the lip on each "ding" (-0.137: within 0.5 mm)
 */
const STRIKER = { pivot: new THREE.Vector3(-0.4, 0.04, 0), ball: new THREE.Vector3(-0.335, 0.31, 0), r: 0.03, swing: -0.137 };
/** the bell's turned profile (bell-local, the dome's centre at 0): crown boss, the dome, a sound bow, the rolled lip, back up inside */
function bellProfile() {
  const { r } = BELL;
  const pts: THREE.Vector2[] = [V2(0, r + 0.006), V2(0.04, r + 0.004), V2(0.05, r - 0.004)];
  const A1 = Math.PI * 0.55;
  for (let i = 1; i <= 24; i++) {
    const a = 0.19 + (i / 24) * (A1 - 0.19);
    // the sound bow: a slight swell near the lip
    const bow = 0.004 * Math.exp(-Math.pow((a - Math.PI * 0.47) / 0.05, 2));
    pts.push(V2((r + bow) * Math.sin(a), (r + bow) * Math.cos(a)));
  }
  const lip = pts[pts.length - 1];
  pts.push(V2(lip.x + 0.006, lip.y - 0.008), V2(lip.x + 0.009, lip.y - 0.016), V2(lip.x + 0.006, lip.y - 0.024), V2(lip.x - 0.002, lip.y - 0.026), V2(lip.x - 0.008, lip.y - 0.018));
  const ri = r - 0.009;
  for (let i = 24; i >= 0; i--) {
    const a = 0.03 + (i / 24) * (A1 - 0.03);
    pts.push(V2(ri * Math.sin(a), ri * Math.cos(a)));
  }
  pts.push(V2(0, ri));
  return pts;
}

export type LampState = 'yes' | 'no' | 'off';
export interface ToteWords {
  would: string;
  notTonight: string;
  see: string;
}

const norm = (s: string) => s.toUpperCase().replace(/’/g, "'").replace(/✓|✕/g, ' ');

/**
 * Years of riffling, patched into No. 01's split-flap shader at runtime (flapboard.ts is not edited): ink
 * rubbed thin in patches and yellowed with age, fine scratches across the flap faces, a rubbed-pale edge where
 * the leaves strike, chipped corners, and the odd replacement flap a shade newer than its neighbours.
 * Export: call wearFlaps(board) on any FlapBoard before its first render (builder B may use it too).
 */
export function wearFlaps(board: FlapBoard, amount = 1) {
  const WEAR = /* glsl */ `
    float wseed = seed * 7.13 + slot * 0.37;
    float wn = vnoise(vec3(g * vec2(46.0, 52.0), wseed));
    float wn2 = vnoise(vec3(g * vec2(9.0, 11.0), wseed + 3.0));
    ink *= 1.0 - smoothstep(0.66, 0.95, wn * 0.7 + wn2 * 0.5) * 0.45 * ${amount.toFixed(3)};
    vec3 inkW = mix(inkA, inkA * vec3(1.0, 0.86, 0.64), (0.3 + 0.4 * h11(wseed)) * ${amount.toFixed(3)});
    float scr = smoothstep(0.9, 1.0, vnoise(vec3(g.x * 3.0 + wseed, g.y * 380.0, 1.0))) * smoothstep(0.35, 0.85, wn2);
    float rub = smoothstep(0.38, 0.5, abs(g.y));
    vec2 cq = abs(g) - vec2(uHalfW - 0.05, 0.45);
    float chip = smoothstep(-0.01, 0.015, min(cq.x, cq.y) + 0.035 * (vnoise(vec3(g * 70.0, wseed)) - 0.5));
    float fresh = step(0.93, h11(wseed + 5.0));
    vec3 flapW = flapA * (0.88 + 0.22 * h11(wseed + 1.0)) * (1.0 + 0.25 * fresh);
    bool pale = st > 0.5 && st < 1.5;
    vec3 scuffCol = pale ? flapW * 0.72 + vec3(0.01, 0.008, 0.004) : flapW + vec3(0.05, 0.045, 0.038);
    flapW = mix(flapW, scuffCol, clamp((scr * 0.85 + rub * 0.3 + chip) * ${amount.toFixed(3)}, 0.0, 1.0));
    vec3 alb = mix(flapW * (0.94 + 0.05 * grain), inkW, ink);
  `;
  const hook = 'vec3 alb = mix(flapA * (0.94 + 0.12 * h11(seed) + 0.05 * grain), inkA, ink);';
  for (const m of board.mats) {
    if (!m.fragmentShader.includes(hook)) continue;
    m.fragmentShader = m.fragmentShader.replace(hook, WEAR);
    m.needsUpdate = true;
  }
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

/** a ✓ or ✕ lens face (white glyph on black: used as the emissive map) */
function lampFace(kind: 'yes' | 'no') {
  return canvasTex(256, 256, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#fff';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = 34;
    c.beginPath();
    if (kind === 'yes') {
      c.moveTo(66, 134);
      c.lineTo(110, 180);
      c.lineTo(192, 80);
    } else {
      c.moveTo(78, 78);
      c.lineTo(178, 178);
      c.moveTo(178, 78);
      c.lineTo(78, 178);
    }
    c.stroke();
    // the lens's own engraved ring
    c.lineWidth = 6;
    c.globalAlpha = 0.5;
    c.beginPath();
    c.arc(128, 128, 112, 0, Math.PI * 2);
    c.stroke();
  });
}

/** the WOULD IT? panel faces (front / back), text laid out with kit/fit */
function panelFaces(words: ToteWords) {
  const W = 1360;
  const H = 200;
  const front = canvasTex(W, H, (c) => {
    c.fillStyle = QZ.tangerine;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = QZ.cream;
    c.lineWidth = 6;
    c.strokeRect(14, 14, W - 28, H - 28);
    c.fillStyle = QZ.cream;
    const r = fitText(c, words.would, { x: 30, y: 26, w: W - 60, h: H - 52 }, { id: 'quiz/studio/board/would', family: CF.display, weight: 900, maxSize: 150, minSize: 40, upper: true, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.08 });
    drawFitted(c, r);
  });
  const back = canvasTex(W, H, (c) => {
    c.fillStyle = QZ.turquoiseDeep;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = QZ.gold;
    c.lineWidth = 6;
    c.strokeRect(14, 14, W - 28, H - 28);
    c.fillStyle = QZ.cream;
    const r = fitText(c, words.notTonight, { x: 34, y: 22, w: W - 68, h: 120 }, { id: 'quiz/studio/board/not-tonight', family: CF.display, weight: 900, maxSize: 112, minSize: 36, upper: true, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.04 });
    drawFitted(c, r);
    c.fillStyle = QZ.goldHot;
    const s = fitText(c, words.see, { x: 34, y: 138, w: W - 68, h: 46 }, { id: 'quiz/studio/board/see', family: CF.serifIt, maxSize: 40, minSize: 18, italic: true, align: 'center', valign: 'middle', maxLines: 1 });
    drawFitted(c, s);
  });
  return { front, back };
}

interface LampKey {
  t: number;
  s: LampState;
}

export class ToteBoard {
  readonly group = new THREE.Group();
  flaps!: FlapBoard;
  private progs: (CellProg | null)[] = [];
  private rowCells: number[][] = [];
  private lampKeys: LampKey[][] = [];
  private lamps: { yes: THREE.MeshStandardMaterial; no: THREE.MeshStandardMaterial; ring: THREE.Mesh }[] = [];
  private ding: THREE.MeshPhysicalMaterial[] = [];
  private dingBulbs: THREE.MeshStandardMaterial[] = [];
  private hammer = new THREE.Group();
  private panel = new THREE.Group();
  private panelMats: THREE.MeshStandardMaterial[] = [];
  private bezelLight!: THREE.MeshStandardMaterial;

  static async create(env: THREE.Texture, words: ToteWords, bulbs: Bulbs, toWorld: (p: THREE.Vector3) => THREE.Vector3, toWorldN: (n: THREE.Vector3) => THREE.Vector3) {
    await loadCanvasFonts();
    const atlas = await flapAtlas();
    const b = new ToteBoard();
    b.build(atlas, env, words, bulbs, toWorld, toWorldN);
    return b;
  }

  private build(atlas: FlapAtlas, env: THREE.Texture, words: ToteWords, bulbs: Bulbs, toWorld: (p: THREE.Vector3) => THREE.Vector3, toWorldN: (n: THREE.Vector3) => THREE.Vector3) {
    const cells: CellSpec[] = [];
    // headline row (centred)
    const hw = TOTE.headCols * PITCH * TOTE.headS;
    const head: number[] = [];
    for (let i = 0; i < TOTE.headCols; i++) {
      head.push(cells.length);
      cells.push({ x: -hw / 2 + (i + 0.5) * PITCH * TOTE.headS, y: ROW_Y[0], s: TOTE.headS, seed: i * 0.37 });
    }
    this.rowCells.push(head);
    const bw = TOTE.bodyCols * PITCH * TOTE.bodyS;
    for (let r = 1; r <= TOTE.rows; r++) {
      const row: number[] = [];
      for (let i = 0; i < TOTE.bodyCols; i++) {
        row.push(cells.length);
        cells.push({ x: BODY_X0 - bw / 2 + (i + 0.5) * PITCH * TOTE.bodyS, y: ROW_Y[r], s: TOTE.bodyS, seed: r * 7.1 + i * 0.29 });
      }
      this.rowCells.push(row);
    }
    this.flaps = new FlapBoard(cells, atlas, { aspect: A });
    wearFlaps(this.flaps);
    this.flaps.group.position.z = 0.02;
    this.group.add(this.flaps.group);
    this.progs = cells.map((_, i) => new CellProg(0, i));
    this.lampKeys = Array.from({ length: TOTE.rows + 1 }, () => []);

    // ---- the cabinet: turquoise lacquer box, a gold frame moulding, a black inner field
    const lac = qzLacquer(QZ.turquoise, env, { roughness: 0.32 });
    const gold = qzGold(env);
    const black = qzLacquer('#0A0B0E', env, { roughness: 0.5, env: 0.5 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(TOTE.w, TOTE.h, TOTE.d, 4, 0.08), lac);
    body.position.set(0, -0.06, -TOTE.d / 2 - 0.06);
    this.group.add(body);
    const field = new THREE.Mesh(new RoundedBoxGeometry(TOTE.w - 0.34, TOTE.h - 0.34, 0.04, 3, 0.02), black);
    field.position.set(0, -0.06, -0.05);
    this.group.add(field);
    // gold half-round moulding round the field
    const fw = TOTE.w - 0.3;
    const fh = TOTE.h - 0.3;
    const rod = (len: number) => new THREE.CylinderGeometry(0.035, 0.035, len, 12);
    for (const [x, y, len, rot] of [
      [0, -0.06 + fh / 2, fw, Math.PI / 2],
      [0, -0.06 - fh / 2, fw, Math.PI / 2],
      [-fw / 2, -0.06, fh, 0],
      [fw / 2, -0.06, fh, 0],
    ] as [number, number, number, number][]) {
      const m = new THREE.Mesh(rod(len + 0.07), gold);
      m.rotation.z = rot;
      m.position.set(x, y, -0.02);
      this.group.add(m);
    }
    // row hoods: a thin gold rail above each row (the light strip)
    this.bezelLight = qzSatin('#FFE7B8', env, { emissive: '#FFD9A0', emissiveIntensity: 0 });
    for (let r = 0; r <= TOTE.rows; r++) {
      const s = r === 0 ? TOTE.headS : TOTE.bodyS;
      const w = r === 0 ? hw + 0.1 : bw + 0.62;
      const hood = new THREE.Mesh(new THREE.BoxGeometry(w, 0.018, 0.09), gold);
      hood.position.set(r === 0 ? 0 : BODY_X0 + 0.24, ROW_Y[r] + s * 0.62, 0.035);
      this.group.add(hood);
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, 0.012), this.bezelLight);
      strip.rotation.x = Math.PI / 2;
      strip.position.set(hood.position.x, hood.position.y - 0.0095, 0.035);
      this.group.add(strip);
    }
    // ---- the ✓/✕ lamps at the right of each body row
    const yesT = lampFace('yes');
    const noT = lampFace('no');
    const chrome = qzChrome(env, { roughness: 0.15 });
    for (let r = 1; r <= TOTE.rows; r++) {
      const x = BODY_X0 + bw / 2 + 0.24;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.022, 10, 32), chrome);
      ring.position.set(x, ROW_Y[r], 0.03);
      this.group.add(ring);
      const mk = (map: THREE.Texture, col: string) => {
        const m = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.25, emissive: lin(col), emissiveMap: map, emissiveIntensity: 0, envMap: env, envMapIntensity: 0.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), m);
        mesh.position.set(x, ROW_Y[r], 0.032);
        this.group.add(mesh);
        return m;
      };
      const lensBack = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), qzLacquer('#100C08', env, { roughness: 0.15 }));
      lensBack.position.set(x, ROW_Y[r], 0.03);
      this.group.add(lensBack);
      this.lamps.push({ yes: mk(yesT, QZ.goldHot), no: mk(noT, QZ.buzz), ring });
    }
    // ---- DING lamps and the bell on top
    const topY = -0.06 + TOTE.h / 2;
    const brassWire = qzGold(env, { roughness: 0.28 });
    for (const sx of [-1, 1]) {
      // a big DING lamp: a gold-banded base, a faceted amber dome in a brass wire cage, a bulb inside (a 1960s quiz-show bell lamp)
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.29, 0.12, 32), gold);
      base.position.set(sx * 1.55, topY + 0.06, -0.12);
      this.group.add(base);
      const m = new THREE.MeshPhysicalMaterial({ color: lin('#7A4A08'), roughness: 0.12, emissive: lin(QZ.goldHot), emissiveIntensity: 0, envMap: env, envMapIntensity: 1.2, flatShading: true, clearcoat: 1, transparent: true, opacity: 0.82 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), m);
      dome.position.set(sx * 1.55, topY + 0.12, -0.12);
      this.group.add(dome);
      // the cage: LAMP_CAGE.ribs brass wires over the dome to a turned finial, a band at its foot and one part-way up
      const cage = new THREE.Group();
      cage.position.copy(dome.position);
      const R = 0.252;
      const rib = new THREE.TorusGeometry(R, LAMP_CAGE.wire, 6, 28, Math.PI / 2);
      for (let k = 0; k < LAMP_CAGE.ribs; k++) {
        const w = new THREE.Mesh(rib, brassWire);
        w.rotation.y = (k / LAMP_CAGE.ribs) * Math.PI * 2 + 0.26;
        cage.add(w);
      }
      for (const a of [0, LAMP_CAGE.band]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(R * Math.cos(a), LAMP_CAGE.wire * (a ? 1 : 1.6), 6, 48), brassWire);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = R * Math.sin(a);
        cage.add(ring);
      }
      const fin = new THREE.Mesh(new THREE.LatheGeometry([V2(0, 0.06), V2(0.012, 0.058), V2(0.022, 0.04), V2(0.014, 0.022), V2(0.03, 0.01), V2(0.03, 0), V2(0, 0)], 20), gold);
      fin.position.y = R - 0.004;
      cage.add(fin);
      this.group.add(cage);
      // the bulb inside: a pearl globe that glows with the flash (its emissive is the DING envelope)
      const bulbM = new THREE.MeshStandardMaterial({ color: lin('#3A2A12'), roughness: 0.4, emissive: lin(QZ.goldHot), emissiveIntensity: 0 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 14), bulbM);
      bulb.position.set(sx * 1.55, topY + 0.2, -0.12);
      this.group.add(bulb);
      this.dingBulbs.push(bulbM);
      this.ding.push(m);
    }
    // the bell: a spun-brass gong (its profile turned: a crown boss, a sound bow and a rolled lip) on a post, a hex nut on top
    const bell = new THREE.Mesh(new THREE.LatheGeometry(bellProfile(), 64), qzGold(env, { roughness: 0.15, side: THREE.DoubleSide }));
    bell.position.set(0, topY + BELL.y, -0.12);
    this.group.add(bell);
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.026, 6), gold);
    nut.position.set(0, topY + BELL.y + BELL.r + 0.012, -0.12);
    this.group.add(nut);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 10), gold);
    knob.position.set(0, topY + BELL.y + BELL.r + 0.03, -0.12);
    this.group.add(knob);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, BELL.y + BELL.r, 16), gold);
    post.position.set(0, topY + (BELL.y + BELL.r) / 2, -0.12);
    this.group.add(post);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.03, 32), gold);
    foot.position.set(0, topY + 0.015, -0.12);
    this.group.add(foot);
    // the striker: a solenoid can beside the bell, its arm pivoting up to a chrome ball that rests STRIKER.gap off the lip
    // and snaps against it on each "ding" (rotation about the board's z: update())
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 24), qzLacquer('#0A0B0E', env, { roughness: 0.35 }));
    can.position.set(STRIKER.pivot.x, topY + 0.05, -0.12);
    this.group.add(can);
    const capR = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 6, 24), chrome);
    capR.rotation.x = Math.PI / 2;
    capR.position.set(STRIKER.pivot.x, topY + 0.1, -0.12);
    this.group.add(capR);
    const ball = STRIKER.ball;
    const arm = ball.clone().sub(STRIKER.pivot);
    const armM = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, arm.length(), 8), chrome);
    armM.position.copy(arm.clone().multiplyScalar(0.5));
    armM.rotation.z = Math.atan2(-arm.x, arm.y);
    const hb = new THREE.Mesh(new THREE.SphereGeometry(STRIKER.r, 20, 14), chrome);
    hb.position.copy(arm);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 12), chrome);
    hub.rotation.x = Math.PI / 2;
    this.hammer.add(armM, hb, hub);
    this.hammer.position.set(STRIKER.pivot.x, topY + STRIKER.pivot.y, -0.12);
    this.group.add(this.hammer);

    // ---- the WOULD IT? panel on its axle
    const faces = panelFaces(words);
    const slab = new THREE.Mesh(new RoundedBoxGeometry(PANEL.w + 0.08, PANEL.h + 0.08, 0.06, 3, 0.02), gold);
    this.panel.add(slab);
    const mkFace = (map: THREE.Texture, back: boolean) => {
      const m = new THREE.MeshStandardMaterial({ map, roughness: 0.42, envMap: env, envMapIntensity: 0.4, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.2 });
      const f = new THREE.Mesh(new THREE.PlaneGeometry(PANEL.w, PANEL.h), m);
      f.position.z = back ? -0.031 : 0.031;
      if (back) f.rotation.x = Math.PI;
      this.panel.add(f);
      this.panelMats.push(m);
    };
    mkFace(faces.front, false);
    mkFace(faces.back, true);
    this.panel.position.set(0, PANEL_Y, 0.09);
    this.group.add(this.panel);
    for (const sx of [-1, 1]) {
      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.16), gold);
      brk.position.set(sx * (PANEL.w / 2 + 0.09), PANEL_Y, 0.05);
      this.group.add(brk);
      const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 10), chrome);
      ax.rotation.z = Math.PI / 2;
      ax.position.set(sx * (PANEL.w / 2 + 0.03), PANEL_Y, 0.09);
      this.group.add(ax);
    }

    // ---- marquee bulbs round the cabinet front (in the studio's shared bulb system)
    const bwid = TOTE.w - 0.12;
    const bh = TOTE.h - 0.12;
    const cy = -0.06;
    const corners = [new THREE.Vector3(-bwid / 2, cy - bh / 2, 0.02), new THREE.Vector3(bwid / 2, cy - bh / 2, 0.02), new THREE.Vector3(bwid / 2, cy + bh / 2, 0.02), new THREE.Vector3(-bwid / 2, cy + bh / 2, 0.02)];
    const n = toWorldN(new THREE.Vector3(0, 0, 1));
    bulbs.line(corners.map(toWorld), n, BULB.board, 0.16, 0.026, true);
    // the DING lamps' own big bulbs, inside their amber domes
    for (const sx of [-1, 1]) bulbs.add(toWorld(new THREE.Vector3(sx * 1.55, -0.06 + TOTE.h / 2 + 0.2, -0.12)), n, BULB.ding, sx > 0 ? 1 : 0, 0.075);
  }

  // ---------------------------------------------------------------- programs
  private codes(row: number, text: string) {
    const cols = row === 0 ? TOTE.headCols : TOTE.bodyCols;
    let s = norm(text);
    if (s.length > cols) s = s.slice(0, cols);
    const pad = row === 0 ? Math.floor((cols - s.length) / 2) : 0;
    const style = row === 0 ? Style.Easy : Style.Night;
    const out: number[] = [];
    for (let i = 0; i < cols; i++) {
      const ch = s[i - pad] ?? ' ';
      out.push(fc(ch, style));
    }
    return out;
  }
  land(row: number, T: number, text: string, o: { from?: number; stagger?: number; rate?: number } = {}) {
    const codes = this.codes(row, text);
    const st = o.stagger ?? 0.028;
    this.rowCells[row].forEach((ci, i) => {
      const Ti = T + i * st;
      this.progs[ci]!.land(Ti, codes[i], { from: (o.from ?? T - 0.45) + i * st * 0.5, rate: o.rate ?? 22, charset: LETTERS, styleR: row === 0 ? Style.Easy : Style.Night });
    });
    return this;
  }
  set(row: number, t: number, text: string) {
    const codes = this.codes(row, text);
    this.rowCells[row].forEach((ci, i) => this.progs[ci]!.set(t, codes[i]));
    return this;
  }
  riffle(row: number, t0: number) {
    this.rowCells[row].forEach((ci) => this.progs[ci]!.riffle(t0, { rate: 16, charset: LETTERS, styleR: row === 0 ? Style.Easy : Style.Night }));
    return this;
  }
  lamp(row: number, t: number, s: LampState) {
    this.lampKeys[row]?.push({ t, s });
    return this;
  }
  compile() {
    for (const p of this.progs) p?.compile();
    for (const k of this.lampKeys) k.sort((a, b) => a.t - b.t);
    return this;
  }
  /** row's left/centre point (board-local) for callouts */
  rowLocal(row: number) {
    return new THREE.Vector3(row === 0 ? 0 : BODY_X0, ROW_Y[row] ?? 0, 0.05);
  }
  lampLocal(row: number) {
    return new THREE.Vector3(BODY_X0 + (TOTE.bodyCols * PITCH * TOTE.bodyS) / 2 + 0.24, ROW_Y[row] ?? 0, 0.05);
  }
  /** a DING lamp's dome (side -1 left, +1 right) and the bell (board-local) */
  dingLocal(side: -1 | 0 | 1) {
    const topY = -0.06 + TOTE.h / 2;
    return side === 0 ? new THREE.Vector3(0, topY + 0.38, -0.12) : new THREE.Vector3(side * 1.55, topY + 0.2, -0.12);
  }
  panelLocal() {
    return new THREE.Vector3(0, PANEL_Y, 0.12);
  }

  // ---------------------------------------------------------------- pose
  update(t: number, s: { lit?: number; ding?: number; would?: number; hood?: number } = {}) {
    const lit = s.lit ?? 1;
    this.flaps.update(t, this.progs);
    this.flaps.dim = 0.25 + 0.75 * lit;
    this.bezelLight.emissiveIntensity = 2.2 * lit * (s.hood ?? 1);
    // lamps
    for (let r = 1; r <= TOTE.rows; r++) {
      const keys = this.lampKeys[r];
      let st: LampState = 'off';
      let t0 = -1e9;
      for (const k of keys) if (k.t <= t) {
        st = k.s;
        t0 = k.t;
      }
      const bang = t - t0 < 2 ? Math.exp(-(t - t0) / 0.14) : 0;
      const on = st === 'off' ? 0 : (2.4 + 5 * bang) * (0.4 + 0.6 * lit);
      const L = this.lamps[r - 1];
      L.yes.emissiveIntensity = st === 'yes' ? on : 0;
      L.no.emissiveIntensity = st === 'no' ? on : 0;
    }
    const d = s.ding ?? 0;
    for (const m of this.ding) m.emissiveIntensity = 0.1 * lit + LAMP_CAGE.flash * d;
    for (const m of this.dingBulbs) m.emissiveIntensity = 0.25 * lit + LAMP_CAGE.bulb * d;
    // the striker snaps onto the lip on each "ding" (the envelope's attack) and springs straight back (d^4)
    this.hammer.rotation.z = STRIKER.swing * Math.pow(d, 4);
    // the WOULD IT? panel: would 0 = front (WOULD IT?), 1 = turned over (NOT TONIGHT'S QUESTION)
    this.panel.rotation.x = -(s.would ?? 0) * Math.PI;
    for (const m of this.panelMats) m.emissiveIntensity = 0.06 + 0.5 * lit;
  }
}
