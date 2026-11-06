import * as THREE from 'three';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { loadCanvasFonts, CF } from '../../../heroes/ic-studio.ts';
import { qzSatin, qzLacquer, qzChrome, qzGlass } from '../../../heroes/qz-rig.ts';
import { INTRO, OUTRO } from '../copy.ts';
import { QZ } from '../palette.ts';
import { HOUSE_BACK } from './outro-house.ts';

/**
 * No. 09 outro A: THE ANNOUNCER'S BOOTH (sweep 8, the user's note: "And remember, folks" is a man's voice, the
 * announcer's from the top of the show, and the hostess was lip-syncing it). So the sign-off comes from a voice with no
 * one on screen: the booth at the top of the house, looking out through its window over the dark audience to the
 * far-off stage, where the hostess stands silent in one spot. A chrome ribbon mic on a desk stand, its station flag, a
 * VU meter whose needle follows the voice, the ANNOUNCER light; no one in the chair. The window is the one in the
 * house's back wall that outro E1 sees from the other side (HOUSE_BACK.booth), so the geography holds.
 *
 *   const B = await Booth.create(env); S.studio.stage.add(B.group);     // stage-local
 *   B.group.visible = shot === 'a'; B.update(t, level)                  // level 0..1: the voice, for the meter
 * Words: copy.ts OUTRO.booth (the light, the meter), INTRO.testCard.big (the flag). Edit map: ../EDIT.md (outro A).
 */

// ---------------------------------------------------------------- tweakables
const SILL = HOUSE_BACK.booth.sill;
/** stage-local metres; the desk stands against the wall under the window (the wall's face is HOUSE_BACK.z) */
export const BOOTH = {
  /** the desk top's height, its depth and extent; its leatherette and brass edge */
  desk: { y: SILL - 0.12, z0: HOUSE_BACK.z + 0.02, z1: HOUSE_BACK.z + 1.5, halfW: 3.2, x: 0.6 },
  /** the console along the desk's back edge: depth, height, how many knobs and their spacing */
  console: { d: 0.2, h: 0.11, knobs: 15, pitch: 0.2 },
  /** the mic: on the desk (x; xP in 9:16; z), its height to the capsule's centre, its turn (rad) */
  mic: { x: 0.03, xP: 0.17, z: HOUSE_BACK.z + 0.44, h: 0.4, yaw: 0.5 },
  /** the flag's size and how high up the stem */
  flag: { s: 0.058, y: 0.2 },
  /** the VU meter: on the desk (x; xP in 9:16; z), size (m), how far it leans back, its turn, the dial's glow */
  vu: { x: 0.54, xP: 0.42, z: HOUSE_BACK.z + 0.36, w: 0.22, h: 0.145, d: 0.1, lean: 0.34, yaw: -0.12, glow: 0.5 },
  /** the needle: its sweep (rad either side of straight up), rest at the low stop; the level's gain and the ballistics (s) */
  needle: { sweep: 0.86, gain: 1.15, tau: 0.13 },
  /** the ANNOUNCER light: where its box stands on its arm (x, y, z; xP, yP, sP its place and scale in 9:16), size, glow */
  sign: { x: 0.76, xP: 0.5, y: SILL + 0.2, yP: SILL + 0.33, s: 1, sP: 0.66, z: HOUSE_BACK.z + 0.26, w: 0.36, h: 0.105, d: 0.07, glow: 2.3 },
  /** the window's frame: the two mullions (x), their width; the sill's depth */
  mullion: { x: [-0.62, 1.16], w: 0.05 },
};

