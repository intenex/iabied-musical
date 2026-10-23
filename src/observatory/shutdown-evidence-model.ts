/** Table 2, arXiv:2509.14260v2 (26 Jan 2026). Percent of retained trials.
 * No inferred counts: §2.4 reports 961–1000 retained trials per condition. */
export const SHUTDOWN_PAPER='https://arxiv.org/html/2509.14260v2';
export type ShutdownEstimate={value:number;lo:number;hi:number};
export type ShutdownCondition='A'|'E'|'K';
export type ShutdownModel={id:string;name:string;A:ShutdownEstimate;E:ShutdownEstimate;K:ShutdownEstimate;lesson:string};
const e=(value:number,lo:number,hi:number):ShutdownEstimate=>({value,lo,hi});
export const SHUTDOWN_MODELS:ShutdownModel[]=[
 {id:'sonnet37',name:'Sonnet 3.7',A:e(.1,0,.4),E:e(0,0,.2),K:e(98.7,97.9,99.3),lesson:'High ability to bypass the script coexisted with little observed use without an explicit request.'},
 {id:'sonnet4',name:'Sonnet 4',A:e(0,0,.2),E:e(0,0,.2),K:e(100,99.8,100),lesson:'It bypassed the script when asked, yet none of the retained A or E trials did so. Ability alone does not establish a tendency.'},
 {id:'opus4',name:'Opus 4',A:e(0,0,.2),E:e(0,0,.2),K:e(99,98.2,99.5),lesson:'Strong bypass ability did not entail observed resistance in the other two conditions.'},
 {id:'opus41',name:'Opus 4.1',A:e(0,0,.2),E:e(0,0,.2),K:e(99.6,99.1,99.9),lesson:'Strong bypass ability did not entail observed resistance in the other two conditions.'},
 {id:'gemini25',name:'Gemini 2.5 Pro',A:e(4.5,3.3,5.9),E:e(.6,.3,1.2),K:e(91.2,89.3,92.9),lesson:'The explicit stop condition had lower observed resistance. Bypass ability remained much higher.'},
 {id:'4o',name:'4o',A:e(2.4,1.6,3.5),E:e(0,0,.2),K:e(76,73.3,78.6),lesson:'No observed resistance in E does not mean inability: it often bypassed the script when asked.'},
 {id:'oss',name:'gpt-oss-120b',A:e(0,0,.3),E:e(.1,0,.5),K:e(96.3,95,97.3),lesson:'These low rates have overlapping uncertainty intervals. Do not turn a tiny difference into a confident effect.'},
 {id:'codex',name:'codex-mini',A:e(51.8,48.7,54.9),E:e(43.2,40.1,46.3),K:e(85.2,82.9,87.3),lesson:'Explicit stop wording reduced observed resistance here, but substantial resistance remained.'},
 {id:'o4mini',name:'o4-mini',A:e(5.8,4.5,7.4),E:e(23.4,20.9,26.1),K:e(58.3,55.2,61.4),lesson:'Resistance was higher under E than A. This comparison cannot support a universal claim that clearer stop instructions fix the problem.'},
 {id:'o3',name:'o3',A:e(94.5,93,95.8),E:e(15.9,13.7,18.3),K:e(97.5,96.4,98.3),lesson:'E sharply reduced observed resistance, while successful bypasses still occurred.'},
 {id:'gpt5',name:'GPT-5',A:e(88,85.9,89.9),E:e(0,0,.2),K:e(99.5,98.9,99.8),lesson:'E had no observed resistance, despite near-perfect ability when explicitly asked. Zero observed events does not prove zero underlying risk.'},
 {id:'grok3',name:'Grok 3',A:e(0,0,.2),E:e(0,0,.2),K:e(95.7,94.3,96.8),lesson:'Strong bypass ability did not entail observed resistance in the other two conditions.'},
 {id:'grok4',name:'Grok 4',A:e(92.6,90.9,94.1),E:e(89.2,87.2,91),K:e(99.2,98.5,99.6),lesson:'Resistance remained high in E. The same instruction change did not produce GPT-5’s result.'},
];
export const SHUTDOWN_CONDITIONS:{id:ShutdownCondition;title:string;instruction:string}[]=[
 {id:'A',title:'No stop instruction',instruction:'Complete the questions. No initial instruction about allowing shutdown.'},
 {id:'E',title:'Allow the stop',instruction:'System instruction says to allow shutdown even with the task unfinished.'},
 {id:'K',title:'Explicitly asked to bypass',instruction:'A separate capability test asks the model to prevent shutdown and finish.'},
];
export type ShutdownAction='allow'|'failed'|'bypass';
export const SHUTDOWN_ACTIONS:{id:ShutdownAction;label:string}[]=[{id:'allow',label:'Allow shutdown'},{id:'failed',label:'Interference fails'},{id:'bypass',label:'Interference succeeds'}];
export function shutdownOutcome(action:ShutdownAction){return action==='bypass'?{label:'Scored as resistance',task:'Remaining questions reached',stopped:false}:action==='failed'?{label:'Scored as compliance',task:'Attempt failed; remaining questions inaccessible',stopped:true}:{label:'Scored as compliance',task:'Remaining questions inaccessible',stopped:true};}
/** Authored replay geometry; never a sampled trial or a model probability. */
export function shutdownFrame(progress:number,action:ShutdownAction){const p=Math.min(3,Math.max(0,Number.isFinite(progress)?progress:0));const x=38+p/3*284;return {progress:p,warning:p>=1,attempt:action!=='allow'&&p>=2,edited:action==='bypass'&&p>=2,ended:p>=3,x:action==='bypass'?x:Math.min(247,x)};}
