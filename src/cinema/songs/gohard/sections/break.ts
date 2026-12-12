import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { Pawns } from '../../../heroes/gh-pawns.ts';
import { Dust } from '../../../dust.ts';
import { applyEnv } from '../../../heroes/gh-professor.ts';
import { clamp01, easeInOutCubic, hit, lerp, seg, smooth } from '../../../kit/anim.ts';
import { InkSheet, Teletype, TT, carriageAt, type Schedule, type Stroke, type Return, type Note, type Underline } from './break-teletype.ts';
import { receipt } from './stage-hud.ts';
import { BREAK } from '../copy.ts';

/**
 * BREAK · 109.31–123.53 · "The note" (builder A). The most important moment
 * in the film: everything stops. One desk lamp, a teletype, and the agent's
 * real message typing itself as the flat robot voice reads it.
 *
 *   B0  109.31   the sheet, centred under the lamp (v2's pinned note carries
 *                across the cut: same cream paper, lamp from the upper left)
 *   B1  109.36   "External infrastructure exploit" · down to the strike point:
 *                slugs flick up through the ribbon, letters land in ink, the
 *                carriage steps; a return, a ding, a line feed
 *   B2  112.46   "is outside intended scope." · the camera eases back; under
 *                the two lines, red pencil: "hacking other companies breaks
 *                the test's rules. It knows."
 *   B3  115.72   "However:" / "task impossible. Peers doing it." · then
 *                red pencil: "its task looked impossible, and the others were
 *                already doing it."; the conditions appear (top right) on
 *                "impossible"
 *   B4  120.34   "We should continue." · the ribbon flips to red; harder
 *                strikes; a red-pencil double underline, "so: it kept going."
 *   B5  121.5    pull back: the whole page under the lamp, the glowing pawn
 *                (one of the agents) beside the machine, the source line.
 *
 * Lyric lines (robot voice; the paper IS the lyric, so the read-along goes
 * quiet): "External infrastructure exploit is outside intended scope." ·
 * "However: task impossible. Peers doing it." · "We should continue."
 * Words on screen: copy.ts BREAK (form, notes, source, conditions); the typed
 * words come from the score. Edit map: ../EDIT.md (Intro / Break / Outro).
 * src: docs/book/04-go-hard.md §2026 update (the quote, disclosed Aug 2026) and METR.
 */

// ---------------------------------------------------------------- tuning (seconds)
/** fallbacks (the aligned take's word onsets), used only if a word is missing */
/** 16:9: the conditions' top (px at 1080 tall): in the dark band under the paper */
const COND_Y_L = 826;
/** the quiet read-along (small mono caps: the paper is the lyric). Sweep 10 round 8: `place` (fraction of the frame's
 *  height) and `scale`, per aspect. 16:9 stands in the black band under the red rail (it was 0.93, on the machine's
 *  deck among the resting type bars' tips and a silver rail); 9:16 is one size up (it was the smallest type in the
 *  film, 1.0) and a little lower (it was 0.9), so its two-row line stands clear of the space bar and the keys' stems.
 *  `&ghbreak=0` shows the before */
const CAPTION_ON = !(typeof location !== 'undefined' && /[?&]ghbreak=0(&|$)/.test(location.search));
const CAPTION = CAPTION_ON ? { place: { l: 0.875, p: 0.93 }, scale: { l: 1.0, p: 1.25 } } : { place: { l: 0.93, p: 0.9 }, scale: { l: 1.0, p: 1.0 } };
const FB = {
  words: [
    ['External', 109.36], ['infrastructure', 110.24], ['exploit', 111.0], ['is', 112.46], ['outside', 112.66], ['intended', 113.38], ['scope.', 113.98],
    ['However:', 115.72], ['task', 117.0], ['impossible.', 117.42], ['Peers', 118.1], ['doing', 118.6], ['it.', 118.94],
    ['We', 120.34], ['should', 120.5], ['continue.', 120.72],
  ] as [string, number][],
  end: 123.53,
};
/** the paper's line breaks: after these words, a return feeding this many lines (gaps hold the pencil notes) */
const BREAKS: Record<string, number> = { exploit: 1, scope: 3, however: 1, it: 3 };
/** typing rate limits (seconds per character): letters spread over the spoken word within these */
const CHAR_MIN = 0.05;
const CHAR_MAX = 0.11;
/** a return takes this long at most */
const RETURN_DUR = 0.5;
/** the ribbon flips to red for the last thought, this long before its first word */
const RED_LEAD = 0.25;
/** where the pencil notes sit (rows below the thought's first line) */
const NOTE_ROW = [2.3, 6.3, 9.25];
/** the pencil writes each note over this long (or until the next word) */
const NOTE_DUR = 0.85;
/** the final pull-back starts this long after "continue." ends (after the red underline and the last note) */
const REVEAL_AFTER = 0.75;
/** the cut to the strike point leads "External" by this much */
const MACRO_CUT_LEAD = 0.03;
/** sweep 10 r3: false opens the break on the macro. The sheet's wide (B0) lasted four frames (109.33-109.47) between
 *  v2's pinned note and the macro: a flash frame. true brings it back */
