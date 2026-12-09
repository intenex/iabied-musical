import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../cinema.ts';
import type { SectionCtx } from '../song.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { clamp01, seg, smooth, hash, lerp, hit } from '../kit/anim.ts';
import { FT } from '../songs/try/palette.ts';
import { SHARED, CHORUS_KIT } from '../songs/try/copy.ts';

/**
 * THE CHORUS KIT (No. 13 "First Try", builder B; ch1 + ch2 by B, the final
 * chorus by E). Every chorus photocopies the engineer's notebook page into a
 * punk zine: a desktop copier's light bar sweeps the page under the glass and
 * the page comes out as toner (crushed blacks, speckle, skew, the black
 * surround of an open lid, the blue grid dropping out as copiers drop
 * non-repro blue), ransom-note letters cut from different faces slam down on
 * the beat, a cassette deck has its rewind key gaffer-taped over, a
 * `SECOND-CHANCE PLAN` sticker carries its own `TRY 1 OF 1`, copies pile up on
 * the left of the red line, and a rubber stamp slams `NOBODY`. The joke the kit
 * carries: a photocopier is a machine for second tries, and it only works on
 * the left of the line. Every call takes the CALLER's times, so each chorus
 * lands on its own singing. Units: metres, y up; every update is a pure
 * function of what you pass (frames render out of order).
 *
 * Words: copy.ts CHORUS_KIT (and SHARED.copier, SHARED.tries). Colours: palette.ts FT.
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { chorusTimes, chorusState, Copier, ZineSheet, RansomWord, Stamper, StampMark, CassetteDeck,
 *            CopyPile, notebookArt, xerox, zineArt, drawZineCaption, contactShadow, beatTicks } from '../../../heroes/ft-chorus.ts';
 *
 *   await chorusReady()                     fonts loaded (every create() awaits it too)
 *
 *   ---- times and choreography
 *   const T = chorusTimes(ctx, 'ch1')       every hook word, found by LINE text in that section (nth for the
 *                                           repeats), ch1's aligned seconds as shifted fallbacks:
 *     T.l1 / work / first1 / try1 / l1End   "It's gotta work on the first try!"
 *     T.echo1 / echo1End                    "(First try!)"
 *     T.l2 / second / shot / doovers / rewind / l2End   "No second shot, no do-overs, no rewind!"
 *     T.l3 / test / want / counts / other / side / l3End "You can test it all you want, it only counts on the other side"
 *     T.ft / ftFirst / ftTry / ftEnd        "First try!"
 *     T.echo2 / echo2End                    the second "(First try!)"
 *     T.tags[] { t0, nobody, second, try, t1 }   every "Nobody gets a second try!" (ch1: 3, ch2: 1, final: 2)
 *     T.start / T.end                       the section's range (clock.range)
 *     T.beat(t)                             the song's beat count at t (the aligned beat grid)
 *   const c = chorusState(T, t, { leftBase?, copiesPerBeat?, pileBase? })   the choreography at t:
 *     c.scan        0..1  the light bar's pass under the glass (l1 → first1)
 *     c.zine        0..1  the copy has come out (first1 − 0.1 → first1)
 *     c.hook        number[]  slam time per hook character (CHORUS_KIT.hook): FIRST on "first", TRY! on "try!"
 *     c.hookFt      number[]  the same on the later "First try!" line
 *     c.echoCopy    0..1  the echo: a copy of the copy slides in on "(First try!)"
 *     c.sticker     number  the sticker's slap time ("second")
 *     c.rewind      0..1  the taped REW key strains on "rewind!"
 *     c.copies      number  sheets out of the copier so far (float: the fraction is the sheet in flight)
 *     c.cross       0..1  the move across the red line ("counts" → "other")
 *     c.stamps      number[]  NOBODY slam times (one per tag)
 *     c.left        number  the left TRIES counter (ticks every beat from leftBase)
 *     c.cue         { scan, first, try, echo, second, rewind, other, nobody, beat }  impulses 0..1 for kicks
 *
 *   ---- the copier
 *   const cop = await Copier.create(cin, { env? })
 *     cop.group                             origin = floor centre of the body, front = +z, the output slot on −x.
 *                                           Body ≈ 0.64 × 0.30 × 0.50 m; Copier.GX/GZ/GW/GD = the platen glass; the glass is on top (y = Copier.H)
 *     cop.update({ t, scan?: 0..1 the bar's pass, lid?: 0..1 open, glass?: opacity (0.82; ~0.1 for the under-glass view), lcd?: string (SHARED.copier.left), lcdOn?: 0..1,
 *                  start?: 0..1 the START key's glow, out?: 0..1 a sheet sliding out of the slot (its texture = sheetTex) })
 *     cop.glassWorld(u, v) → Vector3        a point on the glass (u, v in 0..1 across x, z)
 *     cop.slotWorld() / cop.lcdWorld()      world points (after update)
 *     cop.setSheet(tex)                     the texture of the sheet sliding out of the slot
 *
 *   ---- paper
 *   notebookArt({ w?, h?, seed?, cards? }) → canvas   a STAND-IN for A's page art (the grid, THE GAP, BEFORE |
 *                                           AFTER, the header, sketches; cards = v2's failure cards pinned left)
 *   xerox(src, { skew?, gen?, surround?, seed?, streaks? }) → canvas   the photocopy of any canvas: non-repro blue
 *                                           drops out, crushed blacks, toner speckle, pinholes, a drum streak, skew,
 *                                           the black surround of the open lid (gen 1 = a copy; 2+ = a copy of a copy)
 *   zineArt(src, { seed?, marker?, marks?, tape?, colophon? }) → canvas   xerox + the zine's red marker, gaffer tape and colophon;
 *                                           marks = where the marker goes (fractions of the sheet): ring [cx, cy, rx, ry]
 *                                           (round the right counter), under [x0, x1, y] (under AFTER), scrawl [x, y] (its centre)
 *   const sheet = await ZineSheet.create(cin, { w?, h?, art: canvas, curl?, staple?, back?, flat?: [sx, sz] })
 *     sheet.group                           origin = sheet centre, lying in the xz plane, face up (+y), top edge −z
 *     sheet.update({ t, scan?: 0..1 a band of copier light across the face (for the under-glass view), scanGlow?,
 *                    lift?: m, tilt?: rad, show?: 0..1 })
 *     sheet.setArt(canvas)
 *
 *   ---- the hook
 *   const word = await RansomWord.create(cin, CHORUS_KIT.hook, { height?, seed? })
 *     word.group                            origin = the word's centre on the surface it lands on; letters lie in xz
 *                                           (face +y), reading along +x, top toward −z. word.width / word.height (m)
 *     word.update({ t, at: number[] (slam time per character), drop?: m (default 0.18), lift?: 0..1 (all peel away) })
 *     word.impact(t) → 0..1                 the latest letter's impact pulse (camera kick)
 *
 *   ---- stamps
 *   const mark = await StampMark.create(cin, CHORUS_KIT.stamp, { width?, color?, seed?, rot? })
 *     mark.mesh                             a decal (xz plane, face +y); place it 0.0006 above the paper
 *     mark.update({ t, at })                the impression appears at contact and dries
 *   const st = await Stamper.create(cin, CHORUS_KIT.stamp, { width?, seed? })   a wooden rubber stamp (die below)
 *     st.group                              origin = the die's face centre; it slams along −y onto y = 0
 *     st.update({ t, at, hold?: s, rise?: m })   hidden before at − 0.35 and after it leaves
 *
 *   ---- the cassette deck
 *   const deck = await CassetteDeck.create(cin, { env? })
 *     deck.group                            origin = floor centre, front = +z (cassette window, sticker), keys on top
 *                                           front edge. ≈ 0.34 × 0.11 × 0.20 m
 *     deck.update({ t, play?: 0..1 the reels turn, rewind?: 0..1 the REW key strains under its tape,
 *                   sticker?: number (slap time), tape?: 0..1 the gaffer tape's visibility })
 *     deck.anchor('rew' | 'sticker' | 'stickerRest' | 'window' | 'keys') → Vector3   world points (after update);
 *                   'sticker' rides the sticker as it slaps on, 'stickerRest' is where it lands (aim cameras there)
 *
 *   ---- the pile
 *   const pile = await CopyPile.create(cin, { max?, w?, h?, art?: canvas, seed? })
 *     pile.group                            origin = the pile's floor centre (xz)
 *     pile.update({ count, from?: Vector3 (world point the flying sheet leaves from, e.g. cop.slotWorld()) })
 *
 *   ---- hud and helpers
 *   drawZineCaption(cin, text, { id, x?, y?, w?, a?, size?, rot? })   a typed strip of paper taped on (HUD; design px)
 *   contactShadow(w, h, soft?) → Mesh       a soft dark rectangle for under objects (no shadow maps in the Cinema)
 *   beatTicks(T, t, from, every?) → integer the number of beats since `from` (counter choreography)
 */

// ================================================================ basics
let ready: Promise<void> | null = null;
export function chorusReady() {
  if (!ready) ready = loadFonts();
  return ready;
}

const mkCanvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
function tex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}
/** a seeded random stream (pure) */
function rng(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}
function stdMat(cin: Cinema, o: THREE.MeshStandardMaterialParameters & { env?: number } = {}) {
  const { env, ...rest } = o;
  const m = new THREE.MeshStandardMaterial(rest);
  m.envMap = cin.envMap;
  m.envMapIntensity = env ?? 0.05;
  return m;
}
const col = (hex: string) => new THREE.Color(hex);

