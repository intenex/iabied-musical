import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { ChessGame, sq, type PiecePose } from './gh-chess.ts';

/**
 * THE CHESS MACHINE (No. 04 "Go Hard"): the Professor's machine from Ch. 3,
 * "a simple arrangement of copper and sand, animated by tiny flickers of
 * lightning." A walnut-and-brass automaton cabinet (think of the old chess
 * Turk, built in 1962): the chessboard on top (builder B's gh-chess set,
 * copper pieces for the machine), a brass column carrying a glass bell jar
 * (its "brain": three copper coil towers around a heap of sand, with tiny
 * blue lightning arcing between them), a brass arm that reaches out and moves
 * the pieces, a dial on the front, and a little door with a porthole.
 * Owner: builder A (gh-a). Stable API; it only grows.
 *
 * Units: metres. Origin: the floor under the cabinet's centre. The cabinet's
 * front (door, dial) faces +z. The board is rank 1 toward +z (the audience),
 * the machine plays the copper side.
 *
 * ---------------------------------------------------------------- API
 *   const m = new ChessMachine({ renderer, game?, dial?: DialText, boardYaw? })
 *     renderer: cin.renderer (for the stage reflection map on the metals)
 *     game: a ChessGame (gh-chess) to sit on the board; default = a mid-game
 *     boardYaw: turn the board about +y (radians); -PI/2 puts rank 1 (copper)
 *       on the machine's left and rank 8 on its right (an opponent standing at
 *       the machine's right side). boardLocal/boardToLocal account for it.
 *     dial: the words printed on the dial faces (pass copy.ts; defaults below)
 *   scene.add(m.group); await m.ready
 *   m.pose({ t, hand, grip, spark, think, door, inside, dial, crosses, chat, glow, cam })
 *     t       time (s)
 *     hand    where the gripper's fingertips are, MACHINE-LOCAL (use m.boardLocal('e4', lift))
 *     grip    0 open .. 1 closed on a piece
 *     spark   lightning activity 0..1 (0.3 idle flicker, 1 a storm)
 *     think   0..1: the coils hum (glow) and the arcs speed up
 *     door    0 shut .. 1 swung wide; inside: 'mind' (a glow behind the porthole) | 'empty'
 *     dial    'want' (a meter: WANTING, needle at zero) | 'companies' (two little buildings)
 *     needle  the meter's needle 0..1 (when dial = 'want')
 *     crosses [a, b] 0..1: the red X stamped over each building
 *     chat    0..1: a tiny chat window glows inside the glass, bubbles stacking
 *     cam     the camera position (the arcs face it); pass ctx.cin.camera.position
 *   m.boardLocal(square, lift = 0) -> machine-local point above a square's centre
 *   m.boardWorld(square, lift) -> world point
 *   m.game -> the ChessGame (pose it yourself: m.game.pose(t, mod))
 *   m.anchors(): world points for HUD callouts:
 *     { copper, sand, lightning, dome, dial, door, arm, board, buildingA, buildingB, chat, coils[3] }
 *   m.gripWorld() -> the fingertips (world)
 *   ARM: reach constants;  MACHINE: cabinet sizes
 */

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export const MACHINE = {
  w: 1.0,
  d: 0.62,
  h: 0.78,
  /** board: square size (m) and centre on the top (machine-local) */
  square: 0.05,
  boardZ: 0.07,
  /** the column and bell jar behind the board */
  colZ: -0.215,
  colH: 0.3,
  jarR: 0.2,
  jarWall: 0.24,
};
/** the little door on the cabinet's front (machine-local centre, size) */
export const DOOR = { x: -0.27, y: 0.36, w: 0.26, h: 0.34 };
export const ARM = { shoulder: V3(0.25, MACHINE.h + 0.2, MACHINE.colZ + 0.02), l1: 0.33, l2: 0.31, grip: 0.075 };

export interface DialText {
  want: { title: string; zero: string; max: string };
  companies: { title: string };
}
export const DIAL_TEXT: DialText = {
  want: { title: 'WANTING', zero: '0', max: '10' },
  companies: { title: 'COMPANIES' },
};

export interface MachinePose {
  t: number;
  hand: THREE.Vector3;
  grip: number;
  spark: number;
  think: number;
  door: number;
  inside: 'mind' | 'empty';
  dial: 'want' | 'companies';
  needle: number;
  crosses: [number, number];
  chat: number;
  glow: number;
  cam: THREE.Vector3;
}

// ---------------------------------------------------------------- materials
function stageEnv(renderer: THREE.WebGLRenderer) {
  // a tiny stage to reflect: a warm follow spot up front, the cream backdrop behind, red curtains, a dark house
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x050403);
  const box = new THREE.Mesh(new THREE.BoxGeometry(30, 16, 30), new THREE.MeshBasicMaterial({ color: 0x0a0807, side: THREE.BackSide }));
  s.add(box);
  const add = (geo: THREE.BufferGeometry, col: THREE.Color, pos: THREE.Vector3, look?: THREE.Vector3) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.copy(pos);
    if (look) m.lookAt(look);
    s.add(m);
  };
  add(new THREE.CircleGeometry(1.4, 32), new THREE.Color(9, 7.6, 5.6), V3(-2, 7, 11), V3(0, 0, 0));
  add(new THREE.CircleGeometry(1.0, 32), new THREE.Color(5, 5.4, 6), V3(5, 7, 4), V3(0, 0, 0));
  add(new THREE.PlaneGeometry(22, 8), new THREE.Color(0.2, 0.13, 0.05), V3(0, 3, -10), V3(0, 3, 0));
  add(new THREE.PlaneGeometry(6, 9), new THREE.Color(0.35, 0.03, 0.02), V3(-12, 3, 2), V3(0, 3, 2));
  add(new THREE.PlaneGeometry(6, 9), new THREE.Color(0.35, 0.03, 0.02), V3(12, 3, 2), V3(0, 3, 2));
  add(new THREE.PlaneGeometry(30, 0.6), new THREE.Color(1.6, 1.0, 0.5), V3(0, -1, 9), V3(0, 1, 0));
  add(new THREE.PlaneGeometry(4, 2), new THREE.Color(0.2, 0.5, 0.55), V3(0, 9, -6), V3(0, 0, 0));
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return env;
}

