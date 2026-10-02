import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { tryModel, eachMaterial, fitHeight, type ModelInstance } from '../../../kit/models.ts';
import { clamp01, smooth, hash } from '../../../kit/anim.ts';
import { PAINT } from '../../../heroes/hc-theatre.ts';
import { canvas, texture, laidPaper, inkText, font, hatchRect } from '../../../heroes/hc-art.ts';
import { HC } from '../palette.ts';
import { V4, CHORUS } from '../copy.ts';

/**
 * THE FIFTY-BILLIONAIRE'S STUDY (v4 C/D and chorus B/C, builder C): the set on
 * builder B's toy stage (heroes/hc-theatre.ts, `theatre.stage` space: floor at
 * y = 0, x ∈ ±0.25, z ∈ ±0.11, +z downstage).
 *
 *  - the gentleman (`gentleman`, static, already wearing a top hat) at a little
 *    writing desk, BACKLIT by the painted window behind him and a warm light
 *    between him and the drop, so his face stays in shadow (no real likeness;
 *    brief, Don'ts). His upper body can LAUGH (shoulders shake, head back: a
 *    vertex-shader bob, `laugh` 0..1) and hold a newspaper up (`paper` 0..1);
 *  - a hat stand with a spare top hat (`top-hat`), the ants' palace (procedural,
 *    white card and gilt, a maquette), a column of real ants (`ant`, clip
 *    `Take 001`, each at its own clip offset), a wicker wastebasket that fills
 *    and overflows with letters (`basket` 0..1), the letter in his hand and its
 *    toss over his shoulder (`toss` 0..1).
 *  - paintStudy(c, w, h): the painted backdrop (panelled study, bookcases, a tall
 *    bright window behind his desk, a gilt frame).
 *
 * Words: copy.ts V4.billionaire / V4.palace / CHORUS.newspaper.
 */

/** the ant clip's walking stretch (s) and its playback rate; an idle stretch for ants at the gate */
const ANT_WALK = [16, 20];
const ANT_WALK_RATE = 1.4;
const ANT_IDLE = [4.5, 11];

/** how dark the gentleman's cloth and face read (a backlit figure, never a portrait) */
const MAN_TONE = 0.3;

/** stage-local places (theatre.stage space, metres) */
export const STUDY = {
  /** the gentleman stands behind his desk, a little right of centre */
  man: new THREE.Vector3(0.07, 0, -0.045),
  manH: 0.17,
  /** he faces upstage, his back to us, reading by his bright window (the model faces +x at rest); never a face */
  manYaw: 1.35,
  /** facing the audience (the newspaper shot: the paper hides his face) */
  faceFront: -1.45,
  /** the rain from the flies: letters per second, fall time (s), how many at most */
  rainRate: 14,
  rainFall: 0.55,
  desk: new THREE.Vector3(0.07, 0, 0.0),
  basket: new THREE.Vector3(0.155, 0, 0.02),
  hatStand: new THREE.Vector3(0.215, 0, -0.07),
  /** the ants' palace, stage left (audience's left) */
  palace: new THREE.Vector3(-0.17, 0, -0.02),
  /** the ants' route: from the right wing, across the front of the stage, to the palace gate */
  antPath: [new THREE.Vector3(0.32, 0, 0.06), new THREE.Vector3(0.12, 0, 0.062), new THREE.Vector3(-0.05, 0, 0.055), new THREE.Vector3(-0.15, 0, 0.03)],
  antLen: 0.021,
  ants: 9,
};

export interface StudyParams {
  t: number;
  /** 0..1 the gentleman's backlight (and the window glow) */
  back?: number;
  /** 0..1 laughing (shoulders shake, head back) */
  laugh?: number;
  /** 0..1 the letter flies from his hand over his shoulder (0 = in his hand; <0 hides it) */
  toss?: number;
  /** show the letter in his hand at all */
  letter?: number;
  /** stage-local point where the tossed letter lands */
  landAt?: THREE.Vector3;
  /** 0..1 the ants' march along their path (0 = still in the wings, 1 = at the gate) */
  march?: number;
  /** show the ants */
  ants?: number;
  /** 0..1 the palace rises from the stage floor (a pop-up maquette) */
  palace?: number;
  /** 0..1 the wastebasket fills (≥ 0.8 overflowing) */
  basket?: number;
  /** 0..1 the newspaper rises in front of him */
  paper?: number;
  /** stage-local offset for the newspaper's page turn wobble */
  rustle?: number;
  /** his facing (radians; default STUDY.manYaw, his back to us). STUDY.faceFront = facing the audience */
  yaw?: number;
  /** letters raining down from the flies: seconds since the rain began (<0 = none) */
  rain?: number;
  /** where the rain lands: 0 = scattered over the stage, 1 = all into his wastebasket */
  rainToBasket?: number;
}

