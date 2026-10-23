import { getChallengeMetadata } from './challenge-metadata.ts';
import { isRegisteredChallenge, type LearningData } from './learning-model.ts';
import { JOURNEYS, journeyActivity } from './journey-model.ts';

/** A suggestion from saved question evidence, never a claim about a chosen trail. */
export function practiceTrailSuggestions(data: LearningData, completed: readonly string[]) {
  const recent = [...data.records].sort((a, b) => b.lastAttemptAt - a.lastAttemptAt || a.id.localeCompare(b.id))[0];
  if (!recent || recent.attempts < 1 || !isRegisteredChallenge(recent.id, recent.topic) || !getChallengeMetadata(recent.id, recent.topic)) return [];
  return JOURNEYS.flatMap(journey => {
    const practicedIndex = journey.stops.findIndex(stop => stop.attemptIds.includes(recent.id));
    if (practicedIndex < 0) return [];
    const activity = journeyActivity(journey, data, completed);
    // An unsolved question remains the invitation. Even another correct question
    // at this stop must not make this most recent practice disappear.
    const needsRetry = recent.solvedAt === undefined;
    const order = journey.stops.map((_, index) => index);
    const following = [...order.slice(practicedIndex + 1), ...order.slice(0, practicedIndex)];
    const pendingIndex = following.find(index => activity.stops[index].status !== 'answered');
    const allAnswered = !needsRetry && activity.stops.every(stop => stop.status === 'answered');
    const targetIndex = needsRetry ? practicedIndex : pendingIndex ?? practicedIndex;
    const target = journey.stops[targetIndex];
    const targetEvidence = activity.stops[targetIndex];
    const retry = needsRetry || targetEvidence.status === 'attempted';
    return [{ journey, recent, practiced: journey.stops[practicedIndex], target, targetIndex, targetEvidence, retry, allAnswered }];
  });
}
