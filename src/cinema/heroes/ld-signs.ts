import * as THREE from 'three';
import { hash } from '../kit/anim.ts';
import { move } from '../kit/motion.ts';
import { LD } from '../songs/ladder/palette.ts';
import { STROKE_FONT } from './sh-trails.ts';
import { bendTube, strike, flicker, chase, hardwareMats, type BentTube, type TubeLook } from './ld-signs-tube.ts';
import { EnamelPlate, WorkLamp, lampOn, enamelFontsReady, type EnamelOpts, type EnamelUpdate, type EnamelStyle } from './ld-signs-enamel.ts';
import { NixieRow, type NixieOpts, type NixieUpdate } from './ld-signs-nixie.ts';

export { EnamelPlate, WorkLamp, lampOn, enamelFontsReady, NixieRow, strike, flicker, chase, bendTube };
export type { EnamelOpts, EnamelUpdate, EnamelStyle, NixieOpts, NixieUpdate, BentTube, TubeLook };

/**
 * THE SIGN SHOP: No. 17 "Ladder in the Dark" (builder D owns it; A, B, C and
 * E build on it). Everything a neon night bolts to a tower besides the ladder:
 * porcelain enamel plates (the honest medium: every warning and every caption
 * that says how an image maps to AI), the AI companies' signs at the towers'
 * feet, stylized fictional flags in neon, rotating double-sided sign mounts,
 * the Nixie-tube calculator, and bulb chaser borders. Real scale: metres.
 * Every behaviour is a pure function of time; pass sub.frameT as `t` for
 * strikes and flickers (a stutter keyed on sub.t blurs into a dim average),
 * and sub.t for motion (a mount's spin), so it motion-blurs.
 *
 * The tubes are bent by heroes/ld-signs-tube.ts: a LOCAL STAND-IN for builder
 * A's neon kit (heroes/ld-neon.ts) with the same material signature; the shop
 * switches to the kit in that one file when it lands, and this API does not change.
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { EnamelPlate, CompanySign, NeonFlag, FLAGS, SignMount, spin, NixieRow, ChaserBorder,
 *            lampOn, strike, flicker, chase, signShopReady } from '../../../heroes/ld-signs.ts';
 *   await signShopReady();                         // fonts for the enamel (call once in setup)
 *
 *   // 1. PORCELAIN ENAMEL PLATES (origin at the plate's centre, face +z; a caged work lamp above it)
 *   const p = await EnamelPlate.create({ id: 'ladder/intro/danger', style: 'danger' | 'caption' | 'notice',
 *       head?: SHARED.danger.head, lines: SHARED.danger.lines, redLines?: [1], width?: 1.2, height?: 0.8,
 *       seed?, wear?: 0.5, maxLines?: 2, lamp?: true, lampPower?: 6, env: cin.envMap });
 *   group.add(p.group);
 *   p.update(t, { lamp: lampOn(t, tClick), level: blackout });   // the plate is dark until its lamp clicks on
 *   p.width, p.height, p.lamp (WorkLamp: .group, .light (SpotLight), .power)
 *   A plate's words are fired in: a second line arriving later is a second (rider) plate bolted under it with
 *   its own lamp, the way real towers carry them (the bridge's race plate does this).
 *
 *   // 2. THE COMPANIES' SIGNS (neon block letters on standoffs over a painted steel backer box; origin at the
 *   //    bottom centre of the backer, face +z)
 *   const s = new CompanySign({ name: 'AI CO.', sub?: 'OPEN 24 HRS', cap?: 0.5, seed?, dead?: -1 | letterIndex,
 *       shape?: 'box' | 'arrow' | 'banner', light?: true, env });
 *   s.update(t, { on?: tStrike, level?: 1 });         // each letter strikes with its own stutter after `on`;
 *   s.width, s.height                                 // the dead letter flickers forever
 *
 *   // 3. FLAGS (stylized and fictional: violet, green and white neon over a wavy-cut painted steel flag;
 *   //    origin at the flag's centre, face +z)
 *   FLAGS: { id, name }[]  (14 designs: stripes, chevrons, rings, steps, waves, bars…; never a real flag)
 *   const f = new NeonFlag({ design: 0..13 | id, width?: 1.2, seed?, env });
 *   f.update(t, { level?: 1, on?: tStrike });
 *
 *   // 4. ROTATING DOUBLE-SIDED MOUNTS (a vertical spindle; origin at the spindle's foot)
 *   const m = new SignMount({ height: 1.0, width?: 1.3, env });
 *   m.setFaces(front, back?);                       // your objects, centred on the spindle; back faces −z
 *   m.update(t, [spin(t0, dur, turns?: 0.5, over?: 0.12), …]);   // sub.t: angle = Σ turns · 2π, with overshoot
 *   m.faceShowing(t, spins) → 'front' | 'back'      // which face is toward +z at t (swap a hidden face while edge-on)
 *   m.edgeOn(t, spins) → 0..1                       // 1 when the sign is edge-on to +z
 *
 *   // 5. THE NIXIE DISPLAY (see ld-signs-nixie.ts)
 *   const nx = await NixieRow.create({ count: 7, tubeHeight?: 0.5, env });
 *   nx.update(t, { show: '257,000', roll?: { t0, dur }, level?, strikeAt? });   nx.width
 *
 *   // 6. CHASER BORDERS (incandescent bulbs round a rectangle; origin at its centre, face +z)
 *   const b = new ChaserBorder({ width, height, spacing?: 0.08, bulb?: 0.018, color?: LD.gold });
 *   b.update(t, { rate?: 10, period?: 3, level?: 1, mode?: 'chase' | 'all' | 'blink' });
 */

