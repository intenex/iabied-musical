import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import type { Clock } from '../../motion/video.ts';
import { clamp01, seg, smooth, softHit } from '../kit/anim.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { loadCanvasFonts, CF } from './ic-studio.ts';
import { QZ } from '../songs/quiz/palette.ts';
import { SHARED } from '../songs/quiz/copy.ts';

/**
 * THE PROOF PLAQUES AND THE FLOOR (No. 09 "Could a Superintelligence Do
 * That?", builder E): the film's one device (docs/storyboard-09.md › The idea).
 * Every correct answer earns a heavy brass plaque engraved ALREADY DONE BY:
 * and who did it; it drops out of the dark and slams into its slot in a rail
 * along the front edge of the stage, under... well, over: the rail's lit face
 * reads THE FLOOR: ALREADY DONE. Five plaques, five slots. Words come from
 * copy.ts SHARED.plaques. Stable API: it only grows.
 *
 * ── Units and frames ──────────────────────────────────────────────────────
 *   Metres, y up. A PLAQUE's origin is the centre of its front face; x right,
 *   y up, +z out of the face (the body extends back to z = -PLAQUE.t).
 *   The FLOOR ROW's origin is the centre of the rail's footprint on the stage
 *   floor (y = 0 is the stage floor), the row runs along local x (slot 0 is
 *   the left end as the audience sees it, slot 4 the right), +z faces the
 *   audience. Place it at builder A's STUDIO.slots.floor with row.place().
 *
 * ── Timing (pure functions of the song time) ─────────────────────────────
 *   PLAQUE_CUES                 the five landing words, by lyric text (line + word),
 *                               with aligned fallbacks (plaque 1 v1 "known!" 54.32 ·
 *                               2 v2 "Humans" 70.70 · 3 v3 "Ooooh!" 104.62 ·
 *                               4 bonus "sun!" 120.08 · 5 br2 "more" 146.86)
 *   plaqueTimes(clock) → number[5]       each plaque's landing time (s), cached per clock
 *   plaquesDown(clock, t) → 0..5         how many have landed by t
 *   dropState(t, tLand, o?) → DropState  one plaque's drop, pure:
 *       { show 0..1, y (m above its seat), tilt (rad, a rock on landing), squash 0..1,
 *         impact 0..1 (an impulse on the slam), kick (camera-kick amount: feed to shake),
 *         dustAge (s since the slam, -1 before), click (the light's position along the
 *         engraving, 0..1, -1 when idle), clickAmt 0..1, lamp 0..1 (the slot lamp warming
 *         up), lit 0..1 (the engraving's glow coming up), landed (bool), after (s) }
 *       o = { height (m above the seat it falls from, 3.2), fall (s, 0.30) }
 *
 * ── PLAQUE: one brass plaque (close-ups, or anywhere) ────────────────────
 *   const p = await Plaque.create(cin, { line: SHARED.plaques.lines[k], head?, id, res? })
 *   ctx.group.add(p.group)
 *   p.set({ pos, yaw, pitch, roll, scale, show, lit, glow, click, clickAmt, lamp, y, tilt, squash })
 *     — spread dropState() straight in: p.set({ pos, ...dropState(t, tLand) })
 *   p.faceCentre(out?) → world centre of its face (after set)
 *   PLAQUE = { w, h, t, ... }   its real size (1.10 × 0.48 m, 4.4 cm thick)
 *
 * ── FLOOR ROW: the five slots, the rail and its lit header ───────────────
 *   const row = await FloorRow.create(cin, ctx.clock)
 *   ctx.group.add(row.group)
 *   row.place({ pos, yaw?, scale? })   at STUDIO.slots.floor (yaw 0 = row along +x facing +z)
 *   row.update(t, o?)                   every sub-frame; plaques land by themselves on their words
 *     o = { rise (m added to y: ride up with the set in the final), count (force how many
 *           are down, e.g. 5), lit (number | (k) => number: each plaque's glow, default 1),
 *           glow (engraving bloom gain, default 1), header (0..1 the header sign, default 1),
 *           chase (0..1 the header bulbs chasing, default 1), lamps (0..1 multiplier),
 *           dust (default true) }
 *     returns { kick (the camera-kick from whichever plaque just slammed), down (count) }
 *   row.kick(t) → 0..1                 the same kick without updating
 *   row.anchor(k, out?) → THREE.Vector3   world centre of plaque k's face (seated; after update)
 *   row.slot(k, out?)   → THREE.Vector3   world centre of slot k's mouth on the rail top
 *   row.headerAnchor(out?)             world centre of the header sign
 *   row.normal(out?)                   world unit vector the row faces (toward the audience)
 *   ROW = { spacing, rail: { w, h, d }, tilt, seat, slotZ }   the row's dimensions (metres)
 *
 * Every material carries the brass studio env explicitly (plaqueEnv), so
 * envMapIntensity holds (docs/07-cinema.md).
 */

// ---------------------------------------------------------------- sizes
export const PLAQUE = {
  /** outer size of the brass plate (m) */
  w: 1.1,
  h: 0.48,
  /** total thickness (m) */
  t: 0.044,
  /** the bevel round the face (m) */
  bevel: 0.02,
  /** corner radius (m) */
  radius: 0.035,
};

export const ROW = {
  /** centre-to-centre of the slots (m) */
  spacing: 1.42,
  /** the rail the slots are cut into (m): w along the row, h tall, d deep */
  rail: { w: 5 * 1.42 + 0.7, h: 0.4, d: 0.46 },
  /** how far each plaque leans back from vertical (rad), toward the camera */
  tilt: 0.16,
  /** how far a seated plaque's bottom edge sinks into its slot (m) */
  seat: 0.05,
  /** the slots' line on the rail top (m from the rail's centre toward the audience): near the front edge, so a
   *  low camera sees the whole plate over the cap */
  slotZ: 0.08,
};

/** the five landing words: by lyric text, never by bare seconds (fb = aligned take) */
export const PLAQUE_CUES: { section: string; line: string; word: string; fb: number; lag: number }[] = [
  { section: 'v1', line: "That's the fact! It's already known!", word: 'known', fb: 54.32, lag: 0 },
  { section: 'v2', line: 'Humans did that too!', word: 'Humans', fb: 70.7, lag: 0 },
  { section: 'v3', line: 'Ooooh!', word: 'Ooooh', fb: 104.62, lag: 0 },
  { section: 'bonus', line: 'It spins the air to wood, a factory run on sun!', word: 'sun', fb: 120.08, lag: 0 },
  { section: 'br2', line: 'If life can do it, folks, a mind can do it, and do more', word: 'more', fb: 146.86, lag: 0 },
];

