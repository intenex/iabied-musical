import * as THREE from 'three';
import { hash } from '../kit/anim.ts';
import { move } from '../kit/motion.ts';
import { LD } from '../songs/ladder/palette.ts';
import { NeonSign, neonFrame, ldSurface, strike, unstrike, flicker, sputter, chase, steps, warm, type GasName, type NeonFrame } from './ld-neon.ts';
import { EnamelPlate, WorkLamp, lampOn, enamelFontsReady, type EnamelOpts, type EnamelUpdate, type EnamelStyle } from './ld-signs-enamel.ts';
import { NixieRow, type NixieOpts, type NixieUpdate } from './ld-signs-nixie.ts';
import { ldPaint, nightLight } from './ld-signs-mat.ts';

export { EnamelPlate, WorkLamp, lampOn, enamelFontsReady, NixieRow, strike, unstrike, flicker, sputter, chase, steps, warm, ldPaint, nightLight };
export type { EnamelOpts, EnamelUpdate, EnamelStyle, NixieOpts, NixieUpdate };

/**
 * THE SIGN SHOP: No. 17 "Ladder in the Dark" (builder D owns it; A, B, C and
 * E build on it). Everything a neon night bolts to a tower besides the ladder:
 * porcelain enamel plates (the honest medium: every warning and every caption
 * that says how an image maps to AI), the AI companies' signs at the towers'
 * feet, stylized fictional flags in neon, rotating double-sided sign mounts,
 * the Nixie-tube calculator, and bulb chaser borders. Real scale: metres.
 * Built on A's neon kit (heroes/ld-neon.ts: NeonSign tubes and lettering, the
 * behaviours, and THE NIGHT's light model: every surface here is lit by the
 * signs' line lights and sits in the haze and cloud; the work lamps and the
 * Nixies are lights on that model too).
 * Every behaviour is a pure function of time; pass sub.frameT as `t` for
 * strikes and flickers (a stutter keyed on sub.t blurs into a dim average),
 * and sub.t for motion (a mount's spin), so it motion-blurs. Call
 * `NIGHT.hook(ctx.group)` once in your section's setup (ld-neon) so the lights reach the shaders.
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { EnamelPlate, CompanySign, NeonFlag, FLAGS, SignMount, spin, NixieRow, ChaserBorder, RegisterSign,
 *            lampOn, signShopReady } from '../../../heroes/ld-signs.ts';
 *   await signShopReady();                         // fonts for the enamel (call once in setup)
 *   (strike, unstrike, flicker, sputter, chase, steps, warm are re-exported from ld-neon, so every sign stutters alike)
 *
 *   // 1. PORCELAIN ENAMEL PLATES (origin at the plate's centre, face +z; a caged work lamp above it)
 *   const p = await EnamelPlate.create({ id: 'ladder/intro/danger', style: 'danger' | 'caption' | 'notice',
 *       head?: SHARED.danger.head, lines: SHARED.danger.lines, redLines?: [1], width?: 1.2, height?: 0.8,
 *       seed?, wear?: 0.5, maxLines?: 2, lamp?: true, lampPower? });
 *   group.add(p.group);
 *   p.update(t, { lamp: lampOn(t, tClick), level: blackout });   // the plate is dark until its lamp clicks on
 *   p.width, p.height, p.lamp (WorkLamp: .group, .power, .setLevel(l))
 *   A plate's words are fired in: a second line arriving later is a second (rider) plate bolted under it with
 *   its own lamp, the way real towers carry them (the bridge's race plate does this).
 *
 *   // 2. THE COMPANIES' SIGNS (neon block caps on standoffs over a painted steel can; origin at the bottom centre
 *   //    of the can, face +z)
 *   const s = new CompanySign({ name: 'AI CO.', sub?: 'OPEN 24 HRS', cap?: 0.5, seed?, dead?: -1 | letterIndex,
 *       shape?: 'box' | 'arrow' | 'banner', paint?: colour, light?: 1 (power scale; 0 = none) });
 *   s.update(t, { on?: tStrike, level?: 1, cin?, warm?: 0..1 });   // each letter strikes with its own stutter after
 *                                                     // `on`; warm = the electrodes' dull glow before the strike;
 *   s.width, s.height                                 // the dead letter flickers forever
 *
 *   // 3. FLAGS (stylized and fictional: violet, green and white neon over a wavy-cut painted steel flag;
 *   //    origin at the flag's centre, face +z)
 *   FLAGS: { id, name }[]  (14 designs: stripes, chevrons, rings, steps, waves, columns…; never a real flag)
 *   const f = new NeonFlag({ design: 0..13 | id, width?: 1.2, seed?, pole?: true, light?: 1 });
 *   f.update(t, { level?: 1, on?: tStrike, cin? });
 *
 *   // 4. ROTATING DOUBLE-SIDED MOUNTS (a vertical spindle; origin at the spindle's foot)
 *   const m = new SignMount({ height: 1.0 });
 *   m.setFaces(front, back?);                       // your objects, centred on the spindle; back faces −z
 *   m.update(t, [spin(t0, dur, turns?: 0.5, over?: 0.12), …]);   // sub.t: angle = Σ turns · 2π, with overshoot
 *   m.faceShowing(t, spins) → 'front' | 'back'      // which face is toward +z at t (swap a hidden face while edge-on)
 *   m.edgeOn(t, spins) → 0..1                       // 1 when the sign is edge-on to +z;  spinAngle(t, spins)
 *
 *   // 5. THE NIXIE DISPLAY (see ld-signs-nixie.ts)
 *   const nx = await NixieRow.create({ count: 7, tubeHeight?: 0.5 });
 *   nx.update(t, { show: '257,000', roll?: { t0, dur }, level?, strikeAt? });   nx.width
 *
 *   // 6. CHASER BORDERS (incandescent bulbs round a rectangle; origin at its centre, face +z)
 *   const b = new ChaserBorder({ width, height, spacing?: 0.08, bulb?: 0.018, color?: LD.gold, light?: 1 });
 *   b.update(t, { rate?: 10, period?: 3, level?: 1, mode?: 'chase' | 'all' | 'blink' });
 *
 *   // 7. THE `$` REGISTER SIGN (a gold neon `$` in a chaser-bulb roundel that rings: A's "hear the money ring")
 *   const r = new RegisterSign({ size?: 1.2, coins?: 7, light?: 1 });   // origin at the roundel's BACK centre, face +z
 *   r.update(t, { on?, ring?: t | [t…], level?, cin? });  // each ring: the `$` flashes, the bulbs race, coins chase
 *                                                          // down the chute, its NIGHT light flashes gold
 *
 *   // 8. THE WORLD LAB'S RING (a vast vertical neon ring haloing the world ladder's foot, its name round the top)
 *   const ring = new WorldRing({ text: SHARED.worldLab.ring });  ring.mount(worldLadder);   // at RING, ladder-local
 *   ring.update(t, { on?: tStrike, rise?: 0.3, lettersOn?, letterStep?: 0.022, level?, cin? });   // no `on` = fully
 *                                                     // lit with its beam chasing round
 */

