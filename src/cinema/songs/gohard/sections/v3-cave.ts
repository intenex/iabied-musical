import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import type { BlockFont } from '../../../heroes/blocktype.ts';
import { PAL, cutSheet, floorSheet, rectPts, discPts, paperType } from './v3-paper.ts';
import { V3 } from '../copy.ts';
import { lookFlag } from '../../../heroes/gh-chess.ts';
import { seg, smooth, hit, clamp01, noise1 } from '../../../kit/anim.ts';
import type { V3Times } from './v3-time.ts';

/**
 * SHOTS F and G: the antelope hunt (book Ch. 3, natural selection: "wanting
 * is an effective strategy for doing").
 *
 *  F · "The caveman who kept chasing ate. The one who quit? Gone."
 *      (139.0–142.0) A rock wall by torchlight with an ochre painting that
 *      moves like a flip-book: a hunter chases an antelope and spears it on
 *      "ate"; behind him his children appear, one by one (he had more
 *      descendants). Below, a second hunter lazes on a rock; on "Gone" his
 *      pigment flakes off the wall: no descendants, not a killing.
 *  G · "Doesn't matter if it's meat, doesn't matter if it's metal"
 *      (142.0–144.8) The hunter steps off the wall as a jointed cut-paper
 *      puppet and runs beside the pawn of light on one paper road toward the
 *      same goal: SAME RULE on the second "doesn't matter".
 *
 * The wall is one shader: displaced rock (fbm), lit by two flickering
 * torches, with the painting sampled from a sprite atlas at positions the
 * caller animates (so the paint follows every bump of the rock).
 * Words: copy.ts V3.cave / V3.same.
 */

// ---------------------------------------------------------------- tuning
/** sprite cells in the atlas (4 x 2 cells of 256 px) */
const CELL = { run0: 0, run1: 1, run2: 2, throw: 3, ante0: 4, ante1: 5, anteDown: 6, lazy: 7 } as const;
/** the chase: the antelope leads by this much, the hunter closes on "ate" */
const CHASE = { anteFrom: 0.42, anteTo: 0.7, hunterFrom: 0.08, hunterTo: 0.6, stride: 7.5 };
/** sweep 10 round 8 (G, 142.0-144.8): the paper road's seams (thin darker strips across it, `pitch` apart) travel back
 *  under the runners at the hunter's stride speed (`speed` x his scale, world units/s), so his feet bite the road instead
 *  of sliding on a blank strip (critic 8, defect 7), and his run cycle turns the right way round (it was a moonwalk: the
 *  planted foot swept forward). `speed` sits between the planted foot's mean and peak speed. The pawn glides beside him
 *  as before. `&ghrun=0` shows the before */
const RUN_ON = lookFlag('ghrun');
const RUN = { pitch: 0.55, speed: 3.2, width: 0.022, color: '#B9A47E' };
/** children appear this far apart after "ate" */
const KID_GAP = 0.17;
/** painted figure size (fraction of the wall width) */
const FIG = 0.175;
/** heights on the wall (uv) of the chase and the idler, and where the idler lies */
const CHASE_V = (0.55 * 4.6) / 7;
export const LAZY_U = 0.4;
export const LAZY_V = (0.33 * 4.6) / 7;
/** the lazy hunter flakes away over this long, from "Gone" */
const FLAKE_T = 0.5;
/** the wall size (world) */
const WALL_W = 9;
const WALL_H = 7;
/** the wall's world point at painting uv (u, v): the wall stands at z -1.2 with uv v = 0 at y -0.2 (`buildCave`);
 *  `front` is how far in front of the flat plane (the rock's relief stands up to ~0.5 proud). Sweep 9: v3.ts mapped v
 *  over 4.6 instead of WALL_H, so MORE CHILDREN's ring landed on the man lying down, a figure-height too low */
export function wallPoint(u: number, v: number, front = 0.2) {
  return new THREE.Vector3((u - 0.5) * WALL_W, v * WALL_H - 0.2, -1.2 + front);
}
/** the painted figure's half height (world) at size `fig` (a uFig .z): the sprite cell is square on the wall */
export const figHalfH = (fig: number) => 0.5 * fig * WALL_W;

