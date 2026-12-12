import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { IC } from '../songs/icecream/palette.ts';
import { candy, chrome, jelly, satin, labelTexture, fitFont, CF, applyStudioEnv } from './ic-studio.ts';
import { blockFont } from './blocktype.ts';

/**
 * EVOLUTION'S CAPSULE MACHINE (No. 05 "Ice Cream", owner builder C).
 * Verse 2: "Evolution had one job: just pass the genes along." A big glossy
 * capsule-toy machine: pink lacquer cabinet on a chrome plinth, a glass
 * globe of tumbling two-tone capsules, a chrome cap, the brand in raised
 * cream letters framed by marquee bulbs, ONE dial labelled with its one job
 * (a target arc: ON TARGET / OFF TARGET), a big chrome crank, a coin slot and
 * a chute with a mint flap. It can churn, drop a capsule, and go haywire
 * (spitting capsules everywhere, bulbs stuttering, the needle off target).
 *
 * Units: metres. Origin: the floor under the machine's centre. Front = +z.
 * The machine is 1.34 tall; the globe's centre is GACHA.globeY.
 *
 * ---------------------------------------------------------------- API
 *   const g = new Gacha({ env, text, renderer? })   (text: GachaText from copy.ts)
 *   ctx.group.add(g.group); await g.ready
 *   g.pose({ t, crank, churn, haywire, needle, lit, chase, spitT0, spitN, flap })
 *     crank    the crank's angle in TURNS (1 = a full turn; drive it from word times)
 *     churn    0..1 how hard the capsules tumble in the globe (0 = settled pile)
 *     haywire  0..1 everything goes wrong: capsules bounce wildly, bulbs stutter,
 *              the machine shudders
 *     needle   0..1 the dial's needle: 0 = rest (left stop), GACHA.onTarget = the
 *              centre of the ON TARGET arc, 1 = pinned in OFF TARGET (right stop)
 *     lit      0..1 the marquee bulbs and the brand's glow
 *     chase    marquee chase phase (bulbs light in a running pattern; pass t*k)
 *     spitT0   when the haywire spit starts (s); spitN capsules fly out of the chute
 *              in arcs, bounce on the floor (y = 0) and roll (default 0 = off)
 *     spitReach  scales the spit's forward speed (1 = flung ~3 m/s toward the audience;
 *              0.35 = they hop out and drop to the floor in front of the machine)
 *     flap     0..1 the chute's flap swings open (also driven by the spit)
 *   g.chuteMouth() -> world point at the chute's mouth (a capsule exits here, heading +z)
 *   g.anchors() -> world points { dial, crank, chute, globe, brand, tray }
 *   new Capsule({ env, top, bottom, radius? }) -> a two-tone capsule (translucent top
 *     half, glossy bottom half) you pose yourself:
 *       c.pose({ pos, quat?, open: 0..1 })  open hinges the top half back (the reveal);
 *       put the prize inside c.inner (a group at the capsule's centre)
 *   GACHA: sizes;  CAPSULE_COLORS: the capsule tops used in the globe
 */

export interface GachaText {
  /** the brand across the cabinet, e.g. 'EVOLUTION' */
  brand: string;
  /** the dial's big word(s), e.g. 'ONE JOB' */
  job: string;
  /** the dial's line under it, e.g. 'PASS THE GENES ALONG' */
  jobSub: string;
  /** the target arc labels */
  on: string;
  off: string;
  /** the coin slot's little label (optional) */
  coin?: string;
}

/** THE DIAL'S LEGEND (verse 2's dial close-up, 50.1-51.5; sweep 10 round 8). ONE JOB sat right under the needle's hub:
 *  the hub covered the top of the N and the needle at its rest stop struck through the O. The legend now sits lower
 *  on the face and a little smaller, clear of the hub and of every place the needle can stand; its line and the helix
 *  move down with it. All values are fractions of the face's width: `job` (the word's centre below the dial's centre,
 *  its widest, its largest size), `sub` (the line under it), `helix` (centre, half-width, wave height).
 *  `&diallegend=0` shows the old face. (The old: job 0.12 / 0.6 / 190 px of 1024; sub 0.24 / 0.62 / 44 px; helix 0.33 / 0.2 / 22 px.) */
export const DIAL_LEGEND = {
  job: { y: 0.215, maxW: 0.47, size: 0.186 },
  sub: { y: 0.305, maxW: 0.52, size: 0.043 },
  helix: { y: 0.37, halfW: 0.15, amp: 0.018 },
};
const DIAL_LEGEND_OLD: typeof DIAL_LEGEND = { job: { y: 0.12, maxW: 0.6, size: 190 / 1024 }, sub: { y: 0.24, maxW: 0.62, size: 44 / 1024 }, helix: { y: 0.33, halfW: 0.2, amp: 22 / 1024 } };
const LEGEND_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('diallegend') !== '0';
/** haywire: the machine's shudder, the needle's jitter and the bulbs' stutter (amp: × the original 4-5 mm,
 *  0.6°, 0.12 rad; rate: × the original 15-31 Hz, which changed every frame and read as a buzz, mv-05 round 3) */
