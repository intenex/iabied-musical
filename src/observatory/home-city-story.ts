import { cityPlan } from './home-city-model.ts';

/** A finite storyboard for this authored two-site planner, in milliseconds. */
export const CITY_STORY_DURATION = 7600;
export type CityStoryChange = { from: boolean | number; to: boolean; time: number };
const progress = (time: number, start: number, end: number) => Math.max(0, Math.min(1, (time - start) / (end - start)));

export function cityStoryAt(change: CityStoryChange) {
  const time = Math.max(0, Math.min(CITY_STORY_DURATION, Number.isFinite(change.time) ? change.time : 0));
  const build = progress(time, 4200, 6000);
  const parkAmount = Number(change.from) + (Number(change.to) - Number(change.from)) * build;
  return {
    time, build, parkAmount,
    phase: time < 1300 ? 'request' : time < 3000 ? 'planner' : time < 4200 ? 'site' : time < 6000 ? 'build' : 'consequence',
    requestProgress: progress(time, 0, 1300),
    surveyProgress: progress(time, 1300, 2500),
    decisionReady: time >= 2500,
    siteProgress: progress(time, 3000, 4200),
    outcomeReady: time >= 6000,
    selected: cityPlan(change.to),
  } as const;
}