// ---------------------------------------------------------------- the painting
function atlas(): THREE.CanvasTexture {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S * 4;
  cv.height = S * 2;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, cv.width, cv.height);
  c.strokeStyle = '#fff';
  c.fillStyle = '#fff';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const cell = (k: number, draw: () => void) => {
    c.save();
    c.translate((k % 4) * S, Math.floor(k / 4) * S);
    c.beginPath();
    c.rect(4, 4, S - 8, S - 8);
    c.clip();
    draw();
    c.restore();
  };
  const line = (pts: number[][], w: number) => {
    c.lineWidth = w;
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  };
  // a stick hunter in the Bhimbetka / Lascaux manner: long legs, small head, spear
  const hunter = (phase: number, throwing = false) => {
    const hip = [128, 150];
    const neck = [138, 82];
    c.beginPath();
    c.ellipse(144, 66, 13, 15, 0.3, 0, Math.PI * 2);
    c.fill();
    line([hip, neck], 15);
    const sw = Math.sin(phase);
    // legs
    line([hip, [128 + 34 * sw, 196], [128 + 52 * sw, 236]], 10);
    line([hip, [128 - 30 * sw, 198], [128 - 52 * sw, 232]], 10);
    // arms and spear
    if (throwing) {
      line([[136, 92], [176, 70], [206, 58]], 8);
      line([[136, 92], [112, 120]], 8);
      line([[92, 98], [250, 40]], 6);
    } else {
      line([[136, 92], [168, 110], [190, 96]], 8);
      line([[136, 92], [108, 116]], 8);
      line([[70, 140], [236, 60]], 6);
    }
  };
  const antelope = (phase: number, down = false) => {
    c.save();
    if (down) {
      c.translate(128, 200);
      c.rotate(0.9);
      c.translate(-128, -150);
    }
    c.beginPath();
    c.ellipse(118, 128, 62, 26, -0.05, 0, Math.PI * 2);
    c.fill();
    line([[170, 118], [196, 84]], 14);
    c.beginPath();
    c.ellipse(204, 76, 16, 10, -0.5, 0, Math.PI * 2);
    c.fill();
    // horns
    line([[200, 66], [186, 30], [178, 18]], 5);
    line([[208, 66], [204, 28], [200, 16]], 5);
    const sw = down ? 0.2 : Math.sin(phase);
    line([[80, 140], [70 - 26 * sw, 190], [64 - 34 * sw, 226]], 8);
    line([[96, 142], [96 + 22 * sw, 192], [104 + 30 * sw, 228]], 8);
    line([[150, 140], [160 + 26 * sw, 188], [172 + 32 * sw, 224]], 8);
    line([[164, 138], [150 - 20 * sw, 190], [146 - 28 * sw, 226]], 8);
    line([[58, 120], [40, 112]], 6);
    c.restore();
  };
  cell(CELL.run0, () => hunter(-0.9));
  cell(CELL.run1, () => hunter(0.0));
  cell(CELL.run2, () => hunter(0.9));
  cell(CELL.throw, () => hunter(0.5, true));
  cell(CELL.ante0, () => antelope(-0.9));
  cell(CELL.ante1, () => antelope(0.9));
  cell(CELL.anteDown, () => antelope(0, true));
  cell(CELL.lazy, () => {
    // a rock and a man lying on it, hands behind his head
    c.beginPath();
    c.moveTo(20, 230);
    c.quadraticCurveTo(40, 150, 128, 150);
    c.quadraticCurveTo(220, 150, 238, 230);
    c.closePath();
    c.globalAlpha = 0.45;
    c.fill();
    c.globalAlpha = 1;
    c.beginPath();
    c.ellipse(64, 126, 13, 14, 0, 0, Math.PI * 2);
    c.fill();
    line([[78, 132], [170, 138]], 14);
    line([[170, 138], [200, 112], [226, 124]], 9);
    line([[170, 138], [210, 136], [236, 140]], 9);
    line([[90, 132], [70, 104], [52, 112]], 7);
  });
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 8;
  return t;
}

