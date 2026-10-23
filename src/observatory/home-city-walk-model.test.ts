import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CITY_SITES, CITY_TRAVEL_SPEED } from './home-city-model.ts';
import { CITY_WALK_CHECKPOINTS, CITY_WALK_DURATION, cityWalkComparison, inspectCityWalkPlace } from './home-city-walk-model.ts';

// Reference sums are written independently of the production route-length helper.
const nearLength = Math.hypot(60, 29) + Math.hypot(45, 7);
const farLength = Math.hypot(7, 42) + Math.hypot(60, 18) + Math.hypot(106, 19);
const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} != ${expected}`);

test('arrival checkpoints compare equal covered distance before either walk is capped', () => {
  const leave = cityWalkComparison(CITY_WALK_CHECKPOINTS[0].time);
  assert.ok(leave.routes.every(route => route.distance === 0 && !route.arrived));
  const nearby = cityWalkComparison(CITY_WALK_CHECKPOINTS[1].time);
  assert.equal(nearby.routes[0]!.arrived, true);
  assert.equal(nearby.routes[1]!.arrived, false);
  close(nearby.routes[0]!.distance, nearLength);
  close(nearby.routes[1]!.distance, nearLength);
  close(nearby.routes[1]!.remaining, farLength - nearLength);
  assert.deepEqual(nearby.routes[0]!.point, CITY_SITES[0].route.at(-1));
  const both = cityWalkComparison(CITY_WALK_CHECKPOINTS[2].time);
  assert.ok(both.routes.every(route => route.arrived && route.remaining === 0));
  close(both.routes[1]!.distance, farLength);
  close(both.distanceRatio, farLength / nearLength);
});

test('scrubbing follows the original geometry with one scale and finite bounds', () => {
  for (let sample = 0; sample <= 100; sample++) {
    const elapsed = CITY_WALK_DURATION * sample / 100;
    const result = cityWalkComparison(elapsed);
    for (const [index, length] of [nearLength, farLength].entries()) {
      const route = result.routes[index]!;
      close(route.distance, Math.min(length, elapsed * CITY_TRAVEL_SPEED));
      close(route.distance + route.remaining, length);
      close(route.progress, route.distance / length);
      assert.ok(route.progress >= 0 && route.progress <= 1);
    }
  }
  for (const invalid of [-20, NaN, Infinity, -Infinity]) assert.equal(cityWalkComparison(invalid).elapsed, 0);
  assert.equal(cityWalkComparison(100).elapsed, CITY_WALK_DURATION);
  // At a fixed distance along the far route, independently interpolate its second segment.
  const result = cityWalkComparison((Math.hypot(7, 42) + 20) / CITY_TRAVEL_SPEED).routes[1]!;
  close(result.point[0], 360 + 60 * 20 / Math.hypot(60, 18));
  close(result.point[1], 404 + 18 * 20 / Math.hypot(60, 18));
});

test('place receipts distinguish protected, chosen and merely allowed alternatives', () => {
  assert.match(inspectCityWalkPlace('park', true).status, /Ruled out/);
  assert.match(inspectCityWalkPlace('edge', true).status, /Chosen/);
  assert.match(inspectCityWalkPlace('park', false).status, /Chosen/);
  assert.match(inspectCityWalkPlace('edge', false).status, /Allowed, but/);
  assert.match(inspectCityWalkPlace('park', true).description, /Replaces the park/);
  assert.match(inspectCityWalkPlace('edge', false).description, /Keeps the park/);
  assert.match(inspectCityWalkPlace('town', true).description, /same three apartment blocks/);
  assert.deepEqual(inspectCityWalkPlace('town', true), inspectCityWalkPlace('town', false));
});