/** a soft dark rectangle for contact shadows (no shadow maps in the Cinema) */
let shadowTex: THREE.Texture | null = null;
export function contactShadow(w: number, h: number, soft = 1): THREE.Mesh {
  if (!shadowTex) {
    const c = mkCanvas(128, 128);
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    grd.addColorStop(0, 'rgba(0,0,0,0.9)');
    grd.addColorStop(0.55, 'rgba(0,0,0,0.5)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    shadowTex = tex(c, false);
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w * (1 + 0.6 * soft), h * (1 + 0.6 * soft)),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55, color: 0x000000 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  return m;
}

// ================================================================ times and choreography
export interface ChorusTag {
  t0: number;
  nobody: number;
  second: number;
  try: number;
  t1: number;
}
export interface ChorusTimes {
  start: number;
  end: number;
  l1: number;
  work: number;
  first1: number;
  try1: number;
  l1End: number;
  echo1: number;
  echo1End: number;
  l2: number;
  second: number;
  shot: number;
  doovers: number;
  rewind: number;
  l2End: number;
  l3: number;
  test: number;
  want: number;
  counts: number;
  other: number;
  side: number;
  l3End: number;
  ft: number;
  ftFirst: number;
  ftTry: number;
  ftEnd: number;
  echo2: number;
  echo2End: number;
  tags: ChorusTag[];
  /** the song's beat count at t (aligned grid) */
  beat: (t: number) => number;
}

/** ch1's aligned times (public/timing/first-try.json): fallbacks only (shifted to the section's first line) */
export const CHORUS_FB = {
  l1: 35.76, work: 36.34, first1: 36.96, try1: 37.36, l1End: 37.9,
  echo1: 38.42, echo1End: 39.25,
  l2: 39.1, second: 39.26, shot: 39.66, doovers: 40.1, rewind: 41.8, l2End: 42.61,
  l3: 42.64, test: 43.02, want: 43.82, counts: 44.66, other: 45.62, side: 46.14, l3End: 46.44,
  ft: 46.76, ftFirst: 46.76, ftTry: 47.16, ftEnd: 47.7,
  echo2: 47.6, echo2End: 48.41,
  tags: [
    { t0: 48.46, nobody: 48.46, second: 49.68, try: 50.26, t1: 50.67 },
    { t0: 52.08, nobody: 52.08, second: 53.02, try: 53.6, t1: 54.01 },
    { t0: 55.3, nobody: 55.3, second: 56.32, try: 56.48, t1: 56.57 },
  ],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
interface Line {
  text: string;
  t0: number;
  t1: number;
  words: { text: string; t0: number; t1: number }[];
}

export function chorusTimes(ctx: SectionCtx, id: string): ChorusTimes {
  const lines = ctx.clock.linesIn(id) as unknown as Line[];
  const all = (text: string) => lines.filter((l) => norm(l.text) === norm(text));
  const L1 = all("It's gotta work on the first try!")[0];
  const isEcho = (l: Line) => l.text.trim().startsWith('(');
  const echoes = all('(First try!)').filter(isEcho);
  const L2 = all('No second shot, no do-overs, no rewind!')[0];
  const L3 = all('You can test it all you want, it only counts on the other side')[0];
  const LF = all('First try!').filter((l) => !isEcho(l))[0];
  const tags = all('Nobody gets a second try!');
  const shift = L1 ? L1.words[0].t0 - CHORUS_FB.l1 : 0;
  type K = Exclude<keyof typeof CHORUS_FB, 'tags'>;
  const F = (k: K) => CHORUS_FB[k] + shift;
  const w = (l: Line | undefined, word: string, k: K, nth = 0) => l?.words.filter((x) => norm(x.text) === norm(word))[nth]?.t0 ?? F(k);
  const s = (l: Line | undefined, k: K) => l?.t0 ?? F(k);
  const e = (l: Line | undefined, k: K) => l?.t1 ?? F(k);
  const [start, end] = ctx.clock.range(id);
  const map = ctx.clock.map;
  return {
    start,
    end,
    l1: s(L1, 'l1'),
    work: w(L1, 'work', 'work'),
    first1: w(L1, 'first', 'first1'),
    try1: w(L1, 'try', 'try1'),
    l1End: e(L1, 'l1End'),
    echo1: s(echoes[0], 'echo1'),
    echo1End: e(echoes[0], 'echo1End'),
    l2: s(L2, 'l2'),
    second: w(L2, 'second', 'second'),
    shot: w(L2, 'shot', 'shot'),
    doovers: w(L2, 'do-overs', 'doovers'),
    rewind: w(L2, 'rewind', 'rewind'),
    l2End: e(L2, 'l2End'),
    l3: s(L3, 'l3'),
    test: w(L3, 'test', 'test'),
    want: w(L3, 'want', 'want'),
    counts: w(L3, 'counts', 'counts'),
    other: w(L3, 'other', 'other'),
    side: w(L3, 'side', 'side'),
    l3End: e(L3, 'l3End'),
    ft: s(LF, 'ft'),
    ftFirst: w(LF, 'first', 'ftFirst'),
    ftTry: w(LF, 'try', 'ftTry'),
    ftEnd: e(LF, 'ftEnd'),
    echo2: s(echoes[1], 'echo2'),
    echo2End: e(echoes[1], 'echo2End'),
    tags: tags.length
      ? tags.map((l) => ({
          t0: l.t0,
          nobody: l.words[0].t0,
          second: l.words.find((x) => norm(x.text) === 'second')?.t0 ?? l.t0 + 1.2,
          try: l.words.find((x) => norm(x.text) === 'try')?.t0 ?? l.t0 + 1.8,
          t1: l.t1,
        }))
      : CHORUS_FB.tags.map((g) => ({ t0: g.t0 + shift, nobody: g.nobody + shift, second: g.second + shift, try: g.try + shift, t1: g.t1 + shift })),
    beat: (t: number) => map.timeToBeat(t),
  };
}

/** beats since `from` (integer), counting every `every` beats */
export function beatTicks(T: ChorusTimes, t: number, from: number, every = 1) {
  if (t < from) return 0;
  return Math.floor((T.beat(t) - T.beat(from)) / every + 1e-6);
}

export interface ChorusStateOpts {
  /** the left TRIES counter's value at the section start */
  leftBase?: number;
  /** sheets the copier spits per beat while "You can test it all you want" is sung (4 = sixteenth notes) */
  copiesPerBeat?: number;
}

/** the chorus's choreography at time t (pure) */
export function chorusState(T: ChorusTimes, t: number, o: ChorusStateOpts = {}) {
  const hookChars = [...CHORUS_KIT.hook];
  const firstLen = CHORUS_KIT.hook.indexOf(' ');
  const slamTimes = (a: number, b: number) =>
    hookChars.map((ch, i) => (i < firstLen ? a + i * 0.035 : b + (i - firstLen - 1) * 0.045)).map((x, i) => (hookChars[i] === ' ' ? Infinity : x));
  const hook = slamTimes(T.first1, T.try1);
  const hookFt = slamTimes(T.ftFirst, T.ftTry);
  const per = o.copiesPerBeat ?? 4;
  const copyBeats = T.beat(Math.min(t, T.l3End + 0.2)) - T.beat(T.l3 - 0.05);
  const copies = t < T.l3 - 0.05 ? 0 : Math.max(0, copyBeats * per);
  const nobodies = T.tags.map((g) => g.nobody);
  const lastNobody = nobodies.filter((x) => x <= t).pop();
  const beatNow = T.beat(t);
  return {
    scan: smooth(seg(t, T.l1 - 0.05, T.first1 - 0.08)),
    zine: smooth(seg(t, T.first1 - 0.12, T.first1)),
    hook,
    hookFt,
    echoCopy: smooth(seg(t, T.echo1 - 0.08, T.echo1 + 0.22)),
    sticker: T.second,
    rewind: Math.max(hit(t, T.rewind, 0.35), 0.6 * hit(t, T.doovers + 0.05, 0.3)) * (t >= T.doovers ? 1 : 0),
    copies,
    cross: smooth(seg(t, T.counts - 0.1, T.other + 0.15)),
    stamps: nobodies,
    left: (o.leftBase ?? 0) + Math.max(0, Math.floor(beatNow - T.beat(T.start))),
    cue: {
      scan: hit(t, T.l1, 0.25),
      first: hit(t, T.first1, 0.18) + hit(t, T.ftFirst, 0.18),
      try: hit(t, T.try1, 0.2) + hit(t, T.ftTry, 0.2),
      echo: hit(t, T.echo1, 0.2) + hit(t, T.echo2, 0.2),
      second: hit(t, T.second, 0.2),
      rewind: hit(t, T.rewind, 0.25),
      other: hit(t, T.other, 0.3),
      nobody: lastNobody === undefined ? 0 : hit(t, lastNobody, 0.22),
      beat: Math.exp(-((beatNow % 1) * 0.363) / 0.08),
    },
  };
}
export type ChorusState = ReturnType<typeof chorusState>;

// ================================================================ paper art
/**
 * A STAND-IN for A's page art (heroes/ft-page.ts): the squared page, THE GAP,
 * BEFORE | AFTER, the printed header filled in, technical-pen sketches on the
 * left, the counters drawn on both sides. When A's page exposes its canvas,
 * pass that to xerox() instead.
 */
export function notebookArt(o: { w?: number; h?: number; seed?: number; cards?: boolean } = {}) {
  const W = o.w ?? 1240;
  const H = o.h ?? 1754;
  const c = mkCanvas(W, H);
  const g = c.getContext('2d')!;
  const R = rng(o.seed ?? 7);
  g.fillStyle = FT.paper;
  g.fillRect(0, 0, W, H);
  // the 5 mm grid (pale blue; heavier every cm)
  const step = W / 42;
  for (let i = 0; i * step < W; i++) {
    g.strokeStyle = i % 2 === 0 ? FT.gridHeavy : FT.grid;
    g.globalAlpha = i % 2 === 0 ? 0.55 : 0.35;
    g.lineWidth = i % 2 === 0 ? 1.6 : 1;
    g.beginPath();
    g.moveTo(i * step, 140);
    g.lineTo(i * step, H - 40);
    g.stroke();
  }
  for (let j = 0; 140 + j * step < H - 40; j++) {
    g.strokeStyle = j % 2 === 0 ? FT.gridHeavy : FT.grid;
    g.globalAlpha = j % 2 === 0 ? 0.55 : 0.35;
    g.lineWidth = j % 2 === 0 ? 1.6 : 1;
    g.beginPath();
    g.moveTo(0, 140 + j * step);
    g.lineTo(W, 140 + j * step);
    g.stroke();
  }
  g.globalAlpha = 1;
  // the header (printed rule + filled in by hand)
  g.fillStyle = FT.ink;
  g.font = `600 30px "Martian Mono"`;
  g.fillText(SHARED.header.project, 60, 70);
  g.font = `400 24px "Martian Mono"`;
  g.fillText(SHARED.header.witnessed, 60, 112);
  g.strokeStyle = FT.ink;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(40, 128);
  g.lineTo(W - 40, 128);
  g.stroke();
  // THE GAP: the red line down the middle
  const gx = W / 2;
  g.strokeStyle = FT.gap;
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(gx, 135);
  g.lineTo(gx, H - 30);
  g.stroke();
  g.fillStyle = FT.gap;
  g.font = `900 64px "Big Shoulders Display"`;
  g.textAlign = 'right';
  g.fillText(SHARED.gap.before, gx - 24, 220);
  g.textAlign = 'left';
  g.fillText(SHARED.gap.after, gx + 24, 220);
  g.textAlign = 'left';
  // technical-pen sketches on the left: a bridge deck (stiffened), a glider, the loop (ch2's page has the cards there)
  if (!o.cards) {
  g.strokeStyle = FT.ink;
  g.lineWidth = 3;
  const bx = 70, by = 420;
  g.beginPath();
  g.moveTo(bx, by);
  g.quadraticCurveTo(bx + 230, by + 90, bx + 460, by);
  g.stroke();
  for (let i = 0; i <= 10; i++) {
    const x = bx + i * 46;
    const y = by + 90 * (1 - Math.pow((i - 5) / 5, 2)) * 0.5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, by + 110);
    g.stroke();
  }
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(bx - 10, by + 110);
  g.lineTo(bx + 470, by + 110);
  g.stroke();
  // the glider
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(100, 720);
  g.quadraticCurveTo(300, 600, 520, 700);
  g.quadraticCurveTo(310, 660, 100, 720);
  g.stroke();
  g.beginPath();
  g.moveTo(310, 665);
  g.lineTo(300, 790);
  g.stroke();
  // the loop BREAK → FIX → TRY
  g.lineWidth = 4;
  g.beginPath();
  g.arc(300, 1050, 150, 0.3, Math.PI * 2 - 0.2);
  g.stroke();
  g.beginPath();
  g.moveTo(450, 1080);
  g.lineTo(440, 1040);
  g.lineTo(480, 1050);
  g.stroke();
  g.font = `800 34px "Inter Tight"`;
  g.fillStyle = FT.ink;
  g.fillText('BREAK', 240, 900 + 0);
  g.fillText('FIX', 470, 1140);
  g.fillText('TRY', 90, 1140);
  }
  // the counters, drawn as boxes with digits
  const counter = (x: number, y: number, label: string, digits: string) => {
    g.lineWidth = 4;
    g.strokeStyle = FT.ink;
    g.strokeRect(x, y, 420, 130);
    g.font = `700 28px "Martian Mono"`;
    g.fillStyle = FT.ink;
    g.fillText(label, x, y - 16);
    for (let i = 0; i < digits.length; i++) {
      g.fillStyle = FT.ink;
      g.fillRect(x + 14 + i * 66, y + 14, 58, 102);
      g.fillStyle = '#FFFFFF';
      g.font = `700 76px "Martian Mono"`;
      g.fillText(digits[i], x + 22 + i * 66, y + 94);
    }
  };
  counter(70, 1340, SHARED.tries.left, '004000');
  counter(gx + 90, 1340, SHARED.tries.right, '000001');
  // the right side's emptiness: one sentence in pencil
  g.fillStyle = FT.pencil;
  g.font = `italic 300 34px "Fraunces"`;
  g.fillText('( nothing to write here yet )', gx + 70, 1000);
  if (o.cards) {
    // v2's failure cards pinned on the left (typed), for ch2's zine
    const P = SHARED.probes;
    const list = [P.observer, P.climate, P.polar, P.viking];
    list.forEach((p, i) => {
      const cx = 60 + (i % 2) * 280, cy = 250 + Math.floor(i / 2) * 330;
      g.save();
      g.translate(cx + 130, cy + 140);
      g.rotate((R() - 0.5) * 0.12);
      g.fillStyle = '#FBF8EF';
      g.fillRect(-130, -140, 260, 290);
      g.strokeStyle = FT.ink;
      g.lineWidth = 2;
      g.strokeRect(-130, -140, 260, 290);
      g.fillStyle = FT.ink;
      const r1 = fitText(g, `${p.name} · ${p.year}`, { x: -120, y: -130, w: 240, h: 64 }, { id: `try/chorus/card-name-${i}`, family: 'Martian Mono', weight: 700, maxSize: 26, minSize: 12, upper: true });
      drawFitted(g, r1);
      const r2 = fitText(g, p.cause, { x: -120, y: -60, w: 240, h: 130 }, { id: `try/chorus/card-cause-${i}`, family: 'Martian Mono', weight: 400, maxSize: 20, minSize: 10, upper: true });
      drawFitted(g, r2);
      g.fillStyle = FT.gap;
      const r3 = fitText(g, p.cost, { x: -120, y: 80, w: 240, h: 60 }, { id: `try/chorus/card-cost-${i}`, family: 'Big Shoulders Display', weight: 900, maxSize: 52, minSize: 18 });
      drawFitted(g, r3);
      g.restore();
    });
  }
  return c;
}

/**
 * The photocopy of a canvas. What a copier really does to a lab notebook page:
 * light blue (non-repro blue) mostly drops out, the red line goes near-black,
 * ink goes crushed black, mid-tones posterise, toner speckles the whites and
 * pinholes the blacks, a dirty drum leaves a streak, the page sits skewed, and
 * with the lid open everything outside the page copies as solid black.
 */
export function xerox(src: HTMLCanvasElement, o: { skew?: number; gen?: number; surround?: number; seed?: number; streaks?: number; blur?: number } = {}) {
  const gen = o.gen ?? 1;
  const sur = o.surround ?? 0.09;
  const W = src.width;
  const H = src.height;
  const c = mkCanvas(W, H);
  const g = c.getContext('2d')!;
  const R = rng((o.seed ?? 3) + gen * 17);
  // the platen: black around the page (lid open), the page skewed and a touch reduced
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.save();
  g.translate(W / 2 + (R() - 0.5) * W * 0.03, H / 2 + (R() - 0.5) * H * 0.015);
  g.rotate(o.skew ?? (R() < 0.5 ? -1 : 1) * (0.012 + R() * 0.02));
  const k = 1 - sur;
  // toner spreads: a soft blur, thresholded low below, fattens every line
  g.filter = `blur(${o.blur ?? 1.1 + gen * 0.5}px)`;
  g.drawImage(src, (-W / 2) * k, (-H / 2) * k, W * k, H * k);
  g.restore();
  g.filter = 'none';
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  const lo = 0.5 - 0.03 * gen;
  const hi = 0.62 - 0.03 * gen;
  const paper = [246, 244, 238];
  const toner = [12, 12, 14];
  const streakX = Math.floor(W * (0.15 + R() * 0.7));
  const nStreak = o.streaks ?? 1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255;
      // the sensor barely sees light blue
      let lum = 0.16 * r + 0.26 * gg + 0.58 * b;
      const h1 = hash(x * 0.731 + y * 1.913 + gen * 7.1);
      const h2 = hash(x * 3.17 + y * 0.317 + 11.3);
      // mottled toner (low-frequency density) + fine grain; the edges of the glass copy darker
      const mott = hash(Math.floor(x / 5) * 1.3 + Math.floor(y / 5) * 7.7) - 0.5;
      const ex = Math.min(x, W - x) / W, ey = Math.min(y, H - y) / H;
      lum += mott * 0.07 + (h1 - 0.5) * 0.06 - 0.05 * (1 - smooth(clamp01(Math.min(ex, ey) * 9)));
      let v = clamp01((lum - lo) / (hi - lo));
      v = v * v * (3 - 2 * v);
      // speckle on white, pinholes in black
      if (v > 0.6 && h2 < 0.006 * gen) v = 0.04;
      if (v < 0.4 && h2 > 1 - 0.02 * gen) v = 0.75;
      // a drum streak
      if (nStreak > 0 && Math.abs(x - streakX) < 2 && hash(y * 0.05) > 0.25) v *= 0.4;
      d[i] = toner[0] + (paper[0] - toner[0]) * v;
      d[i + 1] = toner[1] + (paper[1] - toner[1]) * v;
      d[i + 2] = toner[2] + (paper[2] - toner[2]) * v;
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** a marker stroke with a felt tip's wet edge and overlap */
function marker(g: CanvasRenderingContext2D, pts: [number, number][], w: number, color = FT.gap) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = color;
  for (let pass = 0; pass < 3; pass++) {
    g.globalAlpha = pass === 0 ? 0.85 : 0.25;
    g.lineWidth = w * (pass === 0 ? 1 : 0.6 + pass * 0.25);
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x + pass * 1.2, y - pass) : g.moveTo(x + pass * 1.2, y - pass)));
    g.stroke();
  }
  g.restore();
}
/** a strip of gaffer tape (cloth weave, torn ends, a sheen) drawn on a canvas */
function gafferStrip(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rot: number, seed: number) {
  const R = rng(seed);
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  const n = 9;
  g.moveTo(-w / 2, -h / 2);
  for (let i = 0; i <= n; i++) g.lineTo(-w / 2 + (w * i) / n, -h / 2 + (R() - 0.5) * 2);
  for (let i = 0; i <= n; i++) g.lineTo(w / 2 + (R() - 0.5) * h * 0.25, -h / 2 + (h * i) / n);
  for (let i = n; i >= 0; i--) g.lineTo(-w / 2 + (w * i) / n, h / 2 + (R() - 0.5) * 2);
  for (let i = n; i >= 0; i--) g.lineTo(-w / 2 + (R() - 0.5) * h * 0.25, -h / 2 + (h * i) / n);
  g.closePath();
  const grd = g.createLinearGradient(0, -h / 2, 0, h / 2);
  grd.addColorStop(0, '#6F7275');
  grd.addColorStop(0.45, '#8E9194');
  grd.addColorStop(1, '#646769');
  g.fillStyle = grd;
  g.fill();
  g.clip();
  g.globalAlpha = 0.18;
  g.strokeStyle = '#4A4C4E';
  g.lineWidth = 1;
  for (let i = -w; i < w; i += 4) {
    g.beginPath();
    g.moveTo(i, -h / 2);
    g.lineTo(i + h * 0.2, h / 2);
    g.stroke();
  }
  for (let j = -h / 2; j < h / 2; j += 3) {
    g.beginPath();
    g.moveTo(-w / 2, j);
    g.lineTo(w / 2, j);
    g.stroke();
  }
  g.restore();
}

