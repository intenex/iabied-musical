import type { Score, Section } from '../score/types.ts';
import { TimeMap, timeLyrics, type TimedLine } from '../score/timemap.ts';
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

export async function loadVideo(def: VideoDef) {
  let events: EventsFile | null = null;
  if (def.audio.events) {
    try {
      const r = await fetch(def.audio.events);
      if (r.ok) events = await r.json();
    } catch {
      /* fall back to grid */
    }
  }
  let beatTimes: number[] | undefined;
  let timing: any = null;
  if (def.audio.timing) {
    try {
      const r = await fetch(def.audio.timing);
      if (r.ok) {
        timing = await r.json();
        beatTimes = timing.beatTimes;
      }
    } catch {
      /* no timing yet */
    }
  }
  const map = new TimeMap(def.score, beatTimes);
  let lines = timeLyrics(def.score, map);
  if (timing?.lines) {
    // aligned words from a real recording override the scratch timing
    lines = lines.map((l) => {
      const tl = timing.lines.find((x: any) => x.index === l.index);
      if (!tl || !tl.words?.length) return l;
      const words = l.words.map((w, i) => ({ ...w, t0: tl.words[i]?.t0 ?? w.t0, t1: tl.words[i]?.t1 ?? w.t1 }));
      return { ...l, words, t0: words[0].t0, t1: words[words.length - 1].t1 };
    });
  }
  const audio = events ? AudioFeatures.fromEvents(events, def.score) : AudioFeatures.fromScore(def.score, map);
  if (timing?.env) audio.env = timing.env;
  const clock = new Clock(def.score, map, lines, audio);
  const ctx: VideoContext = { cache: {} };
  await def.setup?.(ctx);
  const duration = audio.duration || map.barToTime(def.score.bars);
  return { def, clock, ctx, duration };
}

export type LoadedVideo = Awaited<ReturnType<typeof loadVideo>>;
