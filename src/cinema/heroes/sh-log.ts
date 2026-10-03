import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Clock } from '../../motion/video.ts';
import type { TimedLine } from '../../score/timemap.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { SH } from '../songs/sixteen/palette.ts';
import { SHARED } from '../songs/sixteen/copy.ts';
import { nightAnchors, nightHour, runClock } from '../songs/sixteen/night.ts';
import { FONT_BYTES, FONT_SLOTS, glyphIndex, bannerRows } from './sh-log-font.ts';
import { ShPanel, PANEL, type TileState, type TileKey } from './sh-log-panel.ts';

export { ShPanel, PANEL, type TileState, type TileKey };

/**
 * THE LOG (No. 10 "Sixteen Hours", builder B; docs/storyboard-10.md › Recurring
 * devices 2): Galvanic's view of the night and the film's deadpan anchor. A
 * wide-carriage dot-matrix line printer on a steel stand in the control room,
 * continuous green-bar paper rising out of it and folding into a fan-fold
 * stack that grows with the night, and the annunciator panel on the wall.
 * Everything is a pure function of song time.
 *
 *   import { ShLog, PRINTER } from '../../../heroes/sh-log.ts';
 *   const log = await ShLog.create(ctx.cin, ctx.clock);          // in setup()
 *   ctx.group.add(log.group, log.panel.group);
 *   log.group.position.copy(<printer slot>);  log.group.rotation.y = <yaw>;
 *   log.panel.group.position.copy(<panel wall slot>);
 *   log.printLine('RESULT: MODEST ✓', T.smart);                    // your own cues, by word time
 *   log.compile();                                                 // after all calls
 *   prepare(ctx, t)  → log.prepare(t)        (once per frame: the panel's readout)
 *   update(ctx, sub) → log.update(sub.t)     (every sub-frame: head, paper feed, stack, lamps)
 *
 * PRINTING (all times are song seconds; key them to sung words). Jobs never
 * overlap: spoken lines keep their exact times and everything else queues
 * around them, one tape line at a time (bidirectional, ~PRINTER.cps characters a
 * second, a line feed after each line).
 *   log.printLine(text, at, o?)    text wraps at 132 columns. o: { stamp?: true | string (prefix the run clock,
 *                                  or your own), bold?, cps?, ink? (0–1 ribbon), dir?: 'ltr' | 'rtl' }.
 *                                  Returns the job ({ t0, t1, lines }: its tape line numbers)
 *   log.printSpoken(line, o?)      a spoken line (a TimedLine, or its text) typed word by word in step with the
 *                                  voice: each word's characters appear across that word's aligned time, so the
 *                                  printout and the read-along agree
 *   log.banner(text, at, o?)       THE BANNER PAGE: block letters built out of small letters (8 tape lines)
 *   log.feed(n, at)                n blank lines
 *   log.cue(match, at)             print the SHARED.log entry whose text contains `match` at `at` instead of at
 *                                  its night hour (e.g. C: log.cue('RESULT: MODEST', T.smart))
 * The canonical program (on unless { defaults: false }; every section sees the
 * same tape history): the intro's spoken lines ("A story." as the banner page
 * A STORY., the rest typed with the voice), every SHARED.log entry when
 * nightHour passes its `at` (stamped with runClock), and the outro's spoken
 * lines. { spoken: false } or { auto: false } turn off either part.
 *
 * READING IT (for cameras and cutaways; world space):
 *   log.anchor(name)               'print' (the print line's centre), 'head', 'lid', 'paperTop' (the curl),
 *                                  'stackTop', 'carton', 'panel'
 *   log.linePoint(k, t, col?)      where tape line k sits at time t (column col, default the line's middle)
 *   log.lastLine(t)                the newest tape line with ink at t (or -1)
 *   log.jobs                       every compiled job: { text, t0, t1, lines }
 *   log.stackHeight(t)             the fan-fold stack (m), from nightHour; override with { stack: (t) => m }
 *
 * The panel (log.panel, see sh-log-panel.ts): panel.set(key, t, 'on' | 'off' |
 * 'blink' | 'flicker' | 0–1), panel.relabel(key, t, text), panel.anchor(key),
 * the INTERPRETED readout from night.ts.
 *
 * Local frame (log.group): metres, origin on the floor at the centre of the
 * stand, +y up, +z toward the operator (the printer's front). The paper rises
 * from the platen, curls back over the top and falls behind the stand onto the
 * stack on the floor (-z). The panel has its own group (log.panel.group).
 *
 * Words: the printer's badge and the panel title are copy.ts LOG (B's block);
 * what it prints is SHARED and each caller's own strings.
 */

// ---------------------------------------------------------------- dimensions (m unless noted)
export const PRINTER = {
  /** the stand's top surface */
  standTop: 0.68,
  standW: 0.78,
  standD: 0.5,
  /** the printer body */
  bodyW: 0.66,
  bodyH: 0.13,
  bodyD: 0.4,
  bodyZ: 0.03,
  /** the platen (axis) */
  platenY: 0.79,
  platenZ: -0.05,
  platenR: 0.021,
  /** paper: 14 7/8 in wide, 6 lines per inch, 10 characters per inch, 132 columns */
  paperW: 377.825, // mm
  lp: 25.4 / 6, // mm per line
  cw: 2.54, // mm per character
  cols: 132,
  pageLines: 66,
  /** the first printed line sits this many lines into its form (the top margin) */
  topMargin: 6,
  /** the rise above the platen (m) and its lean back (rad); the curl's radius */
  rise: 0.25,
  lean: 0.2,
  curlR: 0.085,
  /** characters per second (draft) */
  cps: 165,
  /** line feed (s) */
  lfDur: 0.055,
  /** the stack: height at hour 0 and hour 16 (m) */
  stackMin: 0.025,
  stackMax: 0.42,
};

