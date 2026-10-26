import { HUMAN_FUTURE_CHAPTERS } from './human-future-story-model.ts';

export type ChapterCompletion = { chapter: number; revision: number };
export type ChapterProgress = ChapterCompletion & { elapsed: number };
export type CinemaReadiness = 'loading' | 'ready' | 'fallback';
export type TourPlayback = ChapterCompletion & { tour: boolean; motion: boolean; kind: CinemaReadiness };
const keyOf = ({ chapter, revision }: ChapterCompletion) => `${revision}:${chapter}`;
const durationMs = (chapter: number) => HUMAN_FUTURE_CHAPTERS[chapter]?.duration ?? 0;
const nonnegative = (value: number) => Number.isFinite(value) ? Math.max(0, value) : 0;

export function canCompleteChapter(scene: ChapterCompletion, current: TourPlayback, authority: Exclude<CinemaReadiness, 'loading'>) {
  return current.kind === authority && current.tour && current.motion && scene.chapter === current.chapter && scene.revision === current.revision;
}

export type FallbackScene = ChapterCompletion & { kind: CinemaReadiness; stopRequested: boolean; tour?: boolean };
export function shouldSettleFallback(previous: FallbackScene, current: FallbackScene, motion: boolean) {
  return current.kind === 'fallback' && !motion && (previous.kind !== 'fallback' || keyOf(previous) !== keyOf(current) || previous.stopRequested !== current.stopRequested);
}

type FallbackAnimation = {
  currentTime: unknown;
  effect: { getComputedTiming(): { endTime?: unknown } } | null;
  play(): void;
  pause(): void;
};

/** Revealing a display:none fallback restarts its CSS animations. Restore the
 * submitted WebGL instant before paint, using the same progress as its deadline.
 * New selections/replays and later pauses must never reuse that old instant. */
export function restoreFallbackTimeline(previous: FallbackScene, current: FallbackScene, motion: boolean, progress: ChapterProgress | null, animations: FallbackAnimation[]) {
  if (previous.kind !== 'ready' || current.kind !== 'fallback' || keyOf(previous) !== keyOf(current) || !progress || keyOf(progress) !== keyOf(current) || !Number.isFinite(progress.elapsed) || progress.elapsed < 0) return false;
  // A paused manual selection is rendered as a canonical still at elapsed zero.
  // Its CSS entrances should settle rather than reveal their starting positions.
  if (!motion && !current.tour && progress.elapsed === 0) return false;
  const elapsedMs = progress.elapsed * 1000;
  for (const animation of animations) {
    const endTime = animation.effect?.getComputedTiming().endTime;
    if (typeof endTime === 'number' && Number.isFinite(endTime)) {
      const instant = Math.min(elapsedMs, Math.max(0, endTime));
      animation.pause();
      animation.currentTime = instant;
      if (motion && instant < endTime) animation.play();
    } else if (motion) animation.play();
    else animation.pause();
  }
  return true;
}

/** The existing renderer RAF remains the only animation clock. A slow host
 * takes longer wall time rather than skipping the end of an authored phrase. */
export function renderedFrameDelta(previous: number, now: number) {
  return previous > 0 ? Math.min(.06, nonnegative((now - previous) / 1000)) : 0;
}

/** Opening/replay, absence and returns from absence are editorial cuts. The
 * empty-room or close tablet camera cannot frame a newly reset family. */
export function chapterEntrySettle(chapter: number, motion: boolean, previousChapter: number) {
  const absence = HUMAN_FUTURE_CHAPTERS.length - 1;
  return motion && chapter !== 0 && chapter !== absence && previousChapter !== absence ? 0 : 1;
}

export function advanceChapterElapsed(chapter: number, elapsed: number, delta: number, touring: boolean) {
  const next = nonnegative(elapsed) + nonnegative(delta), duration = durationMs(chapter) / 1000;
  return touring && duration > 0 ? Math.min(next, duration) : next;
}

/** Poll only after submitting a real frame. Repeated draws/resizes cannot
 * emit another completion; replay/select receives a new scene revision. */
export function createRenderedChapterCompletion() {
  let current = '', sent = false;
  return (scene: ChapterCompletion, elapsed: number, enabled: boolean, accept?: (scene: ChapterCompletion) => boolean): ChapterCompletion | null => {
    const key = keyOf(scene);
    if (key !== current) { current = key; sent = false; }
    const duration = durationMs(scene.chapter);
    if (!enabled || sent || duration <= 0 || !Number.isFinite(elapsed) || elapsed * 1000 < duration) return null;
    const event = { ...scene };
    sent = true; // Also block a synchronous redraw inside the completion callback.
    if (accept && !accept(event)) { if (current === key) sent = false; return null; }
    return event;
  };
}

export type TourTimerScheduler = {
  now(): number;
  setTimeout(callback: () => void, delay: number): unknown;
  clearTimeout(handle: unknown): void;
};

/** The CSS fallback has no render clock. It owns one cancellable deadline and
 * retains its remaining active time across visibility/motion pauses. */
export function createFallbackTourTimer(scheduler: TourTimerScheduler, complete: (scene: ChapterCompletion) => unknown) {
  let scene: ChapterCompletion | null = null, current = '', remaining = 0;
  let started: number | null = null, timer: unknown = null, token = 0, disposed = false, sent = false;
  const debit = () => {
    if (started !== null) remaining = Math.max(0, remaining - nonnegative(scheduler.now() - started));
    started = null;
  };
  const cancel = () => {
    token++;
    if (timer !== null) scheduler.clearTimeout(timer);
    timer = null; debit();
  };
  const arm = () => {
    const scheduledToken = token;
    const finish = () => {
      if (disposed || scheduledToken !== token || !scene || sent) return;
      timer = null; debit();
      // An early timer delivery must not silently lose the remaining time.
      if (remaining > 0) { started = scheduler.now(); timer = scheduler.setTimeout(finish, remaining); return; }
      sent = true;
      // A latest-state guard may reject an endpoint delivered during a pause.
      // Retain the zero remainder for a later resume instead of losing the tour.
      if (complete({ ...scene }) === false) sent = false;
    };
    started = scheduler.now(); timer = scheduler.setTimeout(finish, remaining);
  };
  return {
    update(next: ChapterCompletion, enabled: boolean, progress?: ChapterProgress | null) {
      if (disposed) return;
      cancel();
      const key = keyOf(next);
      if (key !== current) { scene = { ...next }; current = key; remaining = durationMs(next.chapter); sent = false; }
      if (progress && keyOf(progress) === key) remaining = Math.min(remaining, Math.max(0, durationMs(next.chapter) - nonnegative(progress.elapsed) * 1000));
      if (enabled && !sent && durationMs(next.chapter) > 0) arm();
    },
    dispose() { if (disposed) return; cancel(); disposed = true; },
  };
}
