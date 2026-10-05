import * as THREE from 'three';
import { SHARED } from '../copy.ts';
import { LD } from '../palette.ts';
import { NeonSign, neonFrame, ldSurface, strike, unstrike, sputter, flicker } from '../../../heroes/ld-neon.ts';

/**
 * THE VERDICT BOARD (builder E; the outro, 179.64–190.72): No. 01's sort, in neon, hung on an outrigger off the world
 * tower beside the TOP RUNG? column, so its `WHEN?` sputters right next to the `??`s it rhymes with.
 *   row 1: an EASY CALL chip (a white tube round white block caps, steady: certain) and the statement
 *          IF WE KEEP CLIMBING, WE DON'T MAKE IT., each word striking as the narrator says it;
 *   row 2: a HARD CALL chip (its border a DASHED tube, blacked out between dashes: No. 01's fogged, dashed frame, and
 *          one letter that won't hold still) and WHEN? in danger red, which strikes and then only sputters, forever,
 *          exactly like the `??`.
 * Words: SHARED.verdict. Two layouts built at setup (16:9 rows, 9:16 stacked); show one with `layout()`.
 *
 *   const v = new Verdict(id)                v.group: origin at the board's centre, face +z (metres)
 *   v.layout(portrait)                       which board shows
 *   v.update(cin, ft, { easy, words[], hard, when, swell?, off?, master? })   all times in song seconds (frame time)
 *   v.size(portrait) → { w, h }
 */

export interface VerdictTimes {
  /** EASY CALL strikes */
  easy: number;
  /** each statement word strikes (IF, WE, KEEP, CLIMBING, WE, DON'T, MAKE, IT.) */
  words: number[];
  /** HARD CALL strikes */
  hard: number;
  /** WHEN? strikes, then sputters */
  when: number;
  /** the swell's hit: every lit tube surges */
  swell?: number;
  /** "Climb down.": everything goes out */
  off?: number;
  master?: number;
}

/** board sizes (m) and the row layout */
export const BOARD = {
  land: { w: 8.6, h: 3.3, chipW: 2.5, chipH: 1.0, stmtW: 5.2, stmtH: 1.35, rowY: 0.8, chipX: -2.75, stmtX: 1.45 },
  port: { w: 4.7, h: 5.4, chipW: 2.6, chipH: 0.9, stmtW: 4.2, stmtH: 1.35 },
  /** the halo's spread and the white tubes' brightness (white phosphor blooms into a smear when the letters sit close) */
  halo: 0.55,
  /** the light the rows throw on the steel and the rain (NIGHT.gain scales it) */
  light: 0.22,
  white: 0.5,
  /** the swell's surge (×) and decay (s) */
  surge: 0.45,
  surgeTau: 0.45,
  /** the HARD CALL letter that won't hold still (index into its glyphs) and how badly */
  wobbly: 5,
  wobble: 0.18,
};

interface Board {
  sign: NeonSign;
  group: THREE.Group;
  easyChip: number[];
  stmtWords: number[][];
  hardChip: number[];
  hardGlyphs: number[][];
  when: number[];
  all: number[];
}

/** a rounded rectangle as 2D points (frame-local), optional dashes */
function roundRect(w: number, h: number, r: number, n = 6) {
  const pts: [number, number][] = [];
  const c = [
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, Math.PI / 2],
    [-w / 2 + r, -h / 2 + r, Math.PI],
    [w / 2 - r, -h / 2 + r, (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, a0] of c) for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * (Math.PI / 2);
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}
/** subdivide a closed polyline into ~equal steps of `step` m (so a dash pattern can black out alternate segments) */
function resample(p: [number, number][], step: number) {
  const out: [number, number][] = [];
  const n = p.length;
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = Math.max(1, Math.round(L / step));
    for (let j = 0; j < k; j++) out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
  }
  return out;
}