/** xerox + the zine's red marker (an arrow at AFTER, a ring round TRY 1 OF 1), gaffer tape at the corners and a colophon */
export interface ZineMarks {
  ring?: [number, number, number, number];
  under?: [number, number, number];
  scrawl?: [number, number];
  /** the arrow across the line (default on); off where AFTER is full of words */
  arrow?: boolean;
}
/** the copier's reduction round the page (xerox's default surround) */
const ZINE_SURROUND = 0.09;
/**
 * THE PASTE-UP (sweep 8, the user: "a lot of the wording overlaps itself with later stamps"): the page, reduced and
 * pasted on a blank sheet between a clear band at the top (the ransom hook's) and a clear band at the foot (the NOBODY
 * stamps'), so nothing printed later lands on its words. `top` / `bottom`: where the page's slot runs on the copy
 * (fractions of the sheet's height, as printed); `crop`: how much of the page it shows, from its top (its blank foot
 * goes). Before, the page filled the sheet: the hook sat on its counters and the stamps on its marker notes and on each other.
 */
export interface ZineLayout {
  top: number;
  bottom: number;
  crop?: number;
}
/** how far off register the paste-up's extra ink passes sit (px) */
const PASTE_INK = 1.1;
function pasteUp(src: HTMLCanvasElement, L: ZineLayout) {
  const W = src.width, H = src.height;
  const c = mkCanvas(W, H);
  const g = c.getContext('2d')!;
  g.fillStyle = '#F7F5EE';
  g.fillRect(0, 0, W, H);
  const k = 1 - ZINE_SURROUND;
  const y0 = (0.5 + (L.top - 0.5) / k) * H, y1 = (0.5 + (L.bottom - 0.5) / k) * H;
  const crop = L.crop ?? 1;
  const s = (y1 - y0) / (H * crop);
  const pw = W * s, px = (W - pw) / 2;
  g.drawImage(src, 0, 0, W, H * crop, px, y0, pw, y1 - y0);
  // reduced, its thin pen lines and typed words fell under the toner's threshold: a second pass, multiplied and a hair
  // off register, fattens them (as v2's PHOTO_INK does its cards), and the copy below takes a lighter blur
  g.globalCompositeOperation = 'multiply';
  g.drawImage(src, 0, 0, W, H * crop, px + PASTE_INK, y0 + PASTE_INK * 0.5, pw, y1 - y0);
  g.drawImage(src, 0, 0, W, H * crop, px - PASTE_INK * 0.5, y0 + PASTE_INK, pw, y1 - y0);
  g.globalCompositeOperation = 'source-over';
  // the pasted edge: a hairline the toner picks up
  g.strokeStyle = '#8A8880';
  g.lineWidth = Math.max(2, W * 0.0016);
  g.strokeRect(px, y0, pw, y1 - y0);
  /** a point on the page (fractions) → on the copy (fractions) */
  const at = (u: number, v: number): [number, number] => [0.5 + ((px + u * pw) / W - 0.5) * k, 0.5 + ((y0 + (v * (y1 - y0)) / crop) / H - 0.5) * k];
  return { c, at, scale: s * k };
}

export function zineArt(src: HTMLCanvasElement, o: { seed?: number; marker?: boolean; marks?: ZineMarks; tape?: boolean; colophon?: boolean; gen?: number; layout?: ZineLayout } = {}) {
  const paste = o.layout ? pasteUp(src, o.layout) : null;
  const c = xerox(paste ? paste.c : src, { seed: o.seed, gen: o.gen, surround: ZINE_SURROUND, blur: paste ? 0.7 : undefined });
  const g = c.getContext('2d')!;
  const W = c.width, H = c.height;
  const R = rng((o.seed ?? 5) + 101);
  // the marks are placed on the page; with a paste-up the page lies reduced on the sheet
  const at = (u: number, v: number): [number, number] => {
    const [x, y] = paste ? paste.at(u, v) : [u, v];
    return [W * x, H * y];
  };
  const sc = paste ? paste.scale : 1;
  if (o.marker !== false) {
    // a ring round the right counter, an underline under AFTER, an arrow across the line
    const [rcx, rcy, rrx, rry] = o.marks?.ring ?? [0.75, 0.8, 0.22, 0.07];
    const [rx0, ry0] = at(rcx, rcy);
    const ring: [number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2.15 - 0.4;
      ring.push([rx0 + Math.cos(a) * W * rrx * sc * (1 + 0.05 * Math.sin(i)), ry0 + Math.sin(a) * H * rry * sc]);
    }
    marker(g, ring, W * 0.012);
    const [u0, u1, uy] = o.marks?.under ?? [0.53, 0.75, 0.135];
    marker(g, [at(u0, uy), at(u0 + (u1 - u0) * 0.6, uy + 0.003), at(u1, uy - 0.003)], W * 0.01);
    if (o.marks?.arrow !== false) {
      marker(g, [at(0.32, 0.5), at(0.5, 0.48), at(0.66, 0.5)], W * 0.011);
      marker(g, [at(0.62, 0.47), at(0.66, 0.5), at(0.62, 0.535)], W * 0.011);
    }
    // marker scrawl in the AFTER column (felt tip, a slanted hand)
    const [sx, sy] = o.marks?.scrawl ?? [0.75, 0.36];
    const [mx, my] = at(sx, sy);
    CHORUS_KIT.marker.forEach((word, i) => {
      g.save();
      g.translate(mx, my + H * i * 0.055);
      g.rotate(-0.08 + i * 0.06);
      g.fillStyle = FT.gap;
      g.globalAlpha = 0.9;
      const r = fitText(g, word, { x: -W * 0.2, y: -H * 0.026, w: W * 0.4, h: H * 0.052 }, { id: `try/chorus/marker-${i}`, family: 'Big Shoulders Display', weight: 700, maxSize: 120, minSize: 20, upper: true, align: 'center', valign: 'middle', padding: 2 });
      drawFitted(g, r);
      g.globalAlpha = 0.3;
      g.translate(2, 1.5);
      drawFitted(g, r);
      g.restore();
    });
  }
  if (o.tape !== false) {
    // (the top corner's strip kept to the sheet's corner: at 0.08, 0.04 it lay over the hook's F)
    gafferStrip(g, W * 0.035, H * 0.016, W * 0.15, W * 0.05, -0.6 + (R() - 0.5) * 0.2, 11);
    gafferStrip(g, W * 0.93, H * 0.965, W * 0.24, W * 0.07, -0.65 + (R() - 0.5) * 0.2, 12);
  }
  if (o.colophon !== false) {
    g.save();
    g.fillStyle = '#F4F2EC';
    g.translate(W * 0.5, H * 0.988);
    const r = fitText(g, CHORUS_KIT.colophon, { x: -W * 0.42, y: -H * 0.012, w: W * 0.84, h: H * 0.02 }, { id: 'try/chorus/colophon', family: 'Martian Mono', weight: 500, maxSize: 26, minSize: 8, upper: true, align: 'center', padding: 1 });
    drawFitted(g, r);
    g.restore();
  }
  return c;
}

