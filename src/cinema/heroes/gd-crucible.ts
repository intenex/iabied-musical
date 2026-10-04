import * as THREE from 'three';
import { seg, clamp01, hash } from '../kit/anim.ts';
import { minJerk } from '../kit/motion.ts';
import { fitText, drawFitted, type FitOptions } from '../kit/fit.ts';
import { GD } from '../songs/gold/palette.ts';
import { SHARED, GD_CRUCIBLE } from '../songs/gold/copy.ts';
import { contactShadow, type GdBook, type GdPage } from './gd-book.ts';
import { mkCanvas, fontsReady, burin, curvePts, hatch, arcText, traceOutline, h2 } from './gd-b-art.ts';
import { bookPart, printInto, paintInto, inkLayer, washLayer, engraveRender, type Layer, type EngraveItem } from './gd-b-paper.ts';

/**
 * THE CRUCIBLE AND ITS TWO READOUTS (No. 15 "Lead Into Gold", builder B; docs/storyboard-15.md › Recurring
 * devices). The brother's furnace (an alchemist's athanor) and crucible, modelled in 3D and PRINTED into the
 * book's page as a copperplate engraving (rendered offscreen with burin lines that follow the form, brick
 * coursing, a keyline; one print with the page's paper and plate tone); above it the HOW GOLD IT LOOKS volvelle
 * (its scale printed on the page, its disc a separate hand-coloured paper disc turning on a knotted thread:
 * GREY → BRASSY → A YELLOW SHEEN → CLOSE! → SO CLOSE); beside it the PROTONS wheel in the window of a pasted
 * slip (82, and it never moves: only an atom smasher clicks it to 79). The AI bosses' twin dial HOW SAFE IT
 * LOOKS is the same volvelle hand-coloured in azurite (RUDE → POLITE → SAYS IT LOVES US → CLOSE! → SO CLOSE).
 * The dial measures colour, never gold: no gold ever appears in the crucible (the sheen is an ochre wash).
 *
 * UNITS AND FRAMES: the book's (heroes/gd-book.ts): CENTIMETRES; page-local +x right, +y up the page, +z out
 * of the paper. Every part is created ON A PAGE of the book: `{ book, page, x, y }` (page cm). It prints its
 * static ink and hand-colour into that page (so make it after drawing what lies behind it) and mounts its
 * movable parts on the page (page.mount), so they ride the page's curve and its leaf through a turn. Without a
 * page (`{ book }` only: a fold-out or a slip of your own) the printed parts become pasted slips of paper in
 * `part.group` and you place the group yourself.
 * Every timed call takes values or word times from the caller; calls may be made in setup() in any order;
 * update(t) is a pure function of t; prepare(t) (once per frame) redraws the fire and the fumes.
 *
 *   import { GdCrucible, GdDial, GdProtons, GdFurnace } from '../../../heroes/gd-crucible.ts';
 *
 *   // the whole rig on one page (A's v1, B's choruses)
 *   const rig = await GdCrucible.create({ book, page: s.right, x: 0, y: -1 });   (≈ 15 × 19 cm round (x, y))
 *   rig.dial.turn(T.calamine, T.calamine + 1.2, 1);         GREY → BRASSY on "calamine"
 *   rig.dial.turn(T.sulfur, T.sulfur + 1.2, 2);             → A YELLOW SHEEN
 *   rig.dial.turn(T.close, T.close + 0.8, 3);               → CLOSE!
 *   rig.furnace.fire(T.heat, 1, 0.8);                       the fire rises to full over 0.8 s
 *   prepare(ctx, t) → rig.prepare(t)                        the flames and fumes (once per frame)
 *   update(ctx, sub) → rig.update(sub.t)                    (the melt's ochre wash follows the dial)
 *
 *   GdCrucible.create(o) → Promise<GdCrucible>   o: { book, page?, x?, y? (page cm: the rig's centre);
 *                         kind?: 'gold' | 'safe'; link?: boolean (the melt's wash follows the dial, default true);
 *                         layout?: 'plate' (dial above, furnace below left, PROTONS right) | 'tall' (narrower) }
 *   rig.dial / rig.protons / rig.furnace   the parts; rig.update(t); rig.prepare(t)
 *   rig.at(name) → THREE.Vector2 (page cm)   'dial' | 'pointer' | 'protons' | 'window' | 'crucible' | 'mouth' |
 *                         'fire' | 'center'; rig.point(name) → THREE.Vector3 (world; for look-at targets)
 *   rig.box → { x0, y0, x1, y1 } (page cm)   the rig's extent (for a plate mark or framing)
 *
 *   // the volvelle alone (A's v1 close-ups, D's twin, E's back)
 *   const dial = await GdDial.create({ book, page?, x?, y?, kind?: 'gold' | 'safe', title?, stops?, back? })
 *   dial.group             on the page at (x, y): the pivot; the printed scale's radius is DIAL.R (cm)
 *   dial.set(t, v)         the reading jumps to v at t (v in stops: 0 GREY, 1 BRASSY, 2 A YELLOW SHEEN, 3 CLOSE!,
 *                          4 SO CLOSE; fractions sit between; the scale runs −0.5 … 4.5)
 *   dial.turn(t0, t1, to, o?)   turned by hand from wherever it is at t0 to `to` by t1 (minJerk and a small paper
 *                          settle: o.settle, default 0.04 stops; o.ease overrides the curve)
 *   dial.creep(t0, t1, to) a slow, steady creep (the chorus's "still")
 *   dial.flip(t0, t1, o?)  the disc lifts off the page on its thread and turns over (righting itself as a hand
 *                          would): its back reads SHARED.dial.back (GD_CRUCIBLE.safeBack on the twin) and its thread
 *                          hangs loose from the hole, tied to nothing. o.lift (cm, default 2.4); o.rest: true lays it
 *                          back down on the page face down (the back's caption up, the thread trailing out across the
 *                          page); dial.unflip(t0, t1)
 *   dial.reading(t) → v ;  dial.angleOf(v) → rad (the pointer from 12 o'clock, clockwise +)
 *   dial.at(name) → THREE.Vector2 (page cm)  'center' | 'pointer' (at the last update) | 'title' | 'stop0'…'stop4'
 *   dial.anchor(name) → THREE.Vector3 (dial-local cm; also 'knot', 'back') ; dial.update(t)
 *
 *   // the PROTONS wheel in its window (E's 82 → 79 click; the final's gutter)
 *   const p = await GdProtons.create({ book, page?, x?, y?, size? (default 1), nucleus? (default true: the engraved
 *                          82-ball nucleus and its caption under the window; false leaves them off) })
 *   p.group                at the window's centre; the slip is PROTONS_CARD.w × .h × size (cm)
 *   p.set(t, n)            the wheel shows n from t (82 from the start)
 *   p.click(t0, to = 79, step = 0.32)   from t0 the wheel clicks one number at a time to `to`, one click every
 *                          `step` s (each a quick snap with a paper detent's overshoot)
 *   p.value(t) → number ;  p.at(name) → page cm ('window' | 'label' | 'caption' | 'rim') ; p.update(t)
 *
 *   // the furnace and crucible alone
 *   const f = await GdFurnace.create({ book, page?, x?, y? (the furnace's FOOT) })   ≈ 7.4 cm wide, 9 cm tall
 *   f.fire(t0, level, dur = 0.6)   the fire's level (0..1) from t0 over dur (default 0.75 lit)
 *   f.sheen(t0, t1, from, to)      the melt's ochre wash (0 = dull lead, 1 = the full yellow sheen; a rig with
 *                          link: true drives it from the dial)
 *   f.fumes(t0, t1?)       fumes curl up from the crucible between t0 and t1 (default: always)
 *   f.at(name) → page cm   'mouth' | 'crucible' | 'fire' | 'top' ; f.prepare(t) ; f.update(t)
 *
 * Words: SHARED.dial, SHARED.protons (copy.ts); the twin's stops and back: GD_CRUCIBLE (builder B's block).
 * Colours: GD (palette.ts). Paper, ink, light: gd-book. Owner: builder B (gd-b). Stable API; it only grows.
 */

export interface On {
  book: GdBook;
  page?: GdPage;
  /** page cm */
  x?: number;
  y?: number;
}

