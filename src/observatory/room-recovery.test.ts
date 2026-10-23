import test from 'node:test';
import assert from 'node:assert/strict';
import { claimRoomRecovery, installRoomRecovery } from './room-recovery.ts';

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

test('unsaved tab data blocks recovery without consuming the one-refresh allowance', () => {
  const values = new Map<string, string>();
  let writes = 0;
  const storage = {getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { writes++; values.set(key, value); }};
  assert.equal(claimRoomRecovery(storage, '/assets/explore-a.js', false), false);
  assert.equal(claimRoomRecovery(storage, '/assets/explore-a.js', false), false);
  assert.equal(writes, 0);
  assert.equal(values.size, 0);
  assert.equal(claimRoomRecovery(storage, '/assets/explore-a.js', true), true);
  assert.equal(claimRoomRecovery(storage, '/assets/explore-a.js', true), false);
  assert.equal(writes, 1);
});

test('the installed recovery listener reads live save status and permits only one later refresh', () => {
  // Synthetic browser globals in this test process; never a user's browser/store.
  const target = new EventTarget(), values = new Map<string, string>();
  let durable = false, reloads = 0;
  const replacements = {
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    navigator: {onLine: true},
    location: {reload: () => { reloads++; }},
    sessionStorage: {getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }},
  };
  const descriptors = new Map(Object.keys(replacements).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  let dispose = () => {};
  try {
    for (const [key, value] of Object.entries(replacements)) Object.defineProperty(globalThis, key, {value, configurable: true});
    dispose = installRoomRecovery('/assets/explore-test.js', () => durable);
    const unsaved = new Event('vite:preloadError', {cancelable: true});
    target.dispatchEvent(unsaved);
    assert.equal(reloads, 0);
    assert.equal(unsaved.defaultPrevented, false);
    assert.equal(values.size, 0);
    durable = true;
    const saved = new Event('vite:preloadError', {cancelable: true});
    target.dispatchEvent(saved);
    assert.equal(reloads, 1);
    assert.equal(saved.defaultPrevented, true);
    target.dispatchEvent(new Event('vite:preloadError', {cancelable: true}));
    assert.equal(reloads, 1);
    dispose();
    target.dispatchEvent(new Event('vite:preloadError', {cancelable: true}));
    assert.equal(reloads, 1);
  } finally {
    dispose();
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