// ---------------------------------------------------------------- timing
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
const timesCache = new WeakMap<Clock, number[]>();

/** each plaque's landing time (s), resolved from the clock by lyric text */
export function plaqueTimes(clock: Clock): number[] {
  const hit = timesCache.get(clock);
  if (hit) return hit;
  const out = PLAQUE_CUES.map((c) => {
    const line = clock.linesIn(c.section).find((l) => norm(l.text) === norm(c.line));
    const w = line?.words.find((x) => norm(x.text) === norm(c.word));
    return (w?.t0 ?? c.fb) + c.lag;
  });
  timesCache.set(clock, out);
  return out;
}

/** how many plaques have landed by t (0..5) */
export function plaquesDown(clock: Clock, t: number): number {
  return plaqueTimes(clock).filter((x) => t >= x).length;
}

export interface DropState {
  show: number;
  y: number;
  tilt: number;
  squash: number;
  impact: number;
  kick: number;
  dustAge: number;
  click: number;
  clickAmt: number;
  lamp: number;
  lit: number;
  landed: boolean;
  after: number;
}

export const DROP = {
  /** the camera kick of a slam (DropState.kick, 0..1 at its peak): softHit's attack and decay (s). It was the impact
   *  itself, full on the slam's frame, so every camera it moved jumped in one frame (round 3; songs/quiz/sections/cam-kick.ts) */
  kick: { attack: 0.05, tau: 0.16 },
  /** m above the seat it falls from (out of the dark, above frame) */
  height: 3.2,
  /** s of free fall before the slam */
  fall: 0.3,
  /** s the click of light takes to run along the engraving (starts DROP.clickAt after the slam) */
  clickAt: 0.06,
  clickDur: 0.42,
  /** the slot lamp warms up between these (s after the slam) */
  lampOn: [0.1, 0.32] as [number, number],
  /** the engraving's glow comes up between these (s after the slam) */
  litOn: [0.04, 0.5] as [number, number],
  /** s the dust hangs in the air */
  dustLife: 1.6,
};

/** the slam's camera kick a s after it: softHit (it eases in over a few frames), scaled to peak at 1 */
function slamKick(a: number) {
  const { attack, tau } = DROP.kick;
  const peak = attack * Math.log(1 + tau / attack);
  return softHit(a, 0, tau, attack) / softHit(peak, 0, tau, attack);
}

/** one plaque's drop at time t, landing (slamming into its slot) at tLand */
export function dropState(t: number, tLand: number, o: { height?: number; fall?: number } = {}): DropState {
  const H = o.height ?? DROP.height;
  const F = o.fall ?? DROP.fall;
  const a = t - tLand;
  if (a < -F) {
    return { show: 0, y: H, tilt: 0, squash: 0, impact: 0, kick: 0, dustAge: -1, click: -1, clickAmt: 0, lamp: 0, lit: 0, landed: false, after: a };
  }
  if (a < 0) {
    // free fall (gravity: y = H (1 - u²)), a slight forward lean that straightens as it drops
    const u = seg(a, -F, 0);
    return { show: 1, y: H * (1 - u * u), tilt: -0.06 * (1 - u), squash: 0, impact: 0, kick: 0, dustAge: -1, click: -1, clickAmt: 0, lamp: 0, lit: 0, landed: false, after: a };
  }
  // the slam: two small hops as it beds into the slot, a rock, a squash
  const y = 0.022 * Math.exp(-a / 0.07) * Math.abs(Math.sin(a * 30));
  const tilt = 0.035 * Math.exp(-a / 0.13) * Math.sin(a * 34);
  const squash = a < 0.1 ? Math.sin(Math.PI * (a / 0.1)) : 0;
  const impact = Math.exp(-a / 0.1);
  const cu = seg(a, DROP.clickAt, DROP.clickAt + DROP.clickDur);
  const click = cu > 0 && cu < 1 ? -0.1 + 1.2 * cu : -1;
  const clickAmt = cu > 0 && cu < 1 ? Math.sin(Math.PI * cu) ** 0.6 : 0;
  // tungsten warm-up with one flicker
  const lu = seg(a, DROP.lampOn[0], DROP.lampOn[1]);
  const lamp = smooth(lu) * (lu > 0.25 && lu < 0.4 ? 0.55 : 1);
  return {
    show: 1,
    y,
    tilt,
    squash,
    impact,
    kick: slamKick(a),
    dustAge: a < DROP.dustLife ? a : -1,
    click,
    clickAmt,
    lamp,
    lit: smooth(seg(a, DROP.litOn[0], DROP.litOn[1])),
    landed: true,
    after: a,
  };
}

// ---------------------------------------------------------------- the brass studio env
const envCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
/**
 * A reflection map for brass in Studio Nine: a dark room with warm tungsten
 * spots in the rig above, a gold bulb strip, a turquoise lacquer band and a
 * dim warm floor bounce, so polished brass reads as brass, not grey metal.
 */
export function plaqueEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const hit = envCache.get(renderer);
  if (hit) return hit;
  const scene = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(20, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `varying vec3 vP; void main(){ float h = normalize(vP).y;
        vec3 top = vec3(0.05, 0.04, 0.035), mid = vec3(0.018, 0.016, 0.02), bot = vec3(0.05, 0.035, 0.02);
        vec3 c = h > 0.0 ? mix(mid, top, smoothstep(0.0, 0.9, h)) : mix(mid, bot, smoothstep(0.0, -0.8, h));
        gl_FragColor = vec4(c, 1.0); }`,
    }),
  );
  scene.add(room);
  const panel = (w: number, h: number, col: THREE.ColorRepresentation, k: number, p: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  // tungsten spots in the rig (above, in front and to the sides)
  panel(3, 3, 0xffd9a0, 9, [-6, 12, 8]);
  panel(2.4, 2.4, 0xffd9a0, 7, [7, 11, 6]);
  panel(2, 2, 0xfff0d8, 5, [0, 14, -4]);
  // a long gold bulb strip (the marquee) and a turquoise lacquer band behind
  panel(22, 0.8, QZ.bulb, 2.6, [0, 3, -15]);
  panel(22, 3, QZ.turquoise, 0.7, [0, -1, -16]);
  // the warm floor bounce in front, and a cool fill card high right
  panel(16, 5, 0x8a5a24, 0.6, [0, -9, 10]);
  // the house: a broad warm glow behind the cameras (the lit front of the set bouncing back), so a plaque
  // face turned to the audience reflects warm gold rather than the dark
  panel(18, 5, 0xffc27a, 1.5, [0, 2.5, 15]);
  panel(6, 3, 0xffe2b0, 3.0, [-5, 6, 13]);
  panel(4, 6, 0xcfe0ff, 1.2, [14, 5, 4]);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(scene, 0.035).texture;
  pm.dispose();
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    (m.material as THREE.Material | undefined)?.dispose?.();
  });
  envCache.set(renderer, tex);
  return tex;
}