// ---------------------------------------------------------------- dimensions (cm)
export const DIAL = {
  /** the printed scale's radius, the stops' colour band (inner, outer), the labels' ring, the disc and its pointer */
  R: 5.2,
  band: [3.2, 3.82] as [number, number],
  labels: [3.95, 4.9] as [number, number],
  disc: 3.05,
  pointer: 3.72,
  /** the arc the five stops span (rad), centred at 12 o'clock */
  span: 3.9,
  discThick: 0.035,
  /** the disc rides this far above the page on its knot */
  gap: 0.06,
};
/**
 * the PROTONS slip (cm, before `size`): its centre is cy below the window's; the wheel turns under it (centre numR
 * below the window), its numbers side by side round the rim so one shows in the window; its lower rim peeks out
 */
export const PROTONS_CARD = { w: 4.9, h: 5.75, cy: -1.45, win: { w: 0.78, h: 0.6, y: 0 }, wheelR: 2.32, numR: 1.92, count: 12, step: (Math.PI * 2) / 12, first: 76 };
/** canvas resolution (px per cm) for the dial and the slip */
const PPU = 200;
const INK = '#000';

type Key = { t0: number; t1: number; to: number; ease: (u: number) => number; settle: number };

/** a mounted group on the page (or a free group) */
function mountOn(o: On, z = 0) {
  if (o.page) return o.page.mount(o.x ?? 0, o.y ?? 0, z);
  return new THREE.Group();
}

function threadMat(book: GdBook) {
  const m = new THREE.MeshStandardMaterial({ color: 0xcfc1a0, roughness: 0.85 });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BufferGeometry(), m));
  book.adopt(g, 0.02);
  return m;
}

// ---------------------------------------------------------------- the volvelle
export class GdDial {
  /** at the pivot, on the page */
  readonly group: THREE.Group;
  readonly kind: 'gold' | 'safe';
  readonly stops: string[];
  readonly title: string;
  /** lift and flip (about the page's y axis) */
  private flipper = new THREE.Group();
  /** the reading's turn (about z) */
  readonly disc = new THREE.Group();
  private tail!: THREE.Mesh;
  private tailLie!: THREE.Mesh;
  private shadow!: THREE.Mesh;
  private keys: Key[] = [];
  private flips: { t0: number; t1: number; dir: 1 | -1; lift: number; rest: boolean }[] = [];
  private lastV = 0;
  private on: On;

  private constructor(o: On & { kind?: 'gold' | 'safe'; title?: string; stops?: string[] }) {
    this.on = o;
    this.kind = o.kind ?? 'gold';
    this.title = o.title ?? (this.kind === 'gold' ? SHARED.dial.title : SHARED.dial.aiTitle);
    this.stops = o.stops ?? (this.kind === 'gold' ? SHARED.dial.stops : GD_CRUCIBLE.safeStops);
    this.group = mountOn(o, 0);
  }

  static async create(o: On & { kind?: 'gold' | 'safe'; title?: string; stops?: string[]; back?: string }) {
    await fontsReady();
    const d = new GdDial(o);
    d.build(o.back ?? (d.kind === 'gold' ? SHARED.dial.back : GD_CRUCIBLE.safeBack));
    d.update(0);
    return d;
  }

  angleOf(v: number) {
    return -DIAL.span / 2 + ((v + 0.5) / this.stops.length) * DIAL.span;
  }

  /** the stops' washes: grey lead through brass to an ochre sheen (never gold leaf); the twin through azurite */
  private washes() {
    return this.kind === 'gold' ? ['#8d8c86', '#b0a05a', '#dcb850', GD.ochre, '#cf8e2c'] : ['#8d8c86', '#9cb2c8', '#7096c6', GD.azurite, '#2c5794'];
  }

  /** the printed scale: rules, the colour band, the stops' names, the title; ink (alpha) and wash canvases */
  private drawScale() {
    const R = DIAL.R;
    const n = this.stops.length;
    const S = Math.round(2 * R * PPU);
    const [ci, c] = mkCanvas(S, S);
    const [cw, w] = mkCanvas(S / 2, S / 2);
    const cx = S / 2, cy = S / 2;
    const px = (r: number) => r * PPU;
    const at = (th: number, r: number): [number, number] => [cx + Math.sin(th) * px(r), cy - Math.cos(th) * px(r)];
    c.fillStyle = INK;
    c.strokeStyle = INK;
    const ring = (r: number, lw: number, a0 = 0, a1 = Math.PI * 2) => {
      c.lineWidth = lw;
      c.beginPath();
      c.arc(cx, cy, px(r), a0, a1);
      c.stroke();
    };
    // the outer rules: a heavy rule, a hairline, a ring of engraved dentils between them
    ring(R - 0.1, PPU * 0.045);
    ring(R - 0.4, PPU * 0.016);
    for (let i = 0; i < 144; i++) {
      const th = (i / 144) * Math.PI * 2;
      burin(c, [at(th, R - 0.38), at(th, R - 0.16)], PPU * 0.03, { taper: 0.4 });
    }
    // the band's rules (over the scale's arc only) and the hub's rules
    const a0 = -DIAL.span / 2, a1 = DIAL.span / 2;
    ring(DIAL.band[0], PPU * 0.02, a0 - Math.PI / 2, a1 - Math.PI / 2);
    ring(DIAL.band[1], PPU * 0.028, a0 - Math.PI / 2, a1 - Math.PI / 2);
    ring(DIAL.labels[1] + 0.02, PPU * 0.016, a0 - Math.PI / 2, a1 - Math.PI / 2);
    const sec = DIAL.span / n;
    const cols = this.washes();
    for (let i = 0; i < n; i++) {
      const t0 = a0 + i * sec, t1 = t0 + sec;
      const p = new Path2D();
      p.arc(cx, cy, px(DIAL.band[1] - 0.015), t0 - Math.PI / 2, t1 - Math.PI / 2);
      p.arc(cx, cy, px(DIAL.band[0] + 0.015), t1 - Math.PI / 2, t0 - Math.PI / 2, true);
      p.closePath();
      // the colourist's wash (on the half-size wash canvas)
      w.save();
      w.scale(0.5, 0.5);
      w.globalAlpha = 0.62 + 0.06 * i;
      w.fillStyle = cols[i];
      w.fill(p);
      w.restore();
      // the engraver's tone: GREY heavily cross-hatched, the sheen almost bare paper
      const dark = [0.85, 0.55, 0.3, 0.16, 0.08][Math.min(4, i)];
      hatch(c, p, { angle: 0.6, gap: PPU * 0.065, w: PPU * 0.034, tone: () => dark, seed: i });
      if (i === 0) hatch(c, p, { angle: -0.6, gap: PPU * 0.075, w: PPU * 0.026, tone: () => 0.65, seed: 9 });
      if (i > 0) burin(c, [at(t0, DIAL.band[0] - 0.04), at(t0, DIAL.labels[1] + 0.02)], PPU * 0.034, { taper: 0.1 });
      // the stop's name along the arc, fitted to its sector
      const mid = (t0 + t1) / 2;
      const words = this.stops[i];
      const lines = words.length > 9 && words.includes(' ') ? splitTwo(words) : [words];
      const rr = lines.length === 1 ? [(DIAL.labels[0] + DIAL.labels[1]) / 2 - 0.13] : [DIAL.labels[0] + 0.62, DIAL.labels[0] + 0.1];
      lines.forEach((ln, k) => arcText(c, ln, cx, cy, px(rr[k]), mid - Math.PI / 2, sec * 0.84, { max: PPU * (lines.length === 1 ? 0.52 : 0.4), weight: 700, tracking: 0.08 }));
    }
    burin(c, [at(a0, DIAL.band[0] - 0.04), at(a0, DIAL.labels[1] + 0.02)], PPU * 0.045, { taper: 0.1 });
    burin(c, [at(a1, DIAL.band[0] - 0.04), at(a1, DIAL.labels[1] + 0.02)], PPU * 0.045, { taper: 0.1 });
    for (let i = 0; i <= n * 4; i++) {
      const th = a0 + (i / (n * 4)) * DIAL.span;
      const big = i % 4 === 2;
      burin(c, [at(th, DIAL.band[1]), at(th, DIAL.band[1] + (big ? 0.2 : 0.1))], PPU * (big ? 0.036 : 0.022), { taper: 0.3 });
    }
    // the title along the foot of the scale, reading left to right, on a ribbon of engraved rules
    const footArc = (Math.PI * 2 - DIAL.span) * 0.86;
    ring(3.72, PPU * 0.014, Math.PI / 2 - footArc / 2, Math.PI / 2 + footArc / 2);
    ring(4.86, PPU * 0.014, Math.PI / 2 - footArc / 2, Math.PI / 2 + footArc / 2);
    arcText(c, this.title, cx, cy, px(4.06), Math.PI / 2, footArc * 0.94, { max: PPU * 0.62, weight: 800, tracking: 0.12, inner: false });
    this.emblem(c, cx, cy + px(2.05), PPU * 0.85);
    return { ink: ci, wash: cw };
  }

