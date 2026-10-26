import assert from 'node:assert/strict';
import { test } from 'node:test';
import { observeHumanFuturePictureVisibility, type PictureVisibilityRuntime } from './human-future-visibility.ts';

function browserFixture(intersections = true) {
  let bounds = { left: 20, right: 376, top: 1200, bottom: 1415, width: 356, height: 215 };
  let viewport = { width: 390, height: 844 };
  let nextFrame = 0, reads = 0, disconnected = false;
  let intersectionChanged = () => {};
  const listeners = new Map<string, Set<() => void>>();
  const captureListeners = new Set<() => void>();
  let clips: { left: number; right: number; top: number; bottom: number; x: boolean; y: boolean }[] = [];
  const frames = new Map<number, () => void>();
  const reported: boolean[] = [];
  const element = { getBoundingClientRect() { reads++; return bounds; } };
  const runtime: PictureVisibilityRuntime = {
    viewport: () => viewport,
    requestFrame(callback) { const frame = nextFrame++; frames.set(frame, callback); return frame; },
    cancelFrame(frame) { frames.delete(frame); },
    listen(event, callback, capture) {
      const callbacks = listeners.get(event) ?? new Set();
      callbacks.add(callback); listeners.set(event, callbacks);
      if (capture) captureListeners.add(callback);
      return () => { callbacks.delete(callback); captureListeners.delete(callback); };
    },
    clippingBounds: () => clips,
    observe: intersections ? (_element, callback) => {
      intersectionChanged = callback;
      return () => { disconnected = true; };
    } : undefined,
  };
  const visibility = observeHumanFuturePictureVisibility(element, visible => reported.push(visible), runtime);
  return {
    visibility, reported, frames,
    get reads() { return reads; },
    get disconnected() { return disconnected; },
    get listenerCount() { return [...listeners.values()].reduce((count, callbacks) => count + callbacks.size, 0); },
    get captureCount() { return captureListeners.size; },
    resize(width: number, height: number) { viewport = { width, height }; },
    place(left: number, top: number, width: number, height: number) { bounds = { left, top, width, height, right: left + width, bottom: top + height }; },
    emit(event: string) { for (const callback of listeners.get(event) ?? []) callback(); },
    nestedScroll() { for (const callback of listeners.get('scroll') ?? []) if (captureListeners.has(callback)) callback(); },
    clip(left: number, top: number, width: number, height: number, x = true, y = true) { clips = [{ left, top, right: left + width, bottom: top + height, x, y }]; },
    intersect() { intersectionChanged(); },
    flush() {
      const queued = [...frames.values()]; frames.clear();
      for (const callback of queued) callback();
    },
  };
}

test('a visible desktop resize recovers a stale offscreen result without another intersection', () => {
  const browser = browserFixture();
  browser.flush();
  assert.deepEqual(browser.reported, [false]);
  browser.resize(1440, 980);
  browser.place(676.6, 189.8, 691.4, 416.9);
  browser.emit('resize'); browser.emit('resize'); browser.emit('pageshow');
  assert.equal(browser.frames.size, 1);
  assert.equal(browser.reads, 1);
  browser.flush();
  assert.deepEqual(browser.reported, [false, true]);
  assert.equal(browser.reads, 2);
  assert.equal(browser.frames.size, 0);
  // A delayed notification from the earlier layout cannot put the visible
  // picture back to sleep: notifications trigger a fresh layout sample.
  browser.intersect(); browser.flush();
  assert.equal(browser.reported.at(-1), true);
  browser.visibility.disconnect();
});

test('intersection notifications retain offscreen savings and positive partial visibility', () => {
  const browser = browserFixture();
  browser.place(20, 830, 356, 215);
  browser.flush();
  assert.equal(browser.reported.at(-1), true);
  browser.place(20, 844, 356, 215);
  browser.intersect(); browser.flush();
  assert.equal(browser.reported.at(-1), false);
  browser.place(-356, 120, 356, 215);
  browser.intersect(); browser.flush();
  assert.equal(browser.reported.at(-1), false);
  browser.place(20, 120, 0, 0);
  browser.intersect(); browser.flush();
  assert.equal(browser.reported.at(-1), false);
  browser.visibility.disconnect();
});

