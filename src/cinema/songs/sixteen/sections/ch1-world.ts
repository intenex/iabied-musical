import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { ShHall, HALL, rackAt, type HallField, type HallState, type HallStreams } from '../../../heroes/sh-hall.ts';
import { Trails, lightWrite, strokeText, TRAIL } from '../../../heroes/sh-trails.ts';
import { ShLog } from '../../../heroes/sh-log.ts';
import { BellRow, CriticalLine, chorusEnv, sableLine, sableWrite, glyphColor, type ChorusState } from '../../../heroes/sh-chorus.ts';
import { clamp01, hash } from '../../../kit/anim.ts';
import { SH } from '../palette.ts';
import { nightHour, runClock } from '../night.ts';

/**
 * THE CHORUS WORLD (builder C; shared by ch1 and ch2, which differ only in
 * their config, cameras and words): A's hall with the shutter open, a hall
 * full of thought-trails (a GLSL family: lights running along the LED rails
 * and arcing over the aisles like nerves), Sable's script written in light
 * (glyph streams), the hook light-painted in caps, the row of listening bells
 * across a cross aisle, the gold critical line rising out of the task cluster,
 * and B's printer and panel in the control room.
 *
 *   const W = await ChorusWorld.create(ctx, cfg)     setup()
 *   W.prepare(t)                                       prepare() (the panel's readout)
 *   W.update(ctx, sub, { c, ... })                     update(), AFTER cin.shot(...)
 *
 * Positions are A's hall coordinates (metres; the glass at z = 0, the hall toward −z).
 */

// ---------------------------------------------------------------- config
export interface GlyphStream {
  /** script seed (which letters) and how many letters */
  seed: number;
  count: number;
  /** left baseline of the line, the writing direction, and the letters' body height (m) */
  origin: THREE.Vector3;
  right?: THREE.Vector3;
  up?: THREE.Vector3;
  height: number;
  /** writing window (song s) */
  t0: number;
  t1: number;
  /** era override (default the world's) */
  era?: number;
  width?: number;
  intensity?: number;
}
export interface HookWrite {
  text: string;
  t0: number;
  t1: number;
  origin: THREE.Vector3;
  right?: THREE.Vector3;
  up?: THREE.Vector3;
  height: number;
  align?: 'left' | 'center' | 'right';
}

/**
 * The hook written in light WORD BY WORD in step with the singing: word i is written over times[i] = [t0, t1]
 * (its sung word's onset to the next word's). In a line centred on `origin` (16:9), or stacked one word per row
 * (9:16), the first word on top. Returns HookWrite[] for WorldCfg.hooks.
 */
export function hookLine(text: string, times: [number, number][], o: { origin: THREE.Vector3; right?: THREE.Vector3; up?: THREE.Vector3; height: number; stacked?: boolean; lead?: number }): HookWrite[] {
  const words = text.split(' ');
  const R = (o.right ?? new THREE.Vector3(1, 0, 0)).clone();
  const U = (o.up ?? new THREE.Vector3(0, 1, 0)).clone();
  const k = o.height / 6;
  const lead = o.lead ?? 0.04;
  const widths = words.map((w) => strokeText(w).width * k);
  const space = 4.8 * k;
  const total = widths.reduce((a, b) => a + b, 0) + space * (words.length - 1);
  let x = -total / 2;
  return words.map((w, i) => {
    const [t0, t1] = times[Math.min(i, times.length - 1)];
    let origin: THREE.Vector3;
    if (o.stacked) origin = o.origin.clone().addScaledVector(U, (words.length - 1 - i) * o.height * 1.5 - ((words.length - 1) * o.height * 1.5) / 2);
    else {
      origin = o.origin.clone().addScaledVector(R, x + widths[i] / 2);
      x += widths[i] + space;
    }
    return { text: w, t0: t0 - lead, t1: Math.max(t0 + 0.1, t1 - lead), origin, right: R, up: U, height: o.height, align: 'center' as const };
  });
}
export interface WorldCfg {
  /** 'ch1' | 'ch2' | 'final' (seeds the ambient trails so each chorus differs) */
  id: string;
  /** Sable's script: 0 = the old round blue letters, 1 = the new branched violet language */
  era: number;
  /** bells: on the row ends either side of this cross aisle (0 = between blocks 0 and 1), rows 0..n-1, on these sides */
  bells: { cross: number; rows: number; sides: number[] };
  /** the critical line: foot position, height (m, foot to the Q.E.D. box), zeros drawn */
  line: { pos: THREE.Vector3; height: number; zeros: number; yaw?: number };
  streams: GlyphStream[];
  hooks: HookWrite[];
  /** what the printer adds (beyond the canonical program) and what it re-times */
  log: { prints: { text: string; at: number }[]; cues: { match: string; at: number }[]; tiles: { key: string; at: number }[]; feeds?: { n: number; at: number }[] };
  /** extra ambient thought-trails of the world's own (rail streaks, nerve arcs); 0, 0 = only the hall's streams */
  ambient: { rails: number; arcs: number };
  /** fixed fill lights (the GPU field's glow where a shot needs it), gated per shot by WorldUpdate.fills */
  fills?: { pos: THREE.Vector3; color: string; power: number; dist: number }[];
}

