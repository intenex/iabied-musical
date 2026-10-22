export const INFERENCE_INCIDENT = 'hugging-face-agent-intrusion' as const;
export const INCIDENT_INFERENCE_EVIDENCE_IDS = ['coordination', 'access', 'adaptation', 'expansion'] as const;
export type IncidentInferenceClaim = 'bounded' | 'enduring';
export type IncidentInferenceEvidence = typeof INCIDENT_INFERENCE_EVIDENCE_IDS[number];
export type IncidentInferenceContext = { incident: typeof INFERENCE_INCIDENT; inference?: IncidentInferenceClaim; evidence?: IncidentInferenceEvidence };
export const isIncidentInferenceClaim = (value: unknown): value is IncidentInferenceClaim => value === 'bounded' || value === 'enduring';
export const isIncidentInferenceEvidence = (value: unknown): value is IncidentInferenceEvidence => INCIDENT_INFERENCE_EVIDENCE_IDS.some(id => id === value);
export function incidentInferenceContext(value: {incident?: unknown; inference?: unknown; evidence?: unknown}): IncidentInferenceContext | undefined {
  if (value.incident !== INFERENCE_INCIDENT) return undefined;
  return { incident: INFERENCE_INCIDENT, ...(isIncidentInferenceClaim(value.inference) ? { inference: value.inference } : {}), ...(isIncidentInferenceEvidence(value.evidence) ? { evidence: value.evidence } : {}) };
}
export function evidenceForIncidentStep(step: number): IncidentInferenceEvidence {
  return INCIDENT_INFERENCE_EVIDENCE_IDS[step] ?? 'coordination';
}
/** Internal context only; preserves journey/practice parameters already on a link. */
export function incidentInferenceHref(href: string, context?: IncidentInferenceContext) {
  if (!href.startsWith('#/') || !context) return href;
  const safe = incidentInferenceContext(context);
  if (!safe) return href;
  const [path, search = ''] = href.split('?');
  const params = new URLSearchParams(search);
  params.set('incident', safe.incident);
  if (safe.inference) params.set('inference', safe.inference); else params.delete('inference');
  if (safe.evidence) params.set('evidence', safe.evidence); else params.delete('evidence');
  return `${path}?${params.toString()}`;
}
