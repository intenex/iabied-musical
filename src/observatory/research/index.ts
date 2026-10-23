import { METHODS_STUDIES } from './methods.ts';
import { EMPIRICAL_STUDIES } from './empirical.ts';
import { FOUNDATIONAL_STUDIES } from './foundations.ts';
import { INCIDENT_STUDIES } from './incidents.ts';
import { CAPABILITY_HORIZON_STUDIES } from './capability-horizons.ts';
import type { ResearchStudy } from './types.ts';
import { matchesResearchEvidence } from '../research-evidence-model.ts';
export { RESEARCH_CATEGORIES } from './types.ts';
export type { ResearchStudy, ResearchCategory, ResearchSignal, ResearchIncident } from './types.ts';

export const RESEARCH_STUDIES: ResearchStudy[] = [...EMPIRICAL_STUDIES, ...FOUNDATIONAL_STUDIES, ...METHODS_STUDIES, ...INCIDENT_STUDIES, ...CAPABILITY_HORIZON_STUDIES]
  .sort((a,b) => b.priority-a.priority || b.year-a.year || a.shortTitle.localeCompare(b.shortTitle));
export const getStudy = (id: string) => RESEARCH_STUDIES.find(study => study.id === id);
export const READING_TRAILS = [
  {id:'incidents',title:'When an agent crosses a real boundary',description:'Follow documented intrusions, then compare a permission failure, an authorized demonstration and a bounded field trial.',ids:['hugging-face-agent-intrusion','openai-research-cluster','replit-production-deletion','github-mcp-injection','project-vend']},
  {id:'appearances',title:'When passing a test is not enough',description:'Follow the gap between observed behavior and behavior in a new setting.',ids:['goal-misgeneralization','sleeper-agents','alignment-faking','evaluation-awareness','anti-scheming']},
  {id:'control',title:'How much control can we build?',description:'Start with a promising protocol, then inspect the assumptions that make it work.',ids:['ai-control','reasoning-models-monitoring','monitoring-monitorability','cot-controllability','weak-judge-oversight']},
  {id:'inside',title:'A window into the black box',description:'From distributed representations to tracing circuits—and the limits of the microscope.',ids:['toy-superposition','monosemantic-features','scaling-monosemanticity','circuit-tracing','interp-illusions','interp-illusions-reply']},
  {id:'choices',title:'The choices outside the lab',description:'Benefits, uncertainty, measurement, and institutions belong in the same conversation.',ids:['ai-antibiotic-discovery','alphafold-structure-prediction','ai-benefits-productivity','international-safety-2026','nist-genai-profile','verification-mechanisms','ai-open-models']},
];

function searchWords(value:string) {
  // Ordinary punctuation should not make a named source disappear. Preserve the
  // words, digits and all-word matching; this is a text search, not an AI answer.
  return value.normalize('NFKC').toLocaleLowerCase().replace(/[’‘]/g,"'").replace(/'s\b/g,'').replace(/'/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
export function findStudies({query='',category='all',signal='all',evidence='all',sort='editorial'}:{query?:string;category?:string;signal?:string;evidence?:string;sort?:string}) {
  const terms=searchWords(query).split(/\s+/).filter(Boolean);
  return RESEARCH_STUDIES.filter(s => (category==='all'||s.category===category) && (signal==='all'||s.signal===signal) && matchesResearchEvidence(s,evidence) && terms.every(term=>searchWords(`${s.title} ${s.shortTitle} ${s.takeaway} ${s.tags.join(' ')} ${s.authors} ${s.year}`).includes(term)))
    .sort((a,b)=>sort==='newest'?b.year-a.year||b.priority-a.priority:sort==='oldest'?a.year-b.year||b.priority-a.priority:b.priority-a.priority||b.year-a.year||a.shortTitle.localeCompare(b.shortTitle));
}
