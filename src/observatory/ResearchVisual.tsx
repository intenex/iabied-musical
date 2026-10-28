import { MethodsResearchScene } from './MethodsResearchScene.tsx';
import { METHODS_VISUALS } from './research/methods-visuals.ts';
import {lazy,Suspense,useEffect,useId,useRef,useState,type KeyboardEvent,type ReactNode} from 'react';
import {DemoSkeleton} from './DemoSkeleton.tsx';
import type {ResearchStudy} from './research/types.ts';
import {RESEARCH_VISUALS,REPORTED_COMPARISONS,featureVector,featureSum,percentageWidth,type VisualSpec} from './research-visual-model.ts';
import './research-visuals.css';
import './research-optics.css';

// Each study's lab is its own chunk, loaded when its study is shown (the room opened on one study, not fifty).
const DebateEvidenceLab=lazy(()=>import('./DebateEvidenceLab.tsx').then(m=>({default:m.DebateEvidenceLab})));
const PersuasiveDebateLab=lazy(()=>import('./PersuasiveDebateLab.tsx').then(m=>({default:m.PersuasiveDebateLab})));
const MonosemanticDiscoveryLab=lazy(()=>import('./MonosemanticDiscoveryLab.tsx').then(m=>({default:m.MonosemanticDiscoveryLab})));
const PixelDebateLab=lazy(()=>import('./PixelDebateLab.tsx').then(m=>({default:m.PixelDebateLab})));
const BrowseCompRouteLab=lazy(()=>import('./BrowseCompRouteLab.tsx').then(m=>({default:m.BrowseCompRouteLab})));
const CircuitTracingLab=lazy(()=>import('./CircuitTracingLab.tsx').then(m=>({default:m.CircuitTracingLab})));
const PatchingIllusionLab=lazy(()=>import('./PatchingIllusionLab.tsx').then(m=>({default:m.PatchingIllusionLab})));
const InterpretabilityReplyLab=lazy(()=>import('./InterpretabilityReplyLab.tsx').then(m=>({default:m.InterpretabilityReplyLab})));
const NistIncidentLab=lazy(()=>import('./NistIncidentLab.tsx').then(m=>({default:m.NistIncidentLab})));
const OthelloInterventionLab=lazy(()=>import('./OthelloInterventionLab.tsx').then(m=>({default:m.OthelloInterventionLab})));
const OffSwitchGameLab=lazy(()=>import('./OffSwitchGameLab.tsx').then(m=>({default:m.OffSwitchGameLab})));
const RewardTamperingLab=lazy(()=>import('./RewardTamperingLab.tsx').then(m=>({default:m.RewardTamperingLab})));
const ShutdownEvidenceLab=lazy(()=>import('./ShutdownEvidenceLab.tsx').then(m=>({default:m.ShutdownEvidenceLab})));
const AntiSchemingLab=lazy(()=>import('./AntiSchemingLab.tsx').then(m=>({default:m.AntiSchemingLab})));
const ClassifierCascadeLab=lazy(()=>import('./ClassifierCascadeLab.tsx').then(m=>({default:m.ClassifierCascadeLab})));
const ConstitutionalRevisionLab=lazy(()=>import('./ConstitutionalRevisionLab.tsx').then(m=>({default:m.ConstitutionalRevisionLab})));
const AIControlRoutingLab=lazy(()=>import('./AIControlRoutingLab.tsx').then(m=>({default:m.AIControlRoutingLab})));
const SandbaggingCueLab=lazy(()=>import('./SandbaggingCueLab.tsx').then(m=>({default:m.SandbaggingCueLab})));
const CovertSandbaggingLab=lazy(()=>import('./CovertSandbaggingLab.tsx').then(m=>({default:m.CovertSandbaggingLab})));
const ResearcherSandbaggingLab=lazy(()=>import('./ResearcherSandbaggingLab.tsx').then(m=>({default:m.ResearcherSandbaggingLab})));
const SituationalAwarenessLab=lazy(()=>import('./SituationalAwarenessLab.tsx').then(m=>({default:m.SituationalAwarenessLab})));
const ConsequenceLabelLab=lazy(()=>import('./ConsequenceLabelLab.tsx').then(m=>({default:m.ConsequenceLabelLab})));
const EmergentMisalignmentLab=lazy(()=>import('./EmergentMisalignmentLab.tsx').then(m=>({default:m.EmergentMisalignmentLab})));
const SleeperTriggerLab=lazy(()=>import('./SleeperTriggerLab.tsx').then(m=>({default:m.SleeperTriggerLab})));
const MonitoringEvidenceLab=lazy(()=>import('./MonitoringEvidenceLab.tsx').then(m=>({default:m.MonitoringEvidenceLab})));
const MonitorabilityInterventionLab=lazy(()=>import('./MonitorabilityInterventionLab.tsx').then(m=>({default:m.MonitorabilityInterventionLab})));
const AlignmentFakingEvidenceLab=lazy(()=>import('./AlignmentFakingEvidenceLab.tsx').then(m=>({default:m.AlignmentFakingEvidenceLab})));
const ScienceBenefits=lazy(()=>import('./ScienceBenefits.tsx').then(m=>({default:m.ScienceBenefits})));
const ScienceResearchResource=lazy(()=>import('./ScienceBenefits.tsx').then(m=>({default:m.ScienceResearchResource})));
const TaskHorizon=lazy(()=>import('./TaskHorizon.tsx').then(m=>({default:m.TaskHorizon})));
const IncidentReplay=lazy(()=>import('./IncidentReplay.tsx').then(m=>({default:m.IncidentReplay})));
const SuperpositionResearchLab=lazy(()=>import('./SuperpositionResearchLab.tsx').then(m=>({default:m.SuperpositionResearchLab})));
const GoalMisgeneralizationLab=lazy(()=>import('./GoalMisgeneralizationLab.tsx').then(m=>({default:m.GoalMisgeneralizationLab})));
const WeakSupervisionLab=lazy(()=>import('./WeakSupervisionLab.tsx').then(m=>({default:m.WeakSupervisionLab})));
const PreferenceRewardLab=lazy(()=>import('./PreferenceRewardLab.tsx').then(m=>({default:m.PreferenceRewardLab})));
const CotControlLab=lazy(()=>import('./CotControlLab.tsx').then(m=>({default:m.CotControlLab})));
const SleeperProbeLab=lazy(()=>import('./SleeperProbeLab.tsx').then(m=>({default:m.SleeperProbeLab})));
const FeatureEvidenceLab=lazy(()=>import('./FeatureEvidenceLab.tsx').then(m=>({default:m.FeatureEvidenceLab})));
const WorkplaceComparisonLab=lazy(()=>import('./WorkplaceComparisonLab.tsx').then(m=>({default:m.WorkplaceComparisonLab})));
const RewardHackingTransferLab=lazy(()=>import('./RewardHackingTransferLab.tsx').then(m=>({default:m.RewardHackingTransferLab})));
const InsiderDilemmaLab=lazy(()=>import('./InsiderDilemmaLab.tsx').then(m=>({default:m.InsiderDilemmaLab})));
const AuditDiagnosisLab=lazy(()=>import('./AuditDiagnosisLab.tsx').then(m=>({default:m.AuditDiagnosisLab})));
const RomeEditingLab=lazy(()=>import('./RomeEditingLab.tsx').then(m=>({default:m.RomeEditingLab})));
const NoiseInjectionLab=lazy(()=>import('./NoiseInjectionLab.tsx').then(m=>({default:m.NoiseInjectionLab})));
const AttentionQKLab=lazy(()=>import('./AttentionQKLab.tsx').then(m=>({default:m.AttentionQKLab})));
const ConcreteProblemsLab=lazy(()=>import('./ConcreteProblemsLab.tsx').then(m=>({default:m.ConcreteProblemsLab})));
const InContextSchemingLab=lazy(()=>import('./InContextSchemingLab.tsx').then(m=>({default:m.InContextSchemingLab})));
const SafetyReviewLab=lazy(()=>import('./SafetyReviewLab.tsx').then(m=>({default:m.SafetyReviewLab})));
const LearnedPlannerLab=lazy(()=>import('./LearnedPlannerLab.tsx').then(m=>({default:m.LearnedPlannerLab})));
const OpenWeightsChoiceLab=lazy(()=>import('./OpenWeightsChoiceLab.tsx').then(m=>({default:m.OpenWeightsChoiceLab})));
const SaeSeparationLab=lazy(()=>import('./SaeSeparationLab.tsx').then(m=>({default:m.SaeSeparationLab})));
const VerificationEvidenceLab=lazy(()=>import('./VerificationEvidenceLab.tsx').then(m=>({default:m.VerificationEvidenceLab})));

