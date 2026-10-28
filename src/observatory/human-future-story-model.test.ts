import assert from 'node:assert/strict';
import test from 'node:test';
import { HUMAN_FUTURE_CHAPTERS, INITIAL_HUMAN_FUTURE_STATE, humanFutureTransition } from './human-future-story-model.ts';
import { homeManufactureReveal } from './home-cinema/camera.ts';
import { homeManufacture, MANUFACTURE_CYCLE, MANUFACTURE_CONTACT } from './home-cinema/world-manufacture.ts';
const next = (state: typeof INITIAL_HUMAN_FUTURE_STATE) => humanFutureTransition(state, { type: 'tour-next', chapter: state.chapter, revision: state.revision });

test('the authored tour reaches the empty chairs once and ends', () => {
  let state = { ...INITIAL_HUMAN_FUTURE_STATE };
  const seen = [state.chapter];
  for (let step = 0; step < 8; step++) {
    state = next(state);
    if (seen.at(-1) !== state.chapter) seen.push(state.chapter);
  }
  assert.deepEqual(seen, [0, 1, 2, 3, 4]);
  assert.equal(HUMAN_FUTURE_CHAPTERS[state.chapter].duration, 0);
  assert.match(HUMAN_FUTURE_CHAPTERS[state.chapter].description, /not a prediction/);
});

test('a human request takes over the tour without claiming the machines stopped', () => {
  let state = humanFutureTransition(INITIAL_HUMAN_FUTURE_STATE, { type: 'request-help' });
  assert.deepEqual(state, { chapter: 1, tour: false, stopRequested: false, revision: 1 });
  assert.equal(next(state), state);
  state = humanFutureTransition(state, { type: 'select', chapter: 2 });
  state = humanFutureTransition(state, { type: 'request-stop' });
  assert.deepEqual(state, { chapter: 3, tour: false, stopRequested: true, revision: 3 });
  assert.equal(next(state), state);
  assert.match(HUMAN_FUTURE_CHAPTERS[state.chapter].description, /does not stop the crane, water intake or conveyor/);
  state = humanFutureTransition(state, { type: 'select', chapter: 4 });
  assert.deepEqual(state, { chapter: 4, tour: false, stopRequested: false, revision: 4 });
});

test('stale request handlers cannot restart the future, and replay clears the local receipt', () => {
  const final = humanFutureTransition(INITIAL_HUMAN_FUTURE_STATE, { type: 'select', chapter: 4 });
  assert.equal(humanFutureTransition(final, { type: 'request-help' }), final);
  assert.equal(humanFutureTransition(final, { type: 'request-stop' }), final);
  const stopped = humanFutureTransition({ chapter: 3, tour: true, stopRequested: false, revision: 5 }, { type: 'request-stop' });
  assert.equal(stopped.revision, 5, 'a request inside chapter three does not reset the physical reach clock');
  assert.deepEqual(humanFutureTransition(stopped, { type: 'replay' }), { ...INITIAL_HUMAN_FUTURE_STATE, revision: 6 });
  assert.equal(humanFutureTransition(final, { type: 'select', chapter: NaN }), final);
  assert.equal(humanFutureTransition(final, { type: 'select', chapter: -3 }).chapter, 0);
});

test('queued chapter completions cannot advance a new selection, a replay, or a manually selected same chapter', () => {
  const oldCompletion = { type: 'tour-next', chapter: 0, revision: 0 } as const;
  const replayed = humanFutureTransition(INITIAL_HUMAN_FUTURE_STATE, { type: 'replay' });
  assert.equal(humanFutureTransition(replayed, oldCompletion), replayed, 'replay is a new scene even at chapter zero');
  const selected = humanFutureTransition(INITIAL_HUMAN_FUTURE_STATE, { type: 'select', chapter: 0 });
  assert.equal(humanFutureTransition(selected, oldCompletion), selected);
  const advanced = next(INITIAL_HUMAN_FUTURE_STATE);
  assert.equal(humanFutureTransition(advanced, oldCompletion), advanced, 'a duplicate callback cannot skip a second chapter');
  assert.equal(next(selected), selected, 'a correctly labelled completion still cannot advance a manual scene');
});

test('the natural request shows seating and full departure whatever the retained machine phase', () => {
  const duration = HUMAN_FUTURE_CHAPTERS[3].duration / 1000;
  const reveal = Array.from({ length: Math.ceil(duration * 1000) }, (_, i) => i / 1000).find(time => homeManufactureReveal(3, time, { stopRequested: false, requestElapsed: 0, scriptedRequest: true }));
  assert.notEqual(reveal, undefined);
  const hold = duration - reveal!;
  for (let phase = 0; phase < MANUFACTURE_CYCLE; phase += .01) {
    const untilSeat = (MANUFACTURE_CONTACT - phase + MANUFACTURE_CYCLE) % MANUFACTURE_CYCLE;
    const departure = untilSeat + MANUFACTURE_CYCLE - MANUFACTURE_CONTACT + .8;
    assert.ok(departure < hold, `newly seated part leaves before chapter ends at entry phase ${phase}`);
    const machine = homeManufacture(phase + departure);
    assert.ok(machine.slots.some(slot => slot.finished && Math.abs(slot.x - 1.5) < 1e-8));
  }
});
