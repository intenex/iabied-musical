import test from 'node:test';
import assert from 'node:assert/strict';
import { claimRoomRecovery } from './room-recovery.ts';

test('asset recovery refreshes only once per loaded build, even after slow failures', () => {
  const values = new Map<string, string>();
  const storage = {getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }};
  assert.equal(claimRoomRecovery(storage, '/assets/explore-a.js'), true);
  assert.equal(claimRoomRecovery(storage, '/assets/explore-a.js'), false);
  assert.equal(claimRoomRecovery(storage, '/assets/explore-a.js'), false);
  assert.equal(claimRoomRecovery(storage, '/assets/explore-b.js'), true);
  assert.equal(claimRoomRecovery(storage, '/assets/explore-b.js'), false);
  assert.equal(values.size, 1);
});

test('blocked storage cannot cause an automatic reload loop', () => {
  assert.equal(claimRoomRecovery({getItem: () => { throw new Error('blocked'); }, setItem: () => {}}, '/assets/explore-a.js'), false);
  assert.equal(claimRoomRecovery({getItem: () => null, setItem: () => { throw new Error('quota'); }}, '/assets/explore-a.js'), false);
});