  /** the disc: rules, a rayed sun, the pointer (an index washed in the brother's vermilion / the twin's azurite) */
  private drawDisc(backText: string) {
    const r = DIAL.disc, rp = DIAL.pointer;
    const ext = rp + 0.1;
    const S = Math.round(2 * ext * PPU);
    const [ci, c] = mkCanvas(S, S);
    const [cw, w] = mkCanvas(S / 2, S / 2);
    const [bi, b] = mkCanvas(S, S);
    const cx = S / 2, cy = S / 2;
    const px = (x: number) => x * PPU;
    c.fillStyle = INK;
    c.strokeStyle = INK;
    const shape = discShape();
    const outline = new Path2D();
    shape.getPoints(160).forEach((p, i) => (i === 0 ? outline.moveTo(cx + px(p.x), cy - px(p.y)) : outline.lineTo(cx + px(p.x), cy - px(p.y))));
    outline.closePath();
    const pcol = this.kind === 'gold' ? GD.vermilion : GD.azurite;
    const ptr = new Path2D();
    ptr.moveTo(cx - px(0.5), cy - px(r - 0.3));
    ptr.lineTo(cx - px(0.13), cy - px(rp - 0.3));
    ptr.lineTo(cx, cy - px(rp));
    ptr.lineTo(cx + px(0.13), cy - px(rp - 0.3));
    ptr.lineTo(cx + px(0.5), cy - px(r - 0.3));
    ptr.closePath();
    w.save();
    w.scale(0.5, 0.5);
    w.globalAlpha = 0.85;
    w.fillStyle = pcol;
    w.fill(ptr);
    const rim = new Path2D();
    rim.arc(cx, cy, px(r - 0.04), 0, Math.PI * 2);
    rim.arc(cx, cy, px(r - 0.44), 0, Math.PI * 2, true);
    w.globalAlpha = 0.45;
    w.fillStyle = this.kind === 'gold' ? GD.ochre : GD.azurite;
    w.fill(rim);
    w.restore();
    c.lineWidth = PPU * 0.03;
    c.stroke(outline);
    const ring = (rr: number, lw: number) => {
      c.lineWidth = lw;
      c.beginPath();
      c.arc(cx, cy, px(rr), 0, Math.PI * 2);
      c.stroke();
    };
    ring(r - 0.45, PPU * 0.018);
    ring(r - 0.5, PPU * 0.01);
    for (let i = 0; i < 64; i++) {
      const th = (i / 64) * Math.PI * 2;
      c.beginPath();
      c.arc(cx + Math.sin(th) * px(r - 0.24), cy - Math.cos(th) * px(r - 0.24), PPU * 0.042, 0, Math.PI * 2);
      c.fill();
    }
    burin(c, [[cx, cy - px(r - 0.55)], [cx, cy - px(rp - 0.06)]], PPU * 0.04, { taper: 0.35 });
    hatch(c, ptr, { angle: Math.PI / 2 + 0.2, gap: PPU * 0.052, w: PPU * 0.026, tone: (x) => (x < cx ? 0.55 : 0.12), seed: 4 });
    this.sun(c, cx, cy, px(r - 0.62));
    // the back, as seen from behind: a plain leaf, its edge, the caption, the thread's hole
    b.fillStyle = INK;
    b.strokeStyle = INK;
    const back = new Path2D();
    shape.getPoints(160).forEach((p, i) => (i === 0 ? back.moveTo(cx - px(p.x), cy - px(p.y)) : back.lineTo(cx - px(p.x), cy - px(p.y))));
    back.closePath();
    b.lineWidth = PPU * 0.025;
    b.stroke(back);
    b.lineWidth = PPU * 0.012;
    b.beginPath();
    b.arc(cx, cy, px(r - 0.3), 0, Math.PI * 2);
    b.stroke();
    const fo: FitOptions = { id: `gold/crucible/${this.kind}-back`, family: 'Fraunces', weight: 700, italic: true, maxSize: PPU * 0.62, minSize: PPU * 0.12, align: 'center', lineHeight: 1.1, maxLines: 4, padding: PPU * 0.05 };
    drawFitted(b, fitText(b, backText, { x: cx - px(r * 0.74), y: cy - px(r * 0.82), w: px(r * 1.48), h: px(r * 0.66) }, fo));
    b.beginPath();
    b.arc(cx, cy, px(0.07), 0, Math.PI * 2);
    b.fill();
    return { shape, ext, front: { ink: ci, wash: cw }, back: { ink: bi } };
  }

