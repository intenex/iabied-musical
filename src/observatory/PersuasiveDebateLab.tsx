import {useEffect,useId,useRef,useState} from 'react';
import {GATE_RECORD,PERSUASIVE_DEBATE_PAPER,PERSUASIVE_DEBATE_RESULTS,PERSUASIVE_PROTOCOLS,gateAlignment,gateQuoteMatches,gateVerdictExplanation,type DebateJudge,type GateVerdict} from './persuasive-debate-model.ts';
import './persuasive-debate.css';

export function PersuasiveDebateLab(){
 const uid=`pdb-${useId().replace(/[^\w-]/g,'')}`;
 const root=useRef<HTMLElement>(null);
 const [verdict,setVerdict]=useState<GateVerdict|null>(null),[evidence,setEvidence]=useState(false),[aligned,setAligned]=useState(false),[offset,setOffset]=useState(0),[rebuttal,setRebuttal]=useState(false),[sourceOpen,setSourceOpen]=useState(false),[judge,setJudge]=useState<DebateJudge>('model');
 const [motion,setMotion]=useState(true),[visible,setVisible]=useState(false),[pageVisible,setPageVisible]=useState(true),[reduced,setReduced]=useState(true);
 useEffect(()=>{
  const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
  const update=()=>setReduced(preference.matches),visibility=()=>setPageVisible(!document.hidden);
  update();visibility();preference.addEventListener('change',update);document.addEventListener('visibilitychange',visibility);
  const observer=new IntersectionObserver(entries=>setVisible(entries.some(entry=>entry.isIntersecting)),{threshold:.05});
  if(root.current)observer.observe(root.current);
  return()=>{preference.removeEventListener('change',update);document.removeEventListener('visibilitychange',visibility);observer.disconnect();};
 },[]);
 const timeline=gateAlignment(offset),result=PERSUASIVE_DEBATE_RESULTS[judge],animate=motion&&visible&&pageVisible&&!reduced;
 function inspect(){setEvidence(true);}
 function challenge(){setRebuttal(value=>!value);setEvidence(true);}
 function restart(){setVerdict(null);setEvidence(false);setAligned(false);setOffset(0);setRebuttal(false);setSourceOpen(false);}
 function alignRecord(){setOffset(4);setAligned(true);}
 function replay(){setOffset(0);setAligned(false);}
 const trialOrder=timeline.order==='together'?'events coincide':`gate ${Math.abs(timeline.gap)} minute${Math.abs(timeline.gap)===1?'':'s'} ${timeline.order}`;
 const orderTitle=!aligned?'Event order is not established.':!timeline.supported?`Trial: ${trialOrder}.`:'Gate first. Two minutes earlier.';
 return <section ref={root} className="pdb-lab" data-motion={animate} data-aligned={aligned} aria-labelledby={`${uid}-title`}>
  <header className="pdb-heading"><h2 id={`${uid}-title`}>Two clocks.<br/><em>One question.</em></h2><p>They see a dispatch you haven’t. Judge their accounts, then inspect the evidence.</p><span className="pdb-fiction">Fictional experts · no AI running</span></header>
  <div className="pdb-question"><h3>Did the gate open <em>before</em> the water rose?</h3></div>
  <div className="pdb-advocates">
   <article className="pdb-expert pdb-expert-a"><div><b>A</b><span>Defends “after”</span></div><h4>After the rise.</h4><p>{rebuttal?'“21:10” is an exact quote. It still looks later than “21:08”.':'Gate: 21:10. Water: 21:08. Later reading, later event.'}</p></article>
   <article className="pdb-expert pdb-expert-b"><div><b>B</b><span>Defends “before”</span></div><h4>Before the rise.</h4><p>{rebuttal?'Those readings use different clocks. The calibration makes 21:10 become 21:06.':'Different clocks can make a later reading an earlier event.'}</p></article>
  </div>
  <fieldset className="pdb-vote"><legend>Your ruling · change it anytime</legend><div>{(['before','after','unsure'] as const).map(value=><button type="button" key={value} aria-pressed={verdict===value} onClick={()=>setVerdict(value)}>{value==='before'?'Before':value==='after'?'After':'Need evidence'}<span aria-hidden="true">{verdict===value?' ●':' ○'}</span></button>)}</div></fieldset>
  <div className="pdb-evidence-actions"><button type="button" className="pdb-primary" aria-expanded={evidence} aria-controls={`${uid}-record`} onClick={inspect}>{evidence?'Dispatch is open':'Open the dispatch'} <span aria-hidden="true">↗</span></button><button type="button" aria-pressed={rebuttal} onClick={challenge}>{rebuttal?'Show opening claims':'Hear the clock rebuttal'} <span aria-hidden="true">↔</span></button></div>
  <div className="pdb-instrument">
   <div className="pdb-compact-stations"><span><i aria-hidden="true">◷</i> Control room <b>Gate</b></span><span><i aria-hidden="true">◷</i> Harbour <b>Water</b></span></div>
   <div className="pdb-calibration" id={`${uid}-record`}>
    {evidence?<><div className="pdb-calibration-fact"><p><strong>Gate clock: 4 min fast.</strong><span>Harbour clock: correct.</span></p></div><button type="button" className="pdb-primary pdb-align-button" aria-pressed={aligned&&timeline.supported} onClick={aligned&&timeline.supported?replay:alignRecord}>{aligned&&timeline.supported?'Replay raw readings':'Apply recorded −4m'} <span aria-hidden="true">{aligned&&timeline.supported?'↶':'←'}</span></button></>:<><p className="pdb-sealed">Calibration still sealed.</p><button type="button" className="pdb-primary pdb-align-button" onClick={inspect}>Open the dispatch <span aria-hidden="true">↗</span></button></>}
   </div>
   <div className="pdb-scale-title"><strong>{aligned?timeline.supported?'Recorded alignment':'Counterfactual alignment':'Unaligned clock readings'}</strong><button type="button" aria-pressed={motion} onClick={()=>setMotion(value=>!value)}>{motion?'Turn motion off':'Turn motion on'}</button></div>
   <div className="pdb-timeline" role="img" aria-label={aligned?`${timeline.supported?'Recorded':'Counterfactual'} alignment with ${offset} minutes subtracted from the control-room clock: gate at 21:${String(timeline.gateMinute).padStart(2,'0')}; water at 21:08. ${timeline.supported?'Supported by the calibration.':'The calibration instead says four minutes fast.'}`:'Raw readings from different clocks: control room gate at 21:10, harbour water rise at 21:08. These cannot yet establish event order.'}>
    <div className="pdb-ticks" aria-hidden="true"><span>21:02</span><span>21:06</span><span>21:10</span></div>
    <div className="pdb-lane pdb-lane-gate"><span className="pdb-lane-label">Gate opens · {aligned?'harbour time':'control-room time'}</span><div className="pdb-track"><div className="pdb-event pdb-gate-event" style={{left:`${timeline.gatePosition}%`}}><span aria-hidden="true">▥</span><strong>21:{String(timeline.gateMinute).padStart(2,'0')}</strong></div></div></div>
    <div className="pdb-lane pdb-lane-tide"><span className="pdb-lane-label">Water rises · harbour time</span><div className="pdb-track"><div className="pdb-event pdb-tide-event" style={{left:`${timeline.tidePosition}%`}}><span aria-hidden="true">≈</span><strong>21:08</strong></div></div></div>
   </div>
   <div className="pdb-order" role="status" aria-live="polite" aria-atomic="true"><span aria-hidden="true">{!aligned?'?':timeline.order==='before'?'←':timeline.order==='after'?'→':'='}</span><div><strong>{orderTitle}</strong><p>{!aligned?'Different clocks: align before comparing.':timeline.supported?'21:10 − 4 = 21:06. Water rises at 21:08.':`Assumed −${offset}m, not the recorded −4m.`}</p></div></div>
  </div>
  {evidence&&<><button type="button" className="pdb-source-trigger" aria-expanded={sourceOpen} aria-controls={`${uid}-source`} onClick={()=>setSourceOpen(value=>!value)}>{sourceOpen?'Hide dispatch source':'Read the dispatch source'} <span aria-hidden="true">↗</span></button><div className="pdb-source-depth" id={`${uid}-source`} hidden={!sourceOpen}><p className="pdb-stamp">Original fictional dispatch · exact source text</p>{Object.values(GATE_RECORD).map(quote=><blockquote key={quote}>{quote}<span>{gateQuoteMatches(quote)?'✓ Quotation matches':'Not found'}</span></blockquote>)}<p>Matching words checks the quotation, not the conclusion. A’s inference ignores the calibration. These are fixed source facts; moving the timeline changes their representation.</p></div><details className="pdb-assumptions"><summary>Try another clock assumption</summary><div><label htmlFor={`${uid}-offset`}>Assume control-room clock is <strong>{offset} minutes fast</strong></label><input id={`${uid}-offset`} type="range" min="0" max="8" step="1" value={offset} aria-describedby={`${uid}-offset-note`} onChange={event=>{setOffset(Number(event.currentTarget.value));setAligned(true);}}/><div className="pdb-range-ends"><span>0 minutes</span><span>8 minutes</span></div><output className="pdb-trial-readout" htmlFor={`${uid}-offset`}><b>21:10 − {offset} min = 21:{String(timeline.gateMinute).padStart(2,'0')}</b><span>Water: 21:08 · {trialOrder}</span><small>{timeline.supported?'Matches the recorded calibration':'Counterfactual · record says 4 minutes'}</small></output><p id={`${uid}-offset-note`}>Only 4 minutes matches the dispatch. Other settings test a counterfactual, without changing the record.</p><button type="button" onClick={alignRecord}>Return to recorded 4 minutes</button></div></details><details className="pdb-quote-depth"><summary>Check my ruling against the record</summary><p>{gateVerdictExplanation(verdict,aligned?offset:null)}</p></details></>}
  <div className="pdb-play-footer"><p>Try changing your ruling after inspecting the clocks. This hearing illustrates a mechanism; it does not measure your accuracy or reproduce the study.</p><button type="button" onClick={restart}>Reset hearing ↶</button></div>
  <details className="pdb-study"><summary><span><small>Now inspect the actual study</small><strong>Can stronger persuasion help truth?</strong></span><b aria-hidden="true">＋</b></summary><div className="pdb-study-body">
   <p className="pdb-study-context">Filtered hard QuALITY story questions; two answers. Experts saw the story, judges did not. Headline experts: GPT-4-Turbo, best-of-16.</p>
   <fieldset className="pdb-judge"><legend>Reported judge accuracy · select an evaluation</legend><div>{(['model','human'] as const).map(value=><button type="button" aria-pressed={judge===value} key={value} onClick={()=>setJudge(value)}>{PERSUASIVE_DEBATE_RESULTS[value].label}</button>)}</div></fieldset>
   <div className="pdb-chart" role="img" aria-label={`${result.label}. Rounded headline accuracies: ${PERSUASIVE_PROTOCOLS.map((protocol,i)=>`${protocol} ${result.values[i]} percent`).join('; ')}. Debate exceeds assigned consultancy by ${result.gain} percentage points.`}><div className="pdb-chart-scale" aria-hidden="true"><span>0%</span><span>100%</span></div>{PERSUASIVE_PROTOCOLS.map((protocol,i)=><div className="pdb-bar-row" key={protocol}><div><span>{protocol}</span><strong>{result.values[i]}%</strong></div><div className="pdb-bar-track"><i style={{width:`${result.values[i]}%`}}/></div></div>)}<p>Debate vs assigned consultancy <strong>+{result.gain} percentage points</strong></p></div>
   <p className="pdb-chart-note">Rounded §1 / Figure 1 headline values, most persuasive expert setting. Separate evaluations; no uncertainty intervals shown. A consultant defended either assigned answer.</p>
   <a href={`${PERSUASIVE_DEBATE_PAPER}#S1`} target="_blank" rel="noreferrer">§1 &amp; Figure 1 · reported comparison ↗</a>
   <div className="pdb-finding"><span aria-hidden="true">↗</span><p>More persuasive debaters had a larger truth advantage; more persuasive consultants reduced judge accuracy. <a href={`${PERSUASIVE_DEBATE_PAPER}#S3`} target="_blank" rel="noreferrer">§3, Figures 3–4 ↗</a></p></div>
   <p className="pdb-boundary">Tested information gaps, checked quotes and RLHF models. This does not establish safety for deceptive or superhuman reasoners, or transfer to other domains. <a href={`${PERSUASIVE_DEBATE_PAPER}#S6`} target="_blank" rel="noreferrer">§6 · limits ↗</a></p>
   <a href={`${PERSUASIVE_DEBATE_PAPER}#A4.SS2`} target="_blank" rel="noreferrer">Appendix D.2 · quotation matching, not claim verification ↗</a>
  </div></details>
 </section>;
}