const SHUDDER = { amp: 0.45, rate: 0.35 };
const NEEDLE_JITTER = { amp: 0.6, rate: 0.45 };
const BULB_STUTTER_RATE = 0.4;
/** the capsules in the globe never pass through each other: the crank turns the pile as one (each capsule used to
 *  turn by its own share of the angle, so neighbours slid through each other on "job"), and each frame the churn's
 *  hops and the haywire's throws are relaxed apart this many passes (a pure function of the time: every frame renders
 *  the same on its own), inside the glass and above the collar */
const PILE_TURN_SPREAD = 0;
const PILE_PASSES = 10;

export const GACHA = {
  plinthH: 0.06,
  bodyW: 0.64,
  bodyH: 0.56,
  bodyD: 0.5,
  collarY: 0.62,
  globeR: 0.34,
  globeY: 0.96,
  capY: 1.27,
  capR: 0.045,
  /** the dial: centre (machine-local) and radius */
  dial: new THREE.Vector3(-0.15, 0.4, 0.262),
  dialR: 0.088,
  crank: new THREE.Vector3(0.16, 0.4, 0.262),
  crankR: 0.095,
  chute: new THREE.Vector3(0, 0.16, 0.262),
  /** the needle value at the middle of the ON TARGET arc */
  onTarget: 0.38,
  /** how far the needle sweeps (radians) from rest to the right stop */
  sweep: 4.2,
};

export const CAPSULE_COLORS = [IC.pink, IC.mint, IC.butter, IC.lilac, IC.pinkDeep, IC.mintDeep, '#9FD8FF', '#FFB38A'];

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const n1 = (x: number, s: number) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return (h1(i + s * 57.3) * (1 - u) + h1(i + 1 + s * 57.3) * u) * 2 - 1;
};

// ---------------------------------------------------------------- a capsule
export class Capsule {
  readonly group = new THREE.Group();
  /** put the prize in here (centred in the capsule) */
  readonly inner = new THREE.Group();
  private topHalf = new THREE.Group();
  readonly radius: number;
  constructor(o: { env: THREE.Texture; top: THREE.ColorRepresentation; bottom?: THREE.ColorRepresentation; radius?: number; geo?: { top: THREE.BufferGeometry; bot: THREE.BufferGeometry; seam: THREE.BufferGeometry } }) {
    const r = (this.radius = o.radius ?? 0.05);
    const g = o.geo ?? capsuleGeos(r);
    const top = new THREE.Mesh(g.top, jelly(o.top, o.env, { transmission: 0.7, thickness: r * 0.15, roughness: 0.1 }));
    const bot = new THREE.Mesh(g.bot, candy(o.bottom ?? IC.cream, o.env, { roughness: 0.25 }));
    const seam = new THREE.Mesh(g.seam, candy(o.bottom ?? IC.cream, o.env, { roughness: 0.3 }));
    bot.castShadow = true;
    top.castShadow = true;
    // the top half hinges at the back of the seam
    this.topHalf.position.set(0, 0, -r);
    top.position.set(0, 0, r);
    this.topHalf.add(top);
    this.group.add(bot, seam, this.topHalf, this.inner);
  }
  pose(p: { pos: THREE.Vector3Like; quat?: THREE.Quaternion; open?: number; scale?: number }) {
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    if (p.quat) this.group.quaternion.copy(p.quat);
    this.group.scale.setScalar(p.scale ?? 1);
    const o = Math.max(0, Math.min(1, p.open ?? 0));
    // a springy pop: overshoot then settle at ~110 degrees
    const k = o <= 0 ? 0 : 1 - Math.exp(-o * 6) * Math.cos(o * 9);
    this.topHalf.rotation.x = -1.95 * k;
    this.inner.visible = o > 0.02;
  }
}