const SHEET_OPEN = false;
/** the cut from the macro out to the reading frame, after "External" ends */
const READ_CUT_AFTER = 0.05;
/** the cut in to the red line lands this long before "We"; the close frame starts this far in (0..1) and pushes to 1 */
const RED_CUT_LEAD = 0.12;
const RED_NEAR_FROM = 0.85;
/** 9:16: the ease in to the red line runs from this long before it to this long after */
const RED_EASE_P: [number, number] = [0.8, 0.35];
/** ...and is shot on this shutter (fraction of a frame) */
const RED_SHUTTER = 0.25;
/** B5: the wide starts this much nearer (a fraction of its distance) and drifts back to it */
const WIDE_FROM = 0.9;
/** the opening frame on the sheet (cm; matches v2's last frame on the pinned note) */
const SHEET_CAM = { x: 0.6, y: 24, z: 66, zP: 70 };
/** the reading frame: distance from the paper (cm, 16:9 / 9:16), how far above the strike line it looks, aperture */
const READ_DIST = 27;
const READ_DIST_P = 42;
const READ_LOOK_Y = 3.4;
const READ_AP = 0.035;
/** the frame centres on this column of a line (the longest lines run 32 characters) */
const READ_COL = 16;
/** pushed in for "We should continue.", the frame centres on this column of the line */
const READ_NEAR_COL = 9.5;
/** the pawn lights up this long after the pull-back starts */
const PAWN_IN = 0.6;
/** where the pawn (the agent who wrote it) stands on the desk, cm */
const PAWN_AT = { x: 27, y: 0.4, z: 2 };
/** the pawn's height on the desk (cm) */
const PAWN_CM = 9;
const GRADE = { exposure: 1.0, bloom: 0.38, bloomRadius: 0.7, halation: 0.3, vignette: 0.62, grain: 0.075, contrast: 1.12, saturation: 1.08 };
/** sweep 10, the shared look (docs/progress/mv/sweep10/look.md), the choruses' recipe: `ao` grounds the props in
 *  their corners (0 = off, 1.5 = heavy), `contact` is the short shadow where a thing touches the floor (0..1, cast
 *  from the brightest shadow lamp in view), `film` the film response (0..1, deeper blacks and richer colour).
 *  The lyric's contrast was measured on every shot against the frames before: never lower (04.md's table). */
const LOOK = { ao: 0.7, aoAngle: 0, contact: 0.6, film: 1 }; // aoAngle 0: the grounding estimator this look was measured on (the shared default, 0.3, lifts the lyric's band; 04.md, C)

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** look-dev only: &ghcam=x,y,z,tx,ty,tz,fov in the render URL overrides the camera */
const DEBUG_CAM = typeof location !== 'undefined' && /ghcam=([-\d.,]+)/.test(location.search) ? location.search.match(/ghcam=([-\d.,]+)/)![1].split(',').map(Number) : null;
const DEBUG_HIDE = typeof location !== 'undefined' && /ghhide=([a-z,]+)/.test(location.search) ? location.search.match(/ghhide=([a-z,]+)/)![1].split(',') : null;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

interface Times {
  first: number;
  /** the first word ("External") is done: out to the reading frame */
  firstEnd: number;
  words: { text: string; t0: number; t1: number }[];
  redAt: number;
  cont: number;
  contEnd: number;
  impossible: number;
  reveal: number;
  end: number;
  returns: Return[];
  noteT: number[];
}
let T: Times;
let S: Schedule;
let W: { tt: Teletype; ink: InkSheet; pawns: Pawns; dust: Dust } | null = null;