const MM = 0.001;
/** left edge of column 0, mm from the paper's left edge (inside the tractor strip, centred) */
const X0 = 12.7 + (PRINTER.paperW - 25.4 - PRINTER.cols * PRINTER.cw) / 2;
const lin = (hex: string) => new THREE.Color(hex);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export interface PrintOpts {
  stamp?: boolean | string;
  bold?: boolean;
  cps?: number;
  ink?: number;
  dir?: 'ltr' | 'rtl';
}
export interface PrintJob {
  text: string;
  t0: number;
  t1: number;
  /** tape line numbers this job printed */
  lines: number[];
}
export interface LogOpts {
  env?: THREE.Texture;
  /** the canonical program (default true) */
  defaults?: boolean;
  /** the intro's and outro's spoken lines (default true) */
  spoken?: boolean;
  /** SHARED.log by night hour (default true) */
  auto?: boolean;
  /** the panel's canonical program (default = defaults) */
  panelDefaults?: boolean;
  /** the stack's height (m) at t */
  stack?: (t: number) => number;
}

interface Req {
  kind: 'soft' | 'hard';
  at: number;
  order: number;
  text: string;
  rows?: string[];
  /** hard: per character times (the row's text, aligned) */
  charT?: number[];
  o: PrintOpts;
  job: PrintJob;
}
interface Row {
  line: number;
  text: string;
  /** per character strike time (Infinity = blank) */
  t: number[];
  t0: number;
  t1: number;
  lf: number;
  bold: boolean;
  ink: number;
}

/** wrap to `cols` at word boundaries */
function wrapCols(text: string, cols: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const w of para.split(/ +/)) {
      if (!line) line = w;
      else if ((line + ' ' + w).length <= cols) line += ' ' + w;
      else {
        out.push(line);
        line = w;
      }
      while (line.length > cols) {
        out.push(line.slice(0, cols));
        line = line.slice(cols);
      }
    }
    out.push(line);
  }
  return out;
}

const chars = (s: string) => Array.from(s);

export class ShLog {
  readonly group = new THREE.Group();
  readonly printer = new THREE.Group();
  panel!: ShPanel;
  jobs: PrintJob[] = [];
  private reqs: Req[] = [];
  private cues = new Map<string, number>();
  private rows: Row[] = [];
  private lfs: number[] = [];
  private headKeys: [number, number][] = [];
  private compiled = false;
  private tapeTex!: THREE.DataTexture;
  private paperU: Record<string, THREE.IUniform> = {};
  private paperGeo!: THREE.BufferGeometry;
  private paperS: number[] = [];
  private pathPts: { y: number; z: number; s: number }[] = [];
  private lastStackH = -1;
  private stackMesh!: THREE.Mesh;
  private stackU: Record<string, THREE.IUniform> = {};
  private head!: THREE.Group;
  private lidMesh!: THREE.Object3D;
  private carton!: THREE.Object3D;
  private lamps: THREE.MeshStandardMaterial[] = [];
  private stackFn: (t: number) => number;
  private order = 0;

  static async create(cin: { envMap: THREE.Texture; renderer: THREE.WebGLRenderer }, clock: Clock, o: LogOpts = {}) {
    const log = new ShLog(cin, clock, o);
    log.panel = await ShPanel.create(cin, clock, { env: o.env, defaults: o.panelDefaults ?? o.defaults });
    return log;
  }

  private constructor(
    cin: { envMap: THREE.Texture; renderer: THREE.WebGLRenderer },
    private clock: Clock,
    private o: LogOpts,
  ) {
    const env = o.env ?? cin.envMap;
    this.stackFn = o.stack ?? ((t) => PRINTER.stackMin + (PRINTER.stackMax - PRINTER.stackMin) * Math.pow(nightHour(this.clock, t) / 16, 0.9));
    this.buildStand(env);
    this.buildPrinter(env);
    this.buildPaper(env);
    this.buildStack(env);
    this.group.add(this.printer);
    if (o.defaults !== false) this.canonical();
  }

  // ---------------------------------------------------------------- program
  private canonical() {
    const ck = this.clock;
    if (this.o.spoken !== false) {
      for (const l of ck.lines) {
        if (l.voice !== 'spoken') continue;
        if (l.section !== 'intro' && l.section !== 'outro') continue;
        if (norm(l.text) === 'astory') this.banner('A STORY.', l.t0 - 0.05, { cps: 330 });
        else this.printSpoken(l);
      }
    }
    if (this.o.auto !== false) {
      for (const e of SHARED.log) {
        const req = this.printLine(e.text, NaN, { stamp: true });
        (req as PrintJob & { _auto?: { at: number } })._auto = { at: e.at };
      }
    }
  }

  /** the song time at which the night reaches hour h */
  hourTime(h: number) {
    const a = nightAnchors(this.clock);
    if (h <= a[0][1]) return a[0][0];
    for (let i = 1; i < a.length; i++) if (h <= a[i][1]) return a[i - 1][0] + ((h - a[i - 1][1]) / (a[i][1] - a[i - 1][1])) * (a[i][0] - a[i - 1][0]);
    return a[a.length - 1][0];
  }