// ================================================================ the zine sheet
/** copier-light band uniforms for any paper material (the under-glass view) */
function scanMaterial(cin: Cinema, map: THREE.Texture) {
  const m = stdMat(cin, { map, roughness: 0.88, metalness: 0, side: THREE.DoubleSide, env: 0.04 });
  const u = { uScan: { value: -1 }, uScanGlow: { value: 0 }, uScanCol: { value: new THREE.Color(FT.copier) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uScan; uniform float uScanGlow; uniform vec3 uScanCol;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        { float dx = vMapUv.x - uScan;
          float core = exp(-dx*dx/0.0006);
          float halo = exp(-dx*dx/0.003);
          vec3 base = diffuseColor.rgb;
          totalEmissiveRadiance += uScanGlow * (base * (core * 3.0 + halo * 0.6) + uScanCol * (core * 0.6 + halo * 0.16)); }`,
      );
  };
  return { m, u };
}

export class ZineSheet {
  group = new THREE.Group();
  private mesh!: THREE.Mesh;
  private u!: ReturnType<typeof scanMaterial>['u'];
  private map!: THREE.CanvasTexture;
  private shadow!: THREE.Mesh;
  w = 0.21;
  h = 0.297;
  /** `flat` = [sx, sz]: the corner (signs of local x, z) that lies flat, because another sheet lands on it (the zine's
   *  lower right under the echo copy: curled 1 cm, it came up through the echo, sweep 7) */
  /** `cockle` scales the sheet's static ripple (1 = 0.1-1.7 mm over the desk): sheets stacked closer than that need
   *  less, or the lower sheet's crests come up through the one on top (the final's rewind stack, sweep 7) */
  static async create(cin: Cinema, o: { w?: number; h?: number; art: HTMLCanvasElement; curl?: number; staple?: boolean; back?: string; flat?: [number, number]; cockle?: number }) {
    await chorusReady();
    const s = new ZineSheet();
    s.w = o.w ?? 0.21;
    s.h = o.h ?? 0.297;
    const geo = new THREE.PlaneGeometry(s.w, s.h, 24, 32);
    geo.rotateX(-Math.PI / 2);
    // a little curl at the corners and cockle (static)
    const p = geo.attributes.position as THREE.BufferAttribute;
    const curl = o.curl ?? 1;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (s.w / 2), z = p.getZ(i) / (s.h / 2);
      const cock = 0.0009 + 0.0008 * (o.cockle ?? 1) * Math.sin(x * 7.3 + z * 3.1) * Math.sin(z * 5.7); // always above its shadow
      const pressed = o.flat && x * o.flat[0] > 0 && z * o.flat[1] > 0;
      const lift = pressed ? 0 : curl * 0.006 * Math.pow(Math.max(0, Math.abs(x) * Math.abs(z) - 0.35), 2) * 4;
      p.setY(i, cock + lift);
    }
    geo.computeVertexNormals();
    s.map = tex(o.art);
    const sm = scanMaterial(cin, s.map);
    s.u = sm.u;
    s.mesh = new THREE.Mesh(geo, sm.m);
    s.group.add(s.mesh);
    if (o.staple !== false) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0006, 0.0012), stdMat(cin, { color: '#B8BCC2', metalness: 1, roughness: 0.3, env: 0.8 }));
      st.position.set(-s.w / 2 + 0.014, 0.0012, -s.h / 2 + 0.014);
      st.rotation.y = Math.PI / 4;
      s.group.add(st);
    }
    s.shadow = contactShadow(s.w, s.h, 0.3);
    s.shadow.position.y = -0.0002;
    s.group.add(s.shadow);
    return s;
  }
  setArt(c: HTMLCanvasElement) {
    this.map.image = c;
    this.map.needsUpdate = true;
  }
  update(o: { t: number; scan?: number; scanGlow?: number; lift?: number; tilt?: number; show?: number }) {
    this.u.uScan.value = o.scan === undefined ? -1 : lerp(-0.08, 1.08, o.scan);
    this.u.uScanGlow.value = o.scanGlow ?? (o.scan === undefined ? 0 : 1);
    this.mesh.position.y = o.lift ?? 0;
    this.mesh.rotation.z = o.tilt ?? 0;
    const show = o.show ?? 1;
    this.group.visible = show > 0.001;
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.5 * clamp01(1 - (o.lift ?? 0) * 20);
  }
}

// ================================================================ the ransom-note hook
/** a stacked ransom word's line pitch (× the letter height): RansomWord.create's `stack` */
const STACK_PITCH = 1.2;
const FACES: { family: string; weight: number; italic?: boolean; stretch?: string; size: number }[] = [
  { family: 'Fraunces', weight: 900, size: 1.0 },
  { family: 'Big Shoulders Display', weight: 900, size: 1.15 },
  { family: 'Inter Tight', weight: 900, italic: true, size: 0.95 },
  { family: 'Martian Mono', weight: 800, stretch: '112.5%', size: 0.85 },
  { family: 'Fraunces', weight: 700, italic: true, size: 1.05 },
  { family: 'serif', weight: 700, size: 1.0 },
  { family: 'Big Shoulders Display', weight: 600, size: 1.2 },
  { family: 'Inter Tight', weight: 700, size: 0.95 },
];
/** scrap papers: [ground, ink, halftone?] */
const SCRAPS: [string, string, boolean][] = [
  ['#EDE7D6', FT.toner, false], // newsprint
  [FT.gap, '#FFFFFF', true], // a red magazine page
  [FT.toner, '#F4F2EC', false], // a black block, white letter
  ['#F7F5EF', FT.gap, false], // white with red ink
  ['#E6DFC9', FT.toner, true], // newsprint with halftone
  ['#FFFFFF', FT.toner, false],
];

/** CJK, kana and full-width forms (set upright: their italic would be a synthesised slant outside the measured ink) */
const WIDE_CHAR = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/;

function scrapCanvas(ch: string, i: number, seed: number) {
  const W = 256, H = 320;
  const c = mkCanvas(W, H);
  const g = c.getContext('2d')!;
  const R = rng(seed * 31 + i * 7 + 3);
  const face = FACES[Math.floor(R() * FACES.length)];
  const [ground, ink, dots] = SCRAPS[Math.floor(R() * SCRAPS.length)];
  // an irregular scissor-cut polygon
  const pts: [number, number][] = [];
  const m = 10;
  const corners: [number, number][] = [[m, m], [W - m, m], [W - m, H - m], [m, H - m]];
  for (let k = 0; k < 4; k++) {
    const [ax, ay] = corners[k];
    const [bx, by] = corners[(k + 1) % 4];
    for (let s = 0; s < 3; s++) {
      const u = s / 3;
      pts.push([lerp(ax, bx, u) + (R() - 0.5) * 22, lerp(ay, by, u) + (R() - 0.5) * 22]);
    }
  }
  g.beginPath();
  pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = ground;
  g.fill();
  g.save();
  g.clip();
  if (dots) {
    g.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < H; y += 7) for (let x = (y / 7) % 2 ? 3.5 : 0; x < W; x += 7) {
      g.beginPath();
      g.arc(x, y, 1.6, 0, Math.PI * 2);
      g.fill();
    }
  }
  // paper fibre
  g.globalAlpha = 0.06;
  for (let k = 0; k < 400; k++) {
    g.fillStyle = R() < 0.5 ? '#000' : '#fff';
    g.fillRect(R() * W, R() * H, 1 + R() * 2, 1);
  }
  g.globalAlpha = 1;
  // the letter (fit to the scrap)
  g.fillStyle = ink;
  // (a CJK or full-width letter is never set italic: its font is the browser's fallback, whose slant is synthesised and
  // isn't in the measured ink box, so zh's full-width "！" leaned 29 px past its scrap; sweep 9)
  const italic = face.italic && !WIDE_CHAR.test(ch);
  const r = fitText(g, ch, { x: 22, y: 26, w: W - 44, h: H - 52 }, { id: `try/chorus/ransom-${i}`, family: face.family, weight: face.weight, italic, maxSize: 300 * face.size, minSize: 60, align: 'center', valign: 'middle', padding: 4 });
  drawFitted(g, r);
  g.restore();
  // a cut edge (a thin white core of torn magazine stock shows on dark scraps)
  g.lineWidth = 3;
  g.strokeStyle = ground === FT.toner || ground === FT.gap ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.12)';
  g.beginPath();
  pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.stroke();
  return { c, scale: 0.88 + R() * 0.3, rot: (R() - 0.5) * 0.32, dy: (R() - 0.5) * 0.12 };
}

export class RansomWord {
  group = new THREE.Group();
  width = 0;
  height = 0;
  private letters: { mesh: THREE.Mesh; shadow: THREE.Mesh; home: THREE.Vector3; rot: number; spin: number }[] = [];
  private chars: string[] = [];
  /** `stack`: each word on its own line, centred, the later words nearer the reader (+z) by `stackPitch` × height
   *  (a narrow 9:16 frame); the letters keep their order, so the same landing times drive them */
  static async create(cin: Cinema, text: string, o: { height?: number; seed?: number; stack?: boolean } = {}) {
    await chorusReady();
    const w = new RansomWord();
    const H = o.height ?? 0.05;
    const seed = o.seed ?? 1;
    w.chars = [...text];
    w.height = H;
    const gap = H * 0.08;
    const items = w.chars.map((ch, i) => (ch === ' ' ? null : scrapCanvas(ch, i, seed)));
    const widths = items.map((it) => (it ? H * 0.8 * it.scale : H * 0.45));
    // each letter's line, and each line's width (stacked: the space between words starts a new line)
    const line: number[] = [];
    let li = 0;
    w.chars.forEach((ch) => {
      if (o.stack && ch === ' ') li++;
      line.push(li);
    });
    const nLines = li + 1;
    const lineW = Array.from({ length: nLines }, (_, k) => {
      const ix = w.chars.map((_, i) => i).filter((i) => line[i] === k && (!o.stack || items[i]));
      return ix.reduce((a, i) => a + widths[i], 0) + gap * Math.max(0, ix.length - 1);
    });
    w.width = Math.max(...lineW);
    let x = -lineW[0] / 2;
    items.forEach((it, i) => {
      const ww = widths[i];
      if (i > 0 && line[i] !== line[i - 1]) x = -lineW[line[i]] / 2;
      const lz = (line[i] - (nLines - 1) / 2) * STACK_PITCH * H;
      if (it) {
        const hh = H * it.scale;
        const geo = new THREE.PlaneGeometry(ww, hh);
        geo.rotateX(-Math.PI / 2);
        const mat = stdMat(cin, { map: tex(it.c), alphaTest: 0.5, roughness: 0.75, side: THREE.DoubleSide, env: 0.06 });
        const mesh = new THREE.Mesh(geo, mat);
        const sh = contactShadow(ww, hh, 0.35);
        w.group.add(sh, mesh);
        const home = new THREE.Vector3(x + ww / 2, 0.0008 + i * 0.00005, lz + it.dy * H);
        w.letters.push({ mesh, shadow: sh, home, rot: it.rot, spin: (hash(seed + i * 3.3) - 0.5) * 1.4 });
      } else w.letters.push(null as never);
      // (stacked, the space only breaks the line)
      if (it || !o.stack) x += ww + gap;
    });
    w.letters = w.letters.filter(Boolean);
    return w;
  }
  /** slam: each letter falls from `drop` m, lands at its time with a little bounce and a settling twist */
  update(o: { t: number; at: number[]; drop?: number; lift?: number }) {
    const drop = o.drop ?? 0.18;
    const ats = o.at.filter((x) => x !== Infinity);
    this.letters.forEach((L, i) => {
      const at = ats[i] ?? Infinity;
      const fall = 0.11;
      const u = (o.t - (at - fall)) / fall;
      if (u < 0) {
        L.mesh.visible = false;
        L.shadow.visible = false;
        return;
      }
      L.mesh.visible = true;
      L.shadow.visible = true;
      let y: number, tw: number, tilt: number;
      if (u < 1) {
        // accelerating fall
        y = drop * (1 - u * u);
        tw = L.spin * (1 - u);
        tilt = 0.5 * (1 - u);
      } else {
        const s = o.t - at;
        // a small bounce off the paper, then still
        y = 0.008 * Math.abs(Math.sin(s * 28)) * Math.exp(-s * 18);
        tw = L.spin * 0.08 * Math.exp(-s * 10) * Math.cos(s * 30);
        tilt = 0.06 * Math.exp(-s * 16);
      }
      const lift = o.lift ?? 0;
      L.mesh.position.set(L.home.x, L.home.y + y + lift * (0.05 + i * 0.01), L.home.z);
      L.mesh.rotation.set(tilt, L.rot + tw, 0, 'YXZ');
      L.shadow.position.set(L.home.x + y * 0.25, 0.0004, L.home.z + y * 0.35);
      L.shadow.rotation.set(-Math.PI / 2, 0, L.rot + tw);
      const k = clamp01(1 - y / drop);
      (L.shadow.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.45 * k * k;
      L.shadow.scale.setScalar(1 + (1 - k) * 0.8);
    });
  }
  impact(t: number, at: number[]) {
    let v = 0;
    for (const a of at) if (a !== Infinity) v = Math.max(v, hit(t, a, 0.09));
    return v;
  }
}

// ================================================================ stamps
function stampCanvas(text: string, mirrored: boolean, seed: number, color: string, rubber = false) {
  const W = 1024, H = 360;
  const c = mkCanvas(W, H);
  const g = c.getContext('2d')!;
  if (rubber) {
    g.fillStyle = '#7A1D1A';
    g.fillRect(0, 0, W, H);
  }
  g.save();
  if (mirrored) {
    g.translate(W, 0);
    g.scale(-1, 1);
  }
  const ink = rubber ? '#C9433C' : color;
  g.strokeStyle = ink;
  g.fillStyle = ink;
  g.lineWidth = 22;
  g.strokeRect(30, 30, W - 60, H - 60);
  g.lineWidth = 7;
  g.strokeRect(62, 62, W - 124, H - 124);
  const r = fitText(g, text, { x: 80, y: 74, w: W - 160, h: H - 148 }, { id: 'try/chorus/stamp', family: 'Big Shoulders Display', weight: 900, maxSize: 260, minSize: 60, upper: true, align: 'center', valign: 'middle', tracking: 0.06, padding: 4 });
  drawFitted(g, r);
  g.restore();
  if (!rubber) {
    // uneven ink: knock out a mottled pattern, darker pooling near edges of strokes
    const img = g.getImageData(0, 0, W, H);
    const d = img.data;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (d[i + 3] === 0) continue;
        const n = hash(Math.floor(x / 6) * 3.1 + Math.floor(y / 6) * 17.3 + seed) * 0.6 + hash(x * 0.71 + y * 1.37 + seed) * 0.4;
        const fade = 0.6 + 0.4 * smooth(seg(x / W, 0.0, 0.35)) * (0.8 + 0.2 * Math.sin(y * 0.02 + seed));
        // (sweep 8: at n < 0.12 the ink went to nothing: the word read as patches over a busy page)
        const a = (0.8 + 0.2 * clamp01((n - 0.12) * 4)) * (0.5 * fade + 0.5);
        d[i + 3] = Math.round(d[i + 3] * a);
      }
    g.putImageData(img, 0, 0);
    // a doubled edge: the stamp rocked as it landed
    const c2 = mkCanvas(W, H);
    const g2 = c2.getContext('2d')!;
    g2.globalAlpha = 0.28;
    g2.drawImage(c, 6, -4);
    g2.globalAlpha = 1;
    g2.drawImage(c, 0, 0);
    return c2;
  }
  return c;
}

export class StampMark {
  mesh!: THREE.Mesh;
  static async create(cin: Cinema, text: string, o: { width?: number; color?: string; seed?: number; rot?: number } = {}) {
    await chorusReady();
    const s = new StampMark();
    const w = o.width ?? 0.16;
    // (the deeper red: FT.gap's bright red, thinned by the mottle, read pink on the white copy at 1.5:1)
    const c = stampCanvas(text, false, o.seed ?? 1, o.color ?? FT.gapDeep);
    const geo = new THREE.PlaneGeometry(w, (w * c.height) / c.width);
    geo.rotateX(-Math.PI / 2);
    s.mesh = new THREE.Mesh(geo, stdMat(cin, { map: tex(c), transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, env: 0.03 }));
    s.mesh.rotation.y = o.rot ?? 0;
    s.mesh.renderOrder = 3;
    return s;
  }
  update(o: { t: number; at: number }) {
    const a = o.t < o.at ? 0 : 1;
    this.mesh.visible = a > 0;
    // wet ink is glossier for a moment
    const m = this.mesh.material as THREE.MeshStandardMaterial;
    m.roughness = lerp(0.62, 0.25, hit(o.t, o.at, 0.6));
  }
}

export class Stamper {
  group = new THREE.Group();
  private body = new THREE.Group();
  static async create(cin: Cinema, text: string, o: { width?: number; seed?: number } = {}) {
    await chorusReady();
    const s = new Stamper();
    const w = o.width ?? 0.16;
    const d = w * 0.36;
    const die = stampCanvas(text, true, o.seed ?? 1, FT.gap, true);
    const rubber = new THREE.Mesh(new THREE.BoxGeometry(w, 0.006, d), [
      stdMat(cin, { color: '#5C1714', roughness: 0.8 }),
      stdMat(cin, { color: '#5C1714', roughness: 0.8 }),
      stdMat(cin, { color: '#5C1714', roughness: 0.8 }),
      stdMat(cin, { map: tex(die), roughness: 0.7 }),
      stdMat(cin, { color: '#5C1714', roughness: 0.8 }),
      stdMat(cin, { color: '#5C1714', roughness: 0.8 }),
    ]);
    rubber.position.y = 0.003;
    // the -y face carries the die: BoxGeometry face order is +x, -x, +y, -y, +z, -z
    // the mount: grained beech with an index label on top (a real stamp tells you what it prints)
    const grain = mkCanvas(512, 256);
    const gg = grain.getContext('2d')!;
    gg.fillStyle = '#B07A47';
    gg.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 90; i++) {
      gg.strokeStyle = `rgba(${hash(i) < 0.5 ? '90,50,20' : '210,160,110'},${0.12 + hash(i * 2.7) * 0.2})`;
      gg.lineWidth = 1 + hash(i * 1.3) * 3;
      gg.beginPath();
      const y0 = hash(i * 3.9) * 256;
      gg.moveTo(0, y0);
      for (let x = 0; x <= 512; x += 32) gg.lineTo(x, y0 + Math.sin(x * 0.01 + i) * 6);
      gg.stroke();
    }
    const wood = stdMat(cin, { map: tex(grain), roughness: 0.5, env: 0.15 });
    const block = new THREE.Mesh(new RoundedBoxGeometry(w * 1.04, 0.026, d * 1.12, 3, 0.004), wood);
    block.position.y = 0.006 + 0.013;
    const label = mkCanvas(1024, 360);
    const lg = label.getContext('2d')!;
    lg.fillStyle = '#F2EEE2';
    lg.fillRect(0, 0, 1024, 360);
    lg.fillStyle = FT.gap;
    const lr = fitText(lg, text, { x: 40, y: 40, w: 944, h: 280 }, { id: 'try/chorus/stamp-label', family: 'Big Shoulders Display', weight: 900, maxSize: 240, minSize: 40, upper: true, align: 'center', valign: 'middle', tracking: 0.06 });
    drawFitted(lg, lr);
    const labelM = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.86, d * 0.8), stdMat(cin, { map: tex(label), roughness: 0.7 }));
    labelM.rotation.x = -Math.PI / 2;
    labelM.position.y = 0.0325;
    // a turned handle (lathe): a neck flaring into a round knob, lacquered dark
    const prof: THREE.Vector2[] = [];
    const hh = d * 1.5;
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const r = u < 0.15 ? d * 0.32 - u * d * 0.9 : u < 0.55 ? d * 0.17 + Math.sin(((u - 0.15) / 0.4) * Math.PI) * d * 0.03 : d * 0.17 + Math.sin(((u - 0.55) / 0.45) * Math.PI) * d * 0.28;
      prof.push(new THREE.Vector2(Math.max(0.001, r), u * hh));
    }
    prof.push(new THREE.Vector2(0.0005, hh));
    const handle = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), stdMat(cin, { color: '#3A2214', roughness: 0.28, env: 0.35 }));
    handle.position.y = 0.032;
    s.body.add(rubber, block, labelM, handle);
    s.group.add(s.body);
    return s;
  }
  /** slam onto y = 0 at `at`, hold, then lift away */
  update(o: { t: number; at: number; hold?: number; rise?: number }) {
    const hold = o.hold ?? 0.12;
    const rise = o.rise ?? 0.35;
    const fall = 0.12;
    const t = o.t;
    let y: number;
    if (t < o.at - fall - 0.25 || t > o.at + hold + 0.45) {
      this.body.visible = false;
      return;
    }
    this.body.visible = true;
    if (t < o.at - fall) y = rise;
    else if (t < o.at) {
      const u = (t - (o.at - fall)) / fall;
      y = rise * (1 - u * u);
    } else if (t < o.at + hold) y = -0.0006 * Math.exp(-(t - o.at) * 30);
    else {
      const u = (t - o.at - hold) / 0.45;
      y = rise * smooth(u);
    }
    this.body.position.y = y;
    this.body.rotation.z = 0.02 * Math.sin(t * 9) * (y / rise);
  }
}

// ================================================================ the copier
function lcdCanvas(text: string) {
  const c = mkCanvas(512, 160);
  const g = c.getContext('2d')!;
  g.fillStyle = '#04140A';
  g.fillRect(0, 0, 512, 160);
  // the unlit segments' ghost grid
  g.fillStyle = 'rgba(56,255,138,0.06)';
  for (let x = 20; x < 492; x += 10) for (let y = 20; y < 140; y += 10) g.fillRect(x, y, 8, 8);
  g.fillStyle = FT.copier;
  const r = fitText(g, text, { x: 24, y: 22, w: 464, h: 116 }, { id: 'try/chorus/lcd', family: 'Martian Mono', weight: 600, maxSize: 96, minSize: 24, upper: true, align: 'center', valign: 'middle', padding: 4 });
  drawFitted(g, r);
  return c;
}

/** THE COPIER'S SHELL (sweep 7: it was flat, untextured plastic that blew out to white under the lamp). Moulded ABS:
 *  a fine orange-peel texture (its bump), a little mottling and wear, dust specks, scuffs; `tone` scales its colour.
 *  COPIER_LOOK: `upper` / `lower` the two body colours (a two-tone office machine), `rough` the plastic's roughness,
 *  `peel` the texture's bump, `env` its reflection of the room */
export const COPIER_LOOK = { upper: '#CBC5B7', lower: '#A9A396', rough: 0.66, peel: 0.9, env: 0.22 };
let shellTex: { map: THREE.Texture; bump: THREE.Texture } | null = null;
function copierShell() {
  if (shellTex) return shellTex;
  const N = 512;
  const r = rng(37);
  const cm = mkCanvas(N, N), cb = mkCanvas(N, N);
  const gm = cm.getContext('2d')!, gb = cb.getContext('2d')!;
  // the colour map: white (tinted by the material's colour), a soft mottle, a little grime toward one edge
  gm.fillStyle = '#FFFFFF';
  gm.fillRect(0, 0, N, N);
  for (let i = 0; i < 260; i++) {
    const x = r() * N, y = r() * N, rr = 10 + r() * 60;
    const g = gm.createRadialGradient(x, y, 0, x, y, rr);
    const a = 0.025 + r() * 0.035;
    g.addColorStop(0, `rgba(120,108,88,${a})`);
    g.addColorStop(1, 'rgba(120,108,88,0)');
    gm.fillStyle = g;
    gm.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  // dust specks and a few fine scuffs
  for (let i = 0; i < 900; i++) {
    gm.fillStyle = `rgba(60,55,48,${0.08 + r() * 0.2})`;
    gm.fillRect(r() * N, r() * N, 1 + r() * 1.2, 1 + r() * 1.2);
  }
  gm.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const x = r() * N, y = r() * N, a = r() * Math.PI, l = 6 + r() * 26;
    gm.strokeStyle = `rgba(${r() < 0.5 ? '255,255,255' : '70,64,56'},${0.12 + r() * 0.15})`;
    gm.lineWidth = 0.6 + r() * 0.8;
    gm.beginPath();
    gm.moveTo(x, y);
    gm.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    gm.stroke();
  }
  // the bump: an orange peel (dense small dimples), tileable enough at this size
  const img = gb.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const v = 128 + 60 * (r() - 0.5) + 30 * Math.sin(x * 0.9 + Math.sin(y * 0.7) * 2) * Math.sin(y * 0.85 + Math.sin(x * 0.6) * 2);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  gb.putImageData(img, 0, 0);
  gb.filter = 'blur(1.2px)';
  gb.drawImage(cb, 0, 0);
  const map = tex(cm), bump = tex(cb, false);
  for (const t of [map, bump]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
  }
  shellTex = { map, bump };
  return shellTex;
}
/** a little pictogram sticker (no words): a yellow hot-surface triangle */
function hotSticker() {
  const c = mkCanvas(128, 112);
  const g = c.getContext('2d')!;
  g.fillStyle = '#F2C230';
  g.strokeStyle = '#141414';
  g.lineWidth = 8;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(64, 8);
  g.lineTo(122, 106);
  g.lineTo(6, 106);
  g.closePath();
  g.fill();
  g.stroke();
  g.lineWidth = 5;
  for (const dx of [-16, 0, 16]) {
    g.beginPath();
    g.moveTo(64 + dx, 92);
    g.bezierCurveTo(56 + dx, 80, 72 + dx, 70, 64 + dx, 50);
    g.stroke();
  }
  return tex(c);
}

export class Copier {
  static W = 0.64;
  static H = 0.3;
  static D = 0.5;
  /** the platen glass: centre x, z and size (local) */
  static GX = -0.07;
  static GZ = 0.0;
  static GW = 0.4;
  static GD = 0.32;
  group = new THREE.Group();
  private lid = new THREE.Group();
  private bar!: THREE.Mesh;
  private barGlow!: THREE.Mesh;
  private barLight!: THREE.PointLight;
  private glassMat!: THREE.MeshPhysicalMaterial;
  private seam!: THREE.Mesh;
  private shellParts: THREE.Object3D[] = [];
  private lcdMat!: THREE.MeshBasicMaterial;
  private lcdTex = new Map<string, THREE.Texture>();
  private startMat!: THREE.MeshStandardMaterial;
  private sheet!: THREE.Mesh;
  private slot = new THREE.Object3D();
  private lcd = new THREE.Object3D();
  private glassY = 0;
  static async create(cin: Cinema, _o: { env?: THREE.Texture } = {}) {
    await chorusReady();
    const k = new Copier();
    const { W, H, D, GX, GZ, GW, GD } = Copier;
    const sh = copierShell();
    const plastic = stdMat(cin, { color: COPIER_LOOK.upper, map: sh.map, bumpMap: sh.bump, bumpScale: COPIER_LOOK.peel, roughness: COPIER_LOOK.rough, env: COPIER_LOOK.env });
    const lower = stdMat(cin, { color: COPIER_LOOK.lower, map: sh.map, bumpMap: sh.bump, bumpScale: COPIER_LOOK.peel, roughness: COPIER_LOOK.rough + 0.04, env: COPIER_LOOK.env * 0.8 });
    const dark = stdMat(cin, { color: '#25272A', roughness: 0.42, env: 0.25 });
    const black = stdMat(cin, { color: '#08090A', roughness: 0.8 });
    // the cabinet (paper drawers) and the upper body, a dark seam between
    const cab = new THREE.Mesh(new RoundedBoxGeometry(W, 0.17, D, 4, 0.02), lower);
    cab.position.y = 0.085;
    const up = new THREE.Mesh(new RoundedBoxGeometry(W, 0.128, D, 4, 0.022), plastic);
    up.position.y = 0.17 + 0.064;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(W * 0.985, 0.008, D * 0.985), black);
    seam.position.y = 0.171;
    k.seam = seam;
    k.shellParts = [cab, up, seam];
    k.group.add(cab, up, seam);
    // two drawers with recessed handles and a paper gauge
    for (let i = 0; i < 2; i++) {
      const y = 0.042 + i * 0.075;
      const face = new THREE.Mesh(new RoundedBoxGeometry(W * 0.9, 0.064, 0.01, 2, 0.004), lower);
      face.position.set(0, y, D / 2 + 0.002);
      const handle = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.014, 0.012, 2, 0.005), dark);
      handle.position.set(0.0, y + 0.012, D / 2 + 0.006);
      const gauge = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.012), stdMat(cin, { color: '#E8862A', emissive: new THREE.Color('#5A2A05'), roughness: 0.3 }));
      gauge.position.set(W * 0.34, y - 0.01, D / 2 + 0.0075);
      k.group.add(face, handle, gauge);
    }
    // vents on the +x side
    for (let i = 0; i < 9; i++) {
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.006, 0.2), black);
      v.position.set(W / 2 + 0.0005, 0.2 + i * 0.009, -0.06);
      k.group.add(v);
    }
    // the output slot and tray on the −x side
    const slotM = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.012, 0.25), black);
    slotM.position.set(-W / 2 - 0.001, 0.205, 0);
    k.group.add(slotM);
    k.slot.position.set(-W / 2 - 0.01, 0.205, 0);
    k.group.add(k.slot);
    const tray = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.006, 0.3, 2, 0.002), lower);
    tray.position.set(-W / 2 - 0.11, 0.185, 0);
    tray.rotation.z = -0.12;
    k.group.add(tray);
    // the platen: frame bars round the glass (hollow, so the under-glass view sees through)
    k.glassY = H + 0.001;
    const fw = 0.026;
    for (const [sx, sz, bw, bd] of [[0, -(GD + fw) / 2, GW + 2 * fw, fw], [0, (GD + fw) / 2, GW + 2 * fw, fw], [-(GW + fw) / 2, 0, fw, GD], [(GW + fw) / 2, 0, fw, GD]] as const) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.006, bd), dark);
      bar.position.set(GX + sx, H - 0.001, GZ + sz);
      k.group.add(bar);
    }
    k.glassMat = new THREE.MeshPhysicalMaterial({ color: '#0D1A14', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.82, envMap: cin.envMap, envMapIntensity: 0.6, clearcoat: 1, side: THREE.DoubleSide });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(GW, GD), k.glassMat);
    glass.rotation.x = -Math.PI / 2;
    glass.position.set(GX, H + 0.0015, GZ);
    k.group.add(glass);
    // the light bar under the glass (the sweep runs along x), a white core in a green glow
    k.bar = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.003, GD * 0.98), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 4, 3.4) }));
    k.bar.position.set(0, H - 0.008, GZ);
    k.group.add(k.bar);
    k.barGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.04, GD * 1.02), new THREE.MeshBasicMaterial({ color: new THREE.Color(FT.copier).multiplyScalar(1.0), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
    k.barGlow.rotation.x = -Math.PI / 2;
    k.barGlow.position.set(0, H - 0.005, GZ);
    k.group.add(k.barGlow);
    k.barLight = new THREE.PointLight(FT.copier, 0, 0.8, 2);
    k.group.add(k.barLight);
    // the lid, hinged at the back, with a handle at its front edge
    const LW = GW + 2 * fw + 0.02, LD = GD + 2 * fw + 0.02;
    const lidM = new THREE.Mesh(new RoundedBoxGeometry(LW, 0.026, LD, 3, 0.01), plastic);
    lidM.position.set(0, 0.013, LD / 2);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(LW * 0.96, LD * 0.96), stdMat(cin, { color: '#F1EFE8', roughness: 0.95 }));
    pad.rotation.x = Math.PI / 2;
    pad.position.set(0, -0.0006, LD / 2);
    const lh = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.012, 0.016, 2, 0.005), dark);
    lh.position.set(0, 0.016, LD + 0.004);
    k.lid.add(lidM, pad, lh);
    k.lid.position.set(GX, H + 0.003, GZ - LD / 2);
    k.group.add(k.lid);
    // the control console (front right, tilted toward the operator): LCD, START, keypad
    const cx = (GX + GW / 2 + fw + W / 2) / 2 + 0.005;
    const cw = W / 2 - (GX + GW / 2 + fw) - 0.02;
    const console_ = new THREE.Group();
    console_.position.set(cx, H, D / 2 - 0.1);
    console_.rotation.x = 0.32;
    k.group.add(console_);
    const cbox = new THREE.Mesh(new RoundedBoxGeometry(cw, 0.03, 0.17, 3, 0.008), dark);
    cbox.position.y = 0.012;
    console_.add(cbox);
    k.lcdMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const lcdM = new THREE.Mesh(new THREE.PlaneGeometry(cw * 0.84, cw * 0.84 * 0.3125), k.lcdMat);
    lcdM.rotation.x = -Math.PI / 2;
    lcdM.position.set(0, 0.0275, -0.04);
    console_.add(lcdM);
    const bezel = new THREE.Mesh(new THREE.PlaneGeometry(cw * 0.9, cw * 0.9 * 0.36), black);
    bezel.rotation.x = -Math.PI / 2;
    bezel.position.set(0, 0.0272, -0.04);
    console_.add(bezel);
    k.lcd.position.set(0, 0.03, -0.04);
    console_.add(k.lcd);
    k.startMat = stdMat(cin, { color: '#1E9B55', emissive: new THREE.Color(FT.copier), emissiveIntensity: 0.2, roughness: 0.3, env: 0.4 });
    const start = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.008, 32), k.startMat);
    start.position.set(cw * 0.3, 0.029, 0.04);
    console_.add(start);
    const keyMat = stdMat(cin, { color: '#CFC9BB', roughness: 0.45, env: 0.3 });
    for (let i = 0; i < 12; i++) {
      const b = new THREE.Mesh(new RoundedBoxGeometry(0.013, 0.006, 0.011, 2, 0.002), keyMat);
      b.position.set(-cw * 0.32 + (i % 3) * 0.018, 0.029, 0.005 + Math.floor(i / 3) * 0.015);
      console_.add(b);
    }
    // the brand badge on the front of the upper body
    const badge = mkCanvas(512, 96);
    const bg = badge.getContext('2d')!;
    bg.fillStyle = '#25272A';
    bg.fillRect(0, 0, 512, 96);
    bg.fillStyle = '#E3DED2';
    const br = fitText(bg, CHORUS_KIT.copier.brand, { x: 10, y: 10, w: 492, h: 76 }, { id: 'try/chorus/copier-brand', family: 'Inter Tight', weight: 800, italic: true, maxSize: 60, minSize: 16, upper: true, align: 'center', valign: 'middle', tracking: 0.12 });
    drawFitted(bg, br);
    const badgeM = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.032), stdMat(cin, { map: tex(badge), roughness: 0.4, env: 0.2 }));
    badgeM.position.set(-0.16, 0.24, D / 2 + 0.0008);
    k.group.add(badgeM);
    // the details a real office machine has (sweep 7): a dark kick strip at the foot, the front door's seams and its
    // finger pull, the model plate (CHORUS_KIT.copier.model) on brushed aluminium, a hot-surface pictogram, START
    // printed under the button, screws on the side panels
    const kick = new THREE.Mesh(new THREE.BoxGeometry(W * 0.97, 0.012, 0.004), black);
    kick.position.set(0, 0.006, D / 2 + 0.002);
    k.group.add(kick);
    for (const x of [W * 0.12, W * 0.46]) {
      const seamV = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.112, 0.002), dark);
      seamV.position.set(x, 0.23, D / 2 + 0.0009);
      k.group.add(seamV);
    }
    const pull = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.008, 0.006, 2, 0.003), dark);
    pull.position.set(W * 0.29, 0.188, D / 2 + 0.003);
    k.group.add(pull);
    const plate = mkCanvas(384, 64);
    const pg = plate.getContext('2d')!;
    const pgr = pg.createLinearGradient(0, 0, 0, 64);
    pgr.addColorStop(0, '#D9DBDD');
    pgr.addColorStop(0.5, '#A9ACB0');
    pgr.addColorStop(1, '#C8CACD');
    pg.fillStyle = pgr;
    pg.fillRect(0, 0, 384, 64);
    for (let i = 0; i < 64; i += 2) {
      pg.fillStyle = `rgba(255,255,255,${0.04 + 0.05 * ((i * 7) % 3)})`;
      pg.fillRect(0, i, 384, 1);
    }
    pg.fillStyle = '#26282B';
    drawFitted(pg, fitText(pg, CHORUS_KIT.copier.model, { x: 12, y: 8, w: 360, h: 48 }, { id: 'try/chorus/copier-model', family: 'Inter Tight', weight: 700, maxSize: 34, minSize: 10, upper: true, align: 'center', valign: 'middle', tracking: 0.3 }));
    const plateM = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.0167), stdMat(cin, { map: tex(plate), metalness: 0.7, roughness: 0.35, env: 0.6 }));
    plateM.position.set(-W * 0.3, 0.1, D / 2 + 0.0075);
    k.group.add(plateM);
    const hot = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.026), stdMat(cin, { map: hotSticker(), roughness: 0.4, transparent: true, alphaTest: 0.1 }));
    hot.position.set(-W * 0.4, 0.276, D / 2 + 0.0009);
    k.group.add(hot);
    const startLab = mkCanvas(128, 48);
    const sg2 = startLab.getContext('2d')!;
    sg2.fillStyle = '#D8D3C6';
    drawFitted(sg2, fitText(sg2, CHORUS_KIT.copier.start, { x: 4, y: 4, w: 120, h: 40 }, { id: 'try/chorus/copier-start', family: 'Inter Tight', weight: 700, maxSize: 30, minSize: 8, upper: true, align: 'center', valign: 'middle', tracking: 0.2 }));
    const startM = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.011), new THREE.MeshBasicMaterial({ map: tex(startLab), transparent: true, depthWrite: false, color: new THREE.Color(0.55, 0.55, 0.55) }));
    startM.rotation.x = -Math.PI / 2;
    startM.position.set(cw * 0.3, 0.0277, 0.068);
    console_.add(startM);
    const screwM = stdMat(cin, { color: '#8E9196', metalness: 0.9, roughness: 0.35, env: 0.5 });
    for (const sx of [1, -1])
      for (const [y, z] of [[0.03, D * 0.4], [0.03, -D * 0.4], [0.15, D * 0.4], [0.15, -D * 0.4]]) {
        const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.002, 12), screwM);
        sc.rotation.z = Math.PI / 2;
        sc.position.set(sx * (W / 2 + 0.0008), y, z);
        k.group.add(sc);
      }
    // the sheet sliding out of the slot
    const sg = new THREE.PlaneGeometry(0.297, 0.21);
    sg.rotateX(-Math.PI / 2);
    k.sheet = new THREE.Mesh(sg, stdMat(cin, { color: '#F4F2EC', roughness: 0.9, side: THREE.DoubleSide }));
    k.group.add(k.sheet);
    return k;
  }
  setSheet(t: THREE.Texture) {
    const m = this.sheet.material as THREE.MeshStandardMaterial;
    m.map = t;
    m.needsUpdate = true;
  }
  private lcdFor(text: string) {
    let t = this.lcdTex.get(text);
    if (!t) {
      t = tex(lcdCanvas(text));
      this.lcdTex.set(text, t);
    }
    return t;
  }
  update(o: { t: number; scan?: number; lid?: number; lcd?: string; lcdOn?: number; start?: number; out?: number; glass?: number }) {
    const { W, GX, GW, GZ } = Copier;
    const scan = o.scan ?? -1;
    const on = scan >= 0 && scan <= 1;
    const x = lerp(GX - GW / 2 - 0.01, GX + GW / 2 + 0.01, clamp01(scan));
    this.bar.visible = on;
    this.barGlow.visible = on;
    this.bar.position.x = x;
    this.barGlow.position.x = x;
    this.barLight.position.set(x, Copier.H - 0.03, GZ);
    this.barLight.intensity = on ? 0.04 : 0;
    this.glassMat.opacity = o.glass ?? 0.82;
    this.glassMat.envMapIntensity = (o.glass ?? 0.82) > 0.5 ? 0.6 : 0.05;
    // the under-glass view: the inner seam would block the camera inside the body
    for (const m of this.shellParts) m.visible = (o.glass ?? 0.82) > 0.5;
    this.lid.rotation.x = -(o.lid ?? 0) * 1.25;
    const m = this.lcdMat;
    m.map = this.lcdFor(o.lcd ?? SHARED.copier.left);
    m.color.setScalar(0.25 + 1.6 * (o.lcdOn ?? 1));
    m.needsUpdate = true;
    this.startMat.emissiveIntensity = 0.15 + 2.5 * (o.start ?? 0);
    const out = o.out ?? 0;
    this.sheet.visible = out > 0.001 && out < 1;
    const u = smooth(out);
    this.sheet.position.set(-W / 2 - 0.02 - u * 0.25, 0.205 - u * u * 0.03, 0);
    this.sheet.rotation.z = -0.12 * u;
  }
  glassWorld(u: number, v: number, out = new THREE.Vector3()) {
    out.set(Copier.GX + (u - 0.5) * Copier.GW, this.glassY, Copier.GZ + (v - 0.5) * Copier.GD);
    return this.group.localToWorld(out);
  }
  slotWorld(out = new THREE.Vector3()) {
    this.slot.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(this.slot.matrixWorld);
  }
  lcdWorld(out = new THREE.Vector3()) {
    this.lcd.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(this.lcd.matrixWorld);
  }
}

// ================================================================ the cassette deck
/**
 * THE DECK'S KEYS (sweep 10 round 3, critic 3's AAA gap 2: five untextured white boxes). Moulded cream plastic: a
 * rounded bevel (`bevel` m), a shallow finger dish in the top (`dish`: its depth as a share of the bump, and how dark
 * its floor reads), grime in the edges and a fine mould speckle (`grime`, `speck`), the sides in the same plastic a
 * shade darker (`side`), the printed legends with a soft shade at the foot of the face (no trim strip: the deck's top
 * rounds off 1 cm in front of the keys, so a strip there would float). `on` false = the plain boxes (`&deckkeys=0`).
 */
export const KEY_LOOK = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('deckkeys') === '0'),
  bevel: 0.0016,
  top: '#C8C0AE',
  side: '#AFA796',
  rough: 0.42,
  dish: { bump: 0.0009, shade: 0.12 },
  grime: 0.16,
  speck: 0.08,
};

/** a key's top: cream plastic, the dish's floor a touch darker toward the front, grime in the edges, speckle (and a
 *  second canvas: the bump, the dish as a hollow) */
function keyTopCanvases(i: number) {
  const W = 128, H = 176;
  const c = mkCanvas(W, H), b = mkCanvas(W, H);
  const g = c.getContext('2d')!, gb = b.getContext('2d')!;
  g.fillStyle = KEY_LOOK.top;
  g.fillRect(0, 0, W, H);
  // the dish: an ellipse a little toward the front (canvas y down = toward the front of the key)
  const dg = g.createRadialGradient(W / 2, H * 0.56, 4, W / 2, H * 0.56, W * 0.48);
  dg.addColorStop(0, `rgba(60,50,40,${KEY_LOOK.dish.shade})`);
  dg.addColorStop(1, 'rgba(60,50,40,0)');
  g.fillStyle = dg;
  g.fillRect(0, 0, W, H);
  // grime in the edges (fingers never reach them)
  const edge = (x0: number, y0: number, x1: number, y1: number) => {
    const eg = g.createLinearGradient(x0, y0, x1, y1);
    eg.addColorStop(0, `rgba(70,58,44,${KEY_LOOK.grime})`);
    eg.addColorStop(1, 'rgba(70,58,44,0)');
    g.fillStyle = eg;
    g.fillRect(0, 0, W, H);
  };
  edge(0, 0, 10, 0);
  edge(W, 0, W - 10, 0);
  edge(0, 0, 0, 12);
  edge(0, H, 0, H - 8);
  // mould speckle
  for (let k = 0; k < 900; k++) {
    const x = hash(i * 7919 + k * 3.1) * W, y = hash(i * 104729 + k * 5.7) * H, a = KEY_LOOK.speck * hash(k * 1.37 + i);
    g.fillStyle = hash(k * 2.9 + i) > 0.5 ? `rgba(255,255,255,${a})` : `rgba(40,32,24,${a})`;
    g.fillRect(x, y, 1, 1);
  }
  // the bump: flat grey, the dish lower (darker) in its middle
  gb.fillStyle = '#808080';
  gb.fillRect(0, 0, W, H);
  const bg = gb.createRadialGradient(W / 2, H * 0.56, 2, W / 2, H * 0.56, W * 0.46);
  bg.addColorStop(0, '#3A3A3A');
  bg.addColorStop(1, '#808080');
  gb.fillStyle = bg;
  gb.fillRect(0, 0, W, H);
  return { c, b };
}

/** the legend face with a soft shade at its foot (where it meets the deck) and a lighter lip at its top edge */
function keyFaceCanvas(label: string, i: number) {
  const c = keyIcon(label, i);
  const g = c.getContext('2d')!;
  const W = c.width, H = c.height;
  const lip = g.createLinearGradient(0, 0, 0, 10);
  lip.addColorStop(0, 'rgba(255,255,255,0.22)');
  lip.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = lip;
  g.fillRect(0, 0, W, 10);
  const foot = g.createLinearGradient(0, H, 0, H - 18);
  foot.addColorStop(0, 'rgba(50,40,30,0.28)');
  foot.addColorStop(1, 'rgba(50,40,30,0)');
  g.fillStyle = foot;
  g.fillRect(0, H - 18, W, 18);
  return c;
}

function keyIcon(label: string, i: number) {
  const c = mkCanvas(128, 160);
  const g = c.getContext('2d')!;
  g.fillStyle = '#C9C6BE';
  g.fillRect(0, 0, 128, 160);
  g.fillStyle = i === 0 ? FT.gap : '#1A1B1D';
  // the icon
  g.save();
  g.translate(64, 62);
  g.beginPath();
  if (i === 0) g.arc(0, 0, 18, 0, Math.PI * 2);
  else if (i === 1) {
    g.moveTo(-14, -20);
    g.lineTo(20, 0);
    g.lineTo(-14, 20);
  } else if (i === 2) {
    g.moveTo(2, -18);
    g.lineTo(-24, 0);
    g.lineTo(2, 18);
    g.moveTo(26, -18);
    g.lineTo(0, 0);
    g.lineTo(26, 18);
  } else if (i === 3) {
    g.moveTo(-2, -18);
    g.lineTo(24, 0);
    g.lineTo(-2, 18);
    g.moveTo(-26, -18);
    g.lineTo(0, 0);
    g.lineTo(-26, 18);
  } else g.rect(-17, -17, 34, 34);
  g.fill();
  g.restore();
  g.fillStyle = '#1A1B1D';
  const r = fitText(g, label, { x: 6, y: 104, w: 116, h: 46 }, { id: `try/chorus/key-${i}`, family: 'Inter Tight', weight: 800, maxSize: 32, minSize: 10, upper: true, align: 'center', valign: 'middle' });
  drawFitted(g, r);
  return c;
}

function cassetteLabel() {
  const c = mkCanvas(640, 200);
  const g = c.getContext('2d')!;
  g.fillStyle = '#F2EEE2';
  g.fillRect(0, 0, 640, 200);
  g.fillStyle = FT.gap;
  g.fillRect(0, 0, 640, 26);
  // (the words kept above the tape's hubs, which stand over the label's lower third: they covered the second row)
  g.fillRect(0, 126, 640, 74);
  g.fillStyle = FT.ink;
  const r = fitText(g, CHORUS_KIT.cassette.label, { x: 20, y: 28, w: 600, h: 54 }, { id: 'try/chorus/cassette-label', family: 'Fraunces', weight: 700, italic: true, maxSize: 54, minSize: 16, align: 'left', valign: 'middle' });
  drawFitted(g, r);
  const r2 = fitText(g, CHORUS_KIT.cassette.labelSub, { x: 20, y: 84, w: 600, h: 40 }, { id: 'try/chorus/cassette-sub', family: 'Martian Mono', weight: 500, maxSize: 32, minSize: 10, upper: true, align: 'left', valign: 'middle' });
  drawFitted(g, r2);
  return c;
}

const TAPE_INK = '#F4F2EC';
function tapeCanvas(text: string) {
  const W = 880, H = 400;
  const c = mkCanvas(W, H);
  const g = c.getContext('2d')!;
  gafferStrip(g, W / 2, H / 2, W * 0.97, H * 0.92, 0, 21);
  // a deeper black under the words (the strip's sheen read grey under the lamp), on the cloth only
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(0,0,0,0.6)';
  g.fillRect(0, 0, W, H);
  g.restore();
  // white paint marker on black cloth tape (sweep 8: red marker on it read pink on grey under the lamp)
  g.save();
  g.fillStyle = TAPE_INK;
  g.globalAlpha = 0.96;
  g.translate(W / 2, H / 2 + 6);
  g.rotate(-0.04);
  const r = fitText(g, text, { x: -W * 0.24, y: -H * 0.36, w: W * 0.48, h: H * 0.72 }, { id: 'try/chorus/tape', family: 'Big Shoulders Display', weight: 800, maxSize: 130, minSize: 30, upper: true, align: 'center', valign: 'middle', padding: 2 });
  drawFitted(g, r);
  g.globalAlpha = 0.25;
  g.translate(1.5, 1);
  drawFitted(g, r);
  g.restore();
  return c;
}

function stickerCanvas() {
  const W = 512, H = 400;
  const c = mkCanvas(W, H);
  const g = c.getContext('2d')!;
  // die-cut white border, a yellow-red sticker
  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };
  rr(4, 4, W - 8, H - 8, 40);
  g.fillStyle = '#FFFFFF';
  g.fill();
  rr(22, 22, W - 44, H - 44, 28);
  g.fillStyle = '#F2C230';
  g.fill();
  g.fillStyle = FT.ink;
  const r1 = fitText(g, CHORUS_KIT.sticker.head, { x: 40, y: 36, w: W - 80, h: 110 }, { id: 'try/chorus/sticker-head', family: 'Big Shoulders Display', weight: 900, maxSize: 90, minSize: 24, upper: true, align: 'center', valign: 'middle' });
  drawFitted(g, r1);
  // its own little counter
  g.fillStyle = FT.ink;
  rr(70, 160, W - 140, 120, 14);
  g.fill();
  g.fillStyle = '#FFFFFF';
  const r2 = fitText(g, CHORUS_KIT.sticker.counter, { x: 84, y: 172, w: W - 168, h: 96 }, { id: 'try/chorus/sticker-counter', family: 'Martian Mono', weight: 700, maxSize: 64, minSize: 18, upper: true, align: 'center', valign: 'middle' });
  drawFitted(g, r2);
  g.fillStyle = FT.ink;
  const r3 = fitText(g, CHORUS_KIT.sticker.foot, { x: 40, y: 290, w: W - 80, h: 70 }, { id: 'try/chorus/sticker-foot', family: 'Inter Tight', weight: 800, maxSize: 40, minSize: 12, upper: true, align: 'center', valign: 'middle' });
  drawFitted(g, r3);
  return c;
}

/** the SECOND-CHANCE PLAN sticker on the deck's face: its width (m), centre (share of the deck's width from its centre),
 *  how far it stands proud of the face (m: in front of the cassette window's glass) */
const STICKER = { w: 0.086, x: -0.3, lift: 0.006 };

export class CassetteDeck {
  static W = 0.34;
  static H = 0.11;
  static D = 0.2;
  group = new THREE.Group();
  private keys: THREE.Mesh[] = [];
  private reels: THREE.Group[] = [];
  private tape!: THREE.Mesh;
  private sticker!: THREE.Mesh;
  private stickerHome = new THREE.Vector3();
  private anchors: Record<string, THREE.Object3D> = {};
  static async create(cin: Cinema, _o: { env?: THREE.Texture } = {}) {
    await chorusReady();
    const k = new CassetteDeck();
    const { W, H, D } = CassetteDeck;
    const body = stdMat(cin, { color: '#1C1D20', roughness: 0.5, metalness: 0.1, env: 0.35 });
    const metal = stdMat(cin, { color: '#A8ADB3', roughness: 0.3, metalness: 1, env: 0.9 });
    const box = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 4, 0.01), body);
    box.position.y = H / 2;
    k.group.add(box);
    // a brushed metal face plate
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.96, H * 0.8), metal);
    face.position.set(0, H * 0.46, D / 2 + 0.0008);
    k.group.add(face);
    // the speaker grille (left)
    const grill = mkCanvas(256, 256);
    const gg = grill.getContext('2d')!;
    gg.fillStyle = '#2A2C2F';
    gg.fillRect(0, 0, 256, 256);
    gg.fillStyle = '#060606';
    for (let y = 10; y < 256; y += 14) for (let x = (y / 14) % 2 ? 17 : 10; x < 256; x += 14) {
      gg.beginPath();
      gg.arc(x, y, 4, 0, Math.PI * 2);
      gg.fill();
    }
    const grillM = new THREE.Mesh(new THREE.CircleGeometry(H * 0.32, 40), stdMat(cin, { map: tex(grill), roughness: 0.6, metalness: 0.4, env: 0.3 }));
    grillM.position.set(-W * 0.33, H * 0.46, D / 2 + 0.0015);
    k.group.add(grillM);
    // the cassette window
    const win = new THREE.Group();
    win.position.set(W * 0.08, H * 0.46, D / 2 + 0.001);
    k.group.add(win);
    const well = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.07), stdMat(cin, { color: '#08080A', roughness: 0.9 }));
    win.add(well);
    const shell = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.062), stdMat(cin, { color: '#3A3530', roughness: 0.4, transparent: true, opacity: 0.9 }));
    shell.position.z = 0.001;
    win.add(shell);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.031), stdMat(cin, { map: tex(cassetteLabel()), roughness: 0.8 }));
    label.position.set(0, 0.013, 0.0016);
    win.add(label);
    for (let s = -1; s <= 1; s += 2) {
      const reel = new THREE.Group();
      reel.position.set(s * 0.032, -0.008, 0.0018);
      const wound = new THREE.Mesh(new THREE.CircleGeometry(s < 0 ? 0.017 : 0.011, 32), stdMat(cin, { color: '#3B2416', roughness: 0.4, env: 0.3 }));
      const hub = new THREE.Mesh(new THREE.RingGeometry(0.003, 0.0065, 6), stdMat(cin, { color: '#EDE9DF', roughness: 0.5 }));
      hub.position.z = 0.0004;
      reel.add(wound, hub);
      for (let j = 0; j < 6; j++) {
        const tooth = new THREE.Mesh(new THREE.PlaneGeometry(0.0012, 0.0026), stdMat(cin, { color: '#EDE9DF' }));
        tooth.position.set(Math.cos((j * Math.PI) / 3) * 0.0028, Math.sin((j * Math.PI) / 3) * 0.0028, 0.0006);
        tooth.rotation.z = (j * Math.PI) / 3;
        reel.add(tooth);
      }
      win.add(reel);
      k.reels.push(reel);
    }
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.07), new THREE.MeshPhysicalMaterial({ color: '#202428', transparent: true, opacity: 0.18, roughness: 0.05, envMap: cin.envMap, envMapIntensity: 0.8, clearcoat: 1 }));
    glass.position.z = 0.004;
    win.add(glass);
    k.anchors.window = win;
    // the piano keys along the top front edge
    const keys = CHORUS_KIT.cassette.keys;
    const kw = 0.036;
    const kx0 = W * 0.08 - ((keys.length - 1) * (kw + 0.004)) / 2;
    const KL = KEY_LOOK;
    const keySide = KL.on ? stdMat(cin, { color: KL.side, roughness: KL.rough + 0.08, env: 0.25 }) : body;
    keys.forEach((lab, i) => {
      let mats: THREE.Material[];
      if (KL.on) {
        const tc = keyTopCanvases(i);
        const top = stdMat(cin, { map: tex(tc.c), bumpMap: tex(tc.b, false), bumpScale: KL.dish.bump * 1000, roughness: KL.rough, env: 0.35 });
        mats = [keySide, keySide, top, keySide, stdMat(cin, { map: tex(keyFaceCanvas(lab, i)), roughness: KL.rough + 0.03, env: 0.25 }), keySide];
      } else mats = [body, body, stdMat(cin, { color: '#C9C6BE', roughness: 0.4, env: 0.3 }), body, stdMat(cin, { map: tex(keyIcon(lab, i)), roughness: 0.45, env: 0.25 }), body];
      const key = new THREE.Mesh(KL.on ? new RoundedBoxGeometry(kw, 0.014, 0.05, 3, KL.bevel) : new THREE.BoxGeometry(kw, 0.014, 0.05), mats);
      key.castShadow = key.receiveShadow = KL.on;
      key.position.set(kx0 + i * (kw + 0.004), H + 0.007, D / 2 - 0.03);
      k.group.add(key);
      k.keys.push(key);
    });
    // the gaffer tape over REW (index 2): a strip across the key's top, draped down both its sides and pressed
    // onto the neighbours' shoulders, so the key can't go down
    const rew = k.keys[2];
    const TL = 0.075, TWd = 0.034;
    const tg = new THREE.PlaneGeometry(TL, TWd, 40, 4);
    tg.rotateX(-Math.PI / 2);
    const tp = tg.attributes.position as THREE.BufferAttribute;
    const half = kw / 2 + 0.0008;
    for (let i = 0; i < tp.count; i++) {
      const x = tp.getX(i);
      const z = tp.getZ(i);
      const ax = Math.abs(x);
      let px = x, py = 0.0079;
      if (ax > half) {
        // round the key's edge and down its side, then out across the neighbour's top (the gap is 4 mm)
        const over = ax - half;
        const down = Math.min(over, 0.006);
        py = 0.0079 - down;
        px = Math.sign(x) * (half + Math.max(0, over - 0.006) * 0.9 + 0.0004);
        if (over > 0.006) py = 0.0079 - 0.006 + 0.0002;
      }
      py += 0.00025 * Math.abs(Math.sin(x * 900 + z * 300) * Math.sin(z * 200)); // wrinkles lift, never sink into the key
      tp.setXYZ(i, px, py, z);
    }
    tg.computeVertexNormals();
    k.tape = new THREE.Mesh(tg, stdMat(cin, { map: tex(tapeCanvas(CHORUS_KIT.cassette.tape)), roughness: 0.72, metalness: 0, alphaTest: 0.4, side: THREE.DoubleSide, env: 0.06 }));
    k.tape.position.copy(rew.position);
    k.tape.rotation.y = 0.05;
    k.group.add(k.tape);
    k.anchors.rew = rew;
    const keysA = new THREE.Object3D();
    keysA.position.set(W * 0.08, H + 0.01, D / 2 - 0.03);
    k.group.add(keysA);
    k.anchors.keys = keysA;
    // the sticker (front left, over the grille, clear of the cassette window so its TRY 1 OF 1 and ALSO ONLY GETS
    // ONE SHOT read whole; stuck proud of everything on the face)
    const sc = stickerCanvas();
    k.sticker = new THREE.Mesh(new THREE.PlaneGeometry(STICKER.w, (STICKER.w * sc.height) / sc.width), stdMat(cin, { map: tex(sc), transparent: true, alphaTest: 0.5, roughness: 0.25, env: 0.35 }));
    k.stickerHome.set(STICKER.x * W, H * 0.5, D / 2 + STICKER.lift);
    k.sticker.position.copy(k.stickerHome);
    k.sticker.rotation.z = 0.12;
    k.group.add(k.sticker);
    k.anchors.sticker = k.sticker;
    // where the sticker lands: a still point for cameras (the sticker itself flies in from 20 cm out on its slap)
    const rest = new THREE.Object3D();
    rest.position.copy(k.stickerHome);
    k.group.add(rest);
    k.anchors.stickerRest = rest;
    return k;
  }
  update(o: { t: number; play?: number; rewind?: number; sticker?: number; tape?: number }) {
    const play = o.play ?? 0;
    this.reels.forEach((r, i) => (r.rotation.z = -o.t * 3.2 * play * (i ? 1.4 : 1)));
    // the REW key strains against its tape: a tiny press, a shiver
    const rw = o.rewind ?? 0;
    const rew = this.keys[2];
    rew.position.y = CassetteDeck.H + 0.007 - 0.0016 * rw + 0.0003 * Math.sin(o.t * 90) * rw;
    this.tape.position.y = rew.position.y;
    this.tape.scale.set(1 + 0.03 * rw, 1, 1);
    this.tape.visible = (o.tape ?? 1) > 0.01;
    // the sticker slaps on from the camera side
    const at = o.sticker ?? -Infinity;
    const u = seg(o.t, at - 0.12, at);
    this.sticker.visible = o.t >= at - 0.12;
    const fly = 1 - u;
    this.sticker.position.set(this.stickerHome.x, this.stickerHome.y + fly * 0.02, this.stickerHome.z + fly * fly * 0.2);
    const sk = o.t - at;
    this.sticker.rotation.set(fly * 0.5, fly * -0.3, 0.12 + (sk > 0 ? 0.04 * Math.exp(-sk * 14) * Math.sin(sk * 40) : fly * 0.4));
  }
  anchor(name: 'rew' | 'sticker' | 'stickerRest' | 'window' | 'keys', out = new THREE.Vector3()) {
    const a = this.anchors[name];
    a.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(a.matrixWorld);
  }
}

// ================================================================ the pile
const pileTone = new THREE.Color();
/**
 * Sweep 10, round 3 (critic 3's defect 5): every sheet in a pile carried the copy's print with its dark copier border,
 * so wherever a lower sheet stuck out, a black sliver showed: the piles' edges read as ragged black-and-white blocks
 * (43.8-45.6, 90.2-92.0, the final's desk). Now only the TOP sheet shows the print; the sheets under it show plain
 * paper where they stick out, each a slightly different tone, so the fan reads as separate sheets.
 * Before frame: `&pilepaper=0`.
 */
export const PILE_LOOK = {
  /** false = the print on every sheet (`&pilepaper=0`) */
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('pilepaper') === '0'),
  /** the plain sheets' paper, and how far their tone varies sheet to sheet (0 = all the same) */
  paper: '#EFEDE6',
  tone: 0.16,
};
export class CopyPile {
  group = new THREE.Group();
  /** the top sheet's print (PILE_LOOK) */
  private topSheet: THREE.Mesh | null = null;
  private inst!: THREE.InstancedMesh;
  private flying!: THREE.Mesh;
  private max = 200;
  private w = 0.21;
  private h = 0.297;
  private seed = 1;
  private shadow!: THREE.Mesh;
  static async create(cin: Cinema, o: { max?: number; w?: number; h?: number; art?: HTMLCanvasElement; seed?: number } = {}) {
    await chorusReady();
    const p = new CopyPile();
    p.max = o.max ?? 200;
    p.w = o.w ?? 0.21;
    p.h = o.h ?? 0.297;
    p.seed = o.seed ?? 1;
    const map = o.art ? tex(o.art) : null;
    const geo = new THREE.BoxGeometry(p.w, 0.0005, p.h);
    const side = stdMat(cin, { color: '#E9E7E0', roughness: 0.95 });
    const top = PILE_LOOK.on ? stdMat(cin, { color: PILE_LOOK.paper, roughness: 0.92 }) : stdMat(cin, { color: '#FFFFFF', map: map ?? undefined, roughness: 0.9 });
    p.inst = new THREE.InstancedMesh(geo, [side, side, top, side, side, side], p.max);
    p.inst.count = 0;
    p.group.add(p.inst);
    const fg = new THREE.PlaneGeometry(p.w, p.h);
    fg.rotateX(-Math.PI / 2);
    if (PILE_LOOK.on) {
      p.topSheet = new THREE.Mesh(fg, stdMat(cin, { color: '#FFFFFF', map: map ?? undefined, roughness: 0.9 }));
      p.topSheet.visible = false;
      p.group.add(p.topSheet);
    }
    p.flying = new THREE.Mesh(fg, stdMat(cin, { color: '#FFFFFF', map: map ?? undefined, roughness: 0.9, side: THREE.DoubleSide }));
    p.group.add(p.flying);
    p.shadow = contactShadow(p.w, p.h, 0.5);
    p.group.add(p.shadow);
    return p;
  }
  update(o: { count: number; from?: THREE.Vector3 }) {
    const n = Math.min(this.max, Math.floor(o.count));
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const h1 = hash(this.seed * 13.1 + i * 1.71), h2 = hash(this.seed * 7.7 + i * 2.93), h3 = hash(this.seed * 3.3 + i * 0.37);
      // a messy stack: drift grows with height (copies landing anyhow)
      const mess = 0.004 + Math.min(0.03, i * 0.0002);
      pos.set((h1 - 0.5) * mess * 2, 0.00025 + i * 0.00055, (h2 - 0.5) * mess * 2);
      e.set(0, (h3 - 0.5) * 0.25, 0);
      q.setFromEuler(e);
      m.compose(pos, q, one);
      this.inst.setMatrixAt(i, m);
      if (this.topSheet) {
        // each plain sheet its own tone; the print lies on the top one
        this.inst.setColorAt(i, pileTone.setScalar(1 - PILE_LOOK.tone * hash(this.seed * 5.3 + i * 0.91)));
        if (i === n - 1) {
          this.topSheet.position.set(pos.x, pos.y + 0.0003, pos.z);
          this.topSheet.quaternion.copy(q);
        }
      }
    }
    if (this.topSheet) {
      this.topSheet.visible = n > 0;
      if (this.inst.instanceColor) this.inst.instanceColor.needsUpdate = true;
    }
    this.inst.count = n;
    this.inst.instanceMatrix.needsUpdate = true;
    // the sheet in flight lands on top
    const f = o.count - Math.floor(o.count);
    const flying = n < this.max && o.count > 0 && f > 0.001;
    this.flying.visible = flying;
    if (flying && o.from) {
      const top = new THREE.Vector3(0, 0.0003 + n * 0.00055, 0);
      const from = this.group.worldToLocal(o.from.clone());
      const u = f;
      this.flying.position.set(lerp(from.x, top.x, u), lerp(from.y, top.y, u) + Math.sin(u * Math.PI) * 0.05, lerp(from.z, top.z, u));
      this.flying.rotation.set(Math.sin(u * Math.PI) * 0.25, (hash(n * 1.3) - 0.5) * 0.5 * u, -0.15 * (1 - u));
    }
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = n > 0 ? 0.55 : 0;
  }
}

// ================================================================ the zine caption (HUD)
/** a typed strip of paper taped on (zine-native caption); design px; returns its box */
/**
 * How a typed strip arrives and leaves (sweep 10 round 6, critic 4's defect 7; before: `&capdrop=0`). The strips are
 * paper everywhere else, but `a` used to be an opacity, so for about 0.3 s each one was a see-through grey box with the
 * copier's lid or the wall showing through its words (44.3-44.7, 90.6-91.0, and every other strip's first frames). Now
 * a strip is opaque from its first frame and `a` is how far it has been laid down: it starts a little above the
 * picture (bigger, higher, turned, its shadow soft and far) and settles flat; a strip that leaves lifts the same way.
 */
export const CAP_DROP = {
  /** false = the fade (`&capdrop=0`) */
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('capdrop') === '0'),
  /** at the top of the drop: how much bigger (x), how far up (design px), how much more turned (rad) */
  lift: 0.07,
  rise: 22,
  turn: 0.022,
  /** the shadow at the top of the drop: more blur and a longer fall (design px), and how much fainter (0..1) */
  blur: 22,
  fall: 16,
  faint: 0.4,
};

export function drawZineCaption(cin: Cinema, text: string, o: { id: string; x?: number; y?: number; w?: number; a?: number; size?: number; rot?: number }) {
  const a = o.a ?? 1;
  if (a <= 0.001) return null;
  const c = cin.hud;
  const W = cin.W, H = cin.H;
  const port = cin.portrait;
  const w = (o.w ?? (port ? 0.86 : 0.5)) * W;
  const size = o.size ?? (port ? 40 : 34);
  const cx = (o.x ?? 0.5) * W;
  const cy = (o.y ?? 0.88) * H;
  // CAP_DROP: k = how far above the picture the strip still is (1 = just let go, 0 = flat); ink = its opacity
  const k = CAP_DROP.on ? 1 - a : 0;
  const ink = CAP_DROP.on ? 1 : a;
  c.save();
  c.globalAlpha = ink;
  c.translate(cx, cy - CAP_DROP.rise * k);
  c.rotate((o.rot ?? -0.012) - CAP_DROP.turn * k);
  c.scale(1 + CAP_DROP.lift * k, 1 + CAP_DROP.lift * k);
  // measure lines first
  const r = fitText(c, text, { x: -w / 2 + size * 0.6, y: -size * 3, w: w - size * 1.2, h: size * 6 }, { id: o.id, family: 'Martian Mono', weight: 500, maxSize: size, minSize: size * 0.55, upper: true, align: 'left', valign: 'middle', lineHeight: 1.25, maxLines: port ? 4 : 3, padding: 2 });
  const lh = r.size * 1.25;
  const hBox = r.lines.length * lh + size * 0.9;
  // the strip: copy paper, a hard xerox edge
  c.fillStyle = '#F4F2EC';
  c.shadowColor = `rgba(0,0,0,${(0.35 * (1 - CAP_DROP.faint * k)).toFixed(3)})`;
  c.shadowBlur = 10 + CAP_DROP.blur * k;
  c.shadowOffsetY = 3 + CAP_DROP.fall * k;
  c.fillRect(-w / 2, -hBox / 2, w, hBox);
  c.shadowColor = 'transparent';
  c.strokeStyle = 'rgba(14,14,16,0.85)';
  c.lineWidth = 2;
  c.strokeRect(-w / 2 + 4, -hBox / 2 + 4, w - 8, hBox - 8);
  // lay the lines into the strip (re-fit inside the real strip height)
  const r2 = fitText(c, text, { x: -w / 2 + size * 0.6, y: -hBox / 2 + size * 0.45, w: w - size * 1.2, h: hBox - size * 0.9 }, { id: o.id, family: 'Martian Mono', weight: 500, maxSize: r.size, minSize: size * 0.5, upper: true, align: 'left', valign: 'middle', lineHeight: 1.25, padding: 1 });
  c.fillStyle = FT.toner;
  drawFitted(c, r2);
  // a tab of gaffer tape at the left end
  c.globalAlpha = ink * 0.92;
  c.fillStyle = '#B4B6B8';
  c.save();
  c.translate(-w / 2 + 6, -hBox / 2 + 6);
  c.rotate(-0.5);
  c.fillRect(-size * 0.9, -size * 0.35, size * 1.8, size * 0.7);
  c.restore();
  c.restore();
  return { x: cx - w / 2, y: cy - hBox / 2, w, h: hBox };
}