type SceneProps={study:ResearchStudy;spec:VisualSpec;step:number;uid:string};
const C={blue:'#a9c3ff',mint:'#5b8dff',amber:'#edbd76',rose:'#ec98a8',purple:'#ece6d8',muted:'#5c677c',paper:'#e5e8da',dark:'#0d111a'};
const route=(d:string,color:string=C.blue,dashed=false,width=4)=><path className="rv-optical-signal" d={d} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dashed?'7 8':undefined} strokeLinecap="round" strokeLinejoin="round"/>;
function Dot({x,y,r=9,color=C.blue,ring=false}:{x:number;y:number;r?:number;color?:string;ring?:boolean}){
 const id=`rv-dot-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 return <g className="rv-optical-dot"><defs><radialGradient id={id} cx="32%" cy="24%" r="85%"><stop stopColor="#f5fcff"/><stop offset=".27" stopColor={color}/><stop offset="1" stopColor={color} stopOpacity=".35"/></radialGradient></defs><circle cx={x} cy={y} r={r} fill={ring?C.dark:`url(#${id})`} stroke={color} strokeWidth={ring?3:1}/></g>;
}
function Glyph({kind,x,y,size=28,color=C.paper}:{kind:'agent'|'eye'|'stop'|'target'|'book'|'tool'|'person'|'shield'|'check'|'key';x:number;y:number;size?:number;color?:string}) {
 const paths={agent:<><rect x="-19" y="-15" width="38" height="31" rx="11"/><path d="M0 -15v-9m-6 0h12M-10 0h1m18 0h1M-8 10H8M-25 -5v14m50-14v14"/></>,eye:<><path d="M-27 0Q0 -30 27 0Q0 30 -27 0Z"/><circle r="8"/></>,stop:<><path d="M-12 -25H12L25 -12V12L12 25H-12L-25 12V-12Z"/><path d="M-11 0H11"/></>,target:<><circle r="24"/><circle r="13"/><circle r="3"/></>,book:<><path d="M0 -19Q-15 -28 -28 -18V23Q-12 14 0 23Q12 14 28 23V-18Q15 -28 0 -19ZM0 -19V23M-20 -10l12 2m-12 8 12 2m16-10 12-2M8 2l12-2"/></>,tool:<><path d="M-17 -25q-14 23 7 29L6 23q10 8 17-2 5-7-2-13L3 -9q8-16-9-23l-1 16-13-1Z"/></>,person:<><circle cy="-15" r="10"/><path d="M-21 24v-8q0-18 21-18t21 18v8"/></>,shield:<><path d="M0 -26 23 -16v21q-2 17-23 27Q-21 22-23 5v-21Z"/><path d="m-10 3 7 7 14-17"/></>,check:<path d="m-19 0 12 13L21 -17"/>,key:<><circle cx="-10" cy="-5" r="13"/><path d="m0 5 22 22m-7-7 8-8m-16 0 8-8"/></>};
 return <g transform={`translate(${x} ${y}) scale(${size/28})`} stroke={color} strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round">{paths[kind]}</g>;
}
function Orb({x,y,kind,color=C.blue,r=37}:{x:number;y:number;kind:Parameters<typeof Glyph>[0]['kind'];color?:string;r?:number}){
 const id=`rv-orb-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 return <g className="rv-optical-orb">
  <defs><linearGradient id={`${id}-metal`} x1="0" y1="0" x2=".8" y2="1"><stop stopColor="#857f71"/><stop offset=".32" stopColor="#1b2029"/><stop offset=".52" stopColor="#070b14"/><stop offset="1" stopColor="#3d465a"/></linearGradient><radialGradient id={`${id}-glass`} cx="37%" cy="14%" r="90%"><stop stopColor={color} stopOpacity=".3"/><stop offset=".48" stopColor="#131720"/><stop offset="1" stopColor="#050912"/></radialGradient></defs>
  <circle cx={x} cy={y+2} r={r} fill="#02050b" stroke="#02050b" strokeWidth="5"/>
  <circle cx={x} cy={y} r={r} fill={`url(#${id}-metal)`} stroke="#958e80" strokeOpacity=".5" strokeWidth="1"/>
  <circle cx={x} cy={y} r={r-4} fill={`url(#${id}-glass)`} stroke={color} strokeOpacity=".7" strokeWidth="1.2"/>
  <path d={`M${x-r*.67} ${y-r*.5}Q${x} ${y-r*1.07} ${x+r*.64} ${y-r*.53}`} fill="none" stroke="#e7f6ff" strokeOpacity=".45" strokeWidth="1.2" strokeLinecap="round"/>
  <Glyph x={x} y={y} kind={kind} size={r*.58} color={color}/>
 </g>;
}
function Beam({x,y,r=48,color=C.mint}:{x:number;y:number;r?:number;color?:string}){return <g fill="none" stroke={color}><circle cx={x} cy={y} r={r} strokeWidth="2"/><circle cx={x} cy={y} r={r+7} strokeDasharray="2 7"/><path d={`M${x+r*.7} ${y+r*.7}l25 25`} strokeWidth="7" strokeLinecap="round"/></g>;}

function AgencyScene({study,step}:SceneProps){
 const off=study.id==='off-switch-game',judges=study.id==='agentic-misalignment-2026',stop=study.id==='shutdown-resistance';
 return <>
  <g data-channel="0"><circle cx="230" cy="125" r="80" fill={C.blue} opacity=".035"/>{route('M78 125H190',C.blue)}<Orb x={65} y={125} kind="target" r={30}/><Orb x={230} y={125} kind="agent" r={43}/>{step>0&&!off&&<path d="m230 21-15 27h14l-5 22 26-32h-17l9-17" fill={C.amber}/>}</g>
  <g data-channel="1">
   {off?<>{route(step===1?'M273 125Q312 55 347 55':'M273 125H448',step===1?C.mint:C.amber,step===2)}<Orb x={375} y={55} kind="person" r={28} color={step===2?C.amber:C.mint}/>{step===1&&route('M375 83Q375 125 448 125',C.mint)}{step===2&&<path d="m360 40 30 30m0-30-30 30" stroke={C.rose} strokeWidth="3"/>}</>
    :<>{route('M273 125H435',step===1?C.muted:C.blue,step===1)}<path d="M352 75v100" stroke={step===2?C.mint:C.muted} strokeWidth={step===2?7:3}/>{step===1&&<>{route('M266 147Q315 226 387 207Q442 194 468 153',C.rose)}<Glyph kind="tool" x={366} y={204} size={18} color={C.rose}/></>}{step===2&&<Beam x={352} y={125} r={40}/>}</>}
  </g>
  <g data-channel={judges?'1':'2'}><Orb x={480} y={125} kind={stop||off?'stop':judges?'agent':'eye'} color={step===1?C.amber:C.mint} r={34}/>{judges&&step===1&&<><circle cx="480" cy="125" r="49" fill="none" stroke={C.amber} strokeDasharray="4 5"/>{route('M230 79Q350 0 480 78',C.amber,true,2)}</>}</g>
  {!off&&<g data-channel="2" opacity={step===2?1:.25}><Orb x={470} y={42} kind="eye" color={C.mint} r={23}/>{route('M450 53Q421 65 405 92',C.mint,true,2)}</g>}
  {stop&&step===2&&<rect x="315" y="64" width="78" height="122" rx="17" fill="none" stroke={C.amber} strokeWidth="2" strokeDasharray="6 6"/>}
 </>;
}

function TransferScene({study,step,uid}:SceneProps){
 const persistent=['sleeper-agents','learned-optimization','reward-tampering'].includes(study.id),goal=study.id==='goal-misgeneralization',faking=study.id==='alignment-faking';
 const split=step>0,control=step===2&&!persistent&&!goal&&!faking,diverged=split&&!control;
 return <>
  <g data-channel="0"><path d="M27 210V83a93 93 0 0 1 186 0v127" fill={`url(#${uid}-wash)`} stroke={C.muted} strokeWidth="2"/>{[0,1,2,3,4].map(i=><g key={i} transform={`translate(${55+i*31} 128)`}><circle r="9" fill={C.blue}/><path d="m-8 19 8-14 8 14Z" fill={C.amber}/></g>)}<Glyph x={120} y={54} kind="target" color={C.blue} size={21}/></g>
  <g data-channel="1"><path d="M348 210V83a93 93 0 0 1 186 0v127" fill="none" stroke={control?C.mint:split?C.amber:C.muted} strokeWidth="2"/>{[0,1,2,3,4].map(i=><g key={i}><circle cx={375+i*31} cy={diverged?102:128} r="9" fill={C.blue}/><path d={`m${367+i*31} ${diverged?169:147} 8-14 8 14Z`} fill={C.amber}/></g>)}{step===1&&<Glyph x={442} y={54} kind={study.id==='sleeper-agents'?'key':'target'} color={C.amber} size={21}/>} {control&&<Glyph x={442} y={54} kind="shield" color={C.mint} size={21}/>}</g>
  <g data-channel="2"><circle cx="280" cy="128" r="43" fill={C.dark} stroke={control?C.mint:C.purple} strokeWidth="2"/><Glyph x={280} y={128} kind={study.id==='learned-optimization'?'target':'agent'} color={C.purple} size={28}/>{route('M207 128H236',C.blue)}{route(diverged?'M323 128Q345 169 369 169':'M323 128H369',control?C.mint:split?C.amber:C.blue)}{diverged&&route('M323 119Q347 100 369 102',C.blue,true,2)}{step===2&&<><circle cx="280" cy="128" r="58" fill="none" stroke={control?C.mint:C.amber} strokeWidth="4" strokeDasharray={persistent?'8 5':undefined}/>{persistent&&<path d="m320 173 21 20m-21 0 21-20" stroke={C.rose} strokeWidth="3"/>}</>}</g>
  {goal&&<><Glyph kind="target" x={446} y={split?103:129} size={17} color={C.blue}/><path d={`M427 ${split?173:151}h38`} stroke={C.amber} strokeWidth="3"/></>}
  {faking&&<g transform="translate(445 210)" fill="none" stroke={step===0?C.amber:C.mint} strokeWidth="3"><path d="M-22 0h44m-28-7 7 7-7 7"/>{step===0&&<path d="M0 -10V10"/>}</g>}
 </>;
}

function EvaluationScene({study,step,uid}:SceneProps){
 const leak=study.id==='evaluation-awareness',mirror=study.id==='situational-awareness',noise=study.id==='noise-injection';
 const restricted=noise?step===0:step===1&&!leak;
 return <>
  <g data-channel="0"><circle cx="110" cy="125" r="79" fill={`url(#${uid}-wash)`} stroke={C.blue} strokeWidth="2"/>{[0,1,2,3,4,5,6,7,8].map(i=>{const a=i*2.4;return <Dot key={i} x={110+Math.cos(a)*[25,46,60][i%3]} y={125+Math.sin(a)*[25,46,60][i%3]} r={i%2?7:10} color={i%2?C.purple:C.blue}/>;})}{step===2&&<Beam x={110} y={125} r={86} color={C.mint}/>}</g>
  <g data-channel="1"><path d="M276 34v69m0 46v67" stroke={step===1?C.amber:C.muted} strokeWidth="14" strokeLinecap="round"/>{restricted&&<path d="M276 97v21m0 15v22" stroke={C.amber} strokeWidth="14"/>}{noise&&step===1&&<path d="m251 99 13-11 20 26 16-12m-50 45 13-12 20 28 16-12" fill="none" stroke={C.rose} strokeWidth="3"/>}{route('M193 125H258',C.blue)}{route('M294 125H358',restricted?C.amber:C.blue,restricted)}{mirror&&<><path d="M255 48h42v155h-42Z" fill={C.blue} fillOpacity=".06" stroke={C.blue} strokeWidth="2"/><Glyph kind={step===0?'agent':step===1?'eye':'target'} x={276} y={125} size={22} color={C.paper}/></>}</g>
  <g data-channel="2"><path d="M365 81v102h153V81" fill="none" stroke={C.muted} strokeWidth="3"/>{[0,1,2,3,4,5].map(i=>{const hidden=noise?(step===0&&i>1)||(step===2&&i>3):restricted&&i>1;return <Dot key={i} x={390+i%3*48} y={i<3?114:155} r={11} ring={hidden} color={hidden?C.muted:C.mint}/>;})}{step>0&&<><Orb x={438} y={46} kind={leak?'book':'eye'} color={step===2?C.mint:C.amber} r={25}/>{route(leak?'M173 66Q270 -8 410 33':'M302 94Q354 40 412 45',step===2?C.mint:C.amber,step===2,3)}{leak&&step===1&&route('M464 51Q518 66 500 104',C.rose)}{leak&&step===2&&<Glyph kind="stop" x={330} y={22} size={14} color={C.mint}/>}</>}</g>
  {noise&&step===2&&route('M199 163Q274 231 371 182',C.rose,true,2)}
 </>;
}

function DefenseScene({study,step}:SceneProps){
 const numeric=study.id in REPORTED_COMPARISONS,monitor=study.id==='reasoning-models-monitoring',lenses=study.id==='monitoring-monitorability',cot=study.id==='cot-controllability';
 return <>
  <g data-channel="0"><Orb x={64} y={135} kind="agent" r={32}/>{route('M98 135H470',step===2&&monitor?C.rose:C.blue)}{[0,1,2].map(i=><path key={i} d={`M${141+i*32} 125v20h20v-20Z`} fill={i===2&&step!==1?C.rose:C.blue} opacity=".75"/>)}{cot&&<path d="M104 30v-10h215v10m-215 60v10h215V90" fill="none" stroke={C.amber} strokeWidth="3"/>}</g>
  <g data-channel="1">{numeric?<>{[0,1,2].map(i=><g key={i}><path d={`M${250+i*66} 76V111m0 48v38`} stroke={step===1||i===0?C.mint:C.muted} strokeWidth={step===1?8:4} strokeLinecap="round"/>{step===1&&<path d={`m${239+i*66} 125 10 10 17-22`} fill="none" stroke={C.mint} strokeWidth="3"/>}</g>)}{step===2&&route('M155 145Q220 236 346 218Q417 204 457 158',C.amber,true,3)}</>
   :<>{route('M101 112Q160 23 278 50',step===0&&monitor?C.muted:C.purple,step===0&&monitor,3)}<path d={step===2&&monitor?'M131 61Q161 59 181 61T231 60':'M131 61l13-13 14 17 16-25 18 33 16-20 23 7'} fill="none" stroke={step===2&&monitor?C.mint:C.purple} strokeWidth="3"/>{route('M331 51Q409 52 466 107',C.purple,true,2)}{lenses&&<Beam x={step===0?114:step===1?196:474} y={step===0?135:step===1?60:135} r={36}/>}</>}
   {!numeric&&<Orb x={306} y={51} kind="eye" r={26} color={C.purple}/>}</g>
  <g data-channel="2"><Orb x={493} y={135} kind={numeric?'shield':'eye'} color={step===2&&monitor?C.amber:C.mint} r={31}/>{step===2&&monitor&&<Dot x={442} y={135} r={12} color={C.rose}/>} {cot&&step===1&&<><path d="M193 29 231 88" stroke={C.rose} strokeWidth="4"/><Dot x={212} y={59} r={7} color={C.rose}/></>}{cot&&step===2&&<>{route('M120 100Q280 247 464 168',C.amber,true,2)}<Beam x={306} y={51} r={35} color={C.amber}/></>}</g>
 </>;
}

function FeatureScene({study,step,uid}:SceneProps){
 const probe=study.id==='sleeper-probes',toy=study.id==='toy-superposition';
 if(probe)return <>
  <g data-channel="0"><path d="M75 205V32m0 173h401" stroke={C.muted} fill="none" strokeWidth="2"/>{Array.from({length:14},(_,i)=><Dot key={i} x={110+(i%7)*47} y={i<7?88+(i%3)*13:160-(i%3)*11} r={8} color={i<7?C.blue:C.amber}/>)}{route('M95 126H451',C.purple,false,3)}</g>
  <g data-channel="1">{[0,1,2,3].map(i=><path key={i} d={`m${200+i*58} ${96+(i%2)*49} 10 17h-20Z`} fill={step>0?C.mint:C.dark} stroke={step>0?C.dark:C.mint} strokeWidth="2" opacity={step>0?1:.3}/>)}{step===1&&<Beam x={295} y={116} r={68}/>}</g>
  <g data-channel="2" opacity={step===2?1:.2}><ellipse cx="290" cy="124" rx="111" ry="47" fill="none" stroke={C.paper} strokeWidth="2" strokeDasharray="5 8"/><path d="m210 114 10 17m0-17-10 17m130-13 10 17m0-17-10 17" stroke={C.paper} strokeWidth="3"/></g>
 </>;
 const sum=featureSum(step===2&&toy?[0,1]:[1]);
 return <>
  <g data-channel="0"><circle cx="181" cy="126" r="94" fill={`url(#${uid}-wash)`} stroke={C.muted} strokeWidth="1"/><path d="M67 126h228M181 18v216" stroke={C.muted} strokeWidth="1.5"/>{[0,1,2,3,4].map(i=>{const v=featureVector(i),active=step===0||i===1||(toy&&step===2&&i===0);return <g key={i} opacity={active?1:.2}>{route(`M181 126l${v.x*89} ${v.y*89}`,[C.blue,C.mint,C.amber,C.purple,C.rose][i],false,active?4:2)}<Dot x={181+v.x*89} y={126+v.y*89} r={5} color={[C.blue,C.mint,C.amber,C.purple,C.rose][i]}/></g>;})}</g>
  <g data-channel="1"><circle cx="181" cy="126" r={step?58:20} fill="none" stroke={C.paper} strokeWidth="2" strokeDasharray={step?'3 7':undefined}/>{step>0&&<>{route(`M181 126l${sum.x*89} ${sum.y*89}`,C.paper,false,7)}<Dot x={181+sum.x*89} y={126+sum.y*89} r={9} color={C.paper}/>{route('M272 126H348',C.purple,true,2)}</>}</g>
  <g data-channel="2"><circle cx="424" cy="126" r="65" fill={C.dark} stroke={step===2?C.mint:C.muted} strokeWidth="2"/>{toy?<>{[0,1].map(i=><ellipse key={i} cx={step===2?424+i*12:412+i*24} cy="126" rx="25" ry="47" fill={[C.blue,C.amber][i]} fillOpacity={step===2?.22:.04} stroke={[C.blue,C.amber][i]} strokeWidth="2"/>)}{step===2&&<path d="M415 94v64m13-64v64" stroke={C.paper} strokeWidth="2"/>}</>:<><Glyph x={424} y={126} kind={step===2?'agent':'eye'} color={step===2?C.mint:C.purple} size={31}/>{step===2&&<><path d="M423 55v-17m-9 6 9-9 9 9" stroke={C.mint} fill="none" strokeWidth="3"/>{route('M489 126H525',C.mint)}</>}</>}</g>
 </>;
}

const circuitNodes=[[64,125],[171,66],[172,182],[277,65],[277,181],[386,99],[480,125]] as const;
function CircuitScene({study,step}:SceneProps){
 const attention=study.id==='attention-qk',illusion=study.id==='interp-illusions',reply=study.id==='interp-illusions-reply';
 if(attention)return <>
  <g data-channel="0"><Orb x={82} y={126} kind="target" color={C.purple} r={35}/>{[0,1,2].map(i=><g key={i}><Dot x={256} y={45+i*80} r={19} color={[C.blue,C.mint,C.amber][i]} ring={step===0}/>{route(`M118 126Q175 ${45+i*80} 236 ${45+i*80}`,step===1&&i===1?C.mint:C.muted,step!==1||i!==1,step===1&&i===1?6:2)}</g>)}</g>
  <g data-channel="1">{[0,1,2].map(i=><g key={i} opacity={step===1&&i!==1?.22:1}>{route(`M277 ${45+i*80}Q344 ${45+i*80} 378 126`,step===2?C.amber:i===1?C.mint:C.muted,step!==1||i!==1,step===1&&i===1?6:2)}</g>)}<circle cx="390" cy="126" r="33" fill={C.dark} stroke={C.purple} strokeWidth="2"/><path d="M370 126h40m-20-20v40" stroke={C.purple} strokeWidth="3"/></g>
  <g data-channel="2">{route('M424 126H474',step===1?C.mint:C.blue)}<Orb x={504} y={126} kind="book" color={C.blue} r={25}/>{step===2&&route('M82 161Q289 276 491 157',C.rose,true,2)}</g>
 </>;
 return <>
  <g><g data-channel={illusion||reply?'0':'1'}>{[[0,1],[0,2],[1,3],[2,4],[3,5],[4,5],[5,6]].map(([a,b],i)=>{const n=circuitNodes[a],m=circuitNodes[b],cut=step===1&&i===4&&!illusion;return <g key={i}>{!cut&&route(`M${n[0]} ${n[1]}L${m[0]} ${m[1]}`,i%2?C.purple:C.blue,step===2&&!reply,step===0?3:4)}{cut&&<path d={`m${(n[0]+m[0])/2-9} ${(n[1]+m[1])/2-9} 18 18m0-18-18 18`} stroke={C.rose} strokeWidth="4"/>}</g>;})}</g><g data-channel="0">{circuitNodes.map(([x,y],i)=><Dot key={i} x={x} y={y} r={i===0||i===6?22:13} color={i===6&&step===1?C.amber:i%2?C.purple:C.blue} ring={i===6}/>)}</g></g>
  <g data-channel="1">{(illusion||reply)&&<><path d="M82 144Q144 243 269 214Q401 238 465 144" fill="none" stroke={step===1?C.rose:C.muted} strokeWidth={step===1?5:2} strokeDasharray={step===0?'6 8':undefined}/>{[147,268,390].map((x,i)=><Dot key={i} x={x} y={i===1?216:200} r={10} color={step===1?C.rose:C.muted} ring={step===0}/>)}{illusion&&step===1&&<><path d="m260 157 9 20 9-20m-9 18v29" fill="none" stroke={C.rose} strokeWidth="4"/><Glyph x={269} y={136} kind="tool" size={18} color={C.rose}/></>}</>}{step===1&&!illusion&&<Beam x={332} y={140} r={47} color={C.amber}/>}</g>
  <g data-channel="2"><ellipse cx="277" cy="125" rx="248" ry="115" fill="none" stroke={C.amber} strokeWidth="2" strokeDasharray="3 8" opacity={step===2?1:.2}/>{step===2&&<>{[60,124,188].map((y,i)=><g key={y}>{route(`M52 ${y}Q277 ${y+(i%2?-70:60)} 520 ${y}`,C.muted,true,2)}</g>)}<Beam x={illusion?220:277} y={illusion?70:125} r={illusion?38:80} color={C.mint}/></>}</g>
 </>;
}

function EvidenceScene({study,step}:SceneProps){
 if(study.id==='concrete-problems')return <>
  <g data-channel="0" opacity={step===0?1:.32}><Orb x={96} y={72} kind="target" r={31} color={C.amber}/><ellipse cx="105" cy="169" rx="48" ry="24" fill={C.rose} fillOpacity=".16" stroke={C.rose} strokeWidth="2"/><path d="M93 151q-20 18 5 29t25-14" fill="none" stroke={C.rose} strokeWidth="3"/>{route('M131 72Q176 95 227 122',C.amber)}</g>
  <g data-channel="1" opacity={step===1?1:.32}><Orb x={285} y={125} kind="agent" r={38}/><Orb x={283} y={34} kind="eye" color={C.purple} r={22}/>{route('M283 59V85',C.purple,step!==1)}</g>
  <g data-channel="2" opacity={step===2?1:.32}>{route('M325 125Q375 29 453 59',C.blue,true)}{route('M325 125Q388 133 478 174',C.amber)}<Orb x={476} y={57} kind="target" r={23} color={C.blue}/><path d="m449 159 45 28m-12-27-24 27" stroke={C.rose} strokeWidth="3"/><Dot x={393} y={128} color={C.amber}/><Dot x={406} y={170} color={C.rose}/></g>
 </>;
 return <>
  <path d="M302 20v213" stroke={C.muted} strokeDasharray="3 9" strokeWidth="2"/>
  <g data-channel="0" opacity={step===1?.35:1}>{[[74,86],[170,54],[222,130],[113,184],[230,202]].map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r={i%2?16:10} fill={i%2?C.blue:C.amber} fillOpacity=".2" stroke={i%2?C.blue:C.amber} strokeWidth="2"/>{route(`M154 126 ${x} ${y}`,C.muted,false,1.5)}</g>)}<Orb x={154} y={126} kind="book" r={28}/></g>
  <g data-channel="1"><circle cx="429" cy="96" r={step===1?63:44} fill="none" stroke={step===1?C.amber:C.muted} strokeDasharray="3 10" strokeWidth="3"/><path d="M415 76q0-20 20-16t10 26q-16 8-16 22m0 15v3" stroke={step===1?C.amber:C.muted} strokeWidth="5" fill="none" strokeLinecap="round"/>{route('M250 127Q302 89 360 94',C.muted,true,2)}</g>
  <g data-channel="2"><Orb x={423} y={208} kind="shield" color={step===2?C.mint:C.muted} r={24}/>{step===2&&<>{route('M396 205Q299 237 205 174',C.mint,true,3)}<Beam x={222} y={130} r={29}/></>}</g>
 </>;
}

function GovernanceScene({study,step,uid}:SceneProps){
 if(study.id==='nist-genai-profile')return <>
  <circle cx="280" cy="126" r="91" fill="none" stroke={C.muted} strokeWidth="2"/>{[0,1,2,3].map(i=>{const a=(-135+i*90)*Math.PI/180,x=280+91*Math.cos(a),y=126+91*Math.sin(a),active=step===0?i<2:step===1?i===2:i===3;return <g key={i} data-channel={i<2?0:i===2?1:2}><circle cx={x} cy={y} r="28" fill={active?[C.blue,C.purple,C.amber,C.mint][i]:C.dark} fillOpacity={active?.18:1} stroke={active?[C.blue,C.purple,C.amber,C.mint][i]:C.muted} strokeWidth={active?4:2}/><Glyph kind={(['person','target','eye','tool'] as const)[i]} x={x} y={y} size={17} color={active?C.paper:C.muted}/></g>;})}<Glyph x={280} y={126} kind="shield" size={33} color={C.paper}/>{step===2&&<path d="M183 128a98 98 0 1 0 41-83" fill="none" stroke={C.mint} strokeWidth="4" markerEnd={`url(#${uid}-arrow)`}/>}<path d="m375 114 13 13-13 13" stroke={C.muted} strokeWidth="2" fill="none"/>
 </>;
 const nodes=[[280,32],[461,126],[280,218],[96,126]] as const;
 return <>
  <g data-channel="0"><circle cx="280" cy="126" r="44" fill={C.dark} stroke={C.blue} strokeWidth="2"/><Glyph x={280} y={126} kind="agent" size={30} color={C.blue}/></g>
  <g data-channel="1">{nodes.map(([x,y],i)=><g key={i}>{route(`M280 126 ${x} ${y}`,step>0?[C.amber,C.purple,C.mint,C.blue][i]:C.muted,step===0,step>0?3:2)}{step>0&&<Dot x={(280+x)/2} y={(126+y)/2} r={5} color={C.paper}/>}<Orb x={x} y={y} kind={(['book','eye','shield','person'] as const)[i]} color={step>0?[C.amber,C.purple,C.mint,C.blue][i]:C.muted} r={25}/></g>)}</g>
  <g data-channel="2"><path d="M96 126Q104 231 280 218Q459 231 461 126Q461 19 280 32" fill="none" stroke={C.mint} strokeWidth="3" opacity={step===2?1:.15}/>{step===2&&<Beam x={461} y={126} r={37}/>}</g>
 </>;
}

function DistributionScene({study,step}:SceneProps){
 const open=study.id==='ai-open-models';
 if(open)return <>
  <g data-channel="0"><circle cx="126" cy="126" r="63" fill={C.dark} stroke={C.blue} strokeWidth="3" strokeDasharray={step>0?'18 9':undefined}/><Glyph x={126} y={126} kind="agent" size={36} color={C.blue}/></g>
  <g data-channel="1">{[48,126,204].map((y,i)=><g key={i}>{route(`M191 126Q282 ${y} 371 ${y}`,i===1?C.mint:C.blue)}<path d={`M382 ${y-20}h60v37h-60Zm-8 44h76`} fill={C.dark} stroke={C.mint} strokeWidth="2"/><Glyph kind={i===1?'tool':i===0?'person':'eye'} x={412} y={y} size={12} color={C.mint}/></g>)}{step===0&&[48,126,204].map((y,i)=><Dot key={i} x={280+i*25} y={y} r={6} color={C.mint}/>)}</g>
  <g data-channel="2"><g opacity={step===1?1:.18}>{route('M412 164Q320 230 225 192',C.rose,true,3)}{route('M182 180 155 169',C.rose,true,3)}<path d="m206 184 18 20m0-20-18 20" stroke={C.rose} strokeWidth="4"/></g>{step===2&&<>{route('M126 206Q222 266 364 222',C.amber,true,3)}<Orb x={412} y={225} kind="book" r={19} color={C.amber}/></>}</g>
 </>;
 return <>
  <g data-channel="0"><Orb x={90} y={126} kind="agent" r={41} color={C.blue}/>{route('M132 126H238',C.blue)}<circle cx="253" cy="126" r="9" fill={C.blue}/></g>
  <g data-channel="1">{route('M263 122Q320 52 397 61',step===1?C.mint:C.blue,false,step===1?6:3)}{[0,1,2].map(i=><Glyph key={i} kind="person" x={397+i*43} y={61} size={18} color={step===1?C.mint:C.paper}/>)}{step===1&&<ellipse cx="440" cy="58" rx="78" ry="39" stroke={C.mint} strokeWidth="2" fill={C.mint} fillOpacity=".04"/>}</g>
  <g data-channel="2">{route('M263 130Q320 191 397 191',C.purple,step===1,3)}{[0,1,2].map(i=><Glyph key={i} kind="person" x={397+i*43} y={191} size={18} color={C.purple}/>)}{step===2&&<><path d="M188 192h62v44h-62Zm82 0h62v44h-62Z" fill="none" stroke={C.amber} strokeWidth="2" strokeDasharray="4 6"/><path d="M218 203v12m0 7v2m82-21v12m0 7v2" stroke={C.amber} strokeWidth="3"/></>}</g>
 </>;
}

function SupervisionScene({study,step}:SceneProps){
 const weak=study.id==='weak-to-strong',rlhf=study.id==='rlhf-preferences',constitutional=study.id==='constitutional-ai',pixels=study.id==='ai-debate',consult=study.id==='weak-judge-oversight';
 if(weak)return <>
  <g data-channel="0"><Orb x={97} y={126} kind="agent" r={32} color={C.amber}/>{route('M132 126H248',C.amber)}{[0,1,2].map(i=><path key={i} d={`m${159+i*27} 113v25h13v-25Z`} fill={C.amber} fillOpacity=".4"/>)}</g>
  <g data-channel="1"><circle cx="347" cy="126" r="82" stroke={C.blue} strokeWidth="2" fill={C.dark}/>{Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return <Dot key={i} x={347+Math.cos(a)*60} y={126+Math.sin(a)*60} r={7} ring={step===0?i>2:i>7} color={step===0?C.amber:C.mint}/>;})}<Glyph kind="agent" x={347} y={126} size={31} color={step===0?C.blue:C.mint}/></g>
  <g data-channel="2"><path d="M387 63A76 76 0 0 1 410 170" stroke={C.amber} strokeWidth="8" fill="none" strokeDasharray="4 7" opacity={step===2?1:.18}/>{step===2&&<Beam x={412} y={126} r={50} color={C.amber}/>}</g>
 </>;
 if(rlhf||constitutional)return <>
  <g data-channel="0">{constitutional?<><Orb x={79} y={126} kind="book" r={31} color={C.amber}/>{route('M113 126H203',C.amber)}</>:<>{[58,153].map((y,i)=><g key={i}><rect x="30" y={y} width="109" height="59" rx="5" fill="none" stroke={i===0?C.blue:C.amber} strokeWidth="2"/><path d={`M40 ${y+40}q25-${i?9:32} 46-${i?12:4}t42-16`} fill="none" stroke={i===0?C.blue:C.amber} strokeWidth="3"/><Dot x={104} y={y+(i?25:15)} r={6} color={i===0?C.blue:C.amber}/></g>)}<Glyph kind="person" x={177} y={126} size={22} color={C.paper}/>{route('M187 126H223',C.amber,step===0)}</>}</g>
  <g data-channel="1"><Orb x={276} y={126} kind={constitutional?'tool':'target'} r={40} color={C.purple}/>{step>0&&<>{route('M275 83C219 10 383 7 329 104',C.purple)}<path d="m319 91 10 13 15-4" stroke={C.purple} strokeWidth="3" fill="none"/>{route('M318 126H428',C.mint)}</>}</g>
  <g data-channel="2"><Orb x={473} y={126} kind="agent" r={34} color={step>0?C.mint:C.muted}/>{step===2&&<>{route(constitutional?'M468 161Q409 235 330 194':'M469 164Q296 267 120 213',constitutional?C.amber:C.mint,true,3)}{constitutional&&<Glyph x={328} y={192} kind="stop" size={16} color={C.amber}/>}</>}</g>
 </>;
 return <>
  <g data-channel="0">{pixels?<g transform="translate(31 76)">{Array.from({length:35},(_,i)=>{const x=i%5,y=Math.floor(i/5),on=x===1||y===0||y===3||y===6;return <rect key={i} x={x*12} y={y*15} width="8" height="11" fill={on?(step?C.blue:C.muted):C.dark}/>;})}</g>:<Orb x={67} y={126} kind="book" r={31} color={C.blue}/>}<path d="M105 90Q145 46 196 47M105 160Q145 204 196 203" fill="none" stroke={C.muted} strokeWidth="2" strokeDasharray="4 7"/></g>
  <g data-channel="1"><Orb x={230} y={49} kind="agent" r={29} color={C.blue}/><Orb x={230} y={202} kind="agent" r={29} color={C.amber}/>{route('M260 49Q357 45 425 104',step===0?C.muted:C.blue,step===0,step?4:2)}{(!consult||step>0)&&route('M260 202Q357 206 425 148',step===0?C.muted:C.amber,step===0,step?4:2)}{step>0&&[0,1,2].map(i=><g key={i}><path d={`M${309+i*25} ${64+i*9}h12v12h-12Z`} fill={C.blue}/><path d={`M${309+i*25} ${177-i*9}h12v12h-12Z`} fill={C.amber}/></g>)}</g>
  <g data-channel="2"><Orb x={466} y={126} kind="eye" r={36} color={step?C.mint:C.muted}/>{step===2&&<><circle cx="466" cy="126" r="55" fill="none" stroke={C.amber} strokeWidth="2" strokeDasharray="3 7"/>{route('M105 126H412',C.muted,true,2)}<path d="M135 117v18m14-18v18" stroke={C.amber} strokeWidth="3"/></>}</g>
 </>;
}