  printLine(text: string, at: number, o: PrintOpts = {}): PrintJob {
    const job: PrintJob = { text, t0: NaN, t1: NaN, lines: [] };
    this.reqs.push({ kind: 'soft', at, order: this.order++, text, o, job });
    this.compiled = false;
    return job;
  }

  printSpoken(line: TimedLine | string, o: PrintOpts = {}): PrintJob {
    const l = typeof line === 'string' ? this.clock.lines.filter((x) => norm(x.text) === norm(line)).sort((a, b) => (a.voice === 'spoken' ? -1 : 0) - (b.voice === 'spoken' ? -1 : 0))[0] : line;
    const job: PrintJob = { text: typeof line === 'string' ? line : line.text, t0: NaN, t1: NaN, lines: [] };
    if (!l) return job;
    // one character string and its strike times: each word across its own aligned time
    let text = '';
    const charT: number[] = [];
    const prefix = typeof o.stamp === 'string' ? o.stamp + ' ' : o.stamp ? runClock(this.clock, l.t0) + ' ' : '';
    for (let i = 0; i < prefix.length; i++) charT.push(l.t0 - 0.18 + (i / prefix.length) * 0.15);
    text += prefix;
    l.words.forEach((w, wi) => {
      if (wi > 0) {
        text += ' ';
        charT.push(w.t0);
      }
      const cs = chars(w.text.toUpperCase());
      cs.forEach((ch, k) => {
        text += ch;
        charT.push(w.t0 + ((k + 0.5) / cs.length) * Math.max(0.05, w.t1 - w.t0));
      });
    });
    this.reqs.push({ kind: 'hard', at: charT[0], order: this.order++, text, charT, o, job });
    this.compiled = false;
    return job;
  }

  banner(text: string, at: number, o: PrintOpts = {}): PrintJob {
    const job: PrintJob = { text, t0: NaN, t1: NaN, lines: [] };
    this.reqs.push({ kind: 'soft', at, order: this.order++, text, rows: [...bannerRows(text, PRINTER.cols), ''], o: { bold: true, cps: 300, ...o }, job });
    this.compiled = false;
    return job;
  }

  feed(n: number, at: number): PrintJob {
    const job: PrintJob = { text: '', t0: NaN, t1: NaN, lines: [] };
    this.reqs.push({ kind: 'soft', at, order: this.order++, text: '', rows: Array(n).fill(''), o: { cps: 1e9 }, job });
    this.compiled = false;
    return job;
  }

  cue(match: string, at: number) {
    this.cues.set(match, at);
    this.compiled = false;
    return this;
  }

  /** lay every job out on the tape in time (call after all print calls; update() calls it if you forget) */
  compile() {
    if (this.compiled) return;
    this.compiled = true;
    // resolve auto entries' times (cues override the night hour)
    for (const r of this.reqs) {
      const auto = (r.job as PrintJob & { _auto?: { at: number } })._auto;
      if (!auto) continue;
      let at = this.hourTime(auto.at);
      for (const [m, t] of this.cues) if (r.text.includes(m)) at = t;
      r.at = at;
      if (r.o.stamp === true) r.o = { ...r.o, stamp: runClock(this.clock, at + 1e-3) };
    }
    const reqs = this.reqs.filter((r) => Number.isFinite(r.at)).sort((a, b) => a.at - b.at || a.order - b.order);
    // hard (spoken) jobs first: fixed in time
    type Slot = { t0: number; t1: number };
    const busy: Slot[] = [];
    const rowsOut: { req: Req; text: string; t: number[]; t0: number; t1: number; bold: boolean }[] = [];
    for (const r of reqs.filter((x) => x.kind === 'hard')) {
      const t0 = r.charT![0];
      const t1 = r.charT![r.charT!.length - 1] + 0.04;
      const rows = wrapCols(r.text, PRINTER.cols);
      let k = 0;
      rows.forEach((row, ri) => {
        const t = chars(row).map((_, i) => r.charT![k + i] ?? t1);
        k += chars(row).length + (ri < rows.length - 1 ? 1 : 0);
        rowsOut.push({ req: r, text: row, t, t0: t[0], t1: t[t.length - 1] + 0.04, bold: !!r.o.bold });
      });
      busy.push({ t0: t0 - 0.05, t1: t1 + PRINTER.lfDur + 0.06 });
    }
    busy.sort((a, b) => a.t0 - b.t0);
    // soft jobs queue into the gaps, one tape line at a time
    let free = -Infinity;
    for (const r of reqs.filter((x) => x.kind === 'soft')) {
      const cps = r.o.cps ?? PRINTER.cps;
      const prefix = typeof r.o.stamp === 'string' ? r.o.stamp + ' ' : '';
      const rows = r.rows ?? wrapCols(prefix + r.text.toUpperCase(), PRINTER.cols);
      let t = Math.max(r.at, free);
      for (const row of rows) {
        const n = Math.max(1, chars(row).length);
        const dur = n / cps;
        // never overlap a spoken job
        for (const b of busy) if (t < b.t1 && t + dur + PRINTER.lfDur > b.t0) t = b.t1;
        const times = chars(row).map((_, i) => t + (i + 0.5) / cps);
        rowsOut.push({ req: r, text: row, t: times, t0: t, t1: t + dur, bold: !!r.o.bold });
        t += dur + PRINTER.lfDur + 0.03;
      }
      free = t;
    }
    // tape order = time order
    rowsOut.sort((a, b) => a.t0 - b.t0);
    this.rows = [];
    this.lfs = [];
    this.headKeys = [];
    let dirFlip = false;
    rowsOut.forEach((ro, line) => {
      const r = ro.req;
      const isHard = r.kind === 'hard';
      // bidirectional: alternate soft lines print right to left (the strike order reverses, the text doesn't)
      const rtl = !isHard && (r.o.dir === 'rtl' || (r.o.dir !== 'ltr' && dirFlip));
      let t = ro.t.slice();
      if (rtl && t.length > 1) {
        const a = t[0];
        const b = t[t.length - 1];
        t = t.map((x) => a + b - x);
      }
      dirFlip = !dirFlip;
      // ribbon: ink that fades and re-inks along the loop
      const ink = r.o.ink ?? 0.8 + 0.2 * Math.sin(line * 0.41 + 1.3) * Math.sin(line * 0.13);
      const lf = ro.t1 + 0.02;
      this.rows.push({ line, text: ro.text, t, t0: ro.t0, t1: ro.t1, lf, bold: ro.bold, ink });
      this.lfs.push(lf);
      // the head follows the strikes
      const cs = chars(ro.text);
      const first = cs.findIndex((c) => c !== ' ');
      if (first >= 0) {
        cs.forEach((c, i) => {
          if (c !== ' ') this.headKeys.push([t[i], i]);
        });
      }
      r.job.lines.push(line);
      r.job.t0 = Number.isNaN(r.job.t0) ? ro.t0 : Math.min(r.job.t0, ro.t0);
      r.job.t1 = Number.isNaN(r.job.t1) ? ro.t1 : Math.max(r.job.t1, ro.t1);
    });
    this.headKeys.sort((a, b) => a[0] - b[0]);
    this.jobs = [...new Set(this.reqs.map((r) => r.job))].filter((j) => j.lines.length);
    // the tape texture: R glyph, G strike time, B ink, A bold
    const W = PRINTER.cols;
    const H = Math.max(1, this.rows.length);
    const data = new Float32Array(W * H * 4);
    for (const row of this.rows) {
      chars(row.text).forEach((ch, i) => {
        if (i >= W) return;
        const g = glyphIndex(ch);
        const o = (row.line * W + i) * 4;
        data[o] = g;
        data[o + 1] = g ? row.t[i] : 1e9;
        data[o + 2] = row.ink;
        data[o + 3] = row.bold ? 1 : 0;
      });
    }
    this.tapeTex?.dispose();
    this.tapeTex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
    this.tapeTex.minFilter = THREE.NearestFilter;
    this.tapeTex.magFilter = THREE.NearestFilter;
    this.tapeTex.needsUpdate = true;
    this.paperU.uTape.value = this.tapeTex;
    this.paperU.uTapeH.value = H;
    this.panel?.compile();
  }

