import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { SectionCtx } from '../../../song.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { seg, smooth, clamp01, hit } from '../../../kit/anim.ts';
import { ZineSheet, RansomWord, StampMark, Stamper, xerox, zineArt, contactShadow, chorusTimes } from '../../../heroes/ft-chorus.ts';
import { ftRedLine, PAGE } from '../../../heroes/ft-page.ts';
import { FtGap } from '../../../heroes/ft-gap.ts';
import { FT } from '../palette.ts';
import { SHARED, CHORUS_KIT, FINAL } from '../copy.ts';
import { ChorusSet, PLACE } from './ch1-set.ts';
import { aPageArt } from './a-pages.ts';
import { v2PageArt } from './v2-pages.ts';
import { drawPoster } from './final-poster.ts';
import { drawSign, rng, canvas, texOf } from './br-art.ts';

/**
 * THE FINAL'S SET (builder E): B's chorus desk (ch1-set.ts: A's walnut desk and pad, the two copiers, the
 * cassette deck, the pile, the zine page, both TRIES counters, THE GAP across the desk) plus what the final
 * adds:
 *   - the poster on the copier's glass (the scan) and its photocopy (the zine page): red prints as black toner
 *   - REWIND: the film's own pages, photocopied, slapped straight down every two beats in reverse (REWIND_ART:
 *     the bridge's lock, v3's 2026 clipping, the lost probes, A's V1 page), and the gaffer tape that stops it
 *     (NO REWIND)
 *   - the AI: a blue light that crosses the desk; THE GAP standing up off the desk as a red line it passes
 *   - the hook and the NOBODY stamps on the AFTER side; the end card on the pad, with the counters on it
 * World: metres, desk top y = 0, THE GAP along z at x = 0 (BEFORE −x). Pose everything from final.ts.
 */

/** F3 REWIND: the pages that land, in landing order (back through the film: the bridge's lock, v3's 2026 clipping, C's
 *  v2 page with the lost probes, A's v1 page). Also drawn: 'poster', 'alch' (the bridge's alchemist), 'odds' (v3),
 *  'pre' (A's pre page). It was all eight, one a beat: a page every 0.37 s (review-c: busy, at the flash limit). */
const REWIND_ART: readonly ('poster' | 'alch' | 'lock' | 'clip' | 'odds' | 'v2' | 'pre' | 'v1')[] = ['lock', 'clip', 'v2', 'v1'];
/** F3: a page's slap: it drops this far (m) straight onto the stack over `dur` s, turning the last `rot` rad to its
 *  rest. (It swung in from 8 cm up and to the left with a 0.6 rad turn over 0.12 s: a blurred sweep through the
 *  frame's top left on every beat.) */
const REWIND_SLAP = { drop: 0.035, dur: 0.1, rot: 0.06 };
/** F3: how the slapped pages lie on the stack: `gap` = each page's height over the one under it (m), `cockle` = their
 *  ripple (ZineSheet's, 1 = up to 1.6 mm crest to trough), `curl` = their corners' lift. Keep 1.6 mm × cockle (plus the
 *  corners' curl, 1 cm × curl) under gap: at 0.6 mm with the full ripple and curl 0.1, the page underneath came up
 *  through the one just slapped on it in patches (the lock's title and padlock through the 2026 clipping, 153.6 s;
 *  sweep 7) */
const REWIND_STACK = { gap: 0.0008, cockle: 0.3, curl: 0 };

/** F3's rewind gag on the chorus set (sweep 10 round 8, fifth stretch; critic 8's AAA gap 2): the stack lies on the
 *  walnut beside the cassette deck, in front of the left copier, and F3 looks past the deck's taped REW key (held down,
 *  straining) to the pages flicking back onto it; no on-screen REWIND readout. false = the old top-down stack in front
 *  of the copier with the readout (`&rewindset=0`) */
export const REWIND_SET = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('rewindset') === '0'),
  stack: new THREE.Vector3(-0.74, 0, 0.5),
};

