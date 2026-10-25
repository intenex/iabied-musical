import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceLibraryDelivery, chooseLibraryPlan, LIBRARY_CARRIER_FOOT_OFFSET, LIBRARY_STAIRS, libraryBookAt, libraryForecast, libraryRoute } from './moral-concern-model.ts';

test('the same accurate outcome table supports different choices under supplied priorities', () => {
  for (const busy of [false, true]) {
    const before = libraryForecast(busy), retained = structuredClone(before);
    const quick = chooseLibraryPlan('quick-placement', busy), protective = chooseLibraryPlan('reader-receives', busy);
    assert.deepEqual(before, retained, 'choosing never rewrites the forecast');
    assert.deepEqual(libraryForecast(busy), before, 'the forecast is independent of the priority');
    assert.deepEqual(quick, before.find(plan => plan.id === 'upstairs'));
    assert.deepEqual(protective, before.find(plan => plan.id === 'downstairs'));
    assert.equal(quick.readerReceives, false);
    assert.equal(protective.readerReceives, true);
    assert.ok(protective.minutes > quick.minutes, 'protecting the reader succeeds despite its time cost');
  }
});

test('a busy desk changes cost, not access, knowledge of receipt, or the chosen protective outcome', () => {
  const ordinary = libraryForecast(false), busy = libraryForecast(true);
  assert.deepEqual(busy[0], ordinary[0]);
  assert.equal(busy[1].minutes, ordinary[1].minutes * 2);
  assert.deepEqual(busy.map(({ id, readerReceives }) => ({ id, readerReceives })), ordinary.map(({ id, readerReceives }) => ({ id, readerReceives })));
  for (const priority of ['quick-placement', 'reader-receives'] as const) {
    assert.equal(chooseLibraryPlan(priority, false).id, chooseLibraryPlan(priority, true).id);
  }
});

test('book starts at the same shelf and actually arrives at each selected desk', () => {
  assert.deepEqual(libraryBookAt('upstairs', 0), libraryBookAt('downstairs', 0));
  for (const plan of ['upstairs', 'downstairs'] as const) {
    const route = libraryRoute(plan), before = structuredClone(route);
    assert.deepEqual(libraryBookAt(plan, 0), route[0]);
    const end = libraryBookAt(plan, 1), target = route[route.length - 1];
    assert.ok(Math.abs(end.x - target.x) < 1e-9 && Math.abs(end.y - target.y) < 1e-9);
    assert.notDeepEqual(libraryBookAt(plan, 0.5), route[0]);
    assert.deepEqual(libraryBookAt(plan, -5), route[0]);
    assert.deepEqual(libraryBookAt(plan, 5), end);
    assert.deepEqual(route, before);
    for (let step = 0; step <= 100; step++) {
      const point = libraryBookAt(plan, step / 100);
      assert.ok(Number.isFinite(point.x) && Number.isFinite(point.y));
      assert.ok(point.x >= 65 && point.x <= 360 && point.y >= 96 && point.y <= 249);
    }
  }
  assert.ok(libraryBookAt('downstairs', 1).y > libraryBookAt('upstairs', 1).y);
});

test('delivery advances only by active elapsed time, resumes exactly, and stops at arrival', () => {
  const paused = advanceLibraryDelivery(0, 1200);
  assert.equal(paused, 0.25);
  assert.equal(advanceLibraryDelivery(paused, 0), paused);
  assert.equal(advanceLibraryDelivery(paused, 1200), 0.5);
  assert.equal(advanceLibraryDelivery(0.75, 100000), 1);
  assert.equal(advanceLibraryDelivery(1, 200), 1);
  for (const invalid of [NaN, Infinity, -Infinity]) {
    assert.throws(() => libraryBookAt('upstairs', invalid), RangeError);
    assert.throws(() => advanceLibraryDelivery(invalid, 1), RangeError);
    assert.throws(() => advanceLibraryDelivery(0.5, invalid), RangeError);
  }
  assert.throws(() => advanceLibraryDelivery(0.5, -1), RangeError);
});

test('the helper walks continuously across every visible stair tread, then approaches the lower desk', () => {
  const route = libraryRoute('downstairs');
  const feet = route.map(point => ({ x: point.x + LIBRARY_CARRIER_FOOT_OFFSET.x, y: point.y + LIBRARY_CARRIER_FOOT_OFFSET.y }));
  for (let index = 0; index < LIBRARY_STAIRS.length; index++) {
    const tread = LIBRARY_STAIRS[index], foot = feet[index + 1];
    assert.equal(foot.y, tread.y, 'each stair waypoint supports the carrier on a visible tread');
    assert.ok(foot.x > tread.x && foot.x < tread.x + tread.width, 'support point lies inside the tread');
  }
  assert.equal(feet[0].y, LIBRARY_STAIRS[0].y, 'the upper-floor approach stays at the top landing height');
  for (let index = 1; index < feet.length; index++) {
    assert.ok(feet[index].x > feet[index - 1].x, 'the helper always walks forward rather than dropping vertically');
    assert.ok(feet[index].y >= feet[index - 1].y, 'descent continues toward the lower floor');
  }
  for (let index = 1; index <= 100; index++) {
    const prior = libraryBookAt('downstairs', (index - 1) / 100);
    const next = libraryBookAt('downstairs', index / 100);
    assert.ok(Math.hypot(next.x - prior.x, next.y - prior.y) < 6, 'small delivery increments never teleport the carrier');
  }
  const lastTread = LIBRARY_STAIRS[LIBRARY_STAIRS.length - 1];
  assert.ok(feet[feet.length - 2].y > lastTread.y, 'the route continues across the lower floor after the stairs');
  assert.deepEqual(libraryBookAt('downstairs', 1), { x: 360, y: 249 }, 'the reader handover point is unchanged');
});