// ---------------------------------------------------------------- textures
function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d')!];
}
function tex(cv: HTMLCanvasElement, srgb: boolean, renderer?: THREE.WebGLRenderer) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}
/** deterministic hash noise for the brushed grain */
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

let brushed: THREE.Texture | null = null;
/** brushed-brass roughness grain: fine horizontal streaks (linear, tiles) */
function brushedTex(renderer?: THREE.WebGLRenderer) {
  if (brushed) return brushed;
  const W = 1024;
  const H = 256;
  const [cv, c] = mkCanvas(W, H);
  const img = c.createImageData(W, H);
  const d = img.data;
  const rows = new Float32Array(H);
  for (let y = 0; y < H; y++) rows[y] = h1(y * 3.1) * 0.6 + h1(Math.floor(y / 3) * 7.7) * 0.4;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const streak = rows[y] * 0.7 + h1(y * 13.3 + Math.floor(x / 37) * 0.71) * 0.3;
      const v = 0.24 + 0.16 * streak + (h1(x * 0.37 + y * 91.7) - 0.5) * 0.05;
      const b = Math.round(255 * Math.min(1, Math.max(0, v)));
      d[i] = d[i + 1] = d[i + 2] = b;
      d[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  brushed = tex(cv, false, renderer);
  brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping;
  return brushed;
}

interface FaceTextures {
  color: THREE.Texture;
  bump: THREE.Texture;
  rough: THREE.Texture;
  fx: THREE.Texture;
}

/**
 * The plaque face, engraved: the double rule, the screws' clearances, the
 * head (ALREADY DONE BY:) and the line, laid out with kit/fit.ts in boxes
 * that stay clear of the rule and the screws.
 *   color: brass (white) with the engraving filled with black wax
 *   bump:  the engraving cut into the plate (walls that catch the key light)
 *   rough: brushed grain; the wax is matte
 *   fx:    R = the engraving (crisp), G = its walls (the click of light runs here)
 */
function faceTextures(head: string, line: string, id: string, fw: number, fh: number, res: number, renderer?: THREE.WebGLRenderer): FaceTextures {
  const W = res;
  const H = Math.round((res * fh) / fw);
  const [mcv, m] = mkCanvas(W, H);
  m.fillStyle = '#000';
  m.fillRect(0, 0, W, H);
  m.fillStyle = '#fff';
  m.strokeStyle = '#fff';
  const u = H / 100; // one face unit = 1% of the face height
  // the double rule (engraved)
  const rr = (x: number, y: number, w: number, h: number, r: number, lw: number) => {
    m.lineWidth = lw;
    m.beginPath();
    m.roundRect(x, y, w, h, r);
    m.stroke();
  };
  rr(5 * u, 5 * u, W - 10 * u, H - 10 * u, 5 * u, 1.6 * u);
  rr(8.5 * u, 8.5 * u, W - 17 * u, H - 17 * u, 3 * u, 0.6 * u);
  // small corner fleurons: a diamond at each inner corner
  const dia = (x: number, y: number, s: number) => {
    m.beginPath();
    m.moveTo(x, y - s);
    m.lineTo(x + s, y);
    m.lineTo(x, y + s);
    m.lineTo(x - s, y);
    m.closePath();
    m.fill();
  };
  // screws sit at 12u from each corner; the text stays inside 24u on the sides
  const sideIn = 24 * u;
  // the head
  const headBox = { x: sideIn, y: 13 * u, w: W - 2 * sideIn, h: 24 * u };
  const rh = fitText(m, head, headBox, { id: `quiz/plaque/head/${id}`, family: CF.serifBold, weight: 400, maxSize: 20 * u, minSize: 6 * u, tracking: 0.16, upper: true, maxLines: 1, padding: 1.5 * u });
  drawFitted(m, rh);
  // a rule under the head with a diamond at its centre
  const ry = 41 * u;
  const rw = Math.min(W - 2 * sideIn, rh.lines[0] ? rh.lines[0].w * 1.15 : W * 0.5);
  m.fillRect(W / 2 - rw / 2, ry - 0.35 * u, rw, 0.7 * u);
  dia(W / 2, ry, 2.2 * u);
  // the line (who did it), as big as the plate allows
  const lineBox = { x: sideIn * 0.8, y: 46 * u, w: W - 1.6 * sideIn, h: 42 * u };
  const rl = fitText(m, line, lineBox, { id: `quiz/plaque/line/${id}`, family: CF.display, weight: 400, maxSize: 40 * u, minSize: 10 * u, tracking: 0.05, upper: true, maxLines: 1, padding: 2 * u });
  drawFitted(m, rl);

  // fx: R crisp engraving, G walls (blur minus crisp)
  const [bcv, b] = mkCanvas(W, H);
  b.filter = `blur(${Math.max(1.5, 0.45 * u)}px)`;
  b.drawImage(mcv, 0, 0);
  b.filter = 'none';
  // the burnish: a wider halo round every cut, where the engraver polished the burr away (shinier, brighter)
  const [hcv, hc] = mkCanvas(W, H);
  hc.filter = `blur(${Math.max(3, 1.6 * u)}px)`;
  hc.drawImage(mcv, 0, 0);
  hc.filter = 'none';
  // polishing swirls: faint orbital arcs left by the buffing wheel (roughness only)
  const [scv, sc] = mkCanvas(W, H);
  sc.fillStyle = '#808080';
  sc.fillRect(0, 0, W, H);
  sc.lineCap = 'round';
  const seed0 = id.length * 13.7 + line.length * 3.1;
  for (let k = 0; k < 420; k++) {
    const cx = h1(seed0 + k * 1.31) * W;
    const cy = h1(seed0 + k * 2.17) * H;
    const r = (4 + 22 * h1(seed0 + k * 3.7)) * u;
    const a0 = h1(seed0 + k * 5.3) * Math.PI * 2;
    const da = 0.6 + 2.2 * h1(seed0 + k * 7.1);
    sc.strokeStyle = h1(seed0 + k * 9.9) > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)';
    sc.lineWidth = Math.max(1, 0.12 * u);
    sc.beginPath();
    sc.arc(cx, cy, r, a0, a0 + da);
    sc.stroke();
  }
  // the screws' patina: tarnish pools round each screw head (12% in from each corner)
  const screws = [
    [0.12 * H, 0.12 * H],
    [W - 0.12 * H, 0.12 * H],
    [0.12 * H, H - 0.12 * H],
    [W - 0.12 * H, H - 0.12 * H],
  ];
  const crisp = m.getImageData(0, 0, W, H).data;
  const soft = b.getImageData(0, 0, W, H).data;
  const halo = hc.getImageData(0, 0, W, H).data;
  const swirl = sc.getImageData(0, 0, W, H).data;
  const [fcv, f] = mkCanvas(W, H);
  const fimg = f.createImageData(W, H);
  const [ccv, cc] = mkCanvas(W, H);
  const cimg = cc.createImageData(W, H);
  const [kcv, kc] = mkCanvas(W, H);
  const kimg = kc.createImageData(W, H);
  const [rcv, rc] = mkCanvas(W, H);
  const rimg = rc.createImageData(W, H);
  const wax = [24, 18, 13];
  for (let i = 0; i < W * H; i++) {
    const p = i * 4;
    const cr = crisp[p] / 255;
    const so = soft[p] / 255;
    const hb = halo[p] / 255;
    const sw = swirl[p] / 255 - 0.5;
    const wall = Math.min(1, Math.max(0, Math.abs(so - cr) * 2.2));
    fimg.data[p] = Math.round(cr * 255);
    fimg.data[p + 1] = Math.round(wall * 255);
    fimg.data[p + 2] = 0;
    fimg.data[p + 3] = 255;
    const px = i % W;
    const py = Math.floor(i / W);
    const x = px / W;
    const y = py / H;
    // patina: a breath of darker tarnish in the margins and round the screws; brighter where burnished
    let pat = 0.975 + 0.025 * Math.sin(x * 9.0 + Math.sin(y * 5.0) * 1.3) * Math.sin(y * 7.0 + x * 3.0);
    const edge = Math.min(x * W, (1 - x) * W, y * H, (1 - y) * H) / (6 * u);
    pat *= 0.9 + 0.1 * Math.min(1, edge);
    for (const [sx, sy] of screws) {
      const d = Math.hypot(px - sx, py - sy) / (4.5 * u);
      if (d < 1) pat *= 0.86 + 0.14 * d * d;
    }
    const burn = Math.max(0, hb - cr) * (1 - cr);
    pat *= 1 + 0.07 * burn;
    // the wax: near-black, with a few lighter specks where the fill was sanded flush
    const speck = h1(px * 0.71 + py * 13.3) > 0.985 ? 1.8 : 1;
    cimg.data[p] = Math.min(255, Math.round(255 * pat * (1 - cr) + wax[0] * speck * cr));
    cimg.data[p + 1] = Math.min(255, Math.round(246 * pat * (1 - cr) + wax[1] * speck * cr));
    cimg.data[p + 2] = Math.min(255, Math.round(232 * pat * (1 - cr) + wax[2] * speck * cr));
    cimg.data[p + 3] = 255;
    // bump: the V-cut goes in (low) and the wax sits a hair below the plate with a meniscus at the walls
    const cut = so * 0.9;
    const meniscus = cr * (0.25 - 0.25 * Math.min(1, (cr - so * 0.6) * 2.5));
    const bv = Math.round(255 * Math.max(0, Math.min(1, 1 - cut + 0.55 * cr + meniscus * 0.3)));
    kimg.data[p] = kimg.data[p + 1] = kimg.data[p + 2] = bv;
    kimg.data[p + 3] = 255;
    // roughness: horizontal brushing, buffing swirls, burnished (shinier) round the cuts, the wax matte
    const streak = h1(py * 2.3) * 0.6 + h1(Math.floor(py / 4) * 5.9) * 0.4;
    const plate = 0.26 + 0.05 * streak + 0.06 * sw - 0.08 * burn;
    const rv = plate * (1 - cr) + 0.72 * cr;
    rimg.data[p] = rimg.data[p + 1] = rimg.data[p + 2] = Math.round(255 * Math.max(0.08, Math.min(1, rv)));
    rimg.data[p + 3] = 255;
  }
  f.putImageData(fimg, 0, 0);
  cc.putImageData(cimg, 0, 0);
  kc.putImageData(kimg, 0, 0);
  rc.putImageData(rimg, 0, 0);
  return { color: tex(ccv, true, renderer), bump: tex(kcv, false, renderer), rough: tex(rcv, false, renderer), fx: tex(fcv, false, renderer) };
}

