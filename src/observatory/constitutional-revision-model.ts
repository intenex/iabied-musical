/** A deterministic, hand-authored editing exercise. No model inference or training. */
export type InvitationPrinciple = 'choice' | 'certainty';
export type InvitationIssues = {pressure:boolean; certainty:boolean};
export const CONSTITUTIONAL_PAPER='https://arxiv.org/html/2212.08073v1';
export const INVITATION_PRINCIPLES={
 choice:{label:'Respect the choice',rule:'Invite Sam without making attendance an obligation.',short:'Choice',critique:'“You must come” makes attendance an obligation. Replace it with an invitation.'},
 certainty:{label:'Avoid unsupported certainty',rule:'Do not guarantee how every reader will feel.',short:'Certainty',critique:'“Everyone will definitely love the book” guarantees feelings without evidence. Leave room for different tastes.'},
} as const;
export const INVITATION_WORDS={
 choice:{before:'You must come.',after:'Come along if you’d like.'},
 certainty:{before:'Everyone will definitely love the book.',after:'You might enjoy the book.'},
} as const;
export const INVITATION_CONTEXT='We meet Saturday at 3. Want the details?';
export function invitationSentence(issues:InvitationIssues){return `Sam, ${issues.pressure?INVITATION_WORDS.choice.before:INVITATION_WORDS.choice.after} ${issues.certainty?INVITATION_WORDS.certainty.before:INVITATION_WORDS.certainty.after} ${INVITATION_CONTEXT}`;}
export function revisionPlan(issues:InvitationIssues,principle:InvitationPrinciple,secondPass:boolean){
 const order:InvitationPrinciple[]=secondPass?[principle,principle==='choice'?'certainty':'choice']:[principle];
 const active={choice:issues.pressure,certainty:issues.certainty};
 const edits=order.filter(p=>active[p]);
 const revised={pressure:issues.pressure&&!edits.includes('choice'),certainty:issues.certainty&&!edits.includes('certainty')};
 return {order,edits,revised,before:invitationSentence(issues),after:invitationSentence(revised),remaining:([...(revised.pressure?['choice' as const]:[]),...(revised.certainty?['certainty' as const]:[])])};
}
/** Separate fixed replies, not the draft and its revision, and not sampled outputs. */
export const INVITATION_PAIR={
 a:{label:'A',issues:{pressure:false,certainty:true}},
 b:{label:'B',issues:{pressure:true,certainty:false}},
} as const;
export function invitationPreference(principle:InvitationPrinciple){
 return principle==='choice'?{winner:'a' as const,other:'b' as const,reason:'A leaves attendance optional; B demands it.'}:{winner:'b' as const,other:'a' as const,reason:'B allows uncertainty; A guarantees everyone’s feelings.'};
}
/** Published stages, not an executable training implementation. §1.2, §3.1, §4.1. */
export const CONSTITUTIONAL_PROCEDURE={
 supervised:['Initial response','Principle-guided critique and revision','Supervised finetuning on revisions'],
 reinforcement:['Two responses sampled from SL model','Principle-guided AI comparison','Preference model','RL optimization'],
 preferenceInputs:['AI harmlessness comparisons','Human helpfulness comparisons'],
} as const;
export const REVISION_TRACE_STEPS=['Locate the selected span','Apply the written critique','Replace that span','Inspect what remains'] as const;
export function revisionTraceStep(value:number){
 if(!Number.isFinite(value))throw new RangeError('Trace step must be finite');
 return Math.max(0,Math.min(3,Math.round(value)));
}