// ---------------------------------------------------------------- textures
function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}
function tex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** the capsule's grille, wrapped round the lathe: chrome bands over a fine dark mesh, top and bottom louvred */
function grilleTexture() {
  const { c, g } = canvas(512, 1024);
  g.fillStyle = '#121214';
  g.fillRect(0, 0, 512, 1024);
  // the mesh: a dense woven dot screen
  g.fillStyle = '#5a5d63';
  for (let y = 0; y < 1024; y += 6) for (let x = (y / 6) % 2 ? 3 : 0; x < 512; x += 6) g.fillRect(x, y, 3, 3);
  // the louvres: horizontal chrome slats across the whole capsule
  g.fillStyle = '#C8CACE';
  for (let y = 40; y < 1024; y += 74) g.fillRect(0, y, 512, 22);
  return tex(c);
}
/** the desk's black leatherette: fine pebbled grain (metres repeat in the desk's UVs) */
function deskTexture() {
  const { c, g } = canvas(256, 256);
  g.fillStyle = '#171310';
  g.fillRect(0, 0, 256, 256);
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    const v = 18 + Math.floor(r() * 10);
    g.fillStyle = `rgb(${v + 6},${v},${v - 4})`;
    g.fillRect(r() * 256, r() * 256, 1 + r() * 2.5, 1 + r() * 2.5);
  }
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(9, 3);
  return t;
}
/** the VU dial: cream, the arc with its ticks, the red zone past 0, the numerals and VU in the meter's own typeface */
function dialTexture() {
  const W = 640;
  const H = Math.round((W * BOOTH.vu.h) / BOOTH.vu.w);
  const { c, g } = canvas(W, H);
  const gr = g.createRadialGradient(W / 2, H * 0.95, 20, W / 2, H * 0.95, W * 0.7);
  gr.addColorStop(0, '#FFF3CF');
  gr.addColorStop(1, '#E6CE93');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  const cx = W / 2;
  const cy = H * 1.02;
  const R = H * 0.74;
  const S = BOOTH.needle.sweep;
  const at = (u: number) => -S + u * 2 * S; // u 0..1 along the arc
  const pol = (u: number, r: number) => [cx + Math.sin(at(u)) * r, cy - Math.cos(at(u)) * r] as const;
  g.lineCap = 'butt';
  const arc = (u0: number, u1: number, w: number, col: string) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.arc(cx, cy, R, at(u0) - Math.PI / 2, at(u1) - Math.PI / 2);
    g.stroke();
  };
  arc(0, 0.72, 4, '#1B1A18');
  arc(0.72, 1, 16, '#C8231E');
  // ticks and numerals at the real VU marks (0 at 72 % of the sweep); the numerals come from copy.ts
  const marks = OUTRO.booth.vuMarks;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `600 ${Math.round(H * 0.105)}px ${CF.mono ?? 'monospace'}`;
  marks.forEach((m, i) => {
    const u = (i / (marks.length - 1)) * 1;
    const [x0, y0] = pol(u, R - 2);
    const [x1, y1] = pol(u, R + 18);
    g.strokeStyle = u > 0.72 ? '#C8231E' : '#1B1A18';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
    const [tx, ty] = pol(u, R + 44);
    g.fillStyle = u > 0.72 ? '#C8231E' : '#1B1A18';
    g.fillText(m, tx, ty);
  });
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const [x0, y0] = pol(u, R);
    const [x1, y1] = pol(u, R + 8);
    g.strokeStyle = u > 0.72 ? '#C8231E' : '#1B1A18';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
  g.fillStyle = '#1B1A18';
  drawFitted(g, fitText(g, OUTRO.booth.vu, { x: W * 0.36, y: H * 0.56, w: W * 0.28, h: H * 0.26 }, { id: 'quiz/outro/vu', family: CF.display, weight: 900, maxSize: H * 0.24, upper: true, tracking: 0.08, maxLines: 1 }));
  return tex(c);
}
function signTexture(word: string) {
  const W = 720;
  const H = Math.round((W * BOOTH.sign.h) / BOOTH.sign.w);
  const { c, g } = canvas(W, H);
  g.fillStyle = '#3A0605';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#FFE3D6';
  drawFitted(g, fitText(g, word, { x: 0, y: 0, w: W, h: H }, { id: 'quiz/outro/announcer', family: CF.display, weight: 900, maxSize: H * 0.7, upper: true, tracking: 0.1, maxLines: 1, padding: Math.round(H * 0.14) }));
  return tex(c);
}
function flagTexture(word: string) {
  const { c, g } = canvas(256, 256);
  g.fillStyle = QZ.tangerine;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = QZ.black;
  g.strokeStyle = QZ.black;
  g.lineWidth = 8;
  g.strokeRect(14, 14, 228, 228);
  drawFitted(g, fitText(g, word, { x: 30, y: 30, w: 196, h: 196 }, { id: 'quiz/outro/flag', family: CF.display, weight: 900, maxSize: 170, maxLines: 1 }));
  return tex(c);
}

// ---------------------------------------------------------------- the build
export class Booth {
  readonly group = new THREE.Group();
  /** the capsule's centre (stage-local): what the shot focuses on */
  readonly micPoint = new THREE.Vector3();
  private needle = new THREE.Group();
  private micG = new THREE.Group();
  private vuG = new THREE.Group();
  private sign = new THREE.Group();
  private arm!: THREE.Mesh;
  private constructor() {}

