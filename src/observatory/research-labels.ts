import type { ResearchStudy } from './research/types.ts';
import { researchEvidenceKind } from './research-evidence-model.ts';

export const EVIDENCE_METHOD_LABELS: Record<ResearchStudy['evidence'], string> = {
  incident: 'Real-world incident',
  experiment: 'Experiment',
  benchmark: 'Capability test',
  theory: 'Argument / theory',
  review: 'Research overview',
  policy: 'Policy proposal',
};

/** A reported setting describes what happened, not how severe it was. */
export function evidenceLabel(study: ResearchStudy): string {
  switch (researchEvidenceKind(study)) {
    case 'real-world-incident': return 'Real-world incident';
    case 'authorized-demonstration': return 'Authorized security test';
    case 'controlled-evaluation': return 'Controlled trial';
    default: return EVIDENCE_METHOD_LABELS[study.evidence];
  }
}

export function evidenceExplanation(study: ResearchStudy): string {
  switch (researchEvidenceKind(study)) {
    case 'real-world-incident': return 'A reported action affected real systems or people. It may have started inside a test.';
    case 'authorized-demonstration': return 'Researchers demonstrated a weakness with permission. This account does not establish a separate malicious attack.';
    case 'controlled-evaluation': return 'People deliberately ran a bounded trial. Its outcomes apply to that setting.';
    default: return 'Read the method and limits before carrying this result into a different setting.';
  }
}