  // ---------------------------------------------------------------- state at t
  /** paper position in lines (line k is at the print line when feed = k) */
  feedAt(t: number) {
    let f = 0;
    for (const lf of this.lfs) {
      if (t <= lf) break;
      const u = Math.min(1, (t - lf) / PRINTER.lfDur);
      f += u * u * (3 - 2 * u);
    }
    return f;
  }

  /** the head's column at t (it parks at the left after a pause) */
  headCol(t: number) {
    const k = this.headKeys;
    if (!k.length || t < k[0][0]) return -6;
    let lo = 0;
    let hi = k.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (k[m][0] <= t) lo = m;
      else hi = m - 1;
    }
    const [ta, ca] = k[lo];
    const next = k[lo + 1];
    if (next && next[0] - ta < 0.6) {
      const u = (t - ta) / (next[0] - ta);
      return ca + (next[1] - ca) * Math.min(1, u * 1.15);
    }
    // idle: park after 1.2 s
    const idle = t - ta;
    const u = Math.min(1, Math.max(0, (idle - 1.2) / 0.35));
    const e = u * u * (3 - 2 * u);
    const back = next ? Math.min(1, Math.max(0, (t - (next[0] - 0.35)) / 0.35)) : 0;
    const park = ca + (-6 - ca) * e;
    return next ? park + (next[1] - park) * back * back * (3 - 2 * back) : park;
  }

  stackHeight(t: number) {
    return this.stackFn(t);
  }

  lastLine(t: number) {
    let k = -1;
    for (const r of this.rows) if (r.t0 <= t) k = r.line;
    return k;
  }

  // ---------------------------------------------------------------- per frame
  prepare(t: number) {
    this.compile();
    this.panel.prepare(t);
  }

  update(t: number) {
    this.compile();
    const feed = this.feedAt(t);
    this.paperU.uTime.value = t;
    this.paperU.uFeed.value = feed;
    const h = this.stackHeight(t);
    if (Math.abs(h - this.lastStackH) > 0.0004) this.layPaper(h);
    this.stackU.uH.value = h;
    this.stackMesh.scale.y = h;
    // the head and its little shake while it strikes
    const col = this.headCol(t);
    this.head.position.x = (X0 + (col + 0.5) * PRINTER.cw - PRINTER.paperW / 2) * MM;
    // the READY lamp flickers with data
    const busy = this.rows.some((r) => t >= r.t0 && t <= r.t1);
    this.lamps[1].emissiveIntensity = busy && Math.sin(t * 70) > 0 ? 0.6 : 2.2;
    this.panel.update(t);
  }

  // ---------------------------------------------------------------- where things are
  anchor(name: 'print' | 'head' | 'lid' | 'paperTop' | 'stackTop' | 'carton' | 'panel') {
    const p = new THREE.Vector3();
    if (name === 'panel') return this.panel.anchor('center');
    if (name === 'print') p.set(0, PRINTER.platenY, PRINTER.platenZ + PRINTER.platenR);
    else if (name === 'head') this.head.getWorldPosition(p), this.group.worldToLocal(p);
    else if (name === 'lid') p.copy(this.lidMesh.position);
    else if (name === 'paperTop') {
      const top = this.pathPts.reduce((a, b) => (b.y > a.y ? b : a), this.pathPts[0]);
      p.set(0, top.y, top.z);
    } else if (name === 'stackTop') p.set(0, this.lastStackH, this.stackMesh.position.z);
    else if (name === 'carton') p.copy(this.carton.position);
    this.group.updateWorldMatrix(true, false);
    return p.applyMatrix4(this.group.matrixWorld);
  }

  /** world point of tape line k at time t (col: a column, default the line's middle) */
  linePoint(k: number, t: number, col?: number) {
    const s = (this.feedAt(t) - k) * PRINTER.lp;
    const row = this.rows[k];
    const c = col ?? (row ? Math.max(0, chars(row.text).length) / 2 : PRINTER.cols / 2);
    const q = this.pathAt(s);
    const p = new THREE.Vector3((X0 + c * PRINTER.cw - PRINTER.paperW / 2) * MM, q.y, q.z);
    this.group.updateWorldMatrix(true, false);
    return p.applyMatrix4(this.group.matrixWorld);
  }

  /** a point on the paper's path at arc length s (mm above the print line) */
  private pathAt(s: number) {
    const P = this.pathPts;
    if (s <= P[0].s) return P[0];
    for (let i = 1; i < P.length; i++)
      if (s <= P[i].s) {
        const u = (s - P[i - 1].s) / (P[i].s - P[i - 1].s);
        return { y: P[i - 1].y + (P[i].y - P[i - 1].y) * u, z: P[i - 1].z + (P[i].z - P[i - 1].z) * u, s };
      }
    return P[P.length - 1];
  }

  // ---------------------------------------------------------------- build: the stand
  private buildStand(env: THREE.Texture) {
    const steel = new THREE.MeshStandardMaterial({ color: lin('#2E3236'), roughness: 0.55, metalness: 0.6, envMap: env, envMapIntensity: 0.7 });
    const top = new THREE.Mesh(new RoundedBoxGeometry(PRINTER.standW, 0.025, PRINTER.standD, 2, 0.005), steel);
    top.position.set(0, PRINTER.standTop - 0.0125, 0);
    this.group.add(top);
    const shelf = new THREE.Mesh(new RoundedBoxGeometry(PRINTER.standW - 0.04, 0.018, PRINTER.standD - 0.04, 2, 0.004), steel);
    shelf.position.set(0, 0.16, 0);
    this.group.add(shelf);
    const legG = new THREE.CylinderGeometry(0.014, 0.014, PRINTER.standTop - 0.025, 10);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(legG, steel);
        leg.position.set(sx * (PRINTER.standW / 2 - 0.03), (PRINTER.standTop - 0.025) / 2, sz * (PRINTER.standD / 2 - 0.03));
        this.group.add(leg);
      }
    // the carton of blank forms on the shelf
    const card = new THREE.MeshStandardMaterial({ color: lin('#8C7457'), roughness: 0.85, metalness: 0, envMap: env, envMapIntensity: 0.4 });
    const carton = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.3), card);
    carton.position.set(0, 0.16 + 0.009 + 0.06, 0.02);
    this.carton = carton;
    this.group.add(carton);
  }

  // ---------------------------------------------------------------- build: the printer
  private buildPrinter(env: THREE.Texture) {
    const beige = new THREE.MeshStandardMaterial({ color: lin('#B9B09D'), roughness: 0.5, metalness: 0, envMap: env, envMapIntensity: 0.55 });
    const dark = new THREE.MeshStandardMaterial({ color: lin('#1E1F20'), roughness: 0.6, metalness: 0.05, envMap: env, envMapIntensity: 0.4 });
    const rubber = new THREE.MeshStandardMaterial({ color: lin('#0D0D0E'), roughness: 0.85, metalness: 0, envMap: env, envMapIntensity: 0.2 });
    const chrome = new THREE.MeshStandardMaterial({ color: lin('#B8BEC4'), roughness: 0.22, metalness: 1, envMap: env, envMapIntensity: 1 });
    const smoked = new THREE.MeshPhysicalMaterial({ color: lin('#2A2620'), roughness: 0.06, metalness: 0, transparent: true, opacity: 0.38, envMap: env, envMapIntensity: 1.2, depthWrite: false });
    const P = this.printer;
    const y0 = PRINTER.standTop;
    // the body: a low front deck and a raised rear housing round the platen
    const front = new THREE.Mesh(new RoundedBoxGeometry(PRINTER.bodyW, PRINTER.bodyH * 0.72, 0.2, 3, 0.02), beige);
    front.position.set(0, y0 + PRINTER.bodyH * 0.36, PRINTER.bodyZ + 0.1);
    const rear = new THREE.Mesh(new RoundedBoxGeometry(PRINTER.bodyW, PRINTER.bodyH, 0.2, 3, 0.022), beige);
    rear.position.set(0, y0 + PRINTER.bodyH / 2, PRINTER.bodyZ - 0.1);
    P.add(front, rear);
    // the platen and its knob
    const platen = new THREE.Mesh(new THREE.CylinderGeometry(PRINTER.platenR, PRINTER.platenR, 0.56, 32), rubber);
    platen.rotation.z = Math.PI / 2;
    platen.position.set(0, PRINTER.platenY, PRINTER.platenZ);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 32), dark);
    knob.rotation.z = Math.PI / 2;
    knob.position.set(PRINTER.bodyW / 2 + 0.016, PRINTER.platenY, PRINTER.platenZ);
    P.add(platen, knob);
    // the carriage rods and the head with its ribbon
    for (const dy of [-0.012, 0.014]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.6, 12), chrome);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, PRINTER.platenY - 0.02 + dy, PRINTER.platenZ + 0.06);
      P.add(rod);
    }
    const head = new THREE.Group();
    const hb = new THREE.Mesh(new RoundedBoxGeometry(0.045, 0.04, 0.05, 2, 0.004), dark);
    hb.position.set(0, PRINTER.platenY - 0.008, PRINTER.platenZ + 0.05);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.02), chrome);
    nose.position.set(0, PRINTER.platenY, PRINTER.platenZ + 0.031);
    head.add(hb, nose);
    this.head = head;
    P.add(head);
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.012, 0.004), rubber);
    ribbon.position.set(0, PRINTER.platenY, PRINTER.platenZ + 0.026);
    P.add(ribbon);
    // the smoked lid over the carriage (a slot behind it lets the paper out)
    const lid = new THREE.Mesh(new RoundedBoxGeometry(PRINTER.bodyW - 0.04, 0.05, 0.1, 2, 0.01), smoked);
    lid.position.set(0, y0 + PRINTER.bodyH + 0.02, PRINTER.platenZ + 0.075);
    lid.renderOrder = 2;
    this.lidMesh = lid;
    P.add(lid);
    // the control strip: lamps
    const lampG = new THREE.CylinderGeometry(0.004, 0.004, 0.004, 16);
    [SH.logGreen, SH.logGreen, '#FF8A1F'].forEach((c, i) => {
      const m = new THREE.MeshStandardMaterial({ color: lin('#111'), emissive: lin(c), emissiveIntensity: i === 2 ? 0 : 2.2, roughness: 0.3 });
      this.lamps.push(m);
      const lamp = new THREE.Mesh(lampG, m);
      lamp.rotation.x = Math.PI / 2 - 0.25;
      lamp.position.set(PRINTER.bodyW / 2 - 0.12 + i * 0.03, y0 + PRINTER.bodyH * 0.72 + 0.001, PRINTER.bodyZ + 0.17);
      P.add(lamp);
    });
  }

  // ---------------------------------------------------------------- build: the paper
  private buildPaper(env: THREE.Texture) {
    const fontTex = new THREE.DataTexture(FONT_BYTES, FONT_SLOTS * 5, 1, THREE.RedFormat, THREE.UnsignedByteType);
    fontTex.minFilter = THREE.NearestFilter;
    fontTex.magFilter = THREE.NearestFilter;
    fontTex.unpackAlignment = 1;
    fontTex.needsUpdate = true;
    const u: Record<string, THREE.IUniform> = {
      uTape: { value: null },
      uTapeH: { value: 1 },
      uFont: { value: fontTex },
      uTime: { value: 0 },
      uFeed: { value: 0 },
      uPaper: { value: lin(SH.paper) },
      uBar: { value: lin(SH.bar) },
      uInk: { value: lin(SH.ink) },
      uW: { value: PRINTER.paperW },
      uX0: { value: X0 },
      uLineOff: { value: PRINTER.topMargin },
    };
    this.paperU = u;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.5 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aPaper; varying vec2 vPaper;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvPaper = aPaper;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\n${PAPER_GLSL}`)
        .replace('#include <map_fragment>', `{ float inkCov = 0.0; vec3 pc = paperColor(vPaper, gl_FrontFacing, inkCov); diffuseColor.rgb *= pc; }`);
    };
    mat.customProgramCacheKey = () => 'sh-log-paper-v1';
    this.paperGeo = new THREE.BufferGeometry();
    const paper = new THREE.Mesh(this.paperGeo, mat);
    this.group.add(paper);
    this.layPaper(PRINTER.stackMin);
  }

  /** the paper's path (y, z, arc length s in mm from the print line) for a stack of height h */
  private paperPath(h: number) {
    const pts: { y: number; z: number }[] = [];
    // into the printer under the print line (hidden)
    const P0 = { y: PRINTER.platenY, z: PRINTER.platenZ + PRINTER.platenR + 0.0006 };
    for (let i = 4; i >= 1; i--) pts.push({ y: P0.y - i * 0.006, z: P0.z - i * 0.0012 });
    // the rise, leaning back
    const dz = -Math.sin(PRINTER.lean);
    const dy = Math.cos(PRINTER.lean);
    const N1 = 40;
    for (let i = 0; i <= N1; i++) {
      const u = (i / N1) * PRINTER.rise;
      pts.push({ y: P0.y + dy * u, z: P0.z + dz * u });
    }
    // the curl over the back: tangent angle (in z,y) from up-and-back to down-and-back
    const P1 = pts[pts.length - 1];
    const phi1 = Math.PI / 2 + PRINTER.lean;
    const phi2 = (3 * Math.PI) / 2 - 0.06;
    const R = PRINTER.curlR;
    const cz = P1.z + R * Math.cos(phi1 + Math.PI / 2);
    const cy = P1.y + R * Math.sin(phi1 + Math.PI / 2);
    const N2 = 44;
    for (let i = 1; i <= N2; i++) {
      const ph = phi1 + ((phi2 - phi1) * i) / N2;
      pts.push({ z: cz + R * Math.cos(ph - Math.PI / 2), y: cy + R * Math.sin(ph - Math.PI / 2) });
    }
    // the fall to the stack
    const P2 = pts[pts.length - 1];
    const Rb = 0.03;
    const yEnd = h + Rb + 0.0005;
    const fz = Math.cos(phi2);
    const fy = Math.sin(phi2);
    const fallLen = Math.max(0.001, (P2.y - yEnd) / -fy);
    const N3 = 36;
    for (let i = 1; i <= N3; i++) {
      const u = (i / N3) * fallLen;
      pts.push({ z: P2.z + fz * u, y: P2.y + fy * u });
    }
    // bend onto the stack's top and lie flat along it (toward -z)
    const P3 = pts[pts.length - 1];
    const bz = P3.z + Rb * Math.cos(phi2 - Math.PI / 2);
    const by = P3.y + Rb * Math.sin(phi2 - Math.PI / 2);
    const N4 = 10;
    for (let i = 1; i <= N4; i++) {
      const ph = phi2 + ((Math.PI - phi2) * i) / N4;
      pts.push({ z: bz + Rb * Math.cos(ph + Math.PI / 2), y: by + Rb * Math.sin(ph + Math.PI / 2) });
    }
    const P4 = pts[pts.length - 1];
    const N5 = 14;
    for (let i = 1; i <= N5; i++) pts.push({ z: P4.z - (i / N5) * 0.255, y: P4.y });
    // arc lengths, 0 at the print line
    const out: { y: number; z: number; s: number }[] = [];
    let s = 0;
    const i0 = 4;
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) s += Math.hypot(pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z) * 1000;
      out.push({ ...pts[i], s });
    }
    const s0 = out[i0].s;
    for (const p of out) p.s -= s0;
    return { pts: out, stackZ: P4.z - 0.2794 / 2 + 0.012 };
  }

  private layPaper(h: number) {
    this.lastStackH = h;
    const { pts, stackZ } = this.paperPath(h);
    this.pathPts = pts;
    const n = pts.length;
    const pos = new Float32Array(n * 2 * 3);
    const pap = new Float32Array(n * 2 * 2);
    const uv = new Float32Array(n * 2 * 2);
    const hw = (PRINTER.paperW / 2) * MM;
    pts.forEach((p, i) => {
      for (let j = 0; j < 2; j++) {
        const k = i * 2 + j;
        pos.set([j ? hw : -hw, p.y, p.z], k * 3);
        pap.set([j ? PRINTER.paperW : 0, p.s], k * 2);
        uv.set([j, i / (n - 1)], k * 2);
      }
    });
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = this.paperGeo;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPaper', new THREE.BufferAttribute(pap, 2));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (!g.index || g.index.count !== idx.length) g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    if (this.stackMesh) this.stackMesh.position.z = stackZ;
  }

  // ---------------------------------------------------------------- build: the stack
  private buildStack(env: THREE.Texture) {
    const u: Record<string, THREE.IUniform> = { uH: { value: PRINTER.stackMin }, uPaper: { value: lin(SH.paper) }, uBar: { value: lin(SH.bar) } };
    this.stackU = u;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, envMap: env, envMapIntensity: 0.45 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSt;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvSt = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vSt; uniform float uH; uniform vec3 uPaper, uBar;\n${NOISE}`)
        .replace(
          '#include <map_fragment>',
          `{
            // sheet edges every ~0.1 mm, fold ridges every two sheets, the odd proud sheet
            float y = vSt.y * uH * 1000.0;
            float sheets = 0.5 + 0.5 * sin(y * 31.4);
            float fw = fwidth(y * 5.0);
            float ridge = mix(sheets, 0.5, clamp(fw, 0.0, 1.0));
            float proud = smoothstep(0.82, 0.95, vnoise(vec3(y * 0.35, vSt.x * 3.0, 0.0)));
            vec3 c = uPaper * (0.8 + 0.12 * ridge + 0.08 * proud);
            // the green bars show as a faint green tint on the fold faces
            c = mix(c, uBar * 0.9, 0.18 * step(0.5, fract(vSt.x * 4.0 + 0.5)));
            diffuseColor.rgb *= c;
          }`,
        );
    };
    mat.customProgramCacheKey = () => 'sh-log-stack-v1';
    const g = new THREE.BoxGeometry(PRINTER.paperW * MM, 1, 0.2794);
    g.translate(0, 0.5, 0);
    this.stackMesh = new THREE.Mesh(g, mat);
    this.group.add(this.stackMesh);
  }
}