const NFIG = 8;
/** the two torches: close to the wall so the light rakes across the rock */
const TORCH = [new THREE.Vector3(-2.6, 1.0, -0.35), new THREE.Vector3(2.9, 0.7, -0.2)];

export interface CaveSet {
  group: THREE.Group;
  wall: THREE.Mesh;
  wallMat: THREE.ShaderMaterial;
  torch: THREE.Vector3[];
  // G
  stage: THREE.Group;
  puppet: Puppet;
  road: THREE.Mesh;
  /** the road's seams (RUN), scrolled under the runners */
  seams: THREE.Group;
  roadMat: THREE.MeshStandardMaterial;
  tags: { same: THREE.Group };
  goal: THREE.Mesh;
  warm: THREE.PointLight;
  cool: THREE.PointLight;
}

function wallMaterial(tex: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: tex },
      uFig: { value: Array.from({ length: NFIG }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uCell: { value: new Array(NFIG).fill(0) },
      uCol: { value: Array.from({ length: NFIG }, () => new THREE.Color(0.55, 0.16, 0.06)) },
      uFlake: { value: new Array(NFIG).fill(0) },
      uTorch: { value: [new THREE.Vector3(-3, 0.6, 2), new THREE.Vector3(3, 0.5, 2)] },
      uTorchI: { value: [1, 1] },
      uTorchCol: { value: new THREE.Color(1.0, 0.55, 0.22) },
      uSize: { value: new THREE.Vector2(WALL_W, WALL_H) },
      uAmb: { value: 0.012 },
      uCool: { value: 0 },
    },
    vertexShader: /* glsl */ `
      ${NOISE}
      varying vec3 vW; varying vec2 vUv; varying float vH; varying vec3 vN;
      // the rock's relief (domain rotated so the value noise shows no grid)
      float relief(vec2 q){
        q = mat2(0.82, -0.57, 0.57, 0.82) * q;
        return fbm3(vec3(q * 0.55, 1.7)) * 0.42 + fbm3(vec3(q * 2.1, 4.2)) * 0.09;
      }
      void main(){
        vec3 p = position;
        float h = relief(p.xy);
        // a smooth normal from the relief itself (screen-derivative normals facet under raking light)
        float e = 0.03;
        float hx = relief(p.xy + vec2(e, 0.0)) - relief(p.xy - vec2(e, 0.0));
        float hy = relief(p.xy + vec2(0.0, e)) - relief(p.xy - vec2(0.0, e));
        vN = normalize(mat3(modelMatrix) * normalize(vec3(-hx / (2.0 * e), -hy / (2.0 * e), 1.0)));
        p.z += h; vH = h; vUv = uv;
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${NOISE}
      uniform sampler2D uAtlas; uniform vec4 uFig[${NFIG}]; uniform float uCell[${NFIG}]; uniform vec3 uCol[${NFIG}]; uniform float uFlake[${NFIG}];
      uniform vec3 uTorch[2]; uniform float uTorchI[2]; uniform vec3 uTorchCol; uniform vec2 uSize; uniform float uAmb, uCool;
      varying vec3 vW; varying vec2 vUv; varying float vH; varying vec3 vN;
      void main(){
        vec3 n = normalize(vN);
        // sandstone: warm mottling, darker seams
        float m = fbm3(vec3(vUv * vec2(uSize.x, uSize.y) * 1.3, 2.0));
        float fine = fbm3(vec3(vUv * vec2(uSize.x, uSize.y) * 9.0, 6.0));
        float seam = smoothstep(0.03, 0.0, abs(fbm3(vec3(vUv * uSize * 0.7, 9.0)) - 0.5) - 0.0) * 0.5;
        vec3 rock = mix(vec3(0.42, 0.27, 0.15), vec3(0.62, 0.45, 0.28), m) * (0.85 + 0.3 * fine);
        rock *= 1.0 - seam * 0.6;
        rock *= 0.8 + 0.5 * smoothstep(-0.1, 0.25, vH);
        // the painting
        vec3 col = rock;
        for (int i = 0; i < ${NFIG}; i++) {
          vec4 f = uFig[i];
          if (f.w <= 0.0) continue;
          vec2 q = (vUv - f.xy) / f.z;
          q.y *= uSize.y / uSize.x;
          q = q + 0.5;
          if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) continue;
          float k = uCell[i];
          vec2 cell = vec2(mod(k, 4.0), floor(k / 4.0));
          vec2 auv = vec2((cell.x + q.x) / 4.0, 1.0 - (cell.y + (1.0 - q.y)) / 2.0);
          float a = texture2D(uAtlas, auv).r;
          // pigment soaks unevenly into the rock, and flakes off from the edges in
          float grain = fbm3(vec3(vUv * 60.0, float(i)));
          a *= smoothstep(0.15, 0.55, grain + 0.35);
          a *= smoothstep(uFlake[i] - 0.05, uFlake[i] + 0.05, fbm3(vec3(vUv * 22.0, 3.0 + float(i))) * 1.2);
          col = mix(col, uCol[i] * (0.7 + 0.3 * fine), a * f.w * 0.92);
        }
        // light: two flickering torches (warm), plus a little cool fill
        vec3 L = vec3(uAmb) * vec3(0.5, 0.6, 1.0);
        for (int j = 0; j < 2; j++) {
          vec3 d = uTorch[j] - vW;
          float r = length(d);
          float dif = max(dot(n, d / r), 0.0);
          L += uTorchCol * dif * uTorchI[j] * 3.2 / (1.0 + r * r * 0.32);
        }
        L += vec3(0.25, 0.45, 1.0) * uCool * max(dot(n, normalize(vec3(0.6, 0.3, 1.0))), 0.0);
        gl_FragColor = vec4(col * L, 1.0);
      }`,
  });
}

