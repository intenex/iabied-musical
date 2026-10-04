import * as THREE from 'three';
import { seg, clamp01, hash } from '../kit/anim.ts';
import { minJerk } from '../kit/motion.ts';
import { fitText, drawFitted, type FitOptions } from '../kit/fit.ts';
import { GD } from '../songs/gold/palette.ts';
import { SHARED, GD_CRUCIBLE } from '../songs/gold/copy.ts';
import { mkCanvas, fontsReady, burin, curvePts, hatch, wash, arcText } from './gd-b-art.ts';
// STAND-IN for gd-a's heroes/gd-book.ts (paper, ink, light); swapped behind this API when gd-book lands
import { inkMesh, paperPart, softShadow, type InkMesh, type PaperPart } from './gd-b-standin.ts';

/**
 * THE CRUCIBLE AND ITS TWO READOUTS (No. 15 "Lead Into Gold", builder B; docs/storyboard-15.md › Recurring
 * devices). The brother's furnace (an alchemist's athanor) and crucible, modelled in 3D and drawn as a
 * copperplate engraving on the book's paper; above it the HOW GOLD IT LOOKS volvelle (a hand-coloured paper
 * disc turning on a knotted thread: GREY → BRASSY → A YELLOW SHEEN → CLOSE! → SO CLOSE); beside it the PROTONS
 * wheel in a window (82, and it never moves: only an atom smasher clicks it to 79). The AI bosses' twin dial
 * HOW SAFE IT LOOKS is the same volvelle coloured in azurite. The dial measures colour, never gold: no gold ever
 * appears in the crucible (the sheen is an ochre wash).
 *
 * Every part is its own class; GdCrucible assembles all three on one plate. Units: CENTIMETRES on the page.
 * Every part's local frame: origin on the page surface, +x right, +y up the page (the head of the leaf), +z out
 * of the paper (toward the reader). Mount a part in a page's group and scale it (o.scale = world units per cm).
 * Every timed call takes values or times from the caller (word times, usually); calls may be made in setup() in
 * any order; update(t) is a pure function of t.
 *
 *   import { GdCrucible, GdDial, GdProtons, GdFurnace } from '../../../heroes/gd-crucible.ts';
 *
 *   // the whole rig (v1, the choruses)
 *   const rig = await GdCrucible.create({ scale: 1 });     page.add(rig.group)   (≈ 15 × 17 cm, origin = plate centre)
 *   rig.dial.turn(T.calamine, T.calamine + 1.2, 1);         GREY → BRASSY on "calamine"
 *   rig.dial.turn(T.sulfur, T.sulfur + 1.2, 2);             → A YELLOW SHEEN
 *   rig.dial.turn(T.close, T.close + 0.8, 3);               → CLOSE!
 *   rig.furnace.fire(T.heat, 1, 0.8);                       the fire rises to full over 0.8 s
 *   update(ctx, sub) → rig.update(sub.t)                    (the melt's ochre wash follows the dial by default)
 *
 *   GdCrucible.create(o?) → Promise<GdCrucible>   o: { scale?: number (world units per cm, default 1);
 *                         kind?: 'gold' | 'safe' (the dial's colouring and words); link?: boolean (the melt's wash
 *                         follows the dial, default true); layout?: 'plate' (dial above-left, PROTONS right) |
 *                         'tall' (dial above, PROTONS below right: for 9:16) }
 *   rig.group / rig.dial / rig.protons / rig.furnace       the parts (each may be re-positioned in rig.group)
 *   rig.update(t)          call every sub-frame (updates all three)
 *   rig.anchor(name) → THREE.Vector3 (rig-local cm)  'center' | 'dial' | 'pointer' | 'protons' | 'window' |
 *                         'crucible' | 'mouth' | 'fire'
 *   rig.size → { w, h }    the plate's extent (cm) for framing
 *
 *   // the volvelle alone (A's v1 close-ups, D's twin, E's back)
 *   const dial = await GdDial.create({ kind: 'gold' | 'safe', scale?, title?, stops?, back? })
 *   dial.group             origin at the pivot; the base card's radius is DIAL.R (cm)
 *   dial.set(t, v)         the reading jumps to v at t (v in stops: 0 GREY, 1 BRASSY, 2 A YELLOW SHEEN, 3 CLOSE!,
 *                          4 SO CLOSE; fractions sit between; the scale runs −0.5 … 4.5)
 *   dial.turn(t0, t1, to, o?)   turned by hand from wherever it is at t0 to `to` by t1 (minJerk, with a small
 *                          settle at the end: o.settle, default 0.04 stops); o.ease overrides the curve
 *   dial.creep(t0, t1, to) a slow, steady creep (linear in the middle; the chorus's "still")
 *   dial.flip(t0, t1, o?)  the disc lifts off the page on its thread and turns over: its back reads
 *                          SHARED.dial.back (or GD_CRUCIBLE.safeBack for the twin) and its thread hangs loose, tied
 *                          to nothing. o.lift (cm, default 2.2): how high it rises; dial.unflip(t0, t1) puts it back
 *   dial.reading(t) → v    the reading at t (fractional while turning)
 *   dial.angleOf(v) → rad  the pointer's angle from 12 o'clock, clockwise positive
 *   dial.anchor(name) → THREE.Vector3 (local cm)  'center' | 'pointer' (its tip at the last update) | 'title' |
 *                          'stop0' … 'stop4' (each label's centre) | 'knot' | 'back' (the disc's back, flipped)
 *   dial.update(t)
 *
 *   // the PROTONS wheel in its window (E's 82 → 79 click; the final's gutter)
 *   const p = await GdProtons.create({ scale? })
 *   p.group                origin at the window's centre; the card is PROTONS_CARD.w × .h (cm)
 *   p.set(t, n)            the wheel shows n from t (default 82 from the start)
 *   p.click(t0, to = 79, step = 0.32)   from t0 the wheel clicks one number at a time to `to`, one click every
 *                          `step` s (each a quick snap with a paper detent's overshoot)
 *   p.value(t) → number    the number showing at t (fractional mid-click)
 *   p.anchor(name)         'window' | 'label' | 'caption' | 'rim'
 *   p.update(t)
 *
 *   // the furnace and crucible alone
 *   const f = await GdFurnace.create({ scale? })
 *   f.group                origin at the furnace's foot (on the page); ≈ 5.6 cm wide, 8.4 cm tall
 *   f.fire(t0, level, dur = 0.6)   the fire's level (0..1) eases to `level` from t0 over dur (default: 0.7 lit)
 *   f.sheen(t0, t1, from, to)      the melt's ochre wash (0 = dull lead grey, 1 = the full yellow sheen); in a rig
 *                          with link: true the dial drives it instead
 *   f.anchor(name)         'mouth' | 'crucible' | 'fire' | 'top'
 *   f.update(t)
 *
 * Words: SHARED.dial, SHARED.protons (copy.ts); the twin's stops and back: GD_CRUCIBLE (builder B's block).
 * Colours: GD (palette.ts). Paper, ink and light: STAND-IN (./gd-b-standin.ts) until gd-a's gd-book lands.
 * Owner: builder B (gd-b). Stable API; it only grows.
 */