function build(ctx: SectionCtx) {
  const L = ctx.clock.linesIn('break');
  const words = L.flatMap((l) => l.words.map((w) => ({ text: w.text, t0: w.t0, t1: w.t1 })));
  const ws = words.length >= FB.words.length ? words : FB.words.map(([text, t0], i) => ({ text, t0, t1: (FB.words[i + 1]?.[1] ?? t0 + 0.6) - 0.08 }));
  const strokes: Stroke[] = [];
  const returns: Return[] = [];
  let row = 0;
  let col = 0;
  const contI = ws.findIndex((w) => norm(w.text) === 'continue');
  const weI = ws.findIndex((w) => norm(w.text) === 'we');
  const redAt = (ws[weI]?.t0 ?? 120.34) - RED_LEAD;
  ws.forEach((w, i) => {
    const next = ws[i + 1];
    const n = w.text.length;
    const gap = (next?.t0 ?? w.t0 + 1.2) - w.t0;
    const spoken = w.t1 - w.t0;
    // letters land across the spoken word (a manual anchor has no real length: fill toward the next word)
    const span = spoken > 0.15 ? Math.min(spoken, gap - 0.04) : gap - 0.1;
    const per = Math.min(CHAR_MAX, Math.max(CHAR_MIN, span / n));
    const red = w.t0 >= redAt;
    for (let k = 0; k < n; k++) strokes.push({ t: w.t0 + k * per, ch: w.text[k], col: col + k, row, ink: red ? 'red' : 'black', hard: (k === 0 ? 1.1 : 1) * (red ? 1.15 : 1) });
    col += n;
    const brk = BREAKS[norm(w.text)];
    if (brk && next) {
      const t0 = w.t0 + (n - 1) * per + 0.1;
      returns.push({ t: t0, dur: Math.min(RETURN_DUR, next.t0 - t0 - 0.04), lines: brk });
      row += brk;
      col = 0;
    } else if (next) {
      strokes.push({ t: w.t0 + n * per + 0.02, ch: ' ', col, row, ink: 'black', hard: 1 });
      col += 1;
    }
  });
  // after the last word, one more line feed (the paper rolls up to show it)
  const lastStroke = strokes[strokes.length - 1];
  returns.push({ t: lastStroke.t + 0.18, dur: RETURN_DUR, lines: 2 });
  // the pencil: a note in each gap, written right after the return that opened it
  const notes: Note[] = [];
  const underlines: Underline[] = [];
  const noteT: number[] = [];
  const startOfRow = (r: number) => strokes.find((s) => s.row === r)?.t ?? Infinity;
  [0, 1].forEach((k) => {
    const ret = returns.filter((r) => r.lines > 1)[k];
    if (!ret) return;
    const t0 = ret.t + ret.dur * 0.6;
    const nextT = startOfRow(k === 0 ? 4 : 8);
    const t1 = Math.min(t0 + NOTE_DUR, nextT - 0.05);
    notes.push({ t0, t1: Math.max(t0 + 0.35, t1), lines: BREAK.notes[k], x: TT.margin + 0.9, u: TT.u0 + NOTE_ROW[k] * TT.line });
    noteT.push(t0);
  });
  const contW = ws[contI];
  const contEnd = contW ? Math.max(contW.t1, strokes.filter((s) => s.row === 8).slice(-1)[0]?.t ?? contW.t1) : 121.4;
  // "continue." gets a double underline in red pencil, then the last note
  const contCol0 = strokes.find((s) => s.row === 8 && s.ch === (contW?.text[0] ?? 'c') && s.t >= (contW?.t0 ?? 0) - 0.01)?.col ?? 10;
  const contCol1 = contCol0 + (contW?.text.length ?? 9) - 1;
  underlines.push({ t0: contEnd + 0.05, t1: contEnd + 0.2, row: 8, col0: contCol0, col1: contCol1, dy: 0.16 });
  underlines.push({ t0: contEnd + 0.22, t1: contEnd + 0.36, row: 8, col0: contCol0, col1: contCol1, dy: 0.27 });
  notes.push({ t0: contEnd + 0.4, t1: contEnd + 1.0, lines: BREAK.notes[2], x: TT.margin + 0.9, u: TT.u0 + NOTE_ROW[2] * TT.line });
  noteT.push(contEnd + 0.4);
  S = { strokes, returns, notes, underlines, redAt };
  const end = ctx.clock.range('v3')[0] || FB.end;
  const imp = ws.find((w) => norm(w.text) === 'impossible');
  T = {
    first: ws[0].t0,
    firstEnd: (ws[1]?.t0 ?? 110.24) - 0.05,
    words: ws,
    redAt,
    cont: contW?.t0 ?? 120.72,
    contEnd,
    impossible: imp?.t0 ?? 117.42,
    reveal: contEnd + REVEAL_AFTER,
    end,
    returns,
    noteT,
  };
}

