import assert from 'node:assert/strict';
import { advanceDefense, defenseGate, DEFENSE_KEYS, nextDefenseRoute, respondToDefense, startDefense, type DefenseAction, type DefenseService, type DefenseState } from '../../src/observatory/distributed-defense-model.ts';

let checks = 0;
function expectAffected(state: DefenseState, services: string[]) { assert.deepEqual(state.affected, services); checks++; }
const passive = advanceDefense(advanceDefense(respondToDefense(startDefense(), 'record')));
expectAffected(passive, ['inbox', 'records', 'dispatch']);
assert.equal(nextDefenseRoute(passive), undefined);
expectAffected(advanceDefense(respondToDefense(startDefense(), 'revoke')), ['inbox']);
const isolation = advanceDefense(respondToDefense(startDefense(), 'isolate'));
expectAffected(isolation, ['inbox']); assert.deepEqual(isolation.revoked, []);
const alternate = advanceDefense(advanceDefense(respondToDefense(startDefense({ separateKey: true }), 'revoke')));
expectAffected(alternate, ['inbox', 'dispatch']); assert.equal(alternate.attempts[1].key, 'contractor');
const alternateIsolation = advanceDefense(advanceDefense(respondToDefense(startDefense({ separateKey: true }), 'isolate')));
expectAffected(alternateIsolation, ['inbox', 'dispatch']);
// Reaching Dispatch through Separate must not credit the unused Relay key.
assert.equal(defenseGate(alternateIsolation, 'relay'), 'waiting');
assert.equal(defenseGate(alternateIsolation, 'contractor'), 'used');
assert.equal(defenseGate(alternateIsolation, 'sync'), 'isolated');
const passiveWithSeparate = advanceDefense(advanceDefense(startDefense({ separateKey: true })));
assert.equal(defenseGate(passiveWithSeparate, 'contractor'), 'open', 'An unused independent permission remains valid');
const oneHandoff = advanceDefense(startDefense({ separateKey: true }));
assert.equal(defenseGate(oneHandoff, 'sync'), 'used');
const revokeAfterUse = respondToDefense(oneHandoff, 'coordinate');
assert.equal(defenseGate(revokeAfterUse, 'sync'), 'revoked', 'Current revocation takes precedence over earlier acceptance');
assert.equal(defenseGate(revokeAfterUse, 'contractor'), 'revoked', 'Unused permission also shows its current revocation');
checks += 7;
const localThenRespond = advanceDefense(respondToDefense(advanceDefense(startDefense()), 'revoke'));
expectAffected(localThenRespond, ['inbox', 'records']); assert.equal(localThenRespond.attempts[1].allowed, false);
const coordinated = advanceDefense(advanceDefense(respondToDefense(startDefense({ separateKey: true }), 'coordinate')));
expectAffected(coordinated, ['inbox']); assert.equal(nextDefenseRoute(coordinated), undefined); assert.deepEqual(coordinated.informed, ['inbox', 'records', 'dispatch']);

// Exhaust every single response at each handoff, with and without the supplied bypass.
// No recalled copies, invented permissions, revoked successes, or isolation escapes.
function explore(state: DefenseState, depth = 0) {
  assert.ok(depth <= 3); checks++;
  const next = nextDefenseRoute(state); if (!next) return;
  for (const action of ['none', 'record', 'revoke', 'isolate', 'coordinate'] as const) {
    const defended = action === 'none' ? state : respondToDefense(state, action as DefenseAction);
    const after = advanceDefense(defended), last = after.attempts.at(-1)!;
    assert.equal(last.allowed, defenseGate(defended, next) === 'open');
    for (const affected of state.affected) assert.ok(after.affected.includes(affected), 'Earlier loss cannot be undone');
    if (last.allowed) {
      assert.ok(!defended.revoked.includes(next));
      const source: DefenseService | 'outside' = DEFENSE_KEYS[next].source;
      if (source !== 'outside') assert.ok(!defended.isolated.includes(source));
      else assert.ok(state.settings.separateKey, 'Outside access must be explicitly supplied');
    }
    assert.equal(after.attempts.length, state.attempts.length + 1);
    assert.deepEqual(advanceDefense(defended), after, 'Rules are deterministic, with no assigned probability');
    explore(after, depth + 1);
  }
}
explore(startDefense()); explore(startDefense({ separateKey: true }));
assert.deepEqual(advanceDefense(coordinated), coordinated, 'An ended attempt cannot invent another route');
console.log(JSON.stringify({ passed: true, checks, evidence: 'Authored state transitions only; not real defender effectiveness.' }, null, 2));
