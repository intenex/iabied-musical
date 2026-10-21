import test from 'node:test';
import assert from 'node:assert/strict';
import { JOURNEYS } from './journey-model.ts';
import { journeyContext } from './journey-context.ts';
import { journeyHref, parseRoute } from './routing.ts';

test('trail links retain the actual destination and exact stop across all authored paths', () => {
  for (const journey of JOURNEYS) for (const [index, stop] of journey.stops.entries()) {
    const route = parseRoute(journeyHref(stop.href, journey.id, stop.id));
    assert.equal(route.section, parseRoute(stop.href).section);
    assert.equal(route.id, parseRoute(stop.href).id);
    const context = journeyContext(route)!;
    assert.equal(context.journey.id, journey.id); assert.equal(context.stop.id, stop.id);
    assert.equal(context.index, index);
    assert.equal(parseRoute(context.returnHref).stop, stop.id);
    assert.equal(parseRoute(context.returnHref).id, journey.id);
    if (index < journey.stops.length - 1) assert.equal(journeyContext(parseRoute(context.nextHref!))!.stop.id, journey.stops[index + 1].id);
    else assert.equal(context.nextHref, undefined);
  }
});
test('route parsing rejects malformed context and cannot invent a trail from an unknown ID', () => {
  assert.equal(journeyContext(parseRoute('#/wish?journey=unknown&stop=wish')), undefined);
  assert.equal(journeyContext(parseRoute('#/wish?journey=first-steps&stop=unknown')), undefined);
  for (const value of ['../first-steps','<script>','x'.repeat(81),'']) {
    assert.equal(parseRoute(`#/wish?journey=${encodeURIComponent(value)}&stop=wish`).journey, undefined);
  }
  assert.equal(journeyContext(parseRoute('#/journey/first-steps?journey=first-steps&stop=wish')), undefined);
});
test('context survives internal detours without changing study IDs or external source URLs', () => {
  const detour = parseRoute(journeyHref('#/research/goal-misgeneralization', 'first-steps', 'wish'));
  assert.equal(detour.id, 'goal-misgeneralization'); assert.equal(journeyContext(detour)!.stop.id, 'wish');
  const external = 'https://example.org/paper?section=2';
  assert.equal(journeyHref(external, 'first-steps', 'wish'), external);
  assert.equal(journeyHref('#/wish?journey=old&stop=old', 'first-steps', 'wish'), '#/wish?journey=first-steps&stop=wish');
});
test('plain routes, legacy lab aliases, and invalid encoded IDs remain supported', () => {
  assert.deepEqual(parseRoute('#/learn/neuron'), { section:'learn', id:'neuron' });
  assert.deepEqual(parseRoute('#/lab/oversight'), { section:'deployment' });
  assert.equal(parseRoute('#/research/%E0%A4%A').id, undefined);
  assert.equal(parseRoute('#/not-a-room?journey=first-steps&stop=wish').section, 'home');
});

test('all prerequisite and evidence detours resume their owning stop before advancing', () => {
  for (const journey of JOURNEYS) for (const stop of journey.stops) {
    const own = journeyContext(parseRoute(journeyHref(stop.href, journey.id, stop.id)))!;
    assert.equal(own.detour, false);
    for (const href of [stop.prerequisite?.href, stop.objection.href, ...stop.sourceIds.map(id => `#/research/${id}`)]) {
      if (!href || href === stop.href) continue;
      const context = journeyContext(parseRoute(journeyHref(href, journey.id, stop.id)))!;
      assert.equal(context.detour, true, `${journey.id}/${stop.id}: ${href}`);
      const resumed = journeyContext(parseRoute(context.resumeHref))!;
      assert.equal(resumed.stop.id, stop.id);
      assert.equal(resumed.currentPath, stop.href);
      assert.equal(resumed.detour, false);
      assert.equal(resumed.nextHref, own.nextHref);
    }
  }
});