function woodMaterial(env: THREE.Texture | null) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x4a2614, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.45, envMap: env, envMapIntensity: 0.18 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWO = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWO;\n' + NOISE)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // walnut: long streaky grain along x with figure, never as hard lines
          vec3 q = vWO * vec3(3.0, 40.0, 40.0);
          float g = vnoise(q + vnoise(vWO*6.0)*2.5);
          float fig = vnoise(vWO*vec3(12.0, 2.0, 2.0));
          diffuseColor.rgb *= 0.72 + 0.5*g*g + 0.15*fig;
        }`,
      );
  };
  return m;
}

// ---------------------------------------------------------------- canvases
function dialFace(kind: 'want' | 'companies', tx: DialText) {
  const W = 512;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = W;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(W / 2, W / 2, 10, W / 2, W / 2, W / 2);
  g.addColorStop(0, '#F3EAD2');
  g.addColorStop(1, '#DCCDA8');
  c.fillStyle = g;
  c.fillRect(0, 0, W, W);
  c.translate(W / 2, W / 2);
  c.strokeStyle = '#15110D';
  c.fillStyle = '#15110D';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (kind === 'want') {
    // a meter arc from -130deg to +130deg
    for (let i = 0; i <= 50; i++) {
      const a = (-130 + (260 * i) / 50) * (Math.PI / 180) - Math.PI / 2;
      const big = i % 5 === 0;
      c.lineWidth = big ? 6 : 2.5;
      c.beginPath();
      c.moveTo(Math.cos(a) * 200, Math.sin(a) * 200);
      c.lineTo(Math.cos(a) * (big ? 168 : 184), Math.sin(a) * (big ? 168 : 184));
      c.stroke();
    }
    // the red zone at the top end
    c.strokeStyle = '#C8231B';
    c.lineWidth = 14;
    c.beginPath();
    c.arc(0, 0, 214, (80 - 90) * (Math.PI / 180), (130 - 90) * (Math.PI / 180));
    c.stroke();
    // the scale's ends inside the arc, above the title (sweep 8: at the arc's ends they sat on the title's first and
    // last letters)
    c.font = '700 40px "Martian Mono"';
    c.fillText(tx.want.zero, Math.cos((-112 - 90) * (Math.PI / 180)) * 134, Math.sin((-112 - 90) * (Math.PI / 180)) * 134);
    c.fillText(tx.want.max, Math.cos((112 - 90) * (Math.PI / 180)) * 134, Math.sin((112 - 90) * (Math.PI / 180)) * 134);
    c.font = '900 66px "Big Shoulders Display"';
    const tw0 = c.measureText(tx.want.title).width;
    if (tw0 > 200) c.font = `900 ${Math.floor((66 * 200) / tw0)}px "Big Shoulders Display"`;
    c.fillText(tx.want.title, 0, 124);
  } else {
    c.font = '900 56px "Big Shoulders Display"';
    c.fillText(tx.companies.title, 0, -168);
    // two little buildings (cut-paper silhouettes): a library-ish hall and a lab tower
    const bldg = (x: number, k: number) => {
      c.save();
      c.translate(x, 16);
      c.fillStyle = '#15110D';
      if (k === 0) {
        // a hall with a pediment and columns
        c.beginPath();
        c.moveTo(-78, -40);
        c.lineTo(0, -92);
        c.lineTo(78, -40);
        c.closePath();
        c.fill();
        c.fillRect(-82, -40, 164, 14);
        for (let i = 0; i < 5; i++) c.fillRect(-70 + i * 32, -22, 14, 92);
        c.fillRect(-88, 70, 176, 16);
      } else {
        // a tower with windows
        c.fillRect(-56, -110, 112, 196);
        c.fillStyle = '#F3EAD2';
        for (let r = 0; r < 6; r++) for (let q = 0; q < 3; q++) c.fillRect(-42 + q * 32, -96 + r * 30, 20, 16);
        c.fillStyle = '#15110D';
        c.fillRect(-4, -140, 8, 32);
      }
      c.restore();
    };
    bldg(-108, 0);
    bldg(108, 1);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function chatTexture() {
  // a tall strip of chat bubbles (scrolled by uv); drawn once
  const W = 256;
  const H = 1024;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  let y = 14;
  let i = 0;
  while (y < H - 40) {
    const left = h1(i * 3.7) > 0.45;
    const w = 90 + h1(i * 1.3) * 120;
    const h = 30 + Math.floor(h1(i * 5.1) * 2) * 22;
    const x = left ? 14 : W - 14 - w;
    c.fillStyle = left ? 'rgba(120,170,255,0.95)' : 'rgba(255,255,255,0.95)';
    const r = 12;
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.fill();
    // "text" lines inside
    c.fillStyle = 'rgba(0,0,0,0.55)';
    const lines = Math.round(h / 22);
    for (let k = 0; k < lines; k++) c.fillRect(x + 10, y + 10 + k * 20, (w - 20) * (0.5 + 0.5 * h1(i * 7 + k)), 6);
    y += h + 12;
    i++;
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- the machine
export class ChessMachine {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  readonly game: ChessGame;
  private gameRoot = new THREE.Group();
  private env: THREE.Texture | null = null;
  private brass!: THREE.MeshPhysicalMaterial;
  private copper!: THREE.MeshPhysicalMaterial;
  private coilGlow: THREE.MeshStandardMaterial[] = [];
  private arm!: { yaw: THREE.Group; up: THREE.Group; elbow: THREE.Group; wrist: THREE.Group; fingers: THREE.Group[] };
  private arcs!: { mesh: THREE.Mesh; geo: THREE.BufferGeometry; a: THREE.Vector3; b: THREE.Vector3; seed: number; rate: number; n: number; fork: boolean }[];
  private arcMat!: THREE.MeshBasicMaterial;
  private balls: THREE.Vector3[] = [];
  private sandPts: THREE.Vector3[] = [];
  private jarLight!: THREE.PointLight;
  private doorPivot = new THREE.Group();
  private porthole!: THREE.MeshBasicMaterial;
  private chamberGlow!: THREE.Mesh;
  private chamberLight!: THREE.PointLight;
  private dialMat!: THREE.MeshStandardMaterial;
  private dialTex!: { want: THREE.Texture; companies: THREE.Texture };
  private needle = new THREE.Group();
  private xs: THREE.Group[] = [];
  private chat!: THREE.Mesh;
  private chatMat!: THREE.MeshBasicMaterial;
  private chatTex!: THREE.Texture;
  private sparkles!: THREE.Points;

  private yaw = 0;
  constructor(o: { renderer?: THREE.WebGLRenderer; game?: ChessGame; dial?: DialText; boardYaw?: number } = {}) {
    this.group.name = 'chess-machine';
    this.yaw = o.boardYaw ?? 0;
    if (o.renderer) this.env = stageEnv(o.renderer);
    this.game =
      o.game ??
      new ChessGame({
        position: '1n2r1k1/pp3ppp/8/8/3Q4/5N2/PP3PPP/4R1K1',
        white: 'copper',
        black: 'cream',
        board: { squares: 'creamblack', plinth: false },
      });
    this.build(o.dial ?? DIAL_TEXT);
    // everything here (the board and pieces too) reflects the stage, not the film's default room
    this.group.traverse((x) => {
      const mm = (x as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      for (const m of Array.isArray(mm) ? mm : mm ? [mm] : []) {
        const sm = m as THREE.MeshStandardMaterial;
        if (!sm.isMeshStandardMaterial || sm.envMap) continue;
        if (this.env) sm.envMap = this.env;
        else sm.envMapIntensity = 0;
      }
    });
    this.ready = Promise.resolve();
  }

  private build(tx: DialText) {
    const M = MACHINE;
    const env = this.env;
    const brass = (this.brass = new THREE.MeshPhysicalMaterial({ color: 0xc89c4c, metalness: 1, roughness: 0.24, clearcoat: 0.3, clearcoatRoughness: 0.2, envMap: env, envMapIntensity: 1.1 }));
    const copper = (this.copper = new THREE.MeshPhysicalMaterial({ color: 0xc8703f, metalness: 1, roughness: 0.27, clearcoat: 0.5, clearcoatRoughness: 0.15, envMap: env, envMapIntensity: 1.1 }));
    const darkBrass = new THREE.MeshPhysicalMaterial({ color: 0x6e5428, metalness: 1, roughness: 0.4, envMap: env, envMapIntensity: 0.8 });
    const wood = woodMaterial(env);
    const ebony = new THREE.MeshPhysicalMaterial({ color: 0x0d0a09, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.5 });
    const shadow = (m: THREE.Object3D) => {
      m.traverse((x) => {
        if ((x as THREE.Mesh).isMesh) {
          x.castShadow = true;
          x.receiveShadow = true;
        }
      });
      return m;
    };
    // ---- cabinet: plinth, body, cornice, brass corner straps and ball feet
    // the body: the back part is a box, the front 0.22 m is a thick panel with a tunnel for the door's chamber
    const FRONT = 0.22;
    const body = new THREE.Mesh(new RoundedBoxGeometry(M.w, M.h - 0.16, M.d - FRONT + 0.02, 4, 0.02), wood);
    body.position.set(0, 0.08 + (M.h - 0.16) / 2, -FRONT / 2 + 0.01);
    {
      const sh = new THREE.Shape();
      const y0 = 0.08;
      const y1 = M.h - 0.08;
      sh.moveTo(-M.w / 2, y0);
      sh.lineTo(M.w / 2, y0);
      sh.lineTo(M.w / 2, y1);
      sh.lineTo(-M.w / 2, y1);
      sh.closePath();
      const hole = new THREE.Path();
      hole.moveTo(DOOR.x - DOOR.w / 2, DOOR.y - DOOR.h / 2);
      hole.lineTo(DOOR.x - DOOR.w / 2, DOOR.y + DOOR.h / 2);
      hole.lineTo(DOOR.x + DOOR.w / 2, DOOR.y + DOOR.h / 2);
      hole.lineTo(DOOR.x + DOOR.w / 2, DOOR.y - DOOR.h / 2);
      hole.closePath();
      sh.holes.push(hole);
      const front = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: FRONT, bevelEnabled: false }), wood);
      front.position.z = M.d / 2 - FRONT;
      this.group.add(shadow(front));
    }
    const plinth = new THREE.Mesh(new RoundedBoxGeometry(M.w + 0.05, 0.06, M.d + 0.05, 3, 0.015), ebony);
    plinth.position.y = 0.08 + 0.03 - 0.01;
    const cornice = new THREE.Mesh(new RoundedBoxGeometry(M.w + 0.06, 0.08, M.d + 0.06, 3, 0.02), ebony);
    cornice.position.y = M.h - 0.04;
    const top = new THREE.Mesh(new RoundedBoxGeometry(M.w + 0.02, 0.014, M.d + 0.02, 2, 0.005), wood);
    top.position.y = M.h + 0.007;
    this.group.add(shadow(body), shadow(plinth), shadow(cornice), shadow(top));
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.04, 20, 14), brass);
        foot.position.set(sx * (M.w / 2 - 0.05), 0.04, sz * (M.d / 2 - 0.05));
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.03, M.h - 0.2, 0.03), brass);
        strap.position.set(sx * (M.w / 2 + 0.002), 0.1 + (M.h - 0.2) / 2, sz * (M.d / 2 + 0.002));
        this.group.add(shadow(foot), shadow(strap));
      }
    // brass beading along the cornice
    const bead = new THREE.Mesh(new THREE.BoxGeometry(M.w + 0.07, 0.012, 0.012), brass);
    bead.position.set(0, M.h - 0.085, M.d / 2 + 0.03);
    this.group.add(shadow(bead));
    // a nameplate between door and dial (blank brass, engraved lines)
    const plate = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.05, 0.008, 2, 0.004), brass);
    plate.position.set(0.0, 0.62, M.d / 2 + 0.004);
    this.group.add(shadow(plate));
    // vents: three slots that leak blue (the mind is in there)
    for (let i = 0; i < 3; i++) {
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.008, 0.004), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.3, 1.0) }));
      v.position.set(0.0, 0.2 + i * 0.03, M.d / 2 + 0.002);
      v.userData.vent = true;
      this.group.add(v);
    }
    // ---- the door (front left) with a porthole; behind it a velvet chamber (the tunnel through the front panel)
    {
      const dw = DOOR.w;
      const dh = DOOR.h;
      const dx = DOOR.x;
      const dy = DOOR.y;
      // (its back wall sits just in front of the body's front face, so the lacquered wood never shows through)
      const chamber = new THREE.Mesh(new THREE.BoxGeometry(dw - 0.004, dh - 0.004, 0.19), new THREE.MeshStandardMaterial({ color: 0x1a0505, roughness: 1, side: THREE.BackSide, envMapIntensity: 0 }));
      chamber.position.set(dx, dy, M.d / 2 - 0.095 - 0.004);
      chamber.receiveShadow = true;
      this.group.add(chamber);
      this.chamberGlow = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.2, 4) }));
      this.chamberGlow.position.set(dx, dy - 0.06, M.d / 2 - 0.1);
      this.group.add(this.chamberGlow);
      this.chamberLight = new THREE.PointLight(new THREE.Color(0.35, 0.6, 1.0), 0, 0.6, 2);
      this.chamberLight.position.copy(this.chamberGlow.position).add(V3(0, 0.05, 0.04));
      this.group.add(this.chamberLight);
      // hinge on the door's left edge
      this.doorPivot.position.set(dx - dw / 2, dy, M.d / 2 + 0.006);
      this.group.add(this.doorPivot);
      const panel = new THREE.Mesh(new RoundedBoxGeometry(dw, dh, 0.018, 3, 0.006), wood);
      panel.position.set(dw / 2, 0, 0);
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.009, 12, 40), brass);
      frame.position.set(dw / 2, 0.05, 0.012);
      this.porthole = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.45, 1.6) });
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.048, 32), this.porthole);
      glass.position.set(dw / 2, 0.05, 0.0095);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 10), brass);
      knob.position.set(dw - 0.03, -0.06, 0.018);
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, dh * 0.9, 8), brass);
      hinge.position.set(0, 0, 0.004);
      this.doorPivot.add(shadow(panel), shadow(frame), glass, shadow(knob), shadow(hinge));
      // a brass escutcheon frame around the opening
      const fr = new THREE.Mesh(new THREE.TorusGeometry(1, 0.006, 6, 4), brass);
      fr.scale.set((dw + 0.02) / 1.41, (dh + 0.02) / 1.41, 1);
      fr.rotation.z = Math.PI / 4;
      fr.position.set(dx, dy, M.d / 2 + 0.003);
      this.group.add(fr);
    }
    // ---- the dial (front right)
    {
      const cx = 0.27;
      const cy = 0.4;
      this.dialTex = { want: dialFace('want', tx), companies: dialFace('companies', tx) };
      // (a little under full white and with a faint environment of its own: the bright face's bloom veiled the ink)
      this.dialMat = new THREE.MeshStandardMaterial({ map: this.dialTex.want, color: 0xc4c4c4, roughness: 0.75, envMap: env, envMapIntensity: 0.12 });
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.1, 48), this.dialMat);
      face.position.set(cx, cy, M.d / 2 + 0.004);
      face.receiveShadow = true;
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.012, 16, 64), brass);
      bezel.position.copy(face.position).add(V3(0, 0, 0.006));
      const glass = new THREE.Mesh(
        new THREE.CircleGeometry(0.1, 48),
        // black body: only its reflection shows (sweep 8: a white body under the stage key lay over the art as a milky film)
        new THREE.MeshPhysicalMaterial({ color: 0x000000, transparent: true, opacity: 0.08, roughness: 0.02, envMap: env, envMapIntensity: 2.5, depthWrite: false }),
      );
      glass.position.copy(face.position).add(V3(0, 0, 0.012));
      this.group.add(face, shadow(bezel), glass);
      // needle
      const nShape = new THREE.Shape();
      nShape.moveTo(-0.004, -0.012);
      nShape.lineTo(0.004, -0.012);
      nShape.lineTo(0.0012, 0.082);
      nShape.lineTo(-0.0012, 0.082);
      nShape.closePath();
      const needle = new THREE.Mesh(new THREE.ExtrudeGeometry(nShape, { depth: 0.002, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0x15110d, roughness: 0.5 }));
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 16), brass);
      hub.rotation.x = Math.PI / 2;
      this.needle.add(needle, hub);
      this.needle.position.copy(face.position).add(V3(0, 0, 0.006));
      needle.castShadow = true;
      this.group.add(this.needle);
      // the two red Xs (cut paper strips) over the buildings
      // red ink: unlit, so the stage lamps can't wash it pink
      const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.62, 0.035, 0.02) });
      for (const bx of [-0.042, 0.042]) {
        const g = new THREE.Group();
        for (const a of [0.785, -0.785]) {
          const s = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.011, 0.002), red);
          s.rotation.z = a;
          g.add(s);
        }
        g.position.copy(face.position).add(V3(bx, 0.0115, 0.004));
        g.visible = false;
        this.xs.push(g);
        this.group.add(g);
      }
    }
    // ---- the board: builder B's set, scaled so a square is 5 cm
    this.gameRoot.add(this.game.group);
    this.gameRoot.scale.setScalar(M.square);
    this.gameRoot.rotation.y = this.yaw;
    this.gameRoot.position.set(0, M.h + 0.014, M.boardZ);
    this.group.add(this.gameRoot);
    shadow(this.game.group);
    // ---- the column and the bell jar
    const col = new THREE.Group();
    col.position.set(0, M.h + 0.014, M.colZ);
    this.group.add(col);
    const prof: [number, number][] = [
      [0.0001, 0],
      [0.075, 0],
      [0.075, 0.02],
      [0.05, 0.03],
      [0.045, 0.05],
      [0.045, M.colH - 0.05],
      [0.06, M.colH - 0.035],
      [0.06, M.colH - 0.02],
      [0.19, M.colH - 0.012],
      [0.19, M.colH],
      [0.0001, M.colH],
    ];
    const column = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 64), brass);
    col.add(shadow(column));
    // engraved rings
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.003, 8, 48), darkBrass);
      r.rotation.x = Math.PI / 2;
      r.position.y = 0.08 + i * 0.06;
      col.add(r);
    }
    const jarBase = M.colH;
    // the brain's furniture is drawn for a 16 cm jar and scaled to the real one
    const K = M.jarR / 0.16;
    const brain = new THREE.Group();
    brain.position.y = jarBase;
    brain.scale.setScalar(K);
    col.add(brain);
    // copper dish and the heap of sand
    const dish = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0.0001, 0],
          [0.13, 0],
          [0.14, 0.022],
          [0.13, 0.024],
          [0.12, 0.006],
          [0.0001, 0.006],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        64,
      ),
      copper,
    );
    brain.add(shadow(dish));
    {
      const g = new THREE.CircleGeometry(0.122, 96, 0, Math.PI * 2);
      g.rotateX(-Math.PI / 2);
      const pos = g.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const r = Math.hypot(x, z) / 0.122;
        const hgt = 0.062 * Math.pow(Math.max(0, 1 - r * r), 1.25) + 0.004 * Math.sin(x * 90 + z * 40) * (1 - r) + 0.003 * h1(i) * (1 - r);
        pos.setY(i, hgt);
      }
      g.computeVertexNormals();
      const sandMat = new THREE.MeshStandardMaterial({ color: 0xa47d45, roughness: 0.95 });
      sandMat.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSO = position;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vSO;\n' + NOISE)
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            { float gr = vnoise(vSO*1800.0); float gr2 = vnoise(vSO*600.0);
              float sp = step(0.82, vnoise(vSO*3000.0 + 9.0));
              diffuseColor.rgb *= (0.62 + 0.5*gr + 0.18*gr2) * (1.0 - 0.35*sp); }`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            { // glints: a few grains catch the light (silicon is glassy)
              float s = vnoise(vSO*2600.0 + 3.0);
              totalEmissiveRadiance += vec3(1.0, 0.92, 0.75) * smoothstep(0.88, 0.96, s) * 0.25; }`,
          );
      };
      const sand = new THREE.Mesh(g, sandMat);
      sand.position.y = 0.006;
      sand.receiveShadow = true;
      brain.add(sand);
      for (let i = 0; i < 7; i++) {
        const a = h1(i * 3.3) * Math.PI * 2;
        const r = 0.02 + h1(i * 7.1) * 0.06;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const rr = r / 0.122;
        this.sandPts.push(V3(x * K, jarBase + (0.006 + 0.062 * Math.pow(Math.max(0, 1 - rr * rr), 1.25)) * K, z * K));
      }
    }
    // three copper coil towers with ball terminals
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const cx = Math.cos(a) * 0.098;
      const cz = Math.sin(a) * 0.098;
      const tower = new THREE.Group();
      tower.position.set(cx, 0.006, cz);
      brain.add(tower);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.19, 12), new THREE.MeshPhysicalMaterial({ color: 0x1a120c, roughness: 0.5 }));
      post.position.y = 0.095;
      tower.add(shadow(post));
      const turns = 11;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 220; k++) {
        const u = k / 220;
        const th = u * turns * Math.PI * 2;
        pts.push(V3(Math.cos(th) * 0.017, 0.02 + u * 0.14, Math.sin(th) * 0.017));
      }
      const coilGlowMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(0.24, 0.48, 1.0), emissiveIntensity: 0 });
      this.coilGlow.push(coilGlowMat);
      const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 440, 0.0032, 6, false), copper);
      tower.add(shadow(coil));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.004, 8, 32), coilGlowMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.17;
      tower.add(ring);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.019, 24, 16), copper);
      ball.position.y = 0.2;
      tower.add(shadow(ball));
      this.balls.push(V3(cx * K, jarBase + (0.006 + 0.2) * K, cz * K));
    }
    // the bell jar (glass): thin, reflective, a bright edge
    {
      const R = M.jarR;
      const pr: THREE.Vector2[] = [];
      pr.push(new THREE.Vector2(R + 0.004, 0));
      pr.push(new THREE.Vector2(R, 0.01));
      for (let k = 0; k <= 8; k++) pr.push(new THREE.Vector2(R - 0.004 * (k / 8), 0.01 + (M.jarWall * k) / 8));
      for (let k = 1; k <= 16; k++) {
        const a = (k / 16) * (Math.PI / 2);
        pr.push(new THREE.Vector2(Math.max(0.0001, (R - 0.004) * Math.cos(a)), 0.01 + M.jarWall + (R - 0.004) * 0.9 * Math.sin(a)));
      }
      // dark body colour: the glass shows reflections and a rim, not a milky diffuse film
      const jarMat = new THREE.MeshPhysicalMaterial({
        color: 0x161b20,
        roughness: 0.03,
        metalness: 0,
        transparent: true,
        opacity: 0.16,
        envMap: env,
        envMapIntensity: 1.3,
        specularIntensity: 1,
        clearcoat: 1,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const jar = new THREE.Mesh(new THREE.LatheGeometry(pr, 96), jarMat);
      jar.position.y = jarBase + 0.012;
      jar.renderOrder = 2;
      col.add(jar);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.02, 20, 14), brass);
      knob.position.y = jarBase + 0.012 + 0.01 + M.jarWall + (R - 0.004) * 0.9 + 0.012;
      col.add(shadow(knob));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.006, 0.007, 10, 96), brass);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = jarBase + 0.008;
      col.add(shadow(rim));
    }
    // the lightning: jagged ribbons rebuilt per sub-frame, facing the camera
    this.arcMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.arcs = [];
    const toCol = (p: THREE.Vector3) => p.clone().add(col.position);
    const pairs: [THREE.Vector3, THREE.Vector3, boolean][] = [];
    for (let i = 0; i < 3; i++) {
      pairs.push([toCol(this.balls[i]), toCol(this.sandPts[i % this.sandPts.length]), true]);
      pairs.push([toCol(this.balls[i]), toCol(this.balls[(i + 1) % 3]), false]);
    }
    pairs.push([toCol(this.balls[0]), toCol(this.sandPts[4]), true]);
    pairs.push([toCol(this.balls[2]), toCol(this.sandPts[5]), true]);
    pairs.forEach(([a, b, fork], i) => {
      const n = 18;
      const geo = new THREE.BufferGeometry();
      const verts = (n + 1) * 2 * (fork ? 2 : 1);
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
      const idx: number[] = [];
      const strips = fork ? 2 : 1;
      for (let s = 0; s < strips; s++)
        for (let k = 0; k < n; k++) {
          const o = s * (n + 1) * 2;
          idx.push(o + k * 2, o + k * 2 + 1, o + k * 2 + 2, o + k * 2 + 1, o + k * 2 + 3, o + k * 2 + 2);
        }
      geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, this.arcMat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 3;
      this.group.add(mesh);
      this.arcs.push({ mesh, geo, a, b, seed: i * 17.3 + 4, rate: 9 + h1(i * 2.2) * 9, n, fork });
    });
    // sparkle motes inside the jar (ionised dust)
    {
      const n = 60;
      const p = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = h1(i * 1.3) * Math.PI * 2;
        const r = h1(i * 2.7) * 0.13;
        p.set([Math.cos(a) * r, M.h + 0.014 + jarBase + 0.04 + h1(i * 4.1) * 0.26, M.colZ + Math.sin(a) * r], i * 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      this.sparkles = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(0.5, 0.8, 2.5), size: 0.003, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      this.group.add(this.sparkles);
    }
    this.jarLight = new THREE.PointLight(new THREE.Color(0.35, 0.6, 1.0), 0, 1.6, 2);
    this.jarLight.position.set(0, M.h + 0.014 + jarBase + 0.12, M.colZ);
    this.group.add(this.jarLight);
    // the chat window: a tiny glowing card inside the glass (outro)
    this.chatTex = chatTexture();
    this.chatTex.repeat.set(1, 0.32);
    this.chatMat = new THREE.MeshBasicMaterial({ map: this.chatTex, color: new THREE.Color(0, 0, 0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    // in front of the coils, facing the audience (it has to read past the lightning)
    this.chat = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.17), this.chatMat);
    this.chat.position.set(0, M.h + 0.014 + jarBase + 0.17, M.colZ + M.jarR * 0.62);
    this.chat.renderOrder = 4;
    this.group.add(this.chat);
    const chatFrame = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.18), new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    chatFrame.position.copy(this.chat.position).add(V3(0, 0, -0.001));
    chatFrame.userData.frame = true;
    this.chat.add(chatFrame);
    chatFrame.position.set(0, 0, -0.001);
    // ---- the arm: shoulder hub on the column, upper arm, forearm, wrist, three fingers
    {
      // a brass bracket carries the shoulder out past the glass
      const colTop = V3(0, ARM.shoulder.y, M.colZ);
      const len = ARM.shoulder.clone().sub(colTop).length();
      const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, len, 16), brass);
      bracket.position.copy(colTop).lerp(ARM.shoulder, 0.5);
      bracket.quaternion.setFromUnitVectors(V3(0, 1, 0), ARM.shoulder.clone().sub(colTop).normalize());
      this.group.add(shadow(bracket));
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 32), darkBrass);
      collar.position.copy(colTop);
      this.group.add(shadow(collar));
      const yaw = new THREE.Group();
      yaw.position.copy(ARM.shoulder);
      this.group.add(yaw);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 24), brass);
      hub.rotation.z = Math.PI / 2;
      yaw.add(shadow(hub));
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), copper);
      cap.position.x = 0.028;
      yaw.add(shadow(cap));
      const up = new THREE.Group();
      yaw.add(up);
      const seg = (len: number, r0: number, r1: number) => {
        const g = new THREE.Group();
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 16), brass);
        bar.rotation.x = Math.PI / 2;
        bar.position.z = len / 2;
        g.add(shadow(bar));
        // twin struts (an engineered look)
        for (const s of [-1, 1]) {
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, len * 0.8, 6), darkBrass);
          st.rotation.x = Math.PI / 2;
          st.position.set(s * (r0 + 0.006), 0, len / 2);
          g.add(shadow(st));
        }
        return g;
      };
      up.add(seg(ARM.l1, 0.016, 0.012));
      const elbow = new THREE.Group();
      elbow.position.z = ARM.l1;
      up.add(elbow);
      const ej = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 20), copper);
      ej.rotation.z = Math.PI / 2;
      elbow.add(shadow(ej));
      elbow.add(seg(ARM.l2, 0.012, 0.009));
      const wrist = new THREE.Group();
      wrist.position.z = ARM.l2;
      elbow.add(wrist);
      const wj = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), copper);
      wrist.add(shadow(wj));
      const palm = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.03, 16), brass);
      palm.rotation.x = Math.PI / 2;
      palm.position.z = 0.02;
      wrist.add(shadow(palm));
      const fingers: THREE.Group[] = [];
      for (let i = 0; i < 3; i++) {
        const fg = new THREE.Group();
        fg.position.z = 0.035;
        fg.rotation.z = (i / 3) * Math.PI * 2;
        const knuckle = new THREE.Group();
        knuckle.position.y = 0.012;
        fg.add(knuckle);
        const f = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, 0.04), brass);
        f.position.z = 0.02;
        knuckle.add(shadow(f));
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.01), copper);
        tip.position.set(0, -0.004, 0.038);
        knuckle.add(tip);
        wrist.add(fg);
        fingers.push(knuckle);
      }
      this.arm = { yaw, up, elbow, wrist, fingers };
    }
  }

  /** machine-local point above a square's centre (lift in metres) */
  boardLocal(square: string, lift = 0, out = new THREE.Vector3()) {
    const p = sq(square);
    this.boardToLocal(p, out);
    out.y += lift;
    return out;
  }
  boardWorld(square: string, lift = 0, out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    return this.boardLocal(square, lift, out).applyMatrix4(this.group.matrixWorld);
  }
  /** board-space (gh-chess units) -> machine-local */
  boardToLocal(p: THREE.Vector3Like, out = new THREE.Vector3()) {
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    const x = p.x * c + p.z * s;
    const z = -p.x * s + p.z * c;
    return out.set(x * MACHINE.square, MACHINE.h + 0.014 + p.y * MACHINE.square, MACHINE.boardZ + z * MACHINE.square);
  }
  localToBoard(p: THREE.Vector3Like, out = new THREE.Vector3()) {
    const x = p.x / MACHINE.square;
    const z = (p.z - MACHINE.boardZ) / MACHINE.square;
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    return out.set(x * c - z * s, (p.y - MACHINE.h - 0.014) / MACHINE.square, x * s + z * c);
  }
  /** the board group's world matrix holder (add arrows / tags here, in board units) */
  get boardRoot() {
    return this.gameRoot;
  }

  private solveArm(hand: THREE.Vector3) {
    const S = ARM.shoulder;
    // the wrist sits above the fingertips (fingers point straight down)
    const w = hand.clone().add(V3(0, ARM.grip, 0));
    const d = w.clone().sub(S);
    const yaw = Math.atan2(d.x, d.z);
    const r = Math.hypot(d.x, d.z);
    const h = d.y;
    const L1 = ARM.l1;
    const L2 = ARM.l2;
    const dist = Math.min(L1 + L2 - 1e-4, Math.max(Math.abs(L1 - L2) + 1e-4, Math.hypot(r, h)));
    const base = Math.atan2(h, r);
    const aS = Math.acos(clamp01((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist)));
    const a1 = base + aS; // elbow up
    const aE = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2))));
    const a2 = a1 - (Math.PI - aE);
    const A = this.arm;
    A.yaw.rotation.set(0, yaw, 0);
    A.up.rotation.set(-a1, 0, 0);
    A.elbow.rotation.set(-(a2 - a1), 0, 0);
    A.wrist.rotation.set(-(-Math.PI / 2 - a2), 0, 0);
  }

  pose(p: Partial<MachinePose>) {
    const t = p.t ?? 0;
    const spark = clamp01(p.spark ?? 0.3);
    const think = clamp01(p.think ?? 0);
    const glow = p.glow ?? 1;
    // ---- arm
    this.solveArm(p.hand ?? this.boardLocal('e2', 0.16));
    const grip = clamp01(p.grip ?? 0);
    for (const f of this.arm.fingers) f.rotation.x = 0.55 - 0.5 * grip;
    // ---- lightning
    const cam = p.cam ?? V3(0, 1.5, 8);
    this.group.updateWorldMatrix(true, true);
    const inv = this.group.matrixWorld.clone().invert();
    const camL = cam.clone().applyMatrix4(inv);
    let lit = 0;
    for (const A of this.arcs) {
      const slot = Math.floor(t * A.rate * (1 + think) + A.seed);
      const on = h1(slot * 1.37 + A.seed) < 0.15 + 0.7 * spark;
      const pos = A.geo.getAttribute('position') as THREE.BufferAttribute;
      const col = A.geo.getAttribute('color') as THREE.BufferAttribute;
      const strips = A.fork ? 2 : 1;
      // flash brightness decays within the slot (a crack of light, then afterglow)
      const ph = (t * A.rate * (1 + think) + A.seed) % 1;
      const I = on ? (0.35 + 0.65 * Math.exp(-ph * 4)) * (2.5 + 5 * spark) * glow : 0;
      if (on) lit += I;
      for (let s = 0; s < strips; s++) {
        // the main bolt, and on forks a short branch splitting off halfway
        const a = s === 0 ? A.a : this.pointOnBolt(A, slot, 0.45);
        const b = s === 0 ? A.b : a.clone().lerp(A.b, 0.5).add(V3((h1(slot + 3) - 0.5) * 0.06, -0.03, (h1(slot + 5) - 0.5) * 0.06));
        for (let k = 0; k <= A.n; k++) {
          const u = k / A.n;
          const q = s === 0 ? this.pointOnBolt(A, slot, u) : a.clone().lerp(b, u).add(this.jag(slot * 3 + 11, k, 0.012 * Math.sin(Math.PI * u)));
          const nxt = s === 0 ? this.pointOnBolt(A, slot, Math.min(1, u + 1 / A.n)) : a.clone().lerp(b, Math.min(1, u + 1 / A.n));
          const tan = nxt.clone().sub(q);
          if (tan.lengthSq() < 1e-12) tan.set(0, 1, 0);
          const view = camL.clone().sub(q);
          const side = tan.clone().cross(view).normalize().multiplyScalar((s === 0 ? 0.0016 : 0.0009) * (0.6 + 0.4 * Math.sin(Math.PI * u)));
          const o = s * (A.n + 1) * 2 + k * 2;
          pos.setXYZ(o, q.x + side.x, q.y + side.y, q.z + side.z);
          pos.setXYZ(o + 1, q.x - side.x, q.y - side.y, q.z - side.z);
          const c = I * (s === 0 ? 1 : 0.6);
          col.setXYZ(o, 0.55 * c, 0.75 * c, 1.6 * c);
          col.setXYZ(o + 1, 0.55 * c, 0.75 * c, 1.6 * c);
        }
      }
      pos.needsUpdate = col.needsUpdate = true;
      A.mesh.visible = on;
    }
    this.jarLight.intensity = (0.06 + lit * 0.012) * glow;
    for (const m of this.coilGlow) m.emissiveIntensity = (0.4 + 3 * think + 0.3 * Math.sin(t * 7)) * glow;
    (this.sparkles.material as THREE.PointsMaterial).opacity = 0.4 + 0.6 * spark;
    this.sparkles.rotation.y = 0;
    this.group.traverse((x) => {
      if (x.userData.vent) ((x as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setRGB(0.12 * glow, 0.3 * glow, (0.6 + 0.6 * think) * glow);
    });
    // ---- door
    const door = clamp01(p.door ?? 0);
    this.doorPivot.rotation.y = -door * 1.9;
    const mind = (p.inside ?? 'mind') === 'mind';
    const pulse = 0.85 + 0.15 * Math.sin(t * 3.1);
    this.porthole.color.setRGB(0.2 * pulse * (mind ? 1 : 0.05) * glow + 0.01, 0.45 * pulse * (mind ? 1 : 0.05) * glow + 0.01, 1.6 * pulse * (mind ? 1 : 0.05) * glow + 0.015);
    this.chamberGlow.visible = mind;
    this.chamberLight.intensity = mind ? 0.4 * door * glow : 0;
    // ---- dial
    const dial = p.dial ?? 'want';
    this.dialMat.map = dial === 'want' ? this.dialTex.want : this.dialTex.companies;
    this.needle.visible = dial === 'want';
    const nd = clamp01(p.needle ?? 0);
    this.needle.rotation.z = ((130 - 260 * nd) * Math.PI) / 180 + 0.012 * Math.sin(t * 29) * (0.3 + think);
    const cr = p.crosses ?? [0, 0];
    this.xs.forEach((x, i) => {
      const v = clamp01(cr[i]);
      x.visible = dial === 'companies' && v > 0.001;
      // stamped: oversize, then slaps down
      const s = v < 1 ? 1.6 - 0.6 * v : 1;
      x.scale.set(s, s, 1);
    });
    // ---- chat
    const ch = clamp01(p.chat ?? 0);
    this.chat.visible = ch > 0.001;
    const blink = 0.85 + 0.15 * (Math.sin(t * 9) > 0.6 ? 1 : 0);
    this.chatMat.color.setRGB(1.6 * ch * blink, 1.8 * ch * blink, 2.6 * ch * blink);
    this.chatTex.offset.y = 0.68 - ((t * 0.08) % 0.68);
    const frame = this.chat.children[0] as THREE.Mesh;
    (frame.material as THREE.MeshBasicMaterial).color.setRGB(0.05 * ch, 0.12 * ch, 0.35 * ch);
  }

  private jag(slot: number, k: number, amp: number) {
    return V3((h1(slot * 7.1 + k * 1.3) - 0.5) * 2 * amp, (h1(slot * 3.7 + k * 2.9) - 0.5) * 2 * amp, (h1(slot * 5.3 + k * 4.1) - 0.5) * 2 * amp);
  }
  /** a point on arc A's bolt for this flicker slot (midpoint-displaced, ends pinned) */
  private pointOnBolt(A: { a: THREE.Vector3; b: THREE.Vector3; seed: number }, slot: number, u: number) {
    const base = A.a.clone().lerp(A.b, u);
    const len = A.a.distanceTo(A.b);
    const env = Math.sin(Math.PI * u);
    let off = V3(0, 0, 0);
    // three octaves of kinks
    for (let o = 0; o < 3; o++) {
      const f = 3 * Math.pow(2.2, o);
      const k = Math.floor(u * f);
      const fr = u * f - k;
      const a0 = this.jag(slot + o * 31 + A.seed, k, 1);
      const a1 = this.jag(slot + o * 31 + A.seed, k + 1, 1);
      off.add(a0.lerp(a1, fr).multiplyScalar((len * 0.14) / Math.pow(2.0, o)));
    }
    off = off.multiplyScalar(env);
    // arcs bow upward a little (hot air)
    base.y += env * len * 0.12;
    return base.add(off);
  }

  gripWorld(out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    return out.set(0, 0, 0.035 + 0.04).applyMatrix4(this.arm.wrist.matrixWorld);
  }

  anchors() {
    this.group.updateWorldMatrix(true, true);
    const W = (p: THREE.Vector3) => p.clone().applyMatrix4(this.group.matrixWorld);
    const jb = MACHINE.h + 0.014 + MACHINE.colH;
    return {
      copper: W(V3(this.balls[1].x, MACHINE.h + 0.014 + this.balls[1].y - 0.08, MACHINE.colZ + this.balls[1].z)),
      sand: W(V3(0.0, jb + 0.05, MACHINE.colZ + 0.03)),
      lightning: W(V3(this.balls[0].x * 0.5, MACHINE.h + 0.014 + this.balls[0].y + 0.01, MACHINE.colZ + this.balls[0].z * 0.5)),
      dome: W(V3(0, jb + 0.3, MACHINE.colZ)),
      dial: W(V3(0.27, 0.4, MACHINE.d / 2 + 0.01)),
      door: W(V3(-0.27, 0.36, MACHINE.d / 2 + 0.05)),
      arm: this.gripWorld(),
      board: W(V3(0, MACHINE.h + 0.03, MACHINE.boardZ)),
      buildingA: W(V3(0.27 - 0.042, 0.4115, MACHINE.d / 2 + 0.01)),
      buildingB: W(V3(0.27 + 0.042, 0.4115, MACHINE.d / 2 + 0.01)),
      chat: W(this.chat.position.clone()),
      /** the middle of each copper coil (pick the one nearest your shot's centre) */
      coils: this.balls.map((b) => W(V3(b.x, MACHINE.h + 0.014 + b.y - 0.11 * (MACHINE.jarR / 0.16), MACHINE.colZ + b.z))),
    };
  }
}

/** a gripped piece follows the fingertips: use inside game.pose(t, mod) */
export function carryMod(machine: ChessMachine, id: string, carried: boolean, hand: THREE.Vector3, grabHeight = 0.86) {
  return (pid: string, P: PiecePose) => {
    if (pid !== id || !carried) return;
    const b = machine.localToBoard(hand);
    P.pos = { x: b.x, y: 0, z: b.z };
    P.lift = Math.max(0, b.y - grabHeight);
    P.lean = 0;
    P.glow = 0.4;
  };
}