/** F3's pages as paper under the desk lamp (sweep 10 round 8, sixth stretch; the fifth stretch's note "the pages read
 *  slightly flat white on the lit walnut"): the sheets' albedo a warm paper white under the read-along card's
 *  (`white` x `warm`), so the lamp's falloff across them shows instead of clipping; each sheet a `step` darker per page
 *  landed on it (up to `steps`), so the lower sheets' edges read under the top one. false = the old white sheets
 *  (`&rewindpaper=0`). Only with the rewind set: `&rewindset=0` keeps the old void shot's white sheets exactly */
export const REWIND_PAPER = {
  on: REWIND_SET.on && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('rewindpaper') === '0'),
  white: 0.86,
  warm: [1.0, 0.91, 0.77] as const,
  step: 0.08,
  steps: 2,
};

/** where the final's own things sit (world, metres) */
/** the final's big NOBODY on the photocopied poster (m) */
const STAMP_AFTER_W = 0.15;
export const FPLACE = {
  /** the rewind stack (before the line, in front of the left copier) */
  stack: REWIND_SET.on ? REWIND_SET.stack.clone() : new THREE.Vector3(-0.44, 0, 0.84),
  /** the AI's path across the desk: from the pile to past the right counter, far enough in front of the counters that
   *  its glow (0.12 m) never touches their faces */
  aiFrom: new THREE.Vector3(-0.95, 0.055, 0.84),
  aiTo: new THREE.Vector3(0.32, 0.055, 0.8),
  /** THE GAP standing up off the desk beside the AI's path */
  post: new THREE.Vector3(0, 0, 0.86),
  /** the AFTER side's hook and stamp (in front of the right counter; HOOK_AFTER has the hook's size and its 9:16 place) */
  hookAfter: new THREE.Vector3(0.134, 0, 0.73),
  stampAfter: new THREE.Vector3(0.24, 0, 0.47),
};

/**
 * The AFTER side's ransom FIRST TRY! (F5/F6, the held "First … try!"): its letter height (m) in 16:9, sized so the whole
 * word fits F5's frame (at 0.045 the Y and ! ran off the right edge); in 9:16 it stacks FIRST over TRY! (`hP`, centred
 * under the lens at `atP`), since one line was twice the narrow frame's width and cut at both edges.
 */
export const HOOK_AFTER = { h: 0.035, hP: 0.042, atP: new THREE.Vector3(0.14, 0, 0.73) };

/** the pad counters' steel for the end card: env reflection strength, a tone multiplier on its colour, and the
 *  least roughness / most metalness it may have */
const PAD_STEEL = { env: 0.14, tone: 0.72, rough: 0.62, metal: 0.6 };

/**
 * The counters on a lamp-lit page (the flood, the end card): their steel rougher and a shade darker, so the lamp's
 * highlight spreads and the left counter's top never blows out. placeOn re-parents both counters to the page's
 * sheet, so this walks the counters themselves.
 */
export function satinCounters(gap: FtGap, cin: Cinema) {
  const seen = new Set<THREE.Material>();
  for (const g of [gap.left.group, gap.right.group]) g.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m || !('envMapIntensity' in m) || seen.has(m)) return;
    seen.add(m);
    // the digit wheels keep the page's bounce (ft-gap.ts): cut to 0.06 with the rest, the digits went black in the
    // intro's opener and on the end card (sweep 7, defect 9)
    if (m.userData.wheels) return;
    if (!m.envMap) m.envMap = cin.envMap;
    const metal = m.metalness > 0.5;
    m.envMapIntensity = metal ? PAD_STEEL.env : 0.06;
    if (metal) {
      m.color.multiplyScalar(PAD_STEEL.tone);
      m.roughnessMap = null;
      m.roughness = Math.max(m.roughness * 0.42, PAD_STEEL.rough);
      m.metalness = Math.min(m.metalness, PAD_STEEL.metal);
    }
    m.needsUpdate = true;
  });
}

const PAPER = '#F4F2EC';
const INK = '#141414';