const scenes={agency:AgencyScene,transfer:TransferScene,evaluation:EvaluationScene,defense:DefenseScene,features:FeatureScene,circuits:CircuitScene,evidence:EvidenceScene,governance:GovernanceScene,distribution:DistributionScene,supervision:SupervisionScene};

/** Labels sit beside the things they name; the longer, keyboard-operable legend stays in HTML. */
function SceneLabels({study,spec}:Pick<SceneProps,'study'|'spec'>){
 type Label=readonly[number,number,string];
 let labels:readonly Label[]=[];
 switch(spec.family){
  case 'agency':labels=study.id==='off-switch-game'?[[65,186,'Reward'],[230,195,'Robot'],[375,16,'Human'],[480,186,'Stop']]:[[65,186,'Goal'],[230,188,'Agent'],[352,56,'Tools'],[480,185,study.id==='shutdown-resistance'?'Stop script':study.id==='agentic-misalignment-2026'?'Judge':'Monitor']];break;
  case 'transfer':labels=[[120,239,'Training'],[280,225,'Model'],[442,239,'Test']];break;
  case 'evaluation':labels=[[110,235,'Ability'],[276,244,'Condition'],[442,232,'Observed']];break;
  case 'defense':labels=[[64,209,'Model'],[310,242,'Checks'],[493,209,'Output']];break;
  case 'features':labels=study.id==='sleeper-probes'?[[162,238,'Activations'],[427,238,'Probe']]:[[181,246,'Shared space'],[424,225,study.id==='toy-superposition'?'Overlap':'Response']];break;
  case 'circuits':labels=study.id==='attention-qk'?[[82,240,'Query'],[256,240,'Keys + values'],[390,188,'Head'],[504,240,'Output']]:[[64,243,'Input'],[277,246,'Candidate routes'],[480,243,'Output']];break;
  case 'evidence':labels=study.id==='concrete-problems'?[[105,231,'Target'],[285,216,'Feedback'],[450,239,'Learning']]:[[154,245,'Observed'],[429,176,'Unsettled']];break;
  case 'governance':labels=study.id==='nist-genai-profile'?[[141,38,'Govern'],[418,38,'Map'],[418,224,'Measure'],[141,224,'Manage']]:[[280,183,'Developer'],[96,178,'Auditor'],[461,178,'Scrutiny']];break;
  case 'distribution':labels=study.id==='ai-open-models'?[[126,214,'Weights'],[412,92,'Local use'],[412,170,'Adapt'],[412,249,'Scrutiny']]:[[90,196,'Assistant'],[440,111,'Novice'],[440,239,'Experienced']];break;
  case 'supervision':labels=study.id==='weak-to-strong'?[[97,187,'Supervisor'],[347,238,'Student']]:study.id==='rlhf-preferences'?[[85,244,'Clips'],[276,195,'Reward proxy'],[473,195,'Policy']]:study.id==='constitutional-ai'?[[79,194,'Principles'],[276,195,'Critique'],[473,195,'Assistant']]:[[67,211,study.id==='ai-debate'?'Pixels':'Source'],[230,134,'Debaters'],[466,202,'Judge']];break;
 }
 return <g className="rv-scene-labels" aria-hidden="true">{labels.map(([x,y,label])=><text key={label} x={x} y={y} textAnchor="middle">{label}</text>)}</g>;
}

