import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceChapterElapsed, canCompleteChapter, chapterEntrySettle, createFallbackTourTimer, createRenderedChapterCompletion, renderedFrameDelta, restoreFallbackTimeline, shouldSettleFallback, type ChapterCompletion, type FallbackScene, type TourPlayback, type TourTimerScheduler } from './human-future-tour-clock.ts';
import { INITIAL_HUMAN_FUTURE_STATE, humanFutureTransition } from './human-future-story-model.ts';
import { familyPerformance } from './home-cinema/family-performance-model.ts';
import { cinemaEase, homeShot } from './home-cinema/camera.ts';

class FakeTimers implements TourTimerScheduler {
  time = 1000;
  next = 1;
  tasks = new Map<number, { at: number; callback: () => void }>();
  delivered = new Map<number, () => void>();
  now = () => this.time;
  setTimeout = (callback: () => void, delay: number) => {
    const id = this.next++; this.tasks.set(id, { at: this.time + delay, callback }); this.delivered.set(id, callback); return id;
  };
  clearTimeout = (handle: unknown) => { this.tasks.delete(handle as number); };
  advance(ms: number) {
    this.time += ms;
    for (;;) {
      const due = [...this.tasks].find(([, task]) => task.at <= this.time);
      if (!due) break;
      this.tasks.delete(due[0]); due[1].callback();
    }
  }
  fireEarly(id: number) { const task = this.tasks.get(id)!; this.tasks.delete(id); task.callback(); }
}

test('slow submitted frames finish the heart before advancing, exactly once at the authored endpoint', () => {
  const complete = createRenderedChapterCompletion(), scene = { chapter: 0, revision: 0 };
  let elapsed = 0, last = 1000, wall = 1000, heartFrames = 0, completion: ChapterCompletion | null = null;
  while (!completion) {
    wall += 300; // About three delivered frames per second: much slower than the authored animation clock.
    const delta = renderedFrameDelta(last, wall); last = wall;
    elapsed = advanceChapterElapsed(0, elapsed, delta, true);
    const performance = familyPerformance({ chapter: 0, elapsed, settle: 1, motion: true, stopRequested: false, requestElapsed: 0 });
    if (performance.drawingMark > 0 && performance.drawingMark < 1) heartFrames++;
    completion = complete(scene, elapsed, true); // The renderer polls only after this pose has been submitted.
    if (wall - 1000 <= 8000) assert.equal(completion, null, 'wall time alone cannot preempt the drawing');
    if (completion) assert.equal(performance.drawingMark, 1);
    assert.ok(wall < 100000, 'the bounded clock eventually completes');
  }
  assert.equal(elapsed, 8);
  assert.ok(heartFrames >= 12, 'the slow host actually traverses the finite heart stroke');
  assert.deepEqual(completion, scene);
  assert.equal(complete(scene, elapsed, true), null);
  assert.equal(complete(scene, elapsed + 100, true), null);
});

test('rendered pause/resume excludes the hidden interval and replay opens a fresh completion gate', () => {
  let elapsed = 3.7;
  const resumedDelta = renderedFrameDelta(0, 900000); // stop() resets the retained RAF timestamp.
  assert.equal(resumedDelta, 0);
  elapsed = advanceChapterElapsed(0, elapsed, resumedDelta, true);
  assert.equal(elapsed, 3.7);
  const complete = createRenderedChapterCompletion(), first = { chapter: 0, revision: 0 };
  assert.equal(complete(first, elapsed, false), null);
  assert.equal(complete(first, elapsed, true), null);
  assert.deepEqual(complete(first, 8, true), first);
  assert.equal(complete(first, 8, false), null);
  assert.equal(complete(first, 8, true), null);
  const replay = { chapter: 0, revision: 1 };
  assert.equal(complete(replay, 0, true), null);
  assert.deepEqual(complete(replay, 8, true), replay);
  assert.equal(advanceChapterElapsed(0, 20, .06, false), 20.06, 'manual holds are not clamped at a tour cut');
  assert.equal(complete({ chapter: 4, revision: 2 }, 100, true), null, 'the empty chapter never auto-advances');
});