/** fonts the shop draws with; await once in setup */
export async function signShopReady() {
  await enamelFontsReady();
}

// ---------------------------------------------------------------- lettering
type Strokes = [number, number][][];
const EXTRA: Record<string, Strokes> = {
  '&': [[[4, 0.2], [1.2, 3.7], [0.9, 4.7], [1.5, 5.8], [2.6, 5.8], [3.1, 4.9], [2.8, 4.0], [0.6, 2.4], [0.2, 1.3], [0.8, 0.2], [2.0, 0.0], [3.0, 0.5], [3.9, 1.8]]],
};
function glyph(ch: string): Strokes | undefined {
  return EXTRA[ch] ?? STROKE_FONT[ch];
}
/** smooth corners a little (Chaikin) like a bender's curves; endpoints stay */
function chaikin(p: [number, number][], n = 1): [number, number][] {
  let q = p;
  for (let k = 0; k < n; k++) {
    if (q.length < 3) return q;
    const r: [number, number][] = [q[0]];
    for (let i = 0; i < q.length - 1; i++) {
      const [ax, ay] = q[i];
      const [bx, by] = q[i + 1];
      r.push([ax * 0.8 + bx * 0.2, ay * 0.8 + by * 0.2], [ax * 0.2 + bx * 0.8, ay * 0.2 + by * 0.8]);
    }
    r.push(q[q.length - 1]);
    q = r;
  }
  return q;
}
/** single-stroke block caps: per letter, strokes in units of cap = 6 */
export function blockLetters(str: string, tracking = 0.9) {
  const out: { ch: string; strokes: Strokes; x: number }[] = [];
  let x = 0;
  const adv = 5.4 + tracking;
  for (const ch of str.toUpperCase()) {
    if (ch === ' ') {
      x += adv * 0.7;
      continue;
    }
    const g = glyph(ch);
    const narrow = ch === '.' || ch === ',' || ch === "'" || ch === '!' || ch === ':';
    if (g) out.push({ ch, strokes: g.map((s) => chaikin(s).map(([a, b]) => [a + x - (narrow ? 1.5 : 0), b] as [number, number])), x });
    x += narrow ? adv * 0.45 : adv;
  }
  const width = Math.max(0, x - (adv - 4) - 0.0);
  return { letters: out, width };
}