function build(portrait: boolean, idp: string): Board {
  const s = new NeonSign({ halo: BOARD.halo });
  const V = SHARED.verdict;
  const B = portrait ? BOARD.port : BOARD.land;
  const f = (x: number, y: number) => neonFrame({ x, y, z: 0.12 });
  // the painted steel can behind it all, and a thin inner border
  s.backer({ frame: neonFrame({ x: 0, y: 0, z: 0 }), w: B.w, h: B.h, depth: 0.14, color: '#121318' });
  const chip = (cx: number, cy: number, w: number, h: number, word: string, dashed: boolean, id: string) => {
    const border = dashed ? resample(roundRect(w, h, 0.14), 0.13) : roundRect(w, h, 0.14);
    const paint = dashed ? border.map((_, i) => (i % 2 ? 1 : 0)) : undefined;
    const b = s.tube2(f(cx, cy), border, { gas: 'white', closed: true, radius: 0.011, paint, mount: 0.06, standoffs: 0.4, seed: dashed ? 31 : 21, gain: BOARD.white });
    const t = s.text(word, { id, frame: f(cx, cy), box: { w: w - 0.26, h: h - 0.22 }, style: 'block', gas: 'white', maxCap: 0.5, tracking: 0.1, maxLines: 1, radius: 0.012, seed: dashed ? 41 : 51, gain: BOARD.white });
    return { border: b, text: t };
  };
  let ec, st, hc, wh;
  if (!portrait) {
    const L = BOARD.land;
    ec = chip(L.chipX, L.rowY, L.chipW, L.chipH, V.easy, false, `${idp}/easy`);
    st = s.text(V.easyLine, { id: `${idp}/easy-line`, frame: f(L.stmtX, L.rowY), box: { w: L.stmtW, h: L.stmtH }, style: 'block', gas: 'white', maxCap: 0.46, maxLines: 2, align: 'left', radius: 0.011, seed: 61, gain: BOARD.white, lineHeight: 1.45 });
    hc = chip(L.chipX, -L.rowY, L.chipW, L.chipH, V.hard, true, `${idp}/hard`);
    wh = s.text(V.hardLine, { id: `${idp}/when`, frame: f(L.stmtX, -L.rowY), box: { w: L.stmtW, h: L.stmtH }, style: 'block', gas: 'danger', maxCap: 0.62, maxLines: 1, align: 'left', seed: 71 });
  } else {
    const P = BOARD.port;
    ec = chip(0, 1.95, P.chipW, P.chipH, V.easy, false, `${idp}/easy`);
    st = s.text(V.easyLine, { id: `${idp}/easy-line`, frame: f(0, 0.7), box: { w: P.stmtW, h: P.stmtH }, style: 'block', gas: 'white', maxCap: 0.36, maxLines: 3, align: 'center', seed: 61, gain: BOARD.white, lineHeight: 1.45 });
    hc = chip(0, -0.75, P.chipW, P.chipH, V.hard, true, `${idp}/hard`);
    wh = s.text(V.hardLine, { id: `${idp}/when`, frame: f(0, -1.95), box: { w: P.stmtW, h: 0.95 }, style: 'block', gas: 'danger', maxCap: 0.62, maxLines: 1, align: 'center', seed: 71 });
  }
  const easyChip = [ec.border, ...ec.text.tubes];
  const hardChip = [hc.border, ...hc.text.tubes];
  const all = [...easyChip, ...st.tubes, ...hardChip, ...wh.tubes];
  // the light each row throws on the steel, the rain and the haze
  const B2 = portrait ? BOARD.port : BOARD.land;
  s.light([...easyChip, ...st.tubes], { p0: { x: -B2.w / 2 + 0.4, y: portrait ? 1.3 : BOARD.land.rowY, z: 0.14 }, p1: { x: B2.w / 2 - 0.4, y: portrait ? 1.3 : BOARD.land.rowY, z: 0.14 }, color: LD.climber, power: BOARD.light });
  s.light(hardChip, { p0: { x: -B2.w / 2 + 0.4, y: portrait ? -0.75 : -0.68, z: 0.5 }, p1: { x: portrait ? B2.w / 2 - 0.4 : -0.5, y: portrait ? -0.75 : -0.68, z: 0.5 }, color: LD.climber, power: BOARD.light * 0.5 });
  s.light(wh.tubes, { p0: { x: portrait ? -1 : 0.3, y: portrait ? -1.95 : -0.68, z: 0.5 }, p1: { x: portrait ? 1 : 2.6, y: portrait ? -1.95 : -0.68, z: 0.5 }, color: LD.danger, power: BOARD.light * 0.6 });
  s.build();
  const group = new THREE.Group();
  group.add(s.group);
  // the outrigger it hangs from: two steel arms back to the tower and a top rail
  const steel = ldSurface({ color: '#15171a', rough: 0.42, wet: 0.6, metal: 0.4 });
  for (const sx of [-0.35, 0.35]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.6), steel);
    arm.position.set(sx * B2.w, B2.h / 2 + 0.12, -1.25);
    group.add(arm);
    const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), steel);
    hanger.position.set(sx * B2.w, B2.h / 2 + 0.0, -0.02);
    group.add(hanger);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(B2.w * 0.85, 0.08, 0.08), steel);
  rail.position.set(0, B2.h / 2 + 0.12, -0.05);
  group.add(rail);
  return { sign: s, group, easyChip, stmtWords: st.words, hardChip, hardGlyphs: hc.text.glyphs, when: wh.tubes, all };
}

