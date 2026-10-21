export type ResearchCategory = 'alignment' | 'control' | 'interpretability' | 'evaluations' | 'governance' | 'foundations';
export type ResearchSignal = 'concern' | 'progress' | 'mixed' | 'framework';
/** An editorial paraphrase of a named primary account, not a new observation. */
export type IncidentStepEvidence = {
  observer: string;
  basis: string;
  paraphrase: string;
  limitation: string;
  sources: {url: string; label: string; location: string}[];
};
/** Classification describes the setting, not severity or a probability of future harm. */
export type ResearchIncident = {
  classification: 'real-world-incident' | 'authorized-demonstration' | 'controlled-evaluation';
  occurredOn: string; disclosedOn: string;
  environment: string; access: string; trigger: string;
  sequence: {title: string; detail: string}[];
  impact: string; response: string; evidenceBasis: string;
};
export type ResearchStudy = {
  id: string; title: string; shortTitle: string; year: number; authors: string;
  category: ResearchCategory; signal: ResearchSignal;
  evidence: 'experiment' | 'benchmark' | 'theory' | 'review' | 'policy' | 'incident';
  priority: number;
  takeaway: string; question: string; method: string; finding: string;
  limitation: string; whyItMatters: string;
  source: {url: string; label: string};
  additionalSources?: {url: string; label: string}[];
  tags: string[]; claimIds: string[]; relatedIds?: string[];
  visual: {kind: 'comparison' | 'process' | 'matrix'; labels: string[]; values?: number[]; unit?: string; caption: string};
  readingDepth: 'full-paper' | 'paper-sections' | 'abstract' | 'official-summary' | 'primary-report';
  reviewedOn: string;
  incident?: ResearchIncident;
};

export const RESEARCH_CATEGORIES: {id: ResearchCategory; label: string; question: string; color: string}[] = [
  {id:'alignment',label:'Goals & behavior',question:'What does the system learn to pursue?',color:'#e9aa7c'},
  {id:'control',label:'Control & oversight',question:'Can people intervene effectively?',color:'#94d8c7'},
  {id:'interpretability',label:'Inside the model',question:'Can we understand how it works?',color:'#c0b1e8'},
  {id:'evaluations',label:'Tests & capabilities',question:'What do our measurements reveal?',color:'#9cc7ed'},
  {id:'governance',label:'Institutions & choices',question:'How could society manage the tradeoffs?',color:'#edce84'},
  {id:'foundations',label:'First principles',question:'Which assumptions does the argument need?',color:'#d7b6b4'},
];
