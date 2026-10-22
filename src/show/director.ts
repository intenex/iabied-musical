import type { SceneScript, SceneTiming, TimedDialogue } from './types.ts';
import { Blocking } from './stage/blocking.ts';

/**
 * THE DIRECTOR: turns a voiced scene (its script + tools/voice timing) into a
 * performance any look can render: per-character acting cues (mouth shapes
 * from the voice's character timings, blinks, eye-lines, nods and brows on
 * stressed words, an emotion from the [audio tags]) and an automatic shot
 * list (establishing wide, singles on the speaker, reactions, push-ins), with
 * `@shot` lines in the script as overrides. Style-independent: a look maps
 * cues onto its own characters and camera placements (see docs/16-the-show.md).
 *
 * Pure functions of time, like everything the renderer calls (frames render
 * out of order): everything is precomputed in the constructor and looked up.
 *
 *   const d = new Director(script, timing);
 *   d.actor('JUNE', t)  → ActorCue    (who she looks at, her mouth, blink, nod …)
 *   d.shot(t)           → ShotCue & { u }   (u = 0..1 through the shot; choose it from sub.frameT)
 *   d.portrait = true   → the 9:16 shot list (with the `@shot port …` cuts, PORT_SHOT); the stage sets it from the cinema
 *   d.line(t)           → the line being spoken (or null), for subtitles
 */

export type Viseme = 'rest' | 'MBP' | 'FV' | 'A' | 'E' | 'O' | 'L';
export type Emotion = 'neutral' | 'happy' | 'amused' | 'tired' | 'serious' | 'sad' | 'surprised' | 'skeptical' | 'worried' | 'sleepy' | 'tender';

export interface ActorCue {
  speaking: boolean;
  /** current mouth shape, and how open (0..1) it is right now */
  viseme: Viseme;
  open: number;
  /** the next shape and how far (0..1) we are into the transition to it (co-articulation) */
  next: Viseme;
  blend: number;
  emotion: Emotion;
  /** 0..1 how strongly (eases in/out around the line that set it) */
  emotionAmt: number;
  /** cast id or prop name this character looks at; 'away' = thinking, eyes off; null = ahead */
  lookAt: string | null;
  /** 0..1 eyelids closed */
  blink: number;
  /** a nod pulse on stressed words (0..1, already eased) */
  nod: number;
  /** brow raise pulse (−1..1) */
  brow: number;
  /** 0..1 how animated the speaker is right now (drives head bob and hand gestures) */
  energy: number;
}

export type ShotKind = 'establish' | 'wide' | 'two' | 'single' | 'close' | 'ots' | 'insert';

export interface ShotCue {
  t0: number;
  t1: number;
  kind: ShotKind;
  /** the character the shot is on (single, close, ots: over the OTHER's shoulder onto the subject) */
  subject?: string;
  /** the other character in a two-shot or ots */
  other?: string;
  /** 0..1 how far the camera pushes in over the shot */
  push: number;
  /** insert: the prop it closes in on (its holder, if any, is `subject`; a look without inserts can fall back to a close on them) */
  prop?: string;
  /** the raw @shot spec when the script chose it */
  spec?: string;
  /** a reaction cut: the listener during someone else's long line (REACT) */
  reaction?: boolean;
  /** where the cut was before MOVE_CUT waited for its subject's move to end (a released film's camera pin matches it) */
  cut?: number;
}

// ------------------------------------------------------------------ tunables

/** never cut more often than this (s) */
const MIN_SHOT = 1.7;
/** the opening wide holds at least this long (s) */
const ESTABLISH = 3.2;
/** cut to the new speaker this long before their first word (s); negative = after (an L-cut) */
const CUT_LEAD = 0.12;
/** `@shot now <spec>`: a cut at its place in a gap instead of at the next line */
const NOW = /^now\b/;
/**
 * PORT_SHOT: `@shot port <spec>` is an override in the 9:16 cut only. A 9:16 two-shot frames its subject, so a short line
 * of the other's played off-screen there, and these restore the live release's cuts to the speaker (10's "So listen.",
 * 11's "Our?", 13's "One try." and back). In 16:9 the two-shot holds both at the table, and the same cut was a second,
 * nearly identical two-shot: a one-frame jump of 24-50 px (review-r11, against full-r10's steady wide). 16:9 builds its list
 * as if the line weren't there
 */