test('explicit motion recovery checks eligibility without forcing an offscreen picture to run', () => {
  const browser = browserFixture();
  browser.flush();
  browser.place(20, 120, 356, 215);
  browser.visibility.refresh(); browser.flush();
  assert.equal(browser.reported.at(-1), true);
  browser.place(20, 1200, 356, 215);
  browser.visibility.refresh(); browser.flush();
  assert.equal(browser.reported.at(-1), false);
  browser.visibility.disconnect();
});

test('explicit refresh reports fresh visibility before returning and cancels the redundant queued read', () => {
  const browser = browserFixture();
  browser.flush();
  assert.equal(browser.reported.at(-1), false);
  browser.place(20, 120, 356, 215);
  browser.emit('resize');
  assert.equal(browser.frames.size, 1);
  assert.equal(browser.reported.at(-1), false);
  browser.visibility.refresh();
  // Replay can now dispatch in the same user action with the fresh visible
  // result already reported; it never waits for the next animation frame.
  assert.equal(browser.reported.at(-1), true);
  assert.equal(browser.frames.size, 0);
  assert.equal(browser.reads, 2);
  browser.flush();
  assert.deepEqual(browser.reported, [false, true]);
  assert.equal(browser.reads, 2);
  browser.clip(0, 400, 390, 300);
  browser.visibility.refresh();
  assert.equal(browser.reported.at(-1), false);
  browser.visibility.disconnect();
});

test('resize recovery respects full and partial clipping inside a visible ancestor', () => {
  const browser = browserFixture();
  browser.place(20, 120, 356, 215);
  browser.clip(0, 400, 390, 300);
  browser.flush();
  assert.equal(browser.reported.at(-1), false);
  browser.emit('resize'); browser.flush();
  assert.equal(browser.reported.at(-1), false);
  browser.clip(0, 300, 390, 300);
  browser.emit('resize'); browser.flush();
  assert.equal(browser.reported.at(-1), true);
  browser.clip(400, 0, 390, 844);
  browser.visibility.refresh(); browser.flush();
  assert.equal(browser.reported.at(-1), false);
  browser.visibility.disconnect();
});

test('an ancestor clips only the axes its overflow constrains', () => {
  const browser = browserFixture();
  browser.place(20, 120, 356, 215);
  browser.clip(400, 100, 390, 300, false, true);
  browser.flush();
  assert.equal(browser.reported.at(-1), true);
  browser.clip(400, 100, 390, 300, true, false);
  browser.intersect(); browser.flush();
  assert.equal(browser.reported.at(-1), false);
  browser.visibility.disconnect();
});

test('unmount cancels the pending frame and releases every source of visibility updates', () => {
  const browser = browserFixture();
  assert.equal(browser.frames.size, 1);
  assert.equal(browser.listenerCount, 2);
  browser.visibility.disconnect();
  assert.equal(browser.frames.size, 0);
  assert.equal(browser.listenerCount, 0);
  assert.equal(browser.disconnected, true);
  browser.emit('resize'); browser.emit('pageshow'); browser.intersect(); browser.visibility.refresh();
  browser.flush();
  assert.deepEqual(browser.reported, []);
  assert.equal(browser.reads, 0);
});

test('without IntersectionObserver scroll remains event-driven and its listener is released', () => {
  const browser = browserFixture(false);
  browser.flush();
  assert.equal(browser.reported.at(-1), false);
  assert.equal(browser.listenerCount, 3);
  assert.equal(browser.captureCount, 1);
  browser.place(20, 120, 356, 215);
  browser.nestedScroll(); browser.nestedScroll();
  assert.equal(browser.frames.size, 1);
  browser.flush();
  assert.equal(browser.reported.at(-1), true);
  assert.equal(browser.frames.size, 0);
  browser.visibility.disconnect();
  assert.equal(browser.listenerCount, 0);
  assert.equal(browser.captureCount, 0);
});
