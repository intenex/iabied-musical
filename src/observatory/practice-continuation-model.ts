import { LEARNING_DRILLS, RETEST_DELAY_MS, type LearningData, type LearningRecord } from './learning-model.ts';

export type PracticeDirection = 'new' | 'retry' | 'recall';
export type PracticeContinuation = ReturnType<typeof practiceContinuation>;

/** The site's existing recording threshold, not a validated optimal study interval. */
export function readyForRecall(record: LearningRecord, now: number) {
  return Number.isFinite(now) && now >= 0 && record.solvedAt !== undefined
    && record.retestedAt === undefined && now >= record.lastAttemptAt + RETEST_DELAY_MS;
}

/** A bounded invitation through the 18 authored practice questions. Never writes progress. */
export function practiceContinuation(data: LearningData, now: number, explanationSeen: ReadonlySet<string> = new Set()) {
  const records = new Map(data.records.map(record => [record.id, record]));
  const known = LEARNING_DRILLS.map(challenge => {
    const stored = records.get(challenge.id);
    const record = stored?.topic === challenge.topic ? stored : undefined;
    return { challenge, record };
  });
  return {
    new: known.filter(item => !item.record),
    retry: known.filter(item => item.record && item.record.solvedAt === undefined)
      .sort((a, b) => b.record!.lastAttemptAt - a.record!.lastAttemptAt || a.challenge.id.localeCompare(b.challenge.id)),
    recall: known.filter(item => item.record && readyForRecall(item.record, now) && !explanationSeen.has(item.challenge.id))
      .sort((a, b) => a.record!.lastAttemptAt - b.record!.lastAttemptAt || a.challenge.id.localeCompare(b.challenge.id)),
  };
}
