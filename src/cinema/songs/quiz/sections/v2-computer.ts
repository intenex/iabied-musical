import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seg, smooth, clamp01, lerp, hash } from '../../../kit/anim.ts';
import { springStep, wobble, arc } from '../../../kit/motion.ts';
import { QZ } from '../palette.ts';
import { V2 } from '../copy.ts';
import { brass, chrome, lacquer, bakelite, satin, plate, plateFonts, canvas, canvasTex, rrPath, roundedRect, type Plate } from './v2-props.ts';

/**
 * EXHIBIT 2 · THE GUTTED COMPUTER (builder C, verse 2). A modern desktop tower
 * standing under the show's glass like a museum piece, its side panel off so
 * we see inside: the motherboard (traces, a chrome heatsink over the
 * processor, four memory sticks of black chips), a Wi-Fi card with two
 * antennas out of the back, a microphone pair on a little board, two speaker
 * drivers, two hard drives in their cage (the top one cut away to show its
 * platter). Book Q2: rip out the Wi-Fi antenna and chip, the speakers, the
 * hard drives (which can be spun to make noise) and the microphones (which can
 * be run backwards as speakers).
 *
 *   - On their words the parts SPRING out (no hands): a little coil spring pops
 *     out of the empty socket and keeps boinging; the part arcs, tumbling, into
 *     the chrome wire bin labelled REMOVED beside the plinth, lands, settles;
 *     its brass tag drops onto its hook on the bin's front rail.
 *   - The AI's MIND: Cherenkov light in the chips (the processor's socket, the
 *     memory chips, pulses running out along the traces), lighting the case's
 *     inside from a blue point light.
 *   - SEALED: the side panel slams on (with a bounce) and a printed paper band
 *     wraps round the case.
 *   - X-RAY: the shut panel turns to smoked glass so we see the memory chips
 *     light in their rhythm (the section drives each chip).
 *
 * Units: metres. Three roots, so the case can turn on the plinth while the bin
 * stands still and the parts fly in world space:
 *   caseRoot   the computer; origin at the centre of its footprint on the floor of the
 *              turntable; open side toward +z, the case's front toward +x, its back
 *              (the I/O, the antennas) toward -x. 0.42 deep (x) × 0.44 tall (y) × 0.2 wide (z)
 *   binRoot    the wire bin on its chrome stand; origin at the stand's foot on the stage
 *              floor; the basket's front (tags) toward +z; BIN.standH sets its height
 *   partsRoot  world-aligned (identity): the parts live here; add it to the section's
 *              group (unscaled, untransformed)
 *
 * ---------------------------------------------------------------- API
 *   const pc = new Computer(env, { eject: { wifi, mic, spk, hdd1, hdd2 } (word t0s) });
 *   await pc.ready;                          // plates drawn
 *   group.add(pc.caseRoot, pc.binRoot, pc.partsRoot)  // place caseRoot/binRoot each sub-frame
 *   pc.update({ t, mind, panel, seal, xray, chip?, glowScale? })   every sub-frame, AFTER
 *       placing the roots (it reads their world matrices):
 *       mind   0..1 the Cherenkov mind in the chips and traces (and the inner blue light)
 *       panel  0..1 the side panel slamming shut (0 = away off to the left, 1 = shut; the
 *              caller can feed an overshoot/bounce)
 *       seal   0..1 the SEALED band wrapping round the case
 *       xray   0..1 the shut panel turns to smoked glass
 *       chip   (i: 0..31) => 0..1 extra light per memory chip (the rhythm); stick = i>>3
 *   pc.anchor(name) → world point: 'cpu', 'ram', 'wifiSlot', 'micSlot', 'spkSlot', 'hddSlot',
 *       'caseCentre', 'caseTop', 'binCentre', 'binFront', 'vent', 'chips'
 *   pc.partWorld(id) → world centre of a part right now (id: PartId)
 *   pc.tagWorld(id) → world centre of a part's tag on the bin
 *   pc.landT(id) → when a part lands in the bin
 * Words: copy.ts V2.parts, V2.bin, V2.sealed, V2.exhibit (drawn at setup).
 */

export type PartId = 'wifi' | 'mic' | 'spk' | 'hdd1' | 'hdd2';
export const PART_IDS: PartId[] = ['wifi', 'mic', 'spk', 'hdd1', 'hdd2'];

/** case dimensions (m) */
export const PC = { d: 0.42, h: 0.44, w: 0.2, wall: 0.004 };
/** the bin: basket size, where it stands relative to nothing (the section places binRoot) */
export const BIN = { w: 0.84, d: 0.28, h: 0.17, standH: 0.78, wire: 0.0022 };
/** flight: the spring's pop before the part leaves, the flight time; its tag catches on the rail tagLag + tagDrop after
 *  it lands (sweep 7: 0.32 -> 0.12, so the DRIVES tag is on its hook before the cut to C at "can" - 0.12) */
export const FLIGHT = { pop: 0.07, fly: 0.5, lift: 0.22, tagLag: 0.04, tagDrop: 0.08 };
/**
 * Where each part comes to rest in the bin (binRoot space; sweep 7, item 13: the Wi-Fi card, the mics and the speaker
 * hung 3.5-3.8 cm over the floor wires, the first drive 1.9 cm, and the second drive sat inside the speaker and the
 * first drive). x, z on the floor, the rest pose (Euler XYZ, rad). The height isn't set by hand: `seat()` in
 * buildParts puts the part's lowest point on the floor wires' top, from its own geometry in that pose.
 * - wifi lies chip-down, tipped `tip` about its width so it rests on its bracket's edge, the chip and the card's far end
 * - mic: the little board flat, the capsules up; spk: the plate rests on its two magnets
 * - hdd1 (the cut-away) lies flat, its platter up; hdd2 stands on its long edge (front to back, centred at `z`)
 *   against the right-hand wall's wires, leaning `lean` from upright (stable past ~0.21), its label toward the bin's
 *   middle and its connector at the top. (Not against the back wall, and `z` toward the front: the parts fly in from
 *   behind, over the back rim, and a drive coming down near the back wall slid through the rim, both aspects.)
 * Keep them apart: the footprints clear each other by 0.7 cm (spk/hdd1) or more.
 */
export const REST = {
  wifi: { x: -0.17, z: -0.04, rot: [Math.PI / 2, 0, 0.4], tip: -0.11 },
  mic: { x: -0.04, z: 0.03, rot: [-Math.PI / 2, 0, 0.9] },
  spk: { x: 0.07, z: -0.05, rot: [0, -1.2, Math.PI / 2] },
  hdd1: { x: 0.19, z: 0.03, rot: [0, 0.5, 0] },
  hdd2: { z: 0.03, lean: 0.35 },
} as const;
/**
 * How the brass tags hang (sweep 7, item 12: they hung on nothing, a painted hole pressed into the bin's wires).
 * Each tag has a real punched hole (v2-props PLATE_HOLE) and hangs on a brass S-hook: a loose top curl (centreline
 * radius `curl`) over the bin's front tag rail, which stands `railOut` proud of the front wires on three standoffs;
 * the shank runs down in front of the rail and the bottom curl (`low`) goes through the hole. Everything under the
 * top curl is in front of the rail, so the tag and hook can fall straight down from the flies (`fall` m, out of frame
 * in both aspects) with the curl straddling the rail. It catches at its part's landing + FLIGHT.tagLag +
 * FLIGHT.tagDrop, hops once (`hop`), then swings about the curl's contact on the rail's top to where its weight
 * hangs (a few degrees, bottom in), overshooting a little (`swingHz`, `swingTau`); it can't pass the bin's wires.
 * It rocks a little on the hook (`sway`).
 */
export const TAG_HANG = {
  railOut: 0.022,
  wire: 0.0014,
  curl: 0.0155,
  tail: 0.004,
  low: 0.0042,
  lowTip: 0.5,
  gap: 0.004,
  depth: 0.0016,
  fall: 1.8,
  hop: 0.004,
  hopT: 0.09,
  swingHz: 1.6,
  swingTau: 0.4,
  sway: 0.04,
  swayHz: 1.4,
  swayTau: 0.7,
};
const G = 9.81;
/** the X-ray film: the density's colour (bright = dense) and the film base */
export const XRAY = { ink: '#CFE2FF', bg: '#0D1726' };
/** the X-ray's density per material class (film brightness per unit path through the part; sweep 7: metal brighter,
 *  the board and plastic fainter, so the drives, the PSU's coil and fan, the screws and the chips read as the dense
 *  parts over a faint board, like bone over flesh; the board and plastic were as grey as the metal) */