// ---------------------------------------------------------------- dimensions (cm)
export const DIAL = {
  /** the base card's radius, the stops' colour band (inner, outer), the labels' ring, the disc and its pointer */
  R: 5.2,
  band: [3.2, 3.82] as [number, number],
  labels: [3.95, 4.9] as [number, number],
  disc: 3.05,
  pointer: 3.7,
  /** the arc the five stops span (rad), centred at 12 o'clock */
  span: 3.9,
  /** paper thickness of the base card and the disc */
  thick: 0.02,
  discThick: 0.03,
  /** the disc floats this far above the base on its thread knot */
  gap: 0.012,
};
/**
 * the PROTONS card (cm): its centre is cy below the window's; the wheel turns under it (centre numR below the
 * window), its numbers side by side round the rim so one shows in the window; its lower rim peeks out under the card
 */
export const PROTONS_CARD = { w: 4.2, h: 3.9, cy: -0.85, win: { w: 0.95, h: 0.72, y: 0 }, wheelR: 1.95, numR: 1.52, count: 16, step: (Math.PI * 2) / 16, first: 74 };
/** canvas resolution (px per cm) */
const PPU = 220;

type V = { t0: number; t1: number; to: number; ease: (u: number) => number; settle: number };

const ink = GD.ink;

// ---------------------------------------------------------------- the volvelle
export class GdDial {
  readonly group = new THREE.Group();
  readonly kind: 'gold' | 'safe';
  /** the turning disc (rotates about z at the pivot) */
  readonly disc = new THREE.Group();
  /** the disc's flip frame (lifts and turns over on the thread) */
  private flipper = new THREE.Group();
  private thread!: THREE.Mesh;
  private threadCurve!: THREE.CatmullRomCurve3;
  private keys: V[] = [];
  private v0 = 0;
  private flips: { t0: number; t1: number; dir: 1 | -1; lift: number }[] = [];
  private lastV = 0;
  private lastFlip = 0;
  readonly stops: string[];
  readonly title: string;
  private base!: PaperPart;
  private discPart!: PaperPart;

  private constructor(kind: 'gold' | 'safe', o: { title?: string; stops?: string[] }) {
    this.kind = kind;
    this.title = o.title ?? (kind === 'gold' ? SHARED.dial.title : SHARED.dial.aiTitle);
    this.stops = o.stops ?? (kind === 'gold' ? SHARED.dial.stops : GD_CRUCIBLE.safeStops);
  }

  static async create(o: { kind?: 'gold' | 'safe'; scale?: number; title?: string; stops?: string[]; back?: string } = {}) {
    await fontsReady();
    const d = new GdDial(o.kind ?? 'gold', o);
    d.build(o.back ?? (d.kind === 'gold' ? SHARED.dial.back : GD_CRUCIBLE.safeBack));
    d.group.scale.setScalar(o.scale ?? 1);
    return d;
  }

  angleOf(v: number) {
    return -DIAL.span / 2 + ((v + 0.5) / this.stops.length) * DIAL.span;
  }

  private washes() {
    // the stops' colours: grey lead through brass to an ochre sheen (never gold leaf); the twin in azurite
    return this.kind === 'gold' ? ['#8a8a86', '#a99a52', '#d9b54e', GD.ochre, '#c98b2e'] : ['#8a8a86', '#8fa7c2', '#6f93c4', GD.azurite, '#2f5a99'];
  }

