import {LearningCheckpoint} from './LearningCheckpoint.tsx';
import {RESEARCH_CHALLENGES} from './learning-model.ts';
import type {ResearchStudy} from './research/types.ts';
/** Fourteen selected studies have authored method puzzles; no generic proof/no-proof fallback. */
export function ResearchChallenge({study}:{study:ResearchStudy}){
  const challenge=RESEARCH_CHALLENGES.find(item=>item.sourceIds?.includes(study.id));
  if(!challenge)return null;
  return <div className="ob-research-challenge"><p className="ob-small ob-muted">Selected study puzzle · {RESEARCH_CHALLENGES.length} dossiers include an authored prediction or method check.</p><LearningCheckpoint {...challenge}/></div>;
}
