import { JOURNEYS, journeyActivity } from './journey-model.ts';
import type { LearningData } from './learning-model.ts';
import { journeyHref } from './routing.ts';

export type FinderSelection = { trailId: string; stopIds: Record<string, string> };

/** Choices stay explicit. Activity selects a starting question within that choice only. */
export function createFinderSelection(trailId: string, data: LearningData, completed: readonly string[]): FinderSelection {
  const journey = JOURNEYS.find(item => item.id === trailId) ?? JOURNEYS[0];
  const activity = journeyActivity(journey, data, completed);
  const stop = journey.stops[Math.max(0, activity.nextIndex)];
  return { trailId: journey.id, stopIds: { [journey.id]: stop.id } };
}

export function chooseFinderTrail(selection: FinderSelection, trailId: string, data: LearningData, completed: readonly string[]): FinderSelection {
  if (!JOURNEYS.some(item => item.id === trailId) || selection.trailId === trailId) return selection;
  const stopIds = selection.stopIds[trailId] ? selection.stopIds : {
    ...selection.stopIds, ...createFinderSelection(trailId, data, completed).stopIds,
  };
  return { trailId, stopIds };
}

export function chooseFinderStop(selection: FinderSelection, stopId: string): FinderSelection {
  const journey = JOURNEYS.find(item => item.id === selection.trailId);
  if (!journey?.stops.some(stop => stop.id === stopId) || selection.stopIds[selection.trailId] === stopId) return selection;
  return { ...selection, stopIds: { ...selection.stopIds, [selection.trailId]: stopId } };
}

export function finderPreview(selection: FinderSelection, data: LearningData, completed: readonly string[]) {
  const journey = JOURNEYS.find(item => item.id === selection.trailId) ?? JOURNEYS[0];
  const activity = journeyActivity(journey, data, completed);
  const requested = journey.stops.findIndex(stop => stop.id === selection.stopIds[journey.id]);
  const index = requested >= 0 ? requested : Math.max(0, activity.nextIndex);
  const stop = journey.stops[index];
  return { journey, activity, index, stop, evidence: activity.stops[index], href: journeyHref(stop.href, journey.id, stop.id) };
}