const PORT_SHOT = /^port\s+/;
/**
 * LOOK_CUT: an `@shot insert <prop>` cuts on the look that leads to it, an eyeline match: where someone's `@do <who> look
 * <prop>` falls in the gap before the line the insert is for, the cut comes `after` s past that look, and never before
 * the last line has ended (never mid-word). 06's homework: Felix turns from June to the fridge as his line ends (7.15),
 * and cutting at June's line (8.13) held a second of the back of his head, which filled the 9:16 close (review-r11).
 * Now it cuts at 7.20. `&toylookcut=0` plays the cut at the line
 */
const LOOK_CUT = { after: 0.05, on: typeof location === 'undefined' || !/[?&]toylookcut=0\b/.test(location.search) };
/** lines shorter than this in quick back-and-forth stay on a two-shot (s) */
const QUICK = 1.4;
/** every Nth cut is a wider shot, so the room stays readable */
const WIDE_EVERY = 5;
/** blinks every 2.6–5.4 s (hashed per character) */
const BLINK_MIN = 2.6;
const BLINK_SPAN = 2.8;
const BLINK_DUR = 0.16;
/**
 * REACTION CUTS: a line longer than `minLine` s that one shot on its speaker holds whole gets a cut to the listener at a
 * phrase break (a pause of `gap` s or more, or a sentence's end) near `at` of the way through (between `from` and `to`),
 * held about `dur` s (to the next break after `minDur`), then back to the speaker; past `twoAt` s, two of them. The listener
 * is whoever spoke last before the line (or speaks next), if they spoke within `near` s; acting.ts plays their reaction.
 */
/** REACT_ON: the reaction cuts, OFF since 2026-10-19 (the user: the camera "jumps around a ton"; with them 01 cut every
 *  3.1 s against the live release's 4.4 s, 35 shots against 25; a long line now plays whole on its speaker, the listener
 *  seen in the OTS and the wides). `&toyreact=1` turns them on for look-dev (the camera's pins match by kind, subject and
 *  start since 540eb5a0, so the cuts' index shifts don't lose them) */
const REACT_ON = typeof location !== 'undefined' && /[?&]toyreact=1\b/.test(location.search);
const REACT = { minLine: 6, twoAt: 11, from: 0.28, to: 0.75, gap: 0.22, dur: 1.9, minDur: 1.4, maxDur: 2.6, near: 30 };
/**
 * MOVE_CUT: a cut onto a single, close or over-the-shoulder of someone sitting down or standing up (the Blocking's move,
 * with any walk to or from the seat, runs at the cut or starts within `lead` s of it) waits for the move to end, plus
 * `settle` s; a walk alone doesn't wait (a close may follow a walk, and a walk the wide shows whole turns its walker's
 * head off the lens, perform.ts WALK_LOOK, which in 06 then snapped back to June 45 deg in a frame). From the
 * establish or a wide, which shows the move whole, that shot holds on until then (and holds on through the line when
 * the wait leaves the new shot under MIN_SHOT before the next line); from anything else the cut is to the wide instead.
 * A close had to carry the move: June's turn, step and sit in 16 at 6.1-8.7 (she spun away in a blur under "They do. Ten
 * percent"), Felix's sit in 04 at 1.7-3.1 (the shot opened on a face cut by the frame's top that sank to its bottom edge)
 */
const MOVE_CUT = { lead: 0.6, settle: 0.35, sitSettle: 1.6, step: 0.05, max: 8 };
/* (`sitSettle`, after sitting down, in place of `settle`: the toy cast then draws the chair in to the table, perform.ts
 * SCOOT, from the sit's end + 0.2 s over 0.8 s, 1.12 s for a chair that waits pulled out, CHAIR_REST_OUT; 04's Felix
 * and his chair slid in 46 cm through the first second of his close at 3.45. 1.6 s is the longer scoot and a beat) */
/**
 * JUMP_CUT: no cut between two framings that show the same picture (the camera nudged 20-50 px in a frame, a jump cut
 * inside what reads as one shot): a two-shot after a two-shot (it frames the pair from their middle, so the turn to the
 * other speaker moved nothing but the master: 11 at 24.32, 13 at 66.13 and 67.83, 06~learn-values at 14.85, and 10 at
 * 72.59, where Okafor is in both), and a single after an over-the-shoulder on the same face or the reverse (05 at 14.73
 * and 23.69, 10 at 25.42). The quick exchange plays in the first two-shot; in 9:16, where a two-shot too wide for the
 * frame plays as an over-the-shoulder on its speaker, that one holds through the other's quick line. The cut is skipped
 * but counted, so every later shot keeps its time and kind (WIDE_EVERY)
 */