// ---------------------------------------------------------------- the puppet (G)
/** a jointed cut-paper hunter: pieces pinned at brads, posed by a run phase */
export class Puppet {
  readonly root = new THREE.Group();
  private torso = new THREE.Group();
  private head: THREE.Mesh;
  private limbs: { up: THREE.Group; low: THREE.Group; far: boolean; arm: boolean }[] = [];
  private spear: THREE.Group;
  constructor(color: string, far: string) {
    const piece = (pts: THREE.Vector2[], col: string, seed: number) => cutSheet(pts, 0.012, col, { seed, ragAmp: 0.004 });
    const V = (x: number, y: number) => new THREE.Vector2(x, y);
    this.root.add(this.torso);
    // torso: hips at the origin of torso group
    this.torso.add(piece([V(-0.07, 0), V(0.07, 0), V(0.1, 0.42), V(-0.06, 0.44)], color, 701));
    this.head = piece(discPts(0.075, 24, 0, 0, 0.085), color, 702);
    this.head.position.set(0.04, 0.54, 0.002);
    this.torso.add(this.head);
    const limb = (len1: number, len2: number, w: number, at: THREE.Vector3, col: string, z: number, arm: boolean, farSide: boolean, seed: number) => {
      const up = new THREE.Group();
      up.position.copy(at);
      up.position.z = z;
      up.add(piece([V(-w / 2, 0), V(w / 2, 0), V(w * 0.4, -len1), V(-w * 0.4, -len1)], col, seed));
      const low = new THREE.Group();
      low.position.y = -len1 + 0.01;
      low.add(piece([V(-w * 0.42, 0), V(w * 0.42, 0), V(w * 0.3, -len2), V(-w * 0.3, -len2)], col, seed + 1));
      if (!arm) low.add(piece([V(-0.03, -len2), V(0.09, -len2), V(0.09, -len2 - 0.03), V(-0.03, -len2 - 0.03)], col, seed + 2));
      up.add(low);
      this.limbs.push({ up, low, far: farSide, arm });
      return up;
    };
    // far-side limbs behind the torso (darker paper), near-side in front
    this.root.add(limb(0.3, 0.3, 0.07, new THREE.Vector3(0, 0, 0), far, -0.03, false, true, 710));
    this.torso.add(limb(0.22, 0.2, 0.05, new THREE.Vector3(0.02, 0.4, 0), far, -0.03, true, true, 720));
    this.root.add(limb(0.3, 0.3, 0.075, new THREE.Vector3(0, 0, 0), color, 0.03, false, false, 730));
    this.torso.add(limb(0.22, 0.2, 0.055, new THREE.Vector3(0.02, 0.4, 0), color, 0.03, true, false, 740));
    // the spear, held in the near hand
    this.spear = new THREE.Group();
    this.spear.add(piece([V(-0.55, -0.01), V(0.5, -0.01), V(0.5, 0.01), V(-0.55, 0.01)], '#3A2414', 750));
    this.spear.add(piece([V(0.5, -0.03), V(0.62, 0), V(0.5, 0.03)], '#2A1A10', 751));
    this.spear.position.set(0.16, 0.24, 0.05);
    this.spear.rotation.z = 0.12;
    this.torso.add(this.spear);
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
    });
  }
  /** run cycle at phase ph (radians); lean forward */
  pose(ph: number, lean = 0.18) {
    const s = Math.sin(ph);
    const bob = Math.abs(Math.cos(ph)) * 0.035;
    this.root.position.y = 0.6 + bob;
    this.torso.rotation.z = -lean;
    const [legF, armF, legN, armN] = this.limbs;
    legN.up.rotation.z = 0.75 * s;
    legN.low.rotation.z = -0.9 * Math.max(0, -Math.cos(ph)) - 0.2;
    legF.up.rotation.z = -0.75 * s;
    legF.low.rotation.z = -0.9 * Math.max(0, Math.cos(ph)) - 0.2;
    armN.up.rotation.z = -0.6 * s + 0.4;
    armN.low.rotation.z = 0.9;
    armF.up.rotation.z = 0.6 * s - 0.2;
    armF.low.rotation.z = 0.9;
    this.spear.rotation.z = 0.1 + 0.05 * s;
  }
}

