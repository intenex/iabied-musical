import test from 'node:test';
import assert from 'node:assert/strict';
import { journeyContext } from './journey-context.ts';
import { contextualRoomHref } from './navigation-context.ts';
import { parseRoute } from './routing.ts';
import { workshopFollowThroughHref } from './workshop-follow-through-model.ts';

test('the first-steps workshop handoffs advance the actual next trail question', () => {
  for (const [current, next] of [['neuron', 'network'], ['network', 'training'], ['training', 'generalization']]) {
    const route = parseRoute(`#/learn/${current}?journey=first-steps&stop=${current}`);
    const href = workshopFollowThroughHref(route, `#/learn/${next}`);
    assert.equal(href, `#/learn/${next}?journey=first-steps&stop=${next}`);
    const destination = journeyContext(parseRoute(href))!;
    assert.equal(destination.stop.id, next);
    assert.equal(destination.detour, false);
    // The native href also survives the app's ordinary click handling unchanged.
    assert.equal(contextualRoomHref(route, href), href);
  }
});

test('matching inside-networks handoffs advance without carrying the old question', () => {
  for (const [current, next] of [['attention', 'transformer'], ['transformer', 'superposition']]) {
    const route = parseRoute(`#/learn/${current}?journey=inside-networks&stop=${current}`);
    const href = workshopFollowThroughHref(route, `#/learn/${next}`);
    assert.equal(href, `#/learn/${next}?journey=inside-networks&stop=${next}`);
    assert.equal(journeyContext(parseRoute(href))!.detour, false);
  }
});

test('an intervening dictionary lesson keeps the question, then its matching handoff advances', () => {
  const route = parseRoute('#/learn/superposition?journey=inside-networks&stop=superposition');
  const detourHref = workshopFollowThroughHref(route, '#/learn/dictionary');
  assert.equal(detourHref, '#/learn/dictionary?journey=inside-networks&stop=superposition');
  const detour = parseRoute(detourHref);
  assert.equal(journeyContext(detour)!.detour, true);
  assert.equal(journeyContext(detour)!.resumeHref, '#/learn/superposition?journey=inside-networks&stop=superposition');
  const forwardHref = workshopFollowThroughHref(detour, '#/learn/interventions');
  assert.equal(forwardHref, '#/learn/interventions?journey=inside-networks&stop=interventions');
  assert.equal(journeyContext(parseRoute(forwardHref))!.detour, false);
});

test('workshop steps outside the selected trail keep an intentional return path', () => {
  const afterTrail = parseRoute('#/learn/generalization?journey=first-steps&stop=generalization');
  const href = workshopFollowThroughHref(afterTrail, '#/learn/text-loop');
  assert.equal(href, '#/learn/text-loop?journey=first-steps&stop=generalization');
  assert.equal(journeyContext(parseRoute(href))!.detour, true);
  const beyondWorkshop = parseRoute('#/learn/interventions?journey=inside-networks&stop=interventions');
  assert.equal(workshopFollowThroughHref(beyondWorkshop, '#/research'), '#/research?journey=inside-networks&stop=interventions');
});

test('plain workshop targets stay plain and invalid context cannot invent a trail', () => {
  for (const hash of ['#/learn/neuron', '#/learn/neuron?journey=unknown&stop=neuron', '#/learn/neuron?journey=first-steps&stop=missing']) {
    assert.equal(workshopFollowThroughHref(parseRoute(hash), '#/learn/network'), '#/learn/network');
  }
});

test('a trail handoff retains practice return context and honors explicit destination context', () => {
  const route = parseRoute('#/learn/neuron?journey=first-steps&stop=neuron&practice=drill-proxy');
  assert.equal(workshopFollowThroughHref(route, '#/learn/network'), '#/learn/network?journey=first-steps&stop=network&practice=drill-proxy');
  const explicit = '#/learn/attention?journey=inside-networks&stop=attention';
  assert.equal(workshopFollowThroughHref(route, explicit), `${explicit}&practice=drill-proxy`);
});

test('resolving a handoff is navigation only and leaves the current route unchanged', () => {
  const route = parseRoute('#/learn/neuron?journey=first-steps&stop=neuron');
  const before = JSON.stringify(route);
  workshopFollowThroughHref(route, '#/learn/network');
  assert.equal(JSON.stringify(route), before);
});