/** fonts the shop draws with; await once in setup */
export async function signShopReady() {
  await enamelFontsReady();
}

const lin = (c: THREE.ColorRepresentation) => new THREE.Color(c);

// ---------------------------------------------------------------- 2. company signs
export interface CompanySignOpts {
  name: string;
  sub?: string;
  /** cap height of the name (m), default 0.5 */
  cap?: number;
  seed?: number;
  /** index of a letter that never quite works (-1 = none; default: seeded, one sign in three) */
  dead?: number;
  shape?: 'box' | 'arrow' | 'banner';
  /** the can's paint (default: a seeded dark sign-paint) */
  paint?: THREE.ColorRepresentation;
  /** the light the sign throws on THE NIGHT (power scale; default 1, 0 = none) */
  light?: number;
  /** a QA id prefix for the lettering's fit (default 'ladder/signs/<name>') */
  id?: string;
  /** unused (kept so callers may pass cin.envMap) */
  env?: THREE.Texture;
}

const PAINTS = ['#1a1d23', '#231a1c', '#1a221f', '#1d1b24', '#202020'];

export class CompanySign {
  /** origin at the bottom centre of the can; face +z */
  readonly group = new THREE.Group();
  readonly width: number;
  readonly height: number;
  readonly neon = new NeonSign({});
  private glyphs: number[][] = [];
  private border: number[] = [];
  private subIds: number[] = [];
  private allIds: number[] = [];
  private seed: number;
  private dead: number;
  constructor(o: CompanySignOpts) {
    const cap = o.cap ?? 0.5;
    this.seed = o.seed ?? 0;
    const s = this.neon;
    const lift = cap * 0.16;
    const pad = cap * 0.5;
    const hName = cap + pad * 1.6;
    const nameY = hName / 2 - cap * 0.04;
    // the name in block caps, fitted to its row (the box is generous; the can is sized to the ink after)
    const fName = neonFrame({ x: 0, y: nameY, z: 0 });
    const boxW = cap * (0.95 * o.name.length + 0.6);
    const T = s.text(o.name, {
      id: `${o.id ?? `ladder/signs/${o.name}`}/name`, frame: fName, box: { w: boxW, h: cap * 1.5 }, style: 'block',
      gas: 'white', maxCap: cap, minCap: cap * 0.85, maxLines: 1, padding: cap * 0.1, tracking: 0.12, mount: lift,
      radius: Math.max(0.006, cap * 0.03), seed: this.seed * 31,
    });
    this.glyphs = T.glyphs.filter((g) => g.length);
    const w = (this.width = T.ink.x1 - T.ink.x0 + pad * 2);
    const cx = (T.ink.x0 + T.ink.x1) / 2;
    this.dead = o.dead ?? (hash(this.seed * 5.1) < 0.34 ? Math.floor(hash(this.seed * 2.3) * this.glyphs.length) : -1);
    // the can (painted steel; THE NIGHT lights it, so the tubes light their own backer)
    const shape = o.shape ?? (['box', 'arrow', 'banner'] as const)[Math.floor(hash(this.seed * 9.7) * 3)];
    const L = cx - w / 2, R = cx + w / 2;
    const outline: [number, number][] =
      shape === 'arrow'
        ? [[L, 0], [R, 0], [R + hName * 0.38, hName / 2], [R, hName], [L, hName]]
        : shape === 'banner'
          ? [[L - hName * 0.25, 0], [R + hName * 0.25, 0], [R, hName / 2], [R + hName * 0.25, hName], [L - hName * 0.25, hName], [L, hName / 2]]
          : [[L, 0], [R, 0], [R, hName], [L, hName]];
    const depth = cap * 0.28;
    const paint = o.paint ?? PAINTS[Math.floor(hash(this.seed * 4.4) * PAINTS.length)];
    const canMat = ldSurface({ color: paint, rough: 0.45, wet: 0.55, f0: 0.045, grit: 6 });
    const sh = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const can = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: cap * 0.02, bevelSize: cap * 0.02, bevelSegments: 2 }), canMat);
    can.position.z = -depth;
    this.group.add(can);
    // the border tube round the can's face (inset along each corner's bisector)
    const inset = cap * 0.16;
    const n = outline.length;
    const bpts: [number, number][] = outline.map((p, i) => {
      const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n];
      const e1 = new THREE.Vector2(p[0] - a[0], p[1] - a[1]).normalize();
      const e2 = new THREE.Vector2(b[0] - p[0], b[1] - p[1]).normalize();
      const n1 = new THREE.Vector2(-e1.y, e1.x), n2 = new THREE.Vector2(-e2.y, e2.x);
      const bis = n1.add(n2).normalize();
      const k = inset / Math.max(0.35, bis.dot(new THREE.Vector2(-e2.y, e2.x)));
      return [p[0] + bis.x * k, p[1] + bis.y * k];
    });
    const fb = neonFrame({ x: 0, y: 0, z: 0 });
    this.border = [s.tube2(fb, bpts, { gas: 'white', closed: true, mount: lift, radius: Math.max(0.005, cap * 0.022), gain: 0.8, seed: this.seed * 31 + 900 })];
    let h = hName;
    // the sub sign hangs below on two rods
    if (o.sub) {
      const subCap = cap * 0.42;
      const sw = subCap * (0.95 * o.sub.length + 1.2);
      const shH = subCap * 1.9;
      const subMat = ldSurface({ color: paint, rough: 0.45, wet: 0.55, grit: 6 });
      const sub = new THREE.Mesh(new THREE.BoxGeometry(sw, shH, depth * 0.6), subMat);
      sub.position.set(cx, -shH / 2 - cap * 0.25, -depth * 0.3);
      this.group.add(sub);
      for (const x of [-sw * 0.35, sw * 0.35]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(cap * 0.012, cap * 0.012, cap * 0.3, 6), canMat);
        rod.position.set(cx + x, -cap * 0.12, -depth * 0.3);
        this.group.add(rod);
      }
      const fs = neonFrame({ x: cx, y: -cap * 0.25 - shH / 2, z: 0 });
      const ST = s.text(o.sub, {
        id: `${o.id ?? `ladder/signs/${o.name}`}/sub`, frame: fs, box: { w: sw, h: shH }, style: 'block', gas: 'white',
        maxCap: subCap, minCap: subCap * 0.7, maxLines: 1, padding: subCap * 0.35, tracking: 0.15, mount: lift * 0.7,
        radius: Math.max(0.005, subCap * 0.03), seed: this.seed * 31 + 500,
      });
      this.subIds = ST.tubes;
      h += shH + cap * 0.25;
      if ((o.light ?? 1) > 0) s.light(ST.tubes, { p0: { x: cx - sw * 0.35, y: fs.origin.y, z: 0.25 }, p1: { x: cx + sw * 0.35, y: fs.origin.y, z: 0.25 }, power: 0.6 * (o.light ?? 1) });
    }
    this.height = h;
    // the transformer on the can's roof, its GTO cable down the back, a red pilot lamp
    const trMat = ldSurface({ color: '#202326', rough: 0.4, metal: 0.3, wet: 0.5 });
    const tr = new THREE.Mesh(new THREE.BoxGeometry(cap * 0.55, cap * 0.35, cap * 0.3), trMat);
    tr.position.set(R - w * 0.2, hName + cap * 0.18, -depth * 0.5);
    this.group.add(tr);
    const pilot = new THREE.Mesh(new THREE.SphereGeometry(cap * 0.022, 10, 8), new THREE.MeshBasicMaterial({ color: lin(LD.danger).multiplyScalar(4) }));
    pilot.position.set(R - w * 0.2 + cap * 0.16, hName + cap * 0.22, -depth * 0.5 + cap * 0.16);
    this.group.add(pilot);
    s.wire([
      { x: R - w * 0.2 - cap * 0.2, y: hName + cap * 0.05, z: -depth * 0.8 },
      { x: R - w * 0.2 - cap * 0.5, y: hName - cap * 0.1, z: -depth * 1.05 },
      { x: cx, y: hName * 0.5, z: -depth * 1.06 },
    ], cap * 0.012);
    if ((o.light ?? 1) > 0) {
      const all = this.glyphs.flat();
      s.light(all, { p0: { x: T.ink.x0, y: nameY, z: 0.3 }, p1: { x: T.ink.x1, y: nameY, z: 0.3 }, power: 1.4 * (o.light ?? 1) });
      s.light(this.border, { p0: { x: L, y: hName * 0.5, z: 0.2 }, p1: { x: R, y: hName * 0.5, z: 0.2 }, power: 0.5 * (o.light ?? 1) });
    }
    s.build();
    this.group.add(s.group);
    this.allIds = [...this.glyphs.flat(), ...this.border, ...this.subIds];
  }
  /**
   * t = sub.frameT. on: the strike (each letter its own stutter after it); level: the blackout; warm: 0..1 the
   * electrodes' dull orange glow before the strike (A's intro warms them up from black), via ld-neon's electrodes()
   */
  update(t: number, u: { on?: number; level?: number; cin?: { pxH: number }; warm?: number } = {}) {
    const lv = u.level ?? 1;
    const on = u.on ?? -Infinity;
    const s = this.neon;
    const lit = Number.isFinite(on);
    // the kit's electrode glow (guarded: an older kit without it simply shows none)
    const el = (s as unknown as { electrodes?: (ids: number[], g: number) => void }).electrodes;
    if (el) el.call(s, this.allIds, u.warm ?? 0);
    this.glyphs.forEach((ids, i) => {
      const t0 = on + hash(i * 3.3 + this.seed) * 0.28;
      let l = lit ? strike(t, t0, i + this.seed * 17) : 1;
      if (i === this.dead) l *= flicker(t, i + this.seed * 7, 0.55);
      s.set(ids, l);
    });
    s.set(this.border, lit ? strike(t, on + 0.33, this.seed * 3 + 99) : 1);
    s.set(this.subIds, lit ? strike(t, on + 0.45, this.seed * 5 + 41) : 1);
    s.update(u.cin ?? { pxH: 1080 }, { master: lv });
  }
}