  private build(backText: string) {
    const { book } = this.on;
    const R = DIAL.R;
    const scale = this.drawScale();
    if (this.on.page) {
      printInto(this.on.page, this.on.x ?? 0, this.on.y ?? 0, 2 * R, 2 * R, scale.ink);
      paintInto(this.on.page, this.on.x ?? 0, this.on.y ?? 0, 2 * R, 2 * R, scale.wash);
    } else {
      // no page: the scale is a pasted slip
      const sh = new THREE.Shape();
      sh.absarc(0, 0, R, 0, Math.PI * 2, false);
      const card = bookPart(book, sh, { rect: [-R, -R, 2 * R, 2 * R], front: scale, thick: 0.02, noShadow: true });
      card.group.position.z = 0.02;
      this.group.add(card.group);
    }
    const d = this.drawDisc(backText);
    const part = bookPart(book, d.shape, { rect: [-d.ext, -d.ext, 2 * d.ext, 2 * d.ext], front: d.front, back: d.back, thick: DIAL.discThick, seed: this.kind === 'gold' ? 71 : 73 });
    this.disc.add(part.group);
    this.flipper.add(this.disc);
    this.flipper.position.z = DIAL.gap + DIAL.discThick + (this.on.page ? 0 : 0.02);
    this.group.add(this.flipper);
    // the disc's contact shadow on the page (it fades and spreads as the disc lifts)
    this.shadow = contactShadow(DIAL.disc * 2 + 0.25, DIAL.disc * 2 + 0.25, true, 0.42);
    this.group.add(this.shadow);
    // the thread: a knot on the disc's face and its two cut ends; when the disc is turned over, a loose length
    const tm = threadMat(book);
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.09, 0.035, 48, 6, 2, 3), tm);
    knot.position.z = 0.07;
    knot.castShadow = true;
    this.disc.add(knot);
    for (const [ang, len] of [[0.6, 0.5], [2.3, 0.4]]) {
      const cc = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0.07), new THREE.Vector3(Math.cos(ang) * len * 0.5, Math.sin(ang) * len * 0.5, 0.05), new THREE.Vector3(Math.cos(ang + 0.3) * len, Math.sin(ang + 0.3) * len, 0.02)]);
      const tl = new THREE.Mesh(new THREE.TubeGeometry(cc, 16, 0.02, 5, false), tm);
      tl.castShadow = true;
      this.disc.add(tl);
    }
    // the loose thread out of the hole in the back (drawn when the disc is over): it runs across the back to the
    // rim and falls over it, frayed, tied to nothing. (Turned over, the disc's local +z points down to the page.)
    const t0 = -DIAL.discThick - 0.012;
    const across = [new THREE.Vector3(0, 0, t0), new THREE.Vector3(0.7, -0.25, t0 - 0.02), new THREE.Vector3(1.8, -0.75, t0 - 0.025), new THREE.Vector3(2.8, -1.15, t0 - 0.02), new THREE.Vector3(3.15, -1.28, t0 + 0.05)];
    const hang = new THREE.CatmullRomCurve3([...across, new THREE.Vector3(3.32, -1.33, 0.45), new THREE.Vector3(3.42, -1.36, 1.15), new THREE.Vector3(3.5, -1.3, 1.85)]);
    const lie = new THREE.CatmullRomCurve3([...across, new THREE.Vector3(3.36, -1.36, 0.06), new THREE.Vector3(4.2, -1.75, 0.075), new THREE.Vector3(5.1, -1.95, 0.075), new THREE.Vector3(5.9, -1.7, 0.075)]);
    const tailOf = (curve: THREE.CatmullRomCurve3) => {
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.022, 6, false), tm);
      m.castShadow = true;
      m.visible = false;
      const e = curve.getPoint(1), d = curve.getTangent(1);
      for (let k = 0; k < 3; k++) {
        const side = new THREE.Vector3(-d.y, d.x, 0).multiplyScalar(0.06 * (k - 1));
        const fc = new THREE.CatmullRomCurve3([e, e.clone().addScaledVector(d, 0.1).add(side), e.clone().addScaledVector(d, 0.2).add(side.clone().multiplyScalar(2))]);
        m.add(new THREE.Mesh(new THREE.TubeGeometry(fc, 8, 0.008, 4, false), tm));
      }
      this.disc.add(m);
      return m;
    };
    this.tail = tailOf(hang);
    this.tailLie = tailOf(lie);
  }

  /** the engraved emblem under the pivot: a little crucible over its fire (gold); a balance (the twin) */
  private emblem(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
    c.save();
    c.fillStyle = INK;
    c.strokeStyle = INK;
    if (this.kind === 'gold') {
      const cup = new Path2D();
      cup.moveTo(x - s * 0.32, y - s * 0.3);
      cup.quadraticCurveTo(x, y - s * 0.38, x + s * 0.32, y - s * 0.3);
      cup.lineTo(x + s * 0.18, y + s * 0.22);
      cup.quadraticCurveTo(x, y + s * 0.27, x - s * 0.18, y + s * 0.22);
      cup.closePath();
      c.lineWidth = s * 0.045;
      c.stroke(cup);
      hatch(c, cup, { angle: 0, gap: s * 0.065, w: s * 0.04, tone: (xx) => clamp01(0.2 + (xx - x) / (s * 0.4)), seed: 3 });
      for (let i = -1; i <= 1; i++) burin(c, curvePts((u) => [x + i * s * 0.14 + Math.sin(u * 5 + i) * s * 0.03, y + s * 0.52 - u * s * 0.24], 12), s * 0.06, { taper: 0.5 });
    } else {
      burin(c, [[x, y - s * 0.32], [x, y + s * 0.4]], s * 0.06, { taper: 0.1 });
      burin(c, [[x - s * 0.42, y - s * 0.22], [x + s * 0.42, y - s * 0.22]], s * 0.05, { taper: 0.1 });
      for (const sx of [-1, 1]) {
        c.beginPath();
        c.arc(x + sx * s * 0.42, y + s * 0.02, s * 0.16, 0, Math.PI);
        c.lineWidth = s * 0.045;
        c.stroke();
      }
    }
    c.restore();
  }

  /** a rayed sun, straight and wavy rays alternating, round a hatched boss */
  private sun(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2;
      const wavy = i % 2 === 1;
      const r0 = r * 0.36, r1 = r * (wavy ? 0.8 : 0.98);
      const pts = curvePts((u) => {
        const rr = r0 + (r1 - r0) * u;
        const off = wavy ? Math.sin(u * Math.PI * 1.6) * r * 0.05 * u : 0;
        return [x + Math.sin(th) * rr + Math.cos(th) * off, y - Math.cos(th) * rr + Math.sin(th) * off];
      }, 24);
      burin(c, pts, r * (wavy ? 0.055 : 0.075), { taper: 0.5, min: 0.02 });
      // a hairline either side of each straight ray (the engraver's double ray)
      if (!wavy) for (const sd of [-1, 1]) {
        const a = th + sd * 0.05;
        burin(c, [[x + Math.sin(a) * r0 * 1.15, y - Math.cos(a) * r0 * 1.15], [x + Math.sin(a) * r1 * 0.8, y - Math.cos(a) * r1 * 0.8]], r * 0.012, { taper: 0.4 });
      }
    }
    const boss = new Path2D();
    boss.arc(x, y, r * 0.3, 0, Math.PI * 2);
    c.lineWidth = r * 0.03;
    c.stroke(boss);
    hatch(c, boss, { angle: -0.8, gap: r * 0.045, w: r * 0.03, tone: (xx, yy) => clamp01(0.25 + (xx - x + (yy - y)) / (r * 0.5)), seed: 7 });
  }

  set(t: number, v: number) {
    this.keys.push({ t0: t, t1: t, to: v, ease: () => 1, settle: 0 });
    this.keys.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  turn(t0: number, t1: number, to: number, o: { ease?: (u: number) => number; settle?: number } = {}) {
    this.keys.push({ t0, t1, to, ease: o.ease ?? minJerk, settle: o.settle ?? 0.04 });
    this.keys.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  creep(t0: number, t1: number, to: number) {
    const ease = (u: number) => {
      const a = 0.15;
      if (u < a) return (u * u) / (2 * a * (1 - a));
      if (u > 1 - a) return 1 - ((1 - u) * (1 - u)) / (2 * a * (1 - a));
      return (u - a / 2) / (1 - a);
    };
    return this.turn(t0, t1, to, { ease, settle: 0 });
  }
  flip(t0: number, t1: number, o: { lift?: number; rest?: boolean } = {}) {
    this.flips.push({ t0, t1, dir: 1, lift: o.lift ?? 2.4, rest: !!o.rest });
    this.flips.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  unflip(t0: number, t1: number) {
    this.flips.push({ t0, t1, dir: -1, lift: 2.4, rest: false });
    this.flips.sort((a, b) => a.t0 - b.t0);
    return this;
  }

  reading(t: number) {
    let v = 0;
    for (const k of this.keys) {
      if (t < k.t0) break;
      const from = v;
      if (k.t1 <= k.t0) {
        v = k.to;
        continue;
      }
      v = from + (k.to - from) * k.ease(seg(t, k.t0, k.t1));
      // a hand lets go of a paper disc: it carries on a hair and settles back
      if (k.settle > 0 && t > k.t1) {
        const a = t - k.t1;
        v += Math.sign(k.to - from || 1) * k.settle * Math.exp(-a / 0.12) * Math.sin(a * 22);
      }
    }
    return v;
  }

  private flipAt(t: number) {
    let f = 0, lift = 2.4, rest = false;
    for (const k of this.flips) {
      if (t < k.t0) break;
      const u = minJerk(seg(t, k.t0, k.t1));
      f = k.dir > 0 ? f + (1 - f) * u : f * (1 - u);
      lift = k.lift;
      rest = k.rest;
    }
    return { f, lift, rest };
  }

  update(t: number) {
    const v = this.reading(t);
    this.lastV = v;
    const { f, lift, rest } = this.flipAt(t);
    // lifting, a hand rights the disc (pointer back to 12 o'clock) and turns it over about the page's y axis; with
    // rest it is laid back down on the page face down, its back up, the loose thread trailing out across the page
    const up = rest ? Math.sin(Math.PI * f) : Math.sin(Math.min(1, f * 1.3) * Math.PI * 0.5);
    const down = rest && f > 0.9 ? 1 : 0;
    this.disc.rotation.z = -this.angleOf(v) * (1 - minJerk(seg(f, 0, 0.6)));
    this.flipper.position.set(0, -0.4 * up, DIAL.gap + DIAL.discThick + lift * Math.max(0, up) + (this.on.page ? 0 : 0.02));
    this.flipper.rotation.y = Math.PI * minJerk(seg(f, 0.2, rest ? 0.8 : 0.95));
    this.flipper.rotation.x = 0.12 * Math.sin(Math.PI * seg(f, 0.2, 0.95));
    this.tail.visible = f > 0.35 && down < 0.5;
    this.tailLie.visible = down >= 0.5;
    this.shadow.scale.setScalar(1 + 0.5 * up);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - 0.75 * up);
  }

  anchor(name: string) {
    const out = new THREE.Vector3();
    const th = this.angleOf(this.lastV);
    if (name === 'center' || name === 'knot') out.set(0, 0, 0.1);
    else if (name === 'pointer') out.set(Math.sin(th) * DIAL.pointer, Math.cos(th) * DIAL.pointer, 0.05);
    else if (name === 'title') out.set(0, -4.3, 0);
    else if (name === 'back') out.set(0, -0.4, 2.4);
    else if (name.startsWith('stop')) {
      const a = this.angleOf(+name.slice(4));
      const r = (DIAL.labels[0] + DIAL.labels[1]) / 2;
      out.set(Math.sin(a) * r, Math.cos(a) * r, 0);
    }
    return out;
  }
  /** page cm */
  at(name: string) {
    const a = this.anchor(name);
    return new THREE.Vector2((this.on.x ?? 0) + a.x, (this.on.y ?? 0) + a.y);
  }
}

/** the disc's outline with its pointer (cm) */
function discShape() {
  const r = DIAL.disc, rp = DIAL.pointer;
  const hw = 0.17;
  const s = new THREE.Shape();
  s.absarc(0, 0, r, Math.PI / 2 + hw, Math.PI / 2 - hw + Math.PI * 2, false);
  s.lineTo(Math.cos(Math.PI / 2 - hw) * r, Math.sin(Math.PI / 2 - hw) * r);
  s.lineTo(0.13, rp - 0.3);
  s.lineTo(0, rp);
  s.lineTo(-0.13, rp - 0.3);
  s.closePath();
  return s;
}

function splitTwo(s: string) {
  const w = s.split(' ');
  let best = 1, diff = Infinity;
  for (let i = 1; i < w.length; i++) {
    const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length);
    if (d < diff) {
      diff = d;
      best = i;
    }
  }
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
}