// ---------------------------------------------------------------- the painted drop
export function paintStudy(c: CanvasRenderingContext2D, w: number, h: number) {
  PAINT.ground(c, w, h, 7);
  // panelled walls, deep oxblood with engraved hatching
  const wall = new Path2D();
  wall.rect(0, 0, w, h * 0.8);
  PAINT.wash(c, wall, '#4a1d16', 0.9);
  PAINT.hatch(c, wall, { angle: -0.9, gap: 9, width: 1.2, colour: '#1a0806', alpha: 0.45 });
  // wainscot
  const wain = new Path2D();
  wain.rect(0, h * 0.58, w, h * 0.22);
  PAINT.wash(c, wain, '#2c120c', 0.95);
  for (let i = 0; i < 9; i++) {
    const p = new Path2D();
    p.rect(40 + i * (w - 80) / 9 + 14, h * 0.6, (w - 80) / 9 - 28, h * 0.17);
    PAINT.ink(c, p, 3, '#c9a45c');
  }
  // floor
  const floor = new Path2D();
  floor.rect(0, h * 0.8, w, h * 0.2);
  PAINT.wash(c, floor, '#3a2414', 0.95);
  PAINT.hatch(c, floor, { angle: 0, gap: 16, width: 2, colour: '#140a04', alpha: 0.6 });
  // bookcases either side: gilt spines
  for (const side of [-1, 1]) {
    const bx = side < 0 ? w * 0.04 : w * 0.72;
    const bw = w * 0.24;
    const shelf = new Path2D();
    shelf.rect(bx, h * 0.12, bw, h * 0.46);
    PAINT.wash(c, shelf, '#1e0f08', 0.95);
    for (let r = 0; r < 4; r++) {
      const y0 = h * 0.14 + r * h * 0.11;
      let x = bx + 10;
      let k = 0;
      while (x < bx + bw - 24) {
        const sw = 12 + hash(r * 31 + k * 7 + side) * 18;
        const sh = h * (0.07 + hash(k * 3.3 + r) * 0.025);
        c.fillStyle = ['#5a1a14', '#1f3a2a', '#2a2238', '#6a4a1a'][Math.floor(hash(k * 1.7 + r * 5) * 4)];
        c.fillRect(x, y0 + h * 0.1 - sh, sw, sh);
        c.fillStyle = 'rgba(216,178,90,0.8)';
        c.fillRect(x + 2, y0 + h * 0.1 - sh + 10, sw - 4, 3);
        c.fillRect(x + 2, y0 + h * 0.1 - 14, sw - 4, 3);
        x += sw + 2;
        k++;
      }
      c.fillStyle = '#c9a45c';
      c.fillRect(bx, y0 + h * 0.1, bw, 5);
    }
    PAINT.ink(c, shelf, 4, '#0c0503');
  }
  // the tall arched window behind his desk: bright, warm (his backlight)
  const wx = w * 0.56;
  const ww = w * 0.2;
  const wy0 = h * 0.08;
  const wy1 = h * 0.6;
  const win = new Path2D();
  win.moveTo(wx - ww / 2, wy1);
  win.lineTo(wx - ww / 2, wy0 + ww / 2);
  win.arc(wx, wy0 + ww / 2, ww / 2, Math.PI, 0);
  win.lineTo(wx + ww / 2, wy1);
  win.closePath();
  const g = c.createRadialGradient(wx, wy0 + (wy1 - wy0) * 0.55, 10, wx, wy0 + (wy1 - wy0) * 0.5, ww * 0.9);
  g.addColorStop(0, '#fff6dc');
  g.addColorStop(0.6, '#ffd890');
  g.addColorStop(1, '#e8a050');
  c.fillStyle = g;
  c.fill(win);
  // glazing bars
  c.strokeStyle = '#2a140a';
  c.lineWidth = 6;
  c.stroke(win);
  c.beginPath();
  c.moveTo(wx, wy0);
  c.lineTo(wx, wy1);
  for (let k = 1; k < 4; k++) {
    c.moveTo(wx - ww / 2, wy0 + ww / 2 + (k * (wy1 - wy0 - ww / 2)) / 4);
    c.lineTo(wx + ww / 2, wy0 + ww / 2 + (k * (wy1 - wy0 - ww / 2)) / 4);
  }
  c.lineWidth = 4;
  c.stroke();
  // heavy curtains framing it
  for (const s of [-1, 1]) {
    const cur = new Path2D();
    const x0 = wx + s * (ww / 2 + 4);
    cur.moveTo(x0, wy0 - 20);
    cur.bezierCurveTo(x0 + s * 60, h * 0.25, x0 + s * 20, h * 0.45, x0 + s * 70, wy1 + 30);
    cur.lineTo(x0 + s * 120, wy1 + 30);
    cur.bezierCurveTo(x0 + s * 100, h * 0.4, x0 + s * 130, h * 0.2, x0 + s * 110, wy0 - 20);
    cur.closePath();
    PAINT.wash(c, cur, '#6e1414', 0.95);
    PAINT.hatch(c, cur, { angle: 1.45, gap: 7, width: 1.4, colour: '#2a0505', alpha: 0.55 });
  }
  // a gilt-framed painting (a ship), left wall
  const fx = w * 0.33;
  const fy = h * 0.2;
  const fr = new Path2D();
  fr.rect(fx - 90, fy - 60, 180, 130);
  PAINT.wash(c, fr, '#c9a45c', 1);
  const pic = new Path2D();
  pic.rect(fx - 72, fy - 44, 144, 98);
  PAINT.sky(c, w, h, 0);
  c.save();
  c.clip(pic);
  c.fillStyle = '#7c8a8a';
  c.fillRect(fx - 72, fy - 44, 144, 98);
  c.fillStyle = '#2b3a40';
  c.fillRect(fx - 72, fy + 20, 144, 40);
  c.restore();
  PAINT.ink(c, fr, 3, '#3a2408');
  // a chandelier glow at the top
  const cg = c.createRadialGradient(w * 0.5, 0, 0, w * 0.5, 0, h * 0.3);
  cg.addColorStop(0, 'rgba(255,220,150,0.35)');
  cg.addColorStop(1, 'rgba(255,220,150,0)');
  c.fillStyle = cg;
  c.fillRect(0, 0, w, h * 0.4);
  PAINT.vignette(c, w, h, 0.55);
}