  static async create(env: THREE.Texture): Promise<Booth> {
    await loadCanvasFonts();
    const B = new Booth();
    B.build(env);
    return B;
  }

  private build(env: THREE.Texture) {
    const g = this.group;
    g.name = 'booth';
    const O = BOOTH;
    const chrome = qzChrome(env, { roughness: 0.14, env: 1.2 });
    const satinChrome = qzChrome(env, { roughness: 0.34, env: 1 });
    const black = qzLacquer('#0E0D0C', env, { roughness: 0.46, env: 0.32 });
    const crackle = qzSatin('#191716', env, { roughness: 0.74, env: 0.2 });

    // ---- the desk and its console
    const D = O.desk;
    const deskM = qzSatin('#FFFFFF', env, { roughness: 0.72, env: 0.14 });
    deskM.map = deskTexture();
    const top = new THREE.Mesh(new THREE.BoxGeometry(D.halfW * 2, 0.05, D.z1 - D.z0), deskM);
    top.position.set(D.x, D.y - 0.025, (D.z0 + D.z1) / 2);
    g.add(top);
    const con = O.console;
    const conG = new THREE.BoxGeometry(D.halfW * 2, con.h, con.d);
    const conM = new THREE.Mesh(conG, crackle);
    conM.position.set(D.x, D.y + con.h / 2, D.z0 + con.d / 2);
    conM.rotation.x = 0;
    g.add(conM);
    // knobs along the console's sloped face: skirted bakelite with a chrome cap
    const skirtG = new THREE.CylinderGeometry(0.024, 0.03, 0.012, 24);
    const capG = new THREE.CylinderGeometry(0.017, 0.02, 0.022, 24);
    for (let i = 0; i < con.knobs; i++) {
      const k = new THREE.Group();
      const skirt = new THREE.Mesh(skirtG, black);
      const cap = new THREE.Mesh(capG, satinChrome);
      cap.position.y = 0.016;
      k.add(skirt, cap);
      k.rotation.x = Math.PI / 2;
      k.position.set(D.x + (i - (con.knobs - 1) / 2) * con.pitch, D.y + con.h * 0.5, D.z0 + con.d + 0.006);
      g.add(k);
    }

    // ---- the wall under and round the window: a sill, the mullions, and the glass (the same opening as E1's)
    const W = HOUSE_BACK.booth;
    const wallY = D.y;
    const under = new THREE.Mesh(new THREE.BoxGeometry(D.halfW * 2 + 2, W.sill - wallY, 0.08), crackle);
    under.position.set(W.x, (W.sill + wallY) / 2, HOUSE_BACK.z - 0.02);
    g.add(under);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(D.halfW * 2 + 2, 0.02, 0.14), black);
    sill.position.set(W.x, W.sill, HOUSE_BACK.z);
    g.add(sill);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(D.halfW * 2 + 2, 0.005, 0.006), chrome);
    lip.position.set(W.x, W.sill + 0.012, HOUSE_BACK.z + 0.072);
    g.add(lip);
    for (const x of O.mullion.x) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(O.mullion.w, W.h + 0.8, 0.06), black);
      m.position.set(x, W.sill + (W.h + 0.8) / 2, HOUSE_BACK.z);
      g.add(m);
    }
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(D.halfW * 2 + 2, W.h + 0.8), qzGlass(env, { strength: 0.7 }));
    glass.position.set(W.x, W.sill + (W.h + 0.8) / 2, HOUSE_BACK.z - 0.01);
    glass.renderOrder = 4;
    g.add(glass);

    // ---- the mic: a chrome ribbon capsule in its yoke, on a stem with the station's flag, on a heavy cast base
    const M = O.mic;
    const mic = new THREE.Group();
    mic.rotation.y = M.yaw;
    this.micG.position.set(M.x, D.y, M.z);
    this.micG.add(mic);
    g.add(this.micG);
    const baseP = [[0, 0.036], [0.03, 0.036], [0.05, 0.03], [0.086, 0.012], [0.09, 0], [0, 0]].map(([r, y]) => new THREE.Vector2(r, y));
    const base = new THREE.Mesh(new THREE.LatheGeometry(baseP.reverse(), 48), crackle);
    mic.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0885, 0.0028, 8, 64), chrome);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.006;
    mic.add(ring);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.009, M.h - 0.16, 16), chrome);
    stem.position.y = (M.h - 0.16) / 2 + 0.03;
    mic.add(stem);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.03, 20), satinChrome);
    collar.position.y = 0.045;
    mic.add(collar);
    // the flag: a lacquered cube round the stem, the show's number on its faces
    const F = O.flag;
    const flagM = new THREE.MeshPhysicalMaterial({ map: flagTexture(INTRO.testCard.big), roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.45 });
    const capM = qzLacquer(QZ.tangerine, env);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(F.s, F.s, F.s), [flagM, flagM, capM, capM, flagM, flagM]);
    flag.position.y = F.y;
    mic.add(flag);
    // the capsule: a rounded pill, slats over mesh, a chrome waist and end caps
    const pill: [number, number][] = [
      [0.0, 0.107],
      [0.018, 0.106],
      [0.034, 0.098],
      [0.044, 0.08],
      [0.048, 0.055],
      [0.049, 0.0],
      [0.048, -0.055],
      [0.044, -0.08],
      [0.034, -0.098],
      [0.018, -0.106],
      [0.0, -0.107],
    ];
    const pillG = new THREE.LatheGeometry(new THREE.SplineCurve(pill.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(48), 48);
    const grille = new THREE.MeshStandardMaterial({ map: grilleTexture(), metalness: 0.9, roughness: 0.36, envMap: env, envMapIntensity: 1.25 });
    const capsule = new THREE.Group();
    capsule.position.y = M.h;
    capsule.rotation.x = -0.14;
    capsule.add(new THREE.Mesh(pillG, grille));
    for (const [y, r, tube] of [[0, 0.0495, 0.0042], [0.082, 0.0425, 0.0018], [-0.082, 0.0425, 0.0018]] as const) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 56), chrome);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      capsule.add(band);
    }
    mic.add(capsule);
    // the yoke: a chrome fork from the stem round the capsule to its two knurled pivot screws
    const yoke = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.058, M.h, 0),
      new THREE.Vector3(-0.06, M.h - 0.07, 0),
      new THREE.Vector3(-0.036, M.h - 0.125, 0),
      new THREE.Vector3(0, M.h - 0.138, 0),
      new THREE.Vector3(0.036, M.h - 0.125, 0),
      new THREE.Vector3(0.06, M.h - 0.07, 0),
      new THREE.Vector3(0.058, M.h, 0),
    ]);
    mic.add(new THREE.Mesh(new THREE.TubeGeometry(yoke, 40, 0.0042, 8), chrome));
    for (const s of [-1, 1]) {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 16), satinChrome);
      screw.rotation.z = Math.PI / 2;
      screw.position.set(s * 0.061, M.h, 0);
      mic.add(screw);
    }
    // the cable: cloth-covered, off the base across the desk to the console
    const lead = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.03, 0.012, -0.08),
      new THREE.Vector3(0.14, 0.008, -0.14),
      new THREE.Vector3(0.09, 0.008, -0.2),
      new THREE.Vector3(0.17, 0.03, D.z0 + con.d + 0.002 - M.z),
    ]);
    this.micG.add(new THREE.Mesh(new THREE.TubeGeometry(lead, 40, 0.0042, 8), qzSatin('#0B0B0B', env, { roughness: 0.9, env: 0.08 })));
    this.micPoint.set(M.x, D.y + M.h, M.z);

    // ---- the VU meter: a bakelite case leaning back, the lit dial, the needle on its pivot
    const V = O.vu;
    const vu = this.vuG;
    vu.position.set(V.x, D.y + (V.h / 2) * Math.cos(V.lean) + 0.012, V.z);
    vu.rotation.set(-V.lean, V.yaw, 0, 'YXZ');
    g.add(vu);
    const caseG = new THREE.BoxGeometry(V.w + 0.03, V.h + 0.03, V.d);
    const caseM = new THREE.Mesh(caseG, black);
    caseM.position.z = -V.d / 2;
    vu.add(caseM);
    const dialT = dialTexture();
    const dial = new THREE.Mesh(new THREE.PlaneGeometry(V.w, V.h), new THREE.MeshStandardMaterial({ map: dialT, roughness: 0.6, emissive: 0xffffff, emissiveMap: dialT, emissiveIntensity: V.glow, envMap: env, envMapIntensity: 0.1 }));
    dial.position.z = 0.002;
    vu.add(dial);
    // the needle's pivot under the dial's bottom edge, as the arc's centre (dialTexture cy)
    const nLen = V.h * 0.84;
    this.needle.position.set(0, -V.h / 2 - V.h * 0.02, 0.006);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.0018, nLen, 0.0008), new THREE.MeshBasicMaterial({ color: 0x141312, toneMapped: true }));
    blade.position.y = nLen / 2;
    this.needle.add(blade);
    vu.add(this.needle);
    // the bezel: a chrome lip round the dial, a black cowl over the pivot
    const frame = new THREE.Shape();
    const hw = V.w / 2 + 0.012;
    const hh = V.h / 2 + 0.012;
    frame.moveTo(-hw, -hh);
    frame.lineTo(hw, -hh);
    frame.lineTo(hw, hh);
    frame.lineTo(-hw, hh);
    frame.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-V.w / 2, -V.h / 2);
    hole.lineTo(-V.w / 2, V.h / 2);
    hole.lineTo(V.w / 2, V.h / 2);
    hole.lineTo(V.w / 2, -V.h / 2);
    hole.closePath();
    frame.holes.push(hole);
    const bezel = new THREE.Mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.006, bevelEnabled: false }), satinChrome);
    bezel.position.z = 0.002;
    vu.add(bezel);

    // ---- the ANNOUNCER light: a red light box on a chrome arm off the console
    const S = O.sign;
    const signT = signTexture(OUTRO.booth.sign);
    const sign = this.sign;
    sign.position.set(S.x, S.y, S.z);
    sign.rotation.x = 0.1;
    const can = new THREE.Mesh(new THREE.BoxGeometry(S.w + 0.02, S.h + 0.02, S.d), crackle);
    can.position.z = -S.d / 2;
    sign.add(can);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.h), new THREE.MeshStandardMaterial({ color: 0x220303, map: signT, emissive: 0xffffff, emissiveMap: signT, emissiveIntensity: S.glow, roughness: 0.25, envMap: env, envMapIntensity: 0.2 }));
    face.position.z = 0.001;
    sign.add(face);
    g.add(sign);
    this.arm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 1, 12), chrome);
    g.add(this.arm);
    g.visible = false;
  }

  /** level 0..1: the voice's level with the meter's ballistics, already smoothed by the caller (voiceLevel); P: 9:16 */
  update(level: number, P: boolean) {
    const S = BOOTH.sign;
    const D = BOOTH.desk;
    const x = P ? S.xP : S.x;
    const y = P ? S.yP : S.y;
    const k = P ? S.sP : S.s;
    this.sign.position.set(x, y, S.z);
    this.sign.scale.setScalar(k);
    this.micG.position.x = P ? BOOTH.mic.xP : BOOTH.mic.x;
    this.micPoint.x = this.micG.position.x;
    this.vuG.position.x = P ? BOOTH.vu.xP : BOOTH.vu.x;
    // the chrome arm: from the desk up to the box's foot, behind its middle
    const foot = D.y + BOOTH.console.h;
    const top = y - (S.h * k) / 2;
    this.arm.position.set(x, (foot + top) / 2, S.z - (S.d * k) / 2);
    this.arm.scale.y = top - foot;
    const N = BOOTH.needle;
    const u = Math.min(1.04, Math.max(0, level * N.gain));
    this.needle.rotation.z = N.sweep - u * 2 * N.sweep;
  }
}

/**
 * the meter's level at t (a pure function): the take's vocal envelope, a VU's ballistics (the last BOOTH.needle.tau s
 * weighted back in time). `env` = clock.audio.env.
 */
export function voiceLevel(env: { fps: number; rms: number[]; vocal?: number[] } | undefined, t: number) {
  if (!env) return 0;
  const a = env.vocal ?? env.rms;
  const dt = 1 / env.fps;
  const tau = BOOTH.needle.tau;
  let sum = 0;
  let w = 0;
  for (let k = 0; k < 24; k++) {
    const s = t - k * dt;
    const f = s * env.fps;
    const i = Math.floor(f);
    const v = i < 0 || i >= a.length - 1 ? 0 : a[i] + (a[i + 1] - a[i]) * (f - i);
    const wk = Math.exp((-k * dt) / tau);
    sum += v * wk;
    w += wk;
  }
  return sum / w;
}
