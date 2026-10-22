import type {ResearchStudy} from './research/types.ts';
import {ResearchVisual} from './ResearchVisual.tsx';
import './research.css';

/** Load the research instrument and its styles only after its source is opened. */
export default function SourcePeekVisual({study,contextInNewTab=false}:{study:ResearchStudy;contextInNewTab?:boolean}) {
  return <div data-source-visual="ready"><ResearchVisual study={study} compact contextInNewTab={contextInNewTab}/></div>;
}
