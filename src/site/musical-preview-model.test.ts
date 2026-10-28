import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMusicalMediaRequestScope, createMusicalPreviewLifecycle, createMusicalTrailerBoundary, previewIntentAfterMotionChange, type PreviewEnvironment } from './musical-preview-model.ts';

const visible: PreviewEnvironment = { inView: true, documentVisible: true, reducedMotion: false, intent: 'auto' };
function harness() {
  const calls: string[] = [];
  const owner = createMusicalPreviewLifecycle({ attachSource: () => calls.push('attach'), detachSource: () => calls.push('detach'), play: () => calls.push('play'), pause: () => calls.push('pause') });
  return { owner, calls };
}

test('a source is never attached until visibility and motion gates all allow it', () => {
  for (const inView of [false, true]) for (const documentVisible of [false, true]) for (const reducedMotion of [false, true]) {
    const { owner, calls } = harness();
    owner.update({ ...visible, inView, documentVisible, reducedMotion });
    assert.deepEqual(calls, inView && documentVisible && !reducedMotion ? ['attach', 'play'] : []);
  }
});

test('scroll and document visibility pause the actual media and resume the retained source without duplicate loads', () => {
  const { owner, calls } = harness();
  owner.update(visible); owner.update(visible);
  assert.deepEqual(calls, ['attach', 'play']);
  owner.update({ ...visible, inView: false }); owner.update({ ...visible, inView: false });
  assert.deepEqual(calls.slice(2), ['pause']);
  owner.update(visible);
  owner.update({ ...visible, documentVisible: false });
  owner.update({ ...visible, documentVisible: false });
  owner.update(visible);
  assert.deepEqual(calls, ['attach', 'play', 'pause', 'play', 'pause', 'play']);
});

test('a user pause survives scroll, visibility and dynamic preference changes', () => {
  const { owner, calls } = harness(); owner.update(visible);
  const paused = { ...visible, intent: 'pause' as const }; owner.update(paused);
  for (const inView of [false, true]) for (const documentVisible of [false, true]) owner.update({ ...paused, inView, documentVisible });
  assert.deepEqual(calls, ['attach', 'play', 'pause']);
  assert.equal(previewIntentAfterMotionChange('pause'), 'pause');
  owner.update({ ...paused, reducedMotion: true });
  owner.update({ ...paused, reducedMotion: false });
  assert.deepEqual(calls, ['attach', 'play', 'pause', 'detach'], 'returning to motion permission never erases a deliberate pause');
});

test('reduced motion begins at the poster, explicit play is bounded by visibility, and a new OS preference restores the poster', () => {
  const { owner, calls } = harness();
  owner.update({ ...visible, reducedMotion: true }); assert.deepEqual(calls, []);
  owner.update({ ...visible, reducedMotion: true, intent: 'play', inView: false }); assert.deepEqual(calls, []);
  owner.update({ ...visible, reducedMotion: true, intent: 'play' }); assert.deepEqual(calls, ['attach', 'play']);
  assert.equal(previewIntentAfterMotionChange('play'), 'auto');
  owner.update({ ...visible, reducedMotion: true, intent: previewIntentAfterMotionChange('play') });
  assert.deepEqual(calls, ['attach', 'play', 'pause', 'detach']);
});

test('an explicit retry never bypasses visibility gates and disposal is idempotent', () => {
  const { owner, calls } = harness(); owner.update(visible);
  owner.update(visible, true); assert.deepEqual(calls, ['attach', 'play', 'play']);
  owner.update({ ...visible, documentVisible: false }, true);
  assert.deepEqual(calls, ['attach', 'play', 'play', 'pause']);
  owner.dispose(); owner.dispose(); owner.update(visible, true);
  assert.deepEqual(calls, ['attach', 'play', 'play', 'pause', 'pause', 'detach']);
});

