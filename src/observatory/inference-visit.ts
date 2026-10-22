import { createContext, type RefObject } from 'react';
import type { InferenceBridgeCaseId, InferencePlank } from './inference-bridge-model.ts';

/** One source excursion, held only by the mounted app. No URL or browser storage. */
export type InferenceVisit = {
  hash: string;
  caseId: InferenceBridgeCaseId;
  choice: InferencePlank | null;
  changed: boolean;
  depthOpen: boolean;
};

export const InferenceVisitContext = createContext<RefObject<InferenceVisit | null> | null>(null);