export function buildCave(font: BlockFont, parent: THREE.Group): CaveSet {
  const group = new THREE.Group();
  parent.add(group);
  const tex = atlas();
  const wallMat = wallMaterial(tex);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(WALL_W, WALL_H, 260, 200), wallMat);
  wall.position.set(0, WALL_H / 2 - 0.2, -1.2);
  // (uv v = 0 at y = -0.2; heights on the wall are uv fractions of WALL_H)
  group.add(wall);
  // G: the paper road in front of the wall, the puppet, the goal light, the tags
  const stage = new THREE.Group();
  group.add(stage);
  const roadMat = new THREE.MeshStandardMaterial({ color: '#E8DCC0', roughness: 0.9 });
  const road = floorSheet(rectPts(14, 0.9), 0.02, PAL.cream, { seed: 760, ragAmp: 0.008 });
  road.position.set(0, 0, 0.35);
  stage.add(road);
  const seams = new THREE.Group();
  if (RUN_ON) {
    const n = Math.ceil(7 / RUN.pitch);
    for (let k = -n; k <= n; k++) seams.add(floorSheet(rectPts(RUN.width, 0.84, k * RUN.pitch, 0), 0.002, RUN.color, { seed: 790 + k, ragAmp: 0.003, castShadow: false }));
  }
  seams.position.set(0, 0.021, 0.35);
  stage.add(seams);
  const floor = floorSheet(rectPts(16, 6, 0, 0), 0.02, '#120D09', { seed: 761, ragAmp: 0, castShadow: false });
  floor.position.y = -0.021;
  stage.add(floor);
  const puppet = new Puppet(PAL.ochre, '#7A3A16');
  stage.add(puppet.root);
  const goal = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.gold).multiplyScalar(4) }));
  stage.add(goal);
  const tag = (str: string, color: string, ink: string, size: number, seed: number) => {
    const g = new THREE.Group();
    const tp = paperType(font, str, ink, { size, depth: 0.012, seed, tracking: 0.08 });
    const w = tp.width + size * 1.4;
    const card = cutSheet(rectPts(w, size * 2.1, 0, size * 0.5), 0.012, color, { seed: seed + 1, ragAmp: 0.004 });
    card.position.z = -0.014;
    g.add(card, tp.mesh);
    return g;
  };
  const tags = {
    same: tag(V3.same.rule, PAL.cream, PAL.ink, 0.2, 774),
  };
  stage.add(tags.same);
  const warm = new THREE.PointLight(0xff8a3a, 3, 6, 1.4);
  const cool = new THREE.PointLight(0x4f86ff, 3, 6, 1.4);
  stage.add(warm, cool);
  return { group, wall, wallMat, torch: TORCH, stage, puppet, road, seams, roadMat, tags, goal, warm, cool };
}