// ---------------------------------------------------------------- 3. flags
type FlagCol = 'v' | 'g' | 'w';
interface FlagStroke {
  c: FlagCol;
  /** points in flag units: x −0.75..0.75, y −0.5..0.5 */
  p: [number, number][];
  closed?: boolean;
}
const circle = (cx: number, cy: number, r: number, a0 = 0, a1 = Math.PI * 2, n = 28): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as [number, number];
  });
const hline = (y: number, x0 = -0.62, x1 = 0.62): [number, number][] => [
  [x0, y],
  [x1, y],
];
/** 14 stylized, fictional flags (neon in violet, green and white; no real flag or arrangement) */
const FLAG_DEFS: { id: string; name: string; strokes: FlagStroke[] }[] = [
  { id: 'tribar', name: 'three bars', strokes: [{ c: 'v', p: hline(0.25) }, { c: 'w', p: hline(0) }, { c: 'g', p: hline(-0.25) }] },
  { id: 'chevron', name: 'chevron and two stripes', strokes: [{ c: 'g', p: [[-0.62, 0.4], [-0.12, 0], [-0.62, -0.4]] }, { c: 'v', p: hline(0.18, -0.02, 0.62) }, { c: 'v', p: hline(-0.18, -0.02, 0.62) }] },
  { id: 'ringbar', name: 'ring on a bar', strokes: [{ c: 'g', p: hline(0, -0.62, 0.62) }, { c: 'v', p: circle(-0.22, 0, 0.26) }] },
  { id: 'diagonal', name: 'diagonal and two dots', strokes: [{ c: 'w', p: [[-0.62, -0.42], [0.62, 0.42]] }, { c: 'g', p: circle(-0.36, 0.2, 0.08) }, { c: 'v', p: circle(0.36, -0.2, 0.08) }] },
  { id: 'zigzag', name: 'zigzag', strokes: [{ c: 'g', p: [[-0.62, 0], [-0.42, 0.2], [-0.21, -0.2], [0, 0.2], [0.21, -0.2], [0.42, 0.2], [0.62, 0]] }, { c: 'v', p: hline(0.36) }, { c: 'v', p: hline(-0.36) }] },
  { id: 'triangle', name: 'triangle and dot', strokes: [{ c: 'w', p: [[-0.62, 0.4], [0.0, 0], [-0.62, -0.4]] }, { c: 'v', p: circle(-0.4, 0, 0.09) }, { c: 'g', p: hline(0, 0.12, 0.62) }] },
  { id: 'sunrise', name: 'three arcs', strokes: [{ c: 'v', p: circle(0, -0.42, 0.18, 0, Math.PI) }, { c: 'g', p: circle(0, -0.42, 0.34, 0, Math.PI) }, { c: 'w', p: circle(0, -0.42, 0.5, 0.25, Math.PI - 0.25) }] },
  { id: 'diamond', name: 'diamond between bars', strokes: [{ c: 'g', p: [[0, 0.3], [0.26, 0], [0, -0.3], [-0.26, 0], [0, 0.3]] }, { c: 'v', p: hline(0, -0.62, -0.34) }, { c: 'v', p: hline(0, 0.34, 0.62) }] },
  { id: 'waves', name: 'two waves', strokes: [0.16, -0.16].map((y, k) => ({ c: (k ? 'v' : 'w') as FlagCol, p: Array.from({ length: 25 }, (_, i) => [-0.62 + (1.24 * i) / 24, y + 0.09 * Math.sin(i * 0.78 + k)] as [number, number]) })) },
  { id: 'steps', name: 'three steps', strokes: [{ c: 'w', p: [[-0.62, -0.36], [-0.25, -0.36], [-0.25, -0.08], [0.12, -0.08], [0.12, 0.2], [0.5, 0.2], [0.5, 0.4]] }, { c: 'g', p: circle(-0.4, 0.22, 0.08) }] },
  { id: 'twins', name: 'two rings', strokes: [{ c: 'v', p: circle(-0.14, 0, 0.24) }, { c: 'g', p: circle(0.14, 0, 0.24) }] },
  { id: 'arrow', name: 'arrow over a bar', strokes: [{ c: 'g', p: [[-0.55, 0.12], [0.35, 0.12]] }, { c: 'g', p: [[0.15, 0.32], [0.4, 0.12], [0.15, -0.08]] }, { c: 'v', p: hline(-0.28) }] },
  { id: 'columns', name: 'three columns', strokes: [{ c: 'v', p: [[-0.3, -0.38], [-0.3, 0.05]] }, { c: 'g', p: [[0, -0.38], [0, 0.28]] }, { c: 'w', p: [[0.3, -0.38], [0.3, -0.12]] }, { c: 'v', p: hline(0.4, -0.5, 0.5) }] },
  { id: 'spiral', name: 'spiral and stripe', strokes: [{ c: 'w', p: Array.from({ length: 40 }, (_, i) => { const a = i * 0.36; const r = 0.03 + i * 0.0065; return [-0.25 + Math.cos(a) * r, 0.02 + Math.sin(a) * r] as [number, number]; }) }, { c: 'g', p: hline(-0.36, -0.62, 0.62) }, { c: 'v', p: hline(0.36, 0.1, 0.62) }] },
];
export const FLAGS = FLAG_DEFS.map(({ id, name }) => ({ id, name }));