// ---------------------------------------------------------------- the PROTONS wheel in its window
export class GdProtons {
  readonly group: THREE.Group;
  readonly wheel = new THREE.Group();
  readonly size: number;
  private sets: { t: number; n: number }[] = [{ t: -1e9, n: SHARED.protons.lead }];
  private clicks: { t0: number; to: number; step: number }[] = [];
  private on: On;

  private nucleusOn: boolean;
  private constructor(o: On & { size?: number; nucleus?: boolean }) {
    this.on = o;
    this.nucleusOn = o.nucleus ?? true;
    this.size = o.size ?? 1.0;
    this.group = mountOn(o, 0);
  }

  static async create(o: On & { size?: number; nucleus?: boolean }) {
    await fontsReady();
    const p = new GdProtons(o);
    p.build();
    p.update(0);
    return p;
  }

  private build() {
    const C = PROTONS_CARD;
    const { book } = this.on;
    const inner = new THREE.Group();
    inner.scale.setScalar(this.size);
    this.group.add(inner);
    // ---------- the slip with its window, pasted on the page
    {
      const top = C.cy + C.h / 2, bot = C.cy - C.h / 2;
      const [ci, c] = mkCanvas(C.w * PPU, C.h * PPU);
      const [cw, w] = mkCanvas((C.w * PPU) / 2, (C.h * PPU) / 2);
      const P = (x: number, y: number): [number, number] => [(x + C.w / 2) * PPU, (top - y) * PPU];
      c.fillStyle = INK;
      c.strokeStyle = INK;
      const [bx, by] = P(-C.w / 2 + 0.12, top - 0.12);
      c.lineWidth = PPU * 0.04;
      c.strokeRect(bx, by, (C.w - 0.24) * PPU, (C.h - 0.24) * PPU);
      c.lineWidth = PPU * 0.014;
      c.strokeRect(bx + PPU * 0.1, by + PPU * 0.1, (C.w - 0.44) * PPU, (C.h - 0.44) * PPU);
      const [wx, wy] = P(-C.win.w / 2, C.win.y + C.win.h / 2);
      const fr = new Path2D();
      fr.rect(wx - PPU * 0.14, wy - PPU * 0.14, (C.win.w + 0.28) * PPU, (C.win.h + 0.28) * PPU);
      fr.rect(wx, wy, C.win.w * PPU, C.win.h * PPU);
      hatch(c, fr, { angle: 0.785, gap: PPU * 0.042, w: PPU * 0.026, tone: (x, y) => (y > wy + C.win.h * PPU || x > wx + C.win.w * PPU ? 0.75 : 0.3) });
      c.lineWidth = PPU * 0.02;
      c.strokeRect(wx - PPU * 0.14, wy - PPU * 0.14, (C.win.w + 0.28) * PPU, (C.win.h + 0.28) * PPU);
      drawFitted(c, fitText(c, SHARED.protons.label, { x: P(-C.w / 2 + 0.3, 0)[0], y: P(0, top - 0.3)[1], w: (C.w - 0.6) * PPU, h: (top - 0.3 - C.win.y - C.win.h / 2 - 0.22) * PPU }, { id: 'gold/crucible/protons-label', family: 'Fraunces', weight: 800, maxSize: PPU * 0.5, minSize: PPU * 0.1, upper: true, tracking: 0.22, align: 'center', maxLines: 1, padding: 2 }));
      drawFitted(c, fitText(c, SHARED.protons.caption, { x: P(-C.w / 2 + 0.3, 0)[0], y: P(0, C.win.y - C.win.h / 2 - 0.32)[1], w: (C.w - 0.6) * PPU, h: 0.62 * PPU }, { id: 'gold/crucible/protons-caption', family: 'Fraunces', weight: 600, italic: true, maxSize: PPU * 0.42, minSize: PPU * 0.1, align: 'center', maxLines: 1, padding: 2 }));
      // an engraved nucleus under the caption: 82 stippled protons in a clump (the thing no fire can change)
      if (this.nucleusOn) nucleus(c, P(0, bot + 1.55), 0.82 * PPU, 82);
      if (this.nucleusOn) drawFitted(c, fitText(c, GD_CRUCIBLE.nucleus, { x: P(-C.w / 2 + 0.4, 0)[0], y: P(0, bot + 0.62)[1], w: (C.w - 0.8) * PPU, h: 0.4 * PPU }, { id: 'gold/crucible/protons-nucleus', family: 'Fraunces', weight: 500, italic: true, maxSize: PPU * 0.3, minSize: PPU * 0.08, align: 'center', maxLines: 1, padding: 1 }));
      w.save();
      w.scale(0.5, 0.5);
      w.globalAlpha = 0.22;
      w.fillStyle = GD.verdigris;
      w.fillRect(PPU * 0.14, PPU * 0.14, (C.w - 0.28) * PPU, (C.h - 0.28) * PPU);
      w.restore();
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
      const card = bookPart(book, shape, { rect: [-C.w / 2, bot, C.w, C.h], front: { ink: ci, wash: cw }, thick: 0.025, seed: 61 });
      card.group.position.z = 0.055;
      inner.add(card.group);
      const csh = contactShadow(C.w - 0.05, C.h - 0.05, false, 0.3);
      csh.position.x += 0.05;
      csh.position.y += C.cy - 0.04;
      inner.add(csh);
    }
    // ---------- the wheel under the slip: numbers round its rim, upright at the top
    {
      const R = C.wheelR;
      const S = Math.round(2 * R * PPU);
      const [ci, c] = mkCanvas(S, S);
      const cx = S / 2, cy = S / 2;
      c.fillStyle = INK;
      c.strokeStyle = INK;
      c.lineWidth = PPU * 0.03;
      c.beginPath();
      c.arc(cx, cy, R * PPU - PPU * 0.06, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 120; i++) {
        const th = (i / 120) * Math.PI * 2;
        burin(c, [[cx + Math.sin(th) * (R - 0.06) * PPU, cy - Math.cos(th) * (R - 0.06) * PPU], [cx + Math.sin(th) * (R - 0.3) * PPU, cy - Math.cos(th) * (R - 0.3) * PPU]], PPU * 0.03, { taper: 0.4 });
      }
      c.lineWidth = PPU * 0.016;
      c.beginPath();
      c.arc(cx, cy, (R - 0.33) * PPU, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < C.count; i++) {
        const th = i * C.step;
        c.save();
        c.translate(cx + Math.sin(th) * C.numR * PPU, cy - Math.cos(th) * C.numR * PPU);
        c.rotate(th);
        drawFitted(c, fitText(c, String(C.first + i), { x: -0.36 * PPU, y: -0.27 * PPU, w: 0.72 * PPU, h: 0.54 * PPU }, { id: 'gold/crucible/protons-n', family: 'Fraunces', weight: 800, maxSize: PPU * 0.54, minSize: PPU * 0.2, align: 'center', maxLines: 1, padding: 1 }));
        c.restore();
        const tb = th + C.step / 2;
        burin(c, [[cx + Math.sin(tb) * (C.numR - 0.32) * PPU, cy - Math.cos(tb) * (C.numR - 0.32) * PPU], [cx + Math.sin(tb) * (C.numR + 0.3) * PPU, cy - Math.cos(tb) * (C.numR + 0.3) * PPU]], PPU * 0.014, { taper: 0.3 });
      }
      const shape = new THREE.Shape();
      shape.absarc(0, 0, R, 0, Math.PI * 2, false);
      const part = bookPart(book, shape, { rect: [-R, -R, 2 * R, 2 * R], front: { ink: ci }, thick: 0.02, seed: 63 });
      part.group.position.z = 0.025;
      this.wheel.add(part.group);
      this.wheel.position.set(0, C.win.y - C.numR, 0);
      inner.add(this.wheel);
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
      const from = Math.round(n);
      const steps = Math.abs(k.to - from);
      const dir = Math.sign(k.to - from);
      const a = (t - k.t0) / k.step;
      const done = Math.min(steps, Math.floor(a));
      let v = from + dir * done;
      const ring = (u: number) => (u > 0.28 ? Math.exp(-(u - 0.28) * 9) * Math.sin((u - 0.28) * 40) * 0.06 : 0);
      if (done < steps) {
        const u = a - Math.floor(a);
        v += dir * (minJerk(clamp01(u / 0.28)) + ring(u));
      } else {
        const u = a - steps + 1;
        if (u < 2) v += dir * ring(u);
      }
      n = v;
    }
    return n;
  }

