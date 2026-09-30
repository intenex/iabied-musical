import type { Score, Section } from '../score/types.ts';
import { TimeMap, timeLyrics, type TimedLine } from '../score/timemap.ts';
import { applyTiming, type SongTiming } from '../score/timing.ts';
import { AudioFeatures, type EventsFile } from './audio.ts';
import type { Stage } from './stage.ts';

/**
 * A music video = a score + a pure render function of time.
 *
 * The Clock passed to scenes answers every musical question a scene can ask:
 * where are we (bar, beat, section), what's being sung (lines/words), and
 * what's the music doing (kick pulses, envelopes).
 */

export interface VideoDef {
  id: string;
  title: string;
  score: Score;
  audio: { src: string; events?: string; timing?: string };
  /** one-time setup (precompute growths, layouts); may be async */
  setup?(ctx: VideoContext): Promise<void> | void;
  render(stage: Stage, clock: Clock, ctx: VideoContext): void;
}

export interface VideoContext {
  /** user-provided personalization, e.g. the viewer's own doubt */
  personal?: { doubt?: string; name?: string };
  /** arbitrary per-video caches built in setup */
  cache: Record<string, any>;
}

export class Clock {
  t = 0;
  beat = 0;
  bar = 0;
  section!: Section;
  /** 0..1 progress through the current section */
  sp = 0;
  /** bar index within current section (fractional) */
  sbar = 0;

  constructor(
    readonly score: Score,
    readonly map: TimeMap,
    readonly lines: TimedLine[],
    readonly audio: AudioFeatures,
  ) {
    this.section = score.sections[0];
  }

  at(t: number) {
    this.t = t;
    this.beat = this.map.timeToBeat(t);
    this.bar = this.beat / this.score.beatsPerBar;
    let cur = this.score.sections[0];
    for (const s of this.score.sections) if (this.bar >= s.bar) cur = s;
    this.section = cur;
    this.sbar = this.bar - cur.bar;
    this.sp = Math.max(0, Math.min(1, this.sbar / cur.bars));
    return this;
  }

  /** seconds at a musical position */
  T(bar: number, beat = 0) {
    return this.map.beatToTime(bar * this.score.beatsPerBar + beat);
  }

  sec(id: string): Section {
    const s = this.score.sections.find((x) => x.id === id);
    if (!s) throw new Error('no section ' + id);
    return s;
  }

  /** time range of a section (seconds) */
  range(id: string): [number, number] {
    const s = this.sec(id);
    return [this.T(s.bar), this.T(s.bar + s.bars)];
  }

  /** bar position relative to a section start (can be negative / beyond) */
  rel(id: string) {
    return this.bar - this.sec(id).bar;
  }

  in(...ids: string[]) {
    return ids.includes(this.section.id);
  }

  /** lines belonging to a section */
  linesIn(id: string) {
    return this.lines.filter((l) => l.section === id);
  }

  /** lines active (being sung or recently) at time t with a hold after */
  activeLines(hold = 0.4, lead = 0.05) {
    return this.lines.filter((l) => this.t >= l.t0 - lead && this.t <= l.t1 + hold);
  }

  /** beat phase 0..1 */
  get phase() {
    return this.beat - Math.floor(this.beat);
  }
}

/** the song's clock from its score + audio metadata (real-take timing when available) */
export async function loadClock(score: Score, audioDef: VideoDef['audio']) {
  let events: EventsFile | null = null;
  if (audioDef.events) {
    try {
      const r = await fetch(audioDef.events);
      if (r.ok) events = await r.json();
    } catch {
      /* fall back to grid */
    }
  }
  let timing: SongTiming | null = null;
  if (audioDef.timing) {
    try {
      const r = await fetch(audioDef.timing);
      // dev servers answer unknown paths with index.html; only accept JSON
      if (r.ok && (r.headers.get('content-type') ?? '').includes('json')) timing = await r.json();
    } catch {
      /* no timing yet: scratch track */
    }
  }
  let map: TimeMap;
  let lines: TimedLine[];
  if (timing) {
    // real performance: score bars mapped onto the recording's beat grid,
    // aligned word times override the scratch timing
    const applied = applyTiming(score, timing);
    map = applied.map;
    lines = applied.lines;
  } else {
    map = new TimeMap(score);
    lines = timeLyrics(score, map);
  }
  const audio = events ? AudioFeatures.fromEvents(events, score) : AudioFeatures.fromScore(score, map);
  if (timing?.env) audio.env = timing.env;
  if (timing?.onsets && !events) {
    audio.kick = timing.onsets.kick ?? audio.kick;
    audio.snare = timing.onsets.snare ?? audio.snare;
  }
  const clock = new Clock(score, map, lines, audio);
  const duration = audio.duration || map.barToTime(score.bars);
  return { clock, duration };
}

export async function loadVideo(def: VideoDef) {
  const { clock, duration } = await loadClock(def.score, def.audio);
  const ctx: VideoContext = { cache: {} };
  await def.setup?.(ctx);
  return { def, clock, ctx, duration };
}

export type LoadedVideo = Awaited<ReturnType<typeof loadVideo>>;