const FLAG_GAS: Record<FlagCol, GasName> = { v: 'violet', g: 'green', w: 'white' };
const FLAG_HALO: Record<FlagCol, string> = { v: LD.flagViolet, g: LD.flagGreen, w: LD.climber };
const FLAG_PAINT: Record<FlagCol, string> = { v: '#3a2a55', g: '#1f4a34', w: '#4a4d58' };

export interface NeonFlagOpts {
  design: number | string;
  /** width (m), default 1.2 (height is 2/3 of it, plus the wave) */
  width?: number;
  seed?: number;
  /** a hoist pole on the left (default true) */
  pole?: boolean;
  /** the light the flag throws on THE NIGHT (power scale; default 1, 0 = none) */
  light?: number;
  env?: THREE.Texture;
}

export class NeonFlag {
  /** origin at the flag's centre; face +z */
  readonly group = new THREE.Group();
  readonly width: number;
  readonly height: number;
  readonly design: number;
  readonly neon = new NeonSign({});
  private ids: number[] = [];
  private seed: number;
  constructor(o: NeonFlagOpts) {
    const di = typeof o.design === 'number' ? ((o.design % FLAG_DEFS.length) + FLAG_DEFS.length) % FLAG_DEFS.length : Math.max(0, FLAG_DEFS.findIndex((d) => d.id === o.design));
    this.design = di;
    const def = FLAG_DEFS[di];
    const W = (this.width = o.width ?? 1.2);
    const H = (this.height = W * (2 / 3));
    this.seed = o.seed ?? di;
    const k = W / 1.5; // flag units → metres
    const amp = 0.035; // the wave in flag units
    const wave = (x: number, y: number): [number, number] => {
      const u = (x + 0.75) / 1.5; // 0 at the hoist
      return [x, y + amp * Math.sin(u * Math.PI * 2.2 + 0.4) * u];
    };
    // the wavy-cut steel flag, painted with the design in dim sign paint (it reads as a flag even unlit)
    const cv = document.createElement('canvas');
    cv.width = 768;
    cv.height = 512;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#16181d';
    c.fillRect(0, 0, 768, 512);
    for (let i = 0; i < 300; i++) {
      c.fillStyle = `rgba(${hash(i) < 0.5 ? '0,0,0' : '70,74,84'},${0.05 + 0.08 * hash(i * 3.1)})`;
      c.beginPath();
      c.arc(hash(i * 1.7) * 768, hash(i * 2.3) * 512, 2 + 9 * hash(i * 4.1), 0, Math.PI * 2);
      c.fill();
    }
    const toPx = ([x, y]: [number, number]) => [((x + 0.75) / 1.5) * 768, (0.5 - y) * 512];
    for (const s of def.strokes) {
      c.strokeStyle = FLAG_PAINT[s.c];
      c.lineWidth = 46;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      s.p.forEach((q, i) => {
        const [px, py] = toPx(q);
        if (i) c.lineTo(px, py);
        else c.moveTo(px, py);
      });
      c.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 8;
    const shape = new THREE.Shape();
    const N = 30;
    for (let i = 0; i <= N; i++) {
      const [x, y] = wave(-0.75 + (1.5 * i) / N, -0.5);
      if (i) shape.lineTo(x * k, y * k);
      else shape.moveTo(x * k, y * k);
    }
    for (let i = N; i >= 0; i--) {
      const [x, y] = wave(-0.75 + (1.5 * i) / N, 0.5);
      shape.lineTo(x * k, y * k);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.012 * k, bevelEnabled: false, curveSegments: 4 });
    geo.translate(0, 0, -0.012 * k);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) / k + 0.75) / 1.5, pos.getY(i) / k + 0.5);
    this.group.add(new THREE.Mesh(geo, ldPaint({ map: tex, rough: 0.45, wet: 0.5, side: THREE.DoubleSide })));
    const s = this.neon;
    const f = neonFrame({ x: 0, y: 0, z: 0 });
    const lift = 0.05 * k;
    const r = Math.max(0.006, 0.011 * k);
    // the border tube follows the cut
    const border: [number, number][] = [];
    const bi = 0.07;
    for (let i = 0; i <= 16; i++) border.push(wave(-0.75 + bi + ((1.5 - 2 * bi) * i) / 16, 0.5 - bi).map((v) => v * k) as [number, number]);
    for (let i = 16; i >= 0; i--) border.push(wave(-0.75 + bi + ((1.5 - 2 * bi) * i) / 16, -0.5 + bi).map((v) => v * k) as [number, number]);
    const main = def.strokes[0].c;
    this.ids.push(s.tube2(f, border, { gas: FLAG_GAS[main], closed: true, mount: lift, radius: r * 0.8, gain: 0.75, standoffs: 0.3, seed: this.seed * 17 }));
    for (const st of def.strokes) {
      const pts = st.p.map((q) => wave(q[0], q[1]).map((v) => v * k) as [number, number]);
      this.ids.push(s.tube2(f, pts, { gas: FLAG_GAS[st.c], mount: lift, radius: r, standoffs: 0.3, seed: this.seed * 17 + this.ids.length }));
    }
    if ((o.light ?? 1) > 0) s.light(this.ids, { p0: { x: -0.5 * k, y: 0, z: 0.3 * k }, p1: { x: 0.5 * k, y: 0, z: 0.3 * k }, color: FLAG_HALO[main], power: 0.8 * (o.light ?? 1) * k });
    s.build();
    this.group.add(s.group);
    // a hoist pole on the left
    if (o.pole !== false) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012 * k, 0.012 * k, H * 1.25, 8), ldSurface({ color: LD.steel, rough: 0.35, metal: 0.5, wet: 0.6 }));
      pole.position.set(-0.75 * k - 0.02 * k, -H * 0.08, -0.005 * k);
      this.group.add(pole);
    }
  }
  update(t: number, u: { level?: number; on?: number; cin?: { pxH: number } } = {}) {
    const s = this.neon;
    this.ids.forEach((id, i) => s.set(id, u.on != null ? strike(t, u.on + hash(i * 2.1 + this.seed) * 0.2, i + this.seed * 11) : 1));
    s.update(u.cin ?? { pxH: 1080 }, { master: u.level ?? 1 });
  }
}