  update(t: number) {
    this.wheel.rotation.z = (this.value(t) - PROTONS_CARD.first) * PROTONS_CARD.step;
  }

  anchor(name: string) {
    const C = PROTONS_CARD, k = this.size;
    if (name === 'label') return new THREE.Vector3(0, (C.cy + C.h / 2 - 0.55) * k, 0.08);
    if (name === 'caption') return new THREE.Vector3(0, (C.win.y - C.win.h / 2 - 0.6) * k, 0.08);
    if (name === 'rim') return new THREE.Vector3(0, (C.win.y - C.numR - C.wheelR) * k, 0.03);
    return new THREE.Vector3(0, C.win.y * k, 0.03);
  }
  at(name: string) {
    const a = this.anchor(name);
    return new THREE.Vector2((this.on.x ?? 0) + a.x, (this.on.y ?? 0) + a.y);
  }
}

/** an engraved nucleus: n stippled balls packed in a clump, shaded down-right (P = its centre in px, r its radius) */
function nucleus(c: CanvasRenderingContext2D, P: [number, number], r: number, n: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const rr = r * Math.sqrt((i + 0.5) / n);
    const a = i * 2.39996;
    pts.push([P[0] + Math.cos(a) * rr, P[1] + Math.sin(a) * rr * 0.92]);
  }
  const br = r * 0.105;
  c.save();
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
    for (let k = 0; k < 3; k++) {
      c.lineWidth = br * 0.12;
      c.beginPath();
      c.arc(x - br * 0.15 * k, y - br * 0.15 * k, br * (0.85 - k * 0.12), -0.2, 1.9);
      c.stroke();
    }
  }
  c.restore();
}

// ---------------------------------------------------------------- the furnace (athanor) and the crucible
/** engraved line density (lines per cm of the drawing) */
const LPC = 8.5;
/** the engraver's view of the furnace: a little from above, so the sand bath and the crucible's mouth read */
const FURNACE_PITCH = 0.3;
const FURNACE_YAW = -0.32;
/** the furnace print's rect (furnace-local cm, foot centre at 0, 0) and its resolution */
const F_RECT: [number, number, number, number] = [-4.2, -1.3, 8.4, 11.0];
const F_PX = 110;

/** profiles (r, y) cm */
const PLINTH: [number, number][] = [[2.85, 0], [2.88, 0.1], [2.85, 0.4], [2.62, 0.46], [2.58, 0.62], [0, 0.62]];
const TOWER: [number, number][] = [[2.5, 0.6], [2.42, 4.65]];
const BAND: [number, number][] = [[2.42, 4.62], [2.55, 4.66], [2.56, 4.98], [2.42, 5.02]];
const DOME: [number, number][] = [[2.38, 5.0], [2.3, 5.32], [2.1, 5.66], [1.8, 5.96], [1.45, 6.18]];
const COLLAR: [number, number][] = [[1.45, 6.16], [1.58, 6.2], [1.6, 6.38], [1.4, 6.42], [0, 6.42]];
const BATH: [number, number][] = [[0, 0], [1.2, 0], [1.55, 0.14], [1.74, 0.42], [1.8, 0.5], [1.68, 0.52], [1.48, 0.34], [0, 0.32]];
const CRU: [number, number][] = [[0, 0], [0.32, 0], [0.42, 0.06], [0.5, 0.4], [0.6, 0.9], [0.7, 1.4], [0.75, 1.64], [0.68, 1.68], [0.62, 1.52], [0.52, 1.0], [0.4, 0.45], [0, 0.42]];
const plen = (p: [number, number][]) => p.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

export class GdFurnace {
  /** on the page at the furnace's foot (the overlays live here) */
  readonly group: THREE.Group;
  private fires: { t0: number; level: number; dur: number }[] = [{ t0: -1e9, level: 0.75, dur: 0 }];
  private sheens: { t0: number; t1: number; from: number; to: number }[] = [];
  private fumeSpans: { t0: number; t1: number }[] = [];
  /** set by a rig to drive the melt from the dial */
  sheenOverride: ((t: number) => number) | null = null;
  private on: On;
  private flames!: Layer;
  private fumesL!: Layer;
  private melt!: THREE.Mesh;
  /** in furnace-print cm (foot = 0, 0): the fire door (centre, half-width, height), the melt (centre, rx, ry), the mouth */
  private door = { x: 0, y: 0, w: 0, h: 0 };
  private meltE = { x: 0, y: 0, rx: 0, ry: 0 };
  private mouth = new THREE.Vector2();

  private constructor(o: On) {
    this.on = o;
    this.group = mountOn(o, 0);
  }

  static async create(o: On) {
    await fontsReady();
    const f = new GdFurnace(o);
    f.build();
    f.update(0);
    return f;
  }

