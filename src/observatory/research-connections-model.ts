import { ARGUMENT_CLAIMS, type Claim } from './content.ts';
import { RESEARCH_STUDIES, type ResearchStudy } from './research/index.ts';

export type ConnectionFocus = { kind: 'study' | 'claim'; id: string };
export type ResearchConnection =
  | { kind: 'premise-relevance'; studyId: string; claimId: string }
  | { kind: 'related-reading'; studyIds: [string, string]; authoredBy: string[] };

/** The graph records editorial metadata only. Category, date, and shared claims never create study edges. */
export function buildResearchConnections(studies: ResearchStudy[], claims: Claim[]) {
  const studyIds = new Set(studies.map(study => study.id));
  const claimIds = new Set(claims.map(claim => claim.id));
  const connections: ResearchConnection[] = [];
  const related = new Map<string, Extract<ResearchConnection, { kind: 'related-reading' }>>();
  const invalidReferences: string[] = [];
  for (const study of studies) {
    for (const claimId of new Set(study.claimIds)) {
      if (claimIds.has(claimId)) connections.push({ kind: 'premise-relevance', studyId: study.id, claimId });
      else invalidReferences.push(`${study.id}: missing claim ${claimId}`);
    }
    for (const otherId of new Set(study.relatedIds ?? [])) {
      if (!studyIds.has(otherId) || otherId === study.id) {
        invalidReferences.push(`${study.id}: invalid related study ${otherId}`);
        continue;
      }
      const pair = [study.id, otherId].sort() as [string, string];
      const key = JSON.stringify(pair);
      const edge = related.get(key);
      if (edge) edge.authoredBy.push(study.id);
      else related.set(key, { kind: 'related-reading', studyIds: pair, authoredBy: [study.id] });
    }
  }
  connections.push(...related.values());
  return { studies, claims, connections, invalidReferences };
}

export type ResearchConnectionGraph = ReturnType<typeof buildResearchConnections>;
export const RESEARCH_CONNECTION_GRAPH = buildResearchConnections(RESEARCH_STUDIES, ARGUMENT_CLAIMS);

export function filterConnectionStudies(graph: ResearchConnectionGraph, category = 'all', query = '') {
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  return graph.studies.filter(study => (category === 'all' || study.category === category)
    && terms.every(term => `${study.title} ${study.shortTitle} ${study.question} ${study.takeaway} ${study.authors} ${study.year} ${study.tags.join(' ')}`.toLocaleLowerCase().includes(term)));
}

export function studiesForClaim(graph: ResearchConnectionGraph, claimId: string, allowed = graph.studies) {
  const connected = new Set(graph.connections.filter(edge => edge.kind === 'premise-relevance' && edge.claimId === claimId)
    .map(edge => (edge as Extract<ResearchConnection, { kind: 'premise-relevance' }>).studyId));
  return allowed.filter(study => connected.has(study.id));
}

export function claimsForStudy(graph: ResearchConnectionGraph, studyId: string) {
  const connected = new Set(graph.connections.filter(edge => edge.kind === 'premise-relevance' && edge.studyId === studyId)
    .map(edge => (edge as Extract<ResearchConnection, { kind: 'premise-relevance' }>).claimId));
  return graph.claims.filter(claim => connected.has(claim.id));
}

export function relatedStudies(graph: ResearchConnectionGraph, studyId: string, allowed = graph.studies) {
  const connected = new Set(graph.connections.filter(edge => edge.kind === 'related-reading' && edge.studyIds.includes(studyId))
    .flatMap(edge => edge.kind === 'related-reading' ? edge.studyIds.filter(id => id !== studyId) : []));
  return allowed.filter(study => connected.has(study.id));
}

/** A stable page in authored reading order; pagination never silently drops a connection. */
export function connectionPage<T>(items: T[], requestedPage: number, size = 3) {
  const pageSize = Math.max(1, Math.floor(size));
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.max(0, Math.min(pages - 1, Math.floor(requestedPage) || 0));
  return { items: items.slice(page * pageSize, (page + 1) * pageSize), page, pages, total: items.length };
}