const WHITE: TubeLook = { color: '#DDE4FF', core: '#FFFFFF', phosphor: true, intensity: 3.6 };

let STEEL: THREE.MeshStandardMaterial | null = null;
function wetSteel(env?: THREE.Texture) {
  if (!STEEL) STEEL = new THREE.MeshStandardMaterial({ color: LD.steel, roughness: 0.32, metalness: 0.45 });
  if (env) {
    STEEL.envMap = env;
    STEEL.envMapIntensity = 0.06;
  }
  return STEEL;
}


/**
 * The light a sign's tubes throw on its own painted backer: the strokes drawn soft into a canvas that maps
 * the rectangle `b` (local x, y) onto 0..1; use it as the backer face's emissiveMap (× the tubes' level).
 */
function spillTexture(strokes: [number, number][][], b: { x0: number; y0: number; x1: number; y1: number }, blurM: number, widthM: number, paint = false) {
  const W = 512;
  const sx = b.x1 - b.x0, sy = b.y1 - b.y0;
  const H = Math.max(64, Math.round((W * sy) / sx));
  const k = W / sx;
  const mk = (draw: (c: CanvasRenderingContext2D) => void) => {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d')!;
    draw(c);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(1 / sx, 1 / sy);
    t.offset.set(-b.x0 / sx, -b.y0 / sy);
    return t;
  };
  const spill = mk((c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = '#fff';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const [blur, wid, a] of [
      [blurM * 2.2, widthM * 3, 0.35],
      [blurM, widthM, 0.8],
    ] as const) {
      c.filter = `blur(${Math.max(1, blur * k)}px)`;
      c.globalAlpha = a;
      c.lineWidth = Math.max(1, wid * k);
      for (const st of strokes) {
        c.beginPath();
        st.forEach(([x, y], i) => (i ? c.lineTo((x - b.x0) * k, H - (y - b.y0) * k) : c.moveTo((x - b.x0) * k, H - (y - b.y0) * k)));
        c.stroke();
      }
    }
    c.filter = 'none';
    c.globalAlpha = 1;
  });
  const face = paint
    ? mk((c) => {
        c.fillStyle = '#1a1d23';
        c.fillRect(0, 0, W, H);
        // weathered sign paint: faint mottling and a grime gradient toward the bottom
        for (let i = 0; i < 400; i++) {
          c.fillStyle = `rgba(${hash(i) < 0.5 ? '0,0,0' : '60,66,76'},${0.05 + 0.08 * hash(i * 3.1)})`;
          c.beginPath();
          c.arc(hash(i * 1.7) * W, hash(i * 2.3) * H, 2 + 10 * hash(i * 4.1), 0, Math.PI * 2);
          c.fill();
        }
        const g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.35)');
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
      })
    : null;
  return { spill, face };
}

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
  /** a light the sign throws (white point light), default true */
  light?: boolean;
  env?: THREE.Texture;
}

