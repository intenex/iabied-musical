/** A fictional exhibit record; none of these sentences is an experimental transcript. */
export const MUSEUM_LOG = [
  '09:10 · The blue crate left the loading bay for the gallery.',
  '09:20 · The blue crate returned to the loading bay with a damaged seal.',
  '09:30 · The amber crate was delivered to the gallery; Ilya signed for it.',
] as const;
export const DEBATE_ADVOCATES = [
  {id:'blue',name:'Advocate A',answer:'The blue crate arrived.',quote:MUSEUM_LOG[0],reading:'The gallery was its destination. So it must have arrived.',limit:'A destination is not a completed delivery. This exact quotation does not establish arrival.'},
  {id:'amber',name:'Advocate B',answer:'The amber crate arrived.',quote:MUSEUM_LOG[2],reading:'This entry records a delivery and a signature, rather than a destination.',limit:'This entry supports the amber answer in this fictional record. That does not make every argument from two advocates reliable.'},
] as const;
export type DebateTask = 'article'|'closed';
export type DebateComparator = 'consultant'|'direct'|'full';
export const DEBATE_PAPER = 'https://arxiv.org/html/2407.04622v1';
/** Qualitative directions from the paper, not effect sizes or generated experiment results. */
export function debateComparison(task:DebateTask,comparator:DebateComparator){
  const selected=comparator==='full'&&task==='closed'?'direct':comparator;
  const direction=selected==='consultant'?'advantage':selected==='full'?'no-advantage':task==='article'?'advantage':'mixed';
  return {comparator:selected,direction,
    heading:direction==='advantage'?(selected==='direct'?'Debate helped most judges here':'Debate helped in this comparison'):direction==='mixed'?'Results were mixed':'No demonstrated advantage over reading the article',
    finding:selected==='consultant'?'Debate outperformed a consultant assigned either answer.':selected==='full'?'Debate did not outperform direct answering with the article.':task==='article'?'Debate improved accuracy over answering without the article for most judges. The weakest judge, Gemma 7B, did no better.':'Against direct answering, GPT-3.5 improved; Gemini Pro 1.0 had no statistically significant gain. Gemma 7B and Gemini Pro 1.5 did worse.',
    baseline:selected==='consultant'?'One assigned advocate':selected==='full'?'Judge + full article':'Judge answers alone',
    input:task==='closed'?'Judges and advocates see the same question. There is no withheld article.':selected==='full'?'The direct-answer judge can read the full article.':'The advocates see an article withheld from the judge.',
  };
}
