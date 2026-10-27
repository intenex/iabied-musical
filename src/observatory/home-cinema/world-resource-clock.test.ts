import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHomeResourceClock } from './world-resource-clock.ts';

// World time is deliberately much larger than chapter elapsed. Resetting one
// for the request, or substituting the global clock, must fail these witnesses.
test('water starts at the chapter instant, freezes with a pause and continues through an early natural request', () => {
  const clock = createHomeResourceClock();
  clock.select({ chapter: 2, worldTime: 100, authoredElapsed: 0, continueFromResource: false });
  assert.equal(clock.sample({ chapter: 2, worldTime: 101.7, authoredElapsed: 1.7 }), 1.7);
  const paused = clock.sample({ chapter: 2, worldTime: 102.6, authoredElapsed: 2.6 });
  for (let i = 0; i < 5; i++) assert.equal(clock.sample({ chapter: 2, worldTime: 102.6, authoredElapsed: 2.6 }), paused);
  clock.select({ chapter: 3, worldTime: 102.6, authoredElapsed: 0, continueFromResource: true });
  assert.ok(Math.abs(clock.sample({ chapter: 3, worldTime: 102.6, authoredElapsed: 0 }) - 2.6) < 1e-12, 'resetting the family request elapsed does not reset or finish the water');
  assert.ok(Math.abs(clock.sample({ chapter: 3, worldTime: 103.4, authoredElapsed: .8 }) - 3.4) < 1e-12);
  const beforeResume = clock.sample({ chapter: 3, worldTime: 103.4, authoredElapsed: .8 });
  assert.equal(clock.sample({ chapter: 3, worldTime: 103.4, authoredElapsed: .8 }), beforeResume);
  assert.ok(Math.abs(clock.sample({ chapter: 3, worldTime: 104.6, authoredElapsed: 2 }) - 4.6) < 1e-12);
});

test('manual selections, arbitrary seeks and chapter replay restore their canonical resource instant', () => {
  const clock = createHomeResourceClock();
  clock.select({ chapter: 2, worldTime: 40, authoredElapsed: 5.2, continueFromResource: false });
  assert.equal(clock.sample({ chapter: 2, worldTime: 40, authoredElapsed: 5.2 }), 5.2, 'paused chapter-two selection is held dry');
  clock.select({ chapter: 3, worldTime: 40, authoredElapsed: 0, continueFromResource: false });
  assert.ok(Math.abs(clock.sample({ chapter: 3, worldTime: 40, authoredElapsed: 0 }) - 5.2) < 1e-12, 'direct chapter-three selection is canonical dry');
  clock.select({ chapter: 2, worldTime: 80, authoredElapsed: 0, continueFromResource: false });
  for (const elapsed of [4.5, 1.7, 3.2, .5]) assert.equal(clock.sample({ chapter: 2, worldTime: 80, authoredElapsed: elapsed }), elapsed);
  clock.select({ chapter: 3, worldTime: 80, authoredElapsed: 0, continueFromResource: true });
  assert.equal(clock.sample({ chapter: 3, worldTime: 80, authoredElapsed: 0 }), .5, 'the last submitted seek, not an older water instant, is handed forward');
  clock.select({ chapter: 0, worldTime: 81, authoredElapsed: 0, continueFromResource: false });
  assert.equal(clock.sample({ chapter: 0, worldTime: 81, authoredElapsed: 0 }), 0);
  clock.select({ chapter: 2, worldTime: 82, authoredElapsed: 0, continueFromResource: false });
  assert.equal(clock.sample({ chapter: 2, worldTime: 82, authoredElapsed: 0 }), 0, 'chapter replay starts with the original living river');
});

test('invalid resource clock inputs remain finite without changing the other scene clocks', () => {
  for (const bad of [NaN, Infinity, -Infinity, -12]) {
    const clock = createHomeResourceClock();
    clock.select({ chapter: 2, worldTime: bad, authoredElapsed: bad, continueFromResource: false });
    assert.equal(clock.sample({ chapter: 2, worldTime: bad, authoredElapsed: bad }), 0);
    clock.select({ chapter: 3, worldTime: bad, authoredElapsed: bad, continueFromResource: true });
    assert.ok(Number.isFinite(clock.sample({ chapter: 3, worldTime: bad, authoredElapsed: bad })));
  }
});
