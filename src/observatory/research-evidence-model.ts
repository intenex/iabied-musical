import type { ResearchStudy } from './research/types.ts';

export type ResearchEvidenceKind = Exclude<ResearchStudy['evidence'], 'incident'> | NonNullable<ResearchStudy['incident']>['classification'];

export const RESEARCH_EVIDENCE_GROUPS = [
  { id: 'accounts', label: 'Reported accounts', color: '#e9aa7c', kinds: ['real-world-incident', 'authorized-demonstration', 'controlled-evaluation'] },
  { id: 'empirical', label: 'Empirical research', color: '#94d8c7', kinds: ['experiment', 'benchmark'] },
  { id: 'reasoning', label: 'Arguments & synthesis', color: '#c0b1e8', kinds: ['theory', 'review', 'policy'] },
] as const satisfies readonly { id: string; label: string; color: string; kinds: readonly ResearchEvidenceKind[] }[];

export const RESEARCH_EVIDENCE_KINDS: Record<ResearchEvidenceKind, { label: string; meaning: string; limit: string }> = {
  'real-world-incident': { label: 'Real-world incidents', meaning: 'A primary account reports an action affecting real systems or people, sometimes after starting in a test.', limit: 'These selected accounts do not establish how often such events happen.' },
  'authorized-demonstration': { label: 'Authorized security tests', meaning: 'Researchers demonstrated a weakness with permission.', limit: 'A demonstration does not establish a separate malicious attack or its frequency.' },
  'controlled-evaluation': { label: 'Controlled trials', meaning: 'People deliberately ran a bounded trial in a specified setting.', limit: 'Its outcome does not establish typical performance in other settings.' },
  experiment: { label: 'Experiments', meaning: 'Researchers changed or tested conditions to examine a question.', limit: 'Findings depend on the tested models, tasks and procedures.' },
  benchmark: { label: 'Capability tests', meaning: 'Researchers measured performance on a defined set of tasks or criteria.', limit: 'A score does not establish capability across all real work.' },
  theory: { label: 'Arguments / theory', meaning: 'A source develops a claim through definitions, assumptions and reasoning.', limit: 'The argument is not itself an observation of a future system.' },
  review: { label: 'Research overviews', meaning: 'A source brings together findings and perspectives from other work.', limit: 'Its coverage, source choices and uncertainty matter.' },
  policy: { label: 'Policy proposals', meaning: 'A source proposes institutions, practices or rules for managing AI.', limit: 'A proposal does not establish that its safeguards will work.' },
};

/** A reported setting takes precedence over the underlying research method.
 * The experiment record remains unchanged; it has just one place in this navigator.
 */
export function researchEvidenceKind(study: ResearchStudy): ResearchEvidenceKind {
  return study.incident?.classification ?? (study.evidence === 'incident' ? 'real-world-incident' : study.evidence);
}

/** Keep the historic incident filter usable for curated question paths. */
export function matchesResearchEvidence(study: ResearchStudy, filter: string): boolean {
  return filter === 'all' || researchEvidenceKind(study) === (filter === 'incident' ? 'real-world-incident' : filter);
}

export function evidenceLandscape(studies: readonly ResearchStudy[]) {
  const counts = Object.fromEntries(Object.keys(RESEARCH_EVIDENCE_KINDS).map(kind => [kind, 0])) as Record<ResearchEvidenceKind, number>;
  for (const study of studies) counts[researchEvidenceKind(study)]++;
  const maximum = Math.max(1, ...Object.values(counts));
  return {
    total: studies.length,
    groups: RESEARCH_EVIDENCE_GROUPS.map(group => ({ ...group,
      count: group.kinds.reduce((sum, kind) => sum + counts[kind], 0),
      kinds: group.kinds.map(kind => ({ id: kind, ...RESEARCH_EVIDENCE_KINDS[kind], count: counts[kind], barShare: counts[kind] / maximum * 100 })),
    })),
  };
}