function roundRectShape(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// ---------------------------------------------------------------- the plaque
export interface PlaquePose {
  pos?: THREE.Vector3Like;
  yaw?: number;
  pitch?: number;
  roll?: number;
  scale?: number;
  show?: number;
  /** extra height (m) above pos: dropState's y */
  y?: number;
  /** a rock about the bottom edge (rad): dropState's tilt */
  tilt?: number;
  squash?: number;
  /** 0..1 the engraving's warm glow and the face's uplight */
  lit?: number;
  /** engraving bloom gain (default 1) */
  glow?: number;
  /** the click of light along the engraving: position 0..1 (-1 idle) and amount */
  click?: number;
  clickAmt?: number;
  /** 0..1 the slot lamp below (warm uplight on the face) */
  lamp?: number;
}

const geoCache: { body?: THREE.BufferGeometry; face?: THREE.BufferGeometry; screw?: THREE.BufferGeometry; slotMark?: THREE.BufferGeometry } = {};
function plaqueGeometries() {
  if (geoCache.body) return geoCache as Required<typeof geoCache>;
  const { w, h, t, bevel, radius } = PLAQUE;
  const bt = bevel * 0.7;
  const depth = Math.max(0.004, t - 2 * bt);
  const fw = w - 2 * bevel;
  const fh = h - 2 * bevel;
  const body = new THREE.ExtrudeGeometry(roundRectShape(fw, fh, Math.max(0.004, radius - bevel * 0.5)), {
    depth,
    bevelEnabled: true,
    bevelThickness: bt,
    bevelSize: bevel,
    bevelSegments: 6,
    curveSegments: 10,
  });
  body.translate(0, 0, -(depth + bt));
  body.computeVertexNormals();
  // the face: the front cap's flat field, UVs 0..1 over it
  const face = new THREE.ShapeGeometry(roundRectShape(fw, fh, Math.max(0.004, radius - bevel * 0.5)), 10);
  const pos = face.getAttribute('position');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / fw + 0.5;
    uv[i * 2 + 1] = pos.getY(i) / fh + 0.5;
  }
  face.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  face.translate(0, 0, 0.0008);
  // a domed slotted screw head (8 mm radius)
  const dome = new THREE.SphereGeometry(0.009, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42);
  dome.rotateX(Math.PI / 2);
  dome.translate(0, 0, -0.006);
  geoCache.body = body;
  geoCache.face = face;
  geoCache.screw = dome;
  return geoCache as Required<typeof geoCache>;
}