/** the bells' size (1 = a real 0.35 m alarm bell; bigger reads better down a long aisle) */
const BELL_SCALE = 1.5;
/** the lit bay behind each bell: the panel's width and height (m; a rack's end), its lamp's pool (colour, how far it
 *  falls off as a share of the panel's height, where it sits over the floor as a share of the height), the steel's
 *  darkest level and the panel's overall level (each shot's gain multiplies it; WorldUpdate.bays) */
const BELL_BAY = { w: 1.2, h: 2.4, color: '#DDE4E8', fall: 0.72, at: 0.72, floor: 0.2, level: 0.62 };
/** how many point lights ride the writing pens */
const PEN_LIGHTS = 3;
/** a pen light's power (three.js units) */
const PEN_POWER = 2.2;

/** the bays behind the bells: one lit steel panel per mount (a canvas, instanced): brushed steel, a seam, a vent strip,
 *  bolts and a blank plate, under a warm pool from a small lamp over the bell, falling away toward the panel's edges */
function bellBays(mounts: { pos: THREE.Vector3; yaw: number }[]) {
  const B = BELL_BAY;
  const W = 512, H = 1024;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  // the steel: a dark brushed field
  c.fillStyle = '#8c9096';
  c.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 2) {
    c.fillStyle = `rgba(${y % 7 < 3 ? '255,255,255' : '0,0,0'},${0.012 + hash(y * 1.37) * 0.03})`;
    c.fillRect(0, y, W, 2);
  }
  // the seam and the bay's frame
  c.fillStyle = 'rgba(0,0,0,0.65)';
  c.fillRect(W / 2 - 2, 0, 4, H);
  c.lineWidth = 8;
  c.strokeStyle = 'rgba(0,0,0,0.75)';
  c.strokeRect(10, 10, W - 20, H - 20);
  c.strokeStyle = 'rgba(255,255,255,0.14)';
  c.lineWidth = 2;
  c.strokeRect(16, 16, W - 32, H - 32);
  // the vent strips
  c.fillStyle = 'rgba(0,0,0,0.8)';
  for (const vx of [58, W - 96]) for (let y = 70; y < H - 70; y += 15) for (let x = vx; x < vx + 38; x += 13) { c.beginPath(); c.arc(x + (Math.floor(y / 15) % 2) * 6, y, 3.2, 0, Math.PI * 2); c.fill(); }
  // the bolts
  for (const bx of [30, W - 30]) for (let y = 40; y < H; y += 128) {
    c.fillStyle = 'rgba(0,0,0,0.6)';
    c.beginPath(); c.arc(bx, y, 7, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.3)';
    c.beginPath(); c.arc(bx - 1, y - 1, 4.5, 0, Math.PI * 2); c.fill();
  }
  // the lamp's pool over it all (multiplied)
  c.globalCompositeOperation = 'multiply';
  const py = H * (1 - B.at);
  const g = c.createRadialGradient(W / 2, py, H * 0.04, W / 2, py, H * B.fall);
  const lo = Math.round(B.floor * 255);
  const glow = new THREE.Color(B.color);
  const col = (k: number) => `rgb(${Math.round(255 * glow.r ** 0.45 * k + lo * (1 - k))},${Math.round(255 * glow.g ** 0.45 * k + lo * (1 - k))},${Math.round(255 * glow.b ** 0.45 * k + lo * (1 - k))})`;
  for (const [u, k] of [[0, 1], [0.25, 0.72], [0.5, 0.36], [0.75, 0.12], [1, 0]] as const) g.addColorStop(u, col(k));
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0x000000 });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(B.w, B.h), mat, mounts.length);
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const Yup = new THREE.Vector3(0, 1, 0);
  const S = new THREE.Vector3(1, 1, 1);
  mounts.forEach((m, i) => {
    Q.setFromAxisAngle(Yup, m.yaw);
    const out = new THREE.Vector3(0, 0, 0.003).applyQuaternion(Q);
    M.compose(new THREE.Vector3(m.pos.x, B.h / 2, m.pos.z).sub(out), Q, S);
    mesh.setMatrixAt(i, M);
  });
  mesh.frustumCulled = false;
  return { mesh, mat };
}