export class Verdict {
  readonly group = new THREE.Group();
  private boards: { land: Board; port: Board };
  private portrait = false;

  constructor(idp = 'ladder/outro/verdict') {
    this.boards = { land: build(false, `${idp}-land`), port: build(true, `${idp}-port`) };
    this.group.add(this.boards.land.group, this.boards.port.group);
    this.layout(false);
  }

  layout(portrait: boolean) {
    this.portrait = portrait;
    this.boards.land.group.visible = !portrait;
    this.boards.port.group.visible = portrait;
  }

  size(portrait: boolean) {
    const B = portrait ? BOARD.port : BOARD.land;
    return { w: B.w, h: B.h };
  }

  /** the statement's and WHEN?'s centres (board-local) for framing */
  anchors(portrait: boolean) {
    if (!portrait) return { easy: new THREE.Vector3(BOARD.land.chipX, BOARD.land.rowY, 0), stmt: new THREE.Vector3(BOARD.land.stmtX, BOARD.land.rowY, 0), hard: new THREE.Vector3(BOARD.land.chipX, -BOARD.land.rowY, 0), when: new THREE.Vector3(BOARD.land.stmtX, -BOARD.land.rowY, 0) };
    return { easy: new THREE.Vector3(0, 1.95, 0), stmt: new THREE.Vector3(0, 0.7, 0), hard: new THREE.Vector3(0, -0.75, 0), when: new THREE.Vector3(0, -1.95, 0) };
  }

  update(cin: { pxH: number }, ft: number, o: VerdictTimes) {
    const b = this.portrait ? this.boards.port : this.boards.land;
    const s = b.sign;
    const off = o.off ?? Infinity;
    const surge = o.swell !== undefined && ft >= o.swell ? 1 + BOARD.surge * Math.exp(-(ft - o.swell) / BOARD.surgeTau) : 1;
    const out = (seed: number) => unstrike(ft, off, seed);
    // EASY CALL: certain, steady
    b.easyChip.forEach((id, i) => s.set(id, strike(ft, o.easy + (i === 0 ? 0 : 0.06), 3 + i) * out(3 + i) * surge));
    // the statement, word by word as it's said
    b.stmtWords.forEach((ids, k) => {
      const t0 = o.words[Math.min(k, o.words.length - 1)] ?? Infinity;
      for (const id of ids) s.set(id, strike(ft, t0, 20 + k) * out(20 + k) * surge);
    });
    // HARD CALL: its dashed border, and one letter that won't hold still
    const wob = new Set(b.hardGlyphs[BOARD.wobbly] ?? []);
    b.hardChip.forEach((id, i) => {
      const w = wob.has(id) ? flicker(ft, 7.7, BOARD.wobble) : 1;
      s.set(id, strike(ft, o.hard + (i === 0 ? 0 : 0.07), 40 + i) * w * out(40 + i) * surge);
    });
    // WHEN?: it strikes (tries to) and then only sputters, forever, like the `??`
    for (const id of b.when) {
      const lv = ft < o.when ? 0 : ft < o.when + 0.35 ? strike(ft, o.when, 77) * 0.6 : sputter(ft, 9.3 + id * 0.1, 0.55);
      s.set(id, lv * out(80) * (1 + (surge - 1) * 0.3));
    }
    s.update(cin, { master: o.master ?? 1 });
  }
}
