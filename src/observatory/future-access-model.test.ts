import assert from 'node:assert/strict';
import test from 'node:test';
import { LIBRARY_CHECKPOINT, LIBRARY_DOOR, LIBRARY_NEIGHBORS, LIBRARY_VISIT_MS, libraryHasKey, libraryObservedVisit, libraryVisitOutcome, libraryVisitPoint, libraryVisitReducer, newLibraryVisit } from './future-access-model.ts';

test('the same six visitors face the selected access policy', () => {
  assert.equal(LIBRARY_NEIGHBORS.filter(person => libraryHasKey(person.id, false)).length, 1);
  assert.equal(LIBRARY_NEIGHBORS.filter(person => libraryHasKey(person.id, true)).length, 6);
  for (const person of LIBRARY_NEIGHBORS) {
    assert.equal(libraryVisitOutcome(person.id, false), person.id === 1 ? 'borrowed' : 'locked');
    assert.equal(libraryVisitOutcome(person.id, true), 'borrowed');
  }
});

test('a visitor starts at home and needs a key for the final step to the door', () => {
  for (const person of LIBRARY_NEIGHBORS) {
    assert.deepEqual(libraryVisitPoint(person.id, false, 0), { x: person.x, y: person.y });
    assert.deepEqual(libraryVisitPoint(person.id, true, 1), LIBRARY_DOOR);
    assert.deepEqual(libraryVisitPoint(person.id, false, 1), person.id === 1 ? LIBRARY_DOOR : LIBRARY_CHECKPOINT);
    assert.deepEqual(libraryVisitPoint(person.id, false, .5), libraryVisitPoint(person.id, true, .5), 'the policy changes access at the door, not the approach');
  }
  assert.deepEqual(libraryVisitPoint(2, true, Infinity), { x: 107, y: 249 });
  assert.deepEqual(libraryVisitPoint(2, true, 10), LIBRARY_DOOR);
});

test('entry and selection changes do not count as completed visits', () => {
  const initial = newLibraryVisit();
  assert.equal(initial.visitor, 2);
  assert.equal(initial.phase, 'ready');
  const started = libraryVisitReducer(initial, { type: 'begin' });
  const observed = libraryVisitReducer(started, { type: 'finish' });
  assert.equal(observed.phase, 'finished');
  assert.equal(libraryVisitOutcome(observed.visitor, observed.shared), 'locked');
  const changed = libraryVisitReducer(observed, { type: 'access', shared: true });
  assert.equal(changed.phase, 'ready');
  assert.equal(changed.elapsed, 0);
  assert.equal(libraryVisitReducer(changed, { type: 'finish' }).phase, 'ready');
  assert.equal(libraryVisitReducer(observed, { type: 'visitor', visitor: 1 }).phase, 'ready');
});

test('only visible running time advances a trial, and resuming never catches up wall time', () => {
  let state = libraryVisitReducer(newLibraryVisit(), { type: 'begin' });
  state = libraryVisitReducer(state, { type: 'tick', milliseconds: 100, running: true });
  assert.equal(state.elapsed, 100);
  assert.deepEqual(libraryVisitReducer(state, { type: 'tick', milliseconds: 10_000, running: false }), state);
  assert.equal(libraryVisitReducer(state, { type: 'tick', milliseconds: 10_000, running: true }).elapsed, 200);
  for (let tick = 1; tick < LIBRARY_VISIT_MS / 100; tick++) state = libraryVisitReducer(state, { type: 'tick', milliseconds: 100, running: true });
  assert.equal(state.phase, 'finished');
  assert.equal(state.elapsed, LIBRARY_VISIT_MS);
  assert.deepEqual(libraryVisitReducer(state, { type: 'tick', milliseconds: 100, running: true }), state);
  assert.equal(libraryVisitReducer(state, { type: 'begin' }).elapsed, 0);
});

test('a permission change preserves the same visitor’s observed comparison without predicting its next result', () => {
  let state = newLibraryVisit();
  assert.deepEqual(state.observations, []);
  state = libraryVisitReducer(state, { type: 'begin' });
  assert.deepEqual(state.observations, [], 'starting a walk is not an observation');
  state = libraryVisitReducer(state, { type: 'finish' });
  const locked = libraryObservedVisit(state, false);
  assert.deepEqual(locked, { visitor: 2, shared: false, outcome: 'locked' });
  state = libraryVisitReducer(state, { type: 'access', shared: true });
  assert.equal(state.phase, 'ready');
  assert.equal(libraryObservedVisit(state, false), locked, 'the earlier completed visit survives a key change');
  assert.equal(libraryObservedVisit(state, true), undefined, 'new keys alone do not observe a visit');
  state = libraryVisitReducer(state, { type: 'begin' });
  state = libraryVisitReducer(state, { type: 'tick', milliseconds: 100, running: true });
  assert.equal(libraryObservedVisit(state, true), undefined, 'a partial walk does not fill the comparison');
  for (let tick = 1; tick < LIBRARY_VISIT_MS / 100; tick++) state = libraryVisitReducer(state, { type: 'tick', milliseconds: 100, running: true });
  assert.equal(libraryObservedVisit(state, true)?.outcome, 'borrowed');
  assert.equal(libraryObservedVisit(state, false), locked);
  state = libraryVisitReducer(state, { type: 'visitor', visitor: 3 });
  assert.equal(libraryObservedVisit(state, false), undefined, 'another visitor never inherits neighbor 2’s visits');
  assert.equal(libraryObservedVisit(state, true), undefined);
  state = libraryVisitReducer(state, { type: 'visitor', visitor: 2 });
  assert.equal(libraryObservedVisit(state, false), locked, 'returning to a visitor restores their comparison');
});

test('interrupted walks never create observations and completed visits remain bounded to twelve cases', () => {
  let state = libraryVisitReducer(newLibraryVisit(), { type: 'begin' });
  state = libraryVisitReducer(state, { type: 'visitor', visitor: 3 });
  state = libraryVisitReducer(state, { type: 'finish' });
  assert.deepEqual(state.observations, [], 'a stale finish cannot record an interrupted visit');
  for (let repetition = 0; repetition < 2; repetition++) {
    for (const person of LIBRARY_NEIGHBORS) {
      state = libraryVisitReducer(state, { type: 'visitor', visitor: person.id });
      for (const shared of [false, true]) {
        state = libraryVisitReducer(state, { type: 'access', shared });
        state = libraryVisitReducer(state, { type: 'begin' });
        state = libraryVisitReducer(state, { type: 'finish' });
        assert.equal(libraryObservedVisit(state, shared)?.outcome, libraryVisitOutcome(person.id, shared));
      }
    }
    assert.equal(state.observations.length, 12, 'repeating a case replaces its receipt');
  }
  assert.deepEqual(newLibraryVisit().observations, [], 'a new scene starts without visits');
});