// ---------------------------------------------------------------- the paper shader
const PAPER_GLSL = /* glsl */ `
varying vec2 vPaper;
uniform sampler2D uTape, uFont;
uniform float uTapeH, uTime, uFeed, uW, uX0, uLineOff;
uniform vec3 uPaper, uBar, uInk;
${NOISE}
const float LP = ${PRINTER.lp.toFixed(6)};
const float CW = ${PRINTER.cw.toFixed(6)};
const float DX = ${(PRINTER.cw / 6).toFixed(6)};
const float DY = ${(25.4 / 72).toFixed(6)};
const float TOP = ${((PRINTER.lp - 8 * (25.4 / 72)) / 2 + 0.12).toFixed(6)};
const float DOT_R = 0.215;

int fontByte(int g, int i){ return int(texelFetch(uFont, ivec2(g * 5 + i, 0), 0).r * 255.0 + 0.5); }

// one cell's ink coverage at p (mm inside the cell, from its top-left)
float cellInk(int g, vec2 p, float aa, float bold, float seed){
  float cov = 0.0;
  int i0 = int(floor(p.x / DX - 0.5));
  int j0 = int(floor(p.y / DY - 0.5));
  for (int di = -1; di <= 1; di++)
  for (int dj = 0; dj <= 1; dj++){
    int i = i0 + di; int j = j0 + dj;
    if (i < 0 || i > 4 || j < 0 || j > 7) continue;
    if (((fontByte(g, i) >> j) & 1) == 0) continue;
    vec2 c = vec2((float(i) + 0.5) * DX, (float(j) + 0.5) * DY);
    float h = hash12(vec2(seed + float(i) * 7.0, float(j) * 13.0 + seed * 0.37));
    c += (vec2(h, fract(h * 9.7)) - 0.5) * 0.045;
    float r = DOT_R * (0.86 + 0.24 * fract(h * 31.0));
    float d = length(p - c);
    cov = max(cov, 1.0 - smoothstep(r - aa, r + aa, d));
    if (bold > 0.5) {
      float d2 = length(p - c - vec2(DX * 0.5, 0.0));
      cov = max(cov, 1.0 - smoothstep(r - aa, r + aa, d2));
    }
  }
  return cov;
}

vec3 paperColor(vec2 P, bool front, out float inkCov){
  inkCov = 0.0;
  float fw = max(fwidth(P.x), fwidth(P.y));
  float y = uFeed - P.y / LP;          // tape line coordinate: line k centred on y = k
  float L = floor(y + 0.5);
  float cy = (y - L + 0.5) * LP;       // mm down from the top of the line's cell
  float form = L + uLineOff;           // line number on the form (pages of 66)
  // stock: off-white with fibre
  float fib = vnoise(vec3(P.x * 1.6, P.y * 0.32, 1.0)) * 0.55 + vnoise(vec3(P.x * 6.0, P.y * 1.9, 4.0)) * 0.3 + vnoise(vec3(P.x * 22.0, P.y * 9.0, 7.0)) * 0.15;
  vec3 col = uPaper * (0.955 + 0.06 * fib);
  // green bars: three lines green, three plain, inside the body
  float inBody = step(14.6, P.x) * step(P.x, uW - 14.6);
  float bar = step(mod(floor(form / 3.0), 2.0), 0.5) * inBody;
  col = mix(col, uBar * (0.96 + 0.05 * fib), bar * (front ? 1.0 : 0.35));
  // the tractor strips: margin perforations and the punched holes
  float tl = y + uLineOff;
  float hc = 3.0 * floor(tl / 3.0) + 1.5;
  float dyh = (tl - hc) * LP;
  for (int s = 0; s < 2; s++) {
    float dxh = (s == 0) ? P.x - 6.35 : (uW - 6.35) - P.x;
    float r = length(vec2(dxh, dyh));
    float rr = 1.98 + 0.05 * (vnoise(vec3(P * 9.0, 2.0)) - 0.5);
    if (r < rr) discard;
    col *= 1.0 - 0.12 * (1.0 - smoothstep(rr, rr + 0.35, r));
    float mp = (s == 0) ? abs(P.x - 12.7) : abs(P.x - (uW - 12.7));
    float slit = step(fract(P.y / 1.05), 0.55);
    col *= 1.0 - 0.35 * slit * (1.0 - smoothstep(0.05, 0.05 + fw, mp));
  }
  // the page's tear line (perforations across, between forms)
  float dB = abs(form - (floor(form / ${PRINTER.pageLines.toFixed(1)} + 0.5) * ${PRINTER.pageLines.toFixed(1)} - 0.5)) * LP;
  float perfDash = step(fract(P.x / 1.6), 0.62);
  col *= 1.0 - 0.45 * perfDash * (1.0 - smoothstep(0.06, 0.06 + fw, dB));
  // ink
  if (front && P.x > uX0 && L >= 0.0 && L < uTapeH) {
    float cx = (P.x - uX0) / CW;
    float c = floor(cx);
    if (c >= 0.0 && c < ${PRINTER.cols.toFixed(1)}) {
      vec4 cell = texelFetch(uTape, ivec2(int(c), int(L)), 0);
      int g = int(cell.r + 0.5);
      if (g > 0 && uTime >= cell.g) {
        // a slight wobble line to line, and character to character
        float wy = (hash12(vec2(L, 3.1)) - 0.5) * 0.14;
        float wx = (hash12(vec2(L, 7.7)) - 0.5) * 0.10 + (hash12(vec2(L * 1.3, c)) - 0.5) * 0.035;
        vec2 p = vec2((cx - c) * CW - wx, cy - TOP - wy);
        float aa = max(0.035, fw * 0.75);
        float cov = cellInk(g, p, aa, cell.a, L * 131.0 + c);
        // ribbon: the line's ink, worn in patches, a darker strike core
        float k = cell.b * (0.78 + 0.22 * vnoise(vec3(P * vec2(0.9, 2.2), 5.0)));
        k *= 0.9 + 0.1 * fib;
        inkCov = cov * min(1.0, k * 1.2);
        col = mix(col, uInk, clamp(inkCov, 0.0, 1.0));
      }
    }
  }
  if (!front) col *= 0.9;
  return col;
}
`;