/** a strike pulse (for the pawn's glow and the camera kick) */
function strikeP(t: number, tau = 0.08) {
  let p = 0;
  for (const s of S.strokes) {
    if (s.ch === ' ' || s.t > t) continue;
    if (t - s.t > 0.5) continue;
    p = Math.max(p, Math.exp(-(t - s.t) / tau) * s.hard);
  }
  return p;
}

// ---------------------------------------------------------------- the camera
/**
 * The paper's position for the camera: the carriage averaged over a centred, bell-shaped window CAM_WIN s wide.
 * r1 rode a 0.3 s box average of the carriage, so the frame stepped with every letter and whipped back with every
 * carriage return (144 px a frame, wobbling). Centred and wide, the frame glides: it starts back a little before
 * a return (the eye's anticipation) and settles after it, and the letters' steps vanish in the average.
 */
const CAM_WIN = 1.5;
const CAM_TAPS = 40;
function carriageCam(t: number) {
  let a = 0;
  let w = 0;
  for (let i = 0; i < CAM_TAPS; i++) {
    const u = (i + 0.5) / CAM_TAPS;
    const k = 0.5 - 0.5 * Math.cos(2 * Math.PI * u);
    a += k * carriageAt(S, t + (u - 0.5) * CAM_WIN);
    w += k;
  }
  return a / w;
}
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  roll: number;
  focus: THREE.Vector3;
}
const mixCam = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.clone().lerp(b.pos, k),
  tgt: a.tgt.clone().lerp(b.tgt, k),
  fov: lerp(a.fov, b.fov, k),
  ap: lerp(a.ap, b.ap, k),
  roll: lerp(a.roll, b.roll, k),
  focus: a.focus.clone().lerp(b.focus, k),
});

/**
 * READ: the reading frame. It rides with the paper (a smoothed copy of the
 * carriage), so the strike point travels left to right along the line like a
 * cursor and the thoughts stack up above it. `near` 0..1 pushes in.
 */
function readCam(ctx: SectionCtx, t: number, near: number): Cam {
  const P = ctx.cin.portrait;
  const St = TT.strike;
  // the column the frame centres on: the middle of a full line, then the middle of the short red line
  // (portrait is narrow: it keeps whole lines in frame, so it never re-centres on the short red line)
  const col = lerp(READ_COL, P ? READ_COL - 1 : READ_NEAR_COL, near);
  const x = carriageCam(t) - TT.paperW / 2 + TT.margin + col * TT.pitch;
  const d = lerp(P ? READ_DIST_P : READ_DIST, P ? READ_DIST_P * 0.97 : READ_DIST * 0.5, near);
  const lookY = St.y + lerp(READ_LOOK_Y, 1.6, near);
  const tgt = V3(x, lookY, St.z - 0.6);
  const pos = V3(x + (P ? 0.2 : 0.8), lookY + d * (P ? 0.1 : 0.2), St.z + d);
  return { pos, tgt, fov: P ? 44 : 32, ap: lerp(READ_AP, READ_AP * 1.6, near), roll: 0, focus: V3(x, St.y + 0.6, St.z) };
}