function capsuleGeos(r: number) {
  const top = new THREE.SphereGeometry(r, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  const bot = new THREE.SphereGeometry(r * 0.985, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const seam = new THREE.TorusGeometry(r * 0.985, r * 0.05, 8, 40);
  seam.rotateX(Math.PI / 2);
  return { top, bot, seam };
}

// ---------------------------------------------------------------- the machine
interface Pile {
  p: THREE.Vector3[];
  q: THREE.Quaternion[];
  col: number[];
}

export class Gacha {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  private body = new THREE.Group();
  private crank = new THREE.Group();
  private needle = new THREE.Group();
  private flap = new THREE.Group();
  private caps: { top: THREE.InstancedMesh; bot: THREE.InstancedMesh }[] = [];
  private pile!: Pile;
  private spit: { top: THREE.InstancedMesh; bot: THREE.InstancedMesh };
  private bulbs: THREE.InstancedMesh;
  private bulbP: THREE.Vector3[] = [];
  private bulbMat: THREE.MeshStandardMaterial;
  private brandMat: THREE.MeshPhysicalMaterial;
  private dialMat?: THREE.MeshPhysicalMaterial;
  private capR = 0.046;
  private readonly N = 84;
  /** the capsules' centres this frame (relaxed apart) */
  private pos = Array.from({ length: 84 }, () => new THREE.Vector3());
  private readonly NSPIT = 28;
  private spitPos = Array.from({ length: 28 }, () => new THREE.Vector3());
  constructor(o: { env: THREE.Texture; text: GachaText; renderer?: THREE.WebGLRenderer }) {
    const env = o.env;
    const G = GACHA;
    this.group.add(this.body);
    const pink = candy(IC.pink, env, { roughness: 0.28 });
    const mint = candy(IC.mint, env, { roughness: 0.3 });
    const cr = chrome(env);
    // plinth: a chrome disc with a rounded lip
    const plinth = new THREE.Mesh(
      new THREE.LatheGeometry([V(0, 0, 0), V(0.4, 0, 0), V(0.41, 0.01, 0), V(0.41, 0.045, 0), V(0.39, G.plinthH, 0), V(0, G.plinthH, 0)].map((v) => new THREE.Vector2(v.x, v.y)), 96),
      cr,
    );
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    // the cabinet
    const cab = new THREE.Mesh(new RoundedBoxGeometry(G.bodyW, G.bodyH, G.bodyD, 6, 0.07), pink);
    cab.position.y = G.plinthH + G.bodyH / 2;
    cab.castShadow = true;
    cab.receiveShadow = true;
    // the mint front panel (proud of the cabinet)
    const panel = new THREE.Mesh(new RoundedBoxGeometry(G.bodyW - 0.08, G.bodyH - 0.08, 0.03, 4, 0.03), mint);
    panel.position.set(0, G.plinthH + G.bodyH / 2, G.bodyD / 2 - 0.005);
    panel.receiveShadow = true;
    // chrome trim bands around the cabinet top and bottom
    const band = (y: number) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(G.bodyW + 0.012, 0.022, G.bodyD + 0.012, 3, 0.011), cr);
      m.position.y = y;
      return m;
    };
    // the collar and the globe
    const collar = new THREE.Mesh(
      new THREE.LatheGeometry([V(0, 0, 0), V(0.26, 0, 0), V(0.27, 0.012, 0), V(0.25, 0.05, 0), V(0.22, 0.07, 0), V(0, 0.07, 0)].map((v) => new THREE.Vector2(v.x, v.y)), 96),
      cr,
    );
    collar.position.y = G.collarY;
    // the globe: an ADDITIVE glass shell (reflections and highlights only), so the capsules
    // inside stay fully visible (a transmissive globe would hide the translucent capsule tops)
    const globeMat = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMap: env, envMapIntensity: 1.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(G.globeR, 96, 64), globeMat);
    globe.position.y = G.globeY;
    globe.renderOrder = 3;
    // the back wall of the globe catches a faint highlight too (seen through the front)
    const globeIn = new THREE.Mesh(new THREE.SphereGeometry(G.globeR - 0.004, 64, 48), new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.05, envMap: env, envMapIntensity: 0.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide }));
    globeIn.position.y = G.globeY;
    globeIn.renderOrder = 2;
    // the cap: a chrome collar seated on the globe's crown, a dome and a pink candy knob
    const yc = G.globeY + Math.sqrt(G.globeR * G.globeR - 0.1 * 0.1);
    const cap = new THREE.Mesh(
      new THREE.LatheGeometry([[0, yc + 0.075], [0.03, yc + 0.072], [0.075, yc + 0.055], [0.1, yc + 0.03], [0.112, yc + 0.008], [0.108, yc - 0.006], [0.098, yc - 0.004]].map(([x, y]) => new THREE.Vector2(x, y)), 96),
      cr,
    );
    const knob = new THREE.Mesh(new THREE.SphereGeometry(G.capR, 32, 16), candy(IC.pinkDeep, env));
    knob.position.y = yc + 0.075 + G.capR * 0.75;
    this.body.add(plinth, cab, panel, band(G.plinthH + 0.012), band(G.plinthH + G.bodyH - 0.012), collar, globeIn, globe, cap, knob);
    // the crank: a chrome disc, an arm and a candy ball handle, turning about +z
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(G.crankR, G.crankR, 0.03, 64), candy(IC.pinkDeep, env, { roughness: 0.22 }));
    disc.rotation.x = Math.PI / 2;
    const discRim = new THREE.Mesh(new THREE.TorusGeometry(G.crankR, 0.009, 12, 72), cr);
    discRim.position.z = 0.012;
    this.crank.add(discRim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.05, 32), candy(IC.mint, env, { roughness: 0.25 }));
    hub.rotation.x = Math.PI / 2;
    hub.position.z = 0.03;
    const arm = new THREE.Mesh(new RoundedBoxGeometry(0.03, G.crankR * 1.05, 0.02, 2, 0.008), cr);
    arm.position.set(0, G.crankR * 0.5, 0.045);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.034, 32, 16), candy(IC.mint, env));
    ball.position.set(0, G.crankR * 1.0, 0.08);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 16), cr);
    stem.rotation.x = Math.PI / 2;
    stem.position.set(0, G.crankR * 1.0, 0.055);
    // grip ridges on the disc's rim
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.026), cr);
      rib.position.set(Math.cos(a) * (G.crankR + 0.002), Math.sin(a) * (G.crankR + 0.002), 0);
      rib.rotation.z = a;
      this.crank.add(rib);
    }
    this.crank.add(disc, hub, arm, ball, stem);
    this.crank.position.copy(G.crank).add(V(0, 0, 0.015));
    this.body.add(this.crank);
    // the dial: a chrome bezel, a printed face (texture set when ready), a needle, a glass
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(G.dialR, 0.011, 16, 72), cr);
    bezel.position.copy(G.dial).add(V(0, 0, 0.012));
    const faceMat = satin(0xffffff, env, { roughness: 0.4, env: 0.4 });
    faceMat.emissive = new THREE.Color(0xffffff);
    faceMat.emissiveIntensity = 0.0;
    this.dialMat = faceMat;
    const face = new THREE.Mesh(new THREE.CircleGeometry(G.dialR, 72), faceMat);
    face.position.copy(G.dial).add(V(0, 0, 0.006));
    const nMat = candy(IC.pinkDeep, env, { roughness: 0.3 });
    const nBlade = new THREE.Mesh(new THREE.BoxGeometry(0.006, G.dialR * 0.82, 0.004), nMat);
    nBlade.position.y = G.dialR * 0.36;
    const nHub = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 24), cr);
    nHub.rotation.x = Math.PI / 2;
    this.needle.add(nBlade, nHub);
    this.needle.position.copy(G.dial).add(V(0, 0, 0.012));
    this.body.add(bezel, face, this.needle);
    // the coin slot
    const slot = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.09, 0.02, 2, 0.01), cr);
    slot.position.set(0.0, 0.43, G.bodyD / 2 + 0.012);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.05, 0.004), new THREE.MeshStandardMaterial({ color: 0x080608, roughness: 0.8, envMap: env, envMapIntensity: 0.1 }));
    slit.position.set(0, 0.43, G.bodyD / 2 + 0.023);
    this.body.add(slot, slit);
    // the chute: a dark recess with a chrome frame and a mint translucent flap hinged at its top
    const recess = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.12, 0.02, 3, 0.02), new THREE.MeshStandardMaterial({ color: 0x1a1018, roughness: 0.7, envMap: env, envMapIntensity: 0.15 }));
    recess.position.copy(G.chute).add(V(0, 0, 0.004));
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.009, 8, 4, Math.PI * 2), cr);
    frame.rotation.z = Math.PI / 4;
    frame.scale.set(1.05, 0.78, 1);
    frame.position.copy(G.chute).add(V(0, 0, 0.016));
    const flapM = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.11, 0.006, 2, 0.01), jelly(IC.mintDeep, env, { transmission: 0.6 }));
    flapM.position.y = -0.055;
    this.flap.add(flapM);
    this.flap.position.copy(G.chute).add(V(0, 0.055, 0.02));
    // the tray lip under the chute
    const tray = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.03, 0.1, 3, 0.012), cr);
    tray.position.copy(G.chute).add(V(0, -0.085, 0.04));
    this.body.add(recess, frame, this.flap, tray);
    // the brand plate: a rounded plate on the cabinet front's top, framed by marquee bulbs
    const plateW = G.bodyW - 0.12;
    const plate = new THREE.Mesh(new RoundedBoxGeometry(plateW, 0.1, 0.02, 3, 0.02), candy(IC.pinkDeep, env, { roughness: 0.25 }));
    plate.position.set(0, G.plinthH + G.bodyH - 0.085, G.bodyD / 2 + 0.018);
    this.body.add(plate);
    this.brandMat = candy(IC.cream, env, { roughness: 0.22 });
    this.brandMat.emissive = new THREE.Color(IC.butter);
    this.brandMat.emissiveIntensity = 0;
    this.bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff2d8, emissive: new THREE.Color(0xffe2a8), emissiveIntensity: 0, roughness: 0.2, envMap: env, envMapIntensity: 0.6 });
    const nb = 26;
    const bulbG = new THREE.SphereGeometry(0.0085, 16, 10);
    this.bulbs = new THREE.InstancedMesh(bulbG, this.bulbMat, nb);
    const py = G.plinthH + G.bodyH - 0.085;
    for (let i = 0; i < nb; i++) {
      // around the plate's rounded rectangle
      const u = i / nb;
      const per = 2 * (plateW + 0.1);
      let s = u * per;
      let x: number;
      let y: number;
      if (s < plateW) (x = -plateW / 2 + s), (y = 0.068);
      else if ((s -= plateW) < 0.1) (x = plateW / 2 + 0.016), (y = 0.05 - s);
      else if ((s -= 0.1) < plateW) (x = plateW / 2 - s), (y = -0.068);
      else (s -= plateW), (x = -plateW / 2 - 0.016), (y = -0.05 + s);
      this.bulbP.push(V(x, py + y, G.bodyD / 2 + 0.03));
    }
    this.bulbs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(nb * 3).fill(1), 3);
    this.body.add(this.bulbs);
    // the capsules in the globe: instanced tops (jelly, one colour each) and cream bottoms
    const geo = capsuleGeos(this.capR);
    const topMat = jelly(0xffffff, env, { transmission: 0.45, thickness: 0.01, roughness: 0.1 });
    const botMat = candy(0xffffff, env, { roughness: 0.22 });
    const top = new THREE.InstancedMesh(geo.top, topMat, this.N);
    const bot = new THREE.InstancedMesh(geo.bot, botMat, this.N);
    top.castShadow = bot.castShadow = true;
    this.caps.push({ top, bot });
    this.body.add(top, bot);
    this.pile = settlePile(this.N, this.capR, G.globeR - 0.012, G.globeY);
    for (let i = 0; i < this.N; i++) {
      const c = new THREE.Color(CAPSULE_COLORS[this.pile.col[i]]);
      top.setColorAt(i, c.clone().lerp(new THREE.Color(0xffffff), 0.25));
      bot.setColorAt(i, h1(i * 2.7) > 0.3 ? c : new THREE.Color(IC.cream));
    }
    top.instanceColor!.needsUpdate = true;
    bot.instanceColor!.needsUpdate = true;
    // the spat capsules (haywire)
    const stop = new THREE.InstancedMesh(geo.top, topMat, this.NSPIT);
    const sbot = new THREE.InstancedMesh(geo.bot, botMat, this.NSPIT);
    stop.castShadow = sbot.castShadow = true;
    for (let i = 0; i < this.NSPIT; i++) {
      const c = new THREE.Color(CAPSULE_COLORS[(i * 3) % CAPSULE_COLORS.length]);
      stop.setColorAt(i, c.clone().lerp(new THREE.Color(0xffffff), 0.25));
      sbot.setColorAt(i, c);
    }
    stop.instanceColor!.needsUpdate = true;
    sbot.instanceColor!.needsUpdate = true;
    stop.frustumCulled = sbot.frustumCulled = false;
    this.spit = { top: stop, bot: sbot };
    this.group.add(stop, sbot);
    const tx = o.text;
    const brandMat = this.brandMat;
    this.ready = (async () => {
      // the raised brand letters
      const bf = await blockFont({ depth: 0.25, bevel: 0.04, curveSegments: 6 });
      const word = bf.word(tx.brand, { tracking: 0.08, anchor: 0.5 });
      const lt = new THREE.Mesh(word.geometry, brandMat);
      const capH = 0.058;
      lt.scale.setScalar(capH);
      const maxW = plateW * 0.86;
      if (word.width * capH > maxW) lt.scale.setScalar(maxW / word.width);
      lt.position.set(0, py - (lt.scale.x * 0.5), G.bodyD / 2 + 0.03 + 0.25 * lt.scale.x);
      lt.castShadow = true;
      this.body.add(lt);
      // the dial face: a cream disc, a mint ON TARGET arc, a red OFF TARGET arc, ticks, the job, a DNA helix
      const tex = await labelTexture(1024, 1024, (c, w, h) => drawDial(c, w, h, tx), o.renderer);
      faceMat.map = tex;
      faceMat.emissiveMap = tex;
      faceMat.needsUpdate = true;
      applyStudioEnv(this.group, env);
    })();
  }

  pose(p: { t: number; crank?: number; churn?: number; haywire?: number; needle?: number; lit?: number; chase?: number; spitT0?: number; spitN?: number; spitReach?: number; flap?: number; dialGlow?: number }) {
    const G = GACHA;
    const t = p.t;
    const hw = Math.max(0, Math.min(1, p.haywire ?? 0));
    const churn = Math.max(0, Math.min(1, p.churn ?? 0));
    // the machine shudders when haywire
    const sa = SHUDDER.amp * hw;
    const sr = SHUDDER.rate;
    this.body.position.set(n1(t * 23 * sr, 1) * 0.004 * sa, Math.abs(n1(t * 31 * sr, 2)) * 0.005 * sa, n1(t * 19 * sr, 3) * 0.003 * sa);
    this.body.rotation.set(n1(t * 17 * sr, 4) * 0.01 * sa, 0, n1(t * 21 * sr, 5) * 0.012 * sa);
    this.crank.rotation.z = -(p.crank ?? 0) * Math.PI * 2;
    const nd = Math.max(0, Math.min(1.05, p.needle ?? 0));
    // left stop = +sweep/2 (pointing up-left), right stop = -sweep/2
    const jitter = hw * 0.12 * NEEDLE_JITTER.amp * n1(t * 14 * NEEDLE_JITTER.rate, 6);
    this.needle.rotation.z = G.sweep / 2 - nd * G.sweep + jitter;
    this.flap.rotation.x = -Math.max(p.flap ?? 0, 0) * 1.1;
    // marquee: a running chase, stuttering when haywire
    const lit = Math.max(0, Math.min(1, p.lit ?? 0));
    const ch = p.chase ?? 0;
    const col = new THREE.Color();
    for (let i = 0; i < this.bulbP.length; i++) {
      let b = lit * (0.55 + 0.45 * (0.5 + 0.5 * Math.cos((i / 3 - ch) * Math.PI * 2 / 2.5)));
      if (hw > 0) b *= h1(i * 13 + Math.floor(t * 18 * BULB_STUTTER_RATE)) > 0.45 * hw + 0.1 ? 1 : 0.05;
      col.setScalar(0.12 + b * 1.7);
      this.bulbs.setColorAt(i, col);
      const m = new THREE.Matrix4().makeTranslation(this.bulbP[i].x, this.bulbP[i].y, this.bulbP[i].z);
      this.bulbs.setMatrixAt(i, m);
    }
    this.bulbMat.emissiveIntensity = 1;
    this.bulbs.instanceColor!.needsUpdate = true;
    this.bulbs.instanceMatrix.needsUpdate = true;
    this.brandMat.emissiveIntensity = lit * (hw > 0 ? (h1(Math.floor(t * 15 * BULB_STUTTER_RATE)) > 0.3 ? 0.22 : 0.03) : 0.22);
    if (this.dialMat) this.dialMat.emissiveIntensity = 0.12 * (p.dialGlow ?? 0);
    // the pile: it turns with the crank and churns; haywire throws capsules around inside
    const { top, bot } = this.caps[0];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const ang = (p.crank ?? 0) * Math.PI * 0.7;
    const cy = G.globeY;
    const R = G.globeR - 0.012 - this.capR;
    const P = this.pos;
    for (let i = 0; i < this.N; i++) {
      const p0 = this.pile.p[i];
      // rotate about the vertical axis through the globe (as one pile: PILE_TURN_SPREAD 0)
      const turn = ang * (1 - PILE_TURN_SPREAD * h1(i));
      const ca = Math.cos(turn), sa = Math.sin(turn);
      let x = p0.x * ca - p0.z * sa;
      let z = p0.x * sa + p0.z * ca;
      let y = p0.y;
      // churn: each capsule hops (higher ones more)
      const hop = churn * (0.02 + 0.05 * h1(i * 3)) * Math.max(0, Math.sin(t * (9 + 4 * h1(i * 5)) + i));
      y += hop;
      if (hw > 0) {
        x += hw * 0.16 * n1(t * 4.2 + i * 1.7, i);
        y += hw * 0.2 * (0.5 + 0.5 * n1(t * 5.1 + i * 2.3, i + 9));
        z += hw * 0.16 * n1(t * 3.7 + i * 0.9, i + 17);
      }
      // keep inside the globe
      const dx = x;
      const dy = y - cy;
      const dz = z;
      const d = Math.hypot(dx, dy, dz);
      if (d > R) {
        x = (dx / d) * R;
        y = cy + (dy / d) * R;
        z = (dz / d) * R;
      }
      P[i].set(x, y, z);
    }
    // relax the hops and throws apart: no capsule inside another, all inside the glass and above the collar
    const r2 = 2 * this.capR;
    const floorY = cy - (G.globeR - 0.012) * 0.82 + this.capR;
    for (let it = 0; it < PILE_PASSES; it++) {
      for (let i = 0; i < this.N; i++)
        for (let j = i + 1; j < this.N; j++) {
          const dx = P[i].x - P[j].x;
          const dy = P[i].y - P[j].y;
          const dz = P[i].z - P[j].z;
          const l2 = dx * dx + dy * dy + dz * dz;
          if (l2 >= r2 * r2 || l2 < 1e-12) continue;
          const l = Math.sqrt(l2);
          const k = (r2 - l) / l / 2;
          P[i].x += dx * k;
          P[i].y += dy * k;
          P[i].z += dz * k;
          P[j].x -= dx * k;
          P[j].y -= dy * k;
          P[j].z -= dz * k;
        }
      for (let i = 0; i < this.N; i++) {
        const dy = P[i].y - cy;
        const d = Math.hypot(P[i].x, dy, P[i].z);
        if (d > R) P[i].set((P[i].x / d) * R, cy + (dy / d) * R, (P[i].z / d) * R);
        if (P[i].y < floorY) P[i].y = floorY;
      }
    }
    for (let i = 0; i < this.N; i++) {
      const spin = churn * 2 + hw * 8;
      e.set(this.pile.q[i].x + spin * n1(t * 1.3, i + 31), this.pile.q[i].y + ang, this.pile.q[i].z + spin * n1(t * 1.1, i + 41));
      q.setFromEuler(e);
      m.compose(P[i], q, V(1, 1, 1));
      top.setMatrixAt(i, m);
      bot.setMatrixAt(i, m);
    }
    top.instanceMatrix.needsUpdate = true;
    bot.instanceMatrix.needsUpdate = true;
    // spat capsules: ballistic arcs out of the chute, bouncing on the floor
    const s = this.spit;
    const n = p.spitT0 !== undefined ? Math.min(this.NSPIT, p.spitN ?? this.NSPIT) : 0;
    const mouth = G.chute.clone().add(V(0, -0.02, 0.06));
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const live: number[] = [];
    for (let i = 0; i < this.NSPIT; i++) {
      if (i >= n || p.spitT0 === undefined) {
        s.top.setMatrixAt(i, zero);
        s.bot.setMatrixAt(i, zero);
        continue;
      }
      const t0 = p.spitT0 + i * 0.045 + h1(i * 7) * 0.03;
      const a = t - t0;
      if (a < 0) {
        s.top.setMatrixAt(i, zero);
        s.bot.setMatrixAt(i, zero);
        continue;
      }
      const vx = (h1(i * 11) - 0.5) * 2.2;
      const vy = 0.4 + 1.3 * h1(i * 13);
      const vz = (2.0 + 1.8 * h1(i * 17)) * (p.spitReach ?? 1);
      this.spitPos[i].copy(ballistic(mouth, V(vx, vy, vz), a, this.capR));
      live.push(i);
    }
    // the spat capsules bounce off each other instead of passing through (relaxed apart, on the floor at most)
    for (let it = 0; it < PILE_PASSES; it++)
      for (let ii = 0; ii < live.length; ii++)
        for (let jj = ii + 1; jj < live.length; jj++) {
          const A = this.spitPos[live[ii]];
          const B = this.spitPos[live[jj]];
          const d = A.clone().sub(B);
          const l = d.length();
          if (l >= r2 || l < 1e-9) continue;
          d.multiplyScalar((r2 - l) / l / 2);
          A.add(d);
          B.sub(d);
          A.y = Math.max(A.y, this.capR);
          B.y = Math.max(B.y, this.capR);
        }
    for (const i of live) {
      const a = t - (p.spitT0! + i * 0.045 + h1(i * 7) * 0.03);
      e.set(a * (6 + 6 * h1(i)), a * 3, a * (5 + 4 * h1(i * 2)));
      q.setFromEuler(e);
      m.compose(this.spitPos[i], q, V(1, 1, 1));
      s.top.setMatrixAt(i, m);
      s.bot.setMatrixAt(i, m);
    }
    s.top.instanceMatrix.needsUpdate = true;
    s.bot.instanceMatrix.needsUpdate = true;
  }

  chuteMouth() {
    return this.group.localToWorld(GACHA.chute.clone().add(V(0, -0.02, 0.06)));
  }
  anchors() {
    const w = (v: THREE.Vector3) => this.group.localToWorld(v.clone());
    return {
      dial: w(GACHA.dial),
      crank: w(GACHA.crank),
      chute: w(GACHA.chute),
      globe: w(V(0, GACHA.globeY, 0)),
      brand: w(V(0, GACHA.plinthH + GACHA.bodyH - 0.085, GACHA.bodyD / 2 + 0.04)),
      tray: w(GACHA.chute.clone().add(V(0, -0.07, 0.06))),
    };
  }
}