// ---------------------------------------------------------------- the palace (procedural maquette)
function buildPalace(env: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const card = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.75, envMap: env, envMapIntensity: 0.15 });
  const gilt = new THREE.MeshStandardMaterial({ color: HC.gilt, metalness: 1, roughness: 0.3, envMap: env, envMapIntensity: 0.9 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x5f7fa0, roughness: 0.5, metalness: 0.2, envMap: env, envMapIntensity: 0.3 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const me = new THREE.Mesh(geo, m);
    me.position.set(x, y, z);
    me.castShadow = true;
    me.receiveShadow = true;
    g.add(me);
    return me;
  };
  const S = 1; // modelled in metres at stage scale: ~7 cm wide, ~7.5 cm tall
  // podium and steps
  add(new THREE.BoxGeometry(0.075 * S, 0.006, 0.05 * S), card, 0, 0.003, 0);
  for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(0.026, 0.0015, 0.004), card, 0, 0.0065 + k * 0.0015, 0.027 + 0.004 * (3 - k));
  // main block with a colonnade
  add(new THREE.BoxGeometry(0.056, 0.028, 0.034), card, 0, 0.006 + 0.014, -0.004);
  for (let k = 0; k < 8; k++) add(new THREE.CylinderGeometry(0.0013, 0.0013, 0.024, 8), card, -0.024 + k * (0.048 / 7), 0.006 + 0.012, 0.0145);
  add(new THREE.BoxGeometry(0.06, 0.003, 0.004), gilt, 0, 0.0315, 0.0145);
  // pediment
  const ped = new THREE.Shape();
  ped.moveTo(-0.02, 0);
  ped.lineTo(0.02, 0);
  ped.lineTo(0, 0.009);
  ped.closePath();
  const pg = new THREE.ExtrudeGeometry(ped, { depth: 0.003, bevelEnabled: false });
  add(pg, card, 0, 0.033, 0.0135);
  // drum and dome
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 24), card, 0, 0.039, -0.004);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    add(new THREE.CylinderGeometry(0.0008, 0.0008, 0.01, 6), gilt, Math.cos(a) * 0.0125, 0.039, -0.004 + Math.sin(a) * 0.0125);
  }
  const dome = add(new THREE.SphereGeometry(0.013, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), gilt, 0, 0.044, -0.004);
  dome.scale.y = 1.25;
  add(new THREE.ConeGeometry(0.0012, 0.012, 8), gilt, 0, 0.066, -0.004);
  // four corner towers with onion domes and spires
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * 0.031;
      const z = -0.004 + sz * 0.019;
      add(new THREE.CylinderGeometry(0.0055, 0.006, 0.04, 16), card, x, 0.006 + 0.02, z);
      add(new THREE.CylinderGeometry(0.0062, 0.0062, 0.002, 16), gilt, x, 0.046, z);
      const onion = add(new THREE.SphereGeometry(0.006, 20, 14), roof, x, 0.051, z);
      onion.scale.set(1, 1.35, 1);
      add(new THREE.ConeGeometry(0.0009, 0.012, 6), gilt, x, 0.062, z);
    }
  // windows: dark slits with gilt sills on the front
  const winM = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.6, emissive: new THREE.Color(1, 0.7, 0.35), emissiveIntensity: 0.6 });
  for (let k = 0; k < 5; k++) add(new THREE.BoxGeometry(0.004, 0.009, 0.001), winM, -0.016 + k * 0.008, 0.019, 0.0131);
  // a pennant on the dome
  const flag = add(new THREE.PlaneGeometry(0.008, 0.005), new THREE.MeshStandardMaterial({ color: HC.curtain, side: THREE.DoubleSide, roughness: 0.6 }), 0.004, 0.07, -0.004);
  flag.name = 'flag';
  return g;
}