test('opening/replay, absence and returns from absence cut while human chapter transitions keep their blends', () => {
  const entryByPreviousChapter = [
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
  ];
  for (let previous = 0; previous < 5; previous++) for (let next = 0; next < 5; next++) {
    assert.equal(chapterEntrySettle(next, true, previous), entryByPreviousChapter[previous][next], `playing transition ${previous}→${next}`);
    assert.equal(chapterEntrySettle(next, false, previous), 1, `paused transition ${previous}→${next} is a complete still`);
  }
});

test('a family returning from the empty room never inherits its lower camera target or lens', () => {
  // Exercise the renderer's camera blend with actual authored shot endpoints.
  // Canonical family framing is checked in camera.test; browser checks cover
  // the real update lifecycle and the reported parent-bun crop during entry.
  for (const previousElapsed of [0, .567, 12]) for (const chapter of [0, 1, 2, 3]) {
    const previous = homeShot(4, previousElapsed), desired = homeShot(chapter, 0);
    const amount = cinemaEase(chapterEntrySettle(chapter, true, 4));
    assert.equal(amount, 1, 'returning from absence selects the complete incoming shot');
    const mix = (a: number, b: number) => a + (b - a) * amount;
    // Subtract/add interpolation can round the incoming endpoint by one ULP
    // even at amount=1. Test framing numerically, keeping the cut exact above.
    for (const field of ['eye', 'target'] as const) desired[field].forEach((value, index) => {
      assert.ok(Math.abs(mix(previous[field][index], value) - value) < 1e-12, `${field} retains the incoming shot`);
    });
    assert.ok(Math.abs(mix(previous.lens, desired.lens) - desired.lens) < 1e-12);
  }
});

test('only the current visible tour authority can deliver a completion', () => {
  const scene = { chapter: 2, revision: 4 }, current: TourPlayback = { ...scene, tour: true, motion: true, kind: 'ready' };
  assert.ok(canCompleteChapter(scene, current, 'ready'));
  for (const changed of [{ ...current, motion: false }, { ...current, tour: false }, { ...current, chapter: 3 }, { ...current, revision: 5 }, { ...current, kind: 'fallback' as const }]) {
    assert.equal(canCompleteChapter(scene, changed, 'ready'), false);
  }
  assert.equal(canCompleteChapter(scene, current, 'fallback'), false);
  assert.ok(canCompleteChapter(scene, { ...current, kind: 'fallback' }, 'fallback'));
  const requested = humanFutureTransition({ ...INITIAL_HUMAN_FUTURE_STATE, chapter: 3, revision: 4 }, { type: 'request-stop' });
  assert.equal(requested.revision, 4);
  assert.equal(humanFutureTransition(requested, { type: 'tour-next', chapter: 3, revision: 4 }), requested);
});

test('fallback retains only remaining active time across motion and visibility pauses', () => {
  const scheduler = new FakeTimers(), events: ChapterCompletion[] = [], timer = createFallbackTourTimer(scheduler, event => events.push(event));
  const scene = { chapter: 0, revision: 0 };
  timer.update(scene, true); assert.equal(scheduler.tasks.size, 1);
  scheduler.advance(3000); timer.update(scene, false);
  assert.equal(scheduler.tasks.size, 0);
  scheduler.advance(60000); assert.deepEqual(events, []);
  timer.update(scene, true); scheduler.advance(2000); timer.update(scene, false);
  scheduler.advance(60000); timer.update(scene, true);
  scheduler.advance(2999); assert.deepEqual(events, []);
  scheduler.advance(1); assert.deepEqual(events, [scene]);
  timer.update(scene, true); scheduler.advance(60000); assert.equal(events.length, 1);
  timer.dispose();
});

test('fallback cancels stale chapters, replay generations, manual navigation and disposed callbacks', () => {
  const scheduler = new FakeTimers(), events: ChapterCompletion[] = [], timer = createFallbackTourTimer(scheduler, event => events.push(event));
  timer.update({ chapter: 0, revision: 0 }, true); const old = scheduler.next - 1;
  timer.update({ chapter: 0, revision: 1 }, true); scheduler.delivered.get(old)!();
  assert.deepEqual(events, [], 'an already queued old callback cannot complete the replay');
  const replay = scheduler.next - 1;
  timer.update({ chapter: 2, revision: 2 }, false); scheduler.delivered.get(replay)!(); scheduler.advance(20000);
  assert.deepEqual(events, [], 'manual selection owns the tour even if old timer callbacks were queued');
  timer.update({ chapter: 3, revision: 3 }, true); const pending = scheduler.next - 1;
  timer.dispose(); scheduler.delivered.get(pending)!(); scheduler.advance(20000);
  assert.deepEqual(events, []); assert.equal(scheduler.tasks.size, 0);
});