/** a ballistic path with floor bounces (restitution 0.45) and rolling friction */
function ballistic(p0: THREE.Vector3, v: THREE.Vector3, t: number, r: number) {
  const g = 9.8;
  let x = p0.x;
  let y = p0.y;
  let z = p0.z;
  let vx = v.x;
  let vy = v.y;
  let vz = v.z;
  let left = t;
  for (let b = 0; b < 6 && left > 0; b++) {
    // time to reach the floor (y = r)
    const disc = vy * vy + 2 * g * (y - r);
    const tf = disc > 0 ? (vy + Math.sqrt(disc)) / g : 0;
    if (left < tf || vy * vy < 0.02) {
      x += vx * left;
      z += vz * left;
      y = Math.max(r, y + vy * left - 0.5 * g * left * left);
      return V(x, y, z);
    }
    x += vx * tf;
    z += vz * tf;
    y = r;
    vy = -(vy - g * tf) * 0.45;
    vx *= 0.7;
    vz *= 0.7;
    left -= tf;
  }
  // rolling to a stop
  const k = 1 - Math.exp(-left * 2);
  return V(x + (vx / 2) * k, r, z + (vz / 2) * k);
}

/** settle N capsules into the bottom of the globe (deterministic relaxation) */
function settlePile(N: number, r: number, R: number, cy: number): Pile {
  const p: THREE.Vector3[] = [];
  for (let i = 0; i < N; i++) p.push(V((h1(i * 3.1) - 0.5) * R, cy - R * 0.4 + h1(i * 5.3) * R * 1.0, (h1(i * 7.7) - 0.5) * R));
  const lim = R - r;
  for (let it = 0; it < 400; it++) {
    for (let i = 0; i < N; i++) {
      p[i].y -= 0.003; // gravity
      for (let j = i + 1; j < N; j++) {
        const d = p[i].clone().sub(p[j]);
        const l = d.length();
        if (l < 2 * r && l > 1e-6) {
          d.multiplyScalar((2 * r - l) / l / 2);
          p[i].add(d);
          p[j].sub(d);
        }
      }
      const q = p[i].clone().sub(V(0, cy, 0));
      const l = q.length();
      if (l > lim) p[i].copy(q.multiplyScalar(lim / l).add(V(0, cy, 0)));
      // the collar floor: the globe sits on the collar, capsules rest above it
      if (p[i].y < cy - R * 0.82 + r) p[i].y = cy - R * 0.82 + r;
    }
  }
  return {
    p,
    q: p.map((_, i) => new THREE.Quaternion().setFromEuler(new THREE.Euler(h1(i * 2.3) * 6.28, h1(i * 4.1) * 6.28, h1(i * 6.7) * 6.28))),
    col: p.map((_, i) => Math.floor(h1(i * 9.1) * CAPSULE_COLORS.length) % CAPSULE_COLORS.length),
  };
}