const JUMP_CUT = true;
/** an expression fades this long after the character's last line (s) */
const EMOTION_HOLD = 6;

// first match wins, per tag, so the fears come before the laughs ("nervous laugh" reads worried)
const TAG_EMOTION: [RegExp, Emotion][] = [
  [/horrif|afraid|scared|fear|dread|anx|nervous|panic|desperate|plead|shaky|tense|grasping|clutch|worr|urgent|haunt/, 'worried'],
  [/defeated|sorrow|sad|crack|tears|grief/, 'sad'],
  [/tender|gentl|soft|barely|loving/, 'tender'],
  [/laugh|grin|teas|amus|smil|game-show|playful|chuckl/, 'amused'],
  [/delight|excit|grand|triumph|warm|happy|thrill|proud|pleased|hope|relie/, 'happy'],
  [/tired|exhaust|yawn|weary|sigh/, 'tired'],
  [/sleep/, 'sleepy'],
  [/quiet|serious|flat|dry|deadpan|pressing|grim|hushed|intense|firm|certain|heavy|pointed|calm/, 'serious'],
  [/startl|caught|surpris|stunned|shock/, 'surprised'],
  [/skept|unconvinc|defensive|frustrat|groan|sarcas|scoff|bitter/, 'skeptical'],
  [/slow|think|uncertain|hesitant|notic/, 'worried'],
];

export function emotionFor(tags: string[]): Emotion {
  for (const tag of tags) for (const [re, e] of TAG_EMOTION) if (re.test(tag)) return e;
  return 'neutral';
}

/** the tag in force at t within a tagged line: the last one already sounded (tags sit beside the words they colour) */
function tagAt(l: TimedDialogue, t: number): { tags: string[]; t0: number } {
  const tt = l.tagTimes ?? [];
  let k = -1;
  for (let i = 0; i < tt.length; i++) if (tt[i].t0 <= t) k = i;
  if (k < 0) return { tags: l.tags, t0: l.t0 };
  // this tag first, then the line's others as fallbacks (a tag with no emotion keeps the line's)
  return { tags: [tt[k].tag, ...l.tags], t0: Math.max(l.t0, tt[k].t0) };
}