// ---------------------------------------------------------------- the ambient trail family (GLSL)
/**
 * kind 0: a light running along an LED rail (x, y fixed; z sweeps over `span` from zStart, wrapping, the light
 *         dark near the wrap); kind 1: a nerve arc hopping over the main aisle from one rack face to the other.
 * A = (x, y, zStart, speed), B = (span, phase, lift, kind)
 */
const AMBIENT_GLSL = /* glsl */ `
  uniform float uBreath;
  vec4 trailPath(float id, float seed, float s, vec4 A, vec4 B){
    if (B.w < 0.5) {
      float f = fract(s * A.w / B.x + B.y);
      float z = A.z - f * B.x;
      float lv = smoothstep(0.0, 0.12, f) * smoothstep(1.0, 0.88, f);
      // a faint wander up and down the rail stack
      float y = A.y + sin(s * 0.9 + seed * 40.0) * 0.04;
      return vec4(A.x, y, z, lv * (0.7 + 0.3 * uBreath));
    }
    // a hop from x = A.x to x = -A.x, advancing B.x in z, arching B.z above the start height
    float f = fract(s * A.w + B.y);
    vec3 a = vec3(A.x, A.y, A.z);
    vec3 b = vec3(-A.x, A.y + (seed - 0.5) * 0.8, A.z - B.x);
    vec3 p = mix(a, b, f);
    p.y += sin(3.14159 * f) * B.z * (1.0 + 0.25 * uBreath);
    float lv = sin(3.14159 * f);
    return vec4(p, lv * lv);
  }`;

export interface WorldUpdate {
  c: ChorusState;
  /** the hall's light (overrides) */
  field?: Partial<HallField>;
  /** the hall breathes on every sung "I" and on the kick */
  breath?: number;
  /** ambient trails' gain and exposure (s) */
  ambientGain?: number;
  exposure?: number;
  /** glyph streams' gain, exposure and colour shift toward violet */
  glyphGain?: number;
  glyphExposure?: number;
  violet?: number;
  /** hook light-painting gain */
  hookGain?: number;
  /** bells: where the ears turn (world), and how strongly they reflect the hall (1) */
  listenAt?: THREE.Vector3;
  bellShine?: number;
  /** critical line overrides */
  lineShow?: number;
  lineGlow?: number;
  /** the Q.E.D. sign's gloss (sh-chorus.ts QED_GLOSS): 1 in the shot that faces the sign, else 0 (the default) */
  lineGloss?: number;
  /** hall extras */
  haze?: number;
  reflect?: number;
  roomLight?: number;
  tripod?: boolean;
  /** the lit bays behind the bells: their level (0 hides them; default 0) */
  bays?: number;
  /** fill lights' levels (by index into cfg.fills; default 1) */
  fills?: number[];
  /** the pen lights' gain (0 = off) */
  penLights?: number;
  /** the hall's own streams (A's HallStreams; merged over the world's defaults) */
  streams?: HallStreams;
  /** dawn through the skylight 0..1 (the final chorus) */
  dawn?: number;
  /** anything else for hall.update (merged last) */
  hall?: Partial<HallState>;
}

/**
 * STABLE API (builder E's final chorus imports it too; it may only grow):
 *   ChorusWorld.create(ctx, cfg) · prepare(t) · update(ctx, sub, WorldUpdate) · firstBell() · jobLine(match) · jobLineKey(key)
 *   hookLine(text, times, { origin, right?, up?, height, stacked? }) → HookWrite[] (the hook written word by word)
 *   readonly hall (ShHall), log (ShLog), row (BellRow), line (CriticalLine), glyphs / hooks (Trails),
 *   ambient (Trails | null), aisleZ, pens, cfg
 */