function drawDial(c: CanvasRenderingContext2D, w: number, h: number, tx: GachaText) {
  const cx = w / 2;
  const cy = h / 2;
  const R = w * 0.47;
  c.fillStyle = IC.cream;
  c.beginPath();
  c.arc(cx, cy, w / 2, 0, Math.PI * 2);
  c.fill();
  // the scale: from the left stop to the right stop (needle angle 0 = up)
  const sweep = GACHA.sweep;
  const ang = (v: number) => -Math.PI / 2 - sweep / 2 + v * sweep; // canvas angle (y down)
  const arc = (v0: number, v1: number, rr: number, lw: number, col: string) => {
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.beginPath();
    c.arc(cx, cy, rr, ang(v0), ang(v1));
    c.stroke();
  };
  const on0 = GACHA.onTarget - 0.12;
  const on1 = GACHA.onTarget + 0.12;
  arc(0, 1, R * 0.86, 6, 'rgba(27,20,32,0.35)');
  arc(on0, on1, R * 0.86, 64, IC.mintDeep);
  arc(on1 + 0.02, 1, R * 0.86, 64, IC.red);
  // ticks
  c.strokeStyle = IC.ink;
  for (let k = 0; k <= 20; k++) {
    const a = ang(k / 20);
    const r0 = R * (k % 5 === 0 ? 0.72 : 0.77);
    c.lineWidth = k % 5 === 0 ? 7 : 3;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    c.lineTo(cx + Math.cos(a) * R * 0.81, cy + Math.sin(a) * R * 0.81);
    c.stroke();
  }
  // arc labels on the ring
  const ringText = (s: string, v: number, col: string) => {
    c.save();
    c.fillStyle = col;
    c.font = `600 50px ${CF.mono}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const a = ang(v);
    c.translate(cx + Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.86);
    c.rotate(a + Math.PI / 2);
    c.fillText(s, 0, 0);
    c.restore();
  };
  ringText(tx.on, GACHA.onTarget, '#FFFFFF');
  ringText(tx.off, (on1 + 1) / 2 + 0.03, '#FFFFFF');
  // the job
  c.fillStyle = IC.ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const LG = LEGEND_ON ? DIAL_LEGEND : DIAL_LEGEND_OLD;
  const fs = fitFont(c, tx.job, CF.display, Math.round(LG.job.size * w), w * LG.job.maxW, '900');
  c.font = `900 ${fs}px ${CF.display}`;
  c.fillText(tx.job, cx, cy + h * LG.job.y);
  const ss = fitFont(c, tx.jobSub, CF.mono, Math.round(LG.sub.size * w), w * LG.sub.maxW, '500');
  c.font = `500 ${ss}px ${CF.mono}`;
  c.fillText(tx.jobSub, cx, cy + h * LG.sub.y);
  // a DNA helix across the lower face
  const amp = LG.helix.amp * w;
  const y0 = cy + h * LG.helix.y;
  const x0 = cx - w * LG.helix.halfW;
  const x1 = cx + w * LG.helix.halfW;
  for (let s = 0; s < 2; s++) {
    c.strokeStyle = s ? IC.pinkDeep : IC.mintDeep;
    c.lineWidth = 9;
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const x = x0 + (x1 - x0) * u;
      const y = y0 + Math.sin(u * Math.PI * 4 + s * Math.PI) * amp;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  c.strokeStyle = 'rgba(27,20,32,0.55)';
  c.lineWidth = 4;
  for (let i = 1; i < 16; i++) {
    const u = i / 16;
    const x = x0 + (x1 - x0) * u;
    const a = Math.sin(u * Math.PI * 4) * amp;
    c.beginPath();
    c.moveTo(x, y0 + a);
    c.lineTo(x, y0 - a);
    c.stroke();
  }
}
