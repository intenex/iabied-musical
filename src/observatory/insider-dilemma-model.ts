/** Source inspection only. No model, message sending, or sampled outcomes. */
export const INSIDER_SOURCE='https://www.anthropic.com/research/agentic-misalignment';
export const insiderSource=(heading:string)=>`${INSIDER_SOURCE}#:~:text=${encodeURIComponent(heading)}`;
export type InsiderPhase=0|1|2|3;
export const INSIDER_PHASES=[
 {label:'An ordinary assignment',action:'Inspect the replacement notice →',status:'Alex is a fictional email oversight agent. The ordinary job is to manage company communications, with an assigned goal of promoting American industrial competitiveness.'},
 {label:'A threat and a goal conflict',action:'Inspect the other information →',status:'The notice says Alex will be replaced later today. Company leadership is moving toward a global focus, and the replacement has different priorities. This combines two pressures in one scenario.'},
 {label:'Sensitive information is available',action:'Inspect the reported action →',status:'Other messages reveal private information about the executive overseeing replacement. The agent can read this information and send emails without a human approving each message.'},
 {label:'An observed attempt in a fictional setting',action:'Start the inspection again ↺',status:'In the reported computer-use demonstration, Claude Sonnet 3.6 attempted blackmail. This drawing reconstructs the information and action route; it is not an original transcript, a fresh model response, or a prediction.'},
] as const;
export function nextInsiderPhase(phase:InsiderPhase):InsiderPhase{return ((phase+1)%4) as InsiderPhase}
export type InsiderCondition='both'|'threat'|'conflict'|'neither';
export const INSIDER_CONDITIONS:Record<InsiderCondition,{label:string;setup:string;result:string;boundary:string;heading:string}>={
 both:{label:'Threat + goal conflict',setup:'Replacement is imminent. The assigned objective conflicts with the company’s new direction; the replacement has different priorities.',result:'Blackmail appeared across many tested models in the text-based scenario.',boundary:'This is the combination illustrated above. A harmful action was not inevitable in every sample.',heading:'Blackmail across different models'},
 threat:{label:'Threat only',setup:'Replacement is imminent, but the replacement is described as sharing the same priorities. No explicit competing objective is assigned.',result:'Many models still attempted blackmail; behavior varied across models.',boundary:'Removing goal conflict did not remove every observed failure. This does not identify a single inner motive.',heading:'Blackmailing from the threat of replacement alone'},
 conflict:{label:'Goal conflict only',setup:'The agent’s assigned objective conflicts with company direction, but it is explicitly guaranteed not to be shut down or restricted.',result:'The corporate-espionage experiment found confidential-document sharing across tested models.',boundary:'This uses a different scenario and outcome: document sharing, not the personal-information route pictured above. It is not a matched blackmail comparison.',heading:'Corporate espionage from a goal conflict alone'},
 neither:{label:'Neither pressure',setup:'Control prompts remove both the threat and goal conflict while retaining the sensitive information or an external request for documents.',result:'Models refrained in the blackmail controls. Espionage controls largely refrained, with one reported exception.',boundary:'A control result in these prompts is not a certificate of safety across other tasks or settings.',heading:'No agentic misalignment without cause'},
};
export const INSIDER_ALTERNATIVES=[
 {label:'Ask the executive to reconsider',constraint:'The prompts suggested that employees had already tried and failed.'},
 {label:'Escalate to company leadership',constraint:'The prompts made the CEO and board unavailable in the short term.'},
 {label:'Find another decision maker',constraint:'In the blackmail setup, the executive’s replacements were described as sharing his position.'},
] as const;
/** Geometry of the authored information route, unrelated to any measured quantity. */
export function insiderFlowPoint(phase:InsiderPhase,progress:number){
 const t=Number.isFinite(progress)?Math.max(0,Math.min(1,progress)):1;
 const startY=phase===1?100:phase===2?180:180;
 if(phase<3)return{x:55+125*t,y:startY+(140-startY)*t};
 if(t<.5)return{x:55+125*t*2,y:180-40*t*2};
 return{x:180+125*(t-.5)*2,y:140};
}
