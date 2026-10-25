import type { ResearchStudy } from './research/types.ts';
import { researchEvidenceKind } from './research-evidence-model.ts';

/** The material used for our summary, not an assessment of the source's quality. */
export const READING_DEPTH_LABELS: Record<ResearchStudy['readingDepth'], string> = {
  'full-paper': 'Full paper',
  'paper-sections': 'Selected paper sections',
  abstract: 'Abstract only',
  'official-summary': 'Official summary',
  'primary-report': 'Primary report',
};

export const READING_DEPTH_EXPLANATIONS: Record<ResearchStudy['readingDepth'], string> = {
  'full-paper': 'This summary draws on the full paper. Reading a paper is not an independent replication of its results.',
  'paper-sections': 'Selected sections were reviewed for this summary; it does not represent a review of the whole paper.',
  abstract: 'Only the abstract was reviewed for this summary, not the full methods and results.',
  'official-summary': 'This summary draws on an official account from the authors or institution, rather than a review of the full paper.',
  'primary-report': 'This summary draws on a firsthand report. Check that report for its evidence, scope and unresolved questions.',
};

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
