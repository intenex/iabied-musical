import { getChallengeMetadata, isReceiptQuestionId, type ChallengeMetadata } from './challenge-metadata.ts';
import { isRegisteredChallenge, LEARNING_DRILLS, RETEST_DELAY_MS, type LearningData, type LearningRecord } from './learning-model.ts';

export type PracticeDirection = 'new' | 'retry' | 'recall';
export type PracticeContinuation = ReturnType<typeof practiceContinuation>;
export type ContinuationQuestion = { challenge: ChallengeMetadata; record?: LearningRecord; destination: 'practice' | 'room' };
const drillIds = new Set(LEARNING_DRILLS.map(challenge => challenge.id));

/** Only authored metadata can supply a destination. Stored records never supply URLs. */
function destinationFor(id: string, topic: LearningRecord['topic']): ContinuationQuestion | undefined {
  if (!isRegisteredChallenge(id, topic)) return;
  const challenge = getChallengeMetadata(id, topic);
  if (!challenge || !isReceiptQuestionId(id)) return;
  if (drillIds.has(id)) return challenge.href === `#/progress/${id}` ? { challenge, destination: 'practice' } : undefined;
  const [path, search = ''] = challenge.href.split('?');
  if (!path.startsWith('#/') || new URLSearchParams(search).get('question') !== id) return;
  return { challenge, destination: 'room' };
}

/** The site's existing recording threshold, not a validated optimal study interval. */
export function readyForRecall(record: LearningRecord, now: number) {
  return Number.isFinite(now) && now >= 0 && record.solvedAt !== undefined
    && record.retestedAt === undefined && now >= record.lastAttemptAt + RETEST_DELAY_MS;
}

/** New predictions use the 18-question set; returns use matching saved questions across rooms. Never writes progress. */
export function practiceContinuation(data: LearningData, now: number, explanationSeen: ReadonlySet<string> = new Set()) {
  const records = new Map(data.records.map(record => [record.id, record]));
  const fresh = LEARNING_DRILLS.flatMap(challenge => {
    const destination = destinationFor(challenge.id, challenge.topic);
    const stored = records.get(challenge.id);
    return destination && !(stored?.topic === challenge.topic && stored.attempts > 0) ? [destination] : [];
  });
  let unavailable = 0;
  const saved = [...records.values()].flatMap(record => {
    const destination = record.attempts > 0 ? destinationFor(record.id, record.topic) : undefined;
    if (!destination) { unavailable++; return []; }
    return [{ ...destination, record }];
  });
  return {
    new: fresh,
    retry: saved.filter(item => item.record.solvedAt === undefined)
      .sort((a, b) => b.record!.lastAttemptAt - a.record!.lastAttemptAt || a.challenge.id.localeCompare(b.challenge.id)),
    recall: saved.filter(item => readyForRecall(item.record, now) && !explanationSeen.has(item.challenge.id))
      .sort((a, b) => a.record!.lastAttemptAt - b.record!.lastAttemptAt || a.challenge.id.localeCompare(b.challenge.id)),
    unavailable,
  };
}