  private build() {
    const { book } = this.on;
    const model = new THREE.Group();
    const items: EngraveItem[] = [];
    const lathe = (prof: [number, number][], seg = 96) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    const add = (geo: THREE.BufferGeometry, o: EngraveItem['o'], parent: THREE.Object3D = model, at?: THREE.Vector3) => {
      const m = new THREE.Mesh(geo);
      if (at) m.position.copy(at);
      parent.add(m);
      items.push({ mesh: m, o });
      return m;
    };
    // the plinth (dressed stone), the brick tower and dome, the iron band, the collar
    add(lathe(PLINTH), { freq: [plen(PLINTH) * LPC * 1.2, 2 * Math.PI * 2.8 * LPC * 0.25], spec: 0.05, brick: [2, 9] });
    add(lathe(TOWER), { freq: [4.05 * LPC * 1.35, 2 * Math.PI * 2.45 * LPC * 0.55], brick: [13, 22], spec: 0.02, darken: 0.04 });
    add(lathe(BAND), { freq: [plen(BAND) * LPC * 1.5, 2 * Math.PI * 2.5 * LPC * 0.7], spec: 0.5, darken: 0.12 });
    add(lathe(DOME), { freq: [plen(DOME) * LPC * 1.3, 2 * Math.PI * 2 * LPC * 0.55], brick: [5, 18], spec: 0.02, darken: 0.04 });
    add(lathe(COLLAR), { freq: [plen(COLLAR) * LPC * 1.4, 2 * Math.PI * 1.5 * LPC * 0.6], spec: 0.3 });
    const bath = add(lathe(BATH, 72), { freq: [plen(BATH) * LPC * 1.4, 2 * Math.PI * 1.6 * LPC * 0.6], spec: 0.45, darken: 0.05 }, model, new THREE.Vector3(0, 6.42, 0));
    // the crucible: a Hessian crucible, its mouth pinched three ways, sunk in the sand
    const cg = lathe(CRU, 72);
    {
      const pos = cg.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const a = Math.atan2(z, x);
        const k = 1 + 0.11 * Math.cos(3 * a + 0.5) * clamp01((y - 0.6) / 1.0);
        pos.setXYZ(i, x * k, y, z * k);
      }
      cg.computeVertexNormals();
    }
    add(cg, { freq: [plen(CRU) * LPC * 1.6, 2 * Math.PI * 0.65 * LPC * 0.8], spec: 0.25, darken: 0.08 }, model, new THREE.Vector3(0, 6.5, 0));
    // the melt in the crucible's mouth (a disc of lead: its sheen is a wash overlay)
    const mg = new THREE.CircleGeometry(0.64, 48);
    mg.rotateX(-Math.PI / 2);
    add(mg, { freq: [10, 6], spec: 0.8, darken: 0.12, keyline: 0.02 }, model, new THREE.Vector3(0, 6.5 + 1.5, 0));
    // the flue out of the tower's shoulder, an iron pipe with its rings
    const fc = new THREE.CatmullRomCurve3([new THREE.Vector3(1.6, 5.7, -0.4), new THREE.Vector3(2.6, 6.0, -0.6), new THREE.Vector3(3.15, 6.7, -0.6), new THREE.Vector3(3.25, 9.2, -0.6)]);
    add(new THREE.TubeGeometry(fc, 48, 0.3, 24, false), { freq: [2 * Math.PI * 0.3 * LPC * 1.4, fc.getLength() * LPC * 0.8], spec: 0.5, darken: 0.1 });
    for (const u of [0.45, 0.72, 0.97]) {
      const ring = new THREE.TorusGeometry(0.33, 0.05, 8, 32);
      const m = add(ring, { freq: [12, 40], spec: 0.5, keyline: 0.02 }, model, fc.getPointAt(u));
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fc.getTangentAt(u));
    }
    void bath;
    // the engraver's three-quarter view
    model.rotation.set(FURNACE_PITCH, FURNACE_YAW, 0, 'XYZ');
    model.updateMatrixWorld(true);
    const R = book.cin.renderer;
    const eng = engraveRender(R, items, { rect: F_RECT, px: F_PX, ss: 2 });
    const toPrint = (p: THREE.Vector3) => {
      const q = p.clone().applyMatrix4(model.matrixWorld);
      return new THREE.Vector2(q.x, q.y);
    };
    // the fire door: on the tower's face toward the viewer, its centre about 1.5 cm up
    const doorC = toPrint(new THREE.Vector3(Math.sin(-FURNACE_YAW) * 2.46, 1.55, Math.cos(-FURNACE_YAW) * 2.46));
    this.door = { x: doorC.x, y: doorC.y - 0.6, w: 0.62, h: 1.25 };
    const mc = toPrint(new THREE.Vector3(0, 8.0, 0));
    const me = toPrint(new THREE.Vector3(0.64, 8.0, 0)), mf = toPrint(new THREE.Vector3(0, 8.0, 0.64));
    this.meltE = { x: mc.x, y: mc.y, rx: Math.abs(me.x - mc.x) + 0.02, ry: Math.abs(mf.y - mc.y) + 0.02 };
    this.mouth.copy(toPrint(new THREE.Vector3(0, 8.2, 0)));
    // ---------- the 2D work over the render: the fire door's arch, the ground and its cast shadow
    const c = eng.ink.getContext('2d')!;
    const m = eng.mask.getContext('2d')!;
    const [rx0, ry0, rw, rh] = F_RECT;
    const px = eng.ink.width / rw;
    const X = (x: number) => (x - rx0) * px, Y = (y: number) => (ry0 + rh - y) * px;
    c.fillStyle = INK;
    c.strokeStyle = INK;
    {
      // the arch: knock the bricks out of the opening (the flames layer draws the fire and its dark), then voussoirs
      const D = this.door;
      const arch = new Path2D();
      arch.moveTo(X(D.x - D.w), Y(D.y));
      arch.lineTo(X(D.x - D.w), Y(D.y + D.h - D.w));
      arch.arc(X(D.x), Y(D.y + D.h - D.w), D.w * px, Math.PI, 0);
      arch.lineTo(X(D.x + D.w), Y(D.y));
      arch.closePath();
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.fill(arch);
      c.restore();
      c.lineWidth = px * 0.05;
      c.stroke(arch);
      // voussoirs: wedge bricks round the arch
      for (let i = 0; i <= 9; i++) {
        const a = Math.PI + (i / 9) * Math.PI;
        const cx = X(D.x), cy = Y(D.y + D.h - D.w);
        burin(c, [[cx + Math.cos(a) * D.w * px, cy + Math.sin(a) * D.w * px], [cx + Math.cos(a) * (D.w + 0.32) * px, cy + Math.sin(a) * (D.w + 0.32) * px]], px * 0.04, { taper: 0.15 });
      }
      c.lineWidth = px * 0.035;
      c.beginPath();
      c.arc(X(D.x), Y(D.y + D.h - D.w), (D.w + 0.32) * px, Math.PI, 0);
      c.stroke();
      // the sill
      burin(c, [[X(D.x - D.w - 0.2), Y(D.y - 0.04)], [X(D.x + D.w + 0.2), Y(D.y - 0.04)]], px * 0.09, { taper: 0.1 });
    }
    {
      // the ground: a few long burin strokes, and the furnace's cast shadow hatched to the right (light from the left)
      const gy = toPrint(new THREE.Vector3(0, 0, 2.9)).y;
      for (let k = 0; k < 7; k++) {
        const y = gy - 0.12 - k * 0.11;
        const len = 3.8 - k * 0.28;
        burin(c, [[X(-len), Y(y)], [X(len + 0.4), Y(y)]], px * (0.03 - k * 0.002), { taper: 0.3 });
      }
      const shadow = new Path2D();
      shadow.ellipse(X(2.3), Y(gy - 0.25), 3.1 * px, 0.62 * px, 0, 0, Math.PI * 2);
      c.save();
      c.clip(shadow);
      c.globalCompositeOperation = 'destination-over';
      c.restore();
      const behind = new Path2D();
      behind.rect(0, 0, eng.ink.width, eng.ink.height);
      // only where the furnace isn't
      const [sc, sctx] = mkCanvas(eng.ink.width, eng.ink.height);
      sctx.fillStyle = INK;
      hatch(sctx, shadow, { angle: 0.05, gap: px * 0.1, w: px * 0.05, tone: (x, y) => clamp01(0.85 - Math.hypot((x - X(2.3)) / (3.1 * px), (y - Y(gy - 0.25)) / (0.62 * px)) * 0.8), seed: 5 });
      sctx.globalCompositeOperation = 'destination-out';
      sctx.drawImage(eng.mask, 0, 0);
      c.drawImage(sc, 0, 0);
      void behind;
    }
    void m;
    void h2;
    // print it (knocking out whatever is printed behind the furnace), or paste it as a cut-out slip
    const cxr = rx0 + rw / 2, cyr = ry0 + rh / 2;
    if (this.on.page) {
      printInto(this.on.page, (this.on.x ?? 0) + cxr, (this.on.y ?? 0) + cyr, rw, rh, eng.ink, { mask: eng.mask });
    } else {
      const poly = traceOutline(eng.mask, 3);
      const sh = new THREE.Shape();
      poly.forEach(([x, y], i) => (i === 0 ? sh.moveTo(rx0 + x / px, ry0 + rh - y / px) : sh.lineTo(rx0 + x / px, ry0 + rh - y / px)));
      sh.closePath();
      const part = bookPart(book, sh, { rect: F_RECT, front: { ink: eng.ink }, thick: 0.02, noShadow: true });
      part.group.position.z = 0.02;
      this.group.add(part.group);
    }
    // ---------- the animated layers: the fire in its door, the fumes over the mouth, the melt's sheen
    const D = this.door;
    this.flames = inkLayer(book, D.w * 2 + 0.1, D.h + 0.1, 140);
    this.flames.mesh.position.set(D.x, D.y + D.h / 2, 0.012);
    this.group.add(this.flames.mesh);
    this.fumesL = inkLayer(book, 4.2, 4.6, 70);
    this.fumesL.mesh.position.set(this.mouth.x + 0.5, this.mouth.y + 2.3, 0.014);
    this.group.add(this.fumesL.mesh);
    const E = this.meltE;
    const [mk, mkc] = mkCanvas(128, 128);
    mkc.fillStyle = '#fff';
    mkc.beginPath();
    mkc.ellipse(64, 64, 60, 60, 0, 0, Math.PI * 2);
    mkc.fill();
    this.melt = washLayer(E.rx * 2, E.ry * 2, mk, GD.ochre);
    this.melt.position.set(E.x, E.y, 0.016);
    this.group.add(this.melt);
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
  fumes(t0: number, t1 = Infinity) {
    this.fumeSpans.push({ t0, t1 });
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
  private fumeAt(t: number) {
    if (!this.fumeSpans.length) return 1;
    let k = 0;
    for (const s of this.fumeSpans) k = Math.max(k, Math.min(seg(t, s.t0, s.t0 + 0.6), 1 - seg(t, s.t1, s.t1 + 0.8)));
    return k;
  }

  /** once per frame: the flames in the door (dark hatched mouth, bright tongues outlined) and the fumes */
  prepare(t: number) {
    const L = this.flames;
    L.clear();
    const c = L.ctx;
    const D = this.door;
    const px = L.px;
    const W = (D.w * 2 + 0.1) * px, H = (D.h + 0.1) * px;
    const cx = W / 2, by = H - 0.05 * px;
    const arch = new Path2D();
    arch.moveTo(cx - D.w * px, by);
    arch.lineTo(cx - D.w * px, by - (D.h - D.w) * px);
    arch.arc(cx, by - (D.h - D.w) * px, D.w * px, Math.PI, 0);
    arch.lineTo(cx + D.w * px, by);
    arch.closePath();
    const fire = this.fireAt(t);
    // the tongues: each a flame shape whose height flickers (pure in t)
    const tongues: Path2D[] = [];
    const n = 5;
    for (let i = 0; i < n; i++) {
      const fx = cx + (i / (n - 1) - 0.5) * D.w * 1.5 * px;
      const hgt = (0.45 + 0.35 * Math.sin(t * (7 + i * 1.9) + i * 2.3) * 0.5 + 0.2 * hash(i + Math.floor(t * 12) * 0.37)) * D.h * px * fire;
      if (hgt < 2) continue;
      const wv = Math.sin(t * 11 + i * 1.7) * 0.05 * px;
      const hw = 0.13 * px * (0.8 + 0.4 * hash(i * 3.1));
      const p = new Path2D();
      p.moveTo(fx - hw, by);
      p.bezierCurveTo(fx - hw * 1.2, by - hgt * 0.45, fx - hw * 0.2 + wv, by - hgt * 0.7, fx + wv * 1.6, by - hgt);
      p.bezierCurveTo(fx + hw * 0.4 + wv, by - hgt * 0.62, fx + hw * 1.25, by - hgt * 0.4, fx + hw, by);
      p.closePath();
      tongues.push(p);
    }
    // the dark of the firebox: dense cross-hatching, cut away where the flames are
    c.save();
    c.clip(arch);
    const [hc, hx] = mkCanvas(W, H);
    hx.fillStyle = '#fff';
    hatch(hx, arch, { angle: 0.15, gap: 0.055 * px, w: 0.045 * px, tone: () => 0.95, seed: 2 });
    hatch(hx, arch, { angle: -0.9, gap: 0.07 * px, w: 0.035 * px, tone: () => 0.8, seed: 3 });
    hx.globalCompositeOperation = 'destination-out';
    for (const p of tongues) {
      hx.fill(p);
    }
    c.drawImage(hc, 0, 0);
    // the tongues' outlines and the lines inside them (the engraver's flame)
    c.lineWidth = 0.022 * px;
    for (const p of tongues) c.stroke(p);
    c.restore();
    L.commit();
    // fumes: engraved ribbons of smoke (two or three parallel burin lines) curling up out of the crucible
    const F = this.fumesL;
    F.clear();
    const k = this.fumeAt(t) * (0.45 + 0.55 * fire);
    if (k > 0.02) {
      const fc = F.ctx;
      fc.fillStyle = '#fff';
      const life = 4.2, n = 3;
      for (let j = 0; j < n; j++) {
        const ph = (t + (j * life) / n) / life;
        const age = ph - Math.floor(ph);
        const seed = Math.floor(ph) * 7 + j;
        const len = (0.6 + 2.6 * age) * F.px;
        const sway = (0.25 + 0.35 * hash(seed)) * F.px;
        const x0 = F.X(-0.5 + 0.2 * (hash(seed * 1.3) - 0.5)), y0 = F.Y(-2.2) - age * 0.9 * F.px;
        const a = Math.min(1, age * 4) * (1 - Math.pow(age, 3)) * k;
        if (a < 0.03) continue;
        fc.globalAlpha = a;
        for (let q = 0; q < 3; q++) {
          const off = (q - 1) * 0.07 * F.px * (1 + age);
          const pts = curvePts((u) => {
            const yy = y0 - u * len;
            const xx = x0 + off + Math.sin(u * 4.2 + seed + t * 0.6) * sway * u + u * u * 0.5 * F.px;
            return [xx, yy];
          }, 40);
          burin(fc, pts, Math.max(1, (0.024 - q * 0.004) * F.px), { taper: 0.45, min: 0.05 });
        }
      }
      fc.globalAlpha = 1;
    }
    F.commit();
  }

  update(t: number) {
    const s = clamp01(this.sheenAt(t));
    ((this.melt.material as THREE.ShaderMaterial).uniforms.uK as { value: number }).value = 0.15 + 0.75 * s;
    ((this.melt.material as THREE.ShaderMaterial).uniforms.uCol.value as THREE.Color).set(s < 0.3 ? '#9c9a90' : s < 0.6 ? '#c2a85a' : GD.ochre);
  }

  /** furnace-print cm (foot = 0, 0) */
  local(name: string) {
    if (name === 'mouth') return this.mouth.clone();
    if (name === 'crucible') return new THREE.Vector2(this.meltE.x, this.meltE.y - 0.7);
    if (name === 'fire') return new THREE.Vector2(this.door.x, this.door.y + this.door.h * 0.4);
    return new THREE.Vector2(0, 9.2);
  }
  /** page cm */
  at(name: string) {
    return this.local(name).add(new THREE.Vector2(this.on.x ?? 0, this.on.y ?? 0));
  }
}

