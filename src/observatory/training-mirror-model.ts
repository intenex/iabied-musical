import { MIRROR_RULES, MIRROR_TESTS } from './frontier-model.ts';
import type { MirrorRuleId } from './frontier-model.ts';

export type MirrorPredictions = Partial<Record<MirrorRuleId, string>>;
export type MirrorSession = {
  predictions: Record<string, MirrorPredictions>;
  revealed: Record<string, MirrorPredictions>;
  recorded: string[];
};

export function freshMirrorSession(): MirrorSession {
  return { predictions: {}, revealed: {}, recorded: [] };
}

/** A guess changes no evidence. Clicking the same seed clears the guess. */
export function predictMirrorSeed(session: MirrorSession, sceneId: string, rule: MirrorRuleId, seed: string): MirrorSession {
  const scene = MIRROR_TESTS.find(candidate => candidate.id === sceneId);
  if (!scene || !scene.seeds.some(candidate => candidate.id === seed) || !MIRROR_RULES.some(candidate => candidate.id === rule) || session.revealed[sceneId]) return session;
  const predictions = { ...session.predictions[sceneId] };
  if (predictions[rule] === seed) delete predictions[rule];
  else predictions[rule] = seed;
  return { ...session, predictions: { ...session.predictions, [sceneId]: predictions } };
}

/** Freeze the optional guesses for comparison. Revealing adds no observation. */
export function revealMirrorPaths(session: MirrorSession, sceneId: string, skipPredictions = false): MirrorSession {
  if (!MIRROR_TESTS.some(scene => scene.id === sceneId) || session.revealed[sceneId]) return session;
  return { ...session, revealed: { ...session.revealed, [sceneId]: skipPredictions ? {} : { ...session.predictions[sceneId] } } };
}

/** Only an explicitly recorded, already revealed scene counts as evidence. */
export function recordMirrorObservation(session: MirrorSession, sceneId: string): MirrorSession {
  if (!MIRROR_TESTS.some(scene => scene.id === sceneId) || !session.revealed[sceneId] || session.recorded.includes(sceneId)) return session;
  return { ...session, recorded: [...session.recorded, sceneId] };
}