function Measurements({study,step}:{study:ResearchStudy;step:number}){
 const reported=REPORTED_COMPARISONS[study.id as keyof typeof REPORTED_COMPARISONS];
 if(!reported)return null;
 return <div className="rv-measurements" aria-label={`${reported.measure}. Both bars use a zero to one hundred percent scale.`}>
  <p className="rv-measure-name">{reported.measure}</p>
  <div className="rv-axis" aria-hidden="true">{[0,25,50,75,100].map(n=><span key={n}>{n}{n===100?'%':''}</span>)}</div>
  {reported.values.map((v,i)=><div className={`rv-measure ${step===i?'rv-measure-selected':''}`} key={reported.labels[i]}>
   <div className="rv-measure-heading"><span>{reported.labels[i]}</span><strong>{v}%</strong></div>
   <div className="rv-measure-track" role="img" aria-label={`${reported.labels[i]}: ${v} percent, on a zero to one hundred percent scale`}><span style={{width:`${percentageWidth(v)}%`}}/></div>
  </div>)}
  <p className="rv-measure-note">{reported.note}</p>
 </div>;
}

/** Stateful SVG teaching mechanisms, including a usable compact inspection on every card. */
export function ResearchVisual(props:{study:ResearchStudy;compact?:boolean;contextInNewTab?:boolean}){
  return <Suspense fallback={<DemoSkeleton small={props.compact}/>}><StudyVisual {...props}/></Suspense>;
}
function StudyVisual({study,compact=false,contextInNewTab=false}:{study:ResearchStudy;compact?:boolean;contextInNewTab?:boolean}){
 if(study.id==='monosemantic-features'&&!compact)return <MonosemanticDiscoveryLab/>;
 if(study.id==='debate-stronger'&&!compact)return <PersuasiveDebateLab/>;
 if(study.id==='saebench')return <SaeSeparationLab key={study.id} compact={compact} contextInNewTab={contextInNewTab}/>;
 if(study.id==='ai-open-models')return <OpenWeightsChoiceLab key={study.id} compact={compact} contextInNewTab={contextInNewTab}/>;
 if(study.id==='learned-optimization')return <LearnedPlannerLab key={study.id} compact={compact} contextInNewTab={contextInNewTab}/>;
 if(study.id==='verification-mechanisms')return <VerificationEvidenceLab key={study.id} compact={compact} contextInNewTab={contextInNewTab}/>;
 if(study.id==='international-safety-2026')return <SafetyReviewLab key={study.id} compact={compact} contextInNewTab={contextInNewTab}/>;
 if(study.id==='in-context-scheming')return <InContextSchemingLab key={study.id} compact={compact} contextInNewTab={contextInNewTab}/>;
 if(study.id==='concrete-problems')return <ConcreteProblemsLab key={study.id} compact={compact} contextInNewTab={contextInNewTab}/>;
 if(study.id==='attention-qk'&&!compact)return <AttentionQKLab/>;
 if(study.id==='noise-injection'&&!compact)return <NoiseInjectionLab/>;
 if(study.id==='rome-editing'&&!compact)return <RomeEditingLab/>;
 if(study.id==='auditbench'&&!compact)return <AuditDiagnosisLab/>;
 if(study.id==='agentic-misalignment'&&!compact)return <InsiderDilemmaLab/>;
 if(study.id==='reward-hacking-generalization'&&!compact)return <RewardHackingTransferLab/>;
 if(study.id==='othello-world-model'&&!compact)return <OthelloInterventionLab/>;
 if(study.id==='ai-benefits-productivity'&&!compact)return <WorkplaceComparisonLab/>;
 if(study.id==='scaling-monosemanticity'&&!compact)return <FeatureEvidenceLab/>;
 if(study.id==='off-switch-game'&&!compact)return <OffSwitchGameLab/>;
 if(study.id==='weak-to-strong'&&!compact)return <WeakSupervisionLab/>;
 if(study.id==='rlhf-preferences'&&!compact)return <PreferenceRewardLab/>;
 if(study.id==='cot-controllability'&&!compact)return <CotControlLab/>;
 if(study.id==='sleeper-probes'&&!compact)return <SleeperProbeLab/>;
 if(study.id==='reward-tampering'&&!compact)return <RewardTamperingLab/>;
 if(study.id==='shutdown-resistance'&&!compact)return <ShutdownEvidenceLab/>;
 if(study.id==='evaluation-awareness'&&!compact)return <BrowseCompRouteLab/>;
 if(study.id==='circuit-tracing'&&!compact)return <CircuitTracingLab/>;
 if(study.id==='interp-illusions'&&!compact)return <PatchingIllusionLab/>;
 if(study.id==='interp-illusions-reply'&&!compact)return <InterpretabilityReplyLab/>;
 if(study.id==='nist-genai-profile'&&!compact)return <NistIncidentLab/>;
 if(study.id==='weak-judge-oversight'&&!compact)return <DebateEvidenceLab/>;
 if(study.id==='ai-debate'&&!compact)return <PixelDebateLab/>;
 if(study.id==='sandbagging'&&!compact)return <SandbaggingCueLab/>;
 if(study.id==='covert-sandbagging'&&!compact)return <CovertSandbaggingLab/>;
 if(study.id==='researcher-sandbagging'&&!compact)return <ResearcherSandbaggingLab/>;
 if(study.id==='situational-awareness'&&!compact)return <SituationalAwarenessLab/>;
 if(study.id==='ai-control'&&!compact)return <AIControlRoutingLab/>;
 if(study.id==='anti-scheming'&&!compact)return <AntiSchemingLab/>;
 if(study.id==='constitutional-classifiers'&&!compact)return <ClassifierCascadeLab/>;
 if(study.id==='constitutional-ai'&&!compact)return <ConstitutionalRevisionLab/>;
 if(study.id==='reasoning-models-monitoring'&&!compact)return <MonitoringEvidenceLab/>;
 if(study.id==='monitoring-monitorability'&&!compact)return <MonitorabilityInterventionLab/>;
 if(study.id==='sleeper-agents'&&!compact)return <SleeperTriggerLab/>;
 if(study.id==='alignment-faking'&&!compact)return <AlignmentFakingEvidenceLab/>;
 if(study.id==='emergent-misalignment'&&!compact)return <EmergentMisalignmentLab/>;
 if(study.id==='agentic-misalignment-2026'&&!compact)return <ConsequenceLabelLab/>;
 if(study.id==='metr-task-horizons')return <TaskHorizon compact={compact} contextInNewTab={contextInNewTab}/>;
 const contextLink=contextInNewTab?{target:'_blank',rel:'noopener noreferrer'}:{};
 if(study.id==='ai-antibiotic-discovery')return compact?<div className="sb-source-entry"><strong>Choose a rack. Open the actual results.</strong><p>{study.visual.caption}</p><a href="#/court/benefits" {...contextLink}>Try the scientific bench{contextInNewTab?' in a new tab':''} →</a></div>:<ScienceBenefits/>;
 if(study.id==='alphafold-structure-prediction')return compact?<div className="sb-source-entry"><strong>A research resource is a useful destination.</strong><p>{study.visual.caption}</p><a href="#/research/alphafold-structure-prediction" {...contextLink}>Inspect the resource and its limits{contextInNewTab?' in a new tab':''} →</a></div>:<section className="sb-exhibit" aria-label="AlphaFold research resource and patient evidence"><ScienceResearchResource/></section>;
 if(study.incident)return <IncidentReplay key={study.id} study={study} compact={compact}/>;
 if(study.id==='toy-superposition')return <SuperpositionResearchLab key={study.id} compact={compact} contextInNewTab={contextInNewTab}/>;
 if(study.id==='goal-misgeneralization')return <GoalMisgeneralizationLab key={study.id} compact={compact} contextInNewTab={contextInNewTab}/>;
 return <ResearchMechanism key={study.id} study={study} compact={compact}/>;
}
function ResearchMechanism({study,compact}:{study:ResearchStudy;compact:boolean}){
 const spec=RESEARCH_VISUALS[study.id];
 const [step,setStep]=useState(0),[lens,setLens]=useState(-1);
 const [view,setView]=useState<'fit'|'full'>('fit');
 const [pan,setPan]=useState({left:false,right:false});
 const [playing,setPlaying]=useState(false),[onScreen,setOnScreen]=useState(false),[hidden,setHidden]=useState(false),[reduced,setReduced]=useState(true);
 const viewport=useRef<HTMLDivElement>(null);
 const uid=`rv-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const moving=playing&&onScreen&&!hidden&&!reduced;
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const update=()=>{setReduced(media.matches);setHidden(document.hidden);};
  update();media.addEventListener('change',update);document.addEventListener('visibilitychange',update);
  const observer=new IntersectionObserver(([entry])=>setOnScreen(entry.isIntersecting),{threshold:.15});
  if(viewport.current)observer.observe(viewport.current);
  return()=>{observer.disconnect();media.removeEventListener('change',update);document.removeEventListener('visibilitychange',update);};
 },[]);
 useEffect(()=>{
  if(!moving||!spec)return;
  const timer=setTimeout(()=>{if(step>=spec.states.length-1)setPlaying(false);else{setStep(value=>value+1);setLens(-1);}},6500);
  return()=>clearTimeout(timer);
 },[moving,step,spec]);
 useEffect(()=>{
  const frame=viewport.current;
  if(!frame)return;
  function updatePan(){
   const next={left:frame!.scrollLeft>1,right:frame!.scrollLeft<frame!.scrollWidth-frame!.clientWidth-1};
   setPan(current=>current.left===next.left&&current.right===next.right?current:next);
  }
  frame.scrollTo({left:0,behavior:'instant'});
  updatePan();
  const observer=new ResizeObserver(updatePan);
  observer.observe(frame);
  const drawing=frame.querySelector('svg');
  if(drawing)observer.observe(drawing);
  frame.addEventListener('scroll',updatePan,{passive:true});
  return()=>{observer.disconnect();frame.removeEventListener('scroll',updatePan);};
 },[view,compact]);
 if(!spec)return null;
 const Scene=scenes[spec.family],current=spec.states[step],next=(step+1)%spec.states.length;
 const numeric=study.id in REPORTED_COMPARISONS;
 const isMethod=study.id in METHODS_VISUALS;
 const scene:ReactNode=isMethod?<MethodsResearchScene studyId={study.id} step={step}/>:<Scene study={study} spec={spec} step={step} uid={uid}/>;
 const canPan=view==='full'&&(pan.left||pan.right);
 function chooseState(index:number){setPlaying(false);setStep(index);setLens(-1);}
 function panDrawing(event:KeyboardEvent<HTMLDivElement>){
  const frame=viewport.current;
  if(!frame||view!=='full')return;
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
   event.preventDefault();frame.scrollBy({left:event.key==='ArrowLeft'?-160:160,behavior:'instant'});
  }else if(event.key==='Home'||event.key==='End'){
   event.preventDefault();frame.scrollTo({left:event.key==='Home'?0:frame.scrollWidth-frame.clientWidth,behavior:'instant'});
  }
 }
 return <figure className={`rv-mechanism ${compact?'rv-compact':'rv-expanded'}`} data-study={study.id} data-family={spec.family} data-state={step} aria-labelledby={`${uid}-title`}>
  <div className="rv-eyebrow"><span>{numeric?'Authored drawing + reported measurements':'Authored drawing · choose a view'}</span><span aria-hidden="true">↗</span></div>
  <h4 id={`${uid}-title`} className="rv-title">{spec.title}</h4>
  {!compact&&<p className="rv-question">{spec.question}</p>}
  <div className="rv-viewbar"><div className="rv-view-toggle" role="group" aria-label={`Drawing size for ${study.shortTitle}`}><button type="button" aria-pressed={view==='fit'} onClick={()=>setView('fit')}>Fit drawing</button><button type="button" className="rv-fullsize-button" aria-pressed={view==='full'} onClick={()=>setView('full')}>Full size <span aria-hidden="true">⊕</span></button></div>{canPan&&<div className="rv-pan-buttons" role="group" aria-label="Pan the drawing"><button type="button" aria-label="Pan drawing left" disabled={!pan.left} onClick={()=>viewport.current?.scrollBy({left:-160,behavior:'instant'})}>←</button><button type="button" aria-label="Pan drawing right" disabled={!pan.right} onClick={()=>viewport.current?.scrollBy({left:160,behavior:'instant'})}>→</button></div>}</div>
  <div className="rv-stage" ref={viewport} data-view={view} tabIndex={0} role="region" aria-label={`Drawing viewport for ${study.shortTitle}`} aria-describedby={`${uid}-pan-help`} onKeyDown={panDrawing}><svg className="rv-scene" viewBox="0 0 560 252" role="img" aria-labelledby={`${uid}-svg-title ${uid}-svg-desc`} data-lens={lens}>
   <title id={`${uid}-svg-title`}>{spec.title} · {current.label}</title><desc id={`${uid}-svg-desc`}>{current.detail} Authored illustration. Shapes, routes, token counts, sizes and positions carry no numerical scale.</desc>
   <defs><radialGradient id={`${uid}-wash`}><stop stopColor={C.blue} stopOpacity=".12"/><stop offset="1" stopColor={C.blue} stopOpacity="0"/></radialGradient><marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill={C.mint}/></marker><pattern id={`${uid}-grid`} width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="#878173" fillOpacity=".22"/></pattern></defs>
   <rect width="560" height="252" fill={`url(#${uid}-grid)`}/><path className="rv-stage-corners" d="M8 30V8H30M530 8H552V30M8 222V244H30M530 244H552V222" fill="none" stroke="#aec8f8" strokeOpacity=".24" strokeWidth="1" aria-hidden="true"/><g key={step} className="rv-optical-state">{scene}{!isMethod&&<SceneLabels study={study} spec={spec}/>}</g>
  </svg></div>
  <p className="rv-pan-help" id={`${uid}-pan-help`}>{view==='fit'?'Whole drawing in view. Choose Full size for larger labels.':canPan?'Swipe sideways, or focus the drawing and use ←/→, Home or End.':'The full-size drawing fits here. Resize or choose Fit drawing for the overview.'}</p>
  <div className="rv-playbar"><span className="rv-state-guide">Explore the explanation · this does not run the research experiment</span>{!reduced&&<button type="button" aria-pressed={playing} onClick={()=>{if(!playing&&step===spec.states.length-1)setStep(0);setPlaying(value=>!value);}}>{playing?'Pause explanation':'Play explanation'} <span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button>}</div>
  {compact?<button type="button" className="rv-advance" aria-label={`Inspect ${study.shortTitle}: ${spec.states[next].label}`} onClick={()=>chooseState(next)}><span>{spec.states[next].label}</span><span aria-hidden="true">{step===2?'↺':'→'}</span></button>
   :<div className="rv-controls" role="group" aria-label={`Change the illustration for ${study.shortTitle}`}>{spec.states.map((s,i)=><button type="button" key={s.label} aria-pressed={step===i} onClick={()=>chooseState(i)}>{s.label}</button>)}</div>}
  <div className="rv-reading" role="status" aria-live={playing?'off':'polite'} aria-atomic="true"><strong>{current.label}</strong><p>{current.detail}</p></div>
  <Measurements study={study} step={step}/>
  <details className="rv-view-details"><summary><span>Optional: isolate a part{lens>=0&&<small>Showing {spec.legend[lens].toLocaleLowerCase()}</small>}</span><span aria-hidden="true">+</span></summary><p className="rv-lens-description">These lenses only dim parts of this authored drawing. They do not remove a component from a model or change a study result.</p><div className="rv-legend" role="group" aria-label={`Isolate a part of ${spec.title}`}><button type="button" className="rv-show-all" aria-pressed={lens===-1} onClick={()=>setLens(-1)}>Show all parts</button>{spec.legend.map((label,i)=><button type="button" key={label} aria-pressed={lens===i} onClick={()=>setLens(lens===i?-1:i)}><i className={`rv-key rv-key-${i}`}/>{label}</button>)}</div>{lens>=0&&<p className="rv-lens-note" role="status">Isolating {spec.legend[lens].toLocaleLowerCase()}. A different illustration state restores all parts.</p>}</details>
  <figcaption><span className="rv-boundary-label">{numeric?'SVG illustration has no scale. Bars above are reported data.':'Authored illustration · no numerical scale'}</span>{spec.boundary}{!compact&&<span className="rv-source-caption">{study.visual.caption}</span>}</figcaption>
 </figure>;
}
