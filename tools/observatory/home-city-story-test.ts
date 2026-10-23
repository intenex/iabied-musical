import assert from 'node:assert/strict';
import { CITY_SITES, cityPlan, cityRouteLength } from '../../src/observatory/home-city-model.ts';
import { CITY_STORY_DURATION, cityStoryAt } from '../../src/observatory/home-city-story.ts';

let checks = 0;
for (const from of [false, true]) for (const to of [false, true]) {
  const at = (time: number) => cityStoryAt({ from, to, time });
  assert.equal(at(0).parkAmount, Number(from));
  assert.equal(at(4199).parkAmount, Number(from));
  assert.equal(at(5100).parkAmount, (Number(from) + Number(to)) / 2);
  assert.equal(at(6000).parkAmount, Number(to));
  assert.equal(at(CITY_STORY_DURATION).parkAmount, Number(to));
  assert.equal(at(2499).decisionReady, false);
  assert.equal(at(2500).decisionReady, true);
  assert.equal(at(2500).surveyProgress, 1);
  assert.equal(at(3000).siteProgress, 0);
  assert.equal(at(4200).siteProgress, 1);
  assert.equal(at(5999).outcomeReady, false);
  assert.equal(at(6000).outcomeReady, true);
  assert.equal(at(0).selected, cityPlan(to));
  assert.equal(at(-99).time, 0);
  assert.equal(at(Infinity).time, 0);
  assert.equal(at(CITY_STORY_DURATION + 999).time, CITY_STORY_DURATION);
  checks += 16;
}
// The visual comparison uses the actual rule, capacities and drawn paths.
assert.equal(CITY_SITES.every(site => site.capacityBlocks === 3), true);
assert.ok(cityRouteLength(CITY_SITES[0]) < cityRouteLength(CITY_SITES[1]));
assert.equal(cityPlan(false).id, 'park');
assert.equal(cityPlan(true).id, 'edge');
checks += 4;
const interrupted = cityStoryAt({ from: true, to: false, time: 5100 });
assert.equal(cityStoryAt({ from: interrupted.parkAmount, to: true, time: 0 }).parkAmount, .5);
assert.equal(cityStoryAt({ from: interrupted.parkAmount, to: true, time: 6000 }).parkAmount, 1);
checks += 2;
console.log(JSON.stringify({ checks, result: 'pass', scope: 'Authored city rule and finite storyboard; no real-city or AI measurements.' }));
