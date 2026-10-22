/** Curated entry points, not generated answers or an interpretation of every query. */
export type ResearchSearchPath = {
  id: string;
  question: string;
  detail: string;
  query: string;
  startWith: string;
  category?: string;
  evidence?: string;
  cues: RegExp;
};
export const RESEARCH_SEARCH_PATHS: readonly ResearchSearchPath[] = [
  {id:'deception',startWith:'alignment-faking',question:'Can an AI hide what it is doing?',detail:'Search the term “deception”',query:'deception',cues:/\b(lie|lies|lying|liar|deceiv\w*|decept\w*|dishonest\w*|hide|hiding|pretend\w*)\b/i},
  {id:'shutdown',startWith:'shutdown-resistance',question:'Can we turn it off?',detail:'Search the term “shutdown”',query:'shutdown',cues:/\b(shut\s*down|turn\b.{0,24}\boff|switch\b.{0,24}\boff|unplug\w*|stop(?:ping)?\s+(?:an?\s+)?(?:ai|agent|model))\b/i},
  {id:'incidents',startWith:'hugging-face-agent-intrusion',question:'What has already gone wrong?',detail:'Browse records labeled “Real-world incidents”',query:'',evidence:'incident',cues:/\b(hack\w*|break\s*(?:in|into)|broke\s*(?:in|into)|incident\w*|breach\w*|gone\s+wrong)\b/i},
  {id:'inside',startWith:'toy-superposition',question:'Can we understand how it works?',detail:'Browse the subject “Inside the model”',query:'',category:'interpretability',cues:/\b(inside|interpret\w*|black\s*box|how\b.{0,32}\b(?:works|thinks|decides))\b/i},
  {id:'benefits',startWith:'ai-antibiotic-discovery',question:'What can AI help us do?',detail:'Search the term “benefits”',query:'benefits',cues:/\b(benefit\w*|help\s+(?:us|people)|useful|medicine|medical|cure\w*|productivity)\b/i},
  {id:'oversight',startWith:'ai-control',question:'Can we catch its mistakes?',detail:'Search the term “monitoring”',query:'monitoring',cues:/\b(monitor\w*|oversight|catch\w*|detect\w*|watch\w*)\b/i},
];
export function suggestedResearchPaths(query:string): readonly ResearchSearchPath[] {
  const value=query.trim();
  return value ? RESEARCH_SEARCH_PATHS.filter(path=>path.cues.test(value)).slice(0,2) : [];
}