// ---------------------------------------------------------------- 4. rotating mounts
export interface Spin {
  t0: number;
  dur: number;
  /** turns (0.5 = a flip to the other face) */
  turns: number;
  over: number;
}
/** a spin starting at t0 lasting dur s, `turns` turns (0.5 = flip), overshooting by `over` of a half-turn then settling */
export function spin(t0: number, dur: number, turns = 0.5, over = 0.12): Spin {
  return { t0, dur, turns, over };
}
/** the mount's angle (radians) at t for a list of spins */
export function spinAngle(t: number, spins: Spin[]) {
  let a = 0;
  for (const s of spins) {
    const ov = s.over / Math.max(0.25, Math.abs(s.turns) * 2);
    a += s.turns * Math.PI * 2 * move(t, s.t0, s.t0 + s.dur, { over: ov, settle: Math.min(0.6, s.dur * 0.8), pIn: 2.2, pOut: 2 });
  }
  return a;
}

export interface SignMountOpts {
  /** spindle height (m) */
  height: number;
  /** clearance width of the face (m), for the brackets (default 1.3) */
  width?: number;
  env?: THREE.Texture;
}

export class SignMount {
  /** origin at the spindle's foot; the face turns about +y */
  readonly group = new THREE.Group();
  /** the turning part: add faces through setFaces() */
  readonly rotor = new THREE.Group();
  private front?: THREE.Object3D;
  private back?: THREE.Object3D;
  readonly height: number;
  constructor(o: SignMountOpts) {
    const h = (this.height = o.height);
    const steel = ldSurface({ color: LD.steel, rough: 0.35, metal: 0.5, wet: 0.6 });
    const brass = ldSurface({ color: '#6a5232', rough: 0.3, metal: 0.85, wet: 0.3 });
    // spindle pipe and its bearings (top and bottom collars on fixed brackets reaching back to the tower)
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.012, h * 0.012, h * 1.12, 12), steel);
    sp.position.y = h * 0.5;
    this.rotor.add(sp);
    for (const y of [-h * 0.03, h * 1.03]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.03, h * 0.03, h * 0.05, 16), brass);
      col.position.y = y;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(h * 0.04, h * 0.04, h * 0.3), steel);
      arm.position.set(0, y, -h * 0.16);
      this.group.add(col, arm);
    }
    this.group.add(this.rotor);
  }
  /** faces centred on the spindle (x = 0), at mid-height; the back is turned to face −z */
  setFaces(front: THREE.Object3D, back?: THREE.Object3D) {
    if (this.front) this.rotor.remove(this.front);
    if (this.back) this.rotor.remove(this.back);
    this.front = front;
    this.back = back;
    this.rotor.add(front);
    if (back) {
      back.rotation.y = Math.PI;
      this.rotor.add(back);
    }
  }
  /** pose for sub.t */
  update(t: number, spins: Spin[] = []) {
    this.rotor.rotation.y = spinAngle(t, spins);
  }
  /** which face is toward +z at t */
  faceShowing(t: number, spins: Spin[]): 'front' | 'back' {
    const a = spinAngle(t, spins);
    return Math.cos(a) >= 0 ? 'front' : 'back';
  }
  /** 1 when edge-on to +z (a safe moment to swap a hidden face), 0 face-on */
  edgeOn(t: number, spins: Spin[]) {
    return 1 - Math.abs(Math.cos(spinAngle(t, spins)));
  }
}