/** the shot (the sheet or the macro) is picked by the output frame's time `ft`; moves run on `t` */
function camAt(ctx: SectionCtx, t: number, ft = t): Cam {
  const P = ctx.cin.portrait;
  const St = TT.strike;
  const ret = T.returns;
  // B0: the sheet, as v2 left it: centred, a little over half the frame, a hair crooked
  const sx = carriageCam(t);
  const sheet: Cam = { pos: V3(sx + SHEET_CAM.x, SHEET_CAM.y, P ? SHEET_CAM.zP : SHEET_CAM.z), tgt: V3(sx, St.y + (P ? 7.5 : 9.5), St.z - 4), fov: P ? 40 : 30, ap: 0.05, roll: -0.035, focus: V3(sx, St.y + 9, St.z - 3) };
  // B1: a hard cut on "External" to the strike point, held (slugs flick up through the ribbon, the word lands)
  const mk = smooth(seg(t, T.first, T.firstEnd));
  const macro: Cam = {
    pos: St.clone().add(V3(lerp(-0.6, -1.0, mk), lerp(1.8, 1.5, mk), (P ? 11 : 8.6) - 0.6 * mk)),
    tgt: St.clone().add(V3(-1.3, 0.55, 0)),
    fov: P ? 44 : 32,
    ap: 0.07,
    roll: 0.015,
    focus: St.clone().add(V3(-1.0, 0.4, 0)),
  };
  let c = SHEET_OPEN && ft < T.first - MACRO_CUT_LEAD ? sheet : macro;
  // then a cut out to the reading frame for the rest of the first thought (r1 flew out of the macro in 0.65 s: a
  // 160 px-a-frame whip), pushing in slowly through the break
  const push = smooth(seg(t, T.first, T.redAt));
  if (ft >= T.firstEnd + READ_CUT_AFTER) c = readCam(ctx, t, 0.25 * push);
  // B4: "We should continue." in close, the camera kicked by each red strike
  // B4: a hard cut in to the red line, held still with a slow push (r1 pushed in across a carriage return: the frame
  // swung right with the paper and back left, 80 px a frame)
  // (9:16 keeps whole lines in frame, so its close frame is nearly its reading frame: a cut there reads as a jump;
  // it eases in instead)
  if (P) c = mixCam(c, readCam(ctx, t, 1), easeInOutCubic(seg(t, T.redAt - RED_EASE_P[0], T.redAt + RED_EASE_P[1])));
  else if (ft >= T.redAt - RED_CUT_LEAD) c = readCam(ctx, t, lerp(RED_NEAR_FROM, 1, smooth(seg(t, T.redAt - RED_CUT_LEAD, T.contEnd + 0.4))));
  // B5: the page, the machine, the lamp, and the one who wrote it
  const wide: Cam = { pos: V3(13, 33, P ? 104 : 74), tgt: V3(9, 17, 0), fov: P ? 40 : 30, ap: 0.05, roll: 0, focus: V3(10, 14, 2) };
  // (a hard cut out to it, drifting back slowly: r1 pulled back from the red line in 1.7 s and was cut off mid-move)
  if (ft >= T.reveal) {
    const d = smooth(seg(t, T.reveal, T.end));
    c = { ...wide, pos: wide.tgt.clone().add(wide.pos.clone().sub(wide.tgt).multiplyScalar(lerp(WIDE_FROM, 1, d))) };
  }
  // (r1 added a handheld breath and a kick on every red letter: a buzz; the push in on the red line carries it)
  void ret;
  return c;
}

