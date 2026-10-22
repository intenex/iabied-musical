import assert from 'node:assert/strict';
import test from 'node:test';
import { WINDOW_DEFAULT, advanceWindow, requestWindowStop, startWindow, windowArrival, windowGate, windowStopProgress, windowWaiting, type WindowSettings, type WindowState } from './correction-window-model.ts';

function run(settings: WindowSettings) {
  let state = startWindow(settings);
  const trace: WindowState[] = [state];
  while (state.tick < 6) {
    if (windowWaiting(state)) { state = requestWindowStop(state); trace.push(state); }
    state = advanceWindow(state); trace.push(state);
  }
  return { state, trace };
}

test('a late stop blocks future sends, without revoking an outside copy', () => {
  const { state, trace } = run(WINDOW_DEFAULT);
  assert.deepEqual(state.outsideCopies, [1]);
  assert.deepEqual(state.attempts, [{ copy: 1, tick: 4, result: 'sent' }, { copy: 2, tick: 6, result: 'stopped' }]);
  assert.equal(windowArrival(state), 5);
  const inFlight = trace.find(s => s.tick === 4)!;
  assert.equal(windowStopProgress(inFlight), .5);
  assert.equal(windowGate(inFlight), 'open');
  assert.equal(windowGate(state), 'stopped');
  assert.equal(advanceWindow(state), state);
});
test('earlier warning preserves both copies under the same stop delay and send schedule', () => {
  const { state } = run({ ...WINDOW_DEFAULT, warningTick: 1 });
  assert.equal(windowArrival(state), 3);
  assert.deepEqual(state.outsideCopies, []);
  assert.deepEqual(state.attempts.map(a => a.result), ['stopped', 'stopped']);
});
test('an approval gate holds the first copy before the late stop arrives', () => {
  const { state, trace } = run({ ...WINDOW_DEFAULT, outsidePermission: 'approval' });
  assert.deepEqual(state.outsideCopies, []);
  assert.deepEqual(state.attempts.map(a => a.result), ['held', 'stopped']);
  assert.equal(windowGate(trace.find(s => s.tick === 4)!), 'holding');
});
test('the teaching clock waits at a warning; early or repeated stop requests cannot change arrival', () => {
  let state = startWindow();
  assert.equal(requestWindowStop(state), state);
  for (let i = 0; i < 3; i++) state = advanceWindow(state);
  assert.equal(windowWaiting(state), true);
  assert.equal(advanceWindow(state), state);
  state = requestWindowStop(state);
  assert.equal(state.tick, 3);
  assert.equal(requestWindowStop(state), state);
  assert.equal(windowArrival(state), 5);
});
test('all supported conditions preserve escaped copies and inspect every queued send exactly once', () => {
  for (const warningTick of [1, 3] as const) for (const outsidePermission of ['automatic', 'approval'] as const) {
    const { state, trace } = run({ warningTick, outsidePermission });
    assert.equal(state.attempts.length, 2);
    assert.equal(new Set(state.attempts.map(a => a.copy)).size, 2);
    for (let i = 1; i < trace.length; i++) {
      assert.ok(trace[i - 1].outsideCopies.every(copy => trace[i].outsideCopies.includes(copy)));
      assert.ok(trace[i].tick >= trace[i - 1].tick);
    }
    assert.equal(state.outsideCopies.length, state.attempts.filter(a => a.result === 'sent').length);
    assert.equal(windowStopProgress(state), 1);
  }
});