// ---------------------------------------------------------------- 6. chaser borders
export interface ChaserOpts {
  width: number;
  height: number;
  /** a rectangle (default) or a circle of diameter `width` */
  shape?: 'rect' | 'circle';
  /** bulb spacing (m), default 0.08 */
  spacing?: number;
  /** bulb radius (m), default 0.018 */
  bulb?: number;
  color?: string;
  /** the light the bulbs throw on THE NIGHT (power scale; default 1, 0 = none) */
  light?: number;
  env?: THREE.Texture;
}
/** a chaser: element i lit while the wave passes it (rate in elements per second; duty = lit share of the period) */
function chaseOn(t: number, i: number, rate: number, period: number, duty = 0.34) {
  const pos = Math.floor(t * rate);
  return ((((pos - i) % period) + period) % period) < Math.max(1, Math.round(period * duty)) ? 1 : 0;
}
export class ChaserBorder {
  readonly group = new THREE.Group();
  readonly count: number;
  private bulbs: THREE.InstancedMesh;
  private col = new THREE.Color();
  private hot: THREE.Color;
  private cold = new THREE.Color('#2a2622');
  private lit = 0;
  constructor(o: ChaserOpts) {
    const sp = o.spacing ?? 0.08;
    const br = o.bulb ?? 0.018;
    const pts: [number, number][] = [];
    const W = o.width, H = o.height;
    const circ = o.shape === 'circle';
    const per = circ ? Math.PI * W : 2 * (W + H);
    const n = Math.max(4, Math.round(per / sp));
    for (let i = 0; i < n; i++) {
      if (circ) {
        const a = Math.PI / 2 - (i / n) * Math.PI * 2;
        pts.push([(Math.cos(a) * W) / 2, (Math.sin(a) * W) / 2]);
        continue;
      }
      let d = (i / n) * per;
      if (d < W) pts.push([-W / 2 + d, H / 2]);
      else if ((d -= W) < H) pts.push([W / 2, H / 2 - d]);
      else if ((d -= H) < W) pts.push([W / 2 - d, -H / 2]);
      else pts.push([-W / 2, -H / 2 + (d - W)]);
    }
    this.count = n;
    this.hot = new THREE.Color(o.color ?? LD.gold).lerp(new THREE.Color('#FFF4D6'), 0.55).multiplyScalar(6);
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(br, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), n);
    const sock = new THREE.InstancedMesh(new THREE.CylinderGeometry(br * 0.8, br * 0.9, br * 1.4, 10).rotateX(Math.PI / 2), ldSurface({ color: '#2a2622', rough: 0.35, metal: 0.6 }), n);
    const m = new THREE.Matrix4();
    pts.forEach(([x, y], i) => {
      m.makeTranslation(x, y, br * 1.6);
      this.bulbs.setMatrixAt(i, m);
      m.makeTranslation(x, y, br * 0.5);
      sock.setMatrixAt(i, m);
      this.bulbs.setColorAt(i, this.cold);
    });
    this.group.add(sock, this.bulbs);
    if ((o.light ?? 1) > 0) {
      const c = new THREE.Color(o.color ?? LD.gold);
      const p0 = new THREE.Vector3(-W / 2, 0, br * 6), p1 = new THREE.Vector3(W / 2, 0, br * 6);
      const k = 0.9 * (o.light ?? 1) * Math.max(0.5, W);
      nightLight(this.group, (out) => {
        if (this.lit <= 0.001) return;
        this.group.updateWorldMatrix(true, false);
        const M = this.group.matrixWorld;
        out.push({ p0: p0.clone().applyMatrix4(M), p1: p1.clone().applyMatrix4(M), c: c.clone().multiplyScalar(k * this.lit) });
      });
    }
  }
  update(t: number, u: { rate?: number; period?: number; level?: number; mode?: 'chase' | 'all' | 'blink' } = {}) {
    const lv = u.level ?? 1;
    const mode = u.mode ?? 'chase';
    let sum = 0;
    for (let i = 0; i < this.count; i++) {
      const on = mode === 'all' ? 1 : mode === 'blink' ? (Math.floor(t * (u.rate ?? 4)) % 2 === i % 2 ? 1 : 0) : chaseOn(t, i, u.rate ?? 10, u.period ?? 3);
      this.col.copy(this.cold).lerp(this.hot, on * lv);
      this.bulbs.setColorAt(i, this.col);
      sum += on * lv;
    }
    this.lit = sum / this.count;
    this.bulbs.instanceColor!.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- 7. the `$` register sign
export interface RegisterOpts {
  /** the roundel's diameter (m), default 1.2 */
  size?: number;
  /** coins in the chute under it (default 7; 0 = none) */
  coins?: number;
  seed?: number;
  /** the light it throws on THE NIGHT (power scale; default 1) */
  light?: number;
  id?: string;
}
/** a ring of the register: the `$` swells over-bright once, to `peak` x in `rise` s, and settles back over `fall` s
 *  (mv-flash, photosensitivity: it toggled 1.5x / 0.7x every 1/16 s for half a second, an 8 Hz strobe in the middle
 *  of the frame on "hear the money ring") */
export const REGISTER_RING = { peak: 1.5, rise: 0.07, fall: 0.55 };
/**
 * A cash-register sign: a gold neon `$` in a round painted can ringed with chaser bulbs, and under it a chute of
 * neon coins. Each ring: the `$` swells over-bright once, the bulbs race, and the coins chase down the chute (and
 * the light it throws on THE NIGHT flashes with it). Origin at the BACK centre of the roundel (mount it flat on a
 * tower); face +z.
 */
export class RegisterSign {
  readonly group = new THREE.Group();
  readonly neon = new NeonSign({});
  readonly size: number;
  private dollar: number[] = [];
  private coins: number[] = [];
  private bulbs: ChaserBorder;
  private seed: number;
  constructor(o: RegisterOpts = {}) {
    const D = (this.size = o.size ?? 1.2);
    this.seed = o.seed ?? 0;
    const s = this.neon;
    const depth = D * 0.12;
    // everything is built face-at-z=0 inside `face`, which sits one can-depth in front of the back
    const face = new THREE.Group();
    face.position.z = depth;
    this.group.add(face);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(D / 2, D / 2, depth, 48).rotateX(Math.PI / 2), ldSurface({ color: '#1d1a1f', rough: 0.45, wet: 0.55, grit: 6 }));
    can.position.z = -depth / 2;
    face.add(can);
    const f = neonFrame({ x: 0, y: 0, z: 0 });
    const T = s.text('$', { id: o.id ?? 'ladder/signs/register', frame: f, box: { w: D * 0.62, h: D * 0.62 }, style: 'block', gas: 'gold', maxLines: 1, mount: D * 0.05, radius: Math.max(0.007, D * 0.012), seed: this.seed * 13 });
    this.dollar = T.tubes;
    // a ring tube inside the bulbs
    const ring: [number, number][] = Array.from({ length: 49 }, (_, i) => [Math.cos((i / 48) * Math.PI * 2) * D * 0.38, Math.sin((i / 48) * Math.PI * 2) * D * 0.38]);
    this.dollar.push(s.tube2(f, ring, { gas: 'gold', mount: D * 0.04, radius: Math.max(0.006, D * 0.008), gain: 0.7, seed: this.seed * 13 + 50 }));
    // the coin chute: small neon coins down a strip below
    const nc = o.coins ?? 7;
    if (nc > 0) {
      const cw = D * 0.22;
      const chute = new THREE.Mesh(new THREE.BoxGeometry(cw * 1.3, cw * 1.1 * nc, depth * 0.6), ldSurface({ color: '#1d1a1f', rough: 0.45, wet: 0.55 }));
      chute.position.set(0, -D / 2 - (cw * 1.1 * nc) / 2 - D * 0.04, -depth * 0.3);
      face.add(chute);
      for (let i = 0; i < nc; i++) {
        const cy = -D / 2 - D * 0.04 - cw * 1.1 * (i + 0.5);
        const coin: [number, number][] = Array.from({ length: 25 }, (_, k) => [Math.cos((k / 24) * Math.PI * 2) * cw * 0.38, cy + Math.sin((k / 24) * Math.PI * 2) * cw * 0.3]);
        this.coins.push(s.tube2(f, coin, { gas: 'gold', mount: D * 0.03, radius: Math.max(0.005, D * 0.006), seed: this.seed * 13 + 80 + i, standoffs: 0 }));
      }
    }
    if ((o.light ?? 1) > 0) {
      s.light(this.dollar, { p0: { x: 0, y: -D * 0.2, z: D * 0.3 }, p1: { x: 0, y: D * 0.2, z: D * 0.3 }, power: 1.2 * (o.light ?? 1) * D });
      if (nc > 0) s.light(this.coins, { p0: { x: 0, y: -D * 0.6, z: D * 0.2 }, p1: { x: 0, y: -D * 0.6 - D * 0.24 * nc, z: D * 0.2 }, power: 0.5 * (o.light ?? 1) * D });
    }
    s.build();
    face.add(s.group);
    this.bulbs = new ChaserBorder({ width: D * 0.9, height: D * 0.9, shape: 'circle', spacing: D * 0.075, bulb: D * 0.016, light: 0.6 * (o.light ?? 1) });
    face.add(this.bulbs.group);
  }
  /** t = sub.frameT; ring: one time or several (each a ring of the register) */
  update(t: number, u: { on?: number; ring?: number | number[]; level?: number; cin?: { pxH: number } } = {}) {
    const s = this.neon;
    const lv = u.level ?? 1;
    const base = u.on != null ? strike(t, u.on, this.seed * 7 + 3) : 1;
    // the last ring at or before t
    let tr = -Infinity;
    const rings = u.ring == null ? [] : Array.isArray(u.ring) ? u.ring : [u.ring];
    for (const r of rings) if (r <= t && r > tr) tr = r;
    const since = t - tr;
    const R = REGISTER_RING, ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    const swell = since < 0 ? 0 : since < R.rise ? ease(since / R.rise) : 1 - ease((since - R.rise) / R.fall);
    const flash = 1 + (R.peak - 1) * swell;
    s.set(this.dollar, base * flash);
    this.coins.forEach((id, i) => {
      // after a ring the coins chase down the chute (two passes), otherwise they idle dim
      const k = Math.floor(since * 14);
      const on = since >= 0 && since < 1.2 ? ((k - i) % 4 === 0 || (k - i) % 4 === 1 ? 1 : 0.08) : 0.12;
      s.set(id, base * on);
    });
    s.update(u.cin ?? { pxH: 1080 }, { master: lv });
    this.bulbs.update(t, { rate: since >= 0 && since < 1.0 ? 26 : 6, level: base * lv });
  }
}