test('fallback handoff uses the last matching rendered progress and remains the only authority', () => {
  const scheduler = new FakeTimers(), events: ChapterCompletion[] = [], timer = createFallbackTourTimer(scheduler, event => events.push(event));
  const scene = { chapter: 0, revision: 0 };
  timer.update(scene, false); scheduler.advance(20000); assert.equal(scheduler.tasks.size, 0, 'ready WebGL does not run a competing timer');
  timer.update(scene, true, { ...scene, elapsed: 3.2 });
  scheduler.advance(4799); assert.deepEqual(events, []);
  scheduler.advance(1); assert.deepEqual(events, [scene]);
  timer.update({ chapter: 1, revision: 1 }, true, { ...scene, elapsed: 100 });
  scheduler.advance(7999); assert.equal(events.length, 1, 'old scene progress cannot consume a new chapter');
  scheduler.advance(1); assert.deepEqual(events[1], { chapter: 1, revision: 1 });
  timer.update({ chapter: 4, revision: 2 }, true); assert.equal(scheduler.tasks.size, 0);
  timer.dispose();
});

class FakeAnimation {
  currentTime = 0;
  playing = true;
  readonly endTime: number;
  effect: { getComputedTiming(): { endTime: number } };
  constructor(endTime: number) { this.endTime = endTime; this.effect = { getComputedTiming: () => ({ endTime }) }; }
  play() { this.playing = true; }
  pause() { this.playing = false; }
  advance(ms: number) { if (this.playing) this.currentTime = Math.min(this.endTime, this.currentTime + ms); }
}

test('a late WebGL failure reveals completed finite CSS gestures at the transferred timeline', () => {
  for (const chapter of [0, 1]) {
    const scheduler = new FakeTimers(), events: ChapterCompletion[] = [];
    const scene: FallbackScene = { chapter, revision: 5, kind: 'fallback', stopRequested: false, tour: true };
    const progress = { chapter, revision: 5, elapsed: 7.9 };
    const heart = new FakeAnimation(7000), roof = new FakeAnimation(3500), panel = new FakeAnimation(3500);
    const animations = [heart, roof, panel];
    const timer = createFallbackTourTimer(scheduler, event => events.push(event));
    assert.ok(restoreFallbackTimeline({ ...scene, kind: 'ready' }, scene, true, progress, animations));
    assert.deepEqual(animations.map(animation => animation.currentTime), [7000, 3500, 3500]);
    assert.ok(animations.every(animation => !animation.playing), 'finished gestures cannot restart while only 100ms remains');
    timer.update({ chapter, revision: 5 }, true, progress);
    scheduler.advance(99); assert.deepEqual(events, []);
    scheduler.advance(1); assert.deepEqual(events, [{ chapter, revision: 5 }]);
    timer.dispose();
  }
});

