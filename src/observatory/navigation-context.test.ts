import test from 'node:test';
import assert from 'node:assert/strict';
import { JOURNEYS } from './journey-model.ts';
import { journeyContext } from './journey-context.ts';
import { contextualRoomHref } from './navigation-context.ts';
import { journeyHref, parseRoute } from './routing.ts';

test('every authored trail keeps its question through header, menu, brand and footer detours', () => {
  const destinations = ['#/', '#/learn', '#/research', '#/map', '#/guide', '#/notebook', '#/sources', '#/progress'];
  for (const journey of JOURNEYS) for (const stop of journey.stops) {
    const route = parseRoute(journeyHref(stop.href, journey.id, stop.id));
    for (const target of destinations) {
      const href = contextualRoomHref(route, target);
      const destination = parseRoute(href);
      const context = journeyContext(destination)!;
      assert.equal(destination.section, parseRoute(target).section);
      assert.equal(context.stop.question, stop.question, `${journey.id}/${stop.id} → ${target}`);
      assert.equal(context.resumeHref, journeyHref(stop.href, journey.id, stop.id));
      // The actual href can be followed in a new tab without any click interception.
      assert.equal(contextualRoomHref(destination, href), href);
    }
  }
});

test('an explicit exit, next stop, or new trail is never captured by the old question', () => {
  const route = parseRoute('#/wish?journey=first-steps&stop=wish');
  assert.equal(contextualRoomHref(route, '#/wish', { leaveTrail: true }), '#/wish');
  assert.equal(contextualRoomHref(route, '#/learn/neuron?journey=first-steps&stop=neuron', { trailNext: true }), '#/learn/neuron?journey=first-steps&stop=neuron');
  assert.equal(contextualRoomHref(route, '#/learn/neuron?journey=first-steps&stop=neuron'), '#/learn/neuron?journey=first-steps&stop=neuron');
  assert.equal(contextualRoomHref(route, '#/journey/inside-networks'), '#/journey/inside-networks');
  assert.equal(contextualRoomHref(route, '#/journey/first-steps?stop=wish'), '#/journey/first-steps?stop=wish');
});

test('practice return and trail coexist while explicit destination practice remains authoritative', () => {
  const route = parseRoute('#/wish?journey=first-steps&stop=wish&practice=drill-proxy');
  const detour = parseRoute(contextualRoomHref(route, '#/research/goal-misgeneralization?question=research-goal-misgeneralization'));
  assert.equal(detour.practice, 'drill-proxy');
  assert.equal(detour.journey, 'first-steps');
  assert.equal(detour.stop, 'wish');
  assert.equal(detour.id, 'goal-misgeneralization');
  assert.equal(parseRoute(contextualRoomHref(route, '#/learn/training?practice=drill-gradient')).practice, 'drill-gradient');
  assert.equal(parseRoute(contextualRoomHref(route, '#/progress')).practice, undefined);
  assert.equal(parseRoute(contextualRoomHref(route, '#/progress?practice=drill-proxy')).practice, 'drill-proxy');
  assert.equal(contextualRoomHref(route, '#/wish', { leaveTrail: true }), '#/wish?practice=drill-proxy');
});

test('plain and invalid routes invent no trail; non-room and musical links are byte-preserved', () => {
  for (const hash of ['#/research', '#/wish?journey=unknown&stop=wish', '#/wish?journey=first-steps&stop=missing', '#/journey/first-steps']) {
    const route = parseRoute(hash);
    const before = JSON.stringify(route);
    assert.equal(contextualRoomHref(route, '#/sources'), '#/sources');
    assert.equal(JSON.stringify(route), before);
  }
  const route = parseRoute('#/wish?journey=first-steps&stop=wish&practice=drill-proxy');
  for (const href of ['/#/show', '/#/', '#ob-main', 'https://example.org/paper?section=2', 'mailto:hello@example.org']) {
    assert.equal(contextualRoomHref(route, href), href);
  }
});

test('repeated room detours keep the original question, and an explicit exit ends inheritance', () => {
  let route = parseRoute('#/wish?journey=first-steps&stop=wish');
  for (const target of ['#/research', '#/research/goal-misgeneralization', '#/map/opacity', '#/guide', '#/notebook']) {
    route = parseRoute(contextualRoomHref(route, target));
    assert.equal(journeyContext(route)!.stop.id, 'wish');
  }
  route = parseRoute(contextualRoomHref(route, '#/notebook', { leaveTrail: true }));
  assert.equal(journeyContext(route), undefined);
  assert.equal(contextualRoomHref(route, '#/research'), '#/research');
});