// ---------------------------------------------------------------- 8. the world lab's ring
/** where the ring sits on B's world ladder (ladder-local m): just behind the ladder's plane, its bottom on the roof */
export const RING = { y: 4.4, z: -3.0, radius: 8.0, gap: 0.36, cap: 0.7, segments: 32 };
/** THE MAST'S GAP (sweep 10 round 8, critic 8 #1: the lettering ran as one centred line, and the ladder's mast, which
 *  stands 3 m in front of the ring, cut it at the reveal: ONE WORLD LA, lattice, VERY NATION). The lettering's two
 *  phrases (split at its `·`, or `・` in Japanese) now stand either side of the mast as a sign-maker would set them:
 *  the first ends `mast / 2` m (along the arc) left of the top, the second starts `mast / 2` m right of it, the dot
 *  at the top behind the mast. `mast` = the clear width; the mast's centre column is about 2.9 m wide seen from the
 *  bridge's reveal. A text with no dot is set as one centred run, as before. `?ringgap=0` = the lettering as it was */
export const RING_GAP = { mast: 3.95 };
const ringGapOn = () => !(typeof location !== 'undefined' && location.search.includes('ringgap=0'));
export interface WorldRingOpts {
  /** the lettering round its top arc (SHARED.worldLab.ring) */
  text: string;
  radius?: number;
  cap?: number;
  id?: string;
  /** the light it throws on THE NIGHT (power scale; default 1) */
  light?: number;
}
/**
 * THE WORLD LAB'S RING (D's bridge strikes it; E's hook 3 keeps it): a vast vertical neon ring, two concentric white
 * tubes on a steel raceway, haloing the foot of the one world ladder (a nod to a particle-physics ring), its name in
 * open-face block caps round the top arc, and a bright "beam" segment chasing round it. Origin at the ring's centre,
 * face +z. `mount(ladder)` puts it at RING on B's ladder (ladder-local), so every section places it identically.
 *   const ring = new WorldRing({ text: SHARED.worldLab.ring });  ring.mount(ladder);
 *   ring.update(sub.frameT, { on?: tStrike, level?, cin })   // on: the ring's segments strike from the bottom up both
 *     sides, then its letters one by one; no `on` = fully lit, the beam running
 */
