import assert from 'node:assert/strict';
import test from 'node:test';
import { HUMAN_FUTURE_CHAPTERS, INITIAL_HUMAN_FUTURE_STATE, humanFutureTransition } from './human-future-story-model.ts';

test('the authored tour reaches the empty chairs once and ends', () => {
  let state = { ...INITIAL_HUMAN_FUTURE_STATE };
  const seen = [state.chapter];
  for (let step = 0; step < 8; step++) {
    state = humanFutureTransition(state, { type: 'tour-next' });
    if (seen.at(-1) !== state.chapter) seen.push(state.chapter);
  }
  assert.deepEqual(seen, [0, 1, 2, 3, 4]);
  assert.equal(HUMAN_FUTURE_CHAPTERS[state.chapter].duration, 0);
  assert.match(HUMAN_FUTURE_CHAPTERS[state.chapter].description, /not a prediction/);
});

test('a human request takes over the tour without claiming the machines stopped', () => {
  let state = humanFutureTransition(INITIAL_HUMAN_FUTURE_STATE, { type: 'request-help' });
  assert.deepEqual(state, { chapter: 1, tour: false, stopRequested: false });
  assert.equal(humanFutureTransition(state, { type: 'tour-next' }), state);
  state = humanFutureTransition(state, { type: 'select', chapter: 2 });
  state = humanFutureTransition(state, { type: 'request-stop' });
  assert.deepEqual(state, { chapter: 3, tour: false, stopRequested: true });
  assert.equal(humanFutureTransition(state, { type: 'tour-next' }), state);
  assert.match(HUMAN_FUTURE_CHAPTERS[state.chapter].description, /does not stop the crane, water intake or conveyor/);
  state = humanFutureTransition(state, { type: 'select', chapter: 4 });
  assert.deepEqual(state, { chapter: 4, tour: false, stopRequested: false });
});

test('stale request handlers cannot restart the future, and replay clears the local receipt', () => {
  const final = humanFutureTransition(INITIAL_HUMAN_FUTURE_STATE, { type: 'select', chapter: 4 });
  assert.equal(humanFutureTransition(final, { type: 'request-help' }), final);
  assert.equal(humanFutureTransition(final, { type: 'request-stop' }), final);
  const stopped = humanFutureTransition({ chapter: 3, tour: true, stopRequested: false }, { type: 'request-stop' });
  assert.deepEqual(humanFutureTransition(stopped, { type: 'replay' }), INITIAL_HUMAN_FUTURE_STATE);
  assert.equal(humanFutureTransition(final, { type: 'select', chapter: NaN }), final);
  assert.equal(humanFutureTransition(final, { type: 'select', chapter: -3 }).chapter, 0);
});
