import { useState } from 'react';
import { ResearchVisual } from './ResearchVisual.tsx';
import type { ResearchStudy } from './research/types.ts';

const lenses = [
  { key: 'question', title: 'Question', prompt: 'Are these researchers trying to answer the same question?' },
  { key: 'method', title: 'Method', prompt: 'What changed, what was held fixed, and what was actually measured?' },
  { key: 'finding', title: 'Finding', prompt: 'What happened in each setting? Look for the scope of the result.' },
  { key: 'limitation', title: 'Limit', prompt: 'Which conclusion would go beyond the evidence in each study?' },
] as const;

export function ResearchComparison({ studies }: { studies: ResearchStudy[] }) {
  const [lens, setLens] = useState<(typeof lenses)[number]['key']>('method');
  const active = lenses.find(item => item.key === lens)!;
  return <div className="ob-paired-research">
    <div className="ob-comparison-lenses" role="group" aria-label="Compare one research dimension at a time">{lenses.map((item,i)=><button key={item.key} aria-pressed={lens===item.key} onClick={()=>setLens(item.key)}><span>0{i+1}</span>{item.title}</button>)}</div>
    <p className="ob-comparison-prompt" aria-live="polite">{active.prompt}</p>
    <div className="ob-comparison-columns">{studies.map((study,i)=><article className="ob-panel" key={study.id}><span className="ob-comparison-letter">{i===0?'A':'B'}</span><h3>{study.shortTitle}</h3><p className="ob-kicker">{study.year} · {study.evidence}</p><dl><div><dt>{active.title}</dt><dd>{study[lens]}</dd></div></dl><div className="ob-comparison-sources"><a href={study.source.url} target="_blank" rel="noreferrer">Original source ↗</a><a href={`#/research/${study.id}`}>Full research card →</a></div></article>)}</div>
    <details className="ob-comparison-mechanisms"><summary>Open both visual mechanisms</summary><p>These illustrations explain different mechanisms. Their geometry is not a shared score or scale.</p><div>{studies.map(study=><section key={study.id}><h3>{study.shortTitle}</h3><ResearchVisual study={study}/></section>)}</div></details>
    <div className="ob-comparison-reflect"><span aria-hidden="true">↳</span><p>Try explaining one difference in the methods before deciding whether the findings agree.</p><a href="#/notebook">Keep a private note →</a></div>
  </div>;
}