// ---------------------------------------------------------------- the wicker basket
function buildBasket(env: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const [cv, c] = canvas(512, 256);
  c.fillStyle = '#8a6a3a';
  c.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 16)
    for (let x = 0; x < 512; x += 24) {
      const o = (y / 16) % 2 ? 12 : 0;
      c.fillStyle = `rgba(${hash(x + y) > 0.5 ? '200,160,90' : '90,60,25'},0.6)`;
      c.beginPath();
      c.ellipse(x + o, y + 8, 11, 6, 0, 0, Math.PI * 2);
      c.fill();
    }
  const map = texture(cv, true, true);
  map.repeat.set(3, 1);
  const prof = [new THREE.Vector2(0.012, 0), new THREE.Vector2(0.0125, 0.001), new THREE.Vector2(0.016, 0.03), new THREE.Vector2(0.0168, 0.032)];
  const basket = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.1 }));
  basket.castShadow = basket.receiveShadow = true;
  g.add(basket);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0166, 0.0012, 6, 32), new THREE.MeshStandardMaterial({ color: 0x6a4a22, roughness: 0.8 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.032;
  g.add(rim);
  return g;
}

// ---------------------------------------------------------------- tiny paper (letters at stage scale; the newspaper)
function letterTex(seed: number) {
  const [cv, c] = canvas(256, 180);
  laidPaper(c, 256, 180, { seed, laid: false });
  c.fillStyle = 'rgba(22,18,14,0.75)';
  for (let k = 0; k < 7; k++) c.fillRect(30, 40 + k * 18, 140 + hash(seed + k) * 60, 5);
  c.fillStyle = HC.stamp;
  c.fillRect(200, 14, 34, 40);
  return texture(cv, true);
}

function newspaperTex() {
  const W = 1024;
  const H = 720;
  const [cv, c] = canvas(W, H);
  laidPaper(c, W, H, { seed: 4, base: '#e6dcc4', laid: false });
  inkText(c, CHORUS.newspaper.masthead, W / 2, 96, { font: font('serif', 600, 82), color: HC.ink, align: 'center', track: 2 });
  c.fillStyle = HC.ink;
  c.fillRect(40, 122, W - 80, 4);
  c.fillRect(40, 132, W - 80, 1.5);
  inkText(c, CHORUS.newspaper.headline, W / 2, 210, { font: font('display', 900, 70), color: HC.ink, align: 'center', track: 3 });
  for (let col = 0; col < 4; col++) {
    const x = 50 + col * ((W - 100) / 4);
    for (let r = 0; r < 22; r++) {
      c.fillStyle = 'rgba(22,18,14,0.55)';
      c.fillRect(x, 260 + r * 19, (W - 100) / 4 - 24 - (r % 5 === 4 ? 60 : 0), 6);
    }
    if (col === 1) hatchRect(c, x, 270, (W - 100) / 4 - 24, 150, -0.6, 5, 0.5);
  }
  return texture(cv, true);
}

// ---------------------------------------------------------------- the study
export class Study {
  readonly group = new THREE.Group();
  man: THREE.Object3D | null = null;
  private manU = { uLaugh: { value: 0 }, uT: { value: 0 } };
  private ants: ModelInstance[] = [];
  private antRoots: THREE.Object3D[] = [];
  private antRootMotion: (THREE.Object3D | null)[] = [];
  private antCurve: THREE.CatmullRomCurve3;
  private palace: THREE.Group;
  private basket: THREE.Group;
  private basketLetters: THREE.InstancedMesh;
  private rainLetters: THREE.InstancedMesh;
  private letter: THREE.Mesh;
  private paper: THREE.Group;
  private backLight: THREE.PointLight;
  private rimLight: THREE.SpotLight;
  private hatStand = new THREE.Group();

  static async create(cin: Cinema): Promise<Study> {
    const s = new Study(cin);
    await s.load(cin);
    return s;
  }

  private constructor(readonly cin: Cinema) {
    const env = cin.envMap;
    // the desk: a little writing desk with a green leather top and turned legs
    const wood = new THREE.MeshStandardMaterial({ color: 0x3a1a0e, roughness: 0.45, envMap: env, envMapIntensity: 0.25 });
    const leather = new THREE.MeshStandardMaterial({ color: HC.leather, roughness: 0.7, envMap: env, envMapIntensity: 0.1 });
    const desk = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.004, 0.036), wood);
    top.position.y = 0.05;
    const lt = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.0008, 0.028), leather);
    lt.position.y = 0.0524;
    desk.add(top, lt);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0014, 0.048, 8), wood);
        leg.position.set(sx * 0.033, 0.024, sz * 0.014);
        desk.add(leg);
      }
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.002), wood);
    front.position.set(0, 0.042, 0.017);
    desk.add(front);
    desk.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
    desk.position.copy(STUDY.desk);
    this.group.add(desk);
    // hat stand
    const brass = new THREE.MeshStandardMaterial({ color: HC.brass, metalness: 1, roughness: 0.35, envMap: env, envMapIntensity: 0.6 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.15, 8), wood);
    pole.position.y = 0.075;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.003, 16), wood);
    foot.position.y = 0.0015;
    this.hatStand.add(pole, foot);
    for (let k = 0; k < 4; k++) {
      const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 0.014, 6), brass);
      hook.position.set(Math.cos(k * 1.57) * 0.005, 0.14, Math.sin(k * 1.57) * 0.005);
      hook.rotation.set(Math.sin(k * 1.57) * 0.9, 0, -Math.cos(k * 1.57) * 0.9);
      this.hatStand.add(hook);
    }
    this.hatStand.position.copy(STUDY.hatStand);
    this.group.add(this.hatStand);
    // palace
    this.palace = buildPalace(env);
    this.palace.position.copy(STUDY.palace);
    this.palace.rotation.y = 0.35;
    this.group.add(this.palace);
    // basket + its letters
    this.basket = buildBasket(env);
    this.basket.position.copy(STUDY.basket);
    this.group.add(this.basket);
    const lgeo = new THREE.PlaneGeometry(0.014, 0.01);
    const lmat = new THREE.MeshStandardMaterial({ map: letterTex(3), roughness: 0.85, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.05 });
    this.basketLetters = new THREE.InstancedMesh(lgeo, lmat, 60);
    this.basketLetters.castShadow = true;
    this.basketLetters.frustumCulled = false;
    this.group.add(this.basketLetters);
    this.rainLetters = new THREE.InstancedMesh(lgeo, lmat, 48);
    this.rainLetters.castShadow = true;
    this.rainLetters.frustumCulled = false;
    this.group.add(this.rainLetters);
    // the letter in his hand
    this.letter = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.011), new THREE.MeshStandardMaterial({ map: letterTex(9), roughness: 0.8, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.05 }));
    this.letter.castShadow = true;
    this.group.add(this.letter);
    // newspaper: two leaves in a shallow V
    this.paper = new THREE.Group();
    const nt = newspaperTex();
    const leafGeo = new THREE.PlaneGeometry(0.03, 0.042);
    for (const s of [-1, 1]) {
      const m = new THREE.MeshStandardMaterial({ map: nt, roughness: 0.85, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.05 });
      const leaf = new THREE.Mesh(leafGeo.clone(), m);
      // each leaf shows its half of the page
      const uv = leaf.geometry.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setX(i, s < 0 ? uv.getX(i) * 0.5 : 0.5 + uv.getX(i) * 0.5);
      leaf.position.x = s * 0.015;
      leaf.rotation.y = -s * 0.25;
      leaf.castShadow = true;
      this.paper.add(leaf);
    }
    this.group.add(this.paper);
    // the backlight: warm, between him and the painted window
    this.backLight = new THREE.PointLight(new THREE.Color(1, 0.82, 0.55), 0, 0.5, 2);
    this.backLight.position.set(STUDY.man.x + 0.01, 0.15, STUDY.man.z - 0.08);
    this.group.add(this.backLight);
    // the window's light rimming his head and shoulders (a narrow cone, so it doesn't pool on the boards)
    this.rimLight = new THREE.SpotLight(new THREE.Color(1, 0.86, 0.62), 0, 0.6, 0.22, 0.5, 2);
    this.rimLight.position.set(STUDY.man.x + 0.02, 0.24, STUDY.man.z - 0.2);
    this.rimLight.target.position.set(STUDY.man.x, 0.15, STUDY.man.z);
    this.rimLight.castShadow = true;
    this.rimLight.shadow.mapSize.set(1024, 1024);
    this.rimLight.shadow.bias = -0.0005;
    this.group.add(this.rimLight, this.rimLight.target);
    this.antCurve = new THREE.CatmullRomCurve3(STUDY.antPath, false, 'centripetal');
  }

  private async load(cin: Cinema) {
    const [gent, hat, ant] = await Promise.all([tryModel('gentleman'), tryModel('top-hat'), tryModel('ant')]);
    if (gent) {
      const inst = gent.instance();
      const root = inst.root;
      fitHeight(root, STUDY.manH);
      const holder = new THREE.Group();
      holder.add(root);
      holder.position.copy(STUDY.man);
      holder.rotation.y = STUDY.manYaw;
      eachMaterial(root, (m) => {
        const mm = (m as THREE.MeshStandardMaterial).clone();
        mm.envMap = cin.envMap;
        mm.envMapIntensity = 0.04;
        mm.roughness = Math.max(mm.roughness ?? 0.9, 0.85);
        // darken: he reads as a figure against the light, never a face
        mm.color = new THREE.Color(MAN_TONE, MAN_TONE * 0.96, MAN_TONE * 0.92);
        const u = this.manU;
        mm.onBeforeCompile = (sh) => {
          sh.uniforms.uLaugh = u.uLaugh;
          sh.uniforms.uT = u.uT;
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLaugh, uT;').replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            {
              // model units: feet at y = 0, crown at y = 1 (fitHeight scales the whole node)
              float up = smoothstep(0.52, 0.82, transformed.y);
              float head = smoothstep(0.8, 0.9, transformed.y);
              // a belly laugh: the shoulders heave (about 4 a second), the head goes back
              float shake = abs(sin(uT * 13.0)) * 0.8 + sin(uT * 29.0 + 1.3) * 0.2;
              transformed.y += uLaugh * up * 0.03 * shake;
              transformed.x -= uLaugh * (up * 0.08 * (transformed.y - 0.52) * 3.0 + head * 0.035);
              transformed.z += uLaugh * up * 0.008 * sin(uT * 13.0);
            }`,
          );
        };
        mm.needsUpdate = true;
        return mm;
      });
      root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
      });
      this.man = holder;
      this.group.add(holder);
    }
    if (hat) {
      const h = hat.instance().root;
      eachMaterial(h, (m) => {
        const mm = (m as THREE.MeshStandardMaterial).clone();
        mm.envMap = cin.envMap;
        mm.envMapIntensity = 0.1;
        return mm;
      });
      fitHeight(h, 0.02);
      const hh = new THREE.Group();
      hh.add(h);
      hh.position.set(0.005, 0.135, 0);
      hh.rotation.z = 0.25;
      this.hatStand.add(hh);
    }
    if (ant) {
      for (let i = 0; i < STUDY.ants; i++) {
        const inst = ant.instance();
        const r = inst.root;
        eachMaterial(r, (m) => {
          const mm = (m as THREE.MeshStandardMaterial).clone();
          mm.envMap = cin.envMap;
          mm.envMapIntensity = 0.25;
          mm.emissiveIntensity = 0;
          mm.color = new THREE.Color(0.35, 0.22, 0.16);
          mm.roughness = 0.4;
          return mm;
        });
        r.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) o.castShadow = true;
        });
        // scale by length (the model is ~1518 units nose to tail along z)
        const holder = new THREE.Group();
        const wrap = new THREE.Group();
        wrap.add(r);
        const b = new THREE.Box3().setFromObject(r, true);
        const len = b.max.z - b.min.z || 1;
        const s = STUDY.antLen / len;
        wrap.scale.setScalar(s);
        wrap.position.y = -b.min.y * s;
        holder.add(wrap);
        this.group.add(holder);
        this.ants.push(inst);
        this.antRoots.push(holder);
        let rmNode: THREE.Object3D | null = null;
        r.traverse((o) => {
          if (!rmNode && o.name === 'ant' && o.children.length && (o as THREE.Bone).isBone !== true) rmNode = o;
        });
        this.antRootMotion.push(rmNode);
      }
    }
  }

  update(p: StudyParams) {
    const t = p.t;
    const back = p.back ?? 1;
    this.backLight.intensity = 0.03 * back;
    this.rimLight.intensity = 0.9 * back;
    this.manU.uLaugh.value = clamp01(p.laugh ?? 0);
    if (this.man) this.man.rotation.y = p.yaw ?? STUDY.manYaw;
    this.manU.uT.value = t;
    // the letter: in his hand (at chest height, in front), then tossed back over his shoulder
    const lv = p.letter ?? 1;
    const toss = p.toss ?? 0;
    const hand = new THREE.Vector3(STUDY.man.x - 0.006, 0.1, STUDY.man.z - 0.02);
    if (lv <= 0.001) this.letter.visible = false;
    else {
      this.letter.visible = true;
      const u = clamp01(toss);
      const end = p.landAt ?? new THREE.Vector3(STUDY.man.x, 0, STUDY.man.z + 0.1);
      const pos = hand.clone().lerp(new THREE.Vector3(end.x, 0.0006, end.z), u);
      pos.y += Math.sin(u * Math.PI) * 0.07;
      this.letter.position.copy(pos);
      this.letter.rotation.set(-0.3 - u * 7.5, u * 3, 0.2 + u * 5.2);
      if (u >= 1) this.letter.rotation.set(-Math.PI / 2, 0, 0.5);
    }
    // ants: a column marching along the path, legs from the clip at their own offsets
    const showAnts = p.ants ?? 1;
    const march = p.march ?? 0;
    const L = this.antCurve.getLength();
    this.antRoots.forEach((r, i) => {
      const inst = this.ants[i];
      const s = march * (L + 0.02 * STUDY.ants) - i * 0.02;
      const u = s / L;
      r.visible = showAnts > 0.001 && u > -0.02;
      if (!r.visible) return;
      const uu = Math.min(Math.max(u, 0), 1);
      const pt = this.antCurve.getPointAt(uu);
      const tan = this.antCurve.getTangentAt(uu);
      r.position.set(pt.x + Math.sin(i * 2.1) * 0.003, 0, pt.z + Math.cos(i * 1.7) * 0.004);
      r.rotation.y = Math.atan2(tan.x, tan.z);
      // arrived ants mill at the gate (slower legs)
      const arrived = u >= 1;
      // the clip is a 76 s reel of actions; ANT_WALK is its walking stretch, looped (arrived ants idle)
      const cl = arrived ? ANT_IDLE[0] + ((t * 0.5 + i * 0.7) % (ANT_IDLE[1] - ANT_IDLE[0])) : ANT_WALK[0] + ((t * ANT_WALK_RATE + i * 0.37) % (ANT_WALK[1] - ANT_WALK[0]));
      inst.pose('Take 001', cl, { loop: false });
      // no root motion: the march is ours
      const rm = this.antRootMotion[i];
      if (rm) rm.position.set(0, 0, 0);
    });
    // palace: a pop-up maquette (rises from the floor, a little overshoot)
    const pal = p.palace ?? 1;
    this.palace.visible = pal > 0.001;
    const ps = pal >= 1 ? 1 : smooth(pal) * (1 + 0.08 * Math.sin(pal * Math.PI));
    this.palace.scale.set(1, Math.max(ps, 0.001), 1);
    const flag = this.palace.getObjectByName('flag');
    if (flag) flag.rotation.y = Math.sin(t * 3) * 0.4;
    // basket letters: fill from the bottom; overflow spills a few round the basket
    const fill = p.basket ?? 0;
    const n = this.basketLetters.count;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const on = fill > k * 1.1;
      if (!on) {
        m.makeScale(0, 0, 0);
        this.basketLetters.setMatrixAt(i, m);
        continue;
      }
      const inside = i < n * 0.6;
      let x: number;
      let y: number;
      let z: number;
      if (inside) {
        const a = hash(i * 3.1) * Math.PI * 2;
        const r = 0.011 * Math.sqrt(hash(i * 5.3));
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
        y = 0.004 + (i / (n * 0.6)) * 0.036;
      } else {
        const a = hash(i * 7.7) * Math.PI * 2;
        const r = 0.02 + hash(i * 1.9) * 0.025;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r * 0.8 + 0.006;
        y = 0.0006 + hash(i) * 0.002;
      }
      e.set(inside ? (hash(i * 2.2) - 0.5) * 2.4 : -Math.PI / 2 + (hash(i * 2.2) - 0.5) * 0.3, hash(i * 4.4) * 6.28, (hash(i * 6.6) - 0.5) * 1.2);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(STUDY.basket.x + x, y, STUDY.basket.z + z), q, new THREE.Vector3(1, 1, 1));
      this.basketLetters.setMatrixAt(i, m);
    }
    this.basketLetters.instanceMatrix.needsUpdate = true;
    // rain from the flies: letter i drops at rain = i / rainRate, flutters down in rainFall s, lands
    {
      const rt = p.rain ?? -1;
      const toB = clamp01(p.rainToBasket ?? 0);
      const n2 = this.rainLetters.count;
      for (let i = 0; i < n2; i++) {
        const t0 = i / STUDY.rainRate;
        const a = rt - t0;
        if (rt < 0 || a < 0) {
          m.makeScale(0, 0, 0);
          this.rainLetters.setMatrixAt(i, m);
          continue;
        }
        const u = Math.min(1, a / STUDY.rainFall);
        const into = hash(i * 9.7) < toB;
        const land = into
          ? new THREE.Vector3(STUDY.basket.x + (hash(i * 2.1) - 0.5) * 0.018, 0.012 + Math.min(i, 30) * 0.0009, STUDY.basket.z + (hash(i * 3.1) - 0.5) * 0.018)
          : new THREE.Vector3((hash(i * 4.3) - 0.5) * 0.42, 0.0007 + (i % 5) * 0.0002, (hash(i * 6.1) - 0.3) * 0.16);
        const from = new THREE.Vector3(land.x + (hash(i * 5.5) - 0.5) * 0.06, 0.42, land.z - 0.02);
        const pos = from.clone().lerp(land, u * u * (3 - 2 * u) * 0.25 + u * 0.75);
        pos.x += Math.sin(a * 9 + i) * 0.012 * (1 - u);
        e.set(u < 1 ? Math.sin(a * 7 + i) * 1.2 : -Math.PI / 2, hash(i * 7.1) * 6.28 + a * 3 * (1 - u), u < 1 ? Math.cos(a * 6 + i) * 0.9 : 0);
        q.setFromEuler(e);
        m.compose(pos, q, new THREE.Vector3(1, 1, 1));
        this.rainLetters.setMatrixAt(i, m);
      }
      this.rainLetters.instanceMatrix.needsUpdate = true;
    }
    // newspaper: rises from the desk to in front of his face
    const pp = smooth(p.paper ?? 0);
    this.paper.visible = pp > 0.001;
    this.paper.position.set(STUDY.man.x - 0.004, 0.06 + pp * 0.075, STUDY.man.z + 0.032);
    this.paper.rotation.set(-0.15 + (1 - pp) * 1.2, 0, Math.sin(t * 1.3) * 0.02 + (p.rustle ?? 0));
  }

  /** stage-local → the gentleman's head (eye height) */
  headLocal() {
    return new THREE.Vector3(STUDY.man.x, STUDY.manH * 0.9, STUDY.man.z);
  }
  /** the first ant's stage-local position */
  leadAnt() {
    const r = this.antRoots[0];
    return r ? r.position.clone() : STUDY.antPath[0].clone();
  }
}
