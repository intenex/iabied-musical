import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CITY_BLOCKS_REQUESTED, CITY_SITES, CITY_TRAVEL_SPEED, cityPlan, cityRouteLength, cityRoutePath, cityTripSeconds, cityWalkAt } from './home-city-model.ts';

test('adding a park constraint changes location without changing the housing request', () => {
  assert.equal(CITY_BLOCKS_REQUESTED, 3);
  const initial = cityPlan(false), revised = cityPlan(true);
  assert.equal(initial.id, 'park');
  assert.equal(initial.preservesPark, false);
  assert.equal(revised.id, 'edge');
  assert.equal(revised.preservesPark, true);
  assert.ok(cityRouteLength(initial) < cityRouteLength(revised));
  assert.equal(cityPlan(false), initial, 'removing the condition restores the original plan');
});

test('both plans expose their actual drawn route and travel at the same schematic speed', () => {
  assert.equal(CITY_SITES.length, 2);
  assert.ok(CITY_SITES.every(site => site.capacityBlocks === CITY_BLOCKS_REQUESTED));
  for (const site of CITY_SITES) {
    assert.equal(site.route[0][0], 353);
    assert.equal(site.route[0][1], 362);
    assert.equal(cityRoutePath(site).split('L').length, site.route.length);
    assert.ok(Math.abs(cityRouteLength(site) / cityTripSeconds(site) - CITY_TRAVEL_SPEED) < 1e-10);
    assert.ok(cityTripSeconds(site) > 0 && cityTripSeconds(site) < 5, 'finite trip under five seconds');
  }
  assert.ok(cityTripSeconds(cityPlan(true)) > cityTripSeconds(cityPlan(false)));
});

test('a shared clock samples real polylines by length rather than by vertex count', () => {
  const nearby = cityPlan(false), farther = cityPlan(true);
  for (const t of [0, .15, .4, .75, 1]) {
    const a = cityWalkAt(nearby, t), b = cityWalkAt(farther, t);
    assert.equal(a.distance, b.distance);
    assert.equal(a.distance, t * CITY_TRAVEL_SPEED);
  }
  const turn = Math.hypot(nearby.route[1][0] - nearby.route[0][0], nearby.route[1][1] - nearby.route[0][1]);
  const a = cityWalkAt(nearby, turn / CITY_TRAVEL_SPEED);
  assert.ok(Math.abs(a.point[0] - nearby.route[1][0]) < 1e-10);
  assert.ok(Math.abs(a.point[1] - nearby.route[1][1]) < 1e-10);
  const moment = cityTripSeconds(nearby);
  assert.equal(cityWalkAt(nearby, moment).arrived, true);
  assert.equal(cityWalkAt(farther, moment).arrived, false);
  for (const site of CITY_SITES) {
    assert.deepEqual(cityWalkAt(site, 100).point, site.route.at(-1));
    assert.deepEqual(cityWalkAt(site, -1).point, site.route[0]);
    assert.deepEqual(cityWalkAt(site, NaN).point, site.route[0]);
    assert.equal(cityWalkAt(site, 100).progress, 1);
    assert.equal(cityWalkAt(site, 0).progress, 0);
  }
});