// ---------------------------------------------------------------- the rewind pages (drawn in ink, then xeroxed)
function page(w = 1240, h = 1754) {
  const { cv, c } = canvas(w, h);
  c.fillStyle = PAPER;
  c.fillRect(0, 0, w, h);
  return { cv, c, w, h };
}
function txt(c: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, h: number, o: { id: string; size: number; family?: string; weight?: number; align?: 'left' | 'center' | 'right'; lines?: number; color?: string }) {
  c.fillStyle = o.color ?? INK;
  drawFitted(c, fitText(c, s, { x, y, w, h }, { id: o.id, family: o.family ?? 'Big Shoulders Display', weight: o.weight ?? 900, maxSize: o.size, minSize: 12, upper: true, align: o.align ?? 'center', valign: 'middle', maxLines: o.lines ?? 3, lineHeight: 1.0, padding: 2 }));
}

function alchPage() {
  const P = page();
  const { c, w, h } = P;
  txt(c, FINAL.rewind.alch.title, 80, 90, w - 160, 220, { id: 'try/final/rw-alch-t', size: 210, lines: 1 });
  // the robed figure: a cut-paper silhouette, hooded, holding tongs to a round vessel with the trefoil
  c.fillStyle = INK;
  c.beginPath();
  c.moveTo(330, 1500);
  c.quadraticCurveTo(300, 1000, 420, 760);
  c.quadraticCurveTo(440, 620, 520, 600);
  c.quadraticCurveTo(600, 560, 640, 640);
  c.quadraticCurveTo(700, 760, 690, 1000);
  c.quadraticCurveTo(720, 1300, 760, 1500);
  c.closePath();
  c.fill();
  c.beginPath();
  c.arc(560, 560, 90, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 16;
  c.strokeStyle = INK;
  c.beginPath();
  c.moveTo(660, 820);
  c.lineTo(850, 900);
  c.stroke();
  c.beginPath();
  c.arc(950, 1060, 190, 0, Math.PI * 2);
  c.lineWidth = 26;
  c.stroke();
  drawSign(c, 'trefoil', 950, 1060, 220);
  for (let k = 0; k < 4; k++) c.fillRect(870 + k * 52, 760 - (k % 2) * 40, 18, 120 + (k % 2) * 40);
  txt(c, FINAL.rewind.alch.sub, 80, 1560, w - 160, 120, { id: 'try/final/rw-alch-s', size: 90, family: 'Martian Mono', weight: 600, lines: 1 });
  return P.cv;
}

function lockPage() {
  const P = page();
  const { c, w } = P;
  txt(c, FINAL.rewind.lock.title, 80, 80, w - 160, 200, { id: 'try/final/rw-lock-t', size: 150, lines: 1 });
  // a padlock: shackle and body
  c.strokeStyle = INK;
  c.lineWidth = 60;
  c.beginPath();
  c.arc(w / 2, 560, 200, Math.PI, 0);
  c.lineTo(w / 2 + 200, 720);
  c.moveTo(w / 2 - 200, 560);
  c.lineTo(w / 2 - 200, 720);
  c.stroke();
  c.fillStyle = INK;
  c.fillRect(w / 2 - 330, 700, 660, 480);
  c.fillStyle = PAPER;
  c.beginPath();
  c.arc(w / 2, 900, 50, 0, Math.PI * 2);
  c.fill();
  c.fillRect(w / 2 - 22, 900, 44, 150);
  SHARED.rules.forEach((r, i) => {
    txt(c, `${i + 1}. ${r}`, 120, 1240 + i * 110, w - 240, 100, { id: `try/final/rw-lock-${i}`, size: 80, family: 'Martian Mono', weight: 600, align: 'left', lines: 1 });
    c.fillStyle = INK;
    c.fillRect(120, 1336 + i * 110, w - 240, 5);
  });
  return P.cv;
}

function clipPage() {
  const P = page();
  const { c, w } = P;
  // a newspaper clipping taped on the page
  c.save();
  c.translate(w / 2, 900);
  c.rotate(-0.04);
  c.fillStyle = '#E9E3D3';
  c.fillRect(-470, -560, 940, 1120);
  c.fillStyle = INK;
  txt(c, FINAL.rewind.clip.head, -430, -530, 860, 200, { id: 'try/final/rw-clip-h', size: 200, family: 'Fraunces', weight: 900, lines: 1 });
  c.fillRect(-430, -320, 860, 8);
  txt(c, FINAL.rewind.clip.body, -430, -290, 860, 520, { id: 'try/final/rw-clip-b', size: 120, family: 'Fraunces', weight: 800, lines: 4 });
  for (let k = 0; k < 9; k++) c.fillRect(-430 + (k % 2) * 450, 260 + Math.floor(k / 2) * 46, 410, 20);
  txt(c, FINAL.rewind.clip.foot, -430, 470, 860, 70, { id: 'try/final/rw-clip-f', size: 60, family: 'Martian Mono', weight: 600, lines: 1 });
  c.restore();
  return P.cv;
}

function oddsPage() {
  const P = page();
  const { c, w } = P;
  txt(c, FINAL.rewind.odds.head, 80, 200, w - 160, 240, { id: 'try/final/rw-odds-h', size: 240, lines: 1 });
  // the brass odometer's wheels as boxes, two rows
  const digits = SHARED.overflow.odds;
  const rows = [digits.slice(0, 10), digits.slice(10)];
  rows.forEach((row, ri) => {
    const n = row.length;
    const bw = (w - 160) / n;
    [...row].forEach((ch, i) => {
      const x = 80 + i * bw, y = 560 + ri * 300;
      c.fillStyle = INK;
      c.fillRect(x + 4, y, bw - 8, 240);
      c.fillStyle = PAPER;
      txt(c, ch, x + 8, y + 10, bw - 16, 220, { id: 'try/final/rw-odds-d', size: 200, lines: 1, color: PAPER });
    });
  });
  txt(c, FINAL.rewind.odds.foot, 80, 1300, w - 160, 260, { id: 'try/final/rw-odds-f', size: 110, lines: 2 });
  return P.cv;
}

/** the gaffer tape with NO REWIND in marker */
function tapeCanvas() {
  const { cv, c } = canvas(1600, 260);
  const r = rng(77);
  // black cloth, white words, as on the chorus's REW key (sweep 8: red on grey read at about 2:1 on the toner-grey stack)
  c.fillStyle = '#17181A';
  c.beginPath();
  c.moveTo(0, 18);
  for (let x = 0; x <= 1600; x += 40) c.lineTo(x, 14 + r() * 10);
  for (let x = 1600; x >= 0; x -= 40) c.lineTo(x, 236 + r() * 12);
  c.closePath();
  c.fill();
  // the cloth weave
  c.globalAlpha = 0.18;
  c.fillStyle = '#3A3D40';
  for (let x = 0; x < 1600; x += 7) c.fillRect(x, 0, 2, 260);
  for (let y = 0; y < 260; y += 7) c.fillRect(0, y, 1600, 1.5);
  c.globalAlpha = 1;
  c.fillStyle = '#F4F2EC';
  drawFitted(c, fitText(c, FINAL.rewind.tape, { x: 80, y: 30, w: 1440, h: 200 }, { id: 'try/final/rw-tape', family: 'Big Shoulders Display', weight: 900, maxSize: 190, minSize: 40, upper: true, tracking: 0.04, align: 'center', valign: 'middle', maxLines: 1 }));
  return cv;
}

// ---------------------------------------------------------------- the set
export interface FinalTimes {
  /** each rewind page lands at these times (film order reversed); the tape lands at tapeT */
  rewindAt: number[];
  tapeT: number;
}

/** THE AI IN THE FINAL (sweep 7: it was a plain blue bloom ball that washed the close shots). A small knot of grown
 *  light, the film's sign for the AI (v2's tangle, the bridge's): glowing filaments branching out from a hot core,
 *  turning slowly, inside a tighter halo. AI_SEED: `r` its radius (m), `n` filaments, `steps` per filament, `gain`
 *  the filaments' brightness, `halo` the glow sprite's size and `haloGain` its brightness, `spin` rad/s */
export const AI_SEED = { r: 0.024, n: 46, steps: 9, gain: 2.4, halo: 0.075, haloGain: 1.5, spin: 0.35 };
/** the AI's halo: a glow sprite whose light dies away smoothly (a gaussian tail). br-world's glowSprite falls linearly
 *  to zero at its rim, which read as a hard-edged blue disc once F4's low lens passed close to the AI (sweep 7) */
function aiHalo(color: THREE.ColorRepresentation, size: number, gain: number) {
  const { cv, c } = canvas(256, 256);
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (let i = 0; i <= 16; i++) {
    const r = i / 16;
    g.addColorStop(r, `rgba(255,255,255,${(Math.exp(-8 * r * r) * (1 - r * r)).toFixed(4)})`);
  }
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  const m = new THREE.SpriteMaterial({ map: texOf(cv, false), color: new THREE.Color(color).multiplyScalar(gain), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const sp = new THREE.Sprite(m);
  sp.scale.setScalar(size);
  return sp;
}
export function aiSeed() {
  const g = new THREE.Group();
  const R = rng(1313);
  const pos: number[] = [], col: number[] = [];
  const base = new THREE.Color(FT.machine);
  for (let i = 0; i < AI_SEED.n; i++) {
    // a filament: from near the core outward, wandering, thinning (dimmer) toward its tip; some fork once
    const d = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
    let p = d.clone().multiplyScalar(AI_SEED.r * 0.12);
    const len = AI_SEED.r * (0.55 + 0.45 * R());
    for (let k = 0; k < AI_SEED.steps; k++) {
      const u = k / AI_SEED.steps;
      d.add(new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.9)).normalize();
      const q = p.clone().addScaledVector(d, len / AI_SEED.steps);
      const b0 = 1 - u, b1 = 1 - (k + 1) / AI_SEED.steps;
      pos.push(p.x, p.y, p.z, q.x, q.y, q.z);
      const c0 = base.clone().lerp(new THREE.Color(1, 1, 1), 0.5 * b0 * b0).multiplyScalar(AI_SEED.gain * (0.25 + b0));
      const c1 = base.clone().lerp(new THREE.Color(1, 1, 1), 0.5 * b1 * b1).multiplyScalar(AI_SEED.gain * (0.25 + b1));
      col.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b);
      if (k === 3 && R() < 0.5) {
        // a fork: a short side branch
        const e = d.clone().add(new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(1.6)).normalize();
        const f = q.clone().addScaledVector(e, len * 0.3);
        pos.push(q.x, q.y, q.z, f.x, f.y, f.z);
        const cf = base.clone().multiplyScalar(AI_SEED.gain * 0.35);
        col.push(c1.r, c1.g, c1.b, cf.r, cf.g, cf.b);
      }
      p = q;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  lines.renderOrder = 10;
  g.add(lines);
  return { group: g, lines };
}

/** F8 and END, 16:9: the lamp's pool on the walnut all round the pad (x the page's DESK_APRON level; ft-page.ts
 *  `deskPoolL`), so the last shot is no longer an island between black sides (sweep 10 round 8, critic 8's AAA gap 3).
 *  It comes on with F8's cut (`lead` before the last tag line: final.ts CUT_LEAD). Before: `&poolwide=0` */
const FINAL_POOL_L = { level: 0.6, lead: 0.08 };

export class FinalSet {
  S!: ChorusSet;
  root = new THREE.Group();
  posterA4!: HTMLCanvasElement;
  rewind: { sheet: ZineSheet; rot: number; off: THREE.Vector2 }[] = [];
  tape!: THREE.Mesh;
  ai = new THREE.Group();
  aiLight!: THREE.PointLight;
  aiGlow!: THREE.Sprite;
  /** the AI's knot of filaments (turned in final.ts) */
  aiSeed!: THREE.Group;
  post!: THREE.Group;
  hookAfter!: RansomWord;
  /** the same hook stacked on two lines, for 9:16 */
  hookAfterP!: RansomWord;
  stampAfter!: StampMark;
  stamperAfter!: Stamper;
  stampPage!: StampMark;
  stamperPage!: Stamper;
  pageGap!: FtGap;

  static async create(ctx: SectionCtx) {
    const cin = ctx.cin;
    const F = new FinalSet();
    // 16:9: the lamp's pool on the walnut round the pad from F8's cut (the last stamp) to the end (FINAL_POOL_L)
    const T = chorusTimes(ctx, 'final');
    const poolFrom = (T.tags[1]?.t0 ?? T.end) - FINAL_POOL_L.lead;
    F.S = await ChorusSet.create(cin, { seed: 3, pileBase: 300, stamps: [0.2], deskPoolL: (t) => (t >= poolFrom ? FINAL_POOL_L.level : 0) });
    F.root.add(F.S.root);
    // the poster on the glass, and its photocopy (red prints as black toner)
    F.posterA4 = drawPoster(1240, 1754, 'a4', { words: 6, seed: 11 });
    F.S.scanPage.setArt(F.posterA4);
    const zine = zineArt(F.posterA4, { seed: 13, marker: false, tape: true, colophon: true });
    F.S.zine.setArt(zine);
    F.S.rightCopy.setArt(zine);
    F.S.echoSheet.setArt(xerox(zine, { seed: 19, gen: 2, surround: 0.03 }));

    // REWIND: the film's pages, photocopied, in reverse order (REWIND_ART). The probes: C's real v2 page as v2 ends
    // (the four cards face down, the meter at 0, the tangle)
    const art = {
      poster: async () => F.posterA4,
      alch: async () => alchPage(),
      lock: async () => lockPage(),
      clip: async () => clipPage(),
      odds: async () => oddsPage(),
      v2: () => v2PageArt(ctx, { px: 40 }),
      pre: () => aPageArt(ctx, 'pre', { px: 40 }),
      v1: () => aPageArt(ctx, 'v1', { px: 40 }),
    };
    const R = rng(5);
    for (let i = 0; i < REWIND_ART.length; i++) {
      const key = REWIND_ART[i];
      const a = await art[key]();
      const isPage = key === 'v1' || key === 'pre' || key === 'v2';
      const sheet = await ZineSheet.create(cin, { art: xerox(a, { seed: 40 + i, gen: 1, surround: 0.05 }), w: 0.21, h: isPage ? 0.21 * (PAGE.h / PAGE.w) : 0.297, curl: REWIND_STACK.curl, cockle: REWIND_STACK.cockle });
      F.root.add(sheet.group);
      F.rewind.push({ sheet, rot: (R() - 0.5) * 0.5, off: new THREE.Vector2((R() - 0.5) * 0.05, (R() - 0.5) * 0.04) });
    }
    const tapeGeo = new THREE.PlaneGeometry(0.3, 0.05);
    tapeGeo.rotateX(-Math.PI / 2);
    F.tape = new THREE.Mesh(tapeGeo, new THREE.MeshStandardMaterial({ map: texOf(tapeCanvas()), transparent: true, roughness: 0.55, depthWrite: false }));
    (F.tape.material as THREE.MeshStandardMaterial).envMap = cin.envMap;
    (F.tape.material as THREE.MeshStandardMaterial).envMapIntensity = 0.08;
    F.tape.renderOrder = 9;
    F.root.add(F.tape);

    // the AI: a small blue light that lights the desk as it goes
    F.aiGlow = aiHalo(FT.machine, AI_SEED.halo, AI_SEED.haloGain);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.003, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(FT.machine).lerp(new THREE.Color(1, 1, 1), 0.4).multiplyScalar(4) }));
    F.aiLight = new THREE.PointLight(FT.machine, 0, 0.8, 1.6);
    F.aiSeed = aiSeed().group;
    F.ai.add(F.aiGlow, F.aiSeed, core, F.aiLight);
    F.root.add(F.ai);
    // THE GAP standing up off the desk, where the AI crosses it
    F.post = ftRedLine({ height: 0.5, width: 0.004, labels: true, labelH: 0.022, glow: 0.4 });
    F.post.position.copy(FPLACE.post);
    F.root.add(F.post);


    // the AFTER side: the hook again, a NOBODY stamp on the desk
    F.hookAfter = await RansomWord.create(cin, CHORUS_KIT.hook, { height: HOOK_AFTER.h, seed: 23 });
    F.hookAfter.group.position.copy(FPLACE.hookAfter);
    F.hookAfter.group.rotation.y = -0.08;
    F.hookAfterP = await RansomWord.create(cin, CHORUS_KIT.hook, { height: HOOK_AFTER.hP, seed: 23, stack: true });
    F.hookAfterP.group.position.copy(HOOK_AFTER.atP);
    F.hookAfterP.group.rotation.y = -0.05;
    F.root.add(F.hookAfter.group, F.hookAfterP.group);
    // (narrower than the sheet: it lands on the poster's lower third, final.ts STAMP_AFTER)
    F.stampAfter = await StampMark.create(cin, CHORUS_KIT.stamp, { width: STAMP_AFTER_W, seed: 31, rot: -0.03 });
    F.stampAfter.mesh.position.copy(FPLACE.stampAfter).setY(0.0007);
    // a second pass of the same ink (a hard slam inks it twice): the poster's white type no longer shows through the
    // word, so NOBODY reads whole across the photocopy
    const reink = new THREE.Mesh(F.stampAfter.mesh.geometry, F.stampAfter.mesh.material);
    reink.position.y = 0.00005;
    reink.renderOrder = F.stampAfter.mesh.renderOrder;
    F.stampAfter.mesh.add(reink);
    F.stamperAfter = await Stamper.create(cin, CHORUS_KIT.stamp, { width: STAMP_AFTER_W, seed: 31 });
    F.stamperAfter.group.position.copy(FPLACE.stampAfter);
    F.stamperAfter.group.rotation.y = -0.03;
    F.root.add(F.stampAfter.mesh, F.stamperAfter.group);
    // the last stamp, on the pad's AFTER column, and the counters standing on the pad for the end card
    F.stampPage = await StampMark.create(cin, CHORUS_KIT.stamp, { width: 0.13, seed: 37, rot: 0.32 });
    F.stamperPage = await Stamper.create(cin, CHORUS_KIT.stamp, { width: 0.13, seed: 37 });
    F.root.add(F.stampPage.mesh, F.stamperPage.group);
    F.pageGap = await FtGap.create(cin);
    F.pageGap.placeOn(F.S.page);
    satinCounters(F.pageGap, cin);
    return F;
  }

  /** the rewind pages: each slaps down onto the stack at its time; the tape on top at tapeT */
  poseRewind(t: number, at: number[], tapeT: number, show: boolean) {
    const base = FPLACE.stack;
    const { drop, dur, rot } = REWIND_SLAP;
    this.rewind.forEach((r, i) => {
      const t0 = at[i] ?? Infinity;
      const vis = show && t >= t0 - dur;
      r.sheet.group.visible = vis;
      // straight down, quickening (slapped), onto its place on the stack
      const u = seg(t, t0 - dur, t0);
      r.sheet.group.position.set(base.x + r.off.x, 0.0008 + i * REWIND_STACK.gap + (1 - u * u) * drop, base.z + r.off.y);
      r.sheet.group.rotation.set(0, r.rot + (1 - u) * rot, 0);
      r.sheet.update({ t, show: vis ? 1 : 0, lift: 0 });
      if (REWIND_PAPER.on) {
        const P = REWIND_PAPER;
        const above = at.filter((a, j) => j > i && t >= a).length;
        const k = P.white * (1 - P.step * Math.min(above, P.steps));
        ((r.sheet as unknown as { mesh: THREE.Mesh }).mesh.material as THREE.MeshStandardMaterial).color.setRGB(k * P.warm[0], k * P.warm[1], k * P.warm[2]);
      }
    });
    const tu = seg(t, tapeT - 0.08, tapeT);
    this.tape.visible = show && t >= tapeT - 0.08;
    this.tape.position.set(base.x, 0.0008 + this.rewind.length * REWIND_STACK.gap + 0.0006 + (1 - tu) * 0.05, base.z);
    this.tape.rotation.y = -0.22 + (1 - tu) * 0.3;
    this.tape.scale.setScalar(1 + (1 - tu) * 0.3);
  }
}