export class CompanySign {
  /** origin at the bottom centre of the backer; face +z */
  readonly group = new THREE.Group();
  readonly width: number;
  readonly height: number;
  private letters: BentTube[][] = [];
  private border: BentTube[] = [];
  private subTubes: BentTube[] = [];
  private seed: number;
  private dead: number;
  private light?: THREE.PointLight;
  private faceMat!: THREE.MeshStandardMaterial;
  constructor(o: CompanySignOpts) {
    const cap = o.cap ?? 0.5;
    const sc = cap / 6;
    this.seed = o.seed ?? 0;
    const L = blockLetters(o.name);
    this.dead = o.dead ?? (hash(this.seed * 5.1) < 0.34 ? Math.floor(hash(this.seed * 2.3) * L.letters.length) : -1);
    const pad = cap * 0.45;
    const w = (this.width = L.width * sc + pad * 2);
    const hName = cap + pad * 1.6;
    const r = cap * 0.024;
    const lift = cap * 0.12;
    // the backer box (painted steel, wet)
    const depth = cap * 0.28;
    const steel = wetSteel(o.env);
    const shape = o.shape ?? (['box', 'arrow', 'banner'] as const)[Math.floor(hash(this.seed * 9.7) * 3)];
    const outline: [number, number][] =
      shape === 'arrow'
        ? [[-w / 2, 0], [w / 2, 0], [w / 2 + hName * 0.38, hName / 2], [w / 2, hName], [-w / 2, hName]]
        : shape === 'banner'
          ? [[-w / 2 - hName * 0.25, 0], [w / 2 + hName * 0.25, 0], [w / 2, hName / 2], [w / 2 + hName * 0.25, hName], [-w / 2 - hName * 0.25, hName], [-w / 2, hName / 2]]
          : [[-w / 2, 0], [w / 2, 0], [w / 2, hName], [-w / 2, hName]];
    const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const box = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: cap * 0.02, bevelSize: cap * 0.02, bevelSegments: 2 }), [steel, steel]);
    box.position.z = -depth;
    this.group.add(box);
    const spillStrokes: [number, number][][] = [];
    // a border tube round the backer's face
    const inset = cap * 0.14;
    const cen = outline.reduce((a, [x, y]) => [a[0] + x / outline.length, a[1] + y / outline.length], [0, 0]);
    const bpts = [...outline, outline[0]].map(([x, y]) => {
      const dx = x - cen[0], dy = y - cen[1];
      const l = Math.hypot(dx, dy) || 1;
      return new THREE.Vector3(x - (dx / l) * inset, y - (dy / l) * inset * 1.4, lift);
    });
    // open the border at the bottom middle (electrodes)
    const b0 = bendTube(bpts, { ...WHITE, intensity: 4 }, { radius: r * 0.8, backBend: lift, standoffs: cap * 0.6, env: o.env });
    this.border.push(b0);
    this.group.add(b0.group);
    spillStrokes.push(bpts.map((p) => [p.x, p.y] as [number, number]));
    // the letters on standoffs
    const x0 = -L.width * sc / 2;
    const y0 = pad * 0.8;
    for (const g of L.letters) {
      const tubes: BentTube[] = [];
      for (const st of g.strokes) {
        const pts = st.map(([x, y]) => new THREE.Vector3(x0 + x * sc, y0 + y * sc, lift));
        if (pts.length === 2 && pts[0].distanceTo(pts[1]) < sc * 0.5) pts[1].x += sc * 0.3;
        spillStrokes.push(pts.map((p) => [p.x, p.y] as [number, number]));
        const t = bendTube(pts, WHITE, { radius: r, backBend: lift, standoffs: cap * 0.5, env: o.env });
        this.group.add(t.group);
        tubes.push(t);
      }
      this.letters.push(tubes);
    }
    // the backer's face: weathered paint, lit by its own tubes (the spill), so the sign reads as a sign
    {
      const xs = outline.map((p) => p[0]);
      const bnd = { x0: Math.min(...xs) - cap * 0.05, y0: -cap * 0.05, x1: Math.max(...xs) + cap * 0.05, y1: hName + cap * 0.05 };
      const sp = spillTexture(spillStrokes, bnd, cap * 0.12, cap * 0.08, true);
      this.faceMat = new THREE.MeshStandardMaterial({ map: sp.face, emissiveMap: sp.spill, emissive: new THREE.Color('#C9D2FF'), emissiveIntensity: 0, roughness: 0.55, metalness: 0.25 });
      if (o.env) {
        this.faceMat.envMap = o.env;
        this.faceMat.envMapIntensity = 0.05;
      }
      (box.material as THREE.Material[])[0] = this.faceMat;
    }
    let h = hName;
    // the sub sign hangs below on two rods
    if (o.sub) {
      const subCap = cap * 0.42;
      const ss = subCap / 6;
      const SL = blockLetters(o.sub, 1.2);
      const sw = SL.width * ss + subCap * 1.0;
      const sh = subCap * 1.9;
      const sub = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, depth * 0.6), steel);
      sub.position.set(0, -sh / 2 - cap * 0.25, -depth * 0.3);
      this.group.add(sub);
      for (const x of [-sw * 0.35, sw * 0.35]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(cap * 0.012, cap * 0.012, cap * 0.3, 6), steel);
        rod.position.set(x, -cap * 0.12, -depth * 0.3);
        this.group.add(rod);
      }
      const sx0 = -SL.width * ss / 2;
      const sy0 = -cap * 0.25 - sh / 2 - subCap / 2;
      for (const g of SL.letters)
        for (const st of g.strokes) {
          const pts = st.map(([x, y]) => new THREE.Vector3(sx0 + x * ss, sy0 + y * ss, lift * 0.7));
          if (pts.length === 2 && pts[0].distanceTo(pts[1]) < ss * 0.5) pts[1].x += ss * 0.3;
          const t = bendTube(pts, { ...WHITE, intensity: 5 }, { radius: r * 0.7, backBend: lift * 0.7, env: o.env });
          this.group.add(t.group);
          this.subTubes.push(t);
        }
      h += sh + cap * 0.25;
    }
    this.height = h;
    // the transformer: a small box on top with a red pilot lamp
    const tr = new THREE.Mesh(new THREE.BoxGeometry(cap * 0.55, cap * 0.35, cap * 0.3), steel);
    tr.position.set(w * 0.3, hName + cap * 0.18, -depth * 0.5);
    this.group.add(tr);
    const pilot = new THREE.Mesh(new THREE.SphereGeometry(cap * 0.025, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(LD.danger).multiplyScalar(4) }));
    pilot.position.set(w * 0.3 + cap * 0.16, hName + cap * 0.22, -depth * 0.5 + cap * 0.16);
    this.group.add(pilot);
    hardwareMats(o.env);
    if (o.light !== false) {
      this.light = new THREE.PointLight('#E8ECFF', 0, cap * 16, 2);
      this.light.position.set(0, hName * 0.6, cap * 3.0);
      this.group.add(this.light);
    }
  }
  update(t: number, u: { on?: number; level?: number } = {}) {
    const lv = u.level ?? 1;
    const on = u.on ?? -Infinity;
    let sum = 0;
    this.letters.forEach((tubes, i) => {
      const t0 = on + hash(i * 3.3 + this.seed) * 0.28;
      let l = Number.isFinite(on) ? strike(t, t0, i + this.seed * 17) : 1;
      if (i === this.dead) l *= flicker(t, i + this.seed * 7, 0.55);
      l *= lv;
      tubes.forEach((tb) => tb.setLevel(l));
      sum += l;
    });
    const lb = (Number.isFinite(on) ? strike(t, on + 0.33, this.seed * 3 + 99) : 1) * lv;
    this.border.forEach((b) => b.setLevel(lb));
    const ls = (Number.isFinite(on) ? strike(t, on + 0.45, this.seed * 5 + 41) : 1) * lv;
    this.subTubes.forEach((b) => b.setLevel(ls));
    const avg = sum / Math.max(1, this.letters.length);
    if (this.light) this.light.intensity = 2.2 * avg * (this.width / 2);
    this.faceMat.emissiveIntensity = 0.55 * (0.7 * avg + 0.3 * lb);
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

const FLAG_LOOK: Record<FlagCol, TubeLook> = {
  v: { color: LD.flagViolet, core: '#F3EAFF', intensity: 2.4 },
  g: { color: LD.flagGreen, core: '#E8FFF2', intensity: 2.4 },
  w: { color: '#D8DEFF', core: '#FFFFFF', phosphor: true, intensity: 3.0 },
};
const FLAG_PAINT: Record<FlagCol, string> = { v: '#3a2a55', g: '#1f4a34', w: '#4a4d58' };

export interface NeonFlagOpts {
  design: number | string;
  /** width (m), default 1.2 (height is 2/3 of it, plus the wave) */
  width?: number;
  seed?: number;
  env?: THREE.Texture;
  /** a coloured light the flag throws (default false: many flags share a scene) */
  light?: boolean;
}

export class NeonFlag {
  /** origin at the flag's centre; face +z */
  readonly group = new THREE.Group();
  readonly width: number;
  readonly height: number;
  readonly design: number;
  private mat!: THREE.MeshStandardMaterial;
  private tubes: BentTube[] = [];
  private seed: number;
  private light?: THREE.PointLight;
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
    // the wavy-cut steel flag, painted with the design in dim enamel paint
    const cv = document.createElement('canvas');
    cv.width = 768;
    cv.height = 512;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#121419';
    c.fillRect(0, 0, 768, 512);
    const toPx = ([x, y]: [number, number]) => [(x + 0.75) / 1.5 * 768, (0.5 - y) * 512];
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
    tex.colorSpace = THREE.SRGBColorSpace;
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
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.01 * k, bevelEnabled: false, curveSegments: 4 });
    geo.translate(0, 0, -0.01 * k);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) / k + 0.75) / 1.5, pos.getY(i) / k + 0.5);
    // the tubes' light on the painted steel (each colour its own soft glow)
    const sp = document.createElement('canvas');
    sp.width = 384;
    sp.height = 256;
    const q = sp.getContext('2d')!;
    q.fillStyle = '#000';
    q.fillRect(0, 0, 384, 256);
    q.lineCap = 'round';
    q.lineJoin = 'round';
    const toSp = ([x, y]: [number, number]) => [(x + 0.75) / 1.5 * 384, (0.5 - y) * 256];
    for (const [blur, wid, a] of [
      [22, 40, 0.4],
      [8, 12, 0.8],
    ] as const) {
      q.filter = `blur(${blur}px)`;
      q.globalAlpha = a;
      q.lineWidth = wid;
      for (const st of [{ c: def.strokes[0].c, p: [[-0.68, 0.43], [0.68, 0.43], [0.68, -0.43], [-0.68, -0.43], [-0.68, 0.43]] as [number, number][] }, ...def.strokes]) {
        q.strokeStyle = FLAG_LOOK[st.c].color;
        q.beginPath();
        st.p.forEach((pt, i) => {
          const [px, py] = toSp(pt);
          if (i) q.lineTo(px, py);
          else q.moveTo(px, py);
        });
        q.stroke();
      }
    }
    q.filter = 'none';
    q.globalAlpha = 1;
    const spill = new THREE.CanvasTexture(sp);
    spill.colorSpace = THREE.SRGBColorSpace;
    const mat = (this.mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: spill, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide }));
    if (o.env) {
      mat.envMap = o.env;
      mat.envMapIntensity = 0.05;
    }
    this.group.add(new THREE.Mesh(geo, mat));
    const lift = 0.05 * k;
    const r = 0.012 * k;
    // the border tube follows the cut
    const border: THREE.Vector3[] = [];
    const bi = 0.07;
    for (let i = 0; i <= 16; i++) border.push(new THREE.Vector3(...wave(-0.75 + bi + ((1.5 - 2 * bi) * i) / 16, 0.5 - bi).map((v) => v * k) as [number, number], lift));
    for (let i = 16; i >= 0; i--) border.push(new THREE.Vector3(...wave(-0.75 + bi + ((1.5 - 2 * bi) * i) / 16, -0.5 + bi).map((v) => v * k) as [number, number], lift));
    border.push(border[0].clone());
    const main = def.strokes[0].c;
    const bt = bendTube(border, { ...FLAG_LOOK[main], intensity: 3.5 }, { radius: r * 0.8, backBend: lift, standoffs: 0.3, env: o.env });
    this.tubes.push(bt);
    this.group.add(bt.group);
    for (const s of def.strokes) {
      const pts = s.p.map((q) => new THREE.Vector3(...wave(q[0], q[1]).map((v) => v * k) as [number, number], lift));
      const t = bendTube(pts, FLAG_LOOK[s.c], { radius: r, backBend: lift, standoffs: 0.3, env: o.env });
      this.tubes.push(t);
      this.group.add(t.group);
    }
    // a hoist pole on the left
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012 * k, 0.012 * k, H * 1.25, 8), wetSteel(o.env));
    pole.position.set(-0.75 * k - 0.02 * k, -H * 0.08, -0.005 * k);
    this.group.add(pole);
    if (o.light) {
      this.light = new THREE.PointLight(FLAG_LOOK[main].color, 0, W * 6, 2);
      this.light.position.set(0, 0, W * 0.6);
      this.group.add(this.light);
    }
  }
  update(t: number, u: { level?: number; on?: number } = {}) {
    const lv = u.level ?? 1;
    this.tubes.forEach((tb, i) => {
      const l = u.on != null ? strike(t, u.on + hash(i * 2.1 + this.seed) * 0.2, i + this.seed * 11) : 1;
      tb.setLevel(l * lv);
    });
    if (this.light) this.light.intensity = 1.6 * lv * this.width;
    const l0 = u.on != null ? strike(t, u.on, this.seed * 11) : 1;
    this.mat.emissiveIntensity = 0.5 * l0 * lv;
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
    const steel = wetSteel(o.env);
    const brass = new THREE.MeshStandardMaterial({ color: '#4a3b26', roughness: 0.35, metalness: 0.85 });
    if (o.env) {
      brass.envMap = o.env;
      brass.envMapIntensity = 0.1;
    }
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
  /** bulb spacing (m), default 0.08 */
  spacing?: number;
  /** bulb radius (m), default 0.018 */
  bulb?: number;
  color?: string;
  env?: THREE.Texture;
}
export class ChaserBorder {
  readonly group = new THREE.Group();
  readonly count: number;
  private bulbs: THREE.InstancedMesh;
  private col = new THREE.Color();
  private hot: THREE.Color;
  private cold = new THREE.Color('#2a2622');
  constructor(o: ChaserOpts) {
    const sp = o.spacing ?? 0.08;
    const br = o.bulb ?? 0.018;
    const pts: [number, number][] = [];
    const W = o.width, H = o.height;
    const per = 2 * (W + H);
    const n = Math.max(4, Math.round(per / sp));
    for (let i = 0; i < n; i++) {
      let d = (i / n) * per;
      if (d < W) pts.push([-W / 2 + d, H / 2]);
      else if ((d -= W) < H) pts.push([W / 2, H / 2 - d]);
      else if ((d -= H) < W) pts.push([W / 2 - d, -H / 2]);
      else pts.push([-W / 2, -H / 2 + (d - W)]);
    }
    this.count = n;
    this.hot = new THREE.Color(o.color ?? LD.gold).lerp(new THREE.Color('#FFF4D6'), 0.55).multiplyScalar(6);
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(br, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), n);
    const sock = new THREE.InstancedMesh(new THREE.CylinderGeometry(br * 0.8, br * 0.9, br * 1.4, 10).rotateX(Math.PI / 2), wetSteel(o.env), n);
    const m = new THREE.Matrix4();
    pts.forEach(([x, y], i) => {
      m.makeTranslation(x, y, br * 1.6);
      this.bulbs.setMatrixAt(i, m);
      m.makeTranslation(x, y, br * 0.5);
      sock.setMatrixAt(i, m);
      this.bulbs.setColorAt(i, this.cold);
    });
    this.group.add(sock, this.bulbs);
  }
  update(t: number, u: { rate?: number; period?: number; level?: number; mode?: 'chase' | 'all' | 'blink' } = {}) {
    const lv = u.level ?? 1;
    const mode = u.mode ?? 'chase';
    for (let i = 0; i < this.count; i++) {
      const on = mode === 'all' ? 1 : mode === 'blink' ? (Math.floor(t * (u.rate ?? 4)) % 2 === i % 2 ? 1 : 0) : chase(t, i, this.count, u.rate ?? 10, 0.34, u.period ?? 3);
      this.col.copy(this.cold).lerp(this.hot, on * lv);
      this.bulbs.setColorAt(i, this.col);
    }
    this.bulbs.instanceColor!.needsUpdate = true;
  }
}