export class ChorusWorld {
  readonly hall!: ShHall;
  readonly log!: ShLog;
  readonly row!: BellRow;
  /** the lit bays behind the bells (`bellBays`) */
  bays!: ReturnType<typeof bellBays>;
  readonly line!: CriticalLine;
  readonly ambient: Trails | null = null;
  readonly glyphs!: Trails;
  readonly hooks!: Trails;
  readonly cfg!: WorldCfg;
  /** every glyph stream's pen (its light falls on the brass, the glass and the floor as it writes) */
  pens: { s: GlyphStream; penAt: (t: number, out?: THREE.Vector3) => { pos: THREE.Vector3; on: number }; color: THREE.Color }[] = [];
  /** point lights that ride the busiest pens, and the fill lights the config asks for */
  penLights: THREE.PointLight[] = [];
  fills: THREE.PointLight[] = [];
  /** the cross aisle's centre line (z) and its x range where the bells hang */
  aisleZ = 0;
  bellX: number[] = [];

  static async create(ctx: SectionCtx, cfg: WorldCfg) {
    const w = new ChorusWorld();
    await w.build(ctx, cfg);
    return w;
  }

  private async build(ctx: SectionCtx, cfg: WorldCfg) {
    const cin = ctx.cin;
    const self = this as { -readonly [K in keyof ChorusWorld]: ChorusWorld[K] };
    self.cfg = cfg;
    self.hall = await ShHall.create(cin, { reflect: true });
    ctx.group.add(this.hall.group);

    // ---- the log: printer and panel in the control room
    self.log = await ShLog.create(cin, ctx.clock);
    this.log.group.position.copy(HALL.slots.printer);
    this.log.group.rotation.y = HALL.slots.printerYaw;
    this.log.panel.group.position.copy(HALL.slots.panel);
    this.log.panel.group.rotation.y = HALL.slots.panelYaw;
    ctx.group.add(this.log.group, this.log.panel.group);
    for (const q of cfg.log.cues) this.log.cue(q.match, q.at);
    for (const p of cfg.log.prints) this.log.printLine(p.text, p.at, { stamp: true });
    for (const k of cfg.log.tiles) this.log.panel.set(k.key, k.at, 'on');
    // a few blank lines after a cue bring its printed line up out of the printer into view
    for (const f of cfg.log.feeds ?? []) this.log.feed(f.n, f.at);
    this.log.compile();

    // ---- the bells across the cross aisle (row ends on both faces)
    const b = cfg.bells.cross;
    const backZ = rackAt(1, 0, b, 24).z - HALL.rack.w / 2; // the block's back end (faces −z)
    const frontZ = rackAt(1, 0, b + 1, 0).z + HALL.rack.w / 2; // the next block's front end (faces +z)
    this.aisleZ = (backZ + frontZ) / 2;
    const mounts: { pos: THREE.Vector3; yaw: number }[] = [];
    for (const side of cfg.bells.sides)
      for (let k = 0; k < cfg.bells.rows; k++) {
        const x = rackAt(side, k, b, 24).x;
        this.bellX.push(x);
        mounts.push({ pos: new THREE.Vector3(x, 1.86, backZ - 0.004), yaw: Math.PI });
        mounts.push({ pos: new THREE.Vector3(x + side * 0.0, 1.86, frontZ + 0.004), yaw: 0 });
      }
    // order down the aisle (nearest the main aisle first) so `show` and `listen` stagger outward
    mounts.sort((p, q) => Math.abs(p.pos.x) - Math.abs(q.pos.x));
    self.row = await BellRow.create(cin, { mounts, env: chorusEnv(cin.renderer), scale: BELL_SCALE });
    ctx.group.add(this.row.group);
    // the row ends the bells hang on, each in its own small lamp's pool (sweep 8: the bells floated in black, the aisle
    // had no walls; the racks' shader ignores scene lights, so the pool is painted: `BELL_BAY`)
    self.bays = bellBays(mounts);
    ctx.group.add(this.bays.mesh);

    // ---- the critical line, rising out of the task cluster
    self.line = await CriticalLine.create(cin, { height: 3, zeros: cfg.line.zeros });
    const k = cfg.line.height / 3;
    this.line.group.scale.setScalar(k);
    this.line.group.position.copy(cfg.line.pos);
    this.line.group.rotation.y = cfg.line.yaw ?? 0;
    ctx.group.add(this.line.group);

    // ---- ambient thought-trails of our own (rails + nerve arcs), beyond the hall's streams
    const nR = cfg.ambient.rails;
    const nA = cfg.ambient.arcs;
    const amb = nR + nA > 0 ? new Trails({ count: nR + nA, segments: 28, glsl: AMBIENT_GLSL, uniforms: { uBreath: { value: 0 } } }) : null;
    self.ambient = amb;
    let i = 0;
    for (let r = 0; r < nR; r++, i++) {
      const h = (n: number) => hash(r * 7.13 + n * 1.37 + (cfg.id === 'ch2' ? 50 : 0));
      // faces: row 0 (x ±2.0, facing the main aisle) mostly, and the cold aisle faces (x ±5.6 / ±7.4)
      const side = h(1) < 0.5 ? -1 : 1;
      const face = h(2);
      const x = side * (face < 0.62 ? 2.02 : face < 0.82 ? 5.58 : 7.42);
      const server = Math.floor(h(3) * 10);
      const y = HALL.rack.serverY0 + server * HALL.rack.serverPitch + 0.06;
      const block = Math.floor(h(4) * h(4) * 3);
      const z0 = -4 - block * 22.4;
      const speed = 3 + h(5) * 11;
      const violet = h(6) < cfg.era * 0.7;
      amb!.setData(i, [x, y, z0, speed], [20, h(7), 0, 0], { ...(violet ? TRAIL.violet : TRAIL.blue), width: 0.016 + h(8) * 0.014, intensity: 0.7 + h(9) * 0.8, speedRef: 6, seed: h(10), dashHz: h(11) < 0.3 ? 100 : 0, dashDuty: 0.55 });
    }
    for (let a = 0; a < nA; a++, i++) {
      const h = (n: number) => hash(a * 3.71 + n * 2.11 + 900 + (cfg.id === 'ch2' ? 70 : 0));
      const side = h(1) < 0.5 ? -1 : 1;
      const y = 0.6 + h(2) * 1.6;
      const z = -5 - h(3) * h(3) * 40;
      const rate = 0.18 + h(4) * 0.35;
      const violet = h(6) < cfg.era * 0.7;
      amb!.setData(i, [side * 2.02, y, z, rate], [1.5 + h(5) * 6, h(7), 1.2 + h(8) * 2.4, 1], { ...(violet ? TRAIL.violet : TRAIL.blue), width: 0.02, intensity: 0.9 + h(9) * 0.6, speedRef: 4, seed: h(10) });
    }
    if (amb) {
      amb.build();
      ctx.group.add(amb.mesh);
    }

    // ---- Sable's script written in light
    const lines = cfg.streams.map((s) => ({ s, set: sableLine(s.seed, s.count, s.era ?? cfg.era) }));
    const nG = lines.reduce((n, l) => n + (l.set.glyphs?.length ?? 1), 0);
    self.glyphs = new Trails({ count: Math.max(1, nG), segments: 40, samples: 64 });
    for (const { s, set } of lines) {
      const era = s.era ?? cfg.era;
      const col = glyphColor(era);
      const w = sableWrite(set, { origin: s.origin, right: s.right, up: s.up, height: s.height, t0: s.t0, t1: s.t1, wobble: 0.004 });
      this.pens.push({ s, penAt: w.penAt, color: col.clone() });
      for (const p of w.paths) this.glyphs.add(p.fn, { t0: p.t0, t1: p.t1, color: col, core: era > 0.5 ? SH.violetHot : SH.core, width: s.width ?? 0.022, intensity: s.intensity ?? 1.4, speedRef: 0, head: 1 });
    }
    this.glyphs.build();
    ctx.group.add(this.glyphs.mesh);
    for (let i = 0; i < PEN_LIGHTS; i++) {
      const L = new THREE.PointLight(0xffffff, 0, 3.5, 2);
      this.penLights.push(L);
      ctx.group.add(L);
    }
    for (const f of cfg.fills ?? []) {
      const L = new THREE.PointLight(new THREE.Color(f.color), f.power, f.dist, 2);
      L.position.copy(f.pos);
      this.fills.push(L);
      ctx.group.add(L);
    }

    // ---- the hook, light-painted in caps (the single-stroke font)
    // smooth: false keeps the caps' corners (the font's smoothing rounds N and M into other letters)
    const hookPaths = cfg.hooks.flatMap((hk) => lightWrite(hk.text, { origin: hk.origin, right: hk.right, up: hk.up, height: hk.height, t0: hk.t0, t1: hk.t1, align: hk.align ?? 'center', wobble: 0.006, smooth: false }).paths);
    self.hooks = new Trails({ count: Math.max(1, hookPaths.length), segments: 64, samples: 160 });
    for (const p of hookPaths) this.hooks.add(p.fn, { t0: p.t0, t1: p.t1, keep: true, ...TRAIL.blue, width: 0.075, intensity: 1.5, speedRef: 0, head: 1 });
    this.hooks.build();
    ctx.group.add(this.hooks.mesh);
  }