test('silent preview ownership can release its source for an audible takeover and restore the retained user intent', () => {
  const { owner, calls } = harness(); owner.update(visible);
  const paused = { ...visible, intent: 'pause' as const }; owner.update(paused);
  owner.suspend();
  assert.deepEqual(calls, ['attach', 'play', 'pause', 'pause', 'detach']);
  owner.update(paused); assert.equal(calls.filter(call => call === 'attach').length, 1, 'Back to preview cannot erase its previous Pause');
  owner.update({ ...visible, intent: 'play' });
  assert.deepEqual(calls.slice(-2), ['attach', 'play'], 'a later explicit preview play reacquires only the silent source');
  owner.dispose(); owner.suspend();
  assert.deepEqual(calls.slice(-2), ['pause', 'detach']);
});

test('the audible trailer pauses when hidden or offscreen and never plays on return', () => {
  const calls: string[] = [];
  const audible = createMusicalTrailerBoundary({ pause: () => calls.push('pause') });
  audible.update(visible); assert.deepEqual(calls, [], 'observation never starts audible playback');
  assert.equal(audible.enter(visible), true, 'the explicit user gesture is eligible to call Play');
  assert.equal(audible.allowNativePlay(), true);
  audible.update({ ...visible, inView: false });
  audible.update({ ...visible, inView: false });
  assert.deepEqual(calls, ['pause']);
  audible.update(visible); audible.update(visible);
  assert.deepEqual(calls, ['pause'], 'returning onscreen leaves the retained trailer paused');
  assert.equal(audible.allowNativePlay(), true, 'an explicit native Play can resume the retained instant');
  audible.update({ ...visible, documentVisible: false });
  audible.update(visible);
  assert.deepEqual(calls, ['pause', 'pause'], 'document return has the same no-autoresume rule');
});

test('the audible boundary rejects hidden native Play and supports explicit watch under reduced motion', () => {
  const calls: string[] = [];
  const audible = createMusicalTrailerBoundary({ pause: () => calls.push('pause') });
  assert.equal(audible.enter({ ...visible, inView: false }), false);
  assert.equal(audible.allowNativePlay(), false); assert.deepEqual(calls, ['pause']);
  const reduced = { ...visible, reducedMotion: true };
  audible.update(reduced);
  assert.deepEqual(calls, ['pause'], 'a motion or visibility event cannot start the soundtrack');
  assert.equal(audible.enter(reduced), true, 'only the explicit Watch gesture authorizes this mode');
  assert.equal(audible.allowNativePlay(), true);
  audible.leave(); assert.equal(audible.allowNativePlay(), false);
  audible.dispose(); audible.dispose();
  assert.equal(audible.enter(visible), false, 'unmount permanently closes the audible boundary');
});

test('native pause and trailer end remain paused across unchanged environment updates', () => {
  const calls: string[] = [];
  const audible = createMusicalTrailerBoundary({ pause: () => calls.push('pause') });
  assert.equal(audible.enter(visible), true);
  // Native Pause and End need no lifecycle callback: the boundary never owns
  // Play. React volume/time/end rerenders cannot restart the underlying video.
  for (let i = 0; i < 20; i++) audible.update(visible);
  assert.deepEqual(calls, []);
  audible.update({ ...visible, inView: false }); audible.update(visible);
  assert.deepEqual(calls, ['pause']);
});

test('retired play promises cannot mutate a newer source, mode, native pause or unmounted view', async () => {
  const scope = createMusicalMediaRequestScope(), writes: string[] = [];
  let rejectPreview!: (error: Error) => void;
  const oldRequestCurrent = scope.begin();
  const oldPlay = new Promise<void>((_resolve, reject) => { rejectPreview = reject; }).catch(() => { if (oldRequestCurrent()) writes.push('old preview error'); });
  scope.invalidate(); const trailerCurrent = scope.begin();
  rejectPreview(new Error('old source was replaced')); await oldPlay;
  assert.deepEqual(writes, []); assert.equal(trailerCurrent(), true);
  scope.invalidate(); assert.equal(trailerCurrent(), false, 'native Pause or a new source retires its pending play result');
  const latest = scope.begin(); assert.equal(latest(), true);
  scope.dispose(); assert.equal(latest(), false); assert.equal(scope.begin()(), false, 'unmount rejects both old and later callbacks');
});