// ---------------------------------------------------------------- posing
/** torch flicker 0.7..1.2 */
const flick = (t: number, s: number) => 0.92 + 0.14 * noise1(t * 7.3, s) + 0.08 * noise1(t * 19.1, s + 3);

/** F: the painting moves */
export function poseCaveF(S: CaveSet, T: V3Times, t: number) {
  const w = T.w;
  const u = S.wallMat.uniforms;
  S.stage.visible = false;
  u.uTorchI.value = [flick(t, 1) * 1.0, flick(t, 5) * 0.75];
  u.uTorch.value = S.torch;
  u.uCool.value = 0;
  const figs = u.uFig.value as THREE.Vector4[];
  const cells = u.uCell.value as number[];
  const cols = u.uCol.value as THREE.Color[];
  const flakes = u.uFlake.value as number[];
  figs.forEach((f) => f.set(0, 0, 0, 0));
  flakes.fill(0);
  const t0 = T.L[5] - 0.08;
  const ate = w.ate;
  const run = smooth(seg(t, t0, ate));
  const phase = (t - t0) * CHASE.stride;
  // antelope (0): runs, falls on "ate"
  const ax = CHASE.anteFrom + (CHASE.anteTo - CHASE.anteFrom) * run;
  figs[0].set(ax, CHASE_V + 0.008 * Math.abs(Math.sin(phase)), FIG, 1);
  cells[0] = t < ate ? (Math.sin(phase) > 0 ? CELL.ante0 : CELL.ante1) : CELL.anteDown;
  cols[0].setRGB(0.6, 0.2, 0.07);
  // hunter (1): chases, throws just before "ate"
  const hx = CHASE.hunterFrom + (CHASE.hunterTo - CHASE.hunterFrom) * run;
  figs[1].set(hx, CHASE_V - 0.013 + 0.006 * Math.abs(Math.cos(phase)), FIG, 1);
  const k = Math.floor(((phase / Math.PI) % 3 + 3) % 3);
  cells[1] = t > ate - 0.25 ? CELL.throw : [CELL.run0, CELL.run1, CELL.run2][k];
  cols[1].setRGB(0.22, 0.09, 0.05);
  // his children (2..5): pop in behind him after "ate"
  for (let i = 0; i < 4; i++) {
    const ti = ate + 0.12 + i * KID_GAP;
    const a = clamp01((t - ti) / 0.12);
    const ph2 = phase * 0.8 + i;
    figs[2 + i].set(hx - 0.08 - i * 0.06, CHASE_V - 0.028 - (i % 2) * 0.02, FIG * 0.5, a);
    cells[2 + i] = [CELL.run0, CELL.run1, CELL.run2][Math.floor(((ph2 / Math.PI) % 3 + 3) % 3)];
    cols[2 + i].setRGB(0.5, 0.15, 0.06);
  }
  // the one who quit (6): lazes on a rock, flakes away on "Gone"
  figs[6].set(LAZY_U, LAZY_V, FIG * 1.05, 1);
  cells[6] = CELL.lazy;
  cols[6].setRGB(0.42, 0.14, 0.06);
  flakes[6] = 1.3 * smooth(seg(t, w.gone, w.gone + FLAKE_T));
}