  /** the first tape line of the printed job whose text contains `match` (-1 if none) */
  jobLine(match: string) {
    this.log.compile();
    const j = this.log.jobs.find((x) => x.text.includes(match) && x.lines.length);
    return j ? j.lines[0] : -1;
  }

  /** the first tape line of the SHARED.log entry with this `key` (-1 if none; keys are never translated) */
  jobLineKey(key: string) {
    return this.log.jobByKey(key)?.lines[0] ?? -1;
  }

  /** the bell nearest the main aisle on the near block's back face (S4's close-up) */
  firstBell() {
    return this.row.bells[0];
  }

  prepare(t: number) {
    this.log.prepare(t);
  }

  update(ctx: SectionCtx, sub: SubFrame, o: WorldUpdate) {
    const cin = ctx.cin;
    const t = sub.t;
    const clock = ctx.clock;
    const hour = nightHour(clock, t);
    const kick = clock.audio.kickP(t, 0.12);
    const breath = clamp01(o.breath ?? 0);
    const swell = 1 + 0.5 * o.c.cue.i + 0.25 * kick;
    this.hall.update(cin, {
      t,
      field: { run: 1, breath: 0.35 + breath * 0.5, kick: Math.max(kick, o.c.cue.i), violet: o.violet ?? 0, ...o.field },
      banks: 0,
      haze: o.haze ?? 1,
      dawn: o.dawn ?? 0,
      stars: { hour, open: true },
      room: { light: o.roomLight ?? 0.25, green: 1, door: 0 },
      tripod: { shutter: 1, timer: runClock(clock, t), limit: 16, hand: hour, visible: o.tripod ?? true },
      floor: { reflect: o.reflect ?? 0.55 },
      streams: { level: (o.ambientGain ?? 1) * swell, exposure: o.exposure ?? 2.2, rail: 1, arc: 0.25, violet: o.violet ?? 0, ...o.streams },
      ...o.hall,
    });
    const pxH = cin.pxH;
    const ex = o.exposure ?? 1.6;
    if (this.ambient) {
      (this.ambient.mat.uniforms.uBreath as { value: number }).value = Math.max(breath, o.c.cue.i);
      this.ambient.update(t, { exposure: ex, gain: (o.ambientGain ?? 1) * swell, shift: o.violet ? { color: SH.violet, amount: o.violet } : undefined, tailFade: 0.6 }, pxH);
    }
    this.glyphs.update(t, { exposure: o.glyphExposure ?? 2.4, gain: (o.glyphGain ?? 1) * (1 + 0.3 * o.c.cue.i), tailFade: 0.8 }, pxH);
    this.hooks.update(t, { exposure: 99, gain: o.hookGain ?? 1, tailFade: 0 }, pxH);
    // the bells: appear on "Every", ears turn on "listening", lamps stay green
    this.row.update({ t, show: o.c.bells.show, listen: o.c.bells.listen, listenAt: o.listenAt ?? new THREE.Vector3(14, 2.3, this.aisleZ), ring: 0, lamp: 1, flutter: o.c.bells.pass > 0 && o.c.bells.pass < 1 ? 1 : 0.15, shine: o.bellShine ?? 1 });
    this.line.update({ t, ...o.c.pen, show: (o.lineShow ?? 1) * o.c.pen.show, glow: o.lineGlow ?? 1, gloss: o.lineGloss ?? 0 });
    this.log.update(t);
    // light from the writing: the PEN_LIGHTS pens writing now (nearest first in the list order)
    let n = 0;
    const g = o.penLights ?? 1;
    for (const p of this.pens) {
      if (n >= PEN_LIGHTS) break;
      if (t < p.s.t0 || t > p.s.t1) continue;
      const r = p.penAt(t);
      const L = this.penLights[n++];
      L.position.copy(r.pos);
      L.color.copy(p.color).lerp(new THREE.Color(1, 1, 1), 0.35);
      L.intensity = PEN_POWER * g;
    }
    for (; n < PEN_LIGHTS; n++) this.penLights[n].intensity = 0;
    const bayK = (o.bays ?? 0) * BELL_BAY.level;
    this.bays.mesh.visible = bayK > 0.001;
    this.bays.mat.color.setScalar(bayK);
    this.fills.forEach((L, i) => (L.intensity = (this.cfg.fills![i].power) * (o.fills?.[i] ?? 1)));
  }
}