export class Plaque {
  readonly group = new THREE.Group();
  /** the plate itself (rocks and squashes about its bottom edge inside group) */
  private plate = new THREE.Group();
  private u!: { uLit: { value: number }; uGlow: { value: number }; uClick: { value: number }; uClickAmt: { value: number }; uLamp: { value: number } };
  private bodyMat!: THREE.MeshPhysicalMaterial;
  private constructor(readonly cin: Cinema) {}

  static async create(cin: Cinema, o: { line: string; head?: string; id?: string; res?: number; env?: THREE.Texture }) {
    const p = new Plaque(cin);
    await loadCanvasFonts();
    p.build(o);
    return p;
  }

  private build(o: { line: string; head?: string; id?: string; res?: number; env?: THREE.Texture }) {
    const cin = this.cin;
    const env = o.env ?? plaqueEnv(cin.renderer);
    const g = plaqueGeometries();
    const fw = PLAQUE.w - 2 * PLAQUE.bevel;
    const fh = PLAQUE.h - 2 * PLAQUE.bevel;
    const ft = faceTextures(o.head ?? SHARED.plaques.head, o.line, o.id ?? o.line, fw, fh, o.res ?? 1536, cin.renderer);
    const brass = new THREE.Color(QZ.brass);
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color: brass,
      metalness: 1,
      roughness: 0.26,
      roughnessMap: brushedTex(cin.renderer),
      envMap: env,
      envMapIntensity: 1.1,
    });
    const faceMat = new THREE.MeshPhysicalMaterial({
      color: brass,
      map: ft.color,
      metalness: 1,
      roughness: 1,
      roughnessMap: ft.rough,
      bumpMap: ft.bump,
      bumpScale: 1,
      envMap: env,
      envMapIntensity: 1.15,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const u = {
      uLit: { value: 0 },
      uGlow: { value: 1 },
      uClick: { value: -1 },
      uClickAmt: { value: 0 },
      uLamp: { value: 0 },
      uFx: { value: ft.fx },
      uWarm: { value: new THREE.Color(QZ.bulb) },
      uHot: { value: new THREE.Color(QZ.goldHot) },
    };
    faceMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPlUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvPlUv = uv;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vPlUv; uniform float uLit, uGlow, uClick, uClickAmt, uLamp; uniform sampler2D uFx; uniform vec3 uWarm, uHot;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          {
            vec2 fx = texture2D(uFx, vPlUv).rg;
            // the click: a hot bead of light running left to right along the engraving's walls
            float d = (vPlUv.x - uClick) / 0.055;
            float bead = exp(-d * d) * uClickAmt;
            totalEmissiveRadiance += uHot * bead * (fx.g * 9.0 + fx.r * 2.4) * uGlow;
            // lit: the engraving's walls glow warm, the plate takes the slot lamp's uplight
            totalEmissiveRadiance += uWarm * uLit * uGlow * fx.g * 0.12;
            float up = uLamp * (0.35 + 0.65 * (1.0 - vPlUv.y)) * (1.0 - fx.r * 0.85);
            totalEmissiveRadiance += uWarm * up * 0.05;
          }`,
        );
    };
    this.u = u;
    const bodyU = { uLamp: u.uLamp, uWarm: u.uWarm };
    this.bodyMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, bodyU);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uLamp; uniform vec3 uWarm;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += uWarm * uLamp * 0.05;`);
    };
    const body = new THREE.Mesh(g.body, this.bodyMat);
    const face = new THREE.Mesh(g.face, faceMat);
    body.castShadow = true;
    body.receiveShadow = true;
    face.receiveShadow = true;
    this.plate.add(body, face);
    // four screws in the corners (12% of the face height in from each edge)
    const sx = fw / 2 - fh * 0.12;
    const sy = fh / 2 - fh * 0.12;
    const screwMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(QZ.brass).multiplyScalar(0.85), metalness: 1, roughness: 0.22, envMap: env, envMapIntensity: 1.2 });
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x0a0806, roughness: 0.8, metalness: 0, envMap: env, envMapIntensity: 0.1 });
    const slotGeo = new THREE.BoxGeometry(0.013, 0.0022, 0.003);
    for (const [x, y, k] of [
      [-sx, sy, 0.3],
      [sx, sy, 1.2],
      [-sx, -sy, 2.1],
      [sx, -sy, 0.8],
    ]) {
      const s = new THREE.Mesh(g.screw, screwMat);
      s.position.set(x, y, 0.0035);
      const slot = new THREE.Mesh(slotGeo, slotMat);
      slot.position.set(x, y, 0.0062);
      slot.rotation.z = k;
      this.plate.add(s, slot);
    }
    // the plate's pivot is its bottom edge, so a rock pivots there
    this.plate.position.y = 0;
    for (const c of this.plate.children) c.position.y += PLAQUE.h / 2;
    this.pivot.add(this.plate);
    this.pivot.position.y = -PLAQUE.h / 2;
    this.group.add(this.pivot);
  }
  private pivot = new THREE.Group();

  set(p: PlaquePose) {
    const show = p.show ?? 1;
    this.group.visible = show > 0.001;
    if (!this.group.visible) return;
    const pos = p.pos ?? { x: 0, y: 0, z: 0 };
    const sc = p.scale ?? 1;
    this.group.position.set(pos.x, pos.y + (p.y ?? 0) * sc, pos.z);
    this.group.rotation.set(p.pitch ?? 0, p.yaw ?? 0, p.roll ?? 0, 'YXZ');
    const sq = clamp01(p.squash ?? 0);
    this.group.scale.setScalar(sc);
    this.pivot.rotation.x = -(p.tilt ?? 0);
    this.pivot.scale.set(1 + sq * 0.012, 1 - sq * 0.025, 1);
    this.u.uLit.value = clamp01(p.lit ?? 1);
    this.u.uGlow.value = p.glow ?? 1;
    this.u.uClick.value = p.click ?? -1;
    this.u.uClickAmt.value = p.clickAmt ?? 0;
    this.u.uLamp.value = clamp01(p.lamp ?? 0);
  }

  /** world centre of the face (after set and a matrix update) */
  faceCentre(out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return out.set(0, 0, 0).applyMatrix4(this.group.matrixWorld);
  }
}