export class WorldRing {
  readonly group = new THREE.Group();
  readonly neon = new NeonSign({});
  readonly radius: number;
  private segs: { id: number; order: number }[] = [];
  private letters: number[][] = [];
  constructor(o: WorldRingOpts) {
    const R = (this.radius = o.radius ?? RING.radius);
    const cap = o.cap ?? RING.cap;
    const s = this.neon;
    const steel = ldSurface({ color: '#16181c', rough: 0.4, metal: 0.4, wet: 0.6 });
    // the raceway: a steel channel ring the tubes stand on
    const race = new THREE.Mesh(new THREE.TorusGeometry(R - RING.gap / 2, 0.16, 10, 160), steel);
    race.scale.z = 0.6;
    race.position.z = -0.1;
    this.group.add(race);
    const f = neonFrame({ x: 0, y: 0, z: 0 });
    const N = RING.segments;
    for (const rr of [R, R - RING.gap]) {
      for (let k = 0; k < N; k++) {
        const a0 = -Math.PI / 2 + (k / N) * Math.PI * 2;
        const a1 = -Math.PI / 2 + ((k + 1) / N) * Math.PI * 2;
        const pts: [number, number][] = [];
        for (let j = 0; j <= 6; j++) {
          const a = a0 + ((a1 - a0) * j) / 6 + (j === 6 ? -0.004 : 0);
          pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
        }
        const id = s.tube2(f, pts, { gas: 'white', mount: 0.08, radius: 0.016, standoffs: 0.6, seed: 300 + k + (rr === R ? 0 : 50) });
        // strike order: from the bottom, up both sides at once, meeting at the top
        const mid = (k + 0.5) / N; // 0 at the bottom going anticlockwise
        this.segs.push({ id, order: Math.min(mid, 1 - mid) * 2 });
      }
    }
    // the lettering round the top arc, read left to right (open-face block caps on their own raceway)
    const Rt = R + cap * 0.95;
    const adv = cap * 0.92;
    const chars = [...o.text.toUpperCase()];
    const widths = chars.map((ch) => (ch === ' ' ? cap * 0.6 : adv));
    const L = widths.reduce((a, b) => a + b, 0);
    // each character's angle on the arc. One centred run, or (RING_GAP) the two phrases either side of the mast
    const ths: number[] = [];
    let span = L / Rt, raceFrom = Math.PI / 2 - span / 2 - 0.06;
    const dot = ringGapOn() ? chars.findIndex((ch) => ch === '·' || ch === '・') : -1;
    if (dot > 0 && dot < chars.length - 1) {
      let a = dot, b = dot + 1;
      while (a > 0 && chars[a - 1] === ' ') a--;
      while (b < chars.length && chars[b] === ' ') b++;
      let lo = -RING_GAP.mast / 2, hi = RING_GAP.mast / 2;
      for (let i = a - 1; i >= 0; i--) { ths[i] = Math.PI / 2 - (lo - widths[i] / 2) / Rt; lo -= widths[i]; }
      for (let i = b; i < chars.length; i++) { ths[i] = Math.PI / 2 - (hi + widths[i] / 2) / Rt; hi += widths[i]; }
      for (let i = a; i < b; i++) ths[i] = Math.PI / 2;
      span = (hi - lo) / Rt;
      raceFrom = Math.PI / 2 - hi / Rt - 0.06;
    } else {
      let sPos = 0;
      chars.forEach((_, i) => { ths[i] = Math.PI / 2 + (L / 2 - (sPos + widths[i] / 2)) / Rt; sPos += widths[i]; });
    }
    chars.forEach((ch, i) => {
      if (ch === ' ') return;
      const th = ths[i];
      const origin = { x: Math.cos(th) * Rt, y: Math.sin(th) * Rt, z: 0 };
      const fr = neonFrame(origin, { x: Math.sin(th), y: -Math.cos(th), z: 0 }, { x: Math.cos(th), y: Math.sin(th), z: 0 });
      const T = s.text(ch, { id: `${o.id ?? 'ladder/signs/world-ring'}/${i}`, frame: fr, box: { w: cap * 1.15, h: cap * 1.5 }, style: 'block', gas: 'white', maxCap: cap, minCap: cap * 0.9, padding: 0, mount: 0.1, radius: 0.018, seed: 400 + i });
      this.letters.push(T.tubes);
    });
    const arcRace = new THREE.Mesh(new THREE.TorusGeometry(Rt - cap * 0.05, cap * 0.62, 6, 120, span + 0.12), steel);
    arcRace.rotation.z = raceFrom;
    arcRace.scale.z = 0.12;
    arcRace.position.z = -0.12;
    this.group.add(arcRace);
    const lp = (o.light ?? 1) * 1.6;
    const ringIds = this.segs.map((x) => x.id);
    for (const [a, b] of [[-0.9, -0.1], [-0.1, 0.9], [0.9, 1.6], [1.6, 2.4], [2.4, 3.2], [3.2, 4.0], [4.0, 4.8], [4.8, 5.4]]) {
      s.light(ringIds, { p0: { x: Math.cos(a) * R, y: Math.sin(a) * R, z: 0.4 }, p1: { x: Math.cos(b) * R, y: Math.sin(b) * R, z: 0.4 }, power: lp });
    }
    s.light(this.letters.flat(), { p0: { x: -Rt * 0.6, y: Rt * 0.8, z: 0.4 }, p1: { x: Rt * 0.6, y: Rt * 0.8, z: 0.4 }, power: lp * 0.8 });
    s.build();
    this.group.add(s.group);
  }
  /** put the ring at its place on B's (world) ladder: a child of the ladder's group */
  mount(ladder: { group: THREE.Object3D }) {
    this.group.position.set(0, RING.y, RING.z);
    ladder.group.add(this.group);
  }
  /**
   * on: the ring's segments strike from the bottom up both sides over `rise` s; its letters strike one by one from
   * `lettersOn` (default on + rise), `letterStep` s apart; no `on` = everything lit, the beam running
   */
  update(t: number, u: { on?: number; level?: number; cin?: { pxH: number }; rise?: number; lettersOn?: number; letterStep?: number } = {}) {
    const s = this.neon;
    const on = u.on;
    const N = RING.segments;
    const rise = u.rise ?? 0.3;
    const lOn = u.lettersOn ?? (on ?? 0) + rise;
    const lStep = u.letterStep ?? 0.022;
    // the beam: a hot segment chasing round, anticlockwise, once the ring is up
    const beamT = on == null ? t : t - (on + 0.6);
    const beamK = beamT > 0 ? Math.floor(beamT * N * 0.9) % N : -1;
    this.segs.forEach(({ id, order }, i) => {
      const k = i % N;
      const base = on == null ? 1 : strike(t, on + order * rise, 300 + i);
      const beam = beamK < 0 ? 0 : k === beamK || k === (beamK + N - 1) % N ? 1 : 0;
      s.set(id, base * (0.72 + 0.28 * beam));
    });
    this.letters.forEach((ids, i) => s.set(ids, on == null ? 1 : strike(t, lOn + i * lStep, 400 + i)));
    s.update(u.cin ?? { pxH: 1080 }, { master: u.level ?? 1 });
  }
}