/** camera for F: a slow truck along the wall following the chase */
export function cameraCaveF(T: V3Times, t: number, portrait: boolean) {
  const u = smooth(seg(t, T.L[5] - 0.08, T.L[6]));
  const x = -0.9 + 1.1 * u;
  const pos = portrait ? new THREE.Vector3(0.15 + x * 0.3, 1.7, 5.6) : new THREE.Vector3(x, 1.75, 3.5);
  const look = portrait ? new THREE.Vector3(0.25 + x * 0.3, 1.7, -1.2) : new THREE.Vector3(x + 0.3, 1.66, -1.2);
  return { pos, look, fov: portrait ? 58 : 42 };
}

/** G: the puppet and the pawn run side by side; SAME RULE pops on its word */
export function poseCaveG(S: CaveSet, T: V3Times, t: number, portrait: boolean) {
  const w = T.w;
  const u = S.wallMat.uniforms;
  S.stage.visible = true;
  u.uTorchI.value = [flick(t, 1) * 0.8, flick(t, 5) * 0.2];
  u.uCool.value = 0.18;
  const figs = u.uFig.value as THREE.Vector4[];
  figs.forEach((f) => f.set(0, 0, 0, 0));
  // the painting is left on the wall behind (the spot he stepped out of is empty)
  figs[0].set(0.7, CHASE_V + 0.02, FIG, 0.85);
  (u.uCell.value as number[])[0] = CELL.anteDown;
  const t0 = T.L[6] - 0.08;
  const ph = (t - t0) * 9.5;
  // RUN: the cycle turns the right way round (with `ph` rising, the straight-kneed leg swept FORWARD while on the road:
  // a moonwalk); reversed, the planted foot travels back with the seams and the bent-kneed leg swings through
  S.puppet.pose(RUN_ON ? -ph : ph, 0.2);
  const hx = portrait ? -0.45 : -0.95;
  S.puppet.root.position.set(hx, S.puppet.root.position.y, 0.35);
  S.puppet.root.scale.setScalar(portrait ? 0.95 : 1.1);
  S.warm.position.set(hx - 0.4, 0.9, 1.2);
  S.warm.intensity = 2.2 * flick(t, 2);
  S.cool.position.set(-hx + 0.2, 0.6, 1.1);
  // the road scrolls (they run in place, like a title sequence)
  S.road.position.x = -((t - t0) * 2.2) % 2;
  // the seams travel back at his stride (one even speed from the shot's start; wrapped by whole pitches, so no jump)
  S.seams.position.x = -(((Math.max(0, t - t0) * RUN.speed * (portrait ? 0.95 : 1.1)) % RUN.pitch));
  S.goal.position.set(portrait ? 1.6 : 3.4, 0.45, 0.35);
  S.goal.scale.setScalar(1 + 0.15 * Math.sin(t * 8));
  const pop = (g: THREE.Group, t1: number, x: number, y: number, z: number, k = 1) => {
    const a = clamp01((t - t1 + 0.12) / 0.12);
    g.visible = a > 0.001;
    const ov = t > t1 ? 1 + 0.12 * Math.exp(-(t - t1) * 10) * Math.cos((t - t1) * 30) : a;
    g.position.set(x, y + (1 - a) * 0.3, z);
    g.scale.setScalar(Math.max(0.001, ov * k));
  };
  pop(S.tags.same, w.doesnt2, 0, portrait ? 2.25 : 1.92, 0.2, portrait ? 0.8 : 1.0);
  return { pawnX: -hx * 0.95, pawnZ: 0.35, ph };
}

export function cameraCaveG(T: V3Times, t: number, portrait: boolean) {
  const u = smooth(seg(t, T.L[6] - 0.08, T.L[7]));
  const pos = portrait ? new THREE.Vector3(0, 1.15, 6.0 - 0.3 * u) : new THREE.Vector3(0.05, 0.85, 4.9 - 0.3 * u);
  const look = new THREE.Vector3(0, portrait ? 1.1 : 0.74, 0.3);
  return { pos, look, fov: portrait ? 52 : 38, hk: hit(t, T.w.doesnt2, 0.2) };
}