// ---------------------------------------------------------------- the floor row
export interface RowOpts {
  rise?: number;
  count?: number;
  lit?: number | ((k: number) => number);
  glow?: number;
  header?: number;
  chase?: number;
  lamps?: number;
  dust?: boolean;
}

const DUST_PER = 72;

export class FloorRow {
  readonly group = new THREE.Group();
  /** everything that rides with `rise` */
  private rig = new THREE.Group();
  readonly plaques: Plaque[] = [];
  private lampMats: THREE.MeshBasicMaterial[] = [];
  private lampGlows: THREE.Mesh[] = [];
  private lampGlowMats: THREE.MeshBasicMaterial[] = [];
  private bulbs!: THREE.InstancedMesh;
  private bulbN = 0;
  private bulbX: number[] = [];
  private headerMat!: THREE.MeshBasicMaterial;
  private dust!: THREE.Points;
  private dustU!: { uAge: { value: number[] }; uSlotX: { value: number[] }; uTime: { value: number } };
  private times: number[];
  private _lastKick = 0;
  private constructor(readonly cin: Cinema, readonly clock: Clock) {
    this.times = plaqueTimes(clock);
  }

  static async create(cin: Cinema, clock: Clock, o: { env?: THREE.Texture } = {}) {
    const r = new FloorRow(cin, clock);
    await loadCanvasFonts();
    await r.build(o.env ?? plaqueEnv(cin.renderer));
    return r;
  }

  /** x of slot k along the row (local) */
  static slotX(k: number) {
    return (k - 2) * ROW.spacing;
  }