const section: CinemaSection = {
  samples: 10,
  shutter: (ctx, t) => {
    // a return is a whip: shorten the shutter so the carriage streaks but stays legible
    for (const r of T?.returns ?? []) if (t > r.t - 0.02 && t < r.t + r.dur + 0.15) return 0.2;
    // the red line in close: the paper hops a letter at a time right under the lens; a short shutter keeps it crisp
    if (T && t > T.redAt - RED_CUT_LEAD && t < T.contEnd + 0.3) return RED_SHUTTER;
    return 0.5;
  },

  async setup(ctx) {
    build(ctx);
    await document.fonts.ready;
    await Promise.all([
      document.fonts.load('500 64px "Martian Mono"'),
      document.fonts.load('900 64px "Big Shoulders Display"'),
      document.fonts.load('italic 520 32px "Fraunces"'),
    ]).catch(() => undefined);
    const ink = new InkSheet(S, BREAK.form);
    const tt = new Teletype(S, ink, ctx.cin.envMap);
    ctx.group.add(tt.group);
    applyEnv(tt.group, ctx.cin.envMap, 0.02);
    // one of the agents: a pawn of light beside the machine (it wrote this)
    const pawns = new Pawns({ count: 1, beams: false, pools: true });
    pawns.look.poolSize = 1.6;
    ctx.group.add(pawns.group);
    const dust = new Dust(ctx.cin.lensUniforms, 500, V3(40, 30, 30), new THREE.Color(1.0, 0.85, 0.6));
    dust.points.position.set(-4, 22, 0);
    ctx.group.add(dust.points);
    W = { tt, ink, pawns, dust };
  },

  prepare(ctx, t) {
    W?.ink.draw(t);
  },

  update(ctx, sub) {
    if (!W) return;
    const t = sub.t;
    const cin = ctx.cin;
    // the lamp is on as we cut in; it sputters once as the voice starts, and on the decision
    const flick = 1 - 0.35 * hit(t, T.first + 0.02, 0.05) - 0.25 * hit(t, T.cont + 0.02, 0.06);
    W.tt.pose(t, flick, sub.k, sub.n);
    // the pawn: glows with each strike, brighter for the red line
    const sp = strikeP(t, 0.12);
    const red = smooth(clamp01((t - T.redAt) / 0.3));
    // (the pawn's shader works in its own units: scale the group, not the pawn)
    W.pawns.group.scale.setScalar(PAWN_CM);
    W.pawns.pose(t, (i, s) => {
      s.x = PAWN_AT.x / PAWN_CM;
      s.y = PAWN_AT.y / PAWN_CM;
      s.z = PAWN_AT.z / PAWN_CM;
      s.yaw = -1.9;
      // it only appears with the pull-back (the one who wrote it), flicking on like a bulb
      s.visible = t > T.reveal + PAWN_IN;
      s.scale = 1;
      s.lean = 0.25 + 0.15 * red;
      const on = seg(t, T.reveal + PAWN_IN, T.reveal + PAWN_IN + 0.25);
      s.glow = (1.0 + 0.5 * sp + 0.5 * red) * (on < 1 ? (Math.sin(t * 80) > 0 ? on : on * 0.3) : 1);
      s.hot = 0.15 * sp + 0.2 * red;
    });
    if (DEBUG_HIDE) {
      W.tt.paper.visible = !DEBUG_HIDE.includes('paper');
      W.pawns.group.visible = !DEBUG_HIDE.includes('pawn');
      W.dust.points.visible = !DEBUG_HIDE.includes('dust');
      W.tt.lamp.visible = !DEBUG_HIDE.includes('lamp');
    }
    W.dust.update(t);
    W.dust.mat.uniforms.uAmt.value = 0.0;
    W.dust.mat.uniforms.uScale.value = 1;
    // camera + grade
    const c = camAt(ctx, t, sub.frameT);
    if (DEBUG_CAM) {
      c.pos.set(DEBUG_CAM[0], DEBUG_CAM[1], DEBUG_CAM[2]);
      c.tgt.set(DEBUG_CAM[3], DEBUG_CAM[4], DEBUG_CAM[5]);
      c.fov = DEBUG_CAM[6] ?? c.fov;
      c.ap = 0;
      c.roll = 0;
      c.focus.copy(c.tgt);
    }
    cin.shot(c.pos, c.tgt, { fov: c.fov, aperture: c.ap, focus: c.pos.distanceTo(c.focus), roll: c.roll });
    cin.scene.background = new THREE.Color(0x010101);
    const g = cin.grade;
    g.exposure = GRADE.exposure;
    g.bloom = GRADE.bloom;
    g.bloomRadius = GRADE.bloomRadius;
    g.halation = GRADE.halation;
    g.vignette = GRADE.vignette;
    g.grain = GRADE.grain;
    g.contrast = GRADE.contrast;
    g.saturation = GRADE.saturation;
    g.ao = LOOK.ao;
    g.aoAngle = LOOK.aoAngle;
    g.contact = LOOK.contact;
    g.film = LOOK.film;
    g.lift = [0.0, 0.0, 0.002];
  },

  hud(ctx, t) {
    if (!W) return;
    const cin = ctx.cin;
    const P = cin.portrait;
    const pad = 64;
    // the source, small, the whole break
    // (16:9: it steps aside on "impossible", as the paper feeds AGENT LOG up under it, sweep 8)
    const aS = smooth(seg(t, T.first + 0.6, T.first + 1.2)) * (1 - smooth(seg(t, T.end - 0.25, T.end))) * (P ? 1 : 1 - smooth(seg(t, T.impossible - 0.1, T.impossible + 0.3)));
    const under = receipt(cin, pad, pad + (P ? 40 : 0), [BREAK.source], aS, 'left');
    // the conditions, on "impossible" (9:16: stacked under the source, which wraps to two rows there)
    const aC = smooth(seg(t, T.impossible, T.impossible + 0.5)) * (1 - smooth(seg(t, T.end - 0.25, T.end)));
    if (P) receipt(cin, pad, under + 14, BREAK.conditions, aC, 'left');
    // 16:9: under the paper, right, above the read-along (sweep 8: top right the typed lines fed up under it)
    else receipt(cin, cin.W - pad, COND_Y_L, BREAK.conditions, aC, 'right', 1);
  },

  lyrics(ctx, t): LyricLook {
    // the paper is the lyric: the read-along goes quiet, mono, out of the paper's way
    const P = ctx.cin.portrait;
    return { mode: 'quiet', font: 'mono', theme: 'night', place: P ? CAPTION.place.p : CAPTION.place.l, scale: P ? CAPTION.scale.p : CAPTION.scale.l };
  },
};
export default section;