export const XRAY_DENSITY = { board: 0.045, chip: 0.55, band: 0.02, basic: 0.04, metal: 0.7, alloy: 0.34, plastic: 0.045 };
/** the share of a part's density a sheet shows face-on (the rest grows toward its edges, where the ray crosses more of
 *  it): lower, so the case's face-on walls veil the inside less (was 0.07) */
const XRAY_FACE = 0.035;

export interface ComputerOpts {
  eject: Record<PartId, number>;
}

export interface ComputerState {
  t: number;
  mind?: number;
  panel?: number;
  seal?: number;
  xray?: number;
  chip?: (i: number) => number;
  /** 0..1 the little exhibit lamp inside the open case */
  lamp?: number;
}

interface Part {
  id: PartId;
  obj: THREE.Group;
  /** pose in caseRoot space */
  homePos: THREE.Vector3;
  homeQuat: THREE.Quaternion;
  /** local eject direction (caseRoot space) */
  out: THREE.Vector3;
  /** where it lies in the bin (binRoot space) */
  landPos: THREE.Vector3;
  landQuat: THREE.Quaternion;
  spring: THREE.Mesh;
  springPos: THREE.Vector3;
  springDir: THREE.Vector3;
  t0: number;
  spin: THREE.Vector3;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const Q = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, parent?: THREE.Object3D) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent?.add(m);
  return m;
}
function cyl(r0: number, r1: number, h: number, mat: THREE.Material, seg = 24) {
  return new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat);
}
function rbox(w: number, h: number, d: number, r: number, mat: THREE.Material) {
  const g = new THREE.ExtrudeGeometry(roundedRect(w, h, r), { depth: d - r * 0.8, bevelEnabled: true, bevelThickness: r * 0.4, bevelSize: r * 0.4, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -(d - r * 0.8) / 2);
  return new THREE.Mesh(g, mat);
}

// ---------------------------------------------------------------- printed textures
function pcbTextures() {
  const S = 1024;
  const [cv, c] = canvas(S, S);
  const [ce, e] = canvas(S, S);
  c.fillStyle = '#0E1A1F';
  c.fillRect(0, 0, S, S);
  e.fillStyle = '#000';
  e.fillRect(0, 0, S, S);
  // fine mottling of the solder mask
  for (let i = 0; i < 2200; i++) {
    c.fillStyle = `rgba(${40 + (i % 3) * 8},${70 + (i % 5) * 6},${70 + (i % 7) * 4},0.08)`;
    c.fillRect(hash(i * 3.1) * S, hash(i * 7.7) * S, 3, 3);
  }
  // traces: Manhattan runs out from the processor (uv ~ (0.45, 0.3) top-down) to every edge and slot
  const cpu = [0.45 * S, 0.28 * S];
  const goals: [number, number][] = [];
  for (let k = 0; k < 9; k++) goals.push([0.72 * S + k * 6, 0.08 * S + k * 0.1 * S]); // the memory slots
  for (let k = 0; k < 8; k++) goals.push([0.05 * S + k * 0.04 * S, 0.62 * S + (k % 2) * 4]); // the PCIe slot
  for (let k = 0; k < 18; k++) goals.push([hash(k + 11) * S, (k % 2 ? 0.98 : 0.02) * S]);
  for (let k = 0; k < 18; k++) goals.push([(k % 2 ? 0.98 : 0.02) * S, hash(k + 31) * S]);
  const tr = (ctx: CanvasRenderingContext2D, col: string, w: number) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.lineJoin = 'round';
  };
  goals.forEach(([gx, gy], k) => {
    const ox = cpu[0] + (hash(k * 1.7) - 0.5) * 120;
    const oy = cpu[1] + (hash(k * 2.3) - 0.5) * 120;
    const mx = lerp(ox, gx, 0.3 + hash(k * 5.1) * 0.4);
    const pts: [number, number][] = [
      [ox, oy],
      [mx, oy],
      [mx + Math.sign(gx - mx) * Math.abs(gy - oy) * 0.3, gy],
      [gx, gy],
    ];
    for (const [ctx, col, w] of [
      [c, '#9C7A3A', 2.2],
      [e, '#FFFFFF', 2.6],
    ] as const) {
      tr(ctx, col, w);
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
      ctx.stroke();
    }
    c.fillStyle = '#C9A55A';
    c.beginPath();
    c.arc(gx, gy, 3.2, 0, Math.PI * 2);
    c.fill();
  });
  // bus lines: dense parallel runs to the memory
  for (let k = 0; k < 26; k++) {
    const y = 0.22 * S + k * 7;
    for (const [ctx, col, w] of [
      [c, '#8E6E34', 1.6],
      [e, '#FFFFFF', 2.0],
    ] as const) {
      tr(ctx, col, w);
      ctx.beginPath();
      ctx.moveTo(0.5 * S, y);
      ctx.lineTo(0.68 * S, y);
      ctx.lineTo(0.7 * S, y - 20);
      ctx.stroke();
    }
  }
  // silkscreen outlines and small parts
  c.strokeStyle = 'rgba(230,226,212,0.55)';
  c.lineWidth = 2;
  c.strokeRect(0.33 * S, 0.16 * S, 0.24 * S, 0.24 * S);
  for (let i = 0; i < 140; i++) {
    const x = hash(i * 9.3) * S;
    const y = hash(i * 4.9) * S;
    c.fillStyle = i % 3 ? '#1B1B1B' : '#B8B2A2';
    c.fillRect(x, y, 10 + (i % 4) * 4, 6);
  }
  // mounting holes
  for (const [x, y] of [
    [0.04, 0.04],
    [0.96, 0.04],
    [0.04, 0.96],
    [0.96, 0.96],
    [0.5, 0.96],
  ]) {
    c.fillStyle = '#C9A55A';
    c.beginPath();
    c.arc(x * S, y * S, 14, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#05080A';
    c.beginPath();
    c.arc(x * S, y * S, 7, 0, Math.PI * 2);
    c.fill();
  }
  return { map: canvasTex(cv), emissive: canvasTex(ce, false) };
}

function bandTexture(word: string) {
  const W = 2048;
  const H = 160;
  const [cv, c] = canvas(W, H);
  c.fillStyle = '#F1E6CE';
  c.fillRect(0, 0, W, H);
  // perforated edges and two rules
  c.fillStyle = '#17110A';
  c.fillRect(0, 14, W, 4);
  c.fillRect(0, H - 18, W, 4);
  for (let x = 6; x < W; x += 16) {
    c.beginPath();
    c.arc(x, 6, 2.4, 0, Math.PI * 2);
    c.arc(x, H - 6, 2.4, 0, Math.PI * 2);
    c.fill();
  }
  // the word, repeated with a star between (fitted into each cell)
  const n = 6;
  const cell = W / n;
  c.font = '800 96px "Big Shoulders Display"';
  for (let i = 0; i < n; i++) {
    const s = `${word.toUpperCase()}`;
    let size = 96;
    c.font = `800 ${size}px "Big Shoulders Display"`;
    while (c.measureText(s).width > cell * 0.62 && size > 20) {
      size -= 2;
      c.font = `800 ${size}px "Big Shoulders Display"`;
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(s, cell * (i + 0.5), H / 2 + 4);
    c.beginPath();
    const sx = cell * (i + 1);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = k % 2 ? 9 : 22;
      const px = sx + Math.cos(a) * rr;
      const py = H / 2 + Math.sin(a) * rr;
      if (k) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    c.closePath();
    c.fill();
  }
  const t = canvasTex(cv);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** a coil spring along +y, unit length (scaled by the caller) */
function springGeo(r: number, wire: number, turns: number) {
  const pts: THREE.Vector3[] = [];
  const N = turns * 24;
  for (let i = 0; i <= N; i++) {
    const a = (i / 24) * Math.PI * 2;
    pts.push(V(Math.cos(a) * r, i / N, Math.sin(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N * 2, wire, 6, false);
}

// ---------------------------------------------------------------- the hero
export class Computer {
  readonly caseRoot = new THREE.Group();
  readonly binRoot = new THREE.Group();
  readonly partsRoot = new THREE.Group();
  readonly ready: Promise<void>;
  private parts = new Map<PartId, Part>();
  private tags = new Map<PartId, { plate: Plate; hook: THREE.Vector3; root: THREE.Group; swing: THREE.Group; tag: THREE.Group; inLim: number; rest: number }>();
  private boardMat!: THREE.MeshStandardMaterial;
  private boardU = { uMind: { value: 0 }, uTime: { value: 0 } };
  private chips: THREE.MeshPhysicalMaterial[] = [];
  private chipMeshes: THREE.Mesh[] = [];
  private socketGlow!: THREE.MeshBasicMaterial;
  private innerLight!: THREE.PointLight;
  private caseLight!: THREE.PointLight;
  private panel!: THREE.Group;
  private panelMat!: THREE.MeshPhysicalMaterial;
  private panelSolid: THREE.Material[] = [];
  private band!: THREE.Mesh;
  private bandU = { uWrap: { value: 0 } };
  private anchors = new Map<string, { obj: THREE.Object3D; p: THREE.Vector3 }>();
  private exhibitPlate?: Plate;
  /** X-RAY: each case mesh's normal material and its density material */
  private xr: { mesh: THREE.Mesh; normal: THREE.Material | THREE.Material[]; xray: THREE.ShaderMaterial }[] = [];
  private xrayOn = false;
  private xrChip = new Map<THREE.Mesh, number>();

  constructor(readonly env: THREE.Texture, readonly o: ComputerOpts) {
    this.buildCase();
    this.buildBin();
    this.buildParts();
    this.buildPanel();
    this.ready = (async () => {
      await plateFonts();
      this.buildBand();
      this.buildTags();
    })();
  }

  // ---------------------------------------------------------------- build
  private buildCase() {
    const env = this.env;
    const R = this.caseRoot;
    const steel = new THREE.MeshPhysicalMaterial({ color: 0x22252a, metalness: 0.55, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.3, envMap: env, envMapIntensity: 0.9 });
    const steelIn = new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.4, roughness: 0.6, envMap: env, envMapIntensity: 0.5 });
    const alu = new THREE.MeshStandardMaterial({ color: 0xa9adb3, metalness: 1, roughness: 0.32, envMap: env, envMapIntensity: 1 });
    const { d, h, w, wall } = PC;
    // shell
    box(d, wall, w, steel, 0, wall / 2, 0, R); // floor
    box(d, wall, w, steel, 0, h - wall / 2, 0, R); // roof
    box(d, h, wall, steelIn, 0, h / 2, -w / 2 + wall / 2, R); // motherboard tray (far side)
    box(wall, h, w, steel, -d / 2 + wall / 2, h / 2, 0, R); // back panel
    // the front: a brushed aluminium fascia with a power button and a speaker grille
    const front = box(0.014, h, w + 0.006, alu, d / 2 + 0.006, h / 2, 0, R);
    front.name = 'front';
    const btn = cyl(0.009, 0.009, 0.006, chrome(env), 24);
    btn.rotation.z = Math.PI / 2;
    btn.position.set(d / 2 + 0.014, h - 0.05, 0);
    R.add(btn);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0014, 8, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(QZ.cherenkov).multiplyScalar(2.2) }));
    ring.rotation.y = Math.PI / 2;
    ring.position.set(d / 2 + 0.0135, h - 0.05, 0);
    R.add(ring);
    // roof vents (slots)
    for (let i = 0; i < 9; i++) box(0.012, 0.002, w * 0.6, new THREE.MeshBasicMaterial({ color: 0x000000 }), -0.1 + i * 0.022, h + 0.0002, 0, R);
    // back panel I/O: slot covers and an exhaust fan grille
    const dark = new THREE.MeshStandardMaterial({ color: 0x0a0b0c, roughness: 0.7, metalness: 0.2, envMap: env, envMapIntensity: 0.3 });
    for (let i = 0; i < 4; i++) box(0.003, 0.012, w * 0.7, dark, -d / 2 - 0.0005, 0.14 - i * 0.02, -0.01, R);
    const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.004, 8, 40), chrome(env, { roughness: 0.3 }));
    fanRing.rotation.y = Math.PI / 2;
    fanRing.position.set(-d / 2 + 0.006, h - 0.1, 0);
    R.add(fanRing);
    // the inside of the front fascia (behind the drives and speakers)
    box(0.004, h - 0.01, w - 0.01, steelIn, d / 2 - 0.004, h / 2, 0, R);
    // power supply, bottom back
    const psu = box(0.15, 0.085, 0.15, new THREE.MeshStandardMaterial({ color: 0x1b1d20, metalness: 0.6, roughness: 0.35, envMap: env, envMapIntensity: 0.8 }), -d / 2 + 0.08, 0.047, -0.01, R);
    psu.name = 'psu';
    // inside the power supply (hidden by its box; only the X-ray shows them): a toroidal transformer,
    // three capacitors, a finned heatsink; and the exhaust fan's blades behind the back grille
    const inner = new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.95, roughness: 0.5, envMap: env, envMapIntensity: 0.2 });
    const tor = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.011, 12, 28), inner);
    tor.position.set(-d / 2 + 0.05, 0.05, -0.01);
    R.add(tor);
    for (let i = 0; i < 3; i++) {
      const cap = cyl(0.008, 0.008, 0.035, inner, 14);
      cap.position.set(-d / 2 + 0.095 + i * 0.019, 0.04, 0.03);
      R.add(cap);
    }
    for (let i = 0; i < 6; i++) box(0.002, 0.05, 0.06, inner, -d / 2 + 0.11 + i * 0.006, 0.05, -0.03, R);
    const fanHub = cyl(0.014, 0.014, 0.012, inner, 16);
    fanHub.rotation.z = Math.PI / 2;
    fanHub.position.set(-d / 2 + 0.012, h - 0.1, 0);
    R.add(fanHub);
    for (let i = 0; i < 7; i++) {
      const bl = box(0.003, 0.034, 0.014, inner, 0, 0, 0);
      const a = (i / 7) * Math.PI * 2;
      bl.position.set(-d / 2 + 0.012, h - 0.1 + Math.sin(a) * 0.025, Math.cos(a) * 0.025);
      bl.rotation.x = a + 0.4;
      R.add(bl);
    }
    for (let i = 0; i < 6; i++) box(0.13, 0.003, 0.0025, chrome(env, { roughness: 0.25 }), -d / 2 + 0.08, 0.02 + i * 0.012, 0.066, R);
    // motherboard
    const tex = pcbTextures();
    this.boardMat = new THREE.MeshStandardMaterial({ map: tex.map, emissiveMap: tex.emissive, emissive: new THREE.Color(QZ.cherenkov), emissiveIntensity: 1, roughness: 0.55, metalness: 0.2, envMap: env, envMapIntensity: 0.5 });
    const U = this.boardU;
    this.boardMat.onBeforeCompile = (sh) => {
      sh.uniforms.uMind = U.uMind;
      sh.uniforms.uTime = U.uTime;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uMind; uniform float uTime;')
        .replace(
          '#include <emissivemap_fragment>',
          /* glsl */ `
          #ifdef USE_EMISSIVEMAP
            vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
            float dd = distance(vEmissiveMapUv, vec2(0.45, 0.72));
            float pulse = pow(0.5 + 0.5 * sin(dd * 46.0 - uTime * 9.0), 6.0);
            totalEmissiveRadiance *= emissiveColor.rgb * uMind * (0.25 + 2.6 * pulse) * (1.2 - dd);
          #endif`,
        );
    };
    const MB = { w: 0.3, h: 0.3, x: -0.045, y: 0.27 };
    const board = new THREE.Mesh(new THREE.PlaneGeometry(MB.w, MB.h), this.boardMat);
    board.position.set(MB.x, MB.y, -w / 2 + wall + 0.006);
    R.add(board);
    // standoffs and screws (bright dots in the X-ray)
    for (const [u, v] of [
      [0.04, 0.04],
      [0.96, 0.04],
      [0.04, 0.96],
      [0.96, 0.96],
      [0.5, 0.96],
    ]) {
      const sc = cyl(0.0035, 0.0035, 0.006, chrome(env, { roughness: 0.3 }), 10);
      sc.rotation.x = Math.PI / 2;
      sc.position.set(MB.x + (u - 0.5) * MB.w, MB.y + (0.5 - v) * MB.h, -w / 2 + wall + 0.009);
      R.add(sc);
    }
    // the processor socket (glows from its edge) and a low chrome heatsink
    const sx = MB.x + MB.w * (0.45 - 0.5);
    const sy = MB.y + MB.h * (0.72 - 0.5);
    const sz = board.position.z;
    this.socketGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(QZ.cherenkov), toneMapped: false });
    const sock = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.066, 0.004), this.socketGlow);
    sock.position.set(sx, sy, sz + 0.002);
    R.add(sock);
    const sink = new THREE.Group();
    const finMat = chrome(env, { roughness: 0.18 });
    box(0.06, 0.06, 0.008, finMat, 0, 0, 0.006, sink);
    for (let i = 0; i < 11; i++) box(0.058, 0.0016, 0.04, finMat, 0, -0.026 + i * 0.0052, 0.03, sink);
    for (const yy of [-0.012, 0.012]) {
      const pipe = cyl(0.0035, 0.0035, 0.07, new THREE.MeshStandardMaterial({ color: 0xc27a45, metalness: 1, roughness: 0.25, envMap: env }), 12);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(0.024, yy, 0.03);
      sink.add(pipe);
    }
    sink.position.set(sx, sy, sz);
    R.add(sink);
    this.anchor('cpu', R, V(sx, sy, sz + 0.05));
    // the four memory sticks, standing out of the board to the right of the socket; 8 chips each,
    // on the side facing the case front (+x)
    const pcbGreen = new THREE.MeshStandardMaterial({ color: 0x0f3b2c, roughness: 0.5, metalness: 0.1, envMap: env, envMapIntensity: 0.5 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8b048, metalness: 1, roughness: 0.25, envMap: env });
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5, envMap: env, envMapIntensity: 0.3 });
    const RAM = { x0: sx + 0.06, dx: 0.012, y: sy - 0.01, len: 0.133, out: 0.034 };
    const chipGeo = new THREE.BoxGeometry(0.0025, 0.0105, 0.0105);
    for (let s = 0; s < 4; s++) {
      const x = RAM.x0 + s * RAM.dx;
      box(0.007, RAM.len + 0.012, 0.008, slotMat, x, RAM.y, sz + 0.004, R);
      box(0.0012, RAM.len, RAM.out, pcbGreen, x, RAM.y, sz + 0.008 + RAM.out / 2, R);
      box(0.0014, RAM.len * 0.96, 0.003, gold, x, RAM.y, sz + 0.009, R);
      for (let k = 0; k < 8; k++) {
        const m = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0d, roughness: 0.3, metalness: 0, clearcoat: 0.6, envMap: env, envMapIntensity: 0.7, emissive: new THREE.Color(QZ.cherenkov), emissiveIntensity: 0 });
        const chip = new THREE.Mesh(chipGeo, m);
        chip.position.set(x + 0.0019, RAM.y - RAM.len / 2 + 0.01 + k * (RAM.len - 0.02) / 7, sz + 0.008 + RAM.out * 0.58);
        R.add(chip);
        this.chips.push(m);
        this.chipMeshes.push(chip);
      }
    }
    this.anchor('ram', R, V(RAM.x0 + RAM.dx * 1.5, RAM.y, sz + 0.03));
    this.anchor('chips', R, V(RAM.x0 + RAM.dx * 1.5, RAM.y, sz + 0.03));
    // empty sockets the parts leave behind (dark slots): the PCIe slot (Wi-Fi), the drive cage
    box(0.09, 0.008, 0.01, slotMat, MB.x - 0.04, MB.y - 0.06, sz + 0.005, R);
    this.anchor('wifiSlot', R, V(MB.x - 0.04, MB.y - 0.045, sz + 0.03));
    // drive cage (front bottom): two rails
    const cage = new THREE.MeshStandardMaterial({ color: 0x2b2e33, metalness: 0.7, roughness: 0.4, envMap: env });
    for (const zz of [-0.075, 0.075]) box(0.16, 0.13, 0.003, cage, d / 2 - 0.1, 0.1, zz, R);
    for (const yy of [0.045, 0.085, 0.125]) box(0.16, 0.003, 0.15, cage, d / 2 - 0.1, yy, 0, R);
    this.anchor('hddSlot', R, V(d / 2 - 0.1, 0.1, 0.06));
    // speaker bracket (front top) and mic board (top middle)
    box(0.004, 0.13, 0.15, cage, d / 2 - 0.035, h - 0.13, 0, R);
    this.anchor('spkSlot', R, V(d / 2 - 0.03, h - 0.13, 0.05));
    box(0.08, 0.004, 0.06, pcbGreen, 0.02, h - 0.012, 0.02, R);
    this.anchor('micSlot', R, V(0.02, h - 0.03, 0.04));
    // cables: a few soft loops (sleeved) from the power supply up the tray
    const sleeve = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.85, envMap: env, envMapIntensity: 0.2 });
    for (let k = 0; k < 3; k++) {
      const curve = new THREE.CatmullRomCurve3([V(-d / 2 + 0.12, 0.09, 0.02 - k * 0.012), V(-0.05, 0.12 + k * 0.01, 0.0), V(0.05, 0.2 + k * 0.02, -0.04), V(MB.x + 0.12, MB.y + 0.12, sz + 0.012)]);
      R.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.0045, 8, false), sleeve));
    }
    this.anchor('caseCentre', R, V(0, h / 2, 0));
    this.anchor('caseTop', R, V(0, h + 0.02, 0));
    this.anchor('vent', R, V(-d / 2 - 0.01, h - 0.1, 0));
    // the blue light of the mind, inside
    this.innerLight = new THREE.PointLight(new THREE.Color(QZ.cherenkov), 0, 0.9, 1.6);
    this.innerLight.position.set(sx + 0.03, sy - 0.02, sz + 0.07);
    R.add(this.innerLight);
    // a small exhibit lamp inside the case (as museum cases have), lighting the parts before they go
    this.caseLight = new THREE.PointLight(0xfff1e0, 0, 0.7, 1.6);
    this.caseLight.position.set(0.06, h - 0.07, 0.07);
    R.add(this.caseLight);
    // rubber feet
    for (const [x, z] of [
      [-0.17, -0.08],
      [0.17, -0.08],
      [-0.17, 0.08],
      [0.17, 0.08],
    ]) {
      const f = cyl(0.012, 0.014, 0.008, dark, 16);
      f.position.set(x, -0.004, z);
      R.add(f);
    }
    R.traverse((o) => ((o as THREE.Mesh).castShadow = (o as THREE.Mesh).receiveShadow = true));
    this.innerLight.castShadow = false;
  }

  private buildBin() {
    const env = this.env;
    const R = this.binRoot;
    const wireMat = chrome(env, { roughness: 0.32, env: 0.6 });
    const { w, d, h, standH, wire } = BIN;
    const geos: THREE.BufferGeometry[] = [];
    const rod = (a: THREE.Vector3, b: THREE.Vector3, r = wire) => {
      const len = a.distanceTo(b);
      const g = new THREE.CylinderGeometry(r, r, len, 6);
      const m = new THREE.Matrix4().lookAt(a, b, V(0, 1, 0));
      g.rotateX(Math.PI / 2);
      g.applyMatrix4(m);
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      geos.push(g);
    };
    const y0 = standH;
    const y1 = standH + h;
    // verticals around the sides
    const n = 30;
    for (let i = 0; i <= n; i++) {
      const x = -w / 2 + (i / n) * w;
      rod(V(x, y0, d / 2), V(x, y1, d / 2));
      rod(V(x, y0, -d / 2), V(x, y1, -d / 2));
    }
    for (let i = 0; i <= 9; i++) {
      const z = -d / 2 + (i / 9) * d;
      rod(V(-w / 2, y0, z), V(-w / 2, y1, z));
      rod(V(w / 2, y0, z), V(w / 2, y1, z));
    }
    // horizontal hoops (top rim thicker)
    for (const [yy, r] of [
      [y0, wire],
      [y0 + h * 0.5, wire],
      [y1, wire * 2.2],
    ] as const) {
      rod(V(-w / 2, yy, d / 2), V(w / 2, yy, d / 2), r);
      rod(V(-w / 2, yy, -d / 2), V(w / 2, yy, -d / 2), r);
      rod(V(-w / 2, yy, -d / 2), V(-w / 2, yy, d / 2), r);
      rod(V(w / 2, yy, -d / 2), V(w / 2, yy, d / 2), r);
    }
    // base grid
    for (let i = 0; i <= n; i++) rod(V(-w / 2 + (i / n) * w, y0, -d / 2), V(-w / 2 + (i / n) * w, y0, d / 2));
    for (let i = 0; i <= 6; i++) rod(V(-w / 2, y0, -d / 2 + (i / 6) * d), V(w / 2, y0, -d / 2 + (i / 6) * d));
    // the tag rail along the front, just below the rim, on standoffs at its ends and middle (TAG_HANG.railOut proud)
    rod(V(-w / 2, y1 - 0.012, d / 2 + TAG_HANG.railOut), V(w / 2, y1 - 0.012, d / 2 + TAG_HANG.railOut), wire * 2);
    for (const x of [-w / 2, 0, w / 2]) rod(V(x, y1 - 0.012, d / 2), V(x, y1 - 0.012, d / 2 + TAG_HANG.railOut), wire * 1.6);
    const basket = new THREE.Mesh(mergeGeometries(geos), wireMat);
    basket.castShadow = true;
    R.add(basket);
    // the stand: a chrome column on a lacquered round foot
    const col = cyl(0.014, 0.014, standH, chrome(env, { roughness: 0.1 }), 20);
    col.position.y = standH / 2;
    R.add(col);
    const yoke = box(w * 0.5, 0.01, 0.03, chrome(env), 0, y0 - 0.006, 0, R);
    yoke.castShadow = true;
    const foot = cyl(0.13, 0.15, 0.03, lacquer(QZ.turquoiseDeep, env), 40);
    foot.position.y = 0.015;
    R.add(foot);
    const footRim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.006, 8, 48), brass(env));
    footRim.rotation.x = Math.PI / 2;
    footRim.position.y = 0.03;
    R.add(footRim);
    this.anchor('binCentre', R, V(0, y0 + h * 0.5, 0));
    this.anchor('binFront', R, V(0, y0 + h * 0.5, d / 2 + 0.02));
  }

  private buildParts() {
    const env = this.env;
    const { d, h, w } = PC;
    const sz = -w / 2 + PC.wall + 0.006;
    const springMat = chrome(env, { roughness: 0.2 });
    const sGeo = springGeo(0.008, 0.0013, 7);
    const pcbBlue = new THREE.MeshStandardMaterial({ color: 0x14325a, roughness: 0.45, metalness: 0.15, envMap: env, envMapIntensity: 0.6 });
    const shield = new THREE.MeshStandardMaterial({ color: 0xbfc4c9, metalness: 1, roughness: 0.3, envMap: env });
    const rubber = new THREE.MeshPhysicalMaterial({ color: 0x0d0d0f, roughness: 0.6, clearcoat: 0.2, envMap: env, envMapIntensity: 0.4 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8b048, metalness: 1, roughness: 0.25, envMap: env });
    const alu = new THREE.MeshStandardMaterial({ color: 0xb9bdc3, metalness: 1, roughness: 0.28, envMap: env });
    const label = new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.7, envMap: env, envMapIntensity: 0.3 });
    const platter = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.06, envMap: env, envMapIntensity: 1.3 });

    const mk = (id: PartId, obj: THREE.Group, homePos: THREE.Vector3, homeQuat: THREE.Quaternion, out: THREE.Vector3, landPos: THREE.Vector3, landQuat: THREE.Quaternion, springPos: THREE.Vector3, springDir: THREE.Vector3, spin: THREE.Vector3) => {
      obj.traverse((o) => ((o as THREE.Mesh).castShadow = true));
      this.partsRoot.add(obj);
      const spring = new THREE.Mesh(sGeo, springMat);
      spring.visible = false;
      this.caseRoot.add(spring);
      this.parts.set(id, { id, obj, homePos, homeQuat, out: out.normalize(), landPos, landQuat, spring, springPos, springDir: springDir.normalize(), t0: this.o.eject[id], spin });
    };
    // where a part rests (REST): its pose, and the height that puts its lowest point on the floor wires' top
    const floorTop = BIN.standH + BIN.wire;
    const restQ = (id: 'wifi' | 'mic' | 'spk' | 'hdd1') => Q(REST[id].rot[0], REST[id].rot[1], REST[id].rot[2]);
    const seat = (obj: THREE.Group, q: THREE.Quaternion, x: number, z: number) => {
      obj.quaternion.copy(q);
      obj.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(obj, true);
      obj.quaternion.identity();
      return V(x, floorTop - b.min.y, z);
    };

    // WI-FI: the card (blue board, a shielded chip, gold fingers) on its steel bracket, two rubber antennas
    {
      const g = new THREE.Group();
      box(0.11, 0.045, 0.0014, pcbBlue, 0, 0, 0, g);
      box(0.03, 0.024, 0.004, shield, 0.01, 0.004, 0.002, g);
      box(0.045, 0.006, 0.0016, gold, 0.012, -0.022, 0, g);
      box(0.003, 0.07, 0.018, alu, -0.057, 0.008, 0.004, g); // bracket
      for (const yy of [-0.008, 0.022]) {
        const a = new THREE.Group();
        const base = cyl(0.005, 0.005, 0.012, alu, 12);
        base.rotation.z = Math.PI / 2;
        base.position.x = -0.064;
        a.add(base);
        const ant = cyl(0.0035, 0.0055, 0.11, rubber, 12);
        ant.position.set(-0.07, 0.055, 0);
        a.add(ant);
        a.position.y = yy;
        g.add(a);
      }
      // the card stands out of the board along +z, its length along x; the antennas point up out of the back
      // at rest: chip-down, tipped about its width (its local y) onto the bracket's edge and the card's far end
      const q = restQ('wifi').multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), REST.wifi.tip));
      mk('wifi', g, V(-d / 2 + 0.085, 0.27 - 0.07, sz + 0.03), Q(0, 0, 0), V(0.1, 0.25, 1), seat(g, q, REST.wifi.x, REST.wifi.z), q, V(-0.085, 0.225, sz + 0.002), V(0, 0, 1), V(5, 9, 3));
    }
    // MICROPHONES: two capsules with mesh faces on a tiny board, a lead
    {
      const g = new THREE.Group();
      box(0.05, 0.022, 0.003, pcbBlue, 0, 0, 0, g);
      for (const xx of [-0.014, 0.014]) {
        const cap = cyl(0.0085, 0.0085, 0.022, alu, 20);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(xx, 0, 0.012);
        g.add(cap);
        const mesh = cyl(0.0078, 0.0078, 0.002, new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.8, roughness: 0.6, envMap: env }), 20);
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set(xx, 0, 0.024);
        g.add(mesh);
      }
      const q = restQ('mic');
      mk('mic', g, V(0.02, h - 0.03, 0.035), Q(-0.2, 0, 0), V(0.3, 0.4, 1), seat(g, q, REST.mic.x, REST.mic.z), q, V(0.02, h - 0.012, 0.02), V(0, -1, 0.4), V(7, 4, 6));
    }
    // SPEAKERS: two drivers (chrome basket, black cone, dust cap, magnet) on one plate
    {
      const g = new THREE.Group();
      box(0.004, 0.125, 0.07, alu, -0.002, 0, 0, g);
      for (const yy of [-0.032, 0.032]) {
        const spk = new THREE.Group();
        const basket = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.003, 8, 32), chrome(env, { roughness: 0.2 }));
        spk.add(basket);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.012, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.85, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.2 }));
        cone.rotation.x = -Math.PI / 2;
        cone.position.z = -0.004;
        spk.add(cone);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.008, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x1c1c1c, roughness: 0.3, clearcoat: 1, envMap: env }));
        cap.rotation.x = Math.PI / 2;
        cap.position.z = -0.006;
        spk.add(cap);
        const mag = cyl(0.014, 0.014, 0.012, new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.9, roughness: 0.4, envMap: env }), 20);
        mag.rotation.x = Math.PI / 2;
        mag.position.z = -0.016;
        spk.add(mag);
        spk.rotation.y = Math.PI / 2;
        spk.position.set(0.012, yy, 0);
        g.add(spk);
      }
      // facing +x on the case? we want the cones visible from the open side: turn the plate to face +z
      const q = restQ('spk');
      mk('spk', g, V(d / 2 - 0.05, h - 0.13, 0.0), Q(0, -Math.PI / 2, 0), V(-0.2, 0.3, 1), seat(g, q, REST.spk.x, REST.spk.z), q, V(d / 2 - 0.036, h - 0.13, 0.0), V(-1, 0, 0.3), V(4, 6, 8));
    }
    // DRIVES: two 3.5" hard drives; the top one is a museum cut-away (lid off: platter, arm)
    const driveAlu = new THREE.MeshStandardMaterial({ color: 0xc4c8ce, metalness: 0.55, roughness: 0.34, envMap: env, envMapIntensity: 0.9 });
    const hdd = (cut: boolean) => {
      const g = new THREE.Group();
      box(0.147, 0.022, 0.102, driveAlu, 0, 0, 0, g);
      if (cut) {
        const p = cyl(0.045, 0.045, 0.002, platter, 48);
        p.position.set(0.02, 0.012, 0);
        g.add(p);
        const hub = cyl(0.012, 0.012, 0.005, chrome(env), 24);
        hub.position.set(0.02, 0.014, 0);
        g.add(hub);
        const armG = new THREE.Group();
        box(0.06, 0.003, 0.008, new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 1, roughness: 0.3, envMap: env }), 0.03, 0, 0, armG);
        armG.position.set(-0.05, 0.016, 0.035);
        armG.rotation.y = -0.6;
        g.add(armG);
      } else {
        box(0.09, 0.0006, 0.07, label, -0.01, 0.0113, 0, g);
      }
      box(0.04, 0.008, 0.004, new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5 }), -0.06, -0.006, 0.051, g); // connector
      return g;
    };
    const h1 = hdd(true);
    const q1 = restQ('hdd1');
    mk('hdd1', h1, V(d / 2 - 0.1, 0.1, 0.03), Q(0, 0, 0), V(0.2, 0.25, 1), seat(h1, q1, REST.hdd1.x, REST.hdd1.z), q1, V(d / 2 - 0.1, 0.1, -0.04), V(0, 0, 1), V(2, 6, 1.5));
    // the second drive stands on its long edge against the right-hand wall's wires: turned end for end (its connector
    // to the top), tipped up from flat by 90 deg less the lean (its top toward -z), then turned a quarter so the top
    // leans to +x; the outer face's top edge rests on the wires
    const h2 = hdd(false);
    const q2 = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2).multiply(Q(Math.PI / 2 - REST.hdd2.lean, Math.PI, 0));
    const p2 = seat(h2, q2, 0, REST.hdd2.z);
    h2.quaternion.copy(q2);
    h2.updateMatrixWorld(true);
    p2.x = BIN.w / 2 - BIN.wire - new THREE.Box3().setFromObject(h2, true).max.x;
    h2.quaternion.identity();
    mk('hdd2', h2, V(d / 2 - 0.1, 0.062, 0.03), Q(0, 0, 0), V(0.15, 0.2, 1), p2, q2, V(d / 2 - 0.1, 0.062, -0.04), V(0, 0, 1), V(-2, -5, 2));
  }

  private buildPanel() {
    const env = this.env;
    const { d, h, w } = PC;
    const g = new THREE.Group();
    this.panelMat = new THREE.MeshPhysicalMaterial({ color: 0x23262b, metalness: 0.55, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25, envMap: env, envMapIntensity: 0.9, transparent: true, opacity: 1 });
    const p = new THREE.Mesh(new THREE.BoxGeometry(d - 0.002, h - 0.004, 0.004), this.panelMat);
    g.add(p);
    // a vent grille near the top back, and two thumbscrews
    const slot = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.6, transparent: true });
    for (let i = 0; i < 7; i++) {
      const s = box(0.1, 0.004, 0.0012, slot, -d / 2 + 0.08, h / 2 - 0.05 - i * 0.012, 0.0026, g);
      s.renderOrder = 3;
    }
    for (const yy of [-h / 2 + 0.03, h / 2 - 0.03]) {
      const sc = cyl(0.007, 0.007, 0.006, chrome(env, { roughness: 0.2 }), 16);
      sc.rotation.x = Math.PI / 2;
      sc.position.set(-d / 2 + 0.012, yy, 0.004);
      g.add(sc);
      this.panelSolid.push(sc.material as THREE.Material);
    }
    this.panelSolid.push(slot);
    g.position.set(0, h / 2, w / 2 + 0.003);
    g.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    this.panel = g;
    this.caseRoot.add(g);
  }

  private buildBand() {
    // a paper band round the case at mid-height, just proud of the shell; u runs round the perimeter
    const { d, h, w } = PC;
    const hw = d / 2 + 0.016;
    const hd = w / 2 + 0.008;
    const pts = [V(-hw, 0, hd), V(hw, 0, hd), V(hw, 0, -hd), V(-hw, 0, -hd), V(-hw, 0, hd)];
    const per = (hw * 2 + hd * 2) * 2;
    const bw = 0.07;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    let acc = 0;
    let vi = 0;
    for (let s = 0; s < 4; s++) {
      const a = pts[s];
      const b = pts[s + 1];
      const L = a.distanceTo(b);
      const N = 16;
      for (let i = 0; i <= N; i++) {
        const p = a.clone().lerp(b, i / N);
        const u = (acc + (L * i) / N) / per;
        pos.push(p.x, -bw / 2, p.z, p.x, bw / 2, p.z);
        uv.push(u, 0, u, 1);
        if (i < N) idx.push(vi, vi + 2, vi + 1, vi + 1, vi + 2, vi + 3);
        vi += 2;
      }
      acc += L;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const map = bandTexture(V2.sealed);
    map.repeat.set(2, 1);
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.8, metalness: 0, envMap: this.env, envMapIntensity: 0.3, side: THREE.DoubleSide });
    const U = this.bandU;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uWrap = U.uWrap;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vU;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvU = uv.x;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWrap; varying float vU;').replace('void main() {', 'void main() {\n if (vU > uWrap) discard;');
    };
    // its outward side faces away from the case: normals from the winding; DoubleSide covers both
    this.band = new THREE.Mesh(geo, mat);
    this.band.position.y = h * 0.52;
    this.band.castShadow = true;
    this.caseRoot.add(this.band);
  }

  private buildTags() {
    const env = this.env;
    const P = V2.parts;
    const list: [PartId, string, string][] = [
      ['wifi', P.wifi.tag, P.wifi.sub],
      ['mic', P.mics.tag, P.mics.sub],
      ['spk', P.speakers.tag, P.speakers.sub],
      ['hdd1', P.drives.tag, P.drives.sub],
    ];
    const tw = 0.185;
    const th = 0.14;
    const H = TAG_HANG;
    // the rail's axis (binRoot space) and radius
    const railY = BIN.standH + BIN.h - 0.012;
    const railZ = BIN.d / 2 + H.railOut;
    const rr = BIN.wire * 2;
    const hookMat = brass(env, { roughness: 0.28 });
    list.forEach(([id, title, sub], i) => {
      const pl = plate(env, { id: `quiz/v2/tag-${id}`, title, sub, w: tw, h: th, style: 'brass', hole: true, split: 0.52, depth: H.depth });
      const hole = pl.hole!;
      // the S-hook in the rail's frame (origin on the rail's axis; y up, z out of the bin), all in its x = 0 plane:
      // a back tail, the loose top curl over the rail (its inner top resting on the rail's top), the shank down the
      // front, the bottom curl through the tag's hole
      const rc = H.curl;
      const cy = rr + H.wire - rc;
      // the tag's top edge sits H.gap under the rail; its hole's top rests on the bottom curl's wire
      const tagTop = -(rr + H.gap);
      const holeC = tagTop - (th / 2 - hole.y);
      const ys = holeC + hole.r - H.wire + H.low;
      const lowZ = rc - H.low;
      const pts: THREE.Vector3[] = [];
      const N = 18;
      pts.push(V(0, cy - H.tail, -rc));
      for (let k = 0; k <= N; k++) {
        const a = Math.PI * (1 - k / N);
        pts.push(V(0, cy + rc * Math.sin(a), rc * Math.cos(a)));
      }
      for (let k = 1; k <= 4; k++) pts.push(V(0, cy + (ys - cy) * (k / 4), rc));
      for (let k = 1; k <= N; k++) {
        const a = -(Math.PI + H.lowTip) * (k / N);
        pts.push(V(0, ys + H.low * Math.sin(a), lowZ + H.low * Math.cos(a)));
      }
      // (all of it, the tag too, pivots about the curl's contact on the rail's top: the swing group sits there)
      for (const q of pts) q.y -= rr;
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      const hook = new THREE.Mesh(new THREE.TubeGeometry(curve, 128, H.wire, 8, false), hookMat);
      const capGeo = new THREE.SphereGeometry(H.wire, 8, 6);
      for (const e of [pts[0], pts[pts.length - 1]]) {
        const cap = new THREE.Mesh(capGeo, hookMat);
        cap.position.copy(e);
        hook.add(cap);
      }
      hook.castShadow = true;
      // root: on the rail's axis (falls, hops) · swing: about the contact on the rail's top · tag: rocks about the hole's contact
      const root = new THREE.Group();
      const swing = new THREE.Group();
      swing.position.y = rr;
      root.add(swing);
      swing.add(hook);
      const tag = new THREE.Group();
      tag.position.set(0, holeC + hole.r - rr, lowZ);
      swing.add(tag);
      // the sheet's mid-plane on the bottom curl's lowest point
      pl.group.position.set(0, -hole.r - hole.y, -(hole.front + hole.back) / 2);
      tag.add(pl.group);
      const x = -BIN.w / 2 + 0.105 + i * ((BIN.w - 0.21) / 3);
      const at = V(x, railY, railZ);
      root.position.copy(at);
      root.visible = false;
      this.binRoot.add(root);
      pl.group.traverse((o) => ((o as THREE.Mesh).castShadow = true));
      // where its weight hangs (the tag's centre under the contact) and the farthest in it can swing before its back
      // bottom edge meets the front wires (both as the swing's rotation about x, bottom in)
      const rest = Math.atan2(lowZ, rr - (tagTop - th / 2));
      const zb = lowZ - (hole.front - hole.back) / 2;
      const yb = tagTop - th - rr;
      const zw = -(H.railOut - BIN.wire) + 0.001;
      let inLim = 0.5;
      for (let k = 0; k < 500; k++) {
        const al = k * 0.001;
        if (yb * Math.sin(al) + zb * Math.cos(al) <= zw) {
          inLim = al;
          break;
        }
      }
      this.tags.set(id, { plate: pl, hook: at, root, swing, tag, inLim, rest });
    });
    // the REMOVED sign: an enamel plate on two chrome posts that stand on the bin's top front rim, centred
    const signTilt = -0.12;
    const signY = BIN.standH + BIN.h + 0.06;
    const sign = plate(env, { id: 'quiz/v2/bin-sign', title: V2.bin, w: 0.24, h: 0.07, style: 'enamel' });
    // its bottom edge's mid-plane right over the rim (the tilt swings the bottom edge forward)
    const sDepth = 0.07 * 0.05;
    const botZ = -0.035 * Math.sin(signTilt) + (-sDepth / 2) * Math.cos(signTilt);
    sign.group.position.set(0, signY, BIN.d / 2 - botZ);
    sign.group.rotation.x = signTilt;
    this.binRoot.add(sign.group);
    // the posts: from the rim's top up into the sign's bottom edge, each clamped to the rim by a little chrome sleeve
    const rimTop = BIN.standH + BIN.h + BIN.wire * 2.2;
    const postTop = signY - 0.035 * Math.cos(signTilt) + 0.012;
    for (const x of [-0.09, 0.09]) {
      const post = cyl(0.002, 0.002, postTop - rimTop + 0.002, chrome(env), 8);
      post.position.set(x, (postTop + rimTop - 0.002) / 2, BIN.d / 2);
      this.binRoot.add(post);
      const sleeve = cyl(BIN.wire * 2.2 + 0.0012, BIN.wire * 2.2 + 0.0012, 0.012, chrome(env), 14);
      sleeve.rotation.z = Math.PI / 2;
      sleeve.position.set(x, BIN.standH + BIN.h, BIN.d / 2);
      this.binRoot.add(sleeve);
    }
    // the exhibit's plate on the case's floor edge, facing out
    this.exhibitPlate = plate(env, { id: 'quiz/v2/exhibit', title: V2.exhibit.title, sub: V2.exhibit.sub, w: 0.16, h: 0.055, style: 'brass', split: 0.6 });
  }

  /** the exhibit plate (the section stands it on the turntable rim) */
  get exhibit(): THREE.Group | undefined {
    return this.exhibitPlate?.group;
  }

  private anchor(name: string, obj: THREE.Object3D, p: THREE.Vector3) {
    this.anchors.set(name, { obj, p });
  }

  // ---------------------------------------------------------------- queries
  anchorWorld(name: string, out = new THREE.Vector3()) {
    const a = this.anchors.get(name);
    if (!a) return out.set(0, 0, 0);
    a.obj.updateWorldMatrix(true, false);
    return out.copy(a.p).applyMatrix4(a.obj.matrixWorld);
  }
  landT(id: PartId) {
    return this.parts.get(id)!.t0 + FLIGHT.pop + FLIGHT.fly;
  }
  partWorld(id: PartId, out = new THREE.Vector3()) {
    const p = this.parts.get(id)!;
    return out.setFromMatrixPosition(p.obj.matrixWorld);
  }
  tagWorld(id: PartId, out = new THREE.Vector3()) {
    const tg = this.tags.get(id === 'hdd2' ? 'hdd1' : id);
    if (!tg) return out.set(0, 0, 0);
    tg.plate.group.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(tg.plate.group.matrixWorld);
  }

  // ---------------------------------------------------------------- X-ray
  /**
   * Build the density materials once (after ready). An X-ray shows how much
   * matter a ray crosses: metal bright, boards and plastic faint. Every case
   * mesh gets an additive, depth-free material whose brightness is its density
   * times the path length through its skin (grazing angles cross more, so
   * sheet edges glow): overlapping parts add up like real film exposure.
   */
  private buildXray() {
    if (this.xr.length) return;
    const col = new THREE.Color(XRAY.ink);
    const mk = (density: number, map?: THREE.Texture) =>
      new THREE.ShaderMaterial({
        uniforms: { uD: { value: density }, uGlow: { value: 0 }, uCol: { value: col }, uMap: { value: map ?? null }, uHasMap: { value: map ? 1 : 0 } },
        vertexShader: /* glsl */ `
          varying vec3 vN; varying vec3 vV; varying vec2 vUv;
          void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vN = normalMatrix * normal; vUv = uv; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: /* glsl */ `
          uniform float uD, uGlow, uHasMap; uniform vec3 uCol; uniform sampler2D uMap;
          varying vec3 vN; varying vec3 vV; varying vec2 vUv;
          void main(){
            float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
            float th = ${XRAY_FACE.toFixed(3)} + ${(1 - XRAY_FACE).toFixed(3)} * pow(f, 3.0);
            float d = uD * th;
            if (uHasMap > 0.5) d = uD * (0.12 + 1.4 * texture2D(uMap, vUv).r);
            gl_FragColor = vec4(uCol * (d + uGlow), 1.0);
          }`,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        side: THREE.DoubleSide,
      });
    const chipSet = new Set(this.chipMeshes);
    this.caseRoot.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      let x: THREE.ShaderMaterial;
      const D = XRAY_DENSITY;
      if (mat === this.boardMat) x = mk(D.board, this.boardMat.emissiveMap!);
      else if (chipSet.has(m)) {
        x = mk(D.chip);
        this.xrChip.set(m, this.chipMeshes.indexOf(m));
      } else if (m === this.band) x = mk(D.band);
      else if ((mat as unknown as THREE.MeshBasicMaterial).isMeshBasicMaterial) x = mk(D.basic);
      else if ((mat.metalness ?? 0) >= 0.9) x = mk(D.metal);
      else if ((mat.metalness ?? 0) >= 0.35) x = mk(D.alloy);
      else x = mk(D.plastic);
      this.xr.push({ mesh: m, normal: m.material, xray: x });
    });
  }

  /** switch the case to its X-ray look (true) or back (false); glow per chip via update's chip() */
  setXray(on: boolean) {
    if (on === this.xrayOn) return;
    this.buildXray();
    this.xrayOn = on;
    for (const r of this.xr) {
      r.mesh.material = on ? r.xray : r.normal;
      r.mesh.castShadow = !on;
    }
    this.innerLight.visible = !on;
  }

  // ---------------------------------------------------------------- pose
  update(s: ComputerState) {
    const t = s.t;
    this.caseRoot.updateWorldMatrix(true, true);
    this.binRoot.updateWorldMatrix(true, true);
    const caseM = this.caseRoot.matrixWorld;
    const binM = this.binRoot.matrixWorld;
    const caseQ = new THREE.Quaternion().setFromRotationMatrix(caseM);
    const binQ = new THREE.Quaternion().setFromRotationMatrix(binM);
    const caseS = new THREE.Vector3().setFromMatrixScale(caseM);
    // ---- the parts
    for (const p of this.parts.values()) {
      const tPop = p.t0;
      const tGo = p.t0 + FLIGHT.pop;
      const tLand = tGo + FLIGHT.fly;
      const home = p.homePos.clone().applyMatrix4(caseM);
      const homeQ = caseQ.clone().multiply(p.homeQuat);
      const land = p.landPos.clone().applyMatrix4(binM);
      const landQ = binQ.clone().multiply(p.landQuat);
      const pos = new THREE.Vector3();
      const q = new THREE.Quaternion();
      if (t < tPop) {
        pos.copy(home);
        q.copy(homeQ);
      } else if (t < tGo) {
        // the spring compresses then fires: a little tremble out along its axis
        const u = seg(t, tPop, tGo);
        const outW = p.out.clone().transformDirection(caseM);
        pos.copy(home).addScaledVector(outW, 0.006 * Math.sin(u * Math.PI) + 0.002 * Math.sin(u * 60));
        q.copy(homeQ);
      } else if (t < tLand) {
        const u = seg(t, tGo, tLand);
        // leave along the eject direction first, then arc to the bin
        const outW = p.out.clone().transformDirection(caseM).multiplyScalar(0.07 * caseS.x);
        const kick = home.clone().add(outW);
        const ue = 1 - Math.pow(1 - u, 1.6);
        const a = home.clone().lerp(kick, smooth(seg(u, 0, 0.25)));
        arc(a, land, ue, FLIGHT.lift * (1 - ue * 0.2), undefined, pos);
        // tumble
        const sp = p.spin.clone().multiplyScalar(u * 0.5);
        const tumble = new THREE.Quaternion().setFromEuler(new THREE.Euler(sp.x, sp.y, sp.z));
        q.copy(homeQ).slerp(landQ, smooth(seg(u, 0.55, 1))).multiply(tumble.slerp(new THREE.Quaternion(), smooth(seg(u, 0.6, 1))));
      } else {
        // land and settle: a small bounce
        const b = Math.max(0, wobble(t, tLand, 6, 0.09)) * 0.012;
        pos.copy(land);
        pos.y += b;
        q.copy(landQ);
      }
      p.obj.position.copy(pos);
      p.obj.quaternion.copy(q);
      p.obj.scale.copy(caseS);
      // the spring: out of the empty socket from the pop, boinging
      if (t >= tPop) {
        p.spring.visible = true;
        const ext = clamp01(springStep(t, tPop, 7, 0.35));
        const boing = 1 + 0.35 * wobble(t, tGo, 5, 0.35);
        p.spring.position.copy(p.springPos);
        p.spring.quaternion.setFromUnitVectors(V(0, 1, 0), p.springDir);
        const tilt = 0.25 * wobble(t, tGo, 3.2, 0.5);
        p.spring.rotateZ(tilt);
        p.spring.scale.set(1, Math.max(0.004, 0.045 * ext * boing), 1);
      } else p.spring.visible = false;
    }
    // ---- each tag and its S-hook fall from the flies and catch on the rail after its part lands (TAG_HANG)
    const TH = TAG_HANG;
    const fallT = Math.sqrt((2 * TH.fall) / G);
    for (const [id, tg] of this.tags) {
      const tCatch = this.landT(id) + FLIGHT.tagLag + FLIGHT.tagDrop;
      if (t < tCatch - fallT) {
        tg.root.visible = false;
        continue;
      }
      tg.root.visible = true;
      tg.root.position.copy(tg.hook);
      tg.swing.rotation.set(0, 0, 0);
      tg.tag.rotation.set(0, 0, 0);
      if (t < tCatch) {
        const dt = tCatch - t;
        tg.root.position.y += 0.5 * G * dt * dt;
        continue;
      }
      const x = t - tCatch;
      // one small hop off the rail as the hook bites
      if (x < TH.hopT) tg.root.position.y += TH.hop * Math.sin((Math.PI * x) / TH.hopT);
      // the swing about the curl's contact: from hanging plumb (as it fell) in to where its weight hangs, overshooting a
      // little; it can't pass the bin's front wires (it would rest against them)
      let th = tg.rest * (1 - Math.exp(-x / TH.swingTau) * Math.cos(2 * Math.PI * TH.swingHz * x));
      if (th > tg.inLim) th = tg.inLim;
      tg.swing.rotation.x = th;
      // the tag rocks a little on the hook, its hole's contact the pivot
      const sgn = hash(id.length + 3) > 0.5 ? 1 : -1;
      tg.tag.rotation.z = sgn * TH.sway * Math.exp(-x / TH.swayTau) * Math.sin(2 * Math.PI * TH.swayHz * x);
    }
    // ---- the mind
    const mind = s.mind ?? 0;
    this.boardU.uMind.value = mind * 1.6;
    this.boardU.uTime.value = t;
    this.socketGlow.color.set(QZ.cherenkov).multiplyScalar(0.05 + mind * 5 * (0.75 + 0.25 * Math.sin(t * 7)));
    this.innerLight.intensity = mind * 0.16 * caseS.x * caseS.x;
    this.caseLight.intensity = (s.lamp ?? 0) * 0.12 * caseS.x * caseS.x;
    this.caseLight.visible = !this.xrayOn;
    this.innerLight.distance = 0.9 * caseS.x;
    for (let i = 0; i < this.chips.length; i++) {
      const base = mind * (0.6 + 0.4 * Math.sin(t * 5 + i * 1.7));
      const extra = s.chip ? s.chip(i) : 0;
      this.chips[i].emissiveIntensity = base * 1.4 + extra * 9;
    }
    if (this.xrayOn)
      for (const [m, i] of this.xrChip) ((m.material as THREE.ShaderMaterial).uniforms.uGlow.value = (s.chip ? s.chip(i) : 0) * 1.1 + mind * 0.06);
    // ---- the panel: away off the left (-x, +z), then slams on
    const pn = s.panel ?? 0;
    const { d, h, w } = PC;
    const shut = V(0, h / 2, w / 2 + 0.003);
    const away = V(-d * 1.6, h * 0.62, w / 2 + 0.35);
    const pu = clamp01(pn);
    this.panel.visible = pn > 0.001;
    this.panel.position.copy(away).lerp(shut, pu);
    this.panel.position.z += Math.max(0, pn - 1) * 0.02;
    this.panel.rotation.set(0, (1 - pu) * 0.9, (1 - pu) * -0.25);
    const xr = clamp01(s.xray ?? 0);
    this.panelMat.opacity = 1 - xr * 0.82;
    this.panelMat.depthWrite = xr < 0.5;
    this.panelMat.metalness = lerp(0.55, 0.1, xr);
    this.panelMat.roughness = lerp(0.4, 0.08, xr);
    this.panelMat.color.set(xr > 0 ? new THREE.Color(0x23262b).lerp(new THREE.Color(0x1a2a3a), xr) : new THREE.Color(0x23262b));
    for (const m of this.panelSolid) {
      (m as THREE.MeshStandardMaterial).transparent = true;
      (m as THREE.MeshStandardMaterial).opacity = 1 - xr * 0.6;
    }
    // ---- the band
    const seal = clamp01(s.seal ?? 0);
    this.band.visible = seal > 0.001;
    this.bandU.uWrap.value = seal * 1.002;
  }
}