  private build(backText: string) {
    const R = DIAL.R;
    const n = this.stops.length;
    // ---------- the base card (pasted on the page): the colour band, the stop labels, the title along the foot
    {
      const S = 2 * R * PPU;
      const [ci, c] = mkCanvas(S, S);
      const [cw, w] = mkCanvas(S, S);
      const cx = S / 2, cy = S / 2;
      const px = (r: number) => r * PPU;
      const at = (th: number, r: number): [number, number] => [cx + Math.sin(th) * px(r), cy - Math.cos(th) * px(r)];
      c.fillStyle = ink;
      c.strokeStyle = ink;
      // the outer rules: a heavy rule, a hairline, and a ring of engraved dentils between them
      const ring = (r: number, lw: number) => {
        c.lineWidth = lw;
        c.beginPath();
        c.arc(cx, cy, px(r), 0, Math.PI * 2);
        c.stroke();
      };
      ring(R - 0.12, PPU * 0.05);
      ring(R - 0.42, PPU * 0.018);
      for (let i = 0; i < 120; i++) {
        const th = (i / 120) * Math.PI * 2;
        burin(c, [at(th, R - 0.4), at(th, R - 0.17)], PPU * 0.035, { taper: 0.4 });
      }
      // the band's rules
      ring(DIAL.band[0], PPU * 0.022);
      ring(DIAL.band[1], PPU * 0.03);
      const a0 = -DIAL.span / 2, a1 = DIAL.span / 2;
      const sec = DIAL.span / n;
      const cols = this.washes();
      for (let i = 0; i < n; i++) {
        const t0 = a0 + i * sec, t1 = t0 + sec;
        // the sector's wash (laid by hand, a little past the rules)
        const p = new Path2D();
        p.arc(cx, cy, px(DIAL.band[1] - 0.02), t0 - Math.PI / 2, t1 - Math.PI / 2);
        p.arc(cx, cy, px(DIAL.band[0] + 0.02), t1 - Math.PI / 2, t0 - Math.PI / 2, true);
        p.closePath();
        wash(w, p, cols[i], { alpha: 0.5 + 0.08 * i, stray: PPU * 0.03, seed: i + 3 });
        // the engraver's tone: GREY heavily cross-hatched, the sheen almost bare paper
        const dark = [0.9, 0.62, 0.34, 0.18, 0.1][Math.min(4, i)];
        hatch(c, p, { angle: 0.6, gap: PPU * 0.07, w: PPU * 0.04, tone: () => dark, seed: i });
        if (i === 0) hatch(c, p, { angle: -0.6, gap: PPU * 0.08, w: PPU * 0.03, tone: () => 0.7, seed: 9 });
        // the dividing rule
        if (i > 0) burin(c, [at(t0, DIAL.band[0] - 0.05), at(t0, DIAL.labels[1])], PPU * 0.04, { taper: 0.15 });
        // the label, along the arc, fitted to the sector
        c.fillStyle = ink;
        const mid = (t0 + t1) / 2;
        const words = this.stops[i];
        const lines = words.length > 9 && words.includes(' ') ? splitTwo(words) : [words];
        const rr = lines.length === 1 ? [(DIAL.labels[0] + DIAL.labels[1]) / 2 - 0.12] : [DIAL.labels[0] + 0.66, DIAL.labels[0] + 0.12];
        lines.forEach((ln, k) => arcText(c, ln, cx, cy, px(rr[k]), mid - Math.PI / 2, sec * 0.86, { max: PPU * (lines.length === 1 ? 0.5 : 0.4), weight: 700, tracking: 0.1 }));
      }
      // the end rules of the scale and the ticks (four per stop) just outside the band
      burin(c, [at(a0, DIAL.band[0] - 0.05), at(a0, DIAL.labels[1])], PPU * 0.05, { taper: 0.15 });
      burin(c, [at(a1, DIAL.band[0] - 0.05), at(a1, DIAL.labels[1])], PPU * 0.05, { taper: 0.15 });
      for (let i = 0; i <= n * 4; i++) {
        const th = a0 + (i / (n * 4)) * DIAL.span;
        const big = i % 4 === 2;
        burin(c, [at(th, DIAL.band[1]), at(th, DIAL.band[1] + (big ? 0.2 : 0.11))], PPU * (big ? 0.04 : 0.025), { taper: 0.3 });
      }
      // the title along the foot of the card, reading left to right
      arcText(c, this.title, cx, cy, px(4.3), Math.PI / 2, (Math.PI * 2 - DIAL.span) * 0.82, { max: PPU * 0.62, weight: 800, tracking: 0.14, inner: false });
      // a small engraved crucible under the pivot on the gold dial; a small orrery-ish star on the twin
      this.emblem(c, cx, cy + px(2.0), PPU * 0.9);
      const shape = new THREE.Shape();
      shape.absarc(0, 0, R, 0, Math.PI * 2, false);
      this.base = paperPart(shape, { rect: [-R, -R, 2 * R, 2 * R], front: { ink: ci, wash: cw }, thick: DIAL.thick, paper: '#f1e7cc' });
      this.group.add(this.base.mesh);
      const sh = softShadow(shape, { blur: 0.05, strength: 0.25 });
      sh.position.set(0.04, -0.05, 0.001);
      this.group.add(sh);
    }
    // ---------- the disc: rules, a rayed sun, the pointer (an index, washed in the dial's colour)
    {
      const r = DIAL.disc, rp = DIAL.pointer;
      const ext = rp + 0.1;
      const S = 2 * ext * PPU;
      const [ci, c] = mkCanvas(S, S);
      const [cw, w] = mkCanvas(S, S);
      const [bi, b] = mkCanvas(S, S);
      const cx = S / 2, cy = S / 2;
      const px = (x: number) => x * PPU;
      c.fillStyle = ink;
      c.strokeStyle = ink;
      // outline of the disc + pointer (shared with the cut)
      const shape = new THREE.Shape();
      const hw = 0.42; // half-angle of the pointer's root
      shape.absarc(0, 0, r, Math.PI / 2 + hw * 0.5, Math.PI / 2 - hw * 0.5 + Math.PI * 2, false);
      shape.lineTo(Math.cos(Math.PI / 2 - hw * 0.5) * r, Math.sin(Math.PI / 2 - hw * 0.5) * r);
      shape.lineTo(0.09, rp - 0.25);
      shape.lineTo(0, rp);
      shape.lineTo(-0.09, rp - 0.25);
      shape.closePath();
      const outline = new Path2D();
      shape.getPoints(160).forEach((p, i) => (i === 0 ? outline.moveTo(cx + px(p.x), cy - px(p.y)) : outline.lineTo(cx + px(p.x), cy - px(p.y))));
      outline.closePath();
      // the pointer's wash and the disc's rim wash (the brother's vermilion on the gold dial; azurite on the twin)
      const pcol = this.kind === 'gold' ? GD.vermilion : GD.azurite;
      const ptr = new Path2D();
      ptr.moveTo(cx - px(0.42), cy - px(r - 0.32));
      ptr.lineTo(cx - px(0.09), cy - px(rp - 0.25));
      ptr.lineTo(cx, cy - px(rp));
      ptr.lineTo(cx + px(0.09), cy - px(rp - 0.25));
      ptr.lineTo(cx + px(0.42), cy - px(r - 0.32));
      ptr.closePath();
      wash(w, ptr, pcol, { alpha: 0.75, stray: PPU * 0.025, seed: 21 });
      const rim = new Path2D();
      rim.arc(cx, cy, px(r - 0.05), 0, Math.PI * 2);
      rim.arc(cx, cy, px(r - 0.42), 0, Math.PI * 2, true);
      wash(w, rim, this.kind === 'gold' ? GD.ochre : GD.azurite, { alpha: 0.38, stray: PPU * 0.02, seed: 22 });
      // engraved outline of the cut, the rim rules, a pearl border
      c.lineWidth = PPU * 0.035;
      c.stroke(outline);
      const ring = (rr: number, lw: number) => {
        c.lineWidth = lw;
        c.beginPath();
        c.arc(cx, cy, px(rr), 0, Math.PI * 2);
        c.stroke();
      };
      ring(r - 0.45, PPU * 0.02);
      ring(r - 0.5, PPU * 0.012);
      for (let i = 0; i < 64; i++) {
        const th = (i / 64) * Math.PI * 2;
        c.beginPath();
        c.arc(cx + Math.sin(th) * px(r - 0.24), cy - Math.cos(th) * px(r - 0.24), PPU * 0.045, 0, Math.PI * 2);
        c.fill();
      }
      // the pointer's centre rib and hatching
      burin(c, [[cx, cy - px(r - 0.55)], [cx, cy - px(rp - 0.06)]], PPU * 0.04, { taper: 0.35 });
      hatch(c, ptr, { angle: Math.PI / 2 + 0.2, gap: PPU * 0.055, w: PPU * 0.03, tone: (x) => (x < cx ? 0.55 : 0.15), seed: 4 });
      // a rayed sun (gold dial) or an eight-point star (the twin), engraved in the middle
      this.sun(c, cx, cy, px(r - 0.62));
      // the back (as seen from behind, after the flip): a plain leaf with the caption and the knot's hole
      b.fillStyle = ink;
      b.strokeStyle = ink;
      const back = new Path2D();
      shape.getPoints(160).forEach((p, i) => (i === 0 ? back.moveTo(cx - px(p.x), cy - px(p.y)) : back.lineTo(cx - px(p.x), cy - px(p.y))));
      back.closePath();
      b.lineWidth = PPU * 0.03;
      b.stroke(back);
      b.lineWidth = PPU * 0.015;
      b.beginPath();
      b.arc(cx, cy, px(r - 0.35), 0, Math.PI * 2);
      b.stroke();
      const fo: FitOptions = { id: `gold/crucible/${this.kind}-back`, family: 'Fraunces', weight: 700, italic: true, maxSize: PPU * 0.6, minSize: PPU * 0.12, align: 'center', lineHeight: 1.12, maxLines: 4, padding: PPU * 0.05 };
      const box = { x: cx - px(r * 0.72), y: cy + px(0.35), w: px(r * 1.44), h: px(r * 0.95) };
      drawFitted(b, fitText(b, backText, box, fo));
      // the disc part
      this.discPart = paperPart(shape, { rect: [-ext, -ext, 2 * ext, 2 * ext], front: { ink: ci, wash: cw }, back: { ink: bi }, thick: DIAL.discThick, paper: '#f3eacf' });
      this.discPart.mesh.position.z = -DIAL.discThick / 2;
      this.flipper.add(this.discPart.mesh);
      const sh = softShadow(shape, { blur: 0.09, strength: 0.42 });
      sh.position.set(0.07, -0.09, -DIAL.discThick / 2 - DIAL.gap + 0.002);
      sh.name = 'discShadow';
      this.disc.add(sh);
    }
    this.disc.position.z = DIAL.thick + DIAL.gap + DIAL.discThick / 2;
    this.disc.add(this.flipper);
    this.group.add(this.disc);
    // ---------- the thread: a knot on the disc's face, its loose tail (seen when the disc is turned over)
    {
      const knot = inkMesh(new THREE.TorusKnotGeometry(0.1, 0.045, 48, 8, 2, 3), { freq: [6, 24], outline: 0.001, washAmt: 0.25, wash: '#c8b48a' });
      knot.obj.position.z = DIAL.discThick / 2 + 0.06;
      knot.obj.name = 'knot';
      this.flipper.add(knot.obj);
      this.threadCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, -0.2, -0.1), new THREE.Vector3(-0.05, -0.6, -0.25), new THREE.Vector3(0.1, -1.1, -0.3)]);
      const th = inkMesh(new THREE.TubeGeometry(this.threadCurve, 40, 0.025, 6, false), { freq: [4, 30], outline: 0.0008 });
      th.obj.position.z = -DIAL.discThick / 2;
      this.thread = th.mesh;
      th.obj.name = 'tail';
      th.obj.visible = false;
      this.flipper.add(th.obj);
      // the thread's end through the base (a small dark hole)
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(GD.ink) }));
      hole.position.z = DIAL.thick + 0.001;
      this.group.add(hole);
    }
  }

  /** the engraved emblem under the pivot: a little crucible on the gold dial, a pair of scales on the twin */
  private emblem(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
    c.save();
    c.fillStyle = ink;
    if (this.kind === 'gold') {
      // a small triangular crucible over three flames
      const cup = new Path2D();
      cup.moveTo(x - s * 0.32, y - s * 0.3);
      cup.lineTo(x + s * 0.32, y - s * 0.3);
      cup.lineTo(x + s * 0.18, y + s * 0.22);
      cup.lineTo(x - s * 0.18, y + s * 0.22);
      cup.closePath();
      c.lineWidth = s * 0.05;
      c.strokeStyle = ink;
      c.stroke(cup);
      hatch(c, cup, { angle: 0, gap: s * 0.07, w: s * 0.04, tone: (xx) => (xx > x ? 0.8 : 0.3) });
      for (let i = -1; i <= 1; i++) burin(c, curvePts((u) => [x + i * s * 0.14 + Math.sin(u * 5 + i) * s * 0.03, y + s * 0.5 - u * s * 0.24], 12), s * 0.06, { taper: 0.5 });
    } else {
      // a little balance
      burin(c, [[x, y - s * 0.32], [x, y + s * 0.4]], s * 0.06, { taper: 0.1 });
      burin(c, [[x - s * 0.42, y - s * 0.22], [x + s * 0.42, y - s * 0.22]], s * 0.05, { taper: 0.1 });
      for (const sx of [-1, 1]) {
        c.beginPath();
        c.arc(x + sx * s * 0.42, y + s * 0.02, s * 0.16, 0, Math.PI);
        c.lineWidth = s * 0.045;
        c.strokeStyle = ink;
        c.stroke();
      }
    }
    c.restore();
  }

  /** the disc's centrepiece: a rayed sun, straight and wavy rays alternating, engraved round a hatched boss */
  private sun(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2;
      const wavy = i % 2 === 1;
      const r0 = r * 0.36, r1 = r * (wavy ? 0.86 : 0.98);
      const pts = curvePts((u) => {
        const rr = r0 + (r1 - r0) * u;
        const off = wavy ? Math.sin(u * Math.PI * 3) * r * 0.035 : 0;
        return [x + Math.sin(th) * rr + Math.cos(th) * off, y - Math.cos(th) * rr + Math.sin(th) * off];
      }, 24);
      burin(c, pts, r * (wavy ? 0.035 : 0.07), { taper: 0.45 });
    }
    const boss = new Path2D();
    boss.arc(x, y, r * 0.3, 0, Math.PI * 2);
    c.lineWidth = r * 0.03;
    c.strokeStyle = ink;
    c.stroke(boss);
    hatch(c, boss, { angle: -0.8, gap: r * 0.045, w: r * 0.03, tone: (xx, yy) => clamp01(0.25 + ((xx - x) + (yy - y)) / (r * 0.5)), seed: 7 });
  }

  set(t: number, v: number) {
    this.keys.push({ t0: t, t1: t, to: v, ease: () => 1, settle: 0 });
    this.keys.sort((a, b) => a.t0 - b.t0);
    if (t <= -1e6) this.v0 = v;
    return this;
  }
  turn(t0: number, t1: number, to: number, o: { ease?: (u: number) => number; settle?: number } = {}) {
    this.keys.push({ t0, t1, to, ease: o.ease ?? minJerk, settle: o.settle ?? 0.04 });
    this.keys.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  creep(t0: number, t1: number, to: number) {
    const ease = (u: number) => {
      // slow in, steady, slow out
      const a = 0.15;
      if (u < a) return (u * u) / (2 * a * (1 - a));
      if (u > 1 - a) return 1 - ((1 - u) * (1 - u)) / (2 * a * (1 - a));
      return (u - a / 2) / (1 - a);
    };
    return this.turn(t0, t1, to, { ease, settle: 0 });
  }
  flip(t0: number, t1: number, o: { lift?: number } = {}) {
    this.flips.push({ t0, t1, dir: 1, lift: o.lift ?? 2.2 });
    this.flips.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  unflip(t0: number, t1: number) {
    this.flips.push({ t0, t1, dir: -1, lift: 2.2 });
    this.flips.sort((a, b) => a.t0 - b.t0);
    return this;
  }

  reading(t: number) {
    let v = this.v0;
    for (const k of this.keys) {
      if (t < k.t0) break;
      const from = v;
      if (k.t1 <= k.t0) {
        v = k.to;
        continue;
      }
      const u = seg(t, k.t0, k.t1);
      v = from + (k.to - from) * k.ease(u);
      // a hand lets go of a paper disc: it carries on a hair and settles back
      if (k.settle > 0 && t > k.t1) {
        const a = t - k.t1;
        v += Math.sign(k.to - from || 1) * k.settle * Math.exp(-a / 0.12) * Math.sin(a * 22);
      }
    }
    return v;
  }

  /** 0 = lying on the base, 1 = turned over (and lifted) */
  private flipAt(t: number) {
    let f = 0, lift = 2.2;
    for (const k of this.flips) {
      if (t < k.t0) break;
      const u = minJerk(seg(t, k.t0, k.t1));
      f = k.dir > 0 ? f + (1 - f) * u : f * (1 - u);
      lift = k.lift;
    }
    return { f, lift };
  }

  update(t: number) {
    const v = this.reading(t);
    this.lastV = v;
    this.disc.rotation.z = -this.angleOf(v);
    const { f, lift } = this.flipAt(t);
    this.lastFlip = f;
    // the flip: the disc rises on its thread, turns over about its horizontal axis, and hangs there
    const up = Math.sin(Math.min(1, f * 1.25) * Math.PI * 0.5);
    this.flipper.position.set(0, -0.6 * up * (f > 0 ? 1 : 0), lift * up);
    this.flipper.rotation.x = Math.PI * minJerk(seg(f, 0.15, 0.95));
    const sh = this.disc.getObjectByName('discShadow');
    if (sh) {
      sh.visible = true;
      (sh as THREE.Mesh).scale.setScalar(1 + up * 0.6);
      ((sh as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 1 - up * 0.7;
    }
    const tail = this.flipper.getObjectByName('tail');
    if (tail) tail.visible = f > 0.5;
    void hash;
  }

  anchor(name: string) {
    const out = new THREE.Vector3();
    const th = this.angleOf(this.lastV);
    if (name === 'center' || name === 'knot') out.set(0, 0, DIAL.thick + 0.1);
    else if (name === 'pointer') out.set(Math.sin(th) * DIAL.pointer, Math.cos(th) * DIAL.pointer, DIAL.thick + 0.05);
    else if (name === 'title') out.set(0, -4.3, DIAL.thick);
    else if (name === 'back') out.set(0, -0.6, 2.2 + DIAL.thick);
    else if (name.startsWith('stop')) {
      const i = +name.slice(4);
      const a = this.angleOf(i);
      const r = (DIAL.labels[0] + DIAL.labels[1]) / 2;
      out.set(Math.sin(a) * r, Math.cos(a) * r, DIAL.thick);
    }
    void this.lastFlip;
    return out;
  }
}

function splitTwo(s: string) {
  const w = s.split(' ');
  let best = 1, diff = Infinity;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(' '), b = w.slice(i).join(' ');
    const d = Math.abs(a.length - b.length);
    if (d < diff) {
      diff = d;
      best = i;
    }
  }
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
}

// ---------------------------------------------------------------- the PROTONS wheel in its window
export class GdProtons {
  readonly group = new THREE.Group();
  readonly wheel = new THREE.Group();
  private sets: { t: number; n: number }[] = [{ t: -1e9, n: SHARED.protons.lead }];
  private clicks: { t0: number; to: number; step: number }[] = [];

  static async create(o: { scale?: number } = {}) {
    await fontsReady();
    const p = new GdProtons();
    p.build();
    p.group.scale.setScalar(o.scale ?? 1);
    return p;
  }

  private build() {
    const C = PROTONS_CARD;
    // ---------- the card with its window
    {
      const ext = { w: C.w, h: C.h };
      const [ci, c] = mkCanvas(ext.w * PPU, ext.h * PPU);
      const [cw, w] = mkCanvas(ext.w * PPU, ext.h * PPU);
      const top = C.cy + C.h / 2, bot = C.cy - C.h / 2;
      const P = (x: number, y: number): [number, number] => [(x + ext.w / 2) * PPU, (top - y) * PPU];
      c.fillStyle = ink;
      c.strokeStyle = ink;
      // a double-ruled border
      const [bx, by] = P(-C.w / 2 + 0.12, top - 0.12);
      c.lineWidth = PPU * 0.04;
      c.strokeRect(bx, by, (C.w - 0.24) * PPU, (C.h - 0.24) * PPU);
      c.lineWidth = PPU * 0.015;
      c.strokeRect(bx + PPU * 0.1, by + PPU * 0.1, (C.w - 0.44) * PPU, (C.h - 0.44) * PPU);
      // the window's frame (a bevel engraved round the cut)
      const [wx, wy] = P(-C.win.w / 2, C.win.y + C.win.h / 2);
      const fr = new Path2D();
      fr.rect(wx - PPU * 0.14, wy - PPU * 0.14, (C.win.w + 0.28) * PPU, (C.win.h + 0.28) * PPU);
      fr.rect(wx, wy, C.win.w * PPU, C.win.h * PPU);
      hatch(c, fr, { angle: 0.785, gap: PPU * 0.045, w: PPU * 0.028, tone: (x, y) => (y > wy + C.win.h * PPU || x > wx + C.win.w * PPU ? 0.75 : 0.3) });
      c.lineWidth = PPU * 0.02;
      c.strokeRect(wx - PPU * 0.14, wy - PPU * 0.14, (C.win.w + 0.28) * PPU, (C.win.h + 0.28) * PPU);
      // the label above the window and the caption under it (fitted into their boxes)
      const lab = fitText(c, SHARED.protons.label, { x: P(-C.w / 2 + 0.3, 0)[0], y: P(0, top - 0.3)[1], w: (C.w - 0.6) * PPU, h: (top - 0.3 - C.win.y - C.win.h / 2 - 0.22) * PPU }, { id: 'gold/crucible/protons-label', family: 'Fraunces', weight: 800, maxSize: PPU * 0.5, minSize: PPU * 0.1, upper: true, tracking: 0.22, align: 'center', maxLines: 1, padding: 2 });
      drawFitted(c, lab);
      const cap = fitText(c, SHARED.protons.caption, { x: P(-C.w / 2 + 0.3, 0)[0], y: P(0, C.win.y - C.win.h / 2 - 0.3)[1], w: (C.w - 0.6) * PPU, h: 0.62 * PPU }, { id: 'gold/crucible/protons-caption', family: 'Fraunces', weight: 600, italic: true, maxSize: PPU * 0.42, minSize: PPU * 0.1, align: 'center', maxLines: 1, padding: 2 });
      drawFitted(c, cap);
      // a pale verdigris wash on the card (a different hand than the dial: it's the honest instrument)
      const all = new Path2D();
      all.rect(PPU * 0.12, PPU * 0.12, (C.w - 0.24) * PPU, (C.h - 0.24) * PPU);
      wash(w, all, GD.verdigris, { alpha: 0.16, stray: PPU * 0.02, seed: 31 });
      // an engraved nucleus under the caption: 82 stippled protons in a clump (the thing no fire can change)
      nucleus(c, P(0, bot + 1.05), 0.62 * PPU, 82);
      const shape = new THREE.Shape();
      shape.moveTo(-C.w / 2, bot);
      shape.lineTo(C.w / 2, bot);
      shape.lineTo(C.w / 2, top);
      shape.lineTo(-C.w / 2, top);
      shape.closePath();
      const hole = new THREE.Path();
      hole.moveTo(-C.win.w / 2, C.win.y - C.win.h / 2);
      hole.lineTo(-C.win.w / 2, C.win.y + C.win.h / 2);
      hole.lineTo(C.win.w / 2, C.win.y + C.win.h / 2);
      hole.lineTo(C.win.w / 2, C.win.y - C.win.h / 2);
      hole.closePath();
      shape.holes.push(hole);
      const card = paperPart(shape, { rect: [-C.w / 2, bot, C.w, C.h], front: { ink: ci, wash: cw }, thick: 0.025, paper: '#f0e6ca' });
      card.mesh.position.z = 0.03;
      this.group.add(card.mesh);
      // the card's shadow onto the wheel and the page
      const outer = new THREE.Shape();
      outer.moveTo(-C.w / 2, bot);
      outer.lineTo(C.w / 2, bot);
      outer.lineTo(C.w / 2, top);
      outer.lineTo(-C.w / 2, top);
      const sh = softShadow(outer, { blur: 0.06, strength: 0.3 });
      sh.position.set(0.04, -0.05, 0.0005);
      this.group.add(sh);
      // the window's own shadow on the wheel (the card's cut edge casts down-right)
      const winSh = new THREE.Mesh(new THREE.PlaneGeometry(C.win.w, C.win.h), shadowEdgeMat(C.win.w, C.win.h));
      winSh.position.set(0, C.win.y, 0.0205);
      winSh.renderOrder = 2;
      this.group.add(winSh);
    }
    // ---------- the wheel behind the card: numbers round its rim, upright at the top
    {
      const R = C.wheelR;
      const S = 2 * R * PPU;
      const [ci, c] = mkCanvas(S, S);
      const cx = S / 2, cy = S / 2;
      c.fillStyle = ink;
      c.strokeStyle = ink;
      c.lineWidth = PPU * 0.03;
      c.beginPath();
      c.arc(cx, cy, R * PPU - PPU * 0.08, 0, Math.PI * 2);
      c.stroke();
      // knurled rim (thumb grip) and ring rules
      for (let i = 0; i < 96; i++) {
        const th = (i / 96) * Math.PI * 2;
        burin(c, [[cx + Math.sin(th) * (R - 0.08) * PPU, cy - Math.cos(th) * (R - 0.08) * PPU], [cx + Math.sin(th) * (R - 0.3) * PPU, cy - Math.cos(th) * (R - 0.3) * PPU]], PPU * 0.03, { taper: 0.4 });
      }
      c.lineWidth = PPU * 0.015;
      c.beginPath();
      c.arc(cx, cy, (R - 0.32) * PPU, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < C.count; i++) {
        const n = C.first + i;
        const th = i * C.step; // number n sits at angle th (clockwise from up) on the wheel
        c.save();
        c.translate(cx + Math.sin(th) * C.numR * PPU, cy - Math.cos(th) * C.numR * PPU);
        c.rotate(th);
        const box = { x: -0.42 * PPU, y: -0.3 * PPU, w: 0.84 * PPU, h: 0.6 * PPU };
        drawFitted(c, fitText(c, String(n), box, { id: 'gold/crucible/protons-n', family: 'Fraunces', weight: 800, maxSize: PPU * 0.6, minSize: PPU * 0.2, align: 'center', maxLines: 1, padding: 1 }));
        c.restore();
        // a hairline between numbers
        const tb = th + C.step / 2;
        burin(c, [[cx + Math.sin(tb) * (C.numR - 0.35) * PPU, cy - Math.cos(tb) * (C.numR - 0.35) * PPU], [cx + Math.sin(tb) * (C.numR + 0.3) * PPU, cy - Math.cos(tb) * (C.numR + 0.3) * PPU]], PPU * 0.015, { taper: 0.3 });
      }
      const shape = new THREE.Shape();
      shape.absarc(0, 0, R, 0, Math.PI * 2, false);
      const part = paperPart(shape, { rect: [-R, -R, 2 * R, 2 * R], front: { ink: ci }, thick: 0.02, paper: '#f2e9d0' });
      this.wheel.add(part.mesh);
      this.wheel.position.set(0, C.win.y - C.numR, 0.002);
      this.group.add(this.wheel);
      // a brass split pin at the wheel's centre would sit under the card; nothing of it shows
    }
  }

  set(t: number, n: number) {
    this.sets.push({ t, n });
    this.sets.sort((a, b) => a.t - b.t);
    return this;
  }
  click(t0: number, to = SHARED.protons.gold, step = 0.32) {
    this.clicks.push({ t0, to, step });
    this.clicks.sort((a, b) => a.t0 - b.t0);
    return this;
  }

  value(t: number) {
    let n = this.sets[0].n;
    for (const s of this.sets) if (t >= s.t) n = s.n;
    for (const k of this.clicks) {
      if (t < k.t0) continue;
      const from = n;
      const steps = Math.abs(k.to - from);
      const dir = Math.sign(k.to - from);
      const a = (t - k.t0) / k.step;
      const done = Math.min(steps, Math.floor(a));
      let v = from + dir * done;
      if (done < steps) {
        // one click: a quick snap (≈ 0.09 s) then the detent's overshoot ringing out
        const u = a - Math.floor(a);
        const snap = minJerk(clamp01(u / 0.28));
        const ring = u > 0.28 ? Math.exp(-(u - 0.28) * 9) * Math.sin((u - 0.28) * 40) * 0.06 : 0;
        v += dir * (snap + ring);
      } else {
        const u = (t - k.t0) / k.step - steps;
        if (u < 1.2) v += dir * (u < 0.28 ? 0 : Math.exp(-(u - 0.28) * 9) * Math.sin((u - 0.28) * 40) * 0.06);
      }
      n = v;
    }
    return n;
  }

  update(t: number) {
    const v = this.value(t);
    // the number v sits at the top when the wheel is turned back by its angle
    this.wheel.rotation.z = (v - PROTONS_CARD.first) * PROTONS_CARD.step;
  }

  anchor(name: string) {
    const C = PROTONS_CARD;
    if (name === 'label') return new THREE.Vector3(0, C.cy + C.h / 2 - 0.55, 0.06);
    if (name === 'caption') return new THREE.Vector3(0, C.win.y - C.win.h / 2 - 0.6, 0.06);
    if (name === 'rim') return new THREE.Vector3(0, C.win.y - C.numR - C.wheelR, 0.02);
    return new THREE.Vector3(0, C.win.y, 0.02);
  }
}

/** an engraved nucleus: n stippled balls packed in a clump, shaded down-right (P = its centre in px, r its radius) */
function nucleus(c: CanvasRenderingContext2D, P: [number, number], r: number, n: number) {
  const pts: [number, number][] = [];
  // a sunflower packing in a disc
  for (let i = 0; i < n; i++) {
    const rr = r * Math.sqrt((i + 0.5) / n);
    const a = i * 2.39996;
    pts.push([P[0] + Math.cos(a) * rr, P[1] + Math.sin(a) * rr * 0.92]);
  }
  const br = r * 0.105;
  c.save();
  c.fillStyle = ink;
  c.strokeStyle = ink;
  // back to front (top-left first) so nearer balls overlap
  pts.sort((a, b) => a[1] + a[0] * 0.3 - (b[1] + b[0] * 0.3));
  for (const [x, y] of pts) {
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(x, y, br, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.lineWidth = br * 0.16;
    c.beginPath();
    c.arc(x, y, br, 0, Math.PI * 2);
    c.stroke();
    // a crescent of hatching on the shadow side
    for (let k = 0; k < 3; k++) {
      c.lineWidth = br * 0.12;
      c.beginPath();
      c.arc(x - br * 0.15 * k, y - br * 0.15 * k, br * (0.85 - k * 0.12), -0.2, 1.9);
      c.stroke();
    }
  }
  c.restore();
}

function shadowEdgeMat(w: number, h: number) {
  const [cv, c] = mkCanvas(256, Math.round((256 * h) / w));
  c.fillStyle = '#fff';
  c.fillRect(0, 0, cv.width, cv.height);
  // the cut's upper and left edges throw a soft shadow down and right onto the wheel
  const g1 = c.createLinearGradient(0, 0, 0, cv.height * 0.22);
  g1.addColorStop(0, 'rgba(70,50,30,0.55)');
  g1.addColorStop(1, 'rgba(70,50,30,0)');
  c.fillStyle = g1;
  c.fillRect(0, 0, cv.width, cv.height);
  const g2 = c.createLinearGradient(0, 0, cv.width * 0.12, 0);
  g2.addColorStop(0, 'rgba(70,50,30,0.45)');
  g2.addColorStop(1, 'rgba(70,50,30,0)');
  c.fillStyle = g2;
  c.fillRect(0, 0, cv.width, cv.height);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, premultipliedAlpha: true });
}

// ---------------------------------------------------------------- the furnace (athanor) and the crucible
/** the athanor's profile (r, y) cm: a broad foot, a brick tower, a domed head, the sand-bath collar */
const TOWER: [number, number][] = [
  [0, 0], [2.7, 0], [2.75, 0.25], [2.55, 0.35], [2.45, 0.6], [2.35, 3.0], [2.3, 4.6], [2.4, 4.75], [2.42, 4.95], [2.2, 5.05], [1.95, 5.55], [1.6, 5.95], [1.35, 6.1], [1.45, 6.2], [1.5, 6.35], [0, 6.35],
];
/** the sand bath's dish on top */
const BATH: [number, number][] = [[0, 0], [1.25, 0], [1.6, 0.18], [1.75, 0.45], [1.72, 0.5], [1.5, 0.32], [0, 0.32]];
/** the crucible (a Hessian triangular crucible), r, y */
const CRU: [number, number][] = [
  [0, 0], [0.32, 0], [0.4, 0.06], [0.48, 0.4], [0.58, 0.9], [0.68, 1.4], [0.72, 1.62], [0.66, 1.66], [0.6, 1.5], [0.5, 1.0], [0.38, 0.45], [0, 0.42],
];

/** engraved line density on the 3D parts (lines per cm of surface) */
const LINES_PER_CM = 9;
const profileLen = (p: [number, number][]) => p.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

export class GdFurnace {
  readonly group = new THREE.Group();
  readonly crucible = new THREE.Group();
  private melt!: InkMesh;
  private flames: THREE.Mesh[] = [];
  private fires: { t0: number; level: number; dur: number }[] = [{ t0: -1e9, level: 0.7, dur: 0 }];
  private sheens: { t0: number; t1: number; from: number; to: number }[] = [];
  /** set by a rig to drive the melt from the dial */
  sheenOverride: ((t: number) => number) | null = null;

  static async create(o: { scale?: number } = {}) {
    await fontsReady();
    const f = new GdFurnace();
    f.build();
    f.group.scale.setScalar(o.scale ?? 1);
    return f;
  }

  private build() {
    // the tower (courses of brick are its contour lines)
    const tower = inkMesh(new THREE.LatheGeometry(TOWER.map(([r, y]) => new THREE.Vector2(r, y)), 96), { freq: [profileLen(TOWER) * LINES_PER_CM, 2 * Math.PI * 2.5 * LINES_PER_CM * 0.7], spec: 0.05, darken: 0.05 });
    this.group.add(tower.obj);
    // the fire door: an arched opening, its dark mouth cross-hatched; flames inside
    {
      const sh = new THREE.Shape();
      const w = 1.0, h = 1.1, y0 = 0.7;
      sh.moveTo(-w / 2, y0);
      sh.lineTo(w / 2, y0);
      sh.lineTo(w / 2, y0 + h);
      sh.absarc(0, y0 + h, w / 2, 0, Math.PI, false);
      sh.lineTo(-w / 2, y0);
      const door = inkMesh(new THREE.ShapeGeometry(sh, 24), { freq: [70, 70], darken: 0.95, spec: 0 , outline: 0 });
      door.obj.position.z = 2.47;
      this.group.add(door.obj);
      // the door's arch of voussoirs (a raised ring of stone)
      const arch = new THREE.TorusGeometry(0.62, 0.11, 8, 32, Math.PI);
      const am = inkMesh(arch, { freq: [10, 60], spec: 0.1 });
      am.obj.position.set(0, y0 + h, 2.45);
      this.group.add(am.obj);
      // flames: engraved tongues (flat, lined, rising and flickering)
      for (let i = 0; i < 5; i++) {
        const fs = new THREE.Shape();
        fs.moveTo(-0.12, 0);
        fs.quadraticCurveTo(-0.13, 0.35, 0, 0.75);
        fs.quadraticCurveTo(0.13, 0.35, 0.12, 0);
        fs.closePath();
        const fm = inkMesh(new THREE.ShapeGeometry(fs, 12), { freq: [26, 8], darken: -0.25, outline: 0, wash: GD.vermilion, washAmt: 0.55 });
        fm.obj.position.set(-0.36 + i * 0.18, y0 + 0.05, 2.5);
        this.group.add(fm.obj);
        this.flames.push(fm.mesh);
      }
    }
    // the sand bath on the tower's head
    const bath = inkMesh(new THREE.LatheGeometry(BATH.map(([r, y]) => new THREE.Vector2(r, y)), 72), { freq: [profileLen(BATH) * LINES_PER_CM, 2 * Math.PI * 1.6 * LINES_PER_CM * 0.7], spec: 0.2 });
    bath.obj.position.y = 6.35;
    this.group.add(bath.obj);
    // the crucible, sunk in the sand; its mouth pinched three ways (a Hessian crucible)
    {
      const geo = new THREE.LatheGeometry(CRU.map(([r, y]) => new THREE.Vector2(r, y)), 72);
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const a = Math.atan2(z, x);
        const k = 1 + 0.1 * Math.cos(3 * a) * clamp01((y - 0.6) / 1.0);
        pos.setXYZ(i, x * k, y, z * k);
      }
      geo.computeVertexNormals();
      const cru = inkMesh(geo, { freq: [profileLen(CRU) * LINES_PER_CM * 1.2, 2 * Math.PI * 0.6 * LINES_PER_CM], spec: 0.35, wash: '#b9a58a', washAmt: 0.25 });
      this.crucible.add(cru.obj);
      // the melt: lead in the crucible, engraved with its swirl; the sheen is an ochre wash, never gold
      const mg = new THREE.CircleGeometry(0.6, 48);
      mg.rotateX(-Math.PI / 2);
      this.melt = inkMesh(mg, { freq: [40, 12], darken: 0.25, spec: 0.8, outline: 0, wash: GD.ochre, washAmt: 0 });
      this.melt.obj.position.y = 1.45;
      this.crucible.add(this.melt.obj);
      this.crucible.position.y = 6.35 + 0.05;
      this.group.add(this.crucible);
    }
    // a flue pipe out of the tower's side
    {
      const c = new THREE.CatmullRomCurve3([new THREE.Vector3(1.9, 5.2, 0), new THREE.Vector3(2.7, 5.6, 0), new THREE.Vector3(3.0, 6.4, 0), new THREE.Vector3(3.05, 8.2, 0)]);
      const flue = inkMesh(new THREE.TubeGeometry(c, 40, 0.28, 24, false), { freq: [2 * Math.PI * 0.28 * LINES_PER_CM, c.getLength() * LINES_PER_CM], spec: 0.25 });
      this.group.add(flue.obj);
    }
    // seen a little from above, so the sand bath and the crucible's mouth read (an engraver's 3/4 view)
    this.group.rotation.x = 0.16;
  }

  fire(t0: number, level: number, dur = 0.6) {
    this.fires.push({ t0, level, dur });
    this.fires.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  sheen(t0: number, t1: number, from: number, to: number) {
    this.sheens.push({ t0, t1, from, to });
    this.sheens.sort((a, b) => a.t0 - b.t0);
    return this;
  }

  fireAt(t: number) {
    let v = 0;
    for (const f of this.fires) {
      if (t < f.t0) break;
      v = v + (f.level - v) * (f.dur > 0 ? minJerk(seg(t, f.t0, f.t0 + f.dur)) : 1);
    }
    return v;
  }
  sheenAt(t: number) {
    if (this.sheenOverride) return this.sheenOverride(t);
    let v = 0;
    for (const s of this.sheens) if (t >= s.t0) v = s.from + (s.to - s.from) * minJerk(seg(t, s.t0, s.t1));
    return v;
  }

  update(t: number) {
    const fire = this.fireAt(t);
    this.flames.forEach((m, i) => {
      const fl = 0.75 + 0.25 * Math.sin(t * (9 + i * 1.7) + i * 2.1) + 0.12 * Math.sin(t * 23 + i);
      m.scale.set(1, Math.max(0.01, fire * fl * (0.8 + 0.25 * hash(i + 1))), 1);
      m.visible = fire > 0.02;
    });
    // the melt's sheen: an ochre wash over the grey lead (0 = dull lead, 1 = the yellow sheen)
    const s = clamp01(this.sheenAt(t));
    this.melt.setWash(0.12 + 0.6 * s, s < 0.35 ? '#9a9a90' : GD.ochre);
    this.melt.mat.uniforms.uDarken.value = 0.3 - 0.25 * s;
  }

  anchor(name: string) {
    if (name === 'mouth') return new THREE.Vector3(0, 6.4 + 1.7, 0);
    if (name === 'crucible') return new THREE.Vector3(0, 6.4 + 0.9, 0);
    if (name === 'fire') return new THREE.Vector3(0, 1.2, 2.5);
    return new THREE.Vector3(0, 8.4, 0);
  }
}

// ---------------------------------------------------------------- the rig: all three on one plate
export class GdCrucible {
  readonly group = new THREE.Group();
  dial!: GdDial;
  protons!: GdProtons;
  furnace!: GdFurnace;
  size = { w: 15, h: 17 };

  static async create(o: { scale?: number; kind?: 'gold' | 'safe'; link?: boolean; layout?: 'plate' | 'tall' } = {}) {
    const r = new GdCrucible();
    const [dial, protons, furnace] = await Promise.all([GdDial.create({ kind: o.kind ?? 'gold' }), GdProtons.create(), GdFurnace.create()]);
    r.dial = dial;
    r.protons = protons;
    r.furnace = furnace;
    r.group.add(dial.group, protons.group, furnace.group);
    if ((o.layout ?? 'plate') === 'plate') {
      // the furnace low-centre, the dial above-left of it, the PROTONS card to its right
      furnace.group.position.set(-1.2, -9.2, 0);
      dial.group.position.set(-1.2, 4.4, 0);
      protons.group.position.set(5.4, -3.6, 0);
      r.size = { w: 15, h: 17 };
    } else {
      furnace.group.position.set(-1.6, -9.6, 0);
      dial.group.position.set(0, 4.2, 0);
      protons.group.position.set(3.6, -2.6, 0);
      r.size = { w: 11, h: 20 };
    }
    if (o.link ?? true) furnace.sheenOverride = (t) => clamp01(dial.reading(t) / 2);
    r.group.scale.setScalar(o.scale ?? 1);
    return r;
  }

  update(t: number) {
    this.dial.update(t);
    this.protons.update(t);
    this.furnace.update(t);
  }

  anchor(name: string) {
    const loc = (part: { group: THREE.Group }, p: THREE.Vector3) => p.applyMatrix4(new THREE.Matrix4().compose(part.group.position, part.group.quaternion, part.group.scale));
    if (name === 'dial') return loc(this.dial, this.dial.anchor('center'));
    if (name === 'pointer') return loc(this.dial, this.dial.anchor('pointer'));
    if (name === 'protons' || name === 'window') return loc(this.protons, this.protons.anchor('window'));
    if (name === 'crucible' || name === 'mouth' || name === 'fire') return loc(this.furnace, this.furnace.anchor(name));
    return new THREE.Vector3(0, 0, 0);
  }
}