/** letter → mouth shape (English spelling is a rough guide; good enough for 2–4 frame swaps) */
export function visemeOf(ch: string, nextCh = ''): Viseme {
  const c = ch.toLowerCase();
  if (!/[a-z']/.test(c)) return 'rest';
  if (c === 'm' || c === 'b' || c === 'p') return 'MBP';
  if (c === 'f' || c === 'v') return 'FV';
  if (c === 'o' || c === 'u' || c === 'w' || (c === 'q' && nextCh === 'u')) return 'O';
  if (c === 'a') return 'A';
  if (c === 'e' || c === 'i' || c === 'y') return 'E';
  if (c === 'l' || c === 't' || c === 'd' || c === 'n' || c === 'r') return 'L';
  return 'E';
}

const OPEN: Record<Viseme, number> = { rest: 0, MBP: 0, FV: 0.15, L: 0.35, E: 0.55, O: 0.7, A: 1 };

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const pulse = (t: number, at: number, rise = 0.08, fall = 0.45) => (t < at - rise || t > at + fall ? 0 : t < at ? smooth((t - (at - rise)) / rise) : 1 - smooth((t - at) / fall));

interface MouthKey {
  t: number;
  v: Viseme;
}

export class Director {
  readonly lines: TimedDialogue[];
  readonly cast: string[];
  /** the shot list for the aspect on screen (PORT_SHOT): the 9:16 list in portrait, else the 16:9 one */
  get shots(): ShotCue[] {
    return this.portrait ? this.shotsPort : this.shotsLand;
  }
  /** which list `shots` and `shot()` give: the stage sets it from the cinema's aspect (scene-section) before the looks */
  portrait = false;
  private shotsPort: ShotCue[] = [];
  private shotsLand: ShotCue[] = [];
  /**
   * the reaction cuts (REACT) of the aspect on screen: the listener on screen during someone else's long line. Each list
   * keeps its own (PORT_SHOT), so the listener's beats on a cut to them (acting.ts REACTION) follow the cuts on screen
   */
  get reactions(): ReactionCut[] {
    return this.portrait ? this.reactPort : this.reactLand;
  }
  private reactPort: ReactionCut[] = [];
  private reactLand: ReactionCut[] = [];
  /** (where REACT's cuts go while a list is built) */
  private reactTo: ReactionCut[] = [];
  readonly duration: number;
  private mouths = new Map<number, MouthKey[]>();
  private emphTimes = new Map<string, number[]>();
  private propLooks: { who: string; what: string; t0: number; t1: number }[] = [];
  /** who walks, sits down and stands up when (MOVE_CUT) */
  private blocking: Blocking;

  constructor(readonly script: SceneScript, readonly timing: SceneTiming, cast?: string[]) {
    this.lines = timing.lines;
    this.duration = timing.duration;
    this.cast = cast ?? [...new Set(timing.lines.map((l) => l.speaker))];
    for (const l of this.lines) this.mouths.set(l.i, mouthTrack(l));
    for (const l of this.lines) {
      const ts = this.emphTimes.get(l.speaker) ?? [];
      for (const e of l.emph) {
        const first = e.split(/\s+/)[0].toLowerCase().replace(/[^a-z']/g, '');
        const w = l.words.find((w) => w.text.toLowerCase().replace(/[^a-z']/g, '') === first);
        if (w) ts.push(w.t0);
      }
      // a line's first word gets a small accent too
      if (l.words[0]) ts.push(l.words[0].t0 + 0.02);
      this.emphTimes.set(l.speaker, ts);
    }
    // "(JUNE nods at the glass…)" / "(FELIX looks at his glass…)": a glance at the prop
    for (const ev of timing.events) {
      if (ev.kind !== 'direction') continue;
      const m = /\b([A-Z]{2,})\b[^.]*?\b(?:looks? at|nods? at|points? at|glances? at|picks? up|turns? over)\s+(?:the |his |her |a )?([a-z]+)/.exec(ev.text);
      if (m && this.cast.includes(m[1])) this.propLooks.push({ who: m[1], what: m[2], t0: ev.t, t1: ev.t + 1.8 });
    }
    this.blocking = new Blocking(timing, this.cast);
    this.reactTo = this.reactPort;
    this.shotsPort = this.buildShots(true);
    // (the same list, and the same reaction cuts, unless the script has a 9:16-only override)
    const portOnly = script.items.some((it) => it.kind === 'shot' && it.side === timing.side && PORT_SHOT.test(it.spec));
    this.reactTo = portOnly ? this.reactLand : this.reactPort;
    this.shotsLand = portOnly ? this.buildShots(false) : this.shotsPort;
    if (!portOnly) this.reactLand = this.reactPort;
  }

  /**
   * if `who` is sitting down or standing up (with the walk to or from the seat) at `at` or starts to within MOVE_CUT.lead
   * s, when the move ends; else null. A walk alone doesn't count: a close can follow a walk (06's Felix to the window)
   */
  private moveEnd(who: string, at: number): number | null {
    let seat = false;
    const moving = (t: number) => {
      const s = this.blocking.at(t).actors[who];
      if (s?.present && s.postureU < 1) seat = true;
      return !!s && s.present && (s.u < 1 || s.postureU < 1);
    };
    let t = at;
    while (t <= at + MOVE_CUT.lead && !moving(t)) t += MOVE_CUT.step;
    if (t > at + MOVE_CUT.lead) return null;
    while (t < at + MOVE_CUT.max && moving(t)) t += MOVE_CUT.step;
    if (!seat) return null;
    // (sat down: the chair is drawn in after the sit, MOVE_CUT.sitSettle; the caller adds `settle`)
    const end = this.blocking.at(t).actors[who];
    return end?.posture === 'sit' ? t + MOVE_CUT.sitSettle - MOVE_CUT.settle : t;
  }

  /** the spoken line at time t (or null between lines) */
  line(t: number): TimedDialogue | null {
    for (const l of this.lines) if (t >= l.t0 && t < l.t1) return l;
    return null;
  }

  /** the last line that started at or before t */
  private lastLine(t: number, who?: string): TimedDialogue | null {
    let best: TimedDialogue | null = null;
    for (const l of this.lines) if (l.t0 <= t && (!who || l.speaker === who) && (!best || l.t0 > best.t0)) best = l;
    return best;
  }

  private nextLine(t: number): TimedDialogue | null {
    for (const l of this.lines) if (l.t0 > t) return l;
    return null;
  }

  actor(id: string, t: number): ActorCue {
    const cur = this.line(t);
    const speaking = !!cur && cur.speaker === id;
    // mouth
    let viseme: Viseme = 'rest';
    let next: Viseme = 'rest';
    let blend = 0;
    let open = 0;
    if (speaking && cur) {
      const keys = this.mouths.get(cur.i)!;
      let k = 0;
      while (k + 1 < keys.length && keys[k + 1].t <= t) k++;
      viseme = keys[k].v;
      next = keys[k + 1]?.v ?? 'rest';
      const span = (keys[k + 1]?.t ?? cur.t1) - keys[k].t;
      // hold the shape, then ease toward the next one over the last 40% of the key
      const u = span > 0 ? (t - keys[k].t) / span : 1;
      blend = smooth((u - 0.6) / 0.4);
      open = OPEN[viseme] * (1 - blend) + OPEN[next] * blend;
    }
    // emotion: this character's most recent tagged line sets it (untagged lines keep the mood),
    // easing in just before that line and out EMOTION_HOLD s after their latest line ends
    const mine = this.lastLine(t, id);
    let tagged: TimedDialogue | null = null;
    for (const l of this.lines) if (l.speaker === id && l.t0 <= t && l.tags.length && (!tagged || l.t0 > tagged.t0)) tagged = l;
    const at = tagged ? tagAt(tagged, t) : null;
    const emotion = at ? emotionFor(at.tags) : 'neutral';
    const emotionAmt = at && mine ? smooth((t - at.t0 + 0.3) / 0.5) * (1 - smooth((t - mine.t1 - EMOTION_HOLD) / 2)) : 0;
    // eye-line
    let lookAt: string | null = null;
    const prop = this.propLooks.find((p) => p.who === id && t >= p.t0 && t < p.t1);
    if (prop) lookAt = prop.what;
    else if (speaking && cur) {
      const others = this.cast.filter((c) => c !== id);
      // long lines: look away to think in the middle, back on the stressed word / the end
      const len = cur.t1 - cur.t0;
      const mid = (t - cur.t0) / Math.max(0.01, len);
      const thinks = len > 4.2 && hash(cur.i * 7.3) > 0.45 && mid > 0.25 && mid < 0.55;
      lookAt = thinks ? 'away' : others[0] ?? null;
    } else {
      const s = cur?.speaker ?? this.lastLine(t)?.speaker ?? null;
      lookAt = s && s !== id ? s : (this.cast.find((c) => c !== id) ?? null);
    }
    // blinks, hashed per character; plus one at a line's start sometimes
    const seed = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
    let blink = 0;
    let tb = hash(seed) * 2;
    for (let n = 0; tb < t + BLINK_DUR && n < 2000; n++) {
      if (t >= tb && t < tb + BLINK_DUR) blink = Math.sin(((t - tb) / BLINK_DUR) * Math.PI);
      tb += BLINK_MIN + hash(seed + n * 13.1) * BLINK_SPAN;
    }
    // nods and brows on stressed words
    let nod = 0;
    for (const at of this.emphTimes.get(id) ?? []) nod = Math.max(nod, pulse(t, at, 0.1, 0.5));
    const brow = speaking ? nod * 0.8 : 0;
    const energy = speaking && cur ? Math.min(1, 0.35 + 0.65 * (cur.emph.length ? 1 : 0.4) * (cur.tags.some((g) => /quiet|soft|barely|tired|sleep/.test(g)) ? 0.4 : 1)) : 0;
    return { speaking, viseme, open, next, blend, emotion, emotionAmt, lookAt, blink, nod, brow, energy };
  }

  /** the shot on screen at t (pick it from sub.frameT so a cut never blends two shots) */
  shot(t: number): ShotCue & { u: number } {
    let s = this.shots[0];
    for (const x of this.shots) if (x.t0 <= t) s = x;
    return { ...s, u: Math.max(0, Math.min(1, (t - s.t0) / Math.max(0.01, s.t1 - s.t0))) };
  }

  /**
   * REACT: long lines held on one shot of their speaker cut to the listener at a phrase break and back (shots: t0 set, t1
   * not yet). A scripted close counts too (10's twelve-second story)
   */
  private reactionCuts(shots: ShotCue[]) {
    const ends = (i: number) => (i + 1 < shots.length ? shots[i + 1].t0 : this.duration);
    for (let k = 0; k < this.lines.length; k++) {
      const l = this.lines[k];
      const len = l.t1 - l.t0;
      if (len < REACT.minLine || l.words.length < 4) continue;
      // the shot that carries the line: on its speaker, and no cut inside it
      const i = shots.findIndex((x, j) => x.t0 <= l.t0 + 0.5 && ends(j) >= l.t1 - 0.3);
      if (i < 0) continue;
      const sh = shots[i];
      if (sh.subject !== l.speaker || !['single', 'close', 'ots'].includes(sh.kind) || sh.reaction) continue;
      // the listener: whoever spoke last before it, or speaks next, within REACT.near
      const before = [...this.lines.slice(0, k)].reverse().find((x) => x.speaker !== l.speaker);
      const after = this.lines.slice(k + 1).find((x) => x.speaker !== l.speaker);
      const cand = before && l.t0 - before.t1 < REACT.near ? before : after && after.t0 - l.t1 < REACT.near ? after : null;
      if (!cand) continue;
      const listener = cand.speaker;
      // (not one who has left: an exit after their last line and before this one)
      if (this.timing.events.some((e) => e.kind === 'do' && e.t > cand.t1 - 0.1 && e.t < l.t1 && new RegExp(`^${listener}\\s+(exit|leave|off)\\b`).test(e.text.trim()))) continue;
      // the phrase breaks: a pause after a word, or a sentence's end, as times in the gap
      const breaks: number[] = [];
      for (let w = 0; w + 1 < l.words.length; w++) {
        const gap = l.words[w + 1].t0 - l.words[w].t1;
        if (gap >= REACT.gap || (/[.!?;:]["”]?$/.test(l.words[w].text) && gap >= 0.1)) breaks.push(l.words[w].t1 + Math.min(0.12, gap * 0.45));
      }
      const n = len > REACT.twoAt ? 2 : 1;
      const cuts: { t0: number; t1: number }[] = [];
      for (let c = 0; c < n; c++) {
        const want = l.t0 + len * (n === 1 ? 0.45 : (c + 1) / (n + 1) - 0.04);
        const lo = l.t0 + len * REACT.from, hi = l.t0 + len * REACT.to;
        const prevEnd = cuts.length ? cuts[cuts.length - 1].t1 : sh.t0;
        const ok = breaks.filter((b) => b >= lo && b <= hi && b - prevEnd >= MIN_SHOT);
        if (!ok.length) continue;
        const t0 = ok.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));
        // back at the next break after minDur (or after dur), never past maxDur, leaving the speaker MIN_SHOT before the line ends
        const back = breaks.find((b) => b >= t0 + REACT.minDur && b <= t0 + REACT.maxDur) ?? t0 + REACT.dur;
        if (l.t1 - back < MIN_SHOT * 0.8) continue;
        cuts.push({ t0, t1: back });
      }
      if (!cuts.length) continue;
      const add: ShotCue[] = [];
      for (const c of cuts) {
        const kind: ShotKind = sh.kind === 'close' ? 'close' : sh.kind === 'ots' ? 'ots' : 'single';
        add.push({ t0: c.t0, t1: 0, kind, subject: listener, other: l.speaker, push: 0.15, reaction: true });
        add.push({ ...sh, t0: c.t1, t1: 0, push: Math.min(sh.push, 0.3) });
      }
      shots.splice(i + 1, 0, ...add);
      this.reactTo.push(...cuts.map((c) => ({ ...c, listener, speaker: l.speaker })));
    }
  }

  private buildShots(portrait: boolean): ShotCue[] {
    const shots: ShotCue[] = [];
    const end = this.duration;
    const [a, b] = this.cast;
    const other = (who: string) => this.cast.find((c) => c !== who);
    // @shot overrides apply to the next spoken line
    const overrides = new Map<number, string>();
    {
      let pending: string | null = null;
      let li = 0;
      for (const it of this.script.items) {
        if (it.side !== this.timing.side) continue;
        // (PORT_SHOT: in 16:9 a 9:16-only override is as if it weren't there)
        if (it.kind === 'shot' && PORT_SHOT.test(it.spec)) {
          if (portrait) pending = it.spec.replace(PORT_SHOT, '');
        } else if (it.kind === 'shot' && !NOW.test(it.spec)) pending = it.spec;
        if (it.kind === 'line') {
          if (pending) overrides.set(li, pending);
          pending = null;
          li++;
        }
      }
    }
    const first = this.lines[0];
    const est = Math.max(ESTABLISH, first ? Math.min(first.t1, 6) : ESTABLISH);
    shots.push({ t0: 0, t1: est, kind: 'establish', push: 0.25 });
    let cuts = 0;
    // `@shot now …` cuts where it sits in a gap (a look or a prop moment between lines), not at the next line
    const nows = this.timing.events
      .filter((e) => e.kind === 'shot' && NOW.test(e.text))
      .map((e) => ({ t: e.t, spec: e.text.replace(NOW, '').trim() }))
      .sort((x, y) => x.t - y.t);
    let held: ShotCue | null = null;
    // (the shot the list had on screen before JUMP_CUT and MOVE_CUT skipped, moved or widened one: every later cut keeps
    // its time and kind)
    let was: ShotCue | null = null;
    // (the two-shots that took in the next two-shot: JUMP_CUT)
    const held2 = new Set<ShotCue>();
    for (let k = 0; k < this.lines.length; k++) {
      const l = this.lines[k];
      while (nows.length && nows[0].t <= l.t0 - CUT_LEAD) {
        const n = nows.shift()!;
        const p = shots[shots.length - 1];
        if (n.t < p.t0 + 0.4) continue;
        const subject = n.spec.split(/\s+/)[1];
        held = fromSpec(n.spec, n.t, subject ?? l.speaker, subject ? other(subject) : other(l.speaker));
        shots.push(held);
        was = null;
        cuts++;
      }
      // a gap cut holds through its subject's next line
      if (held && held.subject === l.speaker && !overrides.get(k)) continue;
      held = null;
      if (l.t1 <= est) continue;
      const prev = shots[shots.length - 1];
      const before = was ?? prev;
      const spec = overrides.get(k);
      let at = Math.max(l.t0 - CUT_LEAD, before.t0 + MIN_SHOT);
      // (LOOK_CUT: an insert cuts on the look that leads to it)
      const ins = spec ? /^insert\s+(\S+)/.exec(spec) : null;
      if (ins && LOOK_CUT.on) {
        const lastEnd = k > 0 ? this.lines[k - 1].t1 : 0;
        const look = this.timing.events.find((e) => e.kind === 'do' && e.t >= lastEnd - 0.01 && e.t < l.t0 && new RegExp(`^\\S+\\s+look\\s+${ins[1]}\\s*$`).test(e.text.trim()));
        if (look) at = Math.min(at, Math.max(look.t + LOOK_CUT.after, lastEnd + LOOK_CUT.after, before.t0 + MIN_SHOT));
      }
      if (at >= l.t1 - 0.4) continue; // no room for a cut: stay on the current shot
      const len = l.t1 - l.t0;
      const nextL = this.lines[k + 1];
      const quick = len < QUICK && (!nextL || nextL.t1 - nextL.t0 < QUICK * 1.4) && nextL?.speaker !== l.speaker;
      let shot: ShotCue;
      if (spec) shot = fromSpec(spec, at, l.speaker, other(l.speaker));
      else if (quick && this.cast.length > 1) shot = { t0: at, t1: 0, kind: 'two', subject: l.speaker, other: other(l.speaker), push: 0.1 };
      else if (cuts % WIDE_EVERY === WIDE_EVERY - 1) shot = { t0: at, t1: 0, kind: 'wide', push: 0.15 };
      else {
        const soft = l.tags.some((g) => /quiet|soft|barely/.test(g)) || l.emph.length > 0;
        const kind: ShotKind = soft && len > 2.2 ? 'close' : hash(l.i * 3.7) > 0.55 && this.cast.length > 1 ? 'ots' : 'single';
        shot = { t0: at, t1: 0, kind, subject: l.speaker, other: other(l.speaker), push: soft ? 0.6 : 0.2 };
      }
      // same framing on the same speaker as the shot on screen: don't cut, just let it continue
      if (before.kind === shot.kind && before.subject === shot.subject && !spec) continue;
      was = { ...shot };
      cuts++;
      // (the same picture as the shot on screen, or the same picture from a nudged camera: JUMP_CUT)
      if (JUMP_CUT && !spec && ((prev.kind === shot.kind && prev.subject === shot.subject) || sameFrame(prev, shot))) {
        if (prev.kind === 'two' && shot.kind === 'two') held2.add(prev);
        continue;
      }
      // (onto someone mid-move: MOVE_CUT)
      if (shot.kind === 'single' || shot.kind === 'close' || shot.kind === 'ots') {
        const done = this.moveEnd(shot.subject!, at);
        if (done !== null) {
          const t = done + MOVE_CUT.settle;
          if (prev.kind === 'establish' || prev.kind === 'wide') {
            const next = nextL ? nextL.t0 - CUT_LEAD : end;
            if (t >= l.t1 - 0.4 || t + MIN_SHOT > next) continue;
            shot.cut = at;
            shot.t0 = t;
          } else shot = { t0: at, t1: 0, kind: 'wide', push: 0.15 };
        }
      }
      shots.push(shot);
    }
    // (a two-shot that took in the next one, JUMP_CUT, is not on the face of a single, close or OTS beside it: in 9:16 a
    // two-shot too wide for the frame plays as an over-the-shoulder on its subject, and 06~learn-values's held two of
    // Felix ran into his own OTS at 16.55, the same picture. Its subject goes to the other speaker, or, with face shots
    // on both of them either side, the exchange plays in the wide)
    const faceOf = (x?: ShotCue) => (x && (x.kind === 'ots' || x.kind === 'single' || x.kind === 'close') ? x.subject : undefined);
    for (let i = 1; i + 1 < shots.length; i++) {
      const a = shots[i];
      if (!held2.has(a) || !a.other) continue;
      const near = [faceOf(shots[i - 1]), faceOf(shots[i + 1])];
      if (!near.includes(a.subject)) continue;
      if (!near.includes(a.other)) [a.subject, a.other] = [a.other, a.subject];
      else Object.assign(a, { kind: 'wide', subject: undefined, other: undefined, push: 0.15 });
    }
    if (REACT_ON) this.reactionCuts(shots);
    // the final line before the song: push in on whoever says it
    const last = this.lines[this.lines.length - 1];
    const tail = shots[shots.length - 1];
    if (last && tail.subject === last.speaker && tail.kind !== 'wide') tail.push = Math.max(tail.push, 0.8);
    for (let i = 0; i < shots.length; i++) shots[i].t1 = i + 1 < shots.length ? shots[i + 1].t0 : end;
    if (!a && !b) shots.splice(1);
    return shots;
  }
}

/** two framings that show the same picture: JUMP_CUT */
function sameFrame(a: ShotCue, b: ShotCue) {
  if (a.kind === 'two' && b.kind === 'two') return true;
  const face = (k: ShotKind) => k === 'single' || k === 'ots';
  return face(a.kind) && face(b.kind) && a.kind !== b.kind && a.subject === b.subject;
}

export interface ReactionCut {
  t0: number;
  t1: number;
  listener: string;
  speaker: string;
}

/** `@shot close JUNE`, `@shot wide`, `@shot two`, `@shot ots FELIX`, `@shot push JUNE`, `@shot insert glass FELIX` (a prop, and whose hand it's in) */
function fromSpec(spec: string, at: number, speaker: string, other?: string): ShotCue {
  const [kindRaw, who, holder] = spec.split(/\s+/);
  if (kindRaw === 'insert') {
    const subject = holder ?? other ?? speaker;
    return { t0: at, t1: 0, kind: 'insert', prop: who, subject, other: subject === speaker ? other : speaker, push: 0.35, spec };
  }
  const kind = (['establish', 'wide', 'two', 'single', 'close', 'ots'] as ShotKind[]).find((k) => k === kindRaw) ?? (kindRaw === 'push' ? 'close' : 'single');
  const subject = who ?? speaker;
  return { t0: at, t1: 0, kind, subject, other: subject === speaker ? other : speaker, push: kindRaw === 'push' ? 1 : 0.2, spec };
}

/** a line's mouth keys from its character timings (or from its words when there are none) */
function mouthTrack(l: TimedDialogue): MouthKey[] {
  const keys: MouthKey[] = [{ t: l.t0, v: 'rest' }];
  const push = (t: number, v: Viseme) => {
    const last = keys[keys.length - 1];
    if (last.v === v) return;
    // shapes shorter than ~2 frames read as flicker: let the stronger one win
    if (t - last.t < 0.05 && keys.length > 1) {
      if (OPEN[v] > OPEN[last.v] || v === 'MBP') last.v = v;
      return;
    }
    keys.push({ t, v });
  };
  if (l.chars && l.chars.text.length) {
    const { text, t0 } = l.chars;
    for (let k = 0; k < text.length; k++) {
      const v = visemeOf(text[k], text[k + 1]);
      // a doubled letter or a silent 'e' at a word's end doesn't move the mouth
      if (text[k] === 'e' && !/[a-z]/i.test(text[k + 1] ?? '')) continue;
      push(t0[k], v);
    }
  } else {
    for (const w of l.words) {
      const letters = w.text.replace(/[^a-z']/gi, '');
      const n = Math.max(1, letters.length);
      for (let k = 0; k < letters.length; k++) push(w.t0 + ((w.t1 - w.t0) * k) / n, visemeOf(letters[k], letters[k + 1]));
      push(w.t1, 'rest');
    }
  }
  push(l.t1, 'rest');
  return keys;
}
