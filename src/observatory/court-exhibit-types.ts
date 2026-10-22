import type { ReactNode } from 'react';

export type CourtExhibitEvidence = {
  id: string;
  label: string;
  title: string;
  setup: string;
  observed: string;
  resultLabel?: string;
  quote?: string;
  location: string;
  url: string;
  kind: string;
};
export type CourtExhibitResponse = {
  title: string;
  supported: string;
  bridge: string;
  missing: string;
  request: string;
  boundary: string;
  scope?: { inside: string; outside: string; note: string; kind: 'next' | 'gap' };
};
export type CourtExhibitDefinition = {
  id: string;
  evidence: CourtExhibitEvidence[];
  choices: { id: string; label: string; short: string }[];
  respond: (choice: string, sourceId: string) => CourtExhibitResponse;
  render: (sourceId: string) => ReactNode;
};