test('fallback handoff seeks unfinished gestures, holds a paused instant and ignores initial or stale scenes', () => {
  const scene: FallbackScene = { chapter: 1, revision: 5, kind: 'fallback', stopRequested: false, tour: true };
  const previous: FallbackScene = { ...scene, kind: 'ready' }, progress = { chapter: 1, revision: 5, elapsed: 1.25 };
  const roof = new FakeAnimation(3500), infinite = new FakeAnimation(Infinity);
  assert.ok(restoreFallbackTimeline(previous, scene, false, progress, [roof, infinite]));
  assert.equal(roof.currentTime, 1250); assert.equal(roof.playing, false); assert.equal(infinite.playing, false);
  roof.advance(60000); assert.equal(roof.currentTime, 1250, 'a paused transfer holds its supplied instant');
  assert.equal(restoreFallbackTimeline(scene, scene, true, progress, [roof]), false, 'ordinary resume must not reseek the old handoff');
  roof.play(); roof.advance(400); assert.equal(roof.currentTime, 1650);
  assert.equal(restoreFallbackTimeline(scene, scene, false, progress, [roof]), false, 'ordinary pause preserves the current frame');
  assert.equal(roof.currentTime, 1650);
  const running = new FakeAnimation(3500);
  assert.ok(restoreFallbackTimeline(previous, scene, true, progress, [running]));
  running.advance(400); assert.equal(running.currentTime, 1650); assert.ok(running.playing);

  for (const [before, after, supplied] of [
    [{ ...previous, kind: 'loading' as const }, scene, { ...progress, elapsed: 0 }],
    [previous, { ...scene, revision: 6 }, progress],
    [previous, scene, { ...progress, chapter: 0 }],
    [previous, scene, { ...progress, revision: 4 }],
    [previous, scene, { ...progress, elapsed: NaN }],
    [previous, scene, { ...progress, elapsed: -1 }],
    [previous, { ...scene, tour: false }, { ...progress, elapsed: 0 }],
  ] as const) {
    const fresh = new FakeAnimation(3500);
    assert.equal(restoreFallbackTimeline(before, after, false, supplied, [fresh]), false);
    assert.equal(fresh.currentTime, 0, 'initial fallback, replay, stale progress and manual stills keep their own lifecycle');
  }
  assert.ok(shouldSettleFallback(previous, { ...scene, revision: 6, tour: false }, false), 'a new paused revision still finishes');
});

test('an early fallback timer delivery rearms its remainder instead of advancing or losing the tour', () => {
  const scheduler = new FakeTimers(), events: ChapterCompletion[] = [], timer = createFallbackTourTimer(scheduler, event => events.push(event));
  const scene = { chapter: 0, revision: 0 };
  timer.update(scene, true); scheduler.advance(2000); scheduler.fireEarly(scheduler.next - 1);
  assert.deepEqual(events, []); assert.equal(scheduler.tasks.size, 1);
  scheduler.advance(5999); assert.deepEqual(events, []);
  scheduler.advance(1); assert.deepEqual(events, [scene]); timer.dispose();
});

test('ordinary fallback pauses preserve the current CSS frame while new still selections settle', () => {
  const scene: FallbackScene = { chapter: 1, revision: 2, stopRequested: false, kind: 'fallback' };
  assert.equal(shouldSettleFallback(scene, scene, false), false, 'a motion pause does not finish a running finite animation');
  assert.equal(shouldSettleFallback(scene, scene, true), false);
  assert.equal(shouldSettleFallback({ ...scene, kind: 'ready' }, scene, false), true, 'a newly displayed paused fallback has a complete still');
  assert.equal(shouldSettleFallback(scene, { ...scene, revision: 3 }, false), true, 'manual same-chapter selection is a new still');
  assert.equal(shouldSettleFallback(scene, { ...scene, revision: 3 }, true), false, 'playing replay starts rather than finishing the CSS scene');
});

test('a latest-state pause at the endpoint can reject completion without consuming the tour', () => {
  const scene = { chapter: 0, revision: 0 }, rendered = createRenderedChapterCompletion();
  let accepted = false, renderedCalls = 0;
  const accept = () => { renderedCalls++; return accepted; };
  assert.equal(rendered(scene, 8, true, accept), null);
  assert.equal(renderedCalls, 1);
  assert.equal(rendered(scene, 8, false, accept), null);
  accepted = true;
  assert.deepEqual(rendered(scene, 8, true, accept), scene);
  assert.equal(rendered(scene, 8, true, accept), null);
  assert.equal(renderedCalls, 2);
  const reentrant = createRenderedChapterCompletion();
  assert.deepEqual(reentrant(scene, 8, true, () => {
    assert.equal(reentrant(scene, 8, true), null, 'a synchronous redraw inside a callback cannot emit again');
    return true;
  }), scene);

  const scheduler = new FakeTimers(), events: ChapterCompletion[] = [];
  accepted = false;
  const timer = createFallbackTourTimer(scheduler, event => { if (!accepted) return false; events.push(event); return true; });
  timer.update(scene, true); scheduler.advance(8000);
  assert.deepEqual(events, []); assert.equal(scheduler.tasks.size, 0, 'rejection does not create a busy zero-timeout loop');
  timer.update(scene, false); scheduler.advance(10000); accepted = true;
  timer.update(scene, true); scheduler.advance(0);
  assert.deepEqual(events, [scene]); timer.dispose();
});