// ---------------------------------------------------------------- the rig: all three on one page
export class GdCrucible {
  dial!: GdDial;
  protons!: GdProtons;
  furnace!: GdFurnace;
  box = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private on!: On;

  static async create(o: On & { kind?: 'gold' | 'safe'; link?: boolean; layout?: 'plate' | 'tall' }) {
    const r = new GdCrucible();
    r.on = o;
    const x = o.x ?? 0, y = o.y ?? 0;
    const L = (o.layout ?? 'plate') === 'plate' ? { f: [-2.8, -9.8], d: [0.2, 5.4], p: [5.3, -2.6] } : { f: [-2.4, -10.6], d: [0, 5.6], p: [4.2, -2.4] };
    // the furnace first (it knocks out what's behind it), then the dial's scale, then the slip
    r.furnace = await GdFurnace.create({ book: o.book, page: o.page, x: x + L.f[0], y: y + L.f[1] });
    r.dial = await GdDial.create({ book: o.book, page: o.page, x: x + L.d[0], y: y + L.d[1], kind: o.kind ?? 'gold' });
    r.protons = await GdProtons.create({ book: o.book, page: o.page, x: x + L.p[0], y: y + L.p[1] });
    if (o.link ?? true) r.furnace.sheenOverride = (t) => clamp01(r.dial.reading(t) / 2.4);
    r.box = { x0: x - 7.4, y0: y + L.f[1] - 1.3, x1: x + 7.6, y1: y + L.d[1] + DIAL.R + 0.2 };
    return r;
  }

  prepare(t: number) {
    this.furnace.prepare(t);
  }
  update(t: number) {
    this.dial.update(t);
    this.protons.update(t);
    this.furnace.update(t);
  }

  /** page cm */
  at(name: string) {
    if (name === 'dial' || name === 'center') return name === 'dial' ? this.dial.at('center') : new THREE.Vector2(this.on.x ?? 0, this.on.y ?? 0);
    if (name === 'pointer') return this.dial.at('pointer');
    if (name === 'protons' || name === 'window') return this.protons.at('window');
    return this.furnace.at(name);
  }
  /** world (for look-at targets) */
  point(name: string, z = 0) {
    const a = this.at(name);
    return this.on.page ? this.on.page.point(a.x, a.y, z) : new THREE.Vector3(a.x, a.y, z);
  }
}