  private async build(env: THREE.Texture) {
    const cin = this.cin;
    const { w: RW, h: RH, d: RD } = ROW.rail;
    // the rail: turquoise lacquer with brass trim
    const lacquer = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(QZ.turquoiseDeep), roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMap: env, envMapIntensity: 0.9 });
    const brass = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(QZ.brass), metalness: 1, roughness: 0.24, roughnessMap: brushedTex(cin.renderer), envMap: env, envMapIntensity: 1.1 });
    const black = new THREE.MeshStandardMaterial({ color: 0x030304, roughness: 0.9, metalness: 0, envMap: env, envMapIntensity: 0.05 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(RW, RH - 0.04, RD), lacquer);
    body.position.y = (RH - 0.04) / 2 + 0.02;
    // brass cap on top (with a small overhang) and a brass kick strip at the foot
    const cap = new THREE.Mesh(new THREE.BoxGeometry(RW + 0.04, 0.025, RD + 0.04), brass);
    cap.position.y = RH - 0.0125;
    const kick = new THREE.Mesh(new THREE.BoxGeometry(RW + 0.02, 0.03, RD + 0.02), brass);
    kick.position.y = 0.015;
    // a half-round brass bead along the front top edge
    const bead = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, RW + 0.04, 16, 1), brass);
    bead.rotation.z = Math.PI / 2;
    bead.position.set(0, RH - 0.03, RD / 2 + 0.02);
    for (const m of [body, cap, kick, bead]) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    this.rig.add(body, cap, kick, bead);

    // the slots: black mouths in the cap with brass lips; a lamp cowl in front of each
    const lipGeo = new THREE.BoxGeometry(PLAQUE.w + 0.08, 0.012, 0.018);
    const mouthGeo = new THREE.BoxGeometry(PLAQUE.w + 0.05, 0.004, 0.07);
    // the slot lamps: a pair of small brass bullet lamps at the ends of each slot, angled in at the plaque's face
    // (at the ends, so from a low camera they never sit in front of the engraving)
    const bulletGeo = new THREE.CylinderGeometry(0.026, 0.032, 0.085, 20, 1, true);
    const capGeo = new THREE.CircleGeometry(0.024, 20);
    const glowGeo = new THREE.PlaneGeometry(1, 1);
    const glowTex = radialTex();
    const SZ = ROW.slotZ;
    for (let k = 0; k < 5; k++) {
      const x = FloorRow.slotX(k);
      const mouth = new THREE.Mesh(mouthGeo, black);
      mouth.position.set(x, RH + 0.0005, SZ);
      const lipF = new THREE.Mesh(lipGeo, brass);
      lipF.position.set(x, RH + 0.006, SZ + 0.044);
      const lipB = new THREE.Mesh(lipGeo, brass);
      lipB.position.set(x, RH + 0.006, SZ - 0.044);
      this.rig.add(mouth, lipF, lipB);
      const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(QZ.bulb), toneMapped: false });
      const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(QZ.bulb), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const glows = new THREE.Group();
      for (const side of [-1, 1]) {
        const lamp = new THREE.Group();
        lamp.position.set(x + side * (PLAQUE.w / 2 + 0.07), RH + 0.035, SZ + 0.1);
        // aim up, back and in toward the plaque's face
        lamp.rotation.set(-0.95, side * -0.55, 0, 'YXZ');
        const body = new THREE.Mesh(bulletGeo, brass);
        body.rotation.x = Math.PI / 2;
        const lens = new THREE.Mesh(capGeo, lampMat);
        lens.position.z = -0.043;
        lens.rotation.y = Math.PI;
        lamp.add(body, lens);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.02, 16), brass);
        foot.position.set(x + side * (PLAQUE.w / 2 + 0.07), RH + 0.01, SZ + 0.1);
        const glow = new THREE.Mesh(glowGeo, glowMat);
        glow.position.set(x + side * (PLAQUE.w / 2 + 0.05), RH + 0.06, SZ + 0.06);
        glow.scale.set(0.16, 0.12, 1);
        glows.add(glow);
        this.rig.add(lamp, foot);
      }
      this.rig.add(glows);
      this.lampMats.push(lampMat);
      this.lampGlows.push(glows as unknown as THREE.Mesh);
      this.lampGlowMats.push(glowMat);
      // the plaque
      const p = await Plaque.create(cin, { line: SHARED.plaques.lines[k], id: `floor${k + 1}`, env });
      this.plaques.push(p);
      this.rig.add(p.group);
    }

    // the header: THE FLOOR: ALREADY DONE, glowing glass letters on the rail's face, between two bulb rows
    const HW = RW - 0.3;
    const HH = RH * 0.5;
    const ht = await headerTex(SHARED.plaques.floor, HW, HH, cin.renderer);
    this.headerMat = new THREE.MeshBasicMaterial({ map: ht, color: new THREE.Color(QZ.bulb).multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const header = new THREE.Mesh(new THREE.PlaneGeometry(HW, HH), this.headerMat);
    header.position.set(0, RH * 0.5, RD / 2 + 0.002);
    // a dark glass panel behind the letters, framed in brass
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(HW + 0.04, HH + 0.04), new THREE.MeshPhysicalMaterial({ color: 0x050607, roughness: 0.08, metalness: 0, clearcoat: 1, envMap: env, envMapIntensity: 0.8 }));
    panel.position.set(0, RH * 0.5, RD / 2 + 0.001);
    const frameT = new THREE.Mesh(new THREE.BoxGeometry(HW + 0.08, 0.012, 0.012), brass);
    frameT.position.set(0, RH * 0.5 + HH / 2 + 0.026, RD / 2 + 0.006);
    const frameB = frameT.clone();
    frameB.position.y = RH * 0.5 - HH / 2 - 0.026;
    this.rig.add(panel, header, frameT, frameB);
    // marquee bulbs above and below the header
    const pitch = 0.11;
    const nRow = Math.floor((HW - 0.1) / pitch);
    this.bulbN = nRow * 2;
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0105, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), this.bulbN);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < this.bulbN; i++) {
      const row = i < nRow ? 0 : 1;
      const j = i % nRow;
      const x = -((nRow - 1) * pitch) / 2 + j * pitch;
      const y = row === 0 ? RH * 0.5 + HH / 2 + 0.05 : RH * 0.5 - HH / 2 - 0.05;
      m4.makeTranslation(x, Math.min(RH - 0.03, Math.max(0.045, y)), RD / 2 + 0.01);
      this.bulbs.setMatrixAt(i, m4);
      this.bulbs.setColorAt(i, new THREE.Color(0, 0, 0));
      this.bulbX.push(j);
    }
    this.rig.add(this.bulbs);

    // the dust: puffs out of each slot's mouth on the slam (posed in the shader from each slot's age)
    const n = DUST_PER * 5;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      seed[i * 4] = Math.floor(i / DUST_PER);
      seed[i * 4 + 1] = h1(i * 1.7 + 0.3);
      seed[i * 4 + 2] = h1(i * 2.9 + 1.1);
      seed[i * 4 + 3] = h1(i * 4.3 + 2.7);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    const lens = cin.lensUniforms;
    this.dustU = { uAge: { value: [-1, -1, -1, -1, -1] }, uSlotX: { value: [0, 1, 2, 3, 4].map(FloorRow.slotX) }, uTime: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...lens, ...this.dustU, uTop: { value: RH }, uLen: { value: PLAQUE.w }, uLife: { value: DROP.dustLife }, uSlotZ: { value: ROW.slotZ }, uColor: { value: new THREE.Color(0xc9a77a) } },
      vertexShader: /* glsl */ `
        attribute vec4 seed; uniform float uAge[5]; uniform float uSlotX[5]; uniform float uTop, uLen, uLife, uFocus, uCoC, uPxH, uSlotZ;
        uniform mat4 uBaseView, uBaseProj; varying float vA; varying float vSoft;
        void main(){
          int k = int(seed.x + 0.5);
          float age = uAge[k];
          vA = 0.0;
          if(age < 0.0 || age > uLife){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
          float sx = seed.y - 0.5, sz = seed.z - 0.5, sp = seed.w;
          // out of the slot's mouth: a burst along the slot and forward/back, slowing in the air, then drifting up in the haze
          vec3 p = vec3(uSlotX[k] + sx * uLen, uTop + 0.01, uSlotZ + sz * 0.05);
          vec3 dir = normalize(vec3(sx * 2.6, 0.35 + 0.9 * sp, sz * 3.0 + 0.25));
          float k1 = 1.0 - exp(-age * 7.0);
          p += dir * k1 * (0.12 + 0.34 * sp);
          p.y += age * (0.05 + 0.06 * sp) - 0.03 * k1;
          p.x += sin(age * 1.7 + sp * 30.0) * 0.02 * age;
          vec4 mv = uBaseView * modelMatrix * vec4(p, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.2, -mv.z);
          float core = (0.012 + 0.03 * k1 + 0.012 * age) * uPxH / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 160.0);
          float life = 1.0 - age / uLife;
          vA = (0.35 + 0.65 * fract(sp * 7.3)) * life * life * smoothstep(0.0, 0.03, age) * clamp((core*core)/(size*size), 0.02, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          if(z < 0.4) vA = 0.0;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vA; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = sqrt(dot(c,c))*2.0; if(r>1.0) discard;
          float fall = mix(exp(-r*r*3.0), 0.8, vSoft) * (1.0 - smoothstep(0.85, 1.0, r));
          gl_FragColor = vec4(uColor * vA * fall * 1.5, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dust = new THREE.Points(g, mat);
    this.dust.frustumCulled = false;
    this.rig.add(this.dust);

    this.group.add(this.rig);
  }

  /** put the row at builder A's STUDIO.slots.floor (yaw 0 = along +x facing +z) */
  place(p: { pos: THREE.Vector3Like; yaw?: number; scale?: number }) {
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.set(0, p.yaw ?? 0, 0);
    this.group.scale.setScalar(p.scale ?? 1);
    this.group.updateMatrixWorld(true);
  }

  /** the camera kick at t from whichever plaque just slammed (0..1) */
  kick(t: number) {
    let k = 0;
    for (const tl of this.times) k = Math.max(k, dropState(t, tl).kick);
    return k;
  }

  /** pose the whole row for time t (plaques land by themselves on their words) */
  update(t: number, o: RowOpts = {}) {
    const RH = ROW.rail.h;
    this.rig.position.y = o.rise ?? 0;
    const count = o.count;
    const glow = o.glow ?? 1;
    const lamps = o.lamps ?? 1;
    let kick = 0;
    let down = 0;
    for (let k = 0; k < 5; k++) {
      const tl = this.times[k];
      // forced count: the first `count` are seated, the rest absent
      const s = count == null ? dropState(t, tl) : k < count ? dropState(tl + 10, tl) : dropState(-1e9, tl);
      if (s.landed) down++;
      kick = Math.max(kick, count == null ? s.kick : 0);
      const litK = typeof o.lit === 'function' ? o.lit(k) : (o.lit ?? 1);
      const x = FloorRow.slotX(k);
      // seated: bottom edge ROW.seat below the cap; the plate leans back by ROW.tilt about its bottom edge
      const yc = RH - ROW.seat + (PLAQUE.h / 2) * Math.cos(ROW.tilt);
      const zc = ROW.slotZ - (PLAQUE.h / 2) * Math.sin(ROW.tilt);
      this.plaques[k].set({
        pos: { x, y: yc, z: zc },
        pitch: -ROW.tilt,
        show: s.show,
        y: s.y,
        tilt: s.tilt,
        squash: s.squash,
        lit: s.lit * litK,
        glow,
        click: s.click,
        clickAmt: s.clickAmt,
        lamp: s.lamp * lamps * Math.max(0.35, litK),
      });
      const lampOn = s.lamp * lamps * Math.max(0.25, litK);
      this.lampMats[k].color.set(QZ.bulb).multiplyScalar(0.04 + 5.5 * lampOn);
      this.lampGlowMats[k].opacity = 0.9 * lampOn;
      this.lampGlows[k].visible = lampOn > 0.01;
      this.dustU.uAge.value[k] = o.dust === false || count != null ? -1 : s.dustAge;
    }
    this._lastKick = kick;
    // the header and its marquee bulbs chasing on the beat
    const hdr = o.header ?? 1;
    this.headerMat.color.set(QZ.bulb).multiplyScalar(0.12 + 1.6 * hdr);
    const chase = o.chase ?? 1;
    const beat = this.clock.map.timeToBeat(t);
    const c = new THREE.Color();
    const base = new THREE.Color(QZ.bulb);
    const nRow = this.bulbN / 2;
    for (let i = 0; i < this.bulbN; i++) {
      const j = this.bulbX[i];
      const ph = ((j + (i < nRow ? 0 : 2)) % 4) / 4;
      const on = ((beat * 2 + ph * 4) % 4) / 4;
      const lit = chase > 0 ? 0.45 + 0.55 * (1 - chase + chase * (on < 0.5 ? 1 : 0.15)) : 0.45;
      c.copy(base).multiplyScalar((0.04 + 2.1 * lit) * hdr);
      this.bulbs.setColorAt(i, c);
    }
    if (this.bulbs.instanceColor) this.bulbs.instanceColor.needsUpdate = true;
    this.dustU.uTime.value = t;
    this.group.updateMatrixWorld(true);
    return { kick, down };
  }

  /** world centre of plaque k's face, seated (after update) */
  anchor(k: number, out = new THREE.Vector3()) {
    const RH = ROW.rail.h;
    const yc = RH - ROW.seat + (PLAQUE.h / 2) * Math.cos(ROW.tilt);
    const zc = ROW.slotZ - (PLAQUE.h / 2) * Math.sin(ROW.tilt);
    out.set(FloorRow.slotX(k), yc + this.rig.position.y, zc);
    return out.applyMatrix4(this.group.matrixWorld);
  }
  /** world centre of slot k's mouth on the rail top */
  slot(k: number, out = new THREE.Vector3()) {
    out.set(FloorRow.slotX(k), ROW.rail.h + this.rig.position.y, ROW.slotZ);
    return out.applyMatrix4(this.group.matrixWorld);
  }
  /** world centre of the header sign on the rail's face */
  headerAnchor(out = new THREE.Vector3()) {
    out.set(0, ROW.rail.h * 0.5 + this.rig.position.y, ROW.rail.d / 2);
    return out.applyMatrix4(this.group.matrixWorld);
  }
  /** world unit vector the row faces (toward the audience) */
  normal(out = new THREE.Vector3()) {
    const q = new THREE.Quaternion();
    this.group.getWorldQuaternion(q);
    return out.set(0, 0, 1).applyQuaternion(q);
  }
}

// ---------------------------------------------------------------- helpers
let radial: THREE.Texture | null = null;
function radialTex() {
  if (radial) return radial;
  const [cv, c] = mkCanvas(128, 128);
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  radial = tex(cv, false);
  return radial;
}

/** the header's glowing letters (white on black, for additive glass), fitted to the panel */
async function headerTex(words: string, w: number, h: number, renderer?: THREE.WebGLRenderer) {
  await loadCanvasFonts();
  const W = 4096;
  const H = Math.round((W * h) / w);
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  const r = fitText(c, words, { x: 0, y: 0, w: W, h: H }, { id: 'quiz/plaques/header', family: CF.display, weight: 400, maxSize: H * 0.86, minSize: H * 0.3, tracking: 0.22, upper: true, maxLines: 1, padding: H * 0.1 });
  // a soft halo under crisp letters (glass lit from behind)
  c.filter = `blur(${Math.round(H * 0.05)}px)`;
  c.fillStyle = 'rgba(255,255,255,0.45)';
  drawFitted(c, r);
  c.filter = 'none';
  c.fillStyle = '#fff';
  drawFitted(c, r);
  return tex(cv, false, renderer);
}
